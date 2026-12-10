/**
 * Which process is at a pid: its START TIME, and the agent client above this one.
 *
 * The PowerShell originals are `Get-AgentProcessIdentity`, `Test-SeatAgentAlive`,
 * `Get-ProcessAncestryRecord` and `Resolve-AgentClientProcess` in `tools/BookRootSchema.ps1`. S14's
 * second half, and the reason it was a question rather than a port: NODE EXPOSES NO PROCESS START
 * TIME, and a seat binding is verified by pid AND start time so that a REUSED pid is a different
 * process rather than an heir to the seat.
 *
 * THE "ONE CODE PATH" RULE IS REVOKED (S83, PLAN-no-powershell-runtime.md D7 and Q2). On 2026-09-22 the
 * reader chose spawn-or-procfs over a native call, because `node kernel/src/cli.ts` -- then the invocation
 * every row ran -- could not execute `bun:ffi`, so a fast path would have been the one path nothing
 * measured. That no longer holds: the matrix runs against the compiled binary (`-Kernel <exe>`), and a
 * reader's machine must not start PowerShell for a seat. So there are two paths on Windows, by runtime:
 *
 *   Windows, compiled (Bun)  kernel32 through `bun:ffi` (win32proc.ts): `GetProcessTimes`' creation
 *            FILETIME for the start time, and Toolhelp32 for the parents. The same FILETIME the
 *            oracle's expression formats, to 100 ns, so a binding either writer made compares equal.
 *            Self-test section 115 judges it against a compiled kernel with no PowerShell on PATH.
 *   Windows, source (Node)   ask the installed program's process verbs, through DESKPOST_KERNEL or PATH.
 *            A missing executable keeps the unreadable sentinel; install Deskpost or set DESKPOST_KERNEL.
 *   Linux    `/proc/<pid>/stat` field 22 (clock ticks since boot), spelled from 1970-01-01 rather than from
 *            `btime`, which moves with the wall clock (kickoffs/s152). A file read; 10 ms precision at 100 Hz.
 *   macOS    `/bin/ps -o lstart=`, one second of precision. There is no PowerShell writer on a Mac
 *            to disagree with, so the only binding it is ever compared with is one it wrote itself.
 *
 * THE WRITER AND THE COMPARER CALL `agentProcessIdentity`, deliberately, for the oracle's reason:
 * two formattings of one instant that differ in precision read as two processes.
 */

import * as fs from 'node:fs';
import { uptime } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { nativeProcessCalls, nativeProcessStartUtc, nativeProcessTable, runInstalledProcess } from './win32proc.ts';

/** The sentinel for a process that exists and whose start time cannot be read. Alive, never gone. */
export const UNREADABLE_IDENTITY = 'unreadable';

/** The agent clients a seat binds to. Compared case-insensitively, and without `.exe` off Windows. */
export const AGENT_CLIENT_PROCESS_NAMES = ['claude.exe', 'codex.exe'];

/** How far up the ancestry walk goes; the oracle's `$script:AgentAncestryMaxDepth`. */
export const AGENT_ANCESTRY_MAX_DEPTH = 12;

// ONE READ PER PID PER PROCESS, unless the caller asks for a fresh one. A `seat enter` reads the
// same agent three or four times in a second, and at ~200 ms a read on Windows that is most of the
// verb. The claim HOLDER is the one caller that must never see a remembered answer -- it polls to
// learn when the agent has gone -- and passes `fresh`.
const identityCache = new Map<number, string | null>();

/**
 * One process's identity: its start time in UTC, round-trip format. `null` when the process is gone;
 * `'unreadable'` when it exists and its start time cannot be read -- "I cannot tell" must not read
 * as "it is gone", because freeing a seat whose agent may still be running is the destructive
 * direction.
 */
