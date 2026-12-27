/**
 * `library triage inventory` -- what is waiting, and what evidence says it is already safe.
 *
 * TWO SOURCES, REPORTED SEPARATELY AND NEVER FOLDED TOGETHER. The Notebook counters answer "what is
 * about to be deleted", because that is what the Reset preflight renders them as. A Holding Shelf
 * note is the opposite: it is what SURVIVES a reset. Adding one to `page_count` would make the
 * reset preflight overstate the loss, which is the direction that matters.
 *
 * `copy_status` IS EVIDENCE-BASED AND HASH-BOUND, and only `known-current-copy` is proof. A
 * `legacy-copy-record` is synthesised from a journal's attempted records with an EMPTY source hash
 * -- it names a path and binds no content -- and `known-copy-drifted` binds a DIFFERENT version of
 * the page. `no-known-copy-record` is a true statement when it appears, and it is a statement about
 * the journals rather than about the page.
 *
 * WHAT `copy_status` CANNOT SEE, AND WHY THE REFERENCES EXIST. A page whose substance was written
 * into a git-tracked design record rather than published as a page reads as uncopied -- and that
 * gap produced a real misreading. So the pages are asked what they POINT AT. A reference is a
 * POINTER, never proof of coverage: `tracked` means git holds that file, never that it covers this
 * page.
 *
 * THE TRACKED SET FAILS CLOSED. "Nothing is tracked" and "I could not tell" are different answers,
 * and only one of them is safe to render as `untracked`. With no set, every durability reads
 * `unknown` and `references_resolvable` says so -- answering `untracked` would be false confidence
 * in the direction that makes a page look MORE at risk than it is.
 *
 * NEITHER SOURCE HAS TO EXIST. `notebook/` is gitignored and a Reset deletes it, so the state
 * immediately after a Reset -- a populated Holding Shelf and no Notebook at all -- is a normal case
 * this reports on rather than an error.
 */

import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { repositoryNeutralEnv } from './gitenv.ts';
import type { PsJsonValue } from './psjson.ts';
import { sha256OfBytes, sha256OfText } from './sha.ts';
import { listFilesRecursive, readUtf8, shelfCatalogSections, type ShelfBook } from './shelfbook.ts';
import { isAddressedTo, letterStatus, shelfNotes, type SeatIncarnation, type ShelfNoteRow } from './shelfnote.ts';

const LIBRARY_OUTPUT_SCHEMA = 1;

/**
 * A workspace-relative path with at least one separator, ANCHORED on a known top-level directory so
 * ordinary prose containing a slash does not become a reference.
 */
const REFERENCE_ROOTS = 'docs|tools|shelf|books|archive|notebook|internal|output';
const REFERENCE_PATTERN = new RegExp(
  '(?<![A-Za-z0-9._/-])(?:' + REFERENCE_ROOTS + ')/[A-Za-z0-9._-]+(?:/[A-Za-z0-9._-]+)*',
  'g',
);

const SCOPE =
  'Local Notebook, local capture Books, and internal publication journals only. No Basic Memory or NAS call was made.';
const REFERENCE_RULE =
  'A reference is a POINTER, not proof of coverage: `tracked` means git holds that file, never that it covers this ' +
  'page. Open it before treating a page as already safe.';

function utf8Hash(file: string): string {
  return sha256OfBytes(fs.readFileSync(file));
}

/** A listed note's hash: its file's bytes, or the text the listing read when its letter was filed since. */
function noteHash(note: ShelfNoteRow): string {
  try {
    return utf8Hash(note.fullPath);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    return sha256OfText(note.text);
  }
}

/**
 * Every git-tracked path, or NULL when that cannot be established. ONE git call, not one per
 * reference, and null rather than an empty set -- see the fail-closed note above.
 */
function trackedPathSet(workspace: string): Set<string> | null {
  let output: string;
  try {
    output = execFileSync('git', ['-C', workspace, 'ls-files'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], env: repositoryNeutralEnv() });
  } catch {
    return null;
  }
  const set = new Set<string>();
  for (const line of output.split(/\r?\n/)) {
    const item = line.trim().replace(/\\/g, '/');
    if (item) set.add(item.toLowerCase());
  }
  return set;
}

