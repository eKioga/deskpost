/**
 * WHICH BOOT THIS IS, AND WHAT A TIMESTAMP PROVES ABOUT IT (kickoffs/s281 row 1; PLAN-restart-recovery.md "Boot key").
 *
 * One home for the boot facts: `seat release`'s per-timestamp proof (moved here from `procstart.ts`, which imports it,
 * with the same behaviour and the same self-test probe) and the boot key the restart recovery pass keys its records by.
 *
 *   Windows  The boot is the System log's Kernel-General event 12 for this boot: its `StartTime` and its event record id,
 *            from one bounded read (the newest 128 Kernel-General events, one second). The read agrees with the uptime
 *            estimate to five seconds, or it proves nothing. A timestamp predates the boot only when it is more than a
 *            second before the EARLIEST clock reading since the boot: the estimate, the event's own time, and the new
 *            time of every clock change (event 1) logged since, so a backward clock change cannot make a record of this
 *            boot look older than it.
 *   Linux    `/proc/sys/kernel/random/boot_id` names the boot; `/proc/stat`'s `btime` is its wall-clock time, used for
 *            wording and for listing. Linux never authorizes clearing (the plan's Boundary).
 *
 * A PROCESS NUMBER BEING ABSENT OR UNREADABLE PROVES NOTHING HERE. Only a recorded time does, one record at a time.
 */

import * as fs from 'node:fs';
import { uptime } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

/** What a self-test makes the machine answer; `undefined` (or an absent field) falls through to the real read. */
export interface BootProbe {
  windowsBootTimeMs?: () => number | null;
  windowsBootEvents?: () => string | null;
  linuxBootId?: () => string | null;
  linuxBootTimeMs?: () => number | null;
  /** The platform the restart pass acts as (a Windows fixture can take the Linux route); the real reads still check. */
  platform?: () => NodeJS.Platform;
}

let probe: BootProbe | null = null;

/**
 * IN-PROCESS ONLY, FOR THE SELF-TEST: `procstart.ts`'s `setProcessProbeForSelfTest` passes its two boot answers through
 * here, as section 143 always set them; the restart sections add the Linux pair. No environment variable or argument
 * reaches it.
 */
export function setBootProbeForSelfTest(next: BootProbe | null): void {
  probe = next;
}

/** The uptime estimate of when Windows booted, on this clock: now less the uptime. Null off Windows or unreadable. */
export function windowsBootTimeMs(): number | null {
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

/** A UTC round-trip timestamp in milliseconds, or NaN for anything else (a local time, a malformed one). */
export function utcTimestampMs(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|\+00:00)$/.test(value)) return NaN;
  const ms = Date.parse(value);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 19) === value.slice(0, 19) ? ms : NaN;
}

