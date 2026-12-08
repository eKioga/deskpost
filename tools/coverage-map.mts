#!/usr/bin/env node
/**
 * THE COVERAGE MAP (PLAN-selected-checks.md U0 and U4a; kickoffs/s259 row 1). A full self-test run asked to record coverage
 * (`DESKPOST_RECORD_COVERAGE=1`, kernel/test/run-parallel.ts) leaves V8's coverage in each section's own folder, for the
 * section's process and every Node process it started that kept the environment. This reads a kept run folder and writes
 * which repository files each section executed:
 *
 *   node tools/coverage-map.mts --run <run folder> --source <checkout root> --sha <checked-out commit> [--run-id <id>] --out <file>
 *   node tools/coverage-map.mts --encode <map file>               print the map as the log block CI prints
 *   node tools/coverage-map.mts --decode <log file> --out <file>  recover the map from a job log and check its hash
 *
 * THE MAP (schema 1): the candidate SHA, the run ID, the sections of the run, and for each repository file executed the
 * sections that executed it, in two lists: `called` (a function other than the module's top level ran) and `loaded` (only
 * the module's top level ran: every module a section imports runs its top level, so the plan's "functions with a nonzero
 * count" reads either way, and the replay reports both). `claims` is the snapshot of every claim pair at the SHA, and
 * `wholeTreeSections` the claim maps' whole-source-tree readers there.
 *
 * UNRECORDED SECTIONS (their dependencies are unknown, U4a): a section whose folder holds no coverage; a section whose
 * executed code (a nonzero count, read against the source at `--sha`) launches a process (`spawn`, `spawnSync`,
 * `execFile`, `execFileSync`, `exec`, `execSync`, `fork` from `node:child_process`) with an `env` option not built from
 * the inherited environment (`process.env`, `{ ...process.env, ... }`, `childEnv()`, `sectionEnvironment()`,
 * `repositoryNeutralEnv()` of one of these, or a local built from them), or with options that cannot be classified; and a section whose executed code can end a process by a
 * signal (a `kill(` call other than a `kill(pid, 0)` probe, or a launch given `timeout`, `killSignal`, `signal` or
 * `detached`), since Node writes no coverage for a process a signal ends. Executed code that sets `NODE_V8_COVERAGE`
 * in an environment marks its section too. Code that did not run never marks a section.
 *
 * NODE ALREADY KEEPS COVERAGE ACROSS A DROPPED ENV (kickoffs/s259, measured on Node 24.13): `node:child_process` copies
 * the parent's `NODE_V8_COVERAGE` into a child's env unless that env holds the key itself, so a launch whose env drops
 * it still records. The env rule above is the plan's (U4a) and is kept; the summary counts each kind of reason, so the
 * sections marked by the env rule alone can be weighed.
 *
 * A file a section ran from outside the checkout (a copy in a temporary folder) is attributed to the repository file its
 * path ends with when the two have the same length, and read as that file; a copy of another length makes the section
 * unrecorded. The map is printed in the job log, so every unrecorded reason is a fixed phrase naming at most a tracked
 * repository path and a line in it (s259-r2): never a path outside the checkout, a report's name or a parser's message. A script that is neither a tracked file nor ends in a tracked path (a fixture a section writes, an untracked
 * file) is kept out of the map, and its distinct paths are counted per section under `unattributed`. Files under `node_modules` and Node's own
 * modules are not repository files.
 *
 * The generator runs only on a passing run: a cancelled run or any verdict but PASS is refused.
 */
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { coversFiles, mergeCovers } from './section-select.mts';

export const MAP_SCHEMA = 1;
export const BLOCK_BEGIN = 'BEGIN coverage-map sha256=';
export const BLOCK_END = 'END coverage-map';
const LAUNCHES = new Set(['spawn', 'spawnSync', 'execFile', 'execFileSync', 'exec', 'execSync', 'fork']);
const SIGNAL_OPTIONS = ['timeout', 'killSignal', 'signal', 'detached'];
const INHERITING_CALLS = new Set(['childEnv', 'sectionEnvironment']);
// Builders that copy their one argument (process.env when none is given) less only Git's repository variables
// (kernel/src/gitenv.ts `repositoryNeutralEnv`): they inherit exactly when their argument does.
const FILTERING_CALLS = new Set(['repositoryNeutralEnv']);
/** The reason for a coverage report that is not V8's JSON: fixed, so no parser message or file name reaches the map. */
export const UNREADABLE_REPORT = 'a coverage report cannot be read';

