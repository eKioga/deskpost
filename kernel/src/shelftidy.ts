/**
 * `library shelf tidy <slug>` and `--restore <page>`: closed notes move out of a capture Book's `notes/` (S77 row 1,
 * PLAN-holding-discipline.md row 5).
 *
 * WHAT MOVES. A `done` note whose `reviewed:` stamp is older than `--days` (14 by default, Q5) moves to
 * `wiki/reviewed/<yyyy-mm>/`, the month of its stamp. Every seat's notes are tidied: tidying moves and never closes or
 * reopens, so the seat rule, which is about closing, does not apply. A `done` note with no stamp (closed before the
 * stamp existed) is never tidied; the preview counts it and names the route, a `review` of it, which writes the stamp.
 *
 * STILL READABLE, NEVER DELETED (Q6). The move stays inside `wiki/`, so the validated reader serves it, and the reader
 * map links each month's `reviewed/<yyyy-mm>/_index`. `--restore` moves one note back to `notes/`, and refuses a name
 * that is already there rather than renaming it. A tidied note is not a triage source (`source_page` is `notes/...`),
 * so it is reopened or discarded only after `--restore`.
 *
 * A MOVE, SO A PLAN. Both preview with `--preflight` and run with `--user-confirmed --plan-id`. The id binds each note's
 * path, sha256 and destination, and is planned again under the Book lock, so a note edited, reopened or taken since the
 * preview invalidates it. The run is inside the Book mutation window, with every source journalled as present and
 * every destination as absent, and a failure rolls the journal back.
 *
 * NAMING NOTES IS READING (CONTEXT.md), so both need the Book open at this seat, as every capture-Book triage does.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import type { PsJsonValue } from './psjson.ts';
import { parseArguments } from './argv.ts';
import { argumentTable } from './verbs.ts';
import { MAX_PAGES_PER_BOOK, newBookManifestFromPages } from './manifest.ts';
import { bookManifestStorePath } from './manifeststore.ts';
import { writeAtomicText } from './fsx.ts';
import { withBookLocks, enterBookLock, exitBookLock, type BookLock } from './locks.ts';
import { restoreBookJournal, writeBookJournal } from './journal.ts';
import { reservedPages } from './intent.ts';
import { archiveRecoveryFile, completeBookMutation, enterBookMutation, undoBookMutation, type BookMutation } from './mutation.ts';
import { sha256OfBytes, sha256OfText } from './sha.ts';
import { archiveRecordPath, archivedBookRoot, getArchivedShelfBook, listFilesRecursive, getShelfBook, readUtf8, type ShelfBook } from './shelfbook.ts';
import { noteFrontmatter, parseShelfNote, shelfNotes, type ShelfNoteRow } from './shelfnote.ts';
import { archivedLetter, letterAddresses, letterLookupFile, type LetterAddress, reviewedMonths, updateShelfNoteIndex } from './capture.ts';
import { assertShelfBookOpen } from './triage.ts';

export const DEFAULT_TIDY_DAYS = 14;
const MONTH = /^\d{4}-\d{2}$/;
const DAY_MS = 86_400_000;

class TidyRefusal extends Error {}
class ArchiveInterrupted extends Error {}

function refuse(message: string): never {
  throw new TidyRefusal(message);
}

interface MoveRow {
  /** The page as the reader names it, without `.md`: `notes/<stem>` or `reviewed/<yyyy-mm>/<stem>`. */
  page: string;
  file: string;
  sha256: string;
  destination: string;
  closedBy: string | null;
}

function captureBook(workspace: string, slug: string): ShelfBook {
  const book = getShelfBook(workspace, slug);
  if (!book.isCapture) refuse(`Shelf Book '${slug}' is not a capture Book ('- **Kind:** capture'), and only a capture Book's notes are tidied.`);
  return book;
}

function reviewedRoot(book: ShelfBook): string {
  return path.join(book.wikiPath, 'reviewed');
}

/** The month a stamp names, or null for a stamp that is not a readable UTC time. */
function stampTime(reviewed: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(reviewed)) return null;
  const time = Date.parse(reviewed);
  return Number.isFinite(time) ? time : null;
}

/**
 * WHETHER `shelf tidy` WOULD MOVE THIS NOTE NOW (kickoffs/s199-r2 item 1): `done`, with a readable `reviewed:` stamp
 * older than `days`. `planTidy` selects by it and the Desk's `capture_tidy_due` counts by it, so the two never disagree.
 * `unstamped` and `not-yet` are the two `done` notes it keeps, which the preview counts.
 */
export function tidyState(note: Pick<ShelfNoteRow, 'review' | 'reviewed'>, days: number, now: number): 'due' | 'open' | 'unstamped' | 'not-yet' {
  if (note.review !== 'done') return 'open';
  const time = note.reviewed === null ? null : stampTime(note.reviewed);
  if (time === null) return 'unstamped';
  return now - time <= days * DAY_MS ? 'not-yet' : 'due';
}