interface PageReference {
  path: string;
  durability: string;
}

/** The workspace paths one page names, each classified for durability. No cap: a page names a handful. */
function pageReferences(workspace: string, full: string, tracked: Set<string> | null): PageReference[] {
  let text: string;
  try {
    text = fs.readFileSync(full, 'utf8');
  } catch {
    return [];
  }
  const seen = new Set<string>();
  const references: PageReference[] = [];
  for (const match of text.matchAll(REFERENCE_PATTERN)) {
    const item = match[0].replace(/\\/g, '/').replace(/[.,;:]+$/, '');
    const key = item.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const durability =
      tracked === null
        ? 'unknown'
        : tracked.has(key)
          ? 'tracked'
          : fs.existsSync(path.join(workspace, ...item.split('/')))
            ? 'untracked'
            : 'missing';
    references.push({ path: item, durability });
  }
  return references.sort((left, right) => (left.path < right.path ? -1 : left.path > right.path ? 1 : 0));
}

interface CoverageEntry {
  source: string;
  sourceSha256: string;
  destinationType: 'book' | 'project';
  destinationSlug: string;
  journal: string;
  quality: 'complete' | 'legacy-complete' | 'undone';
}

/** A journal source naming a capture-Book note falls through unchanged; the rule is anchored at `wiki/`. */
function normaliseSourcePath(item: string): string {
  const match = /^wiki\/(.+)$/.exec(item);
  return match ? 'notebook/' + match[1]! : item;
}

function journalEntries(journalPath: string): CoverageEntry[] {
  const journal = JSON.parse(readUtf8(journalPath)) as Record<string, unknown>;
  const state = String(journal['state'] ?? '');
  const errorText = String(journal['error'] ?? '');
  const bookSlug = String(journal['book_slug'] ?? '');
  const projectSlug = String(journal['project_slug'] ?? '');
  let destinationType: 'book' | 'project';
  if (bookSlug.trim()) destinationType = 'book';
  else if (projectSlug.trim()) destinationType = 'project';
  else return [];
  const destinationSlug = destinationType === 'book' ? bookSlug : projectSlug;
  const quality: 'complete' | 'legacy-complete' | 'incomplete' =
    state === 'complete'
      ? 'complete'
      : destinationType === 'book' && state === 'candidate' && !errorText.trim()
        ? 'legacy-complete'
        : 'incomplete';
  if (quality === 'incomplete') return [];
  // AN UNDONE COPY IS NO COPY (kickoffs/s165 row 4): `deskpost undo` put the destination back, so the record is kept for
  // audit and says `undone`, never `known-current-copy`.
  const undone = typeof journal['undone_by'] === 'string' && String(journal['undone_by']).trim() !== '';

  const entries: CoverageEntry[] = [];
  const planned = ((journal['planned_records'] as Record<string, unknown>[] | null) ?? []).filter((item) => item !== null);
  if (planned.length) {
    for (const record of planned) {
      const source = record['source'];
      if (source === null || source === undefined || String(source) === '') continue;
      entries.push({
        source: normaliseSourcePath(String(source)),
        sourceSha256: String(record['sha256'] ?? ''),
        destinationType,
        destinationSlug,
        journal: journalPath,
        quality: undone ? 'undone' : quality,
      });
    }
    return entries;
  }
  if (destinationType !== 'book') return [];
  const legacy = ((journal['attempted_records'] as unknown[] | null) ?? []).filter((item) => item !== null);
  for (const record of legacy) {
    const item = String(record);
    const match = /^books\/[^/]+\/wiki\/(.+\.md)$/.exec(item);
    if (match && !['_book.md', '_index.md'].includes(match[1]!)) {
      entries.push({
        source: 'notebook/' + match[1]!,
        sourceSha256: '',
        destinationType,
        destinationSlug,
        journal: journalPath,
        quality: undone ? 'undone' : quality,
      });
    }
  }
  return entries;
}

