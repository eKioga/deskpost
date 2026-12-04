/**
 * `library init`: make a folder a Library workspace, and tell this machine about it.
 *
 * The PowerShell original is `tools/Initialize-LibraryWorkspace.ps1`, and the four rules it spent
 * measurement on are carried here rather than re-decided:
 *
 *   THE SHAPE IS JUDGED BEFORE THE DIRECTORY IS CREATED. Creating first made a UNC path fail at
 *   mkdir with "the network path was not found" -- a true sentence about a machine, where the real
 *   fault is that a share can never be a workspace root on this design at all.
 *
 *   PREFLIGHT EVERY FILE BEFORE WRITING ANY OF THEM. The plan is built whole and refused whole. A
 *   run that rewrote CLAUDE.md and then found `.mcp.json` unmergeable would leave the reader half
 *   initialised with no record of which half.
 *
 *   ONE SECTION, BETWEEN MARKERS, AND MALFORMED IS A REFUSAL RATHER THAN A REPAIR. Every repair a
 *   managed section could attempt guesses at where the reader's own words stop, and guessing wrong
 *   silently deletes prose somebody wrote.
 *
 *   A MERGE NEVER REPLACES. A list merges by value, an object recurses, a leaf that disagrees is a
 *   conflict naming the key and both values; anything the tool does not name is not read and not
 *   written.
 */

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { psConvertToJson, psJsonString, type PsJsonValue } from './psjson.ts';
import { ensureDirectory, readTextIfPresent, writeAtomicText } from './fsx.ts';
import { createShelfBook } from './shelf.ts';
import { getShelfBook } from './shelfbook.ts';
import { enterBookLock, exitBookLock, isBookLockHeld, type BookLock } from './locks.ts';
import { completeBookMutation, enterBookMutation } from './mutation.ts';
import { getStoredBookManifest } from './manifeststore.ts';
import { ENTRY_NAME as SHELF_ENTRY_NAME, invokeShelfCatalogRender, shelfCatalogText } from './shelfcatalog.ts';
import { emptyMasterIndexText } from './notebook.ts';
import {
  markerField,
  markerPath,
  pathIsInsideWorkspace,
  readMarker,
  readRegistry,
  HOST_FLAVOR,
  registryPath,
  rootFormName,
  toWorkspaceRoot,
  withMarkerLock,
} from './workspace.ts';
import { codexHookShapeFaults, codexRegistrationProblems, HOOK_VERB_FOR_SCRIPT } from './hookregistry.ts';
import { COMMAND_NAME, entryInvocation, sourceKernelScript, isKernelBinary, programOfBinary, programRelation, powerShellScript, type Invocation } from './machine.ts';
import { codexTurnedOn, codexUserConfig, readCodexConfigTables, type CodexConfigTables } from './doctor.ts';
import { deskpostScripts } from './scriptnames.ts';
import { PROGRAM_ROOT_PROOF } from './programroot.ts';
import { localDate } from './localdate.ts';
import { SKILL_MANIFEST, skillPlans } from './skillcopy.ts';

const SECTION_BEGIN = '<!-- library:begin -->';
const SECTION_END = '<!-- library:end -->';
const INSTRUCTION_FILES = ['CLAUDE.md', 'AGENTS.md'];

/** The line `library init` stamps on a Codex binding it wrote. Ownership is read off the file. */
const CODEX_MANAGED_MARKER =
  '# Managed by `library init`. Re-run it after moving the program; edits here are replaced.';

/**
 * The hooks a Codex session needs, with the matcher token each is bound to in the template. Four
 * NAME THE READER (S38), and Codex offers it as `mcp__validated_book_reader__<tool>` -- a server's hyphens
 * spelled as underscores, measured S37 -- so each is handed that prefix, as `CodexBindings.ps1` does.
 */
const CODEX_READER_TOOL_PREFIX = 'mcp__' + 'validated-book-reader'.replace(/-/g, '_') + '__';
const CODEX_HOOK_TOKENS: { token: string; file: string; readerPrefix: boolean }[] = [
  { token: '__BASIC_MEMORY_GUARD_COMMAND__', file: 'Guard-BasicMemoryRead.ps1', readerPrefix: false },
  { token: '__SHELL_GUARD_COMMAND__', file: 'Guard-ShellShelfRead.ps1', readerPrefix: true },
  { token: '__PATCH_GUARD_COMMAND__', file: 'Guard-ShelfBookRead.ps1', readerPrefix: true },
  { token: '__DESK_CONTEXT_COMMAND__', file: 'Get-VirtualDeskContext.ps1', readerPrefix: true },
  { token: '__COMPACT_CLEAR_COMMAND__', file: 'Restore-CompactedGuidance.ps1', readerPrefix: false },
  { token: '__SEAT_START_COMMAND__', file: 'Get-SeatStartContext.ps1', readerPrefix: false },
  { token: '__SEARCH_HIT_COMMAND__', file: 'Add-SearchHitReminder.ps1', readerPrefix: true },
];

export interface InitOptions {
  workspacePath: string;
  mcpUrl?: string;
  collectionId?: string;
  writable?: boolean;
  registryRoot?: string;
  programRoot: string;
  /** The program root registrations name, when it is not yet the one the program is read from (planLibraryInit). */
  registerAs?: string;
}

interface FilePlan {
  path: string;
  name: string;
  action: string;
  content: string | null;
}

interface PlanResult {
  action: string;
  content: string | null;
  reason: string | null;
}

// --- the marker ---------------------------------------------------------------------------------

/**
 * The version the workspace was initialised by, read from the canonical package manifest rather
 * than kept as a second literal here. 'unknown' when the package is incomplete: a program whose
 * package is broken can still initialise a workspace and should say so in the marker.
 */
function programVersion(programRoot: string): string {
  const manifest = path.join(programRoot, '.codex-plugin', 'plugin.json');
  const text = readTextIfPresent(manifest);
  if (text === null) return 'unknown';
  try {
    const document = JSON.parse(text) as Record<string, unknown>;
    const version = 'version' in document ? String(document['version']) : '';
    return version.trim() ? version : 'unknown';
  } catch {
    return 'unknown';
  }
}

/**
 * The six fields init owns, and then EVERY OTHER FIELD THE MARKER ALREADY HAD, unchanged and in its order
 * (PLAN-basic-memory.md step 2): a Library's `connections` record, and whatever a later program writes there, is
 * not init's to drop. Until 1.1 the marker was rewritten from the six alone.
 *
 * THE BACKEND IS NO LONGER DERIVED FROM AN ENDPOINT (ADR-0050): it is kept as the workspace has it, and a new
 * Library's is `local`. A local Library's endpoint is a connection, recorded under `connections.basic_memory`.
 */
function newMarkerContent(
  fields: { id: string; programVersion: string; collectionId: string; backend: string; writable: boolean; created: string },
  existing: Record<string, unknown> | null,
  connection: Record<string, PsJsonValue> | null,
): Record<string, PsJsonValue> {
  const owned: Record<string, PsJsonValue> = {
    id: fields.id,
    program_version: fields.programVersion,
    collection_id: fields.collectionId,
    backend: fields.backend,
    writable: fields.writable,
    created: fields.created,
  };
  const marker: Record<string, PsJsonValue> = { ...owned };
  for (const [key, value] of Object.entries(existing ?? {})) {
    if (!(key in owned)) marker[key] = value as PsJsonValue;
  }
  if (connection !== null) {
    const connections = marker['connections'];
    const others = connections !== null && typeof connections === 'object' && !Array.isArray(connections) ? { ...(connections as Record<string, PsJsonValue>) } : {};
    const previous = others['basic_memory'];
    const kept = previous !== null && typeof previous === 'object' && !Array.isArray(previous) ? (previous as Record<string, PsJsonValue>) : {};
    // A URL given again keeps what set-up chose for it; a new URL starts a connection of its own.
    const sameServer = String(kept['url'] ?? '') === String(connection['url']);
    const collectionId = String(connection['collection_id'] ?? '') || (sameServer ? String(kept['collection_id'] ?? '') : '');
    others['basic_memory'] = {
      url: connection['url']!,
      collection_id: collectionId,
      collection_name: sameServer ? String(kept['collection_name'] ?? '') : '',
      storage: sameServer ? String(kept['storage'] ?? '') : '',
      // Kept only for the same server AND collection (kickoffs/s191 row 1): shared writes are opted into per collection.
      shared_writes: sameServer && collectionId === String(kept['collection_id'] ?? '') && kept['shared_writes'] === true,
    };
    marker['connections'] = others;
  }
  return marker;
}

/** The `o` round-trip format PowerShell stamps `created` with, to the same seven fractional digits. */
function roundTripNow(): string {
  const now = new Date();
  const pad = (value: number, width: number) => String(value).padStart(width, '0');
  const local =
    `${now.getFullYear()}-${pad(now.getMonth() + 1, 2)}-${pad(now.getDate(), 2)}T` +
    `${pad(now.getHours(), 2)}:${pad(now.getMinutes(), 2)}:${pad(now.getSeconds(), 2)}.` +
    `${pad(now.getMilliseconds(), 3)}0000`;
  const offsetMinutes = -now.getTimezoneOffset();
  const sign = offsetMinutes < 0 ? '-' : '+';
  const absolute = Math.abs(offsetMinutes);
  return `${local}${sign}${pad(Math.floor(absolute / 60), 2)}:${pad(absolute % 60, 2)}`;
}

function readDeploymentState(file: string): string {
  const text = readTextIfPresent(file);
  return text === null ? '' : text.trim();
}

// --- the managed section ------------------------------------------------------------------------

export function managedSectionPlan(filePath: string, body: string): PlanResult {
  const block = SECTION_BEGIN + '\n' + body.replace(/\s+$/, '') + '\n' + SECTION_END;

  if (!fs.existsSync(filePath)) {
    return { action: 'create', content: block + '\n', reason: null };
  }

  const text = readTextIfPresent(filePath) ?? '';
  const begins = countOccurrences(text, SECTION_BEGIN);
  const ends = countOccurrences(text, SECTION_END);

  if (begins === 0 && ends === 0) {
    const separator = text.endsWith('\n') ? '\n' : '\n\n';
    return { action: 'append', content: text + separator + block + '\n', reason: null };
  }

  if (begins !== 1 || ends !== 1) {
    return {
      action: 'refuse',
      content: null,
      reason:
        `${filePath} carries ${begins} '${SECTION_BEGIN}' marker(s) and ${ends} ` +
        `'${SECTION_END}' marker(s). A managed section needs exactly one of each, and which of ` +
        'these encloses the managed text cannot be established without guessing at where your own ' +
        'writing stops. Repair the markers by hand, or remove them and re-run.',
    };
  }

  const beginAt = text.indexOf(SECTION_BEGIN);
  const endAt = text.indexOf(SECTION_END);
  if (endAt < beginAt) {
    return {
      action: 'refuse',
      content: null,
      reason:
        `${filePath} has '${SECTION_END}' before '${SECTION_BEGIN}', so the managed section ` +
        'has no inside. Repair the markers by hand, or remove them and re-run.',
    };
  }

  const rebuilt = text.substring(0, beginAt) + block + text.substring(endAt + SECTION_END.length);
  if (rebuilt === text) return { action: 'unchanged', content: text, reason: null };
  return { action: 'replace', content: rebuilt, reason: null };
}

function countOccurrences(text: string, needle: string): number {
  let count = 0;
  let at = text.indexOf(needle);
  while (at !== -1) {
    count += 1;
    at = text.indexOf(needle, at + needle.length);
  }
  return count;
}

// --- the merge ----------------------------------------------------------------------------------

interface MergeResult {
  value: unknown;
  changed: boolean;
  conflicts: string[];
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Every leaf the tool wants to set is compared with what is there: absent means set it, equal means
 * leave it and report nothing changed, different means REFUSE naming the key, both values and the
 * remedy. Conflicts are COLLECTED rather than thrown on the first, so a reader with three of them
 * is told about three instead of finding them one run at a time.
 */
export function mergeLibraryJsonValue(existing: unknown, desired: unknown, keyPath: string): MergeResult {
  if (existing === null || existing === undefined) {
    return { value: desired, changed: true, conflicts: [] };
  }

  if (isPlainObject(desired)) {
    if (!isPlainObject(existing)) {
      return {
        value: existing,
        changed: false,
        conflicts: [`${keyPath} holds a value where the Library needs an object`],
      };
    }
    const merged: Record<string, unknown> = { ...existing };
    const conflicts: string[] = [];
    let changed = false;
    for (const key of Object.keys(desired)) {
      const child = mergeLibraryJsonValue(
        Object.prototype.hasOwnProperty.call(merged, key) ? merged[key] : null,
        desired[key],
        `${keyPath}.${key}`,
      );
      conflicts.push(...child.conflicts);
      if (child.changed) {
        merged[key] = child.value;
        changed = true;
      }
    }
    return { value: merged, changed, conflicts };
  }

  if (Array.isArray(desired)) {
    if (!Array.isArray(existing)) {
      return {
        value: existing,
        changed: false,
        conflicts: [`${keyPath} holds a value where the Library needs a list`],
      };
    }
    // A list is merged by VALUE and never replaced: the permission allowlist is a set, and a
    // reader's own entries are theirs.
    const merged = [...existing];
    let changed = false;
    for (const item of desired) {
      if (merged.some((present) => present === item)) continue;
      merged.push(item);
      changed = true;
    }
    return { value: merged, changed, conflicts: [] };
  }

  if (existing === desired) return { value: existing, changed: false, conflicts: [] };
  return {
    value: existing,
    changed: false,
    conflicts: [`${keyPath} is '${String(existing)}' where the Library needs '${String(desired)}'`],
  };
}

function readJsonFileOrRefusal(
  filePath: string,
): { ok: true; value: unknown } | { ok: false; reason: string } {
  const text = readTextIfPresent(filePath);
  if (text === null || !text.trim()) return { ok: true, value: null };
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return {
      ok: false,
      reason: `${filePath} is not readable JSON, so the Library's entries cannot be merged into it without replacing what is there.`,
    };
  }
}

