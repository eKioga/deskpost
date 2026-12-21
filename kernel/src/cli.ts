#!/usr/bin/env node
/**
 * `library` -- the command a reader runs, in the language the kernel is being ported into.
 *
 * WHAT THIS IS, AND WHAT IT IS NOT. `library.ps1` at the program root is the PowerShell dispatcher
 * this replaces one verb at a time; PLAN-public-release.md step 24 sets the order, and
 * `tools/Invoke-AcceptanceMatrix.ps1 -Kernel 'node <this file>'` is what says whether a ported verb
 * answers the way the one it replaces does. A verb that is not ported yet REFUSES BY NAME rather
 * than pretending: a kernel that exited 0 on a verb it does not have would compare green against
 * nothing at all on some future row.
 *
 * REFUSALS GO TO STDERR AND THE EXIT CODE IS NON-ZERO. With --json, a refusal also goes to stdout as
 * one object with status "refused"; a command's own refusal object is preserved.
 *
 * STDOUT IS WRITTEN AS ONE STRING, NEVER FORMATTED. The PowerShell half of this program pays for
 * that repeatedly -- `docs/helper-write-and-output-contracts.md` records a `-Json` document that
 * was unparseable because the host wrapped its long lines at 120 columns even into a redirected
 * file. Node does not format, and this file does not either: what goes to stdout is the document.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hubHistory } from './hubhistory.ts';
import { hubRefusalJson } from './hubedit.ts';
import { runLibraryInit } from './init.ts';
import { deskOverview, deskWrite, type SharedCatalogRead } from './desk.ts';
import { runCheckpointVerb } from './checkpointverb.ts';
import { startWriteLedger, finishWriteLedger, type LedgerRun } from './checkpoint.ts';
import { runShelfVerb } from './shelf.ts';
import { shelfDuplicates } from './duplicates.ts';
import { captureVerb, lettersCloseVerb, lettersListVerb, reportsListVerb, reportsVerb, runBookVerb } from './capture.ts';
import { kickoffReceive, kickoffSend, seatHubNext } from './kickoff.ts';
import { judgeKickoff } from './hubnewpage.ts';
import { openVerdict, verdictText } from './kickoffcheck.ts';
import { reportsTriagerVerb, runPostboxVerb } from './postbox.ts';
import { auditVerb } from './audit.ts';
import { runRawSearch } from './rawsearch.ts';
import { runRawOwners } from './rawowners.ts';
import { runTriageVerb } from './triage.ts';
import { runNotebookVerb } from './notebookverb.ts';
import { runResetVerb } from './reset.ts';
import { runCompileVerb } from './compile.ts';
import { runMigrateVerb } from './migrate.ts';
import { runDoctor } from './doctor.ts';
import { runBrowseVerb } from './browse.ts';
import { runSeatVerb } from './seat.ts';
import { runHubVerb, runPublishVerb, runSharedVerb } from './collection.ts';
import { runCollectionVerb } from './ownership.ts';
import { collectionAddPage } from './collectionpage.ts';
import { collectionReplacePage } from './collectionreplace.ts';
import { runMcpVerb } from './reader.ts';
import { runHookVerb } from './guards.ts';
import { psConvertToJson, type PsJsonValue } from './psjson.ts';
import { forgetLibrary, NO_WORKSPACE_REFUSAL, requireWorkspace, resolveWorkspace } from './workspace.ts';
import { changeTrain, readTrain, trainText, trainLanePage, checkTrain } from './train.ts';
import { checkArguments, parseArguments, quoteWarnings } from './argv.ts';
import { inlineCutRefusal } from './inlinecut.ts';
import { takeContentPathNote } from './contentpath.ts';
import { programRoot, releaseTuple } from './programroot.ts';
import { argumentTable, commandAction, globalTable, notPortedRefusal, usageText, verbInventory, verbUsageText, VERBS } from './verbs.ts';
import { hostRemedies, hostRemedyFields, readerText, REMEDY_HOST } from './remedy.ts';
import { openServer, runBasicMemoryVerb } from './bmconnection.ts';
import { markerConnection, readExactOrNull } from './basicmemory.ts';
import { BOOK_SLUG_PATTERN } from './places.ts';
import { BASIC_MEMORY_ACTIONS } from './bmactions.ts';
import { doctorText, initText } from './human.ts';
import { runSetupVerb } from './setup.ts';
import { rollbackVerb, uninstallVerb } from './lifecycle.ts';
import { runProcessVerb } from './processverb.ts';
import { runFinishUninstall } from './finisher.ts';
import { installVerb } from './install.ts';
import { upgradeVerb } from './upgrade.ts';
import { menuIsInteractive, runLibraryVerb, runMenuVerb, runWelcomeVerb } from './menu.ts';
import { builderRunStates, dashboardReport, dashboardText, kickoffStatusText, watchDashboard } from './dashboard.ts';
import { vaultVerb } from './vault.ts';
import { needsYouText, readNeedsYou, refreshAfterCommand, writeNeedsYou } from './needsyou.ts';
import { enableRestartRecovery, HOOK_ORIGIN_VARIABLE } from './restartrecovery.ts';
import { redoUndo, undoJournal, undoList } from './undo.ts';
import { asksText, countAsks, writeAsksMeasure } from './asks.ts';


function writeStdout(text: string): void {
  process.stdout.write(text.endsWith('\n') ? text : text + '\n');
}

/**
 * ASCII ON THE WIRE, as `Write-LibraryResult -Json` writes it since S34: every character above U+007F as
 * `\uXXXX`. The same JSON, and a reader whose console decodes stdout in an OEM code page -- 437 on the
 * machine this was measured on -- gets U+2014 rather than a best-fit hyphen or three bytes of mojibake.
 * Files are never written through here; they keep ConvertTo-Json's literal characters.
 */
export function asciiJson(document: string): string {
  return document.replace(/[^\x00-\x7f]/g, (ch) => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));
}

let writeLedger: LedgerRun | null = null;
let writerDispatched = false;
export function emit(value: PsJsonValue, asJson: boolean, humanText?: string): void {
  if (writeLedger) writeLedger.receipts.push(value);
  // A RELATIVE --content-path FOUND IN BOTH PLACES SAYS WHICH WAS READ (kickoffs/s106 row 6c, contentpath.ts).
  const note = takeContentPathNote();
  if (note !== null && value !== null && typeof value === 'object' && !Array.isArray(value) && !('content_path_resolved' in value)) {
    value = { ...value, content_path_resolved: note };
  }
  // ON POSIX, AND FROM A COMPILED KERNEL ON WINDOWS, A REMEDY NAMES A COMMAND THE MACHINE CAN RUN (S42, S47, remedy.ts).
  if (asJson || humanText === undefined) writeStdout(asciiJson(psConvertToJson(hostRemedyFields(value))));
  else writeStdout(hostRemedies(humanText));
}

/** A hook's one JSON document, its remedy fields said as this host should say them (S42). */
function hostHookOutput(stdout: string): string {
  if (REMEDY_HOST === 'win32') return stdout;
  try {
    return JSON.stringify(hostRemedyFields(JSON.parse(stdout) as unknown));
  } catch {
    return hostRemedies(stdout);
  }
}

/**
 * A REFUSAL UNWINDS TO THE TOP LEVEL, WHICH SAYS IT AND SETS THE EXIT CODE (kickoffs/s192 row 1, cli-refuse-drains). It no
 * longer calls `process.exit(1)`: exiting while fetch's sockets are still closing trips a libuv assertion on Windows
 * (`UV_HANDLE_CLOSING`, exit 3221226505), which s191 row 2 met after a Basic Memory call. A catch that re-refuses with the
 * caught message (`refuse((error as Error).message)`) says the same words once.
 */
class CliRefusal extends Error {
  readonly exitCode: number;
  constructor(message: string, exitCode = 1) { super(message); this.exitCode = exitCode; }
}