/**
 * WHAT A JOURNAL'S NAME PROVES (kickoffs/s247 row 2). A Library keeps every journal it ever wrote, and on a busy one most are
 * Hub-edit journals, so a read-only command that parsed them all read hundreds of megabytes for rows none of them names. The
 * Deskpost writers below name their journals by a fixed rule, unchanged since each began (the retired Edit-ProjectHub.ps1
 * used hub edit's), so the name alone tells which writer made it and, from `label`, which Hub (and page) it is about:
 *
 * - `hub-edit`: `project-edit-<slug>-<page label>-<yyyyMMdd-HHmmss>-<plan id's last 8>` (hubedit.ts);
 * - `hub-new-page`: `project-new-page-<slug>-<page label>-<stamp>-<8 or 12 hex>` (hubnewpage.ts);
 * - `hub-tidy`: `project-tidy-<slug>-<pageWord>-<stamp, to the second or millisecond>-<8 hex>` (hubtidy.ts);
 * - `hub-close`: `project-close-<slug>-<stamp>-<8 hex>`, always the Hub's `_project` (hubtidy.ts);
 * - `collection-page`: `collection-page-` or `collection-replace-<book>-<12 hex>` (collectionpage.ts).
 *
 * Every other name (a Hub copy's or a publication's `<slug>-<64 hex>`, a batch, anything older or unknown) is `null`, and a
 * reader that cannot tell what a journal covers reads it. A digest of 64 hex characters never fits a tail above, so a copy
 * whose slug starts `edit-` is not taken for a Hub edit.
 *
 * shortcut: a journal written through the internal `--journal-path` option of hub copy-pages or publish, under one of these
 * shapes inside internal/publication-journals/, is taken for that writer's (a journal path given elsewhere was never read
 * here either); upgrade when those writers refuse such a path, or when a writer gains a new name.
 */
export type JournalWriter = 'hub-edit' | 'hub-new-page' | 'hub-tidy' | 'hub-close' | 'collection-page';
const NAMED_JOURNALS: readonly (readonly [JournalWriter, RegExp])[] = [
  ['hub-edit', /^project-edit-(.+)-\d{8}-\d{6}-[0-9a-f]{8}\.json$/i],
  ['hub-new-page', /^project-new-page-(.+)-\d{8}-\d{6}-(?:[0-9a-f]{8}|[0-9a-f]{12})\.json$/i],
  ['hub-tidy', /^project-tidy-(.+)-\d{8}-\d{6}(?:\d{3})?-[0-9a-f]{8}\.json$/i],
  ['hub-close', /^project-close-(.+)-\d{8}-\d{6}(?:\d{3})?-[0-9a-f]{8}\.json$/i],
  ['collection-page', /^collection-(?:page|replace)-(.+)-[0-9a-f]{12}\.json$/i],
];

export function journalWriter(name: string): { writer: JournalWriter; label: string } | null {
  for (const [writer, pattern] of NAMED_JOURNALS) {
    const match = pattern.exec(name);
    if (match) return { writer, label: match[1]!.toLowerCase() };
  }
  return null;
}

/**
 * Whether a journal can name a copy of a capture-Book note or of a Notebook page. Hub edits, new pages and collection pages
 * record a source only from `notebook/` (their writers test for it); tidies and closes record none. A name of no known
 * writer can name anything.
 */
function journalCanName(name: string, source: 'capture' | 'notebook'): boolean {
  const named = journalWriter(name);
  if (named === null) return true;
  if (named.writer === 'hub-tidy' || named.writer === 'hub-close') return false;
  return source === 'notebook';
}
// A journal that can name a capture note can name a Notebook page too, so the Notebook's test covers both.

