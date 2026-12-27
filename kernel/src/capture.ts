/**
 * The three additive Book writers: capture a note, add a page, graduate a topic.
 *
 * ONE PIECE OF MACHINERY AGAIN, WHICH IS WHY THEY ARE ONE FILE. Each of them is create-only -- it
 * can bring a page into existence and can never change or remove one -- so none of them costs a
 * `plan_id`. What replaces the approval is different for each, and the difference is the whole
 * design:
 *
 *   CAPTURE IS UNGATED AND NEEDS NO OPEN BOOK. A note that costs a confirmation stops being
 *   written down, and nothing here can lose existing material. The Book's CATALOG ENTRY is the
 *   protection instead: only a Book carrying `- **Kind:** capture` accepts notes, so unvetted
 *   material can never land in a curated one.
 *
 *   ADDING A PAGE TO A CURATED BOOK REQUIRES THE DESK (ADR-0001). Choosing where a page belongs in
 *   a curated Book is a curatorial act, and having opened the Book is the evidence that somebody
 *   made that choice.
 *
 *   GRADUATING A TOPIC IS THE SAME ACT, REPEATED AND RESUMABLE. Its preflight binds the whole set
 *   into one digest, so a source edited between attempts invalidates the earlier journal rather
 *   than resuming against material that has since moved.
 *
 * EVERY PAGE GOES THROUGH THE SAME WINDOW AS THE DESTRUCTIVE WRITERS: the Book's lock, prior state
 * journaled before the first write -- the new page's prior ABSENCE, so a rollback deletes it rather
 * than leaving it behind -- a readback that proves what landed, and the Discovery manifest
 * generation committed LAST, where it cannot throw a landed page away.
 *
 * A captured note records the seat that wrote it and the conversation it came out of, read the way
 * `Add-ShelfNote.ps1` reads it: the newer of the seat's binding and its advisory activity record.
 * Until S14's second half this was a hardcoded empty string, because a workspace carrying a committed
 * binding was refused at this kernel's seat resolver -- and that also dropped the conversation a
 * LAUNCHER records in activity.json at a seat named by LIBRARY_SEAT, which never needed a binding.
 */

import * as fs from 'node:fs';
import { checkLetterGo, letterGo } from './lettergo.ts';
import { readMarker } from './workspace.ts';
import { assertShelfBookOpen, splitNoteFrontmatter } from './triage.ts';
import { randomUUID } from 'node:crypto';
import * as path from 'node:path';
import type { PsJsonValue } from './psjson.ts';
import { parseArguments } from './argv.ts';
import { createOutboxEntry, newDeliveryId, inboxPath, payloadDigest, removeOutboxEntry, resolveRemoteSeat, sendAfterCapture, postboxCache, checkBeforeReading } from './postbox.ts';
import type { OutboxEntry, PostboxFiling, RemoteAddress } from './postbox.ts';
import { resolveContentPath } from './contentpath.ts';
import { argumentTable } from './verbs.ts';
import { inlineCutWarning } from './inlinecut.ts';
import { enterBookLock, exitBookLock, type BookLock } from './locks.ts';
import { reservedPages, createRecord, completeStage, noteAtReservedPath, recover, listOutstanding, blocksReportAllocation, type IntentRecord, type IntentBook } from './intent.ts';
import { filedLetterFiles, filedLettersSince, findNote, isFiled, tidyLetterBox } from './letterfiling.ts';
import { deliveryNote, reportStageRunner, changeSentReport, incomingConflict } from './reportsend.ts';
import { assertNoSeatRename } from './seatpaths.ts';
import { restoreBookJournal, trimCommittedCaptureJournal, writeBookJournal } from './journal.ts';
import {
  completeBookMutation,
  enterBookMutation,
  undoBookMutation,
  type BookMutation,
} from './mutation.ts';
import { pageComparisonSha256, sha256OfBytes, sha256OfText } from './sha.ts';
import { writeAtomicText } from './fsx.ts';
import { changeCounts, fillTimePlaceholders, hasTimePlaceholders, TIME_PLACEHOLDER_NOTE, writeTimeWarning } from './hubedit.ts';
import { unfilledPlaceholderRefusal } from './collectionpage.ts';
import { foldedMapLines, linkLabel, planTopicIndexLine, readMap, topicIndexPage, type MapPage, type TopicIndexPlan } from './maplines.ts';
import {
  ABSENT,
  markCompiled,
  readCompiledMap,
  renderSourceList,
  SOURCE_LIST_FILE,
  sourceListBlock,
  sourceListSha256,
  validateSourceList,
  type SourceList,
} from './booksources.ts';
import { rawBatchOwner } from './rawowners.ts';
import { archiveRecordPath, getShelfBook, listFilesRecursive, readUtf8, type ShelfBook } from './shelfbook.ts';
import { assertSeatMayClose, departmentNameForText, isAddressedTo, isThisLibrary, isWrittenBy, noteFrontmatter, parseShelfNote, seatNameForText, setNoteField, shelfNotes, whyRefusal, type SeatIncarnation, type ShelfNoteRow } from './shelfnote.ts';
import { idsOf, incarnationOf, pastNameRefusal, readSeatIdentityView, seatIncarnation, type SeatIdentityView } from './seatincarnation.ts';
import { departmentProblem, destinationOf, readSeatMetadata } from './seatmeta.ts';

/** Said by a capture that records no why (S73 row 3), word for word as Add-ShelfNote.ps1 says it. */
const WHY_MISSING_NEXT =
  " This note records no why. Before the Holding Shelf, try the seat's own Hub (hub edit --mode new-page), a Book, " +
  'or the Notebook, and record a why category when none of them fits.';
import { deskEntriesForSeat, resolveSeatName, seatDirectoryNames } from './seatdesk.ts';
import { getSeatClaimState, launcherHoldsSeatForThisAgent } from './seatclaim.ts';
import { seatMessageAddress } from './conversation.ts';
import { captureBookRows, seatConversationRecord } from './desk.ts';
import { notebookScope } from './notebooklayout.ts';
import { assertInsideRoot, convertToBookPagePath, lexists, renderPageBody, type RenderedPage } from './pagepath.ts';
import { collectionBookSlugs } from './collectionbooks.ts';
import { parseBookRoot } from './places.ts';
import { quoteSharedCommandPath } from './sharedwrite.ts';
import { isLocalBackend } from './basicmemory.ts';
import { localDate } from './localdate.ts';
import { releaseTuple } from './programroot.ts';
import { controlCharacterInLine, strayControlCharacter, strayControlRefusal } from './controlchars.ts';

/** The schema version `Write-LibraryResult -Json` stamps on every helper document. */
const LIBRARY_OUTPUT_SCHEMA = 1;
const LOCK_TIMEOUT_SECONDS = 20;

export interface WriterResult {
  refusal: string | null;
  value: PsJsonValue | null;
}

class Refusal extends Error {}

function refuse(message: string): never {
  throw new Refusal(message);
}

function stateDirectory(workspace: string): string {
  return path.join(workspace, '.claude');
}

function workspaceRelative(workspace: string, file: string): string {
  return file.substring(workspace.length).replace(/^[\\/]+/, '').replace(/\\/g, '/');
}

function writeUtf8(file: string, text: string): void {
  writeAtomicText(file, text);
}