export interface CoverageMap {
  schema: number;
  sha: string;
  runId: string | null;
  sections: number[];
  files: Record<string, { called: number[]; loaded: number[] }>;
  unrecorded: Record<string, string>;
  /** Per section, how many distinct script paths it ran were neither a tracked file nor a same-length copy of one (none: absent). */
  unattributed?: Record<string, number>;
  claims: Record<string, string[]>;
  /** The whole-source-tree readers at the SHA (claim maps' `wholeTreeSections`): each claims every kernel/src file. */
  wholeTreeSections?: number[];
}

/** One risky place in a file: a launch or a signal, with what makes it risky (empty: harmless when it runs). */
export interface Site { offset: number; line: number; problem: string }

let tsModule: any;
function typescript(): any {
  if (!tsModule) {
    try { tsModule = createRequire(import.meta.url)('../kernel/node_modules/typescript/lib/typescript.js'); }
    catch { throw new Error('cannot load kernel/node_modules/typescript; run npm ci in kernel/ first'); }
  }
  return tsModule;
}

const siteCache = new Map<string, Site[]>();
/** The launches and signals in one file's text that would leave a section's coverage incomplete if they ran. */
export function riskySites(file: string, text: string): Site[] {
  const key = file + '\0' + crypto.createHash('sha256').update(text).digest('hex');
  const cached = siteCache.get(key);
  if (cached) return cached;
  const ts = typescript();
  const kind = /\.(?:c|m)?js$/.test(file) ? ts.ScriptKind.JS : ts.ScriptKind.TS;
  const tree = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind);
  const unwrap = (node: any): any => {
    while (node && (ts.isParenthesizedExpression(node) || ts.isAwaitExpression(node) || ts.isAsExpression(node) || ts.isNonNullExpression(node))) node = node.expression;
    return node;
  };
  const isChildProcessModule = (node: any): boolean => {
    node = unwrap(node);
    if (!node || !ts.isCallExpression(node)) return false;
    const callee = node.expression;
    const named = callee.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(callee) && callee.text === 'require');
    const argument = node.arguments[0];
    return named && argument !== undefined && ts.isStringLiteralLike(argument) && /^(?:node:)?child_process$/.test(argument.text);
  };
  // Local names bound to child_process: its functions (local name to export name) and the module itself.
  const functions = new Map<string, string>(), modules = new Set<string>();
  const bind = (name: any, initializer: any) => {
    if (!isChildProcessModule(initializer)) return;
    if (ts.isIdentifier(name)) modules.add(name.text);
    else if (ts.isObjectBindingPattern(name)) for (const element of name.elements) {
      if (ts.isIdentifier(element.name)) functions.set(element.name.text, element.propertyName?.text ?? element.name.text);
    }
  };
  const collect = (node: any): void => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier) && /^(?:node:)?child_process$/.test(node.moduleSpecifier.text) && node.importClause) {
      const clause = node.importClause;
      if (clause.name) modules.add(clause.name.text);
      const bindings = clause.namedBindings;
      if (bindings && ts.isNamespaceImport(bindings)) modules.add(bindings.name.text);
      if (bindings && ts.isNamedImports(bindings)) for (const element of bindings.elements) functions.set(element.name.text, element.propertyName?.text ?? element.name.text);
    }
    if (ts.isVariableDeclaration(node) && node.initializer) bind(node.name, node.initializer);
    ts.forEachChild(node, collect);
  };
  collect(tree);

  // The initializer a name is declared with in an enclosing block, or undefined when it is a parameter or not found.
  const resolve = (name: string, from: any): any => {
    for (let scope = from.parent; scope; scope = scope.parent) {
      const statements = ts.isBlock(scope) || ts.isSourceFile(scope) || ts.isModuleBlock(scope) ? scope.statements
        : ts.isCaseClause(scope) || ts.isDefaultClause(scope) ? scope.statements : undefined;
      for (const statement of statements ?? []) {
        if (!ts.isVariableStatement(statement)) continue;
        for (const declaration of statement.declarationList.declarations) {
          if (ts.isIdentifier(declaration.name) && declaration.name.text === name) return declaration.initializer ?? null;
        }
      }
      if (ts.isFunctionLike(scope) && scope.parameters?.some((parameter: any) => ts.isIdentifier(parameter.name) && parameter.name.text === name)) return undefined;
    }
    return undefined;
  };
  const isProcessEnv = (node: any) => ts.isPropertyAccessExpression(node) && node.name.text === 'env' && ts.isIdentifier(node.expression) && node.expression.text === 'process';
  const propertyName = (property: any): string | undefined => property.name && (ts.isIdentifier(property.name) || ts.isStringLiteralLike(property.name)) ? property.name.text : undefined;

  /** 'inherit' when built from the inherited environment, 'drops' when not, 'unknown' when it cannot be told. */
  const classifyEnv = (node: any, depth = 0): 'inherit' | 'drops' | 'unknown' => {
    node = unwrap(node);
    if (!node || depth > 6) return 'unknown';
    if (isProcessEnv(node)) return 'inherit';
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && INHERITING_CALLS.has(node.expression.text)) return 'inherit';
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && FILTERING_CALLS.has(node.expression.text))
      return node.arguments.length === 0 ? 'inherit' : node.arguments.length === 1 ? classifyEnv(node.arguments[0], depth + 1) : 'unknown';
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && ts.isIdentifier(node.expression.expression)
      && node.expression.expression.text === 'Object' && node.expression.name.text === 'assign') {
      const parts = node.arguments.map((argument: any) => ts.isObjectLiteralExpression(unwrap(argument)) ? classifyEnv(argument, depth + 1) : classifyEnv(argument, depth + 1));
      return parts.includes('inherit') ? 'inherit' : parts.includes('unknown') ? 'unknown' : 'drops';
    }
    if (ts.isIdentifier(node)) {
      const initializer = resolve(node.text, node);
      return initializer ? classifyEnv(initializer, depth + 1) : 'unknown';
    }
    if (ts.isConditionalExpression(node)) {
      const sides = [classifyEnv(node.whenTrue, depth + 1), classifyEnv(node.whenFalse, depth + 1)];
      return sides.every(side => side === 'inherit') ? 'inherit' : sides.includes('drops') ? 'drops' : 'unknown';
    }
    if (ts.isObjectLiteralExpression(node)) {
      let inherits = false, unknown = false;
      for (const property of node.properties) {
        if (ts.isSpreadAssignment(property)) {
          const part = classifyEnv(property.expression, depth + 1);
          if (part === 'inherit') inherits = true; else if (part === 'unknown') unknown = true;
        } else if (propertyName(property) === 'NODE_V8_COVERAGE') return 'drops';
      }
      return inherits ? 'inherit' : unknown ? 'unknown' : 'drops';
    }
    return 'unknown';
  };
  /** Problems with one options expression: its `env`, and the options that let a signal end the child. */
  const optionProblems = (node: any, depth = 0): string[] => {
    node = unwrap(node);
    if (!node || depth > 6) return ['options that cannot be classified'];
    if (ts.isIdentifier(node)) {
      if (node.text === 'undefined') return [];
      const initializer = resolve(node.text, node);
      return initializer ? optionProblems(initializer, depth + 1) : ['options that cannot be classified'];
    }
    if (ts.isConditionalExpression(node)) return [...optionProblems(node.whenTrue, depth + 1), ...optionProblems(node.whenFalse, depth + 1)];
    if (!ts.isObjectLiteralExpression(node)) return ['options that cannot be classified'];
    const problems: string[] = [];
    for (const property of node.properties) {
      if (ts.isSpreadAssignment(property)) { problems.push(...optionProblems(property.expression, depth + 1)); continue; }
      const name = propertyName(property);
      if (name === 'env') {
        const value = ts.isShorthandPropertyAssignment(property) ? property.name : property.initializer;
        const kind = value ? classifyEnv(value) : 'unknown';
        if (kind === 'drops') problems.push('an env not built from the inherited environment');
        else if (kind === 'unknown') problems.push('an env that cannot be classified');
      } else if (name && SIGNAL_OPTIONS.includes(name)) {
        const value = ts.isPropertyAssignment(property) ? unwrap(property.initializer) : undefined;
        const harmless = value && (value.kind === ts.SyntaxKind.FalseKeyword || (ts.isIdentifier(value) && value.text === 'undefined'));
        if (!harmless) problems.push(`the ${name} option (a signal can end the child)`);
      }
    }
    return problems;
  };
  const isArrayLike = (node: any): boolean => {
    node = unwrap(node);
    if (!node) return false;
    if (ts.isArrayLiteralExpression(node)) return true;
    if (ts.isIdentifier(node)) { const initializer = resolve(node.text, node); return initializer ? isArrayLike(initializer) : false; }
    return false;
  };
  const isCallback = (node: any) => { node = unwrap(node); return ts.isArrowFunction(node) || ts.isFunctionExpression(node); };

  const sites: Site[] = [];
  const add = (node: any, problem: string) => {
    const offset = node.getStart(tree);
    sites.push({ offset, line: tree.getLineAndCharacterOfPosition(offset).line + 1, problem });
  };
  const visit = (node: any): void => {
    if (ts.isCallExpression(node)) {
      const callee = unwrap(node.expression);
      let launch: string | undefined;
      if (ts.isIdentifier(callee) && functions.has(callee.text)) launch = functions.get(callee.text);
      else if (ts.isPropertyAccessExpression(callee) && LAUNCHES.has(callee.name.text)) {
        const receiver = unwrap(callee.expression);
        if ((ts.isIdentifier(receiver) && modules.has(receiver.text)) || isChildProcessModule(receiver)) launch = callee.name.text;
      }
      if (launch && LAUNCHES.has(launch)) {
        const args = [...node.arguments];
        let options: any[] = [];
        if (launch === 'exec' || launch === 'execSync') options = args.slice(1, 2).filter(arg => !isCallback(arg));
        else if (args.length >= 3) options = isCallback(args[2]) ? [] : [args[2]];
        else if (args.length === 2 && !isCallback(args[1]) && !isArrayLike(args[1])) options = [args[1]];
        const problems = options.flatMap(option => optionProblems(option));
        add(node, problems.length ? `launches ${launch} with ${[...new Set(problems)].join(', ')}` : '');
      }
      const killed = (ts.isPropertyAccessExpression(callee) && callee.name.text === 'kill') || (ts.isIdentifier(callee) && callee.text === 'kill');
      if (killed) {
        const signal = node.arguments[1] ? unwrap(node.arguments[1]) : undefined;
        const probe = signal && ts.isNumericLiteral(signal) && signal.text === '0';
        if (!probe) add(node, 'sends a signal (kill)');
      }
    }
    // An environment given its own NODE_V8_COVERAGE. (Deleting the key drops nothing: Node's child_process copies the
    // parent's NODE_V8_COVERAGE into a child's env unless that env holds the key itself.)
    const coverageKey = (target: any) => {
      target = unwrap(target);
      return (ts.isPropertyAccessExpression(target) && target.name.text === 'NODE_V8_COVERAGE')
        || (ts.isElementAccessExpression(target) && ts.isStringLiteralLike(target.argumentExpression) && target.argumentExpression.text === 'NODE_V8_COVERAGE');
    };
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && coverageKey(node.left)) add(node, 'sets NODE_V8_COVERAGE in an environment');
    ts.forEachChild(node, visit);
  };
  visit(tree);
  const risky = sites.filter(site => site.problem).sort((a, b) => a.offset - b.offset);
  siteCache.set(key, risky);
  return risky;
}