/** The copy records of the journals `wanted` keeps, by source path, and the ones it kept that could not be read. */
function readCoverage(workspace: string, wanted: (name: string) => boolean): { coverage: Map<string, CoverageEntry[]>; journalErrors: string[] } {
  const journalRoot = path.join(workspace, 'internal', 'publication-journals');
  const coverage = new Map<string, CoverageEntry[]>();
  const journalErrors: string[] = [];
  if (fs.existsSync(journalRoot) && fs.statSync(journalRoot).isDirectory()) {
    for (const name of fs.readdirSync(journalRoot).filter((item) => item.toLowerCase().endsWith('.json')).sort()) {
      if (!wanted(name)) continue;
      const full = path.join(journalRoot, name);
      try {
        for (const entry of journalEntries(full)) {
          const list = coverage.get(entry.source) ?? [];
          list.push(entry);
          coverage.set(entry.source, list);
        }
      } catch (error) {
        journalErrors.push(`${name}: ${(error as Error).message}`);
      }
    }
  }
  return { coverage, journalErrors };
}

/** Capture-enabled Books from the catalog, without throwing when there are none. */
function captureBooks(workspace: string): ShelfBook[] {
  const catalogPath = path.join(workspace, 'shelf', '_catalog.md');
  if (!fs.existsSync(catalogPath)) return [];
  const books: ShelfBook[] = [];
  for (const section of shelfCatalogSections(readUtf8(catalogPath))) {
    if (!/^[ \t]*-[ \t]+\*\*Kind:\*\*[ \t]+capture[ \t]*$/m.test(section.body)) continue;
    const pathMatch = /^[ \t]*-[ \t]+\*\*Path:\*\*[ \t]+shelf\/([a-z0-9][a-z0-9-]*)[ \t]*$/m.exec(section.body);
    if (!pathMatch) continue;
    const slug = pathMatch[1]!;
    const wikiPath = path.join(workspace, 'shelf', slug, 'wiki');
    if (!fs.existsSync(wikiPath)) continue;
    books.push({
      slug,
      title: section.title.trim(),
      bookRoot: `shelf/${slug}`,
      wikiPath,
      notesPath: path.join(wikiPath, 'notes'),
      isCapture: true,
      // WHETHER IT TAKES LETTERS (kickoffs/s98 row 3), as its catalog entry says: only its notes carry `letter_status`.
      takesLetters: /^[ \t]*-[ \t]+\*\*Letters:\*\*[ \t]+yes[ \t]*$/m.test(section.body),
      summary: '',
      topics: [],
    });
  }
  return books.sort((left, right) => (left.slug < right.slug ? -1 : left.slug > right.slug ? 1 : 0));
}

function sortedUnique(values: string[]): string[] {
  return [...new Set(values.filter((item) => item))].sort((left, right) => (left < right ? -1 : left > right ? 1 : 0));
}

interface CopyRecords { copyStatus: string; knownBooks: string[]; knownProjects: string[]; journals: string[] }

/**
 * Shared by both sources rather than written twice: the two halves ask the identical question of the identical journals,
 * and a second copy is a second thing to keep in step with the format.
 */
function copyRecords(coverage: Map<string, CoverageEntry[]>): {
  resolveCopyRecords: (relative: string, sha256: string) => CopyRecords;
  hasComparableCopy: (relative: string) => boolean;
} {
  const resolveCopyRecords = (relative: string, sha256: string): CopyRecords => {
    const matched = coverage.get(relative) ?? [];
    const current = matched.filter((entry) => entry.quality === 'complete' && entry.sourceSha256 === sha256);
    const drifted = matched.filter(
      (entry) => entry.quality === 'complete' && entry.sourceSha256 && entry.sourceSha256 !== sha256,
    );
    const legacy = matched.filter((entry) => entry.quality === 'legacy-complete');
    const undone = matched.filter((entry) => entry.quality === 'undone');
    return {
      copyStatus: current.length
        ? 'known-current-copy'
        : drifted.length
          ? 'known-copy-drifted'
          : legacy.length
            ? 'legacy-copy-record'
            : undone.length
              ? 'undone'
              : 'no-known-copy-record',
      knownBooks: sortedUnique(matched.filter((entry) => entry.destinationType === 'book').map((entry) => entry.destinationSlug)),
      knownProjects: sortedUnique(
        matched.filter((entry) => entry.destinationType === 'project').map((entry) => entry.destinationSlug),
      ),
      journals: sortedUnique(matched.map((entry) => path.basename(entry.journal))),
    };
  };
  // Hidden rows still contribute copy counters. Only a proved copy needs the current hash for those counters.
  const hasComparableCopy = (relative: string): boolean =>
    coverage.get(relative)?.some(entry => entry.quality === 'complete') ?? false;
  return { resolveCopyRecords, hasComparableCopy };
}