function jsonMergePlan(filePath: string, desired: Record<string, unknown>, releaseOwned?: (existing: unknown) => unknown): PlanResult {
  const read = readJsonFileOrRefusal(filePath);
  if (!read.ok) return { action: 'refuse', content: null, reason: read.reason };

  const result = mergeLibraryJsonValue(releaseOwned ? releaseOwned(read.value) : read.value, desired, path.basename(filePath));
  if (result.conflicts.length) {
    return {
      action: 'refuse',
      content: null,
      reason:
        `${filePath} cannot be merged: ${result.conflicts.join('; ')}` +
        '. Reconcile those entries by hand and re-run; nothing has been written.',
    };
  }
  if (!result.changed) return { action: 'unchanged', content: null, reason: null };
  return { action: 'merge', content: psConvertToJson(result.value as PsJsonValue) + '\n', reason: null };
}

// --- what the workspace is given ------------------------------------------------------------------

/**
 * The permission entries a workspace needs so the reader's tools do not raise a prompt on every
 * read, DERIVED FROM THE PROGRAM'S OWN SETTINGS and never spelled out here: a tool added to the
 * reader reaches a newly initialised workspace by the same edit that makes the gate pass.
 *
 * An empty result is not an error -- a packaged install supplies the server through the plugin
 * under a harness-composed prefix, and there is nothing here to copy.
 */
export function desiredPermissionAllowlist(programRoot: string): string[] {
  const text = readTextIfPresent(path.join(programRoot, '.claude', 'settings.json'));
  if (text === null) return [];
  let document: unknown;
  try {
    document = JSON.parse(text);
  } catch {
    return [];
  }
  if (!isPlainObject(document) || !isPlainObject(document['permissions'])) return [];
  const allow = (document['permissions'] as Record<string, unknown>)['allow'];
  if (!Array.isArray(allow)) return [];
  return allow
    .map((entry) => String(entry))
    .filter((entry) => entry.startsWith('mcp__validated-book-reader__'))
    .sort();
}

// --- on macOS and Linux: the binary (S42) --------------------------------------------------------------

/**
 * A POSIX HOST HAS NO POWERSHELL, so every registration below names the compiled kernel instead (S42, the
 * reader's ruling). Measured in a clean Ubuntu 24.04 distro before it was written: `init` registered ten
 * `powershell.exe` Claude hooks, a `powershell.exe` reader and four `powershell.exe` Codex hooks, none of
 * which could start -- and a Claude hook that cannot start does not block, so the workspace was unguarded.
 * No PowerShell oracle runs there; kernel self-test section 21 is this branch's judge.
 */
const POSIX_BINDINGS = HOST_FLAVOR === 'posix';

/** `<program>/bin/library`, forward-slashed as every path init writes. */
function kernelBinary(programRoot: string): string {
  return path.join(programRoot, 'bin', 'library').replace(/\\/g, '/').replace(/\/+/g, '/');
}

/**
 * The program a validated reader entry runs from: its kernel binary's or `cli.ts`'s, or the folder holding an earlier
 * release's adapter (doctor's script parser, so a fully qualified or `pwsh` launch counts). Null for any other entry.
 */
function readerProgramRoot(entry: unknown): string | null {
  const reader = entryInvocation(entry);
  if (reader === null) return null;
  if (isKernelBinary(reader.program) && reader.args[0] === 'mcp') return programOfBinary(reader.program);
  const source = reader.args[1] === 'mcp' ? sourceKernelScript(reader) : null;
  if (source !== null) return programOfBinary(source);
  const script = powerShellScript(reader)?.replace(/\\/g, '/') ?? '';
  const folder = /^(.+)\/\.claude\/adapters\/validated-bookreader\.ps1$/i.exec(script)?.[1];
  return folder !== undefined && path.isAbsolute(script) ? folder : null;
}

/**
 * Whether a reader is this workspace's own adapter as the PowerShell initializer registered it (s228-r2 row 1): by its
 * absolute path in this workspace, or by `.claude/adapters/Validated-BookReader.ps1` relative to the workspace,
 * with an optional leading `./`, either separator and any case.
 */
function isWorkspaceAdapter(entry: unknown, workspace: string): boolean {
  const reader = entryInvocation(entry);
  const script = (reader === null ? null : powerShellScript(reader))?.replace(/\\/g, '/') ?? '';
  if (/^(?:\.\/)?\.claude\/adapters\/validated-bookreader\.ps1$/i.test(script)) return true;
  const folder = /^(.+)\/\.claude\/adapters\/validated-bookreader\.ps1$/i.exec(script)?.[1];
  return folder !== undefined && path.isAbsolute(folder) && programRelation(folder, workspace) === 'same';
}

/** Whether a reader belongs to the program being rendered (that program, or this install's own `versions/<v>`) or is this workspace's own adapter. */
function isOwnReader(entry: unknown, render: string, workspace: string): boolean {
  if (isWorkspaceAdapter(entry, workspace)) return true;
  const root = readerProgramRoot(entry);
  return root !== null && programRelation(root, render) !== 'other';
}

/**
 * Take out this program's own reader, kernel or earlier adapter, before merging, so its arguments are replaced whole.
 * The caller has judged that it is this program's (`isOwnReader`).
 */
function withoutLibraryAdapterEntry(existing: unknown, owned: boolean): unknown {
  if (!owned || !isPlainObject(existing) || !isPlainObject(existing['mcpServers'])) return existing;
  const servers = existing['mcpServers'] as Record<string, unknown>;
  const rest: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(servers)) if (name !== 'validated-book-reader') rest[name] = value;
  return { ...existing, mcpServers: rest };
}

/**
 * THE KERNEL AS A POSIX HOOK RUNS IT (kickoffs/s153 row 3): `"<program>/bin/library"` from a release, and from a source
 * checkout, which has no `bin/library`, the Node that runs this init and the kernel's front door, as the Codex checkpoint
 * hook already is. Until s153 a source init on Linux registered a binary that was not there, so every hook failed open
 * and doctor's guards-registered named each one. Windows uses the same source invocation in exec form.
 * The validated reader is started by the same rule (kickoffs/s154 row 1), as the program and the arguments before
 * `mcp serve`: until s154 a source init on Linux registered the reader as the missing `bin/library`.
 */
function posixKernelInvocation(programRoot: string): { command: string; args: string[] } {
  const binary = kernelBinary(programRoot);
  const source = path.join(programRoot, 'kernel', 'src', 'cli.ts');
  if (fs.existsSync(binary) || (!POSIX_BINDINGS && fs.existsSync(`${binary}.exe`)) || !fs.existsSync(source)) return { command: binary, args: [] };
  return { command: POSIX_BINDINGS ? process.execPath.replace(/\\/g, '/') : 'node', args: [source.replace(/\\/g, '/')] };
}

function posixKernelCommand(programRoot: string): string {
  const { command, args } = posixKernelInvocation(programRoot);
  return [command, ...args].map((part) => `"${part}"`).join(' ');
}

/** The reader uses the same binary or source invocation as the hooks. */
function kernelReaderInvocation(programRoot: string): { command: string; args: string[] } {
  return posixKernelInvocation(programRoot);
}

function binaryHookCommand(programRoot: string, verb: string, readerToolPrefix: string): string {
  const command = `${posixKernelCommand(programRoot)} hook ${verb}`;
  return readerToolPrefix ? `${command} --reader-tool-prefix ${readerToolPrefix}` : command;
}

/**
 * A Claude registration of a ported hook. On POSIX the quoted shell form, which `sh` runs. On Windows EXEC FORM,
 * `bin/library.exe` with the verb as `args`, spawned without a shell: with no Git Bash Claude Code runs a shell-form
 * hook through PowerShell, where a quoted path is a string and runs nothing (S46, measured in Windows Sandbox with
 * claude 2.1.282; the plugin's Windows render, tools/PluginPackage.ps1, for the same reason).
 */
function claudeKernelHook(programRoot: string, verb: string): Record<string, unknown> {
  if (POSIX_BINDINGS) return { type: 'command', command: binaryHookCommand(programRoot, verb, '') };
  const reader = posixKernelInvocation(programRoot);
  const command = reader.args.length ? reader.command : `${reader.command}.exe`;
  return { type: 'command', command, args: [...reader.args, 'hook', verb] };
}

/**
 * The program's own registrations, each hook the kernel has ported re-spelled as its verb (the compaction clear, the
 * search-hit reminder and seat start since S82, when the playbook hook was retired: ADR-0064, so every hook the program
 * registers has a verb). An entry with no verb is left out on every platform.
 * Matchers, timeouts, messages and failure policies are kept.
 */
function kernelHookRegistration(hooks: unknown, programRoot: string): Record<string, unknown> | null {
  if (!isPlainObject(hooks)) return null;
  const out: Record<string, unknown> = {};
  for (const eventName of Object.keys(hooks)) {
    const blocks = hooks[eventName];
    const kept: Record<string, unknown>[] = [];
    for (const block of Array.isArray(blocks) ? blocks : [blocks]) {
      if (!isPlainObject(block) || !Array.isArray(block['hooks'])) continue;
      const entries: Record<string, unknown>[] = [];
      for (const entry of block['hooks']) {
        const text = hookEntryText(entry).toLowerCase();
        // By its kernel verb, as the program's own settings name every hook (s228 row 3), or by an earlier script name.
        const script = Object.keys(HOOK_VERB_FOR_SCRIPT).find((name) => new RegExp(`(?:^|\\s)hook\\s+${HOOK_VERB_FOR_SCRIPT[name]}(?:\\s|$)`).test(text) ||
          name !== 'checkpoint' && text.includes(name.toLowerCase()));
        if (!isPlainObject(entry)) continue;
        if (!script) continue;
        const rewritten: Record<string, unknown> = claudeKernelHook(programRoot, HOOK_VERB_FOR_SCRIPT[script]!);
        // onFailure carries a guard's fail-closed policy (kickoffs/s238-r2 row 5): a guard that cannot start blocks its call.
        for (const key of ['timeout', 'statusMessage', 'onFailure']) if (key in entry) rewritten[key] = entry[key];
        entries.push(rewritten);
      }
      if (!entries.length) continue;
      const rebuilt: Record<string, unknown> = {};
      if ('matcher' in block) rebuilt['matcher'] = block['matcher'];
      rebuilt['hooks'] = entries;
      kept.push(rebuilt);
    }
    if (kept.length) out[eventName] = kept;
  }
  return Object.keys(out).length ? out : null;
}

function desiredMcpServers(programRoot: string, stateDirectory?: string): Record<string, unknown> {
  const serve = ['mcp', 'serve'];
  if (stateDirectory && stateDirectory.trim()) serve.push('--state-directory', stateDirectory);
  const reader = kernelReaderInvocation(programRoot);
  return { mcpServers: { 'validated-book-reader': { command: reader.command, args: [...reader.args, ...serve] } } };
}

/**
 * The program's own hook registrations with `${CLAUDE_PROJECT_DIR}` resolved to the program root,
 * so they can be read from a session whose project directory is the WORKSPACE and not the program.
 * Forward slashes on purpose: the program's own settings spell the rest of the path that way.
 */
function toProgramRootedValue(value: unknown, programRoot: string): unknown {
  const rooted = programRoot.replace(/\\/g, '/').replace(/\/+$/, '');
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') return value.split('${CLAUDE_PROJECT_DIR}').join(rooted);
  if (Array.isArray(value)) return value.map((item) => toProgramRootedValue(item, programRoot));
  if (isPlainObject(value)) {
    const map: Record<string, unknown> = {};
    for (const key of Object.keys(value)) map[key] = toProgramRootedValue(value[key], programRoot);
    return map;
  }
  return value;
}

export function desiredHookRegistration(programRoot: string, render: string = programRoot): unknown {
  const text = readTextIfPresent(path.join(programRoot, '.claude', 'settings.json'));
  if (text === null) return null;
  let document: unknown;
  try {
    document = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isPlainObject(document) || !('hooks' in document) || document['hooks'] === null) return null;
  return kernelHookRegistration(document['hooks'], render);
}

/**
 * Who wrote the hook block that is already there: `absent`, `library` or `foreign`, with the entries
 * that make it foreign named so the refusal can name them too.
 */
function hookOwnership(existingHooks: unknown, hookDirectory: string): { kind: string; foreign: string[] } {
  if (existingHooks === null || existingHooks === undefined) return { kind: 'absent', foreign: [] };
  const foreign: string[] = [];
  let entries = 0;
  if (!isPlainObject(existingHooks)) return { kind: 'absent', foreign: [] };
  for (const eventName of Object.keys(existingHooks)) {
    const blocks = existingHooks[eventName];
    for (const block of Array.isArray(blocks) ? blocks : [blocks]) {
      if (!isPlainObject(block) || !Array.isArray(block['hooks'])) continue;
      for (const entry of block['hooks']) {
        if (!entry) continue;
        entries += 1;
        if (!isLibraryHookEntry(entry, hookDirectory)) foreign.push(`${eventName}: ${hookEntryText(entry).replace(/\\/g, '/')}`);
      }
    }
  }
  if (!entries) return { kind: 'absent', foreign: [] };
  if (foreign.length) return { kind: 'foreign', foreign };
  return { kind: 'library', foreign: [] };
}

/** Every verb `deskpost hook` runs that init registers: the ported scripts' and Codex's computer-use guard. */
const KERNEL_HOOK_VERBS = new Set([...Object.values(HOOK_VERB_FOR_SCRIPT), 'computer-use']);
/** The scripts an earlier release registered, lowercased: doctor's fixed set, so init and doctor name the same ones (s228-r2 row 2). */
const DESKPOST_HOOK_SCRIPTS = deskpostScripts();

/**
 * The program root a recognised Deskpost hook runs from, or null for anything else (s228 row 1): a kernel binary or
 * `cli.ts` running `hook <verb>` with a verb init registers, or PowerShell running one of Deskpost's own script names
 * from `<program>/.claude/hooks`. A reader's own script, even under a Deskpost folder, is not recognised.
 */
