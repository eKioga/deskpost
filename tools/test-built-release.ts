// Run the shipped installers in a disposable home and Library.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { readZipEntries } from '../kernel/src/releaseaudit.ts';

const systemPath = '/usr/bin:/bin';
const registrations = ['.claude/settings.local.json', '.codex/hooks.json', '.codex/config.toml', '.mcp.json'];
const hardStopPoints = ['registrations-refreshed', 'current-moved-aside', 'current-swapped'] as const;
const expectedCases = ['isolated-install', 'discovered-upgrade', 'older-doctor', 'references-after-removal', 'conflicting-stamp'];

function child(file: string, args: string[], cwd: string, env: NodeJS.ProcessEnv, input = '') {
  console.log(JSON.stringify({ file, args, cwd }));
  const result = spawnSync(file, args, { cwd, env, encoding: 'utf8', input, timeout: 180_000, maxBuffer: 8 * 1024 * 1024, windowsHide: true });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stdout.write(result.stderr);
  if (result.error) throw result.error;
  assert.notEqual(result.status, null, file + ' terminated by ' + result.signal);
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

type Result = ReturnType<typeof child>;

function successful(result: Result, label: string) {
  assert.equal(result.status, 0, label + ' failed');
  return result.stdout;
}

export function requireOlderDoctor(result: Result) {
  assert.equal(result.status, 0, 'older doctor before re-init exited nonzero');
  assert.equal(JSON.parse(result.stdout).failed, 0, 'older doctor before re-init reported failures');
}

export function requireStampRefusal(result: Result) {
  assert(result.status !== 0 && /already installed from a different archive|differs from the release/.test(result.stdout + result.stderr),
    'installer must refuse the conflicting archive stamp');
}

export type ProofPlatform = 'Linux' | 'Windows';

export function requireComplete(cases: readonly string[], platform: ProofPlatform = 'Linux') {
  assert.deepEqual(cases, expectedCases, 'incomplete ' + platform + ' proof');
}

export function formatProofReceipt(platform: ProofPlatform, previous: string, candidate: string): string {
  return platform.toUpperCase() + ' PROOFS PASSED (' + expectedCases.length + '): ' +
    previous + ' → ' + candidate + ': ' + expectedCases.join(', ');
}

function json(file: string) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function contains(parent: string, child: string) {
  const relative = path.relative(parent, child);
  return relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative);
}

export function overlaps(a: string, b: string) {
  return contains(a, b) || contains(b, a);
}

function release(folder: string, platform: string, candidate = false) {
  const root = fs.realpathSync(folder);
  const sums = path.join(root, 'SHA256SUMS');
  const installer = path.join(root, platform.startsWith('win-') ? 'install.ps1' : 'install.sh');
  for (const file of [sums, installer]) assert(fs.lstatSync(file).isFile(), file + ': expected a regular file');
  const suffix = '-' + platform + '.zip';
  const matches = [...fs.readFileSync(sums, 'utf8').matchAll(/^([0-9a-f]{64})[ \t]+\*?(deskpost-[0-9A-Za-z.+-]+\.zip)[ \t]*\r?$/gm)]
    .filter((match) => match[2]?.endsWith(suffix) && match[2].length > "deskpost-".length + suffix.length);
  assert.equal(matches.length, 1, root + ': expected exactly one host archive checksum');
  const match = matches[0];
  assert(match?.[1] && match[2], root + ": missing archive checksum or name");
  const [, sha, name] = match;
  const version = name.slice('deskpost-'.length, -suffix.length);
  assert(/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.+-]+)?$/.test(version), root + ': invalid version ' + version);
  const archive = path.join(root, name);
  assert(fs.lstatSync(archive).isFile(), archive + ': expected a regular file');
  assert.equal(createHash('sha256').update(fs.readFileSync(archive)).digest('hex'), sha, archive + ': checksum mismatch');
  const member = name.slice(0, -4) + '/release.json';
  const entries = readZipEntries(archive);
  if (candidate) {
    const prefix = name.slice(0, -4) + '/';
    assert(entries.every(entry => entry.path.startsWith(prefix)), archive + ': a member is outside the release root');
    const scripts = entries.filter(entry => /\.ps(?:1|m1|d1)$/i.test(entry.path));
    assert.deepEqual(scripts.map(entry => entry.path), [prefix + 'install.ps1'], archive + ': unexpected PowerShell archive members');
    const bootstrap = scripts[0]!.bytes.toString('utf8');
    assert(/['"]bin\\library\.exe['"]/.test(bootstrap) && /['"]install['"]/.test(bootstrap) &&
      /Invoke-Program \$exe \$arguments/.test(bootstrap), archive + ': Windows bootstrap does not forward to library.exe install');
  }
  const manifests = entries.filter((entry) => entry.path === member);
  const [entry] = manifests;
  assert(manifests.length === 1 && entry, archive + ': expected exactly one ' + member);
  const manifest = JSON.parse(entry.bytes.toString('utf8'));
  console.log(JSON.stringify({ archive, manifestMember: member, read: 'in-process' }));
  assert.equal(manifest.platform, platform, archive + ': manifest platform mismatch');
  assert.equal(manifest.plugin_version, version, archive + ': manifest version mismatch');
  const sources = registrationSources(file => {
    const memberPath = name.slice(0, -4) + '/' + file;
    const members = entries.filter(candidate => candidate.path === memberPath);
    assert(members.length === 1 && members[0], archive + ': expected exactly one ' + memberPath);
    return members[0].bytes.toString('utf8');
  });
  return { root, archive, installer, sha, version, manifest, sources };
}

type Fields = {
  type?: string;
  command?: string;
  args?: string[] | string;
  commandWindows?: string;
  timeout?: number;
  statusMessage?: string;
};

type Registration = Fields & {
  file: string;
  name: string;
  matcher?: string;
  action?: string;
};

type HookDocument = { hooks?: Record<string, { matcher?: string; hooks: Fields[] }[]> };

const claudeScripts: Record<string, string> = {
  'Guard-BasicMemoryRead.ps1': 'basic-memory-read',
  'Guard-ShelfBookRead.ps1': 'shelf-read',
  'Guard-ShellShelfRead.ps1': 'shell-shelf-read',
  'Add-SearchHitReminder.ps1': 'search-hit',
  'Get-VirtualDeskContext.ps1': 'desk-context',
  'Restore-CompactedGuidance.ps1': 'compact-clear',
  'Get-SeatStartContext.ps1': 'seat-start',
  'Guard-SettingsIntegrity.ps1': 'settings-integrity',
};

