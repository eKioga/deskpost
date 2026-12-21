/** Shared Discovery metadata, rebuilt on demand by a connected local Library. No server writes. */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { markerConnection, McpSession, listFolderNodes, readListedContent } from './basicmemory.ts';
import { getMarkdownHeadings, newBookManifestFromPages, type ManifestPage } from './manifest.ts';
import { saveBookManifest, removeBookManifestStore } from './manifeststore.ts';
import { enterBookLock, exitBookLock } from './locks.ts';
import { writeAtomicText } from './fsx.ts';
import { utcRoundTrip } from './journal.ts';
import type { PsJsonValue } from './psjson.ts';
import { postboxCache } from './postbox.ts';
import { readSeatIdentityView, idsOf } from './seatincarnation.ts';

export type SharedMaintainer = { library_id: string; card: string; any_seat: boolean; names: string[] };
export const SHARED_FAILURE_CLASSES = ['listing failed', 'page would not read', '_book.md would not read', "the Book's lock was held", 'invalid upkeep note', 'server error'] as const;
export class SharedReadFailure extends Error {
  readonly failureClass: typeof SHARED_FAILURE_CLASSES[number];
  constructor(failureClass: typeof SHARED_FAILURE_CLASSES[number], message: string) {
    super(message);
    this.failureClass = failureClass;
  }
}
export function sharedFailureClass(error: unknown): string {
  return error instanceof SharedReadFailure ? error.failureClass : 'server error';
}

/** Upkeep notes carry display metadata only. Reject an incomplete block rather than imply no grant. */
function upkeepGrants(text: string, slug: string, ownId: string, namesById: Map<string, string>): SharedMaintainer[] {
  const body = text.replace(/^---\r?\n[\s\S]*?\r?\n---\s*\r?\n/, '').trim();
  const blocks = body.split(/^## library /m);
  if (blocks.shift()?.trim() !== `# Upkeep grants for ${slug}` || !blocks.length) throw new SharedReadFailure('invalid upkeep note', 'Invalid upkeep note.');
  const seen = new Set<string>();
  return blocks.map(block => {
    const match = /^([^\r\n]+)\r?\n- card:[ \t]*(\S[^\r\n]*?)\s*\r?\n- seat_ids:[ \t]*([^\r\n]*?)\s*\r?\n- any_seat:[ \t]*(true|false)\s*\r?\n- names:[ \t]*(\S[^\r\n]*?)\s*\r?\n- book_record:[ \t]*(\S+)\s*\r?\n- time:[ \t]*(\S+)\s*$/.exec(block);
    if (!match) throw new SharedReadFailure('invalid upkeep note', 'Invalid upkeep note.');
    const [, rawId, card, seats, any, names, record, time] = match;
    const id = rawId!.trim();
    const seatIds = seats!.trim() ? seats!.split(',').map(value => value.trim()) : [];
    const displayNames = names!.split(',').map(value => value.trim());
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id) || seen.has(id) ||
      (any === 'true' ? seatIds.length !== 0 || names!.trim() !== 'any seat' : !seatIds.length || seatIds.some(value => !/^[0-9a-f]{32}$/.test(value))) ||
      displayNames.some(value => !value) || !record || !/^\d{4}-\d\d-\d\dT.*Z$/.test(time!) || !Number.isFinite(Date.parse(time!))) throw new SharedReadFailure('invalid upkeep note', 'Invalid upkeep note.');
    seen.add(id);
    return { library_id: id, card: card!.trim(), any_seat: any === 'true',
      names: any === 'true' ? ['any seat'] : id === ownId ? seatIds.map(value => namesById.get(value) ?? 'retired seat') : displayNames };
  });
}

const SLUG = /^[a-z0-9][a-z0-9-]*$/;
type RosterEntry = { slug: string; unavailable?: string; unavailable_class?: string; pages_withheld?: { page: string; reason: string }[]; maintained_by?: SharedMaintainer[]; maintained_unreadable?: string };
type Roster = { schema: 1; generated_utc: string; books: RosterEntry[]; upkeep_unreadable?: string };

function rosterPath(workspace: string, collection: string): string {
  return path.join(workspace, 'internal', 'book-manifests', collection, '_roster.json');
}

function enterSharedRosterLock(workspace: string) {
  // The roster is a local cache outside the exported collection. Both writers
  // use the cache's lock namespace while Book manifests keep their workspace locks.
  const cache = path.join(workspace, 'internal', 'book-manifests', '.shared-roster');
  return enterBookLock(cache, 'shared/_roster');
}

