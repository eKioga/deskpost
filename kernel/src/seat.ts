/**
 * `library seat` -- sit down at a seat, hold its claim, retire it. S14's second half.
 *
 * The PowerShell originals are `tools/Enter-LibrarySeat.ps1`, `tools/Invoke-SeatClaimHolder.ps1`,
 * `tools/Retire-Seat.ps1` and the binding, holder-attempt and conversation-record halves of
 * `tools/LibrarySeat.ps1`. What made this a half of its own rather than part of the Desk port is the
 * identity it rests on -- a pid AND the recorded start time of the process now at that pid -- which
 * Node does not expose and `procstart.ts` now reads.
 *
 * WHAT IS NOT HERE, STATED RATHER THAN THINNED:
 *
 *   `seat enter --create` VALIDATES AGAINST THE LOCAL COLLECTION ONLY (S30). Creating a seat checks its
 *   Project against the Active Project Catalog; a creation that skipped it is the divergence that once
 *   bound a seat to a Hub that did not exist. Until S30 the kernel had no catalog to read and refused
 *   by name. It reads the local collection's now, which is Tier 0 opening a Seat with no Basic Memory;
 *   a workspace attached to Basic Memory is still refused, naming the shared backend as unported.
 *   `seat start` (the launcher) and `seat status` are declared and refuse by name. Their rows are
 *   independent -- only a launched session can show the launcher -- and neither blocks S14's two.
 *
 * THE HOLDER IS THIS SAME PROGRAM, spawned detached as `seat hold`, because the verb that binds a seat
 * lives for a second and the agent it binds lives for hours. It holds the claim the kernel's way --
 * `.claim` share-everything and `.claim.lock` share-nothing -- which `seatclaim.ts` explains.
 */

import { startSessionCheck } from './postbox.ts';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as crypto from 'node:crypto';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { clearStaleStaging, writeAtomicText } from './fsx.ts';
import { psConvertToJson, type PsJsonValue } from './psjson.ts';
import { utcRoundTrip } from './journal.ts';
import { parseArguments } from './argv.ts';
import { argumentTable } from './verbs.ts';
import { requireWorkspace } from './workspace.ts';
import { assertSeatRegistryLockHeld, enterSeatRegistryLock, exitBookLock, isSeatRegistryLockHeld } from './locks.ts';
import {
  deskFilePath,
  deskStateDirectory,
  readDeskFileLines,
  resolveSeatName,
  SEAT_SLUG_PATTERN,
  seatDirectoryNames,
  seatsDirectory,
  setDeskEntryForSeat,
} from './seatdesk.ts';
import { assertSeatRegistered, psSortCompare, readNotebookTopicOwners, seatIncarnationStatus } from './notebook.ts';
import { letterTally, pendingCaptureNotes, pendingLetterPagesForSeat, pendingLetterGoForSeat, readSeatRegistry, readSeatRetirementRecords } from './desk.ts';
import { isAddressedTo } from './shelfnote.ts';
import { identityRowsOfRegistry, pastNameRefusal, readSeatIdentityView, renamedAway, seatIncarnation } from './seatincarnation.ts';
import { openCollection } from './collection.ts';
import { activateFreshNotebookLayout, migratingRefusal, readNotebookLayout, seatNotebookRelative } from './notebooklayout.ts';
import {
  agentProcessIdentity,
  assertNoMaintenanceBarrier,
  enterSeatClaim,
  exitSeatClaim,
  getSeatClaimState,
  getSeatStateDecision,
  launcherProofDetail,
  orphanedSeatPhrase,
  readSeatBinding,
  seatBindingForAgent,
  seatBindingPath,
  seatClaimField,
  testSeatAgentAlive,
  readSeatActivity,
  seatActivityPath,
  testSeatClaim,
  writeSeatActivity,
  type HeldClaim,
} from './seatclaim.ts';
import { currentAgentAssistant, currentAgentProcessId } from './procstart.ts';
import { nativeProcessCalls, nativeWaitForExit, runInstalledProcess } from './win32proc.ts';
import { agentExecutable, findAssistant, installRootOf, resolveOnPath } from './machine.ts';
import { ASSISTANT_LABEL, isConversationId, seatConversationRecord, seatConversationView, newConversationId, recordAssistant, seatMessageAddress, sessionTranscriptPath, type Assistant } from './conversation.ts';
import { isCompiled, programRoot } from './programroot.ts';
import { addedDirArguments, addedDirsPath, addedDirsStatus, lettersPromptArguments, nameArguments, seatDirsResult } from './seatdirs.ts';
import { seatStatusText } from './human.ts';
import { carriesMetadata, metadataFor, metadataJson, rawMetadata, readSeatMetadata, seatLabel, seatMetadata, destinationOf } from './seatmeta.ts';
import { readRegistryRows, writeSeatRegistry } from './seatregistry.ts';
import { appendHistoryCommit, appendHistoryRecords, newAttemptId, readSeatHistory, seatHistoryState } from './seathistory.ts';
import { seatDefaultsResult } from './seatdefaults.ts';
import { deskWrite, unopenedDefaultBooks, validateDeskBookRoot } from './desk.ts';
import { parseBookRoot } from './places.ts';
import { seatDescribeResult } from './seatdescribe.ts';
import {
  batchSeatStartPlanId,
  isWrappedPlanId,
  planFields,
  planSetsFields,
  registryFileDigest,
  SEAT_START_OPTIONS,
  seatCreationPlanId,
  creationPlanSettings,
  seatStartPlan,
  SeatStartPlanRefusal,
  type SeatStartPlan,
} from './seatstartplan.ts';
import { seatCardsResult, seatCardsText } from './seatcards.ts';
import { assertNoSeatRename, seatRenameJournals } from './seatpaths.ts';
import { seatRenameResult } from './seatrename.ts';
import { inboundPolicyLabel, inboundSettingsArguments, inboundSettingsPath, readInboundSettings, seatInboundPolicy, seatSettingsResult, type InboundRead } from './seatinbound.ts';
import { readPaneSetting, writePaneSetting, paneDecision } from './seatpane.ts';

import { classifyCommand, emptyLaunchRecord, escapedArgv, planSeatLaunch, readSeatLaunch, seatLaunchPath, writeSeatLaunch } from './seatlaunch.ts';
import { projectSlugArgument } from './hubslug.ts';

const LIBRARY_OUTPUT_SCHEMA = 1;

class SeatRefusal extends Error {}

function refuse(message: string): never {
  throw new SeatRefusal(message);
}

function sleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function newId(): string {
  return crypto.randomUUID().replace(/-/g, '');
}

function seconds(from: number): number {
  return Date.now() + from * 1000;
}

// --- The holder attempt (ADR-0018, PLAN-seat-launch.md step 4) --------------------------------------
//
// A claim is an open handle, and the process that must hold it is not the process that decides to.
// The attempt id is what tells THIS verb's holder from one a previous, timed-out attempt left behind;
// its deadline is what makes every launch self-abandoning.

const HOLDER_ATTEMPT_STATES = ['pending', 'committed', 'abandoned'];

/** How long past its deadline a holder still waits for the verb's commit (see `seatHold`, step 3). */
const HOLDER_COMMIT_GRACE_MS = 10000;

export function seatHolderAttemptPath(stateDirectory: string, seat: string): string {
  return path.join(deskStateDirectory(stateDirectory, seat), 'holder-attempt.json');
}

export function seatConversationsPath(stateDirectory: string, seat: string): string {
  return path.join(deskStateDirectory(stateDirectory, seat), 'conversations.json');
}

interface HolderAttempt {
  seat?: string;
  attempt_id: string;
  holder_pid?: number;
  started_utc?: string;
  deadline_utc: string;
  state: string;
}

/** LOCK-FREE ON PURPOSE -- the holder reads it while the verb holds the registry lock -- and fails closed. */
function readSeatHolderAttempt(stateDirectory: string, seat: string): HolderAttempt | null {
  const file = seatHolderAttemptPath(stateDirectory, seat);
  if (!fs.existsSync(file)) return null;
  let parsed: HolderAttempt;
  try {
    parsed = JSON.parse(strictUtf8(file)) as HolderAttempt;
  } catch (error) {
    throw new Error(`The holder attempt at ${file} is not valid JSON: ${(error as Error).message}.`);
  }
  for (const required of ['attempt_id', 'state', 'deadline_utc']) {
    if (!(required in parsed)) throw new Error(`The holder attempt at ${file} has no '${required}' field.`);
  }
  if (!HOLDER_ATTEMPT_STATES.includes(String(parsed.state))) {
    throw new Error(
      `The holder attempt at ${file} has state '${String(parsed.state)}'; expected one of ${HOLDER_ATTEMPT_STATES.join(', ')}.`,
    );
  }
  return parsed;
}

/**
 * WHO HOLDS A HELD SEAT, NEVER "AGENT PROCESS 0" (kickoffs/s169 row 1): a live committed binding names its agent; a
 * launcher's claim with none names the launcher's agent, else the holder attempt's process, else says it cannot.
 */
function seatHolderPhrase(stateDirectory: string, seat: string, state: { agentPid: number; agentStartUtc: string; bindingState: string; bindingStale: boolean }): string {
  // ONLY A LIVE HOLDER IS NAMED (kickoffs/s170-r2 row 5): a pending binding is no binding, and a holder attempt's
  // process is named only while it runs.
  if (state.agentPid > 0 && state.bindingState === 'committed' && !state.bindingStale) return `at agent process ${state.agentPid}${state.agentStartUtc ? ` (started ${state.agentStartUtc})` : ''}`;
  const launcher = launcherProofDetail(stateDirectory, seat);
  if (launcher.outcome === 'other-agent' && launcher.agentPid) return `at the launcher's agent process ${launcher.agentPid}`;
  let holderPid = 0;
  try { holderPid = Number(readSeatHolderAttempt(stateDirectory, seat)?.holder_pid ?? 0); } catch { /* unreadable: not named */ }
  if (holderPid > 0 && agentProcessIdentity(holderPid, { fresh: true }) !== null) return `held by the seat's claim holder (process ${holderPid})`;
  return `whose holder could not be named (deskpost seat status --seat ${seat} shows it)`;
}

function writeSeatHolderAttempt(options: {
  workspace: string;
  stateDirectory: string;
  seat: string;
  attemptId: string;
  deadlineUtc: string;
  state: 'pending' | 'committed' | 'abandoned';
  holderPid?: number;
  startedUtc?: string;
}): string {
  assertSeatRegistryLockHeld(options.workspace, 'Writing a seat holder attempt');
  const record: Record<string, PsJsonValue> = {
    seat: options.seat,
    attempt_id: options.attemptId,
    holder_pid: options.holderPid ?? 0,
    started_utc: options.startedUtc ?? utcRoundTrip(),
    deadline_utc: options.deadlineUtc,
    state: options.state,
  };
  const file = seatHolderAttemptPath(options.stateDirectory, options.seat);
  writeAtomicText(file, psConvertToJson(record) + '\n');
  return file;
}

/** A LIVE handle is refused unless `force`: the record is the only instruction its holder is listening for. */
function removeSeatHolderAttempt(workspace: string, stateDirectory: string, seat: string, force = false): boolean {
  assertSeatRegistryLockHeld(workspace, 'Removing a seat holder attempt');
  const file = seatHolderAttemptPath(stateDirectory, seat);
  if (!fs.existsSync(file)) return false;
  if (!force && testSeatClaim(stateDirectory, seat)) {
    throw new Error(
      `Seat '${seat}' has a LIVE claim handle, so its holder attempt is not removable: that record is the ` +
        'only thing telling the holder to let go. Mark the attempt abandoned and wait for the handle to close.',
    );
  }
  fs.unlinkSync(file);
  return true;
}

interface StartedAttempt {
  attemptId: string;
  holderPid: number;
  deadlineUtc: string;
  startedUtc: string;
}

/** The command that runs THIS program: the interpreter and script under Node, the binary alone when compiled. */
export function selfCommand(): { file: string; args: string[] } {
  const script = process.argv[1] ?? '';
  const prefix = /\.(?:[cm]?[jt]s)$/i.test(script) ? [...process.execArgv, script] : [];
  return { file: process.execPath, args: prefix };
}

/**
 * Spawn a holder and wait for it to have the handle. THE CALLER MUST HOLD THE REGISTRY LOCK.
 *
 * THE RECORD IS WRITTEN BEFORE THE SPAWN, because a missing record means ABANDON to the holder. WHAT
 * COUNTS AS READY IS THE ATTEMPT ID in the claim file, never the handle alone: a live handle proves
 * somebody holds the seat, and only the id proves it is the holder this call started.
 */
async function startSeatClaimHolder(options: {
  workspace: string;
  stateDirectory: string;
  seat: string;
  agentPid: number;
  agentStartUtc: string;
  deadlineSeconds: number;
}): Promise<StartedAttempt> {
  assertSeatRegistryLockHeld(options.workspace, 'Starting a seat claim holder');
  const attemptId = newId();
  const deadline = seconds(options.deadlineSeconds);
  const deadlineUtc = new Date(deadline).toISOString().replace('Z', '0000Z');
  const startedUtc = utcRoundTrip();
  const common = { workspace: options.workspace, stateDirectory: options.stateDirectory, seat: options.seat, attemptId, deadlineUtc, startedUtc };
  writeSeatHolderAttempt({ ...common, state: 'pending' });

  const self = selfCommand();
  let exited = false;
  let holder: ChildProcess;
  try {
    holder = spawn(
      self.file,
      [
        ...self.args,
        'seat',
        'hold',
        '--workspace',
        options.workspace,
        '--seat',
        options.seat,
        '--attempt-id',
        attemptId,
        '--agent-pid',
        String(options.agentPid),
        '--agent-start-utc',
        options.agentStartUtc,
      ],
      { detached: true, stdio: 'ignore', windowsHide: true },
    );
  } catch (error) {
    removeSeatHolderAttempt(options.workspace, options.stateDirectory, options.seat, true);
    throw new Error(`The claim holder could not be started, so a seat cannot be bound: ${(error as Error).message}`);
  }
  holder.on('exit', () => {
    exited = true;
  });
  holder.on('error', () => {
    exited = true;
  });
  holder.unref();
  const holderPid = holder.pid ?? 0;
  writeSeatHolderAttempt({ ...common, state: 'pending', holderPid });

  let ready = false;
  while (Date.now() < deadline) {
    if (testSeatClaim(options.stateDirectory, options.seat) && seatClaimField(options.stateDirectory, options.seat, 'attempt') === attemptId) {
      ready = true;
      break;
    }
    if (exited) break;
    await sleep(40);
  }

  if (!ready) {
    // THE ABORT, IN THIS ORDER: abandoned first -- the instruction a holder still starting up will
    // read -- then wait, bounded, for the handle, and remove the record only once it has closed.
    writeSeatHolderAttempt({ ...common, state: 'abandoned', holderPid });
    const freeBy = seconds(options.deadlineSeconds);
    while (Date.now() < freeBy && testSeatClaim(options.stateDirectory, options.seat)) await sleep(40);
    if (!testSeatClaim(options.stateDirectory, options.seat)) {
      removeSeatHolderAttempt(options.workspace, options.stateDirectory, options.seat);
    }
    throw new Error(
      `The claim holder for seat '${options.seat}' did not take the seat's handle within ${options.deadlineSeconds} second(s), so ` +
        'nothing was bound. The attempt is marked abandoned and the holder releases itself; try again, or start ' +
        `work at the seat from a terminal with deskpost seat start ${options.seat}.`,
    );
  }
  return { attemptId, holderPid, deadlineUtc, startedUtc };
}

/**
 * Commit a readied attempt. THE BINDING COMMITS FIRST AND THE ATTEMPT SECOND: a verb that dies
 * between the two leaves a committed binding whose holder abandons itself after its deadline's grace, which
 * reads `orphaned` and is repaired by the same agent's next enter. The reverse order leaves a held
 * handle over a binding nothing can recognise.
 */
function completeSeatClaimHolder(options: {
  workspace: string;
  stateDirectory: string;
  seat: string;
  attempt: StartedAttempt;
  commitBinding?: { agentPid: number; agentStartUtc: string; sessionId: string; seatId: string };
}): void {
  assertSeatRegistryLockHeld(options.workspace, 'Committing a seat claim holder');
  if (options.commitBinding) {
    writeSeatBinding({
      workspace: options.workspace,
      stateDirectory: options.stateDirectory,
      seat: options.seat,
      ...options.commitBinding,
      state: 'committed',
    });
  } else {
    // RECOVERY WRITES NO BINDING, so it is the one commit point that would leave a pre-history seat
    // unmigrated without this.
    syncSeatConversationSeed(options.workspace, options.stateDirectory, options.seat);
  }
  writeSeatHolderAttempt({
    workspace: options.workspace,
    stateDirectory: options.stateDirectory,
    seat: options.seat,
    attemptId: options.attempt.attemptId,
    deadlineUtc: options.attempt.deadlineUtc,
    startedUtc: options.attempt.startedUtc,
    state: 'committed',
    holderPid: options.attempt.holderPid,
  });
}

// --- The binding's writer -------------------------------------------------------------------------

/**
 * Write a seat's binding. THE CALLER MUST HOLD THE REGISTRY LOCK. A committed binding whose agent is
 * alive is never overwritten by another agent -- that refusal is the whole protection, so it lives
 * here rather than at each call site. It also records the conversation, first, for the oracle's
 * reason: a crash between the two then costs one extra offer rather than a silent loss.
 */
function writeSeatBinding(options: {
  workspace: string;
  stateDirectory: string;
  seat: string;
  agentPid: number;
  agentStartUtc: string;
  sessionId: string;
  seatId: string;
  state: 'pending' | 'committed';
}): void {
  assertSeatRegistryLockHeld(options.workspace, 'Writing a seat binding');
  const existing = readSeatBinding(options.stateDirectory, options.seat);
  if (existing && existing.state === 'committed') {
    const existingPid = Number(existing.agent_pid);
    if (testSeatAgentAlive(existingPid, existing.agent_start_utc ?? '') && existingPid !== options.agentPid) {
      throw new Error(
        `Seat '${options.seat}' is bound to agent process ${existingPid}, which is still running. A committed ` +
          'binding is never overwritten while its agent is alive: one agent process holds one seat for the life of ' +
          'that process. Work at another seat, or wait for that one to end.',
      );
    }
  }
  const startUtc = options.agentStartUtc.trim() ? options.agentStartUtc : String(agentProcessIdentity(options.agentPid) ?? '');
  // WHICH ASSISTANT IS BINDING (ADR-0059): Claude Code names itself in CLAUDE_PID, and Codex is its process name.
  const assistant = currentAgentAssistant();
  // THE SEED RUNS AGAINST THE BINDING STILL ON DISK, pending writes included: the pending write is
  // the one that would otherwise destroy a pre-history seat's committed record.
  syncSeatConversationSeed(options.workspace, options.stateDirectory, options.seat);
  if (options.state === 'committed' && options.sessionId.trim()) {
    const plan = seatConversationDocument(options.stateDirectory, options.seat, options.sessionId, options.seatId, 'binding', assistant ?? undefined);
    saveSeatConversationDocument(options.workspace, options.stateDirectory, options.seat, plan.document);
  }
  const record: Record<string, PsJsonValue> = {
    seat: options.seat,
    seat_id: options.seatId,
    agent_pid: options.agentPid,
    agent_start_utc: startUtc,
    session_id: options.sessionId,
    bound_utc: utcRoundTrip(),
    state: options.state,
    ...(assistant ? { assistant } : {}),
  };
  writeAtomicText(seatBindingPath(options.stateDirectory, options.seat), psConvertToJson(record) + '\n');
}

// --- conversations.json: a history, where the binding is one record ---------------------------------

const SEAT_CONVERSATIONS_SCHEMA = 1;

type ConversationRecord = Record<string, PsJsonValue>;

