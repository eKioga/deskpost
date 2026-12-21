/**
 * The Desk: what is open, at this seat -- and the writes that open and close it.
 *
 * Step 24's fourth port-order group (S14). Two surfaces live here because they are two halves of one
 * subject: `tools/Get-DeskOverview.ps1` reads it and `tools/Set-VirtualDesk.ps1` writes it.
 *
 * THE COSMETIC TIER IS A RULING, NOT A PREFERENCE. This seat is reported in full; every OTHER seat
 * is counts and liveness and nothing else. Another seat's open Books are its business, and listing
 * them here would put material on this reader's Desk that they did not open.
 *
 * EVERY DESK MUTATION IS SERIALIZED, AND IT WAS NOT ALWAYS. The writer took no lock at all, so a
 * cross-seat sweep -- rename, archive, remove -- could scan the Desks while this one was rewriting
 * its own: check-then-act across two processes. The registry lock is the FIRST class in the total
 * order, so taking it here is always safe.
 *
 * AND A DESK WRITE IS NOT AN ENTRY. Opening a Book starts no conversation and displaces none, so the
 * activity record keeps the one it already had; clearing there erased the only record of which
 * conversation was sitting at a launcher-started seat, which has no binding to fall back on.
 */

import * as fs from 'node:fs';
import { goFor, letterGo } from './lettergo.ts';
import * as path from 'node:path';
import type { PsJsonValue } from './psjson.ts';
import { exitBookLock, enterSeatRegistryLock, listStaleRecoveryGuards, type BookLock } from './locks.ts';
import { convertFromShelfCatalogEntry, getShelfBook, readUtf8, shelfCatalogPath, shelfCatalogSections, SLUG_PATTERN, type ShelfBook } from './shelfbook.ts';
import { growingState, isAddressedTo, isStartedBy, isStuckLetter, noteFrontmatter, shelfNotes, WHY_CATEGORIES, type ShelfNoteRow } from './shelfnote.ts';
import { postboxCache } from './postbox.ts';
import { listOutstanding } from './intent.ts';
import { incarnationOf, readSeatIdentityView, seatIncarnation, seatNameHistory, type SeatNameSpan } from './seatincarnation.ts';
import {
  deskFileEntries,
  deskFilePath,
  deskStateDirectory,
  readDeskFileLines,
  resolveSeatName,
  seatDirectoryNames,
  type DeskKind,
} from './seatdesk.ts';
import {
  assertNoMaintenanceBarrier,
  assertSeatClaimHeld,
  getSeatClaimState,
  launcherProofDetail,
  orphanedSeatPhrase,
  readSeatActivity,
  readSeatBinding,
  writeSeatActivity,
} from './seatclaim.ts';
import { powerShellQuoted } from './lifecycle.ts';
import { writeAtomicText } from './fsx.ts';
import { notebookQuarantineInventory } from './notebook.ts';
import { readMarker } from './workspace.ts';
import { openCollection } from './collection.ts';
import { readNotebookLayout, seatNotebookRelative } from './notebooklayout.ts';
import { BOOK_ROOT_ACCEPT_PATTERN, BOOK_ROOT_PATTERN, parseBookRoot, placeOfRoot, rootForPlace, type BookPlace, type BookRootParts } from './places.ts';
import { markerConnection } from './basicmemory.ts';
import { addedDirsStatus } from './seatdirs.ts';
import { seatMessageAddress, seatConversationView, conversationCell, seatConversationRecord as conversationRecord } from './conversation.ts';
import { seatInboundPolicy } from './seatinbound.ts';
import { metadataFor, metadataJson, readSeatMetadata } from './seatmeta.ts';
import { matchingDefaultBooks } from './seatdefaults.ts';
import { deskAuditFacts } from './audit.ts';
import { hubPages } from './hubpages.ts';
// A CYCLE, SAFE AT LOAD (kickoffs/s199-r2 item 1): shelftidy.ts reaches desk.ts through capture.ts, and neither uses the
// other at module level, only inside functions.
import { DEFAULT_TIDY_DAYS, tidyDue } from './shelftidy.ts';
import { asksDeskLine } from './asks.ts';
import { daysBetween, frontCar, localDate, readTrain } from './train.ts';

/** The schema version `Write-LibraryResult -Json` stamps on every helper document. */
const LIBRARY_OUTPUT_SCHEMA = 1;

const PROJECT_ROOT_PATTERN = /^(projects|archive\/projects)\/[a-z0-9][a-z0-9-]*$/;

/** Late rows from checks in the last seven days, shared by the Desk and doctor. No server call. */
export function postboxLateDeliveriesRecent(state: Record<string, unknown>, now = Date.now()): PsJsonValue[] {
  const history = Array.isArray(state['check_history']) ? state['check_history'] : [];
  return history.flatMap(entry => {
    if (!entry || typeof entry !== 'object') return [];
    const age = now - Date.parse(String(entry['at'] ?? ''));
    return Number.isFinite(age) && age >= 0 && age <= 7 * 86400000 && Array.isArray(entry['late_deliveries'])
      ? entry['late_deliveries'] as PsJsonValue[] : [];
  });
}

export interface DeskOptions {
  workspace: string;
  seat?: string | undefined;
}

export class DeskRefusal extends Error {}

function refuse(message: string): never {
  throw new DeskRefusal(message);
}

/** Local metadata only: an active Desk pointer whose Book has since moved to the archive. */
export function archivedSinceOpened(workspace: string, root: string, localBackend: boolean): boolean {
  if (!workspace || !localBackend) return false;
  const parts = splitBookRoot(root);
  return parts.form === 'books' && parts.shelf === 'active' &&
    !fs.existsSync(path.join(workspace, 'collection', 'books', parts.slug, 'wiki', '_book.md')) &&
    fs.existsSync(path.join(workspace, 'collection', 'archive', parts.slug, 'wiki', '_book.md'));
}

/**
 * Local metadata only: an active open collection Book whose pages directory is gone and which is not in the archive
 * either (kickoffs/s160 row 2). Its reads all fail, so the Desk names it rather than listing it as readable.
 */
export function missingSinceOpened(workspace: string, root: string, localBackend: boolean): boolean {
  if (!workspace || !localBackend) return false;
  const parts = splitBookRoot(root);
  return parts.form === 'books' && parts.shelf === 'active' &&
    !fs.existsSync(path.join(workspace, 'collection', 'books', parts.slug, 'wiki')) &&
    !fs.existsSync(path.join(workspace, 'collection', 'archive', parts.slug, 'wiki', '_book.md'));
}

/**
 * A Book `shared promote` moved (kickoffs/s193 row 4; PLAN-many-libraries.md item 13): the line its archived `_moved.md`
 * says, or null when the archived Book has none. Local metadata only.
 */
export function movedNoteLine(workspace: string, slug: string): string | null {
  const file = path.join(workspace, 'collection', 'archive', slug, 'wiki', '_moved.md');
  if (!fs.existsSync(file)) return null;
  return readUtf8(file).split(/\r?\n/).map((line) => line.trim()).find((line) => line !== '' && !line.startsWith('#') && !line.startsWith('---')) ?? null;
}

/** What a Desk entry for a moved Book says: the move, the shared slug, and the one command to open it and to close the old entry. */
function movedEntry(slug: string, says: string, seat?: string): Record<string, PsJsonValue> {
  const target = seat === undefined ? '' : ` --seat ${seat}`;
  return { says, shared: `shared/${slug}`, open: `deskpost basic-memory open ${slug}${target}`, close: `deskpost desk close book ${slug} --location collection${target}` };
}

/**
 * EVERY SEAT IN THIS LIBRARY STILL HOLDING A MOVED BOOK'S OLD ENTRY (item 13): for each archived collection Book with a
 * `_moved.md`, the seats whose Desk files list `books/<slug>`, read from those files and written by nobody.
 */
function movedBooksStillOpen(workspace: string, stateDirectory: string, localBackend: boolean): PsJsonValue[] {
  const archive = path.join(workspace, 'collection', 'archive');
  if (!localBackend || !fs.existsSync(archive)) return [];
  const seats = seatDirectoryNames(stateDirectory);
  const rows: PsJsonValue[] = [];
  for (const slug of fs.readdirSync(archive).sort()) {
    const says = movedNoteLine(workspace, slug);
    if (says === null) continue;
    const holding = seats.filter((one) => {
      try {
        return seatOpenBooks(workspace, one).includes(`books/${slug}`);
      } catch {
        return false;
      }
    });
    for (const seat of holding) rows.push({ book: `books/${slug}`, seat, ...movedEntry(slug, says, seat), seats: [seat] });
  }
  return rows;
}

/**
 * WHO KEEPS AN OPEN SHARED BOOK UP TO DATE (kickoffs/s195 row 3; PLAN-many-libraries.md item 16), from this Library's own
 * copy of its upkeep grant, `internal/shared-upkeep/<slug>.json` (written by `shared upkeep`): each granted `seat_id`
 * under its current name, a retired one named as retired, or "any seat of this Library". Null with no copy, so a Desk
 * with no grant is byte for byte today's (the acceptance matrix compares it with the PowerShell oracle). No server call.
 */