function readSharedRoster(workspace: string): Roster | null {
  try {
    const roster = JSON.parse(fs.readFileSync(rosterPath(workspace, 'shared'), 'utf8').replace(/^\uFEFF/, '')) as Roster;
    return roster?.schema === 1 && Array.isArray(roster.books) ? roster : null;
  } catch (error) {
    if (error instanceof SyntaxError || (error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

/** Record a completed creation without changing when the rest of the roster was last refreshed. */
export function recordNewSharedBook(workspace: string, slug: string): void {
  const lock = enterSharedRosterLock(workspace);
  try {
    const roster = readSharedRoster(workspace) ?? { schema: 1, generated_utc: '', books: [] };
    if (roster.books.some(entry => entry.slug === slug)) return;
    roster.books.push({ slug });
    const file = rosterPath(workspace, 'shared');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    writeAtomicText(file, JSON.stringify(roster, null, 2) + '\n');
  } finally {
    exitBookLock(lock);
  }
}

class SharedWalkStopped extends Error {}

type Node = { type: string; file_path?: string; directory_path?: string; name?: string; permalink?: string };

/** List one level and validate that every returned identifier stays directly inside the requested folder. */
export async function sharedFolder(session: McpSession, project: string, folder: string): Promise<Node[]> {
  let nodes: Node[];
  try { nodes = await listFolderNodes(session, project, folder, folder, `${folder} exceeds the listing cap.`) as Node[]; }
  catch (error) {
    if (error instanceof SharedWalkStopped) throw error;
    throw new SharedReadFailure('listing failed', (error as Error).message);
  }
  for (const node of nodes) {
    const identifier = node.type === 'directory' ? String(node.directory_path ?? '').replace(/^\//, '') : String(node.file_path ?? '');
    const relative = identifier.startsWith(`${folder}/`) ? identifier.slice(folder.length + 1) : '';
    if (!relative || relative === '.' || relative === '..' || /[\\/\x00-\x1f]/.test(relative)) {
      throw new SharedReadFailure('listing failed', `Listing '${folder}' returned an identifier outside that folder: '${identifier}'.`);
    }
  }
  return nodes;
}

export async function sharedPage(session: McpSession, project: { id: string; name: string }, file: string, permalink: string): Promise<string | null> {
  try { return await readListedContent(session, project, file, permalink); }
  catch (error) { throw new SharedReadFailure('page would not read', (error as Error).message); }
}

/** The same paged walk feeds manifests and full-text search; files retain their listed read identifiers. */
export async function* sharedPages(session: McpSession, project: string, folder: string, stop: () => boolean = () => false): AsyncGenerator<Node> {
  if (stop()) return;
  // listFolderNodes may need fifty network pages. Stop before EACH request, not only after a whole folder.
  const listing = new Proxy(session, {
    get(target, property, receiver) {
      if (property === 'callTool') return async (...args: Parameters<McpSession['callTool']>) => {
        if (stop()) throw new SharedWalkStopped();
        return target.callTool(...args);
      };
      return Reflect.get(target, property, receiver);
    },
  });
  let nodes: Node[];
  try { nodes = await sharedFolder(listing, project, folder); }
  catch (error) { if (error instanceof SharedWalkStopped) return; throw error; }
  for (const node of nodes) {
    if (stop()) return;
    if (node.type === 'directory') yield* sharedPages(session, project, String(node.directory_path).replace(/^\//, ''), stop);
    else if (String(node.file_path).endsWith('.md')) yield node;
  }
}

export async function rebuildSharedManifests(workspace: string): Promise<Record<string, PsJsonValue> | null> {
  const connection = markerConnection(workspace);
  if (!connection) return null;
  const books: Record<string, PsJsonValue>[] = [];
  const unavailable: Record<string, PsJsonValue>[] = [];
  const withheld: Record<string, PsJsonValue>[] = [];
  const session = new McpSession(connection.url, 'deskpost-shared-manifests');
  let active: Node[];
  let archive: Node[];
  let rosterBefore: Set<string>;
  try {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(connection.collection_id)) throw new Error('The Basic Memory connection records no collection UUID; run deskpost basic-memory setup again.');
    await session.initialize();
    // Establish both complete rosters before retiring anything. A connection failure preserves old shared stores.
    rosterBefore = new Set(readSharedRoster(workspace)?.books.map(entry => entry.slug));
    active = await sharedFolder(session, connection.collection_id, 'books');
    archive = await sharedFolder(session, connection.collection_id, 'archive');
  } catch (error) {
    return { status: 'not reached', reason: (error as Error).message, books, pages_withheld: withheld, books_unavailable: unavailable };
  }
  const project = { id: connection.collection_id, name: connection.collection_name || connection.collection_id };
  const grants = new Map<string, { maintained_by?: SharedMaintainer[]; maintained_unreadable?: string }>();
  const upkeepErrors: Record<string, PsJsonValue>[] = [];
  let upkeepUnreadable = '';
  try {
    const notes = await sharedFolder(session, project.id, '_deskpost/upkeep');
    const ownId = String(postboxCache(workspace).state?.['library_id'] ?? '');
    const namesById = new Map([...idsOf(readSeatIdentityView(path.join(workspace, '.claude')))].map(([name, id]) => [id, name]));
    for (const note of notes) {
      const slug = String(note.file_path ?? '').slice('_deskpost/upkeep/'.length, -3);
      if (note.type === 'directory' || !String(note.file_path).endsWith('.md') || !active.some(node => node.type === 'directory' && String(node.directory_path).replace(/^\//, '') === `books/${slug}`)) continue;
      try {
        const text = await sharedPage(session, project, String(note.file_path), String(note.permalink ?? ''));
        if (text === null) throw new SharedReadFailure('page would not read', 'The listed page could not be read (not found).');
        grants.set(slug, { maintained_by: upkeepGrants(text, slug, ownId, namesById) });
      } catch (error) {
        grants.set(slug, { maintained_unreadable: sharedFailureClass(error) });
        upkeepErrors.push({ book: `shared/${slug}`, reason: (error as Error).message });
      }
    }
  } catch (error) {
    upkeepUnreadable = sharedFailureClass(error);
    upkeepErrors.push({ reason: (error as Error).message });
  }
  for (const [folder, collection, nodes] of [['books', 'shared', active], ['archive', 'shared-archive', archive]] as const) {
    const listed = nodes.filter(node => node.type === 'directory').map(node => String(node.directory_path).split('/').pop()!).filter(slug => SLUG.test(slug) && (collection !== 'shared-archive' || slug !== 'projects'));
    const roster: RosterEntry[] = [];
    for (const slug of listed) {
      const entry: typeof roster[number] = { slug };
      if (collection === 'shared') Object.assign(entry, grants.get(slug));
      roster.push(entry);
      const root = `${collection}/${slug}`;
      let lock: ReturnType<typeof enterBookLock> | null = null;
      try {
        try { lock = enterBookLock(workspace, root); }
        catch (error) {
          const message = (error as Error).message;
          throw new SharedReadFailure(/\block\b.*\bheld\b|\bholds the lock\b/i.test(message) ? "the Book's lock was held" : 'server error', message);
        }
        const wiki = `${folder}/${slug}/wiki`;
        const pages: ManifestPage[] = [];
        const pagesWithheld: { page: string; reason: string }[] = [];
        for await (const node of sharedPages(session, project.id, wiki)) {
          const file = String(node.file_path);
          try {
            const text = await sharedPage(session, project, file, String(node.permalink ?? ''));
            if (text === null) throw new SharedReadFailure('page would not read', 'The listed page could not be read (not found).');
            pages.push({ path: file.slice(wiki.length + 1, -3), text, bytes: Buffer.from(text, 'utf8') });
          } catch (error) {
            const missing = { page: file, reason: (error as Error).message };
            pagesWithheld.push(missing);
            withheld.push({ book: root, ...missing });
          }
        }
        const book = pages.find(page => page.path === '_book');
        if (!book) throw new SharedReadFailure('_book.md would not read', `${wiki}/_book.md could not be read; Book stays in the roster, marked unavailable.`);
        const title = getMarkdownHeadings(book.text).find(heading => heading.level === 1)?.text ?? slug;
        const summary = /^## Purpose[ \t]*\r?\n([\s\S]*?)(?=^## |$(?![\s\S]))/m.exec(book.text)?.[1]?.trim() ?? '';
        const isCapture = /^\s*-\s+\*\*Kind:\*\*\s+capture\s*$/m.test(book.text);
        const manifest = newBookManifestFromPages({ slug, title, summary, isCapture, pages, capturePageCount: pages.filter(page => page.path.startsWith('notes/')).length, linkPrefix: `${folder}/${slug}/wiki/` });
        saveBookManifest({ workspace, slug, collection, manifest, reason: 'deskpost collection rebuild' });
        if (pagesWithheld.length) entry.pages_withheld = pagesWithheld;
        books.push({ book_root: root, status: 'committed', pages: pages.length });
      } catch (error) {
        entry.unavailable = (error as Error).message;
        entry.unavailable_class = sharedFailureClass(error);
        unavailable.push({ book: root, reason: entry.unavailable });
      }
      finally { exitBookLock(lock); }
    }
    const store = path.join(workspace, 'internal', 'book-manifests', collection);
    fs.mkdirSync(store, { recursive: true });
    for (const entry of fs.readdirSync(store, { withFileTypes: true })) {
      if (!entry.isDirectory() || !SLUG.test(entry.name) || listed.includes(entry.name)) continue;
      const lock = enterBookLock(workspace, `${collection}/${entry.name}`);
      try { removeBookManifestStore(workspace, entry.name, collection); } finally { exitBookLock(lock); }
    }
    const rosterLock = collection === 'shared' ? enterSharedRosterLock(workspace) : null;
    try {
      if (collection === 'shared') {
        // A creation may have finished after the server listing used by this rebuild.
        for (const entry of readSharedRoster(workspace)?.books ?? []) {
          if (!rosterBefore.has(entry.slug) && !listed.includes(entry.slug)) roster.push(entry);
        }
      }
      writeAtomicText(rosterPath(workspace, collection), JSON.stringify({ schema: 1, generated_utc: utcRoundTrip(), books: roster, ...(collection === 'shared' && upkeepUnreadable ? { upkeep_unreadable: upkeepUnreadable } : {}) }, null, 2) + '\n');
    } finally {
      exitBookLock(rosterLock);
    }
  }
  return { status: 'rebuilt', books, committed: books.length, pages: books.reduce((sum, book) => sum + Number(book['pages']), 0), books_unavailable: unavailable, pages_withheld: withheld, ...(upkeepErrors.length ? { upkeep_unreadable: upkeepErrors } : {}) };
}
