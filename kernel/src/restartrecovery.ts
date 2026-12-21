/**
 * THE RESTART RECOVERY PASS (kickoffs/s281; PLAN-restart-recovery.md, draft 17, U1).
 *
 * Windows Update restarts the PC overnight. Every process from before the restart is gone, but the records they left
 * stay: a seat binding naming an agent process whose number Windows has since given to a protected process reads as
 * orphaned for ever. The first ordinary Deskpost command after a boot that resolves a Library runs this pass for it,
 * before its own Library work, and the pass:
 *
 *   - on Windows, archives each seat binding whose agent is PROVEN, by its own recorded start time, to predate the boot,
 *     through the same archive operation the approved `seat release` uses (`archiveSeatBinding`), under the ordinary
 *     seat-registry lock and the release's own checks; every action journalled before and after, so an interrupted pass
 *     finishes once on the next command;
 *   - lists, and never changes, what it found and leaves for a person: locks and recovery guards from before the boot
 *     that still block (described only, never with removal advice), dirty manifests, unfinished journals, undo and
 *     maintenance records and unsent outbox entries (never a checkpoint request: kickoffs/s287-r2 row 1);
 *   - prints one restart notice on standard error, except in the main menu, which shows only the menu (kickoffs/s287-r2
 *     row 1), and keeps the report for `deskpost doctor`.
 *
 * WHERE ITS RECORDS LIVE (RR-30, RR-32, RR-34, RR-35, RR-38, RR-39, RR-41, RR-42): outside the Library, under the
 * account's own profile folder as the operating system's account record names it (`os.userInfo().homedir`, which reads
 * no `HOME` or `USERPROFILE`), resolved to its real path: `.library/restart-recovery/<library-key>/`, the key the sha256
 * of the Library's real path. Only `pass.lock` sits at that level; below it one folder per Library INSTANCE (its marker
 * id and the root folder's file identity), holding `state.json` and one folder per boot with `actions.jsonl` and
 * `report.json`. No option or environment variable moves them.
 *
 * WHEN IT RUNS: only inside a command the program's own entry point started (`enableRestartRecovery`, from `cli.ts`), so
 * a self-test that calls a verb's function in process never runs it; never in a command a hook dispatched, or that
 * command's children (`DESKPOST_HOOK_ORIGIN`); once per Library per command. A Library none of whose records can be from
 * before the boot (made since, with no binding or lock older than the boot) has nothing to recover and is left without a
 * write.
 *
 * ON LINUX THE PASS ONLY REPORTS (the plan's Boundary): its report is published by a no-replace hard link, which is its
 * completion; nothing in the Library changes.
 */

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import * as crypto from 'node:crypto';
import {
  bootPlatform, linuxBootId, linuxBootTimeMs, lockBlocksFromBeforeBoot, lockRecordFields, readWindowsBoot, recordPredatesBoot,
  utcTimestampMs, windowsBootKey, windowsBootTimeMs, type WindowsBoot,
} from './boot.ts';
import { agentProcessIdentity, testSeatAgentAlive, UNREADABLE_IDENTITY } from './procstart.ts';
import { openShareNothing, readSeatBinding, SEAT_BINDING_STATES, seatBindingPath, testSeatClaim, writeSeatActivity, type ExclusiveHandle, type SeatBinding } from './seatclaim.ts';
import { enterSeatRegistryLock, exitBookLock, SEAT_REGISTRY_LOCK_ROOT, toBookLockName } from './locks.ts';
import { seatRenameBarrier, seatRenameJournals } from './seatpaths.ts';
import { readSeatRegistry } from './desk.ts';
import { markerField, pathIsInsideWorkspace, readMarker, registryPath, setLibraryResolvedHook } from './workspace.ts';
import { archiveSeatBinding, decideBindingArchive } from './seat.ts';
import { recordAssistant, seatConversationRecord } from './conversation.ts';
import { readBookManifestDirty, MANIFEST_COLLECTIONS } from './manifeststore.ts';
import { undoList } from './undo.ts';
import { readOutbox } from './postbox.ts';
import { readNotebookLayout } from './notebooklayout.ts';
import { deskFileEntries, deskFilePath } from './seatdesk.ts';

// --- self-test probe ------------------------------------------------------------------------------------------------

/** The interruption points a self-test can stop the pass at, by killing its own process there. */
export type RecoveryFaultPoint = 'after-staging' | 'after-publish' | 'after-archive' | 'after-unlink' | 'after-action' | 'after-report' | 'before-publish' | 'holding-lock' | 'before-lock';

export interface RestartRecoveryProbe {
  /** The account's profile folder (a fixture's own), in place of `os.userInfo().homedir`. */
  home?: string;
  /** Called at each interruption point (with the seat whose turn it is, where there is one); a self-test's preload kills the process there. */
  fault?: (point: RecoveryFaultPoint, seat?: string) => void;
}

let probe: RestartRecoveryProbe | null = null;

/**
 * IN-PROCESS ONLY, FOR THE SELF-TEST: a section sets it in its own process, or in a child it starts through a preload
 * the section writes (`node --import <file> cli.ts`), which only a source run can do. No environment variable or
 * argument reaches it, so a person's command never runs against a fixture account.
 */
export function setRestartRecoveryProbeForSelfTest(next: RestartRecoveryProbe | null): void {
  probe = next;
  decided.clear();
}

// --- when it runs ---------------------------------------------------------------------------------------------------

let enabled = false;
const decided = new Map<string, RecoveryOutcome>();

/**
 * Called once by `cli.ts` when it is the entry point: from then on, a Library's resolution runs the pass first. The main
 * menu passes `notice: false`: the pass still runs before its seat read, and writes nothing to either stream.
 */
export function enableRestartRecovery(options: { notice: boolean } = { notice: true }): void {
  enabled = true;
  setLibraryResolvedHook((workspace) => {
    recoverAfterBoot(workspace, { notice: options.notice });
  });
}

/** The variable the hook dispatch sets for itself and every child it starts (kickoffs/s281 row 3). */
export const HOOK_ORIGIN_VARIABLE = 'DESKPOST_HOOK_ORIGIN';

export interface RecoveryOutcome {
  /** `skipped` (not a command's own run, a hook, another platform), `quiet` (nothing to do), `waiting` (a retry not yet
   * due), `settled` (the same boot after a clock change), `ran` (a pass ran), `refused` (a barrier or a moved root). */
  result: 'skipped' | 'quiet' | 'waiting' | 'settled' | 'ran' | 'refused';
  reason?: string;
  report?: RestartReport | null;
  notice?: string[];
  /** The records folder a `skipped` pass could not write (kickoffs/s293 row 2), for doctor to name. */
  records_denied?: string;
}

export interface ReportItem {
  /** `seat-binding`, `lock`, `guard`, `manifest`, `journal`, `undo`, `maintenance`, `outbox`, `postbox-check`. */
  kind: string;
  name: string;
  detail: string;
  remedy?: string;
  path?: string;
  /** Listed for completeness only (a seat bound after the restart): never a reason for a notice or a warning. */
  info?: boolean;
}

export interface RestartReport {
  schema: 1;
  library: string;
  platform: string;
  boot_key: string;
  boot_utc: string | null;
  complete: boolean;
  reason: string | null;
  cleared: (ReportItem & { earlier?: boolean })[];
  left: ReportItem[];
  written_utc: string;
}

interface Blocker { path: string; size: number | null; mtimeMs: number | null; sha256?: string | null }

interface RecoveryState {
  schema: 1;
  library: string;
  marker_id: string;
  /** `at` is when the pass completed; `suspect_after`, when present, the later time the suspicion rule compares with. */
  completed: { key: string; at: number; estimate: number | null; suspect_after?: number } | null;
  observed: { key: string | null; at: number; estimate: number | null; reason: string | null; blockers: Blocker[] } | null;
  /** Last command notice for an unestablished boot. Older state files have no notice recorded. */
  unestablished_notice?: { at: number; estimate: number | null };
}

/**
 * THE COORDINATOR: one decision per Library per command. Never throws: a recovery that fails is one line on standard
 * error, and the command goes on with its own work.
 */
export function recoverAfterBoot(workspace: string, options: { notice: boolean; force?: boolean }): RecoveryOutcome {
  if (!enabled && !options.force) return { result: 'skipped', reason: 'not a command started at the program entry point' };
  if (process.env[HOOK_ORIGIN_VARIABLE] === '1') return { result: 'skipped', reason: 'a hook dispatched this command' };
  // A COMMAND INSIDE A DESKPOST GATE RUN (the self-test's children carry the gate's lock token, which no person's command
  // does) never runs the pass against the account's real records: ordinary tests keep their fixtures away from the real
  // profile (docs/dev-session-loop.md "Fixtures"), and some fixtures backdate a record to stand for a reused process. A
  // restart section sets this module's probe, which gives it its fixture account, and only then does the pass run there.
  if ((process.env['DESKPOST_GATE_LOCK'] ?? '').trim() && probe === null) return { result: 'skipped', reason: 'a command inside a Deskpost gate run' };
  const platform = bootPlatform();
  if (platform !== 'win32' && platform !== 'linux') return { result: 'skipped', reason: 'restart recovery runs on Windows and Linux only' };
  let real: string;
  try {
    real = fs.realpathSync.native(workspace);
  } catch {
    return { result: 'skipped', reason: 'the Library folder cannot be read' };
  }
  const memo = decided.get(real);
  if (memo) return memo;
  // A FOLDER WITHOUT A LIBRARY MARKER IS NO LIBRARY: nothing to recover and nothing recorded for it.
  if (!markerField(readMarker(real), 'id')) return { result: 'skipped', reason: 'the folder has no Library marker' };
  let outcome: RecoveryOutcome;
  try {
    outcome = runCoordinator(real, platform, options.notice);
  } catch (error) {
    outcome = { result: 'refused', reason: `restart recovery stopped: ${(error as Error).message}` };
    if (options.notice) process.stderr.write(`Deskpost restart recovery could not finish for ${real}: ${(error as Error).message}. Your command goes on; the next command tries again.\n`);
    decided.set(real, outcome);
    return outcome;
  }
  decided.set(real, outcome);
  if (options.notice && outcome.notice?.length) process.stderr.write(outcome.notice.join('\n') + '\n');
  return outcome;
}