/** The bounded read: the newest 128 Kernel-General events 1 and 12, newest first, within one second. */
export function windowsBootEvents(): string | null {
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

/** This Windows boot, as one event read establishes it. */
export interface WindowsBoot {
  /** The uptime estimate the read was checked against. */
  estimateMs: number;
  /** Event 12's `StartTime`. */
  startMs: number;
  /** Event 12's event record id, or null when the event carries none (then there is no boot key, only the proof). */
  recordId: string | null;
  /** The earliest clock reading since the boot: the estimate, the event's time and every later clock change's new time. */
  earliestClockMs: number;
}

/**
 * Read the boot from the events: newest first, every clock change before the newest boot event lowers the earliest
 * reading, and that boot event must agree with the estimate to five seconds. A malformed event on the way, no boot event
 * in the window, or one that disagrees: null.
 */
export function readWindowsBoot(estimateMs: number | null = windowsBootTimeMs(), events: string | null = null): WindowsBoot | null {
  if (estimateMs === null) return null;
  let earliestClock = estimateMs;
  for (const [event] of (events ?? windowsBootEvents() ?? '').matchAll(/<Event\b[^>]*>[\s\S]*?<\/Event>/g)) {
    const id = event.match(/<EventID>(1|12)<\/EventID>/)?.[1];
    const field = id === '12' ? 'StartTime' : 'NewTime';
    const eventMs = utcTimestampMs(event.match(new RegExp(`<Data Name=['"]${field}['"]>([^<]+)</Data>`))?.[1] ?? '');
    if (!id || !Number.isFinite(eventMs)) return null;
    // A backwards clock correction can make a process from this boot look older than the boot event.
    earliestClock = Math.min(earliestClock, eventMs);
    if (id === '12') {
      if (Math.abs(eventMs - estimateMs) > 5000) return null;
      const recordId = event.match(/<EventRecordID>(\d{1,20})<\/EventRecordID>/)?.[1] ?? null;
      return { estimateMs, startMs: eventMs, recordId, earliestClockMs: earliestClock };
    }
  }
  return null;
}

/**
 * THE PER-TIMESTAMP PROOF `seat release` uses (`agentProcessAbsence`) and the restart pass uses for every record: the
 * time is more than a second before the estimate (checked first, so a recent record costs no event read), and more than
 * a second before the earliest clock reading since the boot. Pass the boot a caller already read to prove several
 * records against one reading; leave it out to read it now.
 */
export function predatesWindowsBoot(startMs: number, boot?: WindowsBoot | null): boolean {
  const estimatedBoot = boot ? boot.estimateMs : windowsBootTimeMs();
  if (estimatedBoot === null || !(startMs < estimatedBoot - 1000)) return false;
  const read = boot === undefined ? readWindowsBoot(estimatedBoot) : boot;
  if (read === null) return false;
  return startMs < read.earliestClockMs - 1000;
}

/** The boot key's folder-safe form: `20261211T092900Z-r123456` (the event's start to the second, and its record id). */
export function windowsBootKey(boot: WindowsBoot): string | null {
  if (boot.recordId === null) return null;
  return new Date(boot.startMs).toISOString().replace(/\.\d{3}Z$/, 'Z').replace(/[-:]/g, '') + '-r' + boot.recordId;
}

/** `/proc/sys/kernel/random/boot_id`, trimmed, or null. */
export function linuxBootId(): string | null {
  if (probe?.linuxBootId) return probe.linuxBootId();
  if (process.platform !== 'linux') return null;
  try {
    const id = fs.readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim();
    return /^[0-9a-f-]{32,36}$/i.test(id) ? id.toLowerCase() : null;
  } catch {
    return null;
  }
}

/** `/proc/stat`'s `btime`, in milliseconds: the kernel's wall-clock boot time. For wording and listing only. */
export function linuxBootTimeMs(): number | null {
  if (probe?.linuxBootTimeMs) return probe.linuxBootTimeMs();
  if (process.platform !== 'linux') return null;
  try {
    const seconds = Number(/^btime (\d+)$/m.exec(fs.readFileSync('/proc/stat', 'utf8'))?.[1] ?? NaN);
    return Number.isSafeInteger(seconds) && seconds > 0 ? seconds * 1000 : null;
  } catch {
    return null;
  }
}

/** The platform the restart pass acts as: the machine's, unless a self-test says otherwise. */
export function bootPlatform(): NodeJS.Platform {
  return probe?.platform?.() ?? process.platform;
}

/** This boot's key: on Windows the event's start and record id, on Linux the boot id; null when it cannot be read. */
export function currentBootKey(): string | null {
  if (bootPlatform() === 'win32') {
    const boot = readWindowsBoot();
    return boot === null ? null : windowsBootKey(boot);
  }
  return bootPlatform() === 'linux' ? linuxBootId() : null;
}

/**
 * Is this recorded time proven to be from before this boot? Windows: the per-timestamp proof. Linux: more than a second
 * before `btime`, which may DESCRIBE a record (a notice, a deferred check) and never authorizes clearing one.
 */
export function recordPredatesBoot(ms: number, boot?: WindowsBoot | null): boolean {
  if (!Number.isFinite(ms)) return false;
  if (bootPlatform() === 'win32') return predatesWindowsBoot(ms, boot);
  if (bootPlatform() !== 'linux') return false;
  const btime = linuxBootTimeMs();
  return btime !== null && ms < btime - 1000;
}

/** A lock or guard record's fields: `pid=`, `start=` and `acquired=` lines (locks.ts writes them). */
export function lockRecordFields(text: string): { pid: number | null; start: string; acquired: string } {
  const field = (name: string) => new RegExp(`^${name}=(.*)$`, 'm').exec(text)?.[1]?.trim() ?? '';
  const pid = Number(field('pid'));
  return { pid: Number.isInteger(pid) && pid > 0 ? pid : null, start: field('start'), acquired: field('acquired') };
}

/**
 * A LOCK THAT STILL BLOCKS FROM BEFORE THIS BOOT: its recorded owner's start (or, without one, its acquisition, which an
 * owner cannot precede) is proven older than the boot, and the ordinary acquisition cannot take it, because the owner's
 * process number now answers as alive (an unreadable process holds it). `alive` is `procstart.ts`'s judgement, passed in
 * so this file reads no process. A guard (`.recover`) is never taken by acquisition, so `guard` skips the liveness half.
 */
export function lockBlocksFromBeforeBoot(file: string, alive: (pid: number, start: string) => boolean, options: { guard?: boolean; boot?: WindowsBoot | null } = {}): boolean {
  let text: string;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return false;
  }
  const record = lockRecordFields(text);
  // ON LINUX A `start=` IS A PROCESS START, ticks since boot spelled from 1970 (procstart.ts), never a wall-clock time:
  // it is never compared with the boot, so such a lock makes no claim to be from before it (Eric, 2026-12-12, option B;
  // proper Linux dating is restart-recovery-linux-dating). A record with no start keeps its `acquired=` judgement.
  if (record.start && bootPlatform() === 'linux') return false;
  const ms = utcTimestampMs(record.start || record.acquired);
  if (!recordPredatesBoot(ms, options.boot)) return false;
  if (options.guard === true) return true;
  if (record.pid !== null && record.start) return alive(record.pid, record.start);
  // NO START LINE (a Windows source run's writer records none): the ordinary acquisition judges such a lock by its age,
  // and takes it only once it is older than locks.ts's STALE_LOCK_MINUTES (30). Until then it blocks.
  try {
    return Date.now() - fs.statSync(file).mtimeMs <= STALE_LOCK_MS;
  } catch {
    return false;
  }
}

/** locks.ts's `STALE_LOCK_MINUTES` (30), for a lock whose record names no start: the age at which acquisition takes it. */
export const STALE_LOCK_MS = 30 * 60_000;