/** The predicate: `tidyState` is `due`. */
export function tidyDue(note: Pick<ShelfNoteRow, 'review' | 'reviewed'>, days: number, now: number): boolean {
  return tidyState(note, days, now) === 'due';
}

function planTidy(book: ShelfBook, days: number, now: number) {
  const moves: MoveRow[] = [];
  const conflicts: string[] = [];
  let unstamped = 0;
  let notYet = 0;
  for (const note of shelfNotes(book)) {
    const due = tidyState(note, days, now);
    if (due === 'open') continue;
    if (due === 'unstamped') {
      unstamped += 1;
      continue;
    }
    if (due === 'not-yet') {
      notYet += 1;
      continue;
    }
    const month = note.reviewed!.substring(0, 7);
    const destination = `reviewed/${month}/${note.file.replace(/\.md$/i, '')}`;
    if (fs.existsSync(path.join(book.wikiPath, ...destination.split('/')) + '.md')) {
      conflicts.push(note.page);
      continue;
    }
    moves.push({ page: note.page, file: note.file, sha256: sha256OfBytes(fs.readFileSync(note.fullPath)), destination, closedBy: note.filedTo ?? note.supersededBy });
  }
  const planId = sha256OfText(['tidy', book.slug, ...moves.map((row) => `${row.page}\t${row.sha256}\t${row.destination}`)].join('\n'));
  return { moves, conflicts, unstamped, notYet, planId };
}

function planRestore(book: ShelfBook, page: string) {
  const match = /^reviewed\/(\d{4}-\d{2})\/([^/\\]+)$/.exec(page.replace(/\.md$/i, ''));
  if (!match || !MONTH.test(match[1]!)) refuse(`--restore takes a tidied note's page, reviewed/<yyyy-mm>/<name>; '${page}' is not one.`);
  const stem = match[2]!;
  const source = path.join(reviewedRoot(book), match[1]!, `${stem}.md`);
  if (!fs.existsSync(source) || !fs.statSync(source).isFile()) refuse(`Book '${book.slug}' has no tidied note ${match[0]}.`);
  const destination = `notes/${stem}`;
  if (fs.existsSync(path.join(book.notesPath, `${stem}.md`))) {
    refuse(`${destination} already exists in Book '${book.slug}', so ${match[0]} cannot be restored over it. Nothing was moved; rename or close the note in notes/ first.`);
  }
  const row: MoveRow = { page: match[0], file: `${stem}.md`, sha256: sha256OfBytes(fs.readFileSync(source)), destination, closedBy: null };
  return { row, month: match[1]!, planId: sha256OfText(['restore', book.slug, `${row.page}\t${row.sha256}\t${row.destination}`].join('\n')) };
}

function pageFile(book: ShelfBook, page: string): string {
  return path.join(book.wikiPath, ...page.split('/')) + '.md';
}

/** One month's own map, regenerated from the notes in it; removed with its folder when the month is empty. */
function updateMonthIndex(book: ShelfBook, month: string): void {
  const folder = path.join(reviewedRoot(book), month);
  const indexFile = path.join(folder, '_index.md');
  const names = fs.existsSync(folder)
    ? fs.readdirSync(folder, { withFileTypes: true }).filter((item) => item.isFile() && item.name.toLowerCase().endsWith('.md') && item.name !== '_index.md').map((item) => item.name).sort()
    : [];
  if (!names.length) {
    if (fs.existsSync(indexFile)) fs.rmSync(indexFile);
    if (fs.existsSync(folder) && !fs.readdirSync(folder).length) fs.rmdirSync(folder);
    if (fs.existsSync(reviewedRoot(book)) && !fs.readdirSync(reviewedRoot(book)).length) fs.rmdirSync(reviewedRoot(book));
    return;
  }
  const notes = names.map((name) => ({ ...parseShelfNote(name, path.join(folder, name), readUtf8(path.join(folder, name))), page: `reviewed/${month}/${name.replace(/\.md$/i, '')}` }));
  notes.sort((left, right) => (left.captured < right.captured ? 1 : left.captured > right.captured ? -1 : 0));
  const lines = [`# ${book.title} - Reviewed in ${month}`, '', '- [[_index|Reader Map]]', '', '## Tidied notes', ''];
  for (const note of notes) lines.push(`- [[${note.page}|${note.title}]] - captured ${note.captured}, reviewed ${note.reviewed ?? 'unknown'}`);
  fs.writeFileSync(indexFile, lines.join('\n') + '\n', { encoding: 'utf8' });
}

