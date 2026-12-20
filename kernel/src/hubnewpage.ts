/**
 * `library hub edit <slug> --mode new-page`: a new page in a Project Hub on a local collection
 * (PLAN-local-collection-writers.md step B; deskpost-prompts-dev's Report "No route creates a new Project Hub notes
 * page on a local collection").
 *
 * A MODE OF `hub edit`, NOT A NEW VERB (Eric's Q2): the same fence, the same Desk gate -- the Hub open at THIS seat --
 * and the same `projects/<slug>` lock and playbook section. Its write half is its own, because the edit store
 * OVERWRITES (hubedit.ts, `localStore.write`) and a creation must never replace what is there.
 *
 * A CREATION CONTRACT. Under the lock: the Hub still active, the page still absent, the path still inside the Hub;
 * a journal saying the page was absent (`pending`); an exclusive create, after which -- and only after which -- the
 * journal says `created`; the write read back; the journal `complete`. A failure after `created` removes the file
 * only if its bytes are this run's, and says `rolled-back` only once the file is verified gone. Anything else -- the
 * bytes are not this run's, the file cannot be read, the removal fails -- is `recovery-required`, naming the file,
 * and a retry that meets that file is told which journal to read rather than only "already exists".
 *
 * LOCAL ONLY. A Hub on Basic Memory gains a page through tools/Copy-LocalPagesToProject.ps1, which is named.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { randomUUID } from 'node:crypto';
import { readMarker } from './workspace.ts';
import { enterBookLock, exitBookLock, type BookLock } from './locks.ts';
import { pageComparisonSha256, sha256OfBytes, sha256OfText } from './sha.ts';
import { psConvertToJson, type PsJsonValue } from './psjson.ts';
import { deskEntriesForSeat, requireSeat } from './seatdesk.ts';
import { assertInsideRoot, lexists, renderPageBody } from './pagepath.ts';
import { strayControlRefusal } from './controlchars.ts';
import { resolveContentPath } from './contentpath.ts';
import { programRoot } from './programroot.ts';
import { fencedLines, kickoffVerdict, parseKickoffNumbering, primaryTrainId, sectionStarts } from './kickoffcheck.ts';
import { kickoffNameResolver } from './kickoffnames.ts';
import { KICKOFF_SIZE_LIMIT } from './kickoff.ts';
import { buildEnvelope } from './kickoffenvelope.ts';
import { localDate } from './localdate.ts';
import { noteJournalWrite } from './journal.ts';

class HubNewPageRefusal extends Error {}

function refuse(message: string): never {
  throw new HubNewPageRefusal(message);
}

const SEGMENT = /^[a-z0-9][a-z0-9-]*$/;
const RESERVED = ['_project', 'connections', 'readme'];

function journalDirectory(workspace: string): string {
  return path.join(workspace, 'internal', 'publication-journals');
}

/** A `recovery-required` new-page journal that names this page, so a retry can be told where to look. */
function recoveryJournalFor(workspace: string, pagePath: string): string | null {
  const directory = journalDirectory(workspace);
  if (!fs.existsSync(directory)) return null;
  for (const name of fs.readdirSync(directory).filter((item) => item.startsWith('project-new-page-') && item.endsWith('.json')).sort().reverse()) {
    try {
      const journal = JSON.parse(fs.readFileSync(path.join(directory, name), 'utf8').replace(/^﻿/, '')) as Record<string, unknown>;
      if (journal['state'] === 'recovery-required' && journal['page_path'] === pagePath) return `internal/publication-journals/${name}`;
    } catch {
      /* an unreadable journal names nothing */
    }
  }
  return null;
}

export interface NewPageArguments {
  slug: string;
  page: string;
  content: string;
  contentPath: string;
  title: string;
  seat: string | undefined;
  preflight: boolean;
  lockTimeout: number;
  /** The plan id the preflight issued, or none for the rerun form (kickoffs/s98 row K2). */
  planId?: string;
  preflightReceipt?: string;
  /**
   * The text a `kickoffs/` page is judged by when it is not the content written (kickoffs/s174 standing answer 3): `hub
   * edit` passes the text as given, before its time words are filled, so its preflight and its apply judge the same bytes.
   */
  judgedText?: string;
  /**
   * A Kickoff `kickoff receive` lands (kickoffs/s174 standing answer 4): a posted page, whose time words are already
   * filled, naming an item on the sender's train register, so the placeholder and TRAIN rules are off.
   */
  received?: boolean;
}