function maintainedBy(workspace: string, stateDirectory: string, slug: string): PsJsonValue[] | null {
  const file = path.join(workspace, 'internal', 'shared-upkeep', `${slug}.json`);
  if (!fs.existsSync(file)) return null;
  let grant: Record<string, unknown>;
  try {
    grant = JSON.parse(readUtf8(file)) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (grant['any_seat'] === true) return ['any seat of this Library'];
  const ids = Array.isArray(grant['seat_ids']) ? grant['seat_ids'].map(String) : [];
  const names = Array.isArray(grant['names']) ? grant['names'].map(String) : [];
  const live = readSeatRegistry(stateDirectory);
  const retired = readSeatRetirementRecords(workspace).records;
  return ids.map((id, at) => {
    const current = live.find((row) => row.seatId === id);
    if (current) return current.seat;
    const former = retired.find((record) => record.seat_id === id);
    return former ? `${former.seat} (retired)` : `${names[at] ?? id} (unknown seat)`;
  });
}

/**
 * AN ORPHANED SEAT, SAID FROM INSIDE ONE LIBRARY (kickoffs/s234): `orphanedSeatPhrase`, with a stale record's release run
 * in `workspace`, as the lifecycle label does, so a reader whose shell resolves another Library releases this one's seat.
 * A live agent's words are unchanged: no release is offered for an agent that may still be running.
 * The path is made absolute, so a hook given a relative --workspace names the Library it resolved, and it is put in by a
 * function, so a `$&` or `$1` in a folder name is text, not replacement syntax.
 */
export function orphanedSeatPhraseIn(claim: { seat: string; agentPid: number; agentAbsent: boolean }, workspace: string): string {
  const phrase = orphanedSeatPhrase(claim);
  if (!claim.agentAbsent || !workspace) return phrase;
  const here = `deskpost seat release ${claim.seat} --workspace ${powerShellQuoted(path.resolve(workspace))} --preflight`;
  return phrase.replace(`deskpost seat release ${claim.seat} --preflight`, () => here);
}

/** What to do about a missing open Book, in the full-text search's words (`fulltext.ts`). */
export function missingBookRepair(slug: string): string {
  return `restore the Book directory, or close it with deskpost desk close book ${slug}`;
}

/**
 * One Book root taken apart. `collection` decides HOW a page is fetched -- shared over MCP, shelf
 * from disk -- and `shelf` is which half of the shared collection it is in. Keeping them separate
 * matters: an archived Book is still shared, and a reader that branched on a single field would have
 * to re-derive one of the two. The grammar is `places.ts`'s since PLAN-basic-memory.md added `shared/`.
 */
export function splitBookRoot(root: string): BookRootParts {
  const parts = parseBookRoot(root);
  if (parts === null || parts.root !== root) refuse('Virtual Desk open-book state is malformed.');
  return parts;
}

/**
 * A bare slug is the pre-symmetry spelling of a SHARED Book: `ConvertTo-BookRoot` answers
 * `books/<slug>`, and `Get-DeskOverview.ps1` and `Set-VirtualDesk.ps1` both read their Desk through
 * it. Until S31 this answered `shelf/<slug>` -- the one copy of the rule in the kernel that disagreed
 * with `reader.ts` and `fulltext.ts`, so a bare `demo` line was reported open on the Shelf while the
 * reader served it from the shared collection. No row had a bare-slug Desk line to show it.
 */
function convertToBookRoot(entry: string): string {
  return entry.includes('/') ? entry : `books/${entry}`;
}

function readStateLines(file: string, pattern: RegExp, label: string, optional = false): string[] {
  if (!fs.existsSync(file)) {
    if (optional) return [];
    refuse(`Virtual Desk configuration is missing ${label}.`);
  }
  const items = deskFileEntries(file);
  for (const item of items) {
    if (!pattern.test(item)) refuse(`Virtual Desk ${label} state is malformed.`);
  }
  if (new Set(items).size !== items.length) refuse(`Virtual Desk ${label} state contains duplicates.`);
  return items;
}

// --- the overview ---------------------------------------------------------------------------------

export function deskOverview(options: DeskOptions): Record<string, PsJsonValue> {
  const workspace = options.workspace;
  const stateDirectory = path.join(workspace, '.claude');
  const resolved = resolveSeatName({ seat: options.seat, stateDirectory });
  if (resolved.status !== 'named') {
    // THE REMEDY THAT REFUSAL NAMES IS THIS COMMAND. The resolver's message ends "List the seats with
    // tools/Get-DeskOverview.ps1", and running it produced that same sentence back -- the reader was
    // sent to the helper that had just refused them. It is still a refusal: no Desk is rendered and
    // the exit code stays non-zero, because the reader asked for their Desk and did not get one.
    // What it now carries is the roster it sent them for.
    refuse(addSeatRosterToRefusal(resolved.message, workspace, stateDirectory));
  }
  const seat = resolved.seat!;

  const deskDirectory = deskStateDirectory(stateDirectory, seat);
  if (!fs.existsSync(deskDirectory)) {
    refuse(
      `Seat '${seat}' has no Desk in this workspace. Create it with ` +
        `deskpost seat start ${seat} --project <project-slug>.`,
    );
  }
  const sharedNotebook = path.join(workspace, 'notebook');
  if (!fs.existsSync(sharedNotebook)) refuse(`Notebook directory not found: ${sharedNotebook}`);
  // WHICH NOTEBOOK IS THIS SEAT'S (ADR-0029). A legacy or fresh workspace still has the shared tree
  // on disk, and the overview describes it as it is; any other shows the seat's own root.
  const layout = readNotebookLayout(workspace);
  const seatOwned = layout.state === 'seat-owned' || layout.state === 'migrating';
  const notebookRelative = seatOwned ? seatNotebookRelative(seat) : 'notebook';
  const notebookRoot = seatOwned ? path.join(workspace, ...notebookRelative.split('/')) : sharedNotebook;

  const openBookRoots = readStateLines(
    deskFilePath(stateDirectory, seat, 'books'),
    BOOK_ROOT_ACCEPT_PATTERN,
    'open-book',
  ).map(convertToBookRoot);
  if (new Set(openBookRoots).size !== openBookRoots.length) refuse('Virtual Desk open-book state contains duplicates.');
  // A BOOK'S LOCATION IS ITS PLACE (PLAN-basic-memory.md step 1): `shelf`, `shared`, and on a local Library
  // `collection` for its own `books/` -- which until 1.1 this reported as `shared`, a Book the Library holds
  // itself described as one it reaches.
  const overviewMarker = readMarker(workspace);
  const overviewLocal = overviewMarker !== null && String(overviewMarker['backend'] ?? '') === 'local';
  const openBooks = openBookRoots.map((root) => {
    const parts = splitBookRoot(root);
    const archived = archivedSinceOpened(workspace, root, overviewLocal);
    const moved = archived ? movedNoteLine(workspace, parts.slug) : null;
    const maintained = parts.form === 'shared' ? maintainedBy(workspace, stateDirectory, parts.slug) : null;
    return {
      slug: parts.slug, location: placeOfRoot(parts, overviewLocal), shelf: parts.shelf, root: parts.root,
      ...(archived ? { archived_since_opened: true } : {}),
      ...(moved !== null ? { moved: movedEntry(parts.slug, moved) } : {}),
      ...(maintained !== null ? { maintained_by: maintained } : {}),
      ...(missingSinceOpened(workspace, root, overviewLocal) ? { state: 'missing', repair: missingBookRepair(parts.slug) } : {}),
    };
  });
  const openProjects = readStateLines(
    deskFilePath(stateDirectory, seat, 'projects'),
    PROJECT_ROOT_PATTERN,
    'open-project',
    true,
  );

  const topicOwners = seatOwned ? new Map<string, Record<string, unknown>>() : readNotebookTopicOwners(workspace);
  const topics: PsJsonValue[] = [];
  let topicArticleCount = 0;
  for (const directory of listDirectories(notebookRoot)) {
    const full = path.join(notebookRoot, directory);
    const articleCount = countMarkdownArticles(full);
    topicArticleCount += articleCount;
    // UNDER ADR-0029 A TOPIC IN THIS SEAT'S ROOT IS THIS SEAT'S, by where it lives.
    const ownerRow = seatOwned ? { scope: 'owned', seat } : topicOwners.get(directory);
    // THE THREE SCOPES AND THE ABSENCE ARE FOUR DIFFERENT ANSWERS, kept apart rather than folded
    // into "not yours". `unmapped` is the one that matters most to act on -- it is what stops a
    // reset outright -- so it is never rendered as though some seat owned it.
    const ownerScope = ownerRow === undefined ? 'unmapped' : String(ownerRow['scope']);
    const ownerSeat = ownerScope === 'owned' ? String(ownerRow!['seat']) : null;
    topics.push({
      folder: directory,
      index_path: `${notebookRelative}/${directory}/_index.md`,
      article_count: articleCount,
      overview: indexOverview(path.join(full, '_index.md')),
      owner_scope: ownerScope,
      owner_seat: ownerSeat,
      // DERIVED FROM THE TWO FIELDS ABOVE so it can never disagree with them, and phrased for a
      // reader rather than as a scope name.
      owner_label:
        ownerScope !== 'owned' ? ownerScope : ownerSeat === seat ? `yours (${ownerSeat})` : `seat ${ownerSeat}`,
    });
  }
  const standaloneArticleCount = (fs.existsSync(notebookRoot) ? fs.readdirSync(notebookRoot, { withFileTypes: true }) : [])
    .filter((item) => item.isFile() && item.name.toLowerCase().endsWith('.md') && item.name !== '_master-index.md')
    .length;

  // THE INVENTORY THE RESET AND THE RESTORE READ, not a second one. Until S17 this file carried its
  // own, and it read `_reset.json` where the reset writes `reset-journal.json`, took its date from a
  // `yyyy-MM-dd` in a directory named `<seat>-yyyyMMdd-HHmmss`, and spelled the fallback source
  // `name` where PowerShell spells it `directory-name` -- three defects no row could see, because
  // no Desk row runs over a fixture holding a quarantine.
  // THIS SEAT'S QUARANTINES ONLY, by the journal's `seat` (kickoffs/s106 row 7c): a Desk is one seat's, and every seat's
  // count read as this seat's. `reset restore --list` still lists them all.
  const quarantineRows = notebookQuarantineInventory(workspace).filter((row) => row.seat === seat);
  const dated = quarantineRows.filter((row) => row.stamp_source !== 'unknown').sort((left, right) =>
    left.stamped_utc < right.stamped_utc ? -1 : left.stamped_utc > right.stamped_utc ? 1 : 0,
  );
  const quarantine: PsJsonValue = {
    count: quarantineRows.length,
    topic_count: quarantineRows.reduce((total, row) => total + row.topics.length, 0),
    oldest: dated.length
      ? {
          name: dated[0]!.name,
          quarantined_by: dated[0]!.seat,
          stamped_utc: dated[0]!.stamped_utc,
          stamp_source: dated[0]!.stamp_source,
          age_days: dated[0]!.age_days,
        }
      : null,
    undated_count: quarantineRows.length - dated.length,
    // NAMED EVEN WHEN THE COUNT IS ZERO. A reader who has just been told there is nothing in
    // quarantine is the one most likely to want to check that for themselves.
    list_route: 'deskpost reset restore --list',
    scope: `seat ${seat}: its own quarantines only; reset restore --list lists every seat's`,
    note: 'Set aside by a reset and still recoverable. Both reads need no seat, unlike this overview.',
  };

  // A capture Book is closed by default, so its notes would otherwise be invisible until the reader
  // happened to remember them. ONLY COUNTS AND THE OLDEST PENDING DATE: note titles and bodies still
  // require opening the Book, exactly as any other Shelf Book's pages do.
  const openShelfSlugs = openBooks.filter((book) => book.location === 'shelf').map((book) => book.slug);
  // THIS SEAT AS THE RECIPIENT RULE SEES IT (kickoffs/s98 row 0): its slug and its registry row's seat_id, read once.
  const self = seatIncarnation(stateDirectory, seat);
  const captureBooks = captureBookRows(workspace).map((book) => {
    const notes = shelfNotes(book);
    const pending = notes.filter((note) => note.review !== 'done');
    const oldestPending = pending
      .filter((note) => note.captured !== 'unknown')
      .sort((left, right) => (left.captured < right.captured ? -1 : left.captured > right.captured ? 1 : 0))[0];
    return {
      slug: book.slug,
      book_root: book.bookRoot,
      is_open: openShelfSlugs.includes(book.slug),
      pending_count: pending.length,
      reviewed_count: notes.length - pending.length,
      oldest_pending: oldestPending ? oldestPending.captured : null,
      // WHY THE PENDING NOTES ARE THERE (S73 row 3b), a count per closed category and one for the rest. No value a
      // writer typed is ever said here: a `why:` outside the category counts as missing.
      pending_by_why: Object.fromEntries(WHY_CATEGORIES.map((category) => [category, pending.filter((note) => note.why === category).length])),
      // NOT FOR A `Closed by: any` BOOK (S85 row 4): capture says no why-missing advice there (S77 row 4), so the count
      // was a nag with no remedy. The Report Inbox is the case.
      ...(book.closedByDeclared === 'any'
        ? {}
        : { pending_why_missing: pending.filter((note) => !(WHY_CATEGORIES as readonly string[]).includes(note.why ?? '')).length }),
      // GROWING (S77 row 2): past the Book's pending count or age, from its own `Growing at:` line or 5 and 7. Then
      // the route, and how many of the pending notes this seat may close. Counts only.
      ...((): Record<string, PsJsonValue> => {
        const state = growingState(book, notes, self);
        return state.growing
          ? { growing: true, growing_route: `library desk open book ${book.slug} --location shelf, then library triage batch`, pending_this_seat_may_close: state.mayClose }
          : { growing: false };
      })(),
      // WHAT `shelf tidy` WOULD MOVE NOW (kickoffs/s199-r2 item 1), by its own rule over the notes read above; last, after
      // every older key. A count only, open or closed: naming the notes still needs the Book open.
      capture_tidy_due: notes.filter((note) => tidyDue(note, DEFAULT_TIDY_DAYS, Date.now())).length,
    };
  });

  // ONE READ OF THE REGISTRY'S FIELDS AND OF THE LETTERS (1.3.8, kickoffs/s96 rows 1 and 4), used for every row below.
  const projection = readSeatMetadata(stateDirectory);
  const absentDefaults = unopenedDefaultBooks(workspace, seat, openBookRoots);
  const letterCounts = pendingLetterCounts(workspace);
  const peerClaim = (name: string) => {
    try { return { state: getSeatClaimState(stateDirectory, name).state }; }
    catch (error) { return { state: 'unknown', problem: (error as Error).message.split('Remove it only')[0]!.trim() }; }
  };
  const otherSeats = seatDirectoryNames(stateDirectory)
    .filter((other) => other !== seat)
    .map((other) => {
      const otherBooks = readStateLines(
        deskFilePath(stateDirectory, other, 'books'),
        BOOK_ROOT_ACCEPT_PATTERN,
        'open-book',
        true,
      );
      const otherProjects = readStateLines(
        deskFilePath(stateDirectory, other, 'projects'),
        PROJECT_ROOT_PATTERN,
        'open-project',
        true,
      );
      const activity = readSeatActivity(stateDirectory, other);
      // ONE READ, USED TWICE. Two calls could disagree, which is exactly what the derived field
      // below exists to make impossible.
      const claim = peerClaim(other);
      return {
        seat: other,
        open_book_count: otherBooks.length,
        open_project_count: otherProjects.length,
        // THREE STATES, NOT A BOOLEAN. `orphaned` -- the bound agent still running with its claim
        // holder gone -- used to report as unclaimed, which reads as "that seat is finished" and is
        // the opposite of true.
        claim_state: claim.state,
        claimed: claim.problem ? null : claim.state !== 'free',
        ...(claim.problem ? { problem: claim.problem } : {}),
        last_activity_advisory: activity && 'last_seen_utc' in activity ? String(activity['last_seen_utc']) : null,
        // THE NAME A PEER ANSWERS TO (kickoffs/s79 row 2, plan section 2), only while it is held, from the same claim
        // read: a seat finds its peers here rather than by guessing from ListAgents. A Codex peer has no inbox, and
        // says so instead.
        ...(seatMessageAddress(stateDirectory, other, claim.state) as Record<string, PsJsonValue>),
        // ITS INBOUND POLICY, while held (1.3.1, kickoffs/s79 row 3), in its own file's words.
        ...(claim.state === 'held' ? { inbound_policy: seatInboundPolicy(stateDirectory, other) } : {}),
        // ITS PENDING LETTERS, AS A NUMBER (1.3.8, kickoffs/s96 row 4), by today's recipient rule; never a title.
        pending_letters: letterCounts.get(other) ?? 0,
      };
    });

  // ONE READ OF THE CLAIM, USED FOR EVERY FIELD: a `bound_utc` beside an `agent_pid` taken from a
  // different read is two answers pretending to be one.
  const thisClaim = getSeatClaimState(stateDirectory, seat);
  const thisActivity = readSeatActivity(stateDirectory, seat);
  const conversation = seatConversationView(stateDirectory, seat);
  // THE LAUNCHER PROOF, READ ONCE (kickoffs/s98 row G): `unchecked` is a run whose own walk and CLAUDE_PID both left
  // nothing to look at, which the note below says rather than leaving it blank.
  // AND `other-agent` (kickoffs/s104 row 4): the launcher holds this seat for an agent that is not this one, named by pid.
  const launcherDetail =
    resolved.source === 'environment' && thisClaim.state === 'held' ? launcherProofDetail(stateDirectory, seat) : { outcome: 'not-held' as const, agentPid: null };
  const launcherProof = launcherDetail.outcome;
  const launcherHeld = launcherProof === 'held';
  const thisSeat: Record<string, PsJsonValue> = {
    seat,
    // WHICH OF THE THREE SOURCES ANSWERED. A seat named by LIBRARY_SEAT is a name and not a verified
    // binding, and the reader is told that on every prompt of such a session.
    seat_source: resolved.source ?? '',
    claim_state: thisClaim.state,
    claimed: thisClaim.state !== 'free',
    // A LAUNCHER-HELD SEAT SAYS SO HERE TOO (the S60 report, #1), in the field that already carries the claim's story,
    // so `this_agent: false` -- no ADR-0018 binding -- is not read as "this seat is not yours".
    state_note:
      // A STALE RECORD IS NOT REPAIRED BY RE-ENTERING (kickoffs/s234): its agent is in no process list, so the note
      // names the release preview; the seat stays orphaned, and every write refuses, until that release is approved.
      thisClaim.state === 'orphaned'
        ? thisClaim.agentAbsent
          ? `seat '${seat}' ${orphanedSeatPhraseIn(thisClaim, workspace)}`
          : `agent ${thisClaim.agentPid} alive, claim holder gone; re-enter this seat to repair it`
        : launcherHeld
          ? 'held for this session by the deskpost launcher that started it; there is nothing to bind'
          : launcherProof === 'unchecked'
            ? 'could not check the launcher from this process: no agent above it and none named by CLAUDE_PID, so this seat reads as named by LIBRARY_SEAT'
            : launcherProof === 'other-agent'
              ? `held by the deskpost launcher for another agent (pid ${launcherDetail.agentPid ?? 'unknown: the launcher has no agent child this process can see'})`
              : '',
    agent_pid: thisClaim.agentPid,
    agent_start_utc: thisClaim.agentStartUtc,
    bound_utc: thisClaim.boundUtc,
    // THE REGISTRY ROW'S ID, IN EVERY CLAIM STATE (kickoffs/s106 row 7a): the binding's was null for a free seat and could
    // name an earlier incarnation's; the claim's stays only where the registry carries no valid id.
    seat_id: self.seatId || thisClaim.seatId,
    binding_state: thisClaim.bindingState,
    binding_stale: thisClaim.bindingStale,
    this_agent: thisClaim.thisAgent,
    last_activity_advisory:
      thisActivity && 'last_seen_utc' in thisActivity ? String(thisActivity['last_seen_utc']) : null,
    session_id: conversation.session_id,
    conversation_source: conversation.conversation_source,
    recorded_utc: conversation.recorded_utc,
    title: conversation.title,
    title_status: conversation.title_status,
    title_note: conversation.title_note,
    entry_action: conversation.entry_action,
    entry_note: conversation.entry_note,
    // THE FOLDERS THIS SEAT IS STARTED WITH (1.2.5, ADR-0061), each with whether it is there now. A record that cannot be
    // read is an empty list here; `seat dirs` and `seat start` say why.
    added_dirs: (() => {
      try {
        return addedDirsStatus(stateDirectory, seat) as unknown as PsJsonValue;
      } catch {
        return [];
      }
    })(),
  };
  // THE NAME THIS SEAT'S SESSION ANSWERS TO (1.2.6), only while held, as `seat status` says it. A Codex seat has no
  // inbox, so it has no `message_name` here; `seat status` says why.
  const address = seatMessageAddress(stateDirectory, seat, thisClaim.state);
  if ('message_name' in address) thisSeat['message_name'] = address.message_name ?? null;
  if (address.assistant) thisSeat['assistant'] = address.assistant;
  // ITS INBOUND POLICY, only while held (1.3.1, kickoffs/s79 row 3, ruling 3): what the seat's own file says, never the
  // effective value, which managed and user settings and both sessions' permission modes also decide.
  if (thisClaim.state === 'held') thisSeat['inbound_policy'] = seatInboundPolicy(stateDirectory, seat);
  // ITS PENDING LETTERS, HELD OR NOT (kickoffs/s236 row 16): the count `seat cards` gives every seat, by the same rule,
  // with no title or text; `letters_for_this_seat` keeps its detail for the held seat alone.
  thisSeat['pending_letters'] = pendingLetterCounts(workspace).get(seat) ?? 0;
  // THE LETTERS WAITING FOR THIS SEAT (kickoffs/s79 row 2, ADR-0062), only while it is held: its pending notes addressed
  // to it by the recipient predicate (kickoffs/s98 row 0), in any capture Book, and no other seat's. Counts and the oldest date only, as the capture
  // Books above are said: a letter's title and text still need its Book opened.
  const pendingNotes = pendingCaptureNotes(workspace);
  const lettersForThisSeat: PsJsonValue | null = ((): PsJsonValue | null => {
    if (thisClaim.state !== 'held') return null;
    const mine = pendingNotes.filter(({ book, note }) => book.takesLetters === true && isAddressedTo(note, self));
    const tally = letterTally(mine);
    // FROM OTHER LIBRARIES (kickoffs/s123 row 4; plan item 6): those of them filed from the Postbox, in the same count,
    // with each sending Library named by its card (its id where it gave none). After every older key, only when any.
    const foreign = mine.filter(({ note }) => isFromAnotherLibrary(note));
    const withGo = mine.filter(({ note }) => letterGo(readUtf8(note.fullPath), String(overviewMarker?.['id'] ?? '')) !== null).length;
    return tally.count
      ? {
          count: tally.count,
          by_book: tally.byBook,
          oldest_pending: tally.oldest,
          // THE ONE-LINE LIST MADE FOR IT (kickoffs/s159 row 4): this seat's open letters, each read through the validated reader.
          // It lists only from an open letters Book, so a closed one is opened first (kickoffs/s290 row 4), as it refuses.
          route: openBookRoots.includes('shelf/letters') ? 'deskpost letters list' : 'deskpost desk open book letters --location shelf',
          // STUCK (kickoffs/s99 row 4, ruling 2), the last key: its department letters older than their own Book's age.
          stuck: mine.filter(({ book, note }) => isStuckLetter(note, book)).length,
          ...(foreign.length
            ? { from_other_libraries: { count: foreign.length, libraries: [...new Set(foreign.map(({ note }) => note.fromLibraryCard || note.fromLibraryId || ''))].sort() } }
            : {}),
          ...(withGo ? { with_go: withGo } : {}),
        }
      : { count: 0 };
  })();
  // THE LETTERS THIS SEAT SENT THAT ARE STILL PENDING (kickoffs/s99 row 4, ruling 2), only while it is held:
  // the ones it started (`isStartedBy`; a route stays its first asker's). A letter also addressed
  // to this seat is counted above only, so `letters_for_this_seat.count` keeps meaning the letters this seat may close.
  const lettersFromThisSeat: PsJsonValue | null = ((): PsJsonValue | null => {
    if (thisClaim.state !== 'held') return null;
    const tally = letterTally(pendingNotes.filter(({ book, note }) => book.takesLetters === true && note.forSeat !== null && isStartedBy(note, self) && !isAddressedTo(note, self)));
    return tally.count ? { count: tally.count, by_book: tally.byBook, oldest_pending: tally.oldest } : { count: 0 };
  })();
  // THE POSTBOX, FROM ITS CACHE AND THE LETTERS HERE ALONE (kickoffs/s123 row 4; plan item 6): no server is called, so the
  // overview stays synchronous. Only for a Library with a Postbox; a cache that cannot be read says nothing.
  const postbox = ((): Record<string, PsJsonValue> | null => {
    try {
      const { state, outbox } = postboxCache(workspace);
      if (state === null) return null;
      const reports = pendingNotes.filter(({book}) => book.slug === 'reports').map(({note}) => ({note,fields:noteFrontmatter(readUtf8(note.fullPath))}));
      const received = pendingNotes.filter(({ book, note }) => book.takesLetters === true && isFromAnotherLibrary(note));
      const marked = (key: string) => received.filter(({ note }) => noteFrontmatter(readUtf8(note.fullPath)).get(key) === 'true').length;
      return {
        reports_unsent:outbox.filter(e=>e.book==='reports' && e.state==='unsent').length,
        reports_held:outbox.filter(e=>e.book==='reports' && e.state==='unsent' && !!e.held).length,
        reports_awaiting_sender:reports.filter(r=>r.fields.get('awaiting_sender')==='true').length,
        reports_awaiting_outcome:reports.filter(r=>r.fields.has('delivery_id') && !isFromAnotherLibrary(r.note)).length,
        unexpected_reports:reports.filter(r=>r.fields.get('unexpected_report')==='true').length,
        controls_deferred:Array.isArray(state['controls_deferred'])?state['controls_deferred'].length:0,
        controls_refused:Array.isArray(state['controls_refused'])?state['controls_refused'].length:0,
        filed_conflicts_count:Array.isArray(state['filed_conflicts'])?(state['filed_conflicts'] as {disposition:unknown}[]).filter(row=>row.disposition===null).length:0,
        records_incomplete:listOutstanding(workspace).length,
        outcome_letters_pending:pendingNotes.filter(({book,note})=>book.slug==='letters' && isFromAnotherLibrary(note) && isAddressedTo(note,self) && noteFrontmatter(readUtf8(note.fullPath)).has('closes_delivery_id')).length,
        ...((state['reports_triager'] as {library_id?:string}|null)?.library_id && (state['reports_triager'] as {library_id:string}).library_id !== state['library_id'] && reports.some(r=>!r.fields.has('delivery_id') && (!r.note.fromLibraryId || r.note.fromLibraryId === r.note.localLibraryId)) ? {send_pending_route:'deskpost reports send-pending --preflight'} : {}),
        last_check: (state['last_check'] as PsJsonValue | undefined) ?? null,
        late_deliveries_recent: postboxLateDeliveriesRecent(state),
        unreachable_since: (state['unreachable_since'] as PsJsonValue | undefined) ?? null,
        waiting_to_send: outbox.filter((entry) => entry.state === 'unsent').length,
        could_not_send: outbox.filter((entry) => entry.state === 'refused').length,
        received_from_other_libraries: received.length,
        undeliverable: marked('stale_delivery'),
        damaged: marked('postbox_damaged'),
      };
    } catch {
      return null;
    }
  })();
  // NEVER BLANK, in the words the picker's own column uses. A blank here reads as an untitled
  // conversation and cannot be told from an old client, a pruned history or a redirected config dir.
  thisSeat['conversation_line'] = conversationCell(conversation);
  // AND WHETHER THAT CONVERSATION IS THIS ONE, which is the difference between "your seat last held
  // X" and "you are X".
  // A LAUNCHER-HELD SEAT HAS NO BINDING (S85 row 4, ruling 5), so the binding rule said false of the very conversation
  // that ran this. There the recorded conversation is matched by session id against Claude Code's own
  // CLAUDE_CODE_SESSION_ID; a bound seat keeps the binding rule. The field keeps its name: the dashboard reads it.
  // The recorded assistant chooses its own conversation id, even when both harness variables are inherited.
  const thisSessionId = (conversation.assistant === 'codex'
    ? process.env['CODEX_THREAD_ID'] ?? ''
    : process.env['CLAUDE_CODE_SESSION_ID'] ?? '').trim();
  thisSeat['is_this_conversation'] = launcherHeld
    ? thisSessionId !== '' && conversation.session_id === thisSessionId
    : thisClaim.thisAgent && conversation.conversation_source === 'binding';
  // AN EARLIER BINDING ON A LAUNCHER-HELD SEAT IS LABELLED (PLAN-one-step-upgrade.md small fix 9; the Report "the Desk
  // calls a launcher-held seat's binding stale and not this agent's"). The launcher's claim makes the seat this
  // session's, so a binding record left by an earlier conversation is not used: its fields move under
  // `previous_binding`, and the top-level ones read null rather than "stale, not this agent". NULL WHETHER OR NOT ONE
  // EXISTS (kickoffs/s98 row G, ruling 3): with none they read 0, "" and false, a binding's values for a seat that has
  // none; and the agent's pid and start time are the binding's too, so they go with it (after the older keys).
  if (launcherHeld) {
    if (thisClaim.bindingState !== '') {
      thisSeat['previous_binding'] = {
        bound_utc: thisSeat['bound_utc'] ?? null,
        binding_state: thisSeat['binding_state'] ?? null,
        binding_stale: thisSeat['binding_stale'] ?? null,
        this_agent: thisSeat['this_agent'] ?? null,
        note: "an earlier conversation's binding record; not used while the deskpost launcher holds this seat",
        agent_pid: thisSeat['agent_pid'] ?? null,
        agent_start_utc: thisSeat['agent_start_utc'] ?? null,
      };
    }
    for (const key of ['agent_pid', 'agent_start_utc', 'bound_utc', 'binding_state', 'binding_stale', 'this_agent']) thisSeat[key] = null;
  }
  // ITS CARD, DEPARTMENT, ROLE AND TEMPLATE (1.3.8, kickoffs/s96 row 1, ADR-0069), through the one validated projection,
  // after every existing key: null where absent, and a value that does not validate reads as absent (doctor names it).
  const own = metadataFor(projection, seat);
  Object.assign(thisSeat, metadataJson(own));
  // THIS SEAT'S DIRECTORY FACTS (1.3.8, kickoffs/s96 row 4, ruling 6): its department and role, the department's
  // orchestrator with its liveness, and the department's seat and open counts. Numbers and liveness, the cosmetic tier;
  // `seat cards` has the cards.
  const ownDepartment = own.department === null ? null : projection.departments.find((view) => view.department === own.department) ?? null;
  const claimStateOf = (name: string): string => (name === seat ? thisClaim.state : peerClaim(name).state);
  const directory: Record<string, PsJsonValue> = {
    department: own.department,
    role: own.role,
    orchestrator:
      ownDepartment?.orchestrator
        ? ((): Record<string, PsJsonValue> => {
            const name = ownDepartment.orchestrator!;
            const state = claimStateOf(name);
            const address = seatMessageAddress(stateDirectory, name, state);
            return { seat: name, open: state === 'held', message_name: state === 'held' && 'message_name' in address ? address.message_name ?? null : null };
          })()
        : null,
    seats: ownDepartment ? ownDepartment.seats.length : null,
    open: ownDepartment ? ownDepartment.seats.filter((name) => claimStateOf(name) === 'held').length : null,
    // THE DEPARTMENT'S STUCK LETTERS (kickoffs/s99 row 4, ruling 2), the last key, for its orchestrator only: its pending
    // letters in every Book that takes letters, past their own Book's age, whatever seat they now name (a route keeps
    // `for_department`). Null for any other seat, as `seats` and `open` are with no department.
    stuck_letters:
      ownDepartment !== null && ownDepartment.orchestrator === seat
        ? pendingNotes.filter(({ book, note }) => book.takesLetters === true && note.forDepartment === own.department && isStuckLetter(note, book)).length
        : null,
  };

  // THE AUDIT COUNTS (kickoffs/s112 ruling 6), only when the Library has a department `audit` with a destination; a
  // failure says nothing rather than refuse the overview.
  const auditTargetOf = (book: { slug: string; location: string; shelf: string }): string | null =>
    book.shelf !== 'active' ? null : book.location === 'shelf' ? `shelf/${book.slug}` : book.location === 'collection' ? `collection/${book.slug}` : null;
  let auditFacts: ReturnType<typeof deskAuditFacts> = null;
  try {
    const openTargets = [...openBooks.map(auditTargetOf).filter((target): target is string => target !== null), ...openProjects.map(String)];
    auditFacts = deskAuditFacts(workspace, projection, seat, openTargets);
  } catch {
    auditFacts = null;
  }
  const dueProjects = auditFacts === null ? [] : openProjects.map(String).filter((project) => auditFacts!.dueTargets.has(project));
  // EACH OPEN HUB'S PAGES, MEASURED (kickoffs/s125 row 2; ADR-0082): sizes, kinds, limits and `_project`'s ticked Now and
  // Next counts, read from a local collection's files on this call; null on a shared backend. Names and numbers only.
  const hubPageRows = hubPages(workspace, openProjects.map(String));
  if (Array.isArray(hubPageRows)) for (const value of hubPageRows) {
    const row = value as Record<string, PsJsonValue>;
    if (row['page'] === '_project' && row['over'] === true) row['remedy'] = `deskpost hub tidy ${row['hub']} --preflight`;
  }
  // THE WEEK'S ASKS (kickoffs/s166 row 3): the newest `deskpost asks --write` count as one line, absent with none. The
  // Desk reads it and never runs the count.
  const asksThisWeek = asksDeskLine(workspace);
  const { guards: staleRecoveryGuards, unreadable: recoveryGuardsUnreadable } = listStaleRecoveryGuards(workspace);
  let trainRead: ReturnType<typeof readTrain> = null, trainError: string | null = null;
  try { trainRead = readTrain(workspace); }
  catch (error) { trainError = error instanceof Error ? error.message : String(error); }
  // THE TRAIN ONLY FOR SEATS ON IT (kickoffs/s236 row 16): the register has no owner field, so the train is the department
  // of the seat that opened its front car, fixed when the car opens (`opened_by`), and a seat of another department (a
  // games seat beside the Deskpost train) is not shown it. An open car opened before `opened_by` takes the seat that last
  // changed the register as its keeper (kickoffs/s239 row 3). No open car, or a keeper with no department, leaves it
  // shown to every seat as before.
  const front = trainRead === null ? null : frontCar(trainRead);
  const opener = trainRead === null || front === null ? undefined : front.opened_by ?? trainRead.changed_by;
  const keeperDepartment = opener === undefined ? null : metadataFor(projection, opener).department;
  const onTrain = keeperDepartment === null || opener === seat || own.department === keeperDepartment;
  const trainRecord = onTrain ? trainRead : null;
  const train: Record<string, PsJsonValue> | null = trainError !== null ? { unreadable: trainError } : trainRecord === null ? null : {
    changed_at: trainRecord.changed_at,
    open_items: trainRecord.items.filter(item => item.status === 'open').length,
    handbacks_since: captureBookRows(workspace).filter(book => book.slug === 'letters').flatMap(book => {
      const reviewed = path.join(path.dirname(book.notesPath), 'reviewed');
      const folders = fs.existsSync(reviewed) ? [reviewed, ...fs.readdirSync(reviewed, { recursive: true, encoding: 'utf8' })
        .map(name => path.join(reviewed, name)).filter(folder => fs.statSync(folder).isDirectory())] : [];
      return [book.notesPath, ...folders].flatMap(notesPath => shelfNotes({ ...book, notesPath }));
    }).filter(note => isAddressedTo(note, self) && note.title.includes(' handback: ') && Date.parse(note.captured) > Date.parse(trainRecord.changed_at)).length,
    // THE FRONT CAR AND THE WEEK'S ARRIVALS (kickoffs/s184 row 2): local dates, counted from today's local date.
    ...(() => {
      const today = localDate(), front = frontCar(trainRecord);
      return {
        front_car: front === null ? null : { place: front.place, opened: front.opened, days_open: Math.max(0, daysBetween(front.opened, today)) },
        cars_arrived_last_7_days: (trainRecord.cars ?? []).filter(car => car.arrived !== null && daysBetween(car.arrived, today) >= 0 && daysBetween(car.arrived, today) < 7).length,
      };
    })(),
  };

  const bookHistory = readBookHistory(path.join(deskDirectory, '.book-history.json'));
  const stillOpen = movedBooksStillOpen(workspace, stateDirectory, overviewLocal);
  return {
    schema: LIBRARY_OUTPUT_SCHEMA,
    operation: 'Desk Overview',
    workspace,
    // WHICH LIBRARY THIS IS (kickoffs/s121 row 8): its id and its card, null until one is set. A label, never an address.
    library: libraryOfMarker(readMarker(workspace)),
    seat,
    this_seat: thisSeat,
    ...(lettersForThisSeat !== null ? { letters_for_this_seat: lettersForThisSeat } : {}),
    ...(lettersFromThisSeat !== null ? { letters_from_this_seat: lettersFromThisSeat } : {}),
    // THE LIST FOR THEM (kickoffs/s236 row 7), beside the count and not inside it, whose shape stays count, by_book and
    // oldest_pending; only while any are pending.
    ...(lettersFromThisSeat !== null && Number((lettersFromThisSeat as Record<string, PsJsonValue>)['count']) > 0 ? { letters_from_this_seat_route: 'deskpost letters list --sent' } : {}),
    ...(asksThisWeek !== null ? { asks_this_week: asksThisWeek } : {}),
    ...(train !== null ? { train } : {}),
    ...(staleRecoveryGuards.length ? { stale_recovery_guards: staleRecoveryGuards } : {}),
    ...(recoveryGuardsUnreadable !== null ? { recovery_guards_unreadable: recoveryGuardsUnreadable } : {}),
    ...(postbox !== null ? { postbox, this_library: (() => {
      const state=postboxCache(workspace).state!;
      const pin=state['reports_triager'] as Record<string,PsJsonValue> | null;
      const conflict=state['reports_triager_conflict'] as {claimants?:PsJsonValue[]} | null;
      const triager:PsJsonValue=conflict ? {conflict:conflict.claimants ?? []} : pin?.['library_id']===state['library_id'] ? 'self' : pin ? {library_id:pin['library_id'] ?? null,library_card:(state['entries_seen'] as {library_id:string;library_card:string}[] | undefined)?.find(e=>e.library_id===pin['library_id'])?.library_card ?? null,seat:pin['seat'] ?? null,source:pin['source'] ?? null} : null;
      return {...libraryOfMarker(readMarker(workspace)),reports_triager:triager};
    })() } : {}),
    other_seats: otherSeats,
    directory,
    ...(auditFacts !== null && auditFacts.auditsDue !== null ? { audits_due: auditFacts.auditsDue } : {}),
    seat_consistency: seatRegistryConsistency(workspace, stateDirectory),
    ...(absentDefaults.length ? { default_books_not_open: defaultBooksLine(absentDefaults) } : {}),
    open_books: auditFacts === null ? openBooks : openBooks.map((book) => (auditFacts!.dueTargets.has(auditTargetOf(book) ?? '') ? { ...book, audit_due: true } : book)),
    ...(bookHistory.length ? { book_open_history: bookHistory } : {}),
    ...(stillOpen.length ? { moved_books_still_open: stillOpen } : {}),
    open_projects: openProjects,
    ...(dueProjects.length ? { audit_due_projects: dueProjects } : {}),
    hub_pages: hubPageRows,
    capture_books: captureBooks,
    notebook: {
      path: notebookRoot,
      topic_count: topics.length,
      article_count: topicArticleCount + standaloneArticleCount,
      topics,
      standalone_article_count: standaloneArticleCount,
      // NOT PART OF `topic_count` OR `article_count` ABOVE, and kept a level down so it cannot be
      // read as one. Those describe what is IN notebook/; this describes what a reset took OUT of it.
      quarantine,
      // SAID ONLY WHILE IT IS TRUE: a half-moved Notebook is the one state the reader must hear about
      // from the overview, because every Notebook verb refuses until it is resolved.
      ...(layout.state === 'migrating'
        ? { migration: "A Notebook migration is in progress and has not completed; every Notebook verb refuses until 'library migrate --resume' finishes it or '--rollback' undoes it." }
        : {}),
      // THE LAYOUT, SAID ONLY WHEN WRITES WILL REFUSE (S67, two seats' Reports): a legacy Notebook refused every
      // Notebook write, and the overview said nothing until one did. Absent in the ordinary case, as `migration` is,
      // so the overview's differential row is unchanged there.
      ...(layout.state === 'legacy' || layout.state === 'migrating'
        ? {
            layout: layout.state,
            write_note:
              layout.state === 'legacy'
                ? `This Library's Notebook is still in the shared layout ADR-0029 retires (${layout.legacy.join('; ')}), so every Notebook write refuses. Run 'deskpost migrate --preflight' to see what moving it takes; every other session must be closed first.`
                : "Every Notebook write refuses until 'deskpost migrate --resume' finishes the migration or '--rollback' undoes it.",
          }
        : {}),
    },
    scope:
      'Read-only local state: Virtual Desk lists, Notebook indexes, the Notebook topic-ownership record, ' +
      'the names and reset journals of the quarantine directories under internal/, ' +
      'capture-Book note counts, the seat registry ' +
      'against the seat directories and the retirement records in internal/seat-archive/, and -- for ' +
      "THIS seat only -- its claim, its binding, and the head of its last conversation's transcript. " +
      "No Book or Project page content was read, and no other seat's conversation was looked up." +
      (Array.isArray(hubPageRows) && hubPageRows.length
        ? " Exception: each open Hub's pages were read to measure their sizes and count _project's ticked Now and Next items; only those names and numbers are returned."
        : ''),
    shared_library_write: false,
  };
}

function listDirectories(root: string): string[] {
  if (!fs.existsSync(root)) return [];
  return fs
    .readdirSync(root, { withFileTypes: true })
    .filter((item) => item.isDirectory())
    .map((item) => item.name)
    .sort((left, right) => (left < right ? -1 : left > right ? 1 : 0));
}

function countMarkdownArticles(root: string): number {
  let count = 0;
  const walk = (directory: string): void => {
    for (const item of fs.readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, item.name);
      if (item.isDirectory()) walk(full);
      else if (item.isFile() && item.name.toLowerCase().endsWith('.md') && item.name !== '_index.md') count += 1;
    }
  };
  if (fs.existsSync(root)) walk(root);
  return count;
}

