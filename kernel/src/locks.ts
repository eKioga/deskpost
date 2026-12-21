/**
 * Per-Book locking, and the one registry lock every Desk write and cross-seat scan serialises on.
 *
 * The PowerShell originals are `tools/BookWriteGuard.ps1` (the Book lock) and `tools/LibrarySeat.ps1`
 * (the registry lock, which is a Book lock under a reserved name). Three rules carry the weight, and
 * each of them is a defect this program already paid for:
 *
 *   THE LOCK IS THE BOOK'S, NOT THE HELPER'S, AND ITS NAME IS NORMALISED. `shelf/demo`,
 *   `shelf\demo` and `shelf/demo/` name one Book; a writer spelling it differently from the next
 *   writer takes a lock nobody else contends for, which is exclusion that looks present and is not.
 *
 *   THE ORDER IS FIXED: registry, then book. Both are the same primitive, so a helper that took
 *   them the other way round would deadlock against one that did not.
 *
 *   A LEDGER SAYS WHICH LOCKS THIS PROCESS HOLDS. The lock file cannot answer it -- it is opened
 *   exclusively, so not even the holder can read its own `pid=` line back -- and a cross-seat scan
 *   that merely DOCUMENTED needing the lock is a contract asserted in prose, which is what
 *   BookWriteGuard found wrong in four helpers at once. Here it is checked.
 *
 * `wx` IS THE `CreateNew` OF THIS RUNTIME: exactly one caller wins the race and the rest throw.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { utcTimestampMs } from './boot.ts';
import { ensureDirectory } from './fsx.ts';
import { agentProcessIdentity, testSeatAgentAlive, UNREADABLE_IDENTITY } from './procstart.ts';
import { openShareNothing } from './seatclaim.ts';
import { nativeProcessCalls } from './win32proc.ts';

/** Matches `$script:StaleLockMinutes`. A lock older than this was left by a crashed process. */
const STALE_LOCK_MINUTES = 30;

export const SEAT_REGISTRY_LOCK_ROOT = 'registry/desk';

export interface BookLock {
  path: string;
  bookRoot: string;
  lockName: string;
  ledgerKey: string;
  /** The text this holder wrote; release removes the file only while it still holds exactly this (kickoffs/s164 row 4). */
  record?: string;
}

/** The locks this process holds right now, keyed the way the lock file is named. */
const heldLocks = new Map<string, number>();

export function bookLockDirectory(workspace: string): string {
  const directory = path.join(workspace, 'internal', 'book-locks');
  ensureDirectory(directory);
  return directory;
}

export function toBookLockName(bookRoot: string): string {
  let normalised = bookRoot.replace(/\\/g, '/').trim();
  normalised = normalised.replace(/\/+/g, '/').replace(/\/+$/, '');
  if (!normalised) throw new Error('A Book lock needs a Book root.');
  return normalised.replace(/\//g, '-');
}

function ledgerKeyFor(workspace: string, bookRoot: string): string {
  return path.join(bookLockDirectory(workspace), `${toBookLockName(bookRoot)}.lock`).toLowerCase();
}

export function isBookLockHeld(workspace: string, bookRoot: string): boolean {
  return (heldLocks.get(ledgerKeyFor(workspace, bookRoot)) ?? 0) > 0;
}

/**
 * THE ASSERTION, NOT A COMMENT. A scan over every seat's Desk is only true while the set of seats
 * and their Desks cannot change, and a caller that forgot the lock gets a refusal rather than a
 * plausible answer computed at the wrong moment.
 */
/** `Test-SeatRegistryLockHeld`: whether THIS process holds the registry lock, from the in-process ledger. */
export function isSeatRegistryLockHeld(workspace: string): boolean {
  return isBookLockHeld(workspace, SEAT_REGISTRY_LOCK_ROOT);
}

export function assertSeatRegistryLockHeld(workspace: string, operation: string): void {
  if (isBookLockHeld(workspace, SEAT_REGISTRY_LOCK_ROOT)) return;
  throw new Error(
    `${operation} needs the seat registry lock, and this process does not hold it. ` +
      'Take it with the registry lock before reading or writing any seat Desk.',
  );
}

/** A short spin rather than a wait primitive: a contended lock clears in milliseconds or is stuck. */
function spin(milliseconds: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, milliseconds);
}