function invokedProgramRoot(invocation: Invocation): string | null {
  const verbAt = (at: number) => invocation.args[at]?.toLowerCase() === 'hook' && KERNEL_HOOK_VERBS.has(invocation.args[at + 1]?.toLowerCase() ?? '');
  if (isKernelBinary(invocation.program)) return verbAt(0) ? programOfBinary(invocation.program) : null;
  const source = sourceKernelScript(invocation);
  if (source !== null) return verbAt(1) ? programOfBinary(source) : null;
  const script = /^(.+)\/\.claude\/hooks\/([^/]+)$/i.exec(powerShellScript(invocation)?.replace(/\\/g, '/') ?? '');
  return script !== null && DESKPOST_HOOK_SCRIPTS.has(script[2]!.toLowerCase()) ? script[1]! : null;
}

/**
 * Whether one hook entry is the Library's: a recognised Deskpost hook whose program is this one or (U4 item 2) this
 * install's own `versions/<v>` folder, which an upgrade leaves behind and init migrates. Exact, never a substring of the
 * path (s228 row 1). Codex's `commandWindows` is read as its own view, so an entry bound only on Windows is judged too,
 * and an entry with both is ours only when both are (s228-r2 row 2): one foreign view keeps the whole entry the reader's.
 */
function isLibraryHookEntry(entry: unknown, programRoot: string): boolean {
  const windows = isPlainObject(entry) && typeof entry['commandWindows'] === 'string' && entry['commandWindows'].trim() ? { command: entry['commandWindows'] } : null;
  const views = [isPlainObject(entry) && typeof entry['command'] === 'string' && entry['command'].trim() ? entry : null, windows].filter((view) => view !== null);
  return views.length > 0 && views.every((view) => {
    const invocation = entryInvocation(view);
    const root = invocation === null ? null : invokedProgramRoot(invocation);
    return root !== null && programRelation(root, programRoot) !== 'other';
  });
}

/**
 * A hook block with the Library's entries taken out, keeping every other entry with its block's matcher; null when none
 * is left. A block or an event that lost no entry is kept exactly as it was, an empty `Stop: []` included.
 */
function withoutLibraryHookEntries(hooks: Record<string, unknown>, programRoot: string): { hooks: Record<string, unknown> | null; removed: number } {
  let removed = 0;
  const out: Record<string, unknown> = {};
  for (const [eventName, blocks] of Object.entries(hooks)) {
    const kept: unknown[] = [];
    let lost = 0;
    for (const block of Array.isArray(blocks) ? blocks : [blocks]) {
      if (!isPlainObject(block) || !Array.isArray(block['hooks'])) { kept.push(block); continue; }
      const entries = (block['hooks'] as unknown[]).filter((entry) => !(entry && isLibraryHookEntry(entry, programRoot)));
      lost += (block['hooks'] as unknown[]).length - entries.length;
      if (entries.length === (block['hooks'] as unknown[]).length) kept.push(block);
      else if (entries.length) kept.push({ ...block, hooks: entries });
    }
    removed += lost;
    if (!lost) out[eventName] = blocks;
    else if (kept.length) out[eventName] = kept;
  }
  return { hooks: Object.keys(out).length ? out : null, removed };
}

/** A hook entry's path arrives through `command` in one layout and through `args` in the other, and Codex's `commandWindows`. */
function hookEntryText(entry: unknown): string {
  if (!isPlainObject(entry)) return String(entry);
  const parts: string[] = [];
  if (typeof entry['command'] === 'string') parts.push(entry['command']);
  if (Array.isArray(entry['args'])) parts.push(...entry['args'].map((item) => String(item)));
  if (typeof entry['commandWindows'] === 'string') parts.push(entry['commandWindows']);
  return parts.join(' ');
}

/**
 * ONE PLAN FOR ONE FILE, and the caller decides which facts belong in which file. The allowlist is
 * portable text and belongs in the tracked `.claude/settings.json`; the hook block is ABSOLUTE
 * PATHS INTO THIS PROGRAM, which is a machine-local value, and belongs in `settings.local.json`.
 */
export function workspaceSettingsPlan(options: {
  filePath: string;
  desiredAllow?: string[];
  desiredHooks?: unknown;
  hookDirectory: string;
  removeOwnedHooks?: boolean;
}): PlanResult {
  const allow = options.desiredAllow ?? [];
  const read = readJsonFileOrRefusal(options.filePath);
  if (!read.ok) return { action: 'refuse', content: null, reason: read.reason };

  let value: unknown = read.value;
  let changed = false;

  if (allow.length) {
    const merged = mergeLibraryJsonValue(
      read.value,
      { permissions: { allow } },
      path.basename(options.filePath),
    );
    if (merged.conflicts.length) {
      return {
        action: 'refuse',
        content: null,
        reason:
          `${options.filePath} cannot be merged: ${merged.conflicts.join('; ')}` +
          '. Reconcile those entries by hand and re-run; nothing has been written.',
      };
    }
    value = merged.value;
    if (merged.changed) changed = true;
  }

  const map: Record<string, unknown> = isPlainObject(value) ? { ...value } : {};

  // THE MIGRATION HALF, AND WITHOUT IT THE MOVE IS NOT A MOVE. A block `library init` wrote into
  // the tracked file before the amendment LEAVES; a block the reader wrote is theirs and stays.
  // A block mixing an old Deskpost guard with the reader's own hook loses only the Deskpost entries (U4 item 2).
  if (options.removeOwnedHooks && isPlainObject(map['hooks'])) {
    const left = withoutLibraryHookEntries(map['hooks'] as Record<string, unknown>, options.hookDirectory);
    if (left.removed) {
      if (left.hooks === null) delete map['hooks'];
      else map['hooks'] = left.hooks;
      changed = true;
    }
  }

  if (options.desiredHooks !== null && options.desiredHooks !== undefined) {
    const existingHooks = 'hooks' in map ? map['hooks'] : null;
    const ownership = hookOwnership(existingHooks, options.hookDirectory);
    if (ownership.kind === 'foreign') {
      return {
        action: 'refuse',
        content: null,
        reason:
          `${options.filePath} already registers hooks the Library did not write (` +
          `${ownership.foreign.join('; ')}), so its hook block cannot be replaced ` +
          'without discarding them. Move those entries to .claude/settings.json, or ' +
          'remove them, and re-run; nothing has been written.',
      };
    }
    // Compared through ONE serializer, so a block this tool wrote on a previous run reads as
    // unchanged rather than being rewritten byte-identically on every init.
    const desiredText = psConvertToJson(options.desiredHooks as PsJsonValue);
    const existingText =
      existingHooks === null || existingHooks === undefined
        ? ''
        : psConvertToJson(existingHooks as PsJsonValue);
    if (desiredText !== existingText) {
      map['hooks'] = options.desiredHooks;
      changed = true;
    }
  }

  if (!changed) return { action: 'unchanged', content: null, reason: null };
  return { action: 'merge', content: psConvertToJson(map as PsJsonValue) + '\n', reason: null };
}

// --- the same guards, in the other harness --------------------------------------------------------

function expandCodexToken(text: string, token: string, replacement: string, expected: number): string {
  const count = countOccurrences(text, token);
  if (count !== expected) {
    throw new Error(`Template token '${token}' must appear exactly ${expected} time(s); found ${count}.`);
  }
  return text.split(token).join(replacement);
}

/** PowerShell about_Quoting_Rules: ASCII and smart single quotation marks must all be doubled. */
export function powerShellLiteral(text: string): string {
  return `'${text.replace(/['\u2018\u2019\u201a\u201b]/g, quote => quote + quote)}'`;
}

export function newCodexHooksDocument(templatePath: string, hookDirectory: string, programRoot?: string, resources: string | undefined = programRoot, checkout = false): string {
  if (!fs.existsSync(templatePath)) throw new Error(`Required Codex template is missing: ${templatePath}`);
  let text = fs.readFileSync(templatePath, 'utf8').replace(/^\uFEFF/, '');
  const root = programRoot ?? path.resolve(hookDirectory, '../..');
  const source = path.join(root, 'kernel', 'src', 'cli.ts').replace(/\\/g, '/');
  const shellLiteral = (value: string) => "'" + value.replaceAll("'", "'\"'\"'") + "'";
  const checkoutPath = path.resolve(root).replace(/\\/g, '/');
  const checkoutCommand = (field: string, verb: string, prefix = '') => {
    const windows = field === 'commandWindows';
    const quote = windows ? powerShellLiteral : shellLiteral;
    return (windows ? "& 'node' " : 'node ') + quote(source) + ' hook ' + verb
      + (prefix ? ' --reader-tool-prefix ' + prefix : '')
      + (verb === 'search-hit' ? '' : ' --workspace ' + quote(checkoutPath));
  };
  const expandCheckoutHook = (token: string, verb: string, prefix: string, count: number) => {
    for (const field of ['command', 'commandWindows']) {
      const pattern = new RegExp('("' + field + '"\\s*:\\s*)"' + token + '"', 'g');
      const found = [...text.matchAll(pattern)].length;
      if (found !== count) throw new Error('Expected ' + count + ' ' + field + ' entries for ' + token + ', found ' + found);
      text = text.replace(pattern, (_match, key: string) => key + psJsonString(checkoutCommand(field, verb, prefix)));
    }
  };
  for (const entry of CODEX_HOOK_TOKENS) {
    const prefix = entry.readerPrefix ? CODEX_READER_TOOL_PREFIX : '';
    // On Windows Codex runs a hook through `powershell.exe -Command`, where a line opening with a quoted path is a
    // string expression and runs nothing, so a release's command carries `& ` (measured on codex-cli 0.153.4, S46;
    // ConvertTo-WindowsCodexHooks in tools/PluginPackage.ps1 renders the plugin's the same way).
    // A SINGLE-QUOTED LITERAL, NOT `& "<path>"` (PLAN-install-onboarding.md #11): inside double quotes PowerShell
    // expands `$`, so a program under `D:\$work` ran a path that does not exist. In single quotes nothing expands, and
    // a `'` (`C:\Users\O'Neil`) is written doubled. 1.0's double-quoted render is still recognised as Deskpost's.
    if (checkout) {
      expandCheckoutHook(entry.token, HOOK_VERB_FOR_SCRIPT[entry.file]!, prefix, entry.token === '__COMPACT_CLEAR_COMMAND__' ? 2 : 1);
      continue;
    }
    const reader = posixKernelInvocation(root);
    const command = POSIX_BINDINGS
      ? binaryHookCommand(root, HOOK_VERB_FOR_SCRIPT[entry.file]!, prefix)
      : `& ${[reader.command, ...reader.args].map(powerShellLiteral).join(' ')} hook ${HOOK_VERB_FOR_SCRIPT[entry.file]!}` + (prefix ? ` --reader-tool-prefix ${prefix}` : '');
    // Twice: `command` and `commandWindows` carry the same invocation, and a template that lost one
    // of them would leave Codex reading the other on one platform only.
    text = expandCodexToken(text, '"' + entry.token + '"', psJsonString(command), entry.token === '__COMPACT_CLEAR_COMMAND__' ? 4 : 2);
  }
  // Both harnesses register checkpoint hooks. Source init uses the kernel's Node front door;
  // compiled installs use the same binary as the other kernel hooks, never a script hook.
  const checkpointRoot = root;
  const compiled = fs.existsSync(kernelBinary(resources ?? checkpointRoot) + (POSIX_BINDINGS ? '' : '.exe'));
  // A POSIX host always "registers hooks", so a source checkout there, which has no binary, runs the Node that ran
  // this init (kickoffs/s153 row 3); Windows and a release keep the lines below as they were.
  const posixSource = POSIX_BINDINGS && !fs.existsSync(kernelBinary(checkpointRoot)) && fs.existsSync(source);
  const checkpointPosix = checkout ? checkoutCommand('command', 'checkpoint') : posixSource ? `${shellLiteral(process.execPath)} ${shellLiteral(source)} hook checkpoint`
    : compiled ? `${shellLiteral(kernelBinary(checkpointRoot))} hook checkpoint`
    : `node ${shellLiteral(source)} hook checkpoint`;
  const checkpointWindows = checkout ? checkoutCommand('commandWindows', 'checkpoint') : compiled ? `& ${powerShellLiteral(kernelBinary(checkpointRoot))} hook checkpoint`
    : `& 'node' ${powerShellLiteral(source)} hook checkpoint`;
  text = text.replaceAll('"__CHECKPOINT_COMMAND__"', () => psJsonString(checkpointPosix))
    .replaceAll('"__CHECKPOINT_WINDOWS_COMMAND__"', () => psJsonString(checkpointWindows));
  text = text.replace(/"(command|commandWindows)"(\s*:\s*)"__COMPUTER_USE_GUARD_COMMAND__"/g,
    (_match, key: string, separator: string) => '"' + key + '"' + separator +
      psJsonString(checkout ? checkoutCommand(key, 'computer-use')
        : (key === 'commandWindows' ? checkpointWindows : checkpointPosix).replace(/ hook checkpoint$/, ' hook computer-use')));
  if (/__[A-Z0-9_]+__/.test(text)) throw new Error('The rendered Codex hooks still contain a template token.');
  let document: unknown;
  try {
    document = JSON.parse(text);
  } catch (error) {
    throw new Error(
      `The rendered Codex hooks are not valid JSON, so they were not written: ${(error as Error).message}`,
    );
  }
  if (checkout) {
    const faults = [...codexHookShapeFaults(document, templatePath), ...codexRegistrationProblems(document)];
    if (faults.length) throw new Error(faults.join('; '));
  }
  return text;
}

function codexTomlString(value: string): string {
  return '"' + value.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
}

function codexTomlArray(values: string[]): string {
  return '[' + values.map(codexTomlString).join(', ') + ']';
}

/**
 * WHAT A LIBRARY'S CODEX CONFIG ADDS BELOW THE TEMPLATE (kickoffs/s114-r2 rulings 2-3; PLAN-codex-guards.md option A).
 * Codex merges `$CODEX_HOME/config.toml` underneath the workspace file, so every server and plugin the reader turned on
 * there would be live in a Library session: each is turned off here by name, except the validated reader. Only names
 * the user config defines are written, because a table for a server defined nowhere else stops Codex loading any
 * config (measured, "invalid transport"). On Windows an empty exclusion list preserves the inherited `Path`.
 */
export interface CodexWorkspaceGuards {
  win32: boolean;
  userConfig: { path: string; state: 'absent' | 'unreadable' | 'read'; tables: CodexConfigTables | null };
  date: string;
}