export type KickoffDestination = { kind: 'hub'; hub: string } | { kind: 'send'; library: string; seat: string };

function receiptObject(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

function destinationText(value: unknown): string | undefined {
  const destination = receiptObject(value);
  if (destination?.kind === 'hub' && typeof destination.hub === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(destination.hub)) {
    return 'hub ' + destination.hub;
  }
  if (destination?.kind === 'send' && typeof destination.library === 'string' && typeof destination.seat === 'string'
      && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(destination.library)
      && /^[a-z0-9][a-z0-9-]*$/.test(destination.seat)) {
    return 'send ' + destination.library + ' ' + destination.seat;
  }
  return undefined;
}

/** Judge the exact page the writer will store or send, using the same page hash as the reader. */
function preflightReceiptProblem(text: string, bytes: Uint8Array | undefined, destination: KickoffDestination): string | undefined {
  if (bytes === undefined) {
    return primaryTrainId(text).startsWith('release-') ? 'A release Kickoff requires --preflight-receipt <file>.' : undefined;
  }
  const lines = text.split(/\r?\n/);
  const train = sectionStarts(text).find(start => start.name === 'TRAIN')?.line ?? -1;
  const { inside } = fencedLines(text);
  const stamps = lines.flatMap((line, index) => /^\s*PREFLIGHT:/.test(line) ? [index] : []);
  const stamp = stamps[0];
  const badStamp = 'Use exactly one PREFLIGHT: line before TRAIN: with the receipt sha256, base and ordered destinations.';
  if (stamps.length !== 1 || stamp === undefined || stamp >= train || inside[stamp]) return badStamp;
  const header = lines.slice(0, train).join('\n');
  const parsed = /^PREFLIGHT: receipt sha256 ([0-9a-fA-F]{64}), base ([0-9a-fA-F]{40}), destinations (.+)$/.exec(lines[stamp]!);
  if (!parsed) return badStamp;
  if (/\{(?:now|today|session|posted)\}/.test(text)) {
    return 'A Kickoff with a preflight receipt must have fixed bytes. Fill its write-time placeholders before making the receipt.';
  }
  if (parsed[1]!.toLowerCase() !== sha256OfBytes(bytes)) return 'The PREFLIGHT: sha256 does not match the preflight receipt file.';
  let receipt: Record<string, unknown> | undefined;
  try { receipt = receiptObject(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))); }
  catch { return 'The preflight receipt must be a UTF-8 JSON object.'; }
  if (receipt?.schema !== 1) return 'The preflight receipt must have schema 1.';

  const bases = [...header.matchAll(/\bas committed at \x60?([0-9a-f]{40})\x60?(?=[\s;.,)]|$)/gi)];
  const base = parsed[2]!.toLowerCase();
  if (bases.length !== 1 || bases[0]![1]!.toLowerCase() !== base || typeof receipt.base !== 'string' || receipt.base.toLowerCase() !== base) {
    return 'The Kickoff header, PREFLIGHT: line and preflight receipt must have the same base.';
  }
  const destinations = Array.isArray(receipt.destinations) ? receipt.destinations.map(destinationText) : [];
  if (!destinations.length || destinations.includes(undefined) || destinations.join('; ') !== parsed[3]) {
    return 'The PREFLIGHT: destinations must match the preflight receipt destinations in order.';
  }
  if (!destinations.includes(destinationText(destination))) return 'The preflight receipt does not include the actual destination.';
  for (const category of ['inputs', 'probes'] as const) {
    const entries = receipt[category];
    if (!Array.isArray(entries) || !entries.every(entry => receiptObject(entry)?.ok === true)) {
      return 'Every preflight receipt entry in ' + category + ' must have ok: true.';
    }
  }
  lines.splice(stamp, 1);
  if (typeof receipt.page_sha256 !== 'string' || receipt.page_sha256.toLowerCase() !== pageComparisonSha256(lines.join('\n'))) {
    return 'The preflight receipt page_sha256 does not match this Kickoff draft.';
  }
  return undefined;
}

