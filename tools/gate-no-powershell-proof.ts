/** U2's parsed launch census, shared by its section audit and isolated proof driver (c182). */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import childProcess from 'node:child_process';
import { createRequire, syncBuiltinESMExports } from 'node:module';
import { randomUUID } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type ts from '../kernel/node_modules/typescript/lib/typescript.js';
import { runInstalledProcess } from '../kernel/src/win32proc.ts';

const require = createRequire(import.meta.url);

export interface ShellLaunch { file: string; line: number; owner: string; absolute: boolean; executable: string[] }

/** Parse executable call sites; strings containing fixture programs and registrations remain data. */
export function powerShellLaunches(text: string, file: string): ShellLaunch[] {
  const ts = require('../kernel/node_modules/typescript/lib/typescript.js') as typeof import('../kernel/node_modules/typescript/lib/typescript.js');
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const scopes = new Map<ts.Node, Map<string, ts.Expression[]>>();
  const scopeOf = (node: ts.Node): ts.Node => {
    let current = node.parent;
    while (current && !ts.isBlock(current) && !ts.isSourceFile(current) && !ts.isFunctionLike(current)) current = current.parent;
    return current ?? source;
  };
  const gather = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
      const scope = scopeOf(node), table = scopes.get(scope) ?? new Map<string, ts.Expression[]>();
      const value = node.initializer ?? (ts.isVariableDeclarationList(node.parent) && ts.isForOfStatement(node.parent.parent) ? node.parent.parent.expression : undefined);
      table.set(node.name.text, [...(table.get(node.name.text) ?? []), ...(value ? [value] : [])]);
      scopes.set(scope, table);
    }
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(node.left)) {
      const name = node.left.text;
      for (let scope: ts.Node | undefined = scopeOf(node); scope; scope = scope.parent) {
        const table = scopes.get(scope);
        if (table?.has(name)) {
          table.set(name, [...table.get(name)!, node.right]);
          break;
        }
      }
    }
    ts.forEachChild(node, gather);
  };
  gather(source);
  const values = (node: ts.Node | undefined, seen = new Set<ts.Node>()): string[] => {
    if (!node || seen.has(node)) return [];
    seen = new Set([...seen, node]);
    if (ts.isStringLiteralLike(node)) return [node.text];
    if (ts.isIdentifier(node)) {
      for (let scope: ts.Node | undefined = node.parent; scope; scope = scope.parent) {
        const found = scopes.get(scope)?.get(node.text)?.filter(value => value.pos < node.pos).at(-1);
        if (found) return values(found, seen);
      }
      return [];
    }
    if (ts.isArrayLiteralExpression(node)) return node.elements.flatMap(item => values(item, seen));
    if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isNonNullExpression(node) || ts.isSpreadElement(node)) return values(node.expression, seen);
    if (ts.isBinaryExpression(node)) {
      const left = values(node.left, seen), right = values(node.right, seen);
      return node.operatorToken.kind === ts.SyntaxKind.PlusToken && left.length && right.length ? left.flatMap(a => right.map(b => a + b)) : [...left, ...right];
    }
    if (ts.isConditionalExpression(node)) return [...values(node.whenTrue, seen), ...values(node.whenFalse, seen)];
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && ['join', 'resolve'].includes(node.expression.name.text)) {
      return [node.arguments.flatMap(argument => values(argument, seen)).join('/')];
    }
    if (ts.isTemplateExpression(node)) return [node.head.text + node.templateSpans.map(span => values(span.expression, seen).join('') + span.literal.text).join('')];
    return [];
  };
  const launches: ShellLaunch[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node)) {
      const name = ts.isIdentifier(node.expression) ? node.expression.text : ts.isPropertyAccessExpression(node.expression) ? node.expression.name.text : '';
      let executable: string[] = [], args: string[] = [];
      if (['spawn', 'spawnSync', 'execFile', 'execFileSync', 'boundedCommand', 'runChild'].includes(name)) {
        executable = values(node.arguments[0]);
        args = values(node.arguments[1]);
      } else if (name === 'runBounded' && node.arguments[0] && ts.isObjectLiteralExpression(node.arguments[0])) {
        for (const field of node.arguments[0].properties) {
          if (!ts.isPropertyAssignment(field) || !ts.isIdentifier(field.name)) continue;
          if (field.name.text === 'command') executable = values(field.initializer);
          if (field.name.text === 'args') args = values(field.initializer);
        }
      } else if (name === 'exec' || name === 'execSync') {
        executable = values(node.arguments[0]).flatMap(command => {
          const program = /^\s*(?:"([^"]+)"|'([^']+)'|([^\s]+))/.exec(command);
          return program ? [program[1] ?? program[2] ?? program[3]!] : [];
        });
      }
      const shell = executable.some(value => /(?:^|[\\/])(?:powershell|pwsh)(?:\.exe)?$/i.test(value));
      const flags = executable.length === 0 && args.some(value => /^-(?:EncodedCommand|enc|ec|File)$/i.test(value));
      if (shell || flags) {
        let owner = '(top)', fallback = '';
        for (let parent: ts.Node | undefined = node.parent; parent; parent = parent.parent) {
          if (ts.isFunctionDeclaration(parent) && parent.name) {
            if (/^section\d+$/.test(parent.name.text)) { owner = 's' + parent.name.text.slice(7); break; }
            fallback ||= parent.name.text;
          }
          if (ts.isIfStatement(parent)) {
            const selected = /\bselected\((\d+)\)/.exec(parent.expression.getText(source));
            if (selected) { owner = 's' + selected[1]; break; }
          }
        }
        if (owner === '(top)' && fallback) owner = fallback;
        launches.push({file, line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1, owner,
          absolute: executable.some(value => path.win32.isAbsolute(value) || path.posix.isAbsolute(value) || /WindowsPowerShell/i.test(value)), executable});
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return launches;
}