function readSeatConversations(stateDirectory: string, seat: string): ConversationRecord[] | null {
  const file = seatConversationsPath(stateDirectory, seat);
  if (!fs.existsSync(file)) return null;
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(strictUtf8(file)) as Record<string, unknown>;
  } catch (error) {
    throw new Error(
      `The seat conversation record at ${file} is not valid JSON: ${(error as Error).message}. Remove it to lose this seat's conversation history and keep working; nothing else reads it.`,
    );
  }
  for (const required of ['schema', 'conversations']) {
    if (!(required in parsed)) throw new Error(`The seat conversation record at ${file} has no '${required}' field.`);
  }
  if (Number(parsed['schema']) !== SEAT_CONVERSATIONS_SCHEMA) {
    throw new Error(
      `The seat conversation record at ${file} declares schema '${String(parsed['schema'])}'; this build writes ` +
        `schema ${SEAT_CONVERSATIONS_SCHEMA}. A newer Library wrote it -- update this checkout rather than overwriting it.`,
    );
  }
  const raw = parsed['conversations'];
  const entries = (Array.isArray(raw) ? raw : raw === null || raw === undefined ? [] : [raw]).filter(
    (entry) => entry !== null,
  ) as ConversationRecord[];
  const seen = new Set<string>();
  for (const entry of entries) {
    const id = String(entry['session_id'] ?? '');
    if (!id.trim()) throw new Error(`The seat conversation record at ${file} holds an entry with no 'session_id'.`);
    if (seen.has(id)) throw new Error(`The seat conversation record at ${file} names conversation '${id}' twice.`);
    seen.add(id);
  }
  return entries;
}

function seatSessions(argv: string[]) {
  const parsed = parseArguments(argv, argumentTable('seat', 'sessions'));
  const workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
  const seat = parsed.positional[0];
  if (!seat) refuse('Name the seat with deskpost seat sessions <seat>.');
  const stateDirectory = path.join(workspace, '.claude');
  const { seatId } = assertSeatRegistered(stateDirectory, seat);
  const sessions = [];
  for (const entry of readSeatConversations(stateDirectory, seat) ?? []) {
    const id = entry['session_id'];
    if (entry['seat_id'] !== seatId || typeof id !== 'string' || !isConversationId(id)) continue;
    const started = entry['launcher_started_utc'] ?? (entry['source'] === 'launcher' ? entry['first_seen_utc'] : null);
    if (typeof started !== 'string' || !started) continue;
    const harness = recordAssistant(entry['assistant']);
    sessions.push({ harness, conversation_id: id, started_utc: started, transcript_path: sessionTranscriptPath(harness, id) });
  }
  sessions.sort((left, right) => psSortCompare(right.started_utc, left.started_utc));
  return { schema: 1, seat, sessions };
}

/**
 * `Get-SeatsForConversation`: which seats this conversation has sat at, newest first by `last_seen_utc`. A read, with
 * no lock. It does not check liveness: the caller wants the seat whose agent is gone, and reads its state itself. A
 * record it cannot parse throws rather than reading as "never sat anywhere".
 */
export function seatsForConversation(stateDirectory: string, sessionId: string): { seat: string; seat_id: string; source: string; first_seen_utc: string; last_seen_utc: string }[] {
  if (!sessionId.trim()) return [];
  const found: { seat: string; seat_id: string; source: string; first_seen_utc: string; last_seen_utc: string }[] = [];
  for (const seat of seatDirectoryNames(stateDirectory)) {
    for (const entry of readSeatConversations(stateDirectory, seat) ?? []) {
      if (String(entry['session_id'] ?? '') !== sessionId) continue;
      found.push({
        seat,
        seat_id: String(entry['seat_id'] ?? ''),
        source: String(entry['source'] ?? ''),
        first_seen_utc: String(entry['first_seen_utc'] ?? ''),
        last_seen_utc: String(entry['last_seen_utc'] ?? ''),
      });
    }
  }
  return found.sort((left, right) => psSortCompare(right.last_seen_utc, left.last_seen_utc));
}

function saveSeatConversationDocument(workspace: string, stateDirectory: string, seat: string, document: Record<string, PsJsonValue>): void {
  assertSeatRegistryLockHeld(workspace, 'Writing a seat conversation record');
  writeAtomicText(seatConversationsPath(stateDirectory, seat), psConvertToJson(document) + '\n');
}

/** THE DAY-ONE MIGRATION: a seat with no history gets the one record its committed binding implies. */
function syncSeatConversationSeed(workspace: string, stateDirectory: string, seat: string): 'seeded' | 'present' | 'nothing' {
  if (fs.existsSync(seatConversationsPath(stateDirectory, seat))) return 'present';
  const binding = readSeatBinding(stateDirectory, seat);
  if (!binding) return 'nothing';
  const prior = binding.session_id ?? '';
  if (binding.state !== 'committed' || !prior.trim()) return 'nothing';
  const bound = binding.bound_utc ?? '';
  saveSeatConversationDocument(workspace, stateDirectory, seat, {
    schema: SEAT_CONVERSATIONS_SCHEMA,
    seat,
    conversations: [
      { session_id: prior, seat_id: binding.seat_id ?? '', source: 'binding', first_seen_utc: bound, last_seen_utc: bound },
    ],
  });
  return 'seeded';
}

/** The document this seat's record WOULD become with one conversation recorded. Pure. */
function seatConversationDocument(
  stateDirectory: string,
  seat: string,
  sessionId: string,
  seatId: string,
  source: 'binding' | 'launcher',
  assistant?: Assistant,
): { outcome: string; document: Record<string, PsJsonValue> } {
  const records = readSeatConversations(stateDirectory, seat) ?? [];
  const now = utcRoundTrip();
  let outcome = 'recorded';
  const merged: ConversationRecord[] = [];
  for (const entry of records) {
    if (String(entry['session_id']) !== sessionId) {
      merged.push(entry);
      continue;
    }
    outcome = 'updated';
    // `first_seen_utc` NEVER MOVES AND `last_seen_utc` ALWAYS DOES.
    const first = 'first_seen_utc' in entry && String(entry['first_seen_utc']).trim() ? String(entry['first_seen_utc']) : now;
    // THE ASSISTANT THAT OWNS A CONVERSATION NEVER CHANGES (ADR-0059): an update that does not know it keeps it.
    const owner = assistant ?? (entry['assistant'] === 'codex' || entry['assistant'] === 'claude' ? recordAssistant(entry['assistant']) : undefined);
    // A later binding still records where the conversation last sat, but keeps its first launcher start.
    const launcherStarted = entry['launcher_started_utc'] ?? (entry['source'] === 'launcher' ? first : source === 'launcher' ? now : null);
    merged.push({ session_id: sessionId, seat_id: seatId, source, first_seen_utc: first, last_seen_utc: now,
      ...(owner ? { assistant: owner } : {}), ...(launcherStarted ? { launcher_started_utc: launcherStarted } : {}) });
  }
  if (outcome === 'recorded') {
    merged.push({ session_id: sessionId, seat_id: seatId, source, first_seen_utc: now, last_seen_utc: now,
      ...(assistant ? { assistant } : {}), ...(source === 'launcher' ? { launcher_started_utc: now } : {}) });
  }
  // OLDEST FIRST ON DISK, so two runs that recorded the same conversations produce the same bytes.
  const ordered = [...merged].sort((left, right) => psSortCompare(String(left['last_seen_utc'] ?? ''), String(right['last_seen_utc'] ?? '')));
  return { outcome, document: { schema: SEAT_CONVERSATIONS_SCHEMA, seat, conversations: ordered } };
}

/**
 * `Update-SeatConversationRecord`: record which conversation is sitting at a seat this agent already
 * holds -- `recorded`, `already-recorded`, `no-conversation`, `not-this-agent` or `no-binding`.
 *
 * THE READ IS OUTSIDE THE LOCK AND THE WRITE IS INSIDE IT, and the lock is DETECTED, never declared
 * (S36, the oracle's shape): enter's no-op calls this inside its own registry-locked transaction, and
 * the Desk context hook calls it on every prompt from outside one, where the common case -- a binding
 * already naming this conversation -- must cost one read and never touch an ordered lock. Under the lock
 * the binding is re-read for WHO, deliberately not for which conversation.
 */
export function updateSeatConversationRecord(options: {
  workspace: string;
  stateDirectory: string;
  seat: string;
  agentPid: number;
  sessionId: string;
  deadlineSeconds?: number;
}): string {
  if (!options.sessionId.trim()) return 'no-conversation';
  const isThisAgent = (binding: ReturnType<typeof readSeatBinding>): boolean =>
    binding !== null &&
    binding.state === 'committed' &&
    Number(binding.agent_pid) === options.agentPid &&
    testSeatAgentAlive(options.agentPid, binding.agent_start_utc ?? '');
  const binding = readSeatBinding(options.stateDirectory, options.seat);
  if (!binding) return 'no-binding';
  if (!isThisAgent(binding)) return 'not-this-agent';
  if ((binding.session_id ?? '') === options.sessionId) return 'already-recorded';
  const lock = isSeatRegistryLockHeld(options.workspace) ? null : enterSeatRegistryLock(options.workspace, Math.ceil(options.deadlineSeconds ?? 2));
  try {
    const current = readSeatBinding(options.stateDirectory, options.seat);
    if (!current) return 'no-binding';
    if (!isThisAgent(current)) return 'not-this-agent';
    writeSeatBinding({
      workspace: options.workspace,
      stateDirectory: options.stateDirectory,
      seat: options.seat,
      agentPid: options.agentPid,
      agentStartUtc: current.agent_start_utc ?? '',
      sessionId: options.sessionId,
      seatId: current.seat_id ?? '',
      state: 'committed',
    });
    return 'recorded';
  } finally {
    exitBookLock(lock);
  }
}

function strictUtf8(file: string): string {
  return new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(file)).replace(/^﻿/, '');
}

// --- seat enter --create (S30): tools/SeatCreation.ps1's gate and Enter-LibrarySeat.ps1 -Create ---------

/** The records that stop a seat slug being used again: an owned Notebook row no incarnation accounts for. */
function seatSlugReuseBlockers(workspace: string, stateDirectory: string, seat: string): string[] {
  const registry = readSeatRegistry(stateDirectory);
  const retirements = readSeatRetirementRecords(workspace).records;
  const blockers: string[] = [];
  for (const row of readNotebookTopicOwners(workspace).topics) {
    if (String(row['scope']) !== 'owned' || String(row['seat']) !== seat) continue;
    const incarnation = typeof row['seat_id'] === 'string' ? row['seat_id'] : '';
    if (seatIncarnationStatus(registry, retirements, seat, incarnation) === 'retired') continue;
    const which = incarnation.trim() ? `incarnation ${incarnation}` : 'the pre-identity incarnation';
    blockers.push(
      `the Notebook ownership record assigns notebook/${String(row['topic'])} to '${seat}' (${which}), and no ` +
        'retirement record in internal/seat-archive/ says that incarnation is finished',
    );
  }
  return blockers;
}

/**
 * ONE NAME CHECK FOR EVERY CREATOR (kickoffs/s103 row 4; PLAN-seat-identity.md section 1, bullet 7): `seat start`'s
 * create, `seat enter --create` and the wizard all reach it through `assertNewSeatIsCreatable`, at preflight and again
 * under the registry lock at apply. A name is refused when a live seat holds it now (the oracle's sentence), when a
 * Notebook record of another incarnation holds it (the oracle's), when it is not a seat slug, when a seat gave it up by a
 * rename (it stays reserved for that seat, retired or not), or when the retirement records cannot all be read, since a
 * name they reserve cannot then be ruled out. A retired seat's own name stays reusable, as before.
 */
export function assertSeatNameFree(options: { workspace: string; stateDirectory: string; rows: Record<string, PsJsonValue>[]; seat: string }): void {
  const { seat } = options;
  if (options.rows.some((row) => String(row['seat']) === seat)) {
    refuse(
      `Seat '${seat}' already exists. Enter it with deskpost seat enter ${seat}, or work at it from a ` +
        `terminal with deskpost seat start ${seat}; creation is for a seat that does not exist yet.`,
    );
  }
  const blockers = seatSlugReuseBlockers(options.workspace, options.stateDirectory, seat);
  if (blockers.length) {
    refuse(
      `Seat name '${seat}' cannot be used yet: ${blockers.join('; ')}. Taking the name would strand that material ` +
        'for good -- the slug would belong to the new seat, so the old incarnation could never be retired and no ' +
        'reset would reach the topic again. If this Library still uses a shared Notebook, run deskpost migrate --preflight and review how it handles each topic named above. ' +
        'If it already uses seat-owned Notebooks, ask the Library maintainer to review internal/notebook-topic-owners.json. You can choose another available seat name now.',
    );
  }
  if (!SEAT_SLUG_PATTERN.test(seat)) {
    refuse(`Seat name '${seat}' is not a seat name: lowercase letters, digits and hyphens, starting with a letter or a digit. Nothing was created.`);
  }
  const renaming = seatRenameJournals(options.workspace).find((journal) => journal.new === seat);
  if (renaming) {
    refuse(`Seat name '${seat}' is the new name of seat '${renaming.old}', whose rename is unfinished. Choose another name. Nothing was created.`);
  }
  const formerHolder = identityRowsOfRegistry(options.rows).find((row) => row.names.slice(0, -1).some((span) => span.name === seat));
  if (formerHolder) {
    refuse(`Seat name '${seat}' was given up by seat '${formerHolder.seat}' in a rename, and stays reserved for that seat. Choose another name. Nothing was created.`);
  }
  const retirement = readSeatRetirementRecords(options.workspace);
  if (retirement.faults.length) {
    refuse(
      `Seat name '${seat}' cannot be checked against the names retired seats reserve, because a retirement record cannot be read: ${retirement.faults.join('; ')}. ` +
        'Repair the record, then create the seat. Nothing was created.',
    );
  }
  const retiredHolder = retirement.records.find((record) => record.names.some((span) => span.name === seat && span.name !== record.seat));
  if (retiredHolder) {
    refuse(`Seat name '${seat}' was given up in a rename by seat '${retiredHolder.seat}', since retired, and stays reserved for that seat. Choose another name. Nothing was created.`);
  }
}

/** Assert-NewSeatIsCreatable, rule for rule and sentence for sentence. The registry is read by the caller, under the lock. */
function assertNewSeatIsCreatable(options: {
  workspace: string;
  stateDirectory: string;
  rows: Record<string, PsJsonValue>[];
  seat: string;
  project: string;
  activeProjects: string[];
  seatOnly?: boolean;
}): void {
  const { seat, project } = options;
  assertSeatNameFree(options);
  if (options.seatOnly) return;
  const listed = [...options.activeProjects].sort(psSortCompare).join(', ');
  if (!project.trim()) {
    refuse(
      `Seat '${seat}' does not exist yet, so it needs the Project it is for: -Project <project-slug>. A seat is ` +
        'bound to exactly one Project, which is what makes its Notebook and output namespaces unambiguous. ' +
        `Active Projects: ${listed}.`,
    );
  }
  if (!/^[a-z0-9][a-z0-9-]*$/.test(project)) refuse(`Project slug '${project}' is malformed: lowercase letters, digits and hyphens only.`);
  if (!options.activeProjects.includes(project)) {
    refuse(
      `There is no active Project Hub '${project}', so a seat cannot be bound to it. Active Projects: ${listed}. ` +
        'Create the Hub first with library hub new, or name one of those.',
    );
  }
  const clash = options.rows.find((row) => String(row['project']) === project);
  if (clash) {
    refuse(
      `Project '${project}' is already bound to seat '${String(clash['seat'])}'. A project has at most one seat: ` +
        `work it there, or retire that seat first with deskpost seat retire ${String(clash['seat'])}.`,
    );
  }
}

// Get-SeatCreationPlanId is `seatCreationPlanId` in seatstartplan.ts since S97 row 1, unchanged: the planner and this
// file share one copy.

/**
 * THE ACTIVE PROJECT CATALOG, OUTSIDE EVERY LOCK (D10), from the collection the workspace is attached
 * to. In Tier 0 that is the local collection, which is why this verb stopped refusing in S30: the
 * catalog it validates against is now one the kernel can read. An unreadable catalog is a refusal,
 * never a default -- the oracle's sentence, with the collection's own reason in it.
 */
function activeProjectSlugs(workspace: string): string[] {
  try {
    return openCollection(workspace).projectSlugs('active');
  } catch (error) {
    refuse(
      'The Active Project Catalog could not be read, so it cannot be confirmed that a Project Hub exists for ' +
        `this seat: ${(error as Error).message} Nothing was created. A seat bound to a Project that does ` +
        'not exist would namespace its Notebook and output under a name nothing else knows. Entering an EXISTING ' +
        'seat needs no network and is unaffected.',
    );
  }
}

async function seatCreate(options: {
  workspace: string;
  stateDirectory: string;
  seat: string;
  project: string;
  planId: string;
  preflight: boolean;
  agentPid: number;
  agentStartUtc: string;
  sessionId: string;
  deadlineSeconds: number;
}): Promise<Record<string, PsJsonValue>> {
  const { workspace, stateDirectory, seat, project } = options;
  const registryFile = path.join(seatsDirectory(stateDirectory), '_registry.json');
  const activeProjects = activeProjectSlugs(workspace);

  if (options.preflight) {
    const lock = enterSeatRegistryLock(workspace, Math.ceil(options.deadlineSeconds));
    try {
      const rows = readRegistryRows(registryFile);
      // THE SEAT HALF FIRST, so the offer below is only made to a reader whose seat name is usable.
      assertNewSeatIsCreatable({ workspace, stateDirectory, rows, seat, project, activeProjects, seatOnly: true });
      if (!project.trim() || !activeProjects.includes(project)) {
        return {
          operation: 'Create a Library seat (preflight)',
          seat,
          project,
          plan_id: null,
          because: project.trim() ? `There is no active Project Hub '${project}'.` : 'A new seat is bound to exactly one Project, and none was named.',
          active_projects: activeProjects,
          taken_projects: rows.map((row) => String(row['project'])).sort(psSortCompare),
          next: 'Rerun with --project <slug> from active_projects, then confirm with the plan_id it issues.',
          confirmation_required: true,
          shared_library_write: false,
        };
      }
      assertNewSeatIsCreatable({ workspace, stateDirectory, rows, seat, project, activeProjects });
      return {
        operation: 'Create a Library seat (preflight)',
        seat,
        project,
        plan_id: seatCreationPlanId(rows, seat, project),
        desk_directory: path.join(seatsDirectory(stateDirectory), seat),
        desk_created_empty: true,
        project_hub_opened: `projects/${project}`,
        agent_pid: options.agentPid,
        session_id: options.sessionId,
        other_seats: rows.map((row) => String(row['seat'])).sort(psSortCompare),
        confirmation_required: true,
        note: 'The new seat opens its own Project Hub and nothing else. No other seat is touched, and no shared-collection write happens.',
        shared_library_write: false,
      };
    } finally {
      exitBookLock(lock);
    }
  }

  if (!options.planId.trim()) {
    refuse(
      'No seat was created: run with --create --preflight, show the reader the seat and the Project it would be ' +
        'bound to, and rerun with the exact --plan-id it issued after one clear yes.',
    );
  }
  if (!project.trim()) refuse('The confirmed run needs the same --project the preflight planned.');

  const lock = enterSeatRegistryLock(workspace, Math.ceil(options.deadlineSeconds));
  let attempt: StartedAttempt | null = null;
  let seatCreated = false;
  let registryWritten = false;
  try {
    // REVALIDATED UNDER THE LOCK, against the registry this transaction writes; the digest binds the
    // approval to the registry the reader saw.
    const rows = readRegistryRows(registryFile);
    assertNewSeatIsCreatable({ workspace, stateDirectory, rows, seat, project, activeProjects });
    if (options.planId !== seatCreationPlanId(rows, seat, project)) {
      refuse(
        'The seat was not created: that plan_id does not match this seat, this project and the registry as ' +
          'it stands now. Either the id is not the one the preflight issued, or the registry changed since ' +
          'it was. Rerun the preflight, show the reader what it says, and ask again.',
      );
    }

    const seatId = newId();
    // BOTH Desk files, always (New-SeatDirectory): every reader of the pair throws on a missing one.
    fs.mkdirSync(deskStateDirectory(stateDirectory, seat), { recursive: true });
    for (const kind of ['books', 'projects'] as const) {
      const file = deskFilePath(stateDirectory, seat, kind);
      if (!fs.existsSync(file)) writeAtomicText(file, '');
    }
    seatCreated = true;
    setDeskEntryForSeat({ workspace, stateDirectory, seat, kind: 'projects', entry: `projects/${project}`, action: 'Add' });

    writeSeatRegistry(stateDirectory, [...rows, { seat, project, created_utc: utcRoundTrip(), seat_id: seatId }]);
    registryWritten = true;

    const binding = { agentPid: options.agentPid, agentStartUtc: options.agentStartUtc, sessionId: options.sessionId, seatId };
    writeSeatBinding({ workspace, stateDirectory, seat, ...binding, state: 'pending' });
    attempt = await startSeatClaimHolder({
      workspace,
      stateDirectory,
      seat,
      agentPid: options.agentPid,
      agentStartUtc: options.agentStartUtc,
      deadlineSeconds: options.deadlineSeconds,
    });
    completeSeatClaimHolder({ workspace, stateDirectory, seat, attempt, commitBinding: binding });
    const committed = readSeatBinding(stateDirectory, seat);
    writeSeatActivity({ stateDirectory, seat, note: 'seat created and bound' });
    return {
      operation: 'Create a Library seat',
      seat,
      seat_id: seatId,
      project,
      desk_directory: deskStateDirectory(stateDirectory, seat),
      bound: true,
      binding_source: 'binding',
      agent_pid: options.agentPid,
      session_id: committed?.session_id ?? '',
      holder_pid: attempt.holderPid,
      shared_library_write: false,
    };
  } catch (error) {
    // THE ABORT, IN THE ORACLE'S ORDER: the handle first, and the seat removed only once it has closed.
    // A seat whose handle will not close is LEFT WHOLE AND REGISTERED rather than half-removed.
    if (attempt !== null) {
      writeSeatHolderAttempt({
        workspace,
        stateDirectory,
        seat,
        attemptId: attempt.attemptId,
        deadlineUtc: attempt.deadlineUtc,
        startedUtc: attempt.startedUtc,
        state: 'abandoned',
        holderPid: attempt.holderPid,
      });
      const freeBy = seconds(options.deadlineSeconds);
      while (Date.now() < freeBy && testSeatClaim(stateDirectory, seat)) await sleep(40);
    }
    if (testSeatClaim(stateDirectory, seat)) {
      throw new Error(
        `Seat '${seat}' was created but not bound, and its claim handle is still open, so it was LEFT IN ` +
          `PLACE rather than half-removed: ${(error as Error).message} The seat is registered and its Desk holds ` +
          `projects/${project}. Enter it with library seat enter ${seat} once that holder has gone, or retire it ` +
          `with library seat retire ${seat}.`,
      );
    }
    if (registryWritten) {
      writeSeatRegistry(stateDirectory, readRegistryRows(registryFile).filter((row) => String(row['seat']) !== seat));
    }
    if (seatCreated) fs.rmSync(deskStateDirectory(stateDirectory, seat), { recursive: true, force: true });
    throw error;
  } finally {
    exitBookLock(lock);
  }
}