interface V8Range { startOffset: number; endOffset: number; count: number }
interface V8Function { functionName: string; ranges: V8Range[] }
interface V8Script { url: string; functions: V8Function[] }

/** Which of the offsets (ascending) ran: the innermost range holding each has a nonzero count. */
export function executedOffsets(functions: readonly V8Function[], offsets: readonly number[]): boolean[] {
  const ranges = functions.flatMap((fn, f) => fn.ranges.map((range, r) => ({ ...range, order: f * 1e6 + r })))
    .sort((a, b) => a.startOffset - b.startOffset || b.endOffset - a.endOffset || a.order - b.order);
  const stack: V8Range[] = [];
  const result: boolean[] = [];
  let next = 0;
  for (const offset of offsets) {
    while (next < ranges.length && ranges[next]!.startOffset <= offset) {
      const range = ranges[next++]!;
      while (stack.length && stack.at(-1)!.endOffset <= range.startOffset) stack.pop();
      stack.push(range);
    }
    while (stack.length && stack.at(-1)!.endOffset <= offset) stack.pop();
    result.push(stack.length > 0 && stack.at(-1)!.count > 0);
  }
  return result;
}

/** The module's top level: the unnamed function whose first range starts at 0 and reaches furthest. */
function topLevel(functions: readonly V8Function[]): number {
  let best = -1;
  functions.forEach((fn, index) => {
    const range = fn.ranges[0];
    if (fn.functionName === '' && range && range.startOffset === 0 && (best < 0 || range.endOffset > functions[best]!.ranges[0]!.endOffset)) best = index;
  });
  return best;
}

