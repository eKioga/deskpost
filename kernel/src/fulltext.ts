/**
 * `search_open_books` -- full text of Books OPEN on the Desk, from disk or the Basic Memory connection.
 *
 * A CLOSED BOOK IS NOT SEARCHED AND IS NOT LISTED. Closed-Book coverage is Discovery's job, over
 * metadata rather than bodies; this tier reads bodies, so the Desk is what decides whether it may
 * read anything at all.
 *
 * THE DESK IS READ TWICE, AND THE SECOND READ IS UNCONDITIONAL. A Book that was open when the query
 * started and is closed by the time the answer is emitted must contribute nothing, because serving
 * its lines would be serving a closed Book's body whatever the Desk said a moment earlier.
 * Everything attributable to that Book goes with it -- its lines, its withheld pages, its place in
 * the searched count -- because a tier that dropped the lines and kept the count would report
 * coverage it did not have.
 *
 * THE COVERAGE LINES COME FIRST AND UNCONDITIONALLY. An answer that looks complete when a Book was
 * skipped, out of scope, or closed underneath it is worse than no answer.
 *
 * Shared pages arrive through paged listings and exact listed reads, charged to the same scan and reply budgets.
 * A slow or incomplete connection is named in the answer, along with any budget that stopped the query.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  assertSearchQuery,
  convertToSearchDisplay,
  getSearchBudgetNote,
  newSearchBudget,
  testSearchBudgetAcceptsText,
  testSearchBudgetSpent,
  testSearchContains,
  type SearchBudget,
} from './rawsearch.ts';
import { getArchivedShelfBook, getShelfBook, listFilesRecursive, readUtf8, type ShelfBook } from './shelfbook.ts';
import { filedLetterFiles } from './letterfiling.ts';
import { parseBookRoot, placeOfRoot, type BookPlace, type BookRootParts } from './places.ts';
import { isLocalBackend, markerConnection, McpSession, readListedContent, resolveMcpUrl, configuredCollectionId } from './basicmemory.ts';
import { sharedPages } from './sharedmanifests.ts';
import { collectionBookIdentity, collectionBookWiki } from './collectionbooks.ts';
import { movedNoteLine } from './desk.ts';

const FULL_TEXT_SCHEMA = 1;

/** The Book tiers' own budget values, which differ from `raw/`'s walk. */
const DEFAULT_MAX_RESULTS = 50;
const MAX_MATCHED_BYTES = 65536;
const MAX_COLLECTED_MATCHES = 5000;
const MAX_LINE_CHARACTERS = 400;
const WALL_CLOCK_SECONDS = 10;
const SINGLE_SHARED_BOOK_SECONDS = 30;
const SHARED_READ_CONCURRENCY = 4;
const MAX_FILES_SCANNED = 100_000;
const MAX_FILE_BYTES = 2097152;

const CLOSED_NOTE =
  'Closed Books are not searched at all and are not listed here. Use discover_book_pages to find which Book covers a subject.';
const CLOSING_RULE =
  'A hit is a location, not a reading: a matched line says the term occurs on that page. Open the page with ' +
  'read_open_book_page before answering from it.';

type ParsedRoot = BookRootParts;

/**
 * A Desk entry parsed into what a reader of it needs. An ARCHIVED shared Book is `archive/<slug>`,
 * where a fixed offset into `shelf/` is simply wrong -- which is why this is one parser rather than
 * a substring per caller. Since PLAN-basic-memory.md it is `places.ts`'s, shared with every other.
 */
export function splitBookRoot(entry: string): ParsedRoot | null {
  return parseBookRoot(entry);
}

/**
 * The seat's open-Book roots. A MISSING `.open-books` READS AS EVERY BOOK CLOSED, which is the
 * fail-safe direction: a Book that cannot be proved open is one whose bodies must not be read.
 */
function openBookRoots(deskStateDirectory: string): string[] {
  const file = path.join(deskStateDirectory, '.open-books');
  if (!fs.existsSync(file)) return [];
  return readUtf8(file)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));
}

