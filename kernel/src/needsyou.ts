/**
 * WHAT WAITS ON ERIC (kickoffs/s161 rows 4 to 6; plan vault-agent-contract acceptance criterion 5 and step 5; the
 * contract projects/deskpost-desk/notes/2026-10-24-needs-you-page-contract, which fixes the page's path, form, sections,
 * wording and when it is written).
 *
 * `deskpost needs-you [--json]` lists the contract's five sections, in its order and wording, from the Library's own
 * files: Kickoffs ready to start, letters waiting, items on a Hub addressed to Eric, saves that stopped on him, and
 * Reports to triage. It opens nothing, holds no seat and writes nothing, and it needs no vault connection.
 * `--write` renders the contract's page and writes it through the kernel writer to `Librarian/needs-you.md`.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { validateCheckpoint } from './checkpointverb.ts';
import { openCollection } from './collection.ts';
import { captureBookRows } from './desk.ts';
import { handbackOutcome } from './kickoff.ts';
import { canonicalPayload, parseEnvelope } from './kickoffenvelope.ts';
import { postboxCache, readOutbox, type OutboxEntry } from './postbox.ts';
import { sha256OfText } from './sha.ts';
import { readSeatMetadata } from './seatmeta.ts';
import { readSeatIdentityView, incarnationOf } from './seatincarnation.ts';
import { readRegistryRows, registryFilePath } from './seatregistry.ts';
import { shelfNotes } from './shelfnote.ts';
import { readVaultConnection } from './vault.ts';
import { writeVaultPage, type VaultWrite } from './vaultwrite.ts';
import { readMarker, requireWorkspace } from './workspace.ts';
import { readUtf8, shelfCatalogPath, shelfCatalogSections } from './shelfbook.ts';

export interface NeedsYouSection { key: string; heading: string; items: { seat: string | null; text: string }[] }
/** `seatGaps`: saves and close-outs that stopped on a seat's own gap; for the reader to see, never one of Eric's items. */
export type SeatGap = { seat: string; text: string; kind: 'save' | 'closeout'; gap: string };
export interface NeedsYou { sections: NeedsYouSection[]; problems: string[]; seatGaps?: SeatGap[] }

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** `h:mm AM` in local time. */
function clock(date: Date): string {
  const hours = date.getHours() % 12 || 12;
  return `${hours}:${String(date.getMinutes()).padStart(2, '0')} ${date.getHours() < 12 ? 'AM' : 'PM'}`;
}

/** `October 24, 2026, 2:20 PM` in local time, or the text as written when it is no instant. */
export function dateAndTime(text: string): string {
  const date = new Date(text);
  if (!text || Number.isNaN(date.getTime())) return text || 'an unknown time';
  return `${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}, ${clock(date)}`;
}

/** The older of two `captured` instants, by the instant; one that is no instant loses to one that is. */
function older(a: string, b: string): string {
  const [x, y] = [Date.parse(a), Date.parse(b)];
  if (!Number.isFinite(x)) return Number.isFinite(y) ? b : a || b;
  return Number.isFinite(y) && y < x ? b : a;
}

/** The `## <heading>` section's lines of a page, up to the next `#` or `##` heading; empty when there is none. */
function sectionLines(text: string, heading: string): string[] {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/);
  const start = lines.findIndex((line) => line.trimEnd() === `## ${heading}`);
  if (start < 0) return [];
  const end = lines.findIndex((line, index) => index > start && /^#{1,2} /.test(line));
  return lines.slice(start + 1, end < 0 ? lines.length : end);
}

/** Each top-level list item of a section, its wrapped lines joined: the item, not the line. */
function items(lines: string[]): string[] {
  const found: string[] = [];
  for (const line of lines) {
    if (/^- /.test(line)) found.push(line.trim());
    else if (found.length && /^\s+\S/.test(line) && !/^\s+- /.test(line)) found[found.length - 1] += ' ' + line.trim();
    else if (!/^\s/.test(line)) found.push('');
  }
  return found.filter(Boolean);
}

/** The seat as the page names it: `<nickname> (<seat>)` when it has a nickname, else its name. */
function seatLabel(seat: string, nicknames: Map<string, string | null>): string {
  const nickname = nicknames.get(seat);
  return nickname ? `${nickname} (${seat})` : seat;
}

// --- a unit's attempt pages and its state: the one reading needs-you and the dashboard both call (kickoffs/s250) ----

/** A Hub's attempt page, `notes/<date>-<unit>-a<n>`. */
export type AttemptPage = { page: string; id: string; date: string; attempt: number };
/** What a unit's attempt pages say: no page yet, a page with no Outcome, a Handback with one, or a page not read. */
export type UnitState = { unit: string; state: 'posted' | 'running' | 'handed back' | 'unknown'; page: string | null; outcome: string | null; problem: string | null };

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

