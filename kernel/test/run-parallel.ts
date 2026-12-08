/** c2 Unit A: isolated section workers, a drained serial lane, bounded children and owned cleanup.
 * --workers 1 keeps the original whole-suite environment; --split-serial is the isolated reference.
 * Time options are milliseconds. Logs and result.json are kept on failure, or with --keep-logs.
 */
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { childEnv } from './gate-env.ts';
import { agentProcessIdentity } from '../src/procstart.ts';
import { runInstalledProcess } from '../src/win32proc.ts';
import { acquireGateLock, LockError, type GateWait, gateLockOffNotice } from './gate-lock.ts';
import { LINUX_SKIP_PATH, applyPlatformSkips, parseLinuxSkip, platformRefusals, platformSkips, suiteText } from '../../tools/section-select.mts';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SERIAL_SECTIONS = [29, 31, 113, 1197];
// 2026-10-11: 29 and 31 failed at 12 workers; 113 failed at 8. All passed alone.
// 29 launches eight writers; 31 spins a reader beside concurrent CLI reads; 113 has timing assertions.
const SNAPSHOT_LIMIT = 30_000;
const CLEANUP_LIMIT = 30_000;
const STREAM_LIMIT = 10_000;
export interface ProcessRow { pid: number; parentPid: number; start: string; command: string; cpu?: number; threads?: unknown; group?: number; marker?: string }
/** The variable that names the section a process was started for (kickoffs/s157 row 4): its run folder. */
export const SECTION_MARKER = 'DESKPOST_GATE_SECTION';

/** Small diagnostic commands also have exit and stream deadlines. No shell interpolation of caller text. */
export function boundedCommand(command: string, args: string[], timeout = SNAPSHOT_LIMIT): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '', finished = false;
    let stream: ReturnType<typeof setTimeout> | undefined;
    const finish = (error?: Error) => {
      if (finished) return;
      finished = true; clearTimeout(timer); clearTimeout(stream);
      child.stdout.destroy(); child.stderr.destroy();
      if (error) reject(error); else resolve(out);
    };
    const timer = setTimeout(() => { child.kill(); finish(new Error(`${command} exceeded ${timeout}ms`)); }, timeout);
    child.stdout.on('data', (chunk) => { out += String(chunk); });
    child.stderr.on('data', (chunk) => { err += String(chunk); });
    child.on('error', finish);
    child.on('exit', () => { stream = setTimeout(() => finish(new Error(`${command}: output streams did not close`)), STREAM_LIMIT); });
    child.on('close', (code) => finish(code === 0 ? undefined : new Error(`${command} exit ${code}: ${err.trim()}`)));
  });
}
/** Bounded argv-only reads, with the installed program's existing resolution semantics. */
async function processRead(action: string, args: string[] = [], timeout = SNAPSHOT_LIMIT): Promise<Record<string, unknown>> {
  const fix = 'Set DESKPOST_KERNEL to an existing Deskpost .exe, or install Deskpost and put its bin folder on PATH.';
  try {
    const text = await boundedCommand(runInstalledProcess(null), ['process', action, ...args], timeout);
    const value: unknown = JSON.parse(text);
    if (!value || typeof value !== 'object' || Array.isArray(value) || 'refusal' in value && value.refusal) throw Error('invalid response or refusal');
    return value as Record<string, unknown>;
  } catch (error) { throw Error(`Windows process reader ${action}: ${String(error)} ${fix}`); }
}
interface WindowsRow extends ProcessRow { name: string }

function remainingTime(until: number, operation: string): number {
  const remaining = until - performance.now();
  if (remaining <= 0) throw Error(operation + ' exceeded its deadline');
  return Math.ceil(remaining);
}

/** Drain the whole bounded batch before exposing any failure. */
async function readBatch<T, U>(items: readonly T[], read: (item: T) => Promise<U>): Promise<U[]> {
  const values: U[] = [];
  let next = 0;
  const workers = await Promise.allSettled(Array.from({ length: Math.min(8, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      values[index] = await read(items[index]!);
    }
  }));
  for (const worker of workers) if (worker.status === 'rejected') throw worker.reason;
  return values;
}

/** Read parent links as supplied by a single native snapshot. */
async function windowsList(until: number, nodeOnly = false): Promise<WindowsRow[]> {
  const value = await processRead('list', nodeOnly ? ['--name', 'node.exe'] : [], remainingTime(until, 'Windows process reader snapshot'));
  if (!Array.isArray(value.processes)) throw Error('Windows process reader list: missing processes array');
  const rows = value.processes as Record<string, unknown>[];
  const seen = new Set<number>();
  return rows.map(row => {
    if (!row || !Number.isSafeInteger(row.pid) || Number(row.pid) < 0 || !Number.isSafeInteger(row.parent_pid)
      || Number(row.parent_pid) < 0 || seen.has(Number(row.pid))) throw Error('Windows process reader list: invalid process identity');
    const pid = Number(row.pid);
    seen.add(pid);
    const name = typeof row.name === 'string' ? row.name : '';
    const image = typeof row.path === 'string' ? row.path : name || 'unavailable';
    const command = typeof row.command_line === 'string' && row.command_line ? row.command_line : 'command line unavailable; image: ' + image;
    return { pid, parentPid: Number(row.parent_pid), name, start: '', command };
  });
}

export async function processTable(_detail = false): Promise<ProcessRow[]> {
  if (process.platform === 'win32') {
    const until = performance.now() + SNAPSHOT_LIMIT;
    const [native, nodeCommands] = await readBatch([false, true], (nodeOnly) => windowsList(until, nodeOnly));
    const commands = new Map(nodeCommands!.map(row => [row.pid, row]));
    const needed = new Set([process.pid]);
    for (const row of native!) if (/^node[.]exe$/i.test(row.name)) needed.add(row.pid);
    for (let size = -1; size !== needed.size;) {
      size = needed.size;
      for (const row of native!) if (needed.has(row.parentPid)) needed.add(row.pid);
    }
    const rows = await readBatch(native!, async ({ name, ...row }) => {
      const start = needed.has(row.pid) ? await windowsStart(row.pid, false, remainingTime(until, 'Windows process reader snapshot')) : '';
      if (start === null) return [];
      const detail = commands.get(row.pid);
      return [{ ...row, start, command: detail?.name === name && detail.parentPid === row.parentPid ? detail.command : row.command }];
    });
    return rows.flat();
  }
  const text = await boundedCommand('ps', ['-eo', 'pid=,ppid=,pgid=,lstart=,args=']);
  return text.split('\n').flatMap((line) => {
    const m = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\d+\s+\S+\s+\d+)\s+(.*)$/.exec(line);
    return m ? [{ pid: Number(m[1]), parentPid: Number(m[2]), group: Number(m[3]), start: m[4]!, command: m[5]!, ...sectionMarker(Number(m[1])) }] : [];
  });
}
/** A Linux process's section marker from its environment; an environment this user cannot read has none. */
function sectionMarker(pid: number): { marker?: string } {
  if (process.platform !== 'linux') return {};
  try {
    const found = fs.readFileSync(`/proc/${pid}/environ`, 'latin1').split('\0').find((entry) => entry.startsWith(`${SECTION_MARKER}=`));
    return found === undefined ? {} : { marker: found.slice(SECTION_MARKER.length + 1) };
  } catch { return {}; }
}
export function descendants(rows: ProcessRow[], root: number, since: number, marker?: string): ProcessRow[] {
  const owned = new Set([root]);
  // AN ORPHAN THAT STARTED ITS OWN SESSION leaves the section's group too (kickoffs/s157 row 4), but it keeps the
  // environment it was started with, and with it the section's marker.
  if (marker !== undefined) for (const row of rows) if (row.marker === marker) owned.add(row.pid);
  // Parent links are retained by the OS even after an exited root. Ignore earlier PID incarnations.
  // OFF WINDOWS AN ORPHAN IS RE-PARENTED and its link is gone (kickoffs/s156 row 2), but a section root leads its own
  // process group (it is started detached), and an orphan that did not start its own session stays in it.
  for (const row of rows) if (process.platform !== 'win32' && row.group === root && Date.parse(row.start) >= since - 1000) owned.add(row.pid);
  let added = true;
  while (added) {
    added = false;
    for (const row of rows) if (!owned.has(row.pid) && owned.has(row.parentPid) &&
      (process.platform !== 'win32' || Date.parse(row.start) >= since - 1000)) { owned.add(row.pid); added = true; }
  }
  return rows.filter((row) => owned.has(row.pid));
}
/** A process's start identity. ON LINUX procstart.ts's, ticks since boot (kickoffs/s158 row 1): `ps lstart` moves whenever
 * WSL2 steps its clock, so a section's root read as another process and cleanup ended nothing (section 218). */