// --- seat enter -------------------------------------------------------------------------------------

async function seatEnter(argv: string[]): Promise<Record<string, PsJsonValue>> {
  const parsed = parseArguments(argv, argumentTable('seat', 'enter'));
  // THE FIVE OPTIONS ARE `seat start`'s (S97 row 1): this route has no planner for them, so it refuses them by name.
  const given = SEAT_START_OPTIONS.filter((option) => parsed.options.has(option));
  if (given.length) {
    const name = parsed.positional[0] ?? '<seat>';
    refuse(
      `seat enter does not take ${given.map((option) => `--${option}`).join(', ')}: a seat with a department, role, card, template or ` +
        `Books is created with deskpost seat start ${name} --project <slug> ${given.map((option) => `--${option} <value>`).join(' ')} --preflight, ` +
        'then the same with its --plan-id. Nothing was created.',
    );
  }
  const workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
  // A SEAT START CLEARS THE LIBRARY'S STALE STAGING FILES (PLAN-basic-memory.md step 4a): a crashed write's debris.
  clearStaleStaging(workspace);
  const stateDirectory = path.join(workspace, '.claude');
  const deadlineSeconds = Number(parsed.options.get('deadline-seconds') ?? '2');
  const sessionId = parsed.options.get('session-id') ?? '';

  // A CUTOVER STOPS THIS ROUTE BEFORE ANYTHING ELSE, a preflight included.
  assertNoMaintenanceBarrier(workspace, 'sitting down at a seat');

  // THE SEAT IS NAMED, ALWAYS: resolving it implicitly would make "enter a seat" mean "enter the seat
  // I am already at", which is the one thing this verb has no use for.
  const resolved = resolveSeatName({ seat: parsed.positional[0] ?? '', stateDirectory });
  if (resolved.status !== 'named') refuse(resolved.message);
  const seat = resolved.seat!;

  // WHO IS ASKING, before any lock and any plan: a caller whose process cannot be identified has
  // nothing to bind.
  const explicitAgent = parsed.options.get('agent-pid');
  const agentPid = explicitAgent !== undefined ? Number(explicitAgent) : currentAgentProcessId();
  if (!Number.isInteger(agentPid) || agentPid <= 0) {
    refuse(
      'This process is not recognised as an agent tool child, so there is no agent process to bind a seat to. ' +
        'CLAUDE_PID is set in Claude Code tool and hook children and nowhere else. Run this from a tool call in the ' +
        `conversation that should hold the seat, or start work at a terminal with deskpost seat start ${seat}.`,
    );
  }
  const agentStartUtc = agentProcessIdentity(agentPid);
  if (agentStartUtc === null) {
    refuse(
      `Agent process ${agentPid} is not running, so nothing may be bound to it. If this came from CLAUDE_PID, the ` +
        'value is stale; pass --agent-pid explicitly or start a new conversation.',
    );
  }

  if (parsed.flags.has('create')) {
    return await seatCreate({
      workspace,
      stateDirectory,
      seat,
      project: projectSlugArgument(parsed.options.get('project') ?? ''),
      planId: parsed.options.get('plan-id') ?? '',
      preflight: parsed.flags.has('preflight'),
      agentPid,
      agentStartUtc,
      sessionId,
      deadlineSeconds,
    });
  }
  if (parsed.flags.has('preflight')) {
    refuse(
      "Entering an EXISTING seat needs no preflight: it is entered on the reader's word, and it changes no " +
        'material -- the Desk is left exactly as it was. --preflight belongs to --create, which needs one confirmation ' +
        'of both slugs.',
    );
  }

  const lock = enterSeatRegistryLock(workspace, Math.ceil(deadlineSeconds));
  let result: Record<string, PsJsonValue>;
  let noOp = false;
  try {
    // THE SEAT, CHECKED AGAIN UNDER THE LOCK (kickoffs/s109 ruling 7): no rename stands at it.
    assertNoSeatRename(workspace, seat);
    const entry = assertSeatRegistered(stateDirectory, seat);

    // ONE SEAT PER AGENT PROCESS FOR ITS LIFE (D11), checked before the matrix: "you are already
    // sitting somewhere else" is a different sentence from "somebody else has that seat".
    const boundElsewhere = seatBindingForAgent(stateDirectory, seatDirectoryNames(stateDirectory), agentPid);
    if (boundElsewhere && boundElsewhere.seat !== seat) {
      refuse(
        `This agent process is already bound to seat '${boundElsewhere.seat}', so it may not also take ` +
          `'${seat}'. One agent process holds one seat for the life of that process: a seat given away mid-session ` +
          'could have a queued write land at it afterwards. End this conversation and sit down at ' +
          `'${seat}' in a new one.`,
      );
    }

    const state = getSeatClaimState(stateDirectory, seat, agentPid);
    const decision = getSeatStateDecision('enter', state.state, state.thisAgent);
    if (decision === 'refuse') {
      if (state.state === 'orphaned' && state.agentAbsent) refuse(`Seat '${seat}' ${orphanedSeatPhrase(state)}, or work at another seat.`);
      if (state.state === 'orphaned') {
        refuse(
          `Seat '${seat}' is bound to agent process ${state.agentPid}, which is still running; its claim ` +
            'holder is gone, which is not the same as the seat being free. Re-bind it from that conversation, or ' +
            'work at another seat.',
        );
      }
      refuse(
        `Seat '${seat}' has a live session ${seatHolderPhrase(stateDirectory, seat, state)}. One live agent per seat: ` +
          'finish or close that one, or work at another seat.',
      );
    }

    if (decision === 'no-op') {
      // ALREADY BOUND, AND NOT AN ERROR -- and still the place the conversation is recorded.
      noOp = true;
      const conversationRecord = updateSeatConversationRecord({ workspace, stateDirectory, seat, agentPid, sessionId });
      result = {
        schema: LIBRARY_OUTPUT_SCHEMA,
        operation: 'Enter a Library seat',
        seat,
        project: entry.project,
        bound: true,
        already_bound: true,
        conversation_record: conversationRecord,
        binding_source: 'binding',
        agent_pid: agentPid,
        session_id: conversationRecord === 'recorded' ? sessionId : state.sessionId,
        desk_directory: deskStateDirectory(stateDirectory, seat),
        desk_action: 'untouched',
        shared_library_write: false,
      };
    } else {
      const attempt = await startSeatClaimHolder({ workspace, stateDirectory, seat, agentPid, agentStartUtc, deadlineSeconds });
      if (decision === 'restore') {
        // RECOVERY WRITES ONLY AN ATTEMPT: the committed binding is the identity that made it safe.
        completeSeatClaimHolder({ workspace, stateDirectory, seat, attempt });
      } else {
        const binding = { agentPid, agentStartUtc, sessionId, seatId: entry.seatId };
        writeSeatBinding({ workspace, stateDirectory, seat, ...binding, state: 'pending' });
        completeSeatClaimHolder({ workspace, stateDirectory, seat, attempt, commitBinding: binding });
      }
      // THE CONVERSATION IS READ BACK OFF THE BINDING, never echoed from the argument: a recovery
      // passes none and must not report the seat as having lost its conversation.
      const committed = readSeatBinding(stateDirectory, seat);
      result = {
        schema: LIBRARY_OUTPUT_SCHEMA,
        operation: 'Enter a Library seat',
        seat,
        project: entry.project,
        bound: true,
        already_bound: false,
        recovered_orphan: decision === 'restore',
        binding_source: 'binding',
        agent_pid: agentPid,
        session_id: committed?.session_id ?? '',
        holder_pid: attempt.holderPid,
        desk_directory: deskStateDirectory(stateDirectory, seat),
        // ADR-0010: entering a seat is not a reset and not a migration. What was open stays open.
        desk_action: 'untouched',
        shared_library_write: false,
      };
    }
  } finally {
    exitBookLock(lock);
  }
  // THE ORACLE WRITES THIS AFTER ITS LOCK AND ONLY ON THE BINDING PATH: its no-op `return`s from
  // inside the try, so the trailing activity write never runs there.
  if (!noOp) writeSeatActivity({ stateDirectory, seat, note: 'seat bound' });
  // THE LETTERS WAITING, AS A COUNT (kickoffs/s108 ruling 3; ADR-0071): a seat that types `seat enter` hears of its mail
  // in its own output. Only when there are some, so an empty seat's result is unchanged; a reader fault adds nothing.
  try {
    const waiting = pendingLetterPagesForSeat(workspace, seat).length;
    if (waiting > 0) {
      result['letters_waiting'] = waiting;
      result['letters_next'] = 'Read them through your Desk before other work, then close each one you have dealt with: deskpost letters close notes/<page> --note "<what became of it>".';
    }
  } catch {
    // a count, and entering a seat must not fail on it
  }
  return result;
}

// --- seat hold: the holder, spawned by enter and never run by hand ----------------------------------

/**
 * Hold one seat's claim for exactly as long as its agent lives. Exit codes are the oracle's: 3 the
 * attempt is gone or not pending, 4 the agent is not the agent, 5 the handle was refused, 6 the
 * attempt was never committed, 7 the attempt record could not be read.
 *
 * IT TAKES NO LOCK, EVER: the verb that spawned it waits for it while holding the registry lock.
 */
async function seatHold(argv: string[]): Promise<number> {
  const parsed = parseArguments(argv, argumentTable('seat', 'hold'));
  const workspace = parsed.options.get('workspace') ?? '';
  const stateDirectory = path.join(workspace, '.claude');
  const seat = parsed.options.get('seat') ?? '';
  const attemptId = parsed.options.get('attempt-id') ?? '';
  const agentPid = Number(parsed.options.get('agent-pid') ?? '0');
  const agentStartUtc = parsed.options.get('agent-start-utc') ?? '';
  const pollMs = Number(parsed.options.get('poll-ms') ?? '2000');
  if (resolveSeatName({ seat, stateDirectory }).status !== 'named') return 2;

  // --- 1. Is this attempt still wanted, and is the agent still the agent? Both BEFORE the handle.
  let attempt: HolderAttempt | null;
  try {
    attempt = readSeatHolderAttempt(stateDirectory, seat);
  } catch {
    return 7;
  }
  if (!attempt || attempt.attempt_id !== attemptId || attempt.state !== 'pending') return 3;
  if (!testSeatAgentAlive(agentPid, agentStartUtc, { fresh: true })) return 4;
  const deadline = Date.parse(attempt.deadline_utc);
  if (Number.isNaN(deadline)) return 3;

  // --- 2. The handle, taken and refused in one act.
  let claim: HeldClaim;
  try {
    claim = enterSeatClaim(stateDirectory, seat, attemptId);
  } catch {
    return 5;
  }
  try {
    // --- 3. Wait for the commit; abandon after the deadline's grace.
    // THE GRACE IS THE POINT. The verb waits for this handle until the deadline and commits as soon as it
    // sees it, so a holder that took the handle just before the deadline -- a slow start under load -- is
    // committed just after it. Abandoning AT the deadline let go of a seat the verb had reported bound,
    // which then read `orphaned` (S116's Report). The verb writes `committed` or `abandoned` either way, so
    // waiting longer costs only a dead verb's seat, which is held for the grace and then released.
    let committed = false;
    const giveUp = deadline + HOLDER_COMMIT_GRACE_MS;
    while (Date.now() < giveUp) {
      let current: HolderAttempt | null;
      try {
        current = readSeatHolderAttempt(stateDirectory, seat);
      } catch {
        break;
      }
      if (!current || current.attempt_id !== attemptId || current.state === 'abandoned') break;
      if (current.state === 'committed') {
        committed = true;
        break;
      }
      await sleep(25);
    }
    if (!committed) return 6;

    // --- 4. Hold for exactly the agent's life.
    await waitForAgentExit(agentPid, agentStartUtc, pollMs);
    return 0;
  } finally {
    exitSeatClaim(claim);
  }
}

/**
 * Resolve when the agent is no longer the process the seat was bound to.
 *
 * ON WINDOWS THE AGENT IS OPENED ONCE AND HELD, NOT POLLED BY PID. Holding the process open is what stops its
 * pid being reused while we wait, which a poll cannot promise. A compiled kernel (S83, D7) opens it through
 * `bun:ffi`, checks its start time, and asks `WaitForSingleObject` with a zero timeout between short sleeps,
 * so the event loop is never blocked; an agent it cannot open for waiting falls back to the poll below.
 * If no installed program is found, keep the seat held with the poll below.
 * Under Node one installed-program process wait child holds that same native handle. If
 * that waiter dies, the seat is released: that reads `orphaned`, which the same agent's next enter repairs,
 * and is the safe direction. Elsewhere the read is a file or a `ps`, and the oracle's poll is kept.
 */
export async function waitForAgentExit(agentPid: number, agentStartUtc: string, pollMs: number): Promise<void> {
  if (process.platform === 'win32' && nativeProcessCalls() !== null) {
    if ((await nativeWaitForExit(agentPid, agentStartUtc, Math.min(pollMs, 250))) !== 'unopenable') return;
  } else if (process.platform === 'win32') {
    let file = '';
    try { file = runInstalledProcess(null); } catch { /* Fall through to the poll. */ }
    if (file) {
      await new Promise<void>((resolve) => {
        const waiter = spawn(file, ['process', 'wait', String(agentPid), '--start-utc', agentStartUtc], {
          stdio: 'ignore',
          windowsHide: true,
        });
        waiter.on('exit', () => resolve());
        waiter.on('error', () => resolve());
      });
      return;
    }
  }
  while (testSeatAgentAlive(agentPid, agentStartUtc, { fresh: true })) await sleep(pollMs);
}

// --- seat start (S42; the one launcher, ADR-0059) -----------------------------------------------------------

/** The refusal a creation bound to a plan_id gives when what it previewed changed: the menu re-previews on it. */
export class SeatPlanChanged extends SeatRefusal {}

/**
 * Which assistant a `--command` names, by its file name, or null for any other program: an arbitrary command is
 * started with exactly the arguments it was given, and nothing is minted or recorded for it.
 */
export function commandAssistant(command: string, explicit?: string): Assistant | null {
  return classifyCommand(command, explicit);
}

/**
 * THE AGENT, STARTED AS ITS INSTALLER LEFT IT. Node cannot start a `.cmd` or `.bat` file directly on Windows (EINVAL,
 * probed S55 against npm's `codex.cmd`), and npm installs Codex exactly that way. Such a file runs through `cmd.exe /c`
 * with every argument quoted; an argument cmd would still reinterpret inside quotes (`"` or `%`) is refused, naming it,
 * rather than passed on changed.
 */
