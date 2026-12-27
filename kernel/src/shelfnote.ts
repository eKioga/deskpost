/**
 * One reader for a capture Book's notes, the one frontmatter writer beside it, and the seat rule.
 *
 * ONE READER, NOT SIX (PLAN-holding-discipline.md, row 0). Triage, capture, the manifest, the triage
 * inventory, `shelf carry` and the Shelf writers each parsed note frontmatter with their own regex, and
 * they did not agree: five matched `review:` anywhere in the file, body included, and one of those let
 * `\s*` run past the end of an empty `review:` line into the next. This reader takes the manifest's
 * rule, which is the oracle's (`Get-NoteFrontmatter` in `ShelfNoteCommon.ps1`): only the leading
 * `---` block is frontmatter, a block with no closing `---` is none, and a blank value is an absent
 * one.
 *
 * A LEAF MODULE ON PURPOSE. `triage.ts` -> `triagebatch.ts` -> `capture.ts` -> `desk.ts` already chain,
 * and `argv.ts` records what an import cycle costs here, so this file imports only `shelfbook.ts` and the identity
 * projection in `seatincarnation.ts`, itself a leaf (kickoffs/s103 row 3).
 * The seat-rule predicate lives here for the same reason: `resolveNoteSource` (triage) and
 * `captureVerb` (`--supersedes`) both call it, and `capture.ts` cannot import from `triage.ts`.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { DEFAULT_GROWING_DAYS, DEFAULT_GROWING_PENDING, readUtf8, type ClosedBy, type ShelfBook } from './shelfbook.ts';
import { resolvesTo, type SeatIdentityView } from './seatincarnation.ts';
import { DEPARTMENT_PATTERN } from './seatmeta.ts';

export type { ClosedBy };

export interface ShelfNoteRow {
  file: string;
  page: string;
  fullPath: string;
  /** The note as it was read. Its letter may be filed since (`letterfiling.ts`), so a listing does not open it again. */
  text: string;
  title: string;
  captured: string;
  review: string;
  /** Provenance and the discipline fields. Null when the note does not carry the line. */
  reviewed: string | null;
  fromSeat: string | null;
  /**
   * The writer's `seat_id` when the note was written (kickoffs/s130 row 1): written by capture since 1.5.0 for a seated
   * capture with a valid id. Null with no line, as every older note and every seatless one has.
   */
  fromSeatId: string | null;
  forSeat: string | null;
  why: string | null;
  filedTo: string | null;
  supersededBy: string | null;
  supersedes: string | null;
  /** A letter's department and the incarnations at both ends (kickoffs/s98 row 0). Null when the note has no line. */
  forDepartment: string | null;
  forSeatId: string | null;
  originSeat: string | null;
  originSeatId: string | null;
  /** The links that close a letter (kickoffs/s98 row 3): the reply that answered it, the letter that routed it on. */
  answeredBy: string | null;
  routedTo: string | null;
  /** The letter a reply answers (kickoffs/s98 row 1). */
  answers: string | null;
  /** The letter a routed one came from, and how many routes it has taken, 0 to 3 (kickoffs/s98 row 2). */
  routedFrom: string | null;
  hops: number | null;
  /** What became of a letter its recipient closed with `letters close` (kickoffs/s108 ruling 2). Null with no line. */
  closedNote: string | null;
  /**
   * A Report or letter held open by triage (kickoffs/s121 row 5): the date it was held and the page that says why. Null
   * with no line. A held note stays `review: pending`; these say it was read, not that it is closed.
   */
  held: string | null;
  heldRecord: string | null;
  /**
   * A Report its filing seat amended (kickoffs/s130; ADR-0083): the UTC stamp of the latest `## Update` and how many
   * there are. Null with no line.
   */
  updated: string | null;
  updateCount: number | null;
  /**
   * A LETTER THAT NAMES A LIBRARY (kickoffs/s121 row 10; PLAN-many-libraries.md Stage 1 item 3). Null with no line, as
   * every local letter is. `localLibraryId` is not a field: it is the id of the Library whose Book holds the note, read
   * from that Library's marker, so the recipient and writer rules can tell this Library's letters from another's.
   */
  fromLibraryId: string | null;
  fromLibraryCard: string | null;
  forLibraryId: string | null;
  originLibraryId: string | null;
  originDeliveryId: string | null;
  localLibraryId: string | null;
  /**
   * The reserved keys this note carries twice, or with a value of the wrong shape (`malformedNoteKeys`), sorted; empty
   * for a well-formed note. Display is tolerant and mutation strict: a malformed address reaches no seat.
   */
  malformed: string[];
}

