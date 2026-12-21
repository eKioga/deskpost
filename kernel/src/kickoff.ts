/**
 * `deskpost kickoff send` AND `deskpost kickoff receive` (kickoffs/s159 rows 2 and 3; PLAN-cross-office-build-loop.md
 * steps 2.1 and 2.2): a Kickoff carried to a seat in another Library byte for byte, in the envelope of
 * `kickoffenvelope.ts`, and landed on that seat's own Hub with its `Run` pointer, its hash checked.
 *
 * SEND is a letter to another Library (capture's `--library` path, so the note and its outbox entry are written in one
 * locked window and the Postbox's outbox owns every retry), written by capture's LITERAL ROUTE: no `{now}` or `{today}`
 * filled, no heading put in front, nothing trimmed that the envelope does not already drop. A second send of the same
 * Kickoff bytes to the same seat finds the letter it wrote and resumes its delivery instead of writing another.
 * `--supersedes <old id>` (kickoffs/s272 row 1, kickoff-send-supersedes) names, in the envelope, the earlier Kickoff this
 * one replaces: capture's `--library` path takes no `--supersedes` (it closes a note here), so the envelope carries it.
 *
 * RECEIVE is one durable record (`internal/kickoffs/<id>.json`, the intent record's shape) with three stages, each
 * checking its own proof before it acts, so a retry after an interruption makes no second page or pointer:
 *   page     the canonical bytes written as `kickoffs/<id>` with new-page; an existing page is accepted only when its
 *            bytes hash to the envelope's value;
 *   pointer  `- [ ] Run <id>: [[projects/<hub>/kickoffs/<id>]] (r<n>, sha256 `<hex>`, from <card>)` at the end of
 *            `## Next` (a dev Hub queues up to three; kickoffs/s213 row 4), appended only when the
 *            link is absent, under the plan id of the page as checked, so a page that changed after the check refuses;
 *            the stage is done only after a fresh read sees exactly one pointer; a follow-up that supersedes an earlier
 *            Kickoff ticks that one's unticked `Run <old id>:` pointer in the same plan (`hub edit --supersedes`), so the
 *            tick and the new pointer are one write and a retry finds both done; a missing or doubled old pointer refuses
 *            before the page, and one already ticked is left as it is;
 *   close    the letter closed, last, after the page and the pointer are both verified on disk.
 *
 * Before any of them, a letter the Postbox filed `postbox_damaged` or `stale_delivery`, or whose `for_seat_id` is not
 * this seat's current id, is refused (kickoffs/s167 row 2). The envelope's hash is the hash the letter carries: it shows
 * the payload is the one the envelope describes, never who sent it.
 *
 * The record is kept apart from `intent.ts`'s folders on purpose: postbox recovery runs every outstanding record there
 * through the Report stage runners, and a receive is no delivery of theirs.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { captureVerb, lettersCloseVerb } from './capture.ts';
import { noteKickoffReceive } from './checkpoint.ts';
import { readSeatRegistry } from './desk.ts';
import { writeAtomicText } from './fsx.ts';
import { fencedLineMask, hubEdit, nextShownLines, toLines } from './hubedit.ts';
import { hubNewPage, writerReceiptProblem } from './hubnewpage.ts';
import { buildEnvelope, KICKOFF_ID, parseEnvelope } from './kickoffenvelope.ts';
import { checkBeforeReading, keptBody, readOutbox, resolveRemoteSeat, sendAfterCapture } from './postbox.ts';
import type { PsJsonValue } from './psjson.ts';
import { deskEntriesForSeat, resolveSeatName } from './seatdesk.ts';
import { pageComparisonSha256 } from './sha.ts';
import { getShelfBook } from './shelfbook.ts';
import { noteFrontmatter } from './shelfnote.ts';
import { assertShelfBookOpen } from './triage.ts';

export class KickoffRefusal extends Error {}

function refuse(message: string): never {
  throw new KickoffRefusal(message);
}

/**
 * THE LARGEST KICKOFF SENT (STANDING ANSWER 13 of kickoffs/s159): the size phase 0.1 proved reaches Webtop byte-equal.
 * Raised only past a size a probe has proved.
 */
export const KICKOFF_SIZE_LIMIT = 40_224;

const LETTERS = 'letters';