function agentSpawn(file: string, args: string[], searchPath?: string): { file: string; args: string[]; verbatim: boolean } {
  if (process.platform !== 'win32') return { file, args, verbatim: false };
  const resolved = /[\\/]/.test(file) ? file : resolveOnPath(file, searchPath) ?? file;
  if (!/\.(cmd|bat)$/i.test(resolved)) return { file: resolved, args, verbatim: false };
  for (const arg of [resolved, ...args]) {
    if (/["%\r\n]/.test(arg)) refuse(`The agent at ${resolved} is a command script, and the argument ${JSON.stringify(arg)} holds a character cmd.exe would change (" or %). Nothing was started.`);
  }
  // A TRAILING BACKSLASH RUN IS DOUBLED (post-build inspection #3): the script's own `%*` hands the line to a program
  // that reads it by the CRT's rules, where `\"` is a literal quote, so `"D:\foo\"` would swallow the next argument.
  // No `"` can be inside (refused above), so only the run before the closing quote needs it. `/v:off` keeps a
  // registry-enabled delayed expansion from reading `!name!`.
  const line = [resolved, ...args].map((arg) => `"${arg.replace(/(\\+)$/, '$1$1')}"`).join(' ');
  return { file: process.env['ComSpec'] || 'cmd.exe', args: ['/d', '/v:off', '/s', '/c', `"${line}"`], verbatim: true };
}

/**
 * THE TAB IS NAMED FOR THE SEAT ONCE THE CLAIM IS HELD (ADR-0021: a cosmetic, reversible action is performed, not
 * offered). SILENT ON SUCCESS, and a failure keeps its line, because that is the case where the tab does not say
 * where the reader is sitting. `orca terminal rename [--terminal <handle>] [--title <text>]`, from its --help (1.4.198).
 * THE TITLE IS THE SEAT'S NAME ALONE (kickoffs/s103 row 5; PLAN-seat-identity.md section 6): a squeezed tab showed only
 * the `seat: ` prefix it used to carry. AND RETITLING NEVER BLOCKS A LAUNCH: any failure, the `.cmd` route's refusal
 * of a handle cmd.exe would change included, is its stderr line, and the seat starts.
 */
function renameTab(handle: string, seat: string, workspaceOfTab: string): void {
  if (!handle.trim()) return;
  try {
    const orca = resolveOnPath('orca');
    if (orca === null) return;
    // A NICKNAME NAMES THE TAB WITH ITS SEAT (kickoffs/s112 ruling 4): `<nickname> (<seat>)`; a registry that cannot be
    // read titles it with the seat alone.
    let nickname: string | null = null;
    try {
      nickname = metadataFor(readSeatMetadata(path.join(workspaceOfTab, '.claude')), seat).nickname;
    } catch {
      nickname = null;
    }
    const launch = agentSpawn(orca, ['terminal', 'rename', '--terminal', handle, '--title', seatLabel(seat, nickname)]);
    const ran = spawnSync(launch.file, launch.args, { encoding: 'utf8', windowsHide: true, windowsVerbatimArguments: launch.verbatim, timeout: 10000 });
    if (ran.status !== 0) {
      const why = `${ran.stdout ?? ''} ${ran.stderr ?? ''} ${ran.error?.message ?? ''}`.replace(/\s+/g, ' ').trim();
      process.stderr.write(`The tab was not retitled (failed): ${why || `orca exited ${String(ran.status)}`}\n`);
    }
    try {
      const pane = agentSpawn(orca, ['terminal', 'set-pane-title', '--terminal', handle, '--title', seatLabel(seat, nickname)]);
      const titled = spawnSync(pane.file, pane.args, { encoding: 'utf8', windowsHide: true, windowsVerbatimArguments: pane.verbatim, timeout: 10000 });
      if (titled.status !== 0) {
        const why = `${titled.stdout ?? ''} ${titled.stderr ?? ''} ${titled.error?.message ?? ''}`.replace(/\s+/g, ' ').trim();
        process.stderr.write(`The pane was not titled (failed): ${why || `orca exited ${String(titled.status)}`}\n`);
      }
    } catch (error) {
      process.stderr.write(`The pane was not titled (failed): ${(error as Error).message}\n`);
    }
  } catch (error) {
    process.stderr.write(`The tab was not retitled (failed): ${(error as Error).message}\n`);
  }
}

/** The planner, with its refusals as this verb's (S97 row 1). */
function plannedStart(
  rows: Record<string, PsJsonValue>[],
  seat: string,
  project: string,
  options: { department?: string | undefined; role?: string | undefined; card?: string | undefined; template?: string | undefined; openBooks: string[]; noDefaultBooks?: boolean; declineDefaultBooks?: string[]; openProjects?: string[]; inbound?: string | undefined; recordAssistant?: Assistant | undefined },
  registryFile: string,
  workspace: string,
): SeatStartPlan {
  try {
    const planned = seatStartPlan(rows, seat, project, { ...options, programRoot: programRoot(), workspace, registryDigest: registryFileDigest(registryFile) });
    if (options.recordAssistant) planned.planId = 'seat-start-' + crypto.createHash('sha256').update(JSON.stringify({ creation: planned.planId, assistant: options.recordAssistant })).digest('hex');
    return planned;
  } catch (error) {
    if (error instanceof SeatStartPlanRefusal) refuse(error.message);
    throw error;
  }
}

/** What a plan's options set, as `seat start` reports it: the four fields, then the Books. */
function planJson(plan: SeatStartPlan): Record<string, PsJsonValue> {
  // THE INBOUND POLICY THE PREVIEW NAMES (kickoffs/s108 ruling 6), only when one was given.
  return { ...planFields(plan), open_books: plan.books.map(root => root.startsWith('shelf/') && root.split('/').length === 2 ? root.slice(6) : root), ...(plan.declinedBooks.length ? { declined_books: plan.declinedBooks } : {}), ...(plan.projects.length ? { open_projects: plan.projects } : {}), ...(plan.inbound !== null ? { inbound_policy: plan.inbound === 'unset' ? 'unset' : `seat file: ${plan.inbound}` } : {}) };
}

/**
 * A FAULT FOR THE SELF-TEST ONLY: `LIBRARY_SEAT_START_FAULT=book-open` fails a creation while it opens a chosen Book, and
 * `registry-write` in place of its registry replace; both before the row, so the creation must leave no seat. A real
 * run never sets it.
 */
function seatStartFault(phase: 'book-open' | 'registry-write' | 'launch-record'): void {
  if ((process.env['LIBRARY_SEAT_START_FAULT'] ?? '').trim() === phase) {
    throw new Error(`FAULT INJECTED ${phase === 'book-open' ? 'while opening a chosen Book' : phase === 'launch-record' ? 'in place of the launch record' : 'in place of the registry replace'} (a real run never reaches this).`);
  }
}

/** Prepare the Desk for a new seat while holding the registry lock. */
function prepareNewSeatDesk(workspace: string, stateDirectory: string, seat: string, project: string, plan: SeatStartPlan): void {
  const directory = deskStateDirectory(stateDirectory, seat);
  fs.mkdirSync(directory, { recursive: true });
  for (const kind of ['books', 'projects'] as const) {
    const file = deskFilePath(stateDirectory, seat, kind);
    if (!fs.existsSync(file)) writeAtomicText(file, '');
  }
  setDeskEntryForSeat({ workspace, stateDirectory, seat, kind: 'projects', entry: `projects/${project}`, action: 'Add' });
  for (const root of plan.books) {
    seatStartFault('book-open');
    setDeskEntryForSeat({ workspace, stateDirectory, seat, kind: 'books', entry: root, action: 'Add' });
  }
  if (plan.declinedBooks.length) {
    writeAtomicText(path.join(directory, '.declined-books'), plan.declinedBooks.join('\r\n') + '\r\n');
  }
  for (const slug of plan.projects) {
    setDeskEntryForSeat({ workspace, stateDirectory, seat, kind: 'projects', entry: `projects/${slug}`, action: 'Add' });
  }
}

function seatStartBatch(parsed: ReturnType<typeof parseArguments>, hasPassthrough: boolean, workspace: string) {
  const specs = parsed.lists.get('batch')!;
  const preflight = parsed.flags.has('preflight');
  const approval = parsed.options.get('plan-id');
  if (specs.length < 2 || parsed.positional.length || hasPassthrough ||
      [...parsed.options.keys()].some(key => !['batch', 'workspace', 'plan-id', 'deadline-seconds'].includes(key)) ||
      [...parsed.flags].some(flag => !['preflight', 'no-launch', 'json'].includes(flag))) {
    refuse('Use deskpost seat start --batch <seat>=<project> --batch <seat>=<project> with --preflight or --plan-id <id>. Batch creation starts no sessions.');
  }
  if (preflight === Boolean(approval)) {
    refuse('Use --preflight to preview batch creation, then apply the same batch with the exact --plan-id after approval.');
  }
  const entries = specs.map(spec => {
    const [seat, project, extra] = spec.split('=');
    if (!seat || !SEAT_SLUG_PATTERN.test(seat) || !project || extra !== undefined) refuse('Each --batch needs <seat>=<project>. Nothing was created.');
    return { seat, project: projectSlugArgument(project) };
  });
  const stateDirectory = path.join(workspace, '.claude');
  const registryFile = path.join(seatsDirectory(stateDirectory), '_registry.json');
  assertNoMaintenanceBarrier(workspace, 'creating seats');
  const lock = enterSeatRegistryLock(workspace, Math.ceil(Number(parsed.options.get('deadline-seconds') ?? '20')));
  const createdDirectories: string[] = [];
  try {
    assertNoMaintenanceBarrier(workspace, 'creating seats');
    if (fs.existsSync(path.join(stateDirectory, '.open-books'))) {
      refuse('This workspace still keeps a pre-seat Desk in .claude/.open-books. Batch creation needs a seat-owned Desk. Nothing was created.');
    }
    const rows = readRegistryRows(registryFile);
    const registryDigest = registryFileDigest(registryFile);
    const activeProjects = activeProjectSlugs(workspace);
    const proposed = [...rows];
    const seats = entries.map(({ seat, project }) => {
      assertNoSeatRename(workspace, seat);
      assertNewSeatIsCreatable({ workspace, stateDirectory, rows: proposed, seat, project, activeProjects });
      const directory = deskStateDirectory(stateDirectory, seat);
      if (fs.lstatSync(directory, { throwIfNoEntry: false })) {
        refuse(`Seat '${seat}' already has a Desk directory. Choose another name. Nothing was created.`);
      }
      proposed.push({ seat, project });
      const plan = seatStartPlan(rows, seat, project, { programRoot: programRoot(), workspace, registryDigest });
      return { seat, project, directory, plan };
    });
    const planId = batchSeatStartPlanId(workspace, seats.map(({ plan }) => plan));
    if (!preflight && approval !== planId) {
      throw new SeatPlanChanged('The seats or the batch plan changed since the preview. Nothing was created. Preview the batch again.');
    }
    const result = {
      operation: preflight ? 'Create Library seats (preflight)' : 'Create Library seats',
      seats: seats.map(({ seat, project, plan }) => ({ seat, project, ...planJson(plan) })),
      plan_id: planId,
      seats_created: preflight ? 0 : seats.length,
      launch: 'none',
      shared_library_write: false,
    };
    if (preflight) return { result, exitCode: 0 };

    fs.mkdirSync(seatsDirectory(stateDirectory), { recursive: true });
    const newRows = seats.map(({ seat, project, directory, plan }) => {
      fs.mkdirSync(directory);
      createdDirectories.push(directory);
      prepareNewSeatDesk(workspace, stateDirectory, seat, project, plan);
      return { seat, project, created_utc: utcRoundTrip(), seat_id: newId() };
    });
    // Publish all rows in one registry replace, after every Desk is ready.
    seatStartFault('registry-write');
    writeSeatRegistry(stateDirectory, [...rows, ...newRows]);
    return { result, exitCode: 0 };
  } catch (error) {
    const cleanupFailures: string[] = [];
    for (const directory of createdDirectories.reverse()) {
      try {
        fs.rmSync(directory, { recursive: true, force: true });
      } catch (cleanupError) {
        cleanupFailures.push(`${directory}: ${(cleanupError as Error).message}`);
      }
    }
    if (cleanupFailures.length) {
      throw new SeatRefusal(`${(error as Error).message} No seats were registered. Could not remove these prepared Desks: ${cleanupFailures.join('\n')}`);
    }
    throw error;
  } finally {
    exitBookLock(lock);
  }
}

/**
 * `library seat start <name> [--project <slug>] [--command <agent>] [--session-id <id> | --resume <id>] [--plan-id <id>]
 * [--no-launch] [--preflight] [-- <agent args>]`: tools/Start-LibrarySeat.ps1 with a seat named, and since 1.1 THE ONE
 * LAUNCHER (ADR-0059): the main menu, its first-seat wizard and the tutorial all start a seat through this function.
 *
 * Create the seat if it is new -- bound to an ACTIVE Project, with no approval step when the reader named both, and
 * bound to the preview's `--plan-id` when the menu showed one -- hold its claim in THIS process, start the agent in
 * the workspace with LIBRARY_SEAT, LIBRARY_SEAT_CLAIM, LIBRARY_WORKSPACE and DESKPOST_ASSISTANT set, and release the
 * claim when the agent exits: the claim lasts exactly as long as the session.
 *
 * THE CONVERSATION IS RECORDED, as Start-LibrarySeat.ps1:508 records it: the id resumed, or the one minted for Claude
 * Code (`--session-id`, or minted here when the reader's own arguments choose none), with the assistant that owns it,
 * in `activity.json` and the seat's `conversations.json`. Only when an agent is actually started: `--no-launch`
 * records nothing, because it starts no conversation.
 *
 * WHAT IS NOT PORTED, AND REFUSES BY NAME: `-RestoreDeskFromArchive`, `-RetireLegacyDesk`, and entering a workspace
 * that still has a pre-seat Desk, which the PowerShell launcher copies in.
 */
async function seatStart(argv: string[], options: { human?: boolean } = {}): Promise<{ result: Record<string, PsJsonValue> | null; exitCode: number }> {
  const split = argv.indexOf('--');
  const own = split >= 0 ? argv.slice(0, split) : argv;
  const passthrough = split >= 0 ? argv.slice(split + 1) : [];
  const parsed = parseArguments(own, argumentTable('seat', 'start'));
  const workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
  if (parsed.lists.has('batch')) return seatStartBatch(parsed, split >= 0, workspace);
  // A SEAT START CLEARS THE LIBRARY'S STALE STAGING FILES (PLAN-basic-memory.md step 4a): a crashed write's debris.
  clearStaleStaging(workspace);
  const stateDirectory = path.join(workspace, '.claude');
  const deadlineSeconds = Number(parsed.options.get('deadline-seconds') ?? '20');
  assertNoMaintenanceBarrier(workspace, 'starting a session at a seat');

  const name = parsed.positional[0] ?? '';
  if (!name.trim()) {
    refuse(
      'library seat start starts a named seat; bare `deskpost` is the menu that picks one. Name the seat: library seat start <name>, or ' +
        'library seat start <name> --project <slug> to create one. library seat status lists the seats there are.',
    );
  }
  if (parsed.options.has('restore-desk-from-archive') || parsed.flags.has('retire-legacy-desk')) {
    refuse(
      "Restoring a retired seat's Desk and retiring a pre-seat Desk are not ported to the kernel yet; they are " +
        `deskpost seat start ${name} -RestoreDeskFromArchive <archive> and -RetireLegacyDesk.`,
    );
  }
  const resolved = resolveSeatName({ seat: name, stateDirectory });
  if (resolved.status !== 'named') refuse(resolved.message);
  const seat = resolved.seat!;
  // `projects/<slug>`, AS THE DESK PRINTS IT (kickoffs/s199-r2 item 4): the prefix dropped here, never in the check, so the
  // registry records the bare slug.
  const project = projectSlugArgument(parsed.options.get('project') ?? '');
  let command = parsed.options.get('command') ?? 'claude';
  const noLaunch = parsed.flags.has('no-launch');
  // NO TERMINAL, NO ASSISTANT (kickoffs/s291): an agent's shell that runs `seat start` has no terminal to hand the
  // assistant, which then fails with its own error after the JSON said the seat started. With standard input not a
  // terminal, an applied start does exactly what --no-launch does once the seat is written: no assistant, no new
  // conversation record, the claim released when this command ends. The plan, the preview and a seat's creation are
  // unchanged, so a preview's plan id still applies. LIBRARY_SEAT_START_TERMINAL=1 is a FIXTURE SWITCH for the
  // self-test sections that prove a launch, whose children never have a terminal; a real run never sets it.
  const launches = !noLaunch && (process.stdin.isTTY === true || process.env['LIBRARY_SEAT_START_TERMINAL'] === '1');
  if (parsed.options.has('intent') && !['new', 'resume'].includes(parsed.options.get('intent')!)) refuse('--intent takes new or resume.');
  if (parsed.options.has('fallback-assistant') && !['claude', 'codex'].includes(parsed.options.get('fallback-assistant')!)) refuse('--fallback-assistant takes claude or codex.');
  const planId = parsed.options.get('plan-id') ?? '';
  // THE FIVE OPTIONS ONLY A PREVIEW CAN SET (S97 row 1, PLAN-seats-team.md session 2 item 2): `seat start` otherwise
  // creates a seat with no approval step, so a department, role, card, template or Book is never set outside one.
  const startOptions = {
    department: parsed.options.get('department'),
    role: parsed.options.get('role'),
    card: parsed.options.get('card'),
    template: parsed.options.get('template'),
    openBooks: parsed.lists.get('open-book') ?? [],
    noDefaultBooks: parsed.flags.has('no-default-books'),
    declineDefaultBooks: parsed.lists.get('decline-default-book') ?? [],
    openProjects: parsed.lists.get('open-project') ?? [],
    // kickoffs/s108 ruling 6: a new seat's inbound policy, under the same preview and wrapped plan id.
    inbound: parsed.options.get('inbound'),
    ...(noLaunch ? { launch: 'none' } : parsed.options.has('command') ? { launch: command } : {}),
    recordAssistant: parsed.options.get('record-assistant') as Assistant | undefined,
  };
  if (parsed.options.has('record-assistant') && !['claude', 'codex'].includes(startOptions.recordAssistant!)) refuse('--record-assistant takes claude or codex.');
  const requestedAssistant = parsed.options.has('command') ? commandAssistant(command) : null;
  if (requestedAssistant && startOptions.recordAssistant && requestedAssistant !== startOptions.recordAssistant) {
    refuse(`--command names ${requestedAssistant}, but --record-assistant names ${startOptions.recordAssistant}; give the same assistant for both. Nothing was written.`);
  }
  const withOptions = !!startOptions.recordAssistant || startOptions.noDefaultBooks || startOptions.declineDefaultBooks.length > 0 || SEAT_START_OPTIONS.some((option) => parsed.options.has(option));
  if (withOptions && !parsed.flags.has('preflight')) {
    if (!planId) {
      refuse(
        'No seat was created: --department, --role, --card, --template, --open-book and --open-project are set only through a preview. Run with ' +
          '--preflight, show the reader what it reports, and rerun with its exact --plan-id after one clear yes.',
      );
    }
    if (!isWrappedPlanId(planId)) {
      refuse(
        'No seat was created: with --department, --role, --card, --template, --open-book or --open-project, only the plan_id seat start --preflight ' +
          'issued for them applies, not the plain creation id. Rerun the preflight and pass its plan_id.',
      );
    }
  }
  // The shared planner resolves classification after the saved assistant selects the executable.
  let assistant: Assistant | null = commandAssistant(command);
  let resumeId = parsed.options.get('resume') ?? '';
  let sessionId = parsed.options.get('session-id') ?? '';
  // THE SEAT'S ADDED FOLDERS, ON EVERY LAUNCH AND IN ONE PLACE (1.2.5, ADR-0061): the menu's resume, new and restart all
  // come here. After the conversation arguments and before the reader's own passthrough, so explicit arguments still come
  // last; Claude Code and Codex both take `--add-dir`, Codex's `resume <id>` included (`codex resume --help`, 0.159.2). A
  // folder gone from disk is skipped and named, never a refusal: the reader must still be able to sit down. A seat with
  // no record launches exactly as before and its result says nothing about folders.
  let recordedDirs: { path: string; exists: boolean }[] = [];
  let unreadableDirs = '';
  try {
    recordedDirs = addedDirsStatus(stateDirectory, seat);
  } catch (error) {
    unreadableDirs = (error as Error).message;
  }
  const missingDirs = recordedDirs.filter((dir) => !dir.exists).map((dir) => dir.path);
  let appliedDirs = assistant === null ? [] : recordedDirs.filter((dir) => dir.exists).map((dir) => dir.path);
  // THE SEAT'S INBOUND POLICY, ON EVERY LAUNCH AND IN THE SAME PLACE (1.3.1, kickoffs/s79 row 3, ADR-0062): read and
  // validated here, and only the VALUE passed, after the added folders and before the reader's passthrough. Claude Code
  // only: Codex has no inbox. A file that fails validation is never passed, and the launch says so; the seat still
  // starts. On the `claude.cmd` route, which refuses `"`, the value goes in a fresh file the launcher writes at launch.
  let inbound: InboundRead;
  const readInbound = (): InboundRead => {
    try {
      return readInboundSettings(stateDirectory, seat);
    } catch (error) {
      return { state: 'invalid', reason: (error as Error).message };
    }
  };
  inbound = readInbound();
  let inboundCommandScript = (() => {
    if (process.platform !== 'win32') return false;
    const searchPath = process.env[Object.keys(process.env).find((key) => key.toUpperCase() === 'PATH') ?? 'PATH'] ?? '';
    const file = agentExecutable(command, searchPath).file;
    return /\.(cmd|bat)$/i.test(/[\\/]/.test(file) ? file : resolveOnPath(file, searchPath) ?? file);
  })();
  const inboundArgumentsFor = (read: InboundRead): string[] =>
    assistant === 'claude' && read.state === 'valid'
      ? inboundSettingsArguments({ stateDirectory, seat, value: read.value, commandScript: inboundCommandScript, write: false })
      : [];
  let inboundArguments = inboundArgumentsFor(inbound);
  // THE FIRST PROMPT FOR A SEAT WITH LETTERS WAITING (kickoffs/s108 ruling 4), right after the name: a positional after
  // a variadic option such as `--add-dir` would be read as one more of its values. A reader fault adds no prompt.
  let lettersWaiting = 0;
  let lettersWithGo = false;
  try {
    lettersWaiting = pendingLetterPagesForSeat(workspace, seat).length;
    lettersWithGo = pendingLetterGoForSeat(workspace, seat);
  } catch {
    lettersWaiting = 0;
    lettersWithGo = false;
  }
  const mintedId = sessionId || newConversationId();
  const replanLaunch = (row: { seat_id?: unknown } | null) => {
    const record = readSeatLaunch(stateDirectory, seat, String(row?.['seat_id'] ?? ''));
    const preview = planSeatLaunch({ seat, row, record,
      command: parsed.options.get('command'), assistant: parsed.options.get('assistant'),
      resume: parsed.options.get('resume'), sessionId: parsed.options.get('session-id'), noLaunch,
      intent: parsed.options.get('intent') === 'resume' ? 'resume' : 'new',
      fallback: parsed.options.get('fallback-assistant') === 'codex' ? 'codex' : 'claude',
      view: row ? seatConversationView(stateDirectory, seat, { transcriptRoot: parsed.options.get('transcript-root') }) : undefined,
      mintedId, dirs: recordedDirs.filter(dir => dir.exists).map(dir => dir.path),
      inbound: inboundArgumentsFor(inbound), letters: lettersWaiting, lettersWithGo, passthrough });
    // Inbound encoding depends on the executable selected by the planner.
    command = preview.command; assistant = preview.assistant;
    if (!(row && planId) && !parsed.options.has('command') && record.state === 'valid' && record.record.assistant && findAssistant(record.record.assistant) === null) {
      refuse('Seat ' + seat + ' is set to ' + ASSISTANT_LABEL[record.record.assistant] + ', which is not found here; change it with s<number>.');
    }
    const searchPath = process.env[Object.keys(process.env).find(key => key.toUpperCase() === 'PATH') ?? 'PATH'] ?? '';
    const executable = agentExecutable(command, searchPath).file;
    inboundCommandScript = process.platform === 'win32' && /\.(cmd|bat)$/i.test(resolveOnPath(executable, searchPath) ?? executable);
    inboundArguments = inboundArgumentsFor(inbound);
    const final = planSeatLaunch({ seat, row, record,
      command: parsed.options.get('command'), assistant: parsed.options.get('assistant'),
      resume: parsed.options.get('resume'), sessionId: parsed.options.get('session-id'), noLaunch,
      intent: parsed.options.get('intent') === 'resume' ? 'resume' : 'new',
      fallback: parsed.options.get('fallback-assistant') === 'codex' ? 'codex' : 'claude',
      view: row ? seatConversationView(stateDirectory, seat, { transcriptRoot: parsed.options.get('transcript-root') }) : undefined,
      mintedId, dirs: recordedDirs.filter(dir => dir.exists).map(dir => dir.path),
      inbound: inboundArguments, letters: lettersWaiting, lettersWithGo, passthrough });
    resumeId = final.resume; sessionId = final.sessionId;
    appliedDirs = assistant === null ? [] : recordedDirs.filter(dir => dir.exists).map(dir => dir.path);
    return { ...final, record };
  };
  let launchPlan = replanLaunch(readRegistryRows(path.join(seatsDirectory(stateDirectory), '_registry.json')).find(row => String(row['seat']) === seat) ?? null);
  let agentArguments = launchPlan.args;
  let firstPrompt = lettersPromptArguments(assistant, lettersWaiting, passthrough, lettersWithGo);
  let conversationId = resumeId || sessionId;
  const tabHandle = process.env['ORCA_TERMINAL_HANDLE'] ?? '';
  let conversationAction = launchPlan.action;
  const deskDirectory = deskStateDirectory(stateDirectory, seat);
  if (fs.existsSync(path.join(stateDirectory, '.open-books')) && !fs.existsSync(deskDirectory)) {
    refuse(
      `This workspace still keeps a pre-seat Desk in .claude/.open-books, which the kernel does not migrate yet. Start ` +
        `seat '${seat}' once with deskpost seat start ${seat}, which copies it in.`,
    );
  }

  const registryFile = path.join(seatsDirectory(stateDirectory), '_registry.json');
  // WHETHER THIS RUN MADE THE SEAT'S FOLDER, read before the claim (which lives in it): a creation that fails before its
  // registry row removes only a folder it made.
  const folderExisted = fs.existsSync(deskDirectory);
  let rowWritten = false;
  // A fixture can signal that the pre-lock snapshot was read, to test a concurrent record change.
  const snapshotReady = process.env['LIBRARY_SEAT_LAUNCH_READY'] ?? '';
  if (snapshotReady) writeAtomicText(snapshotReady, 'ready\n');
  const lock = enterSeatRegistryLock(workspace, Math.ceil(deadlineSeconds));
  let claim: HeldClaim | null = null;
  let existing: Record<string, PsJsonValue> | null = null;
  let bound = '';
  let otherSeats: string[] = [];
  let plan: SeatStartPlan | null = null;
  try {
    // THE SEAT, CHECKED AGAIN UNDER THE LOCK (kickoffs/s109 ruling 7): no rename stands at it.
    assertNoSeatRename(workspace, seat);
    const rows = readRegistryRows(registryFile);
    existing = rows.find((row) => String(row['seat']) === seat) ?? null;
    otherSeats = rows.map((row) => String(row['seat'])).filter((other) => other !== seat);
    // Always read the incarnation and the exact parsed record bytes under the registry lock.
    launchPlan = replanLaunch(existing);
    agentArguments = launchPlan.args;
    firstPrompt = lettersPromptArguments(assistant, lettersWaiting, passthrough, lettersWithGo);
    conversationId = resumeId || sessionId;
    conversationAction = launchPlan.action;
    if (existing === null) {
      assertNewSeatIsCreatable({ workspace, stateDirectory, rows, seat, project, activeProjects: activeProjectSlugs(workspace) });
      // ONE PLANNER, under the lock, from the registry this creation commits against (S97 row 1).
      plan = plannedStart(rows, seat, project, startOptions, registryFile, workspace);
      // THE PREVIEW'S APPROVAL, REVALIDATED UNDER THE LOCK THIS CREATION COMMITS UNDER (Start-LibrarySeat.ps1:283). The
      // plain creation id as before; the wrapped one also binds the whole registry file and the options.
      if (planId && planId !== (isWrappedPlanId(planId) ? plan.planId : seatCreationPlanId(rows, seat, project))) {
        throw new SeatPlanChanged(
          `Seat '${seat}' was not created: the seats changed between the plan you were shown and this write, so that ` +
            'approval no longer describes it. Nothing was written; look at the new plan and confirm it.',
        );
      }
      bound = project;
    } else {
      // A PLAN FOR A CREATION IS NOT AN ENTRY: a seat that appeared while its preview was open is shown again, not entered.
      if (planId) {
        const receipt = existing['creation_plan'];
        if (!receipt || typeof receipt !== 'object' || Array.isArray(receipt) || receipt['id'] !== planId) {
          throw new SeatPlanChanged(`Seat '${seat}' already exists. Its creation does not match this plan id; nothing was written.`);
        }
        const expected = receipt['settings'];
        if (!expected || typeof expected !== 'object' || Array.isArray(expected)) {
          throw new SeatPlanChanged(`Seat '${seat}' already exists. Its creation plan receipt cannot be read; nothing was written.`);
        }
        const actualInbound = readInbound();
        const launch = readSeatLaunch(stateDirectory, seat, String(existing['seat_id'] ?? ''));
        const current: Record<string, PsJsonValue> = {
          project: existing['project'] ?? null,
          department: existing['department'] ?? null,
          role: existing['role'] ?? null,
          card: existing['card'] ?? null,
          template: existing['template'] ?? null,
          assistant: launch.state === 'valid' ? launch.record.assistant : launch.state === 'unset' ? null : launch.reason,
          inbound: actualInbound.state === 'valid' ? actualInbound.value : actualInbound.state === 'unset' ? null : actualInbound.reason,
          books: readDeskFileLines(deskFilePath(stateDirectory, seat, 'books')).filter(Boolean).sort(),
          projects: readDeskFileLines(deskFilePath(stateDirectory, seat, 'projects')).filter(Boolean).sort(),
          declined_books: readDeskFileLines(path.join(deskDirectory, '.declined-books')).filter(Boolean).sort(),
        };
        const fields = Object.keys(current);
        if (Object.keys(expected).length !== fields.length || fields.some(key => !Object.hasOwn(expected, key))) {
          throw new SeatPlanChanged(`Seat '${seat}' already exists. Its creation plan receipt has incomplete settings; nothing was written.`);
        }
        const differences = fields.filter(key => JSON.stringify(expected[key]) !== JSON.stringify(current[key]));
        if (differences.length) {
          const detail = differences.map(key => `${key}: planned ${JSON.stringify(expected[key])}, found ${JSON.stringify(current[key])}`).join('; ');
          throw new SeatPlanChanged(`Seat '${seat}' already exists with differences (${detail}). Nothing was written.`);
        }
        return { result: {
          operation: 'Start a Library seat', status: 'already_exists_as_planned', seat, project: current['project']!,
          seat_created: false, plan_id: planId, message: `Seat '${seat}' already exists as planned. Nothing was written.`,
        }, exitCode: 0 };
      }
      if (parsed.options.has('inbound')) {
        refuse(`Seat '${seat}' already exists, so --inbound does not apply to it: an existing seat's inbound policy changes with deskpost seat settings ${seat} --inbound <value> --preflight, then its --plan-id. Nothing was changed.`);
      }
      if (withOptions) {
        refuse(
          `Seat '${seat}' already exists, so --department, --role, --card, --template, --open-book and --open-project do not apply to it: its department, ` +
            `role and card change with deskpost seat describe ${seat}, and a Book or Project opens with deskpost desk open book|project <slug>. Nothing was changed.`,
        );
      }
      bound = String(existing['project']);
      if (project.trim() && project !== bound) {
        refuse(
          `Seat '${seat}' is already bound to project '${bound}', not '${project}'. Rebinding a seat would orphan the ` +
            'Notebook topics it owns; create another seat for the other project.',
        );
      }
    }

    const claimState = getSeatClaimState(stateDirectory, seat);
    if (parsed.flags.has('preflight')) {
      if (claimState.state !== 'free') {
        const because = claimState.state === 'orphaned' ? orphanedSeatPhrase(claimState) : 'already has a live session';
        refuse(
          `Seat '${seat}' ${because}, so starting one here would be refused and this preflight will not plan it. One ` +
            'session per seat: finish or close that one, or start work at another seat with deskpost seat start <name>.',
        );
      }
      return {
        result: {
          operation: 'Start a Library seat (preflight)',
          seat,
          project: bound,
          seat_exists: existing !== null,
          desk_directory: deskDirectory,
          claim_live: false,
          desk_migration: [],
          legacy_desk_retired: false,
          other_seats: otherSeats,
          launch: noLaunch ? 'none' : command,
          ...(launchPlan.record.state === 'valid' ? { command_args: agentArguments, launch_line: escapedArgv([command, ...agentArguments]) } : {}),
          // What a launch would do to the Notebook's layout (S67), read and never written here.
          notebook_activation: noLaunch ? 'none' : notebookActivationPreview(workspace),
          shared_library_write: false,
          // S97 ROW 1, AFTER EVERY EXISTING KEY: what the options set, and the WRAPPED plan id (null for an existing seat).
          ...(plan !== null && plan.options ? planJson(plan) : {}),
          plan_id: plan !== null ? plan.planId : null,
          // THE FIRST PROMPT, AS THE LAUNCHER WOULD PASS IT (kickoffs/s108 ruling 4), only when it would: the arguments
          // a launch builds, read without starting anything.
          ...(firstPrompt.length && !noLaunch ? { first_prompt: firstPrompt[0]!, letters_waiting: lettersWaiting, command_args: agentArguments } : {}),
          // A NEW CLAUDE CODE SEAT WITH NO INBOUND POLICY (kickoffs/s108 ruling 6) is told how to take rings.
          ...(existing === null && assistant === 'claude' && (plan === null || plan.inbound === null)
            ? {
                next:
                  `Add --inbound accept to this preflight so other seats' rings reach '${seat}' at once: a session that bypasses ` +
                  'permissions otherwise holds every ring behind a dialog that waits for the reader. It is applied with this plan_id, as deskpost seat settings applies it.',
              }
            : {}),
        },
        exitCode: 0,
      };
    }
    if (claimState.state === 'orphaned' && getSeatStateDecision('enter', 'orphaned', claimState.thisAgent) === 'refuse') {
      if (claimState.agentAbsent) refuse(`Seat '${seat}' ${orphanedSeatPhrase(claimState)}, or start work at another seat with deskpost seat start <name>.`);
      refuse(
        `Seat '${seat}' is bound to agent process ${claimState.agentPid}, which is still running; its claim holder is gone, ` +
          'which is not the same as the seat being free. Re-bind it from that conversation, or start work at another ' +
          'seat with deskpost seat start <name>.',
      );
    }
    claim = enterSeatClaim(stateDirectory, seat);
    if (existing === null) {
      // THE WRITES, IN ORDER, AFTER EVERY CHECK (S97 row 1): the Desk files, the Project open, the chosen Books, the
      // history record, the registry row. Nothing before this point writes.
      prepareNewSeatDesk(workspace, stateDirectory, seat, bound, plan!);
      const created = utcRoundTrip();
      const seatId = newId();
      const fields = planFields(plan!);
      // THE ROW, as it always was with no field; the fields after its four keys, in the registry's order, only when set.
      const row: Record<string, PsJsonValue> = { seat, project: bound, created_utc: created, seat_id: seatId };
      for (const [field, value] of Object.entries(fields)) if (value !== null) row[field] = value;
      const savedAssistant = startOptions.recordAssistant ?? requestedAssistant;
      if (planId) row['creation_plan'] = { id: planId, settings: creationPlanSettings(plan!, bound, savedAssistant) };
      // THE ATTEMPT LOG (S96 ruling 4): a record only when a field is set, before the one atomic replace, then the commit.
      let attempt: string | null = null;
      if (planSetsFields(plan!)) {
        attempt = newAttemptId();
        const caller = resolveSeatName({ stateDirectory });
        appendHistoryRecords(workspace, [
          {
            attempt,
            when: created,
            verb: 'start',
            seat,
            seat_id: seatId,
            from_seat: caller.status === 'named' ? caller.seat! : null,
            plan_id: planId,
            before: { department: null, role: null, card: null, template: null },
            after: fields,
          },
        ]);
      }
      seatStartFault('registry-write');
      writeSeatRegistry(stateDirectory, [...rows, row]);
      rowWritten = true;
      if (savedAssistant) {
        try {
          seatStartFault('launch-record');
          const launchRecord = emptyLaunchRecord(seatId); launchRecord.assistant = savedAssistant;
          writeSeatLaunch(workspace, seat, launchRecord);
        } catch (error) {
          process.stderr.write('Seat ' + seat + ' was created without its assistant record: ' + (error as Error).message + '; use s<number> to finish it.\n');
        }
      }
      if (attempt !== null) appendHistoryCommit(workspace, attempt);
      // THE INBOUND POLICY THE PREVIEW NAMED (kickoffs/s108 ruling 6), written as `seat settings` writes it, after the row,
      // so this very launch passes it. `unset` writes nothing.
      if (plan!.inbound !== null && plan!.inbound !== 'unset') {
        writeAtomicText(inboundSettingsPath(stateDirectory, seat), JSON.stringify({ crossSessionInbound: plan!.inbound }, null, 2) + '\n');
        inbound = readInbound();
        inboundArguments = inboundArgumentsFor(inbound);
      }
    }
    // Creation may have saved a different assistant or inbound policy. Use that committed record
    // on every entry route, including the conversation fields written below.
    launchPlan = replanLaunch(readRegistryRows(registryFile).find(row => String(row['seat']) === seat) ?? null);
    agentArguments = launchPlan.args;
    firstPrompt = lettersPromptArguments(assistant, lettersWaiting, passthrough, lettersWithGo);
    conversationId = launchPlan.resume || launchPlan.sessionId;
    conversationAction = launchPlan.action;
    // THE CONVERSATION HISTORY, FOR THE ONE ENTRY ROUTE THAT WRITES NO BINDING (Start-LibrarySeat.ps1:508), inside the
    // lock this block already holds, and only when a conversation is actually started. `source` is `launcher`: a
    // locator, never identity.
    if (launches && conversationId) {
      const entry = readRegistryRows(registryFile).find((row) => String(row['seat']) === seat);
      syncSeatConversationSeed(workspace, stateDirectory, seat);
      const plan = seatConversationDocument(stateDirectory, seat, conversationId, String(entry?.['seat_id'] ?? ''), 'launcher', assistant ?? undefined);
      saveSeatConversationDocument(workspace, stateDirectory, seat, plan.document);
    }
  } catch (error) {
    exitSeatClaim(claim);
    if (existing === null && !rowWritten && !folderExisted) {
      // A CREATION THAT FAILED BEFORE ITS REGISTRY ROW LEAVES NO HALF SEAT: the folder this run made goes, Desk and all.
      fs.rmSync(deskDirectory, { recursive: true, force: true });
    } else if (existing === null && rowWritten) {
      // AFTER THE ROW, THE SEAT EXISTS, and is reported as created rather than as a failed creation.
      throw new SeatRefusal(`Seat '${seat}' was created and stays: its registry row, Desk and Books are written. Then: ${(error as Error).message}`);
    }
    throw error;
  } finally {
    exitBookLock(lock);
  }

  try {
    // A -NoLaunch RUN KEEPS WHATEVER WAS THERE, because it starts no conversation to replace it with.
    // A launch that names no conversation (a new Codex one, whose id its session reports later) keeps the record too:
    // replacing it with nothing would drop the conversation the menu just said stays resumable (inspection #4).
    writeSeatActivity({ stateDirectory, seat, note: 'seat entered', keepConversation: !launches || !conversationId, conversation: launches ? conversationId : '', assistant: assistant ?? undefined });
    // THE FOLDER THAT HOLDS THE COMMAND THE LIBRARIAN IS TOLD TO TYPE (PLAN-assistant-onboarding.md step 0, #4): an
    // installed binary runs from `<root>\versions\<v>\bin`, which holds only library.exe; the `deskpost` and `library`
    // shims are in `<root>\bin`. A Librarian started from a terminal with a stale PATH then finds `deskpost` too.
    const installedRoot = isCompiled() ? installRootOf(programRoot()) : null;
    const installedBin = installedRoot !== null ? path.join(installedRoot, 'bin') : null;
    const binDirectory = installedBin !== null && fs.existsSync(installedBin) ? installedBin : isCompiled() ? path.dirname(process.execPath) : programRoot();
    const pathVariable = process.platform === 'win32' ? Object.keys(process.env).find((key) => key.toUpperCase() === 'PATH') ?? 'PATH' : 'PATH';
    const onPath = (process.env[pathVariable] ?? '').split(path.delimiter).some((entry) => entry.replace(/[\\/]+$/, '').toLowerCase() === binDirectory.replace(/[\\/]+$/, '').toLowerCase());
    const environment: NodeJS.ProcessEnv = {
      ...process.env,
      LIBRARY_SEAT: seat,
      LIBRARY_SEAT_CLAIM: claim!.token,
      LIBRARY_WORKSPACE: workspace,
      // WHICH ASSISTANT THIS SESSION IS, for the Desk context hook that records a Codex conversation's id (ADR-0059).
      ...(assistant ? { DESKPOST_ASSISTANT: assistant } : {}),
      // AND WHICH PROCESS IS THE LAUNCHER, so the hook can prove it runs under THIS launcher's own agent (inspection #1).
      DESKPOST_LAUNCHER_PID: String(process.pid),
      [pathVariable]: onPath ? process.env[pathVariable] : binDirectory + path.delimiter + (process.env[pathVariable] ?? ''),
    };
    const result: Record<string, PsJsonValue> = {
      operation: 'Start a Library seat',
      seat,
      project: bound,
      seat_created: existing === null,
      desk_directory: deskDirectory,
      desk_migrated: false,
      legacy_desk_retired: false,
      claim_held: launches,
      ...(launches ? {} : { claim_note: 'released when this command ended; nothing was launched' }),
      environment: ['LIBRARY_SEAT', 'LIBRARY_SEAT_CLAIM', 'LIBRARY_WORKSPACE', 'DESKPOST_ASSISTANT', 'DESKPOST_LAUNCHER_PID', 'PATH'],
      workspace,
      picked: false,
      assistant,
      ...(existing !== null && requestedAssistant ? { launch_only: `launch only: ${requestedAssistant}. To save it for future launches, run deskpost seat settings ${seat} --assistant ${requestedAssistant}.` } : {}),
      ...(launches ? { conversation: conversationId } : {}),
      conversation_action: conversationAction,
      conversation_recorded: launches && conversationId !== '',
      command: command,
      command_args: agentArguments,
      ...(launchPlan.record.state === 'valid' ? { launch_line: escapedArgv([command, ...agentArguments]) } : {}),
      ...(launchPlan.record.state === 'invalid' || launchPlan.record.state === 'unreadable' ? { launch_record_ignored: launchPlan.record.reason } : {}),
      ...(recordedDirs.length
        ? {
            added_dirs: appliedDirs,
            added_dirs_applied: appliedDirs.length > 0,
            ...(assistant === null ? { added_dirs_reason: `'${command}' is neither Claude Code nor Codex, so the seat's added folders were not passed to it` } : {}),
            ...(missingDirs.length ? { added_dirs_missing: missingDirs } : {}),
          }
        : unreadableDirs
          ? { added_dirs: [], added_dirs_applied: false, added_dirs_reason: unreadableDirs }
          : {}),
      // A SEAT WITH NO INBOUND FILE SAYS NOTHING, and launches exactly as before.
      ...(inbound.state === 'unset'
        ? {}
        : {
            inbound_policy: inboundPolicyLabel(inbound),
            inbound_passed: inboundArguments.length > 0,
            ...(inboundArguments.length
              ? {}
              : {
                  inbound_reason:
                    inbound.state === 'invalid'
                      ? `${inbound.reason}, so it was not passed`
                      : assistant === 'codex'
                        ? 'Codex has no inbox, so an inbound policy is never passed to it'
                        : `'${command}' is not Claude Code, so the seat's inbound policy was not passed to it`,
                }),
          }),
      shared_library_write: false,
      // S97 ROW 1: what the options set, after every existing key, and only when one was given.
      ...(existing === null && plan !== null && plan.options ? planJson(plan) : {}),
    };
    if (!launches) return { result, exitCode: 0 };
    if (existing !== null) {
      try {
        for (const book of unopenedDefaultBooks(workspace, seat)) {
          const parts = parseBookRoot(book.root)!;
          try {
            validateDeskBookRoot(workspace, book.root);
            deskWrite({
              workspace, seat, kind: 'book', action: 'open', slug: parts.slug, shelf: parts.shelf,
              location: parts.form === 'books' ? 'collection' : parts.form, claimToken: claim!.token,
            });
            process.stderr.write(`Opened default Book ${parts.slug} (${book.source})\n`);
          } catch (error) {
            process.stderr.write(`Could not open default Book ${parts.slug} (${book.source}): ${(error as Error).message}\n`);
          }
        }
      } catch (error) {
        process.stderr.write(`Could not read default Books: ${(error as Error).message}\n`);
      }
    }

    if (unreadableDirs) process.stderr.write(`Seat '${seat}' was started without its added folders: ${unreadableDirs}\n`);
    if (inbound.state === 'invalid') {
      process.stderr.write(`Seat '${seat}' was started without its inbound policy: ${inbound.reason}, so nothing in that file was passed. Set it again with deskpost seat settings ${seat} --inbound accept|hold|refuse|unset.\n`);
    }
    // THE LAUNCHER'S OWN FILE, WRITTEN NOW FROM THE VALIDATED VALUE, so nothing written to the seat's file after the
    // check reaches the agent.
    if (inboundArguments.length && inbound.state === 'valid' && inboundCommandScript) {
      inboundSettingsArguments({ stateDirectory, seat, value: inbound.value, commandScript: true, write: true });
    }
    if (missingDirs.length) {
      process.stderr.write(
        `Seat '${seat}' was started without ${missingDirs.length === 1 ? 'its added folder' : 'these added folders'} ${missingDirs.join(', ')}, which no longer ` +
          `exist${missingDirs.length === 1 ? 's' : ''}. Remove one with deskpost seat dirs ${seat} --remove <folder>.\n`,
      );
    }
    // A FRESH NOTEBOOK IS ACTIVATED BEFORE THE SESSION STARTS (S67, PLAN-local-collection-writers.md E.1), so nothing
    // the session writes around the kernel can turn it legacy. Only on a real launch; never refuses one.
    try {
      result['notebook_activation'] = activateFreshNotebookLayout(workspace).state;
    } catch (error) {
      result['notebook_activation'] = `not activated: ${(error as Error).message}`;
    }
    // THE POSTBOX, ONCE PER SESSION AND OUT OF THE WAY (kickoffs/s123 row 5; PLAN-many-libraries.md item 6): a detached
    // send and check for a Library with a Postbox, at most once per conversation, never waited for and never a reason
    // to refuse a launch. A Library with no Postbox says nothing.
    try {
      const postboxCheck = startSessionCheck(workspace, conversationId);
      if (postboxCheck !== null) result['postbox_check'] = postboxCheck;
    } catch (error) {
      result['postbox_check'] = `not started: ${(error as Error).message}`;
    }
    if (launchPlan.record.state === 'invalid' || launchPlan.record.state === 'unreadable') process.stderr.write('Ignored launch record: ' + launchPlan.record.reason + '\n');
    if (launchPlan.notice) process.stdout.write(launchPlan.notice + '\n');
    if (options.human) {
      // THE POSTBOX CHECK ON THE HUMAN LAUNCH LINE when it did not start (kickoffs/s281 row 7; A4, RR-50): the JSON result
      // always carried it; the menu's launch shows only these lines.
      const postboxCheck = result['postbox_check'];
      if (typeof postboxCheck === 'string' && (postboxCheck.startsWith('deferred') || postboxCheck.startsWith('not started'))) {
        process.stdout.write(`Postbox check ${postboxCheck.startsWith('deferred') ? 'deferred' : 'not started'}: ${postboxCheck.replace(/^(?:deferred|not started): /, '')}.\n`);
      }
      process.stdout.write('Launch: ' + escapedArgv([command, ...agentArguments]) + '\n');
      if (launchPlan.approval) process.stdout.write('Stored flags for ' + assistant + ': approved ' + launchPlan.approval.utc + ' (plan ' + launchPlan.approval.plan_id.slice(0, 24) + ')\n');
      const what = conversationAction === 'resume' ? `resuming conversation ${conversationId}` : conversationId ? `conversation ${conversationId}` : 'a new conversation';
      process.stdout.write(`Starting ${assistant ? ASSISTANT_LABEL[assistant] : command} at seat '${seat}' (Project ${bound}), ${what}.\n`);
    } else process.stdout.write(psConvertToJson(result) + '\n');
    renameTab(tabHandle, seat, workspace);
    // Cosmetic and bounded: an error is one line and the agent still starts.
    try {
      const setting = readPaneSetting(path.join(workspace, '.claude'), seat);
      const orca = resolveOnPath('orca');
      const call = (args: string[]) => {
        const launch = agentSpawn(orca!, args);
        const ran = spawnSync(launch.file, launch.args, { cwd: workspace, encoding: 'utf8', windowsHide: true, windowsVerbatimArguments: launch.verbatim, timeout: 10000 });
        if (ran.status !== 0) throw Error(`${ran.stdout ?? ''} ${ran.stderr ?? ''} ${ran.error?.message ?? ''}`.trim() || `orca exited ${String(ran.status)}`);
        const answer = JSON.parse(ran.stdout) as { ok?: boolean; result?: { terminals?: unknown; terminal?: { handle?: unknown } } };
        if (answer.ok === false) throw Error(`orca refused terminal ${args[1]}`);
        return answer;
      };
      let action = paneDecision(assistant, setting, tabHandle, orca !== null, undefined, seat);
      if (action === 'list') action = paneDecision(assistant, setting, tabHandle, true, call(['terminal', 'list', '--json']).result?.terminals ?? null, seat);
      if (action === 'manual') process.stdout.write(`Desk pane: run deskpost dashboard --watch --seat ${seat} --workspace ${process.platform === 'win32' ? "'" + workspace.replace(/'/g, "''") + "'" : escapedArgv([workspace])} in a second terminal.\n`);
      if (action === 'split') {
        const quote = (text: string) => process.platform === 'win32' ? "'" + text.replace(/'/g, "''") + "'" : escapedArgv([text]);
        const executable = isCompiled() ? [process.execPath] : [process.execPath, path.join(programRoot(), 'kernel', 'src', 'cli.ts')];
        const command = (process.platform === 'win32' ? '& ' : '') + executable.map(quote).join(' ') + ` dashboard --watch --seat ${seat} --workspace ` + quote(workspace);
        const opened = call(['terminal', 'split', '--terminal', tabHandle, '--direction', 'horizontal', '--command', command, '--json']);
        const handle = opened.result?.terminal?.handle;
        if (typeof handle !== 'string' || !handle.trim()) throw Error('orca split returned no terminal handle');
        call(['terminal', 'rename', '--terminal', handle, '--title', `Desk: ${seat}`, '--json']);
      }
    } catch (error) {
      process.stderr.write('Desk pane was not opened: ' + String((error as Error).message).replace(/[\x00-\x1f\x7f-\x9f]+|\s+/g, ' ') + '\n');
    }
    // THE AGENT, IN THE WORKSPACE, ON THIS TERMINAL -- and this process waits for it, because the claim is
    // this process's handle and must outlive nothing and be outlived by nothing.
    const executable = agentExecutable(command, environment[pathVariable] ?? '');
    if (executable.fallback) process.stderr.write(`Starting '${command}' from ${path.dirname(executable.file)}, which is not on PATH.\n`);
    const launch = agentSpawn(executable.file, agentArguments, environment[pathVariable] ?? '');
    const exitCode = await new Promise<number>((resolve) => {
      const agent = spawn(launch.file, launch.args, { cwd: workspace, env: environment, stdio: 'inherit', windowsVerbatimArguments: launch.verbatim });
      agent.on('exit', (code) => resolve(code ?? 1));
      agent.on('error', (error) => {
        const looked = process.platform === 'win32' && executable.userBin !== null ? ` It is not on PATH, nor at ${executable.userBin}.` : '';
        process.stderr.write(`The agent '${command}' could not be started: ${error.message}${looked}\n`);
        // A SEAT CREATED BEFORE ITS AGENT FAILED IS A CREATED SEAT (S97 row 1), and says so.
        if (existing === null) {
          process.stderr.write(`Seat '${seat}' was created and stays: its registry row, Desk and Books are written. Start it again with deskpost seat start ${seat}.\n`);
        }
        resolve(127);
      });
    });
    return { result: null, exitCode };
  } finally {
    exitSeatClaim(claim);
  }
}

/** What `seat start` would do to the Notebook's layout on a launch: read, never written (S67). */
function notebookActivationPreview(workspace: string): string {
  try {
    const state = readNotebookLayout(workspace).state;
    return state === 'fresh' ? 'would-activate' : state === 'seat-owned' ? 'already-active' : state;
  } catch (error) {
    return `unreadable: ${(error as Error).message}`;
  }
}

// --- seat status (S42) --------------------------------------------------------------------------------

/**
 * `library seat status [--seat <s>]`: every registered seat, its Project, whether a session holds it, and its
 * advisory last activity -- the roster a reader picks a seat from. Reads only, and needs no seat. The oracle's
 * nearest is Get-DeskOverview's seat lines; there is no differential row, and self-test section 24 reads it.
 */
function seatStatus(argv: string[]): Record<string, PsJsonValue> {
  const parsed = parseArguments(argv, argumentTable('seat', 'status'));
  const workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
  const stateDirectory = path.join(workspace, '.claude');
  const rows = readRegistryRows(path.join(seatsDirectory(stateDirectory), '_registry.json'));
  const positional = parsed.positional[0], option = parsed.options.get('seat');
  if (positional === '' || option === '') refuse("seat status was given an empty seat name; give a seat's name, or leave it out to list every seat.");
  if (positional && option && positional !== option) refuse(`seat status names different seats '${positional}' and '${option}'; use one name or give the same name with --seat.`);
  const requested = positional ?? option;
  const named = resolveSeatName({ seat: requested ?? '', stateDirectory });
  const current = resolveSeatName({ stateDirectory });
  if (requested !== undefined) {
    if (named.status !== 'named') refuse(named.message);
    const redirect = renamedAway(readSeatIdentityView(stateDirectory), named.seat!);
    if (redirect) {
      refuse(`'${named.seat}' was renamed to '${redirect.seat}' on ${redirect.date}. Run deskpost seat status ${redirect.seat}.`);
    }
    assertSeatRegistered(stateDirectory, named.seat!);
  }
  // ONE VALIDATED PROJECTION OVER THE WHOLE REGISTRY (1.3.8, kickoffs/s96 row 1): the raw rows above are a writer's.
  const projection = seatMetadata(rows);
  // AND THE REGISTRY'S HISTORY (kickoffs/s96 row 2): each row's last confirmed change, and its unconfirmed attempts,
  // joined by identity (kickoffs/s103 row 3).
  const history = readSeatHistory(workspace);
  const identity = { live: identityRowsOfRegistry(rows), retired: [] };
  const seats = rows
    .map((row) => String(row['seat']))
    .filter(seat => requested === undefined || seat === named.seat)
    .sort(psSortCompare)
    .map((seat) => {
      const row = rows.find((candidate) => String(candidate['seat']) === seat)!;
      const state = getSeatClaimState(stateDirectory, seat);
      const activity = readSeatActivity(stateDirectory, seat);
      return {
        seat,
        project: String(row['project'] ?? ''),
        claim: state.state,
        agent_pid: state.state === 'free' ? null : state.agentPid || null,
        last_seen_utc: activity && typeof activity['last_seen_utc'] === 'string' ? activity['last_seen_utc'] : null,
        this_seat: current.status === 'named' && current.seat === seat,
        // THE ADDRESS, ONLY WHILE HELD (1.2.6): the name its session answers to, null until it names itself.
        ...seatMessageAddress(stateDirectory, seat, state.state),
        // AND ITS INBOUND POLICY, ONLY WHILE HELD (1.3.1, ruling 3), worded as its own file's, never as the effective value.
        ...(state.state === 'held' ? { inbound_policy: seatInboundPolicy(stateDirectory, seat) } : {}),
        // ITS CARD, DEPARTMENT, ROLE AND TEMPLATE (1.3.8, ADR-0069), after every existing key, null where absent.
        ...metadataJson(metadataFor(projection, seat)),
        ...((): Record<string, PsJsonValue> => {
          const state = seatHistoryState(history, seat, String(row['seat_id'] ?? ''), identity);
          return { last_change: state.lastConfirmed as unknown as PsJsonValue, ...(state.unconfirmed ? { unconfirmed_attempts: state.unconfirmed } : {}) };
        })(),
        ...(requested !== undefined ? { asked: true } : {}),
      } as Record<string, PsJsonValue>;
    });
  return {
    schema: LIBRARY_OUTPUT_SCHEMA,
    operation: 'Library seat status',
    workspace,
    seat: named.status === 'named' ? named.seat! : null,
    seats,
    advisory: 'Whether a seat is held is its claim; last_seen_utc is advice only.',
    shared_library_write: false,
  };
}

// --- seat retire ------------------------------------------------------------------------------------

function seatRetire(argv: string[]): Record<string, PsJsonValue> {
  const parsed = parseArguments(argv, argumentTable('seat', 'retire'));
  const workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
  const stateDirectory = path.join(workspace, '.claude');
  const resolved = resolveSeatName({ seat: parsed.positional[0] ?? '', stateDirectory });
  if (resolved.status !== 'named') refuse(resolved.message);
  const seat = resolved.seat!;
  const approvedPlanId = parsed.options.get('plan-id') ?? '';

  const lock = enterSeatRegistryLock(workspace);
  try {
    // THE SEAT, CHECKED AGAIN UNDER THE LOCK (kickoffs/s109 ruling 7): no rename stands at it.
    assertNoSeatRename(workspace, seat);
    const registryFile = path.join(seatsDirectory(stateDirectory), '_registry.json');
    const entry = assertSeatRegistered(stateDirectory, seat);

    // THE DECISION COMES FROM THE MATRIX, and it is checked BEFORE a plan id is issued: an approval
    // for an operation already certain to fail is worse than no approval.
    const claim = getSeatClaimState(stateDirectory, seat);
    if (getSeatStateDecision('retire', claim.state, false) !== 'allow') {
      // A STALE RECORD IS RELEASED FIRST (kickoffs/s233): the phrase names `seat release`, and retiring follows it.
      const because = claim.state === 'orphaned' ? orphanedSeatPhrase(claim) : 'has a live session';
      refuse(
        `Seat '${seat}' ${because}, and cannot be retired. Retirement makes a seat's material ` +
          'eligible for a whole-tree reset, so retiring an active seat would hand its work to the next one. ' +
          'Wait for that agent to end, then retire it.',
      );
    }

    // THE SEAT'S OWN NOTEBOOK TRAVELS WITH IT (ADR-0029). Under the shared layout a retired
    // incarnation's topics waited for a whole-tree reset; under the seat-owned one there is no such
    // reset, so the root is archived beside the Desk -- and a half-migrated workspace refuses, because
    // the migration's plan binds every seat in the registry.
    const layout = readNotebookLayout(workspace);
    if (layout.state === 'migrating') refuse(migratingRefusal(`Retiring seat '${seat}'`));
    const notebookRelative = seatNotebookRelative(seat);
    const notebookRoot = path.join(workspace, ...notebookRelative.split('/'));
    const seatOwned = layout.state === 'seat-owned';
    const notebookEntries = seatOwned && fs.existsSync(notebookRoot) ? fs.readdirSync(notebookRoot).sort() : [];

    // RAW LINES, NOT ENTRIES: the fingerprint is of what is literally in the file, `#` lines included.
    const booksPath = deskFilePath(stateDirectory, seat, 'books');
    const projectsPath = deskFilePath(stateDirectory, seat, 'projects');
    const bookLines = readDeskFileLines(booksPath).filter((line) => line.trim());
    const projectLines = readDeskFileLines(projectsPath).filter((line) => line.trim());
    // THE NOTEBOOK IS BOUND ONLY WHEN THERE IS ONE to archive, so a seat with none fingerprints exactly
    // as it did before ADR-0029 -- and an approval cannot move a Notebook that grew since it was given.
    // THE ROW'S INCARNATION AND ITS FOUR FIELDS ARE BOUND TOO (1.3.8, kickoffs/s96 row 2, ruling 4): an approval taken for
    // a performer cannot apply after that seat became its department's orchestrator, nor to a later seat of the name.
    const rawRows = readRegistryRows(registryFile);
    const rawRow = rawRows.find((row) => String(row['seat']) === seat);
    const fields = rawMetadata(rawRow);
    // THE NAME HISTORY TRAVELS INTO THE RETIREMENT RECORD (kickoffs/s103 row 2): every name in it stays reserved for this
    // seat after it is gone. Bound by the plan id when the row carries one, so a row without it plans as at 1.3.8; a
    // history that does not parse is refused here, because archiving it would set its reserved names free.
    const carriesNames = rawRow !== undefined && 'names' in rawRow;
    if (carriesNames && entry.namesProblem !== null) {
      refuse(
        `Seat '${seat}' carries a names history in .claude/seats/_registry.json that does not parse (${entry.namesProblem}), and cannot be retired until it is repaired by hand: ` +
          'retiring it would archive the seat without the names it reserves. Nothing was retired.',
      );
    }
    const leaving = seatMetadata(rawRows).seats.get(seat);
    const losesOrchestrator = leaving?.role === 'orchestrator' ? leaving.department : null;
    // WHEN A DEPARTMENT LOSES ITS DESTINATION (kickoffs/s110 ruling 7, ADR-0073): this seat is its orchestrator or its
    // only seat. Where its letters go after, from the registry without this seat.
    const losesDestination = (() => {
      const department = leaving?.department ?? null;
      if (department === null) return null;
      const before = destinationOf(seatMetadata(rawRows), department);
      const lastParentSeat = before.kind === 'none' && before.groups && before.seats.length === 1;
      if (before.seat !== seat && !lastParentSeat) return null;
      const after = destinationOf(seatMetadata(rawRows.filter((row) => String(row['seat']) !== seat)), department);
      if (after.kind === 'none' && after.groups) {
        const groups = after.groups.map((group) => group.department).join(', ');
        return { department, note: `After this, letters to department '${department}' are refused until a seat becomes its orchestrator with deskpost seat describe <seat> --department ${department} --role orchestrator. Write to a group meanwhile: ${groups}.` };
      }
      const note =
        after.kind === 'only-seat'
          ? `After this, letters to department '${department}' go to its only seat, ${after.seat}.`
          : after.seats.length === 0
            ? `After this, department '${department}' has no seat: a letter to it is refused until a seat joins it with deskpost seat describe <seat> --department ${department}.`
            : `After this, department '${department}' has ${after.seats.length} seats (${after.seats.join(', ')}) and no orchestrator: a letter to it is refused until one takes the role with deskpost seat describe <seat> --role orchestrator.`;
      return { department, note };
    })();
    // A SEAT WITH LETTERS WAITING IS NOT RETIRED (kickoffs/s99 row 5, ruling 3; PLAN-seats-team.md session 3 item 5),
    // preflight and apply alike, and decided before a plan id is issued, as the claim is: a letter to a retired seat
    // reaches no one. Counted by the recipient predicate, so a letter the seat sent, or one stamped for an earlier
    // incarnation of its slug, does not hold it. Best effort: capture takes its Book's lock and not this one (the plan's
    // Risks), so the apply counts again here, under the registry lock, and doctor names a letter that lands after.
    const waiting = letterTally(pendingCaptureNotes(workspace).filter(({ note }) => isAddressedTo(note, seatIncarnation(stateDirectory, seat))));
    if (waiting.count) {
      const books = Object.entries(waiting.byBook).map(([slug, count]) => `${slug}: ${count}`).join(', ');
      refuse(
        `Seat '${seat}' has ${waiting.count} pending letter${waiting.count === 1 ? '' : 's'} addressed to it (${books}; the oldest captured ${waiting.oldest ?? 'on no recorded date'}), ` +
          'and cannot be retired while any is pending: a letter to a retired seat reaches no one. ' +
          'First the seat answers each one (deskpost capture letters --answers notes/<page>), routes it (deskpost capture letters --for <seat> --routes notes/<page>) or closes it. ' +
          (losesOrchestrator !== null
            ? `As the orchestrator of department '${losesOrchestrator}', it first hands the role over with deskpost seat describe <new seat> --role orchestrator --from ${seat}, and routes the department's letters to the new one. `
            : '') +
          "The reader's override is a triage review close that names the letter's writer in other_seat. Nothing was retired.",
      );
    }
    const material =
      `${seat}|${entry.project}|${bookLines.join(';')}|${projectLines.join(';')}` +
      (notebookEntries.length ? `|notebook=${notebookEntries.join(';')}` : '') +
      `|seat_id=${entry.seatId}|fields=${JSON.stringify(fields)}` +
      (carriesNames ? `|names=${JSON.stringify(entry.names)}` : '');
    const planId = crypto.createHash('sha256').update(material, 'utf8').digest('hex').substring(0, 16);

    // WHAT WILL TRAVEL BESIDE THE DESK, read now -- and deliberately NOT in the plan id: a conversation
    // recorded between preflight and approval is the record doing its job, not a change to the Desk.
    const records: { kind: string; file: string }[] = [
      { kind: 'conversations', file: seatConversationsPath(stateDirectory, seat) },
      { kind: 'binding', file: seatBindingPath(stateDirectory, seat) },
      { kind: 'holder-attempt', file: seatHolderAttemptPath(stateDirectory, seat) },
      // THE SEAT'S ADDED FOLDERS (1.2.5): its own launch setting, archived like its conversations and not in the plan id.
      { kind: 'added-dirs', file: addedDirsPath(stateDirectory, seat) },
      // AND ITS INBOUND POLICY (1.3.1), the same kind of launch setting.
      { kind: 'inbound-settings', file: inboundSettingsPath(stateDirectory, seat) },
      { kind: 'launch', file: seatLaunchPath(stateDirectory, seat) },
    ];
    const recordsPresent = records.filter((record) => isFile(record.file)).map((record) => record.kind);

    const archiveRoot = path.join(workspace, 'internal', 'seat-archive');
    if (parsed.flags.has('preflight')) {
      return {
        schema: LIBRARY_OUTPUT_SCHEMA,
        operation: 'Retire a Library seat',
        seat,
        seat_id: entry.seatId,
        project: entry.project,
        plan_id: planId,
        open_books: bookLines,
        open_projects: projectLines,
        ...(carriesNames ? { names: entry.names as unknown as PsJsonValue } : {}),
        records_to_archive: recordsPresent,
        ...(seatOwned ? { notebook_to_archive: notebookEntries.map((name) => `${notebookRelative}/${name}`) } : {}),
        // WHEN A DEPARTMENT LOSES ITS DESTINATION (kickoffs/s96 row 2; since S110 its orchestrator or its only seat,
        // replacing department_loses_orchestrator), said before the yes, and nothing otherwise.
        ...(losesDestination !== null
          ? {
              department_loses_destination: losesDestination.department,
              department_note: losesDestination.note,
            }
          : {}),
        archive_destination: path.join(archiveRoot, `${seat}-<timestamp>`),
        recoverable: true,
        note: seatOwned
          ? "The Desk is the only durable record of what was open, so it is archived rather than discarded, and the seat's own Notebook goes with it (ADR-0029): no other seat can reach it afterwards. The archive record is also what MAKES this seat retired, and what lets the name be used again by a new seat that will not inherit either."
          : "The Desk is the only durable record of what was open, so it is archived rather than discarded. The archive record is also what MAKES this seat retired: it is what lets a whole-tree reset reach this incarnation's Notebook topics, and what lets the name be used again by a new seat that will not inherit them.",
        shared_library_write: false,
      };
    }
    if (!approvedPlanId) {
      refuse(
        'The seat was not retired: run with --preflight, show the reader what it reports, and rerun with the exact --plan-id after one clear yes.',
      );
    }
    if (approvedPlanId !== planId) {
      refuse(
        "The seat was not retired: rerun the current preflight and pass its exact plan_id as --plan-id. A different plan_id means the seat's Desk changed since you approved it.",
      );
    }

    const now = new Date();
    const pad = (value: number): string => String(value).padStart(2, '0');
    const stamp =
      `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}-` +
      `${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}`;
    // A SECOND RETIREMENT IN THE SAME SECOND GETS ITS OWN FOLDER (kickoffs/s270): the help seat is retired at every tour's
    // end, and sharing a folder would overwrite the first incarnation's seat.json, the record that makes it retired.
    let archiveDirectory = path.join(archiveRoot, `${seat}-${stamp}`);
    for (let suffix = 2; fs.existsSync(archiveDirectory); suffix += 1) archiveDirectory = path.join(archiveRoot, `${seat}-${stamp}-${suffix}`);
    fs.mkdirSync(archiveDirectory, { recursive: true });

    // ARCHIVE FIRST, VERIFY, AND ONLY THEN REMOVE -- both Desk files, and the seat's own records with
    // them, because removing the seat directory below deletes the only copy of conversations.json.
    const archived: string[] = [];
    for (const pair of [{ kind: 'books', file: booksPath }, { kind: 'projects', file: projectsPath }, ...records]) {
      if (!isFile(pair.file)) continue;
      const destination = path.join(archiveDirectory, path.basename(pair.file));
      writeAtomicText(destination, new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(pair.file)));
      if (!Buffer.from(fs.readFileSync(pair.file)).equals(Buffer.from(fs.readFileSync(destination)))) {
        refuse(`The seat was NOT retired: ${destination} did not read back identical to ${pair.file}. Nothing has been removed.`);
      }
      archived.push(pair.kind);
    }
    // THE NOTEBOOK, BY ONE DIRECTORY MOVE, before the record that makes the retirement real: a
    // retirement whose Notebook failed to move is refused with nothing removed.
    if (notebookEntries.length) {
      fs.renameSync(notebookRoot, path.join(archiveDirectory, 'notebook'));
      archived.push('notebook');
    }
    // THIS FILE IS THE RETIREMENT, not a receipt for it.
    writeAtomicText(
      path.join(archiveDirectory, 'seat.json'),
      psConvertToJson({
        seat,
        seat_id: entry.seatId,
        project: entry.project,
        retired_utc: utcRoundTrip(),
        open_books: bookLines,
        open_projects: projectLines,
        ...(carriesNames ? { names: entry.names as unknown as PsJsonValue } : {}),
      }) + '\n',
    );

    const rows = readRegistryRows(registryFile).filter((row) => String(row['seat']) !== seat);
    // THE ROW IT ARCHIVES GOES INTO THE REGISTRY'S HISTORY when it carries one of the four fields (kickoffs/s96 ruling 4):
    // the record, the replace, the commit line. A row with none writes no history, as at 1.3.7.
    const recorded = rawRow !== undefined && carriesMetadata(rawRow);
    const attempt = recorded ? newAttemptId() : '';
    if (recorded) {
      const caller = resolveSeatName({ stateDirectory });
      appendHistoryRecords(workspace, [
        { attempt, when: utcRoundTrip(), verb: 'retire', seat, seat_id: entry.seatId, from_seat: caller.status === 'named' ? caller.seat! : null, plan_id: planId, before: fields, after: rawMetadata(undefined) },
      ]);
    }
    writeSeatRegistry(stateDirectory, rows);
    if (recorded) appendHistoryCommit(workspace, attempt);

    const deskDirectory = deskStateDirectory(stateDirectory, seat);
    if (fs.existsSync(deskDirectory)) fs.rmSync(deskDirectory, { recursive: true, force: true });

    return {
      schema: LIBRARY_OUTPUT_SCHEMA,
      operation: 'Retire a Library seat',
      seat,
      seat_id: entry.seatId,
      project: entry.project,
      archived,
      archive_directory: archiveDirectory,
      seats_remaining: rows.map((row) => String(row['seat'])),
      shared_library_write: false,
    };
  } finally {
    exitBookLock(lock);
  }
}

// --- seat release (kickoffs/s233, train seat-orphan-absent-agent) ------------------------------------

/**
 * `library seat release <seat> (--preflight | --plan-id <id>)`: archive the committed binding of an ORPHANED seat whose
 * agent no process list contains, so the seat reads free. The one supported way out of a stale record; until it, a reader
 * moved `binding.json` by hand on their machine.
 *
 * ONLY A STALE RECORD IS RELEASED, decided by the same fresh reads at preflight and again at apply, under the registry
 * lock: a held seat, an orphaned seat whose agent is running or cannot be ruled out (its identity readable, its pid
 * listed, or the process list unreadable), and a free seat are each refused, and nothing changes. The plan id binds the
 * seat, its id, the agent pid and the binding's exact bytes, so an enter that rebinds the seat in between makes the
 * approval stale. The binding is copied, read back identical, and only then removed; the copy is kept.
 */
export function seatRelease(argv: string[]): Record<string, PsJsonValue> {
  const parsed = parseArguments(argv, argumentTable('seat', 'release'));
  const workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
  const stateDirectory = path.join(workspace, '.claude');
  // THE SEAT IS NAMED, never inherited from LIBRARY_SEAT: a release acts ON a seat, as retire does, not from one.
  if (!(parsed.positional[0] ?? '').trim()) refuse('Nothing was released: name the seat, as in deskpost seat release <seat> --preflight.');
  const resolved = resolveSeatName({ seat: parsed.positional[0]!, stateDirectory });
  if (resolved.status !== 'named') refuse(resolved.message);
  const seat = resolved.seat!;
  const approvedPlanId = parsed.options.get('plan-id') ?? '';
  const preflight = parsed.flags.has('preflight');
  if (preflight === Boolean(approvedPlanId)) {
    refuse('Nothing was released: run with --preflight, show the reader what it reports, and rerun with its exact --plan-id after one clear yes.');
  }

  const lock = enterSeatRegistryLock(workspace);
  try {
    assertNoSeatRename(workspace, seat);
    const entry = assertSeatRegistered(stateDirectory, seat);
    const claim = getSeatClaimState(stateDirectory, seat);
    if (claim.state === 'held') {
      refuse(`Seat '${seat}' has a live session ${seatHolderPhrase(stateDirectory, seat, claim)}, so its binding is not a stale record. Nothing was released.`);
    }
    if (claim.state === 'free') {
      refuse(
        `Seat '${seat}' is free: no live session holds it${claim.bindingStale ? ', and its old record is replaced the next time the seat is entered' : ''}. Nothing to release.`,
      );
    }
    if (!claim.agentAbsent) {
      refuse(
        `Seat '${seat}' ${orphanedSeatPhrase(claim)}. A binding is released only when its agent's start time cannot be read and no process list contains it; ` +
          'this one may still be running, so it stays protected. Re-bind it from that conversation, or end that session. Nothing was released.',
      );
    }
    const bindingFile = seatBindingPath(stateDirectory, seat);
    const bytes = fs.readFileSync(bindingFile);
    const sha256Of = (data: Buffer): string => crypto.createHash('sha256').update(data).digest('hex');
    const bindingSha256 = sha256Of(bytes);
    // THE BINDING'S CONVERSATION OUTLIVES IT (the s233 self-review): the menu's resume reads the binding or the activity
    // record, and an old seat seeds its history from the binding. Both writes are DECIDED HERE, before anything is
    // written, shown in the preview, and bound by the plan id with the two records' bytes; a record that cannot be read
    // refuses now, never after the archive is written.
    let last: ReturnType<typeof seatConversationRecord>;
    try {
      last = seatConversationRecord(stateDirectory, seat);
    } catch (error) {
      refuse(`The activity record of seat '${seat}' cannot be read (${(error as Error).message}), so the release cannot say what it keeps. Nothing was released.`);
    }
    const conversationsFile = seatConversationsPath(stateDirectory, seat);
    const activityFile = seatActivityPath(stateDirectory, seat);
    const binding = readSeatBinding(stateDirectory, seat);
    const seeds = !fs.existsSync(conversationsFile) && binding !== null && binding.state === 'committed' && Boolean((binding.session_id ?? '').trim());
    const carries = last.source === 'binding';
    const recordSha256 = (file: string): string => (fs.existsSync(file) ? sha256Of(fs.readFileSync(file)) : 'absent');
    const plannedActivity = recordSha256(activityFile);
    const planId =
      'seat-release-' +
      // THE WORKSPACE IS BOUND TOO, as its real path on disk (the s233 self-review): an id previewed in one Library never
      // applies in another, whatever the spelling or the folder's case rules.
      crypto
        .createHash('sha256')
        .update(
          `${fs.realpathSync.native(workspace)}|${seat}|${entry.seatId}|${claim.agentPid}|${bindingSha256}` +
            `|conversations=${recordSha256(conversationsFile)}|activity=${plannedActivity}`,
          'utf8',
        )
        .digest('hex')
        .substring(0, 32);
    const archiveRoot = path.join(workspace, 'internal', 'seat-bindings-released');
    const base = {
      schema: LIBRARY_OUTPUT_SCHEMA,
      operation: 'Release a stale seat binding',
      seat,
      seat_id: entry.seatId,
      agent_pid: claim.agentPid,
      agent_start_utc: claim.agentStartUtc,
      bound_utc: claim.boundUtc,
      binding_sha256: bindingSha256,
    };
    const keeps = {
      conversations_json: seeds ? `created, naming the binding's conversation ${binding!.session_id}` : 'untouched',
      activity_json: carries ? `takes over the binding's conversation ${last.session_id}, so the menu can still resume it` : 'untouched',
    };
    if (preflight) {
      return {
        ...base,
        plan_id: planId,
        agent_running: false,
        why: `Agent process ${claim.agentPid}'s start time cannot be read and no process list contains it: the binding is a stale record.`,
        archive_destination: path.join(archiveRoot, `${seat}-<timestamp>.json`),
        changes: `Moves .claude/seats/${seat}/binding.json to that archive; the seat then reads free. Its Desk and letters are untouched.`,
        keeps,
        recoverable: true,
        shared_library_write: false,
      };
    }
    if (approvedPlanId !== planId) {
      refuse(
        `Nothing was released: that plan_id does not match seat '${seat}' as it stands now. Either it is not the one the preflight issued, ` +
          'or the binding or its conversation records changed since. Rerun the preflight, show the reader what it says, and ask again.',
      );
    }
    // CHECKED AGAIN BEFORE THE FIRST WRITE, so a refusal for a moved record leaves no archive and no seeded history.
    if (carries && recordSha256(activityFile) !== plannedActivity) {
      refuse(`Nothing was released: the activity record of seat '${seat}' changed after the approval. Rerun the preflight and ask again.`);
    }
    const now = new Date();
    const pad = (value: number): string => String(value).padStart(2, '0');
    const stamp =
      `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}-` +
      `${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}`;
    let archived = path.join(archiveRoot, `${seat}-${stamp}.json`);
    for (let n = 2; fs.existsSync(archived); n += 1) archived = path.join(archiveRoot, `${seat}-${stamp}-${n}.json`);
    archiveSeatBinding({ workspace, stateDirectory, seat, bytes, destination: archived, decision: { last, seeds, carries, plannedActivity }, fail: refuse, exclusive: true });
    const after = getSeatClaimState(stateDirectory, seat);
    return { ...base, plan_id: planId, released: true, archived_to: archived, keeps, state_after: after.state, shared_library_write: false };
  } finally {
    exitBookLock(lock);
  }
}

/** What a binding's archive keeps of its conversation, decided before anything is written (kickoffs/s233). */
export interface BindingArchiveDecision {
  last: ReturnType<typeof seatConversationRecord>;
  /** The seat has no conversations record and the committed binding names one: it is seeded from the binding. */
  seeds: boolean;
  /** The binding is the only record naming the seat's last conversation: the activity record takes it over. */
  carries: boolean;
  /** The activity record's sha256 when decided (`absent` for none). */
  plannedActivity: string;
}

/** The conversation decision for a seat's binding as it stands now. Throws when the activity record cannot be read. */
export function decideBindingArchive(stateDirectory: string, seat: string): BindingArchiveDecision {
  const activityFile = seatActivityPath(stateDirectory, seat);
  const hash = () => (fs.existsSync(activityFile) ? crypto.createHash('sha256').update(fs.readFileSync(activityFile)).digest('hex') : 'absent');
  // ONE READING (the s281 self-review): the activity hash is taken before and after the record is read, so a newer
  // activity landing in between cannot supply the hash while the old binding supplies the decision.
  const plannedActivity = hash();
  const last = seatConversationRecord(stateDirectory, seat);
  const binding = readSeatBinding(stateDirectory, seat);
  if (hash() !== plannedActivity) throw new Error(`the activity record of seat '${seat}' changed while it was read`);
  const seeds = !fs.existsSync(seatConversationsPath(stateDirectory, seat)) && binding !== null && binding.state === 'committed' && Boolean((binding.session_id ?? '').trim());
  return { last, seeds, carries: last.source === 'binding', plannedActivity };
}

/**
 * THE ONE ARCHIVE OPERATION (kickoffs/s281 row 4): the approved `seat release` and the restart recovery pass both call it,
 * so the two routes cannot drift. The caller holds the seat-registry lock and has made its checks. The binding's bytes are
 * staged beside the destination, read back identical and published by rename (a crash leaves at most the staging file,
 * never a partial archive); an archive already at the destination is accepted only when it holds exactly these bytes (a
 * rerun finishing its own work). Then the conversation is kept, exactly as the release always kept it, and only then is the
 * binding removed. `fault` is the restart pass's self-test interruption point, and nothing else passes it.
 */
export function archiveSeatBinding(options: {
  workspace: string;
  stateDirectory: string;
  seat: string;
  bytes: Buffer;
  destination: string;
  decision: BindingArchiveDecision;
  fail: (message: string) => never;
  note?: string;
  /** The approved release: the destination must not exist, and the binding must still be there to remove. */
  exclusive?: boolean;
  /** Called immediately before each write (the publish, the conversation records, the unlink); throws to stop there. */
  beforeWrite?: () => void;
  fault?: (point: 'after-staging' | 'after-publish' | 'after-archive' | 'after-unlink') => void;
}): { archived: string; reused: boolean } {
  const { workspace, stateDirectory, seat, bytes, destination: archived, decision, fail } = options;
  const { last, seeds, carries, plannedActivity } = decision;
  const bindingFile = seatBindingPath(stateDirectory, seat);
  const activityFile = seatActivityPath(stateDirectory, seat);
  const recordSha256 = (file: string): string => (fs.existsSync(file) ? crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex') : 'absent');
  options.beforeWrite?.();
  fs.mkdirSync(path.dirname(archived), { recursive: true });
  let reused = false;
  if (fs.existsSync(archived)) {
    if (options.exclusive) fail(`Nothing was released: ${archived} already exists. The binding is where it was.`);
    if (!bytes.equals(fs.readFileSync(archived))) fail(`Nothing was released: ${archived} already holds a different record. The binding is where it was.`);
    reused = true;
  } else {
    const staging = `${archived}.staging`;
    options.beforeWrite?.();
    fs.rmSync(staging, { force: true });
    options.beforeWrite?.();
    fs.writeFileSync(staging, bytes, { flag: 'wx' });
    if (!bytes.equals(fs.readFileSync(staging))) {
      options.beforeWrite?.();
      fs.rmSync(staging, { force: true });
      fail(`Nothing was released: ${archived} did not read back identical to ${bindingFile}. The binding is where it was.`);
    }
    options.fault?.('after-staging');
    if (fs.existsSync(archived)) fail(`Nothing was released: ${archived} appeared while the archive was staged. The binding is where it was.`);
    options.beforeWrite?.();
    // PUBLISHED BY RENAME. Every writer of this folder (the approved release and the restart pass) holds the seat-registry
    // lock, so no other archive can appear between the check above and this rename.
    fs.renameSync(staging, archived);
    if (!bytes.equals(fs.readFileSync(archived))) {
      fail(`Nothing was released: ${archived} did not read back identical to ${bindingFile}. The binding is where it was.`);
    }
  }
  options.fault?.('after-publish');
  options.beforeWrite?.();
  if (seeds) {
    options.beforeWrite?.();
    syncSeatConversationSeed(workspace, stateDirectory, seat);
  }
  options.beforeWrite?.();
  // SOME ACTIVITY WRITERS TAKE NO REGISTRY LOCK (the s233 third read): one that landed during this apply is newer than
  // the approval, so it is never overwritten; the binding stays, beside its archived copy.
  if (carries && recordSha256(activityFile) !== plannedActivity) {
    fail(
      `Nothing was released: the activity record of seat '${seat}' changed while the release ran, so the approval no longer covers it. ` +
        `The binding is where it was (a copy is at ${archived}). Rerun the preflight and ask again.`,
    );
  }
  if (carries) {
    // AN UNPARSEABLE STAMP IS NOT CARRIED (the reader would refuse it and lose the resume); the seat's last-seen time is
    // kept, so an old seat does not jump to the top of the menu.
    const parseable = (value: unknown): string | undefined => (typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : undefined);
    const recorded = parseable(last.recorded_utc);
    const previous = readSeatActivity(stateDirectory, seat);
    // CHECKED AGAIN AS CLOSE TO THE WRITE AS THE RECORD ALLOWS: a newer conversation is never overwritten, and the barrier is
    // the last thing asked before the write.
    if (recordSha256(activityFile) !== plannedActivity) {
      fail(`Nothing was released: the activity record of seat '${seat}' changed while the release ran. The binding is where it was (a copy is at ${archived}).`);
    }
    options.beforeWrite?.();
    writeSeatActivity({
      stateDirectory,
      seat,
      note: options.note ?? `seat release: kept the conversation of the released binding (${path.basename(archived)})`,
      conversation: last.session_id,
      conversationRecordedUtc: recorded,
      lastSeenUtc: parseable(previous?.['last_seen_utc']) ?? recorded,
      assistant: last.assistant,
    });
  }
  // THE CONVERSATION VERIFIED BEFORE THE BINDING GOES (kickoffs/s281 row 4): with the binding set aside, the seat's own
  // records still name the binding's conversation, or a newer one.
  const boundSession = (() => { try { return String((JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/, '')) as { session_id?: unknown }).session_id ?? ''); } catch { return ''; } })();
  const kept = (seeds || carries) ? String(last.session_id ?? '') : boundSession;
  if (kept) {
    const listed = (() => {
      try {
        const raw = (JSON.parse(fs.readFileSync(seatConversationsPath(stateDirectory, seat), 'utf8').replace(/^\uFEFF/, '')) as { conversations?: unknown }).conversations;
        return (Array.isArray(raw) ? raw : raw ? [raw] : []).some((entry) => entry && typeof entry === 'object' && (entry as Record<string, unknown>)['session_id'] === kept);
      } catch {
        return false;
      }
    })();
    const activity = readSeatActivity(stateDirectory, seat);
    // A NEWER CONVERSATION already recorded beside the binding's own also keeps the seat resumable (it wins the menu's pick).
    const boundAt = (() => { try { return Date.parse(String((JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/, '')) as { bound_utc?: unknown }).bound_utc ?? '')); } catch { return NaN; } })();
    const newer = !(seeds || carries) && activity !== null && isConversationId(String(activity['session_id'] ?? ''))
      && Number.isFinite(boundAt) && Date.parse(String(activity['conversation_recorded_utc'] ?? '')) >= boundAt;
    const named = activity?.['session_id'] === kept || listed || newer;
    if (!named) fail(`Nothing was released: the records of seat '${seat}' do not name its conversation ${kept} after it was kept. The binding is where it was (a copy is at ${archived}).`);
  }
  options.fault?.('after-archive');
  options.beforeWrite?.();
  try {
    fs.rmSync(bindingFile, { force: !options.exclusive });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') fail(`Nothing was released: ${bindingFile} was removed by something else while the release ran. Its copy is at ${archived}.`);
    throw error;
  }
  options.fault?.('after-unlink');
  return { archived, reused };
}