/**
 * The collection-wide export lock. `tools/Export-CollectionToVault.ps1` captures the whole collection
 * and must not have a write land in the middle of that capture, so it takes a lock that is not a
 * Book's -- it excludes every Book at once -- and it lives in the same directory, by the same race,
 * so there is one lock namespace rather than two that cannot see each other.
 *
 * THE MUTUAL EXCLUSION IS SYMMETRIC AND NEITHER SIDE RETRIES. The exporter creates its lock first
 * and then looks for any other; a writer looks for the export lock BEFORE creating its own.
 * Interleaved, the worst case is that both back off -- a refusal rather than a deadlock, which is
 * why the exporter refuses instead of waiting. Waiting is the shape that turns two careful
 * operations into a livelock.
 *
 * CHECKED HERE, at the one door every Shelf writer, Hub edit and manifest transaction passes
 * through, rather than in thirty helpers.
 */
export function assertNoCollectionExport(workspace: string, operation = 'this write'): void {
  const lockPath = path.join(workspace, 'internal', 'book-locks', 'collection-export.lock');
  if (!fs.existsSync(lockPath)) return;
  let detail = '';
  try {
    detail = fs
      .readFileSync(lockPath, 'utf8')
      .split(/\r?\n/)
      .filter((line) => line !== '')
      .join('; ');
  } catch {
    /* an unreadable lock is still a lock; the refusal stands without its detail */
  }
  throw new Error(
    `A collection-wide export holds this workspace, so ${operation} is refused: the export is ` +
      'copying the whole collection and a write landing inside that capture would be mirrored ' +
      `half-done. Wait for the collection export to finish. ${lockPath} (${detail}). ` +
      "If no export is running, that file is a crashed run's leftover and removing it is safe.",
  );
}

export function enterBookLock(workspace: string, bookRoot: string, timeoutSeconds = 20): BookLock {
  const lockName = toBookLockName(bookRoot);
  // BEFORE the lock file is created, so a writer never holds a Book while an export is capturing it.
  // The export's own lock is taken by the exporter and never through here, so this cannot refuse it.
  assertNoCollectionExport(workspace, `writing to ${bookRoot}`);
  const lockPath = path.join(bookLockDirectory(workspace), `${lockName}.lock`);
  return enterFileLock(lockPath, bookRoot, lockName, timeoutSeconds);
}

/** Postbox cache writes take this last, for their fresh read-change-write only. */
export function enterPostboxStateLock(workspace: string): BookLock {
  const directory = path.join(workspace, 'internal', 'postbox');
  ensureDirectory(directory);
  return enterFileLock(path.join(directory, 'state.lock'), 'Postbox cache', 'postbox-state', 20);
}

function enterFileLock(lockPath: string, bookRoot: string, lockName: string, timeoutSeconds: number): BookLock {
  const deadline = Date.now() + timeoutSeconds * 1000;

  const judgedAlive = new Map<string, number>();
  while (true) {
    let handle: number;
    try {
      handle = fs.openSync(lockPath, 'wx');
    } catch {
      // Someone holds it, or a crashed process left it behind. Only the latter may be taken.
      if (takeStaleLock(lockPath, judgedAlive)) continue;
      if (Date.now() >= deadline) {
        const guard = recoveryGuard(`${lockPath}.recover`);
        throw new Error(
          `Another operation holds the lock for ${bookRoot}. Wait for it to finish, or investigate ${lockPath}.` +
            (guard ? `\n${guard.message}` : ''),
        );
      }
      spin(250);
      continue;
    }
    const start = cheapOwnStart();
    const record = `pid=${process.pid}\n${start ? `start=${start}\n` : ''}acquired=${new Date().toISOString()}\nbook=${bookRoot}\n`;
    try {
      fs.writeSync(handle, record);
    } finally {
      fs.closeSync(handle);
    }
    // Recorded AFTER the file exists, so a failed acquisition never reads as held.
    const ledgerKey = lockPath.toLowerCase();
    heldLocks.set(ledgerKey, (heldLocks.get(ledgerKey) ?? 0) + 1);
    return { path: lockPath, bookRoot, lockName, ledgerKey, record };
  }
}