/** This session's seat and the Hub it owns, open on its Desk. */
function seatAndHub(workspace: string, verb: string): { seat: string; hub: string } {
  const stateDirectory = path.join(workspace, '.claude');
  const resolved = resolveSeatName({ stateDirectory });
  if (resolved.status !== 'named') refuse(`deskpost kickoff ${verb} works on this seat's own Hub, so it needs a seat. ${resolved.message}`.trim());
  const seat = resolved.seat!;
  const hub = readSeatRegistry(stateDirectory).find((row) => row.seat === seat)?.project ?? '';
  if (!hub) refuse(`Seat '${seat}' has no Project Hub in the seat registry, so it has no Hub for a Kickoff. Nothing was ${verb === 'send' ? 'sent' : 'written'}.`);
  if (!deskEntriesForSeat(stateDirectory, seat, 'projects').includes(`projects/${hub}`)) {
    refuse(`Project '${hub}' is not open. Open it first: deskpost desk open project ${hub}`);
  }
  return { seat, hub };
}

function kickoffId(word: string, prefix: string, verb: string): string {
  const id = word.trim().replace(/\\/g, '/').replace(/\.md$/i, '');
  const match = new RegExp(`^${prefix}/([^/]+)$`).exec(id);
  if (!match || !KICKOFF_ID.test(match[1]!)) {
    refuse(
      verb === 'send'
        ? 'deskpost kickoff send names one page of this seat\'s Hub as kickoffs/<id>, for example deskpost kickoff send kickoffs/w1 --library <card> --for <seat>. Nothing was sent.'
        : 'deskpost kickoff receive names one letter as notes/<page>, for example deskpost kickoff receive notes/2026-10-24-kickoff-w1. Nothing was written.',
    );
  }
  return match[1]!;
}

// --- send ----------------------------------------------------------------------------------------------------------

export interface SendOptions { page: string; library: string; forSeat: string; preflightReceipt?: string; supersedes?: string }

export function kickoffSend(options: SendOptions, workspace: string): Record<string, PsJsonValue> {
  const id = kickoffId(options.page, 'kickoffs', 'send');
  if (!options.library.trim()) refuse('--library names the Library the Kickoff is for, by its id or its card. Nothing was sent.');
  if (!options.forSeat.trim()) refuse('--for names the seat there that runs the Kickoff. Nothing was sent.');
  const { seat, hub } = seatAndHub(workspace, 'send');
  const file = path.join(workspace, 'collection', 'projects', hub, 'kickoffs', `${id}.md`);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) refuse(`There is no page projects/${hub}/kickoffs/${id} on this seat's Hub. Nothing was sent.`);
  const supersedes = options.supersedes === undefined ? undefined : options.supersedes.trim().replace(/^kickoffs\//, '');
  if (supersedes !== undefined && !supersedes) refuse('--supersedes names the earlier Kickoff this one replaces, by its id: --supersedes <old id>. Nothing was sent.');
  let envelope: ReturnType<typeof buildEnvelope>;
  try { envelope = buildEnvelope(id, fs.readFileSync(file, 'utf8'), supersedes); }
  catch (error) { refuse(`${(error as Error).message} Nothing was sent.`); }
  if (envelope.bytes > KICKOFF_SIZE_LIMIT) {
    refuse(`projects/${hub}/kickoffs/${id} is ${envelope.bytes} bytes, over the ${KICKOFF_SIZE_LIMIT} bytes a letter is proven to carry to another office. Nothing was sent.`);
  }
  const answer: Record<string, PsJsonValue> = {
    schema: 1,
    operation: 'Send a Kickoff',
    kickoff: `projects/${hub}/kickoffs/${id}`,
    from_seat: seat,
    for_seat: options.forSeat,
    envelope_sha256: envelope.sha256,
    bytes: envelope.bytes,
    size_limit: KICKOFF_SIZE_LIMIT,
    ...(supersedes === undefined ? {} : { supersedes }),
  };

  // THE LETTER ALREADY WRITTEN FOR THESE BYTES, if a send was interrupted: its delivery is resumed, never written twice.
  const remote = resolveRemoteSeat(workspace, options.library, options.forSeat);
  const problem = writerReceiptProblem(envelope.payload, options.preflightReceipt, workspace, {
    kind: 'send', library: remote.library_id, seat: remote.seat,
  });
  if (problem) refuse(problem + ' Nothing was sent.');
  const book = getShelfBook(workspace, LETTERS);
  const head = envelope.text.substring(0, envelope.text.indexOf('\n\n') + 2);
  const sentBefore = fs.existsSync(book.notesPath)
    ? fs.readdirSync(book.notesPath).filter((name) => name.endsWith('.md')).sort().find((name) => {
      const text = fs.readFileSync(path.join(book.notesPath, name), 'utf8');
      const fields = noteFrontmatter(text);
      return fields.get('for_library_id') === remote.library_id && fields.get('for_seat') === options.forSeat && fields.get('from_seat') === seat && keptBody(text).startsWith(head);
    })
    : undefined;
  if (sentBefore !== undefined) {
    const deliveryId = noteFrontmatter(fs.readFileSync(path.join(book.notesPath, sentBefore), 'utf8')).get('delivery_id') ?? '';
    const entry = readOutbox(workspace).find((row) => row.delivery_id === deliveryId);
    const postbox = entry?.state === 'sent' ? { delivery_id: deliveryId, state: 'sent', detail: 'Already sent.' } : sendAfterCapture(workspace, deliveryId);
    return { ...answer, status: entry?.state === 'sent' ? 'already-sent' : 'resumed', letter: `notes/${sentBefore.replace(/\.md$/, '')}`, delivery_id: deliveryId, for_library_id: remote.library_id, for_library_card: remote.library_card, postbox };
  }

  const captured = captureVerb(['letters', '--for', remote.seat, '--library', remote.library_id, '--why', 'for-seat', '--body', envelope.text], workspace, { literal: true });
  if (captured.refusal !== null) refuse(captured.refusal);
  const value = captured.value as Record<string, PsJsonValue>;
  return {
    ...answer,
    status: 'sent-or-queued',
    letter: value['page'] ?? null,
    delivery_id: value['delivery_id'] ?? null,
    for_library_id: value['for_library_id'] ?? null,
    for_library_card: value['for_library_card'] ?? null,
    postbox: value['postbox'] ?? null,
  };
}