/** One attempt page's state: running with no Handback Outcome, handed back with one, unknown (naming the page) when unread. */
export function attemptState(workspace: string, hub: string, attempt: AttemptPage): UnitState {
  const { id: unit, page } = attempt;
  try {
    // A link is never followed out of the Hub, and a folder is no page: either is a page that cannot be read.
    const file = path.join(workspace, 'collection', 'projects', hub, page + '.md');
    if (!fs.lstatSync(file).isFile()) throw new Error('it is not a regular file');
    const outcome = handbackOutcome(fs.readFileSync(file, 'utf8'));
    return { unit, state: outcome === null ? 'running' : 'handed back', page, outcome, problem: null };
  } catch (error) {
    const reason = String((error as Error).message ?? error).split(/\r?\n/)[0]!.replace(/[\x00-\x1f\x7f-\x9f]/g, '');
    return { unit, state: 'unknown', page, outcome: null, problem: `projects/${hub}/${page} is unreadable: ${reason}` };
  }
}

/** Reads an attempt page of a Hub once, and gives that reading again to every later ask in the same command. */
export type AttemptReader = (hub: string, attempt: AttemptPage) => UnitState;
export function attemptReader(workspace: string): AttemptReader {
  const read = new Map<string, UnitState>();
  return (hub, attempt) => {
    const key = `${hub}/${attempt.page}`;
    if (!read.has(key)) read.set(key, attemptState(workspace, hub, attempt));
    return read.get(key)!;
  };
}

/**
 * A unit's state from its newest attempt page (`attemptPages` order, its id matched without case); posted when it has none.
 * `read` lets a caller that has already read a page give that reading again, so one command reads each page once.
 */
export function unitState(attempts: AttemptPage[], unit: string, read: (attempt: AttemptPage) => UnitState): UnitState {
  const newest = attempts.findLast(attempt => attempt.id.toLowerCase() === unit.toLowerCase());
  return newest === undefined ? { unit, state: 'posted', page: null, outcome: null, problem: null } : read(newest);
}

/** Whether a note name is an attempt page of `unit` (its id matched without case). */
function isAttemptOf(name: string, unit: string): boolean {
  return ATTEMPT_PAGE.exec(name)?.[2]!.toLowerCase() === unit.toLowerCase();
}

// --- a Kickoff sent to another office (kickoffs/s269) ---------------------------------------------------------------

/** A posted Kickoff that `kickoff send` delivered to another office, whose run there this Library cannot see. */
export type SentKickoff = { office: string; library_id: string; delivery_id: string; sent_utc: string | null; run_state_here: 'unknown' };
/**
 * A unit's sent record, by the Hub, its owning seat and the unit; null when none matches. Throws, naming what was not read,
 * when the outbox cannot be listed or the Kickoff page cannot be read.
 */
export type SentReader = (hub: string, seat: string, unit: string) => SentKickoff | null;

/**
 * WHERE A KICKOFF WAS SENT (kickoffs/s269): the sender's Postbox outbox (`readOutbox`), listed once per command. A record
 * counts only when its state is `sent` (a queued or refused copy is not sent), its envelope names the unit, its sender
 * is the Hub's seat, and its hash is the Kickoff page's as `kickoff send` measures it now (a page revised since was not
 * sent). The office is the record's `recipient_library_card`, else its Library id. A Kickoff page that is not there
 * matches nothing; one that cannot be read throws.
 */
export function sentKickoffReader(workspace: string): SentReader {
  let sent: { seat: string; id: string; sha256: string; entry: OutboxEntry }[] | null = null;
  return (hub, seat, unit) => {
    let entries: OutboxEntry[];
    try { entries = sent === null ? readOutbox(workspace) : []; }
    catch (error) { throw new Error(`the Postbox outbox cannot be read: ${String((error as Error).message).split(/\r?\n/)[0]}`); }
    sent ??= entries.flatMap(entry => {
      if (entry.state !== 'sent' || entry.book === 'reports') return [];
      try {
        const envelope = parseEnvelope(entry.body);
        return [{ seat: String(entry.metadata?.['from_seat'] ?? ''), id: envelope.id, sha256: envelope.sha256, entry }];
      } catch { return []; }
    });
    const id = unit.toLowerCase();
    const mine = sent.filter(row => row.seat === seat && row.id === id);
    if (!mine.length) return null;
    let page: string;
    try { page = fs.readFileSync(path.join(workspace, 'collection', 'projects', hub, 'kickoffs', `${id}.md`), 'utf8'); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw new Error(`projects/${hub}/kickoffs/${id} cannot be read: ${String((error as Error).message).split(/\r?\n/)[0]}`);
    }
    const hash = sha256OfText(canonicalPayload(page, id));
    const newest = mine.filter(row => row.sha256 === hash).map(row => row.entry)
      .sort((a, b) => String(a.sent_utc ?? '').localeCompare(String(b.sent_utc ?? ''))).at(-1);
    return newest === undefined ? null : sentRecord(newest);
  };
}