function convertToCanonicalPagePath(wikiRoot: string, full: string): string {
  return full
    .substring(wikiRoot.length)
    .replace(/^[\\/]+/, '')
    .replace(/\\/g, '/')
    .replace(/\.md$/, '');
}

function bookPageFiles(wikiPath: string): string[] {
  if (!fs.existsSync(wikiPath)) return [];
  return listFilesRecursive(wikiPath).filter((file) => file.toLowerCase().endsWith('.md') && path.relative(wikiPath, file).toLowerCase() !== '_index.md');
}

/** Containment, and the reparse-point walk that makes it mean something. */
function pathIsContained(root: string, full: string): boolean {
  const rootFull = path.resolve(root).replace(/[\\/]+$/, '');
  const resolved = path.resolve(full);
  if (!resolved.toLowerCase().startsWith((rootFull + path.sep).toLowerCase())) return false;
  let current = resolved;
  for (;;) {
    try {
      if (fs.lstatSync(current).isSymbolicLink()) return false;
    } catch {
      return false;
    }
    const parent = path.dirname(current);
    if (!parent || parent === current) return false;
    if (parent.replace(/[\\/]+$/, '') === rootFull) return true;
    current = parent;
  }
}

function convertToSearchLine(value: string): { text: string; truncated: boolean } {
  const display = convertToSearchDisplay(value);
  if (display.length <= MAX_LINE_CHARACTERS) return { text: display, truncated: false };
  return { text: display.substring(0, MAX_LINE_CHARACTERS), truncated: true };
}

interface FullTextHit {
  book: string;
  book_root: string;
  book_title: string;
  book_kind: string;
  book_shelf: string;
  page: string;
  line: number;
  text: string;
  line_truncated: boolean;
  shared?: true;
}

export interface FullTextResult {
  schema: number;
  query: string;
  scope: string;
  books_open_total: number;
  shelf_books_open: number;
  collection_books_open: number;
  shared_books_open: number;
  books_searched: number;
  books_unavailable: Record<string, unknown>[];
  books_partly_searched: Record<string, unknown>[];
  books_not_reached: Record<string, unknown>[];
  books_out_of_scope: Record<string, unknown>[];
  books_closed_during_query: Record<string, unknown>[];
  capture_books: string[];
  pages_withheld: Record<string, unknown>[];
  pages_scanned: number;
  match_count: number;
  match_count_is_floor: boolean;
  result_count: number;
  truncated: boolean;
  max_results: number;
  budget_note: string;
  results: FullTextHit[];
}