/** One capture note's row, as the inventory lists it. */
function holdingRow(book: ShelfBook, note: ShelfNoteRow, hash: string, records: CopyRecords) {
  return {
    path: `${book.bookRoot}/wiki/${note.page}.md`,
    book: book.slug,
    page: note.page,
    title: note.title,
    review: note.review,
    captured: note.captured,
    // WHO WROTE IT AND WHOM IT IS FOR (kickoffs/s94 row 4): a letter's two seats, null when the note names none.
    from_seat: note.fromSeat,
    for_seat: note.forSeat,
    ...(note.fromLibraryId ? { from_library_id: note.fromLibraryId, from_library_card: note.fromLibraryCard } : {}),
    sha256: hash,
    copy_status: records.copyStatus,
    known_books: records.knownBooks,
    known_projects: records.knownProjects,
    journals: records.journals,
    // A LETTER'S STATUS, WORKED OUT (kickoffs/s98 row 3, ruling 5): the last key, on every note of a Book that takes
    // letters and on no other note.
    ...(book.takesLetters ? { letter_status: letterStatus(note) } : {}),
    // WHAT BECAME OF IT, beside the status and never as one (kickoffs/s108 ruling 2): on a done note closed with a note,
    // in any capture Book since s130 (row 3), so a withdrawn Report reads apart from a fixed one.
    ...(note.closedNote && note.review === 'done' ? { closed_note: note.closedNote } : {}),
    // AMENDED BY ITS FILING SEAT (kickoffs/s130 row 3; ADR-0083): the latest update and how many, only when present.
    ...(note.updated ? { updated: note.updated } : {}),
    ...(note.updateCount !== null ? { update_count: note.updateCount } : {}),
    // HELD BY AN EARLIER TRIAGE (kickoffs/s121 row 5): when, and where its record is, on a pending note that says so.
    ...(note.held && note.review !== 'done' ? { held: note.held, held_record: note.heldRecord } : {}),
  };
}

/**
 * ONE CAPTURE BOOK'S PENDING NOTES, AND NOTHING ELSE (kickoffs/s247 row 1): `triage prepare` lists the pending Reports, and
 * took a whole pending inventory to do it, reading every letter, Holding note and Notebook page and running Git for
 * references it then dropped. This reads the catalog, that one Book's notes and the journals that can name a capture
 * note's copy, and gives the rows `triageInventory(..., { pendingOnly: true, book })` lists, in its order. A Book the
 * catalog does not name as a capture Book gives none, as there.
 */
export function pendingCaptureNotes(workspace: string, bookSlug: string): Record<string, PsJsonValue>[] {
  const root = path.resolve(workspace);
  const book = captureBooks(root).find((item) => item.slug === bookSlug);
  if (!book) return [];
  const { resolveCopyRecords } = copyRecords(readCoverage(root, (name) => journalCanName(name, 'capture')).coverage);
  return shelfNotes(book)
    .filter((note) => note.review !== 'done')
    .map((note) => {
      const hash = noteHash(note);
      return holdingRow(book, note, hash, resolveCopyRecords(`${book.bookRoot}/wiki/${note.page}.md`, hash)) as unknown as Record<string, PsJsonValue>;
    });
}

/**
 * `notebookRelative` is the Notebook root to read: `notebook` for the shared tree, `notebook/<seat>`
 * for a seat's own under ADR-0029. Every path it reports is under that root, so a reset's advisory
 * describes the Notebook that reset would take rather than every seat's at once.
 *
 * `pendingOnly` (`--pending`, kickoffs/s94 row 4) lists only the capture notes still waiting (review not done) in
 * `holding_notes`, and says so in `holding_notes_listed`; every count stays the whole inventory's, so a filtered list is
 * never read as the whole.
 *
 * `forSeat` (`--for-seat`, kickoffs/s141 row 6), with `pendingOnly` only, narrows that list to the notes addressed to
 * one seat by the Desk's own recipient test, so the Desk's letters route lists what its count counts; the counts stay
 * whole here too.
 */