const cleanText = (text: unknown) => String(text ?? '').replace(/[\x00-\x1f\x7f-\x9f]/g, '').trim();
const firstLine = (error: unknown) => String((error as Error).message ?? error).split(/\r?\n/)[0]!.replace(/[\x00-\x1f\x7f-\x9f]/g, '');

/** The sent record every reader gives: the office by its card, else its Library id. */
function sentRecord(entry: OutboxEntry): SentKickoff {
  const library_id = cleanText(entry.recipient_library_id);
  return { office: cleanText(entry.recipient_library_card) || library_id || 'another Library', library_id, delivery_id: entry.delivery_id,
    sent_utc: entry.sent_utc, run_state_here: 'unknown' };
}

/** A Kickoff this Library sent to another office that no Run pointer here names (kickoffs/s269-r2-r2). */
export type SentElsewhere = { hub: string; seat: string; for_seat: string; unit: string; sent: SentKickoff };

/**
 * THE SENDER'S OWN SENDS (kickoffs/s269-r2-r2): `kickoff send` keeps the Kickoff on the sender's Hub and writes no Run
 * pointer (only `kickoff receive`, in the receiving office, writes one), so the pointer route above never sees it. A
 * `sent` Kickoff record of the outbox counts here when its sender's registered Hub (one of `hubs`) holds the page as
 * sent (the hash rule of `sentKickoffReader`, the newest such send), that Hub's `## Next` has no Run pointer for it (the
 * pointer route reads those), and no handback letter from the seat and Library it went to, addressed to its sender, has
 * arrived (the letters Book's notes and its reviewed folders): one headed `<unit> handback:`, or headed `<unit> handback`
 * with a `Ran: kickoffs/<unit>` line (kickoffs/s269-r3). What could not be read is named in `problems`, never taken as
 * nothing sent.
 */
export function sentElsewhere(workspace: string, hubs: readonly string[]): { sends: SentElsewhere[]; problems: string[] } {
  const problems: string[] = [];
  let entries: OutboxEntry[];
  try { entries = readOutbox(workspace); }
  catch (error) { return { sends: [], problems: [`the Postbox outbox cannot be read: ${firstLine(error)}`] }; }
  const records = entries.flatMap(entry => {
    if (entry.state !== 'sent' || entry.book === 'reports') return [];
    try {
      const envelope = parseEnvelope(entry.body);
      return [{ seat: String(entry.metadata?.['from_seat'] ?? ''), id: envelope.id, sha256: envelope.sha256, entry }];
    } catch { return []; }
  });
  if (!records.length) return { sends: [], problems };
  let rows: Record<string, unknown>[];
  try { rows = readRegistryRows(registryFilePath(path.join(workspace, '.claude'))); }
  catch (error) { return { sends: [], problems: [`the seat registry: ${firstLine(error)}`] }; }
  let handbacks: { title: string; fullPath: string; fromSeat: string | null; forSeat: string | null; fromLibraryId: string | null }[] | null = null;
  const handedBack = (unit: string, sender: string, seat: string, library: string): boolean => {
    if (handbacks === null) {
      try {
        handbacks = captureBookRows(workspace).filter(book => book.slug === 'letters').flatMap(book => {
          const reviewed = path.join(path.dirname(book.notesPath), 'reviewed');
          const folders = fs.existsSync(reviewed) ? [reviewed, ...fs.readdirSync(reviewed, { recursive: true, encoding: 'utf8' })
            .map(name => path.join(reviewed, name)).filter(folder => fs.statSync(folder).isDirectory())] : [];
          return [book.notesPath, ...folders].flatMap(notesPath => shelfNotes({ ...book, notesPath }));
        });
      } catch (error) {
        problems.push(`the letters Book cannot be read, so a handback letter for a sent Kickoff may be missed: ${firstLine(error)}`);
        handbacks = [];
      }
    }
    const escaped = unit.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const colon = new RegExp(`^${escaped} handback:`, 'i');
    // kickoffs/s269-r3: a workshop builder heads its letter `# <unit> handback`, with no colon. That bare heading counts
    // only beside the loop's `Ran: kickoffs/<unit> r<N>, sha256 ...` line, so no other letter about the unit ends it.
    const bare = new RegExp(`^${escaped} handback$`, 'i');
    const ran = new RegExp(`^Ran:[ \\t]*kickoffs/${escaped}(?=[\\s,;]|$)`, 'im');
    const ranLine = (file: string): boolean => {
      try { return ran.test(fs.readFileSync(file, 'utf8')); }
      catch (error) {
        problems.push(`a handback letter for a sent Kickoff cannot be read, so it may be missed: ${firstLine(error)}`);
        return false;
      }
    };
    // From the seat it went to, in the Library it went to (a seat of the same name in another office is not it), and
    // addressed to the seat that sent it (a copy for another seat is not the handback).
    return handbacks.some(note => note.fromSeat === seat && (note.fromLibraryId ?? '').toLowerCase() === library && note.forSeat === sender
      && (colon.test(note.title) || (bare.test(note.title) && ranLine(note.fullPath))));
  };
  const sends: SentElsewhere[] = [];
  for (const key of [...new Set(records.map(row => `${row.seat}\n${row.id}`))]) {
    const [seat, id] = key.split('\n') as [string, string];
    const hub = String(rows.find(row => String(row['seat'] ?? '') === seat)?.['project'] ?? '');
    if (!hub || !hubs.includes(hub)) continue;
    const folder = path.join(workspace, 'collection', 'projects', hub);
    let page: string, root: string;
    try { page = fs.readFileSync(path.join(folder, 'kickoffs', `${id}.md`), 'utf8'); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') problems.push(`projects/${hub}/kickoffs/${id} cannot be read: ${firstLine(error)}`);
      continue;
    }
    const hash = sha256OfText(canonicalPayload(page, id));
    const newest = records.filter(row => row.seat === seat && row.id === id && row.sha256 === hash).map(row => row.entry)
      .sort((a, b) => String(a.sent_utc ?? '').localeCompare(String(b.sent_utc ?? ''))).at(-1);
    if (newest === undefined) continue;
    try { root = fs.readFileSync(path.join(folder, '_project.md'), 'utf8'); }
    catch (error) { problems.push(`projects/${hub}/_project cannot be read, so ${id}'s Run pointer was not looked for: ${firstLine(error)}`); continue; }
    const pointer = new RegExp(`^- \\[[ xX]\\] Run ${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}:`, 'i');
    if (items(sectionLines(root, 'Next')).some(item => pointer.test(item))) continue;
    const forSeat = cleanText(newest.for_seat);
    if (handedBack(id, seat, forSeat, cleanText(newest.recipient_library_id).toLowerCase())) continue;
    sends.push({ hub, seat, for_seat: forSeat || 'a seat', unit: id, sent: sentRecord(newest) });
  }
  return { sends, problems };
}