export async function findOpenBookLines(options: {
  workspace: string;
  query: string;
  maxResults?: number;
  deskStateDirectory: string;
  /** Only the open Books in this place (PLAN-basic-memory.md step 1, Fable #5). Absent, every open Book. */
  place?: BookPlace | null;
  /** Only these open Books, by slug (kickoffs/s211-r2 spare S1). Absent, every open Book. */
  books?: string[] | null;
  /** Internal callers may tighten the production scan limits, never widen them. */
  limits?: { wallClockSeconds?: number; maxFilesScanned?: number };
}): Promise<FullTextResult> {
  const root = path.resolve(options.workspace);
  const needle = assertSearchQuery(options.query);
  const cap = options.maxResults ?? DEFAULT_MAX_RESULTS;
  // Disk pages and connection pages share one budget and the unconditional second Desk read.
  const localBackend = isLocalBackend(root);
  const byRoot = (left: ParsedRoot, right: ParsedRoot) => (left.root < right.root ? -1 : left.root > right.root ? 1 : 0);
  // On a workspace attached to Basic Memory its collection IS the shared one, so `collection` names that place.
  const place = !localBackend && options.place === 'collection' ? 'shared' : options.place;
  const parsedRoots = openBookRoots(options.deskStateDirectory)
    .map((entry) => splitBookRoot(entry))
    .filter((entry): entry is ParsedRoot => entry !== null)
    .filter((entry) => !place || placeOfRoot(entry, localBackend) === place)
    .filter((entry) => !options.books || options.books.includes(entry.slug));
  // ONLY THE NAMED OPEN BOOKS (kickoffs/s211-r2 spare S1): a slug not open on this Desk is refused before any read.
  if (options.books) {
    const open = [...new Set(openBookRoots(options.deskStateDirectory).map((entry) => splitBookRoot(entry)?.slug).filter((slug): slug is string => !!slug))].sort();
    const closed = options.books.filter((slug) => !open.includes(slug));
    if (closed.length) throw new Error(`search_open_books searches open Books only, and ${closed.map((slug) => `'${slug}'`).join(', ')} is not open on this Desk. Open: ${open.length ? open.join(', ') : 'none'}. Nothing was searched.`);
  }
  const shelfBooksOpen = parsedRoots.filter((entry) => placeOfRoot(entry, localBackend) === 'shelf').sort(byRoot);
  const collectionBooksOpen = parsedRoots.filter((entry) => placeOfRoot(entry, localBackend) === 'collection').sort(byRoot);
  const sharedBooksOpen = parsedRoots.filter(entry => placeOfRoot(entry, localBackend) === 'shared').sort(byRoot);

  const timeLimit = sharedBooksOpen.length === 1 && parsedRoots.length === 1 ? SINGLE_SHARED_BOOK_SECONDS : WALL_CLOCK_SECONDS;
  const budget: SearchBudget = newSearchBudget({
    wallClockSeconds: Math.min(timeLimit, options.limits?.wallClockSeconds ?? timeLimit),
    maxMatchedBytes: MAX_MATCHED_BYTES,
    maxFilesScanned: Math.min(MAX_FILES_SCANNED, options.limits?.maxFilesScanned ?? MAX_FILES_SCANNED),
    maxCollectedMatches: MAX_COLLECTED_MATCHES,
  });

  const hits: { order: number; hit: FullTextHit }[] = [];
  const unavailable: Record<string, unknown>[] = [];
  const withheld: Record<string, unknown>[] = [];
  let captureBooks: string[] = [];
  let searched: string[] = [];
  let pagesScanned = 0;
  const orderedBooks = [...shelfBooksOpen, ...collectionBooksOpen, ...sharedBooksOpen];
  let bookPageLimit = 0;

  const scanPage = (openBook: ParsedRoot, order: number, title: string, kind: string, page: string, text: string, shared = false): boolean => {
    const slug = openBook.slug;
    let contributed = false;
    let lineNumber = 0;
    for (const line of text.replace(/\r\n/g, '\n').split('\n')) {
      lineNumber += 1;
      if (!testSearchContains(line, needle)) continue;
      const rendered = convertToSearchLine(line);
      hits.push({
        order,
        hit: {
          book: slug,
          book_root: openBook.root,
          book_title: title,
          book_kind: kind,
          book_shelf: openBook.shelf,
          page,
          line: lineNumber,
          text: rendered.text,
          line_truncated: rendered.truncated,
          ...(shared ? { shared: true } : {}),
        },
      });
      budget.collectedMatches += 1;
      contributed = true;
      if (shared ? budget.collectedMatches >= budget.maxCollectedMatches : testSearchBudgetSpent(budget)) break;
    }
    return contributed;
  };

  const partlySearched: Record<string, unknown>[] = [];
  // FILED LETTERS (kickoffs/s299), read after every open Book so they take no other Book's time.
  const filedScans: { book: ShelfBook; openBook: ParsedRoot; order: number; seen: Set<string> }[] = [];
  const notReachedLocal: Record<string, unknown>[] = [];
  /** One local page's text, or null when it is withheld (and named) or gone since the listing. */
  const readLocalPage = (openBook: ParsedRoot, within: string, file: string, page: string): string | null => {
    const withhold = (reason: string): null => {
      withheld.push({ book: openBook.slug, book_root: openBook.root, page, reason });
      return null;
    };
    try {
      // Containment, applied to every page BEFORE it is opened: a junction inside a Book's wiki
      // would otherwise let this read another Book, because every file below it still reports a
      // path under this Book's root.
      if (!pathIsContained(within, file)) {
        if (!fs.existsSync(file)) return null;
        return withhold('the page resolves outside this Book, or through a reparse point; its content was withheld');
      }
      const size = fs.statSync(file).size;
      if (size > MAX_FILE_BYTES) return withhold(`the page is ${size} bytes, above the ${MAX_FILE_BYTES}-byte per-page cap; it was not scanned`);
      const text = fs.readFileSync(file, 'utf8');
      budget.filesScanned += 1;
      pagesScanned += 1;
      return text;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw error;
    }
  };
  /** The filed letters of every open Book that has some, newest first across them all. */
  const scanFiledLetters = (): void => {
    // Listed only now, so a letter filed while its Book was being read is met here, and one already read is not read twice.
    const rows = filedScans.map((scan) => {
      const files = filedLetterFiles(scan.book);
      return { ...scan, files, at: files.next(), contributed: false, cut: false };
    });
    for (;;) {
      let row: (typeof rows)[number] | undefined;
      for (const other of rows) if (!other.at.done && (row === undefined || row.at.done || other.at.value.page > row.at.value.page)) row = other;
      if (row === undefined || row.at.done) break;
      const { page, file } = row.at.value;
      if (!row.seen.has(page)) {
        if (testSearchBudgetSpent(budget)) {
          row.cut = true;
          row.at = { done: true, value: undefined };
          continue;
        }
        const text = readLocalPage(row.openBook, path.dirname(path.resolve(row.book.wikiPath)), file, page);
        if (text !== null) row.contributed = scanPage(row.openBook, row.order, row.book.title, 'capture', page, text) || row.contributed;
        // A budget met inside a letter cut that letter short.
        row.cut = budget.collectedMatchesHit || budget.wallClockHit || budget.filesScannedHit;
      }
      row.at = row.files.next();
    }
    for (const { openBook, contributed, cut } of rows) {
      if (contributed && !captureBooks.includes(openBook.root)) captureBooks.push(openBook.root);
      if (!cut) continue;
      searched = searched.filter((root) => root !== openBook.root);
      const partly = partlySearched.find((entry) => entry['book_root'] === openBook.root);
      if (partly) partly['filed_letters'] = 'not all searched';
      else partlySearched.push({ book: openBook.slug, book_root: openBook.root, filed_letters: 'not all searched' });
    }
  };
  function* scanLocalBook(openBook: ParsedRoot, order: number): Generator<void, void> {
    const slug = openBook.slug;
    const isArchived = openBook.shelf === 'archive';
    // A Book the catalog does not list, or whose wiki directory is gone, is NAMED. Dropping it
    // would make the answer look like it covered every open Book.
    let book: ShelfBook;
    try {
      if (openBook.form === 'books') {
        // A Local collection Book, described as a curated Book whose pages are its folder's.
        const wikiPath = collectionBookWiki(root, openBook.shelf, slug);
        book = {
          slug,
          title: collectionBookIdentity(root, openBook.shelf, slug).title,
          bookRoot: openBook.root,
          wikiPath,
          notesPath: path.join(wikiPath, 'notes'),
          isCapture: false,
          summary: '',
          topics: [],
        };
      } else {
        book = isArchived ? getArchivedShelfBook(root, slug) : getShelfBook(root, slug);
      }
    } catch (error) {
      unavailable.push({
        book: slug,
        book_root: openBook.root,
        book_title: slug,
        collection: 'shelf',
        book_shelf: openBook.shelf,
        reason: (error as Error).message,
        // The repair has to match where the Book actually is: sending a reader to shelf/_catalog.md
        // for an ARCHIVED Book is advice that cannot work, because archiving removed that entry.
        repair: isArchived
          ? `check shelf/_archive/${slug}/_archived.json is intact, or close the Book with deskpost desk close book ${slug} --location shelf --shelf archive`
          : `check shelf/_catalog.md lists this Book, or close it with deskpost desk close book ${slug} --location shelf`,
      });
      return;
    }
    if (!fs.existsSync(book.wikiPath)) {
      const moved = openBook.form === 'books' ? movedNoteLine(root, slug) : null;
      unavailable.push({
        book: slug,
        book_root: openBook.root,
        book_title: book.title,
        collection: openBook.form === 'books' ? 'collection' : 'shelf',
        book_shelf: openBook.shelf,
        reason: moved === null ? `This Book has no pages directory at ${openBook.form === 'books' ? `collection/${openBook.storeWiki}` : openBook.wikiRoot}.` : `This Book moved to shared/${slug}. ${moved}`,
        repair: moved === null ? `restore the Book directory, or close it with deskpost desk close book ${slug}` : `open it there with deskpost basic-memory open ${slug}, and close the old entry with deskpost desk close book ${slug} --location collection`,
      });
      return;
    }

    const kind = book.isCapture ? 'capture' : 'curated';
    const wikiRoot = path.resolve(book.wikiPath);
    let contributed = false;
    let stopped = false;
    const seen = new Set<string>();
    if (kind === 'capture') filedScans.push({ book, openBook, order, seen });

    for (const file of bookPageFiles(book.wikiPath)) {
      if (!testSearchBudgetSpent(budget) && budget.filesScanned >= bookPageLimit) yield;
      if (testSearchBudgetSpent(budget)) { stopped = true; break; }

      const page = convertToCanonicalPagePath(wikiRoot, file);
      const text = readLocalPage(openBook, wikiRoot, file, page);
      if (text === null) continue;
      seen.add(page);
      contributed = scanPage(openBook, order, book.title, kind, page, text) || contributed;
    }

    if (stopped || budget.collectedMatchesHit || budget.wallClockHit || budget.filesScannedHit) partlySearched.push({ book: openBook.slug, book_root: openBook.root });
    else searched.push(openBook.root);
    if (contributed && kind === 'capture') captureBooks.push(openBook.root);
  }

  const reachedShared = new Set<string>();
  async function* scanSharedBook(openBook: ParsedRoot, order: number): AsyncGenerator<void, void> {
    let title = openBook.slug;
    let kind = 'unknown';
    let contributed = false;
    try {
      const connection = localBackend ? markerConnection(root) : {
        url: resolveMcpUrl(root), collection_id: configuredCollectionId(root), collection_name: configuredCollectionId(root),
      };
      if (!connection) throw new Error('This Library has no Basic Memory connection; run deskpost basic-memory setup.');
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(connection.collection_id)) throw new Error('The Basic Memory connection records no collection UUID; run deskpost basic-memory setup again.');
      if (testSearchBudgetSpent(budget)) return;
      const session = new McpSession(connection.url, 'deskpost-shared-fulltext');
      await session.initialize();
      if (testSearchBudgetSpent(budget)) return;
      reachedShared.add(openBook.root);
      const project = { id: connection.collection_id, name: connection.collection_name || connection.collection_id };
      const wiki = openBook.storeWiki;
      let listingBudgetSpent = false;
      let stopped = false;
      // Let the iterator drain metadata it already holds. Only a new listing request needs time left.
      const listingSession = new Proxy(session, {
        get(target, property, receiver) {
          if (property !== 'callTool') return Reflect.get(target, property, receiver);
          return (...args: Parameters<McpSession['callTool']>) => {
            if (testSearchBudgetSpent(budget)) {
              listingBudgetSpent = true;
              throw new Error('Shared search listing budget spent');
            }
            return target.callTool(...args);
          };
        },
      });
      const batch: { page: string; read: Promise<PromiseSettledResult<string | null>> }[] = [];
      const scanBatch = async (): Promise<void> => {
        const reads = await Promise.all(batch.map(({ read }) => read));
        for (const [at, read] of reads.entries()) {
          if (budget.collectedMatches >= budget.maxCollectedMatches) { budget.collectedMatchesHit = true; stopped = true; break; }
          const page = batch[at]!.page;
          try {
            if (read.status === 'rejected') throw read.reason;
            const text = read.value;
            if (text === null) throw new Error('The listed page was not found; it was not scanned.');
            const size = Buffer.byteLength(text, 'utf8');
            if (size > MAX_FILE_BYTES) throw new Error(`the page is ${size} bytes, above the ${MAX_FILE_BYTES}-byte per-page cap; it was not scanned`);
            if (page === '_book') {
              title = /^#[ \t]+(.+)$/m.exec(text)?.[1]?.trim() ?? title;
              kind = /^\s*-\s+\*\*Kind:\*\*\s+capture\s*$/m.test(text) ? 'capture' : 'curated';
            }
            budget.filesScanned += 1;
            pagesScanned += 1;
            contributed = scanPage(openBook, order, title, kind, page, text, true) || contributed;
            if (budget.collectedMatches >= budget.maxCollectedMatches) { budget.collectedMatchesHit = true; stopped = true; }
          } catch (error) {
            withheld.push({ book: openBook.slug, book_root: openBook.root, page, reason: (error as Error).message });
          }
        }
        batch.length = 0;
      };
      try {
        for await (const node of sharedPages(listingSession, project.id, wiki)) {
          const file = String(node.file_path);
          const page = file.slice(wiki.length + 1, -3);
          if (page === '_index') continue;
          if (!testSearchBudgetSpent(budget) && budget.filesScanned >= bookPageLimit) yield;
          if (testSearchBudgetSpent(budget)) { stopped = true; break; }
          // Start the read while this listed page is available. A slow next directory must not strand it.
          const read = readListedContent(session, project, file, String(node.permalink ?? '')).then(
            (value) => ({ status: 'fulfilled', value } as const),
            (reason) => ({ status: 'rejected', reason } as const),
          );
          batch.push({ page, read });
          if (batch.length >= Math.min(SHARED_READ_CONCURRENCY, bookPageLimit - budget.filesScanned)) await scanBatch();
        }
      } catch (error) {
        if (!listingBudgetSpent) throw error;
        stopped = true;
      } finally {
        if (batch.length) await scanBatch();
      }
      if (stopped) partlySearched.push({ book: openBook.slug, book_root: openBook.root });
      else searched.push(openBook.root);
    } catch (error) {
      reachedShared.add(openBook.root);
      unavailable.push({ book: openBook.slug, book_root: openBook.root, collection: 'shared', book_shelf: openBook.shelf,
        reason: (error as Error).message, repair: `check the Basic Memory connection and retry, or close the Book with deskpost desk close book ${openBook.slug} --location shared` });
    }
    // The root page can arrive after a nested match. Its identity applies to every line from this Book.
    for (const entry of hits) if (entry.hit.book_root === openBook.root) { entry.hit.book_title = title; entry.hit.book_kind = kind; }
    if (contributed && kind === 'capture') captureBooks.push(openBook.root);
  }

  // Give every Book a share before returning unused pages to the ones that still have work.
  // The iterators keep their place and reuse open shared sessions when resumed.
  const deferred: (Generator<void, void> | AsyncGenerator<void, void>)[] = [];
  for (const [order, book] of orderedBooks.entries()) {
    const shared = placeOfRoot(book, localBackend) === 'shared';
    if (testSearchBudgetSpent(budget)) {
      if (!shared) notReachedLocal.push({ book: book.slug, book_root: book.root });
      continue;
    }
    const remaining = budget.maxFilesScanned - budget.filesScanned;
    bookPageLimit = budget.filesScanned + Math.ceil(remaining / (orderedBooks.length - order));
    const scanner = shared ? scanSharedBook(book, order) : scanLocalBook(book, order);
    if (!(await scanner.next()).done) deferred.push(scanner);
  }
  bookPageLimit = budget.maxFilesScanned;
  for (const scanner of deferred) await scanner.next();
  scanFiledLetters();

  // SECOND READ, unconditional. Compared as ROOTS rather than as a composed `shelf/<slug>`: an
  // archived Book's root is `shelf/_archive/<slug>`, so a composed form would declare every
  // archived Book closed-during-query and silently drop its lines.
  const closedDuringQuery: Record<string, unknown>[] = [];
  const endRoots = openBookRoots(options.deskStateDirectory);
  const stillOpen = new Set<string>();
  for (const bookRoot of parsedRoots.map(book => book.root)) {
    if (endRoots.includes(bookRoot)) {
      stillOpen.add(bookRoot);
      continue;
    }
    closedDuringQuery.push({ book: splitBookRoot(bookRoot)?.slug ?? bookRoot, book_root: bookRoot });
  }
  let live = hits;
  let liveWithheld = withheld;
  if (closedDuringQuery.length) {
    live = hits.filter((entry) => stillOpen.has(entry.hit.book_root));
    liveWithheld = withheld.filter((entry) => stillOpen.has(String(entry['book_root'])));
    captureBooks = captureBooks.filter((entry) => stillOpen.has(entry));
    searched = searched.filter((entry) => stillOpen.has(entry));
  }

  const sorted = [...live].sort((left, right) => {
    if (left.order !== right.order) return left.order - right.order;
    if (left.hit.page !== right.hit.page) return left.hit.page < right.hit.page ? -1 : 1;
    return left.hit.line - right.hit.line;
  });

  const returned: FullTextHit[] = [];
  for (const entry of sorted.slice(0, cap)) {
    if (!testSearchBudgetAcceptsText(budget, entry.hit.text, returned.length === 0)) break;
    returned.push(entry.hit);
  }

  return {
    schema: FULL_TEXT_SCHEMA,
    query: convertToSearchDisplay(options.query),
    scope: sharedBooksOpen.length ? 'Shelf, Local collection and shared Books open on the Desk' : collectionBooksOpen.length ? 'Shelf and Local collection Books open on the Desk' : 'Shelf Books open on the Desk',
    books_open_total: shelfBooksOpen.length + collectionBooksOpen.length + sharedBooksOpen.length,
    shelf_books_open: shelfBooksOpen.length,
    collection_books_open: collectionBooksOpen.length,
    shared_books_open: sharedBooksOpen.length,
    books_searched: searched.length,
    books_unavailable: unavailable.filter(entry => endRoots.includes(String(entry['book_root']))),
    books_partly_searched: partlySearched.filter(entry => endRoots.includes(String(entry['book_root']))),
    books_not_reached: [...notReachedLocal.filter(book => endRoots.includes(String(book['book_root']))), ...sharedBooksOpen.filter(book => !reachedShared.has(book.root) && endRoots.includes(book.root)).map(book => ({ book: book.slug, book_root: book.root }))],
    books_out_of_scope: [],
    books_closed_during_query: closedDuringQuery,
    capture_books: captureBooks,
    pages_withheld: liveWithheld,
    pages_scanned: pagesScanned,
    match_count: sorted.length,
    match_count_is_floor: budget.wallClockHit || budget.filesScannedHit || budget.collectedMatchesHit,
    result_count: returned.length,
    truncated: sorted.length > returned.length,
    max_results: cap,
    budget_note: getSearchBudgetNote(budget),
    results: returned,
  };
}