const codexTokens: Record<string, { action: string; readerPrefix?: boolean; checkpointQuote?: boolean }> = {
  __BASIC_MEMORY_GUARD_COMMAND__: { action: 'basic-memory-read' },
  __PATCH_GUARD_COMMAND__: { action: 'shelf-read', readerPrefix: true },
  __SHELL_GUARD_COMMAND__: { action: 'shell-shelf-read', readerPrefix: true },
  __DESK_CONTEXT_COMMAND__: { action: 'desk-context', readerPrefix: true },
  __COMPACT_CLEAR_COMMAND__: { action: 'compact-clear' },
  __SEAT_START_COMMAND__: { action: 'seat-start' },
  __SEARCH_HIT_COMMAND__: { action: 'search-hit', readerPrefix: true },
  __COMPUTER_USE_GUARD_COMMAND__: { action: 'computer-use', checkpointQuote: true },
  __CHECKPOINT_COMMAND__: { action: 'checkpoint', checkpointQuote: true },
  __CHECKPOINT_WINDOWS_COMMAND__: { action: 'checkpoint', checkpointQuote: true },
};

const claudeFile = '.claude/settings.local.json';
const claudeCli = '${CLAUDE_PROJECT_DIR}/kernel/src/cli.ts';
const claudeCheckpoint = {
  type: 'command',
  command: 'node',
  args: [claudeCli, 'hook', 'checkpoint'],
} satisfies Fields;

function hookEntries(file: string, content: string): Registration[] {
  const document: HookDocument = JSON.parse(content);
  return Object.entries(document.hooks ?? {}).flatMap(([name, groups]) =>
    groups.flatMap(({ matcher, hooks }) => hooks.map(hook => ({ ...hook, file, name, matcher }))));
}