/** The first prose paragraph of a topic index, capped. Headings, quotes and lists are not prose. */
function indexOverview(indexPath: string): string | null {
  if (!fs.existsSync(indexPath)) return null;
  const parts: string[] = [];
  let started = false;
  for (const rawLine of readUtf8(indexPath).replace(/\r\n/g, '\n').split('\n')) {
    const line = rawLine.trim();
    if (!line) {
      if (started) break;
      continue;
    }
    if (line.startsWith('#') || line.startsWith('>') || /^[-*]\s/.test(line) || /^\d+\.\s/.test(line)) continue;
    started = true;
    parts.push(line);
  }
  if (!parts.length) return null;
  const overview = parts.join(' ');
  return overview.length > 300 ? overview.substring(0, 297).replace(/\s+$/, '') + '...' : overview;
}

/**
 * The ownership record, keyed by topic. FAILS CLOSED on anything it cannot parse, because empty is
 * the DANGEROUS reading: reset would then see no owners and conclude every topic was unmapped.
 */
function readNotebookTopicOwners(workspace: string): Map<string, Record<string, unknown>> {
  const file = path.join(workspace, 'internal', 'notebook-topic-owners.json');
  const owners = new Map<string, Record<string, unknown>>();
  if (!fs.existsSync(file)) return owners;
  let parsed: { topics?: unknown };
  try {
    parsed = JSON.parse(readUtf8(file)) as { topics?: unknown };
  } catch (error) {
    throw new Error(
      `The Notebook ownership record at ${file} is not valid JSON: ${(error as Error).message}. ` +
        'Repair it before resetting anything.',
    );
  }
  if (!('topics' in parsed)) throw new Error(`The Notebook ownership record at ${file} has no 'topics' list.`);
  for (const entry of Array.isArray(parsed.topics) ? (parsed.topics as Record<string, unknown>[]) : []) {
    for (const required of ['topic', 'scope']) {
      if (!(required in entry)) throw new Error(`A topic entry in ${file} has no '${required}' field.`);
    }
    const topic = String(entry['topic']);
    if (!SLUG_PATTERN.test(topic)) throw new Error(`The ownership record names a malformed topic '${topic}'.`);
    const scope = String(entry['scope']);
    if (!['owned', 'shared', 'excluded'].includes(scope)) {
      throw new Error(`Topic '${topic}' has scope '${scope}'; expected one of owned, shared, excluded.`);
    }
    if (scope === 'owned' && !('seat' in entry)) throw new Error(`Topic '${topic}' is owned and names no seat.`);
    if (owners.has(topic)) throw new Error(`The Notebook ownership record at ${file} names the same topic twice.`);
    owners.set(topic, entry);
  }
  return owners;
}

