/**
 * The Desk boundary's PreToolUse guards: `library hook shelf-read`, `library hook shell-shelf-read`
 * (S31) and `library hook basic-memory-read` (S32) -- S20, PLAN-public-release.md; the plugin manifests
 * cannot point at the binary until these exist. The Basic Memory guard is its own section below, and
 * `Guard-BasicMemoryRead.ps1` is its oracle. `library hook settings-integrity` (S36) is the ConfigChange
 * guard, `Guard-SettingsIntegrity.ps1`, and the one that FAILS OPEN; `library hook desk-context` (S36,
 * `deskcontext.ts`) is the UserPromptSubmit context hook, which orients and never denies.
 *
 * The PowerShell originals are `.claude/hooks/Guard-ShelfBookRead.ps1` and `Guard-ShellShelfRead.ps1`,
 * with `HookContext.ps1`, `ShelfBoundary.ps1` and the registry half of `tools/WorkspaceRegistry.ps1`
 * beneath them. The `guards` rows of the acceptance matrix hold this file to their answers, and the
 * three rules that carry the weight are theirs:
 *
 *   A PAYLOAD IN, A DECISION OUT, AND EVERY FAILURE IS A DENIAL. A guard that throws exits non-zero with
 *   nothing on stdout, and Claude Code proceeds past exactly that. So every path out of `runGuard`'s
 *   catch writes a deny, and nothing here returns a permissive default for state it could not read.
 *
 *   THE DESK IS CONSULTED LAST. Only a call that names a Shelf Book reads a seat's Desk, so a session
 *   with no seat can still write `docs/x.md`: the guard does not fail closed on state that path never
 *   needed.
 *
 *   `outside` IS ALLOWED AND `invalid` IS REFUSED. A path form this file cannot place -- `//?/`, UNC, a
 *   device path -- is not a path outside the workspace, and four such spellings walked past the
 *   PowerShell guard on 2026-09-07 while both answers were one.
 *
 * WHAT IS NOT THE ORACLE'S, STATED. The Notebook half judges a write the way THIS kernel's writers do
 * (ADR-0029): see `notebookWriteDenial`. The workspace comes from `resolveWorkspace`, which since S36
 * carries the oracle's anchor (the program root, admitted only on a marker the registry does not
 * contradict) and its selection-conflict refusals, so a contradictory selection fails closed here as it
 * does in the PowerShell guard.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseArguments } from './argv.ts';
import { tableFor } from './verbs.ts';
import { writeAtomicText } from './fsx.ts';
import { splitBookRoot } from './desk.ts';
import { deskFileEntries, deskFileName, deskStateDirectory, resolveSeatName } from './seatdesk.ts';
import { legacyRefusal, migratingRefusal, readNotebookLayout } from './notebooklayout.ts';
import {
  HOST_FLAVOR,
  markerMissingReason,
  posixFullPath,
  readRegistry,
  resolveWorkspace,
  resolveWorkspaceForPath,
  rootFormName,
  toLocalFullPath,
  type PathFlavor,
} from './workspace.ts';
import { claudeHookShapeFaults, hookRegistrationProblems, isObject } from './hookregistry.ts';
import { programRoot, releaseTuple } from './programroot.ts';
import { runDeskContextVerb } from './deskcontext.ts';
import { runCompactClearVerb } from './hookclear.ts';
import { runSearchHitVerb } from './hooksearchhit.ts';
import { runSeatStartVerb } from './hookseatstart.ts';
import { DEFAULT_READER_PREFIX, isReaderPrefix, readerPrefixFault } from './readerprefix.ts';
import { identityRowsOfRegistry } from './seatincarnation.ts';
import { readRegistryRows, registryFilePath } from './seatregistry.ts';
import { BOOK_ROOT_ACCEPT_PATTERN, BOOK_ROOT_PATTERN, BOOK_SLUG_PATTERN } from './places.ts';

const EVENT = 'PreToolUse';
// The Book-root grammar is `places.ts`'s (PLAN-basic-memory.md step 1): a Desk holding a `shared/` connection
// Book must read as a Desk here too, or every guard would deny the whole of it as malformed.
export { BOOK_ROOT_ACCEPT_PATTERN };

class GuardExit {}

export interface GuardOptions {
  workspace?: string | undefined;
  seat?: string | undefined;
  stateDirectory?: string | undefined;
  /** The reader's callable prefix, which the registration supplies (S38); `readerprefix.ts` says why. */
  readerToolPrefix?: string | undefined;
}

/** The tool a closed Book's denial sends the session to, under the prefix its registration named. */
function readerTool(options: { readerToolPrefix?: string | undefined }): string {
  return `${options.readerToolPrefix || DEFAULT_READER_PREFIX}read_open_book_page`;
}

/** The same for a closed Project Hub. */
function projectReaderTool(options: { readerToolPrefix?: string | undefined }): string {
  return `${options.readerToolPrefix || DEFAULT_READER_PREFIX}read_open_project_page`;
}

// --- output ---------------------------------------------------------------------------------------

function denyDocument(reason: string): string {
  return JSON.stringify({ hookSpecificOutput: { hookEventName: EVENT, permissionDecision: 'deny', permissionDecisionReason: reason } });
}

// --- the payload ----------------------------------------------------------------------------------

/**
 * One field of a payload object, or undefined. CASE-INSENSITIVE, because the oracle's payload is a
 * `ConvertFrom-Json` object and PowerShell's property names are: `Tool_Name` reads as `tool_name` there,
 * and a guard that answered differently for the same bytes would be two boundaries.
 */
export function field(object: unknown, name: string): unknown {
  if (object === null || typeof object !== 'object' || Array.isArray(object)) return undefined;
  const record = object as Record<string, unknown>;
  if (Object.prototype.hasOwnProperty.call(record, name)) return record[name];
  const lower = name.toLowerCase();
  for (const key of Object.keys(record)) if (key.toLowerCase() === lower) return record[key];
  return undefined;
}