// --- the records ----------------------------------------------------------------------------------------------------

function sha256(text: string | Buffer): string {
  return crypto.createHash('sha256').update(text).digest('hex');
}

/** `<profile>/.library/restart-recovery`, the profile from the account record, never from the environment. */
export function recoveryRecordsRoot(): string {
  const home = probe?.home ?? os.userInfo().homedir;
  return path.join(fs.realpathSync.native(home), '.library', 'restart-recovery');
}

/** The lower-case hexadecimal sha256 of the Library's resolved real path. */
export function libraryKey(realLibrary: string): string {
  return sha256(realLibrary);
}

/** The Library instance: its marker id and its root folder's file identity (volume serial and file id, device and inode). */
export function instanceKey(realLibrary: string): string | null {
  const id = markerField(readMarker(realLibrary), 'id');
  let identity: string;
  try {
    const stat = fs.statSync(realLibrary, { bigint: true });
    identity = `${stat.dev}:${stat.ino}`;
  } catch {
    return null;
  }
  return sha256(`${id}|${identity}`);
}

interface Places {
  library: string;
  libraryFolder: string;
  passLock: string;
  instance: string;
  instanceFolder: string;
  state: string;
  markerId: string;
}

function placesFor(realLibrary: string): Places | null {
  const instance = instanceKey(realLibrary);
  if (instance === null) return null;
  const libraryFolder = path.join(recoveryRecordsRoot(), libraryKey(realLibrary));
  const instanceFolder = path.join(libraryFolder, instance);
  return {
    library: realLibrary, libraryFolder, passLock: path.join(libraryFolder, 'pass.lock'), instance, instanceFolder,
    state: path.join(instanceFolder, 'state.json'), markerId: markerField(readMarker(realLibrary), 'id'),
  };
}

/** The boot key rendered as a folder name Windows accepts. */
function bootFolderName(key: string): string {
  return key.replace(/[^A-Za-z0-9._-]/g, '-');
}

function readState(places: Places): RecoveryState | null {
  try {
    const parsed = JSON.parse(fs.readFileSync(places.state, 'utf8')) as RecoveryState;
    return parsed && parsed.schema === 1 ? parsed : null;
  } catch {
    return null;
  }
}