/** Both Kickoff writers read each receipt once and judge those same bytes. */
export function writerReceiptProblem(text: string, file: string | undefined, workspace: string, destination: KickoffDestination): string | undefined {
  let bytes: Uint8Array | undefined;
  if (file !== undefined) {
    try { bytes = fs.readFileSync(resolveContentPath(workspace, file, '--preflight-receipt')); }
    catch { return 'Cannot read --preflight-receipt ' + JSON.stringify(file) + ' as a file.'; }
  }
  return preflightReceiptProblem(text, bytes, destination);
}

/**
 * THE CHECK AT POSTING (kickoffs/s174 row 2; the plan "Rules the program keeps, not the model", Phase A step 2): a Kickoff
 * judged by `kernel/src/kickoffcheck.ts` with the program's own `docs/adr` and this Library's train register, which
 * `deskpost kickoff check` and `hub edit --mode new-page --page kickoffs/<id>` share. No register: the TRAIN rule is
 * skipped with a warning (standing answer 5); one that cannot be read is a problem, as the tool's `--train` says.
 * A Kickoff over the size `kickoff send` carries is a warning (kickoffs/s283 row 3), measured as send measures it.
 */
export function judgeKickoff(text: string, workspace: string, rules: { placeholders?: boolean; postedHint?: boolean; train?: boolean; names?: boolean; programRoot?: string; postingPage?: string } = {}): { problems: string[]; warnings: string[] } {
  const root = rules.programRoot ?? programRoot();
  const adrFolder = path.join(root, 'docs', 'adr');
  if (!fs.existsSync(adrFolder)) return { problems: [`no docs/adr in the program root (${adrFolder}), so the ADRs a Kickoff names cannot be checked`], warnings: [] };
  const adrFiles = fs.readdirSync(adrFolder);
  const warnings: string[] = [];
  const problems: string[] = [];
  let train: { record: unknown } | undefined;
  if (rules.train !== false) {
    const register = path.join(workspace, 'internal', 'train', 'register.json');
    if (!fs.existsSync(register)) warnings.push(`no train register at internal/train/register.json: the TRAIN id was not checked`);
    else {
      try { train = { record: JSON.parse(fs.readFileSync(register, 'utf8').replace(/^﻿/, '')) }; }
      catch (error) { problems.push(`cannot read train register '${register}': ${(error as Error).message}`); }
    }
  }
  // A Kickoff that adds self-test sections is judged against the program's docs/areas.json (kickoffs/s210 row 3); the lane
  // rule for OWNS PATHS stays the source tool's.
  const areasFile = path.join(root, 'docs', 'areas.json');
  let numbering: ReturnType<typeof parseKickoffNumbering>;
  try { numbering = parseKickoffNumbering(fs.existsSync(areasFile) ? fs.readFileSync(areasFile, 'utf8') : null); }
  catch (error) { numbering = { unreadable: `docs/areas.json cannot be read: ${(error as Error).message}` }; }
  const resolveName = kickoffNameResolver(workspace);
  const verdict = kickoffVerdict(text, { adrFiles, train, missingAdrs: 'warn', placeholders: rules.placeholders, postedHint: rules.postedHint, names: rules.names, resolveName: rules.names === false ? undefined : name => name === rules.postingPage ? { status: 'exists' } : resolveName(name), numbering });
  const { bytes } = buildEnvelope('check', text);
  if (bytes > KICKOFF_SIZE_LIMIT) warnings.push(`${bytes} bytes is over the ${KICKOFF_SIZE_LIMIT} bytes deskpost kickoff send carries to another office, which will refuse it; a Hub in this Library can hold it`);
  return { ...verdict, problems: [...verdict.problems, ...problems], warnings: [...warnings, ...verdict.warnings] };
}