function codexServers(file: string, content: string): Registration[] {
  // Generated project configs use basic strings and single-line arrays of basic strings.
  const servers: Registration[] = [];
  let server: Registration | undefined;
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (trimmed.startsWith('[')) {
      const header = /^\[mcp_servers\.([\w-]+|"[^"]+"|'[^']+')\]$/.exec(trimmed)?.[1];
      assert(header || !/^\[\[?\s*mcp_servers\s*[.\]]/.test(trimmed),
        file + ': unsupported MCP server table ' + trimmed);
      const name = header?.replace(/^["']|["']$/g, '');
      server = name ? { file, name } : undefined;
      if (server) servers.push(server);
    }
    const assignment = /^(command|args)\s*=\s*(.*)$/.exec(trimmed);
    if (server && assignment) {
      const field = assignment[1] as 'command' | 'args';
      assert(server[field] === undefined, label(server) + ': duplicate ' + field);
      try {
        if (field === 'command') server.command = JSON.parse(assignment[2]!);
        else server.args = JSON.parse(assignment[2]!);
      } catch {
        assert.fail(label(server) + ': invalid ' + field + ' in generated TOML');
      }
    }
  }
  return servers;
}

function hookProgram(command: string, windows: boolean) {
  const text = command.replace(windows ? /^&\s+/ : /^$/, '');
  // The POSIX checkpoint literal joins quoted segments with "'" and PowerShell doubles a literal quote.
  const match = /^(?:"([^"]*)"|'((?:[^']|'"'"'|'')*)'|([^\s"']+))(?:\s+|$)/.exec(text);
  const target = match?.[1] ?? match?.[2]?.replace(windows ? /(['\u2018\u2019\u201a\u201b])\1/g : /'"'"'/g, windows ? '$1' : "'") ?? match?.[3];
  return { target, tail: match && text.slice(match[0].length).trim() };
}

function registrationCommands(file: string, content: string): Registration[] {
  if (file === '.codex/config.toml') return codexServers(file, content);
  if (file === '.mcp.json') {
    const document = JSON.parse(content);
    return Object.entries<Fields>(document.mcpServers ?? {}).map(([name, { command, args }]) => ({
      file, name, command, args,
    }));
  }
  return hookEntries(file, content).map(entry => {
    const tail = hookProgram(entry.command ?? '', entry.command?.startsWith('& ') ?? false).tail;
    const action = (tail ? /^hook\s+(\S+)/.exec(tail)?.[1] : undefined)
      ?? (Array.isArray(entry.args) && entry.args[0] === 'hook' ? entry.args[1] : undefined);
    return { ...entry, action };
  });
}

function label({ file, name, matcher, action }: Registration) {
  return file + ' ' + name + (matcher === undefined ? '' : ' matcher ' + JSON.stringify(matcher)) +
    (action === undefined ? '' : ' hook ' + action);
}

const fields = ['file', 'name', 'matcher', 'action', 'type', 'command', 'args', 'commandWindows', 'timeout', 'statusMessage'] as const;

function signature(entry: Registration) {
  return JSON.stringify(Object.fromEntries(fields.map(field => [field, entry[field]])));
}

function unmatched(entries: Registration[], against: Registration[]) {
  const counts = new Map<string, number>();
  for (const entry of against) {
    const key = signature(entry);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return entries.filter(entry => {
    const key = signature(entry);
    const count = counts.get(key) ?? 0;
    if (count === 0) return true;
    counts.set(key, count - 1);
    return false;
  });
}

function compareRegistrations(expected: Registration[], actual: Registration[], context: string) {
  const missing = unmatched(expected, actual);
  const extra = unmatched(actual, expected);
  for (const entry of missing) {
    const sameEvent = extra.filter(other => entry.file === other.file && entry.name === other.name);
    const candidate = sameEvent.find(other => entry.matcher === other.matcher && entry.action === other.action)
      ?? sameEvent.find(other => entry.action !== undefined && entry.action === other.action)
      ?? sameEvent.find(other => entry.matcher === other.matcher);
    assert(candidate, context + ': ' + label(entry) + ': missing registration entry');
    const field = fields.find(key => JSON.stringify(entry[key]) !== JSON.stringify(candidate[key]));
    assert.fail(context + ': ' + label(entry) + ': ' + field + ' expected ' + JSON.stringify(entry[field!]) +
      ', found ' + JSON.stringify(candidate[field!]));
  }
  for (const entry of extra) assert.fail(context + ': ' + label(entry) + ': unexpected registration entry');
}

function legacyClaudeAction(entry: Registration): string | undefined {
  if (entry.command !== 'powershell.exe' || !Array.isArray(entry.args)) return;
  const script = /^\$\{CLAUDE_PROJECT_DIR\}\/\.claude\/hooks\/([\w-]+\.ps1)$/.exec(entry.args.at(-1) ?? '')?.[1];
  const flags = JSON.stringify(entry.args.slice(0, -1));
  if (script && (flags === '["-File"]' || flags === '["-NoProfile","-ExecutionPolicy","Bypass","-File"]')) {
    return claudeScripts[script];
  }
}

function compiledClaudeProgram(target: string) {
  return target === 'library' || (path.posix.isAbsolute(target) && target.endsWith('/bin/library'));
}

function claudeAction(entry: Registration): string {
  const { command = '', args } = entry;
  const prefix = label(entry) + ': ';
  const legacy = legacyClaudeAction(entry);
  if (legacy) return legacy;

  let hookArgs: string[] | string | undefined = args;
  if (command === 'node') {
    assert(Array.isArray(args) && args.length === 3 && args[0] === claudeCli,
      prefix + 'invalid archive node args ' + JSON.stringify(args));
    hookArgs = args.slice(1);
  } else if (command !== 'powershell.exe' && args === undefined) {
    const shell = /^(library|"([^"\x60$\\\r\n]+)") hook (\S+)$/.exec(command);
    assert(shell && compiledClaudeProgram(shell[2] ?? shell[1]!),
      prefix + 'invalid archive hook command ' + JSON.stringify(command));
    hookArgs = ['hook', shell[3]!];
  } else {
    assert(command === 'powershell.exe' || compiledClaudeProgram(command),
      prefix + 'unknown archive hook command ' + JSON.stringify(command));
  }
  const action = Array.isArray(hookArgs) && hookArgs.length === 2 && hookArgs[0] === 'hook' ? hookArgs[1] : undefined;
  assert(command !== 'powershell.exe' && action &&
    (action === 'checkpoint' || Object.values(claudeScripts).includes(action)),
  prefix + 'invalid archive hook args ' + JSON.stringify(args ?? hookArgs));
  return action;
}

export function registrationSources(read: (file: string) => string): Registration[] {
  const claude = hookEntries(claudeFile, read('.claude/settings.json'))
    .map(entry => ({ ...entry, action: claudeAction(entry) }));
  const codex = hookEntries('.codex/hooks.json', read('.codex/hooks.template.json')).map(entry => {
    const token = codexTokens[entry.command ?? ''];
    assert(token, label(entry) + ': unknown archive command token ' + entry.command);
    return { ...entry, action: token.action };
  });
  const configFile = '.codex/config.toml';
  const servers = codexServers(configFile, read('.codex/workspace-config.template.toml'));
  assert(servers.some(server => server.name === 'validated-book-reader'),
    configFile + ' validated-book-reader: missing archive registration entry');
  // The archive deliberately leaves both launch fields as placeholders. Check before expanding.
  for (const server of servers) {
    assert.equal(server.command, 'powershell.exe', label(server) + ': unexpected archive command');
    assert.equal(server.args, '__VALIDATED_READER_ARGS__', label(server) + ': unexpected archive args placeholder');
  }
  return [...claude, ...codex, ...servers, { file: '.mcp.json', name: 'validated-book-reader' }];
}

// ca463d69 added exactly these Claude source entries in 1.7.1, retained in 1.7.2.
const sourceExceptions = [{
  change: '1.7.1 Claude checkpoint registrations (ca463d69)',
  before: ['1.6.1', '1.7.0'],
  after: ['1.7.1', '1.7.2'],
  added: ['PostToolUse', 'UserPromptSubmit', 'Stop'].map(name => ({
    file: claudeFile, name, action: 'checkpoint', ...claudeCheckpoint,
  })),
}];

function compareVersionCores(first: string, second: string): number {
  const firstCore = first.split(/[-+]/, 1)[0]!.split('.').map(part => BigInt(part));
  const secondCore = second.split(/[-+]/, 1)[0]!.split('.').map(part => BigInt(part));
  for (let part = 0; part < 3; part++) {
    const left = firstCore[part]!;
    const right = secondCore[part]!;
    if (left !== right) return left > right ? 1 : -1;
  }
  return 0;
}

// Decoded Claude settings from v1.7.2, including the original PowerShell flags.
const shippedClaude172: Registration[] = [
  ...([
    ['PreToolUse', 'Guard-BasicMemoryRead.ps1', 'mcp__basic-memory__.*'],
    ['PreToolUse', 'Guard-ShelfBookRead.ps1', 'Read|Grep|Glob|Write|Edit'],
    ['PreToolUse', 'Guard-ShellShelfRead.ps1', 'Bash|PowerShell'],
    ['PostToolUse', 'Add-SearchHitReminder.ps1',
      'mcp__validated-book-reader__discover_book_pages|mcp__validated-book-reader__search_open_books|Bash|PowerShell'],
    ['UserPromptSubmit', 'Get-VirtualDeskContext.ps1'],
    ['PostCompact', 'Restore-CompactedGuidance.ps1'],
    ['SessionStart', 'Restore-CompactedGuidance.ps1'],
    ['SessionStart', 'Get-SeatStartContext.ps1'],
    ['ConfigChange', 'Guard-SettingsIntegrity.ps1', 'project_settings|local_settings'],
  ] as const).map(([name, script, matcher]) => ({
    file: claudeFile, name, matcher, action: claudeScripts[script], type: 'command', command: 'powershell.exe',
    args: ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', '${CLAUDE_PROJECT_DIR}/.claude/hooks/' + script],
  })),
  ...sourceExceptions[0]!.added,
];

export function compareRegistrationSources(a: { version: string; sources: Registration[] }, b: typeof a) {
  const exceptions = sourceExceptions.filter(change => change.before.includes(a.version) && change.after.includes(b.version));
  // 622b02ae changed nine launches from PowerShell to the source CLI after 1.7.2.
  const claude = a.sources.filter(entry => entry.file === claudeFile);
  const convert = a.version.split('+', 1)[0] === '1.7.2';
  if (convert) {
    compareRegistrations(shippedClaude172, claude, 'predecessor ' + a.version + ' is not the shipped 1.7.2 Claude roster');
    assert(compareVersionCores(b.version, a.version) > 0,
      'archive roster ' + a.version + ' → ' + b.version + ': candidate version core must be greater');
  }
  const expected = [
    ...a.sources.map(entry => convert && entry.file === claudeFile && legacyClaudeAction(entry)
      ? { ...entry, command: 'node', args: [claudeCli, 'hook', entry.action!] }
      : entry),
    ...exceptions.flatMap(change => change.added),
  ];
  compareRegistrations(expected, b.sources, 'archive roster ' + a.version + ' → ' + b.version +
    exceptions.map(change => ' (' + change.change + ')').join(''));
}

function portable(file: string) {
  return file.split(path.sep).join('/');
}

export function expectedRegistrations(sources: Registration[], workspace: string, install: string, windows = false): Registration[] {
  const program = portable(path.join(install, 'current', 'bin', 'library'));
  const readerArgs = ['mcp', 'serve', '--state-directory', portable(path.join(workspace, '.claude'))];
  return sources.map(entry => {
    const { file, name, matcher, action, type, timeout, statusMessage } = entry;
    if (file === '.mcp.json' || file === '.codex/config.toml') return { file, name, command: program, args: readerArgs };
    const hook = { file, name, matcher, action, type, timeout, statusMessage };
    if (file === claudeFile) return windows
      ? { ...hook, type: 'command', command: program + '.exe', args: ['hook', action!] }
      : { ...hook, type: 'command', command: `"${program}" hook ${action}` };

    function launch(token: string, windowsField: boolean) {
      const binding = codexTokens[token];
      assert(binding, label(entry) + ': unknown archive ' + (windowsField ? 'commandWindows' : 'command') + ' token ' + token);
      const powerShell = binding.checkpointQuote ? windowsField : windows;
      const quoted = powerShell
        ? "& '" + program.replace(/['\u2018\u2019\u201a\u201b]/g, quote => quote + quote) + "'"
        : binding.checkpointQuote ? "'" + program.replaceAll("'", "'\"'\"'") + "'"
        : '"' + program + '"';
      const prefix = binding.readerPrefix ? ' --reader-tool-prefix mcp__validated_book_reader__' : '';
      return quoted + ' hook ' + binding.action + prefix;
    }
    return {
      ...hook,
      command: launch(entry.command!, false),
      commandWindows: entry.commandWindows === undefined ? undefined : launch(entry.commandWindows, true),
    };
  });
}

export function readReferences(workspace: string, install: string, expected: Registration[], checkpoint: string, windows = false) {
  const current = path.join(install, 'current');
  const active = fs.realpathSync(current);
  const context = checkpoint + ' (' + workspace + ')';
  const measured = registrations.flatMap(file => {
    const registration = path.join(workspace, file);
    if (fs.existsSync(registration)) return registrationCommands(file, fs.readFileSync(registration, 'utf8'));
    const entry = expected.find(reference => reference.file === file);
    assert(!entry, context + ': ' + (entry ? label(entry) : file) + ': missing registration file');
    return [];
  });

  for (const entry of measured) {
    const isHook = entry.file === '.codex/hooks.json' || (!windows && entry.file === claudeFile);
    const targets = isHook
      ? [['command', hookProgram(entry.command ?? '', entry.command?.startsWith('& ') ?? false).target],
        ...(entry.commandWindows === undefined ? [] : [['commandWindows', hookProgram(entry.commandWindows, true).target]])]
      : [['command', entry.command]];
    for (const [field, executable] of targets) {
      const prefix = context + ': ' + label(entry) + ': ' + field + ' ';
      assert(typeof executable === 'string' && executable, prefix + 'missing program reference');
      const target = path.normalize(executable);
      assert(!contains(path.join(install, 'versions'), target), prefix + 'version-bound program reference: ' + executable);
      assert(executable === portable(target) && target !== current && contains(current, target),
        prefix + 'target outside current: ' + executable);
      const binary = windows && !target.endsWith('.exe') ? target + '.exe' : target;
      assert(fs.existsSync(binary), prefix + 'unresolved program reference: ' + executable);
      const resolved = fs.realpathSync(binary);
      assert(resolved !== active && contains(active, resolved), prefix + 'program reference escapes current: ' + executable);
    }
  }
  compareRegistrations(expected, measured, context);
  assert(measured.length > 0, context + ': no program references were measured');
  console.log(JSON.stringify({ checkpoint, workspace, registrations: measured }));
  return measured;
}

export function proofOptions(args: string[]) {
  const { values } = parseArgs({ args, options: {
    release: { type: 'string', multiple: true }, 'previous-release': { type: 'string', multiple: true },
    work: { type: 'string', multiple: true }, 'windows-hard-stop': { type: 'boolean' },
  } });
  function exactlyOne(option: 'previous-release' | 'release' | 'work') {
    const entries = values[option];
    const value = entries?.[0];
    assert(entries?.length === 1 && value, 'expected exactly one nonempty --' + option);
    return value;
  }
  return { previousRelease: exactlyOne('previous-release'), release: exactlyOne('release'), work: exactlyOne('work'), ...(values['windows-hard-stop'] ? { windowsHardStop: true } : {}) };
}

export function resolveWork(requested: string) {
  const absolute = path.resolve(requested);
  const parent = fs.realpathSync(path.dirname(absolute));
  const work = path.join(parent, path.basename(absolute));
  const bin = path.join(work, 'bin');
  assert(!bin.includes(path.delimiter), 'resolved fixture bin contains a ' +
    (path.delimiter === ':' ? 'colon' : 'semicolon') + ': ' + bin);
  return { work, parent, bin };
}

export function requireHookRender(actual: Buffer, baseline: Buffer, label: string) {
  assert(actual.equals(baseline), label + ': hook bytes differ from fresh render');
  console.log(label + ': hook bytes match fresh render');
}

export function requireRollbackDoctor(marker: string, baseline: Buffer, doctor: () => Result) {
  assert(fs.readFileSync(marker).equals(baseline), 'rollback changed the B workspace marker before A doctor');
  console.log('Rollback preserved B workspace marker bytes before A doctor');
  requireOlderDoctor(doctor());
  console.log('Older doctor before re-init: zero failures');
}

function linuxFixture(work: string) {
  const bin = path.join(work, 'bin');
  const home = path.join(work, 'home');
  const tmp = path.join(work, 'tmp');
  const cwd = path.join(work, 'neutral');
  const install = path.join(work, 'program');
  const workspace = path.join(work, 'fixture-library');
  const registry = path.join(work, 'registry');
  const shim = path.join(bin, 'deskpost');
  const current = path.join(install, 'current');
  const record = path.join(install, 'current.json');
  const marker = path.join(workspace, '.library/workspace.json');
  const hooks = path.join(workspace, '.claude/settings.local.json');
  for (const dir of [home, tmp, cwd, registry]) fs.mkdirSync(dir);
  const env = { HOME: home, TMPDIR: tmp, TMP: tmp, TEMP: tmp, PATH: bin + ':' + systemPath, LANG: 'C',
    LIBRARY_WORKSPACES: registry, DESKPOST_BIN_DIR: bin, DESKPOST_UPDATE_CHECK: '0', DESKPOST_PLUGIN: '0' };

  function installer(input: ReturnType<typeof release>, overrides: NodeJS.ProcessEnv = {}) {
    return child('/bin/sh', [input.installer], cwd, { ...env, DESKPOST_RELEASE: input.root, ...overrides });
  }
  function deskpost(...args: string[]) {
    return child(shim, args, cwd, env);
  }
  function active(input: ReturnType<typeof release>, previous: string) {
    const expected = path.join(install, 'versions', input.version);
    assert.equal(fs.readlinkSync(current), expected, 'current targets the wrong version');
    for (const alias of [shim, path.join(bin, 'library')]) {
      assert.equal(fs.readlinkSync(alias), path.join(current, 'bin/library'), 'unstable command link');
      assert.equal(fs.realpathSync(alias), path.join(expected, 'bin/library'), 'command resolves to the wrong binary');
    }
    const actual = json(record);
    assert.equal(actual.version, input.version, 'wrong active version record');
    assert.equal(actual.previous, previous, 'wrong previous version record');
    assert.equal(actual.archive_sha256, input.sha, 'wrong active archive record');
    const version = JSON.parse(successful(deskpost('--version'), 'compiled shim version'));
    assert.equal(version.compiled, true, 'shim is not a compiled binary');
    for (const field of ['plugin_version', 'binary_version', 'workspace_schema']) {
      assert.equal(version[field], input.manifest[field], 'shim manifest mismatch: ' + field);
    }
    console.log(JSON.stringify({ active: input.version, previous, shim, binary: fs.realpathSync(shim) }));
  }
  function references(input: ReturnType<typeof release>, directory: string, checkpoint: string) {
    return readReferences(directory, install, expectedRegistrations(input.sources, directory, install), checkpoint);
  }
  function init(input: ReturnType<typeof release>, directory: string, checkpoint: string) {
    successful(deskpost('init', directory, '--json'), 'plain init');
    assert.equal(json(path.join(directory, '.library/workspace.json')).program_version, input.version,
      'workspace marker did not refresh');
    references(input, directory, checkpoint);
  }

  return { install, workspace, shim, current, record, marker, hooks, installer, deskpost, active, references, init };
}

async function run() {
  const options = proofOptions(process.argv.slice(2));
  const windows = process.platform === 'win32';
  assert(windows ? process.arch === 'x64' : process.platform === 'linux' && ['x64', 'arm64'].includes(process.arch),
    'unsupported release proof host');
  const { work, parent } = resolveWork(options.work);
  const platform = windows ? 'win-x64' : 'linux-' + process.arch;
  const a = release(options.previousRelease, platform);
  const b = release(options.release, platform, true);
  assert(a.version !== b.version && !overlaps(a.root, b.root), 'expected distinct releases in separate directories');
  assert(!overlaps(work, a.root) && !overlaps(work, b.root), 'work overlaps a release input');
  for (let ancestor = parent; ; ancestor = path.dirname(ancestor)) {
    assert(!fs.existsSync(path.join(ancestor, '.library', 'workspace.json')), 'work is inside a Library');
    if (path.dirname(ancestor) === ancestor) break;
  }
  compareRegistrationSources(a, b);
  if (windows) {
    const systemRoot = windowsProofSystemRoot(work);
    return options.windowsHardStop ? runWindowsHardStops(work, a, b, systemRoot) : runWindows(work, a, b, systemRoot);
  }
  assert(!options.windowsHardStop, '--windows-hard-stop requires Windows');
  for (const dir of systemPath.split(':')) {
    for (const executable of ['deskpost', 'library']) {
      assert(!fs.existsSync(path.join(dir, executable)), 'foreign ' + executable + ' on system PATH in ' + dir);
    }
  }

  fs.mkdirSync(work, { mode: 0o700 });
  const { install, workspace, shim, current, record, marker, hooks, installer, deskpost, active, references, init } =
    linuxFixture(work);
  const cases: string[] = [];

  function doctor() {
    return deskpost('doctor', '--workspace', workspace, '--json');
  }
  function upgrade() {
    const stdout = successful(installer(b), 'upgrade');
    assert(stdout.includes('installed at ' + install + ' (found from ' + shim + ')'), 'installer did not discover the fixture root');
    active(b, a.version);
  }
  function passed(name: string) {
    cases.push(name);
    console.log('PASS ' + name);
  }

  successful(installer(a, { DESKPOST_INSTALL_ROOT: install }), 'previous release install');
  active(a, '');
  init(a, workspace, 'clean A');
  const hooksA = fs.readFileSync(hooks);
  try {
    const isolatedWork = path.join(work, 'isolated-candidate');
    fs.mkdirSync(isolatedWork, { mode: 0o700 });
    const candidate = linuxFixture(isolatedWork);
    successful(candidate.installer(b, { DESKPOST_INSTALL_ROOT: candidate.install }), 'candidate install');
    candidate.active(b, '');
    candidate.init(b, candidate.workspace, 'isolated candidate B');
  } catch (error) {
    throw new Error('isolated-install: candidate ' + b.version + ': ' + (error instanceof Error ? error.message : String(error)),
      { cause: error });
  }
  passed('isolated-install');

  upgrade();
  references(a, workspace, 'upgraded before init');
  const freshB = path.join(work, 'fresh-b-library');
  init(b, freshB, 'clean B');
  const hooksB = fs.readFileSync(path.join(freshB, '.claude/settings.local.json'));
  init(b, workspace, 'upgraded after B init');
  const markerB = fs.readFileSync(marker);
  requireHookRender(fs.readFileSync(hooks), hooksB, 'Upgraded Library versus fresh B');
  assert.equal(JSON.parse(successful(doctor(), 'candidate doctor')).failed, 0, 'candidate doctor reported failures');
  passed('discovered-upgrade');

  successful(installer(b, { DESKPOST_ROLLBACK: '1' }), 'rollback');
  active(a, b.version);
  references(b, workspace, 'rollback before A init');
  assert.deepEqual(fs.readFileSync(hooks), hooksB, 'rollback changed the Library hook bytes');
  requireRollbackDoctor(marker, markerB, doctor);
  init(a, workspace, 'rollback after A init');
  assert.deepEqual(fs.readFileSync(hooks), hooksA, 'A re-init changed hook rendering');
  passed('older-doctor');

  upgrade();
  const inactive = path.join(install, 'versions', a.version);
  assert.equal(fs.realpathSync(inactive), inactive, 'inactive version is not a fixture directory');
  assert.equal(fs.readFileSync(path.join(inactive, '.archive-sha256'), 'utf8').trim(), a.sha, 'wrong inactive archive stamp');
  fs.rmSync(inactive, { recursive: true });
  references(a, workspace, 'after removing A');
  init(b, workspace, 'final B init');
  requireHookRender(fs.readFileSync(hooks), hooksB, 'Final B re-init versus fresh B');
  passed('references-after-removal');

  const stamp = path.join(current, '.archive-sha256');
  const before = fs.readFileSync(record);
  const originalStamp = fs.readFileSync(stamp);
  try {
    fs.writeFileSync(stamp, 'conflicting-release-archive\n');
    requireStampRefusal(installer(b));
    assert.deepEqual(fs.readFileSync(record), before, 'stamp refusal changed the active record');
    active(b, a.version);
  } finally {
    fs.writeFileSync(stamp, originalStamp);
  }
  passed('conflicting-stamp');

  requireComplete(cases);
  console.log(formatProofReceipt('Linux', a.version, b.version));
}

function windowsFixture(work: string, systemRoot: string, system32: string) {
  const home = path.join(work, 'home'), appData = path.join(work, 'local'), tmp = path.join(work, 'tmp');
  const cwd = path.join(work, 'neutral'), registry = path.join(work, 'registry');
  const install = path.join(work, 'program'), bin = path.join(install, 'bin');
  const workspace = path.join(work, 'fixture-library');
  const marker = path.join(workspace, '.library/workspace.json');
  const hooks = path.join(workspace, claudeFile);
  const current = path.join(install, 'current'), exe = path.join(current, 'bin', 'library.exe');
  const record = path.join(install, 'current.json');
  const twin = 'Software\\Deskpost-built-release-' + randomUUID();
  fs.mkdirSync(work);
  for (const dir of [home, appData, tmp, cwd, registry]) fs.mkdirSync(dir);
  const env = {
    SystemRoot: systemRoot, WINDIR: systemRoot, ComSpec: path.join(system32, 'cmd.exe'), PATHEXT: '.COM;.EXE;.BAT;.CMD',
    HOME: home, USERPROFILE: home, LOCALAPPDATA: appData, APPDATA: home, TEMP: tmp, TMP: tmp,
    PATH: [bin, system32].join(';'), LIBRARY_WORKSPACES: registry,
    LIBRARY_WORKSPACE: '', LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '',
    DESKPOST_PATH_KEY: twin, DESKPOST_USER_PATH: ';', DESKPOST_UPDATE_CHECK: '0', DESKPOST_PLUGIN: '0',
  };

  function bootstrap(input: ReturnType<typeof release>) {
    const folder = path.join(tmp, 'bootstrap-' + input.version);
    const localRelease = path.join(folder, 'release');
    const program = path.join(folder, 'program');
    if (!fs.existsSync(program)) {
      fs.mkdirSync(program, { recursive: true });
      fs.mkdirSync(localRelease);
      const sums = path.join(localRelease, 'SHA256SUMS');
      const zip = path.join(localRelease, path.basename(input.archive));
      const quote = (value: string) => '"' + value.replaceAll('%', '%%') + '"';
      const batch = path.join(cwd, 'deskpost-bootstrap.cmd');
      fs.writeFileSync(batch, [
        '@echo off',
        `curl.exe -fLo ${quote(sums)} ${quote(pathToFileURL(path.join(input.root, 'SHA256SUMS')).href)} && ^`,
        `curl.exe -fLo ${quote(zip)} ${quote(pathToFileURL(input.archive).href)} && ^`,
        `tar.exe -xf ${quote(zip)} -C ${quote(program)} --strip-components=1 && ^`,
        `${quote(path.join(program, 'bin', 'library.exe'))} install --release ${quote(localRelease)} --library none --no-path-change --json --dry-run --install-root ${quote(install)}`,
      ].join('\r\n') + '\r\n');
      const plan = JSON.parse(successful(child(env.ComSpec, ['/d', '/c', path.basename(batch)], cwd, env), 'Command Prompt bootstrap'));
      assert.equal(plan.status, 'dry-run', 'Command Prompt bootstrap did not reach the installer');
    }
    return { executable: path.join(program, 'bin', 'library.exe'), localRelease };
  }
  function installer(input: ReturnType<typeof release>, ...args: string[]) {
    const { executable, localRelease } = bootstrap(input);
    return child(executable, ['install', '--release', localRelease, '--platform', 'win-x64', '--library', 'none',
      '--no-path-change', '--json', ...args], cwd, env);
  }
  function apply(input: ReturnType<typeof release>, ...args: string[]) {
    const plan = JSON.parse(successful(installer(input, ...args, '--dry-run'), 'installer plan'));
    assert(plan.status === 'dry-run' && plan.version === input.version &&
      typeof plan.install_root === 'string' && path.isAbsolute(plan.install_root) &&
      path.relative(install, plan.install_root) === '' && /^[a-f0-9]{64}$/.test(plan.plan_id),
    'installer did not plan the expected fixture root and release');
    if (fs.existsSync(install)) assert.equal(path.relative(install, fs.realpathSync(install)), '', 'fixture root is a link');
    return installer(input, ...args, '--plan-id', plan.plan_id);
  }
  function rollback() {
    return child(exe, ['rollback', '--yes', '--json'], cwd, env);
  }
  function repairAndRecover(input: ReturnType<typeof release>) {
    const { executable, localRelease } = bootstrap(input);
    const args = ['install', '--release', localRelease, '--install-root', install, '--library', 'none', '--no-path-change', '--yes', '--repair'];
    const fault = child(executable, args, cwd, { ...env, DESKPOST_INSTALL_FAULT_AFTER: 'staged' });
    assert.notEqual(fault.status, 0, 'repair must stop at the planted staging fault');
    assert.equal(json(path.join(install, 'install-receipt.json')).pending.phase, 'staged');
    successful(child(executable, [...args, '--resume', 'finish'], cwd, env), 'native recovery');
    const repaired = JSON.parse(successful(apply(input, '--repair'), 'native repair'));
    assert.equal(repaired.status, 'repaired');
  }
  function active(input: ReturnType<typeof release>, previous: string) {
    const versionDir = path.join(install, 'versions', input.version);
    assert(fs.lstatSync(current).isSymbolicLink(), 'current is not a link');
    assert.equal(path.relative(versionDir, fs.realpathSync(current)), '', 'current targets the wrong version');
    assert.equal(path.relative(path.join(versionDir, 'bin/library.exe'), fs.realpathSync(exe)), '', 'current resolves to the wrong binary');
    const actual = json(record);
    assert.equal(actual.version, input.version, 'wrong active version record');
    assert.equal(actual.previous ?? '', previous, 'wrong previous version record');
    assert.equal(actual.archive_sha256, input.sha, 'wrong active archive record');
    for (const name of ['deskpost', 'library']) {
      assert.equal(fs.readFileSync(path.join(bin, name + '.cmd'), 'utf8').trim(), '@"%~dp0..\\current\\bin\\library.exe" %*',
        'command shim does not target current');
      assert.equal(fs.readFileSync(path.join(bin, name), 'utf8').trim(),
        '#!/bin/sh\nexec "$(dirname "$0")/../current/bin/library.exe" "$@"', 'Git Bash shim does not target current');
      const version = JSON.parse(successful(child(env.ComSpec, ['/d', '/c', name + '.cmd', '--version'], cwd, env), 'compiled shim version'));
      assert.equal(version.compiled, true, 'shim is not a compiled binary');
      for (const field of ['plugin_version', 'binary_version', 'workspace_schema']) {
        assert.equal(version[field], input.manifest[field], 'shim manifest mismatch: ' + field);
      }
    }
  }
  function references(input: ReturnType<typeof release>, checkpoint: string) {
    readReferences(workspace, install, expectedRegistrations(input.sources, workspace, install, true), checkpoint, true);
  }
  function init(input: ReturnType<typeof release>, checkpoint: string) {
    successful(child(exe, ['init', workspace, '--json'], cwd, env), 'plain init');
    assert.equal(json(marker).program_version, input.version, 'workspace marker did not refresh');
    references(input, checkpoint);
  }
  function doctor() {
    return child(exe, ['doctor', '--workspace', workspace, '--json'], cwd, env);
  }

  const reg = path.join(system32, 'reg.exe');
  const key = 'HKCU\\' + twin;

  function firstInstall(input: ReturnType<typeof release>, checkpoint: string) {
    successful(apply(input, '--install-root', install), checkpoint + ' install');
    active(input, '');
    init(input, checkpoint);
  }

  function withRegistry(prove: () => void) {
    successful(child(reg, ['add', key, '/v', 'Path', '/t', 'REG_EXPAND_SZ', '/d', path.join(home, 'tools'), '/f'], cwd, env),
      'create fixture PATH key');
    try {
      prove();
    } finally {
      successful(child(reg, ['delete', key, '/f'], cwd, env), 'delete fixture PATH key');
    }
  }

  return { cwd, env, workspace, bootstrap, install, marker, hooks, current, record, apply, rollback, repairAndRecover, active, references, init, doctor, firstInstall, withRegistry };
}

/** Wait for the extracted installer's stdout checkpoint, then kill that child, not its waiting bootstrap. */
async function terminateInstaller(executable: string, args: string[], cwd: string, env: NodeJS.ProcessEnv,
  point: typeof hardStopPoints[number]): Promise<number> {
  console.log(JSON.stringify({ executable, args, cwd, point }));
  const bootstrap = spawn(executable, args, { cwd, env: { ...env, DESKPOST_INSTALL_PAUSE_AT: point },
    stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  let output = '';
  let killed: number | null = null;
  let failure: Error | undefined;
  bootstrap.stdout.setEncoding('utf8').on('data', (chunk: string) => {
    process.stdout.write(chunk);
    output += chunk;
    if (killed !== null || failure) return;
    const marker = new RegExp('Deskpost installer paused: ' + point + ' \\(PID (\\d+)\\)\\r?\\n').exec(output);
    if (!marker) return;
    const pid = Number(marker[1]);
    try {
      assert(pid > 0 && pid !== bootstrap.pid && pid !== process.pid, 'checkpoint did not identify the installer child');
      process.kill(pid, 'SIGKILL');
      killed = pid;
    } catch (error) {
      failure = error as Error;
    }
  });
  bootstrap.stderr.pipe(process.stderr, { end: false });
  const timeout = setTimeout(() => {
    failure = new Error('Timed out waiting for installer termination at ' + point);
    if (bootstrap.pid !== undefined && bootstrap.exitCode === null) {
      const taskkill = path.join(env.SystemRoot!, 'System32', 'taskkill.exe');
      spawnSync(taskkill, ['/pid', String(bootstrap.pid), '/t', '/f'], { windowsHide: true });
    }
  }, 180_000);
  try {
    const exit = await new Promise<number | null>((resolve, reject) => {
      bootstrap.once('error', reject);
      bootstrap.once('close', resolve);
    });
    if (failure) throw failure;
    assert(killed !== null && exit !== 0, 'bootstrap completed without a killed installer at ' + point);
    return killed;
  } finally {
    clearTimeout(timeout);
  }
}

async function runWindowsHardStops(work: string, a: ReturnType<typeof release>, b: typeof a, systemRoot: string) {
  assert(!fs.existsSync(work), 'hard-stop proof requires a fresh work folder');
  fs.mkdirSync(work);
  const system32 = path.join(systemRoot, 'System32');
  const legacyAdapter = '.claude/adapters/Validated-BookReader.ps1';
  const files = ['.claude/settings.json', ...registrations];

  for (const point of hardStopPoints) {
    for (const resume of ['finish', 'undo']) {
      const label = point + ' / ' + resume;
      const f = windowsFixture(path.join(work, point + '-' + resume), systemRoot, system32);
      f.firstInstall(a, label);
      const old = path.join(f.install, 'versions', a.version), next = path.join(f.install, 'versions', b.version);
      const readerFile = path.join(f.workspace, '.mcp.json');
      const mcp = json(readerFile);
      const adapter = path.join(f.current, legacyAdapter).replaceAll('\\', '/');
      assert(fs.existsSync(adapter), 'the predecessor does not ship the legacy reader');
      mcp.mcpServers['validated-book-reader'] = { command: 'powershell.exe',
        args: ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', adapter, '-StateDirectory', path.join(f.workspace, '.claude')] };
      fs.writeFileSync(readerFile, JSON.stringify(mcp, null, 2) + '\n');
      const bytes = () => files.map(file => fs.readFileSync(path.join(f.workspace, file)));
      const oldBytes = bytes(), oldRecord = fs.readFileSync(f.record);
      const { executable, localRelease } = f.bootstrap(b);
      const args = ['install', '--release', localRelease, '--install-root', f.install, '--library', 'none', '--no-path-change', '--yes'];
      const receipt = path.join(f.install, 'install-receipt.json');
      const killed = await terminateInstaller(executable, args, f.cwd, f.env, point);
      const pending = json(receipt).pending;
      assert.equal(pending.owner.pid, killed, label + ': the pending owner was relinquished or the wrong process was killed');
      assert.equal(pending.phase, 'registrations-refreshed', label + ': unexpected receipt phase');
      assert.deepEqual(fs.readFileSync(f.record), oldRecord, label + ': active version record switched before the kill');
      if (point === 'current-moved-aside') {
        assert(!fs.existsSync(f.current), label + ': current still resolves');
        assert.equal(fs.realpathSync(f.current + '.old-' + pending.id), old);
        assert.equal(fs.realpathSync(f.current + '.new-' + pending.id), next);
      } else {
        assert.equal(fs.realpathSync(f.current), point === 'current-swapped' ? next : old);
      }
      const refreshedBytes = bytes();
      const refresh = json(path.join(f.install, '.pending', 'plan.json')).refresh
        .find((entry: { workspace: string }) => entry.workspace === f.workspace);
      assert(refresh?.plan?.writes, label + ': no frozen refresh for this Library');
      const plannedHashes = new Map<string, string>(refresh.plan.writes.map(
        (write: { relative: string; new_sha256: string }) => [write.relative.replaceAll('\\', '/'), write.new_sha256]));
      const hash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
      assert(plannedHashes.has('.mcp.json') && plannedHashes.get('.mcp.json') !== hash(oldBytes[files.indexOf('.mcp.json')]!),
        label + ': the plan did not replace the legacy reader');
      assert.deepEqual(refreshedBytes.map(hash), files.map((file, i) => plannedHashes.get(file) ?? hash(oldBytes[i]!)),
        label + ': registrations do not match the frozen refresh');
      console.log(JSON.stringify({ checkpoint: point, killed, current: fs.existsSync(f.current) ? fs.realpathSync(f.current) : null, record: json(f.record) }));
      successful(child(executable, [...args, '--resume', resume], f.cwd, f.env), label + ': native recovery');
      f.active(resume === 'finish' ? b : a, resume === 'finish' ? a.version : '');
      assert.equal(json(receipt).pending, null, label + ': transaction is still pending');
      assert(!fs.readdirSync(f.install).some(name => /^current\.(?:old|new)-/.test(name)), label + ': cutover left a temporary junction');
      if (resume === 'undo') assert.deepEqual(fs.readFileSync(f.record), oldRecord, label + ': undo did not restore the record bytes');
      assert.deepEqual(bytes(), resume === 'finish' ? refreshedBytes : oldBytes, label + ': wrong recovered registration bytes');
      proveRecoveredRegistrations(f, system32, label);
      console.log('PASS ' + label);
    }
  }
}

function proveRecoveredRegistrations(f: ReturnType<typeof windowsFixture>, system32: string, label: string) {
  const reader = json(path.join(f.workspace, '.mcp.json')).mcpServers['validated-book-reader'];
  const command = reader.command === 'powershell.exe'
    ? path.join(system32, 'WindowsPowerShell', 'v1.0', reader.command) : reader.command + '.exe';
  const calls = [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'built-release', version: '1' } } },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'read_book_catalog', arguments: { location: 'shelf' } } },
  ].map(call => JSON.stringify(call)).join('\n') + '\n';
  const output = successful(child(command, reader.args, f.workspace, f.env, calls), label + ': registered reader');
  const replies = output.split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line));
  const catalog = replies.find(reply => reply.id === 2);
  assert(catalog?.result?.isError !== true && catalog?.result?.content?.[0]?.text, label + ': reader did not return its Shelf catalog');

  const hook = hookEntries(claudeFile, fs.readFileSync(f.hooks, 'utf8')).find(entry => Array.isArray(entry.args) && entry.args[1] === 'shelf-read');
  assert(hook?.command && Array.isArray(hook.args), label + ': missing managed Shelf hook');
  const seatDesk = path.join(f.workspace, '.claude/seats/recovery-proof');
  fs.mkdirSync(seatDesk, { recursive: true });
  fs.writeFileSync(path.join(seatDesk, '.open-books'), '');
  const hookEnv = { ...f.env, LIBRARY_SEAT: 'recovery-proof' };
  const decision = successful(child(hook.command, hook.args, f.workspace, hookEnv, JSON.stringify({
    cwd: f.workspace, hook_event_name: 'PreToolUse', tool_name: 'Read',
    tool_input: { file_path: path.join(f.workspace, 'shelf/letters/wiki/_index.md') },
  }) + '\n'), label + ': registered Shelf hook');
  const permission = JSON.parse(decision).hookSpecificOutput;
  assert(permission?.permissionDecision === 'deny' && /letters.*closed/i.test(permission.permissionDecisionReason),
    label + ': stored hook did not protect the closed Letters Book');
  console.log(JSON.stringify({ label, reader: reader.command, tool: 'read_book_catalog', hook: hook.command, args: hook.args }));
}