/** Written beside the destination, read back, then renamed into place. */
function writeVerified(file: string, text: string): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const staging = `${file}.${process.pid}-${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(staging, text, { encoding: 'utf8', flag: 'wx' });
  if (fs.readFileSync(staging, 'utf8') !== text) {
    fs.rmSync(staging, { force: true });
    throw new Error(`${staging} did not read back as written`);
  }
  fs.renameSync(staging, file);
}

function writeState(places: Places, state: RecoveryState): void {
  recordsFolder(places, places.instanceFolder);
  writeVerified(places.state, JSON.stringify(state, null, 2) + '\n');
}

function emptyState(places: Places): RecoveryState {
  return { schema: 1, library: places.library, marker_id: places.markerId, completed: null, observed: null };
}

// --- the boot -------------------------------------------------------------------------------------------------------

type Boot =
  | { platform: 'win32'; key: string; startMs: number; windows: WindowsBoot }
  | { platform: 'linux'; key: string; startMs: number | null };

function readBoot(platform: NodeJS.Platform): Boot | string {
  if (platform === 'linux') {
    const id = linuxBootId();
    return id === null ? 'the Linux boot id (/proc/sys/kernel/random/boot_id) cannot be read' : { platform: 'linux', key: id, startMs: linuxBootTimeMs() };
  }
  const windows = readWindowsBoot();
  if (windows === null) {
    return 'the Windows boot event (System log, Kernel-General event 12) was not found among the newest 128 such events, could not be read, or does not agree with the uptime';
  }
  const key = windowsBootKey(windows);
  if (key === null) return 'the Windows boot event carries no event record id, so this boot cannot be told from another';
  return { platform: 'win32', key, startMs: windows.startMs, windows };
}

/** The cheap check every command pays: state and uptime on Windows, the boot id and one existence test on Linux. */
function bootSuspected(platform: NodeJS.Platform, places: Places, state: RecoveryState | null): { suspected: boolean; estimate: number | null } {
  if (platform === 'linux') {
    const id = linuxBootId();
    return { suspected: id === null || !fs.existsSync(path.join(places.instanceFolder, bootFolderName(id), 'report.json')), estimate: linuxBootTimeMs() };
  }
  const estimate = windowsBootTimeMs();
  const completed = state?.completed ?? null;
  if (estimate === null || completed === null) return { suspected: true, estimate };
  if (completed.estimate === null) return { suspected: true, estimate };
  const moved = Math.abs(estimate - completed.estimate);
  // A BOOT AFTER THE COMPLETION starts after it, so its estimate is later than the completion, with a 2-second margin
  // toward suspicion: a false suspicion costs one event read, whose record id decides.
  if (estimate > (completed.suspect_after ?? completed.at) - 2000) return { suspected: true, estimate };
  // A CLOCK MOVED BACKWARD ACROSS A REBOOT (RR-21): the estimate moved by more than 30 seconds either way.
  if (moved > 30_000) return { suspected: true, estimate };
  return { suspected: false, estimate };
}

// --- the coordinator ------------------------------------------------------------------------------------------------

function barrierMessage(realLibrary: string): string | null {
  const file = path.join(realLibrary, 'internal', 'maintenance-barrier.json');
  if (!fs.existsSync(file)) return null;
  // The barrier's own refusal names its remedy: the same words every guarded write gives.
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const record = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, '')) as Record<string, unknown>;
    const lift = typeof record['lift_command'] === 'string' && record['lift_command'].trim() ? `Lift it with: ${String(record['lift_command'])}.` : '';
    const runId = record['run_id'];
    const move = typeof runId === 'string' && /^move-[a-z0-9]+-[a-z0-9]+$/.test(runId)
      ? `Start with the rollback preview 'deskpost library move --rollback ${runId} --preflight'; if the move is already past its commit point, finish it with 'deskpost library move --resume ${runId} --user-confirmed'.`
      : '';
    return `the Library is under a maintenance barrier (${String(record['operation'] ?? 'a maintenance operation')}). ${lift || move || `Inspect the barrier record at ${file}.`}`;
  } catch {
    return `the Library is under a maintenance barrier whose record cannot be read. Inspect ${file}.`;
  }
}

function noticeHeader(boot: string): string {
  return `Deskpost restart recovery for this Library (${boot}):`;
}

/** A path as the file system resolves it: the nearest existing ancestor's real path, and the rest as written; null when
 * that ancestor cannot be resolved (which the callers treat as inside, failing closed). */
function physicalPath(target: string): string | null {
  let at = target;
  const rest: string[] = [];
  while (!fs.existsSync(at)) {
    const up = path.dirname(at);
    if (up === at) return null;
    rest.unshift(path.basename(at));
    at = up;
  }
  try {
    return path.join(fs.realpathSync.native(at), ...rest);
  } catch {
    return null;
  }
}

/** A records path inside the Library, as written or through a link or junction anywhere on its way (row 2). */
function insideLibrary(places: Places, target: string): boolean {
  const physical = physicalPath(target);
  return physical === null || pathIsInsideWorkspace(target, places.library) || pathIsInsideWorkspace(physical, places.library);
}

/** The records folder inside the Library: the path key's folder and the instance's (row 2). */
function recordsInsideLibrary(places: Places): boolean {
  return insideLibrary(places, places.libraryFolder) || insideLibrary(places, places.instanceFolder);
}

/** Make a records folder and prove it resolves outside the Library before anything is written in it. */
function recordsFolder(places: Places, folder: string): void {
  fs.mkdirSync(folder, { recursive: true });
  if (insideLibrary(places, folder)) throw new Error(`its records folder ${folder} resolves inside this Library; nothing was recovered`);
}

/** The last attempt did not complete this boot: a failed boot read, or a pass that stopped. */
function attemptIncomplete(state: RecoveryState | null): boolean {
  const observed = state?.observed ?? null;
  return observed !== null && (observed.reason !== null || observed.key !== (state?.completed?.key ?? null));
}

/** A retry waits for the minute, unless a blocker the last attempt reported is gone or changed (RR-49). */
function retryWaits(state: RecoveryState | null): boolean {
  const observed = state?.observed ?? null;
  if (observed === null || !attemptIncomplete(state)) return false;
  const age = Date.now() - observed.at;
  return age >= 0 && age < 60_000 && !blockersChanged(observed.blockers);
}

function unestablishedNotice(reason: string): string[] {
  return [
    noticeHeader('the restart could not be established'),
    '  Nothing was cleared: ' + reason + '.',
    '  This can happen once the computer has been on for about a week. Deskpost keeps checking, and the next restart settles it.',
  ];
}

function unestablishedNoticeDue(state: RecoveryState, estimate: number | null, now: number): boolean {
  const last = state.unestablished_notice;
  if (!last || !Number.isFinite(last.at) || now < last.at || now - last.at >= 24 * 3600_000) return true;
  // An unavailable estimate alone is no evidence of a different boot.
  return estimate !== null && last.estimate !== null && Math.abs(estimate - last.estimate) > 30_000;
}

/** Run under the pass lock, or null when another command holds it past the wait. */
function withPassLock<T>(places: Places, body: () => T): T | null {
  const handle = takePassLock(places);
  if (handle === null) return null;
  try {
    return body();
  } finally {
    handle.close();
  }
}

function runCoordinator(realLibrary: string, platform: NodeJS.Platform, showNotice: boolean): RecoveryOutcome {
  const places = placesFor(realLibrary);
  if (places === null) return { result: 'skipped', reason: 'the Library folder cannot be read' };
  if (recordsInsideLibrary(places)) return insideRefusal(places);
  const state = readState(places);
  const check = bootSuspected(platform, places, state);
  if (!check.suspected) return { result: 'quiet' };
  if (retryWaits(state)) return { result: 'waiting', reason: 'the last attempt was less than a minute ago and nothing it reported has changed' };
  const barrier = barrierMessage(realLibrary);
  if (barrier !== null) return refusedForBarrier(barrier);
  // A RECORDS FOLDER THIS COMMAND MAY NOT WRITE (a sandboxed assistant's command; Report 2026-12-20), checked after the
  // barrier, which leaves no records at all. No pass can record anything, so it is left to a command run outside the
  // sandbox, silently, and doctor names the folder. A lock another command holds is not this: the folder takes a write,
  // and the pass waits for the lock as before.
  const denied = recordsDenied(places);
  if (denied !== null) return { result: 'skipped', reason: `the restart recovery records folder ${places.libraryFolder} cannot be written here (${denied})`, records_denied: places.libraryFolder };
  const boot = readBoot(platform);
  if (typeof boot === 'string') {
    // EVERY STATE WRITE UNDER THE PASS LOCK, from a fresh read, so a completion another command just wrote stays.
    const written = withPassLock(places, (): RecoveryOutcome => {
      const barrierNow = barrierMessage(places.library);
      if (barrierNow !== null) return refusedForBarrier(barrierNow);
      const moved = rootChanged(places);
      if (moved !== null) return { result: 'refused', reason: moved, notice: [noticeHeader('stopped'), `  ${moved}`] };
      const fresh = readState(places) ?? emptyState(places);
      // ANOTHER COMMAND MAY HAVE SETTLED THIS BOOT, or tried it, while this one waited: its record stands.
      if (!bootSuspected(platform, places, fresh).suspected || retryWaits(fresh)) {
        return { result: 'waiting', reason: 'another command settled this boot first' };
      }
      const now = Date.now();
      const announce = showNotice && unestablishedNoticeDue(fresh, check.estimate, now);
      writeState(places, {
        ...fresh,
        observed: { key: null, at: now, estimate: check.estimate, reason: boot, blockers: [] },
        ...(announce ? { unestablished_notice: { at: now, estimate: check.estimate } } : {}),
      });
      return { result: 'ran', reason: boot, ...(announce ? { notice: unestablishedNotice(boot) } : {}) };
    });
    return written ?? { result: 'waiting', reason: 'another command is running restart recovery for this Library' };
  }
  if (platform === 'win32' && state?.completed?.key === boot.key) {
    // THE SAME BOOT: the clock moved within it, or the pass completed in its first seconds. One event read and one write,
    // then quiet again (RR-21): the estimate is rewritten, and the threshold the suspicion rule compares with moves past the
    // new estimate's 2-second margin, without which a clock moved forward past the completion would be suspected on every
    // command. The completion keeps its own time.
    const settled = withPassLock(places, (): boolean | RecoveryOutcome => {
      const barrierNow = barrierMessage(places.library);
      if (barrierNow !== null) return refusedForBarrier(barrierNow);
      const moved = rootChanged(places);
      if (moved !== null) return { result: 'refused', reason: moved, notice: [noticeHeader('stopped'), `  ${moved}`] };
      const fresh = readState(places);
      if (fresh?.completed?.key !== boot.key) return false;
      const estimate = check.estimate ?? fresh.completed.estimate;
      writeState(places, { ...fresh, completed: { ...fresh.completed, estimate, suspect_after: Math.max(fresh.completed.at, (estimate ?? 0) + 2001) } });
      return true;
    });
    if (settled !== null && typeof settled === 'object') return settled;
    return settled ? { result: 'settled' } : { result: 'waiting', reason: 'another command is running restart recovery for this Library' };
  }
  return platform === 'win32' ? runWindowsPass(places, boot as Extract<Boot, { platform: 'win32' }>, check.estimate) : runLinuxPass(places, boot as Extract<Boot, { platform: 'linux' }>);
}

function insideRefusal(places: Places): RecoveryOutcome {
  return { result: 'refused', reason: 'records folder inside the Library', notice: [`Deskpost restart recovery did not run: its records folder ${places.libraryFolder} lies inside this Library, so nothing was recovered. Nothing in the Library was changed.`] };
}

function refusedForBarrier(barrier: string): RecoveryOutcome {
  return {
    result: 'refused', reason: barrier,
    notice: [noticeHeader('waiting'), `  Recovery did not run: ${barrier}`, '  Nothing was written. Recovery runs at the first command after the barrier is lifted.'],
  };
}

function blockersChanged(blockers: Blocker[]): boolean {
  return blockers.some((blocker) => {
    const now = fingerprint(blocker.path);
    return now.size !== blocker.size || now.mtimeMs !== blocker.mtimeMs || (blocker.sha256 !== undefined && now.sha256 !== blocker.sha256);
  });
}

/** A blocker's size, time and bytes: gone, or different in any of them, and the next command retries at once. */
function fingerprint(file: string): Blocker {
  const stat = statOf(file);
  let digest: string | null = null;
  try {
    digest = sha256(fs.readFileSync(file));
  } catch { /* gone */ }
  return { path: file, ...stat, sha256: digest };
}

function statOf(file: string): { size: number | null; mtimeMs: number | null } {
  try {
    const stat = fs.statSync(file);
    return { size: stat.size, mtimeMs: stat.mtimeMs };
  } catch {
    return { size: null, mtimeMs: null };
  }
}

/** The access refusal a write into the records folder meets, or null when it takes one (any other failure: null). */
function recordsDenied(places: Places): string | null {
  const probeFile = path.join(places.libraryFolder, `write-check-${process.pid}-${crypto.randomBytes(4).toString('hex')}.tmp`);
  try {
    fs.mkdirSync(places.libraryFolder, { recursive: true });
    fs.writeFileSync(probeFile, '', { flag: 'wx' });
    fs.rmSync(probeFile, { force: true });
    return null;
  } catch (error) {
    const code = String((error as NodeJS.ErrnoException).code ?? '');
    return ['EACCES', 'EPERM', 'EROFS'].includes(code) ? code : null;
  }
}

/** This command's decision for the Library, once its resolution ran the coordinator; null before that or elsewhere. */
export function restartRecoveryDecision(workspace: string): RecoveryOutcome | null {
  try { return decided.get(fs.realpathSync.native(workspace)) ?? null; } catch { return null; }
}

/** The process-lifetime exclusion: share-nothing on Windows, released by the system on exit or reboot (RR-04). */
function takePassLock(places: Places): ExclusiveHandle | null {
  fs.mkdirSync(places.libraryFolder, { recursive: true });
  if (recordsInsideLibrary(places)) throw new Error(`its records folder ${places.libraryFolder} resolves inside this Library; nothing was recovered`);
  const deadline = Date.now() + 20_000;
  for (;;) {
    try {
      return openShareNothing(places.passLock);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== 'EBUSY' && code !== 'EPERM' && code !== 'EACCES') throw error;
      if (Date.now() >= deadline) return null;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250);
    }
  }
}

/** Revalidate after waiting: the same real root, the same marker and the same instance (RR-36). */
function rootChanged(places: Places): string | null {
  const missing = `the Library at ${places.library} is no longer there (renamed aside or removed) since this command found it. ` +
    'Nothing was recovered; run the command again from where the Library is now.';
  if (!fs.existsSync(places.library)) return missing;
  let real: string;
  try {
    real = fs.realpathSync.native(places.library);
  } catch {
    return missing;
  }
  if (real !== places.library || instanceKey(real) !== places.instance) {
    return `the Library at ${places.library} was replaced by a different Library since this command found it. Nothing was recovered; run the command again.`;
  }
  return null;
}

function runWindowsPass(places: Places, boot: Extract<Boot, { platform: 'win32' }>, estimate: number | null): RecoveryOutcome {
  const handle = takePassLock(places);
  if (handle === null) {
    // ANOTHER COMMAND IS RUNNING THE PASS: after 20 seconds this one goes on with its own work either way.
    return { result: 'waiting', reason: 'another command is running restart recovery for this Library' };
  }
  try {
    probe?.fault?.('holding-lock');
    const barrier = barrierMessage(places.library);
    if (barrier !== null) return refusedForBarrier(barrier);
    const moved = rootChanged(places);
    if (moved !== null) return { result: 'refused', reason: moved, notice: [noticeHeader('stopped'), `  ${moved}`] };
    const state = readState(places) ?? emptyState(places);
    if (state.completed?.key === boot.key) return { result: 'quiet', reason: 'another command completed the pass' };
    if (retryWaits(state)) return { result: 'waiting', reason: 'another command attempted the pass less than a minute ago' };
    const now = Date.now();
    writeState(places, { ...state, observed: { key: boot.key, at: now, estimate, reason: null, blockers: [] } });
    const bootFolder = path.join(places.instanceFolder, bootFolderName(boot.key));
    recordsFolder(places, bootFolder);
    const journal = openJournal(path.join(bootFolder, 'actions.jsonl'));
    const work: PassWork = { places, boot, journal, bootFolderName: bootFolderName(boot.key), left: [], blockers: [], stopped: null };
    replayUnfinished(work);
    if (work.stopped === null) clearBindings(work);
    const found = reportOnly(places.library, boot);
    work.left.push(...found.items);
    work.blockers.push(...found.blockers);
    const report = composeReport(work, found);
    writeVerified(path.join(bootFolder, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    probe?.fault?.('after-report');
    const after = readState(places) ?? state;
    if (report.complete) {
      // THE COMPLETION AT ITS REAL TIME, which the suspicion rule compares with; a same-boot settle may later move only the
      // threshold (see runCoordinator).
      writeState(places, { ...after, completed: { key: boot.key, at: Date.now(), estimate }, observed: { key: boot.key, at: now, estimate, reason: null, blockers: [] } });
    } else {
      writeState(places, { ...after, observed: { key: boot.key, at: now, estimate, reason: report.reason ?? 'the pass stopped', blockers: [...new Set(work.blockers)].map(fingerprint) } });
    }
    return { result: 'ran', report, notice: noticeLines(report) };
  } finally {
    handle.close();
  }
}

// --- the action journal ---------------------------------------------------------------------------------------------

interface JournalLine {
  type: 'intent' | 'result';
  id: string;
  action: 'archive-binding';
  seat: string;
  seat_id?: string;
  path?: string;
  sha256?: string;
  destination?: string;
  session_id?: string;
  outcome?: 'archived' | 'left';
  detail?: string;
  at: string;
}

interface Journal {
  file: string;
  lines: JournalLine[];
  /** Results written by earlier attempts of this pass, before this one opened the journal. */
  earlier: Set<string>;
}

/**
 * Read the journal, cutting a torn tail: a final line without its newline, or one that does not parse, is a write cut
 * short and counts as not written; the file is truncated to the end of its last complete line before anything is
 * appended (RR-08).
 */
function openJournal(file: string): Journal {
  let text = '';
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (error) {
    // NONE YET is the only reading that may start empty; any other failure stops the pass before it clears anything.
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw new Error(`the action journal ${file} cannot be read (${(error as Error).message})`);
  }
  const lines: JournalLine[] = [];
  let keep = 0;
  let at = 0;
  while (at < text.length) {
    const end = text.indexOf('\n', at);
    if (end < 0) break;
    const raw = text.slice(at, end);
    try {
      const parsed = JSON.parse(raw) as JournalLine;
      if (parsed && (parsed.type === 'intent' || parsed.type === 'result') && typeof parsed.id === 'string') lines.push(parsed);
      else break;
    } catch {
      break;
    }
    at = end + 1;
    keep = Buffer.byteLength(text.slice(0, at), 'utf8');
  }
  if (text.length && keep !== Buffer.byteLength(text, 'utf8')) fs.truncateSync(file, keep);
  return { file, lines, earlier: new Set(lines.filter((line) => line.type === 'result').map((line) => line.id)) };
}

/** Appended and flushed before the call returns. */
function appendJournal(journal: Journal, line: JournalLine): void {
  const handle = fs.openSync(journal.file, 'a');
  try {
    const bytes = Buffer.from(JSON.stringify(line) + '\n', 'utf8');
    for (let written = 0; written < bytes.length;) {
      const step = fs.writeSync(handle, bytes, written, bytes.length - written);
      if (step <= 0) throw new Error(`the action journal ${journal.file} took no bytes`);
      written += step;
    }
    fs.fsyncSync(handle);
  } finally {
    fs.closeSync(handle);
  }
  journal.lines.push(line);
}

// --- seat bindings --------------------------------------------------------------------------------------------------

interface PassWork {
  places: Places;
  boot: Extract<Boot, { platform: 'win32' }>;
  journal: Journal;
  bootFolderName: string;
  left: ReportItem[];
  blockers: string[];
  /** Why the pass stopped before its end (a barrier appeared, the registry lock is blocked), or null. */
  stopped: string | null;
}

interface BindingFile { seat: string; file: string; mtimeMs: number; start: string }

/** Every registered seat's binding file, with its time; read without a lock, for the scan only. */
function bindingFiles(realLibrary: string, failed?: (why: string) => void): BindingFile[] {
  const stateDirectory = path.join(realLibrary, '.claude');
  let seats: string[];
  try {
    seats = readSeatRegistry(stateDirectory).map((entry) => entry.seat);
  } catch (error) {
    failed?.(`the seat registry cannot be read (${(error as Error).message}), so no seat binding was cleared`);
    return [];
  }
  const found: BindingFile[] = [];
  for (const seat of seats) {
    let file: string;
    try {
      file = seatBindingPath(stateDirectory, seat);
    } catch {
      continue;
    }
    let mtimeMs: number;
    try {
      mtimeMs = fs.statSync(file).mtimeMs;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue;
      failed?.(`the binding of seat '${seat}' cannot be read (${(error as Error).message}), so no further seat binding was cleared`);
      continue;
    }
    const stat = { mtimeMs };
    let start = '';
    try {
      start = String(readSeatBinding(stateDirectory, seat)?.agent_start_utc ?? '');
    } catch { /* an unreadable binding is judged by its file time and left */ }
    found.push({ seat, file, mtimeMs: stat.mtimeMs, start });
  }
  return found;
}

function stopForBarrier(work: PassWork): boolean {
  const barrier = barrierMessage(work.places.library);
  if (barrier === null) return false;
  work.stopped = `recovery stopped: ${barrier}`;
  return true;
}

/** The seat-registry lock's file, as `enterSeatRegistryLock` names it. */
function registryLockFile(realLibrary: string): string {
  return path.join(realLibrary, 'internal', 'book-locks', `${toBookLockName(SEAT_REGISTRY_LOCK_ROOT)}.lock`);
}

/** A pre-boot registry lock the ordinary acquisition cannot take: the pass archives nothing and stays incomplete (A2). */
function registryBlocked(work: PassWork): boolean {
  const file = registryLockFile(work.places.library);
  if (fs.existsSync(file) && lockBlocksFromBeforeBoot(file, (pid, start) => testSeatAgentAlive(pid, start, { fresh: true }), { boot: work.boot.windows })) {
    work.stopped = `the seat-registry lock (${relative(work.places.library, file)}) is held from before the restart, so no seat binding was cleared`;
    if (!work.blockers.includes(file)) work.blockers.push(file);
    return true;
  }
  return false;
}

/** Take the ordinary registry lock for one action; a lock the pass cannot take leaves the pass incomplete. */
function withRegistryLock<T>(work: PassWork, body: () => T): T | null {
  let lock: ReturnType<typeof enterSeatRegistryLock> | null = null;
  try {
    lock = enterSeatRegistryLock(work.places.library, 10);
  } catch (error) {
    work.stopped = `the seat-registry lock could not be taken (${(error as Error).message.split('\n')[0]}), so no seat binding was cleared`;
    const held = registryLockFile(work.places.library);
    if (fs.existsSync(held) && !work.blockers.includes(held)) work.blockers.push(held);
    return null;
  }
  try {
    return body();
  } finally {
    exitBookLock(lock);
  }
}

function archiveDestination(work: PassWork, seat: string): string {
  return path.join(work.places.library, 'internal', 'seat-bindings-released', `${seat}-restart-${work.bootFolderName}.json`);
}

function leave(work: PassWork, seat: string, detail: string, file?: string): void {
  work.left.push({ kind: 'seat-binding', name: seat, detail, ...(file ? { path: file } : {}) });
}

/** The checks the approved release makes, in its order, under the registry lock: one reason to leave the seat, or null. */
function seatCheck(work: PassWork, seat: string, seatId: string | undefined): string | null {
  const stateDirectory = path.join(work.places.library, '.claude');
  if (seatRenameBarrier(work.places.library, seat) !== null) return 'a rename of this seat is in progress';
  let entry;
  try {
    entry = readSeatRegistry(stateDirectory).find((row) => row.seat === seat);
  } catch (error) {
    work.stopped = `the seat registry cannot be read (${(error as Error).message}), so no further seat binding was cleared`;
    return work.stopped;
  }
  if (!entry) return 'the seat is no longer registered';
  if (seatId !== undefined && seatId !== '' && entry.seatId !== seatId) return 'the seat was retired and made again since the binding was written';
  if (testSeatClaim(stateDirectory, seat)) return 'a live session holds the seat';
  return null;
}

function clearBindings(work: PassWork): void {
  const stateDirectory = path.join(work.places.library, '.claude');
  const candidates = bindingFiles(work.places.library, (why) => { work.stopped = why; });
  // A SEAT THIS BOOT'S JOURNAL ALREADY NAMES was decided by replay (archived, or left for its reason): it is not chosen
  // afresh in the same boot, so a binding replay rejected is never cleared on a second look.
  const journalled = new Set(work.journal.lines.map((line) => line.seat));
  for (const candidate of candidates) {
    if (work.stopped !== null) return;
    if (journalled.has(candidate.seat)) continue;
    try {
      fs.readFileSync(candidate.file);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue;
      work.stopped = `the binding of seat '${candidate.seat}' cannot be read (${(error as Error).message})`;
      return;
    }
    let binding: ReturnType<typeof readSeatBinding>;
    try {
      binding = readSeatBinding(stateDirectory, candidate.seat);
    } catch (error) {
      const verdict = classifyBindingRefusal(stateDirectory, candidate.seat);
      if (verdict === 'transient') {
        work.stopped = `the binding of seat '${candidate.seat}' cannot be read (${(error as Error).message})`;
        return;
      }
      if (verdict === 'permanent') {
        if (recordPredatesBoot(candidate.mtimeMs, work.boot.windows)) leave(work, candidate.seat, `its binding cannot be parsed (${(error as Error).message})`, candidate.file);
        continue;
      }
      binding = verdict;
    }
    if (binding === null) continue;
    const startMs = utcTimestampMs(String(binding.agent_start_utc ?? ''));
    const proven = recordPredatesBoot(startMs, work.boot.windows);
    if (binding.state !== 'committed') {
      if (proven || recordPredatesBoot(candidate.mtimeMs, work.boot.windows)) leave(work, candidate.seat, 'its binding is provisional (pending), so it is not occupancy and is left for the next start to replace', candidate.file);
      continue;
    }
    if (!proven) {
      const estimate = work.boot.windows.estimateMs;
      if (!Number.isFinite(startMs)) {
        if (recordPredatesBoot(candidate.mtimeMs, work.boot.windows)) leave(work, candidate.seat, 'its binding records no readable agent start time, so it cannot be proven to predate the restart', candidate.file);
      } else if (startMs < estimate - 1000) {
        leave(work, candidate.seat, `its agent's start time ${String(binding.agent_start_utc)} cannot be proven to predate the restart (the clock changed since)`, candidate.file);
      } else {
        work.left.push({ kind: 'seat-binding', name: candidate.seat, detail: `its agent started after the restart (${String(binding.agent_start_utc)}), so its binding is current`, path: candidate.file, info: true });
      }
      continue;
    }
    let candidateBytes: Buffer;
    try {
      candidateBytes = fs.readFileSync(candidate.file);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue;
      work.stopped = `the binding of seat '${candidate.seat}' cannot be read (${(error as Error).message})`;
      return;
    }
    if (registryBlocked(work)) return;
    probe?.fault?.('before-lock', candidate.seat);
    const done = withRegistryLock(work, () => archiveOne(work, candidate.seat, null, candidateBytes, String(binding.seat_id ?? '')));
    if (done === null) return;
  }
}

