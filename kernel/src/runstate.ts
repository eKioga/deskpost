import * as fs from 'node:fs';
import * as path from 'node:path';
import { bootPlatform, linuxBootTimeMs, readWindowsBoot } from './boot.ts';
import { handbackOutcome } from './kickoff.ts';
import { openVerdict } from './kickoffcheck.ts';
import { getSeatClaimState } from './seatclaim.ts';
import { fencedLineMask } from './hubedit.ts';

/** A Hub's attempt page, `notes/<date>-<unit>-a<n>`. */
export type AttemptPage = { page: string; id: string; date: string; attempt: number };
// An attempt number is short: `notes/2026-11-09-c135-review-accepted-a504733` ends in a commit, not an attempt.
const ATTEMPT_PAGE = /^(\d{4}-\d{2}-\d{2})-([A-Za-z0-9._-]+)-a([1-9]\d{0,2})$/;

/**
 * The `.md` entries directly in a Hub's `notes/` folder, without `.md`, each marked whether it is a regular file; none when
 * it has no such folder. Other failures throw. An entry that is no file (a folder, a link) is still listed, so an attempt
 * page of that kind reads as unknown, by name, instead of vanishing.
 */
export function hubNotesNames(workspace: string, hub: string): { name: string; file: boolean }[] {
  try {
    return fs.readdirSync(path.join(workspace, 'collection', 'projects', hub, 'notes'), { withFileTypes: true })
      .filter(entry => entry.name.endsWith('.md')).map(entry => ({ name: entry.name.slice(0, -3), file: entry.isFile() }));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
}

/**
 * When a Hub page was first written: the UTC time in its oldest new-page publication journal's file name, or null. The
 * journal folder is listed once, on the first question, however many pages are asked about (a Library keeps thousands).
 */
export function pageCreationTimes(workspace: string): (hub: string, page: string) => number | null {
  let first: Map<string, number> | null = null;
  return (hub, page) => {
    if (first === null) {
      first = new Map();
      let names: string[] = [];
      try { names = fs.readdirSync(path.join(workspace, 'internal', 'publication-journals')); } catch { /* no journals: no times */ }
      for (const name of names) {
        const stamp = /^project-new-page-(.+)-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})-[A-Za-z0-9]+\.json$/.exec(name);
        if (!stamp) continue;
        const at = Date.UTC(+stamp[2]!, +stamp[3]! - 1, +stamp[4]!, +stamp[5]!, +stamp[6]!, +stamp[7]!);
        const was = first.get(stamp[1]!);
        if (Number.isFinite(at) && (was === undefined || at < was)) first.set(stamp[1]!, at);
      }
    }
    return first.get(`${hub}-${page.replace(/\//g, '-')}`) ?? null;
  };
}

/**
 * The attempt pages among a Hub's note names, oldest first: by date, then by when each was first written (asked only when
 * two share a date), then by attempt number.
 */
export function attemptPages(names: string[], createdAt: (page: string) => number | null): AttemptPage[] {
  return names.flatMap(name => {
    const found = ATTEMPT_PAGE.exec(name);
    return found ? [{ page: `notes/${name}`, id: found[2]!, date: found[1]!, attempt: Number(found[3]) }] : [];
  }).sort((a, b) => a.date.localeCompare(b.date) || (createdAt(a.page) ?? 0) - (createdAt(b.page) ?? 0) || a.attempt - b.attempt || a.page.localeCompare(b.page));
}

type Evidence = {
  unit: string; page: string; seat: string; yes: number; started: boolean;
  outcome: string | null; problem: string | null; branch: string | null; changed?: number;
};
type Claim = { state: string; problem?: string };
export type UnitState = {
  unit: string; page: string | null; state: 'posted' | 'held' | 'interrupted' | 'handed back' | 'unknown';
  outcome: string | null; problem: string | null; reason?: string; guidance?: string;
  superseded?: boolean; branch?: string | null; changed?: number;
};