function isFile(file: string): boolean {
  return fs.existsSync(file) && fs.statSync(file).isFile();
}

// THE REGISTRY'S RAW ROWS AND ITS ONE WRITER live in `seatregistry.ts` since S96 row 2, unchanged, so `seat describe`
// writes the registry the same way without importing this file.

// --- what the main menu composes (ADR-0059) -----------------------------------------------------------
//
// THE MENU DECIDES WHERE TO SIT AND NOTHING ELSE, as SeatPicker.ps1 does: creation's gate, the plan_id, retirement's
// preflight and the claim are this file's, called in process. It re-implements none of them.

export { seatStart as startSeat, seatRetire as retireSeat, readRegistryRows, seatCreationPlanId };

/** The seat registry's rows for a workspace, every field kept. */
export function seatRegistryRows(workspace: string): Record<string, PsJsonValue>[] {
  return readRegistryRows(path.join(seatsDirectory(path.join(workspace, '.claude')), '_registry.json'));
}

/** The Active Project Catalog's slugs, or the refusal saying why it could not be read. */
export function activeProjects(workspace: string): string[] {
  return activeProjectSlugs(workspace);
}

/**
 * Test-NewSeatIsCreatable: the gate as a value, so a wizard can re-ask rather than end. The rules stay in
 * assertNewSeatIsCreatable; this catches its refusal. `plan_id` is issued only for a creatable seat and Project.
 */