function runMoves(options: {
  workspace: string;
  book: ShelfBook;
  lock: BookLock;
  operation: string;
  rows: MoveRow[];
  months: string[];
}): string {
  const { workspace, book, lock, operation, rows, months } = options;
  let mutation: BookMutation | null = null;
  let journalPath: string | null = null;
  try {
    mutation = enterBookMutation({ workspace, slug: book.slug, bookRoot: book.bookRoot, reason: operation, lock });
    journalPath = writeBookJournal({
      workspace,
      bookRoot: book.bookRoot,
      operation,
      paths: [
        ...rows.flatMap((row) => [pageFile(book, row.page), pageFile(book, row.destination)]),
        ...months.map((month) => path.join(reviewedRoot(book), month, '_index.md')),
        path.join(book.wikiPath, '_index.md'),
      ],
    }).journalPath;
    for (const row of rows) {
      const source = pageFile(book, row.page);
      const target = pageFile(book, row.destination);
      const bytes = fs.readFileSync(source);
      if (sha256OfBytes(bytes) !== row.sha256) refuse(`${row.page} changed while it was being moved.`);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      // `wx` is CreateNew: a name taken since the plan fails rather than overwrites.
      fs.writeFileSync(target, bytes, { flag: 'wx' });
      if (sha256OfBytes(fs.readFileSync(target)) !== row.sha256) refuse(`${row.destination} did not read back byte for byte.`);
      fs.rmSync(source);
    }
    for (const month of months) updateMonthIndex(book, month);
    updateShelfNoteIndex(book);
    const manifest = completeBookMutation(mutation).summary;
    mutation = null;
    return manifest;
  } catch (error) {
    let rollback = 'not required';
    if (journalPath !== null) {
      try {
        restoreBookJournal(journalPath);
        rollback = 'complete and verified';
      } catch (restoreError) {
        rollback = `FAILED: ${(restoreError as Error).message}`;
      }
    }
    if (mutation !== null && !rollback.startsWith('FAILED')) undoBookMutation(mutation);
    refuse(`Nothing was moved. ${(error as Error).message} Rollback: ${rollback}.`);
  }
}

/**
 * A CLOSED LETTER WAITS ONE FULL UTC DAY (PLAN-letters-daily, signed 2026-12-23): it is filed once it was closed before
 * yesterday began, so after one to two days. Whole days keep the list the same between a preview and its apply. Every
 * other capture Book, and plain `shelf tidy letters`, keeps DEFAULT_TIDY_DAYS.
 */
const LETTER_ARCHIVE_DAYS = 1;