function refuse(message: string, exitCode = 1): never {
  throw new CliRefusal(message, exitCode);
}

const refusalOutput = { json: false, verb: '', action: null as string | null, written: false };

/**
 * THE SHARED CATALOG THROUGH THE CONNECTION (kickoffs/s241 row 1): a local Library whose Basic Memory connection records no
 * storage folder (Eric's own) has no file to check `desk open book --location shared` against, so its Books Catalog is
 * read from the server, and a slug it does not list is refused by the Desk write. Null with no connection; with a
 * recorded storage folder, only the connection seen (the Desk write reads that folder's Catalog). The Desk write refuses
 * when the connection changed since; a Catalog that cannot be read refuses here.
 */
async function sharedCatalogThroughConnection(workspace: string): Promise<SharedCatalogRead | null> {
  const connection = markerConnection(workspace);
  if (connection === null) return null;
  // A recorded storage folder's Catalog is read by the Desk write; the connection seen here still goes with it.
  if (connection.storage) return { url: connection.url, collectionId: connection.collection_id, storage: connection.storage };
  const unchecked = 'so the Book could not be checked and the Desk was not changed.';
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(connection.collection_id)) {
    refuse(`The Basic Memory connection records no collection UUID, ${unchecked} Run deskpost basic-memory setup again.`);
  }
  let catalog: string | undefined;
  try {
    const session = await openServer(connection.url);
    catalog = (await readExactOrNull(session, connection.collection_id, 'books/README.md', { includeFrontmatter: false, stopped: 'the Desk was not changed' }))?.content;
  } catch (error) {
    refuse(`The shared collection's Book Catalog could not be read through the Basic Memory connection (${(error as Error).message}), ${unchecked} ` +
      'Start the server, or record its storage folder with deskpost basic-memory setup --storage <folder>.');
  }
  if (catalog === undefined) refuse(`The Basic Memory collection has no Book Catalog at books/README.md, ${unchecked}`);
  return { text: catalog, url: connection.url, collectionId: connection.collection_id, storage: '' };
}

/**
 * A CUT `hub edit` OR `capture letters` THAT WOULD WRITE (kickoffs/s246-r2 row 1, inline-cut-lost-flag-writes): its
 * refusal, or null. Judged on the arguments as typed, because `main` moves a leading `--workspace <path>` pair to the end
 * and that hides the shape. It writes when no `--preflight` and no `--plan-id` is given; `--user-confirmed` alone does
 * not bind an additive edit to a preview. Arguments the parser cannot read are left to `checkArguments`.
 */
function inlineCutWriteRefusal(typed: string[]): { message: string; verb: string; action: string } | null {
  const argv = typed[0] === '--workspace' ? typed.slice(2) : typed;
  const verb = argv[0] ?? '';
  if (verb !== 'hub' && verb !== 'capture') return null;
  if (argv.includes('--help') || argv.includes('-h')) return null;
  const { action, argv: tail } = commandAction(verb, argv.slice(1));
  if (verb === 'hub' && action !== 'edit') return null;
  let parsed: ReturnType<typeof parseArguments>;
  try { parsed = parseArguments(tail, argumentTable(verb, action)); } catch { return null; }
  if (verb === 'capture' && parsed.positional[0] !== 'letters') return null;
  const writes = !parsed.flags.has('preflight') && !parsed.options.get('plan-id')?.trim();
  const message = inlineCutRefusal(argv, verb === 'hub' ? 'content' : 'body', writes);
  return message === null ? null : { message, verb, action };
}