export function formatFullTextResult(result: FullTextResult): string {
  const lines: string[] = [];
  lines.push(
    result.shared_books_open
      ? `Full text over ${result.books_searched} of ${result.books_open_total} open Book(s) -- ${result.shared_books_open} shared, read over the connection -- for: ${result.query}`
      : result.collection_books_open
      ? `Full text over ${result.books_searched} of ${result.shelf_books_open + result.collection_books_open} open local Book(s) -- ` +
          `${result.shelf_books_open} on the Shelf, ${result.collection_books_open} in the Local collection -- for: ${result.query}`
      : `Full text over ${result.books_searched} of ${result.shelf_books_open} open Shelf Book(s) for: ${result.query}`,
  );
  // "at least" belongs on the COUNT, not only on the truncation line: a search stopped by a scan
  // budget can return every line it collected, and the count would then read as exact while the
  // budget note said the opposite.
  const found = result.match_count_is_floor ? `at least ${result.result_count}` : `${result.result_count}`;
  lines.push(`${found} matching line(s) from ${result.pages_scanned} page(s). ${CLOSED_NOTE}`);
  if (result.truncated) {
    const total = result.match_count_is_floor ? `at least ${result.match_count}` : `${result.match_count}`;
    lines.push(`Showing the first ${result.result_count} of ${total} matching lines; ask for more with a larger result cap.`);
  }
  if (result.budget_note.trim()) lines.push(result.budget_note);
  if (result.books_partly_searched.length) lines.push(`Books partly searched: ${result.books_partly_searched.map(book => `${book['book']}${book['filed_letters'] ? ' (its older, filed letters were not all searched)' : ''}`).join(', ')}.`);
  if (result.books_not_reached.length) lines.push(`Books not reached: ${result.books_not_reached.map(book => book['book']).join(', ')}.`);
  if (result.books_unavailable.length) {
    lines.push('');
    lines.push('Books that are open but could NOT be read, so this answer is incomplete for them:');
    for (const entry of result.books_unavailable) {
      lines.push(`- ${entry['book']} [${entry['book_root']}]: ${entry['reason']} -- ${entry['repair']}`);
    }
  }
  if (result.books_closed_during_query.length) {
    lines.push('');
    lines.push(
      "Books CLOSED while this query ran; their results were discarded unread, because a closed Book's body is not available:",
    );
    for (const entry of result.books_closed_during_query) {
      lines.push(`- ${entry['book']} -- open it again and repeat the search if you still want it`);
    }
  }
  if (result.pages_withheld.length) {
    lines.push('');
    lines.push('Pages that were NOT scanned, so this answer is incomplete for them:');
    for (const entry of result.pages_withheld) {
      lines.push(`- ${entry['book']}/${entry['page']}: ${entry['reason']}`);
    }
  }
  if (result.capture_books.length) {
    lines.push('');
    lines.push(
      `Some of these lines come from UNVETTED capture notes in: ${result.capture_books.join(', ')}. They are readable ` +
        'because the Book is open, but nobody has triaged them.',
    );
  }
  lines.push('');
  if (!result.results.length) {
    lines.push(result.books_unavailable.length || result.pages_withheld.length || result.match_count_is_floor
      ? 'No matching line was returned from the pages searched.' : 'No page of the open Books carries that term.');
    if (/\s/.test(result.query.trim()) && !result.books_unavailable.length && !result.pages_withheld.length && !result.books_partly_searched.length && !result.books_not_reached.length && !result.books_closed_during_query.length && !result.match_count_is_floor) {
      const longest = result.query.trim().split(/\s+/).reduce((best, word) => (word.length > best.length ? word : best), '');
      lines.push(`The phrase '${result.query}' was matched whole, as written. Try one word, such as '${longest}'.`);
    }
  } else {
    // Grouped on the ROOT: `shelf/x` and `shelf/_archive/x` are two Books sharing one name, and a
    // slug key would print one heading over both.
    let currentBook = '';
    const examples = new Set<string>();
    for (const hit of result.results) {
      if (hit.book_root !== currentBook) {
        currentBook = hit.book_root;
        const shelfText = hit.book_shelf === 'archive' ? ', ARCHIVED' : '';
        lines.push('');
        lines.push(`${hit.book_title} [${hit.book_root}, ${hit.book_kind}${shelfText}]`);
      }
      const cut = hit.line_truncated ? ' [line truncated]' : '';
      lines.push(`  ${hit.page}:${hit.line}: ${hit.text}${cut}`);
      if (hit.shared) {
        const args = JSON.stringify({ slug: hit.book, page: hit.page, place: 'shared' });
        if (!examples.has(args)) {
          lines.push(`    read_open_book_page(${args})`);
          examples.add(args);
        }
      }
    }
  }
  lines.push('');
  lines.push(CLOSING_RULE);
  return lines.join('\n');
}