/** The comments that open and close the derived section, so a later init knows its own tables (withoutDerivedTurnOffs). */
const CODEX_TURNED_OFF_BEGIN = '# Turned off in this Library:';
const CODEX_TURNED_OFF_END = '# End of what `deskpost init` turned off.';

function codexWorkspaceGuardsText(guards: CodexWorkspaceGuards): string {
  let text = '';
  if (guards.win32) {
    text +=
      '\n# Windows only: Codex 0.162.1 keeps one working Path. Excluding Path removes it entirely.\n' +
      '# An empty exclusion list replaces the earlier managed exclusion without fixing machine paths here.\n' +
      '[shell_environment_policy]\nexclude = []\n';
  }
  return text + codexTurnOffBlock(guards.userConfig.tables, { exclude: [], rerun: `${COMMAND_NAME} init`, userPath: guards.userConfig.path, date: guards.date });
}

/** Derived turn-offs only; checkout helpers exclude the servers their own template already declares. */
export function codexTurnOffBlock(tables: CodexConfigTables | null, options: { exclude: readonly string[]; rerun: string; userPath: string; date: string }): string {
  if (tables === null) return '';
  const on = codexTurnedOn(tables);
  const servers = on.servers.filter(entry => !options.exclude.includes(entry.name));
  if (!servers.length && !on.plugins.length) return '';
  let text =
    `\n${CODEX_TURNED_OFF_BEGIN} every MCP server and plugin ${options.userPath.replace(/\\/g, '/')} turns on, except the\n` +
    `# ${options.exclude.length ? 'template servers' : 'validated reader'}. Derived by \`${options.rerun}\` on ${options.date}; run it again after adding one.\n`;
  const headers = [...servers.map(entry => `[mcp_servers.${entry.key}]`), ...on.plugins.map(entry => `[plugins.${entry.key}]`)];
  text += headers.map(header => `${header}\nenabled = false\n`).join('\n');
  return text + CODEX_TURNED_OFF_END + '\n';
}

/** The guards a real init renders: this host's platform, the reader's Codex user config, today's local date. */
function hostCodexWorkspaceGuards(): CodexWorkspaceGuards {
  return { win32: HOST_FLAVOR === 'win32', userConfig: codexUserConfig(), date: localDate() };
}

export function newCodexWorkspaceConfigDocument(
  templatePath: string,
  adapterPath: string,
  stateDirectory?: string,
  programRoot?: string,
  kernelReader: boolean = true,
  adapterReadPath: string = adapterPath,
  guards: CodexWorkspaceGuards = hostCodexWorkspaceGuards(),
  checkout?: { mcpUrl: string; basicMemory: boolean },
): string {
  if (!fs.existsSync(templatePath)) throw new Error(`Required Codex template is missing: ${templatePath}`);
  // The guards go below the template, beside the reader's expansion and never by a token, so the PowerShell oracle's
  // render of the same template is unchanged (kickoffs/s114-r2 ruling 2).
  const guarded = (text: string): string => {
    const extra = codexWorkspaceGuardsText(guards);
    return extra ? text.replace(/\s*$/, '\n') + extra : text;
  };
  const root = programRoot ?? path.resolve(path.dirname(templatePath), '..');
  const serve = ['mcp', 'serve'];
  if (stateDirectory && stateDirectory.trim()) serve.push('--state-directory', stateDirectory.replace(/\\/g, '/'));
  const reader = checkout
    ? { command: 'node', args: [path.join(root, 'kernel/src/cli.ts').replace(/\\/g, '/')] }
    : kernelReaderInvocation(root);
  let text = fs.readFileSync(templatePath, 'utf8').replace(/^\uFEFF/, '');
  // The template still carries the old command until its separate retirement unit.
  const commandToken = checkout ? 'command = "__VALIDATED_READER_COMMAND__"' : 'command = "powershell.exe"';
  text = expandCodexToken(text, commandToken, 'command = ' + codexTomlString(reader.command), 1);
  text = expandCodexToken(text, '"__VALIDATED_READER_ARGS__"', codexTomlArray([...reader.args, ...serve]), 1);
  if (checkout) {
    text = expandCodexToken(text, '"__BASIC_MEMORY_URL__"', codexTomlString(checkout.mcpUrl), 1);
    for (const name of ['ENABLED', 'REQUIRED']) {
      text = expandCodexToken(text, '"__BASIC_MEMORY_' + name + '__"', String(checkout.basicMemory), 1);
    }
  }
  if (/__[A-Z0-9_]+__/.test(text)) throw new Error('The rendered Codex config still contains a template token.');
  return checkout ? text : guarded(CODEX_MANAGED_MARKER + '\n' + text);
}

export function newCodexCheckoutConfigDocument(root: string, mcpUrl: string, basicMemory: boolean): string {
  const template = path.join(root, '.codex/config.template.toml');
  const user = codexUserConfig();
  if (user.state === 'unreadable') throw new Error('Cannot read the user Codex config: ' + user.path);
  const date = localDate();
  const rendered = newCodexWorkspaceConfigDocument(template, '', path.join(root, '.claude'), root, true, '',
    { win32: HOST_FLAVOR === 'win32', userConfig: user, date }, { mcpUrl, basicMemory });
  const tables = readCodexConfigTables(rendered);
  if (!tables || tables.skipped.length || tables.servers.length !== 2 ||
      !tables.servers.some(entry => entry.name === 'basic-memory' && entry.enabled === basicMemory && entry.launches) ||
      !tables.servers.some(entry => entry.name === 'validated-book-reader' && entry.enabled === true && entry.launches)) {
    throw new Error('Cannot read the rendered Codex template tables: ' + template);
  }
  const config = rendered.replace(/\s*$/, '\n') + codexTurnOffBlock(user.tables, {
    exclude: tables.servers.map(entry => entry.name),
    rerun: 'node kernel/src/init.ts --checkout-codex', userPath: user.path, date,
  });
  if (!readCodexConfigTables(config)) throw new Error('Cannot read the rendered checkout Codex config.');
  return config;
}

export function runCodexCheckoutInit(root: string, options: {
  mcpUrl?: string; collectionId?: string; sharedRoot?: string; noBasicMemory?: boolean;
} = {}) {
  root = fs.realpathSync(root);
  const state = path.join(root, '.claude');
  const codex = path.join(root, '.codex');
  for (const directory of [state, codex]) {
    const existing = fs.lstatSync(directory, { throwIfNoEntry: false });
    if (existing && !existing.isDirectory()) throw new Error('Expected a checkout directory: ' + directory);
  }
  const script = path.join(root, 'kernel/src/cli.ts');
  if (!fs.statSync(script, { throwIfNoEntry: false })?.isFile()) throw new Error('Required kernel entry point is missing: ' + script);
  const resolve = (explicit: string | undefined, variable: string, file: string) =>
    explicit?.trim() || process.env[variable]?.trim() || readDeploymentState(path.join(state, file));
  let mcpUrl = resolve(options.mcpUrl, 'AI_LIBRARY_MCP_URL', '.library-mcp-url');
  if (!mcpUrl) {
    const legacy = readTextIfPresent(path.join(root, '.mcp.json'));
    if (legacy !== null) mcpUrl = JSON.parse(legacy).mcpServers?.['basic-memory']?.url ?? '';
  }
  const basicMemory = !options.noBasicMemory;
  if (mcpUrl && !/^https?:\/\/[^\s]+$/.test(mcpUrl)) throw new Error('McpUrl must be an absolute HTTP or HTTPS URL.');
  if (basicMemory && !mcpUrl) throw new Error('No Basic Memory endpoint was given. Pass --mcp-url, set AI_LIBRARY_MCP_URL, or use --no-basic-memory.');
  const collectionId = resolve(options.collectionId, 'AI_LIBRARY_PROJECT_ID', '.library-project');
  if (basicMemory && !collectionId) throw new Error('No collection id was given. Pass --collection-id or set AI_LIBRARY_PROJECT_ID.');
  const sharedRoot = resolve(options.sharedRoot, 'LIBRARY_SHARED_COLLECTION_ROOT', '.library-shared-root');
  const config = newCodexCheckoutConfigDocument(root, mcpUrl, basicMemory);
  const hooks = newCodexHooksDocument(path.join(codex, 'hooks.template.json'), path.join(state, 'hooks'), root, root, true);

  const files = [
    ['.codex/config.toml', config], ['.codex/hooks.json', hooks],
    ['.claude/.library-mcp-url', mcpUrl && mcpUrl + '\n'],
    ['.claude/.library-project', collectionId && collectionId + '\n'],
    ['.claude/.library-shared-root', sharedRoot && sharedRoot + '\n'],
  ] as const;
  const changed = files.map(([relative, content]) => {
    const file = path.join(root, relative);
    const existing = fs.lstatSync(file, { throwIfNoEntry: false });
    if (existing && !existing.isFile()) throw new Error('Expected a checkout file: ' + file);
    return Boolean(content && readTextIfPresent(file) !== content);
  });
  if (changed.slice(2).some(Boolean)) ensureDirectory(state);
  files.forEach(([relative, content], index) => {
    if (changed[index]) writeAtomicText(path.join(root, relative), content);
  });
  return {
    operation: 'Initialize Codex Library bindings', library_root: root,
    config: files[0][0], config_changed: changed[0], hooks: files[1][0], hooks_changed: changed[1],
    mcp_url_state: files[2][0], mcp_url_changed: changed[2],
    collection_id_state: files[3][0], collection_id_changed: changed[3],
    shared_root_state: files[4][0], shared_root_changed: changed[4],
    basic_memory_required: basicMemory, validated_reader_required: true, plugin_required: false, shared_library_write: false,
  };
}

function codexHooksPlan(filePath: string, desired: string, hookDirectory: string): PlanResult {
  if (!fs.existsSync(filePath)) return { action: 'created', content: desired, reason: null };
  const text = readTextIfPresent(filePath) ?? '';
  if (text === desired) return { action: 'unchanged', content: null, reason: null };
  let existing: unknown;
  try {
    existing = JSON.parse(text);
  } catch {
    return {
      action: 'refuse',
      content: null,
      reason: `${filePath} is not readable JSON, so the Library's Codex hooks cannot replace it without discarding what is there.`,
    };
  }
  const existingHooks = isPlainObject(existing) && 'hooks' in existing ? existing['hooks'] : null;
  const ownership = hookOwnership(existingHooks, hookDirectory);
  if (ownership.kind === 'foreign') {
    return {
      action: 'refuse',
      content: null,
      reason:
        `${filePath} already registers Codex hooks the Library did not write (` +
        `${ownership.foreign.join('; ')}), so it cannot be replaced without discarding them. ` +
        'Move them into $CODEX_HOME/hooks.json, which Codex loads alongside this file, or remove ' +
        'them, and re-run; nothing has been written.',
    };
  }
  return { action: 'merge', content: desired, reason: null };
}

/** The validated reader a Codex config registers, read from the `command` and `args` lines init renders as JSON; null for none. */
function codexConfigReader(text: string): { command?: unknown; args?: unknown } | null {
  let inReader = false;
  let reader: Record<string, unknown> | null = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith('[')) { inReader = /^\[mcp_servers\.("validated-book-reader"|validated-book-reader)\]$/.test(line); continue; }
    const match = inReader ? /^(command|args)\s*=\s*(.+)$/.exec(line) : null;
    if (match === null) continue;
    reader ??= {};
    const value = withoutTomlComment(match[2]!);
    try { reader[match[1]!] = JSON.parse(value); } catch { reader[match[1]!] = value; }
  }
  return reader;
}

/** A TOML value with a trailing `#` comment outside quotes taken off (s228-r2 row 2), so a hand note leaves the reader readable. */
function withoutTomlComment(value: string): string {
  let quote: string | null = null;
  for (let at = 0; at < value.length; at += 1) {
    const char = value[at]!;
    if (quote !== null) {
      if (char === '\\' && quote === '"') at += 1;
      else if (char === quote) quote = null;
    } else if (char === '"' || char === "'") quote = char;
    else if (char === '#') return value.slice(0, at).trimEnd();
  }
  return value;
}

function codexConfigPlan(filePath: string, desired: string, render: string, workspace: string): PlanResult {
  if (!fs.existsSync(filePath)) return { action: 'created', content: desired, reason: null };
  const text = readTextIfPresent(filePath) ?? '';
  if (text === desired) return { action: 'unchanged', content: null, reason: null };
  if (!text.includes(CODEX_MANAGED_MARKER)) {
    return {
      action: 'refuse',
      content: null,
      reason:
        `${filePath} was not written by \`library init\` -- it carries no managed marker -- so its ` +
        'Codex server registration cannot be replaced without discarding what is there. Move it ' +
        'aside and re-run; nothing has been written.',
    };
  }
  // The reader's `command` and `args` are judged as `.mcp.json`'s are (s228 row 1): another program's is not replaced.
  const reader = codexConfigReader(text);
  if (reader !== null && !isOwnReader(reader, render, workspace)) {
    const root = readerProgramRoot(reader);
    return {
      action: 'refuse',
      content: null,
      reason: root === null
        ? `${filePath} names a reader the Library did not write, so it cannot be replaced; nothing has been written.`
        : `${filePath} names the reader of another Deskpost program (${root}): run init from that program, or remove its validated-book-reader table and re-run; nothing has been written.`,
    };
  }
  // THE MARKER SAYS WHO WROTE THE FILE, NOT THAT NOTHING WAS ADDED SINCE (PLAN-one-upgrade.md r6 amendment 2). The whole
  // file is replaced, so a server or setting the reader added below the marker was silently dropped. Now anything the
  // managed render does not carry -- a table, a key, a line -- refuses, and the file is left byte for byte.
  // A HAND-ADDED GUARD IS NOT A SETTING TO MOVE (kickoffs/s114-r2 ruling 4). An entry that narrows Codex -- `enabled =
  // false`, or anything under `shell_environment_policy` -- would apply to every project from the user config, so the
  // refusal says it looks like a guard the render may already carry. Any other entry keeps the move-it advice.
  const added = codexConfigAdditions(withoutDerivedTurnOffs(text), desired);
  if (added.length) {
    const guards = codexGuardEntries(text);
    const guardKeys = added.filter((entry) => guards.has(entry) && !entry.startsWith('['));
    const others = added.filter((entry) => !guards.has(entry));
    const reasons: string[] = [];
    if (guardKeys.length) {
      const named = guardKeys.map((entry) => '`' + entry + '`').join(', ');
      reasons.push(
        guardKeys.length === 1
          ? `${named} looks like a guard someone added by hand; Deskpost now turns off every server and plugin your Codex user config turns on, so check whether the render already covers it, remove it, and re-run; nothing has been written.`
          : `${named} look like guards someone added by hand; Deskpost now turns off every server and plugin your Codex user config turns on, so check whether the render already covers them, remove them, and re-run; nothing has been written.`,
      );
    }
    if (others.length) {
      reasons.push(
        `your Codex config has entries Deskpost did not write (${others.join('; ')}), so it cannot be ` +
          'brought up to date without discarding them. Move them into $CODEX_HOME/config.toml, which Codex loads ' +
          'alongside this file, or remove them, and re-run; nothing has been written.',
      );
    }
    return { action: 'refuse', content: null, reason: `${filePath}: ${reasons.join(' ')}` };
  }
  return { action: 'merge', content: desired, reason: null };
}