export function agentProcessIdentity(pid: number, options: { fresh?: boolean } = {}): string | null {
  if (!Number.isInteger(pid) || pid <= 0) return null;
  const probed = probe?.identity?.(pid);
  if (probed !== undefined) return probed;
  if (!options.fresh && identityCache.has(pid)) return identityCache.get(pid)!;
  const identity = readIdentity(pid);
  identityCache.set(pid, identity);
  return identity;
}

/** Is the process a binding names still the same process? Pid AND start time, never pid alone. */
export function testSeatAgentAlive(pid: number, startUtc: string, options: { fresh?: boolean } = {}): boolean {
  const identity = agentProcessIdentity(pid, options);
  if (identity === null) return false;
  // A process that can be seen and not inspected, or a binding written before start times were
  // recorded, counts as alive -- the oracle's sentinel rule.
  if (identity === UNREADABLE_IDENTITY || !startUtc.trim()) return true;
  return identity === startUtc;
}

/**
 * IS THIS PID IN THE PROCESS LIST? `true` listed, `false` absent, `null` when the list cannot be read (kickoffs/s233,
 * train `seat-orphan-absent-agent`). Asked only after a start time read `unreadable`: Windows has answered access-denied
 * (EPERM) for an exited agent whose pid was absent from the process list, and the sentinel rule kept
 * that seat orphaned for ever. Fresh reads, never cached: a release acts on the answer.
 *
 * `false` ONLY WHERE IT CAN BE TRUSTED (the s233 self-review):
 * - Windows only. Off Windows, EPERM means the process exists, and `/proc` mounted `hidepid` hides another user's live
 *   process from `ps`, so a missing row proves nothing: `null`.
 * - The compiled program only, from its own Toolhelp32 walk that must END with ERROR_NO_MORE_FILES; a walk that stopped
 *   early, or Node asking the installed program, is `null`.
 * - A list that does not contain THIS process is not a reading: `null`.
 * - Absent from two such lists in a row, or it is `true`.
 */
export function processListed(pid: number): boolean | null {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  const probed = probe?.listed?.(pid);
  if (probed !== undefined) return probed;
  // Node on Windows would ask the installed program, whose table cannot tell a stopped walk from the end: unknown.
  if (process.platform !== 'win32') return null;
  try {
    if (nativeProcessCalls() === null) return null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const pids = completeWindowsPidList();
      if (pids === null || !pids.includes(process.pid)) return null;
      if (pids.includes(pid)) return true;
    }
    return false;
  } catch {
    return null;
  }
}

const ERROR_NO_MORE_FILES = 18;
const TH32CS_SNAPPROCESS = 0x2;
/** sizeof(PROCESSENTRY32W) on x64, as win32proc.ts sizes it; th32ProcessID is at offset 8. */
const PROCESSENTRY32W_SIZE = 568;

/**
 * EVERY PID IN ONE TOOLHELP32 SNAPSHOT, or null unless the walk ENDED: Process32NextW returning false with
 * ERROR_NO_MORE_FILES. `nativeProcessTable` treats any false as the end, which is right for display and wrong for a
 * release that acts on a pid's absence (the s233 second read).
 */
function completeWindowsPidList(): number[] | null {
  const api = nativeProcessCalls()!;
  const snapshot = api.CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
  if (snapshot === 0 || snapshot === -1) return null;
  try {
    const entry = new Uint8Array(PROCESSENTRY32W_SIZE);
    const view = new DataView(entry.buffer);
    view.setUint32(0, PROCESSENTRY32W_SIZE, true);
    const pids: number[] = [];
    for (let more = api.Process32FirstW(snapshot, entry); ; more = api.Process32NextW(snapshot, entry)) {
      if (!more) return api.GetLastError() === ERROR_NO_MORE_FILES ? pids : null;
      pids.push(view.getUint32(8, true));
      view.setUint32(0, PROCESSENTRY32W_SIZE, true);
    }
  } finally {
    api.CloseHandle(snapshot);
  }
}

