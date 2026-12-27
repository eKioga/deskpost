/**
 * THE LETTER BOX CLEANS ITSELF (kickoffs/s299; PLAN-letters-clean-themselves.md, signed 2026-12-26).
 *
 * Every letter write files a few old closed letters and drops a few old letter undo files, so nobody runs a cleanup.
 * A filed letter is `shelf/letters/filed/<yyyy-mm>/<name>.md`, the month taken from its own name. The folder is BESIDE
 * `wiki/`, so nothing that lists the Book's pages sees it or slows down with it, and a letter is found again by its name
 * alone: there is no list, marker or index of filed letters to keep true.
 *
 * ONE RENAME PER LETTER, bytes unchanged, so a letter is in one place or the other at every moment and a run cut off
 * anywhere needs no repair. Whatever reads both places reads `notes/` first, because a letter only ever moves that way.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { reservedPages } from './intent.ts';
import { archiveRecoveryFile } from './mutation.ts';
import { readUtf8, type ShelfBook } from './shelfbook.ts';
import { noteFrontmatter, parseShelfNote, shelfNotes, type ShelfNoteRow } from './shelfnote.ts';

const DAY_MS = 86_400_000;
const FILE_AFTER_DAYS = 7;
const LETTERS_PER_WRITE = 50;
const UNDO_AFTER_DAYS = 14;
const UNDO_FILES_PER_WRITE = 10;

/** A letter's own name, which starts with its capture date; the first group is the month it is filed under. */
const DATED_NAME = /^(\d{4}-(?:0[1-9]|1[0-2]))-(?:0[1-9]|[12]\d|3[01])-[a-z0-9][a-z0-9.-]*$/;
/** The undo files of the letters Book itself: the id holds no hyphen, so no Book with a longer name matches. */
const LETTER_UNDO_FILE = /^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})-shelf-letters-[0-9a-f]+\.json$/;
/** A letter to or from another office carries one of these. The Postbox, Kickoffs and needs-you find it by reading it. */
const OFFICE_FIELDS = ['from_library_id', 'for_library_id', 'origin_library_id', 'origin_delivery_id', 'delivery_id', 'answers_delivery_id', 'postbox_path'];

/** What finding a filed letter needs of a Book. */
type BookPlace = Pick<ShelfBook, 'bookRoot' | 'wikiPath'>;

/** Only `shelf/letters` files its notes, but the folder goes with the Book when it is renamed or archived, so any Book may hold one. */
function filedRoot(book: BookPlace): string {
  return path.join(path.dirname(book.wikiPath), 'filed');
}

/** Where the letter `notes/<name>` is, or would be, filed: its month folder and its name. Null when it never is. */
export function filedPlace(book: BookPlace, page: string): { folder: string; name: string; file: string } | null {
  const name = page.startsWith('notes/') ? page.slice('notes/'.length) : '';
  const month = DATED_NAME.exec(name)?.[1];
  if (!month) return null;
  return { folder: `${book.bookRoot}/filed/${month}`, name, file: path.join(filedRoot(book), month, `${name}.md`) };
}

export function isFiled(book: BookPlace, page: string): boolean {
  const place = filedPlace(book, page);
  return place !== null && fs.existsSync(place.file);
}