/**
 * WHY A HOLDING NOTE IS THERE, AS A CLOSED CATEGORY (plan row 3, Q3): recorded by `capture --why`, never required,
 * and counted on the Desk. Closed so that a count carries no writer-typed text out of a closed Book.
 */
export const WHY_CATEGORIES = ['no-seat', 'no-home', 'needs-yes', 'reset-imminent', 'for-seat'] as const;

/** The refusal for a malformed `--why`, said the same way by every writer that takes one. */
export function whyRefusal(value: string): string | null {
  return (WHY_CATEGORIES as readonly string[]).includes(value) ? null : `--why must be one of: ${WHY_CATEGORIES.join(', ')}; '${value}' is not one.`;
}

/** The flat `key: value` pairs of a leading frontmatter block, or an empty map when there is none. */
export function noteFrontmatter(content: string): Map<string, string> {
  const fields = new Map<string, string>();
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  if (lines.length < 2 || lines[0]!.trim() !== '---') return fields;
  for (let index = 1; index < lines.length; index += 1) {
    if (lines[index]!.trim() === '---') return fields;
    const match = /^([a-z_]+):\s*(.*)$/.exec(lines[index]!);
    if (match) fields.set(match[1]!, match[2]!.trim());
  }
  return new Map();
}

/**
 * EVERY KEY A WRITER OF THIS LIBRARY PUTS IN A NOTE'S FRONTMATTER (kickoffs/s98 row 0; PLAN-seats-team.md session 3
 * items 0 and 2). One of them twice makes the note MALFORMED rather than taking the later copy, as `noteFrontmatter`
 * does for every caller that only displays a note: a hand edit that appends a second `for_seat:` must not quietly move
 * a letter. A key no writer here uses is the note's own business.
 */
export const RESERVED_NOTE_KEYS: readonly string[] = [
  'captured',
  'review',
  'reviewed',
  'from_seat',
  'from_seat_source',
  'session_id',
  'for_seat',
  'source_project',
  'source_paths',
  'tags',
  'why',
  'filed_to',
  'supersedes',
  'superseded_by',
  'for_department',
  'for_seat_id',
  'origin_seat',
  'origin_seat_id',
  'answers',
  'answered_by',
  'routed_to',
  'routed_from',
  'hops',
  // `letters close`'s one line (kickoffs/s108 ruling 2): what became of a letter its recipient closed.
  'closed_note',
  // How a letter to a department was delivered (kickoffs/s110 ruling 7, ADR-0073): to its orchestrator or its only seat.
  'department_delivery',
  // A note held open by triage (kickoffs/s121 row 5): when, and the page that records why.
  'held',
  'held_record',
  // A letter that names a Library (kickoffs/s121 row 10; PLAN-many-libraries.md Stage 1 item 3). A local letter has none.
  'from_library_id',
  'from_library_card',
  'for_library_id',
  'origin_library_id',
  'delivery_id',
  'origin_delivery_id',
  'answers_delivery_id',
  'postbox_path',
  'stale_delivery',
  'postbox_damaged',
  // The writer's seat id, and a Report's amendments by its filing seat (kickoffs/s130 row 1; ADR-0083).
  'from_seat_id',
  'updated',
  'update_count',
  // A delivered answer that could not match its asker's copy (kickoffs/c37 row 2).
  'answer_unmatched',
  // Reports across Libraries (kickoffs/c50 row 6; the step-5 wire/local contract).
  'book', 'report_seq', 'report_seq_applied', 'report_seq_ids', 'outcome', 'outcome_gen',
  'outcome_letter', 'outcome_superseded', 'closes_delivery_id', 'amends_delivery_id',
  'withdraws_delivery_id', 'received_deskpost_version', 'received_mods_commit', 'sent_for',
  'awaiting_sender', 'unexpected_report', 'close_unmatched', 'control_conflict',

];
const LIBRARY_ID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** A delivery id's alphabet (plan item 4): lowercase letters, digits and hyphens, so it is its own file name. */
const DELIVERY_ID_SHAPE = /^[a-z0-9][a-z0-9-]*$/;