const slash = (value: string) => value.replace(/\\/g, '/');

export interface BuildInput {
  run: string;
  source: string;
  sha: string;
  runId?: string | null;
  /** The file's text at the SHA, or null when the SHA does not hold it. */
  read: (file: string) => string | null;
  /** Every repository path at the SHA, for attributing copies outside the checkout. */
  tracked: readonly string[];
}

/** The map from a kept run folder. Throws on a run that did not pass. */
export function buildMap(input: BuildInput): CoverageMap {
  const result = JSON.parse(fs.readFileSync(path.join(input.run, 'result.json'), 'utf8').replace(/^﻿/, '')) as
    { cancelled?: boolean; results?: { section: number | string; verdict: string }[] };
  if (!Array.isArray(result.results) || !result.results.length) throw new Error(`${input.run}/result.json lists no sections`);
  if (result.cancelled) throw new Error('the run was cancelled; a map is made only from a passing run');
  const failing = result.results.filter(entry => entry.verdict !== 'PASS');
  if (failing.length) throw new Error(`the run did not pass (${failing.map(entry => `section ${entry.section}: ${entry.verdict}`).slice(0, 5).join('; ')}); a map is made only from a passing run`);
  if (result.results.some(entry => !Number.isSafeInteger(entry.section))) throw new Error('the run is a whole run; a map needs a run by section');
  const sections = [...new Set(result.results.map(entry => entry.section as number))].sort((a, b) => a - b);
  const root = slash(path.resolve(input.source)).replace(/\/$/, '');
  const fold = (value: string) => process.platform === 'win32' ? value.toLowerCase() : value;
  const trackedSet = new Set(input.tracked);
  const bySuffix = new Map<string, string[]>();
  for (const file of input.tracked) {
    const name = file.slice(file.lastIndexOf('/') + 1);
    bySuffix.set(name, [...(bySuffix.get(name) ?? []), file]);
  }
  const texts = new Map<string, string | null>();
  const textOf = (file: string) => { if (!texts.has(file)) texts.set(file, input.read(file)); return texts.get(file)!; };
  const called = new Map<string, Set<number>>(), loaded = new Map<string, Set<number>>();
  const unrecorded: Record<string, string> = {};
  const unattributedPaths = new Map<number, Set<string>>();
  const unattributedScript = (section: number, file: string) => {
    if (!unattributedPaths.has(section)) unattributedPaths.set(section, new Set());
    unattributedPaths.get(section)!.add(file);
  };
  for (const section of sections) {
    const folder = path.join(input.run, String(section), 'coverage');
    const reports = fs.existsSync(folder) ? fs.readdirSync(folder).filter(name => name.endsWith('.json')).sort() : [];
    if (!reports.length) { unrecorded[section] = 'its folder holds no coverage'; continue; }
    const problems: string[] = [];
    for (const report of reports) {
      // A reason is a fixed phrase naming at most a tracked repository path: never the report's name, a parser's
      // message (it can quote the input) or a path outside the checkout, since the map is printed in the job log.
      let scripts: V8Script[] | undefined;
      try { scripts = (JSON.parse(fs.readFileSync(path.join(folder, report), 'utf8')) as { result?: unknown })?.result as V8Script[] | undefined; }
      catch { scripts = undefined; }
      if (!Array.isArray(scripts) || !scripts.every(script => typeof script?.url === 'string' && Array.isArray(script.functions)
        && script.functions.every(fn => Array.isArray(fn?.ranges) && fn.ranges.every(range => typeof range?.startOffset === 'number' && typeof range.endOffset === 'number' && typeof range.count === 'number')))) {
        problems.push(UNREADABLE_REPORT); continue;
      }
      for (const script of scripts) {
        if (!script.url.startsWith('file:')) continue;
        let file: string;
        try { file = slash(fileURLToPath(script.url)); } catch { continue; }
        if (/\/node_modules\//.test(file)) continue;
        let repoPath: string | undefined;
        if (fold(file).startsWith(fold(root) + '/')) repoPath = file.slice(root.length + 1);
        else {
          // A copy outside the checkout: the longest tracked path its own path ends with.
          const name = file.slice(file.lastIndexOf('/') + 1);
          repoPath = (bySuffix.get(name) ?? []).filter(candidate => file.endsWith('/' + candidate)).sort((a, b) => b.length - a.length)[0];
          if (repoPath === undefined) { unattributedScript(section, file); continue; }
          const text = textOf(repoPath);
          const length = script.functions[topLevel(script.functions)]?.ranges[0]?.endOffset;
          if (text === null || length !== text.length) { problems.push(`ran a copy of ${repoPath} that differs from the repository's`); continue; }
        }
        if (!trackedSet.has(repoPath)) { unattributedScript(section, repoPath); continue; }
        const top = topLevel(script.functions);
        const ran = script.functions.some((fn, index) => index !== top && (fn.ranges[0]?.count ?? 0) > 0);
        const into = ran ? called : loaded;
        if (!into.has(repoPath)) into.set(repoPath, new Set());
        into.get(repoPath)!.add(section);
        const text = textOf(repoPath);
        if (text === null) continue;
        const sites = riskySites(repoPath, text);
        if (!sites.length) continue;
        const ranAt = executedOffsets(script.functions, sites.map(site => site.offset));
        sites.forEach((site, index) => { if (ranAt[index]) problems.push(`${repoPath}:${site.line} ${site.problem}`); });
      }
    }
    if (problems.length) unrecorded[section] = [...new Set(problems)].sort().join('; ');
  }
  const files: CoverageMap['files'] = {};
  for (const file of [...new Set([...called.keys(), ...loaded.keys()])].sort()) {
    const ran = called.get(file) ?? new Set<number>();
    files[file] = { called: [...ran].sort((a, b) => a - b), loaded: [...(loaded.get(file) ?? [])].filter(n => !ran.has(n)).sort((a, b) => a - b) };
  }
  const covers = mergeCovers(coversFiles(textOf));
  const claims = Object.fromEntries(Object.entries(covers.sections).map(([section, claimed]) => [section, [...claimed].sort()]));
  const unattributed = Object.fromEntries([...unattributedPaths].sort(([a], [b]) => a - b).map(([section, paths]) => [String(section), paths.size]));
  return { schema: MAP_SCHEMA, sha: input.sha, runId: input.runId ?? null, sections, files, unrecorded, unattributed, claims,
    wholeTreeSections: [...(covers.wholeTreeSections ?? [])].sort((a, b) => a - b) };
}

/** How many unrecorded sections each kind of reason marks, and how many the env rule alone marks. */
export function unrecordedKinds(map: CoverageMap): string {
  const kinds: [string, RegExp][] = [['no coverage', /holds no coverage/], ['env', /with an env/], ['options', /options that cannot be classified/],
    ['signal', /sends a signal|option \(a signal/], ['NODE_V8_COVERAGE set', /sets NODE_V8_COVERAGE/], ['copy', /ran a copy/], ['unreadable', /cannot be read/]];
  const reasons = Object.values(map.unrecorded);
  const counts = kinds.map(([name, match]) => `${name} ${reasons.filter(reason => match.test(reason)).length}`);
  const envOnly = reasons.filter(reason => reason.split('; ').every(part => /with an env (?:not built from the inherited environment|that cannot be classified)$/.test(part))).length;
  const unattributed = Object.keys(map.unattributed ?? {}).filter(section => !(section in map.unrecorded)).length;
  return `${counts.join(', ')}; the env rule alone ${envOnly}; ${unattributed} recorded sections also ran scripts the map cannot attribute (kept out of the map)`;
}

/** The map as text: one line per file, so a later diff of two maps reads by file. */
export function mapText(map: CoverageMap): string {
  const entries = (record: Record<string, unknown>) => Object.entries(record).map(([key, value]) => `    ${JSON.stringify(key)}: ${JSON.stringify(value)}`).join(',\n');
  return `{\n  "schema": ${map.schema},\n  "sha": ${JSON.stringify(map.sha)},\n  "runId": ${JSON.stringify(map.runId)},\n  "sections": ${JSON.stringify(map.sections)},\n`
    + `  "files": {\n${entries(map.files)}\n  },\n  "unrecorded": {\n${entries(map.unrecorded)}\n  },\n  "unattributed": {\n${entries(map.unattributed ?? {})}\n  },\n`
    + `  "claims": {\n${entries(map.claims)}\n  },\n  "wholeTreeSections": ${JSON.stringify(map.wholeTreeSections ?? [])}\n}\n`;
}

/** A map read back, checked for shape. */
export function parseMap(text: string, where = 'coverage map'): CoverageMap {
  const map = JSON.parse(text.replace(/^﻿/, '')) as CoverageMap;
  const numbers = (value: unknown) => Array.isArray(value) && value.every(n => Number.isSafeInteger(n) && (n as number) > 0);
  if (map?.schema !== MAP_SCHEMA || typeof map.sha !== 'string' || !/^[0-9a-f]{40}$/.test(map.sha) || !numbers(map.sections)
    || typeof map.files !== 'object' || Object.values(map.files).some(entry => !numbers(entry?.called) || !numbers(entry?.loaded))
    || typeof map.unrecorded !== 'object' || typeof map.claims !== 'object' || (map.wholeTreeSections !== undefined && !numbers(map.wholeTreeSections))
    || Object.values(map.claims).some(claimed => !Array.isArray(claimed) || claimed.some(file => typeof file !== 'string'))) throw new Error(`${where} is not a schema-${MAP_SCHEMA} coverage map`);
  return map;
}

/** The log block: the map gzip-compressed and base64-encoded between two marker lines, with the map's own hash. */
export function encodeBlock(mapBytes: Buffer): string {
  const hash = crypto.createHash('sha256').update(mapBytes).digest('hex');
  const encoded = zlib.gzipSync(mapBytes, { level: 9 }).toString('base64');
  const lines = encoded.match(/.{1,76}/g) ?? [];
  return [BLOCK_BEGIN + hash, ...lines, BLOCK_END].join('\n') + '\n';
}

/** The map's bytes from a log holding exactly one block; each line may carry a prefix (a job log's time stamp). */
export function decodeBlock(log: string): Buffer {
  const lines = log.split(/\r?\n/);
  const begins = lines.flatMap((line, index) => line.includes(BLOCK_BEGIN) ? [index] : []);
  if (begins.length !== 1) throw new Error(`the log holds ${begins.length} coverage-map blocks; expected exactly one`);
  const hash = /sha256=([0-9a-f]{64})\s*$/.exec(lines[begins[0]!]!)?.[1];
  if (!hash) throw new Error('the block\'s BEGIN line has no sha256');
  const end = lines.findIndex((line, index) => index > begins[0]! && line.includes(BLOCK_END));
  if (end < 0) throw new Error('the block has no END line');
  const body = lines.slice(begins[0]! + 1, end).map(line => /([A-Za-z0-9+/]+=*)\s*$/.exec(line)?.[1]);
  if (body.some(part => part === undefined)) throw new Error('the block holds a line that is not base64');
  let bytes: Buffer;
  try { bytes = zlib.gunzipSync(Buffer.from(body.join(''), 'base64')); }
  catch (error) { throw new Error(`the block does not decompress: ${(error as Error).message}`); }
  const actual = crypto.createHash('sha256').update(bytes).digest('hex');
  if (actual !== hash) throw new Error(`the recovered map's sha256 is ${actual}, not the block's ${hash}`);
  return bytes;
}

function git(source: string, args: string[]): string {
  return execFileSync('git', ['-C', source, ...args], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
}

function main(argv: string[]): number {
  const value = (name: string) => { const index = argv.indexOf(name); return index >= 0 ? argv[index + 1] : undefined; };
  const usage = 'usage: node tools/coverage-map.mts --run <run folder> --source <checkout root> --sha <commit> [--run-id <id>] --out <file>\n'
    + '       node tools/coverage-map.mts --encode <map file>\n       node tools/coverage-map.mts --decode <log file> --out <file>';
  const known = new Set(['--run', '--source', '--sha', '--run-id', '--out', '--encode', '--decode']);
  for (let i = 0; i < argv.length; i += 2) {
    if (!known.has(argv[i]!) || argv[i + 1] === undefined || argv[i + 1]!.startsWith('--')) { process.stderr.write(`${usage}\n`); return 2; }
  }
  const encode = value('--encode'), decode = value('--decode'), out = value('--out');
  if (encode !== undefined) {
    if (argv.length !== 2) { process.stderr.write(`${usage}\n`); return 2; }
    const bytes = fs.readFileSync(encode);
    parseMap(bytes.toString('utf8'), encode);
    process.stdout.write(encodeBlock(bytes));
    return 0;
  }
  if (decode !== undefined) {
    if (out === undefined || argv.length !== 4) { process.stderr.write(`${usage}\n`); return 2; }
    const bytes = decodeBlock(fs.readFileSync(decode, 'utf8'));
    const map = parseMap(bytes.toString('utf8'), 'the recovered map');
    fs.writeFileSync(out, bytes);
    process.stdout.write(`coverage map for ${map.sha} (run ${map.runId ?? 'not given'}): ${Object.keys(map.files).length} files, ${map.sections.length} sections, ${Object.keys(map.unrecorded).length} unrecorded; written to ${out}\n`);
    return 0;
  }
  const run = value('--run'), source = value('--source'), sha = value('--sha');
  if (run === undefined || source === undefined || sha === undefined || out === undefined) { process.stderr.write(`${usage}\n`); return 2; }
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error(`--sha takes a full 40-character commit, got '${sha}'`);
  const head = git(source, ['rev-parse', 'HEAD']).trim();
  if (head !== sha) throw new Error(`${source} has ${head} checked out, not ${sha}: the map is read against the source that ran`);
  // Coverage offsets count in the bytes that ran: the checkout's own files, held to the SHA by a clean tree.
  const changed = git(source, ['status', '--porcelain', '--untracked-files=no']).trim();
  if (changed) throw new Error(`${source} has tracked changes, so its files are not the SHA's: ${changed.split('\n').slice(0, 3).join('; ')}`);
  const tracked = git(source, ['ls-tree', '-r', '--name-only', '-z', sha]).split('\0').filter(Boolean);
  const trackedSet = new Set(tracked);
  const read = (file: string) => trackedSet.has(file) ? fs.readFileSync(path.join(source, file), 'utf8') : null;
  const map = buildMap({ run, source, sha, runId: value('--run-id') ?? null, read, tracked });
  fs.writeFileSync(out, mapText(map));
  process.stdout.write(`coverage map for ${sha}: ${Object.keys(map.files).length} files, ${map.sections.length} sections, ${Object.keys(map.unrecorded).length} unrecorded; written to ${out}\n`);
  process.stdout.write(`unrecorded by reason: ${unrecordedKinds(map)}\n`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.exitCode = main(process.argv.slice(2)); }
  catch (error) { process.stderr.write(`coverage-map: ${(error as Error).message}\n`); process.exitCode = 1; }
}