/**
 * THIS PROCESS'S START TIME, ONLY WHERE IT IS CHEAP (kickoffs/s164 row 4): the compiled kernel reads it natively, Linux
 * from /proc, macOS from one `ps`. Under Node on Windows it costs a PowerShell start (measured about a second on a busy
 * machine), so a source run there records none and its lock is judged by age, as before.
 */
function cheapOwnStart(): string | null {
  if (process.platform === 'win32' && nativeProcessCalls() === null) return null;
  const identity = agentProcessIdentity(process.pid);
  return identity && identity !== UNREADABLE_IDENTITY ? identity : null;
}

function recordField(text: string, name: string): string {
  return new RegExp(`^${name}=(.*)$`, 'm').exec(text)?.[1]?.trim() ?? '';
}

/** A test seam: called after a lock is judged stale and before it is taken (section 492 pauses two recoverers here). */
let afterJudgedStale: ((lockPath: string) => void) | undefined;
export function setAfterJudgedStale(hook: ((lockPath: string) => void) | undefined): void {
  afterJudgedStale = hook;
}

/**
 * A LOCK IS STALE ONLY WHEN ITS OWNER IS DEAD (backlog "Code audit 2", finding 1). A file naming its owner's pid and
 * start time is stale when that process is gone; a file with no readable owner (a PowerShell writer's, an older
 * kernel's, one caught between its create and its write) is stale by age, as before. A live owner's lock is never
 * taken, however old.
 *
 * TAKEN UNDER A GUARD, AND A FRESH LOCK IS NEVER MOVED (kickoffs/s167 row 3; the audit's B2). s164 renamed the judged
 * file away and linked it back on a mismatch, and while it was away a third process could create the lock: two holders.
 * Now recovery takes a short guard, `<lock>.recover`, created exclusively with its own owner record; under the guard it
 * reads the lock again and deletes it only when it is still the record judged (the same text and time). A recoverer
 * that judged a file another has since replaced finds a different record and leaves it. Only recoverers delete a lock
 * whose owner is not its own, and each does it under the guard, so a lock held by a live process's record is not
 * deleted by a recoverer that judged a dead one. The limit that remains is the one before: a lock with no readable
 * owner (a PowerShell writer's, a Windows source run's) is judged by age, so a live holder older than the stale age can
 * still be judged dead. Answers true when a stale lock was removed, so the caller tries the create again.
 */
function takeStaleLock(lockPath: string, judgedAlive: Map<string, number>): boolean {
  let text: string;
  let mtimeMs: number;
  try {
    text = fs.readFileSync(lockPath, 'utf8');
    mtimeMs = fs.statSync(lockPath).mtimeMs;
  } catch {
    return false; // gone between the failed create and the read: the next create decides
  }
  const pid = Number(recordField(text, 'pid'));
  const start = recordField(text, 'start');
  if (Number.isInteger(pid) && pid > 0 && start) {
    // A live owner is asked again at most once a second while this caller waits.
    const asked = judgedAlive.get(text);
    if (asked !== undefined && Date.now() - asked < 1000) return false;
    if (testSeatAgentAlive(pid, start, { fresh: true })) {
      judgedAlive.set(text, Date.now());
      return false;
    }
  } else if ((Date.now() - mtimeMs) / 60000 <= STALE_LOCK_MINUTES) {
    return false;
  }
  afterJudgedStale?.(lockPath);
  const guard = enterRecoverGuard(lockPath);
  if (guard === null) return false; // another recoverer is at it: the next create decides
  try {
    if (!stillJudged(lockPath, text, mtimeMs)) return false;
    fs.unlinkSync(lockPath);
    return true;
  } catch {
    return false;
  } finally {
    exitRecoverGuard(guard);
  }
}