export function newSeatVerdict(
  workspace: string,
  seat: string,
  project: string,
  projects: string[],
  seatOnly = false,
  choices?: SeatStartChoices,
): { creatable: boolean; reason: string; plan_id: string; plan: SeatStartPlan | null } {
  const stateDirectory = path.join(workspace, '.claude');
  const lock = enterSeatRegistryLock(workspace, 5);
  try {
    const rows = seatRegistryRows(workspace);
    let plan: SeatStartPlan | null = null;
    try {
      assertNewSeatIsCreatable({ workspace, stateDirectory, rows, seat, project, activeProjects: projects, seatOnly });
      // THE WIZARD'S PREVIEW, THROUGH THE ONE PLANNER (S97 row 2): its plan_id is the wrapped id `seat start` rechecks.
      if (!seatOnly && choices !== undefined) {
        plan = plannedStart(rows, seat, project, choices, path.join(seatsDirectory(stateDirectory), '_registry.json'), workspace);
      }
    } catch (error) {
      if (error instanceof SeatRefusal) return { creatable: false, reason: error.message, plan_id: '', plan: null };
      throw error;
    }
    return { creatable: true, reason: '', plan_id: seatOnly ? '' : plan !== null ? plan.planId : seatCreationPlanId(rows, seat, project), plan };
  } finally {
    exitBookLock(lock);
  }
}