/**
 * One binding's archive, fresh or a replay. `intent` is an earlier attempt's unfinished intent, or null for a new one.
 * Under the registry lock. Returns after writing the result line, or with the pass stopped.
 */
function archiveOne(work: PassWork, seat: string, intent: JournalLine | null, candidateBytes: Buffer | null = null, bindingSeatId = ''): void {
  const stateDirectory = path.join(work.places.library, '.claude');
  const bindingFile = seatBindingPath(stateDirectory, seat);
  const id = intent?.id ?? `${seat}-${work.bootFolderName}-${work.journal.lines.filter((line) => line.type === 'intent' && line.seat === seat).length + 1}`;
  const finish = (outcome: 'archived' | 'left', detail: string, destination?: string): void => {
    appendJournal(work.journal, { type: 'result', id, action: 'archive-binding', seat, outcome, detail, ...(destination ? { destination } : {}), at: new Date().toISOString() });
    if (outcome === 'left') leave(work, seat, detail, bindingFile);
    probe?.fault?.('after-action');
  };
  const expectedId = intent ? String(intent.seat_id ?? '') : bindingSeatId;
  const reason = expectedId ? seatCheck(work, seat, expectedId) : 'its binding names no seat identity, so the seat it belongs to cannot be verified';
  // A REGISTRY THAT COULD NOT BE READ stopped the pass: no terminal result, so the next pass tries again.
  if (work.stopped !== null) return;
  if (reason !== null) {
    if (intent) finish('left', reason);
    else leave(work, seat, reason, bindingFile);
    return;
  }
  const bytes = fs.existsSync(bindingFile) ? fs.readFileSync(bindingFile) : null;
  const destination = intent?.destination ?? archiveDestination(work, seat);
  if (intent) {
    // REPLAY (RR-18, RR-23, RR-24): what the archive and the binding say now decides.
    const archived = fs.existsSync(destination) ? fs.readFileSync(destination) : null;
    if (archived !== null && sha256(archived) !== intent.sha256) return finish('left', `an archive with different contents is at ${destination}`);
    if (bytes === null) {
      if (archived === null) return finish('left', 'its binding is gone and was not archived by this pass');
      if (stopForBarrier(work)) return;
      keepLocator(stateDirectory, seat, archived);
      return finish('archived', `archived to ${destination}`, destination);
    }
    if (sha256(bytes) !== intent.sha256) return finish('left', 'its binding changed since the pass chose it');
    if (archived === null) {
      if (stopForBarrier(work)) return;
      fs.rmSync(`${destination}.staging`, { force: true });
    }
  }
  if (bytes === null) return;
  // THE EXACT CANDIDATE BYTES AGAIN, under the lock: a binding rewritten since the scan chose it is left (A2).
  if (!intent && candidateBytes !== null && !bytes.equals(candidateBytes)) {
    leave(work, seat, 'its binding changed while the pass ran', bindingFile);
    return;
  }
  let binding: ReturnType<typeof readSeatBinding>;
  try {
    binding = readSeatBinding(stateDirectory, seat);
  } catch (error) {
    // A READ THAT FAILED (a sharing or access error) is no verdict: the pass stops, and the intent stays for the next one.
    const verdict = classifyBindingRefusal(stateDirectory, seat);
    if (verdict === 'transient') {
      work.stopped = `the binding of seat '${seat}' cannot be read (${(error as Error).message})`;
      return;
    }
    if (verdict === 'permanent') {
      if (intent) finish('left', `its binding cannot be parsed (${(error as Error).message})`);
      return;
    }
    binding = verdict;
  }
  if (binding === null || binding.state !== 'committed') {
    if (intent) finish('left', 'its binding is no longer a committed binding');
    return;
  }
  // THE LOCKED BINDING'S OWN IDENTITY must be the one checked against the registry above (A2).
  if (String(binding.seat_id ?? '') !== expectedId) {
    const why = 'its binding now names another seat identity than the one checked';
    if (intent) finish('left', why);
    else leave(work, seat, why, bindingFile);
    return;
  }
  // ITS OWN PROVEN START, read again from these exact bytes (A7), and not a running process (a readable identity that
  // equals the recorded start would contradict the proof, so the seat is left).
  const start = String(binding.agent_start_utc ?? '');
  if (!recordPredatesBoot(utcTimestampMs(start), work.boot.windows)) {
    if (intent) finish('left', 'its agent start time is no longer proven to predate the restart');
    else leave(work, seat, 'its agent start time is no longer proven to predate the restart', bindingFile);
    return;
  }
  const identity = agentProcessIdentity(Number(binding.agent_pid), { fresh: true });
  if (identity !== null && identity !== UNREADABLE_IDENTITY && identity === start) {
    if (intent) finish('left', 'its agent process still answers with the recorded start time');
    else leave(work, seat, 'its agent process still answers with the recorded start time', bindingFile);
    return;
  }
  let decision: ReturnType<typeof decideBindingArchive>;
  try {
    decision = decideBindingArchive(stateDirectory, seat);
  } catch (error) {
    const why = `its activity record cannot be read (${(error as Error).message}), so what the archive keeps cannot be decided`;
    if (intent) finish('left', why);
    else leave(work, seat, why, bindingFile);
    return;
  }
  // THE BARRIER, INSIDE THE CRITICAL SECTION, immediately before the clearing write (RR-40).
  if (stopForBarrier(work)) return;
  if (!intent) {
    appendJournal(work.journal, {
      type: 'intent', id, action: 'archive-binding', seat, seat_id: expectedId,
      path: bindingFile, sha256: sha256(bytes), destination, session_id: String(binding.session_id ?? ''), at: new Date().toISOString(),
    });
  }
  try {
    archiveSeatBinding({
      workspace: work.places.library, stateDirectory, seat, bytes, destination, decision,
      note: `restart recovery: kept the conversation of the archived binding (${path.basename(destination)})`,
      fail: (message: string): never => { throw new Error(message); },
      beforeWrite: () => { if (barrierMessage(work.places.library) !== null) throw new BarrierStop(); },
      fault: (point) => probe?.fault?.(point),
    });
  } catch (error) {
    // A BARRIER THAT APPEARED MID-ACTION stops the pass where it is; the intent stays unfinished for the next pass.
    if (error instanceof BarrierStop) {
      stopForBarrier(work);
      return;
    }
    return finish('left', (error as Error).message);
  }
  finish('archived', `archived to ${destination}`, destination);
}