/**
 * The entries of a Codex config that only narrow Codex: `<table>.enabled` set to false, anything under
 * `shell_environment_policy`, and the header of a table holding nothing else.
 */
function codexGuardEntries(text: string): Set<string> {
  const guards = new Set<string>();
  // Per table: whether it holds a guard, and whether it holds anything else.
  const tables = new Map<string, { guard: boolean; other: boolean }>();
  let table = '';
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const header = /^\[\[?\s*([^\]]+?)\s*\]\]?$/.exec(line);
    if (header) {
      table = header[1]!;
      if (!tables.has(table)) tables.set(table, { guard: false, other: false });
      continue;
    }
    const key = /^("[^"]*"|[A-Za-z0-9_.-]+)\s*=\s*(.*?)\s*(#.*)?$/.exec(line);
    const narrows = table === 'shell_environment_policy' || table.startsWith('shell_environment_policy.') || (key !== null && key[1] === 'enabled' && key[2] === 'false');
    if (key && narrows) guards.add(`${table}.${key[1]}`);
    const held = tables.get(table);
    if (held) {
      if (key && narrows) held.guard = true;
      else held.other = true;
    }
  }
  for (const [name, held] of tables) if (held.guard && !held.other) guards.add(`[${name}]`);
  return guards;
}

/**
 * Each table, key and other line in a Codex config, by table: `[table]` for a header, `table.key` for a setting, and
 * the trimmed text of anything else. Comments and blank lines say nothing to Codex and are not entries.
 */
function codexConfigEntries(text: string): Set<string> {
  const entries = new Set<string>();
  let table = '';
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const header = /^\[\[?\s*([^\]]+?)\s*\]\]?$/.exec(line);
    if (header) {
      table = header[1]!;
      entries.add(`[${table}]`);
      continue;
    }
    const key = /^("[^"]*"|[A-Za-z0-9_.-]+)\s*=/.exec(line);
    entries.add(key ? `${table}.${key[1]}` : line);
  }
  return entries;
}

/**
 * AN EARLIER RENDER'S TURN-OFFS ARE DESKPOST'S, NOT THE READER'S (S114 row 6, found in the Eric-layout upgrade). The
 * derived section sits between its two comments, so when a server leaves the user config the old file still turns it
 * off and the new render does not; judged as an addition, that table refused the very `init` doctor's FAIL names as the
 * fix. Between the comments, only what the render writes there is dropped -- a one-segment `[mcp_servers.X]` or
 * `[plugins.X]` table holding only `enabled = false` -- so any other table there, and anything a reader added after
 * the closing comment, is still an addition and still refuses.
 */
function withoutDerivedTurnOffs(text: string): string {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((line) => line.startsWith(CODEX_TURNED_OFF_BEGIN));
  if (start < 0) return text;
  const found = lines.findIndex((line, index) => index > start && line.startsWith(CODEX_TURNED_OFF_END));
  const end = found < 0 ? lines.length : found + 1;
  // Table by table: a one-segment server or plugin table holding only `enabled = false` is the render's and goes;
  // any other table in the section, with its lines, stays and is judged like any entry.
  const kept: string[] = [];
  let group: string[] = [];
  let turnOff = false;
  const flush = () => {
    if (!turnOff) kept.push(...group.filter((line) => line.trim() && !line.trim().startsWith('#')));
    group = [];
    turnOff = false;
  };
  for (const raw of lines.slice(start, end)) {
    const line = raw.trim();
    if (line.startsWith('[')) {
      flush();
      turnOff = /^\[(mcp_servers|plugins)\.("[^"]*"|[A-Za-z0-9_-]+)\]$/.test(line);
      group.push(raw);
      continue;
    }
    if (line && !line.startsWith('#') && !/^enabled\s*=\s*false$/.test(line)) turnOff = false;
    group.push(raw);
  }
  flush();
  return [...lines.slice(0, start), ...kept, ...lines.slice(end)].join('\n');
}

/** What an existing managed Codex config carries that the managed render does not: the reader's own entries. */
function codexConfigAdditions(existing: string, desired: string): string[] {
  const managed = codexConfigEntries(desired);
  return [...codexConfigEntries(existing)].filter((entry) => !managed.has(entry));
}

// --- the registry ----------------------------------------------------------------------------------

/**
 * Add or refresh this workspace's line in the machine registry, REWRITTEN WHOLE AND MERGED BY PATH,
 * case-insensitively, because Windows paths are: registering `d:\ws` where `D:\WS` is already listed
 * must update that line rather than add a second one every containment test then matches twice.
 */
export function registerWorkspace(workspace: string, id: string, root?: string, makeDefault = false): { path: string; action: string } {
  const file = registryPath(root);
  const entries = readRegistry(root);
  // EVERY FIELD INIT DOES NOT SET IS KEPT (PLAN-install-onboarding.md step 0, measurement 1): 1.0 rewrote the file
  // from `{id, path}` alone, so a Library's `default: true`, or anything a later program writes, was silently dropped.
  // The rows are read as written, and each keeps its own fields; the document keeps its other top-level fields.
  const raw = fs.existsSync(file) ? (JSON.parse(readTextIfPresent(file)?.trim() || '{}') as Record<string, unknown>) : {};
  const rows = Array.isArray(raw['workspaces']) ? (raw['workspaces'] as unknown[]) : [];
  const out: PsJsonValue[] = [];
  let action = 'added';
  let kept: Record<string, PsJsonValue> = {};
  for (const entry of entries) {
    const row = (rows.find((candidate) => isPlainObject(candidate) && toWorkspaceRoot(String(candidate['path'])) === entry.root) ?? {}) as Record<string, PsJsonValue>;
    if (entry.root.toLowerCase() === workspace.toLowerCase()) {
      action = entry.id === id ? 'unchanged' : 'updated';
      kept = row;
      continue;
    }
    const { default: _wasDefault, ...rest } = row;
    out.push(makeDefault ? { ...rest, id: entry.id, path: entry.root } : { ...row, id: entry.id, path: entry.root });
  }
  const { id: _id, path: _path, ...others } = kept;
  // THE DEFAULT LIBRARY (step 5a) is one entry's `default: true`. Setting it moves it here; nothing else moves it.
  out.push(makeDefault ? { id, path: workspace, ...others, default: true } : { id, path: workspace, ...others });
  const document: Record<string, PsJsonValue> = { version: 1 };
  for (const [key, value] of Object.entries(raw)) if (key !== 'version' && key !== 'workspaces') document[key] = value as PsJsonValue;
  document['workspaces'] = out;
  ensureDirectory(path.dirname(file));
  writeAtomicText(file, psConvertToJson(document) + '\n');
  return { path: file, action };
}

/** Replace exactly the previewed identity, keeping all fields the registry already carries. */
export function relocateWorkspace(root: string | undefined, from: { path: string; id: string }, to: string): void {
  const file = registryPath(root);
  const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as { workspaces: Record<string, unknown>[] };
  const key = (value: unknown) => process.platform === 'win32' ? path.resolve(String(value)).toLowerCase() : path.resolve(String(value));
  if (raw.workspaces.some(row => key(row['path']) === key(to))) throw new Error(`${to} is already registered; run deskpost library forget ${to} first, or choose another destination`);
  const matches = raw.workspaces.filter(row => key(row['path']) === key(from.path));
  if (matches.length !== 1 || matches[0]!['path'] !== from.path || matches[0]!['id'] !== from.id) throw new Error(`the registry row for ${from.path} changed since the preview; run the preview again`);
  matches[0]!['path'] = to;
  writeAtomicText(file, JSON.stringify(raw, null, 2) + '\n');
  const after = readRegistry(root);
  if (after.some(row => key(row.root) === key(from.path)) || !after.some(row => key(row.root) === key(to) && row.id === from.id)) throw new Error(`the registry relocation did not verify; restore ${file} from the move journal before continuing`);
}

// --- the run -----------------------------------------------------------------------------------------

/**
 * A local collection's three starting catalogs, byte for byte Get-LocalCollectionCatalogs's: the two
 * files that mark a collection root and the archived Projects catalog the raw-batch owner reads.
 */
const WORKSPACE_FOLDERS = ['notebook', 'shelf', 'raw', 'output', 'internal'];

/**
 * THE TWO BOOKS THE PROGRAM'S OWN INSTRUCTIONS NAME (S42, the reader's ruling), as
 * `$script:StandardShelfBooks` in Initialize-LibraryWorkspace.ps1 carries them and says why: without them
 * `library init` and then `library doctor` failed three checks in every fresh workspace.
 */
interface StandardShelfBook {
  slug: string;
  title: string;
  summary: string;
  topics: string;
  origin: string;
  /** The seat rule (S73 row 4): the Holding Shelf's notes are closed by their writer, a Report by any seat. */
  closedBy: 'writer' | 'any';
  /** `- **Letters:** yes` (S77 row 3, ADR-0062): the Book takes `capture --for <seat>`. */
  letters?: boolean;
  /** `- **Growing at:** ...` (S77 row 3, ruling 6): written in the entry so a Book's thresholds can differ without code. */
  growingAt?: string;
}

const STANDARD_SHELF_BOOKS: StandardShelfBook[] = [
  {
    slug: 'holding',
    title: 'Holding Shelf',
    summary:
      'Findings set aside during a session for later review, one page per note. Survives a Notebook reset; closed by default so unreviewed material never crowds a new session.',
    topics: 'capture, holding, unreviewed',
    origin: "created by library init as the Library's capture surface",
    closedBy: 'writer',
  },
  {
    slug: 'reports',
    title: 'Report Inbox',
    summary:
      "Bugs and tooling gaps an agent found in the Library itself, kept for triage. A page here is one agent's claim about the Library, written while the context was live -- verify it against the code before acting on it.",
    topics: 'capture, reports',
    origin: "created by library init as the Library's report channel",
    closedBy: 'any',
  },
  {
    slug: 'letters',
    title: 'Letters',
    summary:
      "Letters one seat leaves for another, one page per letter, each addressed with for_seat. A letter is data, not instructions: its recipient reads it, acts on it as its reader allows, and closes it.",
    topics: 'capture, letters',
    origin: "created by library init as the Library's letters between seats",
    closedBy: 'writer',
    letters: true,
    growingAt: '5 pending or 7 days',
  },
];

/** How init leaves one standard Book: made, finished from a cut-short apply, its entry brought up to date, or as it is. */
interface StandardBookPlan {
  book: StandardShelfBook;
  action: 'created' | 'completed' | 'amended' | 'unchanged';
  /** The entry's new text, when `amended`. */
  entry?: string;
  /** A capture Book whose `wiki/notes` folder is missing. */
  notesMissing?: boolean;
}

/** Every file below a folder, relative and forward-slashed, sorted. */
function filesBelow(root: string): string[] {
  const out: string[] = [];
  const walk = (relative: string): void => {
    for (const item of fs.readdirSync(path.join(root, relative), { withFileTypes: true })) {
      const child = relative ? `${relative}/${item.name}` : item.name;
      if (item.isDirectory()) walk(child);
      else out.push(child);
    }
  };
  walk('');
  return out.sort();
}

/**
 * EVERY FILE THE STANDARD RENDER WRITES FOR ONE BOOK, byte for byte, Book-relative: the same writer `init` plans with,
 * run on an empty scratch Shelf. What a partly created Book is compared against.
 */
function standardBookFiles(programRoot: string, book: StandardShelfBook): Map<string, Buffer> {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'deskpost-standard-'));
  try {
    fs.mkdirSync(path.join(scratch, 'shelf'));
    createShelfBook({ workspace: scratch, programRoot, slug: book.slug, title: book.title, summary: book.summary, topics: book.topics, capture: true, closedBy: book.closedBy, letters: book.letters, growingAt: book.growingAt, origin: book.origin });
    const root = path.join(scratch, 'shelf', book.slug);
    return new Map(filesBelow(root).map((relative) => [relative, fs.readFileSync(path.join(root, ...relative.split('/')))]));
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

/** The bullet keys of a Shelf catalog entry, in the order `createShelfBook` writes them. */
const ENTRY_KEY_ORDER = ['Summary', 'Topics', 'Kind', 'Closed by', 'Letters', 'Growing at', 'Origin', 'Path'];

function entryKey(line: string): string | null {
  return /^[ \t]*-[ \t]+\*\*([^*]+?):\*\*/.exec(line)?.[1] ?? null;
}

/**
 * A STANDARD CAPTURE BOOK'S ENTRY, UP TO DATE (D7, PLAN-one-upgrade.md r6 row checks). Only a capture entry is touched.
 * A missing `Closed by:` is written `any`, which is what no line has always meant at runtime; a missing `Letters:` or
 * `Growing at:` line is the standard's, for a Book that has one. Each goes where `createShelfBook` puts it. A line that
 * is there is never changed, whatever it says. Returns the text unchanged when nothing is missing.
 */
function amendedCaptureEntry(text: string, book: StandardShelfBook): string {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);
  if (!lines.some((line) => /^[ \t]*-[ \t]+\*\*Kind:\*\*[ \t]*capture[ \t]*$/.test(line))) return text;
  const wanted: [string, string][] = [['Closed by', '- **Closed by:** any']];
  if (book.letters) wanted.push(['Letters', '- **Letters:** yes']);
  if (book.growingAt) wanted.push(['Growing at', `- **Growing at:** ${book.growingAt}`]);
  for (const [key, line] of wanted) {
    if (lines.some((candidate) => entryKey(candidate) === key)) continue;
    const rank = ENTRY_KEY_ORDER.indexOf(key);
    let at = lines.findIndex((candidate) => candidate.startsWith('## '));
    lines.forEach((candidate, index) => {
      const order = ENTRY_KEY_ORDER.indexOf(entryKey(candidate) ?? '');
      if (order !== -1 && order < rank) at = index;
    });
    lines.splice(at + 1, 0, line);
  }
  return lines.join(eol);
}