/** What the `+` wizard chose for a new seat, as `seat start`'s options spell them (S97 row 2). */
export interface SeatStartChoices {
  department?: string | undefined;
  role?: string | undefined;
  card?: string | undefined;
  template?: string | undefined;
  openBooks: string[];
  declineDefaultBooks?: string[];
  openProjects?: string[];
  /** The new seat's inbound policy (kickoffs/s108 ruling 6): the wizard's preview offers `accept` for Claude Code. */
  inbound?: string | undefined;
  recordAssistant?: Assistant | undefined;
  launch?: string;
}

/** The `seat start` arguments that carry a wizard's choices, in one order. */
export function seatStartChoiceArguments(choices: SeatStartChoices): string[] {
  return [
    ...(choices.template !== undefined ? ['--template', choices.template] : []),
    ...(choices.department !== undefined ? ['--department', choices.department] : []),
    ...(choices.role !== undefined ? ['--role', choices.role] : []),
    ...(choices.card !== undefined ? ['--card', choices.card] : []),
    ...choices.openBooks.flatMap((slug) => ['--open-book', slug]),
    ...(choices.declineDefaultBooks ?? []).flatMap(root => ['--decline-default-book', root]),
    ...(choices.openProjects ?? []).flatMap((slug) => ['--open-project', slug]),
    ...(choices.inbound !== undefined ? ['--inbound', choices.inbound] : []),
    ...(choices.recordAssistant ? ['--record-assistant', choices.recordAssistant] : []),
    ...(choices.launch === 'none' ? ['--no-launch'] : choices.launch !== undefined ? ['--command', choices.launch] : []),
  ];
}