function windowsBootTimeMs(): number | null {
  if (probe?.windowsBootTimeMs) return probe.windowsBootTimeMs();
  if (process.platform !== 'win32') return null;
  try {
    const now = Date.now();
    const uptimeSeconds = uptime();
    if (!Number.isFinite(uptimeSeconds) || uptimeSeconds <= 0) return null;
    return now - uptimeSeconds * 1000;
  } catch {
    return null;
  }
}

function utcTimestampMs(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|\+00:00)$/.test(value)) return NaN;
  const ms = Date.parse(value);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 19) === value.slice(0, 19) ? ms : NaN;
}

function windowsBootEvents(): string | null {
  if (probe?.windowsBootEvents) return probe.windowsBootEvents();
  const root = process.env['SystemRoot'];
  if (!root) return null;
  try {
    // Newest first, with a bounded read. If the boot record fell outside this window we cannot use it as proof.
    const query = "*[System[Provider[@Name='Microsoft-Windows-Kernel-General'] and (EventID=1 or EventID=12)]]";
    return execFileSync(join(root, 'System32', 'wevtutil.exe'), ['qe', 'System', `/q:${query}`, '/rd:true', '/c:128', '/f:xml', '/e:Events'], {
      encoding: 'utf8', timeout: 1000, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return null;
  }
}

/** A wall-clock estimate alone can move past a live process's creation time when the clock changes. */
function predatesWindowsBoot(startMs: number): boolean {
  const estimatedBoot = windowsBootTimeMs();
  if (estimatedBoot === null || !(startMs < estimatedBoot - 1000)) return false;
  let earliestClock = estimatedBoot;
  const events = windowsBootEvents() ?? '';
  for (const [event] of events.matchAll(/<Event\b[^>]*>[\s\S]*?<\/Event>/g)) {
    const id = event.match(/<EventID>(1|12)<\/EventID>/)?.[1];
    const field = id === '12' ? 'StartTime' : 'NewTime';
    const eventMs = utcTimestampMs(event.match(new RegExp(`<Data Name=['"]${field}['"]>([^<]+)</Data>`))?.[1] ?? '');
    if (!id || !Number.isFinite(eventMs)) return false;
    // A backwards clock correction can make a process from this boot look older than the boot event.
    earliestClock = Math.min(earliestClock, eventMs);
    if (id === '12') return Math.abs(eventMs - estimatedBoot) <= 5000 && startMs < earliestClock - 1000;
  }
  return false;
}

/** Fresh evidence that the unreadable process is not the binding's original agent. */
export function agentProcessAbsence(pid: number, startUtc: string): 'before-boot' | 'unlisted' | null {
  if (agentProcessIdentity(pid, { fresh: true }) !== UNREADABLE_IDENTITY) return null;
  if (processListed(pid) === false) return 'unlisted';
  return predatesWindowsBoot(utcTimestampMs(startUtc)) ? 'before-boot' : null;
}

/** What a self-test makes the machine answer for a pid; `undefined` falls through to the real read. */
export interface ProcessProbe {
  identity?: (pid: number) => string | null | undefined;
  listed?: (pid: number) => boolean | null | undefined;
  windowsBootTimeMs?: () => number | null;
  windowsBootEvents?: () => string | null;
}

let probe: ProcessProbe | null = null;

/**
 * IN-PROCESS ONLY, FOR THE SELF-TEST (kickoffs/s233 section 143): no live Library can stage an absent pid that answers
 * EPERM. Nothing outside this process reaches it -- no environment variable or argument sets it -- so a reader's
 * command never runs against a faked machine. `null` restores the real reads and drops the identity cache.
 */
export function setProcessProbeForSelfTest(next: ProcessProbe | null): void {
  probe = next;
  identityCache.clear();
}

function processExists(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // EPERM is a process that exists and belongs to somebody else. It is not gone.
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}

function readIdentity(pid: number): string | null {
  if (!processExists(pid)) return null;
  try {
    if (process.platform === 'win32') return readWindowsIdentity(pid);
    // A ZOMBIE IS NOT RUNNING (S43). An exited process its parent has not yet reaped keeps its pid, its
    // /proc entry and its start time, so it answered as alive: measured in the clean distro, an agent killed
    // while its parent was busy held its seat until the parent turned, and the seat could not be retaken.
    if (process.platform === 'linux' && linuxProcessState(pid) === 'Z') return null;
    if (process.platform === 'linux') return readLinuxStart(pid);
    if (process.platform === 'darwin') return readDarwinStart(pid);
  } catch {
    return processExists(pid) ? UNREADABLE_IDENTITY : null;
  }
  return UNREADABLE_IDENTITY;
}

function readWindowsIdentity(pid: number): string | null {
  if (nativeProcessCalls() !== null) return nativeProcessStartUtc(pid, UNREADABLE_IDENTITY);
  // Node reads the same native instant through the installed program; failures remain unreadable.
  const start = runInstalledProcess(['start', String(pid)]).start_utc;
  return start === null || typeof start === 'string' && start.length > 0 ? start : UNREADABLE_IDENTITY;
}

let linuxClockTicks: number | null = null;

/** The state letter of /proc/<pid>/stat (the field after the parenthesised name). */
function linuxProcessState(pid: number): string {
  const stat = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');
  return stat.slice(stat.lastIndexOf(')') + 2).split(' ')[0] ?? '';
}

function readLinuxStart(pid: number): string {
  const stat = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');
  // THE NAME IS IN PARENTHESES AND MAY CONTAIN BOTH SPACES AND PARENTHESES, so fields are counted
  // from the LAST ')' rather than split from the front.
  const fields = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
  const startTicks = BigInt(fields[19]!);
  if (linuxClockTicks === null) {
    try {
      linuxClockTicks = Number(execFileSync('getconf', ['CLK_TCK'], { encoding: 'utf8' }).trim()) || 100;
    } catch {
      linuxClockTicks = 100;
    }
  }
  // COUNTED FROM BOOT, NOT FROM /proc/stat's btime (kickoffs/s152 row 1). btime is the wall clock less the time since
  // boot, so it moves whenever the wall clock is stepped: under WSL2 it stepped 2 s every 20-30 s, and after a sleep it
  // steps by the hours slept. Each process read it once, so a binding written before a step no longer matched its own
  // live agent, and that agent's writes were refused as another session's. Ticks since boot never move; the instant
  // is spelled from 1970-01-01, so it is unique per process within a boot and orders as the walk's parent rule needs.
  return roundTripFromHundredNanoseconds((startTicks * 10_000_000n) / BigInt(linuxClockTicks));
}

function readDarwinStart(pid: number): string {
  const text = execFileSync('/bin/ps', ['-o', 'lstart=', '-p', String(pid)], {
    encoding: 'utf8',
    env: { ...process.env, LC_ALL: 'C', TZ: 'UTC' },
  }).trim();
  const parsed = Date.parse(`${text} UTC`);
  if (Number.isNaN(parsed)) throw new Error(`ps reported an unparseable start time '${text}'`);
  return roundTripFromHundredNanoseconds(BigInt(parsed) * 10_000n);
}

/** `yyyy-MM-ddTHH:mm:ss.fffffffZ` -- .NET's round-trip `o` for a UTC instant, seven fractional digits. */
export function roundTripFromHundredNanoseconds(value: bigint): string {
  const milliseconds = Number(value / 10_000n);
  const fraction = (value % 10_000_000n).toString().padStart(7, '0');
  return new Date(milliseconds).toISOString().replace(/\.\d{3}Z$/, `.${fraction}Z`);
}

// --- WHICH AGENT THIS PROCESS BELONGS TO ------------------------------------------------------------

export interface AncestryRecord {
  pid: number;
  parentPid: number;
  name: string;
  createdUtc: string | null;
}

/** Is this image name an agent client? Case-insensitively, the oracle's one deliberate exception. */
export function isAgentClientProcessName(name: string): boolean {
  const lowered = name.toLowerCase();
  return AGENT_CLIENT_PROCESS_NAMES.some(
    (client) => lowered === client || (process.platform !== 'win32' && lowered === client.replace(/\.exe$/, '')),
  );
}

/**
 * The records from `pid` upwards, AT MOST `depth + 1` of them, read in one go. On Windows that is one
 * spawn for the whole chain rather than one per step: the walk's stop rules are applied in
 * `resolveAgentClientProcess`, so this only has to be faithful about what each process IS.
 */
export function readProcessAncestry(pid: number, depth = AGENT_ANCESTRY_MAX_DEPTH): AncestryRecord[] {
  if (pid <= 0) return [];
  try {
    if (process.platform === 'win32' && nativeProcessCalls() !== null) return readNativeAncestry(pid, depth);
    if (process.platform === 'win32') {
      // One installed-program read for the chain, bounded as the native walk is.
      const parsed = runInstalledProcess(['ancestry', String(pid)]).records as { pid: number; parent_pid: number; name: string; created_utc: string | null }[];
      return parsed.slice(0, depth + 1).map((row) => ({
        pid: row.pid,
        parentPid: row.parent_pid,
        name: row.name,
        createdUtc: row.created_utc,
      }));
    }
    const records: AncestryRecord[] = [];
    let current = pid;
    for (let index = 0; index <= depth && current > 0; index += 1) {
      const record = readPosixRecord(current);
      if (!record) break;
      records.push(record);
      if (record.parentPid <= 0 || record.parentPid === record.pid) break;
      current = record.parentPid;
    }
    return records;
  } catch {
    // A FAULT IS A STOPPED WALK, never a throw: the fail-closed direction is "no agent", which is the
    // seatless refusal that already exists.
    return [];
  }
}

/**
 * The same records from ONE Toolhelp32 snapshot, plus one `GetProcessTimes` per record for the `parent-reused` rule.
 * A start time that cannot be read is null, as the oracle's CreationDate is when it throws.
 */
function readNativeAncestry(pid: number, depth: number): AncestryRecord[] {
  const byPid = new Map(nativeProcessTable().map((row) => [row.pid, row]));
  const records: AncestryRecord[] = [];
  let current = pid;
  for (let index = 0; index <= depth; index += 1) {
    const row = byPid.get(current);
    if (!row) break;
    const start = nativeProcessStartUtc(row.pid, UNREADABLE_IDENTITY);
    records.push({ pid: row.pid, parentPid: row.parentPid, name: row.name, createdUtc: start === UNREADABLE_IDENTITY ? null : start });
    if (row.parentPid <= 0 || row.parentPid === row.pid) break;
    current = row.parentPid;
  }
  return records;
}

function readPosixRecord(pid: number): AncestryRecord | null {
  if (!processExists(pid)) return null;
  if (process.platform === 'linux') {
    const stat = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');
    const fields = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
    return { pid, parentPid: Number(fields[1]), name: linuxProcessName(pid, stat), createdUtc: readLinuxStart(pid) };
  }
  const text = execFileSync('/bin/ps', ['-o', 'ppid=,comm=', '-p', String(pid)], { encoding: 'utf8' }).trim();
  const match = /^(\d+)\s+(.*)$/.exec(text);
  if (!match) return null;
  const command = match[2]!;
  return { pid, parentPid: Number(match[1]), name: command.slice(command.lastIndexOf('/') + 1), createdUtc: readDarwinStart(pid) };
}

/**
 * A Linux process's name for the walk (kickoffs/s152 row 3). /proc's `comm` is the main thread's name, which a program
 * may change: Node 24 names its main thread `MainThread`, so a node-based agent named `claude` read as `MainThread` and
 * the walk met no agent. `comm` stays when it names an agent client; otherwise the file name of the program the process
 * runs, from /proc/<pid>/exe, when that names one, as Windows names a process by its image. A SHELL SCRIPT NAMED LIKE
 * AN AGENT IS ITS WRAPPER: /proc names a script's process by the script's file, where Windows names a `.cmd` by
 * cmd.exe, so it reads as its shell and the agent it starts stays the launcher's direct agent rather than a nested one.
 * A link that cannot be read (another user's process) keeps `comm`.
 */
function linuxProcessName(pid: number, stat: string): string {
  const comm = stat.slice(stat.indexOf('(') + 1, stat.lastIndexOf(')'));
  let image: string | null = null;
  try {
    const target = fs.readlinkSync(`/proc/${pid}/exe`).replace(/ \(deleted\)$/, '');
    image = target.slice(target.lastIndexOf('/') + 1);
  } catch {
    image = null;
  }
  if (image !== null && isAgentClientProcessName(image)) return image;
  if (image !== null && isAgentClientProcessName(comm) && LINUX_SCRIPT_SHELLS.includes(image)) return image;
  return comm;
}

/** The shells a script named like an agent runs under, read by their own name (`linuxProcessName`). */
const LINUX_SCRIPT_SHELLS = ['sh', 'bash', 'dash', 'zsh', 'ksh', 'mksh', 'busybox'];

export interface AgentClientAnswer {
  agentPid: number;
  agentName: string;
  depth: number;
  stopped: string;
  chain: string[];
}

/**
 * THE NEAREST AGENT CLIENT ABOVE A PROCESS. Nearest wins, which answers codex-under-claude with no
 * special case; a parent that STARTED AFTER its child is a reused pid and stops the walk, because
 * attaching to whatever now holds that number could serve a different agent's seat.
 */
export function resolveAgentClientProcess(
  pid: number = process.pid,
  records: AncestryRecord[] = readProcessAncestry(pid),
): AgentClientAnswer {
  const chain: string[] = [];
  const answer = (agentPid: number, agentName: string, depth: number, stopped: string): AgentClientAnswer => ({
    agentPid,
    agentName,
    depth,
    stopped,
    chain: [...chain],
  });
  let current = records[0];
  if (!current || current.pid !== pid) return answer(0, '', -1, 'start-gone');
  chain.push(current.name);
  if (isAgentClientProcessName(current.name)) return answer(current.pid, current.name, 0, 'found');
  for (let depth = 1; depth <= AGENT_ANCESTRY_MAX_DEPTH; depth += 1) {
    const parentId = current.parentPid;
    if (parentId <= 0) return answer(0, '', depth, 'no-parent');
    if (parentId === current.pid) return answer(0, '', depth, 'self-parent');
    const parent = records[depth];
    if (!parent || parent.pid !== parentId) return answer(0, '', depth, 'parent-gone');
    if (parent.createdUtc && current.createdUtc && Date.parse(parent.createdUtc) > Date.parse(current.createdUtc)) {
      return answer(0, '', depth, 'parent-reused');
    }
    chain.push(parent.name);
    if (isAgentClientProcessName(parent.name)) return answer(parent.pid, parent.name, depth, 'found');
    current = parent;
  }
  return answer(0, '', AGENT_ANCESTRY_MAX_DEPTH, 'depth');
}

/**
 * THE LAUNCHER'S OWN AGENT, OR NULL (S55 post-build inspection #1). A launcher-held session's environment --
 * LIBRARY_SEAT_CLAIM, DESKPOST_ASSISTANT -- is inherited by EVERYTHING under it, so Codex run from a Claude seat's
 * shell carries the Claude seat's token. The proof is the process tree instead: walking up from this process, the
 * first agent client met must have the launcher (`launcherPid`) as an ancestor with no other agent client between
 * them. Its image name is the assistant. Anything else -- a nested agent, no agent, the launcher not found -- is null.
 */
export function launcherDirectAgent(launcherPid: number, records: AncestryRecord[] = readProcessAncestry(process.pid)): { pid: number; assistant: 'claude' | 'codex' } | null {
  if (!Number.isInteger(launcherPid) || launcherPid <= 0) return null;
  const at = records.findIndex((record) => isAgentClientProcessName(record.name));
  if (at < 0) return null;
  for (let i = at + 1; i < records.length; i += 1) {
    const record = records[i]!;
    if (record.pid === launcherPid) {
      const name = records[at]!.name.toLowerCase().replace(/\.exe$/, '');
      return name === 'codex' || name === 'claude' ? { pid: records[at]!.pid, assistant: name } : null;
    }
    if (isAgentClientProcessName(record.name)) return null;
  }
  return null;
}

/**
 * THE LAUNCHER'S OWN AGENT, read from below rather than from this process (kickoffs/s104 row 4): an agent client whose
 * parent is `launcherPid`, or null. The Desk names it when the launcher holds the seat for an agent that is not this
 * one, and only then, since this is a read of every process on the machine. A fault is null, never a throw.
 */
export function launcherChildAgent(launcherPid: number): { pid: number } | null {
  if (!Number.isInteger(launcherPid) || launcherPid <= 0) return null;
  try {
    let rows: { pid: number; parentPid: number; name: string }[];
    if (process.platform === 'win32' && nativeProcessCalls() !== null) {
      rows = nativeProcessTable().map((row) => ({ pid: row.pid, parentPid: row.parentPid, name: row.name }));
    } else if (process.platform === 'win32') {
      // Node asks the installed program; old rows may still supply an image path instead of a name.
      rows = runInstalledProcess(['list']).processes.map((row: { pid: number; parent_pid: number; name?: string; path: string | null }) => ({ pid: row.pid, parentPid: row.parent_pid, name: row.name || (row.path?.split(/[\\/]/).pop() ?? '') }));
    } else {
      rows = execFileSync('/bin/ps', ['-A', '-o', 'pid=,ppid=,comm='], { encoding: 'utf8' })
        .split('\n')
        .map((line) => /^\s*(\d+)\s+(\d+)\s+(.+?)\s*$/.exec(line))
        .filter((match): match is RegExpExecArray => match !== null)
        .map((match) => ({ pid: Number(match[1]), parentPid: Number(match[2]), name: match[3]!.split('/').pop()! }));
      // ON LINUX `ps`'s comm IS THE MAIN THREAD'S NAME (kickoffs/s153 row 2): Node 24 renames it `MainThread`, so a
      // node-based agent the launcher started was never found. The launcher's children are named as the walk names them.
      if (process.platform === 'linux') {
        rows = rows.map((row) => {
          if (row.parentPid !== launcherPid) return row;
          try {
            return { ...row, name: linuxProcessName(row.pid, fs.readFileSync(`/proc/${row.pid}/stat`, 'utf8')) };
          } catch {
            return row;
          }
        });
      }
    }
    const child = rows.find((row) => row.parentPid === launcherPid && row.pid !== launcherPid && isAgentClientProcessName(row.name));
    return child ? { pid: child.pid } : null;
  } catch {
    return null;
  }
}

/** The agent `CLAUDE_PID` names, or 0 when it names none: Claude Code sets it in its tool and hook children. */
export function environmentClaudePid(): number {
  const raw = (process.env['CLAUDE_PID'] ?? '').trim();
  return /^\d+$/.test(raw) && Number(raw) > 0 ? Number(raw) : 0;
}

export interface LauncherAgentProof {
  /** The launcher's direct agent, or null. */
  agent: { pid: number; assistant: 'claude' | 'codex' } | null;
  /** False when neither route could look: no agent client above this process, and none live at CLAUDE_PID. */
  checked: boolean;
  /** `process` (the walk from this process), `environment-pid` (the walk from CLAUDE_PID's agent) or `none`. */
  route: 'process' | 'environment-pid' | 'none';
}

/**
 * THE LAUNCHER'S DIRECT AGENT, PROVED FROM THIS PROCESS, OR FROM `CLAUDE_PID` WHEN THIS PROCESS'S OWN WALK MEETS NO AGENT
 * (kickoffs/s98 row G, ruling 3). Run through Git Bash's `sh` shim, the kernel's parent is the `sh` that forked and then
 * exec'd it, already gone, so the walk from `process.pid` stops before it reaches `claude.exe` and the launcher, and a
 * launcher-held seat read as merely named. Claude Code names its agent in `CLAUDE_PID` for every tool child, which
 * `resolveCurrentAgentProcess` already prefers, so the proof is then made from that agent's own ancestry: the agent, and
 * the launcher above it with no other agent between. A walk that DOES meet an agent still answers alone, since a Codex
 * run under a Claude seat inherits CLAUDE_PID and its own walk meets Codex first, which is not the launcher's direct
 * agent (S55 inspection #1). So the walk from this process stays for Codex, and wherever CLAUDE_PID is unset.
 */
export function launcherAgentProof(
  launcherPid: number,
  records: AncestryRecord[] = readProcessAncestry(process.pid),
  claudePid: number = environmentClaudePid(),
  readAncestry: (pid: number) => AncestryRecord[] = readProcessAncestry,
): LauncherAgentProof {
  if (!Number.isInteger(launcherPid) || launcherPid <= 0) return { agent: null, checked: false, route: 'none' };
  if (records.some((record) => isAgentClientProcessName(record.name))) {
    return { agent: launcherDirectAgent(launcherPid, records), checked: true, route: 'process' };
  }
  if (claudePid > 0) {
    const fromAgent = readAncestry(claudePid);
    if (fromAgent[0]?.pid === claudePid && isAgentClientProcessName(fromAgent[0].name)) {
      return { agent: launcherDirectAgent(launcherPid, fromAgent), checked: true, route: 'environment-pid' };
    }
  }
  return { agent: null, checked: false, route: 'none' };
}

let currentAgentCache: { pid: number; route: string; name?: string } | null = null;

/**
 * Which assistant THIS process's agent is, or null when it cannot be told (ADR-0059): `CLAUDE_PID` is set only in
 * Claude Code's tool and hook children, and otherwise the walk's process name says `claude` or `codex`.
 */
export function currentAgentAssistant(): 'claude' | 'codex' | null {
  if (environmentClaudePid() > 0) return 'claude';
  const answer = resolveCurrentAgentProcess();
  const name = (currentAgentCache?.name ?? '').toLowerCase().replace(/\.exe$/, '');
  if (answer.pid > 0 && name === 'codex') return 'codex';
  if (answer.pid > 0 && name === 'claude') return 'claude';
  return null;
}

/**
 * THIS process's agent, and which route answered: `environment-pid`, `parent-chain` or `none`.
 * `CLAUDE_PID` first -- it names the agent rather than inferring it, and costs one environment read
 * -- then the walk, which is remembered for the life of this process because a process's parent is
 * fixed at creation.
 */
export function resolveCurrentAgentProcess(): { pid: number; route: string } {
  const claudePid = environmentClaudePid();
  if (claudePid > 0) return { pid: claudePid, route: 'environment-pid' };
  if (currentAgentCache) return currentAgentCache;
  const walked = resolveAgentClientProcess();
  currentAgentCache = walked.agentPid > 0 ? { pid: walked.agentPid, route: 'parent-chain', name: walked.agentName } : { pid: 0, route: 'none' };
  return currentAgentCache;
}

export function currentAgentProcessId(): number {
  return resolveCurrentAgentProcess().pid;
}