/** Whether the file at `file` is still the one read: the same text and the same time. */
function stillJudged(file: string, text: string, mtimeMs: number): boolean {
  try {
    return fs.readFileSync(file, 'utf8') === text && fs.statSync(file).mtimeMs === mtimeMs;
  } catch {
    return false;
  }
}

/** Recovery holds a guard for one read and delete. Give its record time to settle before taking it over. */
const RECOVER_GUARD_STALE_MS = 10_000;

/** Read only: a guard's owner is confirmed gone only from both pid and start; age alone never proves death. */
function recoveryGuard(file: string) {
  const guardPath = path.resolve(file).replace(/\\/g, '/');
  try {
    const text = fs.readFileSync(file, 'utf8'), age_ms = Math.max(0, Date.now() - fs.statSync(file).mtimeMs);
    const recordedPid = Number(recordField(text, 'pid')), start = recordField(text, 'start');
    const pid = Number.isInteger(recordedPid) && recordedPid > 0 ? recordedPid : null;
    const owner_gone = pid !== null && !!start && !testSeatAgentAlive(pid, start, { fresh: true });
    const stale = owner_gone || (!start && age_ms > RECOVER_GUARD_STALE_MS);
    return recoveryGuardDiagnostic(guardPath, pid, owner_gone, age_ms, stale, null);
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') return null;
    return recoveryGuardDiagnostic(guardPath, null, false, null, false, error instanceof Error ? error.message : String(error));
  }
}

/** Copyable manual removal only; diagnostics never execute this command. */
export function recoveryGuardRemovalCommand(guardPath: string, platform: string = process.platform): string {
  return platform === 'win32'
    ? `Remove-Item -LiteralPath '${guardPath.replace(/['\u2018-\u201b]/g, '$&$&')}'`
    : "rm -- '" + guardPath.replaceAll("'", "'\\''") + "'";
}

function recoveryGuardDiagnostic(guardPath: string, pid: number | null, owner_gone: boolean, age_ms: number | null, stale: boolean, unreadable: string | null) {
  const detail = owner_gone ? 'owner is gone; deleting it is safe' : `could not confirm the owner is gone; ${Math.floor((age_ms ?? 0) / 1000)} seconds old; check that pid is gone first`;
  return { path: guardPath, pid, owner_gone, age_ms, stale, unreadable,
    message: unreadable === null
      ? `${owner_gone ? 'A crashed recovery left one file' : 'A recovery guard remains'}: ${guardPath} (pid ${pid ?? 'unknown'}; ${detail}).\n${recoveryGuardRemovalCommand(guardPath)}\nRun the same command again to retry after removing this file.`
      : `A recovery guard is unreadable: ${guardPath} (pid unknown; ${unreadable}).` };
}

/** List stale guards without creating a directory, deleting a file, or taking a lock. */
export function listStaleRecoveryGuards(workspace: string) {
  const directory = path.join(workspace, 'internal', 'book-locks');
  try {
    const guards = !fs.existsSync(directory) ? [] : fs.readdirSync(directory).filter(name => name.endsWith('.lock.recover')).sort()
      .map(name => recoveryGuard(path.join(directory, name))).filter(guard => guard !== null).filter(guard => guard.stale || guard.unreadable !== null);
    return { guards, unreadable: null };
  } catch (error) {
    return { guards: [], unreadable: recoveryGuardDiagnostic(path.resolve(directory).replace(/\\/g, '/'), null, false, null, false,
      error instanceof Error ? error.message : String(error)).message };
  }
}