/** A test hook, named in the self-test that uses it. */
function injectedFault(): string {
  return (process.env['LIBRARY_HUB_NEW_PAGE_FAULT'] ?? '').trim();
}

export function hubNewPage(options: NewPageArguments, workspace: string): Record<string, PsJsonValue> {
  const marker = readMarker(workspace);
  if (marker === null || String(marker['backend'] ?? '') !== 'local') {
    refuse(
      "hub edit --mode new-page makes a page in a local Library's own collection, and this workspace is attached to Basic Memory: " +
        'a page is added to a shared Hub with deskpost hub copy-pages <slug>. Nothing was written.',
    );
  }

  // ITS OWN GRAMMAR, AND IT SAYS SO: the other modes accept an existing page's capitals and spaces.
  let page = options.page.trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
  if (/\.md$/i.test(page)) page = page.substring(0, page.length - 3);
  if (!page) refuse('--mode new-page needs --page, for example notes/2026-09-28-a-decision.');
  // `{today}` IN THE NAME (kickoffs/s199-r2 item 3) is this write's local date, filled before the name check. The name,
  // and so the plan id, is fixed at the preview: an apply after midnight names another page and is refused by its plan
  // id, never renamed. Only `{today}`: a time or a session in a page name stays refused.
  const pageAsGiven = page;
  page = page.replace(/\{today\}/g, () => localDate());
  const segments = page.split('/');
  if (segments.length === 1 && RESERVED.includes(segments[0]!.toLowerCase())) {
    refuse(`'${segments[0]}' is a page hub new seeds and only the other modes edit; --mode new-page makes a page beside them.`);
  }
  for (const segment of segments) {
    if (!SEGMENT.test(segment)) {
      refuse(
        `Page segment '${segment}' must contain only lowercase letters, digits, and hyphens. That is new-page's own rule; ` +
          'the other modes edit an existing page whatever it is called.',
      );
    }
  }

  const collectionRoot = path.join(workspace, 'collection');
  const hubRoot = path.join(collectionRoot, 'projects', options.slug);
  const pagePath = `projects/${options.slug}/${page}.md`;
  const pageFull = path.join(hubRoot, ...`${page}.md`.split('/'));
  const hubIsActive = (): boolean => fs.existsSync(path.join(hubRoot, '_project.md'));
  if (!hubIsActive()) refuse(`There is no active Project Hub '${options.slug}' in this Library's collection. Nothing was written.`);

  // THIS SEAT'S DESK, as every mode reads it.
  const stateDirectory = path.join(workspace, '.claude');
  const seat = requireSeat({ seat: options.seat, stateDirectory });
  const openProjects = deskEntriesForSeat(stateDirectory, seat, 'projects');
  if (openProjects.includes(`archive/projects/${options.slug}`)) refuse(`Project '${options.slug}' is open from the archive shelf. Archived Project Hubs are read-only.`);
  if (!openProjects.includes(`projects/${options.slug}`)) {
    refuse(`Project '${options.slug}' is not open. Open it first: deskpost desk open project ${options.slug}`);
  }

  assertInsideRoot(hubRoot, `${page}.md`, `collection/projects/${options.slug}`);
  if (lexists(pageFull)) {
    const journal = recoveryJournalFor(workspace, pagePath);
    refuse(
      journal
        ? `'${pagePath}' is still on disk from a new-page run that could not be undone; read ${journal} before deciding what to keep.`
        : `'${pagePath}' already exists. --mode new-page only ever makes a page; to change this one use another mode.`,
    );
  }

  // THE BODY: exactly one of --content or --content-path, and an H1 or --title.
  const hasContent = options.content.trim() !== '';
  const hasPath = options.contentPath.trim() !== '';
  if (hasContent === hasPath) refuse('Supply exactly one of --content or --content-path.');
  let raw = options.content;
  let sourceFile: string | null = null;
  let sourceBytes: Buffer | null = null;
  if (hasPath) {
    sourceFile = resolveContentPath(workspace, options.contentPath);
    if (!fs.existsSync(sourceFile) || !fs.statSync(sourceFile).isFile()) refuse(`--content-path '${options.contentPath}' is not a file (resolved to ${sourceFile}).`);
    try {
      sourceBytes = fs.readFileSync(sourceFile);
      raw = new TextDecoder('utf-8', { fatal: true }).decode(sourceBytes).replace(/^﻿/, '');
    } catch (error) {
      refuse(`--content-path '${options.contentPath}' (resolved to ${sourceFile}) is not valid UTF-8: ${(error as Error).message}`);
    }
  }
  // A PAGE IS WRITTEN WITH LF (kickoffs/s219 row 8): a CRLF line end becomes LF before the page is judged or rendered,
  // as hub edit already writes (`toLines`, `joinLines`); the source's own bytes stay as they are for its evidence hash.
  // A lone CR is still refused below as a stray control character (section 152), never turned into a line end.
  raw = raw.replace(/\r\n/g, '\n');
  if (!raw.trim()) refuse('The page body is empty; nothing was written.');
  // NO STRAY CONTROL CHARACTER REACHES A PAGE (kickoffs/s94 row 3).
  const stray = strayControlRefusal(raw, hasPath ? `--content-path '${options.contentPath}'` : '--content');
  if (stray !== null) refuse(stray);
  // A KICKOFF IS CHECKED WHEN IT IS POSTED (kickoffs/s174 row 2), at --preflight and at apply alike: three of release
  // 1.5.2's four stops were Kickoffs posted unchecked, because only the orchestrator's memory ran the check.
  let kickoffWarnings: string[] | null = null;
  if (/^kickoffs\//.test(page)) {
    const verdict = judgeKickoff(options.judgedText ?? raw, workspace, options.received ? { placeholders: false, train: false, names: false } : { postingPage: pagePath.replace(/\.md$/, '') });
    if (verdict.problems.length) {
      refuse(`${pagePath} is not a complete Kickoff (deskpost kickoff check <file> says the same):\n${verdict.problems.map((line) => `- ${line}`).join('\n')}\nNothing was written.`);
    }
    kickoffWarnings = verdict.warnings;
  }
  const rendered = renderPageBody(raw, options.title);
  if (/^kickoffs\//.test(page) && !options.received) {
    if (options.preflightReceipt !== undefined && options.judgedText !== undefined) {
      refuse('A Kickoff with a preflight receipt must have fixed bytes. Fill its write-time placeholders before making the receipt. Nothing was written.');
    }
    const problem = writerReceiptProblem(rendered.body, options.preflightReceipt, workspace, {
      kind: 'hub', hub: options.slug,
    });
    if (problem) refuse(problem + ' Nothing was written.');
  }
  // THE READER'S HASH (kickoffs/s203 row 1): a CRLF or BOM input's receipt equals the validated reader's sha256.
  const proposedSha = pageComparisonSha256(rendered.body);

  // COPY EVIDENCE: a Notebook page carried whole, which triage reads as covered (plan 0.6).
  let evidence: { path: string; source: string; sha256: string } | null = null;
  if (sourceFile !== null && sourceBytes !== null && rendered.titleSource === 'body H1') {
    const relative = path.relative(path.resolve(workspace), sourceFile).replace(/\\/g, '/');
    if (/^notebook\/.+\.md$/i.test(relative)) evidence = { path: pagePath, source: relative, sha256: sha256OfBytes(sourceBytes) };
  }

  const plan: Record<string, PsJsonValue> = {
    schema: 1,
    operation: 'Create a Project Hub page',
    project_slug: options.slug,
    page_path: pagePath,
    mode: 'NewPage',
    page_title: rendered.title,
    title_source: rendered.titleSource,
    proposed_sha256: proposedSha,
    proposed_line_count: rendered.body.split('\n').length - 1,
    confirmation_required: false,
    shared_library_write: false,
    // A PLAN ID OVER THE PAGE AND ITS BYTES (kickoffs/s98 row K2; two Reports): the apply may pass it, and a different one
    // is refused; without one the rerun form stands, since new-page never overwrites.
    plan_id: newPagePlanId(pagePath, proposedSha),
    ...(kickoffWarnings !== null ? { warnings: kickoffWarnings } : {}),
    // THE NAME USED, beside the name given, when `{today}` filled it (kickoffs/s199-r2 item 3); after every older key.
    ...(page !== pageAsGiven ? { page_name_given: pageAsGiven, page_name_used: page } : {}),
  };
  if (options.preflight) return plan;
  if (options.planId && options.planId !== plan['plan_id']) {
    refuse(
      `new-page is not performed: --plan-id ${options.planId} is not this page's plan (${String(plan['plan_id'])}). The page path or its ` +
        'content changed since that preflight: rerun --preflight and pass its plan_id, or run the command without --plan-id. Nothing was written.',
    );
  }

  const now = new Date();
  const pad = (value: number): string => String(value).padStart(2, '0');
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}-${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}`;
  const label = page.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  // A UNIQUE NAME, CREATED EXCLUSIVELY (inspection): `notes/a-b` and `notes/a/b` share a label, and two runs in one
  // second with one body would otherwise share a journal.
  const journalPath = path.join(journalDirectory(workspace), `project-new-page-${options.slug}-${label}-${stamp}-${randomUUID().replace(/-/g, '').substring(0, 12)}.json`);
  let journalCreated = false;
  const saveJournal = (state: string, errorText: string, surviving: string | null = null): void => {
    const journal: Record<string, PsJsonValue> = {
      state,
      operation: 'project-new-page',
      timestamp_utc: now.toISOString(),
      project_slug: options.slug,
      page_path: pagePath,
      previous_state: 'absent',
      proposed_sha256: proposedSha,
      planned_records: state === 'complete' && evidence !== null ? [evidence] : [],
      surviving_path: surviving,
      error: errorText,
    };
    fs.mkdirSync(path.dirname(journalPath), { recursive: true });
    const body = psConvertToJson(journal);
    noteJournalWrite(journalPath, () => fs.writeFileSync(journalPath, body, { encoding: 'utf8', flag: journalCreated ? 'w' : 'wx' }));
    journalCreated = true;
  };

  let lock: BookLock | null = null;
  let created = false;
  const createdDirectories: string[] = [];
  try {
    lock = enterBookLock(workspace, `projects/${options.slug}`, options.lockTimeout);
    // AGAIN, UNDER THE LOCK: the preview's checks ran with nobody excluded.
    if (!hubIsActive()) refuse(`Project Hub '${options.slug}' left the active shelf after this page was planned. Nothing was written.`);
    assertInsideRoot(hubRoot, `${page}.md`, `collection/projects/${options.slug}`);
    if (lexists(pageFull)) refuse(`'${pagePath}' was created while this page was being prepared. Nothing was written.`);
    saveJournal('pending', '');

    let parent = path.dirname(pageFull);
    while (!fs.existsSync(parent)) {
      createdDirectories.push(parent);
      parent = path.dirname(parent);
    }
    if (createdDirectories.length) fs.mkdirSync(path.dirname(pageFull), { recursive: true });
    // CREATED THE MOMENT THE FILE EXISTS (inspection): a write that fails after the exclusive open -- a full disk --
    // leaves a file, and the recovery below must see it as this run's.
    const descriptor = fs.openSync(pageFull, 'wx');
    created = true;
    try {
      saveJournal('created', '');
      const written = fs.writeSync(descriptor, rendered.body, null, 'utf8');
      if (written !== Buffer.byteLength(rendered.body, 'utf8')) refuse(`Only ${written} of ${Buffer.byteLength(rendered.body, 'utf8')} bytes of ${pagePath} were written.`);
    } finally {
      fs.closeSync(descriptor);
    }

    const fault = injectedFault();
    if (fault === 'foreign') fs.writeFileSync(pageFull, '# Someone else\n\nWritten between the create and the readback.\n');
    const back = fs.readFileSync(pageFull, 'utf8');
    if (fault === 'readback' || fault === 'remove' || back !== rendered.body) {
      refuse(`The page was written but did not read back as the approved text: ${pagePath}`);
    }
    saveJournal('complete', '');
  } catch (error) {
    const failure = (error as Error).message;
    if (!created) {
      exitBookLock(lock);
      lock = null;
      throw error;
    }
    // UNDONE ONLY IF IT IS PROVABLY OURS AND PROVABLY GONE.
    let outcome: string;
    try {
      const bytes = fs.readFileSync(pageFull, 'utf8');
      if (bytes !== rendered.body) throw new Error('its bytes are no longer the ones this run wrote');
      if (injectedFault() === 'remove') throw new Error('the removal failed (injected)');
      fs.rmSync(pageFull, { force: true });
      if (lexists(pageFull)) throw new Error('it is still there after the removal');
      for (const directory of createdDirectories) {
        if (fs.existsSync(directory) && fs.readdirSync(directory).length === 0) fs.rmdirSync(directory);
      }
      saveJournal('rolled-back', failure);
      outcome = 'the page was removed and verified gone; nothing is left';
    } catch (undo) {
      saveJournal('recovery-required', `${failure}; not undone: ${(undo as Error).message}`, pagePath);
      outcome = `the page is still on disk and was not removed (${(undo as Error).message}); read ${path.relative(workspace, journalPath).replace(/\\/g, '/')}`;
    }
    refuse(`The page was not made. ${failure}. Rollback: ${outcome}.`);
  } finally {
    exitBookLock(lock);
  }

  return {
    ...plan,
    journal_path: journalPath,
    written_sha256: proposedSha,
    written: true,
    // `status` AND `journal` AS collection add-page SAYS THEM (S72 row 5); `written` and `journal_path` stay.
    status: 'written',
    journal: path.relative(workspace, journalPath).replace(/\\/g, '/'),
    next: nextAdvice(options.slug, page),
  };
}

/** `project-new-page-` + sha256 over the page's path and its proposed bytes' sha256 (kickoffs/s98 row K2). */
export function newPagePlanId(pagePath: string, proposedSha: string): string {
  return `project-new-page-${sha256OfText(`${pagePath}\n${proposedSha}`)}`;
}

/**
 * WHERE A NEW PAGE IS LINKED FROM (kickoffs/s98 row K2; ADR-0013, `Next` holds open work): a `kickoffs/sNN`, `cNN` or `wNN`
 * page's line is the loop's pointer under `Next` (`c`, kickoffs/s174 row 3; `w`, kickoffs/s197 row 3); any other page is
 * linked from the item or paragraph that cites it, in no named section.
 */
function nextAdvice(slug: string, page: string): string {
  const read = `Read it with mcp__validated-book-reader__read_open_project_page (${slug}, ${page}).`;
  if (/^kickoffs\/([scw][0-9a-z-]+)$/.test(page)) {
    return (
      `${read} To point the build seat at it, write this line to a file and add it under Next with deskpost hub edit ${slug} ` +
      `--mode append-section --section Next --content-path <file>: ${nextLine(slug, page)}`
    );
  }
  return `${read} Link it from the item or paragraph that cites it: [[projects/${slug}/${page}]]`;
}

/**
 * THE Next LINE FOR A NEW PAGE, ADVISED BY FILE (kickoffs/s94 row 5; the Report "Suspected: hub edit new-page's `next`
 * advice suggests an inline --content pointer line"): an inline value is cut at the shim's first line break, and the
 * dev session loop takes every Hub write from a file. A `kickoffs/sNN`, `cNN` or `wNN` page's line is the loop's pointer
 * (`docs/dev-loop-orchestrator.md`, "The Kickoff"); any other page's is its link.
 */
function nextLine(slug: string, page: string): string {
  const kickoff = /^kickoffs\/([scw][0-9a-z-]+)$/.exec(page);
  return kickoff ? `- [ ] Run ${kickoff[1]}: [[projects/${slug}/${page}]]` : `- [[projects/${slug}/${page}]]`;
}