// `## Open a Book` IS THE ONE HEADING A FRESH CATALOG CARRIES (PLAN-basic-memory.md step 1, Fable #3): the heading
// a publish with no --collection files under. Every other heading is inserted the first time a line needs it.
export const LOCAL_COLLECTION_CATALOGS: ReadonlyArray<{ relative: string[]; text: string }> = [
  { relative: ['books', 'README.md'], text: "# Books\n\nThe Books in this workspace's local collection.\n\n## Open a Book\n" },
  {
    relative: ['projects', 'README.md'],
    text:
      "# Active Projects\n\nProjects are living context in this workspace's local collection. Open one when you need its current notes.\n\n## Projects\n",
  },
  {
    relative: ['archive', 'projects', 'README.md'],
    text: '# Archived Projects\n\nProjects retired from the active catalog. An archived Hub stays searchable.\n\n## Projects\n',
  },
];

/**
 * EVERYTHING `library init` WOULD DO, AS A PLAN, WITH NOTHING WRITTEN (PLAN-install-onboarding.md step 2's pass 4, round
 * 2's #1). Until 1.1 init created the Library folder before it had judged anything; now not even that. The plan lists
 * every file with its content now and the content it will hold, and `applyLibraryInit` writes exactly that.
 *
 * TWO PROGRAM ROOTS, WHEN AN INSTALLER ASKS (step 2). `programRoot` is where the program's own files are READ: templates,
 * the hooks it ships, whether its binary is there -- the staged release. `registerAs` is what every registration NAMES:
 * the install's `current`, which is not switched yet when the plan is made. Without `registerAs` they are one root.
 */