export function triageInventory(
  workspace: string,
  notebookRelative = 'notebook',
  options: { pendingOnly?: boolean; forSeat?: SeatIncarnation | null; book?: string } = {},
): Record<string, PsJsonValue> {
  const root = path.resolve(workspace);
  const notebookRoot = path.join(root, ...notebookRelative.split('/'));
  const notebookPresent = fs.existsSync(notebookRoot) && fs.statSync(notebookRoot).isDirectory();
  const notebookFiles = notebookPresent ? listFilesRecursive(notebookRoot).filter((file) => file.toLowerCase().endsWith('.md')) : [];

  // THE PENDING LIST READS ONLY THE JOURNALS THAT CAN NAME ITS ROWS OR ITS COUNTS (kickoffs/s247 row 2): a capture note's
  // copy can be named only by a journal of no known writer, and a Notebook page's (whole counts, so only when the Notebook
  // has pages) by a Hub edit, a new page or a collection page too. The whole inventory, which the reset advisory reads,
  // still reads every journal and names every one it cannot read; the pending list names those of the journals it read.
  const { coverage, journalErrors } = readCoverage(root, (name) =>
    !options.pendingOnly || journalCanName(name, notebookFiles.length > 0 ? 'notebook' : 'capture'));
  const { resolveCopyRecords, hasComparableCopy } = copyRecords(coverage);

  const tracked = trackedPathSet(root);

  // --- Source one: the Notebook, whose topics a Reset quarantines --------------------------------
  const pages = notebookFiles.map(
    (file) => {
      const relative = notebookRelative + '/' + file.substring(notebookRoot.length).replace(/^[\\/]+/, '').replace(/\\/g, '/');
      const hash = !options.pendingOnly || hasComparableCopy(relative) ? utf8Hash(file) : '';
      const references = options.pendingOnly ? [] : pageReferences(root, file, tracked);
      const records = resolveCopyRecords(relative, hash);
      return {
        path: relative,
        sha256: hash,
        copy_status: records.copyStatus,
        known_books: records.knownBooks,
        known_projects: records.knownProjects,
        journals: records.journals,
        references,
        tracked_reference_count: references.filter((reference) => reference.durability === 'tracked').length,
      };
    },
  );

  // --- The per-topic roll-up (ADR-0022) ----------------------------------------------------------
  //
  // ONE GROUPING OVER THE PAGES ABOVE, NOT A SECOND READER OF THE JOURNALS. A reset takes TOPICS, so
  // a whole-Notebook figure that is 94% reassuring says nothing about the one topic that is 0%.
  //
  // THE MASTER INDEX IS EXCLUDED AND EVERY OTHER LOOSE FILE IS NOT. `_master-index.md` is rendered
  // rather than written and a reset rebuilds it; any OTHER file directly under notebook/ belongs to
  // no topic and IS quarantined, so it is grouped under an empty topic rather than dropped -- a
  // filter that removes an item from the numerator and the denominator alike makes a partial answer
  // read as a complete one.
  const grouped = new Map<string, typeof pages>();
  for (const page of pages) {
    if (page.path === `${notebookRelative}/_master-index.md`) continue;
    const segments = page.path.substring(notebookRelative.length + 1).split('/');
    const topic = segments.length > 1 ? segments[0]! : '';
    const list = grouped.get(topic) ?? [];
    list.push(page);
    grouped.set(topic, list);
  }
  const topics = [...grouped.keys()]
    .sort((left, right) => (left < right ? -1 : left > right ? 1 : 0))
    .map((topic) => {
      const topicPages = grouped.get(topic)!;
      return {
        topic,
        page_count: topicPages.length,
        known_current_copy_count: topicPages.filter((page) => page.copy_status === 'known-current-copy').length,
        known_copy_drifted_count: topicPages.filter((page) => page.copy_status === 'known-copy-drifted').length,
        legacy_copy_record_count: topicPages.filter((page) => page.copy_status === 'legacy-copy-record').length,
        no_known_copy_record_count: topicPages.filter((page) => page.copy_status === 'no-known-copy-record').length,
        pages_without_current_copy: topicPages.filter((page) => page.copy_status !== 'known-current-copy').length,
        known_books: sortedUnique(topicPages.flatMap((page) => page.known_books)),
        known_projects: sortedUnique(topicPages.flatMap((page) => page.known_projects)),
      };
    });

  // --- Source two: the capture Books, which a Reset does NOT touch -------------------------------
  const books = captureBooks(root);
  const addressed = new Set<string>();
  const holdingNotes = books.flatMap((book) =>
    shelfNotes(book).map((note) => {
      const relative = `${book.bookRoot}/wiki/${note.page}.md`;
      if (options.forSeat && isAddressedTo(note, options.forSeat)) addressed.add(relative);
      const hidden = options.pendingOnly && (note.review === 'done'
        || (options.forSeat && !addressed.has(relative)) || (options.book && book.slug !== options.book));
      const hash = !hidden || hasComparableCopy(relative) ? noteHash(note) : '';
      return holdingRow(book, note, hash, resolveCopyRecords(relative, hash));
    }),
  );
  const holdingPending = holdingNotes.filter((note) => note.review !== 'done');
  // 'unknown' is what a note carrying no captured field reports, and it must not sort as though it
  // were the oldest date in the Book.
  const holdingDates = holdingPending
    .map((note) => note.captured)
    .filter((captured) => captured !== 'unknown')
    .sort((left, right) => (left < right ? -1 : left > right ? 1 : 0));

  return {
    schema: LIBRARY_OUTPUT_SCHEMA,
    operation: 'Library Triage Inventory',
    workspace: root,
    scope: SCOPE,
    reference_rule: REFERENCE_RULE,
    references_resolvable: tracked !== null,
    notebook_present: notebookPresent,
    page_count: pages.length,
    known_current_copy_count: pages.filter((page) => page.copy_status === 'known-current-copy').length,
    known_copy_drifted_count: pages.filter((page) => page.copy_status === 'known-copy-drifted').length,
    legacy_copy_record_count: pages.filter((page) => page.copy_status === 'legacy-copy-record').length,
    no_known_copy_record_count: pages.filter((page) => page.copy_status === 'no-known-copy-record').length,
    topics: topics as unknown as PsJsonValue,
    holding_present: books.length > 0,
    holding_books: books.map((book) => book.slug),
    holding_note_count: holdingNotes.length,
    holding_pending_count: holdingPending.length,
    // Of those pending, the ones an earlier triage held for a record (kickoffs/s121 row 5); the rest are unread.
    holding_held_count: holdingPending.filter((note) => 'held' in note).length,
    holding_oldest_pending: holdingDates.length ? holdingDates[0]! : '',
    holding_no_known_copy_record_count: holdingNotes.filter((note) => note.copy_status === 'no-known-copy-record').length,
    unreadable_journals: journalErrors,
    // WITH --pending THE NOTEBOOK'S PAGES ARE LEFT OUT (kickoffs/s99 row K1, ruling 6): the flag asks for what waits for
    // triage, and a large Notebook buried the letters under its pages. Every count above stays whole, and
    // `pages_listed`, the last key, says which list this is, as `holding_notes_listed` does.
    pages: (options.pendingOnly ? [] : pages) as unknown as PsJsonValue,
    holding_notes: (options.pendingOnly ? holdingPending.filter(note => (!options.forSeat || addressed.has(note.path)) && (!options.book || note.book === options.book)) : holdingNotes) as unknown as PsJsonValue,
    holding_notes_listed: options.pendingOnly ? (options.forSeat ? `pending for seat ${options.forSeat.seat}` : 'pending') + (options.book ? ` in Book ${options.book}` : '') : 'all',
    shared_library_write: false,
    pages_listed: options.pendingOnly ? 'none' : 'all',
  };
}