type CaptureBookRow = ShelfBook;

/**
 * Every capture-enabled Book the catalog names, whose pages directory exists. Read by the one entry grammar
 * (`convertFromShelfCatalogEntry`, S77 row 2), so its seat rule and `Growing at:` thresholds come with it.
 */
export function captureBookRows(workspace: string): CaptureBookRow[] {
  const catalogFile = shelfCatalogPath(workspace);
  if (!fs.existsSync(catalogFile)) return [];
  const books: CaptureBookRow[] = [];
  for (const section of shelfCatalogSections(readUtf8(catalogFile))) {
    if (!/^[ \t]*-[ \t]+\*\*Kind:\*\*[ \t]+capture[ \t]*$/m.test(section.body)) continue;
    const pathMatch = /^[ \t]*-[ \t]+\*\*Path:\*\*[ \t]+shelf\/([a-z0-9][a-z0-9-]*)[ \t]*$/m.exec(section.body);
    if (!pathMatch) continue;
    const slug = pathMatch[1]!;
    const wikiPath = path.join(workspace, 'shelf', slug, 'wiki');
    if (!fs.existsSync(wikiPath)) continue;
    books.push(convertFromShelfCatalogEntry({ workspace, slug, title: section.title, body: section.body, bookRoot: `shelf/${slug}` }));
  }
  return books.sort((left, right) => (left.slug < right.slug ? -1 : left.slug > right.slug ? 1 : 0));
}