export async function startIdentity(pid: number): Promise<string | null> {
  if (process.platform === 'linux') return agentProcessIdentity(pid, { fresh: true });
  if (process.platform !== 'win32') return (await processTable()).find((row) => row.pid === pid)?.start ?? null;
  return windowsStart(pid, true);
}
/** Null proves exit; unreadable is retained for diagnostics and refuses a required ownership read. */
async function windowsStart(pid: number, required: boolean, timeout = SNAPSHOT_LIMIT): Promise<string | null> {
  const value = await processRead('start', [String(pid)], timeout);
  if (value.pid !== pid || !('start_utc' in value)) throw Error('Windows process reader start: missing required identity');
  if (value.start_utc === null) return null;
  if (typeof value.start_utc === 'string' && Number.isFinite(Date.parse(value.start_utc))) return value.start_utc;
  if (!required && typeof value.start_utc === 'string' && value.start_utc.startsWith('unreadable')) return '';
  throw Error(`Windows process reader start: unreadable required identity for ${pid}`);
}
/** A survivor has the ID AND start time observed while the fixture was alive, as cleanup's `endOwned` checks.
 * An ID reused before or after `runEnd` belongs to another process. An unreadable start time is an exiting
 * process, gone, as `startIdentity` reads it; it cannot establish ownership.
 * ON LINUX AN IDENTITY RECORDED AS procstart.ts SPELLS IT DECIDES (kickoffs/s157 row 5): `ps lstart` moves
 * whenever WSL2 steps its clock, so a live survivor read as another process; ticks since boot never move. */