/** Serialize stale-guard removal using a handle on Windows and crash-reapable tickets on POSIX. */
function reapRecoveryGuard(guardPath: string): boolean {
  let release: (() => void) | undefined;
  try {
    const text = fs.readFileSync(guardPath, 'utf8');
    const { mtimeMs } = fs.statSync(guardPath);
    if (Date.now() - mtimeMs <= RECOVER_GUARD_STALE_MS) return false;
    const record = /^pid=([1-9]\d*)\nstart=(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{7}Z)\nacquired=(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z)\nguard=[a-f0-9]{12}\n$/.exec(text);
    if (!record) return false;
    const pid = Number(record[1]);
    const acquired = utcTimestampMs(record[3]!);
    if (!Number.isSafeInteger(pid) || pid > 0x7fffffff || !Number.isFinite(utcTimestampMs(record[2]!)) ||
        !Number.isFinite(acquired) || Date.now() - acquired <= RECOVER_GUARD_STALE_MS ||
        testSeatAgentAlive(pid, record[2]!, { fresh: true })) return false;

    const directory = path.join(path.dirname(guardPath), '.recovery-reaping');
    fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
    if (process.platform === 'win32') {
      const handle = openShareNothing(path.join(directory, 'holder'));
      release = () => handle.close();
    } else {
      const ticket = writerTicket(directory);
      release = ticket.close;
      if (ticket.ahead()) return false;
    }
    // A recoverer can replace the guard between our initial read and admission, so check again under exclusion.
    if (!stillJudged(guardPath, text, mtimeMs)) return false;
    fs.unlinkSync(guardPath);
    return true;
  } catch {
    return false;
  } finally {
    try { release?.(); } catch { /* the next contender will check the recorded owner */ }
  }
}

function enterRecoverGuard(lockPath: string): { path: string; record: string } | null {
  const guardPath = `${lockPath}.recover`;
  const identity = agentProcessIdentity(process.pid);
  const start = identity !== UNREADABLE_IDENTITY ? identity : null;
  const record = `pid=${process.pid}\n${start ? `start=${start}\n` : ''}acquired=${new Date().toISOString()}\nguard=${randomBytes(6).toString('hex')}\n`;
  let handle: number;
  try {
    handle = fs.openSync(guardPath, 'wx');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST' || !reapRecoveryGuard(guardPath)) return null;
    try { handle = fs.openSync(guardPath, 'wx'); } catch { return null; }
  }
  try {
    fs.writeSync(handle, record);
  } finally {
    fs.closeSync(handle);
  }
  return { path: guardPath, record };
}

/** The guard removed only while it is still this recoverer's record. Never throws. */
function exitRecoverGuard(guard: { path: string; record: string }): void {
  try {
    if (fs.readFileSync(guard.path, 'utf8') === guard.record) fs.unlinkSync(guard.path);
  } catch {
    /* gone or replaced: a successor's guard is left where it is */
  }
}

/**
 * NEVER THROWS, deliberately: almost every call site is a `finally`, and a throw from there replaces
 * the exception in flight and destroys the diagnosis the caller was about to report.
 */
export function exitBookLock(lock: BookLock | null): void {
  if (!lock) return;
  // Deregistered FIRST and unconditionally. A ledger that outlived a released lock would let a
  // later unlocked call pass the assertion, which is worse than a surviving lock file -- that one
  // is stealable once it goes stale.
  const remaining = (heldLocks.get(lock.ledgerKey) ?? 0) - 1;
  if (remaining > 0) heldLocks.set(lock.ledgerKey, remaining);
  else heldLocks.delete(lock.ledgerKey);
  // ONLY ITS OWN FILE (kickoffs/s164 row 4): a successor's lock at the same path is left where it is.
  if (lock.record !== undefined) {
    try {
      if (fs.readFileSync(lock.path, 'utf8') !== lock.record) return;
    } catch {
      return;
    }
  }
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      fs.unlinkSync(lock.path);
      return;
    } catch {
      if (!fs.existsSync(lock.path)) return;
    }
  }
}

export function enterSeatRegistryLock(workspace: string, timeoutSeconds = 20): BookLock {
  return enterBookLock(workspace, SEAT_REGISTRY_LOCK_ROOT, timeoutSeconds);
}