function windowsProofSystemRoot(work: string) {
  const systemRoot = process.env['SystemRoot'];
  const local = process.env['LOCALAPPDATA'];
  assert(systemRoot && path.isAbsolute(systemRoot) && local && path.isAbsolute(local), 'missing Windows system or local app data folder');
  const system32 = path.join(systemRoot, 'System32');
  const systemFolders = [system32];
  const shimNames = ['deskpost', 'library'].flatMap(name => ['', '.cmd', '.bat', '.exe', '.com', '.ps1'].map(ext => name + ext));
  for (const dir of systemFolders) {
    assert(!shimNames.some(name => fs.existsSync(path.join(dir, name))), 'foreign Deskpost command on fixture system PATH: ' + dir);
  }
  const realRoots = [path.join(local, 'deskpost'), process.env['DESKPOST_INSTALL_ROOT']?.trim()];
  for (const root of realRoots) {
    if (!root) continue;
    const real = fs.existsSync(root) ? fs.realpathSync(root) : path.resolve(root);
    assert(!overlaps(work, path.resolve(root)) && !overlaps(work, real), 'work overlaps a real install root');
  }
  return systemRoot;
}

function runWindows(work: string, a: ReturnType<typeof release>, b: typeof a, systemRoot: string) {
  const { install, marker, hooks, current, record, apply, rollback, repairAndRecover, active, references, init, doctor, firstInstall, withRegistry } =
    windowsFixture(work, systemRoot, path.join(systemRoot, 'System32'));
  const cases: string[] = [];

  function upgrade() {
    const result = JSON.parse(successful(apply(b), 'discovered upgrade'));
    assert.equal(result.status, 'upgraded', 'installer did not upgrade in place');
    active(b, a.version);
  }
  function passed(name: string) {
    cases.push(name);
    console.log('PASS ' + name);
  }

  withRegistry(() => {
    firstInstall(a, 'previous release');
    try {
      const candidate = windowsFixture(path.join(work, 'isolated-candidate'), systemRoot, path.join(systemRoot, 'System32'));
      candidate.withRegistry(() => candidate.firstInstall(b, 'candidate'));
    } catch (error) {
      throw new Error('isolated-install: candidate ' + b.version + ': ' + (error instanceof Error ? error.message : String(error)),
        { cause: error });
    }
    fs.writeFileSync(hooks, JSON.stringify({ ...json(hooks), fixtureReaderSetting: 'keep this' }) + '\n');
    passed('isolated-install');

    upgrade();
    references(b, 'upgraded by the shipped installer');
    assert.equal(json(hooks).fixtureReaderSetting, 'keep this', 'upgrade lost a reader-owned setting');
    const markerB = fs.readFileSync(marker), hooksB = fs.readFileSync(hooks);
    assert.equal(JSON.parse(markerB.toString('utf8')).program_version, b.version, 'installer did not refresh the Library');
    assert.equal(JSON.parse(successful(doctor(), 'candidate doctor')).failed, 0, 'candidate doctor reported failures');
    passed('discovered-upgrade');

    successful(rollback(), 'rollback');
    active(a, b.version);
    references(b, 'rollback before re-init');
    assert.deepEqual(fs.readFileSync(hooks), hooksB, 'rollback changed the Library hook bytes');
    requireRollbackDoctor(marker, markerB, doctor);
    passed('older-doctor');

    upgrade();
    const inactive = path.join(install, 'versions', a.version);
    assert.equal(path.relative(inactive, fs.realpathSync(inactive)), '', 'inactive version is not a fixture directory');
    assert.equal(fs.readFileSync(path.join(inactive, '.archive-sha256'), 'utf8').trim(), a.sha, 'wrong inactive archive stamp');
    fs.rmSync(inactive, { recursive: true });
    references(b, 'after removing A');
    init(b, 'final B init');
    passed('references-after-removal');

    repairAndRecover(b);
    active(b, a.version);
    const stamp = path.join(current, '.archive-sha256');
    const before = fs.readFileSync(record), originalStamp = fs.readFileSync(stamp);
    try {
      fs.writeFileSync(stamp, 'conflicting-release-archive\n');
      requireStampRefusal(apply(b, '--repair'));
      assert.deepEqual(fs.readFileSync(record), before, 'stamp refusal changed the active record');
      active(b, a.version);
    } finally {
      fs.writeFileSync(stamp, originalStamp);
    }
    passed('conflicting-stamp');
  });
  requireComplete(cases, 'Windows');
  console.log(formatProofReceipt('Windows', a.version, b.version));
}

if (import.meta.main) {
  try {
    await run();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