function eligibleLetter(note: ShelfNoteRow, text: string, now: number): boolean {
  if (note.malformed.length || note.review !== 'done' || !note.reviewed) return false;
  const stamp = stampTime(note.reviewed);
  if (stamp === null || new Date(stamp).toISOString().slice(0, 19) !== note.reviewed.slice(0, 19) ||
      stamp >= (Math.floor(now / DAY_MS) - LETTER_ARCHIVE_DAYS) * DAY_MS) return false;
  if (/^Kickoff:\s| handback:/i.test(note.title) ||
      /^# Kickoff: [a-z0-9-]+\r?\nkickoff-envelope: [12]\r?$/im.test(text)) return false;
  // A bare handback needs a Ran line for the complete id, including internal hyphens.
  const bare = /^([a-z0-9][a-z0-9-]*) handback$/i.exec(note.title)?.[1];
  if (bare) {
    // "w27- handback" also counts as a suffixed heading for "w27", even without Ran.
    if (bare.endsWith('-')) return false;
    return ![...text.matchAll(/^Ran:[ \t]*kickoffs\/([^\s,;]+)/gim)].some(m => m[1]!.toLowerCase() === bare.toLowerCase());
  }
  // Keep every receiver heading, plus compact forms like "w61-handback".
  const suffix = /^[a-z0-9][a-z0-9-]*((?:[ :,–—]|-(?=\s))[^\n]*)/i.exec(note.title)?.[1];
  if (/^[a-z]+\d+-[^\n]*\bhandback\b/i.test(note.title)) return false;
  return !suffix || !/\bhandback\b/i.test(suffix);
}

/** A Book's pages by name, each with its file. It lists folders and reads no page. */
function pageFiles(book: ShelfBook): Map<string,string> {
  const pages = new Map<string,string>();
  for (const file of listFilesRecursive(book.wikiPath)) {
    if (!/\.md$/i.test(file)) continue;
    const page = path.relative(book.wikiPath,file).split(path.sep).join('/').slice(0,-3);
    if (pages.has(page) || !file.endsWith('.md')) refuse('Ambiguous Markdown path: ' + page);
    pages.set(page,file);
  }
  return pages;
}

function inventory(book: ShelfBook): Map<string,string> {
  return new Map([...pageFiles(book)].map(([page,file]) => [page,sha256OfBytes(fs.readFileSync(file))]));
}

/**
 * The manifest `newBookManifestForShelfBook` gives a capture Book, from one read of each page where that takes three:
 * page names, titles and text are withheld from it, so it needs the bytes for its digest and the counts the map gave.
 */
function letterManifest(book: ShelfBook, pendingCount: number) {
  const pages = [...pageFiles(book)].map(([page,file]) => ({path:page,text:'',bytes:fs.readFileSync(file)}));
  return newBookManifestFromPages({slug:book.slug,title:book.title,summary:book.summary,topics:book.topics,isCapture:true,pages,
    capturePageCount:pages.filter(page=>/^notes\/[^/]+$/.test(page.path)).length,capturePendingCount:pendingCount});
}

/** The letters Book's page counts once `moves` have left it: its map stays, and a month's map while the month has a letter. */
function countsAfter(pages: Iterable<string>, moves: LetterAddress[], months: Set<string>) {
  const remaining = new Set(pages);
  const source_pages = remaining.size;
  for (const row of moves) remaining.delete(row.page);
  for (const month of months) {
    const prefix = 'reviewed/' + month + '/';
    remaining.delete(prefix + '_index');
    if ([...remaining].some(p=>p.startsWith(prefix))) remaining.add(prefix + '_index');
  }
  remaining.add('_index');
  return { source_pages, remaining:remaining.size, shortfall:Math.max(0,remaining.size - MAX_PAGES_PER_BOOK + 1) };
}

function refuseWithoutRoom(shortfall: number): void {
  if (shortfall) refuse('Not enough eligible letters. Missing room for ' + shortfall + ' pages.');
}

function planArchive(workspace: string, book: ShelfBook, now: number) {
  const source = inventory(book);
  const pending = reservedPages(workspace,'letters');
  const addresses = letterAddresses(book);
  const names = new Set<string>(), deliveries = new Set<string>();
  const reserve = (row: LetterAddress) => {
    const key = String(row.sent) + ':' + row.delivery;
    if (names.has(row.original) || (row.delivery && deliveries.has(key))) refuse('Ambiguous letter address or delivery at ' + row.original + '. Nothing was moved.');
    names.add(row.original);
    if (row.delivery) deliveries.add(key);
  };
  const parts = new Map<string, Map<string,string>>();
  const partPages = new Map<string, string[]>();
  const archiveRoot = path.join(workspace,'shelf','_archive');
  if (fs.existsSync(archiveRoot) && fs.lstatSync(archiveRoot).isSymbolicLink()) refuse('The archive root must not be a link.');
  for (const slug of fs.existsSync(archiveRoot) ? fs.readdirSync(archiveRoot).sort() : []) {
    if (!/^letters-\d{4}-\d{2}(?:-\d+)?$/.test(slug)) continue;
    const record = archiveRecordPath(workspace,slug);
    if (fs.lstatSync(path.dirname(record)).isSymbolicLink()) refuse('Linked letter archive part: ' + slug);
    if (!fs.existsSync(record) || JSON.parse(readUtf8(record)).letter_archive !== true)
      refuse('Archive part name already in use or missing its record: ' + slug);
    const part = getArchivedShelfBook(workspace,slug);
    if (!part.isCapture || !fs.existsSync(part.wikiPath)) refuse('Invalid capture archive: ' + slug);
    const pages = inventory(part);
    if (!pages.has('_book') || !pages.has('_index')) refuse('Missing archive maps in ' + slug);
    parts.set(slug,pages);
    partPages.set(slug,[...pages.keys()]);
  }
  const indexed = new Set<string>();
  for (const row of addresses) {
    reserve(row);
    if (parts.get(row.slug)?.get(row.page) !== row.sha256) refuse('Missing or changed archived letter: ' + row.original);
    archivedLetter(book,row);
    indexed.add(row.slug + '/' + row.page);
  }
  for (const [slug,pages] of parts) for (const page of pages.keys()) {
    if (!/(^|\/)_(index|book)$/.test(page) && !indexed.has(slug + '/' + page)) refuse('Unindexed archived letter in ' + slug);
  }
  const moves: LetterAddress[] = [];
  const changed = new Set<string>();
  const months = new Set<string>();
  for (const [page,sha256] of source) {
    if (/^(?:notes|reviewed)\//.test(page) && !/(^|\/)_index$/.test(page) &&
        !/^(notes|reviewed\/\d{4}-\d{2})\/[a-z0-9][a-z0-9.-]*$/.test(page))
      refuse('Unrecognized letter address: ' + page);
    if (!/^(notes|reviewed\/\d{4}-\d{2})\/[a-z0-9][a-z0-9.-]*$/.test(page)) continue;
    const file = pageFile(book,page);
    const text = readUtf8(file);
    if ((text.split(/^---\s*$/m)[1]?.match(/^delivery_id:/gm) ?? []).length > 1)
      refuse('Ambiguous delivery identity at ' + page);
    const note = parseShelfNote(path.basename(file),file,text);
    const row = {page,sha256,original:'notes/' + path.posix.basename(page),slug:'',
      delivery:noteFrontmatter(text).get('delivery_id') ?? '',sent:!note.fromLibraryId || note.fromLibraryId === note.localLibraryId};
    reserve(row);
    if (pending.has(row.original) || pending.has(page) || !eligibleLetter(note,text,now)) continue;
    const base = 'letters-' + note.reviewed!.slice(0,7);
    const month = page.startsWith('reviewed/') ? page.split('/')[1]! : '';
    if (month) months.add(month);
    for (let i=1;;i++) {
      const slug = i === 1 ? base : base + '-' + i;
      const pages = parts.get(slug) ?? new Map([['_index',''],['_book','']]);
      const map = 'reviewed/' + month + '/_index';
      if (pages.size + 1 + (month && !pages.has(map) ? 1 : 0) >= MAX_PAGES_PER_BOOK) continue;
      if (fs.existsSync(path.join(workspace,'shelf',slug))) refuse('An active Book already holds ' + slug);
      pages.set(page,sha256);
      if (month) pages.set(map,'');
      parts.set(slug,pages);
      changed.add(slug);
      row.slug = slug;
      moves.push(row);
      break;
    }
  }
  const projected = [...changed].map(slug => ({ slug, pages:parts.get(slug)!.size,
    maps:[...parts.get(slug)!.keys()].filter(p=>p.endsWith('_index')) }));
  const preview = { schema:1, book:book.bookRoot, operation:'Archive closed letters', days:LETTER_ARCHIVE_DAYS, moves, parts:projected,
    ...countsAfter(source.keys(),moves,months),
    source_maps:['_index', ...[...months].map(month=>'reviewed/'+month+'/_index')],
    reservations:letterLookupFile(book), shared_library_write:false };
  // Only what the run moves and writes to: another letter arriving or closing leaves the id alone.
  const plan_id = sha256OfText(JSON.stringify([workspace,moves,projected,addresses]));
  return {preview:{...preview,plan_id},addresses,months,partPages,roots:[book.bookRoot,...[...parts.keys()].map(archivedBookRoot)]};
}

/**
 * THE PLAN'S PREMISES, CHECKED AGAIN UNDER THE LOCK, before anything moves. The full plan read every filed letter just
 * before the lock and is not made again, so a letter waits less for it. A letter with the same bytes is still closed.
 * Answers the page counts for the pages present now, letters that arrived since the plan included.
 */
function confirmArchive(workspace: string, book: ShelfBook, plan: ReturnType<typeof planArchive>) {
  const {moves,parts} = plan.preview;
  const stop = (what: string): never => refuse(what + ' since the archive was planned. Nothing was moved. Preview again.');
  if (JSON.stringify(letterAddresses(book)) !== JSON.stringify(plan.addresses)) stop('The letter address list changed');
  const reserved = reservedPages(workspace,'letters');
  const present = pageFiles(book);
  const moving = new Set(moves.map(row=>row.page)), originals = new Set(moves.map(row=>row.original));
  for (const row of moves) {
    const file = present.get(row.page);
    if (!file || sha256OfBytes(fs.readFileSync(file)) !== row.sha256) stop(row.page + ' changed');
    if (reserved.has(row.page) || reserved.has(row.original)) stop(row.page + ' was reserved');
  }
  for (const page of present.keys())
    if (!moving.has(page) && originals.has('notes/' + path.posix.basename(page))) stop('Another letter took the name of ' + page);
  for (const {slug} of parts) {
    const planned = plan.partPages.get(slug);
    if (planned === undefined) {
      if (fs.existsSync(path.dirname(archiveRecordPath(workspace,slug))) || fs.existsSync(path.join(workspace,'shelf',slug)))
        stop('A Book named ' + slug + ' appeared');
    } else if (JSON.stringify([...pageFiles(getArchivedShelfBook(workspace,slug)).keys()]) !== JSON.stringify(planned)) {
      stop('The pages of ' + slug + ' changed');
    }
  }
  const counts = countsAfter(present.keys(),moves,plan.months);
  refuseWithoutRoom(counts.shortfall);
  return counts;
}

type ArchiveRecovery = {
  plan_id: string; roots:string[]; journal:string; digest:string; created:string[];
};

function rollbackArchive(workspace:string, recovery:ArchiveRecovery): void {
  const journal = path.join(workspace,'internal','shelf-journals',path.basename(recovery.journal));
  const bytes = fs.readFileSync(journal);
  if (sha256OfBytes(bytes) !== recovery.digest) refuse('The archive recovery journal changed. Nothing restored.');
  const data = JSON.parse(bytes.toString('utf8'));
  if (data.operation !== 'Archive letters ' + recovery.plan_id || data.book_root !== 'shelf/letters')
    refuse('The journal does not describe this letter archive.');
  const allowed = recovery.roots.flatMap(root=>{
    const store = bookManifestStorePath(workspace,path.posix.basename(root),root==='shelf/letters'?'shelf':'shelf-archive');
    return [path.resolve(workspace,root)+path.sep,store+path.sep];
  });
  for (const entry of data.entries) {
    if (!allowed.some(prefix=>path.resolve(entry.path).startsWith(prefix))) refuse('Invalid archive recovery path.');
  }
  restoreBookJournal(journal);
  const empty = (dir:string):void => {
    for (const item of fs.readdirSync(dir,{withFileTypes:true})) if (item.isDirectory()) empty(path.join(dir,item.name));
    if (!fs.readdirSync(dir).length) fs.rmdirSync(dir);
  };
  for (const slug of recovery.created) {
    if (!recovery.roots.includes(archivedBookRoot(slug))) refuse('Invalid archive recovery root.');
    const folder = path.dirname(archiveRecordPath(workspace,slug));
    if (fs.existsSync(folder)) empty(folder);
  }
  fs.unlinkSync(archiveRecoveryFile(workspace));
}

function archiveLetters(workspace:string, book:ShelfBook, now:number, preflight:boolean, approved:string):Record<string,PsJsonValue> {
  const pending = archiveRecoveryFile(workspace);
  if (fs.existsSync(pending)) {
    const saved = readUtf8(pending);
    const recovery = JSON.parse(saved) as ArchiveRecovery;
    if (!recovery.roots.includes(book.bookRoot) || recovery.roots.some(root=>root!==book.bookRoot && !/^shelf\/_archive\/letters-\d{4}-\d{2}(?:-\d+)?$/.test(root)))
      refuse('Invalid interrupted archive roots.');
    const plan_id = sha256OfText(saved);
    if (preflight) return {operation:'Restore the interrupted archive from its journal, then preview letters again',
      plan_id, roots:recovery.roots, interrupted_plan:recovery.plan_id,confirmation_required:true};
    if (approved !== plan_id) refuse('Preview the interrupted archive recovery and confirm that plan.');
    return withBookLocks(workspace,recovery.roots,20,()=>{
      if (readUtf8(pending)!==saved) refuse('Recovery changed under lock.');
      rollbackArchive(workspace,recovery);
      return {status:'recovered',next:'deskpost shelf tidy letters --archive --preflight'};
    });
  }
  const plan = planArchive(workspace,book,now);
  if (preflight) return {...plan.preview,confirmation_required:true};
  if (!approved || approved !== plan.preview.plan_id) refuse('Missing approval or changed archive plan. Preview again with --preflight.');
  refuseWithoutRoom(plan.preview.shortfall);
  return withBookLocks(workspace,plan.roots,20,locks=>{
    const {addresses,months} = plan;
    const preview = {...plan.preview,...confirmArchive(workspace,book,plan)};
    if (!preview.moves.length) return {...preview,status:'nothing to archive'};
    const paths = [letterLookupFile(book), ...preview.source_maps.map(p=>pageFile(book,p))];
    const created:string[] = [];
    const targets = new Map<string,ShelfBook>();
    for (const part of preview.parts) {
      const slug = part.slug;
      const record = archiveRecordPath(workspace,slug);
      if (!fs.existsSync(record)) created.push(slug);
      const wikiPath = path.join(path.dirname(record),'wiki');
      const target = {...book,slug,bookRoot:archivedBookRoot(slug),wikiPath,notesPath:path.join(wikiPath,'notes'),title:'Letters ' + slug.slice(8)};
      targets.set(slug,target);
      paths.push(record,pageFile(target,'_book'),...part.maps.map(p=>pageFile(target,p)));
    }
    for (const row of preview.moves) paths.push(pageFile(book,row.page),pageFile(targets.get(row.slug)!,row.page));
    const operation = 'Archive letters ' + approved;
    const books = [book,...targets.values()];
    for (const b of books) {
      const store = bookManifestStorePath(workspace,b.slug,b===book?'shelf':'shelf-archive');
      paths.push(path.join(store,'dirty.json'),path.join(store,'current.json'));
    }
    // Check all existing path components, including dangling links, before journalling any prior bytes.
    for (const file of paths) {
      let current = workspace;
      for (const name of path.relative(workspace,file).split(path.sep)) {
        current = path.join(current,name);
        const entry = fs.lstatSync(current,{throwIfNoEntry:false});
        if (!entry) break;
        if (entry.isSymbolicLink()) refuse('Linked path in archive plan: ' + current);
      }
    }
    const journal = writeBookJournal({workspace,bookRoot:book.bookRoot,operation,paths}).journalPath;
    const recovery = {plan_id:approved,roots:plan.roots,journal:path.basename(journal),digest:sha256OfBytes(fs.readFileSync(journal)),created};
    if (fs.existsSync(pending)) refuse('An interrupted archive needs recovery first.');
    try {
      const mutations = books.map(b=>enterBookMutation({workspace,slug:b.slug,bookRoot:b.bookRoot,
        collection:b===book?'shelf':'shelf-archive',reason:operation,lock:locks.find(lock=>lock.bookRoot===b.bookRoot)!}));
      writeAtomicText(pending,JSON.stringify(recovery));
      for (const part of preview.parts) {
        const {slug} = part;
        const target = targets.get(slug)!;
        fs.mkdirSync(target.notesPath,{recursive:true});
        const record = archiveRecordPath(workspace,slug);
        const entry = '## ' + target.title + '\n\n- **Kind:** capture\n- **Letters:** yes\n';
        const previous = fs.existsSync(record) ? JSON.parse(readUtf8(record)) : {
          schema:1,slug,title:target.title,archived_on:new Date(now).toISOString().slice(0,10),
          reason:'Closed letter history',catalog_entry:entry,letter_archive:true};
        writeAtomicText(record,JSON.stringify({...previous,page_count:part.pages})+'\n');
        if (!fs.existsSync(pageFile(target,'_book'))) writeAtomicText(pageFile(target,'_book'),entry.slice(1));
      }
      for (const row of preview.moves) {
        const bytes = fs.readFileSync(pageFile(book,row.page));
        const dest = pageFile(targets.get(row.slug)!,row.page);
        if (sha256OfBytes(bytes) !== row.sha256) refuse('Changed source ' + row.page);
        fs.mkdirSync(path.dirname(dest),{recursive:true});
        fs.writeFileSync(dest,bytes,{flag:'wx'});
        if (sha256OfBytes(fs.readFileSync(dest)) !== row.sha256) refuse('Failed archive readback for ' + row.page);
      }
      const lookup = JSON.stringify([...addresses,...preview.moves])+'\n';
      writeAtomicText(letterLookupFile(book),lookup);
      if (readUtf8(letterLookupFile(book)) !== lookup) refuse('Letter lookup failed readback.');
      for (const row of preview.moves) fs.unlinkSync(pageFile(book,row.page));
      if (process.env['LIBRARY_LETTER_ARCHIVE_FAULT'] === 'after-removal') throw new ArchiveInterrupted('Interrupted after source removal.');
      for (const month of months) updateMonthIndex(book,month);
      const waiting = new Map([[book.slug,updateShelfNoteIndex(book).pendingCount]]);
      for (const part of preview.parts) {
        const target = getArchivedShelfBook(workspace,part.slug);
        for (const map of part.maps) if (map.startsWith('reviewed/')) updateMonthIndex(target,map.split('/')[1]!);
        waiting.set(part.slug,updateShelfNoteIndex(target).pendingCount);
        if (pageFiles(target).size !== part.pages) refuse('Archive count differs from preview.');
      }
      if (pageFiles(book).size !== preview.remaining) refuse('Active count differs from preview.');
      for (const mutation of mutations.reverse()) {
        const source = mutation.slug === book.slug ? book : getArchivedShelfBook(workspace,mutation.slug);
        const result = completeBookMutation(mutation,letterManifest(source,waiting.get(mutation.slug)!));
        if (result.status !== 'committed') refuse(result.summary);
      }
      fs.unlinkSync(pending);
      return {...preview,status:'archived'};
    } catch (error) {
      if (error instanceof ArchiveInterrupted) throw error;
      if (fs.existsSync(pending)) rollbackArchive(workspace,recovery);
      else restoreBookJournal(journal);
      throw error;
    }
  });
}

export function shelfTidyVerb(argv: string[], workspace: string, now: number = Date.now()): Record<string, PsJsonValue> {
  const parsed = parseArguments(argv, argumentTable('shelf', 'tidy'));
  const slug = (parsed.positional[0] ?? '').trim();
  const book = captureBook(workspace, slug);
  const restore = parsed.options.get('restore');
  const action = restore !== undefined ? 'restoring a tidied note' : 'tidying its notes';
  assertShelfBookOpen(workspace, slug, action);
  const daysText = (parsed.options.get('days') ?? String(DEFAULT_TIDY_DAYS)).trim();
  if (restore !== undefined && parsed.options.has('days')) refuse('--days chooses which notes tidy moves, so it means nothing with --restore.');
  if (!/^\d+$/.test(daysText)) refuse(`--days must be a whole number of days; '${daysText}' is not one.`);
  const days = Number(daysText);
  const planIdGiven = (parsed.options.get('plan-id') ?? '').trim();
  const confirmed = parsed.flags.has('user-confirmed') && planIdGiven !== '';
  if (parsed.flags.has('archive')) {
    if (slug !== 'letters' || parsed.options.has('days') || restore !== undefined)
      refuse('--archive is only for letters, without --days or --restore.');
    return archiveLetters(workspace, book, now, parsed.flags.has('preflight'), confirmed ? planIdGiven : '');
  }
  const base = { schema: 1, book: `shelf/${slug}`, shared_library_write: false } as const;

  if (restore !== undefined) {
    const plan = planRestore(book, restore.trim());
    const preview: Record<string, PsJsonValue> = {
      ...base,
      operation: 'Restore a tidied Shelf note',
      plan_id: plan.planId,
      restore: plan.row.page,
      to: plan.row.destination,
      scope: 'Moves one tidied note back to notes/, byte for byte, and regenerates the reader map and its month map. No note is closed, reopened or deleted.',
    };
    if (parsed.flags.has('preflight')) return { ...preview, confirmation_required: true };
    if (!confirmed) refuse("Nothing was moved: review the preview with --preflight, then run it with --user-confirmed --plan-id <the preview's plan_id>.");
    if (planIdGiven !== plan.planId) refuse(`The restore plan changed since its preview (it is now ${plan.planId}). Nothing was moved. Preview it again.`);
    let lock: BookLock | null = null;
    try {
      lock = enterBookLock(workspace, book.bookRoot, 20);
      const held = planRestore(book, restore.trim());
      if (held.planId !== planIdGiven) refuse(`The restore plan changed while its lock was being taken (it is now ${held.planId}). Nothing was moved. Preview it again.`);
      const manifest = runMoves({ workspace, book, lock, operation: `Restore ${held.row.page} in ${slug}`, rows: [held.row], months: [held.month] });
      return { ...preview, status: 'restored', reader_map: `${book.bookRoot}/wiki/_index.md`, manifest };
    } finally {
      exitBookLock(lock);
    }
  }

  const plan = planTidy(book, days, now);
  const routeForUnstamped =
    'A done note with no reviewed: stamp is never tidied. A triage review of it writes the stamp; for a note another seat wrote in a writer Book, that needs "other_seat" and so the reader\'s ask.';
  const preview: Record<string, PsJsonValue> = {
    ...base,
    operation: 'Tidy a capture Book',
    plan_id: plan.planId,
    days,
    rule: `done notes whose reviewed: stamp is more than ${days} day(s) old move to wiki/reviewed/<yyyy-mm>/, the month of the stamp; every seat's notes, since tidying closes and reopens nothing`,
    counts: { move: plan.moves.length, conflicts: plan.conflicts.length, done_not_yet_due: plan.notYet, done_unstamped: plan.unstamped },
    move: plan.moves.map((row) => ({ page: row.page, to: row.destination, closed_by: row.closedBy })) as PsJsonValue,
    conflicts: plan.conflicts,
    ...(plan.unstamped ? { unstamped_route: routeForUnstamped } : {}),
    restore: `deskpost shelf tidy ${slug} --restore reviewed/<yyyy-mm>/<name> moves one back.`,
  };
  if (parsed.flags.has('preflight')) return { ...preview, confirmation_required: true };
  if (!confirmed) refuse("Nothing was moved: review the preview with --preflight, then run it with --user-confirmed --plan-id <the preview's plan_id>.");
  if (planIdGiven !== plan.planId) refuse(`The tidy plan changed since its preview (it is now ${plan.planId}). Nothing was moved. Preview it again.`);
  let lock: BookLock | null = null;
  try {
    lock = enterBookLock(workspace, book.bookRoot, 20);
    // RE-PLANNED UNDER THE LOCK: a note edited, reopened or captured since the preview changes the id.
    const held = planTidy(book, days, now);
    if (held.planId !== planIdGiven) refuse(`The tidy plan changed while its lock was being taken (it is now ${held.planId}). Nothing was moved. Preview it again.`);
    if (!held.moves.length) return { ...preview, status: 'nothing to tidy', manifest: 'unchanged' };
    const months = [...new Set([...held.moves.map((row) => row.destination.split('/')[1]!), ...reviewedMonths(book)])].sort();
    const manifest = runMoves({ workspace, book, lock, operation: `Tidy ${held.moves.length} note(s) in ${slug}`, rows: held.moves, months });
    return { ...preview, status: 'tidied', reader_map: `${book.bookRoot}/wiki/_index.md`, manifest };
  } finally {
    exitBookLock(lock);
  }
}