// --- receive -------------------------------------------------------------------------------------------------------

type StageName = 'page' | 'pointer' | 'close';

interface ReceiveRecord {
  schema: 1;
  kind: 'kickoff-receive';
  kickoff_id: string;
  letter: string;
  hub: string;
  sha256: string;
  bytes: number;
  from_library_card: string;
  /** The sending Library's id as the letter names it (kickoffs/s167 row 2): what the letter says, not a verified sender. */
  from_library_id?: string;
  /** The earlier Kickoff the envelope says this one supersedes (kickoffs/s272 row 1), when it names one. */
  supersedes?: string;
  identities: { pages: string[]; letter: string };
  stages: { name: StageName; state: 'pending' | 'done'; proof: string | null }[];
  created_utc: string;
  completed_utc: string | null;
}

function utcSeconds(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
}

function recordFile(workspace: string, id: string): string {
  return path.join(workspace, 'internal', 'kickoffs', `${id}.json`);
}

/** SELF-TEST ONLY (`LIBRARY_KICKOFF_FAULT=after:<stage>` or `after:pointer-write`): the receive stops there, as a crash would. */
function fault(point: string): void {
  if ((process.env['LIBRARY_KICKOFF_FAULT'] ?? '') === `after:${point}`) refuse(`LIBRARY_KICKOFF_FAULT: kickoff receive stopped after ${point}.`);
}

function complete(workspace: string, record: ReceiveRecord, name: StageName, proof: string): void {
  const stage = record.stages.find((row) => row.name === name)!;
  stage.state = 'done';
  stage.proof = proof;
  if (record.stages.every((row) => row.state === 'done')) record.completed_utc = utcSeconds();
  writeAtomicText(recordFile(workspace, record.kickoff_id), JSON.stringify(record, null, 2) + '\n');
  fault(name);
}

/**
 * The shown lines of a Hub's `## Next`, or null when its `_project.md` text has none: `hub edit`'s own reading
 * (`nextShownLines`, kickoffs/s213-r5 row 2), so a line in a fence or an HTML comment is no pointer here either.
 */
function nextLines(text: string): string[] | null {
  return nextShownLines(toLines(text))?.map((line) => line.text) ?? null;
}