/** The words every reader gives a sent Kickoff: where it went, and that its run there is not seen here. */
export function sentWords(sent: SentKickoff): string {
  return `sent to ${sent.office}; its run state there is unknown here`;
}

/**
 * The Reports line's last sentence: who triages them, as this Library's Postbox cache records it (`triagePrepare`'s
 * reading). A cache that cannot be read is said in the sentence and is no problem of the reading: the base read no cache,
 * so a damaged Postbox must not stop the page or blank the dashboard's count.
 */
function reportsSorter(workspace: string, label: (seat: string) => string): string {
  let state: Record<string, unknown> | null;
  try {
    // shortcut: postboxCache also lists the outbox, so a damaged outbox hides a readable state; upgrade when postbox.ts
    // exports a reader of the state alone.
    state = postboxCache(workspace).state;
  } catch (error) {
    return `Who triages them could not be read (the Postbox: ${String((error as Error).message).split(/\r?\n/)[0]}).`;
  }
  if (state === null) {
    if (!fs.existsSync(path.join(workspace, 'internal', 'postbox', 'state.json'))) return 'No seat is assigned to triage them.';
    return 'Who triages them could not be read (internal/postbox/state.json): deskpost postbox status names the fault.';
  }
  const pin = state['reports_triager'] as { library_id?: string; seat?: string } | null | undefined;
  if (state['reports_triager_conflict']) return 'No seat is assigned to triage them: two Libraries claim them, so the assignment is in conflict.';
  if (!pin || typeof pin !== 'object') return 'No seat is assigned to triage them.';
  if (pin.library_id === state['library_id']) return pin.seat ? `${label(pin.seat)} triages them.` : 'No seat is assigned to triage them.';
  const entries = state['entries_seen'] as { library_id?: string; library_card?: string }[] | undefined;
  const card = (Array.isArray(entries) ? entries.find(entry => entry?.library_id === pin.library_id)?.library_card : null) || pin.library_id || 'another Library';
  return pin.seat ? `${pin.seat} in the Library ${card} triages them.` : `The Library ${card} triages them.`;
}