const DELIVERY_IDS_SHAPE = /^\[\s*(?:"[a-z0-9][a-z0-9-]*"(?:\s*,\s*"[a-z0-9][a-z0-9-]*")*)?\s*\]$/;
const NOTE_SLUG = /^[a-z0-9][a-z0-9-]*$/;
const NOTE_LINK = /^notes\/[^/\s]+$/;
/**
 * WHERE A HELD NOTE'S RECORD IS (kickoffs/s121 row 5): a Library page path below a top folder, with no `..`, space,
 * bracket or pipe, such as `projects/deskpost-desk/notes/2026-10-15-triage`. One rule for the triage action and the note.
 */
export const HELD_RECORD_SHAPE = /^(?!.*(?:^|\/)\.\.?(?:\/|$))[a-z0-9][a-z0-9._-]*(?:\/[A-Za-z0-9._-]+)+$/;
/** The fields whose value has a shape (plan session 3 item 2): a value that does not fit it makes the note malformed. */
const FIELD_SHAPES: Record<string, RegExp> = {
  for_seat_id: /^[0-9a-f]{32}$/,
  origin_seat_id: /^[0-9a-f]{32}$/,
  origin_seat: NOTE_SLUG,
  for_department: DEPARTMENT_PATTERN,
  department_delivery: /^(orchestrator|only-seat)$/,
  answers: NOTE_LINK,
  answered_by: NOTE_LINK,
  routed_to: NOTE_LINK,
  routed_from: NOTE_LINK,
  hops: /^[0-3]$/,
  // ONE LINE, NO CONTROL CHARACTER (capture's rule, kickoffs/s108 ruling 2): the line itself ends at the line break, so
  // what is left to judge is a tab or another control character inside it.
  closed_note: /^[^\u0000-\u001f\u007f-\u009f]+$/,
  held: /^\d{4}-\d{2}-\d{2}$/,
  held_record: HELD_RECORD_SHAPE,
  from_library_id: LIBRARY_ID_SHAPE,
  for_library_id: LIBRARY_ID_SHAPE,
  origin_library_id: LIBRARY_ID_SHAPE,
  // A card as `library card` takes it (kickoffs/s121 row 8): a label of one line.
  from_library_card: /^[\p{L}\p{N}][\p{L}\p{N} '._&()-]{0,59}$/u,
  delivery_id: DELIVERY_ID_SHAPE,
  origin_delivery_id: DELIVERY_ID_SHAPE,
  answers_delivery_id: DELIVERY_ID_SHAPE,
  postbox_path: /^postbox\/[A-Za-z0-9._/-]+\.md$/,
  stale_delivery: /^(true|false)$/,
  postbox_damaged: /^(true|false)$/,
  from_seat_id: /^[0-9a-f]{32}$/,
  updated: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/,
  update_count: /^[1-9]\d*$/,
  answer_unmatched: /^(true|false)$/,
  book: /^(letters|reports)$/,
  report_seq: /^\d+$/,
  report_seq_applied: /^\d+$/,
  report_seq_ids: DELIVERY_IDS_SHAPE,
  outcome: /^(confirmed|confirmed-by-design|not-reproduced|already-fixed|declined)$/,
  outcome_gen: /^\d+$/,
  outcome_letter: /^(?:notes\/[^/\s]+|reviewed\/\d{4}-\d{2}\/[^/\s]+)$/,
  outcome_superseded: /^true$/,
  closes_delivery_id: DELIVERY_ID_SHAPE,
  amends_delivery_id: DELIVERY_ID_SHAPE,
  withdraws_delivery_id: DELIVERY_ID_SHAPE,
  received_deskpost_version: /^[^\u0000-\u001f\u007f-\u009f]+$/,
  received_mods_commit: /^[0-9a-f]{40}$/,
  sent_for: /^seatless$/,
  awaiting_sender: /^true$/,
  unexpected_report: /^true$/,
  close_unmatched: /^true$/,
  control_conflict: DELIVERY_IDS_SHAPE,

};

/**
 * The reserved keys a note's leading frontmatter carries twice, or with a value of the wrong shape, sorted. Read from
 * the same block `noteFrontmatter` reads; a blank value is an absent one, as there. Empty for a well-formed note.
 */
export function malformedNoteKeys(content: string): string[] {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  if (lines.length < 2 || lines[0]!.trim() !== '---') return [];
  const seen = new Set<string>();
  const bad = new Set<string>();
  for (let index = 1; index < lines.length; index += 1) {
    if (lines[index]!.trim() === '---') return [...bad].sort();
    const match = /^([a-z_]+):\s*(.*)$/.exec(lines[index]!);
    if (!match || !RESERVED_NOTE_KEYS.includes(match[1]!)) continue;
    const key = match[1]!;
    if (seen.has(key)) bad.add(key);
    seen.add(key);
    const value = match[2]!.trim();
    const shape = FIELD_SHAPES[key];
    if (value !== '' && shape !== undefined && !shape.test(value)) bad.add(key);
  }
  return [];
}

/**
 * A SEAT'S NAME AS A PAGE MAY REPEAT IT (the letter preface's rule, kickoffs/s79 row 1; shared with `--routes`' provenance
 * line, kickoffs/s98 row 2): a slug in a code span, else a placeholder. A value that is not a slug is never repeated, so
 * a line that frames a writer's text cannot carry that text.
 */
export function seatNameForText(value: string | null | undefined): string {
  return value && NOTE_SLUG.test(value) ? `\`${value}\`` : value && value.trim() ? '(not a seat name)' : '(none recorded)';
}

/** A department name safe to repeat in a letter. */
export function departmentNameForText(value: string): string {
  if (DEPARTMENT_PATTERN.test(value)) return `\`${value}\``;
  return value.includes('/') ? '(invalid department name)' : seatNameForText(value);
}

/** A seat as the recipient rule sees it: its slug and its registry row's `seat_id` ('' for a pre-identity row). */
export interface SeatIncarnation {
  seat: string;
  seatId: string;
  /**
   * The registry it was read from (kickoffs/s103 row 3), so a name this seat gave up by a rename still finds it. Absent,
   * the rules see this one row and nothing else, as they did before.
   */
  view?: SeatIdentityView;
}

/**
 * THE ONE RECIPIENT PREDICATE (kickoffs/s98 row 0; PLAN-seats-team.md session 3 item 0; Risks, "What a stale delivery
 * means"). A note is addressed to a registry row when its `for_seat` names the row's seat and, WHEN THE NOTE CARRIES A
 * `for_seat_id`, that id is the row's `seat_id`: a letter written to an earlier incarnation of a slug is not the new
 * one's. A letter with no `for_seat_id`, whenever it was written, matches by slug alone (the legacy rule). A note whose
 * `for_seat` or `for_seat_id` is malformed reaches no seat: its address is not guessed. The Desk's counts, `seat cards`,
 * the close rule and the "may close" count all ask this, and nothing else compares a recipient. SINCE S103 (row 3) IT
 * ASKS THE ONE IDENTITY PROJECTION under the letters rule: that rule first, then a name the seat gave up by a rename.
 */
export function isAddressedTo(
  note: Pick<ShelfNoteRow, 'forSeat' | 'forSeatId' | 'malformed'> & Partial<Pick<ShelfNoteRow, 'forLibraryId' | 'localLibraryId'>>,
  row: SeatIncarnation | null,
): boolean {
  if (row === null || !note.forSeat) return false;
  if (note.malformed.includes('for_seat') || note.malformed.includes('for_seat_id')) return false;
  // A LETTER TO ANOTHER LIBRARY IS NEVER A LOCAL SEAT'S (kickoffs/s121 row 10): the sender's own copy names a seat of
  // that Library, and a seat here with the same slug is not it.
  if (!isThisLibrary(note.forLibraryId, note.localLibraryId) || note.malformed.includes('for_library_id')) return false;
  return resolvesTo(note.forSeat, note.forSeatId, row, 'letters');
}

/**
 * WHETHER A SEAT WROTE A NOTE (the seat rule's writer, kickoffs/s103 row 3): its `from_seat` through the identity
 * projection, so the seat holding the name, or the one that gave it up by a rename. SINCE s130 (row 1) WITH ITS
 * `from_seat_id` where the note carries one, under the letters rule: a later seat reusing a retired name is not the
 * writer, and a note with no id matches by name alone (the legacy rule). A malformed `from_seat_id` names no writer.
 */
export function isWrittenBy(
  note: Pick<ShelfNoteRow, 'fromSeat'> & Partial<Pick<ShelfNoteRow, 'fromSeatId' | 'malformed' | 'fromLibraryId' | 'localLibraryId'>>,
  row: SeatIncarnation | null,
): boolean {
  // ONLY THE AUTHOR'S OWN LIBRARY ACTS AS ITS AUTHOR (kickoffs/s121 row 10): a letter written in another Library has no
  // writer here, whatever its from_seat says.
  if (!isThisLibrary(note.fromLibraryId, note.localLibraryId)) return false;
  if (note.malformed?.includes('from_seat_id')) return false;
  return note.fromSeat !== null && resolvesTo(note.fromSeat, note.fromSeatId ?? null, row, 'letters');
}

/**
 * WHETHER A RECORDED LIBRARY ID IS THIS LIBRARY (kickoffs/s121 row 10): empty means this Library, as every letter
 * before 1.5.0 is; otherwise it must equal the id of the Library holding the note. Unknown when that id cannot be read.
 */
export function isThisLibrary(recorded: string | null | undefined, local: string | null | undefined): boolean {
  if (!recorded) return true;
  return !!local && recorded === local;
}

const LIBRARY_IDS = new Map<string, string | null>();

/** The id of the Library whose folder holds `fullPath`: the nearest `.library/workspace.json` above it, read once. */
function libraryIdAbove(fullPath: string): string | null {
  let folder = path.dirname(path.resolve(fullPath));
  for (let depth = 0; depth < 12; depth += 1) {
    const cached = LIBRARY_IDS.get(folder);
    if (cached !== undefined) return cached;
    const marker = path.join(folder, '.library', 'workspace.json');
    if (fs.existsSync(marker)) {
      let id: string | null = null;
      try {
        const value = (JSON.parse(fs.readFileSync(marker, 'utf8').replace(/^\uFEFF/, '')) as Record<string, unknown>)['id'];
        id = typeof value === 'string' && value.trim() ? value.trim().toLowerCase() : null;
      } catch {
        id = null;
      }
      LIBRARY_IDS.set(folder, id);
      return id;
    }
    const parent = path.dirname(folder);
    if (parent === folder) return null;
    folder = parent;
  }
  return null;
}

function valueOr(fields: Map<string, string>, key: string, fallback: string): string {
  const value = fields.get(key);
  return value !== undefined && value.trim() !== '' ? value : fallback;
}

function valueOrNull(fields: Map<string, string>, key: string): string | null {
  const value = fields.get(key);
  return value !== undefined && value.trim() !== '' ? value : null;
}

/** One note's row, from its file name and its text. */
export function parseShelfNote(name: string, fullPath: string, content: string): ShelfNoteRow {
  const fields = noteFrontmatter(content);
  const heading = /^#[ \t]+(.+?)[ \t]*$/m.exec(content);
  const base = name.replace(/\.md$/i, '');
  return {
    file: name,
    page: `notes/${base}`,
    fullPath,
    text: content,
    title: heading ? heading[1]!.trim() : base,
    captured: valueOr(fields, 'captured', 'unknown'),
    review: valueOr(fields, 'review', 'pending'),
    reviewed: valueOrNull(fields, 'reviewed'),
    fromSeat: valueOrNull(fields, 'from_seat'),
    fromSeatId: valueOrNull(fields, 'from_seat_id'),
    forSeat: valueOrNull(fields, 'for_seat'),
    why: valueOrNull(fields, 'why'),
    filedTo: valueOrNull(fields, 'filed_to'),
    supersededBy: valueOrNull(fields, 'superseded_by'),
    supersedes: valueOrNull(fields, 'supersedes'),
    forDepartment: valueOrNull(fields, 'for_department'),
    forSeatId: valueOrNull(fields, 'for_seat_id'),
    originSeat: valueOrNull(fields, 'origin_seat'),
    originSeatId: valueOrNull(fields, 'origin_seat_id'),
    answeredBy: valueOrNull(fields, 'answered_by'),
    routedTo: valueOrNull(fields, 'routed_to'),
    answers: valueOrNull(fields, 'answers'),
    routedFrom: valueOrNull(fields, 'routed_from'),
    hops: /^[0-3]$/.test(fields.get('hops') ?? '') ? Number(fields.get('hops')) : null,
    closedNote: valueOrNull(fields, 'closed_note'),
    held: valueOrNull(fields, 'held'),
    heldRecord: valueOrNull(fields, 'held_record'),
    updated: valueOrNull(fields, 'updated'),
    updateCount: /^[1-9]\d*$/.test(fields.get('update_count') ?? '') ? Number(fields.get('update_count')) : null,
    fromLibraryId: valueOrNull(fields, 'from_library_id'),
    fromLibraryCard: valueOrNull(fields, 'from_library_card'),
    forLibraryId: valueOrNull(fields, 'for_library_id'),
    originLibraryId: valueOrNull(fields, 'origin_library_id'),
    originDeliveryId: valueOrNull(fields, 'origin_delivery_id'),
    localLibraryId: ['from_library_id', 'for_library_id', 'origin_library_id'].some((key) => fields.has(key)) ? libraryIdAbove(fullPath) : null,
    malformed: malformedNoteKeys(content),
  };
}

/** What a letter's state reads as: worked out from `review` and its closing links, never stored. */
export type LetterStatus = 'open' | 'answered' | 'routed' | 'closed';

/**
 * A LETTER'S STATUS, WORKED OUT AND NEVER STORED (kickoffs/s98 row 3; PLAN-seats-team.md session 3 item 3; Key decision
 * 2). `pending` is open; `done` with `answered_by` is answered; `done` with `routed_to` is routed; `done` alone is closed.
 * `review` keeps its two values, so every pending-or-done filter stands and `docs/cross-seat-reports.md` holds. A note
 * reopened by triage keeps its links as history and reads open. A malformed note (`malformedNoteKeys`) reads from
 * `review` alone, with no links: display is tolerant, while answering and routing refuse it.
 */
export function letterStatus(note: Pick<ShelfNoteRow, 'review' | 'answeredBy' | 'routedTo' | 'malformed'>): LetterStatus {
  if (note.review !== 'done') return 'open';
  if (note.malformed.length) return 'closed';
  if (note.answeredBy) return 'answered';
  if (note.routedTo) return 'routed';
  return 'closed';
}

/** Every note directly under a capture Book's `notes/`, sorted by file name. One gone since the listing is left out. */
export function shelfNotes(book: ShelfBook): ShelfNoteRow[] {
  if (!fs.existsSync(book.notesPath) || !fs.statSync(book.notesPath).isDirectory()) return [];
  return fs
    .readdirSync(book.notesPath, { withFileTypes: true })
    .filter((item) => item.isFile() && item.name.toLowerCase().endsWith('.md'))
    .map((item) => item.name)
    .sort()
    .flatMap((name) => {
      const fullPath = path.join(book.notesPath, name);
      try {
        return [parseShelfNote(name, fullPath, readUtf8(fullPath))];
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
        throw error;
      }
    });
}

/**
 * Sets, replaces or (with `null`) removes one `key:` line inside the leading frontmatter block, and
 * touches nothing else. A new line goes just before the closing `---`, in the block's own line
 * ending. Text with no frontmatter block comes back unchanged, so a caller can tell by equality.
 * The oracle gets its twin in `ShelfNoteCommon.ps1` when it first writes one of these fields, and
 * the twin places a line the same way, so a note both arms close hashes the same.
 */
export function setNoteField(content: string, key: string, value: string | null): string {
  if (!/^[a-z_]+$/.test(key)) throw new Error(`Not a frontmatter key: '${key}'.`);
  const opening = /^---[ \t]*(\r?\n)/.exec(content);
  if (!opening) return content;
  const eol = opening[1]!;
  const lines = content.split('\n');
  let close = -1;
  for (let index = 1; index < lines.length; index += 1) {
    if (lines[index]!.replace(/\r$/, '').trim() === '---') {
      close = index;
      break;
    }
  }
  if (close < 0) return content;
  const keyLine = new RegExp(`^${key}:`);
  const at = lines.slice(1, close).findIndex((line) => keyLine.test(line));
  const cr = eol === '\r\n' ? '\r' : '';
  if (at >= 0) {
    if (value === null) lines.splice(at + 1, 1);
    else lines[at + 1] = `${key}: ${value}${cr}`;
  } else if (value !== null) {
    lines.splice(close, 0, `${key}: ${value}${cr}`);
  }
  return lines.join('\n');
}


/**
 * WHETHER A CAPTURE BOOK IS GROWING (S77 row 2, plan row 6): more pending notes than its threshold, or an oldest
 * pending note older than its age, from the Book's own `Growing at:` line or the defaults. `mayClose` counts the pending
 * notes this seat may close under the seat rule: every one in an `any` Book, else its own, the seatless ones, and those
 * addressed to it by the recipient predicate (`isAddressedTo`). Counts only, as everything a closed Book says on the Desk.
 */
export function growingState(book: ShelfBook, notes: ShelfNoteRow[], seat: SeatIncarnation | null, now: number = Date.now()): { growing: boolean; mayClose: number } {
  const pending = notes.filter((note) => note.review !== 'done');
  const threshold = book.growingPending ?? DEFAULT_GROWING_PENDING;
  const days = book.growingDays ?? DEFAULT_GROWING_DAYS;
  const ages = pending.map((note) => Date.parse(note.captured)).filter((time) => Number.isFinite(time));
  const oldest = ages.length ? Math.min(...ages) : null;
  const growing = pending.length > threshold || (oldest !== null && now - oldest > days * 86_400_000);
  const mayClose = (book.closedBy ?? 'any') === 'any'
    ? pending.length
    : pending.filter((note) => !note.fromSeat || (seat !== null && (isWrittenBy(note, seat) || isAddressedTo(note, seat)))).length;
  return { growing, mayClose };
}

/**
 * A STUCK LETTER (kickoffs/s99 row 4, ruling 2; PLAN-seats-team.md session 3 item 4): a pending letter to a department
 * (it carries `for_department`; a route of one keeps it) whose `captured` is older than ITS OWN Book's `Growing at` age,
 * read as `growingState` reads it. A `captured` that does not parse is never stuck, and a malformed letter is not
 * counted. A direct `--for` letter is never stuck: it is its recipient's own pending count (the plan's Risks).
 */
export function isStuckLetter(
  note: Pick<ShelfNoteRow, 'review' | 'captured' | 'forDepartment' | 'malformed'>,
  book: Pick<ShelfBook, 'growingDays'>,
  now: number = Date.now(),
): boolean {
  if (note.review === 'done' || !note.forDepartment || note.malformed.length) return false;
  const time = Date.parse(note.captured);
  return Number.isFinite(time) && now - time > (book.growingDays ?? DEFAULT_GROWING_DAYS) * 86_400_000;
}

/**
 * THE SEAT A LETTER STARTED FROM (kickoffs/s99 row 4, ruling 2): its `origin_seat`, and, where the note carries an
 * `origin_seat_id`, that id is the row's `seat_id`; a letter with no `origin_seat` (written before 1.3.8) by its
 * `from_seat`. A route copies its original's origin, so it stays the first asker's and never becomes the router's. A
 * malformed letter started from no seat.
 */
export function isStartedBy(note: Pick<ShelfNoteRow, 'fromSeat' | 'originSeat' | 'originSeatId' | 'malformed'> & Partial<Pick<ShelfNoteRow, 'fromSeatId'>>, row: SeatIncarnation | null): boolean {
  if (row === null || note.malformed.length) return false;
  if (note.originSeat !== null) return resolvesTo(note.originSeat, note.originSeatId, row, 'letters');
  return isWrittenBy(note, row);
}

/**
 * THE SEAT RULE, stated once (plan row 4). In a `writer` Book a seat may close, reopen or delete only a
 * note it wrote, a note with no `from_seat` (a seatless capture), or a message whose `for_seat` names
 * it. An `any` Book (the Report Inbox) lets any seat. The reader's override is an action's
 * `other_seat`, which must name the note's writer: a WRONG one is refused everywhere, and a correct
 * but unneeded one is accepted, so a script has one shape. The caller's own `refuse` raises the
 * refusal, so each verb reports it the way it reports every other.
 */
export function assertSeatMayClose(
  note: Pick<ShelfNoteRow, 'page' | 'fromSeat' | 'forSeat' | 'forSeatId' | 'malformed'> &
    Partial<Pick<ShelfNoteRow, 'fromSeatId' | 'fromLibraryId' | 'forLibraryId' | 'localLibraryId'>>,
  book: { slug: string; closedBy: ClosedBy },
  seat: SeatIncarnation | null,
  otherSeat: string | null,
  refuse: (message: string) => never,
): void {
  if (otherSeat !== null && otherSeat !== note.fromSeat) {
    const writer = note.fromSeat ? `seat '${note.fromSeat}'` : 'no seat (a seatless capture)';
    refuse(
      `other_seat '${otherSeat}' does not name the writer of ${note.page} in Book '${book.slug}', which was written by ${writer}. Remove other_seat, or name the writing seat.`,
    );
  }
  if (book.closedBy === 'any') return;
  if (!note.fromSeat) return;
  // ITS RECIPIENT BY THE ONE PREDICATE (kickoffs/s98 row 0): a letter to an earlier incarnation of this slug is not its.
  if (seat !== null && (isWrittenBy(note, seat) || isAddressedTo(note, seat))) return;
  if (otherSeat === note.fromSeat) return;
  refuse(
    `${note.page} in Book '${book.slug}' was written by seat '${note.fromSeat}', and in this Book a seat closes only its own notes. To sort it at the reader's ask, add "other_seat": "${note.fromSeat}" to the action.`,
  );
}