/** Read every TypeScript launch subject under one named audit root. */
export function auditShellTree(root: string): { files: number; launches: ShellLaunch[] } {
  let files = 0;
  const launches: ShellLaunch[] = [];
  const walk = (directory: string) => {
    for (const entry of fs.readdirSync(directory, {withFileTypes:true})) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue;
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(?:ts|mts|js|mjs|cjs)$/.test(entry.name)) {
        files++;
        launches.push(...powerShellLaunches(fs.readFileSync(full,'utf8'),path.relative(root,full).split(path.sep).join('/')));
      }
    }
  };
  walk(root);
  return {files, launches};
}

/** Keep the installer exceptions local to their two self-test sections. */
export function auditGateShells(root: string) {
  const suite = auditShellTree(path.join(root, 'kernel', 'test'));
  const tools = auditShellTree(path.join(root, 'tools'));
  const installer = suite.launches.filter(launch => launch.file === 'selftest.ts' && ['s132', 's137'].includes(launch.owner));
  const unexpected = [...suite.launches.filter(launch => !installer.includes(launch)), ...tools.launches];
  return { suite, tools, installer, unexpected };
}

const aliases = ['powershell.exe', 'pwsh', 'powershell', 'pwsh.exe'];
const shellName = /^(?:powershell|pwsh)(?:\.exe)?$/i;
const dotSource = ". $env:S132_PS1 -Release $env:S132_REL -InstallRoot $env:S132_PROG -Library $env:S132_LIB -NoPathChange -Yes -Repair; [Console]::Out.WriteLine('AFTER ' + $LASTEXITCODE)";
const installerPrefix = ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass'];
const sameArgs = (left: readonly string[], right: readonly string[]): boolean =>
  left.length === right.length && left.every((arg, index) => arg === right[index]);
const sameFile = (left: string, right: string): boolean =>
  path.resolve(left).toLowerCase() === path.resolve(right).toLowerCase();

interface RuntimeAudit {
  temporary: string;
  recorder: string;
  shell: string;
  previousInstaller?: string;
}