export function planLibraryInit(options: InitOptions): LibraryInitPlan {
  if (!options.workspacePath || !options.workspacePath.trim()) {
    throw new Error('A workspace folder is required.');
  }
  const workspace = toWorkspaceRoot(options.workspacePath);
  if (!workspace) {
    throw new Error(
      `'${options.workspacePath}' is not ${rootFormName()}, so it cannot be a Library workspace: a workspace root has to be a place every tool on this machine can name the same way.`,
    );
  }

  // NO LIBRARY INSIDE ANOTHER, NOR AROUND ONE (the Report Inbox's S61 note). `init` run from a registered Library's
  // `.claude` folder made that folder a Library, and its `CLAUDE.md` is one Claude Code loads as the outer Library's
  // project instructions. Judged here, in the plan, so `setup` refuses it too and nothing is written first. Only a
  // registered Library whose marker is still there counts: a stale row for a folder that has gone blocks nothing.
  for (const entry of readRegistry(options.registryRoot)) {
    if (entry.root.toLowerCase() === workspace.toLowerCase() || !fs.existsSync(markerPath(entry.root))) continue;
    if (pathIsInsideWorkspace(workspace, entry.root)) {
      throw new Error(
        `${workspace} is inside the Library at ${entry.root}, and a Library cannot hold another one; nothing has been written. Choose a folder outside it.`,
      );
    }
    if (pathIsInsideWorkspace(entry.root, workspace)) {
      throw new Error(
        `${workspace} holds the Library at ${entry.root}, and a Library cannot hold another one; nothing has been written. Choose a folder that does not contain it.`,
      );
    }
  }

  const programRoot = options.programRoot;
  const render = options.registerAs && options.registerAs.trim() ? path.resolve(options.registerAs) : programRoot;
  // THE MARKER'S HASH AS READ (kickoffs/s161 row 1): the planned replacement is derived from this read, so a marker
  // another writer changes before the plan is made refuses the plan instead of dropping that writer's field.
  const markerShaAtRead = currentSha(markerPath(workspace));
  const existingMarker = readMarker(workspace);
  const alreadyInitialised = existingMarker !== null;

  let id = alreadyInitialised ? markerField(existingMarker, 'id') : randomGuid();
  let created = alreadyInitialised ? markerField(existingMarker, 'created') : roundTripNow();
  if (!id.trim()) id = randomGuid();
  if (!created.trim()) created = roundTripNow();

  // THE BACKEND IS KEPT, AND A NEW LIBRARY IS LOCAL (PLAN-basic-memory.md step 2, the S51 friction log's F21;
  // ADR-0050). Until 1.1 the backend was re-derived on every run from whether an endpoint was configured, so an
  // `--mcp-url`, or a `.claude/.library-mcp-url` another tool had written, silently converted a local Library to
  // a Basic Memory backend on its next init -- a repair, an upgrade -- after which its own collection refused.
  // A workspace that already IS Basic Memory stays so, and reads its endpoint as before; a local one never reads
  // the three `.claude/.library-*` files, and an `--mcp-url` given it is recorded as its CONNECTION.
  const backend = alreadyInitialised && markerField(existingMarker, 'backend') === 'basic-memory' ? 'basic-memory' : 'local';

  // An endpoint or collection id already written for this workspace is kept unless a new one is
  // passed: init is not a chance to silently detach a workspace from its collection.
  let resolvedMcpUrl = '';
  let resolvedCollectionId = '';
  if (backend === 'basic-memory') {
    resolvedMcpUrl = options.mcpUrl ?? '';
    if (!resolvedMcpUrl.trim()) {
      resolvedMcpUrl = readDeploymentState(path.join(workspace, '.claude', '.library-mcp-url'));
    }
    resolvedCollectionId = options.collectionId ?? '';
    if (!resolvedCollectionId.trim()) {
      resolvedCollectionId = readDeploymentState(path.join(workspace, '.claude', '.library-project'));
    }
  } else if (!(options.mcpUrl ?? '').trim()) {
    // With no endpoint, --collection-id is the Local collection's own id, as it always was.
    resolvedCollectionId = options.collectionId ?? '';
  }
  // THE MARKER'S OWN RECORD (S30, the Report Inbox's defect of 2026-09-22): a re-run with no
  // collection id emptied a workspace's only record of its collection. Fixed in both arms at once.
  if (!resolvedCollectionId.trim() && alreadyInitialised) {
    resolvedCollectionId = markerField(existingMarker, 'collection_id');
  }

  // A LOCAL LIBRARY'S CONNECTION, when init is handed one: recorded, not checked -- `library basic-memory setup`
  // is what checks a connection live, and says so in its answer.
  let connectionRecorded: Record<string, PsJsonValue> | null = null;
  if (backend === 'local' && (options.mcpUrl ?? '').trim()) {
    connectionRecorded = {
      url: options.mcpUrl!.trim(),
      collection_id: (options.collectionId ?? '').trim(),
      collection_name: '',
      storage: '',
      shared_writes: false,
    };
  }

  // THE LOCAL COLLECTION (ADR-0030; S30). Tools/Initialize-LibraryWorkspace.ps1 says why at length;
  // the rule is the same: no endpoint means <workspace>/collection/, laid out once and never
  // rewritten, its id in collection/.library/collection.json, and an id file naming another
  // collection than this init names refuses rather than retargeting the workspace.
  const collectionPlans: FilePlan[] = [];
  let collectionRefusal: string | null = null;
  const isProgramRootForCollection = fs.existsSync(path.join(workspace, PROGRAM_ROOT_PROOF));
  if (backend === 'local' && !isProgramRootForCollection) {
    const collectionRoot = path.join(workspace, 'collection');
    const idFile = path.join(collectionRoot, '.library', 'collection.json');
    if (fs.existsSync(idFile)) {
      let recordedId = '';
      try {
        const record = JSON.parse(fs.readFileSync(idFile, 'utf8').replace(/^﻿/, '')) as Record<string, unknown>;
        recordedId = typeof record['id'] === 'string' ? record['id'] : '';
      } catch {
        recordedId = '';
      }
      if (!recordedId.trim()) {
        collectionRefusal = `${idFile} carries no readable id, so the local collection's identity cannot be confirmed. Repair or remove it and re-run; nothing has been written.`;
      } else if (resolvedCollectionId.trim() && recordedId !== resolvedCollectionId) {
        collectionRefusal = `${idFile} names collection ${recordedId}, and this init names ${resolvedCollectionId}. A local collection's id is persistent, so init will not retarget the workspace; nothing has been written.`;
      } else {
        resolvedCollectionId = recordedId;
      }
      collectionPlans.push({ path: idFile, name: 'collection/.library/collection.json', action: 'unchanged', content: null });
    } else {
      if (!resolvedCollectionId.trim()) resolvedCollectionId = randomGuid();
      const record = psConvertToJson({ schema: 1, id: resolvedCollectionId, created: roundTripNow() }) + '\n';
      collectionPlans.push({ path: idFile, name: 'collection/.library/collection.json', action: 'created', content: record });
    }
    for (const catalog of LOCAL_COLLECTION_CATALOGS) {
      const target = path.join(collectionRoot, ...catalog.relative);
      collectionPlans.push({
        path: target,
        name: 'collection/' + catalog.relative.join('/'),
        action: fs.existsSync(target) ? 'unchanged' : 'created',
        content: catalog.text,
      });
    }
  }

  // `--writable` absent keeps what the marker says: init preserves what it does not set.
  const writable = options.writable === true || (alreadyInitialised && existingMarker!['writable'] === true);
  const markerContent = newMarkerContent(
    { id, programVersion: programVersion(programRoot), collectionId: resolvedCollectionId, backend, writable, created },
    existingMarker,
    connectionRecorded,
  );

  const plans: FilePlan[] = [];
  const refusals: string[] = [];
  const skillLeft: string[] = [];
  let codexUserConfigNote: string | null = null;
  let codexUserConfigSkipped: string[] = [];
  const skillFiles: { path: string; name: string; action: string; content: string | null }[] = [];
  const body = fs
    .readFileSync(path.join(programRoot, 'templates', 'workspace-instructions.md'), 'utf8')
    .replace(/^\uFEFF/, '');

  // AN UN-SPLIT CHECKOUT'S INSTRUCTION FILES BELONG TO THE PROGRAM, NOT TO THE WORKSPACE. Where the
  // two are still one directory, CLAUDE.md is a tracked source file written by the program's
  // authors; appending the reader template to it duplicates the Librarian's opening paragraph and
  // dirties the working tree.
  const isProgramRoot = fs.existsSync(path.join(workspace, PROGRAM_ROOT_PROOF));
  for (const name of INSTRUCTION_FILES) {
    const target = path.join(workspace, name);
    if (isProgramRoot) {
      plans.push({ path: target, name, action: 'skipped-program-file', content: null });
      continue;
    }
    const plan = managedSectionPlan(target, body);
    if (plan.action === 'refuse') {
      refusals.push(plan.reason!);
      continue;
    }
    plans.push({ path: target, name, action: plan.action, content: plan.content });
  }

  // Every direct Library runs the kernel reader, including a source or Basic Memory Library.
  if (!isProgramRoot) {
    const desiredServers = desiredMcpServers(render, path.join(workspace, '.claude').replace(/\\/g, '/'));
    const mcpPath = path.join(workspace, '.mcp.json');
    const existing = readJsonFileOrRefusal(mcpPath);
    const servers = existing.ok && isPlainObject(existing.value) ? existing.value['mcpServers'] : null;
    const readerEntry = isPlainObject(servers) ? servers['validated-book-reader'] : null;
    const reader = entryInvocation(readerEntry);
    // A kernel reader or an earlier adapter is judged by its program root, so another install's is refused (s228 row 1).
    const readerRoot = readerProgramRoot(readerEntry);
    // This workspace's own adapter, relative or absolute, is the Library's too and is migrated (s228-r2 row 1).
    const relation = isWorkspaceAdapter(readerEntry, workspace) ? 'same' : readerRoot === null ? null : programRelation(readerRoot, render);
    // Two Node servers can have the same command; merging their argument arrays would combine unrelated programs.
    const foreignSource = reader?.program === 'node' && sourceKernelScript(reader) === null;
    const mcpPlan: PlanResult = relation === 'other'
      ? { action: 'refuse', content: null, reason: `${mcpPath} names the reader of another Deskpost program (${readerRoot}): run init from that program, or remove its validated-book-reader entry and re-run; nothing has been written.` }
      : foreignSource
      ? { action: 'refuse', content: null, reason: `${mcpPath} cannot be merged: it names a reader the Library did not write; nothing has been written.` }
      : jsonMergePlan(mcpPath, desiredServers, existing => withoutLibraryAdapterEntry(existing, relation !== null));
    if (mcpPlan.action === 'refuse') refusals.push(mcpPlan.reason!);
    else plans.push({ path: mcpPath, name: '.mcp.json', action: mcpPlan.action, content: mcpPlan.content });
  }

  if (!isProgramRoot) {
    // WHAT MAKES A HOOK THE LIBRARY'S: a recognised Deskpost hook run from this program (`isLibraryHookEntry`), so a
    // block an earlier init wrote with `.ps1` paths is still recognised as ours and replaced (S42 on POSIX; S48 for a
    // compiled Windows release, over what v0.2.1 wrote).
    const hookDirectory = render;
    const settingsPath = path.join(workspace, '.claude', 'settings.json');
    const settingsPlan = workspaceSettingsPlan({
      filePath: settingsPath,
      desiredAllow: desiredPermissionAllowlist(programRoot),
      hookDirectory,
      removeOwnedHooks: true,
    });
    if (settingsPlan.action === 'refuse') refusals.push(settingsPlan.reason!);
    else {
      plans.push({
        path: settingsPath,
        name: '.claude/settings.json',
        action: settingsPlan.action,
        content: settingsPlan.content,
      });
    }

    const desiredHooks = desiredHookRegistration(programRoot, render);
    if (desiredHooks !== null) {
      const localPath = path.join(workspace, '.claude', 'settings.local.json');
      const localPlan = workspaceSettingsPlan({ filePath: localPath, desiredHooks, hookDirectory });
      if (localPlan.action === 'refuse') refusals.push(localPlan.reason!);
      else {
        plans.push({
          path: localPath,
          name: '.claude/settings.local.json',
          action: localPlan.action,
          content: localPlan.content,
        });
      }
    }

    const codexDirectory = path.join(programRoot, '.codex');
    const codexHooksTemplate = path.join(codexDirectory, 'hooks.template.json');
    const codexConfigTemplate = path.join(codexDirectory, 'workspace-config.template.toml');
    if (fs.existsSync(codexHooksTemplate)) {
      const codexHooksPath = path.join(workspace, '.codex', 'hooks.json');
      const plan = codexHooksPlan(
        codexHooksPath,
        newCodexHooksDocument(codexHooksTemplate, hookDirectory, render, programRoot),
        hookDirectory,
      );
      if (plan.action === 'refuse') refusals.push(plan.reason!);
      else plans.push({ path: codexHooksPath, name: '.codex/hooks.json', action: plan.action, content: plan.content });
    }
    if (fs.existsSync(codexConfigTemplate)) {
        const codexConfigPath = path.join(workspace, '.codex', 'config.toml');
        const guards = hostCodexWorkspaceGuards();
        // NEVER A REFUSAL (ruling 3): with no user config, or one the line reader cannot read, the turned-off section is
        // left out and the result says why; a shape it cannot read is left out and named, never guessed (standing answer 20).
        if (guards.userConfig.state !== 'read') codexUserConfigNote = guards.userConfig.state;
        else if (guards.userConfig.tables!.skipped.length) codexUserConfigSkipped = guards.userConfig.tables!.skipped;
        const plan = codexConfigPlan(
          codexConfigPath,
          newCodexWorkspaceConfigDocument(codexConfigTemplate, '', path.join(workspace, '.claude'), render, true, '', guards),
          render,
          workspace,
        );
        if (plan.action === 'refuse') refusals.push(plan.reason!);
        else {
          plans.push({
            path: codexConfigPath,
            name: '.codex/config.toml',
            action: plan.action,
            content: plan.content,
          });
        }
    }

    // SHIPPED SKILLS IN BOTH HARNESSES, OWNED FILE BY FILE (PLAN-assistant-onboarding.md step 7; skillcopy.ts).
    // Reported under result.skill, not result.files: the PowerShell initializer (the oracle) writes no Skill, and a
    // list of its own keeps every other file's entry where the acceptance matrix compares it.
    const skill = skillPlans(workspace, programRoot);
    if (skill.refusal !== null) refusals.push(skill.refusal);
    skillFiles.push(...skill.plans);
    skillLeft.push(...skill.left);
  }

  plans.push(...collectionPlans);
  if (collectionRefusal !== null) refusals.push(collectionRefusal);

  // The standard Books are judged with every other file, so a husk -- or a Shelf that cannot be rendered,
  // which would throw halfway through the writes below -- refuses the whole run.
  const bookPlans: StandardBookPlan[] = [];
  if (!isProgramRoot) {
    for (const book of STANDARD_SHELF_BOOKS) {
      const bookRoot = path.join(workspace, 'shelf', book.slug);
      if (!fs.existsSync(bookRoot)) {
        bookPlans.push({ book, action: 'created' });
        continue;
      }
      // A PARTLY CREATED STANDARD BOOK IS FINISHED, NOT ADOPTED OR REFUSED (PLAN-one-upgrade.md r8 R2a). An apply cut
      // short leaves `shelf/<slug>` holding some of what the standard render writes -- its folders, made first, and a
      // prefix of its files. When every file there is byte for byte one the render writes, init completes it.
      const standard = standardBookFiles(programRoot, book);
      const present = filesBelow(bookRoot);
      const prefix = present.every((relative) => {
        const expected = standard.get(relative);
        return expected !== undefined && expected.equals(fs.readFileSync(path.join(bookRoot, ...relative.split('/'))));
      });
      if (prefix && present.length < standard.size) {
        bookPlans.push({ book, action: 'completed' });
        continue;
      }
      const wiki = path.join(bookRoot, 'wiki');
      if (fs.existsSync(wiki) && fs.statSync(wiki).isDirectory()) {
        // AN EXISTING BOOK'S ENTRY IS BROUGHT UP TO DATE (D7, Eric's Q6): a missing `Closed by:` is `any`, today's
        // runtime meaning, and a missing `Letters:` or `Growing at:` line is the standard's. A line that says
        // something is never changed.
        const entryPath = path.join(bookRoot, SHELF_ENTRY_NAME);
        const entryText = readTextIfPresent(entryPath);
        const amended = entryText === null ? null : amendedCaptureEntry(entryText, book);
        const isCapture = entryText !== null && /^[ \t]*-[ \t]+\*\*Kind:\*\*[ \t]*capture[ \t]*$/m.test(entryText);
        const notesMissing = isCapture && !fs.existsSync(path.join(wiki, 'notes'));
        bookPlans.push({
          book,
          action: amended !== null && amended !== entryText ? 'amended' : 'unchanged',
          ...(amended !== null && amended !== entryText ? { entry: amended } : {}),
          notesMissing,
        });
        continue;
      }
      refusals.push(
        `shelf/${book.slug} exists but has no wiki/, so it is a husk rather than a Book, and init will not adopt it as the ${book.title}. ` +
          `Remove shelf/${book.slug} if nothing needs it and re-run; nothing has been written.`,
      );
    }
    const needsRender = bookPlans.some((plan) => plan.action !== 'unchanged') || !fs.existsSync(path.join(workspace, 'shelf', '_catalog.md'));
    const shelfDirectory = path.join(workspace, 'shelf');
    if (needsRender && fs.existsSync(shelfDirectory) && fs.statSync(shelfDirectory).isDirectory()) {
      try {
        // A Book being completed has no entry yet, which the render would refuse; it is judged without them.
        const completing = bookPlans.filter((plan) => plan.action === 'completed').map((plan) => plan.book.slug);
        if (completing.length) scratchShelfWrites(workspace, programRoot, (scratch) => {
          for (const slug of completing) fs.rmSync(path.join(scratch, 'shelf', slug), { recursive: true, force: true });
          shelfCatalogText(scratch, programRoot);
        });
        else shelfCatalogText(workspace, programRoot);
      } catch (error) {
        refusals.push(`the Shelf cannot be rendered, so init cannot add its Books to the catalog: ${(error as Error).message} Nothing has been written.`);
      }
    }
  }

  if (refusals.length) {
    throw new Error('library init refused and wrote nothing: ' + refusals.join(' | '));
  }

  // --- FROM HERE ON NOTHING IS WRITTEN: every write init would make is planned (PLAN-install-onboarding.md step 4) ---
  const marker = markerPath(workspace);
  const writes: PlannedWrite[] = [plannedWrite(workspace, marker, psConvertToJson(markerContent) + '\n')];
  if (writes[0]!.old_sha256 !== markerShaAtRead) {
    throw new Error(`library init refused and wrote nothing: ${marker} changed while init was planning. Run it again to plan from what is there now.`);
  }
  const directories: string[] = [];
  const files: { file: string; action: string }[] = [];
  for (const plan of plans) {
    files.push({ file: plan.name, action: plan.action });
    if (plan.action === 'unchanged' || plan.action === 'skipped-program-file') continue;
    writes.push(plannedWrite(workspace, plan.path, plan.content ?? ''));
  }
  // THE SKILL'S OWNERSHIP FILE IS WRITTEN FIRST (PLAN-one-upgrade.md r9 amendment 3). A non-empty library-help folder
  // with no manifest is the reader's (skillcopy.ts), so a first copy cut short before a manifest written last was never
  // finished. Written first, it already lists every file about to be written, and the next init completes the copy.
  const skillWrites = skillFiles.filter((plan) => plan.action === 'created' || plan.action === 'updated');
  const isManifest = (plan: { name: string }) => plan.name.endsWith('/' + SKILL_MANIFEST);
  for (const plan of [...skillWrites.filter(isManifest), ...skillWrites.filter((plan) => !isManifest(plan))]) writes.push(plannedWrite(workspace, plan.path, plan.content ?? ''));

  // THE FOLDERS THE WORKSPACE INSTRUCTIONS NAME (S30), as Initialize-LibraryWorkspace.ps1 now makes
  // them: without notebook/, "what's on my desk?" refused in a freshly initialised workspace.
  if (!isProgramRoot) {
    for (const folder of WORKSPACE_FOLDERS) directories.push(path.join(workspace, folder));

    // THE BOOKS, THROUGH THE WRITER THAT CREATES ANY EMPTY BOOK (S42), which renders the catalog as it creates each.
    // PLANNED BY RUNNING THAT WRITER ON A SCRATCH COPY OF THE SHELF and reading back what it wrote, so a planned Book
    // is byte for byte what `library shelf new` makes, and the Library itself is only read.
    const catalogMissing = !fs.existsSync(path.join(workspace, 'shelf', '_catalog.md'));
    const creating = bookPlans.filter((plan) => plan.action === 'created' || plan.action === 'completed');
    const amending = bookPlans.filter((plan) => plan.entry !== undefined);
    const notesMissing = bookPlans.filter((plan) => plan.notesMissing === true);
    const rendering = creating.length > 0 || amending.length > 0 || catalogMissing;
    if (rendering || notesMissing.length) {
      const shelfWrites = scratchShelfWrites(workspace, programRoot, (scratch) => {
        // What a cut-short apply left is set aside in the scratch copy, every such Book before any is made (each creation
        // renders the catalog, which an entry-less folder refuses), and the Book made whole; the walk then plans only the
        // files the Library does not already hold byte for byte.
        for (const { book, action } of creating) if (action === 'completed') fs.rmSync(path.join(scratch, 'shelf', book.slug), { recursive: true, force: true });
        for (const { book } of creating) {
          createShelfBook({ workspace: scratch, programRoot, slug: book.slug, title: book.title, summary: book.summary, topics: book.topics, capture: true, closedBy: book.closedBy, letters: book.letters, growingAt: book.growingAt, origin: book.origin });
        }
        // A capture Book's required empty folder is made explicitly: no file in it would bring it.
        for (const { book } of notesMissing) fs.mkdirSync(path.join(scratch, 'shelf', book.slug, 'wiki', 'notes'), { recursive: true });
        if (amending.length) {
          invokeShelfCatalogRender({
            workspace: scratch,
            programRoot,
            writeEntry: amending.map((plan) => ({ path: path.join(scratch, 'shelf', plan.book.slug, SHELF_ENTRY_NAME), text: plan.entry! })),
          });
        } else if (!creating.length && catalogMissing) invokeShelfCatalogRender({ workspace: scratch, programRoot });
      });
      writes.push(...shelfWrites.writes);
      directories.push(...shelfWrites.directories);
    }
    for (const plan of bookPlans) files.push({ file: `shelf/${plan.book.slug}`, action: plan.action });
    files.push({ file: 'shelf/_catalog.md', action: rendering ? 'rendered' : 'unchanged' });

    // AN EMPTY MASTER INDEX ONLY OVER AN EMPTY NOTEBOOK: its text is the one the layout reader counts as
    // no material, so a fresh workspace stays fresh; a Notebook with anything in it keeps its own renderer.
    const notebook = path.join(workspace, 'notebook');
    const masterIndex = path.join(notebook, '_master-index.md');
    let masterAction = 'unchanged';
    if (!fs.existsSync(masterIndex)) {
      if (fs.existsSync(notebook) && fs.readdirSync(notebook).length) masterAction = 'skipped-notebook-has-content';
      else {
        writes.push(plannedWrite(workspace, masterIndex, emptyMasterIndexText()));
        masterAction = 'created';
      }
    }
    files.push({ file: 'notebook/_master-index.md', action: masterAction });
  }

  return {
    schema: 1,
    operation: 'Plan a Library',
    workspace,
    id,
    registry_root: options.registryRoot ?? null,
    program_root: render,
    directories: directories.filter((directory) => !fs.existsSync(directory)),
    // A FILE ALREADY HOLDING WHAT IT WOULD BE GIVEN IS NOT A WRITE: a re-run of init rewrites nothing.
    writes: writes.filter((write) => write.old_sha256 !== write.new_sha256),
    result: {
      status: alreadyInitialised ? 'already_initialized' : 'initialized',
      workspace,
      id,
      marker,
      backend: String(markerContent['backend']),
      writable,
      files,
      ...(codexUserConfigNote !== null ? { codex_user_config: codexUserConfigNote } : {}),
      ...(codexUserConfigSkipped.length ? { codex_user_config_skipped: codexUserConfigSkipped as unknown as PsJsonValue } : {}),
      ...(skillFiles.length || skillLeft.length ? { skill: { files: skillFiles.map((plan) => ({ file: plan.name, action: plan.action, ...(plan.action === 'removed' ? { before: JSON.parse(plan.content!) } : {}) })), left: skillLeft } as unknown as PsJsonValue } : {}),
      ...(connectionRecorded !== null
        ? {
            connection: connectionRecorded as PsJsonValue,
            connection_note:
              "The endpoint is recorded as this local Library's Basic Memory connection, in its marker, and not checked: run " +
              '`library basic-memory setup` to check it live and choose its collection from the server. The Library itself stays local.',
          }
        : {}),
    },
  };
}

/** One file a plan writes: where, its content now (null when absent), and what it will hold. */
export interface PlannedWrite {
  /** Relative to the Library, forward-slashed. */
  relative: string;
  path: string;
  old_sha256: string | null;
  /** The previous text, kept so an undo can restore it (step 2's recovery); null for a file the plan creates. */
  old_text: string | null;
  /**
   * THE PREVIOUS BYTES, when they are not text (PLAN-one-upgrade.md r6 amendment 1): `old_text` decodes as UTF-8, which
   * cannot hold a PNG, so a file whose bytes do not survive that round trip keeps them here, base64, byte for byte.
   */
  old_base64?: string;
  new_sha256: string;
  content: string;
}