/**
 * WHY `readSeatBinding` REFUSED, judged from the file itself and never from the refusal's text (which carries the path and
 * the record's own values): `transient` when the file cannot be read now (a sharing or access error, which may pass, so the
 * pass stops and retries), `permanent` when its bytes are not UTF-8 or the reader refuses them again on a second read (a
 * condition of that record, which is left and named while other seats are still recovered), or the binding itself when the
 * second read succeeds.
 */
function classifyBindingRefusal(stateDirectory: string, seat: string): 'transient' | 'permanent' | ReturnType<typeof readSeatBinding> {
  let bytes: Buffer;
  try {
    bytes = fs.readFileSync(seatBindingPath(stateDirectory, seat));
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'ENOENT' ? null : 'transient';
  }
  // THE SAME BYTES are decoded and judged by the reader's own rules (seatclaim.ts `readSeatBinding`), so a second read's
  // file-system failure can never pass for a malformed record.
  // EVERY STEP OF THE JUDGEMENT INSIDE ONE CATCH: whatever the bytes hold, a failure here is that record's condition.
  try {
    const parsed: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\uFEFF/, ''));
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return 'permanent';
    const record = parsed as Record<string, unknown>;
    if (!('agent_pid' in record) || !('state' in record) || !SEAT_BINDING_STATES.includes(String(record['state']))) return 'permanent';
    if (!/^\s*[+-]?\d+\s*$/.test(String(record['agent_pid'])) || Number(record['agent_pid']) <= 0) return 'permanent';
    return record as unknown as SeatBinding;
  } catch {
    return 'permanent';
  }
}