export function asText(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (Array.isArray(value)) return value.map((item) => asText(item)).join(' ');
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

/** `Get-HookCommandText`: the text of a shell command, whatever shape the client wrapped it in. */
export function hookCommandText(toolInput: unknown): string {
  if (toolInput === undefined || toolInput === null) return '';
  for (const name of ['command', 'commands']) {
    const value = field(toolInput, name);
    if (value === undefined || value === null) continue;
    return asText(value);
  }
  const action = field(toolInput, 'action');
  if (action !== undefined && action !== null) {
    const nested = field(action, 'command');
    if (nested !== undefined && nested !== null) return asText(nested);
  }
  // THE FALLBACK SCANS THE SERIALISED INPUT, which is the safe direction for a guard: a Shelf path
  // anywhere in a shell tool's arguments is worth denying, whatever field it arrived in.
  try {
    return JSON.stringify(toolInput);
  } catch {
    return '';
  }
}

// --- where a path sits (ShelfBoundary.ps1) ----------------------------------------------------------

/** `[IO.Path]::IsPathRooted` under .NET Framework: a leading separator, or a drive letter and colon. */
export function dotnetIsPathRooted(value: string): boolean {
  return /^[\\/]/.test(value) || (value.length >= 2 && value[1] === ':');
}

/** Rooted by this platform's rule: .NET's on Windows, and on POSIX a leading separator -- a backslash is one to a guard (S42). */
function isRootedForm(value: string, flavor: PathFlavor = HOST_FLAVOR): boolean {
  return flavor === 'win32' ? dotnetIsPathRooted(value) : /^[\\/]/.test(value);
}

/**
 * `[IO.Path]::GetFullPath` for a drive-rooted Windows path, or null where it throws.
 *
 * MEASURED ON POWERSHELL 5.1, NOT RECALLED (S31). It throws on `* ? < > " |`, on a control character
 * and on a colon past the drive; it strips TRAILING DOTS from each segment (`holding.` is `holding`,
 * which is also what Windows opens) but keeps trailing spaces and keeps an all-dots segment such as
 * `...`; and it collapses repeated separators and resolves `.` and `..`. `path.win32.resolve` does the
 * last of those and none of the others, so a guard built on it alone would read `shelf/holding./x` as
 * no Book at all while the file system opened the closed one.
 */
export function dotnetFullPath(candidate: string): string | null {
  if (/[*?<>"|\u0000-\u001f]/.test(candidate)) return null;
  if (candidate.indexOf(':', 2) >= 0) return null;
  const resolved = path.win32.resolve(candidate);
  const match = /^([A-Za-z]:)(\\.*)?$/.exec(resolved);
  if (!match) return resolved;
  const rest = (match[2] ?? '\\')
    .split('\\')
    .map((segment) => (/^\.+$/.test(segment) ? segment : segment.replace(/\.+$/, '')))
    .join('\\');
  return match[1] + rest;
}

/** `Join-Path`: one separator between the two, and no normalisation, which GetFullPath does after. */
function joinPath(left: string, right: string): string {
  return left.replace(/[\\/]+$/, '') + '\\' + right.replace(/^[\\/]+/, '');
}

export interface Placement {
  kind: 'inside' | 'outside' | 'invalid';
  relative: string | null;
  reason: string | null;
}

/**
 * The POSIX tri-state (S42, the reader's ruling), which no PowerShell oracle has: kernel self-test
 * section 19 is its judge. A backslash is a separator here as everywhere in the guards, which errs toward
 * placing a path in the workspace; a leading `//` and a NUL cannot be placed; `..` is resolved before the
 * prefix test, and the test is case-insensitive, as Windows' is, so a case-sensitive file system's
 * `SHELF/` is judged as `shelf/`. CONCEDED: a symbolic link is not followed, as a junction is not on
 * Windows; a link inside the workspace that points into a closed Book is judged by where it sits.
 */
function posixWorkspaceRelative(target: string, workspace: string): Placement {
  const text = target.replace(/\\/g, '/');
  if (text.startsWith('//')) {
    return {
      kind: 'invalid',
      relative: null,
      reason: `the path form is not ${rootFormName('posix')}, so where it points cannot be established`,
    };
  }
  const root = posixFullPath(workspace) ?? workspace;
  const full = posixFullPath(text.startsWith('/') ? text : root.replace(/\/+$/, '') + '/' + text);
  if (full === null) return { kind: 'invalid', relative: null, reason: 'the path could not be normalised' };
  if (full.toLowerCase() === root.toLowerCase()) return { kind: 'inside', relative: '', reason: null };
  const prefix = root.endsWith('/') ? root : root + '/';
  if (!full.toLowerCase().startsWith(prefix.toLowerCase())) return { kind: 'outside', relative: null, reason: null };
  return { kind: 'inside', relative: full.substring(prefix.length), reason: null };
}

/** `ConvertTo-WorkspaceRelative`: the tri-state, with a forward-slash relative for `inside`. */
export function workspaceRelative(target: string, workspace: string, flavor: PathFlavor = HOST_FLAVOR): Placement {
  if (!target || !target.trim()) return { kind: 'invalid', relative: null, reason: 'the path is empty' };
  if (flavor === 'posix') return posixWorkspaceRelative(target, workspace);
  let candidate = target;
  if (dotnetIsPathRooted(candidate)) {
    // THE WHOLE ALLOWLIST: a drive-rooted local path. `\\?\`, `//?/`, `\\.\`, `\\host\share`, a bare
    // `\x` and `/d/x` all fail it, UNC included, because `\\localhost\D$\` is a UNC path.
    if (!/^[A-Za-z]:[\\/]/.test(candidate)) {
      return {
        kind: 'invalid',
        relative: null,
        reason: 'the path form is not a drive-rooted local path, so where it points cannot be established',
      };
    }
  } else {
    candidate = joinPath(workspace, candidate);
  }
  const normalised = dotnetFullPath(candidate);
  if (normalised === null) return { kind: 'invalid', relative: null, reason: 'the path could not be normalised' };
  const full = normalised.replace(/\\+$/, '');
  if (!/^[A-Za-z]:[\\/]/.test(full)) {
    return { kind: 'invalid', relative: null, reason: 'the normalised path left the drive-rooted form it was accepted as' };
  }
  const root = (dotnetFullPath(workspace) ?? workspace).replace(/\\+$/, '');
  if (full.toLowerCase() === root.toLowerCase()) return { kind: 'inside', relative: '', reason: null };
  if (!full.toLowerCase().startsWith(root.toLowerCase() + '\\')) return { kind: 'outside', relative: null, reason: null };
  return { kind: 'inside', relative: full.substring(root.length + 1).replace(/\\/g, '/'), reason: null };
}

/** `Get-ShelfRootForPath`: the Shelf root a workspace-relative path names, archived form first. */
export function shelfRootForPath(relative: string): string | null {
  let match = /^shelf\/_archive\/([a-z0-9][a-z0-9-]*)(?:\/|$)/i.exec(relative);
  if (match) return `shelf/_archive/${match[1]!.toLowerCase()}`;
  match = /^shelf\/([a-z0-9][a-z0-9-]*)(?:\/|$)/i.exec(relative);
  if (match) return `shelf/${match[1]!.toLowerCase()}`;
  return null;
}

/** `Get-ShelfOpenCommand`: the two shelves take different flags. */
export function shelfOpenCommand(root: string): string {
  const parts = splitBookRoot(root);
  if (parts.shelf === 'archive') {
    return `deskpost desk open book ${parts.slug} --location shelf --shelf archive`;
  }
  return `deskpost desk open book ${parts.slug} --location shelf`;
}

function isShelfBrowseSurface(relative: string): boolean {
  return /^shelf\/_catalog\.md$/i.test(relative);
}

function trimStartDotsAndSlashes(value: string): string {
  return value.replace(/^[./]+/, '');
}

/** `Get-ShelfPatternTarget`: the closed root a pattern reaches, `*` for a span, or null. */
export function shelfPatternTarget(pattern: string, openRoots: string[]): string | null {
  if (!pattern || !pattern.trim()) return null;
  const normalised = trimStartDotsAndSlashes(pattern.replace(/\\/g, '/'));
  if (!/^shelf\//i.test(normalised)) return null;
  const root = shelfRootForPath(normalised) ?? shelfRootForPath(normalised.replace(/[.,;:)]+$/, ''));
  if (root) return openRoots.includes(root) ? null : root;
  return '*';
}

// --- Codex's apply_patch -----------------------------------------------------------------------------

const APPLY_PATCH_PATH_DIRECTIVES = ['Add File:', 'Update File:', 'Delete File:', 'Move to:'];
const APPLY_PATCH_BARE_DIRECTIVES = ['Begin Patch', 'End Patch', 'End of File'];

/**
 * `Get-ApplyPatchPaths`: every path a patch names, THROWING on a directive it was not taught. An
 * allowlist, because a parser that skips what it does not recognise fails open, silently.
 */
export function applyPatchPaths(patchText: string): string[] {
  if (!patchText || !patchText.trim()) throw new Error('apply_patch carried no patch document.');
  const paths: string[] = [];
  let sawBegin = false;
  for (const line of patchText.split(/\r?\n/)) {
    if (!line.startsWith('*** ')) continue;
    const body = line.substring(4).trim();
    if (APPLY_PATCH_BARE_DIRECTIVES.includes(body)) {
      if (body === 'Begin Patch') sawBegin = true;
      continue;
    }
    const directive = APPLY_PATCH_PATH_DIRECTIVES.find((candidate) => body.startsWith(candidate));
    if (directive === undefined) {
      throw new Error(
        `apply_patch used the directive '${line}', which this guard has not been taught. ` +
          'Refusing rather than guessing which file it names.',
      );
    }
    const named = body.substring(directive.length).trim();
    if (!named) throw new Error(`apply_patch names a '${directive}' directive with no path.`);
    paths.push(named);
  }
  if (!sawBegin) throw new Error('apply_patch carried no "*** Begin Patch" envelope, so its file list cannot be trusted.');
  return paths;
}

// --- the Desk ------------------------------------------------------------------------------------

/** `ConvertTo-BookRoot`: a bare slug is the pre-symmetry spelling of a SHARED Book. */
export function convertToBookRoot(entry: string): string {
  if (BOOK_ROOT_PATTERN.test(entry)) return entry;
  if (BOOK_SLUG_PATTERN.test(entry)) return `books/${entry}`;
  throw new Error('Virtual Desk open-book state is malformed.');
}

/** `Get-OpenShelfRoots`: the Shelf ROOTS open at one seat, never slugs -- an archived twin is another Book. */
export function openShelfRoots(deskDirectory: string): string[] {
  const file = path.join(deskDirectory, deskFileName('books'));
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) throw new Error('Virtual Desk configuration is missing .open-books.');
  const items = deskFileEntries(file);
  for (const item of items) if (!BOOK_ROOT_ACCEPT_PATTERN.test(item)) throw new Error('Virtual Desk open-book state is malformed.');
  return items
    .map((item) => splitBookRoot(convertToBookRoot(item)))
    .filter((parts) => parts.collection === 'shelf')
    .map((parts) => parts.root);
}

/** `Get-DeskStateDirectory`: one seat's Desk directory, or the seat resolver's own refusal. */
function seatDeskDirectory(stateDirectory: string, seat: string | undefined): string {
  const resolved = resolveSeatName({ seat, stateDirectory });
  if (resolved.status !== 'named') throw new Error(resolved.message);
  return deskStateDirectory(stateDirectory, resolved.seat!);
}

// --- the Local collection (S70) ----------------------------------------------------------------------

/**
 * THE LOCAL COLLECTION IS BEHIND THE DESK TOO (S70 row 1). Since 1.2.3 a local Library's `collection/` holds Books
 * and Project Hubs on this disk, and the guards judged only `shelf/`, so a Read of a closed Hub page went round the
 * central rule. A path inside one of the four roots below is judged against this seat's Desk, spelled as the Desk
 * spells it; the containers above them span roots and are judged as a span; anything else under `collection/` -- the
 * catalog READMEs, `.library/`, `imports.md` -- is a browse surface and passes, as `shelf/_catalog.md` does.
 *
 *   collection/books/<slug>/...              books/<slug>
 *   collection/archive/<slug>/...            archive/<slug>          (`projects` is not a Book: see the next)
 *   collection/projects/<slug>/...           projects/<slug>
 *   collection/archive/projects/<slug>/...   archive/projects/<slug>
 *
 * NOT THE ORACLE'S: the PowerShell guards judge only `shelf/`, and no acceptance-matrix row puts a `collection/`
 * path to both arms. Self-test section 69 is this rule's judge.
 */
export type CollectionPlacement = { kind: 'none' } | { kind: 'span' } | { kind: 'root'; root: string; desk: 'books' | 'projects' };

const COLLECTION_CONTAINERS = ['collection', 'collection/books', 'collection/projects', 'collection/archive', 'collection/archive/projects'];

/** Windows ignores trailing dots and spaces in a component. Dot navigation remains distinct from a slug. */
function collectionPath(text: string): string {
  return text.replace(/\\/g, '/').split('/').map((part) => part === '.' || part === '..' ? part : part.replace(/[. ]+$/, '')).join('/');
}

export function collectionRootForPath(relative: string): CollectionPlacement {
  const text = collectionPath(relative).replace(/\/+$/, '');
  if (!/^collection(?:\/|$)/i.test(text)) return { kind: 'none' };
  let match = /^collection\/archive\/projects\/([a-z0-9][a-z0-9-]*)(?:\/|$)/i.exec(text);
  if (match) return { kind: 'root', root: `archive/projects/${match[1]!.toLowerCase()}`, desk: 'projects' };
  match = /^collection\/projects\/([a-z0-9][a-z0-9-]*)(?:\/|$)/i.exec(text);
  if (match) return { kind: 'root', root: `projects/${match[1]!.toLowerCase()}`, desk: 'projects' };
  match = /^collection\/archive\/([a-z0-9][a-z0-9-]*)(?:\/|$)/i.exec(text);
  if (match && match[1]!.toLowerCase() !== 'projects') return { kind: 'root', root: `archive/${match[1]!.toLowerCase()}`, desk: 'books' };
  match = /^collection\/books\/([a-z0-9][a-z0-9-]*)(?:\/|$)/i.exec(text);
  if (match) return { kind: 'root', root: `books/${match[1]!.toLowerCase()}`, desk: 'books' };
  if (COLLECTION_CONTAINERS.includes(text.toLowerCase())) return { kind: 'span' };
  return { kind: 'none' };
}

/** A pattern's reach into the collection: a root it names, `span` when a wildcard stands where a root would, or none. */
export function collectionPatternPlacement(pattern: string): CollectionPlacement | { kind: 'roots'; roots: string[] } {
  const normalised = trimStartDotsAndSlashes(collectionPath(pattern));
  const brace = /^(collection\/(?:books|projects))\/\{([a-z0-9][a-z0-9-]*(?:,[a-z0-9][a-z0-9-]*)+)\}(?:\/[^{}]*)?$/i.exec(normalised);
  if (brace && !normalised.split('/').includes('..')) return { kind: 'roots', roots: brace[2]!.toLowerCase().split(',').map(slug => `${brace[1]!.slice('collection/'.length).toLowerCase()}/${slug}`) };
  const placed = collectionRootForPath(normalised);
  if (placed.kind === 'root') return placed;
  if (/^collection(?:\/|$)/i.test(normalised) && /[*?[{]/.test(normalised)) return { kind: 'span' };
  return placed;
}

/** This seat's open collection roots: its `books/` and `archive/` Books and its Project Hubs, as the Desk spells them. */
export function openCollectionRoots(deskDirectory: string): string[] {
  const booksFile = path.join(deskDirectory, deskFileName('books'));
  if (!fs.existsSync(booksFile) || !fs.statSync(booksFile).isFile()) throw new Error('Virtual Desk configuration is missing .open-books.');
  const roots: string[] = [];
  for (const item of deskFileEntries(booksFile)) {
    if (!BOOK_ROOT_ACCEPT_PATTERN.test(item)) throw new Error('Virtual Desk open-book state is malformed.');
    const parts = splitBookRoot(convertToBookRoot(item));
    if (parts.form === 'books') roots.push(parts.root);
  }
  // A Desk with no Project file has no Hub open: read as empty, and never written from a guard.
  const projectsFile = path.join(deskDirectory, deskFileName('projects'));
  if (fs.existsSync(projectsFile) && fs.statSync(projectsFile).isFile()) {
    for (const item of deskFileEntries(projectsFile)) {
      if (!/^(projects|archive\/projects)\/[a-z0-9][a-z0-9-]*$/.test(item)) throw new Error('Virtual Desk open-project state is malformed.');
      roots.push(item);
    }
  }
  return roots;
}

function collectionOpenCommand(root: string): string {
  const archived = root.startsWith('archive/');
  const slug = root.substring(root.lastIndexOf('/') + 1);
  if (root.includes('projects/')) return `deskpost desk open project ${slug}${archived ? ' --shelf archive' : ''}`;
  return `deskpost desk open book ${slug} --location collection${archived ? ' --shelf archive' : ''}`;
}

const COLLECTION_SPAN_DENIAL =
  'spans collection Books or Project Hubs, some of which may be closed. Narrow it to one open root, or open the one you need ' +
  'with deskpost desk open book <slug> --location collection, or deskpost desk open project <slug>. ' +
  'To see what the collection holds, run deskpost browse; text meant for a file goes through the file tool.';

function closedCollectionDenial(root: string, openRoots: string[], options: { readerToolPrefix?: string | undefined; workspace: string }): string | null {
  if (openRoots.includes(root)) return null;
  const archived = root.startsWith('archive/');
  const slug = root.substring(root.lastIndexOf('/') + 1);
  const project = root.includes('projects/');
  const kind = project ? (archived ? 'Archived Project Hub' : 'Project Hub') : archived ? 'Archived collection Book' : 'Collection Book';
  if (!fs.existsSync(path.join(options.workspace, 'collection', root)) || !fs.statSync(path.join(options.workspace, 'collection', root)).isDirectory())
    return `No ${project ? 'Project Hub' : 'collection Book'} named '${slug}' is in this Library; deskpost browse lists what it holds.`;
  const tool = project ? projectReaderTool(options) : readerTool(options);
  return `${kind} '${slug}' is closed. Open it with ${collectionOpenCommand(root)}, then read its pages with ${tool}.`;
}

function closedBookDenial(root: string, openRoots: string[], tool: string, workspace: string): string | null {
  if (openRoots.includes(root)) return null;
  const parts = splitBookRoot(root);
  const kind = parts.shelf === 'archive' ? 'Archived Shelf Book' : 'Shelf Book';
  const folder = path.join(workspace, parts.root);
  if (!fs.existsSync(folder) || !fs.statSync(folder).isDirectory())
    return `No Shelf Book named '${parts.slug}' is in this Library; deskpost browse lists what it holds.`;
  return `${kind} '${parts.slug}' is closed. Open it with ${shelfOpenCommand(root)}, then read its pages with ${tool}.`;
}

// --- another workspace (WorkspaceRegistry.ps1) -------------------------------------------------------

const WORKSPACE_GUARDED_SURFACES = ['shelf', 'notebook'];

/** `Get-CrossWorkspaceDenial`: a path into a DIFFERENT registered workspace, whose Shelf is closed here. */
export function crossWorkspaceDenial(target: string, hookWorkspace: string): string | null {
  if (!target || !target.trim()) return null;
  if (!isRootedForm(target)) return null;
  const registry = readRegistry();
  if (registry.length === 0) return null;
  const placed = resolveWorkspaceForPath(target, hookWorkspace, registry);
  // A workspace this machine can no longer characterise refuses EVERY path into it, surface or not.
  if (placed.kind === 'marker-missing') return markerMissingReason(placed.workspace!);
  if (placed.kind !== 'registered') return null;
  const full = toLocalFullPath(target)!;
  const relative = full.substring(placed.workspace!.length).replace(/^[\\/]+/, '').replace(/\\/g, '/');
  const surface = (relative.split('/')[0] ?? '').toLowerCase();
  if (!WORKSPACE_GUARDED_SURFACES.includes(surface)) return null;
  return (
    `${relative} is in the Library workspace at ${placed.workspace}, which is not this workspace. ` +
    'Nothing is open there: a Desk belongs to a seat in a session, and this session holds no seat in that ' +
    'workspace, so its Shelf and Notebook are closed here whatever their own Desk says. Open a seat in that ' +
    'workspace and read the page there.'
  );
}

// --- writing into notebook/ ------------------------------------------------------------------------

const NOTEBOOK_WRITE_OPERATION = 'Writing into notebook/';

/**
 * A direct write into `notebook/`, judged the way THIS KERNEL'S writers judge one (ADR-0029), which is
 * the oracle's own principle: "a guard that permitted what the helpers refuse would teach the reader a
 * rule the rest of the system does not have." So it is the oracle's rule only where the two layouts
 * agree -- a session with no seat is refused, in the same words -- and the kernel's everywhere else:
 *
 *   seat-owned   a write under `notebook/<this seat>/` is allowed; another seat's root, or a file
 *                directly under `notebook/`, is refused, because under ADR-0029 a topic belongs to the
 *                seat whose Notebook holds it and nothing else is a Notebook page.
 *   legacy       refused, naming `library migrate`: this kernel writes only a seat's own Notebook (the
 *                reader's ruling, S18), and the PowerShell guard keeps judging the shared layout.
 *   migrating    refused, naming `--resume` and `--rollback`: a half-moved Notebook answers wrongly.
 *   fresh        refused until the layout is active. A direct write into `notebook/<seat>/` would put a
 *                folder under `notebook/` with no layout record, which `legacyNotebookMaterial` reads as
 *                a shared-tree topic -- the write would turn a fresh workspace legacy. Any kernel
 *                Notebook write activates it; `library notebook render` is the one that writes nothing
 *                else.
 */
/**
 * `internal/` IS DESKPOST'S OWN (kickoffs/s168 row 2; the s167 second reader's finding 2). Journals, undo records,
 * locks and manifests are written by Deskpost's commands with Node, never through a tool, and undo trusts what a
 * journal says about its writer only because no seat's file tools can change it. So a `Write`, `Edit` or `apply_patch`
 * under the workspace's `internal/` is denied for every seat, seated or not.
 */
export function internalWriteDenial(options: { target: string; workspace: string; toolName: string }): string | null {
  if (!['Write', 'Edit', 'apply_patch'].includes(options.toolName)) return null;
  const placed = workspaceRelative(options.target, options.workspace);
  if (placed.kind !== 'inside') return null;
  const relative = (placed.relative ?? '').replace(/\\/g, '/');
  if (!/^internal(?:\/|$)/i.test(relative)) return null;
  return (
    `'${relative}' is under internal/, where Deskpost keeps its own records (journals, undo records, locks, manifests), ` +
    "written only by Deskpost's commands: a change made with a file tool could name another writer or steer an undo. " +
    'Run the deskpost command that writes this record instead.'
  );
}

/** Agent file writes cannot enable computer use; Eric uses his own terminal (c100). */
export function computerUseSettingDenial(options: { target: string; workspace: string; toolName: string }): string | null {
  if (!['Write', 'Edit', 'apply_patch'].includes(options.toolName)) return null;
  const placed = workspaceRelative(options.target, options.workspace);
  if (placed.kind !== 'inside' || !/^\.claude\/(?:.*\/)?computer-use\.json$/i.test((placed.relative ?? '').replace(/\\/g, '/'))) return null;
  return "Only Eric turns computer use on, in his own terminal: deskpost seat settings <seat> --computer-use on. A seat may turn it off (off or unset).";
}

export function notebookWriteDenial(options: {
  target: string;
  workspace: string;
  toolName: string;
  seat: string | undefined;
  stateDirectory: string;
}): string | null {
  if (!['Write', 'Edit', 'apply_patch'].includes(options.toolName)) return null;
  const placed = workspaceRelative(options.target, options.workspace);
  if (placed.kind !== 'inside') return null;
  const relative = placed.relative ?? '';
  if (!relative) return null;
  if (!/^notebook\//i.test(relative)) return null;

  const resolved = resolveSeatName({ seat: options.seat, stateDirectory: options.stateDirectory });
  if (resolved.status !== 'named') {
    return (
      'Writing into notebook/ needs a seat, and this session has none, so it would leave material in a ' +
      "seat's namespace with no claim, no ownership record and no rendered index. " + resolved.message
    );
  }
  const seat = resolved.seat!;
  const layout = readNotebookLayout(options.workspace);
  if (layout.state === 'migrating') return migratingRefusal(NOTEBOOK_WRITE_OPERATION);
  if (layout.state === 'legacy') return legacyRefusal(NOTEBOOK_WRITE_OPERATION, layout);
  if (layout.state === 'fresh') {
    return (
      `${NOTEBOOK_WRITE_OPERATION} refused: this workspace's seat-owned Notebook is not active yet (ADR-0029), and a file ` +
      `written straight into notebook/${seat}/ would make it read as the shared layout instead. Run ` +
      `'library notebook render --seat ${seat}' once to activate it, then write the page again.`
    );
  }
  const owner = relative.split('/')[1] ?? '';
  if (relative.split('/').length < 3) {
    return (
      `${NOTEBOOK_WRITE_OPERATION} refused: '${relative}' is directly under notebook/, and under ADR-0029 every Notebook page ` +
      `lives under a seat's own root. This session's is notebook/${seat}/.`
    );
  }
  if (owner.toLowerCase() !== seat) {
    const identities = identityRowsOfRegistry(readRegistryRows(registryFilePath(options.stateDirectory)));
    let ownership = `seat '${owner}''s Notebook`;
    if (!identities.some((row) => row.seat === owner)) {
      const former = identities.flatMap((row) => row.names.filter((span) => span.name === owner && span.to_utc !== null).map((span) => ({ seat: row.seat, until: span.to_utc })))[0];
      ownership = "no current seat's Notebook (" + (former
        ? `it was seat '${former.seat}''s name until ${former.until}: move what you keep into notebook/${former.seat}/ from that seat, then remove the folder`
        : 'no seat in this Library has had that name: move what you keep to its seat or to a Hub page, then remove the folder') + ')';
    }

    return (
      `${NOTEBOOK_WRITE_OPERATION} refused: '${relative}' is under notebook/${owner}/, which is ${ownership}, ` +
      `and this session is at seat '${seat}'. A topic belongs to the seat whose Notebook holds it (ADR-0029); write under ` +
      `notebook/${seat}/ instead.`
    );
  }
  return null;
}

// --- the two guards ----------------------------------------------------------------------------------

interface GuardContext {
  workspace: string;
  stateDirectory: string;
  seat: string | undefined;
  call: unknown;
  readerTool: string;
  readerToolPrefix: string | undefined;
}

function guardContext(options: GuardOptions, stdinText: string, deny: (reason: string) => never): GuardContext {
  let selected = options.workspace ?? '';
  if (!selected && options.stateDirectory) selected = path.dirname(options.stateDirectory);
  const resolved = resolveWorkspace({ explicit: selected });
  if (resolved.kind === 'conflict') deny(`Virtual Desk failed closed: ${resolved.reason ?? ''}`);
  const workspace = resolved.workspace ?? '';
  const stateDirectory = options.stateDirectory ?? (workspace ? path.join(workspace, '.claude') : '');
  const raw = stdinText.replace(/^﻿/, '');
  const call = raw.trim() ? (JSON.parse(raw) as unknown) : null;
  return { workspace, stateDirectory, seat: options.seat, call, readerTool: readerTool(options), readerToolPrefix: options.readerToolPrefix };
}

/** A workspace-relative target's collection verdict: a denial, or null. The Desk is read only for a root. */
function collectionTargetDenial(relative: string, target: string, openRoots: () => string[], context: GuardContext): string | null {
  const placed = collectionRootForPath(relative);
  if (placed.kind === 'none') return null;
  if (placed.kind === 'span') return `'${target}' ${COLLECTION_SPAN_DENIAL}`;
  return closedCollectionDenial(placed.root, openRoots(), context);
}

function shelfTargetRoot(target: string, base: string): { root: string | null; denial: string | null; relative: string | null } {
  const placed = workspaceRelative(target, base);
  if (placed.kind === 'outside') return { root: null, denial: null, relative: null };
  if (placed.kind === 'invalid') {
    return {
      root: null,
      denial:
        `Virtual Desk cannot establish where '${target}' points: ${placed.reason}. Name it as a path ` +
        `relative to the workspace, or as ${rootFormName()}.`,
      relative: null,
    };
  }
  const relative = placed.relative ?? '';
  if (!relative) return { root: null, denial: null, relative };
  if (!/^shelf\//i.test(relative)) return { root: null, denial: null, relative };
  if (isShelfBrowseSurface(relative)) return { root: null, denial: null, relative };
  const root = shelfRootForPath(relative);
  if (!root) return { root: null, denial: 'Virtual Desk requires a canonical Shelf path.', relative };
  return { root, denial: null, relative };
}

/** `Guard-ShelfBookRead.ps1`: Read, Grep, Glob, Write, Edit and apply_patch. */
function shelfReadGuard(context: GuardContext, deny: (reason: string) => never): void {
  const { workspace, stateDirectory, seat, call } = context;
  const toolName = asText(field(call, 'tool_name'));
  const toolInput = field(call, 'tool_input');

  let openRootsCache: string[] | null = null;
  const openRoots = (): string[] => {
    if (openRootsCache === null) openRootsCache = openShelfRoots(seatDeskDirectory(stateDirectory, seat));
    return openRootsCache;
  };
  let collectionRootsCache: string[] | null = null;
  const collectionRoots = (): string[] => {
    if (collectionRootsCache === null) collectionRootsCache = openCollectionRoots(seatDeskDirectory(stateDirectory, seat));
    return collectionRootsCache;
  };

  const patterns: string[] = [];
  if (workspace) {
    const glob = field(toolInput, 'glob');
    if (glob !== undefined && glob !== null) patterns.push(asText(glob));
    if (toolName === 'Glob') {
      const pattern = field(toolInput, 'pattern');
      if (pattern !== undefined && pattern !== null) patterns.push(asText(pattern));
    }
  }
  for (const pattern of patterns) {
    const reach = collectionPatternPlacement(pattern);
    if (reach.kind === 'span') deny(`That pattern ${COLLECTION_SPAN_DENIAL}${/[{}]/.test(pattern) ? ' A brace like that cannot be judged; name one root per call.' : ''}`);
    for (const root of reach.kind === 'roots' ? reach.roots : reach.kind === 'root' ? [reach.root] : []) {
      const closed = closedCollectionDenial(root, collectionRoots(), context);
      if (closed) deny(closed);
    }
    if (!/^shelf\//i.test(trimStartDotsAndSlashes(pattern.replace(/\\/g, '/')))) continue;
    const target = shelfPatternTarget(pattern, openRoots());
    if (target === '*') {
      deny(
        'That pattern spans Shelf Books that are closed. Narrow it to an open Book, or open the one you need with ' +
          'deskpost desk open book <slug> --location shelf.',
      );
    }
    if (target) {
      deny(`Shelf Book '${splitBookRoot(target).slug}' is closed. Open it with ${shelfOpenCommand(target)}, then read its pages with ${context.readerTool}.`);
    }
  }

  if (toolName === 'apply_patch') {
    const patchText = asText(field(toolInput, 'command'));
    const patchCwd = asText(field(call, 'cwd'));
    for (const named of applyPatchPaths(patchText)) {
      const readings = [named];
      if (patchCwd.trim() && !isRootedForm(named)) readings.push(joinPath(patchCwd, named));
      for (const reading of readings) {
        let denial = crossWorkspaceDenial(reading, workspace);
        if (!denial && workspace) {
          const judged = shelfTargetRoot(reading, workspace);
          denial = judged.denial;
          if (!denial && judged.root) denial = closedBookDenial(judged.root, openRoots(), context.readerTool, workspace);
          if (!denial && judged.relative) denial = collectionTargetDenial(judged.relative, named, collectionRoots, context);
          if (!denial) denial = internalWriteDenial({ target: reading, workspace, toolName });
          if (!denial) denial = computerUseSettingDenial({ target: reading, workspace, toolName });
          if (!denial) denial = notebookWriteDenial({ target: reading, workspace, toolName, seat, stateDirectory });
        }
        if (denial) deny(`This patch writes '${named}'. ${denial}`);
      }
    }
    return;
  }

  const filePath = field(toolInput, 'file_path');
  const pathField = field(toolInput, 'path');
  const target = filePath !== undefined && filePath !== null ? asText(filePath) : pathField !== undefined && pathField !== null ? asText(pathField) : '';
  if (!target.trim()) return;

  const cross = crossWorkspaceDenial(target, workspace);
  if (cross) deny(cross);
  if (!workspace) return;

  const judged = shelfTargetRoot(target, workspace);
  let denial = judged.denial;
  if (!denial && judged.root) denial = closedBookDenial(judged.root, openRoots(), context.readerTool, workspace);
  if (!denial && judged.relative) denial = collectionTargetDenial(judged.relative, target, collectionRoots, context);
  if (!denial) denial = internalWriteDenial({ target, workspace, toolName });
  if (!denial) denial = computerUseSettingDenial({ target, workspace, toolName });
  if (!denial) denial = notebookWriteDenial({ target, workspace, toolName, seat, stateDirectory });
  if (denial) deny(denial);
}

// --- the shell guard's text rules (Guard-ShellShelfRead.ps1) ---------------------------------------

/**
 * `Remove-HeredocBodies`: a QUOTED-delimiter heredoc body is data, and the one exemption. The
 * delimiter is captured with its quote -- `(['"])(\w+)\1` -- rather than as two alternatives, because
 * a JavaScript backreference to a group that did not participate matches the empty string where .NET's
 * fails, and the oracle's `(?:\1|\2)` would then have ended every body at the first blank line.
 */
export function removeHeredocBodies(text: string): string {
  // A SINGLE-QUOTED POWERSHELL HERE-STRING IS DATA ONLY WHEN IT IS WRITTEN STRAIGHT TO A FILE (library-auditor's
  // second read of c98, Must 3): the file sink must end its statement without a pipeline or a -Pas parameter,
  // which can pass the body onward for execution. Any other consumer keeps its body visible to judgement.
  return text.replace(/<<-?\s*(['"])(\w+)\1([^\n]*)\n[\s\S]*?^\s*\2\s*$/gm, ' $3 <<heredoc-body-elided ')
    .replace(/@'\r?\n[\s\S]*?^'@/gm, (body: string, offset: number, whole: string) =>
      (() => {
        // deskpost-lead's c100 review: join continuations before judging the sink, including inside quotes.
        const statement = whole.slice(offset + body.length).replace(/`[ \t]*\r?\n|\r?\n(?=[ \t]*\|)/g, ' ');
        const sink = HERE_STRING_DATA_SINK.exec(statement);
        const rest = sink?.[1]?.replace(/'[^']*'|"[^"]*"/g, (quoted: string) => quoted[0] === '"' && /[$`]/.test(quoted) ? '(' : ' ');
        // library-auditor's second read of c100 and c101: nested expressions or escapes in sink arguments keep the body visible, even when inert.
        // library-auditor's read of c102: an expanding double-quoted argument, a typographic quote or a dash parameter keeps the body too.
        // library-auditor's read of c103: a typographic quote in raw arguments or a capture ending before the statement keeps the body.
        const settled = sink !== null && /^(?:[;\r\n]|$)/.test(statement.slice(sink[0].length)) && !/[\u2018-\u201E]/.test(sink[1] ?? '');
        return rest !== undefined && settled && !/[|`({]|(?:^|\s)[-\u2013-\u2015]Pas/i.test(rest) ? ' ' : body;
      })());
}

/** Candidate file sink; its captured arguments still need an established statement boundary. */
const HERE_STRING_DATA_SINK = /^[ \t]*\|[ \t]*(?:Set-Content|Add-Content|Out-File)(?=[\s;|]|$)((?:'[^'\r\n]*'|"[^"\r\n]*"|[^;'"\r\n])*)/i;

/** A command segment whose program is a search tool, where an exclusion option names what is NOT read. */
const SEARCH_PROGRAM = /^(?:[A-Za-z_]\w*=\S*\s+)*(?:rg|grep|egrep|fgrep|ag|git\s+grep)(?:\.exe)?(?=\s|$)/i;

/** The exclusion options a search tool takes, with their values. */
const SEARCH_EXCLUSION = /(^|[\s;&|])(?:(?:-g|--glob|--iglob)(?:[ \t]+|=)(?:'![^']*'|"![^"]*"|![^\s"';&|]+)|(?:--exclude|--exclude-dir)(?:[ \t]+|=)(?:'[^']*'|"[^"]*"|[^\s"';&|]+))/g;

/**
 * EXCLUSIONS ARE SKIPPED ONLY FOR A SEARCH TOOL (library-auditor's second read of c96, Must 2). The command is split
 * into segments at `;`, `|`, `&` and line ends outside quotes; a segment whose program is `rg`, `grep`, `egrep`,
 * `fgrep`, `ag` or `git grep` loses its exclusion options and their values, and every other segment keeps them, so
 * a path after `--exclude=` given to any other program is still judged. A value containing command or process
 * substitution stays visible (library-auditor's second read of c98, Must 2): the shell may execute that text.
 */
function removeSearchExclusions(text: string): string {
  const segments: string[] = [];
  let current = '', quote = '';
  for (let index = 0; index < text.length; index += 1) {
    const ch = text[index]!;
    if (quote) { current += ch; if (ch === quote) quote = ''; continue; }
    if (ch === "'" || ch === '"') { quote = ch; current += ch; continue; }
    if (ch === ';' || ch === '|' || ch === '&' || ch === '\n') { segments.push(current, ch); current = ''; continue; }
    current += ch;
  }
  segments.push(current);
  return segments.map((segment, index) => index % 2 === 0 && SEARCH_PROGRAM.test(segment.trimStart())
    ? segment.replace(SEARCH_EXCLUSION, (option: string, prefix: string) => /\$\(|`|[<>]\(/.test(option) ? option : prefix) : segment).join('');
}

/** `ConvertTo-PathSeparators`: a backslash separates only where it introduces a segment; else it breaks the token. */
export function convertToPathSeparators(text: string): { text: string; map: number[] } {
  let out = '';
  const map: number[] = [];
  for (let index = 0; index < text.length; index += 1) {
    const ch = text[index]!;
    if (ch !== '\\') {
      out += ch;
      map.push(index);
      continue;
    }
    if (index + 1 >= text.length) continue;
    const next = text[index + 1]!;
    if (next === '\\' || next === '/' || /^[A-Za-z0-9_]$/.test(next)) {
      out += '/';
      map.push(index);
      continue;
    }
    out += ' ';
    map.push(index);
    index += 1;
  }
  return { text: out, map };
}

/** `Get-ShelfTokens`: every `shelf/<something>` the command names, with the command's own characters. */
export function shelfTokens(command: string): { token: string; text: string }[] {
  if (!command || !command.trim()) return [];
  const stripped = removeSearchExclusions(removeHeredocBodies(command));
  const normalised = convertToPathSeparators(stripped);
  const seen = new Set<string>();
  const hits: { token: string; text: string }[] = [];
  for (const match of normalised.text.matchAll(/(?<![A-Za-z0-9_.-])shelf\**\/[A-Za-z0-9_*?.[\]/-]+/gi)) {
    let canonical = match[0].replace(/^(shelf)\*+\//i, '$1/').replace(/\/{2,}/g, '/').replace(/\/+$/, '');
    if (!shelfRootForPath(canonical)) {
      const sentencePath = canonical.replace(/[.,;:)]+$/, '');
      if (shelfRootForPath(sentencePath)) canonical = sentencePath;
    }
    if (canonical.toLowerCase() === 'shelf') continue;
    if (seen.has(canonical)) continue;
    seen.add(canonical);
    const from = normalised.map[match.index!]!;
    const to = normalised.map[match.index! + match[0].length - 1]!;
    hits.push({ token: canonical, text: stripped.substring(from, to + 1) });
  }
  return hits;
}

/** Every `collection/<something>` the command names, as `shelfTokens` finds the Shelf's (S70 row 1). A bare `collection/` lists only the three containers. */
export function collectionTokens(command: string): { token: string; text: string }[] {
  if (!command || !command.trim()) return [];
  const stripped = removeSearchExclusions(removeHeredocBodies(command));
  const normalised = convertToPathSeparators(stripped);
  const seen = new Set<string>();
  const hits: { token: string; text: string }[] = [];
  for (const match of normalised.text.matchAll(/(?<![A-Za-z0-9_.-])collection\/[A-Za-z0-9_*?.[\]/-]+/gi)) {
    const canonical = match[0].replace(/\/{2,}/g, '/').replace(/\/+$/, '');
    if (canonical.toLowerCase() === 'collection' || seen.has(canonical)) continue;
    seen.add(canonical);
    const from = normalised.map[match.index!]!;
    const to = normalised.map[match.index! + match[0].length - 1]!;
    hits.push({ token: canonical, text: stripped.substring(from, to + 1) });
  }
  return hits;
}

// A GLOB NEVER NARROWS A Grep's PATH (kickoffs/s120 row 8): the path alone must be one open root. The Grep tool cannot
// read a commit or another repository, so the remedy also names the pattern-file route (kickoffs/s146 row 3): a pattern
// in a file never appears in the command's text, and the guard judges only that text.
const PATTERN_REMEDY =
  'If that text is a search pattern rather than a path, use the Grep tool: its path must be one open root, a glob does ' +
  'not narrow that path, and its pattern is never judged. To search another repository or a commit for such a text, ' +
  'put the pattern in a file and pass it with git grep -f <file> or rg -f <file>. Text meant for a file is written with the file tool and passed by path, not given in a here-string or echo. ' +
  'For literal text, use the file tool and pass the file through the command’s --title-path, --content-path or --note-path option where available. A quoted argument still goes through this guard.';

function formatMatchedText(text: string): string {
  if (text.length > 120) return `'${text.substring(0, 117)}...'`;
  return `'${text}'`;
}

/**
 * A SHELL WRITE INTO THE NOTEBOOK, JUDGED BY THE WRITE TOOL'S OWN RULE (S67, PLAN-local-collection-writers.md E.5;
 * deskpost-prompts-dev's "Correction" Report). A Bash heredoc and `cp` into `notebook/<topic>/` went round the Write
 * guard and turned a fresh Library legacy, so every seat's Notebook refused. Each path under `notebook/` that the
 * command writes -- a redirection's target, or any Notebook path in a command that runs a writing verb -- goes
 * through `notebookWriteDenial` as a `Write`, so the shell and the Write tool can never disagree. A path under
 * `internal/` goes through `internalWriteDenial` the same way (kickoffs/s168 row 2).
 *
 * BEST-EFFORT, AND SAID SO: this reads command TEXT, so a write it cannot parse passes, and a copy FROM another seat's
 * Notebook, or from `internal/`, in a writing command is refused with it. The kernel's own writers and the layout check
 * are the fence.
 */
const SHELL_WRITE_VERB = /(?:^|[\s;&|(`"'])(?:tee|cp|mv|mkdir|touch|rsync|install|copy|xcopy|robocopy|move|ren|Set-Content|Add-Content|Out-File|New-Item|Copy-Item|Move-Item)(?=[\s;&|)]|$)/i;

function shellNotebookWriteDenial(command: string, workspace: string, seat: string | undefined, stateDirectory: string): string | null {
  const token = /^["']?(.*?)["']?$/;
  const notebookRelative = (raw: string): string | null => {
    const bare = token.exec(raw)![1]!.replace(/^--?[A-Za-z][A-Za-z-]*[=:]/, '').replace(/^\.\//, '');
    const placed = workspaceRelative(dotnetIsPathRooted(bare) ? bare : joinPath(workspace, bare), workspace);
    if (placed.kind !== 'inside') return null;
    const relative = (placed.relative ?? '').replace(/\\/g, '/');
    return /^(?:notebook|internal)\//i.test(relative) ? relative : null;
  };
  const targets = new Set<string>();
  const textOption = /^--(?:note|title|body|content|match-text|subject|purpose|line)(?==|$)/;
  const shellSubstitution = /\$\(|`|[<>]\(/;
  const writeScanText = (words: string): string =>
    convertToPathSeparators(words.replace(/\\\.(?=[\\/])/g, '')).text.replace(/\/\.(?=\/)/g, '').replace(/([^/\s.])\.+(?=\/)/g, '$1');
  // Split before decoding so separators inside literal words cannot make another statement.
  const interpolatingHereString = /@"\r?\n/.test(command);
  const visible = removeHeredocBodies(command).replace(/<<heredoc-body-elided/g, ' ');
  const statements = interpolatingHereString ? [visible] : visible.match(/(?:\$'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|'[^']*'|[0-9]?>&|[0-9]?&?>{1,2}\|?|\\[\s\S]|[^;&|\r\n"'])+/g) ?? [];
  const commandHasSubstitution = shellSubstitution.test(command);
  for (const statement of statements) {
    // Compose literal words in shell quote state; computed commands remain outside this best-effort fence.
    const arguments_: string[] = [];
    const argumentOffsets: number[] = [];
    let decodedDelta = 0;
    // An unquoted heredoc delimiter leaves substitutions in its body active, across the line break.
    let hasShellCode = shellSubstitution.test(statement) || (statement.includes('<<') && commandHasSubstitution);
    const literals = statement.replace(
      /(?:\$'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|'[^']*'|\\[\s\S]|[^\s\\"';&|<>])+/g,
      (raw, offset: number) => {
        let preserved = '', unquotedEscape = false;
        const word = raw.replace(/\$'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)"|'([^']*)'|\\([\s\S])|[^\\"'$]+|\$/g,
          (piece, ansi: string | undefined, double: string | undefined, single: string | undefined, escaped: string | undefined) => {
            // PowerShell also gives unquoted expressions and hashtables their own syntax.
            if (ansi === undefined && double === undefined && single === undefined &&
                (escaped === undefined ? /[({]/.test(piece) : /[<>]/.test(escaped))) {
              hasShellCode = true;
            }
            const decoded = ansi !== undefined ? ansi.replace(
              /\\(?:x([0-9a-fA-F]{1,2})|u([0-9a-fA-F]{4})|([0-7]{1,3})|([\\'"abefnrtv]))/g,
              (_escape, hex: string, unicode: string, octal: string, simple: string) => {
                if (hex || unicode || octal) return String.fromCharCode(parseInt(hex || unicode || octal, octal ? 8 : 16));
                return ({a:'\x07',b:'\b',e:'\x1b',f:'\f',n:'\n',r:'\r',t:'\t',v:'\v'} as Record<string,string>)[simple] ?? simple;
              },
            ) : double !== undefined ? double.replace(/\\([$`"\\])/g, '$1') : single ?? escaped ?? piece;
            unquotedEscape ||= escaped !== undefined;
            preserved += escaped === undefined ? decoded : '\\' + escaped;
            return decoded;
          },
        );
        // Keep original unquoted backslashes for paths: any colon/slash, or a non-verb with unquoted escapes.
        const literal = /[:/]/.test(raw) || (unquotedEscape && !SHELL_WRITE_VERB.test(word)) ? preserved : word;
        if (!/[<>]&?\s*$/.test(statement.slice(0, offset)) && !(/^\d+$/.test(raw) && /^\s*[<>]/.test(statement.slice(offset + raw.length)))) {
          arguments_.push(literal);
          argumentOffsets.push(offset + decodedDelta);
        }
        decodedDelta += literal.length - raw.length;
        return literal;
      },
    );
    const args = arguments_;
    let written = writeScanText(literals);
    const program = args[0]?.split(/[\\/]/).at(-1);
    if (/^(?:deskpost|library)(?:\.exe|\.cmd)?$/i.test(program ?? '') &&
        !interpolatingHereString && !hasShellCode) {
      // Unquoted redirection operators and their targets are outside the argument values being replaced.
      const scanParts: string[] = [];
      let copiedThrough = 0;
      for (let i = 1; i < args.length; i++) {
        const arg = args[i]!;
        if (arg === '--') break;
        const option = textOption.exec(arg)?.[0];
        if (!option) continue;
        let valueOffset = 0;
        if (arg.length > option.length) valueOffset = option.length + 1;
        else {
          if (args[i + 1] === undefined || args[i + 1]!.startsWith('--')) continue;
          i++;
        }
        const start = argumentOffsets[i]!;
        scanParts.push(literals.slice(copiedThrough, start + valueOffset), 'plain');
        copiedThrough = start + args[i]!.length;
      }
      if (scanParts.length) {
        scanParts.push(literals.slice(copiedThrough));
        written = writeScanText(scanParts.join(''));
      }
    }
    for (const match of written.matchAll(/(?:^|[^0-9&>])(?:[0-9]?&?>{1,2}\|?|[0-9]?>&)\s*([^\s|;&<>]+)/g)) {
      const relative = notebookRelative(match[1]!);
      if (relative) targets.add(relative);
    }
    if (!SHELL_WRITE_VERB.test(written)) continue;
    let destination: string | undefined;
    const operands: string[] = [];
    let recognised = true;
    if (/^(?:cp|install|copy|xcopy|Copy-Item)$/i.test(args[0] ?? '')) {
      for (let i = 1; i < args.length; i++) {
        const arg = args[i]!;
        if (/^Copy-Item$/i.test(args[0]!)) {
          if (/^-(?:Recurse|Force)$/i.test(arg)) continue;
          if (/^-(?:Path|LiteralPath|Destination)$/i.test(arg)) {
            const value = args[++i];
            if (!value || value.startsWith('-')) { recognised = false; break; }
            if (/^-Destination$/i.test(arg)) {
              if (destination !== undefined) { recognised = false; break; }
              destination = value;
            } else operands.push(value);
            continue;
          }
        } else if (/^(?:cp|install)$/i.test(args[0]!)) {
          if (/^-[rRfpavni]+$/.test(arg) || /^--(?:recursive|force|preserve|verbose|no-clobber|archive)$/.test(arg)) continue;
        } else if (/^\/[a-z][a-z0-9-]*(?::.*)?$/i.test(arg)) continue;
        if (arg.startsWith('-')) { recognised = false; break; }
        operands.push(arg);
      }
      if (recognised && (destination !== undefined ? operands.length === 1 : operands.length === 2)) written = destination ?? operands[1]!;
      written = writeScanText(written);
    }
    for (const match of written.matchAll(/(?<![A-Za-z0-9_.-])(?:[A-Za-z]:)?[^\s"'|;&<>]*(?:notebook|internal)\/[^\s"'|;&<>]*/gi)) {
      const relative = notebookRelative(match[0]);
      if (relative) targets.add(relative);
    }
  }
  for (const relative of [...targets].sort()) {
    const target = joinPath(workspace, relative);
    const denial = internalWriteDenial({ target, workspace, toolName: 'Write' }) ?? computerUseSettingDenial({ target, workspace, toolName: 'Write' }) ?? notebookWriteDenial({ target, workspace, toolName: 'Write', seat, stateDirectory });
    if (denial) return `This shell command writes '${relative}'. ${denial} If the path is only text in what this command writes, write that text to a file with the file editor and pass the file by path.`;
  }
  return null;
}

/** `Guard-ShellShelfRead.ps1`: a shell command, judged on its literal text. */
function shellShelfReadGuard(context: GuardContext, deny: (reason: string) => never): string {
  const { workspace, stateDirectory, seat, call } = context;
  let command = hookCommandText(field(call, 'tool_input'));
  if (!command.trim()) return '';

  // A POSIX command names another workspace by a `/`-rooted token, which a letter, digit or one of
  // `_.~$-` before it makes part of a word (`sed s/a/b/`, `$HOME/x`, `~/x`) rather than a path (S42).
  const rootedToken = HOST_FLAVOR === 'win32' ? /[A-Za-z]:\/[^\s"'|;&<>]*/gi : /(?<![A-Za-z0-9_.~$-])\/[^\s"'|;&<>]*/g;
  for (const rooted of convertToPathSeparators(command).text.matchAll(rootedToken)) {
    const cross = crossWorkspaceDenial(rooted[0], workspace);
    if (cross) deny(`This command names '${rooted[0]}'. ${cross}`);
  }
  if (!workspace) return '';

  // Only a single leading, literal folder change can establish another base. Ambiguous commands keep the guard.
  const statements = command.match(/(?:"(?:\\.|[^"\\])*"|'[^']*'|\\[\s\S]|[^;&|\r\n"'])+/g) ?? [];
  const leading = /^\s*(?:cd|pushd|Set-Location)\s+(?:-LiteralPath\s+|-Path\s+)?("[^"$`]*"|'[^']*'|[^\s"'$`]+)\s*$/i.exec(statements[0] ?? '');
  const destination = leading?.[1]?.replace(/^['"]|['"]$/g, '');
  if (destination && isRootedForm(destination) && workspaceRelative(destination, workspace).kind === 'outside' &&
      (command.replace(/"(?:\\.|[^"\\])*"|'[^']*'/g, '').match(/&&|\|\||[;|&\r\n]/g) ?? []).every(separator => separator === '&&') &&
      !statements.slice(1).some(statement => /(?:^|[\s"'])(?:cd|pushd|Set-Location)(?=[\s"']|$)/i.test(statement)) && !/\$\(|`|[<>]\(/.test(command)) {
    // Keep rooted tokens visible; only relative Library-shaped words now belong to the outside folder.
    command = command.replace(/"[^"\r\n]*"|'[^'\r\n]*'|[^\s"';&|<>]+/g, word => {
      const bare = word.replace(/^['"]|['"]$/g, '');
      return !isRootedForm(bare) && /^(?:\.\/)?(?:shelf|collection|notebook|internal)[\\/]/i.test(bare) ? 'outside-relative-path' : word;
    });
  }

  const notebookDenial = shellNotebookWriteDenial(command, workspace, seat, stateDirectory);
  if (notebookDenial) deny(notebookDenial);

  let collectionRoots: string[] | null = null;
  for (const hit of collectionTokens(command)) {
    const reach = collectionPatternPlacement(hit.token);
    if (reach.kind === 'none') continue;
    const quoted = formatMatchedText(hit.text);
    if (reach.kind === 'span') deny(`This command's text ${quoted} ${COLLECTION_SPAN_DENIAL} ${PATTERN_REMEDY}`);
    if (reach.kind !== 'root') continue;
    if (collectionRoots === null) collectionRoots = openCollectionRoots(seatDeskDirectory(stateDirectory, seat));
    const closed = closedCollectionDenial(reach.root, collectionRoots, context);
    if (closed) deny(`${closed} A shell command cannot read around that; this command names it as ${quoted}. ${PATTERN_REMEDY}`);
  }

  const hits = shelfTokens(command);
  const roots = hits.length ? openShelfRoots(seatDeskDirectory(stateDirectory, seat)) : [];
  for (const hit of hits) {
    if (isShelfBrowseSurface(hit.token)) continue;
    const target = shelfPatternTarget(hit.token, roots);
    if (target === null) continue;
    const quoted = formatMatchedText(hit.text);
    if (target === '*') {
      deny(
        `This command's text ${quoted} does not name one open Shelf Book. Narrow it to an open Book, or open the one you need with ` +
          `deskpost desk open book <slug> --location shelf. ${PATTERN_REMEDY}`,
      );
    }
    const closed = closedBookDenial(target, roots, context.readerTool, workspace);
    if (closed) deny(`${closed} A shell command cannot read around that. This command names it as ${quoted}. ${PATTERN_REMEDY}`);
  }

  const readers = new Set<string>();
  for (const statement of removeHeredocBodies(command).match(/(?:"(?:\\.|[^"\\])*"|'[^']*'|\\[\s\S]|[^;&|\r\n"'])+/g) ?? []) {
    const args = statement.match(/"[^"\r\n]*"|'[^'\r\n]*'|(?:<<<|<<-?|<>|<&|>>|>&|[<>])|[^\s"'<>]+/g) ?? [];
    const verb = args.shift() ?? '';
    if (!/^(?:cat|Get-Content|type|head|tail|less|more|sed)$/i.test(verb)) continue;
    const operands: string[] = [];
    for (let i = 0; i < args.length; i++) {
      const arg = args[i]!;
      if (/^[<>]/.test(arg)) i++;
      else if (!arg.startsWith('-')) operands.push(arg);
    }
    if (/^sed$/i.test(verb)) operands.shift(); // The first operand is the script or the value of -e/-f.
    for (const file of operands) {
      for (const {token} of collectionTokens(file)) {
        const placed = collectionRootForPath(token);
        if (placed.kind === 'root' && token.length > ('collection/' + placed.root).length && collectionRoots?.includes(placed.root))
          readers.add(placed.desk === 'projects' ? projectReaderTool(context) : context.readerTool);
      }
      for (const {token} of shelfTokens(file)) {
        const root = shelfRootForPath(token);
        if (root && token.length > root.length && roots.includes(root)) readers.add(context.readerTool);
      }
    }
  }
  return readers.size ? JSON.stringify({hookSpecificOutput: {
    hookEventName: 'PreToolUse', additionalContext: 'Use ' + [...readers].join(' or ') + ' to read the open Desk page.',
  }}) : '';
}

// --- the Basic Memory guard (Guard-BasicMemoryRead.ps1) ---------------------------------------------

/**
 * A property the oracle reads under `Set-StrictMode -Version Latest`, which throws when it is absent --
 * on `$null`, on an array and on a string as on an object without it -- and the catch turns that into
 * a denial carrying PowerShell's own sentence. A property that is PRESENT and null is not absent.
 */
function strictProperty(object: unknown, name: string): unknown {
  if (object !== null && typeof object === 'object' && !Array.isArray(object)) {
    const record = object as Record<string, unknown>;
    const lower = name.toLowerCase();
    for (const key of Object.keys(record)) if (key.toLowerCase() === lower) return record[key];
  }
  throw new Error(`The property '${name}' cannot be found on this object. Verify that the property exists.`);
}

function hasProperty(object: unknown, name: string): boolean {
  if (object === null || typeof object !== 'object' || Array.isArray(object)) return false;
  const lower = name.toLowerCase();
  return Object.keys(object as Record<string, unknown>).some((key) => key.toLowerCase() === lower);
}

/**
 * A .NET regex ending in `$`, as JavaScript. .NET's `$` also matches BEFORE A FINAL NEWLINE, so the
 * oracle accepts `projects/demo\n` where a JavaScript `$` would not; a port that was stricter here
 * would deny what the PowerShell guard allows, and the two would be two boundaries.
 */
function dotnetTest(pattern: string, value: string, flags = ''): boolean {
  return new RegExp(pattern.replace(/\$(?=\)|$)/g, '\\n?$'), flags).test(value);
}

const BASIC_MEMORY_PREFIX = 'mcp__basic-memory__';
const CODEX_BASIC_MEMORY_PREFIX = 'mcp__basic_memory__';
const BASIC_MEMORY_READERS = [
  'mcp__basic-memory__read_note',
  'mcp__basic-memory__read_content',
  'mcp__basic-memory__view_note',
  'mcp__basic-memory__fetch',
  'mcp__basic-memory__search',
  'mcp__basic-memory__search_notes',
  'mcp__basic-memory__build_context',
  'mcp__basic-memory__recent_activity',
];
const BASIC_MEMORY_WRITERS = ['mcp__basic-memory__write_note', 'mcp__basic-memory__edit_note'];
/** Basic Memory 1.0's twelve tools (kickoffs/s178-r2 row 8): never called directly by a seat, whatever its arguments. */
const BASIC_MEMORY_1_0_TOOLS = ['bm_read', 'bm_write', 'bm_edit', 'bm_move', 'bm_delete', 'bm_list', 'bm_find', 'bm_search', 'bm_context', 'bm_project', 'bm_schema', 'bm_man']
  .map((name) => BASIC_MEMORY_PREFIX + name);
/**
 * Basic Memory 1.1's tools beyond 1.0's names (kickoffs/s257): `bm_project` split into `bm_project_list` and
 * `bm_project_create`, `bm_schema` into the three `bm_schema_*` tools, and `bm_recent` is new in 1.1; the optional
 * `bm_project_delete` (registered since 1.0) is named too. Denied with 1.0's sentence; the 1.0 names stay, since an
 * office may still run 1.0.
 */
const BASIC_MEMORY_1_1_TOOLS = ['bm_project_list', 'bm_project_create', 'bm_project_delete', 'bm_schema_validate', 'bm_schema_infer', 'bm_schema_diff', 'bm_recent']
  .map((name) => BASIC_MEMORY_PREFIX + name);
/** Every Basic Memory tool a seat never calls directly, compared by exact name (no prefix matching). */
const BASIC_MEMORY_DIRECT_TOOLS = [...BASIC_MEMORY_1_0_TOOLS, ...BASIC_MEMORY_1_1_TOOLS];
const BASIC_MEMORY_1_0_DENIAL =
  "Seats do not call Basic Memory directly on 1.0: read open Books through the validated reader (read_open_book_page), and shared writes go through deskpost's own commands.";
const IDEMPOTENT_EDIT_OPERATIONS = ['replace_section', 'find_replace'];
const PROJECT_ROOT_PATTERN = /^(projects|archive\/projects)\/[a-z0-9][a-z0-9-]*$/;
const PIN_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** `Read-StateLines`: one Desk file, every line well-formed and none repeated. */
export function readStateLines(file: string, pattern: RegExp, label: string, optional: boolean): string[] {
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
    if (!optional) throw new Error(`Virtual Desk configuration is missing ${label}.`);
    // THE ORACLE WRITES THE MISSING OPTIONAL FILE, empty, and a port that did not would leave a
    // different workspace behind the same call.
    writeAtomicText(file, '');
    return [];
  }
  const items = deskFileEntries(file);
  for (const item of items) if (!dotnetTest(pattern.source, item)) throw new Error(`Virtual Desk ${label} state is malformed.`);
  if (new Set(items).size !== items.length) throw new Error(`Virtual Desk ${label} state contains duplicates.`);
  return items;
}

/** `Get-DeskState`: the pin every seat shares, and this seat's open shared Books and Projects. */
function basicMemoryDeskState(stateDirectory: string, seat: string | undefined): { pin: string; books: string[]; projects: string[] } {
  const directory = seatDeskDirectory(stateDirectory, seat);
  const pinFile = path.join(stateDirectory, '.library-project');
  if (!fs.existsSync(pinFile) || !fs.statSync(pinFile).isFile()) throw new Error('Virtual Desk configuration is missing .library-project.');
  const pin = fs.readFileSync(pinFile, 'utf8').replace(/^﻿/, '').trim();
  if (!PIN_PATTERN.test(pin)) throw new Error('Virtual Desk project pin is malformed.');
  // THE ROOT IS KEPT, never reduced to a slug: `books/<slug>` and `archive/<slug>` are two Books.
  const books = readStateLines(path.join(directory, deskFileName('books')), BOOK_ROOT_ACCEPT_PATTERN, 'open-book', false)
    .map((item) => splitBookRoot(convertToBookRoot(item)))
    .filter((parts) => parts.collection === 'shared')
    .map((parts) => parts.root);
  const projects = readStateLines(path.join(directory, deskFileName('projects')), PROJECT_ROOT_PATTERN, 'open-project', true);
  return { pin, books, projects };
}

/** `Test-CanonicalPath`: no backslash, no leading, doubled, `.` or `..` segment, and a plain alphabet. */
function isCanonicalDirectory(value: string): boolean {
  return (
    value.length > 0 &&
    !/[\\]/.test(value) &&
    !dotnetTest('(^/|//|(^|/)\\.\\.(/|$)|(^|/)\\./)', value, 'i') &&
    dotnetTest('^[A-Za-z0-9._/-]+$', value, 'i')
  );
}

/** `Test-DotSegment`: a `.` or `..` segment is never a page name (S32). */
function hasDotSegment(value: string): boolean {
  return dotnetTest('(^|/)\\.{1,2}(/|$)', value, 'i');
}

/** `Test-ActiveProjectWrite`: an exact page path under a Project Hub open at this seat. */
function isActiveProjectWrite(toolInput: unknown, openProjects: string[]): boolean {
  let projectRoot: string | null = null;
  if (hasProperty(toolInput, 'directory')) {
    const directory = asText(strictProperty(toolInput, 'directory'));
    const title = asText(strictProperty(toolInput, 'title'));
    if (!dotnetTest('^projects/[a-z0-9][a-z0-9-]*(?:/[A-Za-z0-9._-]+)*$', directory)) return false;
    if (!dotnetTest('^(?:_project|[A-Za-z0-9][A-Za-z0-9 _.-]*)$', title, 'i')) return false;
    if (hasDotSegment(directory)) return false;
    const parts = directory.split('/');
    projectRoot = `${parts[0]}/${parts[1]}`;
  } else if (hasProperty(toolInput, 'identifier')) {
    const identifier = asText(strictProperty(toolInput, 'identifier'));
    if (!dotnetTest('^projects/[a-z0-9][a-z0-9-]*(?:/[A-Za-z0-9._ -]+)*$', identifier)) return false;
    if (hasDotSegment(identifier)) return false;
    const parts = identifier.split('/');
    projectRoot = `${parts[0]}/${parts[1]}`;
  }
  if (projectRoot === null) return false;
  return openProjects.includes(projectRoot);
}

/** `Test-EditOperationAllowed`: the two operations safe to repeat, compared exactly; no operation is refused. */
function isEditOperationAllowed(toolInput: unknown): boolean {
  if (!hasProperty(toolInput, 'operation')) return false;
  return IDEMPOTENT_EDIT_OPERATIONS.includes(asText(strictProperty(toolInput, 'operation')));
}

/** `Test-HubRootWrite`: `projects/<slug>` exactly, titled as its root page. */
function isHubRootWrite(toolInput: unknown): boolean {
  if (!hasProperty(toolInput, 'directory') || !hasProperty(toolInput, 'title')) return false;
  if (!dotnetTest('^projects/[a-z0-9][a-z0-9-]*$', asText(strictProperty(toolInput, 'directory')))) return false;
  return ['_project', '_project.md'].includes(asText(strictProperty(toolInput, 'title')));
}

const DUPLICATING_EDIT_DENIAL =
  'Only the edit_note operations replace_section and find_replace take this direct path. append, prepend, insert_before_section and ' +
  'insert_after_section duplicate content silently when applied twice, and nothing here journals a previous body or reads back what it ' +
  'wrote; any other operation is one this guard has not been taught. Use replace_section or find_replace, or go through ' +
  'deskpost hub edit, which journals, locks and verifies.';

const HUB_ROOT_DENIAL =
  "A Project Hub's root page is the one page every session touches, so a whole-page overwrite of it goes through " +
  'deskpost hub edit -- which journals the previous body, holds the projects/<slug> lock across the write, and ' +
  'verifies the readback. Every other page under projects/<slug>/ still takes this direct path.';

/**
 * `Guard-BasicMemoryRead.ps1`: every `mcp__basic-memory__*` call, and Codex's `mcp__basic_memory__*` (S38).
 *
 * NO WORKSPACE IS A DENIAL HERE, unlike the Shelf guards: this one is asked about a SHARED Book, and
 * only a Desk in a workspace can open one. And THE DESK IS READ FIRST, before the tool is even named,
 * because every call it sees needs it -- so a seatless session is refused in the seat resolver's words
 * whatever it called. Every tool name is compared exactly (S32).
 */
function basicMemoryReadGuard(options: GuardOptions, stdinText: string, deny: (reason: string) => never): void {
  let stateDirectory = options.stateDirectory ?? '';
  if (!stateDirectory) {
    const resolved = resolveWorkspace({ explicit: options.workspace ?? '' });
    if (resolved.kind === 'conflict') throw new Error(resolved.reason ?? '');
    if (resolved.kind !== 'resolved' || !resolved.workspace) {
      throw new Error(
        'this session is in no Library workspace, so there is no Desk and no Book is open. ' +
          'Run from inside a workspace, set LIBRARY_WORKSPACE, or create one with `library init <folder>`.',
      );
    }
    stateDirectory = path.join(resolved.workspace, '.claude');
  }
  const raw = stdinText.replace(/^﻿/, '');
  const call = raw.trim() ? (JSON.parse(raw) as unknown) : null;
  const state = basicMemoryDeskState(stateDirectory, options.seat);
  const toolName = asText(strictProperty(call, 'tool_name'));
  // CODEX SPELLS THE SERVER `basic_memory` (S38): it turns a server's hyphens into underscores in every
  // tool name it offers and in a PreToolUse tool_name (measured S37), so a Codex call is judged as the
  // same tool. Only the exact lowercase prefix is rewritten, so the exact-case rule holds, and the
  // "blocks" sentence still quotes the name the harness sent.
  const judgedName = toolName.startsWith(CODEX_BASIC_MEMORY_PREFIX)
    ? BASIC_MEMORY_PREFIX + toolName.substring(CODEX_BASIC_MEMORY_PREFIX.length)
    : toolName;
  // 1.0'S AND 1.1'S TOOLS ARE DENIED BY NAME, before the pin and routing checks, so the sentence says why
  // (kickoffs/s178-r2 row 8, kickoffs/s257).
  if (BASIC_MEMORY_DIRECT_TOOLS.includes(judgedName)) deny(BASIC_MEMORY_1_0_DENIAL);
  const toolInput = strictProperty(call, 'tool_input');
  if (asText(strictProperty(toolInput, 'project_id')) !== state.pin) deny('Virtual Desk requires the pinned project_id.');
  if (hasProperty(toolInput, 'project')) {
    const project = strictProperty(toolInput, 'project');
    if (project !== null && project !== undefined && asText(project).trim()) deny('Virtual Desk does not permit project-name routing.');
  }

  if (BASIC_MEMORY_READERS.includes(judgedName)) {
    deny('Direct shared-content readers and search are suspended pending a return-validating adapter.');
  }
  if (BASIC_MEMORY_WRITERS.includes(judgedName)) {
    if (!isActiveProjectWrite(toolInput, state.projects)) deny('Direct shared writes are limited to an exact open active Project Hub path.');
    if (judgedName === 'mcp__basic-memory__edit_note' && !isEditOperationAllowed(toolInput)) deny(DUPLICATING_EDIT_DENIAL);
    if (judgedName === 'mcp__basic-memory__write_note' && isHubRootWrite(toolInput)) deny(HUB_ROOT_DENIAL);
    return;
  }
  if (judgedName !== 'mcp__basic-memory__list_directory') deny(`Virtual Desk blocks Basic Memory tool '${toolName}'.`);

  const target = asText(strictProperty(toolInput, 'dir_name'));
  if (!isCanonicalDirectory(target)) deny('Virtual Desk requires a canonical directory path.');
  if (['books', 'projects', 'archive/projects'].includes(target)) return;
  // `archive` is NOT allowed wholesale the way `books` is: it would disclose which Books were retired.
  for (const root of [...state.books, ...state.projects]) if (target === root || target.startsWith(`${root}/`)) return;
  deny('That Book or Project is closed, or the directory is outside the safe discovery boundary.');
}

// --- the settings guard (Guard-SettingsIntegrity.ps1) -----------------------------------------------

const SETTINGS_EVENT = 'ConfigChange';
const SETTINGS_FILES = ['settings.json', 'settings.local.json'];

/**
 * A settings file's text as `[IO.File]::ReadAllText | ConvertFrom-Json` reads it, or the sentence it
 * refuses with. Blank text is NULL, not an error, as in the oracle. Two refusals are .NET's own words,
 * because they are decisions JSON.parse would not make -- an empty key, and two keys differing only in
 * case (measured on 5.1, S36). A syntax error is worded by this engine: its sentence is not the oracle's,
 * and the refusal is.
 */
export function readSettingsTree(file: string): { tree: unknown; error: string | null } {
  const bytes = fs.readFileSync(file);
  let text: string;
  if (bytes[0] === 0xff && bytes[1] === 0xfe) text = bytes.subarray(2).toString('utf16le');
  else text = bytes.toString('utf8').replace(/^﻿/, '');
  if (!text.trim()) return { tree: null, error: null };
  let tree: unknown;
  try {
    tree = JSON.parse(text) as unknown;
  } catch (error) {
    return { tree: null, error: (error as Error).message };
  }
  const walk = (value: unknown): string | null => {
    if (Array.isArray(value)) {
      for (const item of value) {
        const found = walk(item);
        if (found) return found;
      }
      return null;
    }
    if (value === null || typeof value !== 'object') return null;
    const seen: string[] = [];
    for (const key of Object.keys(value)) {
      if (key === '') {
        return 'Cannot process argument because the value of argument "name" is not valid. Change the value of the "name" argument and run the operation again.';
      }
      const twin = seen.find((earlier) => earlier.toLowerCase() === key.toLowerCase());
      if (twin !== undefined) {
        return `Cannot convert the JSON string because a dictionary that was converted from the string contains the duplicated keys '${twin}' and '${key}'.`;
      }
      seen.push(key);
    }
    for (const key of Object.keys(value)) {
      const found = walk((value as Record<string, unknown>)[key]);
      if (found) return found;
    }
    return null;
  };
  const refused = walk(tree);
  return refused ? { tree: null, error: refused } : { tree, error: null };
}

function settingsDocument(fields: Record<string, string>): string {
  return JSON.stringify({ hookSpecificOutput: { hookEventName: SETTINGS_EVENT, ...fields } });
}

/**
 * `Guard-SettingsIntegrity.ps1`: a settings file edited DURING a session, refused when it no longer
 * parses, when its hooks block has a shape Claude Code skips, or when it stops registering a
 * load-bearing guard under the event that guard acts on. An optional hook dropped is allowed and said.
 *
 * IT FAILS OPEN, unlike every other guard here, and that is the oracle's own asymmetry: this hook stands
 * between the reader and their own configuration, and a defect that refused every edit would lock them
 * out of the one file that could disable it. So the caller returns silence on a throw.
 *
 * WHICH `.claude/` IT JUDGES is the oracle's rule: the one named, or else the PROGRAM's -- the oracle's
 * `Split-Path -Parent $PSScriptRoot`. `library init` registers this hook in no reader's workspace.
 */
function settingsIntegrityGuard(options: GuardOptions, stdinText: string): string {
  const stateDirectory = options.stateDirectory && options.stateDirectory.trim() ? options.stateDirectory : path.join(programRoot(), '.claude');
  const raw = stdinText.replace(/^﻿/, '');
  const call = raw.trim() ? (JSON.parse(raw) as unknown) : null;
  // `source`, MEASURED, NOT `config_source`, ASSUMED: see the oracle's account of thirteen open days.
  const source = asText(field(call, 'source'));
  if (source !== 'project_settings' && source !== 'local_settings') return '';

  const files = SETTINGS_FILES.map((name) => path.join(stateDirectory, name)).filter((file) => fs.existsSync(file) && fs.statSync(file).isFile());
  if (files.length === 0) {
    return settingsDocument({
      permissionDecision: 'deny',
      permissionDecisionReason: 'That change would leave .claude/ with no settings file, and the Virtual Desk guards are defined there.',
    });
  }
  const trees: unknown[] = [];
  for (const file of files) {
    const read = readSettingsTree(file);
    if (read.error !== null) {
      return settingsDocument({
        permissionDecision: 'deny',
        permissionDecisionReason: `${path.basename(file)} is no longer valid JSON: ${read.error}. The previous settings stay in force; fix the file and save again.`,
      });
    }
    trees.push(read.tree);
  }

  // THE SHAPE BEFORE THE REGISTRATION: a file the harness will not load registers nothing at all. A tree
  // with no `hooks` key is skipped -- settings.local.json may legitimately hold none.
  const shapeFaults: string[] = [];
  trees.forEach((tree, index) => {
    if (!isObject(tree) || !Object.prototype.hasOwnProperty.call(tree, 'hooks') || tree['hooks'] === null) return;
    shapeFaults.push(...claudeHookShapeFaults(tree, path.basename(files[index]!)));
  });
  if (shapeFaults.length) {
    return settingsDocument({
      permissionDecision: 'deny',
      permissionDecisionReason:
        'That change would leave a hooks block Claude Code will not load: ' + shapeFaults.join('; ') + '. A settings file whose hooks block is malformed is skipped ' +
        'ENTIRELY by the harness, so every Virtual Desk guard defined in it would go silent. The previous settings stay in force.',
    });
  }

  const problems = hookRegistrationProblems(trees);
  const blocking = problems.filter((problem) => !problem.optional);
  if (blocking.length) {
    return settingsDocument({
      permissionDecision: 'deny',
      permissionDecisionReason: `That change would disable a load-bearing Virtual Desk guard: ${blocking.map((problem) => problem.detail).join('; ')}. The previous settings stay in force.`,
    });
  }
  const advisory = problems.filter((problem) => problem.optional);
  if (advisory.length) {
    return settingsDocument({ systemMessage: `Settings accepted. Not registered after this change: ${advisory.map((problem) => problem.detail).join('; ')}.` });
  }
  return '';
}

// --- the verb ----------------------------------------------------------------------------------------

import { runCheckpointHook } from './checkpointverb.ts';
import { runComputerUseHook } from './computeruse.ts';

export const HOOK_ACTIONS = ['checkpoint', 'shelf-read', 'shell-shelf-read', 'basic-memory-read', 'settings-integrity', 'desk-context', 'compact-clear', 'search-hit', 'seat-start', 'computer-use'] as const;

/**
 * Run one guard over one payload and return what goes on stdout: a deny document, or '' to allow.
 *
 * EVERY THROW BELOW IS A DENIAL. A guard's stdout is the only thing a harness reads, and an exit with
 * nothing on it is a call the harness lets through.
 */
export function runGuard(action: string, options: GuardOptions, stdinText: string): string {
  // THE ONE GUARD THAT FAILS OPEN: see settingsIntegrityGuard.
  if (action === 'settings-integrity') {
    try {
      return settingsIntegrityGuard(options, stdinText);
    } catch {
      return '';
    }
  }
  let decision = '';
  const deny = (reason: string): never => {
    decision = denyDocument(reason);
    throw new GuardExit();
  };
  try {
    // The Basic Memory guard resolves its own workspace and payload: its order differs from the Shelf
    // guards' (no workspace is a denial, and the Desk is read before the tool is named).
    if (action === 'basic-memory-read') basicMemoryReadGuard(options, stdinText, deny);
    else {
      // A PREFIX THAT NAMES NO TOOL IS A BROKEN REGISTRATION (S38), refused before the workspace is even
      // resolved, as the oracle does: a denial naming a tool that does not exist sends the session nowhere.
      const prefix = options.readerToolPrefix || DEFAULT_READER_PREFIX;
      if (!isReaderPrefix(prefix)) deny(`Virtual Desk failed closed: ${readerPrefixFault(prefix)}`);
      const context = guardContext(options, stdinText, deny);
      if (action === 'shelf-read') shelfReadGuard(context, deny);
      else if (action === 'shell-shelf-read') decision = shellShelfReadGuard(context, deny);
      else throw new Error(`library hook has no guard '${action}'. It has: ${HOOK_ACTIONS.join(', ')}.`);
    }
  } catch (error) {
    if (!(error instanceof GuardExit)) decision = denyDocument(`Virtual Desk failed closed: ${(error as Error).message ?? String(error)}`);
  }
  return decision;
}

/**
 * A HOOK VERB THIS BINARY DOES NOT KNOW FAILS SAFE (PLAN-no-powershell-runtime.md D3, ADR-0064). A Library's
 * registrations can name a verb from another release: written by a newer program and run by an older one after a
 * rollback, or the reverse. Under PreToolUse the call is denied, naming the verb, this binary's version and the
 * remedy, so a guard this binary lacks fails closed rather than letting the tool through unguarded. Under any other
 * event, or for a registration marked `--advisory` (a PreToolUse hook that only informs), it exits 0 and prints
 * nothing, so an unknown hook never dead-ends a session.
 */
function unknownHookVerb(action: string, rest: string[], stdinText: string): string {
  let event: unknown;
  try {
    event = field(JSON.parse(stdinText) as unknown, 'hook_event_name');
  } catch {
    event = undefined;
  }
  if (event !== EVENT || rest.includes('--advisory')) return '';
  const version = releaseTuple()['binary_version'] ?? 'unknown';
  return denyDocument(
    `This Library registers the hook 'library hook ${action}', which Deskpost ${version} does not have, so the call is denied ` +
      'rather than let through unguarded. The hooks were written by another Deskpost release. Run deskpost init <this Library\'s folder> ' +
      'with the installed program to register its own hooks again, or upgrade Deskpost to the release that wrote them.',
  );
}

/** `library hook <guard> [--workspace <p>] [--seat <s>] [--state-directory <d>] [--reader-tool-prefix <p>]`, payload on stdin. */
export function runHookVerb(argv: string[]): { stdout: string; refusal: string | null } {
  const action = argv[0] ?? '';
  // Only a call that names no verb at all is a refusal: it is a person at a prompt, not a registration.
  if (action === '' || action.startsWith('-')) {
    return { stdout: '', refusal: `library hook needs a guard: ${HOOK_ACTIONS.join(' or ')}. Its payload is read from stdin.` };
  }
  let stdinText = '';
  try {
    stdinText = fs.readFileSync(0, 'utf8');
  } catch {
    stdinText = '';
  }
  if (!(HOOK_ACTIONS as readonly string[]).includes(action)) return { stdout: unknownHookVerb(action, argv.slice(1), stdinText), refusal: null };
  // The Desk context hook is not a guard: it orients, never denies, and takes its own arguments.
  if (action === 'desk-context') return { stdout: runDeskContextVerb(argv.slice(1), stdinText), refusal: null };
  // Nor are the ledger clear, the search reminder and the seat-start roster: none ever denies (ADR-0064).
  if (action === 'compact-clear') return { stdout: runCompactClearVerb(argv.slice(1), stdinText), refusal: null };
  if (action === 'search-hit') return { stdout: runSearchHitVerb(argv.slice(1), stdinText), refusal: null };
  if (action === 'checkpoint') return { stdout: runCheckpointHook(argv.slice(1), stdinText), refusal: null };
  if (action === 'seat-start') return { stdout: runSeatStartVerb(argv.slice(1), stdinText), refusal: null };
  if (action === 'computer-use') return { stdout: runComputerUseHook(argv.slice(1), stdinText), refusal: null };
  const parsed = parseArguments(argv.slice(1), tableFor('hook', action));
  return {
    stdout: runGuard(
      action,
      {
        workspace: parsed.options.get('workspace'),
        seat: parsed.options.get('seat'),
        stateDirectory: parsed.options.get('state-directory'),
        readerToolPrefix: parsed.options.get('reader-tool-prefix'),
      },
      stdinText,
    ),
    refusal: null,
  };
}