/**
 * THE CONVERSATION A LAUNCHER-HELD SESSION REPORTS (ADR-0059). Codex takes no id at launch, so `seat start` cannot
 * record one; the session's own Desk context hook reports it. A launcher-held seat can never hold a binding, so this is
 * the launcher's advisory record, written for the session whose LIBRARY_SEAT_CLAIM token is the live claim's -- the
 * proof that it runs inside that launcher. `recorded`, `already-recorded`, or `not-this-launcher`. Lock-free unless
 * there is something to write, and the history write is skipped rather than waited on.
 */
export function recordLauncherConversation(options: { workspace: string; seat: string; sessionId: string; claimToken: string; assistant: Assistant }): string {
  const stateDirectory = path.join(options.workspace, '.claude');
  if (!isConversationId(options.sessionId) || !options.claimToken.trim()) return 'not-this-launcher';
  if (!testSeatClaim(stateDirectory, options.seat) || seatClaimField(stateDirectory, options.seat, 'token') !== options.claimToken) return 'not-this-launcher';
  const activity = readSeatActivity(stateDirectory, options.seat);
  if (activity !== null && activity['session_id'] === options.sessionId) return 'already-recorded';
  writeSeatActivity({ stateDirectory, seat: options.seat, note: 'conversation reported', conversation: options.sessionId, assistant: options.assistant });
  let lock: ReturnType<typeof enterSeatRegistryLock> | null = null;
  try {
    lock = enterSeatRegistryLock(options.workspace, 2);
    const entry = seatRegistryRows(options.workspace).find((row) => String(row['seat']) === options.seat);
    syncSeatConversationSeed(options.workspace, stateDirectory, options.seat);
    const plan = seatConversationDocument(stateDirectory, options.seat, options.sessionId, String(entry?.['seat_id'] ?? ''), 'launcher', options.assistant);
    saveSeatConversationDocument(options.workspace, stateDirectory, options.seat, plan.document);
  } catch {
    // THE ADVISORY RECORD ABOVE IS WHAT THE MENU READS; the history is a locator, and a prompt must not wait on it.
  } finally {
    exitBookLock(lock);
  }
  return 'recorded';
}

// --- dispatch ---------------------------------------------------------------------------------------

/**
 * `library seat <action> ...`. Returns the exit code; a refusal goes to stderr through `onRefusal`.
 * `hold` is internal -- `enter` spawns it -- and prints nothing: the attempt record and the handle are
 * its whole interface.
 */
/** What each seat verb would have done, for the redirect's "Nothing was <done>." */
const REDIRECT_DONE: Record<string, string> = {
  start: 'started',
  enter: 'entered',
  hold: 'held',
  settings: 'changed',
  describe: 'changed',
  dirs: 'changed',
  sessions: 'shown',
  retire: 'retired',
  release: 'released',
  cards: 'shown',
};

/**
 * The seat a verb names, read as that verb reads it; a parse that fails is left to the verb's own refusal. THE RENAME
 * BARRIER first (kickoffs/s109 ruling 8), then THE REDIRECT (kickoffs/s110 ruling 5): a past name of a live seat is
 * refused with the name it has now, before the verb reads or writes anything.
 */
function assertNoRenameAt(action: string, rest: string[]): void {
  let name = '';
  let workspace = '';
  try {
    const parsed = parseArguments(rest, argumentTable('seat', action));
    name = (action === 'cards' ? parsed.options.get('seat') : parsed.positional[0] ?? parsed.options.get('seat')) ?? '';
    workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
  } catch {
    return;
  }
  if (!name) return;
  assertNoSeatRename(workspace, name);
  const redirect = pastNameRefusal(path.join(workspace, '.claude'), name, REDIRECT_DONE[action] ?? 'changed');
  if (redirect !== null) refuse(redirect);
}

export async function runSeatVerb(
  argv: string[],
  emitResult: (value: PsJsonValue, humanText?: string) => void,
  onRefusal: (message: string) => never,
): Promise<number> {
  const action = argv[0] ?? '';
  const rest = argv.slice(1);
  try {
    // THE RENAME BARRIER AT EVERY VERB THAT ACTS AT A SEAT (kickoffs/s109 ruling 8), by either name, before anything else.
    if (Object.keys(REDIRECT_DONE).includes(action)) assertNoRenameAt(action, rest);
    switch (action) {
      case 'defaults': {
        const result = await seatDefaultsResult(rest);
        const human = 'rules' in result
          ? [result.rules?.length ? 'Default Books rules:' : 'No default Books rules.',
            ...(result.rules ?? []).map(rule => `${rule.id} (${'role' in rule ? rule.role : rule.department}): ${rule.books.join(', ')}${rule.keep ? ' [keep]' : ''}`),
            ...(result.seats ?? []).map(seat => `${seat.seat}: ${seat.missing.length ? 'missing ' + seat.missing.join(', ') : seat.declined.length ? 'no outstanding opens' : 'all defaults open'}${seat.declined.length ? '; declined ' + seat.declined.join(', ') : ''}${seat.grants_missing.length ? '; grants to check ' + seat.grants_missing.join(', ') : ''}`)].join('\n')
          : 'books' in result
            ? [...result.books.map(book => `${book.book}: ${book.outcome}${book.reason ? ': ' + book.reason : ''} (missing seats: ${book.missing_seat_ids.join(', ') || 'none'}; local copy: ${book.local_copy})`),
              ...(result.preflight ? ['Plan id: ' + result.plan_id] : [])].join('\n')
            : undefined;
        emitResult(result, rest.includes('--json') ? undefined : human);
        return 0;
      }
      case 'rename':
        emitResult(seatRenameResult(rest));
        return 0;
      case 'enter':
        emitResult(await seatEnter(rest));
        return 0;
      case 'retire':
        emitResult(seatRetire(rest));
        return 0;
      case 'release':
        emitResult(seatRelease(rest));
        return 0;
      case 'hold':
        return await seatHold(rest);
      case 'start': {
        const outcome = await seatStart(rest);
        if (outcome.result !== null) emitResult(outcome.result);
        return outcome.exitCode;
      }
      case 'status': {
        // JSON BY DEFAULT, as every caller reads it; `--text` is the same roster as lines for a person (S79 row 4).
        const value = seatStatus(rest);
        emitResult(value, rest.includes('--text') ? seatStatusText(value) : undefined);
        return 0;
      }
      case 'sessions': {
        const value = seatSessions(rest);
        const lines = value.sessions.map(({ harness, conversation_id, started_utc, transcript_path }) =>
          [ASSISTANT_LABEL[harness], conversation_id, started_utc, transcript_path ?? 'Transcript path unavailable'].join('  '));
        emitResult(value, rest.includes('--json') ? undefined :
          lines.length ? [`Launcher sessions for '${value.seat}'`, ...lines].join('\n') : `No launcher sessions recorded for '${value.seat}'.`);
        return 0;
      }
      case 'dirs': {
        // UNGATED (ruling 2): the seat's own launch setting, additive, reversible, and applied only from its next launch.
        const parsed = parseArguments(rest, argumentTable('seat', 'dirs'));
        const workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
        emitResult(seatDirsResult(workspace, parsed.positional[0] ?? '', { add: parsed.options.get('add'), remove: parsed.options.get('remove') }));
        return 0;
      }
      case 'settings': {
        // Pane visibility is instant; inbound and flag modes retain their existing gates.
        const split = rest.indexOf('--');
        const parsed = parseArguments(split < 0 ? rest : rest.slice(0, split), argumentTable('seat', 'settings'));
        const workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
        if (parsed.options.has('computer-use')) {
          if (['pane', 'inbound', 'assistant', 'flags', 'clear-flags', 'plan-id'].some(key => parsed.options.has(key)) || parsed.flags.has('preflight') || parsed.flags.has('reset-launch') || split >= 0)
            refuse('--computer-use is an instant setting; use it alone, without another settings mode, preflight or plan id. Nothing was changed.');
          emitResult((await import('./computeruse.ts')).writeComputerUseSetting(workspace, parsed.positional[0] ?? '', parsed.options.get('computer-use')!));
          return 0;
        }
        if (parsed.options.has('pane')) {
          if (['inbound', 'assistant', 'flags', 'clear-flags', 'plan-id'].some(key => parsed.options.has(key)) || parsed.flags.has('preflight') || parsed.flags.has('reset-launch') || split >= 0)
            refuse('--pane is an instant setting; use it alone, without another settings mode, preflight or plan id. Nothing was changed.');
          emitResult(writePaneSetting(workspace, parsed.positional[0] ?? '', parsed.options.get('pane')!));
          return 0;
        }
        emitResult(
          seatSettingsResult({
            workspace,
            seat: parsed.positional[0] ?? '',
            inbound: parsed.options.get('inbound'),
            assistant: parsed.options.get('assistant'), flags: parsed.options.get('flags'), clearFlags: parsed.options.get('clear-flags'),
            resetLaunch: parsed.flags.has('reset-launch'), args: split < 0 ? [] : rest.slice(split + 1),
            preflight: parsed.flags.has('preflight'),
            planId: parsed.options.get('plan-id') ?? '',
          }),
        );
        return 0;
      }
      case 'cards': {
        // UNGATED AND READ ONLY (kickoffs/s96 row 3, ruling 5): the directory, computed. Text for a person by default, opening
        // with the data-not-instructions line; `--json` for the document.
        const parsed = parseArguments(rest, argumentTable('seat', 'cards'));
        const workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
        const value = seatCardsResult({ workspace, seat: parsed.options.get('seat'), all: parsed.flags.has('all') });
        emitResult(value, parsed.flags.has('json') ? undefined : seatCardsText(value));
        return 0;
      }
      case 'describe': {
        // GATED (kickoffs/s96 row 2, ruling 4): a seat's department, role and card change only under the reader's yes.
        const parsed = parseArguments(rest, argumentTable('seat', 'describe'));
        const workspace = requireWorkspace({ explicit: parsed.options.get('workspace') });
        const described = seatDescribeResult({
          workspace,
          seat: parsed.positional[0] ?? '',
          request: {
            department: parsed.options.get('department'),
            role: parsed.options.get('role'),
            card: parsed.options.get('card'),
            nickname: parsed.options.get('nickname'),
            clearDepartment: parsed.flags.has('clear-department'),
            clearRole: parsed.flags.has('clear-role'),
            clearCard: parsed.flags.has('clear-card'),
            clearNickname: parsed.flags.has('clear-nickname'),
            from: parsed.options.get('from'),
          },
          preflight: parsed.flags.has('preflight'),
          planId: parsed.options.get('plan-id') ?? '',
        });
        if (described['operation'] === 'Describe a Library seat') {
          const entry = readSeatRegistry(path.join(workspace, '.claude')).find(row => row.seat === described['seat']);
          described['project'] = entry?.project ?? null;
          described['pane'] = readPaneSetting(path.join(workspace, '.claude'), String(described['seat'])) ?? 'default (on for Codex, off for Claude)';
          described['computer_use'] = fs.existsSync(path.join(deskStateDirectory(path.join(workspace, '.claude'), String(described['seat'])), 'computer-use.json')) ? (await import('./computeruse.ts')).readComputerUseSetting(path.join(workspace, '.claude'), String(described['seat'])) : 'off (default)';
        }
        emitResult(described);
        return 0;
      }
      default:
        onRefusal(`library seat has no action '${action}'. It has: cards, defaults, describe, dirs, enter, rename, retire, sessions, settings, start, status.`);
    }
  } catch (error) {
    let message = (error as Error).message;
    // A shared reader may supply the refusal; this command supplies the step back to its seat directory.
    if (/^There is no (?:live )?seat named /.test(message) && !/(?:deskpost|library) seat /.test(message)) {
      message += ' Run deskpost seat cards --all to list the seats.';
    } else if (/^seat status was given an empty seat name/.test(message)) {
      message += ' Run deskpost seat status [<name>].';
    } else if (action === 'start' && /does not exist yet, so it needs the Project it is for:/.test(message)) {
      message += ' Run deskpost seat start <name> --project <project-slug>.';
    }
    onRefusal(message);
  }
}