/** Check the actual executable and argument vectors of the three audited installer call sites. */
export function installerLaunchOwner(section: string, file: string, args: string[], cwd: string, environment: NodeJS.ProcessEnv, audit: RuntimeAudit): string | null {
  if (!audit.shell || !sameFile(file, audit.shell) || !sameArgs(args.slice(0, 5), installerPrefix)) return null;
  const relative = path.relative(audit.temporary.toLowerCase(), cwd.toLowerCase());
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) return null;
  const tail = args.slice(5);
  if (section === '132') {
    const release = path.join(cwd, 'rel'), installer = path.join(release, 'install.ps1');
    const program = path.join(cwd, 'prog3'), library = path.join(cwd, 'lib3');
    if (sameArgs(tail, ['-Command', dotSource]) &&
        environment['S132_PS1'] === installer && environment['S132_REL'] === release &&
        environment['S132_PROG'] === program && environment['S132_LIB'] === library) return '132 dot-source';
    if (!sameArgs(tail.slice(0, 9), ['-File', installer, '-Release', release, '-InstallRoot', program, '-Library', library, '-NoPathChange'])) return null;
    const flags = tail.slice(9);
    if ([['-Yes'], ['-Yes', '-Repair'], ['-Repair', '-DryRun', '-Json']].some(expected => sameArgs(flags, expected)) ||
        sameArgs(flags.slice(0, 3), ['-Repair', '-Json', '-PlanId']) && flags.length === 4 && /^(?:[a-f0-9]{64}|install-[a-f0-9]+)$/i.test(flags[3]!)) return '132 file';
  }
  if (section === '137' && audit.previousInstaller) {
    const fileArgs = ['-File', audit.previousInstaller, '-Release', path.join(cwd, 'rel-b')];
    if (!sameArgs(tail.slice(0, 4), fileArgs) || !sameArgs(tail.slice(6, 10), ['-Library', 'none', '-NoPathChange', '-Yes'])) return null;
    if (sameArgs(tail.slice(4), ['-InstallRoot', path.join(cwd, 'prog1'), ...tail.slice(6, 10)]) ||
        sameArgs(tail.slice(4), ['-InstallRoot', path.join(cwd, 'prog2'), ...tail.slice(6, 10), '-Resume', 'finish'])) return '137 file';
  }
  return null;
}

function storeEvent(directory: string, event: Record<string, unknown>): void {
  fs.writeFileSync(path.join(directory, randomUUID() + '.json'), JSON.stringify(event) + '\n', { flag: 'wx' });
}

function startRuntimeAudit(configPath: string): void {
  const audit = JSON.parse(fs.readFileSync(configPath, 'utf8')) as RuntimeAudit;
  const selftest = /^[a-z0-9._-]*selftest\.ts$/i.test(path.basename(process.argv[1] ?? ''));
  const section = process.env['LIBRARY_SELFTEST_SECTIONS'] ?? '';
  delete process.env['DESKPOST_INSTALLER_POWERSHELL'];
  if (selftest && (section === '132' || section === '137')) process.env['DESKPOST_INSTALLER_POWERSHELL'] = audit.shell;

  const observe = (file: string, args: string[], options?: { cwd?: string; env?: NodeJS.ProcessEnv }): void => {
    if (!shellName.test(path.win32.basename(file))) return;
    const owner = selftest ? installerLaunchOwner(section, file, args, options?.cwd ?? process.cwd(), options?.env ?? process.env, audit) : null;
    storeEvent(audit.recorder, { kind: owner ? 'installer' : 'unexpected', owner: owner ?? section, executable: file, argv: args });
    if (!owner) throw Error('unexpected PowerShell launch: ' + file);
  };
  for (const name of ['spawn', 'spawnSync', 'execFile', 'execFileSync', 'exec', 'execSync'] as const) {
    const original = childProcess[name] as (...args: any[]) => unknown;
    const commandString = name === 'exec' || name === 'execSync';
    Object.assign(childProcess, {
      [name](file: string, ...rest: any[]) {
        const optionIndex = Array.isArray(rest[0]) ? 1 : 0;
        if (!commandString) observe(file, Array.isArray(rest[0]) ? rest[0] : [], rest[optionIndex]);
        else {
          const program = /^\s*(?:"([^"]+)"|'([^']+)'|([^\s]+))/.exec(file);
          if (program) observe(program[1] ?? program[2] ?? program[3]!, [file], rest[0]);
        }
        return original(file, ...rest);
      },
    });
  }
  syncBuiltinESMExports();
}