/** `yyyy-MM-ddTHH:mm:ssZ`, which is what `[DateTimeOffset]::UtcNow.ToString(...)` writes. */
function utcStamp(now = new Date()): string {
  return now.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/**
 * `yyyy-MM-dd` on this machine's own calendar: the note file name's stamp, as a reader would say the day
 * (S50, the reader's ruling). `captured:` stays the UTC instant; only the name is local.
 */
// --- shared page grammar ---------------------------------------------------------------------------

// The page grammar and the body rule live in pagepath.ts, which every page writer imports (S67).

/**
 * The exact bytes a Shelf Book page write will store, and the title it will carry. Shared with the
 * topic writer rather than reimplemented, because that writer's idempotence test -- "this page is
 * already here and identical, so that entry is done" -- is only true if it compares against what a
 * single-page write would actually produce.
 */
function convertToShelfPageBody(body: string, title: string): RenderedPage {
  return renderPageBody(body, title);
}

function convertToNoteSlug(title: string): string {
  let slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (slug.length > 60) slug = slug.substring(0, 60).replace(/^-+|-+$/g, '');
  if (!slug.trim()) refuse('Title must contain at least one letter or digit.');
  return slug;
}

/** Render the exact saved note, including capture's heading for a headingless body. */
export function renderCapturedPage(frontmatter: string[], body: string, title: string): { text: string; body: string } {
  const heading = /^#[ \t]+(.+?)[ \t]*$/m.exec(body);
  const keepsHeading = heading !== null && heading.index === 0 && /[a-zA-Z0-9]/.test(heading[1]!);
  const renderedBody = keepsHeading ? body + '\n' : `# ${title}\n\n` + body + '\n';
  return { text: frontmatter.join('\n') + '\n\n' + renderedBody, body: renderedBody };
}

/** Publish complete bytes exclusively; a hard link cannot replace a page already there. */
function publishFiledPage(full: string, text: string): void {
  const temporary = path.join(path.dirname(full), `.${path.basename(full)}.${randomUUID()}.tmp`);
  fs.writeFileSync(temporary, text, { encoding: 'utf8', flag: 'wx' });
  try { fs.linkSync(temporary, full); }
  finally { fs.unlinkSync(temporary); }
}

export interface ConflictCopyCapture {
  page: string;
  text: string;
  digest: string;
  published: (step: 'page' | 'index' | 'manifest') => void;
}

/** A conflict copy owns a fixed path and saved rendering, never a newly allocated note name. */
function captureConflictCopy(workspace: string, copy: ConflictCopyCapture): WriterResult {
  let lock: BookLock | null = null;
  try {
    const stray = strayControlRefusal(copy.text, 'The saved conflict copy');
    if (stray !== null) refuse(stray);
    if (!/^notes\/[a-z0-9][a-z0-9.-]*$/.test(copy.page) || sha256OfText(copy.text) !== copy.digest) refuse('The saved conflict copy path or text digest is invalid. Nothing was written.');
    const book = getShelfBook(workspace, 'letters');
    if (!book.isCapture || !book.takesLetters) refuse('The letters Book must accept captured letters before a conflict copy can be filed. Nothing was written.');
    const full = path.join(book.wikiPath, copy.page + '.md');
    lock = enterBookLock(workspace, book.bookRoot, LOCK_TIMEOUT_SECONDS);
    if (letterReservations(book).has(copy.page)) refuse('The conflict copy name belongs to letter history.');
    // Check before opening a mutation: a different whole page never becomes dirty because we refused it.
    if (fs.existsSync(full) && sha256OfText(readUtf8(full)) !== copy.digest) refuse('The fixed conflict copy page already contains different text. Nothing more was written.');
    const mutation = enterBookMutation({workspace, slug: book.slug, bookRoot: book.bookRoot, reason: 'Capture a saved conflict copy', lock});
    writeBookJournal({workspace, bookRoot: book.bookRoot, operation: 'Capture a saved conflict copy', paths: [full, path.join(book.wikiPath, '_index.md')]});
    fs.mkdirSync(book.notesPath, {recursive: true});
    if (!fs.existsSync(full)) publishFiledPage(full, copy.text);
    if (sha256OfText(readUtf8(full)) !== copy.digest) refuse('The saved conflict copy did not read back identically. Resume the operation.');
    copy.published('page');
    if (process.env['LIBRARY_POSTBOX_FAULT'] === 'conflict-after-page') refuse('LIBRARY_POSTBOX_FAULT: stopped after conflict page publish.');
    updateShelfNoteIndex(book);
    copy.published('index');
    if (process.env['LIBRARY_POSTBOX_FAULT'] === 'conflict-after-index') refuse('LIBRARY_POSTBOX_FAULT: stopped after conflict index regeneration.');
    const result = completeBookMutation(mutation);
    if (result.status !== 'committed') refuse(result.summary);
    copy.published('manifest');
    if (process.env['LIBRARY_POSTBOX_FAULT'] === 'conflict-after-manifest') refuse('LIBRARY_POSTBOX_FAULT: stopped after conflict manifest completion.');
    return {refusal: null, value: {status: 'captured', page: copy.page, manifest: result.summary}};
  } catch (error) {
    // This is a saved operation, not an ordinary capture rollback. Keep its whole page for resume.
    return {refusal: (error as Error).message, value: null};
  } finally { exitBookLock(lock); }
}

/** Link once under the original Book's lock, journalling its current bytes and index. */
export function linkConflictCopy(workspace: string, filedPage: string, copyPage: string): void {
  if (!/^(notes|reviewed)\/[a-z0-9][a-z0-9./-]*$/.test(filedPage) || filedPage.split('/').some(p=>p==='.'||p==='..') || !/^notes\/[a-z0-9][a-z0-9.-]*$/.test(copyPage)) refuse('The saved conflict link paths are invalid.');
  const book = getShelfBook(workspace, 'letters');
  if (!book.isCapture || !book.takesLetters) refuse('The letters Book must accept captured letters before its conflict copy can be linked. Nothing was written.');
  const full = path.join(book.wikiPath, filedPage + '.md');
  const lock = enterBookLock(workspace, book.bookRoot, LOCK_TIMEOUT_SECONDS);
  let mutation: BookMutation | null = null, journal: string | null = null;
  try {
    // An archived original is immutable. The conflict copy carries the reverse link.
    if (letterAddresses(book).some(row => row.original === filedPage || row.page === filedPage)) return;
    const before = readUtf8(full), existing = noteFrontmatter(before).get('conflict_copy');
    mutation = enterBookMutation({workspace, slug: book.slug, bookRoot: book.bookRoot, reason: 'Link a conflict copy', lock});
    journal = writeBookJournal({workspace, bookRoot: book.bookRoot, operation: 'Link a conflict copy', paths: [full, path.join(book.wikiPath, '_index.md')]}).journalPath;
    const after = existing === copyPage ? before : setNoteField(before, 'conflict_copy', copyPage);
    if (after !== before) writeAtomicText(full, after);
    if (readUtf8(full) !== after) refuse('The conflict copy link did not read back identically.');
    updateShelfNoteIndex(book);
    const result = completeBookMutation(mutation);
    if (result.status !== 'committed') { mutation = null; refuse(result.summary); }
    mutation = null;
  } catch (error) {
    if (mutation !== null) { const rollback = runRollback(journal); settle(mutation, rollback); if (rollback.startsWith('FAILED')) throw new Error((error as Error).message + '; ' + rollback); }
    throw error;
  } finally { exitBookLock(lock); }
}


// --- reader maps -----------------------------------------------------------------------------------

/**
 * Whether this map is one nothing but a generator wrote. A map a reader has CURATED carries
 * sections and annotations, and regenerating it would destroy real work -- so a curated map is
 * appended to and the drift is reported instead of enforced.
 */
function testGeneratedReaderMap(file: string): boolean {
  if (!fs.existsSync(file)) return true;
  for (const line of readUtf8(file).split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (/^#\s/.test(trimmed)) continue;
    if (/^-\s+\[\[[^\]]+\]\]\s*$/.test(trimmed)) continue;
    return false;
  }
  return true;
}

function bookPageRelatives(wikiPath: string): string[] {
  return listFilesRecursive(wikiPath)
    .filter((file) => file.toLowerCase().endsWith('.md'))
    .map((file) => file.substring(wikiPath.length).replace(/^[\\/]+/, '').replace(/\\/g, '/'))
    .filter((relative) => !['_book.md', '_index.md'].includes(relative));
}

/**
 * Every page on disk that no reader-map link reaches, with ONE HOP through any topic index the root
 * map names: a Book may reach its pages hierarchically, and a flat check would report a deliberate
 * structure as drift.
 */
function getUnlistedBookPages(book: ShelfBook): string[] {
  const mapPath = path.join(book.wikiPath, '_index.md');
  if (!fs.existsSync(mapPath)) return [];
  const text = readUtf8(mapPath);
  const reachable = [text];
  const seen = new Set<string>();
  for (const hit of text.matchAll(/\[\[([^\]|]+)/g)) {
    const target = hit[1]!.trim();
    if (!/(?:^|\/)_index$/.test(target) || seen.has(target)) continue;
    seen.add(target);
    const indexPath = path.join(book.wikiPath, ...(target + '.md').split('/'));
    if (fs.existsSync(indexPath)) reachable.push(readUtf8(indexPath));
  }
  const all = reachable.join('\n');
  return bookPageRelatives(book.wikiPath).filter(
    (relative) => !all.includes(`[[${relative.substring(0, relative.length - 3)}`),
  );
}

/** What a reader map calls a page: its first H1, which is exactly what the manifest stores. */
function readerMapLabel(content: string, relative: string): string {
  const heading = /^#[ \t]+(.+?)[ \t]*$/m.exec(content.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, ''));
  if (heading && /[a-zA-Z0-9]/.test(heading[1]!)) return heading[1]!.trim();
  return relative.substring(0, relative.length - 3);
}

/**
 * The generated map's text, from the pages on disk: a topic's reached pages folded under its index (D4, `maplines.ts`).
 * `folded_topics` counts the topic lines that stand for pages.
 */
function shelfBookIndexText(book: ShelfBook): { text: string; pageCount: number; foldedTopics: number } {
  const relatives = bookPageRelatives(book.wikiPath);
  const pages: MapPage[] = relatives.map((relative) => {
    const text = readUtf8(path.join(book.wikiPath, ...relative.split('/')));
    return { page: relative.substring(0, relative.length - 3), label: readerMapLabel(text, relative), text };
  });
  const folded = foldedMapLines(pages, (page) => page);
  const links = ['- [[_book|Book metadata and limits]]'].concat(folded.lines);
  return { text: `# ${book.title} - Reader Map\n\n` + links.join('\n') + '\n', pageCount: relatives.length, foldedTopics: folded.foldedTopics };
}

/** Regenerated from the pages on disk, so a generated map can never drift from what the Book holds. */
export function updateShelfBookIndex(book: ShelfBook): { pageCount: number } {
  const built = shelfBookIndexText(book);
  writeUtf8(path.join(book.wikiPath, '_index.md'), built.text);
  return { pageCount: built.pageCount };
}

/**
 * One link added to a CURATED map without touching a character of what is already there. The target
 * is the identity, not the rendered line: every map written before labels became titles carries
 * `- [[<page>|<page>.md]]`, and comparing whole lines would append a second link to a page already
 * listed.
 */
function addShelfBookIndexLink(book: ShelfBook, page: string, label: string): void {
  const mapPath = path.join(book.wikiPath, '_index.md');
  const pageTitle = label.trim() ? label.trim() : page;
  const link = `- [[${page}|${pageTitle}]]`;
  if (!fs.existsSync(mapPath)) {
    writeUtf8(mapPath, `# ${book.title} - Reader Map\n\n` + link + '\n');
    return;
  }
  const text = readUtf8(mapPath);
  if (text.includes(`[[${page}|`) || text.includes(`[[${page}]]`)) return;
  const lineEnding = text.endsWith('\r\n') ? '\r\n' : '\n';
  const content = text.replace(/(?:\r?\n[ \t]*)+$/, '');
  const lastLine = /[^\r\n]*$/.exec(content)![0];
  const separator = !content ? lineEnding : /^[ \t]*-/.test(lastLine) ? lineEnding : lineEnding + lineEnding;
  writeUtf8(mapPath, content + separator + link + lineEnding);
}

/** The note `--supersedes` names, which must exist and which the seat rule must let this seat close (row 4). */
function supersededNote(book: ShelfBook, page: string, seat: SeatIncarnation): ShelfNoteRow {
  const note = findNote(book, page);
  if (!note) refuse(`--supersedes names ${page}, and Book '${book.slug}' has no such note. Nothing was captured.`);
  if (book.slug === 'reports' && note.review !== 'done' && note.fromLibraryId && note.fromLibraryId !== note.localLibraryId) {
    refuse('close it with review and an outcome first; a closed note can then be filed');
  }
  assertSeatMayClose(note, { slug: book.slug, closedBy: book.closedBy ?? 'any' }, seat, null, refuse);
  return note;
}

function stampLetterCloseProof(text: string, seat: SeatIncarnation): string {
  const stamped = setNoteField(setNoteField(text, 'closed_by_seat_id', seat.seatId || null), 'closed_read_hash', null);
  return setNoteField(stamped, 'closed_read_hash', sha256OfText(stamped.replace(/\r\n/g, '\n')));
}

/**
 * The letter must belong to this seat as recipient, or as writer for a sent copy being closed.
 * A pending letter can be closed once. An answer can link to an already closed letter, and repeat
 * close requires incarnation and text proof. Both mutation paths check eligibility under the lock.
 */
// Addresses remain stable across tidy and archive. The archive is immutable to letter writers.
export type LetterAddress = {
  slug: string; page: string; original: string; sha256: string; delivery: string; sent: boolean;
};

export function letterLookupFile(book: ShelfBook): string {
  return path.join(path.dirname(book.wikiPath), '_letter-addresses.json');
}

export function letterAddresses(book: ShelfBook): LetterAddress[] {
  if (book.bookRoot !== 'shelf/letters') return [];
  const file = letterLookupFile(book);
  if (!fs.existsSync(file)) {
    const archive = path.resolve(book.wikiPath,'../../_archive');
    if (fs.existsSync(archive) && fs.readdirSync(archive).some(slug=>/^letters-\d{4}-\d{2}(?:-\d+)?$/.test(slug)))
      throw new Error('Letter archive address lookup is missing.');
    return [];
  }
  const rows = JSON.parse(readUtf8(file)) as LetterAddress[];
  const names = new Set<string>(), deliveries = new Set<string>();
  for (const row of rows) {
    const deliveryKey = String(row.sent) + ':' + row.delivery;
    if (row.delivery && deliveries.has(deliveryKey)) throw new Error('Ambiguous archived delivery.');
    deliveries.add(deliveryKey);
    if (!/^letters-\d{4}-\d{2}(?:-\d+)?$/.test(row.slug) ||
        !/^(?:notes|reviewed\/\d{4}-\d{2})\/[a-z0-9][a-z0-9.-]*$/.test(row.page) ||
        row.original !== 'notes/' + path.posix.basename(row.page) || names.has(row.original) ||
        !/^[a-f0-9]{64}$/.test(row.sha256) || typeof row.delivery !== 'string' || typeof row.sent !== 'boolean')
      throw new Error('Invalid or ambiguous letter archive lookup.');
    names.add(row.original);
  }
  // Refuse a reappeared name consistently, including on read and delivery paths.
  const folders = [book.notesPath];
  const reviewed = path.join(book.wikiPath,'reviewed');
  if (fs.existsSync(reviewed)) for (const entry of fs.readdirSync(reviewed,{withFileTypes:true})) {
    if (entry.isDirectory()) folders.push(path.join(reviewed,entry.name));
  }
  for (const folder of folders) if (fs.existsSync(folder)) for (const file of fs.readdirSync(folder)) {
    if (file.endsWith('.md') && names.has('notes/' + file.slice(0,-3)))
      throw new Error('Ambiguous active and archived letter: ' + file);
  }
  return rows;
}

export function archiveOpenCommand(slug: string): string {
  return 'deskpost desk open book ' + slug + ' --location shelf --shelf archive';
}

export function archivedLetter(book: ShelfBook, row: LetterAddress): ShelfNoteRow {
  const file = path.resolve(book.wikiPath, '../../_archive', row.slug, 'wiki', row.page + '.md');
  if (sha256OfBytes(fs.readFileSync(file)) !== row.sha256) throw new Error('Archived letter differs from its reservation.');
  const note = parseShelfNote(path.basename(file), file, readUtf8(file));
  if (note.review !== 'done' || (noteFrontmatter(readUtf8(file)).get('delivery_id') ?? '') !== row.delivery ||
      row.sent !== (!note.fromLibraryId || note.fromLibraryId === note.localLibraryId))
    throw new Error('Archived letter identity differs from its reservation.');
  return { ...note, page: row.page };
}

/** The names letter history owns. An ordinary capture asks `isFiled` for its one new name instead of listing them all. */
export function letterReservations(book: ShelfBook, withFiled = true): Set<string> {
  const names = new Set(letterAddresses(book).map(row => row.original));
  if (book.bookRoot === 'shelf/letters') {
    for (const file of listFilesRecursive(path.join(book.wikiPath, 'reviewed'))) {
      if (/\.md$/i.test(file)) names.add('notes/' + path.basename(file).replace(/\.md$/i, ''));
    }
  }
  if (withFiled) for (const { page } of filedLetterFiles(book)) names.add(page);
  return names;
}

function historicalLetter(book: ShelfBook, page: string, seat: SeatIncarnation, routing = false): ShelfNoteRow | undefined {
  const row = letterAddresses(book).find(item => item.original === page || item.page === page);
  if (row) {
    const workspace = path.resolve(book.wikiPath, '../../..');
    if (!deskEntriesForSeat(stateDirectory(workspace), seat.seat, 'books').includes('shelf/_archive/' + row.slug))
      refuse('The destination Book is closed. Run ' + archiveOpenCommand(row.slug));
    if (routing) refuse('An archived letter cannot be routed. Nothing was captured.');
    return archivedLetter(book, row);
  }
  const files = listFilesRecursive(path.join(book.wikiPath, 'reviewed')).filter(file =>
    path.basename(file) === path.posix.basename(page) + '.md' &&
    (page.startsWith('notes/') || file === path.join(book.wikiPath, page + '.md')));
  if (files.length > 1 || (files.length && page.startsWith('notes/') &&
      fs.existsSync(path.join(book.wikiPath,page + '.md'))))
    refuse('Ambiguous historical letter address. Nothing was changed.');
  if (files.length === 1) {
    const file = files[0]!;
    const note = parseShelfNote(path.basename(file), file, readUtf8(file));
    if (note.review === 'done') return { ...note, page };
  }
  return undefined;
}

function closableLetter(book: ShelfBook, page: string, seat: SeatIncarnation, flag: '--answers' | '--routes' | 'letters close', allowOwnClose = false): ShelfNoteRow {
  const act = flag === '--answers' ? 'answer' : flag === '--routes' ? 'route' : 'close';
  // `letters close` WRITES NO NOTE (kickoffs/s108 ruling 2), so its refusals say nothing was closed.
  const nothing = flag === 'letters close' ? 'Nothing was closed.' : 'Nothing was captured.';
  const note = historicalLetter(book, page, seat, flag === '--routes') ?? findNote(book, page);
  if (!note) refuse(`${flag} names ${page}, and Book '${book.slug}' has no such note. ${nothing}`);
  if (note.malformed.length) {
    refuse(
      `${page} carries frontmatter this program does not trust (${note.malformed.join(', ')}), so ${flag} refuses it: ` +
        `repair the note's frontmatter by hand, or close it with triage. ${nothing}`,
    );
  }
  // A SENT COPY IS A LETTER TO ANOTHER LIBRARY (kickoffs/s236 row 7, self-review): in this Library the note is the
  // recipient's only copy, and the sender closing it would take it off their list unanswered.
  const ownSentCopy = flag === 'letters close' && note.forSeat !== null && !!note.forLibraryId &&
    !isThisLibrary(note.forLibraryId, note.localLibraryId) && isWrittenBy(note, seat);
  if (!isAddressedTo(note, seat) && !ownSentCopy) {
    refuse(
      note.forSeat === seat.seat
        ? `${page} was addressed to an earlier seat named '${seat.seat}' (its for_seat_id is not this seat's), so this seat cannot ${act} it. ${nothing}`
        : note.forSeat
          ? `${page} is a letter for seat '${note.forSeat}', not for this seat '${seat.seat}', so this seat cannot ${act} it. ${nothing}`
          : `${page} is addressed to no seat, so it is not a letter ${flag} can ${act}. ${nothing}`,
    );
  }
  if (note.review === 'done') {
    if (flag === '--answers') return note;
    // A direct close or an answer records the closer's incarnation and the exact closed text.
    const text = note.text.replace(/\r\n/g, '\n');
    const head = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(text)?.[1] ?? '';
    const ids = [...head.matchAll(/^closed_by_seat_id:[ \t]*([^\n]*)$/gm)].map(match => match[1]!.trim());
    const hashes = [...head.matchAll(/^closed_read_hash:[ \t]*([^\n]*)$/gm)].map(match => match[1]!.trim());
    const ownClose = /^[0-9a-f]{32}$/.test(seat.seatId) &&
      ids.length === 1 && ids[0] === seat.seatId && hashes.length === 1 &&
      hashes[0] === sha256OfText(setNoteField(text, 'closed_read_hash', null));
    if (!ownClose || (flag === 'letters close' && !allowOwnClose)) {
      const reason = ownClose ? 'closed meanwhile by this seat' : ids.length === 0 || hashes.length === 0 ? 'no proof of this seat closing it (including a triage close)'
        : ids.length === 1 && ids[0] !== seat.seatId ? 'closed by another seat' : 'changed text or invalid close proof';
      refuse(`${page} is already closed (review: done), so ${flag} refuses it. Reason: ${reason}. ${nothing}`);
    }
    // CLOSED BY THIS SEAT'S ANSWER (s236-r2 row 4): a repeat close is a no-op, and a route is refused as already
    // closed, never told the letter was reopened.
    if (note.answeredBy) {
      if (flag === 'letters close') return note;
      refuse(`${page} is already closed (review: done) by this seat's answer, so ${flag} refuses it. ${nothing}`);
    }
  }
  if (note.answeredBy || note.routedTo) {
    refuse(`${page} was reopened and still carries ${note.answeredBy ? 'answered_by' : 'routed_to'}: reopen is for triage, not for a second ${act}; write a new letter. ${nothing}`);
  }
  return note;
}

/**
 * WHOM AN ANSWER REACHES, KNOWN OR REFUSED (kickoffs/s98 row 1): the letter's `origin_seat`, the first asker, through any
 * number of routes, and only while the registry still names that incarnation: the letter carries `origin_seat_id` and
 * the row of `origin_seat` has that `seat_id`. The reply's `for_seat_id` is this validated id, never a later lookup.
 */
function knownAsker(note: ShelfNoteRow, view: SeatIdentityView): SeatIncarnation {
  const fallbacks = `Write a plain letter --for <seat> that names ${note.page}, or close it with a triage review. Nothing was captured.`;
  if (!note.originSeat || !note.originSeatId) {
    refuse(`${note.page} records no asker's seat_id (a letter written before 1.3.8, or by no seat), so --answers cannot know whom its answer reaches. ${fallbacks}`);
  }
  // THE ASKER BY THE IDENTITY PROJECTION (kickoffs/s103 row 3): found by its `origin_seat_id`, and the reply addressed to
  // its CURRENT name with that id, which is the recorded name until a rename.
  const asker = incarnationOf(view, note.originSeat, note.originSeatId, 'letters');
  if (asker.outcome !== 'live') {
    refuse(`${note.page}'s asker, seat '${note.originSeat}', is not the seat this Library's registry now names: it was retired, or retired and created again under that name. ${fallbacks}`);
  }
  return { seat: asker.current_name!, seatId: note.originSeatId, view };
}

/**
 * SELF-TEST ONLY (`LIBRARY_CAPTURE_ASKER_FAULT=recreate`, as `LIBRARY_SEAT_START_FAULT` is): the asker is retired and
 * created again between the check and the write, as a race with `seat retire` would leave it. Its registry row keeps its
 * slug and gets a new `seat_id`, so the reply's validated id is the stale delivery doctor names (plan, Risks).
 */
function recreateAskerForTest(workspace: string, seat: string): void {
  const file = path.join(stateDirectory(workspace), 'seats', '_registry.json');
  const parsed = JSON.parse(readUtf8(file)) as { seats: Record<string, unknown>[] };
  for (const row of parsed.seats) if (row['seat'] === seat) row['seat_id'] = randomUUID().replace(/-/g, '');
  writeAtomicText(file, JSON.stringify(parsed, null, 4) + '\n');
}

/** HOP LIMIT 3 (kickoffs/s98 row 2): a letter routed three times goes to the reader, never a fourth seat. */
function assertHopsLeft(note: ShelfNoteRow): void {
  const hops = note.hops ?? 0;
  if (hops + 1 > 3) {
    refuse(`${note.page} has been routed ${hops} times already, and a letter is routed at most 3 times: ask the reader where it should go. Nothing was captured.`);
  }
}

/**
 * THE FIRST ASKER OF A ROUTED LETTER, AS RECORDED (kickoffs/s98 row 2): its `origin_seat` and `origin_seat_id`, or for a
 * letter written before 1.3.8 its `from_seat` and no id. A value that is not a seat name is recorded as missing.
 */
function routedOrigin(note: ShelfNoteRow): SeatIncarnation & { libraryId: string; deliveryId: string } {
  // THE FIRST ASKER'S LIBRARY AND DELIVERY, CARRIED UNCHANGED THROUGH EVERY HOP (kickoffs/s121 row 10; plan item 3).
  const library = { libraryId: note.originLibraryId ?? '', deliveryId: note.originDeliveryId ?? '' };
  const seat = note.originSeat ?? note.fromSeat ?? '';
  if (!/^[a-z0-9][a-z0-9-]*$/.test(seat)) return { seat: '', seatId: '', ...library };
  return { seat, seatId: note.originSeat ? note.originSeatId ?? '' : '', ...library };
}

/**
 * A ROUTED LETTER'S BODY (kickoffs/s98 row 2; PLAN-seats-team.md session 3 item 2): a provenance line the PROGRAM writes,
 * from validated fields with the letter preface's own sanitizing (`seatNameForText`), so it can carry no writer's text;
 * then the router's own text; then the original's body, verbatim, under `## Original letter`.
 */
function routedBody(original: ShelfNoteRow, page: string, router: string, origin: string, body: string): string {
  const text = original.text.replace(/\r\n/g, '\n');
  const close = text.startsWith('---\n') ? text.indexOf('\n---\n', 3) : -1;
  const originalBody = (close >= 0 ? text.slice(close + 5) : text).replace(/^\n+/, '').replace(/\s+$/, '');
  const link = /^notes\/[a-z0-9][a-z0-9.-]*$/.test(page) ? `\`${page}\`` : '(a letter of this Book)';
  const to = original.forDepartment
    ? `to department ${departmentNameForText(original.forDepartment)}, resolved to ${seatNameForText(original.forSeat)}`
    : `to seat ${seatNameForText(original.forSeat)}`;
  const provenance = `Originally from seat ${seatNameForText(origin)} (claimed by its capture, not proof), ${to}; routed by ${seatNameForText(router)} from ${link}.`;
  return `${provenance}\n\n${body.replace(/\s+$/, '')}\n\n## Original letter\n\n${originalBody}\n`;
}

/** The `wiki/reviewed/<yyyy-mm>` folders that hold a month map, oldest first. */
export function reviewedMonths(book: ShelfBook): string[] {
  const root = path.join(book.wikiPath, 'reviewed');
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) return [];
  return fs
    .readdirSync(root, { withFileTypes: true })
    .filter((item) => item.isDirectory() && /^\d{4}-\d{2}$/.test(item.name) && fs.existsSync(path.join(root, item.name, '_index.md')))
    .map((item) => item.name)
    .sort();
}

/** A capture Book's map is REGENERATED from the notes on disk, so it can never drift. */
export function updateShelfNoteIndex(book: ShelfBook): { pendingCount: number } {
  const notes = shelfNotes(book);
  const byCapturedDescending = (left: ShelfNoteRow, right: ShelfNoteRow): number =>
    left.captured < right.captured ? 1 : left.captured > right.captured ? -1 : 0;
  const pending = notes.filter((note) => note.review !== 'done').sort(byCapturedDescending);
  const reviewed = notes.filter((note) => note.review === 'done').sort(byCapturedDescending);
  // A REPORT ITS FILING SEAT AMENDED OR WITHDREW (kickoffs/s130 row 3; ADR-0083), marked after its title in a Book that
  // takes no letters: "(updated <date>)" while pending, "(withdrawn)" once closed with a closed_note. A letter's
  // closed_note is its recipient's, so a Book that takes letters marks nothing.
  const mark = (note: ShelfNoteRow): string =>
    book.takesLetters ? '' : note.review !== 'done' ? (note.updated ? ` (updated ${note.updated.slice(0, 10)})` : '') : note.closedNote ? ' (withdrawn)' : '';
  const lines = [`# ${book.title} - Reader Map`, '', '- [[_book|Book metadata and limits]]', '', '## Pending review', ''];
  if (!pending.length) lines.push('- Nothing is waiting for review.');
  else if (!book.takesLetters) for (const note of pending) lines.push(`- [[${note.page}|${note.title}]]${mark(note)} - captured ${note.captured}`);
  else {
    // A BOOK THAT TAKES LETTERS GROUPS THEM BY RECIPIENT (S77 row 3, ADR-0062), seats in name order and then any note
    // addressed to no seat, so a recipient finds its own at once. `Update-ShelfNoteIndex` writes the same lines. THE
    // GROUP IS THE RECIPIENT'S CURRENT NAME by the identity projection (kickoffs/s103 row 3), which is the recorded name
    // until a rename; a letter it finds no live seat for stays under the name it was written to.
    const workspace = path.resolve(book.wikiPath, ...book.bookRoot.split('/').map(() => '..'), '..');
    const view = readSeatIdentityView(stateDirectory(workspace));
    const groupOf = (note: ShelfNoteRow): string => {
      if (!note.forSeat) return '';
      const found = incarnationOf(view, note.forSeat, note.malformed.length ? null : note.forSeatId, 'letters');
      return found.outcome === 'live' && !note.malformed.length ? found.current_name! : note.forSeat;
    };
    const recipients = [...new Set(pending.map(groupOf))].sort((left, right) => (left === '' ? 1 : right === '' ? -1 : left < right ? -1 : left > right ? 1 : 0));
    recipients.forEach((recipient, index) => {
      if (index) lines.push('');
      lines.push(recipient ? `### For ${recipient}` : '### For no seat', '');
      for (const note of pending.filter((row) => groupOf(row) === recipient)) lines.push(`- [[${note.page}|${note.title}]] - captured ${note.captured}`);
    });
  }
  lines.push('', '## Reviewed', '');
  if (reviewed.length) for (const note of reviewed) lines.push(`- [[${note.page}|${note.title}]]${mark(note)} - captured ${note.captured}`);
  else lines.push('- No note has been reviewed yet.');
  // THE MONTHS `shelf tidy` MOVED CLOSED NOTES INTO (S77 row 1), newest first, and only when there is one, so a Book
  // never tidied keeps its map byte for byte. `Update-ShelfNoteIndex` writes the same lines.
  const months = reviewedMonths(book).reverse();
  if (months.length) {
    lines.push('', '## Tidied', '');
    for (const month of months) lines.push(`- [[reviewed/${month}/_index|Notes reviewed in ${month}]]`);
  }
  writeUtf8(path.join(book.wikiPath, '_index.md'), lines.join('\n') + '\n');
  return { pendingCount: pending.length };
}

// --- the body a writer was given -------------------------------------------------------------------

function resolveBody(workspace: string, contentPath: string | undefined, inline: string | undefined, what: string): {
  body: string;
  source: string;
} {
  const hasPath = contentPath !== undefined && contentPath.trim() !== '';
  const hasInline = inline !== undefined && inline.trim() !== '';
  if (hasPath && hasInline) refuse('Give either --content-path or --body, not both.');
  if (!hasPath && !hasInline) {
    refuse(`A ${what} needs a body: pass --content-path <file> (preferred for prose) or --body <text>.`);
  }
  // NO STRAY CONTROL CHARACTER REACHES A NOTE OR A PAGE (kickoffs/s94 row 3): capture and book add-page, before any write.
  const clean = (body: string, given: string) => {
    const stray = strayControlRefusal(body, given);
    if (stray !== null) refuse(stray);
    return body;
  };
  if (!hasPath) return { body: clean(inline!, '--body'), source: '(inline)' };
  // A body is often a scratch file outside the workspace, so an absolute path is taken as given and a relative one is
  // read by the one rule every writer shares (contentpath.ts): the working directory first, then the Library's folder.
  const full = resolveContentPath(workspace, contentPath!);
  if (!fs.existsSync(full) || !fs.statSync(full).isFile()) refuse(`--content-path ${contentPath} was not found (resolved to ${full}).`);
  return { body: clean(readUtf8(full), `--content-path ${contentPath}`), source: contentPath! };
}

/** A `--body` the Windows shim may have cut short (S66, the S64 Report): `inlinecut.ts` says how it is seen. */
function inlineBodyWarning(argv: string[], source: string, body: string): string | null {
  if (source !== '(inline)') return null;
  return inlineCutWarning(argv, 'body', body, 'pass it with --content-path <file>.');
}

function settle(mutation: BookMutation | null, rollback: string): void {
  // Cleared only when the Book is provably back to the state the committed manifest describes.
  // After a rollback that FAILED the Book's state is unknown, and dirty is the only honest answer.
  if (mutation !== null && !rollback.startsWith('FAILED')) undoBookMutation(mutation);
}

function runRollback(journalPath: string | null, extra?: () => void): string {
  if (journalPath === null) return 'not required';
  try {
    restoreBookJournal(journalPath);
    if (extra) extra();
    return 'complete and verified';
  } catch (error) {
    return `FAILED: ${(error as Error).message}`;
  }
}

/**
 * A CAPTURE BOOK'S MAP, REGENERATED FROM THE NOTES ON DISK NOW (kickoffs/s109 ruling 8; PLAN-seat-identity.md section 2,
 * "Then the letters maps"): under the Book's own lock and mutation journal, with a manifest generation committed, exactly
 * as a capture regenerates it. Idempotent, so a rename's `--resume` may run it again. Throws with the rollback's word.
 */
export function regenerateCaptureMap(workspace: string, slug: string): void {
  const book = getShelfBook(workspace, slug);
  const mapPath = path.join(book.wikiPath, '_index.md');
  let lock: BookLock | null = null;
  let journalPath: string | null = null;
  let mutation: BookMutation | null = null;
  try {
    lock = enterBookLock(workspace, book.bookRoot, LOCK_TIMEOUT_SECONDS);
    mutation = enterBookMutation({ workspace, slug: book.slug, bookRoot: book.bookRoot, reason: 'Regenerate the letters map after a seat rename', lock });
    journalPath = writeBookJournal({ workspace, bookRoot: book.bookRoot, operation: 'Regenerate the letters map after a seat rename', paths: [mapPath] }).journalPath;
    updateShelfNoteIndex(book);
    completeBookMutation(mutation);
    mutation = null;
  } catch (error) {
    const rollback = runRollback(journalPath);
    settle(mutation, rollback);
    throw new Error(`the map of '${slug}' was not regenerated: ${(error as Error).message}. Rollback: ${rollback}`);
  } finally {
    exitBookLock(lock);
  }
}

// --- capture ---------------------------------------------------------------------------------------

/**
 * `library capture <book> --title <t> --body <b>` -- `tools/Add-ShelfNote.ps1`.
 *
 * UNGATED BY DESIGN AND THEREFORE NOT ALLOWED TO BE FRAGILE. The manifest generation is committed
 * last and its failure is reported rather than thrown: a note that landed stays landed even when
 * its manifest cannot be written, which leaves the Book reading dirty and Discovery refusing to
 * describe it -- a rebuild rather than a lost note.
 */
export function captureVerb(
  argv: string[],
  workspace: string,
  // INTERNAL, NEVER A CLI FLAG (kickoffs/s104 row 3, D6): lines a caller in this program adds to the note's frontmatter,
  // after every line capture writes itself. `doctor --report` records `doctor_check` and `doctor_digest` with it.
  // THE POSTBOX'S FILING ROUTE (kickoffs/s123 row 3; PLAN-many-libraries.md Stage 1 items 3 and 5), never a flag: a letter
  // delivered from another Library, filed with the author its sending Library named (`from_seat_source: postbox`) and
  // only when no letter here carries its delivery id, checked under the Book's lock.
  // THE LITERAL ROUTE (kickoffs/s159 row 2; PLAN-cross-office-build-loop.md step 2.1), never a flag: `kickoff send`'s letter
  // is written as given, with no `{now}` or `{today}` filled, so a Kickoff reaches the other office byte for byte.
  internal: { conflictCopy?: ConflictCopyCapture; extraFrontmatter?: [string, string][]; postbox?: PostboxFiling; mode?: 'original' | 'filing' | 'generated'; literal?: boolean } = {},
): WriterResult {
  if (internal.conflictCopy) return captureConflictCopy(workspace, internal.conflictCopy);
  const filing = internal.postbox ?? null;
  const mode = filing !== null ? 'filing' : internal.mode ?? 'original';
  // THE LETTER HERE THAT CARRIES A DELIVERY ID (kickoffs/s123 rows 3 and 4), read from each note's own frontmatter: with
  // `sent`, one this Library sent (the asker's copy an answer closes); without, one filed here from another Library.
  const letterWithDeliveryId = (book: ShelfBook, deliveryId: string, sent: boolean): ShelfNoteRow | null =>
    deliveryNote(book, deliveryId, sent);
  for (const [key, value] of [...(internal.extraFrontmatter ?? []), ...(filing?.fields ?? [])]) {
    if (!/^[a-z][a-z0-9_]*$/.test(key) || /[\r\n]/.test(value) || controlCharacterInLine(value) !== null) {
      return { refusal: `An internal frontmatter line '${key}' is not one plain line; nothing was captured.`, value: null };
    }
  }
  const parsed = parseArguments(argv, argumentTable('capture'));
  try {
    // THE AUTHOR IS RESOLVED, NEVER TYPED (ADR-0062): a seat a caller could type would let any shell file under
    // another seat's name. Refused for every Book, before anything is read.
    if (parsed.options.has('seat') || parsed.flags.has('seat')) {
      refuse("library capture does not take --seat: the writing seat is resolved from this session's binding or launcher, never typed, so no shell can file under another seat's name. Nothing was captured.");
    }
    // ONE LINE EACH (kickoffs/s98 row 0; PLAN-seats-team.md session 3 item 0): every option but --body's text lands in the
    // note's frontmatter or its heading, where a line break would start a field no writer wrote, so a control character
    // in any of them is refused before anything is read, as a seat card's is (S96 ruling 3).
    for (const [name, value] of parsed.options) {
      if (name === 'body') continue;
      const stray = controlCharacterInLine(value);
      if (stray !== null) {
        refuse(`--${name} holds ${stray.name} (${stray.codePoint}): every capture option is one line of text with no control character, since it is written into the note's frontmatter or heading. Nothing was captured.`);
      }
    }
    // A LETTER TAKES ONE ADDRESS (kickoffs/s98 row 0): a seat and a department may share a name, so the two never share a flag.
    const given = (name: string): boolean => parsed.options.has(name) || parsed.flags.has(name);
    if (given('for') && given('for-department')) {
      refuse('--for and --for-department are two addresses, and a letter takes one: --for <seat> names a seat, --for-department <department> reaches its orchestrator. Nothing was captured.');
    }
    // AN ANSWER IS ADDRESSED BY THE LETTER IT ANSWERS, and closes it (kickoffs/s98 row 1, PLAN-seats-team.md's flag matrix).
    if (given('answers') && (given('for') || given('for-department'))) {
      refuse("--answers addresses the reply to the letter's first asker, so it takes neither --for nor --for-department. Nothing was captured.");
    }
    if (given('answers') && given('supersedes')) {
      refuse('--answers and --supersedes each close a note, and one capture closes one: use one of them. Nothing was captured.');
    }
    // A ROUTE HANDS A LETTER ON TO ONE SEAT (kickoffs/s98 row 2): `--for <seat>` only, so `for_department` always means
    // the department a letter was addressed to; a hand-off to another department is a new letter that names the page.
    if (given('routes') && given('for-department')) {
      refuse('--routes takes --for <seat> only: a hand-off to another department is a new letter --for-department <department> that names the page, with no link. Nothing was captured.');
    }
    if (given('routes') && (given('answers') || given('supersedes'))) {
      refuse(`--routes and ${given('answers') ? '--answers' : '--supersedes'} each close a note, and one capture closes one: use one of them. Nothing was captured.`);
    }
    if (given('routes') && !given('for')) {
      refuse('--routes hands a letter on to one seat, named with --for: library capture letters --for <seat> --routes notes/<page> --title <t> --content-path <file>. Nothing was captured.');
    }
    // A LETTER TO ANOTHER LIBRARY (kickoffs/s123 row 2; plan item 4): `--for <seat> --library <id-or-card>`, one seat
    // there, never a department, a route or an answer (an answer finds its asker's Library itself).
    const library = (parsed.options.get('library') ?? '').trim();
    if (given('library')) {
      if (!library) refuse('--library names the Library a letter is for, by its id or its card: --for <seat> --library <id-or-card>. Nothing was captured.');
      if (!given('for') || given('for-department') || given('routes') || given('answers') || given('supersedes')) {
        refuse('--library takes --for <seat> only: a letter to another Library names one of its seats, and is never a department letter, a route, an answer or a supersession. Nothing was captured. To answer a letter from another Library, use --answers notes/<page> alone: it sends the reply home to the Library that asked, by itself.');
      }
    }
    if (filing !== null && (given('for') || given('for-department') || given('answers') || given('routes') || given('supersedes') || given('library'))) {
      refuse('A letter filed from the Postbox takes no address flag: its address is the delivered note\'s. Nothing was captured.');
    }
    const slug = parsed.positional[0] ?? 'holding';
    if (parsed.flags.has('local') && slug !== 'reports') refuse('--local keeps a Report here and is accepted only by capture reports. Nothing was captured.');
    if (given('go') && filing !== null) refuse('--go cannot be filed from the Postbox. Send without --go, or ask the reader in this conversation. Nothing was captured.');
    const title = (parsed.options.get('title') ?? '').trim();
    // --title IS NEEDED ONLY WHEN THE BODY HAS NO H1 (S67, game-admin's Report): the H1 names the note either way.

    const book = getShelfBook(workspace, slug);
    if (!book.isCapture) {
      refuse(
        `Shelf Book '${slug}' is not capture-enabled. Only a Book whose catalog entry carries '- **Kind:** capture' accepts notes.`,
      );
    }
    if (given('go') && (!book.takesLetters || !['for', 'for-department', 'answers', 'routes'].some(given))) refuse('--go needs a letters Book and a recipient. Send without --go, or ask the reader in this conversation. Nothing was captured.');
    if (!fs.existsSync(book.wikiPath)) refuse(`Capture Book '${slug}' has no pages directory at shelf/${slug}/wiki.`);

    const { body, source } = filing !== null ? { body: filing.body, source: 'postbox' } : resolveBody(workspace, parsed.options.get('content-path'), parsed.options.get('body'), 'note');
    if (filing !== null) {
      const stray = strayControlRefusal(body, `postbox ${filing.deliveryId}`);
      if (stray !== null) refuse(stray);
    }
    if (!body.trim()) refuse('The note body is empty; nothing was captured.');
    const bodyWarning = inlineBodyWarning(argv, source, body);
    const pathWarning = slug === 'reports' && /(?:[A-Za-z]:[\\/]|\/(?:config|home)\/)/.test(body)
      ? 'The Report names an absolute local path; the triaging Library may not be able to open it.' : null;

    // THE DATE THAT NAMES THE NOTE, when a caller planned it (S44): a triage batch binds the note's file name
    // into its approval and asserts this writer's own plan against it, so naming it by today made every
    // holding action in a batch planned for another date refuse. It names the file and nothing else.
    const captureDate = (parsed.options.get('capture-date') ?? '').trim();
    if (captureDate) {
      const [year, month, day] = captureDate.split('-').map(Number);
      const probe = new Date(Date.UTC(year!, month! - 1, day!));
      if (!/^\d{4}-\d{2}-\d{2}$/.test(captureDate) || probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month! - 1 || probe.getUTCDate() !== day) {
        refuse(`CaptureDate must be a calendar date written yyyy-MM-dd; '${captureDate}' is not one.`);
      }
    }

    // WHY THE NOTE IS HERE (S73 row 3): one closed category, recorded and never required. A capture without one still
    // lands; its result says so and names the homes to try first. A malformed one is refused, since that is the
    // option's grammar rather than a gate on saving.
    let why = (parsed.options.get('why') ?? '').trim();
    if (parsed.options.has('why')) {
      const malformed = whyRefusal(why);
      if (malformed !== null) refuse(malformed);
    }

    // A LETTER (S77 row 3, ADR-0062): `--for <seat>` addresses the note, writing `for_seat:`, and implies
    // `why: for-seat` unless an explicit --why says otherwise. Only a Book whose entry says `Letters: yes` takes it.
    let forSeat = (parsed.options.get('for') ?? '').trim();
    const refuseNoLetters = (flag: string): never =>
      refuse(
        `Shelf Book '${slug}' does not take letters (its catalog entry has no '- **Letters:** yes'), so it refuses ${flag}. ` +
          `A note for another seat is a letter: library capture letters --for <seat> --title <t> --content-path <file>. Nothing was captured.`,
      );
    if (parsed.options.has('for') || parsed.flags.has('for')) {
      if (!book.takesLetters) refuseNoLetters('--for');
      if (!forSeat) refuse('--for names the seat a letter is for: --for <seat>. Nothing was captured.');
    }
    if ((parsed.options.has('for') || parsed.flags.has('for')) && library) {
      // A SEAT OF ANOTHER LIBRARY IS NEVER LOOKED UP HERE: it must be in that Library's Postbox entry with its seat_id.
      if (!/^[a-z0-9][a-z0-9-]*$/.test(forSeat)) refuse(`--for '${forSeat}' is not a seat name. Nothing was captured.`);
      if (!why) why = 'for-seat';
    } else if (parsed.options.has('for') || parsed.flags.has('for')) {
      // THE RENAME BARRIER FIRST (kickoffs/s109 ruling 8): mid-rename, either name may have no folder yet.
      assertNoSeatRename(workspace, forSeat);
      // AN OLD NAME POINTS THE WAY (kickoffs/s110 ruling 5): a past name of a live seat is refused with its name now.
      const redirect = pastNameRefusal(stateDirectory(workspace), forSeat, 'captured');
      if (redirect !== null) refuse(redirect);
      const seats = seatDirectoryNames(stateDirectory(workspace));
      if (!seats.includes(forSeat)) {
        refuse(`--for '${forSeat}' names no seat in this Library. Seats: ${seats.length ? seats.join(', ') : '(none)'}. Nothing was captured.`);
      }
      if (!why) why = 'for-seat';
    }

    // A LETTER TO A DEPARTMENT (kickoffs/s98 row 0; PLAN-seats-team.md session 3 item 0; ADR-0069): resolved NOW, when the
    // letter is written, to the department's one orchestrator, so `for_seat` names a seat as on every other letter and
    // the reader's preface, the Desk count and the close rule need no second path. `for_department` keeps the address.
    let forDepartment = (parsed.options.get('for-department') ?? '').trim();
    let departmentDelivery: 'orchestrator' | 'only-seat' | '' = '';
    if (given('for-department')) {
      if (!book.takesLetters) refuseNoLetters('--for-department');
      if (!forDepartment) refuse('--for-department names the department a letter is for: --for-department <department>. Nothing was captured.');
      const problem = departmentProblem(forDepartment);
      if (problem !== null) refuse(`--for-department '${forDepartment}' is not a department name: ${problem}. Nothing was captured.`);
      // ONE DESTINATION (kickoffs/s110 ruling 7, ADR-0073): its orchestrator, else its only seat; none is refused, naming
      // the seats. Resolved once, here; nothing moves a letter after it is written.
      const projection = readSeatMetadata(stateDirectory(workspace));
      const destination = destinationOf(projection, forDepartment);
      if (destination.kind === 'none') {
        if (destination.groups) {
          const groups = destination.groups.map(({ department, destination: group }) => {
            if (group.kind === 'none') return `${department} (no destination)`;
            const role = group.kind === 'orchestrator' ? 'orchestrator' : 'only seat';
            return `${department} (${role}: ${group.seat})`;
          });
          refuse(`Department '${forDepartment}' has groups and no orchestrator of its own. Write to a group with --for-department ${forDepartment}/<group>. Groups: ${groups.join(', ')}. Nothing was captured.`);
        }
        if (!destination.seats.length) {
          const known = projection.departments.map((view) => view.department);
          refuse(`Department '${forDepartment}' has no seat in this Library, so a letter to it reaches no one. Departments: ${known.length ? known.join(', ') : '(none)'}. Write to a seat with --for <seat>. Nothing was captured.`);
        }
        refuse(
          `Department '${forDepartment}' has ${destination.seats.length} seats (${destination.seats.join(', ')}) and no orchestrator, so a letter to it has no one place to go. ` +
            'Describe one as its orchestrator, or write to a seat with --for <seat>. Nothing was captured.',
        );
      }
      forSeat = destination.seat;
      departmentDelivery = destination.kind;
      if (!why) why = 'for-seat';
    }

    // WHY_MISSING ONLY WHERE IT HELPS (S77 row 4, S73 parked item 2, kickoffs/s77 ruling 3): the "try a better home
    // first" advice is for a Book whose notes their writer closes. The Report Inbox (`Closed by: any`) is the right
    // home for what lands there, so it stays quiet. A Book with no line keeps saying it, as before the rule.
    const whyMissingSaid = book.closedByDeclared !== 'any';

    const now = new Date();
    const capturedAt = utcStamp(now);

    // WHICH SEAT WROTE THIS, RESOLVED AND NEVER ACCEPTED -- and it never blocks a capture. A
    // seatless capture records no seat rather than the string 'unknown': empty is the real
    // pre-identity value, and a placeholder would be a claim nobody made.
    const seatState = resolveSeatName({ stateDirectory: stateDirectory(workspace) });
    // A FILED LETTER'S AUTHOR IS THE ONE ITS SENDING LIBRARY NAMED (plan item 3; ADR-0080's fourth source word), taken
    // from the delivered note and never from a flag; capture still refuses a typed author.
    const fromSeat = filing !== null ? filing.fromSeat : seatState.status === 'named' ? seatState.seat! : '';
    const seatSource = filing !== null ? 'postbox' : fromSeat ? seatState.source! : seatState.status;
    const reportState = slug === 'reports' ? postboxCache(workspace).state : null;
    const reportPin = reportState?.['reports_triager'] as {library_id: string; seat: string; seat_id: string} | null | undefined;
    const externalTriager = !!reportPin && reportPin.library_id !== reportState?.['library_id'];
    const localReport = slug === 'reports' && parsed.flags.has('local');
    const dispatchReport = mode === 'original' && externalTriager && !!fromSeat && !localReport;
    const awaitingSender = mode !== 'filing' && externalTriager && !localReport && (mode === 'generated' || !fromSeat);
    // HOW THE AUTHOR WAS RESOLVED (S77 row 3, ADR-0062), in the resolver's own words and never as a proof: `binding`
    // from a committed binding, with no process walk; `launcher` from the environment while the launcher's claim token
    // and process check hold; `environment` from the environment alone. Nothing with no seat.
    const fromSeatSource = !fromSeat
      ? ''
      : filing !== null
        ? 'postbox'
        : seatState.source === 'binding'
        ? 'binding'
        : launcherHoldsSeatForThisAgent(stateDirectory(workspace), fromSeat)
          ? 'launcher'
          : 'environment';
    // THE CONVERSATION READ NEVER BLOCKS A CAPTURE: a damaged record is carried as no id rather than
    // a wrong one, as the oracle carries it.
    let sessionId = '';
    if (fromSeat && filing === null) {
      try {
        sessionId = seatConversationRecord(stateDirectory(workspace), fromSeat).sessionId;
      } catch {
        sessionId = '';
      }
    }

    if (filing !== null) {
      if (slug !== filing.book || (slug !== 'reports' && !book.takesLetters)) refuseNoLetters('a delivery from the Postbox');
      forSeat = filing.forSeat;
      if (!why) why = 'for-seat';
    }
    // A LETTER TO ANOTHER LIBRARY NEEDS A SEAT: its answer comes back to that seat (plan item 3).
    if (library && !fromSeat) refuse(`--library sends a letter whose answer comes back to its writer, so it needs a seat. ${seatState.message ?? ''} Nothing was captured.`.replace(/ +/g, ' '));

    // AN ANSWER (kickoffs/s98 row 1; PLAN-seats-team.md session 3 item 1): `--answers notes/<page>` writes a reply to the
    // letter's first asker and closes the letter `answered_by` the reply, as `--supersedes` closes and links. The Book is
    // open on this seat's Desk, this seat is the letter's recipient, it is pending without a link or already closed, and its asker is
    // the same incarnation the registry names now; the reply is stamped with that validated id.
    const answers = (parsed.options.get('answers') ?? '').trim().replace(/\\/g, '/').replace(/\.md$/i, '');
    let asker: SeatIncarnation | null = null;
    let remote: RemoteAddress | null = null;
    let answersDeliveryId = '';
    if (given('answers')) {
      if (!book.takesLetters) refuseNoLetters('--answers');
      if (!/^(?:notes|reviewed\/\d{4}-\d{2})\/[^/]+$/.test(answers)) refuse('--answers must name a letter of this Book as notes/<page>, for example notes/2026-10-07-a-question. Nothing was captured.');
      if (!fromSeat) refuse(`--answers names a letter, so it needs a seat. ${seatState.message ?? ''} Nothing was captured.`.replace(/ +/g, ' '));
      assertShelfBookOpen(workspace, slug, 'answering one of its letters with --answers', fromSeat);
      const view = readSeatIdentityView(stateDirectory(workspace));
      const answered = closableLetter(book, answers, seatIncarnation(stateDirectory(workspace), fromSeat, view), '--answers');
      // AN ASKER IN ANOTHER LIBRARY IS NEVER LOOKED UP HERE (kickoffs/s121 row 10, s123 row 4; plan item 3): the answer
      // goes back through the Postbox to the first asker's Library and seat as the letter records them, carrying the
      // asker's delivery id as `answers_delivery_id`, so the asker's Library closes its own copy when it files it.
      if (answered.originLibraryId && answered.originLibraryId !== answered.localLibraryId) {
        if (!answered.originSeat || !answered.originSeatId || !answered.originDeliveryId) {
          refuse(`${answered.page} was asked from another Library (${answered.originLibraryId}) and does not record its asker's seat, seat_id and delivery id, so --answers cannot address the answer. Close it with deskpost letters close. Nothing was captured.`);
        }
        try {
          remote = resolveRemoteSeat(workspace, answered.originLibraryId, answered.originSeat, answered.originSeatId);
        } catch (error) {
          refuse(`${answered.page} was asked from another Library (${answered.originLibraryId}), and its answer goes back through the Postbox: ${(error as Error).message.replace(/ Nothing was captured\.$/, '')} Close it with deskpost letters close, or route it to a seat here with --routes. Nothing was captured.`);
        }
        answersDeliveryId = answered.originDeliveryId;
        asker = { seat: answered.originSeat, seatId: answered.originSeatId };
      } else {
        asker = knownAsker(answered, view);
      }
      forSeat = asker.seat;
      if (!why) why = 'for-seat';
      if (remote === null && (process.env['LIBRARY_CAPTURE_ASKER_FAULT'] ?? '') === 'recreate') recreateAskerForTest(workspace, asker.seat);
    }

    // A ROUTE (kickoffs/s98 row 2; PLAN-seats-team.md session 3 item 2): `--for <seat> --routes notes/<page>` hands a
    // letter on, in its own Book (the page names a note of this Book, so material never crosses into a Book with another
    // audience), and closes it `routed_to` the new letter. The new letter keeps the department addressed and the first
    // asker AS RECORDED (nothing is looked up for it: routing certifies nothing about the asker), counts one more hop,
    // and carries a provenance line the program writes from validated fields, then the router's text, then the original.
    const routes = (parsed.options.get('routes') ?? '').trim().replace(/\\/g, '/').replace(/\.md$/i, '');
    let routed: ShelfNoteRow | null = null;
    if (given('routes')) {
      if (!book.takesLetters) refuseNoLetters('--routes');
      if (!/^notes\/[^/]+$/.test(routes)) refuse('--routes must name a letter of this Book as notes/<page>, for example notes/2026-10-07-a-question. Nothing was captured.');
      if (!fromSeat) refuse(`--routes names a letter, so it needs a seat. ${seatState.message ?? ''} Nothing was captured.`.replace(/ +/g, ' '));
      assertShelfBookOpen(workspace, slug, 'routing one of its letters with --routes', fromSeat);
      routed = closableLetter(book, routes, seatIncarnation(stateDirectory(workspace), fromSeat), '--routes');
      assertHopsLeft(routed);
      forDepartment = routed.forDepartment ?? '';
    }

    // BOTH ENDS OF A LETTER, AS THE REGISTRY READS NOW (kickoffs/s98 row 0; PLAN-seats-team.md session 3 item 0): the
    // writer's `seat_id` and the recipient's, at the moment of writing. MISSING IDENTITY IS RECORDED AS MISSING, never
    // manufactured: a seatless capture records no origin, a pre-identity row gives its slug and no id, and nothing fills
    // an id in later. Not a lock: a retire in the same second is the stale delivery doctor names (plan, Risks).
    const letter = forSeat !== '';
    const identity: SeatIdentityView = letter || fromSeat ? readSeatIdentityView(stateDirectory(workspace)) : { live: [], retired: [] };
    const seatIds = idsOf(identity);
    const self = fromSeat ? seatIncarnation(stateDirectory(workspace), fromSeat, identity) : null;
    // A ROUTE COPIES THE FIRST ASKER AS IT IS RECORDED: a letter written before 1.3.8 gives its from_seat and no id.
    const originSeat = filing !== null ? filing.originSeat : routed !== null ? routedOrigin(routed).seat : fromSeat;
    const originLibraryId = routed !== null ? routedOrigin(routed).libraryId : '';
    const originDeliveryId = routed !== null ? routedOrigin(routed).deliveryId : '';
    const originSeatId = filing !== null ? filing.originSeatId : routed !== null ? routedOrigin(routed).seatId : letter && fromSeat ? seatIds.get(fromSeat) ?? '' : '';
    // A LETTER TO ANOTHER LIBRARY (kickoffs/s123 row 2): its Library resolved through the Postbox now, before the lock,
    // and the seat's id from that Library's entry; nothing about it is looked up in this Library's registry.
    if (library) remote = resolveRemoteSeat(workspace, library, forSeat);
    if (given('go') && remote !== null) refuse('--go cannot cross Libraries. Send without --go, or ask the reader in this conversation. Nothing was captured.');
    const go = given('go') ? checkLetterGo(stateDirectory(workspace), fromSeat, fromSeatSource, parsed.options.get('go') ?? '', new Date(capturedAt)) : null;
    const forSeatId = filing !== null ? filing.forSeatId : asker !== null ? asker.seatId : remote !== null ? remote.seat_id : letter ? seatIds.get(forSeat) ?? '' : '';
    // THE RENAME BARRIER (kickoffs/s109 ruling 8): a letter to a seat being renamed, by either name, waits for the rename.
    if (letter && remote === null) assertNoSeatRename(workspace, forSeat);

    // A NEWER NOTE CLOSES AN OLDER ONE (S73 row 4): `--supersedes notes/<page>` names a note of this Book, so it needs
    // the Book open and a seat, where a capture without it stays seatless-capable. The note must exist, and the seat
    // rule must let this seat close it; both are checked again under the lock, with the note still pending.
    let supersedes = (parsed.options.get('supersedes') ?? '').trim().replace(/\\/g, '/').replace(/\.md$/i, '');
    if (parsed.options.has('supersedes')) {
      if (!/^notes\/[^/]+$/.test(supersedes)) refuse('--supersedes must name a note of this Book as notes/<page>, for example notes/2026-09-29-a-draft.');
      if (!fromSeat) refuse(`--supersedes names a note, so it needs a seat. ${seatState.message ?? ''}`.trim());
      assertShelfBookOpen(workspace, slug, 'closing one of its notes with --supersedes', fromSeat);
      supersededNote(book, supersedes, self!);
    } else {
      supersedes = '';
    }

    // A body that already leads with its own H1 keeps it, so that heading -- not --title -- is what
    // the page, the reader map, the validated reader and triage's -MatchText all call this note.
    const literal = filing !== null || routed !== null || internal.literal === true;
    const suppliedBody = routed ? fillTimePlaceholders(body, now) : body;
    const normalisedBody = (routed ? routedBody(routed, routes, fromSeat, originSeat, suppliedBody) : body).replace(/\s+$/, '');
    // A BODY THAT OPENS WITH `---` WOULD BE MERGED INTO THE SERVER'S FRONTMATTER (probe S5), so a letter to another
    // Library is refused before anything is written.
    if (remote !== null && /^---[ \t]*\r?\n/.test(body)) {
      refuse('A letter to another Library cannot open with a --- line: the Postbox would read it as the note\'s own frontmatter. Start it with a heading or a sentence. Nothing was captured.');
    }
    const deliveryId = remote !== null ? newDeliveryId(remote.from_library_id) : '';
    const heading = /^#[ \t]+(.+?)[ \t]*$/m.exec(normalisedBody);
    const keepsOwnHeading = heading !== null && heading.index === 0 && /[a-zA-Z0-9]/.test(heading[1]!);
    const routedTitle = routed && !title ? /^#[ \t]+([^\r\n]+)[ \t]*\r?$/m.exec(suppliedBody) : null;
    const usesRoutedHeading = routedTitle?.index === 0 && routedTitle[1]!.trim().length > 0;
    if (!keepsOwnHeading && !usesRoutedHeading && !title) refuse('Title is required: the body has no leading H1 to name the note, so pass --title.');
    if (filing === null && keepsOwnHeading && normalisedBody.length === heading[0].length) {
      refuse(`The note body holds only its heading '${heading[1]!.trim()}', so it has no text: nothing was captured. On Windows the deskpost launcher ends --body at its first line break; write the text to a file and pass --content-path <file>.`);
    }
    const givenTitle = keepsOwnHeading ? heading![1]!.trim() : usesRoutedHeading ? routedTitle![1]!.trim() : title;
    const pageTitle = literal ? givenTitle : fillTimePlaceholders(givenTitle, now);
    const noteSlug = convertToNoteSlug(pageTitle);
    // SAID, NOT SILENT (S67, deskpost-prompts-dev's Report): a --title the body's H1 replaced is named in the result.
    const titleNote =
      keepsOwnHeading && title && title !== givenTitle
        ? `The body's own H1 names this note ('${pageTitle}'); --title '${title}' was not used.`
        : null;

    const requireNoteFile = (parsed.options.get('require-note-file') ?? '').trim();
    // Picking a free name is a check-then-write sequence, so on its own it is a race. It is called
    // again under the Book's lock below and the file is created with CreateNew, so a collision
    // fails rather than overwrites even if the lock were ever bypassed.
    // A NAME AN OUTSTANDING INTENT RECORD OWNS IS NEVER TAKEN (kickoffs/s143 row 5; the intent record's reservations):
    // read afresh at each selection, so the one under the Book's lock sees a record written since the preview.
    const selectNoteFile = (): { name: string; full: string; page: string } => {
      const reserved = reservedPages(workspace, book.slug);
      for (const page of letterReservations(book, false)) reserved.add(page);
      if (requireNoteFile) {
        if (!/^[a-z0-9][a-z0-9.-]*\.md$/.test(requireNoteFile)) refuse('RequireNoteFile must be a lowercase Markdown file name.');
        const pinned = path.join(book.notesPath, requireNoteFile);
        if (fs.existsSync(pinned)) {
          refuse(`The approved note path is no longer writable: notes/${requireNoteFile} already exists. Nothing was written.`);
        }
        const pinnedPage = `notes/${requireNoteFile.replace(/\.md$/i, '')}`;
        if (reserved.has(pinnedPage) || isFiled(book, pinnedPage)) {
          refuse(`The approved note path is no longer writable: notes/${requireNoteFile} is reserved by an operation still in progress. Nothing was written.`);
        }
        return { name: requireNoteFile, full: pinned, page: `notes/${requireNoteFile.replace(/\.md$/i, '')}` };
      }
      const stamp = captureDate || localDate(now);
      // A TITLE THAT ALREADY STARTS WITH THE CAPTURE'S DATE IS NOT DATED TWICE (S67): `2026-09-28 -- x` names
      // `2026-09-28-x.md`, not `2026-09-28-2026-09-28-x.md`.
      const stem = noteSlug.startsWith(`${stamp}-`) ? noteSlug : `${stamp}-${noteSlug}`;
      let name = `${stem}.md`;
      let full = path.join(book.notesPath, name);
      let suffix = 2;
      const taken = (page: string): boolean => reserved.has(page) || isFiled(book, page);
      while (fs.existsSync(full) || taken(`notes/${name.replace(/\.md$/i, '')}`)) {
        name = `${stem}-${suffix}.md`;
        full = path.join(book.notesPath, name);
        suffix += 1;
      }
      return { name, full, page: `notes/${name.replace(/\.md$/i, '')}` };
    };

    let selected = selectNoteFile();

    const plan: Record<string, PsJsonValue> = {
      schema: LIBRARY_OUTPUT_SCHEMA,
      operation: 'Capture a Shelf note',
      book: book.bookRoot,
      book_title: book.title,
      note_page: `${book.bookRoot}/wiki/${selected.page}`,
      date_note: captureDate
        ? 'The page name uses the supplied capture date. The captured field records the instant in UTC.'
        : 'The page name uses the local date. The captured field records the instant in UTC.',
      page: selected.page,
      note_title: pageTitle,
      title_source: keepsOwnHeading || usesRoutedHeading ? 'body H1' : '--title',
      ...(titleNote !== null ? { title_note: titleNote } : {}),
      body_characters: body.length,
      ...(bodyWarning !== null ? { body_warning: bodyWarning } : {}),
      ...(pathWarning !== null ? {path_warning:pathWarning} : {}),
      ...(localReport ? {kept_local:true} : {}),
      ...(awaitingSender ? {awaiting_sender:true} : {}),
      // THE TIME OF THE WRITE (kickoffs/s121 row 6): said here, filled only when the note is written.
      ...(hasTimePlaceholders(body) ? { time_placeholders: TIME_PLACEHOLDER_NOTE } : {}),
      time_warning: writeTimeWarning(body, new Date(capturedAt)),
      source,
      from_seat: fromSeat,
      ...(fromSeatSource ? { from_seat_source: fromSeatSource } : {}),
      seat_source: seatSource,
      ...(forSeat ? { for_seat: forSeat } : {}),
      ...(go ? { go } : {}),
      session_id: sessionId,
      ...(why ? { why } : whyMissingSaid ? { why_missing: true } : {}),
      ...(supersedes ? { supersedes } : {}),
      confirmation_required: false,
      survives_reset: true,
      shared_library_write: false,
      scope:
        'Creates one new page under this capture Book, regenerates its reader map, and commits a new Discovery ' +
        'manifest generation in the same locked window. ' +
        (supersedes
          ? `It also closes ${supersedes} (review: done, reviewed:, superseded_by:), journalled with the new note. Nothing is removed.`
          : answers
            ? closableLetter(book, answers, self!, '--answers').review === 'done'
              ? `It links to ${answers}, which is already closed and is left unchanged; nothing is removed.`
              : `It also closes ${answers} (review: done, reviewed:, answered_by:), journalled with the new note. Nothing is removed.`
            : routes
              ? `It also closes ${routes} (review: done, reviewed:, routed_to:), journalled with the new note. Nothing is removed.`
            : 'No existing page is changed or removed.'),
      // A LETTER'S ADDRESS AND BOTH INCARNATIONS (kickoffs/s98 row 0), after every older key; null where none was read.
      ...(forDepartment ? { for_department: forDepartment } : {}),
      ...(departmentDelivery ? { department_delivery: departmentDelivery } : {}),
      ...(letter ? { for_seat_id: forSeatId || null, origin_seat: originSeat || null, origin_seat_id: originSeatId || null } : {}),
      ...(answers ? { answers } : {}),
      ...(routed ? { routes, hops: (routed.hops ?? 0) + 1 } : {}),
      ...(remote !== null ? { for_library_id: remote.library_id, for_library_card: remote.library_card, delivery_id: deliveryId, postbox_path: inboxPath(remote.library_id, deliveryId) } : {}),
      ...(filing !== null ? { delivery_id: filing.deliveryId } : {}),
    };
    if (localReport) plan['scope'] = String(plan['scope'] ?? '') + ' --local keeps this Report in this Library.';
    if (dispatchReport && reportPin) {
      Object.assign(plan,{for_library_id:reportPin.library_id,for_seat:reportPin.seat,for_seat_id:reportPin.seat_id});
      plan['scope'] = String(plan['scope'] ?? '') + ` A sent copy stays here, and the Report is queued for ${reportPin.library_id}, seat ${reportPin.seat}; sending starts after the write.`;
    }
    if (plan['time_warning'] && !parsed.flags.has('json')) process.stderr.write(`WARN: ${plan['time_warning']}\n`);
    if (parsed.flags.has('preflight')) return { refusal: null, value: plan };

    const frontmatter = ['---', `captured: ${capturedAt}`, 'review: pending'];
    if (fromSeat) frontmatter.push(`from_seat: ${fromSeat}`);
    if (fromSeatSource) frontmatter.push(`from_seat_source: ${fromSeatSource}`);
    if (sessionId) frontmatter.push(`session_id: ${sessionId}`);
    // THE WRITER'S SEAT ID (kickoffs/s130 row 1; the amend-and-withdraw plan r3, decision 5), guarded as for_seat_id is:
    // only a valid id the registry gives now, so a later seat reusing a retired name is not this note's writer. A filed
    // letter's writer is another Library's seat, and a seatless capture has none. Beside the writer's other lines, so the
    // lines a letter's own keys end with stay last.
    const fromSeatId = filing === null ? self?.seatId ?? '' : '';
    if (fromSeatId) frontmatter.push(`from_seat_id: ${fromSeatId}`);
    if (forSeat) frontmatter.push(`for_seat: ${forSeat}`);
    const sourceProject = (parsed.options.get('source-project') ?? '').trim();
    const sourcePaths = (parsed.options.get('source-paths') ?? '').trim();
    const tags = (parsed.options.get('tags') ?? '').trim();
    if (sourceProject) frontmatter.push(`source_project: ${sourceProject}`);
    if (sourcePaths) frontmatter.push(`source_paths: ${sourcePaths}`);
    if (tags) frontmatter.push(`tags: ${tags}`);
    if (why) frontmatter.push(`why: ${why}`);
    // ALWAYS WRITTEN WHEN GIVEN, so the relation is recorded even when the older note was already closed.
    if (supersedes) frontmatter.push(`supersedes: ${supersedes}`);
    // A LETTER'S DEPARTMENT AND INCARNATIONS (kickoffs/s98 row 0), after every older line, and only what was read.
    if (forDepartment) frontmatter.push(`for_department: ${forDepartment}`);
    if (letter && forSeatId) frontmatter.push(`for_seat_id: ${forSeatId}`);
    if ((letter || filing?.kind === 'report') && originSeat) frontmatter.push(`origin_seat: ${originSeat}`);
    if ((letter || filing?.kind === 'report') && originSeatId) frontmatter.push(`origin_seat_id: ${originSeatId}`);
    // HOW A DEPARTMENT LETTER WAS DELIVERED (kickoffs/s110 ruling 7), after every older line.
    if (departmentDelivery) frontmatter.push(`department_delivery: ${departmentDelivery}`);
    if (answers) frontmatter.push(`answers: ${answers}`);
    if (routed) frontmatter.push(`routed_from: ${routes}`, `hops: ${(routed.hops ?? 0) + 1}`);
    // THE FIRST ASKER'S LIBRARY AND DELIVERY, after every older line and only when the routed letter carries them, so a
    // local letter's frontmatter is unchanged (kickoffs/s121 row 10).
    if (routed && originLibraryId) frontmatter.push(`origin_library_id: ${originLibraryId}`);
    if (routed && originDeliveryId) frontmatter.push(`origin_delivery_id: ${originDeliveryId}`);
    // A LETTER TO ANOTHER LIBRARY, the sender's record (kickoffs/s123 row 2): both Libraries, the delivery id and where it
    // goes; an answer also the asker's delivery id it answers. After every older line, so a local letter is unchanged.
    if (remote !== null) {
      // `for_library_card` after `for_library_id` (kickoffs/s219 row 9, train review-nits-w28 part 1): `letters list --sent`
      // names the card it reads, so the sent note keeps it.
      frontmatter.push(`from_library_id: ${remote.from_library_id}`, `from_library_card: ${remote.from_library_card}`, `for_library_id: ${remote.library_id}`,
        `for_library_card: ${remote.library_card}`, `delivery_id: ${deliveryId}`);
      if (answersDeliveryId) frontmatter.push(`answers_delivery_id: ${answersDeliveryId}`);
      frontmatter.push(`postbox_path: ${inboxPath(remote.library_id, deliveryId)}`);
    }
    // THE PROGRAM A REPORT WAS FILED UNDER (kickoffs/s136 row 1; PLAN-develops-itself.md criterion 6), a Report only and
    // after every older line: the kernel's own version, and deskpost-mods' commit from the first line of its installed
    // `VERSION`. Each only when known: an unknown version writes no line, and a missing or malformed `VERSION` never refuses.
    if (slug === REPORTS_BOOK) {
      const version = releaseTuple().binary_version;
      if (typeof version === 'string' && version.trim()) frontmatter.push(`${filing !== null ? 'received_deskpost_version' : 'deskpost_version'}: ${version.trim()}`);
      let modsCommit = '';
      try {
        const first = fs.readFileSync(path.join(workspace, '.claude', 'skills', 'deskpost-mods', 'VERSION'), 'utf8').replace(/^﻿/, '').split(/\r?\n/)[0]!.trim();
        if (/^[0-9a-f]{40}$/.test(first)) modsCommit = first;
      } catch { /* no VERSION file: no line */ }
      if (modsCommit) frontmatter.push(`${filing !== null ? 'received_mods_commit' : 'mods_commit'}: ${modsCommit}`);
    }
    if (awaitingSender) frontmatter.push('awaiting_sender: true');
    for (const [key, value] of [...(internal.extraFrontmatter ?? []), ...(filing?.fields ?? [])]) if (!key.startsWith('go_')) frontmatter.push(`${key}: ${value}`);
    if (go) frontmatter.push(`go_words: ${parsed.options.get('go')}`, `go_typed: ${go.typed}`, 'go_check: transcript');
    frontmatter.push('---');

    // {now} AND {today} use the same time in the body, title and derived name.
    const writtenBody = literal ? normalisedBody : fillTimePlaceholders(normalisedBody, now);
    const rendered = renderCapturedPage(frontmatter, writtenBody, pageTitle);
    const letterBody = rendered.body;
    let page = rendered.text;

    if (mode === 'original' && self) {
      const bodyToMatch = writtenBody.replace(/\r\n/g, '\n');
      for (const other of captureBookRows(workspace)) {
        if (other.slug === slug) continue;
        // ONLY A WARNING (kickoffs/s236 self-review): a Book or note it cannot read is passed over, never a refusal.
        let earlier: ShelfNoteRow | undefined;
        try {
          earlier = shelfNotes(other).find(note => {
            const age = now.getTime() - Date.parse(note.captured);
            if (!(age >= 0 && age <= 60 * 60 * 1000) || !isWrittenBy(note, self)) return false;
            try {
              const saved = splitNoteFrontmatter(readUtf8(note.fullPath)).body;
              return saved === bodyToMatch || (!keepsOwnHeading && saved.replace(/^#[ \t]+[^\n]*\n\n/, '') === bodyToMatch);
            } catch { return false; }
          });
        } catch { earlier = undefined; }
        if (earlier) {
          // THE SAME BODY IN ANOTHER CAPTURE BOOK (kickoffs/s236 row 3): the capture still succeeds, and the warning names it.
          plan['duplicate_warning'] = `This seat captured the same body within the past hour at ${other.bookRoot}/wiki/${earlier.page}.`;
          if (!parsed.flags.has('json')) process.stderr.write(`WARN: ${plan['duplicate_warning']}\n`);
          break;
        }
      }
    }

    const mapPath = path.join(book.wikiPath, '_index.md');
    let lock: BookLock | null = null;
    let journalPath: string | null = null;
    let mutation: BookMutation | null = null;
    let pendingCount = 0;
    let manifestSummary = '';
    let trimJournal = false;
    let outboxCreated = '';
    let reportIntent: IntentRecord | null = null;
    const filingLocks: BookLock[] = [];
    try {
      if (filing !== null) {
        for (const slug of ['reports', 'letters']) if (fs.existsSync(path.join(workspace, 'shelf', slug))) {
          const held = enterBookLock(workspace, getShelfBook(workspace, slug).bookRoot, LOCK_TIMEOUT_SECONDS);
          filingLocks.push(held);
          if (slug === book.slug) lock = held;
        }
        const conflict = incomingConflict(workspace, filing);
        if (conflict) return {refusal:null,value:{status:'filed-conflict',filed_conflict:conflict as unknown as PsJsonValue}};
      } else lock = enterBookLock(workspace, book.bookRoot, LOCK_TIMEOUT_SECONDS);
      if (lock === null) throw new Error('The filing target has no held Book lock; nothing was captured.');
      fs.mkdirSync(book.notesPath, { recursive: true });
      // Re-selected while holding the lock. The name chosen for the preflight was chosen with
      // nobody excluded, so another session may have taken it since.
      selected = selectNoteFile();
      plan['note_page'] = `${book.bookRoot}/wiki/${selected.page}`;
      plan['page'] = selected.page;
      // THE OLDER NOTE, AGAIN UNDER THE LOCK: it exists, and this seat may close it. Its prior bytes are journalled
      // with the new note's, so a failure restores both.
      const older = supersedes ? supersededNote(book, supersedes, self!) : null;
      // THE LETTER AN ANSWER LINKS, AGAIN UNDER THE LOCK: pending and unlinked, or closed, still this seat's.
      const answered = answers ? closableLetter(book, answers, self!, '--answers') : null;
      // THE LETTER A ROUTE CLOSES, AGAIN UNDER THE LOCK, with its hop count.
      const routedAgain = routes ? closableLetter(book, routes, self!, '--routes') : null;
      if (routedAgain) assertHopsLeft(routedAgain);
      if (dispatchReport && reportPin && reportState) {
        // A conflict still queues the stable delivery; discovery owns its hold and prevents transport.
        const id = newDeliveryId(String(reportState['library_id']));
        const inbox = inboxPath(reportPin.library_id, id);
        const card = (reportState['entries_seen'] as {library_id:string;library_card:string}[] | undefined)?.find(entry => entry.library_id === reportPin.library_id)?.library_card ?? '';
        let sentPage = page;
        for (const [key,value] of Object.entries({for_library_id:reportPin.library_id,for_seat:reportPin.seat,for_seat_id:reportPin.seat_id,delivery_id:id,postbox_path:inbox,report_seq:'0'})) sentPage = setNoteField(sentPage,key,value);
        const envelope = noteFrontmatter(page);
        const metadata: Record<string,string> = {
          book:'reports',delivery_id:id,from_library_id:String(reportState['library_id']),from_library_card:String(reportState['library_card']),
          for_library_id:reportPin.library_id,for_seat:reportPin.seat,for_seat_id:reportPin.seat_id,
          from_seat:fromSeat,origin_seat:fromSeat,origin_seat_id:fromSeatId,payload_digest:payloadDigest(letterBody),
        };
        for (const key of ['deskpost_version','mods_commit','source_project','source_paths','tags','session_id']) {
          const value=envelope.get(key); if (value) metadata[key]=value;
        }
        const entry: OutboxEntry = {
          schema:1,book:'reports',held:reportState['reports_triager_conflict'] ? 'triager-conflict' : null,
          delivery_id:id,created_utc:capturedAt,letter_page:selected.page,recipient_library_id:reportPin.library_id,recipient_library_card:card,
          for_seat:reportPin.seat,for_seat_id:reportPin.seat_id,path:inbox,digest:payloadDigest(letterBody),title:pageTitle,body:letterBody,metadata,
          state:'unsent',attempts:0,sent_utc:null,sent_path:null,refusal:null,last_error:null,
        };
        const olderText = older && older.review !== 'done' ? readUtf8(older.fullPath) : null;
        const supersession = olderText !== null && older ? {file:older.fullPath,before:olderText,
          after:setNoteField(setNoteField(olderText.replace(/^review:\s*[^\n]*/m,'review: done'),'reviewed',utcStamp()),'superseded_by',selected.page)} : null;
        reportIntent=createRecord(workspace,{kind:'report-delivery',direction:'outgoing',book:'reports',delivery_id:id,
          identities:{delivery_ids:[id],pages:[{book:'reports',page:selected.page}]},
          payload:{entry,page_text:sentPage,entry_text:JSON.stringify(entry,null,2)+'\n',supersession},stages:[{name:'entry',book:null},{name:'sent-copy',book:'reports'}]});
        Object.assign(plan,{delivery_id:id,for_library_id:reportPin.library_id,for_seat:reportPin.seat,for_seat_id:reportPin.seat_id,postbox_path:inbox});
        const run=reportStageRunner(workspace);
        for (const stage of reportIntent.stages) completeStage(workspace,reportIntent,stage.name,run(reportIntent,stage,new Map([['reports',lock]])));
        if (older) plan['superseded']={page:older.page,status:supersession ? 'closed' : 'unchanged'};
        // Sending starts only after the Book lock is released; the outbox owns subsequent retries.
        exitBookLock(lock); lock=null;
        Object.assign(plan,{status:'captured',captured:capturedAt,review:'pending',pending_count:shelfNotes(book).filter(note=>note.review==='pending').length,
          reader_map:`${book.bookRoot}/wiki/_index.md`,manifest:reportIntent.stages.find(stage=>stage.name==='sent-copy')?.proof ?? '',postbox:sendAfterCapture(workspace,id)});
        return {refusal:null,value:plan};
      }

      // FILED ONCE BY DELIVERY ID (kickoffs/s123 row 3; plan item 5), under the lock, so two checks file one letter.
      if (filing !== null) {
        const already = letterWithDeliveryId(book, filing.deliveryId, false);
        if (already !== null) {
          plan['status'] = 'already-filed';
          plan['note_page'] = path.relative(workspace,already.fullPath).split(path.sep).join('/').replace(/\.md$/i,'');
          plan['page'] = already.page;
          return { refusal: null, value: plan };
        }
      }
      // AN ANSWER FROM ANOTHER LIBRARY CLOSES THE ASKER'S OWN LETTER (plan item 3), in this same window.
      const askerCopy = filing !== null && filing.answersDeliveryId ? letterWithDeliveryId(book, filing.answersDeliveryId, true) : null;
      // A delivery id locates a copy; the Library and asking seat must also match (kickoffs/c37 row 2).
      // Older letters without an id on either side still match by seat name.
      const askerMatches = askerCopy !== null && filing !== null
        && askerCopy.forLibraryId === new Map(filing.fields).get('from_library_id')
        && askerCopy.fromSeat === filing.forSeat
        && (!askerCopy.fromSeatId || askerCopy.fromSeatId === filing.forSeatId);
      if (filing?.answersDeliveryId && !askerMatches) {
        page = setNoteField(page, 'answer_unmatched', 'true');
        plan['answered'] = { page: askerCopy?.page ?? null, status: 'unmatched' };
      }

      mutation = enterBookMutation({
        workspace,
        slug: book.slug,
        bookRoot: book.bookRoot,
        reason: `Capture note ${selected.name}`,
        lock,
      });
      journalPath = writeBookJournal({
        workspace,
        bookRoot: book.bookRoot,
        operation: `Capture note ${selected.name}`,
        paths: [selected.full, mapPath, ...(older && older.review !== 'done' ? [older.fullPath] : []), ...(answered && answered.review !== 'done' ? [answered.fullPath] : []), ...(routedAgain ? [routedAgain.fullPath] : []), ...(askerCopy && askerCopy.review !== 'done' ? [askerCopy.fullPath] : [])],
      }).journalPath;
      // OLD CLOSED LETTERS ARE FILED FIRST (kickoffs/s299), but none this write names; the map below is rebuilt once.
      tidyLetterBox(workspace, book, new Set([selected.page, ...[older, answered, routedAgain, askerCopy].flatMap((note) => (note ? [note.page] : []))]));

      // Both publication routes refuse collisions, so a name race cannot replace another note.
      if (filing !== null) publishFiledPage(selected.full, page);
      else fs.writeFileSync(selected.full, page, { encoding: 'utf8', flag: 'wx' });
      if (readUtf8(selected.full) !== page) {
        refuse(`The note was written but did not read back identically: ${book.bookRoot}/wiki/${selected.page}`);
      }
      // CLOSED BY THE NEWER NOTE: `review: done`, the stamp, and `superseded_by:`. An older note already done is left
      // as it is and said `unchanged`, as a review of it would be.
      if (older) {
        if (older.review === 'done') {
          plan['superseded'] = { page: older.page, status: 'unchanged' };
        } else {
          const text = readUtf8(older.fullPath);
          const closed = setNoteField(setNoteField(text.replace(/^review:\s*[^\n]*/m, 'review: done'), 'reviewed', utcStamp()), 'superseded_by', selected.page);
          if (!/^review: done/m.test(closed)) refuse(`${older.page} has no review field to close.`);
          writeAtomicText(older.fullPath, closed);
          plan['superseded'] = { page: older.page, status: 'closed' };
        }
      }
      // ANSWERED BY THE REPLY: `review: done`, the stamp, and `answered_by:` (kickoffs/s98 row 1).
      if (answered) {
        if (answered.review === 'done') {
          plan['answered'] = { page: answered.page, status: 'unchanged' };
        } else {
          const text = readUtf8(answered.fullPath);
          const closed = setNoteField(setNoteField(text.replace(/^review:\s*[^\n]*/m, 'review: done'), 'reviewed', utcStamp()), 'answered_by', selected.page);
          if (!/^review: done/m.test(closed)) refuse(`${answered.page} has no review field to close.`);
          writeAtomicText(answered.fullPath, stampLetterCloseProof(closed, self!));
          plan['answered'] = { page: answered.page, status: 'closed' };
        }
      }
      // ROUTED ON: `review: done`, the stamp, and `routed_to:` (kickoffs/s98 row 2).
      if (routedAgain) {
        const text = readUtf8(routedAgain.fullPath);
        const closed = setNoteField(setNoteField(text.replace(/^review:\s*[^\n]*/m, 'review: done'), 'reviewed', utcStamp()), 'routed_to', selected.page);
        if (!/^review: done/m.test(closed)) refuse(`${routedAgain.page} has no review field to close.`);
        writeAtomicText(routedAgain.fullPath, closed);
        plan['routed'] = { page: routedAgain.page, status: 'closed' };
      }
      // CLOSED BY THE FILED ANSWER: `review: done`, the stamp, and `answered_by:` (kickoffs/s123 row 4). One already done
      // or already linked is left as it is and said `unchanged`.
      if (askerCopy && askerMatches) {
        if (askerCopy.review === 'done' || askerCopy.answeredBy || askerCopy.routedTo) {
          plan['answered'] = { page: askerCopy.page, status: 'unchanged' };
        } else {
          const text = readUtf8(askerCopy.fullPath);
          const closed = setNoteField(setNoteField(text.replace(/^review:\s*[^\n]*/m, 'review: done'), 'reviewed', utcStamp()), 'answered_by', selected.page);
          if (!/^review: done/m.test(closed)) refuse(`${askerCopy.page} has no review field to close.`);
          writeAtomicText(askerCopy.fullPath, closed);
          plan['answered'] = { page: askerCopy.page, status: 'closed' };
        }
      }
      // THE OUTBOX ENTRY, IN THE SAME WINDOW (kickoffs/s123 row 2; plan item 4): the delivery id, the path and the
      // payload digest fixed now, with `wx`; the rollback below removes it with the note.
      if (remote !== null) {
        const metadata: Record<string, string> = {
          delivery_id: deliveryId,
          from_library_id: remote.from_library_id,
          from_library_card: remote.from_library_card,
          for_library_id: remote.library_id,
          for_seat: forSeat,
          for_seat_id: forSeatId,
          from_seat: fromSeat,
          ...(originSeat ? { origin_seat: originSeat } : {}),
          ...(originSeatId ? { origin_seat_id: originSeatId } : {}),
          ...(answersDeliveryId ? { answers_delivery_id: answersDeliveryId } : {}),
          payload_digest: payloadDigest(letterBody),
        };
        const entry: OutboxEntry = {
          schema: 1,
          delivery_id: deliveryId,
          created_utc: capturedAt,
          letter_page: selected.page,
          recipient_library_id: remote.library_id,
          recipient_library_card: remote.library_card,
          for_seat: forSeat,
          for_seat_id: forSeatId,
          path: inboxPath(remote.library_id, deliveryId),
          digest: payloadDigest(letterBody),
          title: pageTitle,
          body: letterBody,
          metadata,
          state: 'unsent',
          attempts: 0,
          sent_utc: null,
          sent_path: null,
          refusal: null,
          last_error: null,
        };
        outboxCreated = createOutboxEntry(workspace, entry);
      }
      // Regenerated inside the same lock. An unlocked rewrite works from a listing that may already
      // be stale, dropping another session's note from the map while leaving its file on disk.
      pendingCount = updateShelfNoteIndex(book).pendingCount;

      const completion = completeBookMutation(mutation);
      manifestSummary = completion.summary;
      mutation = null;
      trimJournal = completion.status === 'committed' && filing === null;
    } catch (error) {
      const failure = (error as Error).message;
      if (reportIntent !== null) return {refusal:null,value:{...plan,status:'waiting-for-recovery',delivery_id:reportIntent.delivery_id,detail:`The Report intent is saved and waiting for recovery at postbox send or postbox check: ${failure}`}};
      const rollback = runRollback(journalPath, outboxCreated ? () => removeOutboxEntry(workspace, deliveryId) : undefined);
      settle(mutation, rollback);
      return { refusal: `The note was not captured. ${failure}. Rollback: ${rollback}.`, value: null };
    } finally {
      if (trimJournal && journalPath !== null) trimCommittedCaptureJournal(journalPath, mapPath);
      if (filing !== null) for (const held of filingLocks.reverse()) exitBookLock(held);
      else exitBookLock(lock);
    }

    // HOW TO REACH THE RECIPIENT NOW (kickoffs/s108 ruling 5; ADR-0071), read after the write so a seat that opened in
    // between is found: its `message_name`, or null with why (`closed`, `codex`, `not yet named`). A fact for the
    // writer's ring, never a verdict; the kernel sends nothing. For --answers the first asker, for a department letter
    // its resolved orchestrator. A read that fails says nothing rather than guess.
    // SENT ONCE, RIGHT AFTER THE WRITE (plan item 4): a child `postbox send --only`; a letter it could not send waits in
    // the outbox for `deskpost postbox send` or the next session's check.
    if (remote !== null) plan['postbox'] = sendAfterCapture(workspace, deliveryId);
    if (forSeat && remote === null && filing === null) {
      try {
        const desks = stateDirectory(workspace);
        const address = seatMessageAddress(desks, forSeat, getSeatClaimState(desks, forSeat).state);
        const reach: [string | null, string | null] =
          address.assistant === 'codex'
            ? [null, 'codex']
            : !('message_name' in address)
              ? [null, 'closed']
              : address.message_name
                ? [address.message_name, null]
                : [null, 'not yet named'];
        plan['recipient_message_name'] = reach[0];
        if (reach[1] !== null) plan['recipient_message_name_reason'] = reach[1];
        if (reach[1] !== 'codex') {
          plan['ring_line'] = `From ${fromSeat || 'unseated'}: a letter for you, letters ${plan['page']}`;
          plan['ring_to'] = reach[0];
          if (process.env['DESKPOST_ASSISTANT'] === 'codex' && (reach[0] !== null || reach[1] === 'not yet named')) {
            plan['relay_line'] = `Tell ${forSeat}: a letter for you, letters ${plan['page']}`;
          }
        }
      } catch {
        // a fact for the ring, and a capture never fails on it
      }
    }
    plan['status'] = 'captured';
    plan['captured'] = capturedAt;
    plan['review'] = 'pending';
    plan['pending_count'] = pendingCount;
    plan['reader_map'] = `${book.bookRoot}/wiki/_index.md`;
    plan['manifest'] = manifestSummary;
    // OPEN AT THIS SEAT ALREADY (S85 row 1): "closed by default" told a seat with the Book open to open it again.
    let openHere = false;
    try {
      openHere = fromSeat !== '' && deskEntriesForSeat(stateDirectory(workspace), fromSeat, 'books').includes(`shelf/${slug}`);
    } catch {
      openHere = false;
    }
    plan['next'] =
      (openHere
        ? 'This Book is open at this seat; read the note with read_open_book_page when you are ready to review.'
        : `This Book is closed by default. Open it with deskpost desk open book ${slug} --location shelf when you are ready to review.`) +
      (why || !whyMissingSaid ? '' : WHY_MISSING_NEXT);
    const relayLine = plan['relay_line'];
    if (typeof relayLine === 'string') {
      plan['next'] += '\nRing the recipient through Orca. See "The doorbell" in library-help.';
    }
    if (typeof plan['recipient_message_name'] === 'string' && process.env['DESKPOST_ASSISTANT'] !== 'codex') {
      plan['next'] += `\nRing: SendMessage to "${plan['recipient_message_name']}", first line "${plan['ring_line']}"`;
    } else if (plan['recipient_message_name'] === null) {
      const reason = plan['recipient_message_name_reason'];
      plan['next'] += reason === 'codex' ? '\nThe letter waits for the Codex seat. Ring it through Orca. See "The doorbell" in library-help.'
        : `\nRing unavailable: ${reason}.`;
    }
    if (typeof relayLine === 'string') {
      plan['next'] += `\nIf the Orca ring fails or has no route, put this line in your reply for Eric: "${relayLine}"`;
    }
    if (answers && (plan['answered'] as { status?: string } | undefined)?.status === 'unchanged') {
      plan['next'] += `\n${answers} was already closed; this reply is linked to it and leaves it closed.`;
    }
    return { refusal: null, value: plan };
  } catch (error) {
    return { refusal: (error as Error).message, value: null };
  }
}

// --- letters close ---------------------------------------------------------------------------------

/** The capture Book `letters close` closes in: the standard `letters` Book (ADR-0062), as D3 names the verb. */
const LETTERS_BOOK = 'letters';

/**
 * `deskpost letters close notes/<page> [--note "<one line>"]` (kickoffs/s108 ruling 2; the messaging plan r4, D3;
 * ADR-0071). A SEAT CLOSES ITS OWN LETTER IN ONE STEP, with no reader's yes and no new note: the letter is patched as
 * `--answers` patches it (`review: done`, the `reviewed:` stamp), with `closed_note` in place of a link. The seat is
 * resolved, never typed; the Book is open on its Desk; the letter passes `closableLetter`, before the lock and again
 * under it, so a reopened letter that kept its link is refused and one with no link is allowed. Journalled with the
 * reader map, and the manifest takes a new generation, as every capture does. `--user-confirmed` is no part of it: that
 * is an assertion of the reader's confirmation, never made for a seat's own mail.
 */
export function lettersCloseVerb(argv: string[], workspace: string): WriterResult {
  const parsed = parseArguments(argv, argumentTable('letters', 'close'));
  try {
    if (parsed.options.has('seat') || parsed.flags.has('seat')) {
      refuse('deskpost letters close does not take --seat: the closing seat is resolved from this session\'s binding or launcher, never typed, so no shell can close another seat\'s letter. Nothing was closed.');
    }
    const page = (parsed.positional[0] ?? '').trim().replace(/\\/g, '/').replace(/\.md$/i, '');
    if (!/^(?:notes|reviewed\/\d{4}-\d{2})\/[^/]+$/.test(page)) {
      refuse('deskpost letters close names one letter as notes/<page>, for example deskpost letters close notes/2026-10-09-a-question --note "answered by message". Nothing was closed.');
    }
    const given = parsed.options.has('note') || parsed.flags.has('note');
    const note = (parsed.options.get('note') ?? '').trim();
    if (given && !note) refuse('--note is one line saying what became of the letter, for example --note "on Hub Next". Nothing was closed.');
    const stray = controlCharacterInLine(note);
    if (stray !== null) {
      refuse(`--note holds ${stray.name} (${stray.codePoint}): a closed_note is one line of text with no control character, since it is written into the letter's frontmatter. Nothing was closed.`);
    }

    const book = getShelfBook(workspace, LETTERS_BOOK);
    if (!book.isCapture || !book.takesLetters) {
      refuse(`Shelf Book '${LETTERS_BOOK}' does not take letters (its catalog entry needs '- **Kind:** capture' and '- **Letters:** yes'). Nothing was closed.`);
    }
    const seatState = resolveSeatName({ stateDirectory: stateDirectory(workspace) });
    if (seatState.status !== 'named') refuse(`deskpost letters close needs a seat to close a letter it received or sent. ${seatState.message ?? ''} Nothing was closed.`.replace(/ +/g, ' '));
    const seat = seatState.seat!;
    assertShelfBookOpen(workspace, LETTERS_BOOK, 'closing one of its letters with deskpost letters close', seat);
    const self = seatIncarnation(stateDirectory(workspace), seat, readSeatIdentityView(stateDirectory(workspace)));
    // A repeat close succeeds only before taking the lock, with the same incarnation/hash proof as an answer.
    const prior = closableLetter(book, page, self, 'letters close', true);
    if (prior.review === 'done') return { refusal: null, value: {
      schema: LIBRARY_OUTPUT_SCHEMA, operation: 'Close a letter', letter: page, seat,
      status: 'already closed', review: 'done', shared_library_write: false,
      ...(prior.answeredBy ? { note: "The answer this seat wrote already closed the letter." } : {}),
    } };

    // Fault seam: simulate a valid concurrent own-close between the two checks.
    if (process.env['LIBRARY_LETTERS_CLOSE_FAULT'] === 'own-close-between-checks') {
      const closed = setNoteField(readUtf8(prior.fullPath).replace(/^review:\s*[^\n]*/m, 'review: done'), 'reviewed', utcStamp());
      writeAtomicText(prior.fullPath, stampLetterCloseProof(closed, self));
    }

    const stamp = utcStamp();
    const plan: Record<string, PsJsonValue> = {
      schema: LIBRARY_OUTPUT_SCHEMA,
      operation: 'Close a letter',
      book: book.bookRoot,
      letter: page,
      seat,
      ...(note ? { closed_note: note } : {}),
      confirmation_required: false,
      shared_library_write: false,
      scope: `Closes ${page} (review: done, reviewed: ${stamp}${note ? ', closed_note: ' + JSON.stringify(note) : ''}), regenerates the reader map and commits a new Discovery manifest generation in the same locked window; no new page is written; nothing is removed.`,
    };

    const mapPath = path.join(book.wikiPath, '_index.md');
    let lock: BookLock | null = null;
    let journalPath: string | null = null;
    let mutation: BookMutation | null = null;
    let pendingCount = 0;
    let manifestSummary = '';
    let trimJournal = false;
    try {
      lock = enterBookLock(workspace, book.bookRoot, LOCK_TIMEOUT_SECONDS);
      // AGAIN UNDER THE LOCK: still pending, still unlinked, still this seat's.
      const letter = closableLetter(book, page, self, 'letters close');
      mutation = enterBookMutation({ workspace, slug: book.slug, bookRoot: book.bookRoot, reason: `Close letter ${page}`, lock });
      journalPath = writeBookJournal({ workspace, bookRoot: book.bookRoot, operation: `Close letter ${page}`, paths: [letter.fullPath, mapPath] }).journalPath;
      tidyLetterBox(workspace, book, new Set([letter.page]));
      const text = readUtf8(letter.fullPath);
      let closed = setNoteField(text.replace(/^review:\s*[^\n]*/m, 'review: done'), 'reviewed', stamp);
      // A REOPENED LETTER'S OLD NOTE IS NOT CARRIED INTO THIS CLOSE: replaced by the new one, or removed with none.
      closed = setNoteField(closed, 'closed_note', note || null);
      closed = stampLetterCloseProof(closed, self);
      if (!/^review: done/m.test(closed)) refuse(`${letter.page} has no review field to close.`);
      writeAtomicText(letter.fullPath, closed);
      pendingCount = updateShelfNoteIndex(book).pendingCount;
      const completion = completeBookMutation(mutation);
      manifestSummary = completion.summary;
      mutation = null;
      trimJournal = completion.status === 'committed';
    } catch (error) {
      const failure = (error as Error).message;
      const rollback = runRollback(journalPath);
      settle(mutation, rollback);
      return { refusal: `The letter was not closed. ${failure}. Rollback: ${rollback}.`, value: null };
    } finally {
      if (trimJournal && journalPath !== null) trimCommittedCaptureJournal(journalPath, mapPath);
      exitBookLock(lock);
    }

    plan['status'] = 'closed';
    plan['review'] = 'done';
    plan['pending_count'] = pendingCount;
    // THIS SEAT'S OWN COUNT beside the whole Book's (kickoffs/s120 row 3), read once the letter is closed.
    plan['pending_for_this_seat'] = openLettersFor(book, self).length;
    plan['journal'] = journalPath ? workspaceRelative(workspace, journalPath) : null;
    plan['manifest'] = manifestSummary;
    return { refusal: null, value: plan };
  } catch (error) {
    return { refusal: (error as Error).message, value: null };
  }
}

/**
 * THIS SEAT'S OPEN LETTERS (kickoffs/s120 row 3): exactly the letters `letters close` would close, by `closableLetter`'s
 * own rule, unchanged. The address and status are read first, so the rule runs only on this seat's pending letters.
 */
export function openLettersFor(book: ShelfBook, self: SeatIncarnation): ShelfNoteRow[] {
  return shelfNotes(book).filter((row) => {
    if (row.review === 'done' || row.malformed.length || !isAddressedTo(row, self)) return false;
    try {
      closableLetter(book, row.page, self, 'letters close');
      return true;
    } catch {
      return false;
    }
  });
}

/**
 * `deskpost letters list [--json]` (kickoffs/s120 row 3): this seat's open letters, oldest first, each with its page,
 * sender, capture time and title. The seat is resolved, never typed, and the letters Book must be open on its Desk, as
 * for `letters close`. The plain list checks the Postbox first, which can file newly arrived letters.
 */
export function lettersListVerb(argv: string[], workspace: string): WriterResult & { text: string } {
  const parsed = parseArguments(argv, argumentTable('letters', 'list'));
  try {
    const closed = parsed.flags.has('closed');
    const since = parsed.options.get('since');
    const sinceTime = since === undefined ? -Infinity : Date.parse(since);
    if (closed && parsed.flags.has('sent')) refuse('Use either --sent or --closed.');
    if (since !== undefined && (!closed || !Number.isFinite(sinceTime))) {
      refuse('--since needs --closed and a valid date or timestamp.');
    }
    const book = getShelfBook(workspace, LETTERS_BOOK);
    if (!book.isCapture || !book.takesLetters) {
      refuse(`Shelf Book '${LETTERS_BOOK}' does not take letters (its catalog entry needs '- **Kind:** capture' and '- **Letters:** yes').`);
    }
    const seatState = resolveSeatName({ stateDirectory: stateDirectory(workspace) });
    if (seatState.status !== 'named') refuse(`deskpost letters list lists the letters addressed to this seat, so it needs a seat. ${seatState.message ?? ''}`.replace(/ +/g, ' ').trim());
    const seat = seatState.seat!;
    assertShelfBookOpen(workspace, LETTERS_BOOK, 'listing its letters with deskpost letters list', seat);
    const self = seatIncarnation(stateDirectory(workspace), seat, readSeatIdentityView(stateDirectory(workspace)));
    const oldestFirst = (left: ShelfNoteRow, right: ShelfNoteRow) => left.captured.localeCompare(right.captured) || left.page.localeCompare(right.page);
    if (parsed.flags.has('sent')) {
      const { state, outbox } = postboxCache(workspace);
      const seen = state?.['entries_seen'];
      const cachedCards = Array.isArray(seen) ? seen as ({ library_id?: string; library_card?: string } | null)[] : [];
      const letters = shelfNotes(book).filter(row => row.review !== 'done' && !row.malformed.length && isWrittenBy(row, self))
        .sort(oldestFirst).map(row => {
          const fields = noteFrontmatter(readUtf8(row.fullPath));
          const deliveryId = fields.get('delivery_id') ?? null;
          const delivery = outbox.find(entry =>
            entry.delivery_id === deliveryId && entry.recipient_library_id === row.forLibraryId);
          const deliveryState = delivery?.state === 'unsent' && delivery.held ? 'held' : delivery?.state ?? null;
          const card = fields.get('for_library_card') || delivery?.recipient_library_card
            || cachedCards.find(entry => entry?.library_id === row.forLibraryId)?.library_card || null;
          return { page: row.page, title: row.title, captured: row.captured, for_seat: row.forSeat, for_library_id: row.forLibraryId,
            for_library_card: card, delivery_id: deliveryId, delivery_state: deliveryState };
        });
      const text = letters.length
        ? [`${letters.length} pending sent letters for seat '${seat}', oldest first:`,
          ...letters.map(letter => `  ${letter.captured}  to ${letter.for_seat ?? 'no seat'}${letter.for_library_card ? ` (${letter.for_library_card})` : ''}: ${letter.title}\n    ${letter.page}${letter.for_library_id ? `\n    Library identifier ${letter.for_library_id}` : ''}\n    Delivery state: ${letter.delivery_state ?? 'unknown'}`)].join('\n')
        : `No pending sent letters for seat '${seat}'.`;
      return { refusal: null, text, value: { schema: LIBRARY_OUTPUT_SCHEMA, operation: 'Letters sent by this seat',
        seat, book: book.bookRoot, count: letters.length, letters, shared_library_write: false } };
    }
    if (closed) {
      const archived = path.join(book.wikiPath, 'reviewed');
      const rows = [...shelfNotes(book)];
      const open = deskEntriesForSeat(stateDirectory(workspace), seat, 'books');
      const history = new Set<string>();
      for (const item of letterAddresses(book)) {
        if (!open.includes('shelf/_archive/' + item.slug)) history.add(archiveOpenCommand(item.slug));
        else {
          try { rows.push(archivedLetter(book, item)); }
          catch { history.add('Unreadable archived letter in ' + item.slug); }
        }
      }
      if (fs.existsSync(archived)) {
        for (const file of listFilesRecursive(archived)) {
          const page = path.relative(book.wikiPath, file).replace(/\\/g, '/').replace(/\.md$/i, '');
          if (!/^reviewed\/\d{4}-\d{2}\/[^/]+$/.test(page) || !/\.md$/i.test(file)) continue;
          rows.push({ ...parseShelfNote(path.basename(file), file, readUtf8(file)), page });
        }
      }
      // THE FILED LETTERS LAST (kickoffs/s299): one filed since the listing above is already in it, and counts once.
      const listed = new Set(rows.map(row => row.page));
      for (const row of filedLettersSince(book, sinceTime)) if (!listed.has(row.page)) rows.push(row);
      const stamp = (row: ShelfNoteRow) => row.reviewed ? Date.parse(row.reviewed) || 0 : 0;
      const letters = rows.filter(row => row.review === 'done' && !row.malformed.length
        && isAddressedTo(row, self) && stamp(row) >= sinceTime)
        .sort((left, right) => stamp(right) - stamp(left) || left.page.localeCompare(right.page))
        .map(row => ({ page: row.page, title: row.title, from: row.fromSeat, reviewed: row.reviewed, closed_note: row.closedNote,
          for_seat: row.forSeat, delivery_id: noteFrontmatter(row.text).get('delivery_id') ?? null }));
      const text = letters.length
        ? [`${letters.length} closed letters for seat '${seat}', newest first:`,
          ...letters.map(letter => `  ${letter.reviewed ?? 'unknown'}  from ${letter.from ?? 'no seat'}: ${letter.title}${letter.closed_note ? ` (${letter.closed_note})` : ''}\n    ${letter.page}`)].join('\n')
        : `No closed letters for seat '${seat}'.`;
      return { refusal: null, text: [text,...history].join('\n'), value: { schema: LIBRARY_OUTPUT_SCHEMA, operation: 'Closed letters for this seat',
        ...(history.size ? {history_unavailable:[...history]} : {}),
        seat, book: book.bookRoot, count: letters.length, letters, shared_library_write: false } };
    }
    const postbox = checkBeforeReading(workspace);
    const open = openLettersFor(book, self).sort(oldestFirst);
    const reopened = shelfNotes(book).filter((row) => row.review === 'pending' && !row.malformed.length &&
      isAddressedTo(row, self) && (row.answeredBy || row.routedTo)).sort(oldestFirst);
    const reopenedRemedies = new Map<string, string>();
    const letters = [...open.map(row => ({ row, reopened: false })), ...reopened.map(row => ({ row, reopened: true }))]
      .map(({ row, reopened }) => {
        const content = readUtf8(row.fullPath);
        const go = letterGo(content, String(readMarker(workspace)?.['id'] ?? ''));
        const asker = reopened ? routedOrigin(row) : null;
        if (asker) reopenedRemedies.set(row.page, !asker.seat
          ? 'answer with a new letter, or close it with triage'
          : asker.libraryId && asker.libraryId !== readMarker(workspace)?.['id']
            ? `the first asker is ${asker.seat} in another Library; answer with a new letter through the Postbox, or close it with triage`
            : `answer with a new letter --for ${asker.seat}, or close it with triage`);
        return { page: row.page, from: row.fromSeat, captured: row.captured, title: row.title, go: go !== null, go_typed: go?.typed ?? null,
          for_seat: row.forSeat, delivery_id: noteFrontmatter(content).get('delivery_id') ?? null,
          read_route: { tool: 'read_open_book_page', book: LETTERS_BOOK, page: row.page, place: 'shelf' },
          ...(reopened ? { reopened: true, asker: asker?.seat || null } : {}) };
      });
    const value: Record<string, PsJsonValue> = {
      schema: LIBRARY_OUTPUT_SCHEMA,
      operation: 'Letters for this seat',
      seat,
      book: book.bookRoot,
      count: open.length,
      ...(reopened.length ? { reopened_count: reopened.length } : {}),
      ...(postbox === null ? {} : { postbox }),
      letters,
      shared_library_write: false,
    };
    const text = letters.length
      ? [`${open.length} open letter${open.length === 1 ? '' : 's'}${reopened.length ? `, ${reopened.length} reopened` : ''} for seat '${seat}', oldest first:`,
          ...letters.flatMap((letter) => {
            const card = [...open, ...reopened].find(row => row.page === letter.page)?.fromLibraryCard;
            return [`  ${letter.captured}  from ${letter.from ?? 'no seat'}${card ? ` (${card})` : ''}: ${letter.title}${letter.reopened
            ? `  [reopened: ${reopenedRemedies.get(letter.page)}]`
            : letter.go ? "  [the reader's go is recorded]" : ''}`, `    ${letter.page}`,
            `    Read with read_open_book_page: slug letters, page ${letter.page}, place shelf.`];
          })].join('\n')
      : `No open letters for seat '${seat}'.`;
    const postboxLine = postbox === null ? '' : postbox.checked
      ? `\nPostbox checked now: ${postbox.filed} ${postbox.filed === 1 ? 'letter or Report' : 'letters or Reports'} filed for this Library, for any of its seats.`
      : `\nPostbox not reached (${postbox.error}); last checked ${postbox.last_check ?? 'never'}. Letters filed before then are listed.`;
    return { refusal: null, value, text: text + postboxLine };
  } catch (error) {
    return { refusal: (error as Error).message, value: null, text: '' };
  }
}

// --- reports amend and reports withdraw ------------------------------------------------------------

const REPORTS_BOOK = 'reports';
/** An update's own limit (the plan r3, decision 2): the kernel has no capture body limit, only the shim's warning. */
const REPORT_UPDATE_LIMIT_BYTES = 16 * 1024;

/**
 * THE REPORT `reports amend` OR `reports withdraw` NAMES (kickoffs/s130 row 2; the amend-and-withdraw plan r3, decisions
 * 4 and 5; ADR-0083): it exists, its frontmatter is whole, it has a writer, this seat wrote it by the one writer rule
 * with its `from_seat_id`, and triage has not touched it: still pending and carrying no `filed_to`, `superseded_by`,
 * `answered_by` or `routed_to`, a reopened note included. Checked before the lock and again under it, as
 * `closableLetter` is. Once triaged a Report is frozen: new evidence goes in a new Report.
 */
function closableReport(book: ShelfBook, page: string, self: SeatIncarnation, verb: 'amend' | 'withdraw'): ShelfNoteRow {
  const note = shelfNotes(book).find((row) => row.page === page);
  if (!note) refuse(`reports ${verb} names ${page}, and Book '${book.slug}' has no such note. Nothing was changed.`);
  return closableReportNote(note, self, verb);
}

/** `closableReport`'s check of a note already read (kickoffs/s249 row 1), so `reports list` reads the Book once. */
function closableReportNote(note: ShelfNoteRow, self: SeatIncarnation, verb: 'amend' | 'withdraw'): ShelfNoteRow {
  const instead = verb === 'amend' ? 'File a new Report instead' : 'Ask triage to review it instead';
  const page = note.page;
  if (note.malformed.length) {
    refuse(
      `${page} carries frontmatter this program does not trust (${note.malformed.join(', ')}), so reports ${verb} refuses it: ` +
        `repair the note's frontmatter by hand, or ask triage to review it. Nothing was changed.`,
    );
  }
  if (!note.fromSeat) {
    refuse(`${page} was filed by no seat (a seatless Report), so no seat can ${verb} it: triage review is its only close, and new evidence goes in a new Report. Nothing was changed.`);
  }
  if (!isWrittenBy(note, self)) {
    refuse(
      note.fromSeat === self.seat
        ? `${page} was filed by an earlier seat named '${self.seat}' (its from_seat_id is not this seat's), so this seat cannot ${verb} it. ${instead}. Nothing was changed.`
        : `${page} was filed by seat '${note.fromSeat}', not this seat '${self.seat}', and a seat may ${verb} only its own Report. ${instead}. Nothing was changed.`,
    );
  }
  if (note.review === 'done') {
    refuse(`${page} is already closed (review: done): triage has it, so it is frozen. New evidence goes in a new Report (capture reports --supersedes ${page}). Nothing was changed.`);
  }
  const link = note.filedTo ? 'filed_to' : note.supersededBy ? 'superseded_by' : note.answeredBy ? 'answered_by' : note.routedTo ? 'routed_to' : null;
  if (link) {
    refuse(`${page} carries ${link}: triage has touched it, so it is frozen even though it reads pending. File a new Report instead. Nothing was changed.`);
  }
  return note;
}

/**
 * `deskpost reports list [--json]` (kickoffs/s149 row 2): this seat's own pending Reports, oldest first, each with its
 * page, capture time and title: exactly the Reports `closableReport` accepts. The seat is resolved as for `letters
 * list`, and the reports Book must be open on its Desk. It reads; it writes nothing.
 */
export function reportsListVerb(argv: string[], workspace: string): WriterResult & { text: string } {
  parseArguments(argv, argumentTable('reports', 'list'));
  try {
    const book = getShelfBook(workspace, REPORTS_BOOK);
    if (!book.isCapture) refuse(`Shelf Book '${REPORTS_BOOK}' is not a capture Book (its catalog entry needs '- **Kind:** capture').`);
    const seatState = resolveSeatName({ stateDirectory: stateDirectory(workspace) });
    if (seatState.status !== 'named') refuse(`deskpost reports list lists the Reports this seat filed, so it needs a seat. ${seatState.message ?? ''}`.replace(/ +/g, ' ').trim());
    const seat = seatState.seat!;
    assertShelfBookOpen(workspace, REPORTS_BOOK, 'listing its Reports with deskpost reports list', seat);
    const self = seatIncarnation(stateDirectory(workspace), seat, readSeatIdentityView(stateDirectory(workspace)));
    // A page's first row is the one `closableReport` finds: two files can share a page on a case-sensitive disk (x.MD, x.md).
    const notes = shelfNotes(book);
    const firstOfPage = new Map<string, ShelfNoteRow>();
    for (const row of notes) if (!firstOfPage.has(row.page)) firstOfPage.set(row.page, row);
    const reports = notes
      .filter((row) => {
        if (row.review === 'done' || row.malformed.length || !isWrittenBy(row, self)) return false;
        try {
          closableReportNote(firstOfPage.get(row.page)!, self, 'amend');
          return true;
        } catch {
          return false;
        }
      })
      .sort((left, right) => left.captured.localeCompare(right.captured) || left.page.localeCompare(right.page))
      .map((row) => ({ page: row.page, captured: row.captured, title: row.title }));
    const value: Record<string, PsJsonValue> = {
      schema: LIBRARY_OUTPUT_SCHEMA,
      operation: 'Reports filed by this seat',
      seat,
      book: book.bookRoot,
      count: reports.length,
      reports,
      shared_library_write: false,
    };
    const every = 'Every pending Report, whoever filed it: deskpost triage inventory --pending';
    const text = reports.length
      ? [`${reports.length} pending Report${reports.length === 1 ? '' : 's'} filed by seat '${seat}', oldest first:`,
          ...reports.flatMap((report) => [`  ${report.captured}  ${report.title}`, `    ${report.page}`]), every].join('\n')
      : [`No pending Reports filed by seat '${seat}'.`, every].join('\n');
    return { refusal: null, value, text };
  } catch (error) {
    return { refusal: (error as Error).message, value: null, text: '' };
  }
}

/**
 * AN UPDATE'S TEXT, READ AND CHECKED (the plan r3, decision 2): not empty, at most 16 KB, no control character but tab and
 * line ending, no `#` or `##` heading outside a fenced block (it would split the note's own sections), and no fence left
 * open (it would swallow the `## Update` heading). Fences are read by the reader map's own rule (`readMap`), from a
 * leading line break so a file that starts with `---` is never taken for frontmatter.
 */
function reportUpdateText(workspace: string, given: string): string {
  if (!given.trim()) refuse('reports amend takes the update as --content-path <file>, a file holding the text to add. Nothing was changed.');
  let full: string;
  try {
    full = resolveContentPath(workspace, given);
  } catch (error) {
    refuse(`${(error as Error).message} Nothing was changed.`);
  }
  const size = fs.statSync(full).size;
  if (size > REPORT_UPDATE_LIMIT_BYTES) {
    refuse(`--content-path ${given} is ${size} bytes, and an update holds at most 16 KB (${REPORT_UPDATE_LIMIT_BYTES} bytes): put the rest in a new Report. Nothing was changed.`);
  }
  const text = readUtf8(full).replace(/^﻿/, '').replace(/\r\n/g, '\n');
  if (!text.trim()) refuse(`--content-path ${given} is empty: an update needs text. Nothing was changed.`);
  const stray = strayControlCharacter(text);
  if (stray !== null) {
    refuse(`--content-path ${given} has a control character on line ${stray.line}: ${stray.codePoint} (${stray.name}); only a tab and line endings are allowed. Nothing was changed.`);
  }
  const reading = readMap(`\n${text}`);
  if (reading.unclosedFence) {
    refuse(`--content-path ${given} ends inside a fenced block, which would swallow the update's heading: close the fence. Nothing was changed.`);
  }
  const heading = reading.text.split('\n').find((line) => /^[ \t]{0,3}#{1,2}(?:[ \t]|$)/.test(line));
  if (heading !== undefined) {
    refuse(`--content-path ${given} holds the heading '${heading.trim().slice(0, 80)}': an update may use ### and deeper, or put a # line in a fenced block, since # and ## would split the Report. Nothing was changed.`);
  }
  return text.replace(/\s+$/, '');
}

/**
 * `deskpost reports amend notes/<page> --content-path <file>` and `deskpost reports withdraw notes/<page> --note "<reason>"`
 * (kickoffs/s130 row 2; the amend-and-withdraw plan r3, decisions 1-5; ADR-0083). THE FILING SEAT CORRECTS OR RECALLS
 * ITS OWN PENDING REPORT, modelled on `letters close`: the seat is resolved, never typed; the standard `reports` Book is
 * open on its Desk; the Report passes `closableReport` before the lock and again under it. Amend appends one
 * `## Update <UTC stamp>` section and sets `updated` and `update_count`, leaving the body and earlier updates byte for
 * byte. Withdraw closes it with `review: done`, `reviewed:` and `closed_note:`, so a withdrawn Report reads apart from a
 * fixed one. Journalled with the reader map, a new manifest generation, and no reader's yes: a seat's own filing.
 */
export function reportsVerb(action: 'amend' | 'withdraw', argv: string[], workspace: string): WriterResult {
  const parsed = parseArguments(argv, argumentTable('reports', action));
  try {
    if (parsed.options.has('seat') || parsed.flags.has('seat')) {
      refuse(`deskpost reports ${action} does not take --seat: the filing seat is resolved from this session's binding or launcher, never typed, so no shell can change another seat's Report. Nothing was changed.`);
    }
    const page = (parsed.positional[0] ?? '').trim().replace(/\\/g, '/').replace(/\.md$/i, '');
    if (!/^notes\/[^/]+$/.test(page)) {
      refuse(
        action === 'amend'
          ? 'deskpost reports amend names one Report as notes/<page>, for example deskpost reports amend notes/2026-10-17-a-fault --content-path update.md. Nothing was changed.'
          : 'deskpost reports withdraw names one Report as notes/<page>, for example deskpost reports withdraw notes/2026-10-17-a-fault --note "not a defect: my setup". Nothing was changed.',
      );
    }
    const note = (parsed.options.get('note') ?? '').trim();
    if (action === 'withdraw') {
      if (!note) refuse('reports withdraw needs --note "<reason>", one line saying why the Report is withdrawn, for example --note "not a defect: my setup". Nothing was changed.');
      const stray = controlCharacterInLine(note);
      if (stray !== null) {
        refuse(`--note holds ${stray.name} (${stray.codePoint}): a closed_note is one line of text with no control character, since it is written into the Report's frontmatter. Nothing was changed.`);
      }
    }
    const contentPath = parsed.options.get('content-path') ?? '';
    if (action === 'amend') reportUpdateText(workspace, contentPath);

    const book = getShelfBook(workspace, REPORTS_BOOK);
    if (!book.isCapture) refuse(`Shelf Book '${REPORTS_BOOK}' is not a capture Book (its catalog entry needs '- **Kind:** capture'). Nothing was changed.`);
    const seatState = resolveSeatName({ stateDirectory: stateDirectory(workspace) });
    if (seatState.status !== 'named') refuse(`deskpost reports ${action} changes a Report this seat filed, so it needs a seat. ${seatState.message ?? ''} Nothing was changed.`.replace(/ +/g, ' '));
    const seat = seatState.seat!;
    assertShelfBookOpen(workspace, REPORTS_BOOK, action === 'amend' ? 'amending one of its Reports with deskpost reports amend' : 'withdrawing one of its Reports with deskpost reports withdraw', seat);
    const self = seatIncarnation(stateDirectory(workspace), seat, readSeatIdentityView(stateDirectory(workspace)));
    const candidate=shelfNotes(book).find(row=>row.page===page);
    const candidateFields=candidate?noteFrontmatter(readUtf8(candidate.fullPath)):new Map<string,string>();
    if(candidate && candidateFields.has('delivery_id') && candidateFields.has('for_library_id') && (!candidate.fromLibraryId || candidate.fromLibraryId===candidate.localLibraryId)) {
      // Recovery may finish a withdrawal, so establish authorship before it and freeze-check again at allocation.
      if(candidateFields.get('sent_for')==='seatless')refuse(`${page} was sent for a seatless Report; its return address grants no amend or withdraw authority. Nothing was changed.`);
      if(!candidate.fromSeat || !isWrittenBy(candidate,self) || candidate.malformed.length)closableReport(book,page,self,action);
      const control=changeSentReport(workspace,page,action,()=>action==='amend'?reportUpdateText(workspace,contentPath):note,()=>closableReport(book,page,self,action));
      return {refusal:null,value:{schema:LIBRARY_OUTPUT_SCHEMA,operation:action==='amend'?'Amend a Report':'Withdraw a Report',book:book.bookRoot,report:page,seat,confirmation_required:false,shared_library_write:false,...control}};
    }
    closableReport(book, page, self, action);

    const stamp = utcStamp();
    const plan: Record<string, PsJsonValue> = {
      schema: LIBRARY_OUTPUT_SCHEMA,
      operation: action === 'amend' ? 'Amend a Report' : 'Withdraw a Report',
      book: book.bookRoot,
      report: page,
      seat,
      ...(action === 'withdraw' ? { closed_note: note } : {}),
      confirmation_required: false,
      shared_library_write: false,
      scope:
        action === 'amend'
          ? `Appends one ## Update section to ${page} and sets updated: and update_count:, leaving its body and earlier updates byte for byte; regenerates the reader map and commits a new Discovery manifest generation in the same locked window; no new page is written; nothing is removed.`
          : `Closes ${page} as withdrawn (review: done, reviewed: ${stamp}, closed_note: ${JSON.stringify(note)}), regenerates the reader map and commits a new Discovery manifest generation in the same locked window; no new page is written; nothing is removed.`,
    };

    const mapPath = path.join(book.wikiPath, '_index.md');
    let lock: BookLock | null = null;
    let journalPath: string | null = null;
    let mutation: BookMutation | null = null;
    let pendingCount = 0;
    let manifestSummary = '';
    let trimJournal = false;
    let count = 0;
    try {
      lock = enterBookLock(workspace, book.bookRoot, LOCK_TIMEOUT_SECONDS);
      // AGAIN UNDER THE LOCK: still pending, still untouched by triage, still this seat's; the update's file read again.
      const report = closableReport(book, page, self, action);
      const update = action === 'amend' ? reportUpdateText(workspace, contentPath) : '';
      const reason = `${action === 'amend' ? 'Amend' : 'Withdraw'} Report ${page}`;
      mutation = enterBookMutation({ workspace, slug: book.slug, bookRoot: book.bookRoot, reason, lock });
      journalPath = writeBookJournal({ workspace, bookRoot: book.bookRoot, operation: reason, paths: [report.fullPath, mapPath] }).journalPath;
      const text = readUtf8(report.fullPath);
      let changed: string;
      if (action === 'amend') {
        count = (report.updateCount ?? 0) + 1;
        const eol = text.includes('\r\n') ? '\r\n' : '\n';
        const fields = setNoteField(setNoteField(text, 'updated', stamp), 'update_count', String(count));
        if (fields === text) refuse(`${report.page} has no frontmatter block to record the update in. Nothing was changed.`);
        // APPENDED, NEVER REWRITTEN: everything after the frontmatter stays as it was, and the update follows it.
        const ended = /\n$/.test(fields) ? fields : fields + eol;
        changed = ended + eol + `## Update ${stamp}` + eol + eol + update.split('\n').join(eol) + eol;
      } else {
        changed = setNoteField(text.replace(/^review:\s*[^\n]*/m, 'review: done'), 'reviewed', stamp);
        changed = setNoteField(changed, 'closed_note', note);
        if (!/^review: done/m.test(changed)) refuse(`${report.page} has no review field to close.`);
      }
      writeAtomicText(report.fullPath, changed);
      // SELF-TEST ONLY: a fault between the Report and its map, which the journal must roll back whole.
      if ((process.env['LIBRARY_REPORTS_FAULT'] ?? '') === 'after-note') throw new Error('LIBRARY_REPORTS_FAULT stopped the write after the Report and before the map');
      pendingCount = updateShelfNoteIndex(book).pendingCount;
      const completion = completeBookMutation(mutation);
      manifestSummary = completion.summary;
      mutation = null;
      trimJournal = completion.status === 'committed';
    } catch (error) {
      const failure = (error as Error).message;
      const rollback = runRollback(journalPath);
      settle(mutation, rollback);
      return { refusal: `The Report was not ${action === 'amend' ? 'amended' : 'withdrawn'}. ${failure.replace(/\.$/, '')}. Rollback: ${rollback}.`, value: null };
    } finally {
      if (trimJournal && journalPath !== null) trimCommittedCaptureJournal(journalPath, mapPath);
      exitBookLock(lock);
    }

    plan['status'] = action === 'amend' ? 'amended' : 'withdrawn';
    if (action === 'amend') {
      plan['updated'] = stamp;
      plan['update_count'] = count;
    } else {
      plan['review'] = 'done';
      plan['reviewed'] = stamp;
    }
    plan['pending_count'] = pendingCount;
    plan['journal'] = journalPath ? workspaceRelative(workspace, journalPath) : null;
    plan['manifest'] = manifestSummary;
    return { refusal: null, value: plan };
  } catch (error) {
    return { refusal: (error as Error).message, value: null };
  }
}

// --- book add-page ---------------------------------------------------------------------------------

function addPage(argv: string[], workspace: string): WriterResult {
  const parsed = parseArguments(argv, argumentTable('book', 'add-page'));
  // THE SECOND FORM (D8): a raw/ batch as the Book's sources/ pages, with no <page> positional.
  if (parsed.options.has('from-folder') || parsed.flags.has('from-folder')) return addFromFolder(parsed, workspace);
  const slug = parsed.positional[0] ?? '';
  const pagePath = parsed.positional[1] ?? '';

  // A BOOK OF THIS LIBRARY'S OWN COLLECTION, NOT THE SHELF (S67, game-admin's Report): the refusal names its writer
  // rather than only saying no Shelf Book is listed.
  let book: ReturnType<typeof getShelfBook>;
  try {
    book = getShelfBook(workspace, slug);
  } catch (error) {
    if (/^[a-z0-9][a-z0-9-]*$/.test(slug) && isLocalBackend(workspace) && collectionBookSlugs(workspace, 'active').includes(slug)) {
      refuse(
        `'${slug}' is a Book in this Library's own collection, not on the Shelf. Add a page to it with ` +
          `deskpost collection add-page ${slug} ${pagePath || '<page>'} --content-path <file> --preflight, then --user-confirmed --plan-id <id>.`,
      );
    }
    throw error;
  }
  if (book.isCapture) {
    refuse(
      `Shelf Book '${slug}' is a capture Book. Capture into it with deskpost capture ${slug}; book add-page is for adding a page to a curated Book.`,
    );
  }
  if (!fs.existsSync(book.wikiPath)) refuse(`Shelf Book '${slug}' has no pages directory at shelf/${slug}/wiki.`);
  assertShelfBookOpen(workspace, slug, 'adding a page to it');

  const { body, source } = resolveBody(workspace, parsed.options.get('content-path'), parsed.options.get('body'), 'page');
  if (!body.trim()) refuse('The page body is empty; nothing was added.');
  const placeholder = unfilledPlaceholderRefusal(body, 'book add-page');
  if (placeholder !== null) refuse(placeholder);
  const bodyWarning = inlineBodyWarning(argv, source, body);

  const page = convertToBookPagePath(pagePath);
  const relative = `${page}.md`;
  const fullPath = path.join(book.wikiPath, ...relative.split('/'));
  // THE PAGE STAYS INSIDE THE BOOK (S67, plan 0.3): a folder that is a link or junction would carry it out.
  assertInsideRoot(book.wikiPath, relative, `shelf/${slug}/wiki`);
  if (fs.existsSync(fullPath)) {
    refuse(`shelf/${slug}/wiki/${relative} already exists. book add-page only ever adds a page; choose another page path.`);
  }

  const rendered = convertToShelfPageBody(body, parsed.options.get('title') ?? '');
  const mapPath = path.join(book.wikiPath, '_index.md');
  const mapIsGenerated = testGeneratedReaderMap(mapPath);
  // THE TOPIC INDEX GAINS THE PAGE'S LINE (kickoffs/s101 row 3; PLAN-correct-and-find.md D3): a page added under a folder
  // whose `_index.md` does not already link it gets one line at that index's end. Appending removes no text, so this
  // writer stays ungated; the index is planned again under the lock and journaled with the page.
  const topicPage = topicIndexPage(page);
  const topicIndexFull = topicPage ? path.join(book.wikiPath, ...`${topicPage}.md`.split('/')) : null;
  const planTopicIndex = (): TopicIndexPlan | null => {
    if (topicIndexFull === null || !fs.existsSync(topicIndexFull)) return null;
    const planned = planTopicIndexLine(fs.readFileSync(topicIndexFull, 'utf8'), slug, page, rendered.title);
    if (planned === 'open-fence') {
      refuse(
        `The topic index shelf/${slug}/wiki/${topicPage}.md ends inside an unclosed code fence, so a link added at its end ` +
          'would show as code, not a link. Close the fence in the topic index first. Nothing was added.',
      );
    }
    return planned;
  };
  const topicPlan = planTopicIndex();

  const plan: Record<string, PsJsonValue> = {
    schema: LIBRARY_OUTPUT_SCHEMA,
    operation: 'Add a page to a Shelf Book',
    book: book.bookRoot,
    book_title: book.title,
    page: `${book.bookRoot}/wiki/${relative}`,
    page_title: rendered.title,
    title_source: rendered.titleSource,
    body_characters: body.length,
    ...(bodyWarning !== null ? { body_warning: bodyWarning } : {}),
    source,
    reader_map_action: mapIsGenerated
      ? 'regenerate from the pages on disk'
      : 'append the link; this map is curated, so it is not regenerated',
    reader_map_unlisted: getUnlistedBookPages(book).length,
    topic_index: topicPlan === null ? null : topicPlan.status,
    confirmation_required: false,
    shared_library_write: false,
    scope:
      'Creates one new page in this open Shelf Book, regenerates its reader map, and commits a new Discovery ' +
      'manifest generation in the same locked window. ' +
      (topicPlan !== null && topicPlan.status === 'updated'
        ? `The topic index ${topicPage}.md gains one line at its end; no other existing page is changed, and none is removed.`
        : 'No existing page is read, changed, or removed.'),
  };
  if (parsed.flags.has('preflight')) return { refusal: null, value: plan };

  let lock: BookLock | null = null;
  let journalPath: string | null = null;
  let mutation: BookMutation | null = null;
  const createdDirectories: string[] = [];
  try {
    lock = enterBookLock(workspace, book.bookRoot, LOCK_TIMEOUT_SECONDS);

    // Re-checked under the lock: the collision test above happened before anyone was excluded, so
    // on its own it is exactly the check-then-write race this item exists to close.
    assertInsideRoot(book.wikiPath, relative, `shelf/${slug}/wiki`);
    if (fs.existsSync(fullPath)) {
      refuse(`shelf/${slug}/wiki/${relative} was created while this page was being prepared. Nothing was written.`);
    }

    mutation = enterBookMutation({
      workspace,
      slug: book.slug,
      bookRoot: book.bookRoot,
      reason: `Add page ${relative}`,
      lock,
    });
    const topicNow = planTopicIndex();
    journalPath = writeBookJournal({
      workspace,
      bookRoot: book.bookRoot,
      operation: `Add page ${relative}`,
      paths: [fullPath, mapPath, ...(topicNow !== null && topicNow.newText !== null ? [topicIndexFull!] : [])],
    }).journalPath;

    let parent = path.dirname(fullPath);
    while (!fs.existsSync(parent)) {
      createdDirectories.push(parent);
      parent = path.dirname(parent);
    }
    if (createdDirectories.length) fs.mkdirSync(path.dirname(fullPath), { recursive: true });

    fs.writeFileSync(fullPath, rendered.body, { encoding: 'utf8', flag: 'wx' });
    if (readUtf8(fullPath) !== rendered.body) {
      refuse(`The page was written but did not read back identically: ${book.bookRoot}/wiki/${relative}`);
    }
    // THE TOPIC INDEX BEFORE THE READBACK, so the reach check below sees it.
    if (topicNow !== null && topicNow.newText !== null) {
      writeAtomicText(topicIndexFull!, topicNow.newText);
      if (fs.readFileSync(topicIndexFull!, 'utf8') !== topicNow.newText) refuse(`The topic index ${topicPage}.md was written but did not read back identically.`);
    }
    plan['topic_index'] = topicNow === null ? null : topicNow.status;

    // A generated map is regenerated, so it can never drift. A curated one is appended to, because
    // regenerating it would destroy sections and annotations a reader wrote -- and an additive
    // write that can destroy text is not additive.
    if (mapIsGenerated) plan['reader_map_pages'] = updateShelfBookIndex(book).pageCount;
    else addShelfBookIndexLink(book, page, rendered.title);
    // REACHED, NOT LISTED (kickoffs/s101 ruling 4): the root map or a topic index it links reaches the new page.
    if (getUnlistedBookPages(book).includes(relative)) {
      refuse(`The reader map was updated but does not reach ${relative}.`);
    }

    plan['manifest'] = completeBookMutation(mutation).summary;
    mutation = null;

    plan['status'] = 'added';
    plan['reader_map'] = `${book.bookRoot}/wiki/_index.md`;
    plan['reader_map_unlisted'] = getUnlistedBookPages(book).length;
    plan['journal'] = workspaceRelative(workspace, journalPath);
    plan['next'] = mapIsGenerated
      ? 'The Book is open; read the new page with mcp__validated-book-reader__read_open_book_page.'
      : "This Book's reader map is curated, so the new link was appended at the end. Move it into the right section if it belongs elsewhere.";
  } catch (error) {
    const failure = (error as Error).message;
    const rollback = runRollback(journalPath, () => {
      // A directory this operation created has no prior state to journal, so it is unwound here --
      // deepest first, and only while empty, so a concurrent writer's page survives.
      for (const directory of createdDirectories) {
        if (fs.existsSync(directory) && fs.readdirSync(directory).length === 0) fs.rmdirSync(directory);
      }
    });
    settle(mutation, rollback);
    return { refusal: `The page was not added. ${failure}. Rollback: ${rollback}.`, value: null };
  } finally {
    exitBookLock(lock);
  }

  return { refusal: null, value: plan };
}

// --- book add-page --from-folder: the source home ---------------------------------------------------

const FROM_FOLDER_USAGE = 'deskpost book add-page <slug> --from-folder raw/<batch> [--preflight]';
const SOURCES_TOPIC = 'sources';

/**
 * A source file's page name (D8): its stem lowercased, every run of characters outside `[a-z0-9]` turned to one hyphen,
 * and the ends trimmed. Empty when nothing is left, which refuses the batch.
 */
function sourcePageName(fileName: string): string {
  const stem = fileName.replace(/\.[^.]*$/, '');
  return stem.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

interface SourceFile {
  file: string;
  name: string;
  page: string;
  fullPath: string;
  rendered: RenderedPage;
}

/**
 * `deskpost book add-page <slug> --from-folder raw/<batch>` (kickoffs/s104 row 1; PLAN-correct-and-find.md D8): a flat
 * batch directly under `raw/`, each `.md` or `.txt` file a page `sources/<name>` of an open curated Shelf Book, in one
 * lock, one journal, one manifest generation and one reader-map update.
 *
 * THE WHOLE BATCH OR NONE OF IT. Any file that cannot become a page -- a name two files reach, a name the Book already
 * has, an empty name, an unreadable or empty file, a refused character, a file that is neither `.md` nor `.txt`, a
 * subfolder -- refuses the batch, naming each, and nothing is written. A batch partly compiled would read as compiled.
 *
 * NOTHING IN `raw/` IS TOUCHED: eviction is offered and never performed, so the result's `next` names the batch as
 * ready to evict, with its owner when `internal/raw-batch-owners.json` records one.
 */
function addFromFolder(parsed: ReturnType<typeof parseArguments>, workspace: string): WriterResult {
  const slug = parsed.positional[0] ?? '';
  if (!slug) refuse(`book add-page --from-folder needs a Book slug: ${FROM_FOLDER_USAGE}.`);
  // D7 IS NOT BUILT, SO THIS FORM CHECKS ITS OWN ARITY, in words the declared tables can keep.
  if (parsed.positional.length > 1) {
    refuse(`book add-page --from-folder takes no <page>: each file in the batch names its own page under sources/. Nothing was added. Usage: ${FROM_FOLDER_USAGE}.`);
  }
  for (const option of ['content-path', 'body', 'title']) {
    if (parsed.options.has(option) || parsed.flags.has(option)) {
      refuse(`book add-page --from-folder takes no --${option}: each file is a page's text and names its own title. Nothing was added.`);
    }
  }
  const folderArgument = (parsed.options.get('from-folder') ?? '').trim();
  if (!folderArgument) refuse(`--from-folder needs the batch folder: ${FROM_FOLDER_USAGE}.`);

  const book = getShelfBook(workspace, slug);
  if (book.isCapture) {
    refuse(`Shelf Book '${slug}' is a capture Book. Capture into it with deskpost capture ${slug}; book add-page is for adding pages to a curated Book.`);
  }
  if (!fs.existsSync(book.wikiPath)) refuse(`Shelf Book '${slug}' has no pages directory at shelf/${slug}/wiki.`);
  assertShelfBookOpen(workspace, slug, 'adding pages to it');

  // A BATCH DIRECTLY UNDER raw/, named plainly or as a path: not raw/ itself, nothing deeper, nothing outside.
  const rawRoot = path.resolve(workspace, 'raw');
  const folder = path.resolve(path.isAbsolute(folderArgument) ? folderArgument : path.join(workspace, folderArgument));
  const inRaw = path.relative(rawRoot, folder);
  if (!inRaw || inRaw.startsWith('..') || path.isAbsolute(inRaw) || /[\\/]/.test(inRaw)) {
    refuse(`--from-folder ${folderArgument} is not a batch directly under raw/ (resolved to ${folder}). Name a batch folder such as raw/<batch>. Nothing was added.`);
  }
  const batch = `raw/${inRaw}`;
  if (!fs.existsSync(folder) || !fs.lstatSync(folder).isDirectory()) {
    refuse(`${batch} is not a folder${fs.existsSync(folder) ? ' (a link or a file)' : ''}. Nothing was added.`);
  }

  const faults: string[] = [];
  const files: SourceFile[] = [];
  const entries = fs.readdirSync(folder, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const where = `${batch}/${entry.name}`;
    if (entry.isDirectory()) {
      faults.push(`${where}/ is a subfolder; a batch compiled with --from-folder is flat`);
      continue;
    }
    if (!entry.isFile()) {
      faults.push(`${where} is not a plain file`);
      continue;
    }
    const extension = path.extname(entry.name).toLowerCase();
    if (extension !== '.md' && extension !== '.txt') {
      faults.push(`${where} is neither .md nor .txt`);
      continue;
    }
    const name = sourcePageName(entry.name);
    if (!name) {
      faults.push(`${where} leaves no page name (its name has no letter or digit)`);
      continue;
    }
    let body: string;
    try {
      body = readUtf8(path.join(folder, entry.name));
    } catch (error) {
      faults.push(`${where} could not be read: ${(error as Error).message}`);
      continue;
    }
    const stray = strayControlRefusal(body, where);
    if (stray !== null) {
      faults.push(stray.replace(/\s*Nothing was (?:added|written)\.?\s*$/i, ''));
      continue;
    }
    if (!body.trim()) {
      faults.push(`${where} is empty`);
      continue;
    }
    const page = `${SOURCES_TOPIC}/${name}`;
    const fullPath = path.join(book.wikiPath, SOURCES_TOPIC, `${name}.md`);
    if (fs.existsSync(fullPath)) {
      faults.push(`${where} would be the page ${page}, which shelf/${slug} already has`);
      continue;
    }
    // A .txt FILE, OR AN .md WITHOUT A LEADING H1, IS TITLED BY ITS STEM.
    const rendered = renderPageBody(body, entry.name.replace(/\.[^.]*$/, ''));
    files.push({ file: entry.name, name, page, fullPath, rendered });
  }
  const byName = new Map<string, string[]>();
  for (const source of files) byName.set(source.name, [...(byName.get(source.name) ?? []), source.file]);
  for (const [name, named] of byName) {
    if (named.length > 1) faults.push(`${named.map((file) => `${batch}/${file}`).join(' and ')} would all be the page ${SOURCES_TOPIC}/${name}`);
  }
  if (!faults.length && !files.length) faults.push(`${batch} holds no .md or .txt file`);
  if (faults.length) {
    refuse(`The batch ${batch} was not added: ${faults.length} problem(s), and a batch is added whole or not at all. ${faults.join('; ')}. Nothing was added.`);
  }

  // THE TOPIC INDEX: created with `# Sources` and one line per page, or gaining D3's line for each page it does not list.
  const topicIndexFull = path.join(book.wikiPath, SOURCES_TOPIC, '_index.md');
  const planTopicIndex = (): { status: 'created' | 'updated' | 'already-listed'; newText: string | null } => {
    const lines = files.map((source) => `- [[${source.page}|${linkLabel(source.rendered.title)}]]`);
    if (!fs.existsSync(topicIndexFull)) return { status: 'created', newText: `# Sources\n\n${lines.join('\n')}\n` };
    let text = fs.readFileSync(topicIndexFull, 'utf8');
    let changed = false;
    for (const source of files) {
      const planned = planTopicIndexLine(text, slug, source.page, source.rendered.title);
      if (planned === 'open-fence') {
        refuse(
          `The topic index shelf/${slug}/wiki/${SOURCES_TOPIC}/_index.md ends inside an unclosed code fence, so a link added at its end ` +
            'would show as code, not a link. Close the fence in the topic index first. Nothing was added.',
        );
      }
      if (planned.newText !== null) {
        text = planned.newText;
        changed = true;
      }
    }
    return changed ? { status: 'updated', newText: text } : { status: 'already-listed', newText: null };
  };
  const topicPlan = planTopicIndex();
  const mapPath = path.join(book.wikiPath, '_index.md');
  const mapIsGenerated = testGeneratedReaderMap(mapPath);
  let owner: { project: string } | null = null;
  let ownerUnread: string | null = null;
  try {
    owner = rawBatchOwner(workspace, inRaw);
  } catch (error) {
    ownerUnread = (error as Error).message;
  }

  const plan: Record<string, PsJsonValue> = {
    schema: LIBRARY_OUTPUT_SCHEMA,
    operation: 'Add a batch of source pages to a Shelf Book',
    book: book.bookRoot,
    book_title: book.title,
    batch,
    batch_owner: owner === null ? null : owner.project,
    ...(ownerUnread !== null ? { batch_owner_unread: ownerUnread } : {}),
    pages: files.map((source) => ({ file: source.file, page: `${book.bookRoot}/wiki/${source.page}.md`, page_title: source.rendered.title })),
    page_count: files.length,
    topic_index: topicPlan.status,
    reader_map_action: mapIsGenerated
      ? 'regenerate from the pages on disk'
      : `append the ${SOURCES_TOPIC}/_index link if the map does not reach it; this map is curated, so it is not regenerated`,
    confirmation_required: false,
    shared_library_write: false,
    scope:
      `Creates ${files.length} new page(s) under ${SOURCES_TOPIC}/ in this open Shelf Book, ` +
      `${topicPlan.status === 'created' ? 'creates' : topicPlan.status === 'updated' ? 'adds their lines to' : 'leaves'} the topic index ${SOURCES_TOPIC}/_index.md, ` +
      'updates the reader map, and commits one Discovery manifest generation in the same locked window. Nothing under raw/ is read ' +
      'after this, changed, moved or removed.',
  };
  if (parsed.flags.has('preflight')) return { refusal: null, value: plan };

  let lock: BookLock | null = null;
  let journalPath: string | null = null;
  let mutation: BookMutation | null = null;
  const createdDirectories: string[] = [];
  try {
    lock = enterBookLock(workspace, book.bookRoot, LOCK_TIMEOUT_SECONDS);
    // Re-checked under the lock: a page named here may have been created while the batch was being read.
    for (const source of files) {
      assertInsideRoot(book.wikiPath, `${source.page}.md`, `shelf/${slug}/wiki`);
      if (fs.existsSync(source.fullPath)) refuse(`shelf/${slug}/wiki/${source.page}.md was created while this batch was being prepared. Nothing was written.`);
    }
    mutation = enterBookMutation({ workspace, slug: book.slug, bookRoot: book.bookRoot, reason: `Add ${files.length} source page(s) from ${batch}`, lock });
    const topicNow = planTopicIndex();
    journalPath = writeBookJournal({
      workspace,
      bookRoot: book.bookRoot,
      operation: `Add ${files.length} source page(s) from ${batch}`,
      paths: [...files.map((source) => source.fullPath), mapPath, topicIndexFull],
    }).journalPath;

    let parent = path.join(book.wikiPath, SOURCES_TOPIC);
    while (!fs.existsSync(parent)) {
      createdDirectories.push(parent);
      parent = path.dirname(parent);
    }
    if (createdDirectories.length) fs.mkdirSync(path.join(book.wikiPath, SOURCES_TOPIC), { recursive: true });

    for (const source of files) {
      fs.writeFileSync(source.fullPath, source.rendered.body, { encoding: 'utf8', flag: 'wx' });
      if (readUtf8(source.fullPath) !== source.rendered.body) refuse(`The page was written but did not read back identically: ${book.bookRoot}/wiki/${source.page}.md`);
    }
    if (fromFolderFault() === 'after-pages') refuse('FAULT INJECTED after the pages were written (a real run never reaches this)');
    if (topicNow.newText !== null) {
      writeAtomicText(topicIndexFull, topicNow.newText);
      if (fs.readFileSync(topicIndexFull, 'utf8') !== topicNow.newText) refuse(`The topic index ${SOURCES_TOPIC}/_index.md was written but did not read back identically.`);
    }
    plan['topic_index'] = topicNow.status;

    if (mapIsGenerated) plan['reader_map_pages'] = updateShelfBookIndex(book).pageCount;
    else if (getUnlistedBookPages(book).some((relative) => relative.startsWith(`${SOURCES_TOPIC}/`))) {
      addShelfBookIndexLink(book, `${SOURCES_TOPIC}/_index`, 'Sources');
    }
    // REACHED, NOT LISTED: the root map, or the topic index it links, reaches every new page.
    const unreached = files.filter((source) => getUnlistedBookPages(book).includes(`${source.page}.md`)).map((source) => source.page);
    if (unreached.length) refuse(`The reader map was updated but does not reach ${unreached.join(', ')}.`);

    plan['manifest'] = completeBookMutation(mutation).summary;
    mutation = null;
  } catch (error) {
    const failure = (error as Error).message;
    const rollback = runRollback(journalPath, () => {
      for (const directory of createdDirectories) {
        if (fs.existsSync(directory) && fs.readdirSync(directory).length === 0) fs.rmdirSync(directory);
      }
    });
    settle(mutation, rollback);
    return { refusal: `The batch was not added. ${failure}. Rollback: ${rollback}.`, value: null };
  } finally {
    exitBookLock(lock);
  }

  plan['status'] = 'added';
  plan['reader_map'] = `${book.bookRoot}/wiki/_index.md`;
  plan['reader_map_unlisted'] = getUnlistedBookPages(book).length;
  plan['journal'] = workspaceRelative(workspace, journalPath!);
  plan['next'] =
    `${batch} is compiled into ${book.bookRoot}/wiki/${SOURCES_TOPIC}/ and is ready to evict` +
    (owner !== null ? ` (its owner is the Project ${owner.project})` : '') +
    '. Nothing under raw/ was deleted: remove the batch folder by hand once nothing else needs it. ' +
    `To record where these pages came from, keep the Book's source list with deskpost book sources ${slug} --set --content-path <json> --preflight.`;
  return { refusal: null, value: plan };
}

/** A test hook, named in the self-test that uses it: where to stop a --from-folder batch after its pages are written. */
function fromFolderFault(): string {
  return (process.env['LIBRARY_BOOK_FROM_FOLDER_FAULT'] ?? '').trim();
}

// --- book sources: the source list -----------------------------------------------------------------

const SOURCES_USAGE =
  'deskpost book sources <slug> [--json]; ' +
  'deskpost book sources <slug> (--set --content-path <list.json> | --mark-compiled --content-path <id-to-sha256.json>) (--preflight | --base-sha256 <current_sha256 or absent>)';

/** The Book's source list file, `shelf/<slug>/_sources.md`, beside `_catalog-entry.md`. */
function sourceListFile(book: ShelfBook): string {
  return path.join(path.dirname(book.wikiPath), SOURCE_LIST_FILE);
}

/** A page of this Book, by its Book-relative path: its canonical form when it exists, else null. */
function bookPageFinder(book: ShelfBook): (page: string) => string | null {
  return (page: string) => {
    let canonical: string;
    try {
      canonical = convertToBookPagePath(page);
    } catch {
      return null;
    }
    const full = path.join(book.wikiPath, ...`${canonical}.md`.split('/'));
    return fs.existsSync(full) && fs.statSync(full).isFile() ? canonical : null;
  };
}

/** The list on disk, validated; refused, naming each problem, when it is there and unreadable. */
function readSourceList(book: ShelfBook, slug: string): { text: string | null; list: SourceList | null } {
  const file = sourceListFile(book);
  if (!fs.existsSync(file)) return { text: null, list: null };
  const text = readUtf8(file);
  const block = sourceListBlock(text);
  const problems = 'problem' in block ? [block.problem] : validateSourceList(block.value, bookPageFinder(book)).problems;
  if (problems.length) {
    refuse(
      `shelf/${slug}/${SOURCE_LIST_FILE} cannot be read as a source list: ${problems.join('; ')}. Replace it whole with ` +
        `deskpost book sources ${slug} --set --content-path <json> --preflight. Nothing was written.`,
    );
  }
  return { text, list: validateSourceList((block as { value: unknown }).value, bookPageFinder(book)).list };
}

/** A JSON file given with --content-path (or --sources-compiled), parsed, or refused by name. */
function readJsonFile(workspace: string, given: string, option: string): unknown {
  const full = resolveContentPath(workspace, given, option);
  if (!fs.existsSync(full) || !fs.statSync(full).isFile()) refuse(`${option} ${given} was not found (resolved to ${full}). Nothing was written.`);
  try {
    return JSON.parse(readUtf8(full));
  } catch (error) {
    refuse(`${option} ${given} is not JSON: ${(error as Error).message}. Nothing was written.`);
  }
}

/**
 * The mark `--sources-compiled <file>` makes inside a page replace (D1, D8): the list as it will be written, or a
 * refusal that names `--sources-compiled`. Refused before anything else about the replace, so a Book with no list
 * says so first.
 */
function plannedSourcesMark(workspace: string, book: ShelfBook, slug: string, given: string): { list: SourceList; ids: string[] } {
  if (!fs.existsSync(sourceListFile(book))) {
    refuse(
      `--sources-compiled needs a source list, and shelf/${slug}/${SOURCE_LIST_FILE} does not exist. Create it with ` +
        `deskpost book sources ${slug} --set --content-path <json> --preflight first. Nothing was written.`,
    );
  }
  const map = readCompiledMap(readJsonFile(workspace, given, '--sources-compiled'));
  if (map.marks === null) refuse(`--sources-compiled ${given} is not a map of source id to sha256: ${map.problems.join('; ')}. Nothing was written.`);
  const current = readSourceList(book, slug).list!;
  const marked = markCompiled(current, map.marks, utcStamp());
  if (marked.problems.length) refuse(`--sources-compiled ${given} names a source the list does not hold: ${marked.problems.join('; ')}. Nothing was written.`);
  return { list: marked.list, ids: [...map.marks.keys()] };
}

/**
 * `deskpost book sources <slug>` (kickoffs/s104 row 2; PLAN-correct-and-find.md D8): reads a Shelf Book's source list,
 * seated, with the Book open. `--set` replaces the list whole after validating it, and is the only form that creates
 * the file; `--mark-compiled` records new fingerprints with the UTC instant. Each write is BOUND, NOT APPROVED, as a page
 * replace is: `--preflight` gives the file's `current_sha256` (or `absent`), and the apply requires it as `--base-sha256`,
 * under the Book lock and journal. The list is not a page, so no Discovery generation is committed for it.
 */
function sourcesVerb(argv: string[], workspace: string): WriterResult {
  const parsed = parseArguments(argv, argumentTable('book', 'sources'));
  const slug = parsed.positional[0] ?? '';
  if (!slug) refuse(`book sources needs a Book slug: ${SOURCES_USAGE}.`);
  if (parsed.positional.length > 1) refuse(`book sources takes one Book slug, not '${parsed.positional.slice(1).join(' ')}': ${SOURCES_USAGE}.`);
  const set = parsed.flags.has('set');
  const mark = parsed.flags.has('mark-compiled');
  if (set && mark) refuse(`book sources takes --set or --mark-compiled, not both: ${SOURCES_USAGE}.`);

  const book = getShelfBook(workspace, slug);
  if (book.isCapture) refuse(`Shelf Book '${slug}' is a capture Book; a source list belongs to a curated Book, whose pages it feeds. Nothing was written.`);
  const file = sourceListFile(book);
  const relative = `${book.bookRoot}/${SOURCE_LIST_FILE}`;

  if (!set && !mark) {
    for (const option of ['content-path', 'base-sha256']) {
      if (parsed.options.has(option) || parsed.flags.has(option)) refuse(`book sources takes --${option} only with --set or --mark-compiled: ${SOURCES_USAGE}.`);
    }
    if (parsed.flags.has('preflight')) refuse(`book sources takes --preflight only with --set or --mark-compiled: ${SOURCES_USAGE}.`);
    assertShelfBookOpen(workspace, slug, 'reading its source list');
    const { text, list } = readSourceList(book, slug);
    return {
      refusal: null,
      value: {
        schema: LIBRARY_OUTPUT_SCHEMA,
        operation: 'Read a Shelf Book source list',
        book: book.bookRoot,
        book_title: book.title,
        path: relative,
        present: text !== null,
        current_sha256: sourceListSha256(text),
        pin: list === null ? null : list.pin,
        source_count: list === null ? 0 : list.sources.length,
        sources: (list === null ? [] : list.sources) as unknown as PsJsonValue,
        next:
          text === null
            ? `This Book keeps no source list yet. Write one with deskpost book sources ${slug} --set --content-path <json> --preflight.`
            : `Change it with --set (the whole list) or --mark-compiled (new fingerprints), each --preflight first.`,
      },
    };
  }

  const preflight = parsed.flags.has('preflight');
  const base = (parsed.options.get('base-sha256') ?? '').trim().toLowerCase();
  if (preflight === (base !== '')) refuse(`book sources --${set ? 'set' : 'mark-compiled'} needs exactly one of --preflight or --base-sha256 <the preflight's current_sha256>: ${SOURCES_USAGE}.`);
  if (base && base !== ABSENT && !/^[0-9a-f]{64}$/.test(base)) {
    refuse(`--base-sha256 must be the 64 hex characters the preflight gave as current_sha256, or ${ABSENT} for a Book with no source list yet. Nothing was written.`);
  }
  const contentPath = (parsed.options.get('content-path') ?? '').trim();
  if (!contentPath) refuse(`book sources --${set ? 'set' : 'mark-compiled'} needs --content-path <file>: ${SOURCES_USAGE}.`);
  assertShelfBookOpen(workspace, slug, 'changing its source list');

  const verb = set ? '--set' : '--mark-compiled';
  // THE PROPOSED LIST, from the file on disk as it is now. Planned again under the lock.
  const propose = (): { current: string; list: SourceList; marked: string[] } => {
    const onDisk = fs.existsSync(file) ? readUtf8(file) : null;
    const current = sourceListSha256(onDisk);
    const given = readJsonFile(workspace, contentPath, '--content-path');
    if (set) {
      const checked = validateSourceList(given, bookPageFinder(book));
      if (checked.list === null) refuse(`The source list in ${contentPath} is not valid: ${checked.problems.join('; ')}. Nothing was written.`);
      return { current, list: checked.list, marked: [] };
    }
    if (onDisk === null) {
      refuse(`shelf/${slug} has no source list yet, so there is nothing to mark. Create it with deskpost book sources ${slug} --set --content-path <json> --preflight. Nothing was written.`);
    }
    const map = readCompiledMap(given);
    if (map.marks === null) refuse(`${contentPath} is not a map of source id to sha256: ${map.problems.join('; ')}. Nothing was written.`);
    const marked = markCompiled(readSourceList(book, slug).list!, map.marks, utcStamp());
    if (marked.problems.length) refuse(`${contentPath} names a source the list does not hold: ${marked.problems.join('; ')}. Nothing was written.`);
    return { current, list: marked.list, marked: [...map.marks.keys()] };
  };
  const proposed = propose();
  const proposedText = renderSourceList(proposed.list);
  const proposedSha256 = sourceListSha256(proposedText);
  const applyLine = `deskpost book sources ${slug} ${verb} --content-path ${contentPath} --base-sha256 ${proposed.current}`;
  const plan: Record<string, PsJsonValue> = {
    schema: LIBRARY_OUTPUT_SCHEMA,
    operation: set ? 'Replace a Shelf Book source list' : 'Mark sources of a Shelf Book compiled',
    book: book.bookRoot,
    book_title: book.title,
    path: relative,
    current_sha256: proposed.current,
    proposed_sha256: proposedSha256,
    source_count: proposed.list.sources.length,
    ...(mark ? { marked: proposed.marked } : {}),
    confirmation_required: false,
    shared_library_write: false,
    scope:
      `${set ? (proposed.current === ABSENT ? 'Creates' : 'Replaces') : 'Records new fingerprints in'} this open Shelf Book's source list, ` +
      'bound to the file the preflight read and kept in the Book journal. It is not a page, so no page, reader map or Discovery generation changes.',
  };
  if (set && proposed.current !== ABSENT && proposed.current === proposedSha256) {
    plan['status'] = 'unchanged';
    plan['next'] = 'The source list already holds this; nothing was written.';
    return { refusal: null, value: plan };
  }
  if (preflight) {
    plan['next'] = applyLine;
    return { refusal: null, value: plan };
  }
  const stale = `${relative} changed after the preflight (its hash is not --base-sha256), so nothing was written. Run --preflight again.`;
  if (base !== proposed.current) refuse(stale);

  let lock: BookLock | null = null;
  let journalPath: string | null = null;
  try {
    lock = enterBookLock(workspace, book.bookRoot, LOCK_TIMEOUT_SECONDS);
    // RE-READ UNDER THE LOCK: the hash check above happened before anyone was excluded, and a mark takes its instant now.
    const now = propose();
    if (now.current !== base) refuse(stale);
    const text = renderSourceList(now.list);
    journalPath = writeBookJournal({ workspace, bookRoot: book.bookRoot, operation: `${set ? 'Set' : 'Mark'} the source list`, paths: [file] }).journalPath;
    writeAtomicText(file, text);
    if (readUtf8(file) !== text) refuse(`The source list was written but did not read back identically: ${relative}`);
    plan['proposed_sha256'] = sourceListSha256(text);
  } catch (error) {
    const failure = (error as Error).message;
    const rollback = runRollback(journalPath);
    return { refusal: `The source list was not written. ${failure}. Rollback: ${rollback}.`, value: null };
  } finally {
    exitBookLock(lock);
  }
  delete plan['next'];
  plan['status'] = 'written';
  plan['current_sha256'] = plan['proposed_sha256']!;
  delete plan['proposed_sha256'];
  plan['journal'] = workspaceRelative(workspace, journalPath!);
  plan['next'] = `Read it with deskpost book sources ${slug}.`;
  return { refusal: null, value: plan };
}

// --- book replace-page -----------------------------------------------------------------------------

const REPLACE_PAGE_USAGE =
  'deskpost book replace-page <slug> <page> --content-path <file> [--sources-compiled <id-to-sha256.json>] [--as-given] (--preflight [--expect-sha256 <the read\'s sha256>] | --base-sha256 <the preflight\'s current_sha256>)';

/** A test hook, named in the self-test that uses it: where to stop a replace after its journal is written. */
function replacePageFault(): string {
  return (process.env['LIBRARY_BOOK_REPLACE_PAGE_FAULT'] ?? '').trim();
}

// --- book get-page: a byte-exact working copy, without changing the Book ------------------------------

function getPage(argv: string[], workspace: string): WriterResult {
  const parsed = parseArguments(argv, argumentTable('book', 'get-page'));
  const slug = parsed.positional[0] ?? '';
  const pagePath = parsed.positional[1] ?? '';
  const givenOut = parsed.options.get('out')?.trim();
  if (!slug || !pagePath || !givenOut) refuse('book get-page needs a Book slug, a page path and --out <file>: deskpost book get-page <slug> <page> --out <file> [--seat <s>]. Nothing was written.');
  let book: ReturnType<typeof getShelfBook>;
  try { book = getShelfBook(workspace, slug); }
  catch (error) {
    if (/^[a-z0-9][a-z0-9-]*$/.test(slug) && isLocalBackend(workspace)) {
      if (collectionBookSlugs(workspace, 'active').includes(slug)) {
        refuse(`'${slug}' is a Book in this Library's own collection, not on the Shelf. Nothing was written.`);
      }
      // THE OPEN SHARED BOOK (kickoffs/s288 row 3), as collection replace-page routes it: the collection keeps only a
      // read-only archive of the slug, and the shared Book is open on this seat's Desk, so its own get-page is named.
      if (collectionBookSlugs(workspace, 'archive').includes(slug)) {
        const stateDirectory = path.join(workspace, '.claude');
        const givenSeat = parsed.options.get('seat')?.trim();
        let seat: string | null = null;
        try { seat = resolveSeatName({ seat: givenSeat, stateDirectory }).seat ?? null; } catch { seat = null; }
        if (seat && deskEntriesForSeat(stateDirectory, seat, 'books').some((entry) => parseBookRoot(entry.trim())?.root === `shared/${slug}`)) {
          // An output path the shared get-page cannot take (a single quote) keeps the Shelf error: no new refusal here.
          let out: string | null = null;
          try { out = quoteSharedCommandPath(path.resolve(givenOut), process.platform, true); } catch { out = null; }
          if (out !== null) {
            // The command ends the message, so no sentence's full stop is pasted with it.
            const command = ['deskpost shared get-page', slug, convertToBookPagePath(pagePath), '--out', out, ...(givenSeat ? ['--seat', seat] : [])].join(' ');
            refuse(`'${slug}' is not on the Shelf, and this Library's collection holds only its read-only archive. Nothing was written. For the open shared Book use: ${command}`);
          }
        }
      }
    }
    throw error;
  }
  if (book.isCapture) refuse(`Shelf Book '${slug}' is a capture Book; book get-page reads a page of a curated Book. Nothing was written.`);
  if (!fs.existsSync(book.wikiPath)) refuse(`Shelf Book '${slug}' has no pages directory at shelf/${slug}/wiki.`);
  assertShelfBookOpen(workspace, slug, 'reading a page of it into a file');
  const page = convertToBookPagePath(pagePath);
  const relative = `${page}.md`;
  assertInsideRoot(book.wikiPath, relative, `shelf/${slug}/wiki`);
  const source = path.join(book.wikiPath, ...relative.split('/'));
  if (!fs.existsSync(source) || !fs.statSync(source).isFile()) refuse(`shelf/${slug}/wiki/${relative} does not exist, so there is no page to read. Nothing was written.`);

  const out = path.resolve(givenOut);
  if (lexists(out)) refuse(`--out '${out}' already exists; book get-page never overwrites a file. Nothing was written.`);
  const parent = path.dirname(out);
  if (!fs.existsSync(parent) || !fs.statSync(parent).isDirectory()) refuse(`--out folder '${parent}' does not exist. Nothing was written.`);
  const resolvedOut = path.join(fs.realpathSync(parent), path.basename(out));
  const inside = (root: string, file: string) => {
    const relative = path.relative(root, file);
    return relative === '' || (relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative));
  };
  for (const name of ['shelf', 'internal', 'notebook']) {
    const root = path.join(workspace, name);
    if (inside(root, out) || (fs.existsSync(root) && inside(fs.realpathSync(root), resolvedOut))) {
      refuse(`--out must be outside this Library's ${name}/ folder. Nothing was written.`);
    }
  }
  const bytes = fs.readFileSync(source);
  try { new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { refuse(`shelf/${slug}/wiki/${relative} is not valid UTF-8. Nothing was written.`); }
  const sha256 = pageComparisonSha256(bytes.toString('utf8'));
  fs.writeFileSync(out, bytes, { flag: 'wx' });
  return { refusal: null, value: {
    out, bytes: bytes.length, sha256,
    next: `deskpost book replace-page ${slug} ${page} --content-path <your edited copy> --preflight --expect-sha256 ${sha256}`,
  } };
}

/**
 * `deskpost book replace-page <slug> <page> --content-path <file> (--preflight | --base-sha256 <h>)` (ADR-0070, D1).
 *
 * BOUND, NOT APPROVED (the reader's Q1): the preflight returns the page's hash and the apply requires it, so a write is
 * never blind to the page it replaces, and the previous text is kept twice, in the journal and as a restore file beside
 * it. No yes is asked: the Book is this seat's working copy, open on its Desk, and the restore is one command away.
 */
function replacePage(argv: string[], workspace: string): WriterResult {
  const parsed = parseArguments(argv, argumentTable('book', 'replace-page'));
  const slug = parsed.positional[0] ?? '';
  const pagePath = parsed.positional[1] ?? '';
  if (!slug || !pagePath) refuse(`book replace-page needs a Book slug and a page path: ${REPLACE_PAGE_USAGE}.`);
  if (parsed.flags.has('sources-compiled')) refuse('--sources-compiled needs a file: a JSON map of source id to sha256. Nothing was written.');
  const sourcesCompiled = (parsed.options.get('sources-compiled') ?? '').trim();
  if (parsed.options.has('body') || parsed.flags.has('body')) refuse(`book replace-page takes its text from --content-path only: ${REPLACE_PAGE_USAGE}.`);
  if (parsed.options.has('title') || parsed.flags.has('title')) {
    refuse('book replace-page takes no --title: the page keeps or changes its own H1 in the text you give. Nothing was written.');
  }
  const preflight = parsed.flags.has('preflight');
  const expected = (parsed.options.get('expect-sha256') ?? '').trim().toLowerCase();
  if (parsed.options.has('expect-sha256') || parsed.flags.has('expect-sha256')) {
    if (!preflight || !/^[0-9a-f]{64}$/.test(expected)) refuse('--expect-sha256 requires --preflight and the 64 hex characters returned by the page read. Nothing was written.');
  }
  const base = (parsed.options.get('base-sha256') ?? '').trim().toLowerCase();
  if (preflight === (base !== '')) {
    refuse(`book replace-page needs exactly one of --preflight or --base-sha256 <the preflight's current_sha256>: ${REPLACE_PAGE_USAGE}.`);
  }
  if (base && !/^[0-9a-f]{64}$/.test(base)) refuse('--base-sha256 must be the 64 hex characters the preflight gave as current_sha256. Nothing was written.');

  let book: ReturnType<typeof getShelfBook>;
  try {
    book = getShelfBook(workspace, slug);
  } catch (error) {
    if (/^[a-z0-9][a-z0-9-]*$/.test(slug) && isLocalBackend(workspace) && collectionBookSlugs(workspace, 'active').includes(slug)) {
      refuse(`'${slug}' is a Book in this Library's own collection, not on the Shelf. Nothing was written.`);
    }
    throw error;
  }
  if (book.isCapture) {
    refuse(`Shelf Book '${slug}' is a capture Book; its notes have their own writers. book replace-page corrects a page of a curated Book. Nothing was written.`);
  }
  if (!fs.existsSync(book.wikiPath)) refuse(`Shelf Book '${slug}' has no pages directory at shelf/${slug}/wiki.`);
  assertShelfBookOpen(workspace, slug, 'correcting a page of it');

  const page = convertToBookPagePath(pagePath);
  const relative = `${page}.md`;
  const fullPath = path.join(book.wikiPath, ...relative.split('/'));
  assertInsideRoot(book.wikiPath, relative, `shelf/${slug}/wiki`);
  if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
    refuse(`shelf/${slug}/wiki/${relative} does not exist, so there is nothing to correct. Add a new page with deskpost book add-page ${slug} ${page} --content-path <file>.`);
  }
  // THE SOURCE LIST'S MARK (D1, D8), checked before anything else about the write, so a Book with no list says so first.
  const sourcesPlan = sourcesCompiled ? plannedSourcesMark(workspace, book, slug, sourcesCompiled) : null;

  const contentPath = parsed.options.get('content-path');
  if (contentPath === undefined || !contentPath.trim()) refuse(`book replace-page needs --content-path <file>: ${REPLACE_PAGE_USAGE}.`);
  const { body } = resolveBody(workspace, contentPath, undefined, 'page');
  if (!body.trim()) refuse('The page body is empty; nothing was written.');
  const placeholder = unfilledPlaceholderRefusal(body, 'book replace-page');
  if (placeholder !== null) refuse(placeholder);
  const given = renderPageBody(body, '');

  const currentText = readUtf8(fullPath);
  // THE PAGE KEEPS ITS FRONTMATTER (kickoffs/s141 row 2): a body with none of its own is written under the current
  // page's block, byte for byte; a body with its own is written as given, and the plan names each old key it drops.
  // `--as-given` (kickoffs/s142 row 3) carries nothing over: a body with no block over a page with one is `dropped`,
  // every old key named. The restore line always carries it, so a restore puts back the previous text as it was.
  const asGiven = parsed.flags.has('as-given');
  const frontmatterOf = (text: string) => /^﻿?---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/.exec(text)?.[0] ?? '';
  const frontmatterKeys = (block: string) => block.split(/\r?\n/).slice(1, -1).flatMap((line) => /^([A-Za-z0-9_][\w.-]*)[ \t]*:/.exec(line)?.[1] ?? []);
  const currentHead = frontmatterOf(currentText);
  const givenHead = frontmatterOf(given.body);
  const frontmatter = !currentHead ? 'none' : givenHead ? 'replaced' : asGiven ? 'dropped' : 'kept';
  const frontmatterKeysRemoved =
    frontmatter === 'replaced' ? frontmatterKeys(currentHead).filter((key) => !frontmatterKeys(givenHead).includes(key)) : frontmatter === 'dropped' ? frontmatterKeys(currentHead) : [];
  const rendered = frontmatter === 'kept' ? renderPageBody(currentHead + (/\n$/.test(currentHead) ? '' : '\n') + '\n' + body.replace(/^(?:[ \t]*\r?\n)+/, ''), '') : given;
  const currentSha256 = pageComparisonSha256(currentText);
  if (expected && currentSha256 !== expected) refuse('The page changed since your read (its hash is not --expect-sha256). Nothing was written; read the current page before proposing a replacement.');
  const proposedSha256 = pageComparisonSha256(rendered.body);
  const titleBefore = readerMapLabel(currentText, relative);
  const titleAfter = rendered.title;
  const mapPath = path.join(book.wikiPath, '_index.md');
  const mapIsGenerated = testGeneratedReaderMap(mapPath);
  const counts = changeCounts(currentText.replace(/\r\n/g, '\n'), rendered.body.replace(/\r\n/g, '\n'));
  // The same multiset comparison as changeCounts, keeping removed lines in their original order.
  const keptLines = new Map<string, number>();
  for (const line of rendered.body.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n')) keptLines.set(line, (keptLines.get(line) ?? 0) + 1);
  const removedPreview: string[] = [];
  for (const line of currentText.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n')) {
    const count = keptLines.get(line) ?? 0;
    if (count) keptLines.set(line, count - 1);
    else if (removedPreview.length < 5) removedPreview.push(line.slice(0, 240));
  }
  const lineCount = (text: string) => (text.replace(/\r\n/g, '\n').replace(/\n$/, '') === '' ? 0 : text.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n').length);
  const applyLine =
    `deskpost book replace-page ${slug} ${page} --content-path ${contentPath}` +
    (sourcesPlan !== null ? ` --sources-compiled ${sourcesCompiled}` : '') +
    ` --base-sha256 ${currentSha256}` +
    (asGiven ? ' --as-given' : '');

  const plan: Record<string, PsJsonValue> = {
    schema: LIBRARY_OUTPUT_SCHEMA,
    operation: 'Replace a page of a Shelf Book',
    book: book.bookRoot,
    book_title: book.title,
    page: `${book.bookRoot}/wiki/${relative}`,
    current_sha256: currentSha256,
    proposed_sha256: proposedSha256,
    current_lines: lineCount(currentText),
    proposed_lines: lineCount(rendered.body),
    added_lines: counts.added_lines,
    removed_lines: counts.removed_lines,
    removed_lines_preview: removedPreview,
    frontmatter,
    frontmatter_keys_removed: frontmatterKeysRemoved,
    title_before: titleBefore,
    title_after: titleAfter,
    reader_map: mapIsGenerated ? 'regenerated' : 'curated: unchanged',
    ...(sourcesPlan !== null ? { sources_compiled: sourcesPlan.ids } : {}),
    confirmation_required: false,
    shared_library_write: false,
    scope:
      (sourcesPlan !== null ? `Marks ${sourcesPlan.ids.length} source(s) of shelf/${slug}/${SOURCE_LIST_FILE} compiled in the same write. ` : '') +
      'Replaces the text of one existing page of this open Shelf Book, bound to the page the preflight read: the previous ' +
      'text is kept in the Book journal and as a restore file beside it, a generated reader map is regenerated (a curated ' +
      'one is left alone), and a new Discovery manifest generation is committed in the same locked window.',
  };

  if (currentSha256 === proposedSha256) {
    plan['status'] = 'unchanged';
    plan['next'] =
      'The page already holds this text; nothing was written' +
      (sourcesPlan !== null ? `, and no source was marked. Mark them with deskpost book sources ${slug} --mark-compiled --content-path ${sourcesCompiled} --preflight.` : '.');
    return { refusal: null, value: plan };
  }
  if (preflight) {
    plan['next'] = applyLine;
    return { refusal: null, value: plan };
  }
  if (base !== currentSha256) {
    refuse(`shelf/${slug}/wiki/${relative} changed after the preflight (its hash is not --base-sha256), so nothing was written. Run --preflight again.`);
  }

  let lock: BookLock | null = null;
  let journalPath: string | null = null;
  let previousPath: string | null = null;
  let mutation: BookMutation | null = null;
  const reachedBefore = !getUnlistedBookPages(book).includes(relative);
  try {
    lock = enterBookLock(workspace, book.bookRoot, LOCK_TIMEOUT_SECONDS);

    // RE-READ UNDER THE LOCK: the hash check above happened before anyone was excluded.
    assertInsideRoot(book.wikiPath, relative, `shelf/${slug}/wiki`);
    if (!fs.existsSync(fullPath) || pageComparisonSha256(fs.readFileSync(fullPath, 'utf8')) !== base) {
      refuse(`shelf/${slug}/wiki/${relative} changed after the preflight (its hash is not --base-sha256), so nothing was written. Run --preflight again.`);
    }

    // The mark planned again under the lock: the list may have changed, and the instant is now.
    const sourcesNow = sourcesCompiled ? plannedSourcesMark(workspace, book, slug, sourcesCompiled) : null;
    const listFile = sourceListFile(book);
    mutation = enterBookMutation({ workspace, slug: book.slug, bookRoot: book.bookRoot, reason: `Replace page ${relative}`, lock });
    journalPath = writeBookJournal({
      workspace,
      bookRoot: book.bookRoot,
      operation: `Replace page ${relative}`,
      paths: [fullPath, mapPath, ...(sourcesNow !== null ? [listFile] : [])],
    }).journalPath;
    // THE RESTORE FILE: the previous page's own bytes, `.txt` so Obsidian indexes no second copy of the page.
    previousPath = journalPath.replace(/\.json$/, '') + '.previous.txt';
    fs.writeFileSync(previousPath, fs.readFileSync(fullPath), { flag: 'wx' });

    if (replacePageFault() === 'after-journal') refuse('FAULT INJECTED after the journal was written (a real run never reaches this)');
    // ATOMIC: outside the journal, the page is the only copy of its text.
    writeAtomicText(fullPath, rendered.body);
    if (readUtf8(fullPath) !== rendered.body) refuse(`The page was written but did not read back identically: ${book.bookRoot}/wiki/${relative}`);
    if (sourcesNow !== null) {
      const listText = renderSourceList(sourcesNow.list);
      writeAtomicText(listFile, listText);
      if (readUtf8(listFile) !== listText) refuse(`The source list was written but did not read back identically: ${book.bookRoot}/${SOURCE_LIST_FILE}`);
      plan['sources_compiled'] = sourcesNow.ids;
    }
    if (replacePageFault() === 'after-write') refuse('FAULT INJECTED after the page was written (a real run never reaches this)');

    // A generated map is regenerated, so a changed H1 changes its label; a curated one is a reader's and is left alone.
    if (mapIsGenerated) updateShelfBookIndex(book);
    if (reachedBefore && getUnlistedBookPages(book).includes(relative)) {
      refuse(`The reader map no longer reaches ${relative} after the replace.`);
    }

    plan['manifest'] = completeBookMutation(mutation).summary;
    mutation = null;
  } catch (error) {
    const failure = (error as Error).message;
    const rollback = runRollback(journalPath, () => {
      if (previousPath !== null && fs.existsSync(previousPath)) fs.rmSync(previousPath);
    });
    settle(mutation, rollback);
    return { refusal: `The page was not replaced. ${failure}. Rollback: ${rollback}.`, value: null };
  } finally {
    exitBookLock(lock);
  }

  const previousRelative = workspaceRelative(workspace, previousPath!);
  delete plan['next'];
  plan['status'] = 'written';
  plan['journal'] = workspaceRelative(workspace, journalPath!);
  plan['previous_body_path'] = previousRelative;
  plan['title_changed'] = titleBefore !== titleAfter;
  plan['restore'] = `deskpost book replace-page ${slug} ${page} --content-path ${previousRelative} --base-sha256 ${proposedSha256} --as-given`;
  plan['next'] = 'The Book is open; read the corrected page with mcp__validated-book-reader__read_open_book_page. To undo, run the restore line.';
  return { refusal: null, value: plan };
}

// --- book reader-map -------------------------------------------------------------------------------

const READER_MAP_USAGE = 'deskpost book reader-map <slug>';

/**
 * `deskpost book reader-map <slug>` (D4): the generated reader map of a curated Shelf Book open on this seat's Desk,
 * built again by the folding rule, so an existing Book's topic pages fold under their topic index as a new page's do.
 *
 * UNGATED, because the map is derived: it is rebuilt from the pages on disk and a curated map is refused, never
 * rewritten. Under the Book's lock and journal, with a Discovery manifest generation in the same window, since the map is
 * part of the page digest Discovery compares. A map that would leave a page unreached is rolled back. `shelf rebuild`
 * is unchanged: it writes manifests only.
 */
function readerMapVerb(argv: string[], workspace: string): WriterResult {
  const parsed = parseArguments(argv, argumentTable('book', 'reader-map'));
  const slug = parsed.positional[0] ?? '';
  if (!slug) refuse(`book reader-map needs a Book slug: ${READER_MAP_USAGE}.`);
  if (parsed.positional.length > 1) refuse(`book reader-map takes one Book slug, not '${parsed.positional.slice(1).join(' ')}': ${READER_MAP_USAGE}. Nothing was written.`);
  if (/^[a-z0-9][a-z0-9-]*$/.test(slug) && fs.existsSync(archiveRecordPath(workspace, slug))) {
    refuse(`Shelf Book '${slug}' is archived. Restore it with deskpost shelf restore ${slug} first. Nothing was written.`);
  }
  const book = getShelfBook(workspace, slug);
  if (book.isCapture) refuse(`Shelf Book '${slug}' is a capture Book; its map is its notes' own. book reader-map rebuilds a curated Book's map. Nothing was written.`);
  if (!fs.existsSync(book.wikiPath)) refuse(`Shelf Book '${slug}' has no pages directory at shelf/${slug}/wiki.`);
  assertShelfBookOpen(workspace, slug, 'rebuilding its reader map');
  const mapPath = path.join(book.wikiPath, '_index.md');
  const mapRelative = `${book.bookRoot}/wiki/_index.md`;
  if (!testGeneratedReaderMap(mapPath)) {
    refuse(`${mapRelative} is curated (a line in it is not a heading or a bare link), so it is a reader's and is never rebuilt. Fold its topics by hand. Nothing was written.`);
  }

  const built = shelfBookIndexText(book);
  const plan: Record<string, PsJsonValue> = {
    schema: LIBRARY_OUTPUT_SCHEMA,
    operation: "Rebuild a Shelf Book's reader map",
    book: book.bookRoot,
    book_title: book.title,
    reader_map: mapRelative,
    reader_map_pages: built.pageCount,
    folded_topics: built.foldedTopics,
  };
  if (fs.existsSync(mapPath) && readUtf8(mapPath) === built.text) {
    plan['status'] = 'unchanged';
    plan['reader_map_unlisted'] = getUnlistedBookPages(book).length;
    plan['next'] = 'The reader map is already built by the folding rule; nothing was written.';
    return { refusal: null, value: plan };
  }

  let lock: BookLock | null = null;
  let journalPath: string | null = null;
  let mutation: BookMutation | null = null;
  try {
    lock = enterBookLock(workspace, book.bookRoot, LOCK_TIMEOUT_SECONDS);
    // RE-READ UNDER THE LOCK: a page added since the text above was built is in the map written.
    if (!testGeneratedReaderMap(mapPath)) refuse(`${mapRelative} became curated before the lock was taken. Nothing was written.`);
    const unlistedBefore = getUnlistedBookPages(book).length;
    mutation = enterBookMutation({ workspace, slug: book.slug, bookRoot: book.bookRoot, reason: 'Rebuild the reader map', lock });
    journalPath = writeBookJournal({ workspace, bookRoot: book.bookRoot, operation: 'Rebuild the reader map', paths: [mapPath] }).journalPath;
    const written = shelfBookIndexText(book);
    writeUtf8(mapPath, written.text);
    if (readUtf8(mapPath) !== written.text) refuse(`The reader map was written but did not read back identically: ${mapRelative}`);
    const unlistedAfter = getUnlistedBookPages(book).length;
    if (unlistedAfter > unlistedBefore) refuse(`The rebuilt map reaches fewer pages (${unlistedAfter} unreached, ${unlistedBefore} before)`);
    plan['reader_map_pages'] = written.pageCount;
    plan['folded_topics'] = written.foldedTopics;
    plan['reader_map_unlisted'] = unlistedAfter;
    plan['manifest'] = completeBookMutation(mutation).summary;
    mutation = null;
  } catch (error) {
    const failure = (error as Error).message;
    const rollback = runRollback(journalPath);
    settle(mutation, rollback);
    return { refusal: `The reader map was not rebuilt. ${failure}. Rollback: ${rollback}.`, value: null };
  } finally {
    exitBookLock(lock);
  }

  plan['status'] = 'written';
  plan['journal'] = workspaceRelative(workspace, journalPath!);
  plan['next'] = `Read the map with mcp__validated-book-reader__read_open_book_page (${slug}, _index).`;
  return { refusal: null, value: plan };
}

// --- book graduate ---------------------------------------------------------------------------------

interface GraduateEntry {
  source: string;
  sourceFull: string;
  sourceSha256: string;
  pagePath: string;
  page: string;
  pageTitle: string;
  state: 'pending' | 'identical' | 'divergent';
}

/**
 * `library book graduate <slug> --topic <t>` -- `tools/Add-ShelfBookTopic.ps1`.
 *
 * THE TOPIC IS NAMED, NOT THE PATH, and the two arms still describe the same source. ADR-0029 puts
 * the Notebook under the seat in this kernel, so a reader here names the topic and the resolver
 * decides where it lives; the PowerShell arm takes `notebook/<topic>` because its Notebook is
 * workspace-wide. `source` reports the same workspace-relative path either way, which is what the
 * row compares.
 */
function graduate(argv: string[], workspace: string): WriterResult {
  const parsed = parseArguments(argv, argumentTable('book', 'graduate'));
  const slug = parsed.positional[0] ?? '';

  const book = getShelfBook(workspace, slug);
  if (book.isCapture) {
    refuse(
      `Shelf Book '${slug}' is a capture Book. Capture into it with deskpost capture ${slug}; book graduate moves curated material into a curated Book.`,
    );
  }
  if (!fs.existsSync(book.wikiPath)) refuse(`Shelf Book '${slug}' has no pages directory at shelf/${slug}/wiki.`);
  assertShelfBookOpen(workspace, slug, 'graduating a topic into it');

  const topic = (parsed.options.get('topic') ?? '').trim();
  const explicitSource = (parsed.options.get('source-path') ?? '').trim();
  if (!topic && !explicitSource) refuse('A graduation needs --topic <slug>: the Notebook topic whose articles become pages.');
  // THE SEAT'S OWN NOTEBOOK under ADR-0029, the shared tree on a workspace not yet migrated, and a
  // refusal on one mid-migration -- `notebookScope` decides, as it does for every Notebook reader.
  let sourcePath = explicitSource;
  if (!sourcePath) {
    const seatState = resolveSeatName({ seat: parsed.options.get('seat'), stateDirectory: stateDirectory(workspace) });
    try {
      sourcePath = `${notebookScope(workspace, seatState.status === 'named' ? seatState.seat! : null, 'read', 'Graduating a Notebook topic').relative}/${topic}`;
    } catch (error) {
      refuse((error as Error).message);
    }
  }
  const sourceRoot = path.resolve(path.isAbsolute(sourcePath) ? sourcePath : path.join(workspace, sourcePath));
  if (!fs.existsSync(sourceRoot) || !fs.statSync(sourceRoot).isDirectory()) {
    refuse(`SourcePath is not a directory: ${sourcePath}`);
  }

  const prefixOption = (parsed.options.get('page-prefix') ?? '').trim();
  const prefix = prefixOption ? convertToBookPagePath(prefixOption) + '/' : '';
  const recurse = parsed.flags.has('recurse');

  const articles = (
    recurse
      ? listFilesRecursive(sourceRoot)
      : fs
          .readdirSync(sourceRoot, { withFileTypes: true })
          .filter((item) => item.isFile())
          .map((item) => path.join(sourceRoot, item.name))
          .sort()
  ).filter((file) => file.toLowerCase().endsWith('.md'));
  if (!articles.length) {
    const hint = recurse ? '' : ' (pass --recurse to include subfolders)';
    refuse(`No .md articles found under ${sourcePath}${hint}.`);
  }

  const entries: GraduateEntry[] = [];
  const skipped: { source: string; reason: string }[] = [];
  const problems: string[] = [];

  for (const article of articles) {
    const sourceRelative = article.substring(sourceRoot.length).replace(/^[\\/]+/, '').replace(/\\/g, '/');
    const stem = sourceRelative.substring(0, sourceRelative.length - 3);
    // A topic index is the Notebook's own map of its articles. Carrying it across would collide
    // with the Book's reader map -- reported, not silent.
    if (['_index', '_book'].includes(stem.split('/').pop()!)) {
      skipped.push({ source: sourceRelative, reason: "a topic index is the Notebook's own map, not a Book page" });
      continue;
    }
    let pagePath: string;
    try {
      pagePath = convertToBookPagePath(prefix + stem);
    } catch (error) {
      problems.push(`${sourceRelative} -> ${(error as Error).message}`);
      continue;
    }
    const raw = readUtf8(article);
    if (!raw.trim()) {
      problems.push(`${sourceRelative} is empty.`);
      continue;
    }
    // No title is passed, so an article without a leading H1 is refused by name rather than given a
    // filename-derived heading. A Book page's title is curatorial; guessing it is not this
    // helper's call to make.
    let rendered: RenderedPage;
    try {
      rendered = convertToShelfPageBody(raw, '');
    } catch (error) {
      problems.push(`${sourceRelative} -> ${(error as Error).message}`);
      continue;
    }
    const relative = `${pagePath}.md`;
    const fullPath = path.join(book.wikiPath, ...relative.split('/'));
    let state: GraduateEntry['state'] = 'pending';
    if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
      state = readUtf8(fullPath) === rendered.body ? 'identical' : 'divergent';
    }
    entries.push({
      source: workspaceRelative(workspace, article),
      sourceFull: article,
      sourceSha256: sha256OfText(raw),
      pagePath,
      page: `${book.bookRoot}/wiki/${relative}`,
      pageTitle: rendered.title,
      state,
    });
  }

  if (problems.length) {
    refuse('These articles cannot be graduated as they stand; nothing was written:\n  ' + problems.join('\n  '));
  }
  if (!entries.length) refuse(`Every file under ${sourcePath} was skipped; there is nothing to graduate.`);

  const divergent = entries.filter((entry) => entry.state === 'divergent');
  const identical = entries.filter((entry) => entry.state === 'identical');
  const pending = entries.filter((entry) => entry.state === 'pending');

  // The digest binds the whole operation. Any change to a source, a target, or the set itself
  // produces a different digest, so a journal from an earlier attempt no longer applies and the run
  // starts clean rather than resuming against material that has moved underneath it.
  const canonical = [book.bookRoot].concat(
    [...entries]
      .sort((left, right) => (left.page < right.page ? -1 : left.page > right.page ? 1 : 0))
      .map((entry) => `${entry.page}|${entry.source}|${entry.sourceSha256}`),
  );
  const digest = sha256OfText(canonical.join('\n') + '\n');
  const journalPath = path.join(workspace, 'internal', 'graduate-journals', `${book.slug}-${digest.substring(0, 16)}.json`);

  let resumedFrom: string[] = [];
  let resuming = false;
  if (fs.existsSync(journalPath)) {
    // An unreadable or half-written journal is treated as ABSENT rather than fatal. The pages on
    // disk are the real authority, and idempotence by content reaches the same answer without it.
    try {
      const loaded = JSON.parse(readUtf8(journalPath)) as Record<string, unknown>;
      if ('digest' in loaded && 'entries' in loaded && String(loaded['digest']) === digest) {
        resuming = true;
        const journalEntries = loaded['entries'] as Record<string, { status?: string }>;
        resumedFrom = Object.keys(journalEntries).filter((key) => journalEntries[key]?.status === 'succeeded');
      }
    } catch {
      resuming = false;
    }
  }

  const plan: Record<string, PsJsonValue> = {
    schema: LIBRARY_OUTPUT_SCHEMA,
    operation: 'Graduate a topic into a Shelf Book',
    book: book.bookRoot,
    book_title: book.title,
    source: sourcePath,
    pages_total: entries.length,
    pages_pending: pending.length,
    pages_identical: identical.length,
    pages_divergent: divergent.length,
    skipped_sources: skipped.length,
    manifest_digest: digest,
    resuming,
    already_succeeded: resumedFrom.length,
    reader_map_action: testGeneratedReaderMap(path.join(book.wikiPath, '_index.md'))
      ? 'when pages are added with deskpost book add-page, the map is regenerated from the pages on disk'
      : 'when pages are added with deskpost book add-page, each link is appended; this map is curated, so it is not regenerated',
    reader_map_unlisted: getUnlistedBookPages(book).length,
    confirmation_required: false,
    shared_library_write: false,
    scope:
      'This preview writes no pages. Identical pages need no action. ' +
      'A target page with different content blocks graduation. ' +
      'Add pending pages one at a time with deskpost book add-page.',
  };
  if (skipped.length) plan['skipped'] = skipped.map((entry) => ({ source: entry.source, reason: entry.reason }));
  if (divergent.length) {
    plan['blocked'] = true;
    plan['divergent_pages'] = divergent.map((entry) => entry.page);
    plan['next'] =
      'Each page listed in divergent_pages already exists with different content. Compare them and either update the ' +
      'source to match or choose another --page-prefix; book graduate will not overwrite or suffix.';
  }
  if (parsed.flags.has('preflight')) return { refusal: null, value: plan };

  if (divergent.length) {
    refuse(
      `Refused before writing anything: ${divergent.length} target page(s) already exist with different content -- ` +
        divergent.map((entry) => entry.page).join(', ') +
        '. Compare them and either update the source or choose another --page-prefix.',
    );
  }

  // THE APPLY HALF IS NOT PORTED, AND IT REFUSES BY NAME RATHER THAN WRITING A DIFFERENT OPERATION.
  // Its per-page progress journal is what makes an interrupted graduation resumable, and a version
  // that wrote the pages without one would be a writer whose whole distinctive property is missing.
  refuse(
    'library book graduate answers --preflight only: the resumable apply half, with its per-page progress journal, ' +
      'is not in this program yet (PLAN-public-release.md step 24). Add the pages one at a time with deskpost book add-page.',
  );
}

export function runBookVerb(argv: string[], workspace: string): WriterResult {
  const action = argv[0] ?? '';
  try {
    if (action === 'add-page') return addPage(argv.slice(1), workspace);
    if (action === 'get-page') return getPage(argv.slice(1), workspace);
    if (action === 'replace-page') return replacePage(argv.slice(1), workspace);
    if (action === 'reader-map') return readerMapVerb(argv.slice(1), workspace);
    if (action === 'sources') return sourcesVerb(argv.slice(1), workspace);
    if (action === 'graduate') return graduate(argv.slice(1), workspace);
    return { refusal: `library book has no action '${action}'. It has: add-page, get-page, graduate, reader-map, replace-page, sources.`, value: null };
  } catch (error) {
    return { refusal: (error as Error).message, value: null };
  }
}

/** Internal generated capture for a frozen control: the intent owns its name; never dispatched. */
export function captureGeneratedReport(workspace:string,record:IntentRecord,lock:BookLock|undefined):string {
  if(!lock)throw Error('A generated Report needs the held reports lock.');
  const book=getShelfBook(workspace,'reports');
  if(!book.isCapture)throw Error('A generated Report needs the reports capture Book.');
  const page=record.identities.pages.find(p=>p.book==='reports')?.page;
  if(!page||!/^notes\/[a-z0-9][a-z0-9.-]*$/.test(page))throw Error('The generated Report intent has no safe reserved page.');
  const found=deliveryNote(book,record.delivery_id,false);
  const file=found?.fullPath??path.join(book.wikiPath,page+'.md');
  const ours=noteAtReservedPath(file,found?.page??page,record.delivery_id);
  const text=record.payload['generated_text'];
  if(typeof text!=='string')throw Error('The generated Report has no recorded body.');
  const mutation=enterBookMutation({workspace,slug:'reports',bookRoot:book.bookRoot,reason:'Generated amendment '+record.delivery_id,lock});
  const journal=writeBookJournal({workspace,bookRoot:book.bookRoot,operation:'Generated amendment',paths:[file,path.join(book.wikiPath,'_index.md')]}).journalPath;
  try{
    if(ours==='absent'){
      fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,text,{encoding:'utf8',flag:'wx'});
      if(readUtf8(file)!==text)throw Error('The generated Report did not read back identically.');
    }
    updateShelfNoteIndex(book);
    return `generated Report ${found?.page??page}; ${completeBookMutation(mutation).summary}`;
  }catch(error){restoreBookJournal(journal);undoBookMutation(mutation);throw error;}
}

/** Internal outcome capture: the intent owns the address, text and name, and the caller owns this lock. */
export function captureOutcomeLetter(workspace: string, record: IntentRecord, lock: BookLock | undefined): string {
  if (!lock) throw new Error('An outcome letter needs the held letters lock.');
  const book = getShelfBook(workspace,'letters');
  if (!book.isCapture || !book.takesLetters) throw new Error("Shelf Book 'letters' must be a capture Book that accepts letters.");
  const reserved = record.identities.pages.find(p=>p.book==='letters')?.page;
  const sent = record.direction === 'outgoing';
  const found = deliveryNote(book,record.delivery_id,sent);
  if (!reserved || (!/^notes\/[a-z0-9][a-z0-9.-]*$/.test(reserved) && found === null)) throw new Error('The outcome intent has no safe letter page.');

  if (!found && letterReservations(book).has(reserved)) throw new Error('The outcome address is reserved by letter history.');
  const file = found?.fullPath ?? path.join(book.wikiPath,reserved+'.md');
  const ours = noteAtReservedPath(file,found?.page ?? reserved,record.delivery_id);
  const text = record.payload['page_text'];
  if(typeof text!=='string') throw new Error('The outcome intent has no letter text.');
  if (found && !found.fullPath.startsWith(book.wikiPath + path.sep)) {
    const existing = readUtf8(file);
    const body = (s:string) => s.replace(/\r\n/g,'\n').replace(/^---\n[\s\S]*?\n---\n/,'');
    if (ours !== 'ours' || body(existing) !== body(text)) throw new Error('Archived outcome conflicts with the saved intent.');
    return 'archived outcome ' + found.page;
  }
  const stray = strayControlRefusal(text, 'outcome letter');
  if (stray !== null) throw new Error(stray);
  const mutation=enterBookMutation({workspace,slug:'letters',bookRoot:book.bookRoot,reason:'Outcome letter '+record.delivery_id,lock});
  const journal=writeBookJournal({workspace,bookRoot:book.bookRoot,operation:'Outcome letter',paths:[file,path.join(book.wikiPath,'_index.md')]}).journalPath;
  try {
    fs.mkdirSync(path.dirname(file),{recursive:true});
    if (ours === 'absent') {
      fs.writeFileSync(file,text,{encoding:'utf8',flag:'wx'});
      if(readUtf8(file)!==text) throw new Error('The outcome letter did not read back identically.');
    }
    updateShelfNoteIndex(book);
    return `letter ${found?.page ?? reserved}; ${completeBookMutation(mutation).summary}`;
  } catch(error) {restoreBookJournal(journal);undoBookMutation(mutation);throw error;}
}
/** Derive the ordinary capture name under the held letters lock, respecting every intent reservation. */
export function outcomeLetterPage(workspace: string, title: string, lock: BookLock | undefined): string {
  if(!lock) throw new Error('Allocating an outcome letter needs the held letters lock.');
  const book=getShelfBook(workspace,'letters');
  const reserved=reservedPages(workspace,'letters');
  for (const page of letterReservations(book, false)) reserved.add(page);
  const base=`notes/${localDate()}-${convertToNoteSlug(title)}`;
  let page=base;let suffix=1;
  while(fs.existsSync(path.join(book.wikiPath,page+'.md'))||reserved.has(page)||isFiled(book,page))page=base+'-'+(++suffix);
  return page;
}

/** The outcome half of the answer window: its own applied stage also runs for an already-filed letter. */
export function applyOutcomeEffect(workspace: string, record: IntentRecord, locks: ReadonlyMap<IntentBook,BookLock>): string {
  const reports=getShelfBook(workspace,'reports');const letters=getShelfBook(workspace,'letters');
  if (!reports.isCapture || !letters.isCapture || !letters.takesLetters) throw new Error('An outcome effect needs the reports capture Book and a letters capture Book that accepts letters.');
  const filing=record.payload['filing'] as unknown as PostboxFiling;
  const fields=new Map(filing.fields);
  const copy=deliveryNote(reports,fields.get('closes_delivery_id')!,true);
  const letter=deliveryNote(letters,record.delivery_id,false);
  if(!letter)throw new Error('The outcome letter has not been filed.');
  const letterBefore=readUtf8(letter.fullPath);let letterAfter=letterBefore;
  const reportBefore=copy?readUtf8(copy.fullPath):'';let reportAfter=reportBefore;
  const sender=noteFrontmatter(reportBefore);
  const seatless=sender.get('sent_for')==='seatless';
  const matches=copy!==null&&copy.forLibraryId===fields.get('from_library_id')&&
    (seatless?sender.get('origin_seat'):copy.fromSeat)===filing.forSeat&&
    (seatless?sender.get('origin_seat_id'):(copy.fromSeatId ?? sender.get('origin_seat_id')))===filing.forSeatId;
  const gen=Number(fields.get('outcome_gen'));const current=Number(sender.get('outcome_gen')??'0');
  let status='unmatched';
  if(!matches)letterAfter=setNoteField(letterAfter,'close_unmatched','true');
  else if(gen===current)status='unchanged';
  else if(gen<current){letterAfter=setNoteField(letterAfter,'outcome_superseded','true');status='superseded';}
  else {
    status='closed';
    for(const [key,value] of Object.entries({review:'done',reviewed:new Date().toISOString().replace(/\.\d{3}Z$/,'Z'),outcome:fields.get('outcome')!,outcome_gen:String(gen),answered_by:letter.page}))reportAfter=setNoteField(reportAfter,key,value);
  }
  // A pending intent normally reserves the page and prevents a move. Never acknowledge a lost effect.
  if (letterAfter !== letterBefore && !letter.fullPath.startsWith(letters.wikiPath + path.sep))
    throw new Error('The outcome would change an immutable archived letter. Keep the intent pending for recovery.');
  const reportLock=locks.get('reports');const letterLock=locks.get('letters');
  if(!reportLock||!letterLock)throw new Error('The outcome effect needs reports then letters locked.');
  const mutations: BookMutation[]=[];const journals:string[]=[];
  try {
    if(reportAfter!==reportBefore&&copy) {
      mutations.push(enterBookMutation({workspace,slug:'reports',bookRoot:reports.bookRoot,reason:'Outcome effect '+record.delivery_id,lock:reportLock}));
      journals.push(writeBookJournal({workspace,bookRoot:reports.bookRoot,operation:'Outcome effect',paths:[copy.fullPath,path.join(reports.wikiPath,'_index.md')]}).journalPath);
      writeAtomicText(copy.fullPath,reportAfter);updateShelfNoteIndex(reports);
    }
    if(letterAfter!==letterBefore) {
      mutations.push(enterBookMutation({workspace,slug:'letters',bookRoot:letters.bookRoot,reason:'Outcome receipt '+record.delivery_id,lock:letterLock}));
      journals.push(writeBookJournal({workspace,bookRoot:letters.bookRoot,operation:'Outcome receipt',paths:[letter.fullPath,path.join(letters.wikiPath,'_index.md')]}).journalPath);
      writeAtomicText(letter.fullPath,letterAfter);updateShelfNoteIndex(letters);
    }
    for(const mutation of mutations)completeBookMutation(mutation);
    return `${status}; Report ${copy?.page??'(none)'}; letter ${letter.page}`;
  } catch(error){for(const journal of journals.reverse())restoreBookJournal(journal);for(const mutation of mutations.reverse())undoBookMutation(mutation);throw error;}
}

/** Deliberately dispatch existing local Reports, preserving their author and recording a return address. */
export function reportsSendPendingVerb(argv: string[], workspace: string): WriterResult {
  try {
    const parsed=parseArguments(argv,argumentTable('reports','send-pending'));
    const who=resolveSeatName({stateDirectory:stateDirectory(workspace)});
    if(who.status!=='named')refuse('reports send-pending needs a seat to provide a return address.');
    const seat=who.seat!;const self=seatIncarnation(stateDirectory(workspace),seat);
    if(!/^[0-9a-f]{32}$/.test(self.seatId))refuse('reports send-pending needs a live seat with a return address.');
    assertShelfBookOpen(workspace,'reports','sending its pending Reports',seat);
    const book=getShelfBook(workspace,'reports');
    if (!book.isCapture) refuse("Shelf Book 'reports' must be a capture Book for send-pending.");
    const preflight=parsed.flags.has('preflight');
    const recovery=!preflight&&parsed.flags.has('user-confirmed')?recover(workspace,'reports send-pending',reportStageRunner(workspace)):null;
    const snapshot=()=>{
      const state=postboxCache(workspace).state;
      const pin=state?.['reports_triager'] as {library_id:string;seat:string;seat_id:string}|null|undefined;
      if(!state||!pin)refuse('reports send-pending needs a pinned triaging Library; follow one with reports triager first.');
      if(pin.library_id===state['library_id'])refuse('This Library triages Reports itself; there is nothing to send.');
      const reports=shelfNotes(book).filter(note=>note.review==='pending'&&!noteFrontmatter(readUtf8(note.fullPath)).has('delivery_id')&&(!note.fromLibraryId||note.fromLibraryId===note.localLibraryId));
      const rows=reports.map(note=>{
        if(note.malformed.length)refuse(`Report ${note.page} has malformed frontmatter (${note.malformed.join(', ')}); it was not sent.`);
        const text=readUtf8(note.fullPath);const fields=noteFrontmatter(text);const seatless=!note.fromSeat;
        const stray=strayControlRefusal(text,`Report ${note.page}`);if(stray!==null)refuse(stray);
        if(!splitCapturedBody(text).trim())refuse(`Report ${note.page} has an empty body; it was not sent.`);
        const originSeat=seatless?seat:note.fromSeat!;
        const originId=seatless?self.seatId:note.fromSeatId||seatIncarnation(stateDirectory(workspace),originSeat).seatId;
        if(!/^[a-z0-9][a-z0-9-]*$/.test(originSeat)||!/^[0-9a-f]{32}$/.test(originId))refuse(`Report ${note.page} has no known return address for its recorded writer; it was not sent.`);
        return {note,text,fields,seatless,originSeat,originId};
      }).sort((a,b)=>a.note.page.localeCompare(b.note.page));
      const id='reports-send-pending-'+sha256OfText(JSON.stringify({library:state['library_id'],pin:[pin.library_id,pin.seat,pin.seat_id],return_seat:[self.seat,self.seatId],notes:rows.map(r=>[r.note.page,sha256OfText(r.text),r.originSeat,r.originId])}));
      return {state,pin,rows,id};
    };
    let current=snapshot();
    if (preflight && !current.rows.length) {
      return { refusal: null, value: { schema: 1, operation: 'Send pending Reports', count: 0, reports: [],
        confirmation_required: false, shared_library_write: false, note: 'No pending local Reports are waiting to send.' } };
    }
    const preview:Record<string,PsJsonValue>={schema:1,operation:'Send pending Reports',plan_id:current.id,count:current.rows.length,reports:current.rows.map(r=>({page:r.note.page,title:r.note.title,from_seat:r.note.fromSeat,sent_for:r.seatless?'seatless':null,origin_seat:r.originSeat,origin_seat_id:r.originId})),for_library_id:current.pin.library_id,for_seat:current.pin.seat,confirmation_required:true,shared_library_write:false};
    if(preflight)return {refusal:null,value:preview};
    if(!parsed.flags.has('user-confirmed')||parsed.options.get('plan-id')!==current.id)refuse('reports send-pending needs the current preflight and its exact plan_id with --user-confirmed.');
    const ids:string[]=[];const lock=enterBookLock(workspace,book.bookRoot);
    try {
      current=snapshot();
      if(parsed.options.get('plan-id')!==current.id)refuse('The pending Reports or their destination changed after approval; rerun reports send-pending --preflight.');
      if(listOutstanding(workspace).some(r=>blocksReportAllocation(r)))refuse('A new intent is waiting for recovery; rerun reports send-pending before allocating another delivery.');
      for(const row of current.rows) {
        const id=newDeliveryId(String(current.state['library_id']));const now=utcStamp();
        const body=splitCapturedBody(row.text);
        const metadata:Record<string,string>={book:'reports',delivery_id:id,from_library_id:String(current.state['library_id']),from_library_card:String(current.state['library_card']),for_library_id:current.pin.library_id,for_seat:current.pin.seat,for_seat_id:current.pin.seat_id,origin_seat:row.originSeat,origin_seat_id:row.originId,payload_digest:payloadDigest(body)};
        if(row.seatless)metadata['sent_for']='seatless';
        else metadata['from_seat']=row.note.fromSeat!;
        for(const key of ['deskpost_version','mods_commit','source_project','source_paths','tags','session_id'])if(row.fields.has(key))metadata[key]=row.fields.get(key)!;
        const entry:OutboxEntry={schema:1,book:'reports',held:current.state['reports_triager_conflict']?'triager-conflict':null,delivery_id:id,created_utc:now,letter_page:row.note.page,recipient_library_id:current.pin.library_id,recipient_library_card:'',for_seat:current.pin.seat,for_seat_id:current.pin.seat_id,path:inboxPath(current.pin.library_id,id),digest:payloadDigest(body),title:row.note.title,body,metadata,state:'unsent',attempts:0,sent_utc:null,sent_path:null,refusal:null,last_error:null};
        let after=setNoteField(row.text,'awaiting_sender',null);
        for(const [key,value] of Object.entries({delivery_id:id,for_library_id:current.pin.library_id,for_seat:current.pin.seat,for_seat_id:current.pin.seat_id,postbox_path:entry.path,report_seq:'0',origin_seat:row.originSeat,origin_seat_id:row.originId,...(row.seatless?{sent_for:'seatless'}:{})}))after=setNoteField(after,key,value);
        const record=createRecord(workspace,{kind:'report-delivery',direction:'outgoing',book:'reports',delivery_id:id,identities:{delivery_ids:[id],pages:[{book:'reports',page:row.note.page}]},payload:{entry,page_text:after,existing_before:row.text,supersession:null},stages:[{name:'entry',book:null},{name:'sent-copy',book:'reports'}]});
        const run=reportStageRunner(workspace);for(const stage of record.stages)completeStage(workspace,record,stage.name,run(record,stage,new Map([['reports',lock]])));
        ids.push(id);
      }
    }finally{exitBookLock(lock);}
    return {refusal:null,value:{...preview,status:'sent-pending',deliveries:ids.map(id=>sendAfterCapture(workspace,id)),count:ids.length,...(recovery?.controls_set_aside?{controls_set_aside:recovery.controls_set_aside}:{}),...(recovery?.controls_move_pending?{controls_move_pending:recovery.controls_move_pending}:{})}};
  }catch(error){return {refusal:(error as Error).message,value:null};}
}

function splitCapturedBody(text: string): string {
  return text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n(?:\r?\n)?/,'');
}