export function survivorRows(rows: ProcessRow[], identities: (Pick<ProcessRow, 'pid' | 'start'> & { identity?: string })[], runEnd: number): ProcessRow[] {
  return rows.filter((row) => row.start !== '' && identities.some((owned) => owned.pid === row.pid &&
    (process.platform === 'linux' && owned.identity !== undefined ? agentProcessIdentity(row.pid, { fresh: true }) === owned.identity : owned.start === row.start && !(Date.parse(row.start) > runEnd))));
}
export async function endOwned(rows: ProcessRow[]): Promise<void> {
  // Before EACH PID-based kill compare its creation time again. Never kill by image or command-line match.
  if (process.platform === 'win32') {
    if (rows.some(row => !row.start || !Number.isFinite(Date.parse(row.start)))) throw Error('cleanup identity missing; no process ended');
    const until = performance.now() + CLEANUP_LIMIT;
    const remaining = () => {
      const value = until - performance.now();
      if (value <= 0) throw Error('owned process cleanup exceeded its deadline');
      return value;
    };
    // Do not use /T: taskkill would traverse descendants whose identity was never checked.
    for (const row of [...rows].reverse()) {
      if (await windowsStart(row.pid, true, remaining()) !== row.start) continue;
      try { await boundedCommand('taskkill.exe', ['/PID', String(row.pid), '/F'], remaining()); }
      catch (error) { if (await windowsStart(row.pid, true, remaining()) === row.start) throw error; }
    }
    while (performance.now() < until) {
      const alive = await readBatch(rows, async row => await windowsStart(row.pid, true, remaining()) === row.start);
      if (!alive.some(Boolean)) return;
      await new Promise<void>(resolve => setImmediate(resolve));
    }
    throw Error('owned processes still alive after cleanup');
  } else {
    // On Linux each row's identity is read once, here, just after the table that owned it: its `start` is `ps lstart`.
    const linux = process.platform === 'linux';
    const owned = linux ? await Promise.all(rows.map(async (row) => ({ ...row, start: await startIdentity(row.pid) ?? '' }))) : rows;
    for (const row of owned) {
      if (row.start !== '' && await startIdentity(row.pid) === row.start) {
        try { process.kill(-row.pid, 'SIGKILL'); } // Detached section roots own a process group.
        catch (e) {
          if ((e as NodeJS.ErrnoException).code !== 'ESRCH') throw e;
          if (await startIdentity(row.pid) === row.start) { try { process.kill(row.pid, 'SIGKILL'); } catch (again) { if ((again as NodeJS.ErrnoException).code !== 'ESRCH') throw again; } }
        }
      }
    }
    const until = Date.now() + CLEANUP_LIMIT;
    while (Date.now() < until) {
      const now = linux ? [] : await processTable();
      const alive = linux ? (await Promise.all(owned.map(async (row) => row.start !== '' && await startIdentity(row.pid) === row.start))).some(Boolean)
        : owned.some((row) => now.some((p) => p.pid === row.pid && p.start === row.start));
      if (!alive) return;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error('owned processes still alive after cleanup');
  }
}
/** Collect parent links in a snapshot with an observed root. */
function linkedWindowsRows(rows: WindowsRow[], rootPid: number): WindowsRow[] {
  const root = rows.find(row => row.pid === rootPid);
  if (!root) return [];
  const linked = new Set([rootPid]);
  const result = [root];
  for (let size = -1; size !== linked.size;) {
    size = linked.size;
    for (const row of rows) {
      if (!linked.has(row.parentPid) || linked.has(row.pid)) continue;
      linked.add(row.pid);
      result.push(row);
    }
  }
  return result;
}

/** Compatibility for callers that started the child without a job. Both lists must show
 * the original live root. An exit callback records when the caller observed exit, which
 * cannot establish ownership of processes that merely name the departed root's identifier. */
async function windowsOwnedRows(rootPid: number, identity: string | null): Promise<ProcessRow[]> {
  const until = performance.now() + SNAPSHOT_LIMIT;
  const unverifiedRoot = () => Error('Windows cleanup requires the original live root identity; no process ended');
  if (!identity) throw unverifiedRoot();
  let candidates = linkedWindowsRows(await windowsList(until), rootPid);
  while (candidates.length > 0) {
    const starts = new Map(await readBatch(candidates, async row => [
      row.pid, await windowsStart(row.pid, false, remainingTime(until, 'Windows ownership snapshot')),
    ] as const));
    const snapshot = linkedWindowsRows(await windowsList(until), rootPid);
    if (snapshot.some(row => !starts.has(row.pid))) {
      candidates = snapshot;
      continue;
    }
    const after = await readBatch(snapshot, row => windowsStart(row.pid, false, remainingTime(until, 'Windows ownership snapshot')));
    if (snapshot.some((row, index) => starts.get(row.pid) !== after[index])) {
      candidates = linkedWindowsRows(await windowsList(until), rootPid);
      continue;
    }
    const root = snapshot.find(row => row.pid === rootPid);
    if (root?.parentPid !== process.pid || starts.get(rootPid) !== identity) throw unverifiedRoot();
    const confirmed = new Map([[rootPid, identity]]);
    const excluded = new Set<number>();
    const owned: ProcessRow[] = [];
    for (const row of snapshot) {
      const { name: _name, ...fields } = row;
      const start = starts.get(row.pid);
      if (start === '') throw Error('Windows process reader start: unreadable required identity for ' + row.pid);
      if (start === null) continue;
      if (start === undefined) throw Error('Windows ownership snapshot lost identity for ' + row.pid);
      if (row.pid !== rootPid) {
        const parent = confirmed.get(row.parentPid);
        if (excluded.has(row.parentPid) || parent && Date.parse(start) < Date.parse(parent)) {
          excluded.add(row.pid);
          continue;
        }
        if (!parent) throw Error('Windows ownership snapshot lacks the required parent identity for ' + row.pid);
      }
      confirmed.set(row.pid, start);
      owned.push({ ...fields, start });
    }
    return owned;
  }
  throw unverifiedRoot();
}
export async function terminateOwnedTree(pid: number, since: number, identity: string | null, _observedExitAt?: number): Promise<void> {
  if (process.platform === 'win32') {
    await endOwned(await windowsOwnedRows(pid, identity));
    return;
  }
  const rows = descendants(await processTable(), pid, since);
  const root = rows.find((row) => row.pid === pid);
  if (root && (identity === null || (process.platform === 'linux' ? await startIdentity(root.pid) : root.start) !== identity || root.parentPid !== process.pid)) throw new Error('child identity changed or could not be read; no process ended');
  await endOwned(rows);
}
/**
 * A SECTION A KICKOFF REQUIRES MUST PASS, NOT SKIP (kickoffs/s120 row 9; c14 ran two green gates that skipped section
 * 149): each named section whose verdict in a sections.log is SKIP, or which the log does not name, is a problem.
 * Moved here from tools/gate.ts so a focused run checks it with the same code (kickoffs/s140 row 4).
 */
export function requiredSectionProblems(logText: string, required: string[]): string[] {
  const verdicts = new Map<string, string>();
  for (const line of logText.split(/\r?\n/)) {
    const m = /^section (\d+): (\S+)/.exec(line);
    if (m) verdicts.set(m[1]!, m[2]!);
  }
  return required.flatMap((section) => {
    const verdict = verdicts.get(section);
    return verdict === undefined ? [`section ${section}: absent`] : verdict === 'SKIP' ? [`section ${section}: SKIP`] : [];
  });
}
/** The gate.required-sections verdict and its words, for tools/gate.ts and this runner alike. */
export function requiredSectionsVerdict(logText: string, required: string[]): { status: 'pass' | 'fail'; detail: string } {
  const problems = requiredSectionProblems(logText, required);
  return { status: problems.length ? 'fail' : 'pass',
    detail: problems.length ? `a section this gate was told to require did not pass: ${problems.join('; ')}` : `sections ${required.join(', ')} each ran with a verdict other than SKIP` };
}
/**
 * A REQUIRED SECTION THAT CANNOT PASS HERE IS REFUSED BEFORE ANYTHING RUNS (kickoffs/s153 row 5): s152's first push tier
 * ran 19m 43s and then failed only gate.required-sections, for seven sections it skips by declaration on Windows. A
 * section opened as `if (selected(N) && prerequisite(N, () => <condition>, '<reason>'))` skips whole when <condition> is
 * false, and the terms of <condition> a runner can judge without running the section are judged here: the platform,
 * the kernel under test (LIBRARY_SELFTEST_KERNEL), and that the suite is the TypeScript source. One term known false
 * makes the skip known. A term it cannot judge (a file on disk, a probe), and a prerequisite inside a section's body,
 * leave the section to the end-of-run verdict, as before.
 */
export interface DeclaredSkip { section: number; reason: string }
export interface SkipContext { platform: NodeJS.Platform; kernel: string[] }
export function runnerSkipContext(): SkipContext {
  return { platform: process.platform, kernel: (process.env['LIBRARY_SELFTEST_KERNEL'] ?? '').split(/\s+/).filter((part) => part.length > 0) };
}
/** The text of one call's arguments from just after its `(`, split at top-level commas; quotes and brackets respected. */
function callArguments(text: string, from: number): string[] | null {
  const args: string[] = [];
  let depth = 0, quote = '', start = from;
  for (let i = from; i < text.length; i += 1) {
    const c = text[i]!;
    if (quote) { if (c === '\\') i += 1; else if (c === quote) quote = ''; continue; }
    if (c === "'" || c === '"' || c === '`') quote = c;
    else if ('([{'.includes(c)) depth += 1;
    else if (')]}'.includes(c)) {
      if (depth === 0) { args.push(text.slice(start, i).trim()); return args; }
      depth -= 1;
    } else if (c === ',' && depth === 0) { args.push(text.slice(start, i).trim()); start = i + 1; }
  }
  return null;
}
/** `a && b && c` at the top level, as its terms. */
function conjuncts(condition: string): string[] {
  const terms: string[] = [];
  let depth = 0, quote = '', start = 0;
  for (let i = 0; i < condition.length; i += 1) {
    const c = condition[i]!;
    if (quote) { if (c === '\\') i += 1; else if (c === quote) quote = ''; continue; }
    if (c === "'" || c === '"' || c === '`') quote = c;
    else if ('([{'.includes(c)) depth += 1;
    else if (')]}'.includes(c)) depth -= 1;
    else if (depth === 0 && condition.startsWith('&&', i)) { terms.push(condition.slice(start, i).trim()); start = i + 2; i += 1; }
  }
  terms.push(condition.slice(start).trim());
  return terms;
}
/** One term's value in this context, or null when only the section could say. */
function knownTerm(term: string, context: SkipContext): boolean | null {
  const t = term.replace(/\s+/g, ' ');
  const exe = context.kernel.length === 1 && /\.exe$/i.test(context.kernel[0]!);
  switch (t) {
    case "process.platform === 'win32'": return context.platform === 'win32';
    case "process.platform !== 'win32'": return context.platform !== 'win32';
    case "process.platform === 'linux'": return context.platform === 'linux';
    case "process.platform !== 'linux'": return context.platform !== 'linux';
    case '!isCompiled()': return true; // a runner runs the TypeScript suite; a compiled kernel is LIBRARY_SELFTEST_KERNEL
    case 'KERNEL_COMMAND.length === 0': return context.kernel.length === 0;
    case 'KERNEL_COMMAND.length === 1': return context.kernel.length === 1;
    case '/\\.exe$/i.test(KERNEL_COMMAND[0]!)': return exe;
    case 'releaseTreeUnderTest() !== null': return context.platform === 'win32' && exe ? null : false;
    default: return null;
  }
}
/** This platform's skips by `kernel/test/linux-skip.json` (kickoffs/s153 row 6): the list on Linux, nothing elsewhere,
 * and nothing in a tree without the file. */
export function readPlatformSkips(platform: string = process.platform): Map<number, string> {
  const file = path.join(HERE, path.basename(LINUX_SKIP_PATH));
  return fs.existsSync(file) ? platformSkips(platform, parseLinuxSkip(fs.readFileSync(file, 'utf8'))) : new Map();
}
/** THE SKIP LIST A RUN APPLIES (kickoffs/s157 row 3): `linux-skip.json` names the real suite's sections, so it applies to
 * the real `selftest.ts` beside this runner only. Any other suite gets the list its caller hands it with `--skip-list
 * <file>`, or none: a fixture's section 4 is not the real section 4. */
export function suiteSkips(options: Pick<Options, 'suite' | 'skipList'>, platform: string = process.platform): Map<number, string> {
  if (options.skipList !== null) return platformSkips(platform, parseLinuxSkip(fs.readFileSync(options.skipList, 'utf8')));
  return path.resolve(options.suite) === path.join(HERE, 'selftest.ts') ? readPlatformSkips(platform) : new Map();
}
/** Every refusal of a required list before a run: the platform's skips, then the suite's known declared ones. */
export function requiredListRefusals(required: readonly string[], suiteText: string, skips: Map<number, string> = readPlatformSkips()): string[] {
  return [...platformRefusals(required, skips), ...requiredRefusals(required, knownDeclaredSkips(suiteText))];
}
/** Read a literal without evaluating source. Dynamic templates remain an explicit preflight refusal. */
function prerequisiteReason(source: string): string | undefined {
  const quote = source[0];
  if (!quote || !['\'', '"', '`'].includes(quote) || source.at(-1) !== quote) return undefined;
  const body = source.slice(1, -1);
  if (quote === '`' && body.includes('${')) return undefined;
  let result = '';
  for (let i = 0; i < body.length; i += 1) {
    const c = body[i]!;
    if (c === quote || (quote !== '`' && /[\r\n]/.test(c))) return undefined;
    if (c !== '\\') { result += c; continue; }
    const escape = body[++i];
    if (escape === undefined || /[1-9]/.test(escape) || (escape === '0' && /[0-9]/.test(body[i + 1] ?? ''))) return undefined;
    if (escape === '\n') continue;
    if (escape === '\r') { if (body[i + 1] === '\n') i += 1; continue; }
    if (escape === 'x' || escape === 'u') {
      const rest = body.slice(i + 1);
      const hex = (escape === 'x' ? /^[0-9a-f]{2}/i : /^(?:[0-9a-f]{4}|\{[0-9a-f]{1,6}\})/i).exec(rest)?.[0];
      if (!hex) return undefined;
      const value = Number.parseInt(hex.replace(/[{}]/g, ''), 16);
      if (value > 0x10ffff) return undefined;
      result += String.fromCodePoint(value); i += hex.length;
    } else result += ({ n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v', '0': '\0' } as Record<string, string>)[escape] ?? escape;
  }
  return result;
}
export function knownDeclaredSkips(suiteText: string, context: SkipContext = runnerSkipContext()): DeclaredSkip[] {
  const skips: DeclaredSkip[] = [];
  for (const open of suiteText.matchAll(/^if \(selected\((\d+)\) && prerequisite\((\d+), \(\) => /gm)) {
    if (open[1] !== open[2]) continue;
    const args = callArguments(suiteText, open.index! + open[0].length);
    if (args === null || args.length !== 2) continue;
    const reason = prerequisiteReason(args[1]!);
    if (reason === undefined) { skips.push({ section: Number(open[1]), reason: `section ${open[1]}'s prerequisite reason could not be read` }); continue; }
    if (conjuncts(args[0]!).some((term) => knownTerm(term, context) === false)) skips.push({ section: Number(open[1]), reason });
  }
  return skips;
}
/** Each required section known to skip here, in its words: `section 21 cannot be required here: requires POSIX`. */
export function requiredRefusals(required: readonly string[], skips: readonly DeclaredSkip[]): string[] {
  return required.flatMap((section) => {
    const skip = skips.find((candidate) => String(candidate.section) === section);
    return skip ? [`section ${section} cannot be required here: ${skip.reason}`] : [];
  });
}
export interface Options { suite: string; workers: number; splitSerial: boolean; sectionTimeout: number; wholeTimeout: number; keepLogs: boolean; noWait: boolean; snapshotFailure: boolean; logFailure?: 'log' | 'folder'; requireSections: string[]; skipList: string | null }
export function parseOptions(argv: string[]): Options {
  const options: Options = { suite: path.join(HERE, 'selftest.ts'), workers: Number(process.env['DESKPOST_GATE_WORKERS'] ?? 8), splitSerial: false, sectionTimeout: 600_000, wholeTimeout: 2_700_000, keepLogs: false, noWait: false, snapshotFailure: false, requireSections: [], skipList: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === '--split-serial') options.splitSerial = true;
    else if (arg === '--require-sections' && argv[i + 1]) {
      const value = argv[++i]!;
      if (!/^\d+(,\d+)*$/.test(value)) throw new Error(`--require-sections takes section numbers separated by commas, such as 147,148; got '${value}'`);
      options.requireSections = value.split(',');
    }
    else if (arg === '--keep-logs') options.keepLogs = true;
    else if (arg === '--no-wait') options.noWait = true;
    else if (arg === '--test-snapshot-failure') options.snapshotFailure = true;
    else if (arg === '--test-log-failure' && (argv[i + 1] === 'log' || argv[i + 1] === 'folder')) options.logFailure = argv[++i] as 'log' | 'folder';
    else if (arg === '--suite' && argv[i + 1]) options.suite = path.resolve(argv[++i]!);
    else if (arg === '--skip-list' && argv[i + 1]) options.skipList = path.resolve(argv[++i]!);
    else if (['--workers', '--section-timeout', '--whole-timeout'].includes(arg) && argv[i + 1]) {
      const value = Number(argv[++i]);
      if (!Number.isInteger(value) || value < 1) throw new Error(`${arg} must be a positive integer (timeouts in milliseconds)`);
      if (arg === '--workers') options.workers = value;
      else if (arg === '--section-timeout') options.sectionTimeout = value;
      else options.wholeTimeout = value;
    } else throw new Error(`unknown or incomplete argument '${arg}'`);
  }
  if (!Number.isInteger(options.workers) || options.workers < 1) throw new Error('DESKPOST_GATE_WORKERS must be a positive integer');
  if (options.splitSerial) options.workers = 1;
  // A whole run (a compiled kernel, or --workers 1) writes one 'section whole' line, so it cannot show which sections ran.
  if (options.requireSections.length && (process.env['LIBRARY_SELFTEST_KERNEL'] || options.workers === 1 && !options.splitSerial))
    throw new Error('--require-sections needs a run by section; a compiled kernel or --workers 1 runs the suite whole');
  if (options.snapshotFailure && options.suite === path.join(HERE, 'selftest.ts')) throw new Error('--test-snapshot-failure requires a fixture --suite');
  if (options.logFailure && options.suite === path.join(HERE, 'selftest.ts')) throw new Error('--test-log-failure requires a fixture --suite');
  return options;
}
export function sectionNumbers(text: string, selection = process.env['LIBRARY_SELFTEST_SECTIONS'] ?? ''): number[] {
  const values = selection.split(',').map((value) => value.trim()).filter(Boolean).map(Number);
  if (values.some((value) => !Number.isInteger(value) || value < 1)) throw new Error(`LIBRARY_SELFTEST_SECTIONS must be section numbers, got '${selection}'`);
  return [...new Set(values.length ? values : [...text.matchAll(/^if \(selected\((\d+)\)/gm)].map((m) => Number(m[1])))].sort((a, b) => a - b);
}
export interface Result { section: number | 'whole'; verdict: 'PASS' | 'FAIL' | 'SKIP'; checks: number; seconds: number; detail: string; output: string }

/** A near-limit pass is advice, never a new verdict. Limits are milliseconds, as in parseOptions. */
export function sectionLimitWarning(result: Pick<Result, 'section' | 'verdict' | 'seconds'>, limit: number): string {
  return result.verdict === 'PASS' && result.seconds > limit / 1000 * 0.7
    ? 'section ' + result.section + ' took ' + result.seconds.toFixed(1) + ' s of its ' + limit / 1000 + ' s limit' : '';
}
export function verdict(section: number | 'whole', status: number | null, output: string): Pick<Result, 'verdict' | 'checks' | 'detail'> {
  const lines = output.trim().split(/\r?\n/);
  const last = lines.at(-1) ?? '';
  const firstError = output.split(/\r?\n/).find(line => /\b(?:[A-Za-z_$][\w$]*Error|Error|error)(?: \[[^\]\r\n]+\])?:/.test(line));
  const nodeWarning = /^(?:\(node:\d+\) [A-Za-z]*Warning: .*|\(Use \x60node --trace-warnings \.\.\.\x60 .+\))$/;
  let end = lines.length - 1;
  while (end >= 0 && nodeWarning.test(lines[end]!)) end--;
  const pass = /^kernel self-test passed \((\d+) checks\)(?: after waiting \d+(?:\.\d+)?s for .+'s .+ gate)?\.$/.exec(lines[end] ?? '');
  if (status === 0 && pass && Number(pass[1]) > 0) return { verdict: 'PASS', checks: Number(pass[1]), detail: '' };
  // A failing assertion can contain a multiline CLI response. Its canonical header carries the count;
  // the final physical line can be ordinary fixture text, never a zero-check inference.
  const failed = /^kernel self-test FAILED \((\d+) of (\d+)\): ([\s\S]*)$/m.exec(output.trim());
  const skip = typeof section === 'number' && new RegExp(`^SKIP section ${section}: .+$`, 'm').test(output);
  const earlierFailure = output.trim().split(/\r?\n/).slice(0, -1).some((line) => /\b(FAILED|FAIL|ERROR|Error:)\b/.test(line));
  if (status === 1 && skip && !earlierFailure && failed && failed[1] === '1' && failed[2] === '0' && failed[3] === `LIBRARY_SELFTEST_SECTIONS selected no checks: ${section}`) {
    return { verdict: 'SKIP', checks: 0, detail: output.split(/\r?\n/).find((line) => line.startsWith(`SKIP section ${section}:`))! };
  }
  return { verdict: 'FAIL', checks: failed ? Number(failed[2]) : pass ? Number(pass[1]) : 0, detail: `exit ${status}: ${failed ? `kernel self-test FAILED (${failed[1]} of ${failed[2]}): ${failed[3]}` : firstError?.trim() || last || 'no verdict'}` };
}
function decodedCommand(command: string): string {
  return command.replace(/(-InputJsonBase64\s+)["']?([A-Za-z0-9+/=]+)["']?/gi, (_m, prefix: string, data: string) => `${prefix}${Buffer.from(data, 'base64').toString('utf8')}`);
}
/**
 * THE COVERAGE REQUEST (PLAN-selected-checks.md U0 and U4a; kickoffs/s259 row 1). `DESKPOST_RECORD_COVERAGE=1` in the
 * runner's environment gives each numbered section `NODE_V8_COVERAGE` in its own folder, so Node writes the coverage
 * of the section's process and of every Node process it starts that keeps the environment (`tools/coverage-map.mts`
 * reads it). The request itself never reaches a section, so a runner a section starts records nothing of its own;
 * without the request a section's environment is what it was before.
 */
export const COVERAGE_REQUEST = 'DESKPOST_RECORD_COVERAGE';
export const COVERAGE_FOLDER = 'coverage';
export function sectionEnvironment(section: number | 'whole', folder: string): NodeJS.ProcessEnv {
  const env = childEnv();
  const coverage = env[COVERAGE_REQUEST] === '1';
  delete env[COVERAGE_REQUEST];
  delete env['CLAUDE_CODE_SESSION_ID'];
  delete env['CODEX_THREAD_ID'];
  if (section !== 'whole') {
    if (coverage) env['NODE_V8_COVERAGE'] = path.join(folder, COVERAGE_FOLDER);
    for (const key of ['TEMP', 'TMP', 'TMPDIR', 'HOME', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA']) {
      const value = path.join(folder, key.toLowerCase()); fs.mkdirSync(value); env[key] = value;
    }
    env['LIBRARY_SELFTEST_SECTIONS'] = String(section);
    env[SECTION_MARKER] = folder;
    const cacheFolder = path.join(folder, 'psmodule'); fs.mkdirSync(cacheFolder);
    env['PSModuleAnalysisCachePath'] = path.join(cacheFolder, 'ModuleAnalysisCache');
  }
  return env;
}

/** An identifier from a job list is only a lookup key. Termination and waiting use the
 * same verified process handle. Re-enumerate after those processes exit to catch late children. */
export async function drainWindowsJob(job: {
  members(): number[];
  openMember(pid: number): { end(): void; exited(): boolean; close(): void } | null;
}, limit = CLEANUP_LIMIT): Promise<number[]> {
  const until = performance.now() + limit;
  const observed = new Set<number>();
  while (true) {
    remainingTime(until, 'Windows job cleanup');
    const pids = job.members();
    if (!pids.length) return [...observed];
    const opened: NonNullable<ReturnType<typeof job.openMember>>[] = [];
    try {
      for (const pid of pids) {
        const member = job.openMember(pid);
        if (!member) continue;
        opened.push(member);
        observed.add(pid);
        member.end();
      }
      if (opened.length === 0) await new Promise(resolve => setTimeout(resolve, 10));
      // Check every member still running on each pass, so a refused member's own limit is judged on time even while
      // an earlier member is still exiting (kickoffs/s253 row 1). A member seen to exit is not checked again.
      let running = opened;
      while ((running = running.filter(member => !member.exited())).length) {
        remainingTime(until, 'Windows job cleanup');
        await new Promise(resolve => setTimeout(resolve, 10));
      }
    } finally {
      for (const member of opened) member.close();
    }
  }
}

interface JobMemberApi {
  OpenProcess(access: number, inherit: number, pid: number): number;
  IsProcessInJob(process: number, job: number, belongs: Buffer): number;
  WaitForSingleObject(handle: number, milliseconds: number): number;
  TerminateProcess(handle: number, exitCode: number): number;
  CloseHandle(handle: number): void;
  GetLastError(): number;
}
interface JobApi extends JobMemberApi {
  CreateJobObjectW(attributes: null, name: Buffer): number;
  SetInformationJobObject(job: number, kind: number, data: Buffer, length: number): number;
  QueryInformationJobObject(job: number, kind: number, data: Buffer, length: number, returned: null): number;
  OpenJobObjectW(access: number, inherit: number, name: Buffer): number;
  AssignProcessToJobObject(job: number, process: number): number;
  GetCurrentProcess(): number;
}

function windowsJobApi(): JobApi {
  const { dlopen, FFIType: { ptr, i32, u32, i64_fast: handle } } =
    (import.meta as unknown as { require(name: string): any }).require('bun:ffi');
  return dlopen('kernel32.dll', {
    CreateJobObjectW: { args: [ptr, ptr], returns: handle },
    SetInformationJobObject: { args: [handle, i32, ptr, u32], returns: i32 },
    QueryInformationJobObject: { args: [handle, i32, ptr, u32, ptr], returns: i32 },
    OpenJobObjectW: { args: [u32, i32, ptr], returns: handle },
    AssignProcessToJobObject: { args: [handle, handle], returns: i32 },
    GetCurrentProcess: { args: [], returns: handle },
    OpenProcess: { args: [u32, i32, u32], returns: handle },
    WaitForSingleObject: { args: [handle, u32], returns: u32 },
    IsProcessInJob: { args: [handle, handle, ptr], returns: i32 },
    TerminateProcess: { args: [handle, u32], returns: i32 },
    CloseHandle: { args: [handle], returns: i32 },
    GetLastError: { args: [], returns: u32 },
  }).symbols;
}
// NUL supplies an empty config even when the target's cwd contains a Bun preload.
const BUN_WORKER_FLAGS = ['--config=NUL', '--no-env-file', '--no-install'];
const JOB_HOST = '--windows-job-host';
const JOB_MEMBER = '--windows-job-member';
const JOB_TARGET = '--windows-job-target';
const windowsJobName = (name: string) => Buffer.from(name + '\0', 'utf16le');

async function windowsJobMember(name: string, receipt: string, optionsKey: string, node: string, command: string, args: string[]): Promise<number> {
  const api = windowsJobApi();
  const job = api.OpenJobObjectW(0x0001 /* JOB_OBJECT_ASSIGN_PROCESS */, 0, windowsJobName(name));
  if (!job) throw Error('OpenJobObjectW failed: ' + api.GetLastError());
  try {
    if (!api.AssignProcessToJobObject(job, api.GetCurrentProcess())) throw Error('AssignProcessToJobObject failed: ' + api.GetLastError());
  } finally { api.CloseHandle(job); }
  // Start the Node launcher only after assignment. Windows enrolls it and its descendants.
  const child = spawn(node, [fileURLToPath(import.meta.url), JOB_TARGET, receipt, optionsKey, command, ...args],
    { windowsHide: true, stdio: ['ignore', 'inherit', 'inherit'] });
  return await new Promise<number>((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', code => resolve(code ?? 1));
  });
}

/** Use Node for the target and report its exact Windows status. Bun 1.4.4 narrows a
 * spawned child's exit code to eight bits, which would turn a status of 256 into success. */
async function windowsJobTarget(receipt: string, optionsKey: string, command: string, args: string[]): Promise<number> {
  const env = { ...process.env };
  const runtimeOptions = JSON.parse(env[optionsKey] ?? '[]') as [string, string][];
  delete env[optionsKey];
  for (const [name, value] of runtimeOptions) env[name] = value;
  const target = spawn(command, args, { env, windowsHide: true, stdio: ['ignore', 'inherit', 'inherit'] });
  const result = await new Promise<Pick<WindowsJobResult, 'status' | 'problem'>>(resolve => {
    target.once('exit', status => resolve({ status, problem: '' }));
    target.once('error', error => resolve({ status: null, problem: 'could not start: ' + error.message }));
  });
  fs.writeFileSync(receipt, JSON.stringify(result), { flag: 'wx' });
  return 0;
}

function jobMembers(api: JobApi, job: number): number[] {
  // JOBOBJECT_BASIC_PROCESS_ID_LIST: two DWORD counts followed by pointer-sized identifiers.
  for (let slots = 32; slots <= 65536; slots *= 2) {
    const list = Buffer.alloc(8 + 8 * slots);
    if (api.QueryInformationJobObject(job, 3, list, list.length, null)) {
      const assigned = list.readUInt32LE(0), listed = list.readUInt32LE(4);
      if (assigned !== listed || listed > slots) continue;
      return Array.from({ length: listed }, (_, index) => Number(list.readBigUInt64LE(8 + 8 * index)));
    }
    const error = api.GetLastError();
    if (error !== 234 /* ERROR_MORE_DATA */) throw Error('QueryInformationJobObject failed: ' + error);
  }
  throw Error('Windows job member list exceeded its bound');
}

/** How long a job member that refused termination with access denied may take to signal exit. Windows refuses
 * TerminateProcess on a process that is already exiting; on the development PC that was conhost.exe ending itself once its
 * console's processes were gone, signalled within 2ms (kickoffs/s253 row 1). */
export const DENIED_EXIT_LIMIT = 5_000;
export function openJobMember(api: JobMemberApi, job: number, pid: number, deniedExitLimit = DENIED_EXIT_LIMIT, now = () => performance.now()) {
  const member = api.OpenProcess(0x101001 /* SYNCHRONIZE | PROCESS_QUERY_LIMITED_INFORMATION | PROCESS_TERMINATE */, 0, pid);
  if (!member) {
    const error = api.GetLastError();
    if (error === 87 /* ERROR_INVALID_PARAMETER */) return null; // The listed process exited.
    throw Error('OpenProcess failed for Windows job member ' + pid + ': ' + error);
  }
  const belongs = Buffer.alloc(4);
  const checked = api.IsProcessInJob(member, job, belongs);
  if (!checked || !belongs.readUInt32LE()) {
    const error = api.GetLastError();
    api.CloseHandle(member);
    if (!checked) throw Error('IsProcessInJob failed: ' + error);
    return null;
  }
  let deniedAt: number | null = null;
  const exited = () => {
    const result = api.WaitForSingleObject(member, 0);
    if (result === 0) return true;
    if (result !== 258 /* WAIT_TIMEOUT */) throw Error('WaitForSingleObject failed: ' + api.GetLastError());
    if (deniedAt !== null && now() - deniedAt >= deniedExitLimit) {
      throw Error('TerminateProcess failed for Windows job member ' + pid + ': 5, and it was still running ' + deniedExitLimit + 'ms later');
    }
    return false;
  };
  return {
    exited,
    end() {
      if (exited() || api.TerminateProcess(member, 1)) return;
      const error = api.GetLastError();
      // Already exiting. Do not block here: drainWindowsJob ends every member, then waits on exited(), which fails
      // this one if it is still running after deniedExitLimit.
      if (error === 5 /* ERROR_ACCESS_DENIED */) { deniedAt = now(); return; }
      if (!exited()) throw Error('TerminateProcess failed for Windows job member ' + pid + ': ' + error);
    },
    close: () => { api.CloseHandle(member); },
  };
}

interface WindowsJobResult { status: number | null; problem: string; members: number[] }
async function windowsJobHost(receipt: string, optionsKey: string, node: string, command: string, args: string[]): Promise<number> {
  const api = windowsJobApi();
  const name = 'Local\\DeskpostTest-' + randomUUID();
  const job = api.CreateJobObjectW(null, windowsJobName(name));
  if (!job) throw Error('CreateJobObjectW failed: ' + api.GetLastError());
  let streamTimer: ReturnType<typeof setTimeout> | undefined;
  const result: WindowsJobResult = { status: null, problem: '', members: [] };
  try {
    // JOBOBJECT_EXTENDED_LIMIT_INFORMATION on 64-bit Windows. The owner stays outside the job.
    // Closing its last handle on any unexpected host exit is the emergency cleanup.
    const limits = Buffer.alloc(144);
    limits.writeUInt32LE(0x2000 /* JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE */, 16);
    if (!api.SetInformationJobObject(job, 9, limits, limits.length)) throw Error('SetInformationJobObject failed: ' + api.GetLastError());
    const targetReceipt = receipt + '.target';
    const child = spawn(process.execPath, [...BUN_WORKER_FLAGS, fileURLToPath(import.meta.url), JOB_MEMBER,
      name, targetReceipt, optionsKey, node, command, ...args], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.pipe(process.stdout, { end: false });
    child.stderr.pipe(process.stderr, { end: false });
    let launcherExited = false, launcherStatus: number | null = null;
    const exited = new Promise<void>(resolve => {
      child.once('exit', code => { launcherExited = true; launcherStatus = code; resolve(); });
      child.once('error', error => {
        result.problem = 'Windows job launcher: ' + error.message;
        if (child.pid === undefined) { launcherExited = true; resolve(); }
      });
    });
    const closed = new Promise<void>(resolve => child.once('close', () => resolve()));
    const stopped = new Promise<'stopped'>(resolve => {
      process.stdin.once('end', () => resolve('stopped'));
      process.stdin.once('error', () => resolve('stopped'));
      process.stdin.resume();
    });
    const streamsLate = exited.then(() => new Promise<void>(resolve => {
      streamTimer = setTimeout(() => {
        result.problem ||= 'output streams did not close within ' + STREAM_LIMIT + 'ms';
        resolve();
      }, STREAM_LIMIT);
    }));
    const stopResult = await Promise.race([closed, stopped, streamsLate]);
    // The launcher can still be joining when cancellation arrives. End it by its child
    // handle and observe exit before checking the job. The job cannot gain a new launcher.
    if (!launcherExited) child.kill();
    await exited;
    clearTimeout(streamTimer);
    if (launcherStatus === 0) {
      try {
        const target = JSON.parse(fs.readFileSync(targetReceipt, 'utf8')) as Pick<WindowsJobResult, 'status' | 'problem'>;
        result.status = target.status;
        result.problem = [result.problem, target.problem].filter(Boolean).join('; ');
      } catch (error) {
        result.problem = [result.problem, 'Windows target exit receipt unavailable: ' + String(error)].filter(Boolean).join('; ');
      }
    } else if (stopResult !== 'stopped') {
      result.problem ||= 'Windows job launcher failed (exit ' + launcherStatus + ')';
    }
    try {
      result.members = await drainWindowsJob({
        members: () => jobMembers(api, job),
        openMember: pid => openJobMember(api, job, pid),
      });
    } catch (error) {
      result.problem = [result.problem, 'cleanup failed: ' + String(error)].filter(Boolean).join('; ');
    }
    // Flush any remaining output from the terminated members. An out-of-job
    // handle can keep a stream open, so bound this wait too.
    const discardStreams = setTimeout(() => { child.stdout.destroy(); child.stderr.destroy(); }, 250);
    try { await closed; } finally { clearTimeout(discardStreams); }
    fs.writeFileSync(receipt, JSON.stringify(result), { flag: 'wx' });
    return 0;
  } finally {
    clearTimeout(streamTimer);
    process.stdin.pause();
    api.CloseHandle(job);
  }
}

interface WindowsCommand {
  command: string; args: string[]; env: NodeJS.ProcessEnv; cwd?: string; folder: string; limit: number;
}
function windowsExecutable(name: string): string | undefined {
  return (process.env['PATH'] ?? process.env['Path'] ?? '').split(path.delimiter)
    .map(entry => path.join(entry.replace(/^"|"$/g, ''), name))
    .find(file => path.isAbsolute(file) && fs.existsSync(file));
}
async function runWindowsCommand(spec: WindowsCommand, signal: AbortSignal, receive: (chunk: Buffer) => void,
  messages: { timeout: string; cancelled: string }): Promise<WindowsJobResult> {
  if (signal.aborted) return { status: null, problem: messages.cancelled, members: [] };
  const bun = windowsExecutable('bun.exe');
  if (!bun) return { status: null, problem: 'Windows test cleanup requires Bun on PATH.', members: [] };
  const node = process.versions['bun'] ? windowsExecutable('node.exe') : process.execPath;
  if (!node) return { status: null, problem: 'Windows test cleanup requires Node on PATH.', members: [] };
  const id = randomUUID();
  const receipt = path.resolve(spec.folder, 'job-' + id + '.json');
  // These options may run user preloads. Carry them through the helpers as inert
  // environment values and restore them only for the target inside the job.
  const env = { ...spec.env };
  const optionsKey = 'DESKPOST_TEST_RUNTIME_' + id.replaceAll('-', '');
  const runtimeOptions: [string, string][] = [];
  for (const [name, value] of Object.entries(env)) {
    if (/^(?:BUN|NODE)_OPTIONS$/i.test(name) && value !== undefined) {
      runtimeOptions.push([name, value]);
      delete env[name];
    }
  }
  env[optionsKey] = JSON.stringify(runtimeOptions);
  const child = spawn(bun, [...BUN_WORKER_FLAGS, fileURLToPath(import.meta.url), JOB_HOST,
    receipt, optionsKey, node, spec.command, ...spec.args], { cwd: spec.cwd, env, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
  child.stdout.on('data', receive);
  child.stderr.on('data', receive);
  child.stdin.on('error', () => { /* The host can exit before the stop pipe closes. */ });
  let problem = '';
  let cleanupTimer: ReturnType<typeof setTimeout> | undefined;
  let abandon: () => void = () => {};
  const deadline = new Promise<null>(resolve => { abandon = () => resolve(null); });
  const stop = (reason: string) => {
    if (problem) return;
    problem = reason;
    child.stdin.end();
    cleanupTimer = setTimeout(() => {
      problem += '; Windows job host exceeded its cleanup deadline';
      child.kill(); // Kill-on-close remains armed. A missing receipt fails the run.
      child.stdout.destroy(); child.stderr.destroy(); child.unref();
      abandon();
    }, CLEANUP_LIMIT + 1000);
  };
  const cancel = () => stop(messages.cancelled);
  const timer = setTimeout(() => stop(messages.timeout), spec.limit);
  signal.addEventListener('abort', cancel, { once: true });
  try {
    const closed = new Promise<number | null>(resolve => {
      child.once('error', error => { problem = 'could not start Windows job host: ' + error.message; });
      child.once('close', resolve);
    });
    const code = await Promise.race([closed, deadline]);
    if (code === 0) {
      const result = JSON.parse(fs.readFileSync(receipt, 'utf8')) as WindowsJobResult;
      return { ...result, problem: [problem, result.problem].filter(Boolean).join('; ') };
    }
    return { status: null, problem: [problem, 'Windows job host exited without confirming cleanup (exit ' + code + ')'].filter(Boolean).join('; '), members: [] };
  } catch (error) {
    return { status: null, problem: [problem, 'Windows job cleanup receipt unavailable: ' + String(error)].filter(Boolean).join('; '), members: [] };
  } finally {
    clearTimeout(timer); clearTimeout(cleanupTimer);
    signal.removeEventListener('abort', cancel);
    child.stdin.destroy();
  }
}

async function logWindowsCommand(spec: WindowsCommand, signal: AbortSignal, messages: { timeout: string; cancelled: string },
  options: { logFailure?: Options['logFailure']; snapshotFailure?: boolean; failed?: (status: number | null, output: string) => boolean; onOutput?: (chunk: string) => void } = {}) {
  const log = fs.createWriteStream(path.join(spec.folder, options.logFailure === 'log' ? 'missing/output.log' : 'output.log'));
  let logError: Error | undefined;
  log.on('error', error => { logError ??= error; });
  const logClosed = new Promise<void>(resolve => log.once('close', resolve));
  let output = '';
  const result = await runWindowsCommand(spec, signal, chunk => {
    output += String(chunk);
    log.write(chunk);
    options.onOutput?.(String(chunk));
  }, messages);
  log.end();
  await logClosed;
  let problem = result.problem;
  if (problem || options.failed?.(result.status, output)) {
    const folder = options.logFailure === 'folder' ? path.join(spec.folder, 'missing') : spec.folder;
    try {
      if (options.snapshotFailure) throw Error('planted snapshot failure (fixture suite only)');
      fs.writeFileSync(path.join(folder, 'snapshot.json'), JSON.stringify({
        reason: problem, runner: process.pid, command: spec.command, jobMembersEnded: result.members,
      }, null, 2));
    } catch (error) {
      try { fs.writeFileSync(path.join(folder, 'snapshot-error.txt'), String(error)); }
      catch (writeError) { problem += '; snapshot-error.txt write failed: ' + writeError; }
    }
  }
  if (logError) problem = [problem, 'log write failed: ' + logError].filter(Boolean).join('; ');
  return { status: result.status, problem, output };
}

export async function runSection(options: Options, section: number | 'whole', runFolder: string, signal: AbortSignal): Promise<Result> {
  const started = Date.now(); // a wall-clock time: process ownership compares it with each process start
  const clock = performance.now(); // durations only: the wall clock can step backwards (kickoffs/s181-r2 spare S2)
  const folder = path.join(runFolder, String(section)); fs.mkdirSync(folder);
  const env = sectionEnvironment(section, folder);
  const limit = section === 'whole' ? options.wholeTimeout : options.sectionTimeout;
  if (process.platform === 'win32') {
    const result = await logWindowsCommand({ command: process.execPath, args: [options.suite], env, folder, limit }, signal,
      { timeout: 'timeout after ' + limit + 'ms', cancelled: 'cancelled' }, {
        logFailure: options.logFailure, snapshotFailure: options.snapshotFailure,
        failed: (status, output) => verdict(section, status, output).verdict === 'FAIL',
      });
    const parsed = verdict(section, result.status, result.output);
    if (result.problem) {
      parsed.verdict = 'FAIL';
      parsed.detail = result.problem + '; ' + parsed.detail;
    }
    return { section, ...parsed, seconds: (performance.now() - clock) / 1000, output: result.output };
  }
  let output = '', problem = '', status: number | null = null;
  const child = spawn(process.execPath, [options.suite], { env, windowsHide: true, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let identityError = '';
  const identity = child.pid ? startIdentity(child.pid).catch(error => { identityError = String(error); return null; }) : Promise.resolve(null);
  const diagnosticFolder = options.logFailure === 'folder' ? path.join(folder, 'missing') : folder;
  const log = fs.createWriteStream(path.join(folder, options.logFailure === 'log' ? 'missing/output.log' : 'output.log'));
  let logError: Error | undefined;
  log.on('error', (error) => { logError ??= error; });
  const logClosed = new Promise<void>((resolve) => { log.once('close', resolve); });
  child.stdout.on('data', (chunk) => { output += String(chunk); log.write(chunk); });
  child.stderr.on('data', (chunk) => { output += String(chunk); log.write(chunk); });
  let owned: ProcessRow[] = [];
  const snapshot = async () => {
    if (options.snapshotFailure) throw new Error('planted snapshot failure (fixture suite only)');
    if (!child.pid) return;
    const expected = await identity;
    owned = descendants(await processTable(true), child.pid, started, folder);
    const root = owned.find((row) => row.pid === child.pid);
    if (root && (!expected || (process.platform === 'linux' ? await startIdentity(root.pid) : root.start) !== expected || root.parentPid !== process.pid)) {
      owned = [];
      if (!expected) problem += '; root identity unavailable; cleanup cannot be verified';
    }
    const savedEnv = Object.fromEntries(Object.entries(env).map(([key, value]) => [key, /^(LIBRARY_|DESKPOST_|ORCA_|CLAUDE_PID$)/.test(key) && !/(TOKEN|SECRET|PASSWORD|KEY)$/i.test(key) ? value : '(value not recorded)']));
    fs.writeFileSync(path.join(diagnosticFolder, 'snapshot.json'), JSON.stringify({ reason: problem, runner: process.pid, environment: savedEnv, descendantsEnvironment: 'not readable', processes: owned.map((row) => ({ ...row, command: decodedCommand(row.command) })) }, null, 2));
  };
  await new Promise<void>((resolve) => {
    let done = false, stream: ReturnType<typeof setTimeout> | undefined;
    const finish = (why = '') => { if (done) return; done = true; problem = why; clearTimeout(timer); clearTimeout(stream); signal.removeEventListener('abort', cancel); resolve(); };
    const cancel = () => finish('cancelled');
    const timer = setTimeout(() => finish(`timeout after ${section === 'whole' ? options.wholeTimeout : options.sectionTimeout}ms`), section === 'whole' ? options.wholeTimeout : options.sectionTimeout);
    signal.addEventListener('abort', cancel, { once: true });
    if (signal.aborted) cancel();
    child.on('error', (error) => finish(`could not start: ${error.message}`));
    child.on('exit', (code) => { status = code; stream = setTimeout(() => finish('output streams did not close within 10000ms'), STREAM_LIMIT); });
    child.on('close', (code) => { status = code; finish(); });
  });
  // Even a zero-check or tiny section can finish before its identity helper. Drain that bounded helper
  // before the section leaves its slot, so the lane and lock release are barriers for ALL owned spawns.
  await identity;
  if (identityError) problem += `; process identity failed: ${identityError}`;
  let parsed = verdict(section, status, output);
  if (problem || parsed.verdict === 'FAIL') {
    try { await snapshot(); } catch (error) {
      try { fs.writeFileSync(path.join(diagnosticFolder, 'snapshot-error.txt'), String(error)); }
      catch (writeError) { problem += `; snapshot-error.txt write failed: ${writeError}`; }
      // Diagnostics can fail independently. Obtain a minimal ownership table for cleanup regardless.
      try {
        if (child.pid) owned = descendants(await processTable(), child.pid, started, folder);
      } catch (again) { problem += `; ownership scan failed: ${again}`; }
    } finally {
      try {
        // Revalidate the root against the identity observed just after spawn, even in the fallback path.
        const expected = await identity;
        if (expected && !owned.some((row) => row.pid === child.pid)) {
          // Linux can still end its directly observed group when the diagnostic and backup scans fail.
          if (await startIdentity(child.pid!) === expected) owned.unshift({ pid: child.pid!, parentPid: process.pid, start: expected, command: options.suite });
        }
        const root = owned.find((row) => row.pid === child.pid);
        if (root && (expected === null || (process.platform === 'linux' ? await startIdentity(root.pid) : root.start) !== expected || root.parentPid !== process.pid)) {
          owned = [];
          if (!expected) problem += '; root identity unavailable; cleanup cannot be verified';
        }
        await endOwned(owned);
      } catch (error) { problem += `; cleanup failed: ${error}`; }
    }
  }
  child.stdout.destroy(); child.stderr.destroy(); child.unref(); log.end();
  await logClosed;
  if (logError) problem = [problem, `log write failed: ${logError}`].filter(Boolean).join('; ');
  if (problem) parsed = { ...parsed, verdict: 'FAIL', detail: `${problem}; ${parsed.detail}` };
  return { section, ...parsed, seconds: (performance.now() - clock) / 1000, output };
}
/** Unit B: one bounded child of the push tier's pool. On its limit, a cancel or a stream that will not close, the
 * snapshot is written beside its log, then the tree it owns is ended and checked gone; `problem` names `label`. */
export interface Bounded { status: number | null; output: string; problem: string; seconds: number }
export async function runBounded(spec: { label: string; command: string; args: string[]; env: NodeJS.ProcessEnv; cwd: string; limit: number; folder: string; onOutput?: (chunk: string) => void; logFailure?: Options['logFailure'] }, signal: AbortSignal): Promise<Bounded> {
  const started = Date.now(); // a wall-clock time: process ownership compares it with each process start
  const clock = performance.now(); // durations only: the wall clock can step backwards (kickoffs/s181-r2 spare S2)
  fs.mkdirSync(spec.folder, { recursive: true });
  if (process.platform === 'win32') {
    const result = await logWindowsCommand(spec, signal, {
      timeout: spec.label + ': exceeded its limit of ' + Math.round(spec.limit / 1000) + 's', cancelled: spec.label + ': cancelled',
    }, spec);
    return { ...result, seconds: (performance.now() - clock) / 1000 };
  }
  const child = spawn(spec.command, spec.args, { cwd: spec.cwd, env: spec.env, windowsHide: true, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let identityError = '';
  const identity = child.pid ? startIdentity(child.pid).catch(error => { identityError = String(error); return null; }) : Promise.resolve(null);
  const diagnosticFolder = spec.logFailure === 'folder' ? path.join(spec.folder, 'missing') : spec.folder;
  const log = fs.createWriteStream(path.join(spec.folder, spec.logFailure === 'log' ? 'missing/output.log' : 'output.log'));
  let logError: Error | undefined;
  log.on('error', (error) => { logError ??= error; });
  const logClosed = new Promise<void>((resolve) => { log.once('close', resolve); });
  let output = '', problem = '', status: number | null = null;
  child.stdout.on('data', (chunk) => { output += String(chunk); log.write(chunk); spec.onOutput?.(String(chunk)); });
  child.stderr.on('data', (chunk) => { output += String(chunk); log.write(chunk); spec.onOutput?.(String(chunk)); });
  await new Promise<void>((resolve) => {
    let done = false, stream: ReturnType<typeof setTimeout> | undefined;
    const finish = (why = '') => { if (done) return; done = true; problem = why; clearTimeout(timer); clearTimeout(stream); signal.removeEventListener('abort', cancel); resolve(); };
    const cancel = () => finish(`${spec.label}: cancelled`);
    const timer = setTimeout(() => finish(`${spec.label}: exceeded its limit of ${Math.round(spec.limit / 1000)}s`), spec.limit);
    signal.addEventListener('abort', cancel, { once: true });
    if (signal.aborted) cancel();
    child.on('error', (error) => finish(`${spec.label}: could not start: ${error.message}`));
    child.on('exit', (code) => { status = code; stream = setTimeout(() => finish(`${spec.label}: output streams did not close within ${STREAM_LIMIT}ms`), STREAM_LIMIT); });
    child.on('close', (code) => { status = code; finish(); });
  });
  const expected = await identity;
  if (identityError) problem += `; process identity failed: ${identityError}`;
  if (problem && child.pid) {
    try {
      const rows = descendants(await processTable(true), child.pid, started);
      fs.writeFileSync(path.join(diagnosticFolder, 'snapshot.json'), JSON.stringify({ reason: problem, runner: process.pid, processes: rows.map((row) => ({ ...row, command: decodedCommand(row.command) })) }, null, 2));
    } catch (error) {
      try { fs.writeFileSync(path.join(diagnosticFolder, 'snapshot-error.txt'), String(error)); }
      catch (writeError) { problem += `; snapshot-error.txt write failed: ${writeError}`; }
    }
    try { await terminateOwnedTree(child.pid, started, expected); } catch (error) { problem += `; cleanup failed: ${String(error)}`; }
  }
  child.stdout.destroy(); child.stderr.destroy(); child.unref(); log.end();
  await logClosed;
  if (logError) problem = [problem, `${spec.label}: log write failed: ${logError}`].filter(Boolean).join('; ');
  return { status, output, problem, seconds: (performance.now() - clock) / 1000 };
}
/** Unit B's one pool: shared items `slots` at a time, in the order given; then each exclusive item alone, after every
 * shared item has exited (the lane's global barrier). An item that throws stops new starts; the error is rethrown once
 * every started item has ended. */
export interface PoolItem<T> { name: string; exclusive: boolean; run(signal: AbortSignal): Promise<T> }
export async function runPool<T>(items: PoolItem<T>[], slots: number, signal: AbortSignal): Promise<T[]> {
  const shared = items.filter((item) => !item.exclusive);
  const results: T[] = [];
  let next = 0, error: unknown = null;
  const take = async (item: PoolItem<T>) => { try { results.push(await item.run(signal)); } catch (thrown) { error ??= thrown; } };
  await Promise.all(Array.from({ length: Math.min(slots, shared.length) }, async () => {
    while (next < shared.length && !signal.aborted && error === null) await take(shared[next++]!);
  }));
  for (const item of items.filter((candidate) => candidate.exclusive)) {
    if (signal.aborted || error !== null) break;
    await take(item);
  }
  if (error !== null) throw error;
  return results;
}
export async function run(options: Options, wait: GateWait | null = null): Promise<number> {
  // The suite's sections and its lane files' (kickoffs/s210 row 2): a fixture suite with no lanes folder is read alone.
  const policy = applyPlatformSkips(sectionNumbers(suiteText(options.suite)), suiteSkips(options));
  if (policy.line) process.stdout.write(policy.line + '\n');
  const sections = policy.sections;
  if (!sections.length) throw new Error('suite has no sections');
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'deskpost-gate-'));
  process.stdout.write(`runner log: ${folder}\n`);
  const controller = new AbortController();
  const cancel = () => controller.abort(); process.on('SIGINT', cancel); process.on('SIGTERM', cancel);
  const results: Result[] = [];
  const started = performance.now();
  try {
    const whole = Boolean(process.env['LIBRARY_SELFTEST_KERNEL']) || (options.workers === 1 && !options.splitSerial);
    if (whole) results.push(await runSection(options, 'whole', folder, controller.signal));
    else {
      const queue = sections.filter((section) => !SERIAL_SECTIONS.includes(section));
      let next = 0;
      await Promise.all(Array.from({ length: Math.min(options.workers, queue.length) }, async () => {
        while (next < queue.length && !controller.signal.aborted) results.push(await runSection(options, queue[next++]!, folder, controller.signal));
      }));
      // The barrier waits on all workers, including their stream and cleanup deadlines.
      for (const section of sections.filter((n) => SERIAL_SECTIONS.includes(n))) {
        if (controller.signal.aborted) break;
        results.push(await runSection(options, section, folder, controller.signal));
      }
    }
  } finally { process.removeListener('SIGINT', cancel); process.removeListener('SIGTERM', cancel); }
  results.sort((a, b) => Number(a.section) - Number(b.section));
  const total = results.reduce((sum, result) => sum + result.checks, 0);
  const failed = results.filter((result) => result.verdict === 'FAIL');
  const flatten = (value: string) => value.replace(/[\r\n]+/g, ' | ');
  const lines = results.map((r) => `section ${r.section}: ${r.verdict} ${r.checks} checks ${r.seconds.toFixed(3)}s${r.detail ? ` ${flatten(r.detail)}` : ''}`);
  fs.writeFileSync(path.join(folder, 'sections.log'), lines.join('\n') + '\n');
  fs.writeFileSync(path.join(folder, 'result.json'), JSON.stringify({ seconds: (performance.now() - started) / 1000, total, cancelled: controller.signal.aborted, results: results.map(({ output: _output, ...r }) => r) }, null, 2));
  for (const line of lines) process.stdout.write(line + '\n');
  for (const result of results) { const warning = sectionLimitWarning(result, result.section === 'whole' ? options.wholeTimeout : options.sectionTimeout); if (warning) process.stdout.write(warning + '\n'); }
  // Prune only old, real run directories in this temporary home; preserve recent and linked entries.
  const runRetentionMs = 7 * 24 * 60 * 60 * 1000, runPruneLimit = 200, temporaryHome = os.tmpdir();
  let removed = 0, pruneFailed = 0, firstPruneError = '';
  try {
    const old = fs.readdirSync(temporaryHome).flatMap(name => {
      const candidate = path.join(temporaryHome, name);
      if (!/^deskpost-gate-[A-Za-z0-9]{6}$/.test(name) || candidate === folder) return [];
      try { const stat = fs.lstatSync(candidate); return stat.isDirectory() && stat.mtimeMs < Date.now() - runRetentionMs ? [{ candidate, mtime: stat.mtimeMs }] : []; }
      catch { return []; } // A disappeared or unreadable entry is not a candidate.
    }).sort((a, b) => a.mtime - b.mtime).slice(0, runPruneLimit);
    for (const { candidate } of old) {
      try { fs.rmSync(candidate, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }); removed++; }
      catch (error) { pruneFailed++; firstPruneError ||= (error as NodeJS.ErrnoException).code ?? (error as Error).message; }
    }
  } catch { /* A temporary home that cannot be listed must not change the run verdict. */ }
  if (removed) process.stderr.write(`runner: removed ${removed} run folders older than 7 days from ${temporaryHome}\n`);
  if (pruneFailed) process.stderr.write(`runner: warning: could not remove ${pruneFailed} old run folders (${firstPruneError}); kept\n`);
  // Checked before any section folder is removed, so a required section that SKIPs keeps its evidence.
  const required = options.requireSections.length ? requiredSectionsVerdict(lines.join('\n'), options.requireSections) : null;
  if (required) process.stdout.write(`${required.status.toUpperCase()} gate.required-sections: ${required.detail}\n`);
  const bad = failed.length || controller.signal.aborted;
  // Keep compact per-section evidence on success too; bulky child output is needed only on failure or request.
  if (!bad && required?.status !== 'fail' && !options.keepLogs) for (const result of results) {
    const sectionFolder = path.join(folder, String(result.section));
    try { fs.rmSync(sectionFolder, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }); }
    catch (error) {
      process.stderr.write(`runner: warning: could not remove ${sectionFolder} (${(error as NodeJS.ErrnoException).code ?? (error as Error).message}); kept\n`);
    }
  }
  if (bad) process.stderr.write(`kernel self-test FAILED (${failed.length || 1} of ${total}): ${failed.map((r) => `section ${r.section}: ${flatten(r.detail)}`).join('; ') || 'cancelled'}; evidence: ${folder}\n`);
  else process.stdout.write(`kernel self-test passed (${total} checks)${wait ? ` after waiting ${wait.seconds.toFixed(1)}s for ${wait.seat}'s ${wait.tier} gate` : ''}.\n`);
  return bad || required?.status === 'fail' ? 1 : 0;
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  (async () => {
    const [mode, ...workerArgs] = process.argv.slice(2);
    if (process.platform === 'win32') {
      if (mode === JOB_HOST) {
        const [receipt, optionsKey, node, command, ...args] = workerArgs;
        if (receipt && optionsKey && node && command) return windowsJobHost(receipt, optionsKey, node, command, args);
      }
      if (mode === JOB_MEMBER) {
        const [name, receipt, optionsKey, node, command, ...args] = workerArgs;
        if (name && receipt && optionsKey && node && command) return windowsJobMember(name, receipt, optionsKey, node, command, args);
      }
      if (mode === JOB_TARGET) {
        const [receipt, optionsKey, command, ...args] = workerArgs;
        if (receipt && optionsKey && command) return windowsJobTarget(receipt, optionsKey, command, args);
      }
    }
    const options = parseOptions(process.argv.slice(2));
    const say = (line: string) => process.stdout.write(line + '\n');
    // Before the lock and before any section: a required section that cannot pass here ends the run (kickoffs/s153 row 5).
    const refusals = requiredListRefusals(options.requireSections, suiteText(options.suite), suiteSkips(options));
    for (const line of refusals) process.stderr.write(`runner: ${line}\n`);
    // Printed on every required list, before the lock (kickoffs/s169 row 6): a list that all runs is shown too.
    if (options.requireSections.length) process.stderr.write(`runner: required sections this platform runs: ${options.requireSections.filter((s) => !refusals.some((r) => r.startsWith(`section ${s} `))).join(',') || 'none'}\n`);
    if (refusals.length) return 2;
    const lock = options.workers > 1 ? await acquireGateLock('parallel self-test', options.noWait, say) : null;
    const notice = lock && gateLockOffNotice(lock);
    if (notice) say(notice);
    try { return await run(options, lock?.wait); } finally { await lock?.release(); }
  })().then((code) => { process.exitCode = code; }, (error: unknown) => { process.stderr.write(`runner: ${String(error)}\n`); process.exitCode = error instanceof LockError ? error.code : 2; });
}