/** Keep installed utilities and ordinary OS discovery, giving the proof its own homes. */
export function proofEnvironment(directory: string, reader: string, identityHome = process.env['USERPROFILE'] || os.homedir()): NodeJS.ProcessEnv {
  const environment: NodeJS.ProcessEnv = {};
  const allowed = /^(?:SystemRoot|WINDIR|ComSpec|PATHEXT|SystemDrive|OS|ProgramFiles(?:\(x86\))?|ProgramW6432|CommonProgramFiles(?:\(x86\))?|ProgramData|ALLUSERSPROFILE|PROCESSOR_ARCHITECTURE|NUMBER_OF_PROCESSORS|LIBRARY_SELFTEST_PREVIOUS_INSTALLER|LIBRARY_SELFTEST_KERNEL)$/i;
  for (const [name, value] of Object.entries(process.env)) if (allowed.test(name)) environment[name] = value;
  const has = (file: string): boolean => fs.statSync(file, { throwIfNoEntry: false })?.isFile() === true;
  const entries = (process.env['PATH'] ?? '').split(path.delimiter).map(value => value.replace(/^"|"$/g, '')).filter(Boolean);
  const windows = environment['SystemRoot'] ?? 'C:/Windows';
  const gitExec = runSync('git', ['--exec-path'], process.env).stdout.trim();
  const gitShell = path.resolve(gitExec, '..', '..', '..', 'usr', 'bin');
  environment['PATH'] = [...new Set([path.dirname(process.execPath), ...entries, gitShell])]
    .filter(entry => ![...aliases, ...aliases.map(alias => alias.replace(/\.exe$/i, '') + '.cmd'),
      ...aliases.map(alias => alias.replace(/\.exe$/i, '') + '.bat'), 'deskpost.cmd', 'deskpost']
      .some(name => has(path.join(entry, name)))).join(path.delimiter);
  const scanner = process.env['DESKPOST_GITLEAKS'] || path.join(path.dirname(reader), '..', '..', 'bin', 'gitleaks.exe');
  if (has(scanner)) environment['DESKPOST_GITLEAKS'] = scanner;
  environment['DESKPOST_KERNEL'] = reader;
  environment['SystemRoot'] = windows;
  for (const [name, folder] of Object.entries({
    HOME: 'home', USERPROFILE: 'home', APPDATA: 'appdata', LOCALAPPDATA: 'localappdata',
    TEMP: 'temp', TMP: 'temp', TMPDIR: 'temp', CODEX_HOME: 'codex', CLAUDE_CONFIG_DIR: 'claude',
    LIBRARY_WORKSPACES: 'registry',
  })) {
    const target = path.join(directory, folder);
    fs.mkdirSync(target, { recursive: true });
    environment[name] = target;
  }
  const identitySource = path.join(identityHome, '.library');
  const identityTarget = path.join(environment['USERPROFILE']!, '.library');
  for (const filename of ['identity-denylist.txt', 'identity-allowlist.txt']) {
    const source = path.join(identitySource, filename);
    if (!has(source)) continue;
    fs.mkdirSync(identityTarget, { recursive: true });
    fs.copyFileSync(source, path.join(identityTarget, filename));
  }
  environment['GIT_CONFIG_GLOBAL'] = path.join(directory, 'home', '.gitconfig');
  environment['GIT_CONFIG_NOSYSTEM'] = '1';
  environment['LIBRARY_WORKSPACE'] = '';
  environment['LIBRARY_SEAT'] = '';
  environment['LIBRARY_SEAT_CLAIM'] = '';
  environment['DESKPOST_UPDATE_CHECK'] = '0';
  return environment;
}

function runSync(file: string, args: string[], env: NodeJS.ProcessEnv, cwd?: string) {
  return childProcess.spawnSync(file, args, { cwd, env, encoding: 'utf8', windowsHide: true, timeout: 30_000 });
}

const recorderSource = [
  'using System;',
  'using System.IO;',
  'using System.Web.Script.Serialization;',
  'public static class Recorder {',
  '  public static int Main(string[] argv) {',
  '    string dir = Environment.GetEnvironmentVariable("DESKPOST_SHELL_RECORDER");',
  '    if (String.IsNullOrEmpty(dir)) return 91;',
  '    string owner = Environment.GetEnvironmentVariable("DESKPOST_GATE_SECTION") ?? Environment.GetEnvironmentVariable("LIBRARY_SELFTEST_SECTIONS");',
  '    var message = new {kind="unexpected", owner=owner, executable=Environment.GetCommandLineArgs()[0], argv=argv};',
  '    File.WriteAllText(Path.Combine(dir, Guid.NewGuid().ToString() + ".json"), new JavaScriptSerializer().Serialize(message));',
  '    return 91;',
  '  }',
  '}',
].join('\n');