/** The five sections, from the Library's files only. A reader that cannot read a part names it in `problems`. */
export function readNeedsYou(workspace: string, read: AttemptReader = attemptReader(workspace), sent: SentReader = sentKickoffReader(workspace)): NeedsYou {
  const stateDirectory = path.join(workspace, '.claude');
  const problems: string[] = [];
  let rows: Record<string, unknown>[] = [];
  try { rows = readRegistryRows(registryFilePath(stateDirectory)); } catch (error) { problems.push(`the seat registry: ${(error as Error).message}`); }
  const nicknames = new Map<string, string | null>();
  try { for (const [seat, meta] of readSeatMetadata(stateDirectory).seats) nicknames.set(seat, meta.nickname); } catch { /* no nicknames */ }
  const label = (seat: string) => seatLabel(seat, nicknames);
  const hubSeat = (hub: string): string => {
    const owner = rows.find((row) => String(row['project'] ?? '') === hub);
    return owner ? label(String(owner['seat'])) : `projects/${hub}`;
  };

  // 1 and 3: the active Hubs' `## Next` and `## Now`.
  const kickoffs: NeedsYouSection['items'] = [];
  const answers: NeedsYouSection['items'] = [];
  let hubs: string[] = [];
  try {
    const marker = readMarker(workspace);
    if (marker !== null && String(marker['backend'] ?? '') === 'local') hubs = openCollection(workspace).projectSlugs('active');
  } catch (error) {
    problems.push(`the Active Project Catalog: ${(error as Error).message}`);
  }
  for (const hub of [...hubs].sort()) {
    let text: string;
    try {
      text = fs.readFileSync(path.join(workspace, 'collection', 'projects', hub, '_project.md'), 'utf8');
    } catch (error) {
      problems.push(`projects/${hub}/_project: ${(error as Error).message}`);
      continue;
    }
    const next = items(sectionLines(text, 'Next'));
    // THE FIRST POINTER IS THE ONE TO START (PLAN-hub-redesign.md A1-04; kickoffs/s213 row 5): a dev Hub queues up to
    // three, run in page order, so only the first waits on a start and a yes; the rest are one counted line.
    const runs = next.map((item) => /^- \[ \] Run ([A-Za-z0-9][A-Za-z0-9-]*):/.exec(item)?.[1]).filter((id): id is string => id !== undefined);
    // A STARTED UNIT IS NOT WAITING TO START (kickoffs/s250): a builder writes its attempt page before it ticks the
    // pointer, and a pointer can stay open for a whole run, so the first pointer's unit is read from its attempt pages.
    if (runs.length > 0) {
      const unit = runs[0]!;
      let found: UnitState;
      try {
        // Only this unit's pages are ranked, and the journal folder is listed after them, only when two share a date.
        const createdAt = pageCreationTimes(workspace);
        const names = hubNotesNames(workspace, hub).map(entry => entry.name).filter(name => isAttemptOf(name, unit));
        found = unitState(attemptPages(names, (page) => createdAt(hub, page)), unit, (attempt) => read(hub, attempt));
      } catch (error) {
        found = { unit, state: 'unknown', page: 'notes', outcome: null, problem: `projects/${hub}/notes is unreadable: ${String((error as Error).message).split(/\r?\n/)[0]}` };
      }
      // A KICKOFF SENT TO ANOTHER OFFICE IS NOT WAITING HERE (kickoffs/s269): with no attempt page on this Hub, the
      // sender's outbox says where it went; its run there is not read, so its state is said to be unknown here.
      let posted = 'waiting for you to start the seat and say yes.';
      const owner = rows.find((row) => String(row['project'] ?? '') === hub);
      if (found.state === 'posted' && owner) {
        try {
          const went = sent(hub, String(owner['seat']), unit);
          if (went !== null) posted = `${sentWords(went)}.`;
        } catch (error) {
          posted = `waiting for you to start the seat and say yes, unless it was sent to another office; its delivery state is unknown here, because ${String((error as Error).message).split(/\r?\n/)[0]!.replace(/[\x00-\x1f\x7f-\x9f]/g, '')}.`;
        }
      }
      const said = found.state === 'posted' ? posted
        : found.state === 'running' ? `running now (its attempt page projects/${hub}/${found.page}); there is nothing to start.`
        : found.state === 'handed back' ? `handed back (Outcome: ${found.outcome}); its handback waits for its orchestrator, not for a start.`
        : `state unknown, because ${found.problem}.`;
      // The item names what was not read, so it is no problem of the reading: the page is written with it, never with
      // an older start line left in place.
      kickoffs.push({ seat: hubSeat(hub), text: `${hubSeat(hub)}: ${unit}, ${said}` });
    }
    if (runs.length > 1) kickoffs.push({ seat: hubSeat(hub), text: `${hubSeat(hub)}: ${runs.length - 1} more queued` });
    for (const item of [...items(sectionLines(text, 'Now')), ...next]) {
      const open = /^- \[ \] (?:\*\*)?(Eric:.*)$/.exec(item);
      if (!open) continue;
      const plain = open[1]!.replace(/\*\*/g, '');
      const stop = /\.(\s|$)/.exec(plain);
      const said = (stop ? plain.substring(0, stop.index + 1) : plain).trim();
      answers.push({ seat: hubSeat(hub), text: `${hubSeat(hub)}: ${said.length > 200 ? said.substring(0, 199).trimEnd() + '…' : said}` });
    }
  }
  // A KICKOFF SENT FROM HERE WITH NO RUN POINTER HERE (kickoffs/s269-r2-r2): where it went, and that its run is unknown here.
  // What was not read is an item, as the pointer route words it, never a problem: a damaged Postbox must not blank the
  // dashboard's count (`reportsSorter`; self-test section 477).
  const away = sentElsewhere(workspace, hubs);
  for (const problem of away.problems) kickoffs.push({ seat: null, text: `Kickoffs sent from here to another office may be missing, because ${problem}.` });
  for (const send of away.sends) {
    kickoffs.push({ seat: hubSeat(send.hub), text: `${hubSeat(send.hub)}: ${send.unit} for ${send.for_seat}, ${sentWords(send.sent)}.` });
  }

  // 2 and 5: the capture Books' pending notes.
  const letters = new Map<string, { count: number; oldest: string }>();
  let reports = { count: 0, oldest: '' };
  try {
    const view = readSeatIdentityView(stateDirectory);
    // AN UNREADABLE CAPTURE BOOK IS A PROBLEM, NEVER "NO NOTES" (kickoffs/s168 row 5; the s167 second reader's finding 8):
    // `captureBookRows` leaves out a catalogued Book with no folder, and `shelfNotes` answers [] for a `notes` path that
    // is not a folder.
    const books = captureBookRows(workspace);
    const catalogFile = shelfCatalogPath(workspace);
    if (!fs.existsSync(catalogFile)) problems.push('shelf/_catalog.md: missing, so the capture Books cannot be listed');
    for (const section of fs.existsSync(catalogFile) ? shelfCatalogSections(readUtf8(catalogFile)) : []) {
      if (!/^[ \t]*-[ \t]+\*\*Kind:\*\*[ \t]+capture[ \t]*$/m.test(section.body)) continue;
      const slug = /^[ \t]*-[ \t]+\*\*Path:\*\*[ \t]+shelf\/([a-z0-9][a-z0-9-]*)[ \t]*$/m.exec(section.body)?.[1];
      if (slug !== undefined && !books.some((book) => book.slug === slug)) problems.push(`shelf/${slug}: the Shelf catalog lists it as a capture Book, and its folder is missing`);
    }
    for (const book of books) {
      const notFolder = [path.dirname(book.notesPath), book.notesPath].find(file => fs.existsSync(file) && !fs.statSync(file).isDirectory());
      if (notFolder !== undefined) {
        problems.push(`${path.relative(workspace, notFolder).replace(/\\/g, '/')}: not a folder`);
        continue;
      }
      if (fs.existsSync(book.notesPath)) {
        try {
          fs.readdirSync(book.notesPath);
        } catch (error) {
          problems.push(`${path.relative(workspace, book.notesPath).replace(/\\/g, '/')}: ${(error as Error).message}`);
          continue;
        }
      }
      for (const note of shelfNotes(book)) {
        if (note.review === 'done') continue;
        const captured = note.captured === 'unknown' ? '' : note.captured;
        if (book.slug === 'reports') reports = { count: reports.count + 1, oldest: older(reports.oldest, captured) };
        if (book.takesLetters !== true || !note.forSeat || note.malformed.includes('for_seat') || note.malformed.includes('for_seat_id')) continue;
        const found = incarnationOf(view, note.forSeat, note.forSeatId, 'letters');
        if (found.outcome !== 'live' || !found.current_name) continue;
        const seat = found.current_name;
        const was = letters.get(seat);
        letters.set(seat, { count: (was?.count ?? 0) + 1, oldest: was ? older(was.oldest, captured) : captured });
      }
    }
  } catch (error) {
    problems.push(`the capture Books: ${(error as Error).message}`);
  }

  // 4: each seat's most recent checkpoint record, when its save or close-out waits; a gap goes to `seatGaps` instead.
  const stopped: NeedsYouSection['items'] = [];
  const seatGaps: SeatGap[] = [];
  for (const row of [...rows].sort((a, b) => String(a['seat']).localeCompare(String(b['seat'])))) {
    const seat = String(row['seat'] ?? '');
    const seatId = String(row['seat_id'] ?? '');
    if (!/^[a-f0-9]{32}$/.test(seatId)) continue;
    const folder = path.join(workspace, 'internal', 'checkpoints', seatId);
    let newest: { file: string; at: number } | null = null;
    try {
      for (const component of [path.join(workspace, 'internal'), path.join(workspace, 'internal', 'checkpoints'), folder]) {
        if (fs.lstatSync(component).isSymbolicLink()) throw Error('a link');
      }
      for (const name of fs.readdirSync(folder)) {
        if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}\.json$/.test(name)) continue;
        const stat = fs.lstatSync(path.join(folder, name));
        if (stat.isFile() && (newest === null || stat.mtimeMs > newest.at)) newest = { file: name, at: stat.mtimeMs };
      }
    } catch (error) {
      // A seat with no checkpoint folder has saved nothing yet; any other failure is a read that did not happen.
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') problems.push(`${seat}'s checkpoint folder internal/checkpoints/${seatId}: ${(error as Error).message}`);
      continue;
    }
    if (newest === null) continue;
    try {
      const state = validateCheckpoint(JSON.parse(fs.readFileSync(path.join(folder, newest.file), 'utf8')), seatId, newest.file.replace(/\.json$/, ''));
      // A CHECK THAT STOPPED ON A GAP IS THE SEAT'S, NEVER ERIC'S (kickoffs/s263 row 1, the third case): missing or
      // ambiguous evidence stops a save or close-out at `gaps`. Its gap is reported apart from the sections, so it is no
      // item and no count of his; any waits beside it come from a check that did not finish, so none is listed as his.
      const checks = [{ kind: 'save' as const, state: state.saveState, gaps: state.saveGaps, waits: state.saveWaits },
        { kind: 'closeout' as const, state: state.closeout, gaps: state.gaps, waits: state.waits }];
      for (const check of checks) {
        if (check.state === 'waits') for (const line of check.waits) stopped.push({ seat: label(seat), text: `${label(seat)}: ${line}` });
        if (check.state === 'gaps' && check.gaps.length) {
          const gap = check.gaps.join(' ');
          seatGaps.push({ seat: label(seat), text: `${label(seat)}: its ${check.kind} stopped on a gap: ${gap}`, kind: check.kind, gap });
        }
      }
    } catch (error) {
      problems.push(`${seat}'s checkpoint record ${newest.file}: ${(error as Error).message}`);
    }
  }

  // WHO TRIAGES THEM IS READ, NEVER WRITTEN IN (kickoffs/s250): the seat this Library's Postbox assigns, or why none is.
  const sorter = reports.count ? reportsSorter(workspace, label) : '';

  const sections: NeedsYouSection[] = [
    { key: 'kickoffs', heading: 'Kickoffs ready to start', items: kickoffs },
    {
      key: 'letters', heading: 'Letters waiting',
      items: [...letters].sort(([a], [b]) => a.localeCompare(b)).map(([seat, { count, oldest }]) => ({
        seat: label(seat), text: `${label(seat)}: ${count} ${count === 1 ? 'letter' : 'letters'}, the oldest from ${dateAndTime(oldest)}.`,
      })),
    },
    { key: 'answers', heading: 'Waiting on your answer', items: answers },
    { key: 'stopped', heading: 'Stopped saves', items: stopped },
    { key: 'reports', heading: 'Reports to triage', items: reports.count ? [{ seat: null, text: `${reports.count} pending, the oldest from ${dateAndTime(reports.oldest)}. ${sorter}` }] : [] },
  ];
  return { sections, problems, seatGaps };
}