function readNote(page: string, file: string): ShelfNoteRow | undefined {
  try {
    return { ...parseShelfNote(path.basename(file), file, readUtf8(file)), page };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}

/** A filed letter by its old name, with its text. */
export function filedLetter(book: ShelfBook, page: string): ShelfNoteRow | undefined {
  const place = filedPlace(book, page);
  return place === null ? undefined : readNote(page, place.file);
}

/** One note of a capture Book by its name, with its text: from `notes/`, else filed, else `notes/` once more. */
export function findNote(book: ShelfBook, page: string): ShelfNoteRow | undefined {
  const name = /^notes\/([^/]+)$/.exec(page)?.[1];
  if (name === undefined) return undefined;
  const inNotes = (): ShelfNoteRow | undefined => {
    if (!fs.existsSync(book.notesPath)) return undefined;
    // The exact spelling, which a case-insensitive disk would not insist on.
    const file = fs.readdirSync(book.notesPath).find((entry) => /\.md$/i.test(entry) && entry.slice(0, -3) === name);
    return file === undefined ? undefined : readNote(page, path.join(book.notesPath, file));
  };
  return inNotes() ?? filedLetter(book, page) ?? inNotes();
}

/** Every filed letter's page and file, newest month first and newest name first in it. A month is listed when it is reached. */
export function* filedLetterFiles(book: BookPlace): Generator<{ page: string; file: string }, void> {
  const root = filedRoot(book);
  if (!fs.existsSync(root)) return;
  const newestFirst = (left: string, right: string): number => (left < right ? 1 : left > right ? -1 : 0);
  for (const month of fs.readdirSync(root).filter((name) => /^\d{4}-\d{2}$/.test(name)).sort(newestFirst)) {
    for (const entry of fs.readdirSync(path.join(root, month)).sort(newestFirst)) {
      if (!entry.endsWith('.md') || DATED_NAME.exec(entry.slice(0, -3))?.[1] !== month) continue;
      yield { page: `notes/${entry.slice(0, -3)}`, file: path.join(root, month, entry) };
    }
  }
}

/**
 * The filed letters last written at or after `since`. A rename keeps that time, and closing a letter was its last write,
 * so only the letters asked for are read. Two seconds of slack cover a disk that keeps coarser times than the clock.
 */
export function filedLettersSince(book: ShelfBook, since: number): ShelfNoteRow[] {
  const notes: ShelfNoteRow[] = [];
  for (const { page, file } of filedLetterFiles(book)) {
    if (Number.isFinite(since) && fs.statSync(file).mtimeMs < since - 2000) continue;
    const note = readNote(page, file);
    if (note !== undefined) notes.push(note);
  }
  return notes;
}

function mayFile(note: ShelfNoteRow, now: number): boolean {
  if (note.review !== 'done' || note.malformed.length || note.reviewed === null) return false;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(note.reviewed)) return false;
  const closed = Date.parse(note.reviewed);
  // A date that does not exist (30 February) reads back as another one, so it is no stamp.
  if (!Number.isFinite(closed) || new Date(closed).toISOString().slice(0, 19) !== note.reviewed.slice(0, 19)) return false;
  if (now - closed <= FILE_AFTER_DAYS * DAY_MS) return false;
  const fields = noteFrontmatter(note.text);
  return !OFFICE_FIELDS.some((key) => fields.has(key));
}

function fileOldLetters(workspace: string, book: ShelfBook, keep: ReadonlySet<string>, now: number): void {
  const reserved = reservedPages(workspace, book.slug);
  let filed = 0;
  for (const note of shelfNotes(book)) {
    if (filed >= LETTERS_PER_WRITE) return;
    const place = filedPlace(book, note.page);
    if (place === null || keep.has(note.page) || reserved.has(note.page) || !mayFile(note, now)) continue;
    try {
      // A rename replaces what is there, so a taken place is skipped first; the Book's lock keeps it free until the rename.
      if (fs.existsSync(place.file)) continue;
      fs.mkdirSync(path.dirname(place.file), { recursive: true });
      fs.renameSync(note.fullPath, place.file);
      filed += 1;
    } catch { /* this letter stays where it is, and the next one is tried */ }
  }
}

function dropOldUndoFiles(workspace: string, now: number): void {
  const folder = path.join(workspace, 'internal', 'shelf-journals');
  const old = fs.readdirSync(folder).filter((name) => {
    const at = LETTER_UNDO_FILE.exec(name)?.slice(1).map(Number);
    return at !== undefined && now - Date.UTC(at[0]!, at[1]! - 1, at[2]!, at[3]!, at[4]!, at[5]!) > UNDO_AFTER_DAYS * DAY_MS;
  });
  // From a random place in the list, so files that must stay never hide the ones behind them.
  const start = Math.floor(Math.random() * old.length);
  for (const name of [...old.slice(start), ...old.slice(0, start)].slice(0, UNDO_FILES_PER_WRITE)) {
    const file = path.join(folder, name);
    try {
      const journal = JSON.parse(readUtf8(file)) as Record<string, unknown>;
      if (journal['book_root'] === 'shelf/letters' && !Object.hasOwn(journal, 'undo')) fs.unlinkSync(file);
    } catch { /* one that cannot be read or removed stays */ }
  }
}

/**
 * What a capture or a close in the letters Book does besides its own work, holding the Book's lock and before it
 * rebuilds the map. `keep` names the letters that write has in hand. It never fails the write.
 */
export function tidyLetterBox(workspace: string, book: ShelfBook, keep: ReadonlySet<string>, now = Date.now()): void {
  // An interrupted archive run may need every letter and undo file where it left them.
  if (book.bookRoot !== 'shelf/letters' || fs.existsSync(archiveRecoveryFile(workspace))) return;
  for (const step of [() => fileOldLetters(workspace, book, keep, now), () => dropOldUndoFiles(workspace, now)]) {
    try { step(); } catch { /* the next letter write tries again */ }
  }
}