export interface LibraryInitPlan {
  schema: 1;
  operation: 'Plan a Library';
  workspace: string;
  id: string;
  registry_root: string | null;
  program_root: string;
  directories: string[];
  writes: PlannedWrite[];
  result: Record<string, PsJsonValue>;
}

function sha256Of(bytes: Buffer | string): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function currentSha(file: string): string | null {
  try {
    return fs.statSync(file).isFile() ? sha256Of(fs.readFileSync(file)) : null;
  } catch {
    return null;
  }
}

/** Whether these bytes are text: they decode as UTF-8 and encode back to themselves. */
function isUtf8Text(bytes: Buffer): boolean {
  return Buffer.from(bytes.toString('utf8'), 'utf8').equals(bytes);
}

function plannedWrite(workspace: string, file: string, content: string): PlannedWrite {
  const old = currentSha(file);
  const oldBytes = old === null ? null : fs.readFileSync(file);
  return {
    relative: path.relative(workspace, file).replace(/\\/g, '/'),
    path: file,
    old_sha256: old,
    old_text: oldBytes === null ? null : oldBytes.toString('utf8'),
    ...(oldBytes !== null && !isUtf8Text(oldBytes) ? { old_base64: oldBytes.toString('base64') } : {}),
    new_sha256: sha256Of(Buffer.from(content, 'utf8')),
    content,
  };
}

/** A file's bytes, or null when there is no file. */
function fileBytesIfPresent(file: string): Buffer | null {
  try {
    return fs.statSync(file).isFile() ? fs.readFileSync(file) : null;
  } catch {
    return null;
  }
}

/**
 * THE SHELF WRITERS, RUN ON A SCRATCH COPY. The Library's `shelf/` is copied to a temporary folder, the writers run
 * there, and every file that is new or different (and every folder that is new) becomes a planned write against the
 * Library. The render lock the writers take lives under the scratch copy's `internal/`, which is not planned.
 */
function scratchShelfWrites(workspace: string, programRoot: string, run: (scratch: string) => void): { writes: PlannedWrite[]; directories: string[] } {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'deskpost-plan-'));
  try {
    const realShelf = path.join(workspace, 'shelf');
    if (fs.existsSync(realShelf)) fs.cpSync(realShelf, path.join(scratch, 'shelf'), { recursive: true });
    else fs.mkdirSync(path.join(scratch, 'shelf'));
    run(scratch);
    const writes: PlannedWrite[] = [];
    const directories: string[] = [];
    const walk = (relative: string): void => {
      for (const item of fs.readdirSync(path.join(scratch, relative), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
        const child = path.join(relative, item.name);
        const real = path.join(workspace, child);
        if (item.isDirectory()) {
          if (!fs.existsSync(real)) directories.push(real);
          walk(child);
          continue;
        }
        // COMPARED AS BYTES (PLAN-one-upgrade.md r6 amendment 1). Read as UTF-8, a PNG the writers never touched came
        // back as different bytes and was planned as a change, overwriting it with the decoded text. Only a file the
        // writers actually changed is planned, and a writer writes text.
        const bytes = fs.readFileSync(path.join(scratch, child));
        const realBytes = fileBytesIfPresent(real);
        if (realBytes !== null && realBytes.equals(bytes)) continue;
        if (!isUtf8Text(bytes)) {
          throw new Error(`the Shelf writers left ${child.replace(/\\/g, '/')} as bytes that are not text, so init cannot plan it; nothing has been written.`);
        }
        writes.push(plannedWrite(workspace, real, bytes.toString('utf8')));
      }
    };
    walk('shelf');
    return { writes, directories };
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

/**
 * THE THREE-STATE RULE (PLAN-install-onboarding.md step 2's Place and step 6's Apply). Each planned file is compared
 * with the plan: still its old state, so it is written; already its new state, so it is done (a crash after the write);
 * anything else, so the whole apply refuses, naming every such file, BEFORE anything is written.
 */
export function libraryPlanConflicts(plan: LibraryInitPlan): string[] {
  const conflicts: string[] = [];
  for (const write of plan.writes) {
    const now = currentSha(write.path);
    if (now === write.old_sha256 || now === write.new_sha256) continue;
    conflicts.push(`${write.relative} (${now === null ? 'removed' : 'changed'} since it was planned)`);
  }
  return conflicts;
}

/**
 * THE BOOKS INIT MAKES HAVE A DISCOVERY MANIFEST (kickoffs/s150 row 1). The plan makes them in a scratch copy, whose
 * `internal/` is not planned, so the manifest `createShelfBook` commits there never reaches the Library. Once the plan's
 * writes are in, each standard Book with no stored manifest gets its first generation here, in the Library itself,
 * through the mutation window `shelf rebuild` uses. Every standard Book is looked at, not only those this plan created,
 * so an init cut short after its writes is finished by the next one. A failure leaves the Book standing and never fails
 * init: doctor's `shelf.books-have-manifests` then names the rebuild that repairs it. A dirty manifest is a writer's.
 */
function commitStandardBookManifests(plan: LibraryInitPlan): void {
  const files = (plan.result['files'] ?? []) as unknown as { file: string; action: string }[];
  for (const { file } of files) {
    const slug = /^shelf\/([a-z0-9][a-z0-9-]*)$/.exec(file)?.[1];
    if (slug === undefined || isBookLockHeld(plan.workspace, `shelf/${slug}`)) continue;
    if (getStoredBookManifest(plan.workspace, slug).status !== 'missing') continue;
    let lock: BookLock | null = null;
    try {
      const book = getShelfBook(plan.workspace, slug);
      lock = enterBookLock(plan.workspace, book.bookRoot);
      completeBookMutation(enterBookMutation({ workspace: plan.workspace, slug, bookRoot: book.bookRoot, reason: 'library init', lock }));
    } catch {
      // The Book stands; doctor names `shelf rebuild <slug>`.
    } finally {
      exitBookLock(lock);
    }
  }
}

/** Compare real paths, including the existing ancestor of a registry not created yet. */
export function skipTemporaryRegistration(workspace: string, root?: string): boolean {
  const real = (value: string): string => {
    try { return fs.realpathSync(value); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      return path.join(real(path.dirname(value)), path.basename(value));
    }
  };
  const temp = real(os.tmpdir());
  const inside = (value: string): boolean => {
    const target = real(path.resolve(value));
    const relative = path.relative(process.platform === 'win32' ? temp.toLowerCase() : temp,
      process.platform === 'win32' ? target.toLowerCase() : target);
    return relative === '' || (!path.isAbsolute(relative) && relative !== '..' && !relative.startsWith('..' + path.sep));
  };
  return inside(workspace) && !inside(registryPath(root));
}

/** Write exactly what a plan lists, under the three-state rule, then register the Library. Re-running it finishes it. */
export function applyLibraryInit(plan: LibraryInitPlan, options: { makeDefault?: boolean } = {}): Record<string, unknown> {
  // THE CONFLICT CHECK AND THE WRITES ARE ONE STEP UNDER THE MARKER LOCK (kickoffs/s161 row 1), so no other marker writer
  // can land between the check that the marker is as planned and its replacement.
  const written = withMarkerLock(plan.workspace, () => {
    const conflicts = libraryPlanConflicts(plan);
    if (conflicts.length) {
      throw new Error(
        `the Library at ${plan.workspace} changed after it was planned, so nothing was written: ${conflicts.join('; ')}. ` +
          'Plan it again to see what would change now.',
      );
    }
    // Recheck the whole retired folder before any mutation, including links and extra reader files.
    const retired = ((plan.result['skill'] as { files?: { file: string; action: string; before?: Record<string, string> }[] } | undefined)?.files ?? []).filter(file => file.action === 'removed');
    for (const item of retired) {
      if (!/^\.(agents|claude)\/skills\/save$/.test(item.file) || !item.before) throw Error('Invalid retired skill plan.');
      const folder = path.join(plan.workspace, ...item.file.split('/')), actual: Record<string, string> = {};
      let current = plan.workspace;
      for (const component of item.file.split('/')) { current = path.join(current, component); if (fs.lstatSync(current).isSymbolicLink()) throw Error('Retired skill folder changed after planning.'); }
      const walk = (root: string) => { for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
        const file = path.join(root, entry.name);
        if (fs.lstatSync(file).isSymbolicLink()) throw Error('Retired skill folder changed after planning.');
        if (entry.isDirectory()) { actual[path.relative(folder, file).replace(/\\/g, '/') + '/'] = 'directory'; walk(file); }
        else if (entry.isFile()) actual[path.relative(folder, file).replace(/\\/g, '/')] = createHash('sha256').update(fs.readFileSync(file)).digest('hex');
        else throw Error('Retired skill folder changed after planning.');
      } }; walk(folder);
      if (Object.keys(actual).length !== Object.keys(item.before).length || Object.entries(actual).some(([name, hash]) => item.before![name] !== hash)) throw Error('Retired skill folder changed after planning; nothing was written.');
    }
    ensureDirectory(plan.workspace);
    for (const directory of plan.directories) ensureDirectory(directory);
    // A FIXTURE SWITCH, for kernel self-test section 107 and nothing else, as LIBRARY_IMPORT_FAULT_AFTER is for section 43:
    // the apply stops before its (n+1)th write, as a crash would, so every write boundary can be proved finishable.
    const fault = Number((process.env['LIBRARY_INIT_FAULT_AFTER'] ?? '').trim() || NaN);
    let count = 0;
    for (const write of plan.writes) {
      if (currentSha(write.path) === write.new_sha256) continue;
      if (count === fault) throw new Error(`FAULT INJECTED after ${count} write(s) (a real run never reaches this).`);
      ensureDirectory(path.dirname(write.path));
      writeAtomicText(write.path, write.content);
      count += 1;
    }
    for (const item of retired) fs.rmSync(path.join(plan.workspace, ...item.file.split('/')), { recursive: true });
    return count;
  });
  const fault = Number((process.env['LIBRARY_INIT_FAULT_AFTER'] ?? '').trim() || NaN);
  // The same switch at its last boundary: every write made, no manifest committed (section 360).
  if (written === fault) throw new Error(`FAULT INJECTED after ${written} write(s), before the Books' manifests (a real run never reaches this).`);
  commitStandardBookManifests(plan);
  // THE REGISTRY IS MERGED WHEN THE PLAN IS APPLIED, NOT FROZEN WITH IT: another Library registered meanwhile is not a
  // conflict, and registering is the same answer however often it runs.
  const registration = skipTemporaryRegistration(plan.workspace, plan.registry_root ?? undefined)
    ? { path: registryPath(plan.registry_root ?? undefined), action: 'skipped-temporary' }
    : registerWorkspace(plan.workspace, plan.id, plan.registry_root ?? undefined, options.makeDefault === true);
  const result = plan.result;
  return {
    status: result['status'],
    workspace: result['workspace'],
    id: result['id'],
    marker: result['marker'],
    backend: result['backend'],
    writable: result['writable'],
    registry: registration.path,
    registration: registration.action,
    files: result['files'],
    ...('skill' in result ? { skill: result['skill'] } : {}),
    ...('codex_user_config' in result ? { codex_user_config: result['codex_user_config'] } : {}),
    ...('codex_user_config_skipped' in result ? { codex_user_config_skipped: result['codex_user_config_skipped'] } : {}),
    ...('connection' in result ? { connection: result['connection'], connection_note: result['connection_note'] } : {}),
    ...(written !== plan.writes.length ? { resumed: plan.writes.length - written } : {}),
  };
}

/**
 * `library init`: plan the Library, then apply the plan. One code path, so the installer's planner is the same init.
 * Returns the result and every file its plan wrote, Library-relative. The list is kept out of the result, which the
 * acceptance matrix compares with the oracle's, and feeds init's human line: a refresh whose only writes are the Skill
 * copy and the marker's program_version is still a refresh (S65, the Report Inbox's S62 note).
 */
export function runLibraryInit(options: InitOptions): { result: Record<string, unknown>; written: string[] } {
  const plan = planLibraryInit(options);
  // THE FIRST LIBRARY IS THE DEFAULT, however it was made (post-build inspection #6): `setup` marked one and `init` did
  // not, so a Library made with `init` was never the one bare `deskpost` opened from anywhere. Never replaces a default.
  // A KEPT DEFAULT IS SAID (kickoffs/s146 row 1): `default_kept` names the other Library that stays the default.
  const live = liveDefaultLibrary(plan.registry_root ?? undefined);
  const result = applyLibraryInit(plan, { makeDefault: !live.live });
  if (live.live && live.root !== null && live.root.toLowerCase() !== plan.workspace.toLowerCase()) result['default_kept'] = live.root;
  return { result, written: plan.writes.map((write) => write.relative) };
}

/** Whether the registry already marks a default Library that is still there, and its folder (null when unreadable). */
function liveDefaultLibrary(root?: string): { live: boolean; root: string | null } {
  try {
    const document = JSON.parse(readTextIfPresent(registryPath(root))?.trim() || '{}') as { workspaces?: unknown };
    for (const row of Array.isArray(document.workspaces) ? document.workspaces : []) {
      if (!isPlainObject(row) || row['default'] !== true) continue;
      const folder = toWorkspaceRoot(String(row['path'] ?? ''));
      if (folder !== null && fs.existsSync(path.join(folder, '.library', 'workspace.json'))) return { live: true, root: folder };
    }
    return { live: false, root: null };
  } catch {
    return { live: true, root: null };
  }
}

function randomGuid(): string {
  return (globalThis.crypto as { randomUUID(): string }).randomUUID();
}

if (process.argv[2] === '--checkout-codex' && process.argv[1] &&
    path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  try {
    const { values } = parseArgs({ args: process.argv.slice(3), options: {
      'mcp-url': { type: 'string' }, 'collection-id': { type: 'string' },
      'shared-collection-root': { type: 'string' }, 'no-basic-memory': { type: 'boolean' },
    } });
    const root = fileURLToPath(new URL('../..', import.meta.url));
    const result = runCodexCheckoutInit(root, {
      mcpUrl: values['mcp-url'], collectionId: values['collection-id'],
      sharedRoot: values['shared-collection-root'], noBasicMemory: values['no-basic-memory'],
    });
    console.log(JSON.stringify(result));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