async function main(argv: string[]): Promise<number> {
  const cut = inlineCutWriteRefusal(argv);
  if (cut !== null) {
    Object.assign(refusalOutput, { json: argv.includes('--json'), verb: cut.verb, action: cut.action || null });
    refuse(cut.message);
  }
  // The global workspace may precede the verb, as the top-level usage promises.
  if (argv[0] === '--workspace') {
    const workspace = argv[1];
    if (!workspace || workspace.startsWith('-')) refuse('--workspace requires a path.');
    argv = [...argv.slice(2), '--workspace', workspace];
  }
  // BARE `deskpost` IS THE MAIN MENU (ADR-0059), where a person can answer; anywhere else it prints usage, as before,
  // so a caller that cannot be prompted never waits.
  if (argv.length === 0 && menuIsInteractive()) {
    const result = await runMenuVerb([]);
    if (result.refusal !== null) refuse(result.refusal);
    return result.exitCode;
  }
  // `help <verb>` IS THAT VERB'S USAGE (S67), and exits 0 like the whole table does.
  if (argv[0] === 'help' && argv[1] !== undefined && Object.prototype.hasOwnProperty.call(VERBS, argv[1])) {
    writeStdout(verbUsageText(argv[1], argv[2]));
    return 0;
  }
  if (argv.length === 0 || ['help', '--help', '-h', '-?', '/?'].includes(argv[0]!)) {
    writeStdout(usageText());
    return 0;
  }

  // THE RELEASE TUPLE, which install.ps1 and install.sh read back from the binary they just placed.
  // A flag rather than a verb: it describes the program, not an operation on a workspace.
  if (argv[0] === '--version') {
    emit(releaseTuple() as PsJsonValue, true);
    return 0;
  }

  const verb = argv[0]!;
  const rest = argv.slice(1);

  if (!Object.prototype.hasOwnProperty.call(VERBS, verb)) {
    // NAMES WHAT EXISTS. A bare "unknown command" leaves the reader guessing at a list this file is
    // holding in its hand.
    refuse(
      `deskpost has no command '${verb}'. It has: ${Object.keys(VERBS).sort().join(', ')}. ` +
        'Run `deskpost help` for what each one does.' +
        (verb === 'ring' ? '\nTo ring a seat, send its message name a SendMessage after a letter; deskpost capture letters names it.' : ''),
    );
  }

  // `--help` ON ANY VERB OR ACTION PRINTS ITS USAGE AND EXITS 0, before any parser can take it for a slug or a flag
  // to act on (S67: `hub edit --help` failed, `book add-page --help` was read as a Book slug). `-h` counts wherever
  // `--help` does (S69): after a verb's other arguments it was a stray positional, and `hub new x ... -h` made the Hub.
  // EVERYTHING AFTER `seat start`'s BARE `--` IS THE AGENT'S (S106): `-- --help` asks the agent, not this program.
  const { action: namedAction, argv: tail } = commandAction(verb, rest);
  const action = namedAction || (verb === 'letters' || verb === 'reports' ? 'list' : '');
  const ownTable = VERBS[verb]!.arguments[action];
  const ours = ownTable?.passthrough && rest.includes('--') ? rest.slice(0, rest.indexOf('--')) : rest;
  Object.assign(refusalOutput, { json: ours.includes('--json'), verb, action: namedAction || null });
  if (ours.includes('--help') || ours.includes('-h')) {
    writeStdout(verbUsageText(verb, VERBS[verb]!.actions.includes(rest[0] ?? '') ? rest[0] : undefined));
    return 0;
  }

  // WHAT A VERB DOES NOT DECLARE IS REFUSED BEFORE IT RUNS (PLAN-correct-and-find.md D7, kickoffs/s106 row 1): until
  // 1.4.0 an unknown flag was ignored, so a typo ran the verb without it and said nothing. An action the verb does not
  // have has no table, and the verb refuses it in its own words; so does an unported verb and a retired action.
  // THE TABLE EVERY BRANCH BELOW PARSES WITH: the action's own, or the global flags alone for an action the verb lacks.
  const table = ownTable ? argumentTable(verb, action) : globalTable(verb);
  // AN UNKNOWN ACTION NAMES THE ACTIONS (kickoffs/s149 row 1): a verb with actions whose bare form takes no words read
  // `library nosuch` as one word too many ("takes no words"), so the reader never learned the verb has actions at all.
  const declared = VERBS[verb]!;
  if (declared.ported && declared.actions.length && namedAction === '' && ownTable && ownTable.positionals === 0 && !ownTable.ownRefusals && !ownTable.ownWords) {
    const wantsValue = new Set([...(table.valued ?? []), ...(table.repeatable ?? [])]);
    let word: string | undefined;
    for (let index = 0; index < tail.length; index += 1) {
      const item = tail[index]!;
      if (item.startsWith('-')) {
        if (item.startsWith('--') && wantsValue.has(item.substring(2))) index += 1;
        continue;
      }
      word = item;
      break;
    }
    if (word !== undefined) refuse(`deskpost ${verb} has no action '${word}'. It has: ${declared.actions.join(', ')}. Nothing was run.`);
  }
  refusalOutput.action = action || null;
  if (VERBS[verb]!.ported && ownTable) {
    const command = `deskpost ${verb}${action ? ` ${action}` : ''}`;
    const refusal = checkArguments(command, tail, table);
    if (refusal !== null) refuse(refusal, declared.usageExitCode?.[action] ?? 1);
    for (const warning of quoteWarnings(command, tail, table)) process.stderr.write(warning + '\n');
  }

  // The compatibility command has no settings or workspace reads. Old invocations get the same stop answer.
  if (verb === 'kickoff' && action === 'next') {
    emit({ decision: 'stop', reason: 'Each Kickoff ends at its handback; Eric starts the next with Run <id>.' }, true);
    return 0;
  }

  writerDispatched = true;
  switch (verb) {
    case 'verbs': {
      emit(verbInventory() as PsJsonValue, true);
      return 0;
    }

    case 'init': {
      const parsed = parseArguments(rest, table);
      // `--force` IS GONE (F9): it was parsed and did nothing, while its name promised an overwrite init never does.
      if (parsed.flags.has('force')) {
        refuse('library init has no --force: init already brings a Library\'s managed files up to date, and refuses, naming the file, whatever it cannot merge. Run it again without --force.');
      }
      // `--help` PRINTS USAGE, AND ANY OTHER FLAG INIT DOES NOT TAKE IS REFUSED BEFORE A WRITE (the Report Inbox's S61
      // note). The parser files an undeclared `--name` as a flag, so `init --help` used to make the working directory a
      // Library; and a word starting `-` is a mistyped flag (`-h`), never a folder to initialise.
      if (parsed.flags.has('help') || parsed.positional.some((word) => word === '-h' || word === '-?' || word === '/?')) {
        process.stdout.write(`${VERBS.init!.summary}\n\nUsage: ${VERBS.init!.usage}\n`);
        return 0;
      }
      const unknown = [...parsed.flags].filter((name) => !(table.boolean ?? []).includes(name));
      if (unknown.length) {
        refuse(`library init has no ${unknown.map((name) => `--${name}`).join(', ')}; nothing has been written. It takes: ${VERBS.init!.usage}`);
      }
      if (parsed.positional.some((word) => word.startsWith('-'))) {
        refuse(`library init has no option '${parsed.positional.find((word) => word.startsWith('-'))}'; nothing has been written. It takes: ${VERBS.init!.usage}`);
      }
      if (parsed.positional.length > 1) {
        refuse(`library init takes one folder, and was given ${parsed.positional.length}: ${parsed.positional.join(' ')}. Nothing has been written.`);
      }
      const folder = parsed.positional[0] ?? parsed.options.get('workspace') ?? process.cwd();
      const { result, written } = runLibraryInit({
        workspacePath: folder,
        mcpUrl: parsed.options.get('mcp-url'),
        collectionId: parsed.options.get('collection-id'),
        writable: parsed.flags.has('writable'),
        registryRoot: parsed.options.get('registry-root'),
        programRoot: programRoot(),
      });
      // LINES FOR A PERSON, THE DOCUMENT WITH --json (F7): until 1.1 `--json` was a no-op and a person got the document.
      emit(result as PsJsonValue, parsed.flags.has('json'), initText(result, written));
      return 0;
    }

    case 'checkpoint': {
      try {
        const result = runCheckpointVerb(rest);
        emit(result.value, true);
        return 0;
      } catch (error) {
        refuse((error as Error).message);
      }
    }

    case 'desk': {
      const parsed = parseArguments(rest, table);
      let workspace: string;
      try {
        workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
      } catch (error) {
        // THE RESOLVER'S REFUSAL IS PASSED ON, NOT RESTATED, with the verb in front of it exactly as
        // `library.ps1` writes it. It already names the three routes and the command that creates a
        // workspace, and a second wording of that would drift from it.
        refuse(`library desk : ${(error as Error).message}`);
      }
      // THE BARE VERB IS THE OVERVIEW, which is what a reader asking "what is on my desk" types. An
      // action word in the first slot is a WRITE, and everything after it is that write's subject.
      const action = parsed.positional[0] ?? '';
      try {
        if (action === '') {
          emit(deskOverview({ workspace, seat: parsed.options.get('seat') }) as PsJsonValue, true);
          return 0;
        }
        if (!['open', 'close', 'clear'].includes(action)) {
          refuse(`library desk has no action '${action}'. It has: clear, close, open, or no action at all for the overview.`);
        }
        // THE DEFAULTS ARE THE POWERSHELL HELPER'S DEFAULTS, deliberately, down to `clear` echoing a
        // Book and the shared collection it never consulted. Two CLIs whose unstated arguments mean
        // different things are two CLIs, and the matrix compares what each one reports it did.
        // NO LOCATION IS THE LIBRARY'S OWN COLLECTION (PLAN-basic-memory.md step 1); `shared` on a local Library
        // is its Basic Memory connection once one is set up.
        const locationWord = parsed.options.get('location');
        if (locationWord !== undefined && !['shared', 'shelf', 'collection'].includes(locationWord.toLowerCase())) {
          refuse(`library desk --location is collection, shelf or shared; got '${locationWord}'.`);
        }
        const location = locationWord?.toLowerCase() as 'shared' | 'shelf' | 'collection' | undefined;
        const shelf = (parsed.options.get('shelf') ?? 'active') as 'active' | 'archive';
        // A KIND OTHER THAN book OR project IS REFUSED BY NAME (PLAN-one-step-upgrade.md small fix 1): `desk open widget
        // foo` opened Project `foo`, silently on Basic Memory, because every word but `book` read as a Project.
        const kindWord = parsed.positional[1];
        if (action !== 'clear' && kindWord !== undefined && !['book', 'project'].includes(kindWord)) {
          const slugWord = parsed.positional[2] ?? kindWord;
          refuse(`library desk ${action} takes book or project, not '${kindWord}'. Did you mean \`deskpost desk ${action} book ${slugWord}\`? Nothing was changed.`);
        }
        const kind = (kindWord ?? 'book') as 'book' | 'project';
        // A malformed slug is the Desk write's own refusal, so the server is not asked for it.
        const sharedCatalog = action === 'open' && kind === 'book' && location === 'shared' && shelf !== 'archive' && BOOK_SLUG_PATTERN.test(parsed.positional[2] ?? '')
          ? await sharedCatalogThroughConnection(workspace)
          : undefined;
        const result = deskWrite({
          workspace,
          action: action as 'open' | 'close' | 'clear',
          kind,
          location,
          shelf,
          slug: parsed.positional[2] ?? '',
          seat: parsed.options.get('seat'),
          claimToken: parsed.options.get('claim-token'),
          sharedCatalog,
        });
        emit(result as PsJsonValue, true);
        return 0;
      } catch (error) {
        refuse((error as Error).message);
      }
    }

    case 'dashboard': {
      const parsed = parseArguments(rest, table);
      try {
        const watch = parsed.flags.has('watch');
        const seat = parsed.options.get('seat');
        if (watch && !seat?.trim()) refuse('deskpost dashboard --watch needs --seat <name>: the pane never chooses a seat.');
        if (watch && parsed.flags.has('json')) refuse('deskpost dashboard --json is a one-shot read; use --watch without --json.');
        const interval = parsed.options.get('interval-seconds') ?? '5';
        if (!/^\d+$/.test(interval) || Number(interval) < 2 || Number(interval) > 60) refuse('deskpost dashboard --interval-seconds must be a whole number from 2 to 60.');
        const iterations = parsed.options.get('iterations');
        if (iterations !== undefined && (!/^\d+$/.test(iterations) || !Number.isSafeInteger(Number(iterations)) || Number(iterations) < 1)) refuse('deskpost dashboard --iterations needs a positive whole number.');
        if (!watch && (parsed.options.has('interval-seconds') || iterations !== undefined)) refuse('deskpost dashboard --interval-seconds and --iterations need --watch.');
        const width = parsed.options.get('width');
        if (width !== undefined && (!/^\d+$/.test(width) || !Number.isSafeInteger(Number(width)))) refuse('deskpost dashboard --width needs a whole number.');
        // THE DISPLAY REPORT ON THE ONE-SHOT READ (kickoffs/s220-r2 row 5): the conversation and the row's room are named here.
        const conversation = parsed.options.get('conversation'), columnsText = parsed.options.get('columns'), reserveText = parsed.options.get('reserve');
        if (watch && (conversation !== undefined || columnsText !== undefined || reserveText !== undefined)) refuse('deskpost dashboard --conversation, --columns and --reserve are for the one-shot read; use them without --watch.');
        if (conversation !== undefined && !/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/.test(conversation)) refuse('deskpost dashboard --conversation needs a conversation id: a letter or digit, then up to 127 letters, digits, hyphens or underscores.');
        if (columnsText !== undefined && (!/^\d+$/.test(columnsText) || Number(columnsText) < 20 || Number(columnsText) > 400)) refuse('deskpost dashboard --columns must be a whole number from 20 to 400.');
        const columns = columnsText === undefined ? 80 : Number(columnsText);
        if (reserveText !== undefined && (!/^\d+$/.test(reserveText) || Number(reserveText) > columns - 20)) refuse(`deskpost dashboard --reserve must be a whole number from 0 to ${columns - 20} (the columns less 20).`);
        const reserve = reserveText === undefined ? 0 : Number(reserveText);
        const workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
        if (watch) {
          await watchDashboard({ workspace, seat: seat!, width: width === undefined ? undefined : Number(width), intervalSeconds: Number(interval), iterations: iterations === undefined ? undefined : Number(iterations) });
          return 0;
        }
        const overview = deskOverview({ workspace, seat });
        const { dashboardColor, dashboardWidth, readDashboardCheckpoint } = await import('./dashboard.ts');
        const now = Date.now();
        const checkpoint = readDashboardCheckpoint(workspace, overview, now, conversation);
        const color = dashboardColor(process.stdout.isTTY === true, process.env);
        // The report reads the overview just read, so the Desk is read once; the frame draws the lines --watch draws.
        const report = dashboardReport(workspace, { seat: typeof overview['seat'] === 'string' && overview['seat'] ? overview['seat'] : seat ?? '', conversation, columns, reserve, now, overview });
        emit({ ...overview, ...checkpoint, report } as unknown as PsJsonValue, parsed.flags.has('json'), dashboardText(overview, { width: dashboardWidth(width === undefined ? undefined : Number(width), process.stdout.columns), rows: process.stdout.rows, now, color, checkpoint: checkpoint.checkpoint, report }));
        return 0;
      } catch (error) {
        refuse((error as Error).message);
      }
    }

    case 'shelf': {
      // The one Shelf verb that waits on a network answer (S41), so it is dispatched before the others.
      if (rest[0] === 'duplicates') {
        try {
          emit((await shelfDuplicates(rest.slice(1))) as PsJsonValue, true);
        } catch (error) {
          refuse((error as Error).message);
        }
        return 0;
      }
      const result = runShelfVerb(rest, programRoot());
      if (result.refusal !== null) refuse(result.refusal);
      emit(result.value!, result.asJson, result.humanText);
      return 0;
    }

    // THE WORKSPACE IS RESOLVED HERE AND THE RESOLVER'S REFUSAL IS PASSED ON, with the verb in
    // front of it exactly as `library.ps1` writes it: it already names the three routes to a
    // workspace, and a second wording of that would drift from it.
    case 'capture': {
      const parsed = parseArguments(rest, table);
      let workspace: string;
      try {
        workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
      } catch (error) {
        refuse(`library capture : ${(error as Error).message}`);
      }
      const result = captureVerb(rest, workspace);
      if (result.refusal !== null) refuse(result.refusal);
      emit(result.value!, true);
      return 0;
    }

    // THE VALUED NAMES ARE THE ACTION'S OWN (its table), so `--workspace` is found wherever it sits: a value
    // that happened to be the word `--workspace` is never taken for the option.
    case 'collection': {
      // `add-page` takes values of its own (S67), which a parser valuing only `--workspace` would turn into flags
      // and stray positionals, so it is dispatched to its own module with its own names.
      const addingPage = rest[0] === 'add-page';
      const replacingPage = rest[0] === 'replace-page';
      const parsed = parseArguments(rest, table);
      let workspace: string;
      try {
        workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
      } catch (error) {
        refuse(`library collection : ${(error as Error).message}`);
      }
      if (addingPage) {
        try {
          emit(collectionAddPage(rest.slice(1), workspace), true);
        } catch (error) {
          refuse((error as Error).message);
        }
        return 0;
      }
      if (replacingPage) {
        try {
          emit(collectionReplacePage(rest.slice(1), workspace), true);
        } catch (error) {
          refuse((error as Error).message);
        }
        return 0;
      }
      const result = await runCollectionVerb(rest, workspace);
      if (result.refusal !== null) refuse(result.refusal);
      emit(result.value!, true);
      return 0;
    }

    // A LOCAL LIBRARY'S BASIC MEMORY CONNECTION (PLAN-basic-memory.md): set-up, status, import, open-shared.
    case 'basic-memory': {
      const parsed = parseArguments(rest.slice(1), table);
      let workspace = '';
      try {
        workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
      } catch (error) {
        // THE ROLLBACK CHECK SCANS EVERY REGISTERED LIBRARY, so it answers from anywhere: install.ps1 runs it from no workspace.
        if (rest[0] !== 'rollback-check' || parsed.options.get('workspace') !== undefined) refuse(`library basic-memory : ${(error as Error).message}`);
      }
      const result = await runBasicMemoryVerb(rest, workspace, BASIC_MEMORY_ACTIONS);
      if (result.refusal !== null) refuse(result.refusal);
      emit(result.value!, true);
      return 0;
    }

    case 'hub':
    case 'shared':
    case 'publish': {
      const parsed = parseArguments(rest.slice(verb === 'publish' ? 0 : 1), table);
      let workspace: string;
      try {
        workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
      } catch (error) {
        const message = `library ${verb} : ${(error as Error).message}`;
        if (verb === 'hub' && (action === 'edit' || action === 'tidy')) process.stdout.write(JSON.stringify(hubRefusalJson(action, hostRemedies(message))) + '\n');
        refuse(message);
      }
      if (verb === 'hub' && action === 'history') {
        try {
          const history = await hubHistory(tail, workspace);
          emit(history.value, parsed.flags.has('json'), history.text);
          return 0;
        } catch (error) { refuse((error as Error).message); }
      }
      // A HUB'S LIVE STATE, READ NOW (kickoffs/s213 row 17; PLAN-hub-redesign.md section 2): read only.
      if (verb === 'hub' && action === 'status') {
        const { hubStatus, hubStatusText } = await import('./hubstatus.ts');
        const slug = (parsed.positional[0] ?? '').trim().replace(/^projects\//, '');
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) refuse('hub status needs one Hub slug, such as deskpost-dev.');
        try {
          const status = hubStatus(workspace, slug, parsed.options.get('seat'));
          emit(status as unknown as PsJsonValue, parsed.flags.has('json'), hubStatusText(status));
          return 0;
        } catch (error) { refuse((error as Error).message); }
      }
      // A HUB'S NOTES PAGES, LISTED (kickoffs/s219 row 7): read only, and only for a Hub open on this seat's Desk.
      if (verb === 'hub' && action === 'notes') {
        const { hubNotesPages } = await import('./hubpages.ts');
        const { deskEntriesForSeat, requireSeat } = await import('./seatdesk.ts');
        const slug = (parsed.positional[0] ?? '').trim().replace(/^projects\//, '');
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) refuse('hub notes needs one Hub slug, such as deskpost-dev.');
        try {
          const stateDirectory = path.join(workspace, '.claude');
          const seat = requireSeat({ seat: parsed.options.get('seat'), stateDirectory });
          if (!deskEntriesForSeat(stateDirectory, seat, 'projects').includes(`projects/${slug}`)) {
            throw new Error(`Project '${slug}' is not open on this seat's Desk. Open it first: deskpost desk open project ${slug}`);
          }
          const pages = hubNotesPages(path.join(workspace, 'collection', 'projects', slug), { prefix: parsed.options.get('prefix'), match: parsed.options.get('match') });
          const local = (iso: string) => { const at = new Date(iso); const two = (n: number) => String(n).padStart(2, '0'); return `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())} ${two(at.getHours())}:${two(at.getMinutes())}`; };
          const text = pages.length === 0
            ? `projects/${slug}: no notes pages${parsed.options.has('prefix') || parsed.options.has('match') ? ' match' : ''}.\n`
            : `projects/${slug}: ${pages.length} notes page${pages.length === 1 ? '' : 's'}, newest first\n` + pages.map(page => `  ${page.page}  ${page.size_bytes} bytes  ${local(page.modified_utc)}`).join('\n') + '\n';
          emit({ schema: 1, operation: 'Hub notes pages', hub: `projects/${slug}`, seat, pages: pages as unknown as PsJsonValue }, parsed.flags.has('json'), text);
          return 0;
        } catch (error) { refuse((error as Error).message); }
      }
      const result =
        verb === 'hub' ? await runHubVerb(rest, workspace) : verb === 'shared' ? await runSharedVerb(rest, workspace) : await runPublishVerb(rest, workspace);
      if (result.refusal !== null) {
        if (verb === 'hub' && (action === 'edit' || action === 'tidy')) process.stdout.write(JSON.stringify(hubRefusalJson(action, result.refusal)) + '\n');
        refuse(result.refusal);
      }
      emit(result.value!, true);
      return 0;
    }

    case 'book': {
      const parsed = parseArguments(rest, table);
      let workspace: string;
      try {
        workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
      } catch (error) {
        refuse(`library book : ${(error as Error).message}`);
      }
      const result = runBookVerb(rest, workspace);
      if (result.refusal !== null) refuse(result.refusal);
      emit(result.value!, true);
      return 0;
    }

    // THE AUDIT RECORD (kickoffs/s112 ruling 5): lines for a person, the document with --json.
    case 'audit': {
      if (!['revision', 'record', 'due', 'forget', 'balance'].includes(action)) refuse(`library audit has no action '${rest[0] ?? ''}'. It has balance, due, forget, record and revision.`);
      const parsed = parseArguments(tail, table);
      if (action === 'balance') {
        try {
          const { auditBalance } = await import('./auditbalance.ts');
          if (parsed.options.has('since') && parsed.positional.length || !parsed.options.has('since') && parsed.options.has('tip')) refuse('Use two refs, or --since with an optional --tip.');
          const result = auditBalance({repo: parsed.options.get('repo'), base: parsed.positional[0],
            tip: parsed.positional[1] ?? parsed.options.get('tip'), since: parsed.options.get('since')});
          emit(result.value, parsed.flags.has('json'), result.text);
        } catch (error) { refuse((error as Error).message); }
        return 0;
      }
      let workspace: string;
      try {
        workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
      } catch (error) {
        refuse(`library audit : ${(error as Error).message}`);
      }
      try {
        const result = auditVerb(action, {
          workspace,
          target: parsed.positional[0],
          revision: parsed.options.get('revision'),
          findings: parsed.options.get('findings'),
          report: parsed.options.get('report'),
          days: parsed.options.get('days'),
        });
        emit(result.value, parsed.flags.has('json'), result.text);
      } catch (error) {
        refuse((error as Error).message);
      }
      return 0;
    }

    // A KICKOFF BETWEEN OFFICES (kickoffs/s159 rows 2 and 3): `send` and `receive`, read from the words after it.
    case 'kickoff': {
      if (action !== 'check' && action !== 'next' && action !== 'send' && action !== 'receive' && action !== 'status') refuse(`library kickoff has no action '${rest[0] ?? ''}'. It has: check, next, receive, send, status.`);
      let parsed: ReturnType<typeof parseArguments>;
      try { parsed = parseArguments(tail, table); }
      catch (error) { refuse((error as Error).message, action === 'check' ? 2 : 1); }
      let workspace: string;
      try {
        workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
      } catch (error) {
        refuse(`library kickoff : ${(error as Error).message}`);
      }
      // THE CHECK hub edit RUNS AT POSTING, ON A FILE (kickoffs/s174 row 2): the tool's lines and exits, and it writes nothing.
      if (action === 'check') {
        const file = parsed.positional[0] ?? '';
        // THE FIRST POINTER IS THE ONE TO OPEN (kickoffs/s213 row 7; PLAN-hub-redesign.md A1-04): this seat's Hub queue,
        // read; exit 0 for the first pending Run pointer, 1 naming the first otherwise.
        const openId = parsed.options.get('open');
        if (openId !== undefined) {
          if (file || !openId.trim()) {
            refuse(`usage: ${VERBS.kickoff!.usage.split('; ')[1]}`, 2);
          }
          let verdict: ReturnType<typeof openVerdict> & { hub: string };
          try {
            const { hub, lines } = seatHubNext(workspace);
            verdict = { ...openVerdict(lines, hub, openId), hub };
          } catch (error) {
            refuse((error as Error).message);
          }
          if (parsed.flags.has('json')) emit({ id: openId.trim(), hub: `projects/${verdict.hub}`, ok: verdict.ok, first: verdict.first, pending: verdict.pending, message: verdict.message }, true);
          else writeStdout(verdict.message + '\n');
          return verdict.ok ? 0 : 1;
        }
        if (!file) {
          refuse(`usage: ${VERBS.kickoff!.usage.split('; ')[0]}`, 2);
        }
        let text: string;
        try {
          text = fs.readFileSync(file, 'utf8');
        } catch (error) {
          refuse(`kickoff-check: cannot read ${file}: ${(error as Error).message}`, 2);
        }
        let verdict: { problems: string[]; warnings: string[] };
        try {
          verdict = judgeKickoff(text, workspace, { placeholders: !parsed.flags.has('posted'), postedHint: true });
        } catch (error) {
          refuse(`kickoff-check: ${(error as Error).message}`, 2);
        }
        if (parsed.flags.has('json')) emit({ file, complete: verdict.problems.length === 0, problems: verdict.problems, warnings: verdict.warnings }, true);
        else writeStdout(verdictText(file, verdict));
        return verdict.problems.length === 0 ? 0 : 1;
      }
      if (action === 'status') {
        const { resolveSeatName } = await import('./seatdesk.ts');
        const resolved = resolveSeatName({ seat: parsed.options.get('seat'), stateDirectory: path.join(workspace, '.claude') });
        if (resolved.status !== 'named') refuse(`deskpost kickoff status reads the builders as a seat's Desk sees them, so it needs a seat: pass --seat <name>. ${resolved.message}`.trim());
        let rows: ReturnType<typeof builderRunStates>;
        try { rows = builderRunStates(workspace, resolved.seat!); }
        catch (error) { refuse((error as Error).message); }
        if (parsed.flags.has('json')) emit(rows as unknown as PsJsonValue, true);
        else writeStdout(kickoffStatusText(rows));
        return 0;
      }
      try {
        const result = action === 'send'
          ? kickoffSend({ page: parsed.positional[0] ?? '', library: parsed.options.get('library') ?? '', forSeat: parsed.options.get('for') ?? '',
            preflightReceipt: parsed.options.get('preflight-receipt'), supersedes: parsed.options.get('supersedes') }, workspace)
          : await kickoffReceive({ letter: parsed.positional[0] ?? '' }, workspace);
        emit(result, true);
      } catch (error) {
        refuse((error as Error).message);
      }
      return 0;
    }

    // A SEAT'S OWN MAIL (kickoffs/s108 ruling 2; kickoffs/s120 row 3): `list` and `close`, read from the words after it.
    case 'letters': {
      const parsed = parseArguments(tail, table);
      let workspace: string;
      try {
        workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
      } catch (error) {
        refuse(`library letters : ${(error as Error).message}`);
      }
      if (action === 'list') {
        const listed = lettersListVerb(tail, workspace);
        if (listed.refusal !== null) refuse(listed.refusal);
        emit(listed.value!, parsed.flags.has('json'), listed.text);
        return 0;
      }
      const result = lettersCloseVerb(tail, workspace);
      if (result.refusal !== null) refuse(result.refusal);
      emit(result.value!, true);
      return 0;
    }

    // A SEAT'S OWN REPORT (kickoffs/s130 row 2; ADR-0083): `amend` and `withdraw`, read from the words after it.
    case 'reports': {
      if (action !== 'amend' && action !== 'list' && action !== 'send-pending' && action !== 'withdraw' && action !== 'triager') {
        refuse(`Choose an action for deskpost reports: ${VERBS['reports']!.actions.join(', ')}.`);
      }
      const parsed = parseArguments(tail, table);
      let workspace: string;
      try {
        workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
      } catch (error) {
        refuse(`library reports : ${(error as Error).message}`);
      }
      if (action === 'list') {
        const listed = reportsListVerb(tail, workspace);
        if (listed.refusal !== null) refuse(listed.refusal);
        emit(listed.value!, parsed.flags.has('json'), listed.text);
        return 0;
      }
      const result = action === 'send-pending' ? (await import('./capture.ts')).reportsSendPendingVerb(tail, workspace) : action === 'triager' ? await reportsTriagerVerb(tail, workspace) : reportsVerb(action, tail, workspace);
      // Let the asynchronous transport drain before exiting on a triager refusal (Windows/libuv).
      if (action === 'triager' && result.refusal !== null) {
        if (refusalOutput.json && !refusalOutput.written) {
          writeStdout(asciiJson(psConvertToJson(hostRemedyFields({ status: 'refused', refusal: hostRemedies(result.refusal),
            verb: refusalOutput.verb, action: refusalOutput.action }))));
        }
        process.stderr.write(hostRemedies(result.refusal) + '\n');
        return 1;
      }
      if (result.refusal !== null) refuse(result.refusal);
      emit(result.value!, true);
      return 0;
    }

    case 'raw': {
      const parsed = parseArguments(rest, table);
      let workspace: string;
      try {
        workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
      } catch (error) {
        refuse(`library raw : ${(error as Error).message}`);
      }
      const action = parsed.positional[0] ?? '';
      const result =
        action === 'search'
          ? runRawSearch(rest, workspace)
          : action === 'owners'
            ? runRawOwners(rest, workspace)
            : { refusal: `library raw has no action '${action}'. It has: owners, search.`, value: null };
      if (result.refusal !== null) refuse(result.refusal);
      emit(result.value!, true);
      return 0;
    }

    // WHAT WAITS ON ERIC (kickoffs/s161 row 4): the five sections, read from the Library's files.
    case 'needs-you': {
      const parsed = parseArguments(rest, table);
      let workspace: string;
      try {
        workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
      } catch (error) {
        refuse(`library needs-you : ${(error as Error).message}`);
      }
      try {
        const needs = readNeedsYou(workspace);
        if (parsed.flags.has('write')) {
          const done = writeNeedsYou(workspace, needs);
          if (done.status === 'refused') refuse(`The page ${done.path} was not written: ${done.reason}. Nothing was written.`);
          emit({ schema: 1, operation: 'Write the needs-you page', workspace, status: done.status, path: done.path } as PsJsonValue, parsed.flags.has('json'),
            done.status === 'written' ? `Wrote ${done.path}.` : `${done.path} already says this; nothing was written.`);
          return 0;
        }
        emit({ schema: 1, operation: 'Needs you', workspace, sections: needs.sections, problems: needs.problems } as unknown as PsJsonValue, parsed.flags.has('json'), needsYouText(needs));
      } catch (error) {
        refuse((error as Error).message);
      }
      return 0;
    }

    case 'meanwhile': {
      if (action !== 'prepare') refuse(`library meanwhile has no action '${rest[0] ?? ''}'. It has: prepare.`);
      const parsed = parseArguments(tail, table);
      const workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
      const { resolveSeatName } = await import('./seatdesk.ts');
      const resolved = resolveSeatName({ seat: parsed.options.get('seat'), stateDirectory: path.join(workspace, '.claude') });
      if (resolved.status !== 'named') refuse(`deskpost meanwhile prepare needs a seat: pass --seat <name>. ${resolved.message}`.trim());
      const { meanwhilePrepare } = await import('./meanwhile.ts');
      const result = meanwhilePrepare(workspace, resolved.seat!);
      emit(result as unknown as PsJsonValue, parsed.flags.has('json'), result.request);
      return 0;
    }

    // THE VAULT CONNECTION (kickoffs/s161 row 1): `connect`, `disconnect` and `status`, read from the words after it.
    case 'vault': {
      if (action !== 'connect' && action !== 'disconnect' && action !== 'status') refuse(`library vault has no action '${rest[0] ?? ''}'. It has: connect, disconnect, status.`);
      const parsed = parseArguments(tail, table);
      let workspace: string;
      try {
        workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
      } catch (error) {
        refuse(`library vault : ${(error as Error).message}`);
      }
      try {
        const result = vaultVerb(action, workspace, {
          folder: parsed.positional[0],
          preflight: parsed.flags.has('preflight'),
          userConfirmed: parsed.flags.has('user-confirmed'),
          planId: parsed.options.get('plan-id'),
        });
        emit(result.value, parsed.flags.has('json') || action !== 'status', result.text);
      } catch (error) {
        refuse((error as Error).message);
      }
      return 0;
    }

    // UNDO AND REDO (kickoffs/s166 row 2): s165's state machine, one journal or undo record per run.
    case 'undo':
    case 'redo': {
      const parsed = parseArguments(rest, table);
      const id = parsed.positional[0];
      const listing = verb === 'undo' && parsed.flags.has('list');
      if (listing === (id !== undefined)) refuse(verb === 'undo' ? 'library undo takes one journal id, or --list. Nothing was run.' : 'library redo takes one undo id. Nothing was run.');
      let workspace: string;
      try {
        workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
      } catch (error) {
        refuse(`library ${verb} : ${(error as Error).message}`);
      }
      try {
        const result = listing ? undoList(workspace) : verb === 'undo' ? undoJournal(workspace, id!) : redoUndo(workspace, id!);
        emit(result as PsJsonValue, true);
      } catch (error) {
        refuse((error as Error).message);
      }
      return 0;
    }

    // THE COUNT OF ASKS (kickoffs/s166 row 3): read only, unless --write keeps it for the Desk.
    case 'train': {
      const parsed = parseArguments(tail, table);
      try {
        const workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
        if (action === 'show') {
          const id = parsed.positional[0] ?? '';
          const item = readTrain(workspace)?.items.find(item => item.id === id);
          if (!item) throw new Error(`Unknown train item '${id}'.`);
          const fields = Object.entries(item).map(([key, value]) => `${key === 'first_asked' ? 'First asked' : key === 'id' ? 'Identifier' : key[0]!.toUpperCase() + key.slice(1)}: ${readerText(value)}`);
          let history = '';
          try { history = fs.readFileSync(path.join(workspace, 'internal', 'train', 'history.jsonl'), 'utf8'); }
          catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
          const lines = history.split(/\r?\n/).filter((line, index) => {
            if (!line.trim()) return false;
            try { return JSON.parse(line).id === id; }
            catch { throw new Error(`internal/train/history.jsonl, line ${index + 1} is not valid history JSON.`); }
          });
          emit(item as PsJsonValue, parsed.flags.has('json'), fields.concat('History:', ...lines.map(readerText)).join('\n'));
          return 0;
        }
        if (action === 'check') {
          const result = checkTrain(workspace);
          emit(result as PsJsonValue, parsed.flags.has('json'), result.findings.map(f => f.message).concat(result.count ? `${result.count} finding${result.count === 1 ? '' : 's'}` : 'no findings (0)').join('\n'));
          return result.count ? 1 : 0;
        }
        let changeSummary = '';
        const record = action === '' || action === 'page' ? readTrain(workspace)
          : changeTrain(workspace, action, parsed.positional[0] ?? '', parsed.options, parsed.flags, new Date(), summary => { changeSummary = summary; });
        const text = changeSummary || trainText(record, action === 'page', parsed.options.get('by'));
        emit((parsed.options.get('by') === 'lane' ? trainLanePage(record) : record) as PsJsonValue, parsed.flags.has('json'), text);
      } catch (error) {
        refuse((error as Error).message);
      }
      return 0;
    }

    case 'asks': {
      const parsed = parseArguments(rest, table);
      let workspace: string;
      try {
        workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
      } catch (error) {
        refuse(`library asks : ${(error as Error).message}`);
      }
      try {
        const count = countAsks(workspace, { since: parsed.options.get('since'), until: parsed.options.get('until') });
        const written = parsed.flags.has('write') ? writeAsksMeasure(workspace, count) : null;
        emit({ ...count, ...(written !== null ? { written: written } : {}) } as PsJsonValue, parsed.flags.has('json'), asksText(count) + (written !== null ? `\nKept as ${written}.` : ''));
      } catch (error) {
        refuse((error as Error).message);
      }
      return 0;
    }

    case 'triage': {
      const parsed = parseArguments(rest, table);
      let workspace: string;
      try {
        workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
      } catch (error) {
        refuse(`library triage : ${(error as Error).message}`);
      }
      const result = runTriageVerb(rest, workspace);
      if (result.refusal !== null) refuse(result.refusal);
      emit(result.value!, true);
      return 0;
    }

    case 'notebook': {
      const parsed = parseArguments(rest, table);
      let workspace: string;
      try {
        workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
      } catch (error) {
        refuse(`library notebook : ${(error as Error).message}`);
      }
      const result = runNotebookVerb(rest, workspace);
      if (result.refusal !== null) refuse(result.refusal);
      emit(result.value!, true);
      return 0;
    }

    // THE REPORT IS PRINTED WHATEVER THE EXIT CODE, because a failed check is part of the outcome rather
    // than a crash: exit 1 with the report, exactly as the runner it ports.
    case 'doctor': {
      const result = runDoctor(rest, programRoot());
      if (result.refusal !== null) refuse(result.refusal);
      emit(result.value!, rest.includes('--json'), doctorText(result.value as Record<string, unknown>));
      return result.exitCode;
    }

    // WHAT THE LIBRARY HOLDS, seatless and offline (PLAN-correct-and-find.md D5): the data the menu's `l` renders.
    case 'browse': {
      const result = runBrowseVerb(rest);
      if (result.refusal !== null) refuse(result.refusal);
      emit(result.value!, rest.includes('--json'), result.humanText);
      return 0;
    }

    // THE INSTALLER'S CONVERSATION, ITS PLANNER AND ITS APPLY, and a Library made later (PLAN-install-onboarding.md, ADR-0057).
    // THE MAIN MENU BY NAME, which is also how a suite reaches it with scripted answers (ADR-0059).
    case 'menu': {
      const result = await runMenuVerb(rest);
      if (result.refusal !== null) refuse(result.refusal);
      return result.exitCode;
    }

    // WHICH LIBRARY BARE `deskpost` OPENS (step 5a): the list, and `default <folder>`.
    case 'library': {
      if (rest[0] === 'move') {
        const { runLibraryMoveCommand } = await import('./librarymove.ts');
        const parsed = parseArguments(rest, table);
        const preview = (await runLibraryMoveCommand({ destination: parsed.positional[1],
          workspace: parsed.options.get('workspace'), registryRoot: parsed.options.get('registry-root'),
          preflight: parsed.flags.has('preflight'), userConfirmed: parsed.flags.has('user-confirmed'),
          planId: parsed.options.get('plan-id'), resume: parsed.options.get('resume'), rollback: parsed.options.get('rollback'),
          plain: parsed.flags.has('plain'), details: parsed.flags.has('details'), json: parsed.flags.has('json'), cleanup: parsed.flags.has('clean-up') }));
        if (preview.refusal !== null && !preview.screenShown) refuse(preview.refusal);
        if (!preview.screenShown) emit(preview.value!, rest.includes('--json'), preview.humanText);
        return preview.exitCode ?? (preview.refusal ? 1 : 0);
      }
      // FORGET (kickoffs/s146 row 1) is the registry's own writer, so it lives beside the registry, not the menu.
      if (rest[0] === 'forget') {
        const parsed = parseArguments(rest, table);
        const forgot = forgetLibrary({
          target: parsed.positional[1],
          registryRoot: parsed.options.get('registry-root'),
          preflight: parsed.flags.has('preflight'),
          confirmed: parsed.flags.has('user-confirmed'),
          planId: parsed.options.get('plan-id'),
        });
        if (forgot.refusal !== null) refuse(forgot.refusal);
        emit(forgot.value!, rest.includes('--json'), forgot.humanText);
        return 0;
      }
      const result = runLibraryVerb(rest);
      if (result.refusal !== null) refuse(result.refusal);
      emit(result.value!, rest.includes('--json'), result.humanText);
      return 0;
    }

    // A LIBRARY'S PLACE IN THE POSTBOX (kickoffs/s121 row 9): setup writes to a server only on its plan id's yes.
    case 'postbox': {
      const parsed = parseArguments(rest, table);
      let workspace: string;
      try {
        workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
      } catch (error) {
        refuse(`library postbox : ${(error as Error).message}`);
      }
      const result = await runPostboxVerb(rest, workspace);
      if (result.refusal !== null) refuse(result.refusal);
      emit(result.value!, true);
      return 0;
    }

    case 'setup': {
      // THE FORK AN INSTALL ENDS ON (step 5): install.ps1 runs it once the lock is released and `pending` is cleared.
      if (rest.includes('--welcome')) {
        const welcome = await runWelcomeVerb(rest);
        if (welcome.refusal !== null) refuse(welcome.refusal);
        return welcome.exitCode;
      }
      const result = await runSetupVerb(rest);
      if (result.refusal !== null) refuse(result.refusal);
      if (result.value !== null) emit(result.value, result.asJson, result.humanText);
      else if (result.humanText) writeStdout(result.humanText);
      return result.exitCode;
    }

    // INSTALL WITHOUT POWERSHELL (PLAN-install-without-powershell.md, ADR-0066): the bootstrap, or with --extracted the installer.
    case 'install': {
      const result = await installVerb(rest);
      if (result.refusal !== null) refuse(result.refusal);
      return result.exitCode;
    }

    case 'upgrade': {
      const result = await upgradeVerb(rest);
      if (result.refusal !== null) refuse(result.refusal);
      return result.exitCode;
    }

    case 'finish-uninstall': {
      if (process.platform !== 'win32') refuse('library finish-uninstall finishes a Windows uninstall; it is started by `deskpost uninstall` and never run by hand.');
      const result = runFinishUninstall(rest);
      if (result.refusal !== null) refuse(result.refusal);
      return result.exitCode;
    }

    case 'process': {
      const result = await runProcessVerb(rest);
      if (result.refusal !== null) refuse(result.refusal);
      emit(result.value!, true);
      return 0;
    }

    // AN INSTALL'S LIFE AFTER IT IS MADE (PLAN-install-onboarding.md step 8, ADR-0058).
    case 'uninstall':
    case 'rollback': {
      if (process.platform !== 'win32') refuse(`library ${verb} is for a Windows install in 1.1; on macOS and Linux, install.sh --rollback switches back, and removing ~/.local/share/deskpost and its link removes it.`);
      const result = verb === 'uninstall' ? await uninstallVerb(rest) : await rollbackVerb(rest);
      if (result.refusal !== null) refuse(result.refusal);
      if (result.value !== null) emit(result.value, result.asJson, result.humanText);
      else if (result.humanText) writeStdout(result.humanText);
      return result.exitCode;
    }

    case 'compile': {
      const parsed = parseArguments(rest, table);
      let workspace: string;
      try {
        workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
      } catch (error) {
        refuse(`library compile : ${(error as Error).message}`);
      }
      const result = runCompileVerb(rest, workspace);
      if (result.refusal !== null) refuse(result.refusal);
      emit(result.value!, true);
      return 0;
    }

    case 'reset': {
      const parsed = parseArguments(rest, table);
      let workspace: string;
      try {
        workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
      } catch (error) {
        refuse(`library reset : ${(error as Error).message}`);
      }
      const result = runResetVerb(rest, workspace);
      if (result.refusal !== null) refuse(result.refusal);
      emit(result.value!, true);
      return 0;
    }

    case 'migrate': {
      const parsed = parseArguments(rest, table);
      let workspace: string;
      try {
        workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
      } catch (error) {
        refuse(`library migrate : ${(error as Error).message}`);
      }
      const result = runMigrateVerb(rest, workspace);
      if (result.refusal !== null) refuse(result.refusal);
      emit(result.value!, true);
      return 0;
    }

    case 'seat': {
      if (action === 'context') {
        const parsed = parseArguments(tail, table);
        const { readOwnContext } = await import('./conversation.ts');
        const reading = await readOwnContext();
        emit({ schema: 1, operation: 'Read current session context', ...reading }, parsed.flags.has('json'),
          reading.status === 'known'
            ? `Context: ${reading.used_tokens} of ${reading.window_tokens} tokens (${reading.percent}%).`
            : 'Context: unknown. This session did not identify a readable context record.');
        return 0;
      }
      // `seat hold` is the claim holder `seat enter` spawns: it prints nothing and its exit code is
      // the whole of what it says, so it is returned rather than emitted.
      return await runSeatVerb(rest, (value, humanText) => emit(value, humanText === undefined, humanText), refuse);
    }

    case 'hook': {
      // A HOOK'S DISPATCH AND ITS CHILDREN SKIP RESTART RECOVERY (kickoffs/s281 row 3; RR-17): SessionStart's resumed
      // `seat enter` inherits this, so hooks stay fast and the first ordinary command stays the one that recovers.
      process.env[HOOK_ORIGIN_VARIABLE] = '1';
      // A GUARD'S STDOUT IS ITS WHOLE ANSWER and its exit code is 0 whatever it decided: a deny is a
      // document, an allow is silence. Only a call that names no guard is a refusal.
      const result = runHookVerb(rest);
      if (result.refusal !== null) refuse(result.refusal);
      if (result.stdout) writeStdout(hostHookOutput(result.stdout));
      return 0;
    }

    case 'mcp': {
      const result = await runMcpVerb(rest);
      if (result.refusal !== null) refuse(result.refusal);
      // `mcp serve` answers on stdout as it runs, and has no one result to emit when stdin closes.
      if (result.value !== null) emit(result.value, true);
      return result.exitCode;
    }

    default:
      // EVERY VERB THE MATRIX NAMES IS DECLARED, SO THIS IS WHERE THE UNPORTED ONES LAND, and they
      // refuse by name rather than exiting 0 on a command they did not run. A kernel that said
      // nothing here would compare green against an arm that had done the work.
      if (VERBS[verb]!.ported) {
        refuse(`library ${verb} is declared ported and has no dispatch branch; that is a defect in this file.`);
      }
      refuse(notPortedRefusal(verb));
  }
}