/**
 * THIS SEAT'S PENDING LETTERS, AS PAGE NAMES (kickoffs/s108 ruling 3; ADR-0071): `<book>/notes/<page>` for each pending
 * note addressed to the seat by the one recipient predicate, in the Books that take letters only, sorted OLDEST FIRST
 * BY ARRIVAL: the note's `captured` instant, then the page name. A page name is `<local date>-<title>`, so two letters
 * of one day sort by title, not by time (deskpost-desk's letter of 2026-10-09); the last here is the newest that
 * arrived. Read for the Desk hook's letter line and its ledger key, and for `seat enter`'s count: never a title or a
 * sender. A note whose address is malformed is no seat's.
 */
export function pendingLetterPagesForSeat(workspace: string, seat: string): string[] {
  const stateDirectory = path.join(workspace, '.claude');
  const self = seatIncarnation(stateDirectory, seat, readSeatIdentityView(stateDirectory));
  const pages: { page: string; captured: string }[] = [];
  for (const book of captureBookRows(workspace)) {
    if (!book.takesLetters) continue;
    for (const note of shelfNotes(book)) {
      if (note.review === 'done' || !note.forSeat || note.malformed.length) continue;
      // `unknown` (no captured line) sorts before every instant, so a note with no stamp is never taken as the newest.
      if (isAddressedTo(note, self)) pages.push({ page: `${book.slug}/${note.page}`, captured: note.captured === 'unknown' ? '' : note.captured });
    }
  }
  const byName = (left: string, right: string): number => {
    const a = left.replace(/^[^/]+\//, '');
    const b = right.replace(/^[^/]+\//, '');
    return a < b ? -1 : a > b ? 1 : left < right ? -1 : left > right ? 1 : 0;
  };
  return pages
    .sort((left, right) => (left.captured < right.captured ? -1 : left.captured > right.captured ? 1 : byName(left.page, right.page)))
    .map((entry) => entry.page);
}

export function pendingLetterGoForSeat(workspace: string, seat: string): boolean {
  const self = seatIncarnation(path.join(workspace, '.claude'), seat);
  const libraryId = String(readMarker(workspace)?.['id'] ?? '');
  return pendingCaptureNotes(workspace).some(({ book, note }) => book.takesLetters && isAddressedTo(note, self) && goFor(readUtf8(note.fullPath), libraryId, self) === 'recipient');
}

/** A pending note of a capture Book, beside its Book (kickoffs/s99 row 4). */
export interface PendingNote {
  book: CaptureBookRow;
  note: ShelfNoteRow;
}

/** A letter filed here from another Library's Postbox: its `from_library_id` names a Library that is not this one. */
function isFromAnotherLibrary(note: ShelfNoteRow): boolean {
  return note.fromLibraryId !== null && note.fromLibraryId !== '' && note.fromLibraryId !== note.localLibraryId;
}

/** Every pending note of every capture Book, read once: the Desk's letter counts and `seat retire`'s check ask it. */
export function pendingCaptureNotes(workspace: string): PendingNote[] {
  return captureBookRows(workspace).flatMap((book) => shelfNotes(book).filter((note) => note.review !== 'done').map((note) => ({ book, note })));
}

/**
 * THE LETTERS GIVEN, AS COUNTS (kickoffs/s99 rows 4 and 5): how many, how many in each Book in the Books' order, and the
 * oldest `captured` among them (`unknown` is no date). The Desk and `seat retire` say these, and never a title.
 */
export function letterTally(letters: PendingNote[]): { count: number; byBook: Record<string, number>; oldest: string | null } {
  const byBook: Record<string, number> = {};
  let oldest: string | null = null;
  for (const { book, note } of letters) {
    byBook[book.slug] = (byBook[book.slug] ?? 0) + 1;
    if (note.captured !== 'unknown' && (oldest === null || note.captured < oldest)) oldest = note.captured;
  }
  return { count: letters.length, byBook, oldest };
}

/**
 * EVERY SEAT'S PENDING LETTERS, AS A COUNT (1.3.8, kickoffs/s96 rows 3 and 4): the pending notes in any capture Book
 * addressed to the seat by the one recipient predicate (kickoffs/s98 row 0), as `letters_for_this_seat` counts them: a
 * letter stamped for an earlier incarnation of the slug, or with a malformed address, counts for no seat. Numbers only.
 * SINCE S103 (row 3) COUNTED BY IDENTITY: each letter is joined to a seat by the identity projection, counted under the
 * seat's key (its `seat_id`, or `name:<seat>` for a row without a valid one), and shown under its current name.
 */
export function pendingLetterCounts(workspace: string): Map<string, number> {
  const view = readSeatIdentityView(path.join(workspace, '.claude'));
  const byKey = new Map<string, number>();
  for (const book of captureBookRows(workspace)) {
    if (book.takesLetters !== true) continue;
    for (const note of shelfNotes(book)) {
      if (note.review === 'done' || !note.forSeat) continue;
      if (note.malformed.includes('for_seat') || note.malformed.includes('for_seat_id')) continue;
      const found = incarnationOf(view, note.forSeat, note.forSeatId, 'letters');
      const row = found.outcome === 'live' ? view.live.find((candidate) => candidate.seat === found.current_name) : undefined;
      if (row) byKey.set(row.key, (byKey.get(row.key) ?? 0) + 1);
    }
  }
  return new Map(view.live.filter((row) => byKey.has(row.key)).map((row) => [row.seat, byKey.get(row.key)!]));
}

/**
 * Does the registry agree with `.claude/seats/`, and is every archive a readable retirement?
 *
 * A REPORT ANSWERS; IT DOES NOT FAIL CLOSED. Every DECISION in this family refuses an unreadable
 * registry, which is right -- but this is the Desk overview's source, and a reader whose registry has
 * been hand-edited into nonsense needs to be TOLD that rather than to lose the orientation tool that
 * would say so.
 */
export function seatRegistryConsistency(workspace: string, stateDirectory: string): PsJsonValue {
  const faults: string[] = [];
  let readable = true;
  let registered: SeatRegistryEntry[] = [];
  let onDisk: string[] = [];
  try {
    registered = readSeatRegistry(stateDirectory);
  } catch (error) {
    readable = false;
    faults.push((error as Error).message);
  }
  try {
    onDisk = seatDirectoryNames(stateDirectory);
  } catch (error) {
    readable = false;
    faults.push((error as Error).message);
  }
  const retirement = readSeatRetirementRecords(workspace);

  const names = [...new Set([...registered.map((entry) => entry.seat), ...onDisk])].sort((left, right) =>
    left < right ? -1 : left > right ? 1 : 0,
  );
  const rows: PsJsonValue[] = [];
  for (const seat of names) {
    const entry = registered.find((row) => row.seat === seat);
    const inRegistry = entry !== undefined;
    const hasDirectory = onDisk.includes(seat);
    // `unknown` RATHER THAN A GUESS when one of the two sources could not be read at all. With an
    // unreadable registry every seat would otherwise read `unregistered`, which is a different fault
    // with a different remedy and would send the reader to delete Desks.
    const state = !readable ? 'unknown' : inRegistry && hasDirectory ? 'ok' : inRegistry ? 'desk-missing' : 'unregistered';
    rows.push({ seat, in_registry: inRegistry, has_directory: hasDirectory, seat_id: entry?.seatId ?? '', state });
    if (state === 'desk-missing') {
      faults.push(
        `seat '${seat}' is in the registry with no .claude/seats/${seat} directory: its Desk is gone and ` +
          "nothing treats it as retired, so its Notebook topics stay out of every other seat's reset. Retire it with " +
          `deskpost seat retire ${seat} to record that it is finished, or recreate its Desk by entering it.`,
      );
    } else if (state === 'unregistered') {
      faults.push(
        `.claude/seats/${seat} exists and no registry entry names it, so no helper can enter, retire or ` +
          'reset it. Copy anything you need out of that directory and remove it, or restore the registry entry.',
      );
    }
  }
  for (const fault of retirement.faults) faults.push(fault);

  return {
    seats: rows,
    retirements: retirement.records as unknown as PsJsonValue,
    faults,
    consistent: faults.length === 0,
  };
}

export interface SeatRegistryEntry {
  seat: string;
  seatId: string;
  project: string;
  /** `created_utc` as written, '' when absent. */
  createdUtc: string;
  /** Every name the seat has had (kickoffs/s103 row 1): its `names`, or the one name it carries since its creation. */
  names: SeatNameSpan[];
  /** Why a written `names` was read as the one implied name, or null. Doctor's identity check names it. */
  namesProblem: string | null;
}

/**
 * The registry, or an empty one. FAILS CLOSED on anything it cannot parse.
 *
 * THE PROJECT IS CARRIED AND CHECKED SINCE S17, because the Notebook's ownership writer records a
 * topic's project from here -- a caller that restated it could disagree with the registry -- and
 * because `Read-SeatRegistry` refuses a registry that binds one project to two seats, which this
 * reader used to let through.
 */
export function readSeatRegistry(stateDirectory: string): SeatRegistryEntry[] {
  const file = path.join(stateDirectory, 'seats', '_registry.json');
  if (!fs.existsSync(file)) return [];
  let parsed: { seats?: unknown };
  try {
    parsed = JSON.parse(readUtf8(file)) as { seats?: unknown };
  } catch (error) {
    throw new Error(
      `The seat registry at ${file} is not valid JSON: ${(error as Error).message}. Repair it or retire the seats it names.`,
    );
  }
  if (!('seats' in parsed)) throw new Error(`The seat registry at ${file} has no 'seats' list.`);
  const rows = Array.isArray(parsed.seats) ? (parsed.seats as Record<string, unknown>[]) : [];
  const seats: SeatRegistryEntry[] = [];
  for (const row of rows) {
    for (const required of ['seat', 'project']) {
      if (!(required in row)) throw new Error(`A seat entry in ${file} has no '${required}' field.`);
    }
    const seat = String(row['seat']);
    if (!SLUG_PATTERN.test(seat)) throw new Error(`The seat registry names a malformed seat '${seat}'.`);
    const project = String(row['project']);
    if (!SLUG_PATTERN.test(project)) throw new Error(`Seat '${seat}' is bound to a malformed project slug.`);
    const createdUtc = typeof row['created_utc'] === 'string' ? row['created_utc'] : '';
    // A NAME HISTORY THAT DOES NOT PARSE READS AS THE ONE NAME, never as a refusal: the registry has many readers, and
    // doctor's identity check names it (kickoffs/s103 row 1).
    const history = seatNameHistory(seat, createdUtc, row['names']);
    seats.push({ seat, seatId: 'seat_id' in row ? String(row['seat_id']) : '', project, createdUtc, names: history.names, namesProblem: history.problem });
  }
  if (new Set(seats.map((entry) => entry.seat)).size !== seats.length) {
    throw new Error(`The seat registry at ${file} names the same seat twice.`);
  }
  if (new Set(seats.map((entry) => entry.project)).size !== seats.length) {
    throw new Error(
      `The seat registry at ${file} binds one project to two seats. A project has at most one seat; retire one with deskpost seat retire <name>.`,
    );
  }
  return seats;
}

/**
 * Every readable retirement record. FAILS CLOSED PER ARCHIVE rather than for the whole read: the
 * only thing a retirement record licenses is a whole-tree reset moving somebody's topics, and a
 * half-written archive must never license that. Throwing instead would take the Desk overview down
 * over a directory nobody is asking about.
 */
export function readSeatRetirementRecords(workspace: string): {
  records: { seat: string; seat_id: string; retired_utc: string; directory: string; names: SeatNameSpan[] }[];
  faults: string[];
} {
  const root = path.join(workspace, 'internal', 'seat-archive');
  if (!fs.existsSync(root)) return { records: [], faults: [] };
  const records: { seat: string; seat_id: string; retired_utc: string; directory: string; names: SeatNameSpan[] }[] = [];
  const faults: string[] = [];
  for (const name of listDirectories(root)) {
    const file = path.join(root, name, 'seat.json');
    if (!fs.existsSync(file)) {
      faults.push(
        `internal/seat-archive/${name} carries no seat.json, so it records no retirement; nothing treats the seat it is named for as retired`,
      );
      continue;
    }
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(readUtf8(file)) as Record<string, unknown>;
    } catch (error) {
      faults.push(`internal/seat-archive/${name}/seat.json could not be read: ${(error as Error).message}`);
      continue;
    }
    if (!('seat' in parsed)) {
      faults.push(`internal/seat-archive/${name}/seat.json names no seat`);
      continue;
    }
    // EVERY NAME THE SEAT HAD (kickoffs/s103 row 2): a record written before S103, or for a seat never renamed, has had
    // the one name it retired under. A history that does not parse is a fault, so a caller that checks names refuses
    // rather than reading a reserved name as free; the record itself still says the seat is retired.
    const history = seatNameHistory(String(parsed['seat']), '', parsed['names']);
    if (history.problem !== null) {
      faults.push(`internal/seat-archive/${name}/seat.json carries a names history that does not parse (${history.problem}); repair it by hand`);
    }
    records.push({
      seat: String(parsed['seat']),
      // ABSENT IS '' AND MEANS THE PRE-IDENTITY INCARNATION. A retirement archived before
      // incarnations existed carries no id.
      seat_id: 'seat_id' in parsed ? String(parsed['seat_id']) : '',
      retired_utc: 'retired_utc' in parsed ? String(parsed['retired_utc']) : '',
      directory: name,
      names: history.names,
    });
  }
  return { records, faults };
}

/** ONLY REGISTERED SEATS ARE OFFERED: a directory no registry entry names cannot be entered. */
function addSeatRosterToRefusal(message: string, workspace: string, stateDirectory: string): string {
  let report: PsJsonValue;
  try {
    report = seatRegistryConsistency(workspace, stateDirectory);
  } catch (error) {
    return `${message} The seats could not be listed: ${(error as Error).message}`;
  }
  const record = report as Record<string, PsJsonValue>;
  const rows = record['seats'] as Record<string, PsJsonValue>[];
  // `unknown` means a source could not be read at all, and every row carries it together. Listing
  // the rows anyway would report "no seats exist" about a workspace whose registry is merely
  // unreadable -- a different fault with a different remedy.
  if (rows.some((row) => row['state'] === 'unknown')) {
    return `${message} The seats could not be listed: ${(record['faults'] as string[]).join(' ')}`;
  }
  const registered = rows.filter((row) => row['in_registry'] === true).map((row) => String(row['seat']));
  let sentence = seatRosterSentence(registered);
  const stray = rows.filter((row) => row['state'] === 'unregistered').map((row) => String(row['seat']));
  if (stray.length) {
    sentence +=
      ' No helper can enter these, so they are not offered as seats: ' +
      stray.map((seat) => `.claude/seats/${seat}`).join(', ') +
      '.';
  }
  return `${message} ${sentence}`;
}

function seatRosterSentence(seats: string[]): string {
  if (!seats.length) {
    return 'This workspace has no seats yet. Create one with deskpost seat start <name> --project <project-slug>.';
  }
  if (seats.length === 1) return `This workspace has one seat: ${seats[0]}.`;
  return `This workspace has ${seats.length} seats: ${seats.join(', ')}.`;
}

// --- this seat's last conversation ------------------------------------------------------------------

/** The shared record reader, retaining the return shape used by capture and Hub writers. */
export function seatConversationRecord(
  stateDirectory: string,
  seat: string,
): { sessionId: string; source: string; recordedUtc: string } {
  // Keep the old reader's damaged-binding error for capture, hub edit and kickoff.
  readSeatBinding(stateDirectory, seat);
  const record = conversationRecord(stateDirectory, seat);
  return { sessionId: record.session_id, source: record.source, recordedUtc: record.recorded_utc };
}

// --- the writes -------------------------------------------------------------------------------------

export interface DeskWriteOptions {
  workspace: string;
  action: 'open' | 'close' | 'clear';
  kind: 'book' | 'project';
  /**
   * WHERE THE BOOK IS (PLAN-basic-memory.md step 1). `collection` is the Library's own collection, which is what
   * no location has always meant. `shared` is the shared collection: on a workspace attached to Basic Memory that
   * IS its collection, and on a local Library it is the Basic Memory CONNECTION's `shared/` form -- or, with no
   * connection set up, the old spelling of `collection` it has always been. `undefined` is the collection.
   */
  location: 'shared' | 'shelf' | 'collection' | undefined;
  shelf: 'active' | 'archive';
  slug: string;
  seat?: string | undefined;
  claimToken?: string | undefined;
  /** An `open` that takes this entry's place, in the same locked write (`shared promote`'s swap, kickoffs/s193 row 3). */
  replacing?: string | undefined;
  /**
   * The shared Books Catalog as read through the Basic Memory connection, which `desk open book --location shared`
   * passes when the connection records no storage folder (kickoffs/s241 row 1). Without it such a connection leaves
   * the check to the reader, as `basic-memory open` (which reads the Book's own page first) and seat defaults need.
   * It names the connection it was read through (and `desk open` passes the connection it saw when that records a
   * storage folder, or null when it saw none), so a connection added, removed or changed since then refuses instead
   * of being judged by another Catalog or none.
   */
  sharedCatalog?: SharedCatalogRead | null | undefined;
}

/**
 * The connection `desk open` saw (`url`, `collection_id`, `storage`) and, when it records no storage folder, the shared
 * Books Catalog's text read through it. With a storage folder the Desk write reads that folder's Catalog itself.
 */
export interface SharedCatalogRead {
  text?: string | undefined;
  url: string;
  collectionId: string;
  storage: string;
}

type BookTransition = { action: 'open' | 'close'; root: string; utc: string };

function readBookHistory(file: string): BookTransition[] {
  let text: string;
  try {
    text = readUtf8(file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
  const history: unknown = JSON.parse(text);
  if (!Array.isArray(history)) throw new Error(`Invalid Desk Book history at ${file}.`);
  return history;
}

/** One seat's open Book roots as its Desk file lists them, written by nobody; empty when it has none. */
export function seatOpenBooks(workspace: string, seat: string): string[] {
  return readStateLines(deskFilePath(path.join(workspace, '.claude'), seat, 'books'), BOOK_ROOT_ACCEPT_PATTERN, 'open-book', true).map(convertToBookRoot);
}

function declinedBooksPath(workspace: string, seat: string): string {
  return path.join(deskStateDirectory(path.join(workspace, '.claude'), seat), '.declined-books');
}

export function seatDeclinedBooks(workspace: string, seat: string): string[] {
  return readStateLines(declinedBooksPath(workspace, seat), BOOK_ROOT_ACCEPT_PATTERN, 'declined-book', true).map(convertToBookRoot);
}

export function unopenedDefaultBooks(workspace: string, seat: string, opened = seatOpenBooks(workspace, seat)) {
  const metadata = metadataFor(readSeatMetadata(path.join(workspace, '.claude')), seat);
  const unavailable = new Set([...opened, ...seatDeclinedBooks(workspace, seat)]);
  return matchingDefaultBooks(workspace, metadata).filter(book => !unavailable.has(book.root));
}

export function defaultBooksLine(books: { root: string }[]): string {
  return 'Default Books not open: ' + books.map(book => splitBookRoot(book.root).slug).join(', ');
}

/**
 * Open, close or clear this seat's Desk.
 *
 * THE DESK BELONGS TO A SEAT, and there is no default one. This is the canonical Desk writer, so it
 * is also the place a missing seat is felt first and has to say the most useful thing.
 */
export function deskWrite(options: DeskWriteOptions): Record<string, PsJsonValue> {
  const workspace = options.workspace;
  const stateDirectory = path.join(workspace, '.claude');
  const resolved = resolveSeatName({ seat: options.seat, stateDirectory });
  if (resolved.status !== 'named') refuse(resolved.message);
  const seat = resolved.seat!;

  const deskDirectory = deskStateDirectory(stateDirectory, seat);
  const openBooksPath = deskFilePath(stateDirectory, seat, 'books');
  const openProjectsPath = deskFilePath(stateDirectory, seat, 'projects');
  // THE COLLECTION THE DESK IS PINNED TO, ON EITHER BACKEND (S46, ADR-0044). A workspace attached to its
  // local collection has no Basic Memory pin, and asking for one refused every Desk write on the default
  // route, a Shelf Book's included. Its collection is the one the marker names, confirmed by opening it.
  const marker = readMarker(workspace);
  const local = marker !== null && String(marker['backend'] ?? '') === 'local';
  const localCollection = local ? openCollection(workspace) : null;
  const projectPin = path.join(stateDirectory, '.library-project');
  if ((!local && !fs.existsSync(projectPin)) || !fs.existsSync(openBooksPath)) {
    refuse('Virtual Desk is not configured in this workspace.');
  }
  if (!local && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(readUtf8(projectPin).trim())) {
    refuse('Virtual Desk project pin is malformed.');
  }

  // Step 15b: a mutator requires a matching live claim. Checked BEFORE the lock, so a session that is
  // not entitled to write does not queue behind one that is.
  assertSeatClaimHeld({ workspace, stateDirectory, seat, token: options.claimToken });
  let deskLock: BookLock | null = null;
  let openBooks: string[];
  let openProjects: string[];
  let bookPlace: BookPlace | null = null;
  try {
    deskLock = enterSeatRegistryLock(workspace);
    openBooks = readStateLines(openBooksPath, BOOK_ROOT_ACCEPT_PATTERN, 'open-book').map(convertToBookRoot);
    if (new Set(openBooks).size !== openBooks.length) refuse('Virtual Desk open-book state contains duplicates.');
    openProjects = readStateLines(openProjectsPath, PROJECT_ROOT_PATTERN, 'open-project');
    const previousBooks = openBooks;

    if (options.action === 'open' || options.action === 'close') {
      // The slug rule, and the two refusals it separates: "that is a root, pass its slug" is a
      // different mistake from "that is not a slug at all", and one sentence for both sent readers
      // to the wrong fix for as long as they shared it.
      assertBookSlug(options.slug);
    }

    let reopened: string | undefined;
    if (options.action === 'clear') {
      openBooks = [];
      openProjects = [];
    } else if (options.kind === 'book') {
      const connection = local ? markerConnection(workspace) : null;
      // `desk open` NAMES THE CONNECTION IT SAW, OR NONE (kickoffs/s241 row 1): one added, removed or changed since then
      // refuses, before the place is chosen from it, so the Catalog that was read is the one the place's check judges by.
      const seen = options.action === 'open' && options.location === 'shared' ? options.sharedCatalog : undefined;
      if (seen !== undefined && (seen === null ? connection !== null : connection === null || connection.url !== seen.url ||
        connection.collection_id !== seen.collectionId || connection.storage !== seen.storage)) {
        refuse(`The Basic Memory connection changed while Book '${options.slug}' was being checked, so the Desk was not changed. Run the command again.`);
      }
      const connected = connection !== null;
      const place =
        options.location === 'shelf' ? 'shelf' : options.location === 'shared' && (!local || connected) ? 'shared' : 'collection';
      const bookRoot = rootForPlace(place, options.shelf, options.slug, local);
      bookPlace = placeOfRoot(parseBookRoot(bookRoot)!, local);
      if (options.action === 'open') {
        reopened = bookRoot;
        assertDeskBookExists(workspace, bookRoot, localCollection?.root, options.replacing !== undefined, options.sharedCatalog);
        const at = options.replacing === undefined ? -1 : openBooks.indexOf(options.replacing);
        if (at >= 0) openBooks = openBooks.includes(bookRoot) ? openBooks.filter((entry) => entry !== options.replacing) : openBooks.map((entry, index) => (index === at ? bookRoot : entry));
        else if (!openBooks.includes(bookRoot)) openBooks = [...openBooks, bookRoot];
      } else if (options.location === undefined) {
        // NO --location CLOSES THE ONE OPEN BOOK OF THAT SLUG, WHEREVER IT IS OPEN (S85 row 4, ruling 4). It meant the
        // collection, so closing a Shelf Book without `--location shelf` closed nothing, exited 0, and left the seat
        // believing a Book was closed that was still readable. Two places is a question, so it refuses naming both.
        const matches = openBooks.filter((entry) => {
          const parts = parseBookRoot(entry);
          return parts !== null && parts.slug === options.slug && parts.shelf === options.shelf;
        });
        const archived = options.shelf === 'archive' ? 'archived ' : '';
        if (matches.length === 0) {
          refuse(`No ${archived}Book '${options.slug}' is open on this seat's Desk, so there is nothing to close. Nothing was changed.`);
        }
        if (matches.length > 1) {
          const places = matches.map((entry) => placeOfRoot(parseBookRoot(entry)!, local));
          refuse(
            `${archived ? 'Archived ' : ''}Book '${options.slug}' is open in ${matches.length} places on this seat's Desk: ${places.join(', ')}. ` +
              `Close one with --location ${places.join(' or --location ')}. Nothing was changed.`,
          );
        }
        bookPlace = placeOfRoot(parseBookRoot(matches[0]!)!, local);
        openBooks = openBooks.filter((entry) => entry !== matches[0]);
      } else {
        // A `shared/` ENTRY CLOSES WHETHER OR NOT THE CONNECTION IS STILL THERE (S53 post-build inspection #2): after a
        // disconnect `--location shared` would otherwise mean `books/<slug>`, leaving the entry on the Desk for good --
        // and the rollback check's own close command a silent no-op.
        const sharedForm = local && options.location === 'shared' ? rootForPlace('shared', options.shelf, options.slug, true) : null;
        const kept = openBooks.filter((entry) => entry !== bookRoot && entry !== sharedForm);
        // A CLOSE THAT MATCHES NOTHING REFUSES (S85 row 4, ruling 4), with a non-zero exit, rather than reporting a close.
        if (kept.length === openBooks.length) {
          const archiveHint = options.location === 'collection' && options.shelf === 'active' &&
            openBooks.includes(rootForPlace('collection', 'archive', options.slug, local))
            ? ` Close the archived copy with: deskpost desk close book ${options.slug} --location collection --shelf archive`
            : '';
          refuse(`Book '${options.slug}' is not open on this seat's Desk at --location ${options.location}, so there is nothing to close. Nothing was changed.` + archiveHint);
        }
        openBooks = kept;
      }
      if (options.action === 'close') {
        const metadata = metadataFor(readSeatMetadata(stateDirectory), seat);
        const defaults = new Set(matchingDefaultBooks(workspace, metadata).map(book => book.root));
        const closed = previousBooks.filter(root => defaults.has(root) && !openBooks.includes(root));
        if (closed.length) {
          writeDeskFile(declinedBooksPath(workspace, seat), [...new Set([...seatDeclinedBooks(workspace, seat), ...closed])]);
        }
      }
    } else {
      const projectRoot = options.shelf === 'archive' ? `archive/projects/${options.slug}` : `projects/${options.slug}`;
      if (options.action === 'open') {
        if (localCollection && !fs.existsSync(path.join(localCollection.root, ...projectRoot.split('/'), '_project.md'))) {
          const entry = readSeatRegistry(stateDirectory).find(row => row.seat === options.slug);
          const route = entry ? ` Seat ${entry.seat}'s Project is ${entry.project}: deskpost desk open project ${entry.project}.` : '';
          refuse(`No Project Hub '${options.slug}' exists in this workspace's local collection at collection/${projectRoot}/_project.md.${route}`);
        }
        if (!openProjects.includes(projectRoot)) openProjects.push(projectRoot);
      } else {
        openProjects = openProjects.filter((entry) => entry !== projectRoot);
      }
    }

    // Compare roots so a promotion records both sides of its swap, and a repeated open records nothing.
    const closedBooks = previousBooks.filter(root => !openBooks.includes(root));
    const openedBooks = openBooks.filter(root => !previousBooks.includes(root));
    const historyFile = path.join(deskDirectory, '.book-history.json');
    let history: BookTransition[] | undefined;
    if (closedBooks.length || openedBooks.length) {
      history = readBookHistory(historyFile);
      const utc = new Date().toISOString();
      history.push(...closedBooks.map(root => ({ action: 'close' as const, root, utc })));
      history.push(...openedBooks.map(root => ({ action: 'open' as const, root, utc })));
    }
    writeDeskFile(openBooksPath, openBooks);
    writeDeskFile(openProjectsPath, openProjects);
    if (reopened) {
      const declined = seatDeclinedBooks(workspace, seat);
      if (declined.includes(reopened)) {
        writeDeskFile(declinedBooksPath(workspace, seat), declined.filter(root => root !== reopened));
      }
    }
    if (history) writeAtomicText(historyFile, JSON.stringify(history) + '\n');
  } finally {
    exitBookLock(deskLock);
  }

  // `keepConversation`, BECAUSE A DESK WRITE IS NOT AN ENTRY. It starts nothing and displaces
  // nothing, so clearing here would erase the only record of which conversation is sitting at a
  // launcher-started seat.
  writeSeatActivity({ stateDirectory, seat, note: `desk ${options.action}`, keepConversation: true });

  return {
    schema: LIBRARY_OUTPUT_SCHEMA,
    action: options.action,
    seat,
    kind: options.kind,
    // THE PLACE THE BOOK IS, as the Desk overview names it (S65): on a local Library with no connection, `--location
    // shared` or none opens the Local collection's Book, and echoing the request said `shared` of it. On a workspace
    // attached to Basic Memory that place is `shared`, as the oracle says. `clear` names no Book and still echoes
    // `shared`, the oracle's default.
    location: options.kind === 'book' ? (bookPlace ?? options.location ?? 'shared') : null,
    // Reported for a Book too, now that it means something there.
    shelf: options.shelf,
    slug: options.slug,
    open_books: openBooks,
    open_projects: openProjects,
    shared_library_write: false,
    same_session_note:
      'This changes future Library reads only, at this seat. Start a new Claude session for a clean conversation context.',
  };
}

/** Validate the exact root as a Desk open would, without a Desk write. */
export function validateDeskBookRoot(workspace: string, root: string): void {
  const book = parseBookRoot(root);
  if (book === null || book.root !== root) refuse(`Invalid Book root '${root}'.`);
  const local = readMarker(workspace)?.['backend'] === 'local';
  if (book.form === 'shared' && (!local || markerConnection(workspace) === null)) {
    refuse(`Book root '${root}' requires a shared connection on a local Library.`);
  }
  assertDeskBookExists(workspace, root, local ? openCollection(workspace).root : undefined);
}

function assertDeskBookExists(workspace: string, root: string, collectionRoot?: string, afterPromote = false, sharedCatalog?: SharedCatalogRead | null): void {
  const book = splitBookRoot(root);
  const wiki = book.wikiRoot;
  if (book.form === 'shelf' && !fs.existsSync(path.join(workspace, ...wiki.split('/')))) {
    refuse(`No Shelf Book '${book.slug}' exists at ${wiki}.`);
  }
  if (book.form === 'books' && collectionRoot && !fs.existsSync(path.join(collectionRoot, ...wiki.split('/')))) {
    const onShelf = fs.existsSync(path.join(workspace, 'shelf', book.slug, 'wiki'));
    refuse(`No Book '${book.slug}' exists in this workspace's local collection at collection/${wiki}.` +
      (onShelf ? ` A Shelf Book '${book.slug}' exists: deskpost desk open book ${book.slug} --location shelf.` : ''));
  }
  // A SHARED BOOK IS LOOKED UP IN THE SHARED CATALOG (kickoffs/s236 row 11): a slug its Books Catalog does not list is
  // refused before the Desk is written, and a Shelf Book of that slug is named. A recorded storage folder whose Catalog
  // cannot be read (empty, missing or unreadable) refuses too, since the slug cannot be checked (kickoffs/s239 row 1); only
  // a whole `[[books/<slug>/wiki/_book]]` link, titled or not, lists it. A connection that records no storage folder at all
  // is checked against the Catalog `desk open` read through the connection (`sharedCatalog`, kickoffs/s241 row 1); without
  // one it leaves the check to the reader (`basic-memory open` and seat defaults write the Desk through here too, and a
  // Library may record none). `shared promote`'s swap (`replacing`) follows its own completed publish, so it is not checked.
  const shared = book.form === 'shared' && book.shelf === 'active' && !afterPromote;
  // With `desk open`'s connection (already compared with the recorded one by the Desk write), its storage folder decides.
  const seen = shared && sharedCatalog ? sharedCatalog : null;
  const storage = seen ? seen.storage : shared ? markerConnection(workspace)?.storage ?? '' : '';
  let text = seen && !storage ? seen.text : undefined;
  if (seen && !storage && text === undefined) refuse(`The shared collection's Book Catalog was not read, so Book '${book.slug}' could not be checked and the Desk was not changed.`);
  if (storage) {
    const catalog = path.join(storage, 'books', 'README.md');
    try {
      text = readUtf8(catalog);
    } catch (error) {
      refuse(`The shared collection's Book Catalog cannot be read at ${catalog} (${(error as Error).message}), so Book '${book.slug}' ` +
        `could not be checked and the Desk was not changed. Correct the connection's storage folder with deskpost basic-memory setup --storage <folder>.`);
    }
  }
  if (text !== undefined) {
    // A whole link on one line as written, whose title holds no `[[` or `]]`.
    const entry = new RegExp(`\\[\\[books/${book.slug}/wiki/_book(?:\\|(?:(?!\\[\\[|\\]\\])[^\\r\\n])*)?\\]\\]`);
    if (!entry.test(text)) {
      const onShelf = fs.existsSync(path.join(workspace, 'shelf', book.slug, 'wiki'));
      refuse(`The shared collection's Book Catalog lists no Book '${book.slug}', so the Desk was not changed.` +
        (onShelf ? ` A Shelf Book '${book.slug}' exists: deskpost desk open book ${book.slug} --location shelf.` : ''));
    }
  }
}

function writeDeskFile(file: string, entries: string[]): void {
  // PUBLISHED BY RENAME, NOT TRUNCATED IN PLACE. The registry lock serialises WRITERS, and every
  // Desk READER holds no lock at all -- three of them are hooks, which is where an empty-looking Desk
  // turns into a denied tool call with no explanation.
  writeAtomicText(file, entries.length ? entries.join('\r\n') + '\r\n' : '');
}

function assertBookSlug(slug: string): void {
  if (SLUG_PATTERN.test(slug)) return;
  if (BOOK_ROOT_PATTERN.test(slug)) {
    refuse(`'${slug}' is a Book root, not a slug. Pass its slug (${splitBookRoot(slug).slug}) instead.`);
  }
  if (PROJECT_ROOT_PATTERN.test(slug)) {
    refuse(`'${slug}' is a Project root, not a slug. Pass its slug (${slug.split('/').at(-1)}) instead.`);
  }
  refuse(
    `Book slug '${slug}' is malformed. A slug is lowercase letters, digits and hyphens, starting with a letter or a digit.`,
  );
}

void getShelfBook;
void readDeskFileLines;
void assertNoMaintenanceBarrier;
export type { DeskKind };

/** The Desk's `library` (kickoffs/s121 row 8): the marker's id and card, each null when the marker has none. */
function libraryOfMarker(marker: Record<string, unknown> | null): { id: string | null; card: string | null } {
  const value = (name: string): string | null => {
    const raw = marker?.[name];
    return typeof raw === 'string' && raw.trim() ? raw.trim() : null;
  };
  return { id: value('id'), card: value('card') };
}