function evidence(workspace: string, hub: string, attempt: AttemptPage, owner: string): Evidence | null {
  const page = attempt.page;
  const result: Evidence = { page, unit: attempt.id, seat: owner, started: false, yes: NaN, branch: null, outcome: null, problem: null };
  try {
    const file = path.join(workspace, 'collection', 'projects', hub, page + '.md');
    const stat = fs.lstatSync(file);
    if (!stat.isFile()) throw new Error('it is not a regular file');
    const text = new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(file));
    const lines = text.split(/\r?\n/);
    const mask = fencedLineMask(lines);
    const visible = lines.filter((_, i) => !mask[i]).join('\n');
    const run = visible.split(/^##[ \t]+Run[ \t]*$/m)[1]?.split(/^#{1,2} /m)[0];
    const handback = visible.split(/^##[ \t]+Handback[ \t]*$/m)[1]?.split(/^#{1,2} /m)[0];
    if (run === undefined && handback === undefined) return null;
    result.changed = stat.mtimeMs;
    result.branch = /\bbranch:?\s+`([^`]+)`/i.exec(text)?.[1] ?? null;
    if (run !== undefined) {
      result.started = true;
      result.seat = /^- Seat: \x60([a-z0-9_-]+)\x60/m.exec(run)?.[1] ?? owner;
      const stamp = /^- Yes: .*, (\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d))\.?[ \t]*$/m.exec(run)?.[1];
      if (stamp) {
        // Date.parse rolls February 30 into March. Validate the local date before applying the offset.
        const day = stamp.slice(0, 10);
        const midnight = new Date(day);
        if (Number.isFinite(midnight.getTime()) && midnight.toISOString().startsWith(day)) result.yes = Date.parse(stamp);
      }
    }
    if (handback !== undefined) {
      const read = handbackOutcome(text);
      if (read !== null && 'outcome' in read) result.outcome = read.outcome;
      else result.problem = `projects/${hub}/${page} has ${read?.problem === 'empty' ? 'an empty' : 'a malformed'} Handback`;
    }
  } catch (error) {
    const reason = String((error as Error).message ?? error).split(/\r?\n/)[0]!.replace(/[\x00-\x1f\x7f-\x9f]/g, '');
    result.problem = `projects/${hub}/${page} is unreadable: ${reason}`;
  }
  return result;
}

function classifyAttempt(page: Evidence, seatState: Claim, newerAttempts: Evidence[], boot: () => number | null): UnitState {
  const { unit, outcome, problem, branch, changed } = page;
  const base = { unit, page: page.page, outcome, problem, branch, changed };
  if (outcome) return { ...base, state: 'handed back' };
  if (problem) return { ...base, state: 'unknown' };
  // A LATER YES ON THIS SEAT, on this Kickoff or another, REPLACED THIS ATTEMPT (kickoffs/s287-r2 row 2): the later one
  // carries the seat's state, so this one says nothing of an interruption or a restart, and is no unfinished work.
  if (newerAttempts.some(other => other.started && other.seat === page.seat && other.yes > page.yes)) {
    return { ...base, state: 'interrupted', superseded: true, reason: 'replaced by a later attempt on this seat' };
  }
  if (seatState.state !== 'held' && seatState.state !== 'free') {
    return { ...base, state: 'unknown', problem: seatState.problem ?? 'the seat is orphaned',
      reason: 'Check whether the earlier terminal is still open.' };
  }
  if (seatState.state === 'held') return { ...base, state: 'held', reason: 'may be running' };
  const at = boot();
  const cause = at !== null && page.yes < at ? ' by the restart at ' + new Date(at).toISOString()
    : at !== null && bootPlatform() === 'linux' && page.yes > at && changed !== undefined && changed < at ? ' after a restart' : '';
  return { ...base, state: 'interrupted', superseded: false, reason: 'interrupted' + cause };
}

/** Work a person still has to settle: not handed back, not only posted, and not replaced by a later attempt. */
export function unfinished(row: UnitState): boolean {
  return row.state !== 'handed back' && row.state !== 'posted' && !row.superseded;
}

export function attemptWords(row: UnitState, hub: string): string {
  const problem = row.problem ? 'state unknown, because ' + row.problem + '.' : '';
  const words = problem || (row.state === 'held' ? 'held, may be running' : row.reason);
  return [words, problem && row.reason, !row.problem?.includes('projects/' + hub + '/' + row.page) && '(projects/' + hub + '/' + row.page + ')', row.guidance].filter(Boolean).join(' ');
}

/** Keep superseded interruptions in the details. Unresolved work still precedes the queue. */
export function primaryAttempt(states: UnitState[], pending?: UnitState): UnitState | undefined {
  return states.findLast(row => unfinished(row) && !row.superseded) ?? pending
    ?? states.findLast(row => !row.superseded);
}

export function unitState(states: UnitState[], unit: string): UnitState {
  const matching = states.filter(row => row.unit.toLowerCase() === unit.toLowerCase());
  // AN ATTEMPT A LATER YES REPLACED IS NO STATE OF ITS UNIT (kickoffs/s287-r2 row 2): with only such attempts, the pending
  // pointer reads as posted, never interrupted.
  return primaryAttempt(matching) ?? { unit, state: 'posted', page: null, outcome: null, problem: null };
}

/** One command, one snapshot per Hub, shared by Needs you and Builders. */
export type AttemptReader = (hub: string, owner: string, names: string[], next: string[]) => UnitState[];
export function attemptReader(workspace: string): AttemptReader {
  const cache = new Map<string, UnitState[]>();
  const claims = new Map<string, Claim>();
  const claim = (seat: string): Claim => {
    if (!claims.has(seat)) {
      try {
        if (!seat) throw new Error('the builder seat is unknown');
        claims.set(seat, { state: getSeatClaimState(path.join(workspace, '.claude'), seat).state });
      } catch (error) {
        claims.set(seat, { state: 'unknown', problem: (error as Error).message.split(/\r?\n/)[0]!.split('Remove it only')[0]!.trim() });
      }
    }
    return claims.get(seat)!;
  };
  let time: number | null | undefined;
  const boot = () => {
    if (time === undefined) time = bootPlatform() === 'linux' ? linuxBootTimeMs() : bootPlatform() === 'win32' ? readWindowsBoot()?.startMs ?? null : null;
    return time;
  };
  const created = pageCreationTimes(workspace);
  return (hub, owner, names, next) => {
    if (cache.has(hub)) return cache.get(hub)!;
    const pages = attemptPages(names, page => created(hub, page)).map(a => evidence(workspace, hub, a, owner)).filter(p => p !== null);
    const states = pages.map(p => classifyAttempt(p, p.outcome || p.problem ? { state: 'unknown' } : claim(p.seat), pages, boot));
    const candidates = states.filter(row => unfinished(row) && !row.superseded);
    const only = candidates[0];
    if (only?.state === 'interrupted' && candidates.length === 1 && pages[states.indexOf(only)]!.seat === owner) {
      const verdict = openVerdict(next, hub, only.unit);
      const command = verdict.ok ? 'Run ' + verdict.first : !verdict.pending.length ? 'restart ' + only.unit : null;
      if (command) only.guidance = 'Confirm the earlier terminal is closed. In a fresh builder session say ' + command +
        ". Use a new gate, Eric's new yes and a new attempt naming this predecessor. Continue the existing branch from git log and the predecessor page.";
    }
    cache.set(hub, states);
    return states;
  };
}