// EXPORTED FOR THE SELF-TEST, AND RUN ONLY WHEN THIS FILE IS THE ENTRY POINT. A suite that reaches a
// verb by importing its function has not tested the front door -- which is the defect S12 recorded
// against the acceptance harness itself -- so the self-test runs this file as a CHILD PROCESS and
// this guard is what lets it also import the parser without running a command.
const invokedDirectly =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (invokedDirectly) {
  process.stdout.write = new Proxy(process.stdout.write, {
    apply(writer, stream, args) {
      refusalOutput.written = true;
      return Reflect.apply(writer, stream, args);
    },
  });
  // THE RESTART RECOVERY PASS RUNS AT THIS ENTRY POINT ONLY (kickoffs/s281 row 3), at the command's first Library
  // resolution, before its own Library work; never for a hook's dispatch or anything that dispatch starts, which is marked
  // before the write ledger, the first thing that can resolve a Library.
  {
    const typed = process.argv.slice(2);
    const verb = typed[0] === '--workspace' ? typed[2] : typed[0];
    if (verb === 'hook') process.env[HOOK_ORIGIN_VARIABLE] = '1';
    // THE MAIN MENU SHOWS ONLY THE MENU (kickoffs/s287-r2 row 1): the pass runs there too, and prints nothing. The menu is
    // bare `deskpost`, `deskpost menu`, and the install's welcome (`setup --welcome`), which leads into it.
    const menu = verb === undefined || verb === 'menu' || (verb === 'setup' && typed.includes('--welcome'));
    enableRestartRecovery({ notice: !menu });
  }
  // A CUT COMMAND LINE STARTS NO LEDGER ENTRY: `main` refuses it before anything else (kickoffs/s246-r2 row 1).
  writeLedger = inlineCutWriteRefusal(process.argv.slice(2)) === null ? startWriteLedger(process.argv.slice(2)) : null;
  main(process.argv.slice(2))
    .then((code) => {
      process.exitCode = code;
      finishWriteLedger(writeLedger, code);
      // THE "NEEDS YOU" PAGE KEPT CURRENT (kickoffs/s161 row 6): after a verb that exited 0 and can change it; a failure is
      // one line on standard error and never this exit code.
      if (code === 0) refreshAfterCommand(process.argv.slice(2));
    })
    .catch((error: unknown) => {
      const message = (error as Error).message ?? String(error);
      const exitCode = error instanceof CliRefusal ? error.exitCode : 1;
      finishWriteLedger(writeLedger, 1, !writerDispatched, error instanceof CliRefusal ? message : undefined);
      process.stderr.write((error instanceof CliRefusal ? hostRemedies(message) : message) + '\n');
      if (error instanceof CliRefusal && (refusalOutput.json || refusalOutput.verb === 'checkpoint') && !refusalOutput.written) {
        writeStdout(asciiJson(psConvertToJson(hostRemedyFields({ status: 'refused', refusal: hostRemedies(message),
          verb: refusalOutput.verb, action: refusalOutput.action }))));
      }
      process.exitCode = exitCode;
      // A BACKSTOP, NOT THE EXIT: the loop ends on its own once the transport has closed. Only a handle a refused verb left
      // open (a timer, a child's pipe) keeps it past ten seconds, and then the exit is forced; unref'd, it never waits.
      setTimeout(() => process.exit(exitCode), 10_000).unref();
    });
}

export { main, NO_WORKSPACE_REFUSAL, resolveWorkspace };