/** Thrown by the barrier check immediately before a clearing write. */
class BarrierStop extends Error {}

/**
 * THE LOCATOR KEPT (RR-23): with the binding gone and its archive in place, the action counts as done only once the seat's
 * records still name the archived conversation, or a newer one. When neither does, the activity record takes it over.
 */
function keepLocator(stateDirectory: string, seat: string, archived: Buffer): void {
  let parsed: { session_id?: unknown; bound_utc?: unknown };
  try {
    parsed = JSON.parse(archived.toString('utf8').replace(/^﻿/, '')) as typeof parsed;
  } catch {
    return;
  }
  const session = typeof parsed.session_id === 'string' ? parsed.session_id : '';
  if (!session) return;
  const now = seatConversationRecord(stateDirectory, seat);
  if (now.session_id === session) return;
  // ANOTHER LOCATOR IS KEPT unless the archived binding is provably newer than it: both times readable, the binding's later.
  if (now.session_id) {
    const nowAt = Date.parse(now.recorded_utc);
    const boundAt = typeof parsed.bound_utc === 'string' ? Date.parse(parsed.bound_utc) : NaN;
    if (!(Number.isFinite(nowAt) && Number.isFinite(boundAt) && boundAt > nowAt)) return;
  }
  const recorded = typeof parsed.bound_utc === 'string' && Number.isFinite(Date.parse(parsed.bound_utc)) ? parsed.bound_utc : undefined;
  writeSeatActivity({
    stateDirectory, seat, note: 'restart recovery: kept the conversation of the archived binding', conversation: session,
    ...(recorded ? { conversationRecordedUtc: recorded } : {}), assistant: recordAssistant((parsed as Record<string, unknown>)['assistant']),
  });
}

/** Every intent without its result, finished once before anything new (RR-08, RR-18). */
function replayUnfinished(work: PassWork): void {
  const finished = new Set(work.journal.lines.filter((line) => line.type === 'result').map((line) => line.id));
  const unfinished = work.journal.lines.filter((line) => line.type === 'intent' && !finished.has(line.id));
  for (const intent of unfinished) {
    if (work.stopped !== null) return;
    if (registryBlocked(work)) return;
    const done = withRegistryLock(work, () => archiveOne(work, intent.seat, intent));
    if (done === null) return;
  }
}

// --- what is found and left -----------------------------------------------------------------------------------------

interface LockFile { file: string; guard: boolean; mtimeMs: number }

function lockFiles(realLibrary: string): LockFile[] {
  const found: LockFile[] = [];
  for (const folder of [path.join(realLibrary, 'internal', 'book-locks'), path.join(realLibrary, 'internal', 'postbox')]) {
    let names: string[];
    try {
      names = fs.readdirSync(folder);
    } catch {
      continue;
    }
    for (const name of names.sort()) {
      if (!name.endsWith('.lock') && !name.endsWith('.lock.recover')) continue;
      const file = path.join(folder, name);
      const stat = statOf(file);
      if (stat.mtimeMs !== null) found.push({ file, guard: name.endsWith('.recover'), mtimeMs: stat.mtimeMs });
    }
  }
  return found;
}

function relative(realLibrary: string, file: string): string {
  return path.relative(realLibrary, file).replace(/\\/g, '/');
}

function predates(ms: number, boot: Boot): boolean {
  return recordPredatesBoot(ms, boot.platform === 'win32' ? boot.windows : undefined);
}

/**
 * THE READ-ONLY DIAGNOSTIC AND THE REPORT-ONLY READERS (A3, A6; RR-11, RR-20, RR-47, RR-48). Every file is read and none
 * is changed; a lock or guard is described by its path, recorded owner and why it is older than the boot, and never with
 * a removal command, because a cached command could name a lock another command has since taken.
 */