/**
 * This seat's own Hub and its `## Next` lines, fenced code left out (kickoffs/s213 rows 7 and 8): what
 * `kickoff check --open` reads. Refused when there is no seat, no Hub, the Hub is closed, or it has
 * no `## Next`.
 */
export function seatHubNext(workspace: string): { hub: string; lines: string[] } {
  const { hub } = seatAndHub(workspace, 'check --open');
  checkBeforeReading(workspace);
  const next = nextLines(fs.readFileSync(path.join(workspace, 'collection', 'projects', hub, '_project.md'), 'utf8'));
  if (next === null) refuse(`projects/${hub}/_project has no ## Next section, so it holds no Run pointer.`);
  return { hub, lines: next };
}

/** A Markdown heading line of any level (up to three spaces of indent). */
const HEADING_LINE = /^ {0,3}#{1,6}(?:[ \t]|$)/;

/**
 * The unfenced lines of a page's `## Handback` section, or null when it has none. The section ends at the next top-level
 * (`# `) or same-level (`## `) heading (kickoffs/s287-r3 row 1); `### ` headings inside it stay part of it.
 */
function handbackLines(text: string): string[] | null {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const fenced = fencedLineMask(lines);
  const start = lines.findIndex((line, index) => !fenced[index] && /^##[ \t]+Handback[ \t]*$/.test(line));
  if (start < 0) return null;
  const body: string[] = [];
  for (let index = start + 1; index < lines.length; index++) {
    if (fenced[index]) continue;
    if (/^ {0,3}#{1,2}(?:[ \t]|$)/.test(lines[index]!)) break;
    body.push(lines[index]!);
  }
  return body;
}

/**
 * THE OUTCOMES HANDBACKS HAVE USED (kickoffs/s287-r2 row 2): the loop's own four and `done`, and the words older Handbacks
 * wrote (`built`, `committed`, `measured`, `landed`, `pull request open`). A Handback with no Outcome line that says
 * `State: completed` has handed back as well.
 */
const HANDBACK_OUTCOME = /^(pull request open|pushed|published|parked|stopped|done|built|committed|measured|landed)\b/;

/**
 * What a page's `## Handback` says the attempt ended as: null when it has no Handback. The first Outcome line decides,
 * plain, bulleted or bold (`Outcome: **parked at ...**`, `- Outcome: **published**, ...`); a word outside the known list
 * is malformed. Without one, a `State: completed` line reads `completed`, another State is malformed, a `Ran:` line (the
 * fixed form begun without its Outcome) is malformed, and a Handback written in prose alone reads `written in prose`; an
 * empty Handback, or one holding only headings, is empty.
 */
export function handbackOutcome(text: string): { outcome: string } | { problem: 'malformed' | 'empty' } | null {
  const body = handbackLines(text);
  if (body === null) return null;
  const said = (pattern: RegExp) => {
    for (const line of body) {
      const found = pattern.exec(line.replace(/\*\*/g, ''))?.[1];
      if (found !== undefined) return found.replace(/`/g, '').trim().toLowerCase();
    }
    return null;
  };
  const outcome = said(/^(?:[-*][ \t]+)?Outcome:[ \t]*(.*)$/);
  if (outcome !== null) {
    const word = HANDBACK_OUTCOME.exec(outcome)?.[1];
    return word ? { outcome: word } : { problem: 'malformed' };
  }
  const state = said(/^(?:[-*][ \t]+)?State:[ \t]*(.*)$/);
  if (state !== null) return /^completed\b/.test(state) ? { outcome: 'completed' } : { problem: 'malformed' };
  if (said(/^(?:[-*][ \t]+)?Ran:(.*)$/) !== null) return { problem: 'malformed' };
  // Prose needs body text: headings alone (`### Needs you`) are an empty Handback (kickoffs/s287-r3 row 1).
  return body.some((line) => line.trim() !== '' && !HEADING_LINE.test(line)) ? { outcome: 'written in prose' } : { problem: 'empty' };
}

/** The `## Next` lines that name the Kickoff's link, ticked or not. */
function pointerLines(workspace: string, hub: string, link: string): string[] {
  const next = nextLines(fs.readFileSync(path.join(workspace, 'collection', 'projects', hub, '_project.md'), 'utf8'));
  if (next === null) refuse(`projects/${hub}/_project has no ## Next section for the Kickoff's pointer. Nothing was written.`);
  return next.filter((line) => line.includes(link));
}

/**
 * The ids (lower case) of the Kickoffs a Hub's `## Next` still holds an unticked pointer to: a `- [ ]` line naming
 * `[[projects/<hub>/kickoffs/<id>]]`, the link `pointerLines` finds. Never a refusal: a Hub with no `_project.md` or no
 * `## Next` has none pending (kickoffs/s180 row 2(f); `notebooklinks.ts` reads every other Kickoff page as history).
 */
export function pendingKickoffIds(workspace: string, hub: string): Set<string> {
  const ids = new Set<string>();
  let text: string;
  try {
    text = fs.readFileSync(path.join(workspace, 'collection', 'projects', hub, '_project.md'), 'utf8');
  } catch {
    return ids;
  }
  const prefix = `[[projects/${hub}/kickoffs/`.toLowerCase();
  for (const line of nextLines(text) ?? []) {
    if (!/^\s*- \[ \]/.test(line)) continue;
    const lower = line.toLowerCase();
    for (let at = lower.indexOf(prefix); at >= 0; at = lower.indexOf(prefix, at + 1)) {
      const id = /^[^\]|/]+/.exec(lower.slice(at + prefix.length))?.[0];
      if (id) ids.add(id);
    }
  }
  return ids;
}

/**
 * A Kickoff's revision number: its header's `Revision: **r<n>**` line (`docs/kickoff-template.md`), else the `-r<n>` its
 * id ends with, else 1, the first revision.
 */
export function kickoffRevision(id: string, text: string): number {
  const stated = /^Revision:\s*\*\*r(\d+)\*\*/m.exec(text)?.[1] ?? /-r(\d+)$/.exec(id)?.[1];
  return stated === undefined ? 1 : Number(stated);
}

function unticked(line: string): string {
  return line.replace(/^(\s*- )\[[ xX]\]/, '$1[ ]');
}

export async function kickoffReceive(options: { letter: string }, workspace: string): Promise<Record<string, PsJsonValue>> {
  const letter = `notes/${kickoffId(options.letter, 'notes', 'receive')}`;
  const { seat, hub } = seatAndHub(workspace, 'receive');
  assertShelfBookOpen(workspace, LETTERS, 'receiving a Kickoff with deskpost kickoff receive', seat);
  const book = getShelfBook(workspace, LETTERS);
  const letterFile = path.join(book.notesPath, `${letter.substring('notes/'.length)}.md`);
  if (!fs.existsSync(letterFile)) refuse(`There is no letter ${letter} in the letters Book. Nothing was written.`);
  const letterText = fs.readFileSync(letterFile, 'utf8');
  const fields = noteFrontmatter(letterText);
  if (fields.get('for_seat') !== seat) refuse(`${letter} is addressed to ${fields.get('for_seat') || 'no seat'}, not to this seat (${seat}). Nothing was written.`);
  // WHAT THE POSTBOX FLAGGED IS NEVER A WORK ORDER (kickoffs/s167 row 2; the audit's B1). Its verdicts are read where it
  // filed them, before any record, page or pointer: a damaged body or a stale address is the sender's to send again.
  if (fields.get('postbox_damaged') === 'true') {
    refuse(`${letter} is filed postbox_damaged: the Postbox found its body does not match the digest the delivery carries, so it may have changed on the way. Ask the sender to send the Kickoff again. Nothing was written.`);
  }
  if (fields.get('stale_delivery') === 'true') {
    refuse(`${letter} is filed stale_delivery: it was addressed to an earlier seat named ${seat}, not this one. Ask the sender to send the Kickoff again. Nothing was written.`);
  }
  const seatId = readSeatRegistry(path.join(workspace, '.claude')).find((row) => row.seat === seat)?.seatId ?? '';
  if (!seatId || fields.get('for_seat_id') !== seatId) {
    refuse(`${letter} is for seat id ${fields.get('for_seat_id') || 'none'}, and this seat (${seat}) is ${seatId || 'not in the seat registry'}: it was addressed to an earlier seat of that name. Ask the sender to send the Kickoff again. Nothing was written.`);
  }
  // THE HASH FIRST: a payload that is not the one sent is refused before anything is written.
  const envelope = parseEnvelope(keptBody(letterText));
  const id = envelope.id;
  const supersedes = envelope.supersedes;
  const card = fields.get('from_library_card') ?? '';
  const libraryId = fields.get('from_library_id') ?? '';
  const link = `[[projects/${hub}/kickoffs/${id}]]`;
  // THE POINTER READS AS A POSTED ONE (PLAN-hub-redesign.md A1-02; kickoffs/s213 row 4): its revision and the page's
  // sha256, so a builder can match its standing yes against it, then where it came from.
  const pointer = `- [ ] Run ${id}: ${link} (r${kickoffRevision(id, envelope.payload)}, sha256 \`${envelope.sha256}\`, from ${card || 'this Library'})`;
  const pagePath = `projects/${hub}/kickoffs/${id}`;
  const pageFile = path.join(workspace, 'collection', 'projects', hub, 'kickoffs', `${id}.md`);

  // THE POINTER IT SUPERSEDES (kickoffs/s272 row 1): `Run <old id>:` in `## Next`, ticked or not. Exactly one is needed,
  // judged before the receive record is made, so a refused follow-up sent again with the right id is no other letter's;
  // an unticked one is ticked by the same plan that adds the new pointer, and one already ticked is left as it is.
  const oldKey = supersedes === undefined ? null : `Run ${supersedes}:`;
  // A Run pointer to that Kickoff's own page, as `hub edit --supersedes` reads one (a Kickoff id is lowercase letters,
  // digits and hyphens, so it needs no escaping); its first part, the key and the link, is what the fallback tick matches.
  const oldPointer = new RegExp(`^- \\[ \\] (${oldKey} \\[\\[projects/[^\\]/]+/kickoffs/${supersedes}(?:\\|[^\\]]*)?\\]\\])`);
  const oldLines = (): string[] => oldKey === null ? [] : (nextLines(fs.readFileSync(path.join(workspace, 'collection', 'projects', hub, '_project.md'), 'utf8')) ?? [])
    .filter((line) => oldPointer.test(unticked(line).trim()));
  const judgeOld = (): 'none' | 'tick' | 'ticked' => {
    if (oldKey === null) return 'none';
    const lines = oldLines();
    if (lines.length === 0) {
      refuse(`${letter} carries the Kickoff ${id} as superseding ${supersedes}, but ## Next on projects/${hub}/_project holds no ${oldKey} pointer to tick. Ask the sender to send ${id} again with the right --supersedes id, or without it. Nothing was written.`);
    }
    if (lines.length > 1) refuse(`## Next on projects/${hub}/_project names ${oldKey} ${lines.length} times: ${lines.join(' | ')}. Nothing was written.`);
    return /^\s*- \[ \]/.test(lines[0]!) ? 'tick' : 'ticked';
  };
  const oldTicked = (): boolean => oldKey === null || (oldLines().length === 1 && /^\s*- \[[xX]\]/.test(oldLines()[0]!));
  const file = recordFile(workspace, id);
  let record: ReceiveRecord;
  if (fs.existsSync(file)) {
    record = JSON.parse(fs.readFileSync(file, 'utf8')) as ReceiveRecord;
    if (record.letter !== letter || record.sha256 !== envelope.sha256 || record.hub !== hub || record.supersedes !== supersedes) {
      refuse(`internal/kickoffs/${id}.json records the Kickoff ${id} from ${record.letter} (sha256 ${record.sha256}) on projects/${record.hub}, not ${letter} (sha256 ${envelope.sha256}) on projects/${hub}. Nothing was written.`);
    }
  } else {
    if (fields.get('review') !== 'pending') refuse(`${letter} is already closed, and no receive of it is recorded here. Nothing was written.`);
    judgeOld();
    record = {
      schema: 1,
      kind: 'kickoff-receive',
      kickoff_id: id,
      letter,
      hub,
      sha256: envelope.sha256,
      bytes: envelope.bytes,
      from_library_card: card,
      from_library_id: libraryId,
      ...(supersedes === undefined ? {} : { supersedes }),
      identities: { pages: [pagePath], letter },
      stages: [{ name: 'page', state: 'pending', proof: null }, { name: 'pointer', state: 'pending', proof: null }, { name: 'close', state: 'pending', proof: null }],
      created_utc: utcSeconds(),
      completed_utc: null,
    };
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(record, null, 2) + '\n', { encoding: 'utf8', flag: 'wx' });
  }
  const done = (name: StageName): boolean => record.stages.find((row) => row.name === name)!.state === 'done';
  const pageMatches = (): boolean => fs.existsSync(pageFile) && pageComparisonSha256(fs.readFileSync(pageFile, 'utf8')) === envelope.sha256;
  const stagesRun: string[] = [];
  const noteAttempt = (outcome: 'refused' | 'completed') =>
    noteKickoffReceive(workspace, seat, seatId, letter, hub, envelope.sha256, outcome);
  const pointerMatches = (): boolean => {
    const lines = pointerLines(workspace, hub, link);
    return lines.length === 1 && unticked(lines[0]!) === pointer;
  };
  const judge = (lines: string[]): 'absent' | 'present' => {
    if (lines.length === 0) return 'absent';
    if (lines.length > 1) refuse(`## Next on projects/${hub}/_project names ${link} ${lines.length} times: ${lines.join(' | ')}. Nothing was written.`);
    if (unticked(lines[0]!) !== pointer) refuse(`## Next on projects/${hub}/_project already names ${link} with other text: ${lines[0]}. It was not changed.`);
    return 'present';
  };
  const pointerArgs = (): string[] => [`projects/${hub}`, '--mode', 'append-section', '--section', 'Next', '--content', pointer,
    ...(judgeOld() === 'tick' ? ['--supersedes', oldKey!] : [])];

  // THE POINTER'S REFUSALS BEFORE THE PAGE (kickoffs/s198 row 1): a pointer the stage would refuse (the same link with
  // other text, or a Run line over `hub edit`'s pending cap: one, or three on a dev Hub, appended last; kickoffs/s213
  // row 4) leaves no Kickoff page and no stage done.
  // A FULL QUEUE NAMES ITS REMEDY AND THE WAY BACK (kickoffs/s219 row 4): `hub edit`'s Run-pointer refusal names the
  // `check-item` and `--supersedes` commands; receive passes it on with the one command it takes to try again.
  const pointerEdit = async (args: string[]): ReturnType<typeof hubEdit> => {
    try { return await hubEdit(args, workspace); } catch (error) {
      const message = (error as Error).message ?? '';
      if (/^## Next (?:holds one pending Run pointer|on a dev Hub holds at most three pending Run pointers), and this edit would leave /.test(message)) {
        noteAttempt('refused');
      }
      if (/pending Run pointer/.test(message)) refuse(`${message} Then run deskpost kickoff receive ${letter} again.`);
      throw error;
    }
  };
  if (!done('pointer') && judge(pointerLines(workspace, hub, link)) === 'absent') await pointerEdit([...pointerArgs(), '--preflight']);

  if (!done('page')) {
    if (fs.existsSync(pageFile)) {
      if (!pageMatches()) {
        refuse(`${pagePath} is already on this Hub and its bytes are not the Kickoff's (sha256 ${pageComparisonSha256(fs.readFileSync(pageFile, 'utf8'))}, not ${envelope.sha256}): it was not overwritten. Nothing was written.`);
      }
    } else {
      hubNewPage({ slug: hub, page: `kickoffs/${id}`, content: envelope.payload, contentPath: '', title: `Kickoff ${id}`, seat: undefined, preflight: false, lockTimeout: 20, received: true }, workspace);
      if (!pageMatches()) refuse(`${pagePath} was written but does not hash to ${envelope.sha256}.`);
    }
    complete(workspace, record, 'page', `${pagePath} sha256 ${envelope.sha256}`);
    stagesRun.push('page');
  }

  if (!done('pointer')) {
    if (judge(pointerLines(workspace, hub, link)) === 'absent') {
      // THE CHECK AND THE APPEND BOUND TOGETHER: the preflight's plan id is over the page this check reads, and the apply
      // refuses a page that changed after it, so no other writer's pointer slips in between.
      const args = pointerArgs();
      const preview = await pointerEdit([...args, '--preflight']);
      const pageNow = fs.readFileSync(path.join(workspace, 'collection', 'projects', hub, '_project.md'), 'utf8');
      if (pageComparisonSha256(pageNow) !== preview['current_sha256']) refuse(`projects/${hub}/_project changed while the pointer was being planned. Run deskpost kickoff receive ${letter} again.`);
      if (judge(pointerLines(workspace, hub, link)) === 'absent') {
        await pointerEdit([...args, '--plan-id', String(preview['plan_id'])]);
        fault('pointer-write');
      }
    }
    // THE OLD POINTER TICKED BEFORE THE STAGE IS DONE: when the new pointer was already there (another writer added it
    // between this receive's reads), the old one is ticked by its own check-item plan, bound to the page as checked and
    // matched by its key and link. A tick that cannot be made, or lands elsewhere, leaves the command that makes it by hand.
    let tickProblem = '';
    if (!oldTicked() && judgeOld() === 'tick') {
      const tickArgs = [`projects/${hub}`, '--mode', 'check-item', '--section', 'Next', '--match-text', oldPointer.exec(unticked(oldLines()[0]!).trim())![1]!];
      try {
        const tickPlan = await hubEdit([...tickArgs, '--preflight'], workspace);
        await hubEdit([...tickArgs, '--plan-id', String(tickPlan['plan_id'])], workspace);
      } catch (error) {
        tickProblem = ` (${(error as Error).message})`;
      }
    }
    if (!oldTicked()) {
      refuse(`## Next on projects/${hub}/_project still holds ${oldKey} unticked beside ${id}'s pointer${tickProblem}. Tick it (deskpost hub edit ${hub} --mode check-item --section Next --match-text "${oldKey}"), then run deskpost kickoff receive ${letter} again.`);
    }
    // THE STAGE IS DONE ON A READ TAKEN AFTER EVERY WRITE IT MADE.
    const seen = pointerLines(workspace, hub, link);
    if (seen.length !== 1 || unticked(seen[0]!) !== pointer) refuse(`## Next on projects/${hub}/_project does not hold exactly the one pointer ${pointer}.`);
    complete(workspace, record, 'pointer', oldKey === null ? seen[0]! : `${seen[0]!} | ${oldLines()[0]!.trim()}`);
    stagesRun.push('pointer');
  }

  if (!done('close')) {
    // BOTH ON DISK FIRST: the letter is the last thing to change.
    if (!pageMatches()) refuse(`${pagePath} no longer hashes to ${envelope.sha256}, so ${letter} was left open.`);
    if (!pointerMatches()) refuse(`## Next on projects/${hub}/_project no longer holds the one pointer, so ${letter} was left open.`);
    if (!oldTicked()) refuse(`## Next on projects/${hub}/_project no longer holds ${oldKey} ticked, so ${letter} was left open.`);
    const now = noteFrontmatter(fs.readFileSync(letterFile, 'utf8'));
    if (now.get('review') !== 'done') {
      const closed = lettersCloseVerb([letter, '--note', `kickoff receive: ${pagePath} written and its Run pointer added`], workspace);
      if (closed.refusal !== null) {
        // A failed rollback can leave Book changes that even a later receive cannot verify.
        if (!closed.refusal.includes('. Rollback: FAILED:')) noteAttempt('refused');
        refuse(closed.refusal);
      }
    }
    complete(workspace, record, 'close', `${letter} review: done`);
    stagesRun.push('close');
  }

  if (stagesRun.length) {
    const closedText = fs.readFileSync(letterFile, 'utf8');
    const closedFields = noteFrontmatter(closedText);
    if (!pageMatches() || !pointerMatches() || !oldTicked() || closedFields.get('review') !== 'done' ||
        closedFields.get('for_seat_id') !== seatId || keptBody(closedText) !== keptBody(letterText)) {
      refuse(`Could not verify the received Kickoff ${pagePath}, its Run pointer${oldKey === null ? '' : `, the ticked ${oldKey} pointer`} and the close of ${letter}.`);
    }
    noteAttempt('completed');
  }
  return {
    schema: 1,
    operation: 'Receive a Kickoff',
    status: stagesRun.length === 0 ? 'already-received' : 'received',
    kickoff: pagePath,
    sha256: envelope.sha256,
    bytes: envelope.bytes,
    pointer,
    ...(oldKey === null ? {} : { supersedes: supersedes!, superseded_pointer: oldLines()[0]?.trim() ?? null }),
    letter,
    from_library_card: card || null,
    from_library_id: libraryId || null,
    record: `internal/kickoffs/${id}.json`,
    stages_run: stagesRun,
    next: `Run the Kickoff from its pointer: its OPEN takes one yes over ${pagePath} at sha256 ${envelope.sha256}.`,
  };
}