/** The sections for a person, as the page lists them, or the contract's one line when none has anything. */
export function needsYouText(needs: NeedsYou): string {
  const filled = needs.sections.filter((section) => section.items.length);
  const lines = filled.length ? filled.flatMap((section) => [`## ${section.heading}`, ...section.items.map((item) => `- ${item.text}`), '']) : ['Nothing needs you right now.', ''];
  const gaps = needs.seatGaps?.length ? ['## Stopped on a gap the seat fixes (nothing for you to do)', ...needs.seatGaps.map((item) => `- ${item.text}`), ''] : [];
  return [...lines, ...gaps, ...needs.problems.map((problem) => `Not read: ${problem}`)].join('\n').trimEnd();
}

/** `2026-10-24T14:20:05-07:00`: the local time with its offset. */
function localIso(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  const offset = -date.getTimezoneOffset();
  const sign = offset < 0 ? '-' : '+';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}` +
    `${sign}${pad(Math.floor(Math.abs(offset) / 60))}:${pad(Math.abs(offset) % 60)}`;
}

export const NEEDS_YOU_PAGE = 'needs-you.md';

/** The contract's page: its four frontmatter fields, `# Needs you`, the `As of` line, and the sections that have items. */
export function renderNeedsYouPage(workspace: string, needs: NeedsYou, now = new Date()): string {
  const lines = [
    '---', 'written_by: deskpost', 'schema: 1', `library: ${path.resolve(workspace).replace(/\\/g, '/')}`, `generated: ${localIso(now)}`, '---', '',
    '# Needs you', '', `As of ${DAYS[now.getDay()]}, ${MONTHS[now.getMonth()]} ${now.getDate()}, ${clock(now)}.`, '',
  ];
  const filled = needs.sections.filter((section) => section.items.length);
  if (!filled.length) lines.push('Nothing needs you right now.', '');
  for (const section of filled) lines.push(`## ${section.heading}`, '', ...section.items.map((item) => `- ${item.text}`), '');
  return lines.join('\n');
}