function makeStandIns(directory: string, env: NodeJS.ProcessEnv): string {
  const folder = path.join(directory, 'stand-ins');
  fs.mkdirSync(folder);
  const candidates = ['Framework64', 'Framework'].map(name => path.join(env['SystemRoot'] ?? 'C:/Windows', 'Microsoft.NET', name, 'v4.0.30319', 'csc.exe'));
  const compiler = candidates.find(file => fs.existsSync(file));
  if (!compiler) throw Error('Windows .NET Framework C# compiler is required to build the native launch recorder');
  const source = path.join(folder, 'Recorder.cs'), executable = path.join(folder, 'powershell.exe');
  fs.writeFileSync(source, recorderSource);
  const result = runSync(compiler, ['/nologo', '/target:exe', '/reference:System.Web.Extensions.dll', '/out:' + executable, source], env);
  if (result.status !== 0) throw Error('Could not build native launch recorder: ' + (result.error ?? result.stdout + result.stderr));
  for (const name of aliases.filter(name => name !== 'powershell.exe')) fs.copyFileSync(executable, path.join(folder, name));
  return folder;
}

function readEvents(directory: string): Record<string, unknown>[] {
  return fs.readdirSync(directory).filter(name => name.endsWith('.json'))
    .map(name => JSON.parse(fs.readFileSync(path.join(directory, name), 'utf8')) as Record<string, unknown>);
}