/** Run `body` holding these Book roots, in a fixed order, and release them in reverse. */
export function withBookLocks<T>(
  workspace: string,
  bookRoots: string[],
  timeoutSeconds: number,
  body: (locks: BookLock[]) => T,
): T {
  const ordered = [...new Set(bookRoots)].sort();
  const registry = ordered.indexOf(SEAT_REGISTRY_LOCK_ROOT);
  if (registry >= 0) ordered.unshift(...ordered.splice(registry, 1));
  const locks: BookLock[] = [];
  try {
    for (const root of ordered) locks.push(enterBookLock(workspace, root, timeoutSeconds));
    return body(locks);
  } finally {
    for (const lock of [...locks].reverse()) exitBookLock(lock);
  }
}


/**
 * Node on POSIX has no flock. All POSIX writers therefore also take a bakery ticket.
 * A unique filename announces a chooser, then a complete line publishes its number.
 * A later entrant sees that number and chooses a larger one. Concurrent choosers
 * break ties by filename. Reaping only unique names cannot unlink a successor.
 */
function writerTicket(directory: string) {
  const start = agentProcessIdentity(process.pid, { fresh: true });
  if (!start || start === UNREADABLE_IDENTITY) throw new Error('Cannot identify this writer process.');
  const mine = process.pid + '_' + start + '_' + randomBytes(12).toString('hex');
  const file = path.join(directory, mine);
  function others() {
    const tickets: { pid: number; name: string; number: number }[] = [];
    for (const name of fs.readdirSync(directory)) {
      if (name === mine || !/^\d+_[^_]+_[a-f0-9]{24}$/.test(name)) continue;
      const [id, identity] = name.split('_');
      const pid = Number(id);
      const other = path.join(directory, name);
      if (!testSeatAgentAlive(pid, identity!, { fresh: true })) {
        fs.rmSync(other, { force: true });
        continue;
      }
      try {
        const line = fs.readFileSync(other, 'utf8');
        tickets.push({ pid, name, number: line.endsWith('\n') ? Number(line) : 0 });
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      }
    }
    return tickets;
  }
  fs.writeFileSync(file, '', { flag: 'wx', mode: 0o600 });
  const close = () => fs.rmSync(file, { force: true });
  try {
    const number = 1 + Math.max(0, ...others().map(t => t.number));
    fs.appendFileSync(file, number + '\n');
    return { close, ahead: () => others().find(t => t.number < number || (t.number === number && t.name < mine))?.pid };
  } catch (error) { close(); throw error; }
}

/** Hold only around one remote change. Never nest with a local Book or registry lock. */
export async function enterSharedWriter(home: string, endpoint: string, remaining: () => number): Promise<() => void> {
  if (!path.isAbsolute(home)) throw new Error('A shared writer needs an absolute account home.');
  const { openShareNothing } = await import('./seatclaim.ts');
  const url = new URL(endpoint);
  url.hash = '';
  const key = createHash('sha256').update(url.href.replace(/\/$/, '')).digest('hex');
  const directory = path.join(home, '.deskpost-writers', key);
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  const ticket = process.platform === 'win32' ? undefined : writerTicket(directory);
  const owner = path.join(directory, 'holder');
  let waiting = false;
  try {
    for (;;) {
      let holder = ticket?.ahead();
      if (!holder) {
        try {
          const handle = openShareNothing(path.join(directory, 'writer.lock'));
          try { fs.writeFileSync(owner, String(process.pid)); }
          catch (error) { handle.close(); throw error; }
          return () => { try { handle.close(); } finally { ticket?.close(); } };
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== 'EBUSY') throw error;
          try { holder = Number(fs.readFileSync(owner, 'utf8')); } catch { /* still opening */ }
        }
      }
      const who = holder ? 'process ' + holder : 'another process';
      if (!waiting) process.stderr.write('Waiting for ' + who + ' to finish writing to Basic Memory.\n');
      waiting = true;
      const left = remaining();
      if (left <= 0) throw new Error('The Basic Memory writer is held by ' + who + '.');
      await new Promise(resolve => setTimeout(resolve, Math.min(200, left)));
    }
  } catch (error) { ticket?.close(); throw error; }
}