/** The page with what changes on every write taken out: `generated` and the `As of` line. Unchanged means unwritten. */
function comparable(text: string): string {
  return text.replace(/^﻿/, '').replace(/\r\n/g, '\n').split('\n').filter((line) => !/^generated: /.test(line) && !/^As of .*\.$/.test(line)).join('\n');
}

/** Why the page may not be written here, or null: no connection, or the `needs-you` feature off. */
function notWritable(workspace: string): string | null {
  const connection = readVaultConnection(readMarker(workspace));
  if (connection === null) return 'this Library has no vault connection; make one with deskpost vault connect <folder> --preflight';
  if (!connection.features.includes('needs-you')) return "the vault connection does not have the 'needs-you' feature on";
  return null;
}

/**
 * `deskpost needs-you --write`: the page through the kernel writer, or unchanged. A refusal throws.
 *
 * AN INCOMPLETE READING WRITES NOTHING (kickoffs/s167 row 4; the audit's B5): a page made from it could say "Nothing needs
 * you right now" when Deskpost could not look. The previous page stays, and the refusal names what was not read.
 */
export function writeNeedsYou(workspace: string, needs = readNeedsYou(workspace)): VaultWrite {
  const why = notWritable(workspace);
  if (why !== null) throw new Error(`The page was not written: ${why}. Nothing was written.`);
  if (needs.problems.length) {
    throw new Error(`The page was not written: Deskpost could not read ${needs.problems.map((problem) => problem.replace(/\s+/g, ' ')).join('; ')}. The previous page was left as it was.`);
  }
  const page = renderNeedsYouPage(workspace, needs);
  return writeVaultPage(workspace, NEEDS_YOU_PAGE, page, (current) => comparable(current) === comparable(page));
}