function probeResolution(env: NodeJS.ProcessEnv, directory: string, standIn?: string): void {
  fs.mkdirSync(directory);
  const checkEnv = { ...env, DESKPOST_SHELL_RECORDER: directory };
  const where = path.join(env['SystemRoot'] ?? 'C:/Windows', 'System32', 'where.exe');
  for (const name of aliases) {
    const located = runSync(where, [name], checkEnv, directory);
    const direct = runSync(name, ['direct-probe', name], checkEnv, directory);
    if (!standIn && located.status === 1 && (direct.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT') continue;
    if (standIn && located.status === 0 && direct.status === 91 &&
        located.stdout.trim().split(/\r?\n/).every(file => sameFile(path.dirname(file), standIn))) {
      const cmd = env['ComSpec'] ?? path.join(env['SystemRoot'] ?? 'C:/Windows', 'System32', 'cmd.exe');
      if (runSync(cmd, ['/d', '/c', name, 'shell-probe', name], checkEnv, directory).status === 91) continue;
    }
    throw Error('Unexpected PowerShell resolution for ' + name);
  }
  if (standIn && readEvents(directory).length !== 2 * aliases.length) throw Error('Missing direct or shell recorder events');
}

async function captureGate(cwd: string, args: string[], env: NodeJS.ProcessEnv, log: string): Promise<number> {
  const output = fs.openSync(log, 'wx');
  try {
    return await new Promise((resolve, reject) => {
      const running = childProcess.spawn(process.execPath, args, { cwd, env, windowsHide: true, stdio: ['ignore', output, output] });
      running.on('error', reject);
      running.on('close', code => resolve(code ?? 1));
    });
  } finally {
    fs.closeSync(output);
  }
}

function realWindowsPowerShell(): string {
  const shell = path.join(process.env['SystemRoot'] ?? 'C:/Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  if (!fs.statSync(shell, { throwIfNoEntry: false })?.isFile()) throw Error('The installer exceptions require Windows PowerShell at ' + shell);
  return fs.realpathSync(shell);
}

function gitFact(args: string[], env: NodeJS.ProcessEnv, cwd: string): string {
  const result = runSync('git', args, env, cwd);
  if (result.status !== 0) throw Error('git ' + args.join(' ') + ': ' + (result.error ?? result.stderr.trim()));
  return result.stdout.trim();
}

/** A cut must account for both installer sections with launches or their known prerequisite skips. */
export function installerDispositions(sectionsLog: string, installers: Record<string, unknown>[], tree: boolean, previous: boolean, requireBoth: boolean) {
  const installerSkips: string[] = [];
  let missingInstaller = false;
  const lines = sectionsLog.split(/\r?\n/);
  for (const [section, expected] of [[132, tree ? 5 : 0], [137, tree && previous ? 2 : 0]] as const) {
    const line = lines.find(row => row.startsWith('section ' + section + ': '));
    const count = installers.filter(event => String(event['owner']).startsWith(section + ' ')).length;
    if (!line && !requireBoth && !count) continue;
    const passed = line?.startsWith('section ' + section + ': PASS ');
    const skip137 = line?.startsWith('section 137: SKIP ') &&
      line.endsWith('SKIP section 137: requires compiled release tree and previous installer') ? line : undefined;
    const skip = section === 132 && passed ? 'section 132 installer: SKIP requires a compiled release tree' : skip137;
    if (expected ? !passed || count !== expected : !skip || count !== 0) missingInstaller = true;
    else if (!expected && skip) installerSkips.push(skip);
  }
  return { installerSkips, missingInstaller };
}

async function proveProfile(root: string, profile: string, base: string, reader: string, args: string[], sections: string | undefined, standIns?: string): Promise<number> {
  const folder = path.join(base, profile);
  fs.mkdirSync(folder);
  const env = proofEnvironment(folder, reader);
  if (standIns) env['PATH'] = standIns + path.delimiter + env['PATH'];
  probeResolution(env, path.join(folder, 'probe-events'), standIns);
  if (sections) env['LIBRARY_SELFTEST_SECTIONS'] = sections;
  const recorder = path.join(folder, 'launch-events');
  fs.mkdirSync(recorder);
  const audit: RuntimeAudit = { recorder, temporary: env['TEMP']!, shell: realWindowsPowerShell(),
    previousInstaller: env['LIBRARY_SELFTEST_PREVIOUS_INSTALLER'] };
  const runtime = path.join(folder, 'runtime.json');
  fs.writeFileSync(runtime, JSON.stringify(audit));
  env['DESKPOST_PROOF_RUNTIME'] = runtime;
  env['DESKPOST_SHELL_RECORDER'] = recorder;
  env['NODE_OPTIONS'] = '--import=' + pathToFileURL(fileURLToPath(import.meta.url)).href;

  const facts = {
    profile, node: process.version, git: gitFact(['--version'], env, root),
    reader, readerVersion: runSync(reader, ['--version'], env, root).stdout.trim(),
    head: gitFact(['rev-parse', 'HEAD'], env, root), index: gitFact(['write-tree'], env, root),
    stagedPaths: gitFact(['diff', '--cached', '--name-only'], env, root).split('\n').filter(Boolean),
    args, sections, shell: audit.shell, earlierInstaller: audit.previousInstaller ?? null,
  };
  fs.writeFileSync(path.join(folder, 'inputs.json'), JSON.stringify(facts, null, 2) + '\n');
  const began = performance.now();
  console.log(profile + ': running ' + args.join(' ') + ' (' + folder + ')');
  const log = path.join(folder, 'gate.log');
  const status = await captureGate(root, args, env, log);
  const seconds = (performance.now() - began) / 1000;
  const output = fs.readFileSync(log, 'utf8');
  const events = readEvents(recorder);
  const unexpected = events.filter(event => event['kind'] !== 'installer');
  const installers = events.filter(event => event['kind'] === 'installer');
  const tierSummary = output.split(/\r?\n/).findLast(line => /^(?:commit|cut) tier:/.test(line));
  const sectionLogs = fs.readdirSync(audit.temporary)
    .filter(name => name.startsWith('deskpost-gate-'))
    .map(name => path.join(audit.temporary, name, 'sections.log'))
    .filter(file => fs.existsSync(file))
    .map(file => fs.readFileSync(file, 'utf8'));
  const sectionsLog = sectionLogs.sort((a, b) => b.split('\n').length - a.split('\n').length)[0] ?? '';
  if (sectionsLog) fs.writeFileSync(path.join(folder, 'sections.log'), sectionsLog);
  const compiled = env['LIBRARY_SELFTEST_KERNEL'];
  const tree = Boolean(compiled && !/\s/.test(compiled) && /\.exe$/i.test(compiled) &&
    fs.existsSync(path.join(path.dirname(path.dirname(path.resolve(compiled))), 'release.json')));
  const previous = Boolean(audit.previousInstaller && fs.existsSync(audit.previousInstaller));
  const { installerSkips, missingInstaller } = installerDispositions(sectionsLog, installers, tree, previous, args[2] === 'cut');
  if (missingInstaller) console.log('A required installer disposition is missing or inconsistent with the recorded launches.');
  const verdict = status === 0 && !unexpected.length && (!!sections || !!tierSummary && /\b0 failed\b/.test(tierSummary)) && !missingInstaller ? 0 : 1;
  const receipt = { status, verdict, seconds, summary: tierSummary, installers, installerSkips, unexpected };
  fs.writeFileSync(path.join(folder, 'receipt.json'), JSON.stringify(receipt, null, 2) + '\n');
  if (tierSummary) console.log(tierSummary);
  if (sections) console.log(output.trim());
  console.log('unexpected PowerShell launches: ' + unexpected.length);
  console.log('installer invocations: ' + installers.map(event => event['owner']).join(', '));
  for (const skip of installerSkips) console.log(skip);
  console.log(profile + ': gate exit ' + status + ', proof exit ' + verdict + ', ' + seconds.toFixed(2) + ' seconds');
  return verdict;
}

async function driver(argv: string[]): Promise<number> {
  if (process.platform !== 'win32') throw Error('The launch recorder proof runs on Windows');
  const [mode, selection, evidenceFlag, evidence] = argv;
  const selfTest = mode === '--self-test';
  if (!(selfTest && argv.length === 1 || argv.length === 4 && evidenceFlag === '--evidence' && evidence &&
      (mode === '--tier' && (selection === 'commit' || selection === 'cut') || mode === '--sections' && /^\d+(?:,\d+)*$/.test(selection ?? '')))) {
    throw Error('Use --tier commit|cut --evidence <new-folder>, --sections <list> --evidence <new-folder>, or --self-test');
  }
  if (mode === '--tier' && selection === 'cut' && process.env['LIBRARY_SELFTEST_KERNEL']) {
    throw Error('Compiled installer proof (sections 132 and 137) belongs to the release unit');
  }
  const environmentBefore = JSON.stringify(process.env);
  const reader = runInstalledProcess(null);
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const base = selfTest ? fs.mkdtempSync(path.join(os.tmpdir(), 'deskpost-shell-proof-')) : path.resolve(evidence!);
  if (!selfTest) fs.mkdirSync(base);
  const audit = auditGateShells(root);
  fs.writeFileSync(path.join(base, 'static-audit.json'), JSON.stringify(audit, null, 2) + '\n');
  const absolute = audit.unexpected.filter(row => row.absolute).length;
  console.log('absolute PowerShell launches: ' + absolute);
  if (audit.unexpected.length) throw Error('Unlisted PowerShell launch sites: ' + JSON.stringify(audit.unexpected));
  if (selfTest) {
    const env = proofEnvironment(base, reader);
    probeResolution(env, path.join(base, 'absent'));
    const standIns = makeStandIns(base, env);
    env['PATH'] = standIns + path.delimiter + env['PATH'];
    probeResolution(env, path.join(base, 'stand-in-probes'), standIns);
    console.log('launch recorder: verified');
    const negative = path.join(base, 'negative-control');
    fs.mkdirSync(negative);
    const result = runSync('powershell.exe', ['planted-launch'], { ...env, DESKPOST_SHELL_RECORDER: negative }, base);
    if (result.status !== 91 || readEvents(negative).length !== 1) throw Error('A planted launch went unrecorded');
    console.log('unexpected launch: detected');
    if (JSON.stringify(process.env) !== environmentBefore) throw Error('Parent environment changed');
    console.log('parent environment: unchanged');
    console.log('evidence: ' + base);
    return 0;
  }
  const sections = mode === '--sections' ? selection : undefined;
  const args = sections ? ['kernel/test/run-parallel.ts', '--require-sections', sections, '--keep-logs'] : ['tools/gate.ts', '--tier', selection!];
  const absent = await proveProfile(root, 'unreachable', base, reader, args, sections);
  if (sections) return absent;
  const standIns = makeStandIns(base, proofEnvironment(path.join(base, 'compiler'), reader));
  const recorded = await proveProfile(root, 'recording', base, reader, args, undefined, standIns);
  return absent || recorded;
}

const runtimeConfig = process.env['DESKPOST_PROOF_RUNTIME'];
if (runtimeConfig) startRuntimeAudit(runtimeConfig);
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  try { process.exitCode = await driver(process.argv.slice(2)); }
  catch (error) { console.error(String(error)); process.exitCode = 1; }
}