export function reportOnly(realLibrary: string, boot: Boot): { items: ReportItem[]; blockers: string[] } {
  const items: ReportItem[] = [];
  const blockers: string[] = [];
  const alive = (pid: number, start: string) => testSeatAgentAlive(pid, start, { fresh: true });
  const windows = boot.platform === 'win32' ? boot.windows : undefined;
  for (const lock of lockFiles(realLibrary)) {
    let text = '';
    try {
      text = fs.readFileSync(lock.file, 'utf8');
    } catch {
      continue;
    }
    const record = lockRecordFields(text);
    const recorded = record.start || record.acquired;
    const ms = utcTimestampMs(recorded);
    const owner = `recorded owner process ${record.pid ?? 'unknown'}${record.start ? `, started ${record.start}` : ''}${record.acquired ? `, acquired ${record.acquired}` : ''}`;
    const name = relative(realLibrary, lock.file);
    if (lockBlocksFromBeforeBoot(lock.file, alive, { guard: lock.guard, boot: windows })) {
      items.push({
        kind: lock.guard ? 'guard' : 'lock', name, path: lock.file,
        detail: lock.guard
          ? `a recovery guard left from before the restart (${owner}; that time is before the restart). Guards are never taken over automatically, so this one blocks recovery of its lock until a person deals with it.`
          : record.start
            ? `held from before the restart (${owner}; that time is before the restart), and its process number now answers as a running process whose start cannot be read, so the next writer cannot take it over.`
            : `held from before the restart (${owner}; that time is before the restart). Its record names no start time, so the next writer takes it over only once it is 30 minutes old.`,
      });
      blockers.push(lock.file);
    } else if (!Number.isFinite(ms) && predates(lock.mtimeMs, boot) && (lock.guard || record.pid === null)) {
      items.push({ kind: lock.guard ? 'guard' : 'lock', name, path: lock.file, detail: `its owner record cannot be read, so whether it is from before the restart is uncertain (the file was last written before the restart).` });
      blockers.push(lock.file);
    }
  }
  const tracked = (ms: number, file?: string): boolean => {
    if (Number.isFinite(ms)) return predates(ms, boot);
    if (!file) return false;
    const stat = statOf(file);
    return stat.mtimeMs !== null && predates(stat.mtimeMs, boot);
  };
  // DIRTY MANIFESTS: the manifest store's own dirty-marker reader.
  for (const collection of MANIFEST_COLLECTIONS) {
    let slugs: string[];
    try {
      slugs = fs.readdirSync(path.join(realLibrary, 'internal', 'book-manifests', collection));
    } catch {
      continue;
    }
    for (const slug of slugs.sort()) {
      let dirty: ReturnType<typeof readBookManifestDirty>;
      try {
        dirty = readBookManifestDirty(realLibrary, slug, collection);
      } catch {
        continue;
      }
      if (dirty === null || !tracked(NaN, dirty.file)) continue;
      const shelf = collection.startsWith('shelf');
      items.push({
        kind: 'manifest', name: `${collection} Book ${slug}`, path: dirty.file,
        detail: `its manifest was left dirty by a write that did not finish${dirty.reason ? ` (${dirty.reason})` : ''}.`,
        remedy: shelf ? `deskpost shelf rebuild ${slug}` : 'deskpost collection rebuild',
      });
    }
  }
  // UNFINISHED PUBLICATION JOURNALS: one scan, each writer's own state field.
  const journals = path.join(realLibrary, 'internal', 'publication-journals');
  let names: string[] = [];
  try {
    names = fs.readdirSync(journals).filter((name) => name.endsWith('.json')).sort();
  } catch { /* none */ }
  const seat = (process.env['LIBRARY_SEAT'] ?? '').trim();
  let openHubs: string[] = [];
  if (seat) {
    try {
      openHubs = deskFileEntries(deskFilePath(path.join(realLibrary, '.claude'), seat, 'projects'));
    } catch { /* no Desk */ }
  }
  for (const name of names) {
    const file = path.join(journals, name);
    const stat = statOf(file);
    if (stat.mtimeMs === null || !predates(stat.mtimeMs, boot)) continue;
    let record: Record<string, unknown>;
    try {
      record = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, '')) as Record<string, unknown>;
    } catch {
      continue;
    }
    const state = typeof record['state'] === 'string' ? record['state'] : '';
    const pagePath = typeof record['page_path'] === 'string' ? record['page_path'] : '';
    if (pagePath && (state === 'pending' || state === 'processing')) {
      const match = /^projects\/([a-z0-9][a-z0-9-]*)\/(.+)\.md$/.exec(pagePath);
      const exists = match !== null && fs.existsSync(path.join(realLibrary, 'collection', ...pagePath.split('/')));
      const open = match !== null && openHubs.some((entry) => entry.replace(/\\/g, '/').replace(/\/+$/, '').endsWith(`projects/${match[1]}`));
      items.push({
        kind: 'journal', name: relative(realLibrary, file), path: file, detail: `a Hub page write to ${pagePath} was left ${state}.`,
        remedy: match && exists && open ? `deskpost hub history ${match[1]} ${match[2]}` : `inspect ${relative(realLibrary, file)}`,
      });
    } else if (state === 'copying' && typeof record['book_slug'] === 'string') {
      items.push({ kind: 'journal', name: relative(realLibrary, file), path: file, detail: `a Collection publication of Book ${record['book_slug']} was left copying.`, remedy: `inspect ${relative(realLibrary, file)}` });
    } else if (Array.isArray(record['items']) && (record['items'] as Record<string, unknown>[]).some((item) => item && item['state'] === 'processing')) {
      items.push({ kind: 'journal', name: relative(realLibrary, file), path: file, detail: 'a Shelf batch was left with an item processing.', remedy: `inspect ${relative(realLibrary, file)}` });
    }
  }
  // UNFINISHED UNDO OR REDO: the reader `undo --list` uses.
  try {
    const listed = undoList(realLibrary);
    for (const entry of (listed['entries'] as Record<string, unknown>[] | undefined) ?? []) {
      if (entry['state'] !== 'incomplete') continue;
      if (!tracked(Date.parse(String(entry['time'] ?? '')))) continue;
      const detail = String(entry['detail'] ?? '');
      items.push({ kind: 'undo', name: String(entry['id'] ?? ''), detail: `an undo or redo stopped before it finished (${String(entry['journal'] ?? '')}).`, remedy: /deskpost (?:undo|redo) \S+/.exec(detail)?.[0] ?? detail });
    }
  } catch { /* the list is reported by its own verb */ }
  // MAINTENANCE RECORDS: seat and Hub renames and the Notebook migration, each with its own resume command.
  for (const journal of seatRenameJournals(realLibrary)) {
    if (journal.state !== 'in-progress' && journal.state !== 'committed-maps-pending') continue;
    if (!tracked(NaN, journal.file)) continue;
    items.push({
      kind: 'maintenance', name: `seat rename ${journal.old} to ${journal.new}`, path: journal.file, detail: `the rename stopped (${journal.state}).`,
      remedy: journal.state === 'in-progress' ? `deskpost seat rename --resume ${journal.old} (or --rollback ${journal.old})` : `deskpost seat rename --resume ${journal.new}`,
    });
  }
  try {
    const hubRenames = path.join(realLibrary, 'internal', 'hub-rename-journals');
    for (const name of fs.existsSync(hubRenames) ? fs.readdirSync(hubRenames).filter((item) => item.endsWith('.json')).sort() : []) {
      const file = path.join(hubRenames, name);
      let state = '';
      try {
        state = String((JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, '')) as { state?: unknown }).state ?? '');
      } catch { /* unreadable: still named */ }
      if (state === 'complete' || !tracked(NaN, file)) continue;
      const [from, to] = name.replace(/\.json$/, '').split('--');
      items.push({ kind: 'maintenance', name: `Hub rename ${from} to ${to}`, path: file, detail: 'the rename stopped before it finished.', remedy: `deskpost hub rename ${from} ${to} --title "<the new title>" --preflight, then its plan id` });
    }
  } catch { /* none */ }
  for (const folder of [path.join(path.dirname(registryPath()), 'move-journals'), path.join(realLibrary, 'internal', 'move-journals')]) {
    let runs: string[] = [];
    try {
      runs = fs.readdirSync(folder).filter((name) => /^move-[a-z0-9]+-[a-z0-9]+$/.test(name)).sort();
    } catch { continue; }
    for (const run of runs) {
      const file = path.join(folder, run, 'journal.json');
      let journal: Record<string, unknown>;
      try {
        const parsed: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
        if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) continue;
        journal = parsed as Record<string, unknown>;
      } catch { continue; }
      const state = typeof journal['state'] === 'string' ? journal['state'] : '';
      const same = (value: unknown) => typeof value === 'string' && (process.platform === 'win32'
        ? path.resolve(value).toLowerCase() === path.resolve(realLibrary).toLowerCase()
        : path.resolve(value) === path.resolve(realLibrary));
      if (!['phase-a', 'aside', 'abort-intent', 'phase-a-failed', 'phase-b-failed'].includes(state) || !(same(journal['root']) || same(journal['target']))) continue;
      if (items.some((item) => item.name === `Library move ${run}`)) continue;
      items.push({
        kind: 'maintenance', name: `Library move ${run}`, path: file, detail: `the move stopped (${state}).`,
        // THE MOVE'S OWN COMMANDS: --resume only past its commit point, as the move itself offers it.
        // RESUME WHERE THE MOVE ITSELF WOULD ACCEPT IT: the source set aside and the destination in place, whichever state the
        // journal was left in (a failure it caught, or a process that died before recording completion).
        remedy: typeof journal['aside'] === 'string' && fs.existsSync(journal['aside']) && typeof journal['target'] === 'string' && fs.existsSync(journal['target'])
          ? `deskpost library move --resume ${run} --user-confirmed, or the rollback preview deskpost library move --rollback ${run} --preflight`
          : `deskpost library move --rollback ${run} --preflight`,
      });
    }
  }
  try {
    const layout = readNotebookLayout(realLibrary);
    if (layout.state === 'migrating') items.push({ kind: 'maintenance', name: 'Notebook migration', detail: 'the Notebook migration stopped before it finished.', remedy: 'deskpost library migrate --resume (or --rollback)' });
  } catch { /* reported by the Notebook verbs */ }
  // UNSENT OUTBOX ENTRIES FROM BEFORE THE BOOT.
  try {
    for (const entry of readOutbox(realLibrary)) {
      if (entry.state !== 'unsent' || !tracked(utcTimestampMs(entry.created_utc) || Date.parse(entry.created_utc))) continue;
      items.push({ kind: 'outbox', name: entry.delivery_id, detail: `a letter to ${entry.recipient_library_card || entry.recipient_library_id} (${entry.title}) was not sent before the restart.`, remedy: 'deskpost postbox send' });
    }
  } catch { /* the outbox is reported by its own verb */ }
  return { items, blockers };
}

// --- the Linux report -----------------------------------------------------------------------------------------------