/** Whether the page is kept here: a vault connection with the `needs-you` feature on. Reads the marker and nothing else. */
export function needsYouOn(workspace: string): boolean {
  try {
    return readVaultConnection(readMarker(workspace))?.features.includes('needs-you') === true;
  } catch {
    return false;
  }
}

/**
 * KEEP THE PAGE CURRENT (kickoffs/s161 row 6; the contract's "When it is written"): write it when the Library has a vault
 * connection with `needs-you` on, and say nothing when it is unchanged. A failure prints one line to standard error naming
 * the page and the reason, and never throws: the command or hook that called it answers as it would have.
 */
export function refreshNeedsYou(workspace: string): void {
  if (!needsYouOn(workspace)) return;
  try {
    const done = writeNeedsYou(workspace);
    if (done.status === 'refused') process.stderr.write(`Deskpost did not refresh the page ${done.path}: ${done.reason}. The command itself finished as reported above.\n`);
  } catch (error) {
    const reason = String((error as Error).message ?? error).split(/\r?\n/)[0]!.replace(/\.$/, '');
    process.stderr.write(`Deskpost did not refresh the page Librarian/${NEEDS_YOU_PAGE}${reason ? `: ${reason}` : ''}. The command itself finished as reported above.\n`);
  }
}

/**
 * THE VERBS THAT CAN CHANGE A SECTION (kickoffs/s161 row 6): a Kickoff pointer or a Hub item (`hub`, `kickoff`), a letter
 * (`letters`, `capture`, `postbox`), a Report (`capture`, `reports`, `triage`), a stopped save (`checkpoint`), a seat's
 * name, nickname or Hub (`seat`). Never `hook` (the checkpoint hook refreshes on its own state change), `mcp`, `menu`,
 * `dashboard`, `vault` (connecting writes nothing in the vault) or a read.
 */
const REFRESH_VERBS = new Set(['hub', 'letters', 'capture', 'reports', 'triage', 'kickoff', 'checkpoint', 'seat', 'postbox', 'undo', 'redo']);
const READ_ACTIONS = new Set(['list', 'status', 'resolve', 'show']);

/** After a `deskpost` command that exited 0: refresh the page when the command can have changed it. */
export function refreshAfterCommand(argv: string[]): void {
  let args = argv;
  if (args[0] === '--workspace') args = [...args.slice(2), '--workspace', args[1] ?? ''];
  const [verb, action] = args;
  // Both kickoff check and kickoff next leave the needs-you page alone.
  if (verb === undefined || !REFRESH_VERBS.has(verb) || READ_ACTIONS.has(action ?? '') || (verb === 'undo' && args.includes('--list'))
    || (verb === 'kickoff' && (action === 'check' || action === 'next')) || (verb === 'checkpoint' && action === 'prepare')) return;
  if (args.some((item) => ['--preflight', '--help', '-h', '--dry-run'].includes(item))) return;
  let workspace: string;
  try {
    const at = args.indexOf('--workspace');
    workspace = requireWorkspace(at >= 0 && args[at + 1] ? { explicit: args[at + 1] } : {});
  } catch {
    return;
  }
  refreshNeedsYou(workspace);
}