function runLinuxPass(places: Places, boot: Extract<Boot, { platform: 'linux' }>): RecoveryOutcome {
  const bootFolder = path.join(places.instanceFolder, bootFolderName(boot.key));
  const destination = path.join(bootFolder, 'report.json');
  recordsFolder(places, bootFolder);
  // ABANDONED TEMPORARY REPORTS older than a minute are a dead publisher's; this command retries (RR-27, RR-31).
  for (const name of fs.readdirSync(bootFolder)) {
    if (!/^report\.json\..+\.tmp$/.test(name)) continue;
    const stat = statOf(path.join(bootFolder, name));
    if (stat.mtimeMs !== null && Date.now() - stat.mtimeMs > 60_000) fs.rmSync(path.join(bootFolder, name), { force: true });
  }
  const barrier = barrierMessage(places.library);
  if (barrier !== null) return refusedForBarrier(barrier);
  const moved = rootChanged(places);
  if (moved !== null) return { result: 'refused', reason: moved, notice: [noticeHeader('stopped'), `  ${moved}`] };
  const left: ReportItem[] = [];
  // A BINDING OR REGISTRY THAT CANNOT BE READ leaves the Linux report unpublished, so the next command looks again.
  let unreadable: string | null = null;
  const bindings = bindingFiles(places.library, (why) => { unreadable ??= why; });
  if (unreadable !== null) {
    return { result: 'ran', reason: unreadable, notice: [noticeHeader('not finished'), `  Recovery is not finished: ${unreadable}. The next Deskpost command tries again.`] };
  }
  for (const binding of bindings) {
    const stateDirectory = path.join(places.library, '.claude');
    let read: ReturnType<typeof readSeatBinding> = null;
    try {
      read = readSeatBinding(stateDirectory, binding.seat);
    } catch (error) {
      // THE FILE READ DECIDES, never the refusal's text: a read that fails may pass, so no report is published and the
      // next command looks again; bytes that do not parse will not heal, so the seat is left and named.
      const verdict = classifyBindingRefusal(stateDirectory, binding.seat);
      if (verdict === 'transient') {
        const why = `the binding of seat '${binding.seat}' cannot be read (${(error as Error).message})`;
        return { result: 'ran', reason: why, notice: [noticeHeader('not finished'), `  Recovery is not finished: ${why}. The next Deskpost command tries again.`] };
      }
      if (verdict === 'permanent') {
        left.push({ kind: 'seat-binding', name: binding.seat, path: binding.file, detail: `its binding cannot be parsed (${(error as Error).message}).` });
        continue;
      }
      read = verdict;
    }
    if (read?.state !== 'committed') continue;
    // THE BOOT TIME READ WITH THE BOOT, never a fresh read per record: without it a committed binding's report stays
    // unpublished and the next command looks again (s281-r2), though the binding's own start is never judged by it.
    if (boot.startMs === null) {
      const why = `the Linux boot time (/proc/stat btime) cannot be read, so the binding of seat '${binding.seat}' cannot be judged`;
      return { result: 'ran', reason: why, notice: [noticeHeader('not finished'), `  Recovery is not finished: ${why}. The next Deskpost command tries again.`] };
    }
    // A LINUX AGENT START IS TICKS SINCE BOOT spelled from 1970 (procstart.ts), never a wall-clock time, so it is never
    // compared with the boot: a committed binding makes no claim to be from before it and is not listed, whether its
    // seat was bound before the boot or after (Eric, 2026-12-12, option B; restart-recovery-linux-dating).
  }
  // THE POSTBOX SESSION CHECK: on Linux the launch keeps its marker; the notice says the check is due.
  try {
    const state = JSON.parse(fs.readFileSync(path.join(places.library, 'internal', 'postbox', 'state.json'), 'utf8')) as { session_check?: { session?: string; started_utc?: string } | null };
    const marker = state.session_check;
    if (marker && predates(utcTimestampMs(String(marker.started_utc ?? '')), boot)) {
      left.push({ kind: 'postbox-check', name: `conversation ${marker.session ?? 'unrecorded'}`, detail: `its Postbox check was last started before the restart (${String(marker.started_utc)}). On Linux the next launch of that conversation does not run it again.`, remedy: 'deskpost postbox check' });
    }
  } catch { /* no Postbox */ }
  const found = reportOnly(places.library, boot);
  left.push(...found.items);
  const report: RestartReport = {
    schema: 1, library: places.library, platform: 'linux', boot_key: boot.key, boot_utc: boot.startMs === null ? null : new Date(boot.startMs).toISOString(),
    complete: true, reason: null, cleared: [], left, written_utc: new Date().toISOString(),
  };
  // A temporary file beside the destination, verified, published by a no-replace hard link: the command whose link
  // succeeds prints the notice; any other finds a complete report and stays quiet.
  if (barrierMessage(places.library) !== null) return refusedForBarrier(barrierMessage(places.library)!);
  const text = JSON.stringify(report, null, 2) + '\n';
  const temporary = `${destination}.${process.pid}-${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(temporary, text, { encoding: 'utf8', flag: 'wx' });
  try {
    if (fs.readFileSync(temporary, 'utf8') !== text) throw new Error(`${temporary} did not read back as written`);
    probe?.fault?.('before-publish');
    try {
      fs.linkSync(temporary, destination);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') return { result: 'quiet', reason: 'another command published this boot\'s report' };
      throw error;
    }
  } finally {
    fs.rmSync(temporary, { force: true });
  }
  return { result: 'ran', report, notice: noticeLines(report) };
}

// --- the report and the notice --------------------------------------------------------------------------------------

function composeReport(work: PassWork, found: { items: ReportItem[]; blockers: string[] }): RestartReport {
  void found;
  const results = work.journal.lines.filter((line) => line.type === 'result' && line.outcome === 'archived');
  const cleared = results.map((line) => ({
    kind: 'seat-binding', name: line.seat, detail: line.detail ?? 'archived', ...(line.destination ? { path: line.destination } : {}),
    ...(work.journal.earlier.has(line.id) ? { earlier: true } : {}),
  }));
  // A LOCK OR GUARD THAT IS ONLY REPORTED does not hold the pass open: the pass changes none of them (A3). Only what
  // stopped the pass's own work (a barrier, a registry lock it could not take) leaves it incomplete.
  // LEFT RESULTS FROM THE JOURNAL, from this attempt or an earlier one, each named once with its reason (rows 5 and 8).
  for (const line of work.journal.lines) {
    if (line.type !== 'result' || line.outcome !== 'left') continue;
    if (work.left.some((item) => item.kind === 'seat-binding' && item.name === line.seat)) continue;
    work.left.push({ kind: 'seat-binding', name: line.seat, detail: line.detail ?? 'left' });
  }
  const complete = work.stopped === null;
  return {
    schema: 1, library: work.places.library, platform: 'win32', boot_key: work.boot.key, boot_utc: new Date(work.boot.startMs).toISOString(),
    complete, reason: work.stopped, cleared, left: work.left, written_utc: new Date().toISOString(),
  };
}

/** The notice's lines: empty when the pass cleared nothing, left nothing and completed. */
export function noticeLines(report: RestartReport): string[] {
  if (report.complete && !report.cleared.length && report.left.every((item) => item.info)) return [];
  const when = report.boot_utc ? `Windows started at ${report.boot_utc.replace('T', ' ').replace(/\.\d+Z$/, ' UTC').replace(/Z$/, ' UTC')}` : 'the computer restarted';
  const lines = [noticeHeader(report.platform === 'linux' ? `the computer restarted${report.boot_utc ? ` at ${report.boot_utc.replace('T', ' ').replace(/\.\d+Z$/, ' UTC')}` : ''}` : when)];
  if (report.cleared.length) {
    lines.push('  Cleared:');
    for (const item of report.cleared) lines.push(`    - ${kindWords(item.kind)} ${item.name}: ${item.detail}${item.earlier ? ' (by an earlier attempt that was interrupted)' : ''}`);
  }
  if (report.left.some((item) => !item.info)) {
    lines.push('  Found and left for you:');
    for (const item of report.left.filter((entry) => !entry.info)) lines.push(`    - ${kindWords(item.kind)} ${item.name}: ${item.detail}${item.remedy ? ` Next step: ${item.remedy}.` : ''}`);
  }
  if (report.left.some((item) => item.info)) {
    lines.push('  Left in place:');
    for (const item of report.left.filter((entry) => entry.info)) lines.push(`    - ${kindWords(item.kind)} ${item.name}: ${item.detail}.`);
  }
  if (!report.complete) lines.push(`  Recovery is not finished: ${report.reason ?? 'a blocker remains'}. The next Deskpost command tries again, at most once a minute, or at once when a blocker above is gone or changed.`);
  return lines;
}

function kindWords(kind: string): string {
  return ({
    'seat-binding': 'Seat', lock: 'Lock', guard: 'Recovery guard', manifest: 'Dirty manifest of', journal: 'Unfinished journal', undo: 'Unfinished undo',
    maintenance: 'Unfinished', outbox: 'Unsent letter', 'postbox-check': 'Postbox check for',
  } as Record<string, string>)[kind] ?? kind;
}

/**
 * THE CACHED NOTICE, for `deskpost doctor` (A6): the last pass's report for this Library, only while it is
 * this boot's and less than 24 hours old. No scan and no write; a Library with nothing recorded answers null.
 */
export function cachedRestartReport(workspace: string): { report: RestartReport | null; lines: string[] } | null {
  const platform = bootPlatform();
  if (platform !== 'win32' && platform !== 'linux') return null;
  let real: string;
  try {
    real = fs.realpathSync.native(workspace);
  } catch {
    return null;
  }
  const places = placesFor(real);
  if (places === null) return null;
  const day = 24 * 3600_000;
  let key: string | null;
  let at: number | null = null;
  if (platform === 'linux') {
    key = linuxBootId();
  } else {
    const state = readState(places);
    if (state === null) return null;
    const observed = state.observed;
    const completedNow = state.completed !== null && !bootSuspected(platform, places, state).suspected;
    if (observed && attemptIncomplete(state) && (!completedNow || observed.at > (state.completed?.at ?? 0)) && Date.now() - observed.at < day) {
      // THIS BOOT'S ATTEMPT IS NOT FINISHED: its report (or, when the boot could not be established, why) is shown.
      if (observed.key === null) {
        return { report: null, lines: unestablishedNotice(observed.reason ?? 'the boot could not be read') };
      }
      key = observed.key;
      at = observed.at;
    } else if (completedNow) {
      key = state.completed!.key;
      at = state.completed!.at;
    } else {
      return null;
    }
  }
  if (key === null) return null;
  let report: RestartReport;
  try {
    report = JSON.parse(fs.readFileSync(path.join(places.instanceFolder, bootFolderName(key), 'report.json'), 'utf8')) as RestartReport;
  } catch {
    return null;
  }
  const written = at ?? Date.parse(report.written_utc);
  if (!Number.isFinite(written) || Date.now() - written >= day) return null;
  // A REPORT WRITTEN BEFORE 1.7.12 CAN LIST CHECKPOINT REQUESTS; they are no recovery finding (kickoffs/s287-r2 row 1).
  if (Array.isArray(report.left)) report = { ...report, left: report.left.filter((item) => item.kind !== 'checkpoint') };
  return { report, lines: noticeLines(report) };
}
