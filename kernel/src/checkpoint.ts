/** Shared save/closeout state and checks. Harnesses supply observations, never completion claims. */
import { createHash, randomUUID } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { requireWorkspace, readMarker } from './workspace.ts';
import { clearJournalWriteNotes, setJournalWriteNotes, writingSeat } from './journal.ts';
import { parseArguments } from './argv.ts';
import { argumentTable, commandAction } from './verbs.ts';
import { resolveContentPath, takeContentPathNote } from './contentpath.ts';
import { journalInvocation } from './hubedit.ts';
export type CheckpointKind = 'save' | 'closeout';
export type OpenItem = { kind: 'book' | 'hub'; name: string; where?: string; root?: string };
export type CheckpointWrite = { kind: 'book' | 'hub' | 'report' | 'notebook'; name: string; page: string; where?: string; at: number; title?: string };
export type CheckpointTrouble = { id: string; text: string; at: number };
export type CheckpointRequest = {
  id: string; kind: CheckpointKind; at: number; since: number | null; open: OpenItem[];
  hub: string | null; trouble: string[]; turn?: string; writeCount?: number; troubleIds?: string[];
  pendingReports?: string[];
  decided?: 'tidied' | 'declined' | 'tidy-refused';
};
export type CheckpointState = {
  schema: 1; seatId: string; conversation: string; tracking: boolean;
  writes: CheckpointWrite[]; seen: string[]; trouble: CheckpointTrouble[];
  request: CheckpointRequest | null; savedAt: number | null; savedWrites: number; closedOutAt?: number | null;
  saveState: 'none' | 'asked' | 'saved' | 'gaps' | 'waits';
  closeout: 'none' | 'asked' | 'done' | 'gaps' | 'waits' | 'stale';
  gaps: string[]; waits: string[]; saveGaps: string[]; saveWaits: string[]; turnsSince: number;
  ledgerSeen?: string[]; ledgerGaps?: string[];
};

export function emptyCheckpoint(conversation: string, seatId = ''): CheckpointState {
  return { schema: 1, seatId, conversation, tracking: false, writes: [], seen: [], trouble: [],
    request: null, savedAt: null, savedWrites: 0, closedOutAt: null, saveState: 'none', closeout: 'none',
    gaps: [], waits: [], saveGaps: [], saveWaits: [], turnsSince: 0 };
}

export function itemKey(kind: string, name: string, where?: string): string {
  return `${kind}:${name}${kind === 'book' && where ? '@' + where.toLowerCase() : ''}`;
}
export function openSignature(open: readonly OpenItem[]): string {
  return JSON.stringify(open.map(o => itemKey(o.kind, o.name, o.where) + (o.root ? ':' + o.root : '')).sort());
}
export function beginCheckpoint(state: CheckpointState, request: CheckpointRequest): CheckpointState {
  if (state.request) throw Error(`A ${state.request.kind} request is waiting; check or cancel it first.`);
  return { ...state, request: { ...request, open: request.open.map(o => ({ ...o })),
    trouble: [...request.trouble], troubleIds: state.trouble.filter(t => request.trouble.includes(t.text)).map(t => t.id), writeCount: state.writes.length },
    ...(request.kind === 'save' ? { saveState: 'asked' as const } : { closeout: 'asked' as const }) };
}
export function cancelCheckpoint(state: CheckpointState): CheckpointState {
  if (!state.request) return state;
  return { ...state, request: null, ...(state.request.kind === 'save'
    ? { saveState: state.savedAt === null ? 'none' as const : 'saved' as const }
    : { closeout: 'none' as const, closedOutAt: null }) };
}
export function observeCheckpoint(state: CheckpointState, writes: CheckpointWrite[], eventId?: string): CheckpointState {
  if (eventId && state.seen.includes(eventId)) return state;
  return { ...state, tracking: true, writes: [...state.writes, ...writes],
    seen: eventId ? [...state.seen, eventId] : state.seen,
    closeout: writes.length && ['done', 'gaps', 'waits'].includes(state.closeout) ? 'stale' : state.closeout };
}

export type Verdict = { verdict: 'updated' | 'nothing new' | 'needs update' | 'waits for eric'; detail: string };
export type ReportsVerdict = { verdict: 'filed' | 'none'; detail: string };
function lastBlock(answer: string, fence: CheckpointKind): string | undefined {
  return [...answer.matchAll(new RegExp('```' + fence + String.raw`\s*\r?\n([\s\S]*?)` + '```', 'g'))].at(-1)?.[1];
}
// The prompt's "book slug (location)" and the legacy "book slug@location" name the same verdict.
const VERDICT_LABEL = /^\s*(?:(book|hub)\s+([^:\s@]+)(?:@([^:\s]+(?:,[ \t]+archived)?))?(?:[ \t]+\(([^():\r\n]+)\))?|(reports))\s*:/i;
function verdictKey(label: RegExpExecArray): string | undefined {
  if (label[5]) return 'reports';
  const kind = label[1]!.toLowerCase();
  const legacy = label[3]?.toLowerCase(), location = label[4]?.trim().toLowerCase();
  if (kind === 'hub' && (legacy || location)) return undefined;
  if (legacy && location && legacy !== location) return undefined;
  const where = location ?? legacy;
  return itemKey(kind, label[2]!, where);
}

export function parseCloseoutBlock(answer: string, fence: CheckpointKind = 'closeout'): Map<string, Verdict> | null {
  const body = lastBlock(answer, fence);
  if (body === undefined) return null;
  const values = new Map<string, Verdict>();
  for (const line of body.split(/\r?\n/)) {
    const label = VERDICT_LABEL.exec(line);
    if (!label || label[5]) continue;
    const key = verdictKey(label);
    if (!key) continue;
    const m = /^\s*(updated|nothing new|needs update|waits for (?:eric|approval))\b\s*:?\s*(.*)$/i.exec(line.slice(label[0].length));
    if (!m) continue;
    const word = m[1]!.toLowerCase();
    values.set(key, { verdict: (word.startsWith('waits') ? 'waits for eric' : word) as Verdict['verdict'], detail: m[2]!.trim() });
  }
  return values;
}
export function parseReportsLine(answer: string, fence: CheckpointKind = 'closeout'): ReportsVerdict | null {
  const body = lastBlock(answer, fence);
  if (body === undefined) return null;
  for (const line of body.split(/\r?\n/)) {
    const m = /^\s*reports\s*:\s*(filed|none)\b\s*:?\s*(.*)$/i.exec(line);
    if (m) return { verdict: m[1]!.toLowerCase() as ReportsVerdict['verdict'], detail: m[2]!.trim() };
  }
  return null;
}
const WAITS_NOTE = /(?<!\b(?:what|which|that|nothing) )\bwait(?:s|ing)? (?:for|on) (?:(?:eric'?s?|your) (?:yes|approval|ok|answer|decision|sign-off)\b|approval\b|eric\b(?!'?s\b))|\b(?:needs|pending|until|awaiting|awaits) (?:your|eric'?s) (?:yes|approval|ok)\b/i;
export function isWaiting(v: Verdict): boolean { return v.verdict === 'waits for eric' || WAITS_NOTE.test(v.detail); }

/** Consumes exactly one pending request; a wrong identity leaves it available for cancellation. */
export function checkCheckpoint(state: CheckpointState, id: string, answer: string, open: readonly OpenItem[], at: number, turn?: string): CheckpointState {
  const r = state.request;
  if (!r || r.id !== id) throw Error('No matching pending checkpoint request; completed requests cannot be replayed.');
  if (r.turn !== undefined && r.turn !== turn) throw Error('The answer belongs to a different turn.');
  const gaps: string[] = [], waits: string[] = [];
  gaps.push(...(state.ledgerGaps ?? []));
  if (!state.tracking) gaps.push('Tool-result tracking has not begun.');
  if (openSignature(open) !== openSignature(r.open)) gaps.push('The open Books and Hubs changed after the request.');
  const values = parseCloseoutBlock(answer, r.kind);
  if (!values) gaps.push(`The answer had no \`\`\`${r.kind} block.`);
  else {
    const body = lastBlock(answer, r.kind)!;
    const keys = body.split(/\r?\n/).flatMap(line => {
      const label = VERDICT_LABEL.exec(line);
      const key = label && verdictKey(label);
      return key ? [key.toLowerCase()] : [];
    });
    if (new Set(keys).size !== keys.length) gaps.push('The block has duplicate verdict lines.');
    const reports = parseReportsLine(answer, r.kind);
    const hadTrouble = r.trouble.length > 0 || (r.kind === 'closeout' && state.trouble.length > 0);
    const reportWrites = state.writes.filter((w, i) => w.kind === 'report' && (r.kind === 'save'
      ? i >= (r.writeCount ?? 0) && w.at >= r.at : i >= state.savedWrites));
    const filed = reportWrites.length > 0;
    if (!reports && (r.kind === 'closeout' || r.trouble.length)) gaps.push('Reports: no reports line.');
    else if (reports?.verdict === 'filed' && !filed) gaps.push('Reports: said filed, but no Report was seen for this checkpoint.');
    else if (reports?.verdict === 'none' && hadTrouble && !filed && !reports.detail) gaps.push('Reports: none, but Library commands failed and no reason was given.');
    for (const o of r.open) {
      const label = `${o.kind === 'book' ? 'Book' : 'Hub'} ${o.name}${o.where ? ' (' + o.where + ')' : ''}`;
      const base = itemKey(o.kind, o.name), key = itemKey(o.kind, o.name, o.where);
      const ambiguous = r.open.filter(other => itemKey(other.kind, other.name) === base).length > 1;
      const v = values.get(key) ?? (!ambiguous ? values.get(base) : undefined);
      if (!v) { gaps.push(`${label}: ${ambiguous && values.has(base) ? 'ambiguous location' : 'no verdict'}.`); continue; }
      if (v.verdict === 'needs update') gaps.push(`${label}: still needs an update.`);
      if (isWaiting(v)) waits.push(`${label}${v.detail ? ': ' + v.detail : ''}`);
      if (v.verdict === 'updated') {
        const written = state.writes.filter((w, i) => i >= state.savedWrites && w.kind === o.kind && w.name === o.name && (!o.where || w.where === o.where.toLowerCase()));
        if (!written.length) gaps.push(`${label}: said updated, but no successful write since the last clean save.`);
        else {
          const token = v.detail.split(/[\s(;,:]/)[0]?.replace(/[.,;]+$/, '');
          const page = token?.replace(/^`|`$/g, '').replace(/\.md$/, '');
          const detail = v.detail.replace(/^`(.*)`$/s, '$1');
          const path = v.detail.startsWith('`') ? /^`([^`]+)`/.exec(v.detail)?.[1] : token;
          const canonical = [canonicalWrite(page, at), canonicalWrite(path, at)];
          const matches = written.some(w => {
            const named = page === w.page || (detail.startsWith(w.page) &&
              /^(?:$|[\s,;]|\.(?:$|\s))/.test(detail.slice(w.page.length)));
            return named || canonical.some(target => target && target.kind === w.kind && target.name === w.name &&
              target.page === w.page && target.where === w.where);
          });
          if (!matches) gaps.push(`${label}: named page does not match a successful write.`);
        }
      }
      if (r.kind === 'save' && o.kind === 'hub' && o.name === r.hub && v.verdict === 'nothing new' && !v.detail && state.savedAt === null && state.turnsSince > 0)
        gaps.push(`${label}: nothing new on the first save after work, with no reason.`);
    }
    if (r.kind === 'save' && r.hub === null) gaps.push("This seat's Hub is not open, so Now and Next were not saved.");
  }
  const clean = !gaps.length && !waits.length;
  return { ...state, request: null,
    ...(r.kind === 'save' ? { saveState: gaps.length ? 'gaps' as const : waits.length ? 'waits' as const : 'saved' as const, saveGaps: gaps, saveWaits: waits }
      : { closeout: gaps.length ? 'gaps' as const : waits.length ? 'waits' as const : 'done' as const, gaps, waits }),
    ...(clean && r.kind === 'closeout' ? { closedOutAt: at } : {}),
    ...(clean ? { savedAt: at, savedWrites: state.writes.length, saveState: 'saved' as const, saveGaps: [], saveWaits: [], turnsSince: 0,
      trouble: state.trouble.filter(t => !(r.troubleIds ?? []).includes(t.id)) } : {}) };
}

/** Read-only display words; an older record never acquires a guessed closeout age. */
export function checkpointView(state: CheckpointState, now: number): { save: string; closeout: string } {
  const age = (at: number): string => {
    if (!Number.isFinite(at) || at > now) return 'unknown';
    const minutes = Math.floor((now - at) / 60000);
    return minutes >= 1440 ? `${Math.floor(minutes / 1440)} d` : minutes >= 60 ? `${Math.floor(minutes / 60)} h` : minutes >= 1 ? `${minutes} min` : '<1 min';
  };
  return {
    save: ['asked', 'gaps', 'waits'].includes(state.saveState) ? state.saveState : state.savedAt === null ? 'unsaved' : `saved ${age(state.savedAt)}`,
    closeout: state.closeout === 'done' && typeof state.closedOutAt === 'number' && Number.isFinite(state.closedOutAt)
      ? `done ${age(state.closedOutAt)}` : state.closeout,
  };
}

/** R9: last-save information is built from observed writes, never the assistant's claims. */
export function checkpointPrompt(request: CheckpointRequest, state?: CheckpointState, harness: '/' | '$' = '/'): string {
  const displayed = request.open.map(o => request.open.filter(p => p.kind === o.kind && p.name === o.name).length > 1 && o.where ? {...o,name:o.name+'@'+o.where} : o);
  const command = (text: string) => text.replaceAll('/closeout', harness + 'closeout').replaceAll('/save', harness + 'save');
  if (request.kind === 'save') return command(saveText(displayed, 'this seat', request.hub, request.trouble,
    request.since === null ? 'this session began' : 'the last save'));
  const since = state && state.savedAt !== null ? [
    `Last clean save: ${Math.max(0, Math.floor((request.at - state.savedAt) / 1000))}s ago.`,
    state.writes.length > state.savedWrites ? `Written since then: ${[...new Set(state.writes.slice(state.savedWrites).map(w => `${w.kind === 'hub' ? 'Hub' : 'Book'} ${w.name}`))].join(', ')}.` : 'Nothing has been written since then.',
    'An item saved then with nothing written since is "nothing new: saved at the last save"; "updated" needs a write since the save.',
  ].join(' ') : null;
  const writes = state?.writes.slice(state.savedWrites) ?? [];
  let text = fillText(displayed, request.hub, request.trouble, 0, since);
  if (request.decided) text = text.replace('close what is done (`hub edit --mode close-item`) and ', '');
  return command(text) + '\n' + [
    ...writes.map(w => `Recorded write: ${w.kind} ${w.name}${w.where ? '@' + w.where : ''} ${w.page}.`),
    ...displayed.filter(o => !writes.some(w => w.kind === o.kind && w.name === o.name && (!o.where || w.where === o.where)))
      .map(o => `${o.kind} ${o.name}: nothing new: no write recorded`),
    ...(state?.ledgerGaps?.length ? ['The write list is incomplete:', ...state.ledgerGaps,
      ...new Set(state.trouble.flatMap(trouble => writers(trouble.text).map(hint => `Shell hint only: ${hint.kind} ${hint.name ?? 'unknown target'}.`)))] : []),
    ...(request.pendingReports ?? []).map(title => `Pending Report filed this conversation: ${title}`),
    'Use the closeout skill to finish this checkpoint.',
  ].join('\n');
}

export const FILL_MARKER = 'Closeout before /clear.';
export const SAVE_MARKER = 'Save point, continuing.';
/** Request words from the procedure letter; checking rules still follow the mod (C21 standing answer 8). */
export function reportsStep(trouble: readonly string[]): string[] {
  return [
    '1. **Reports first** (Eric: Reports from seats matter most). Look back over the whole session for anything that went wrong with Deskpost or the Library: a command that failed or refused when it should not have, a wrong or confusing message, a guard that fired wrongly, a missing verb or tool, a workaround you used, or wrong docs or Skill text. File each one not already filed: `library capture reports --title "<what broke>" --content-path <file>`, with the failing command and its output. File a suspected defect too, titled "Suspected: ...". Your own slips (a typo, a wrong flag you then fixed) are not Reports. List every Library command that ended in an error this session and say, for each, defect or your own mistake.',
    ...trouble.map(t => `- ${t}`),
  ];
}

/** Letter steps 1-5, with this request's open items, seat Hub and examples substituted. */
export function fillText(
  open: readonly OpenItem[],
  seatHub: string | null,
  trouble: readonly string[] = [],
  _upkeepItems = 0,
  lastSave: string | null = null,
): string {
  const lines = open.map(o => `- ${o.kind === 'book' ? 'Book' : 'Hub'} ${o.name}${o.where ? ` (${o.where})` : ''}`);
  const example = open.slice(0, 2).map(o => o.kind === 'hub' && o.name === seatHub
    ? `hub ${o.name}: updated _project (Now, Next)` : `${o.kind} ${o.name}: nothing new: read only`);
  return [
    FILL_MARKER,
    ...reportsStep(trouble),
    ...(lastSave === null ? [] : [lastSave]),
    '2. **Each open Book and Hub** (`library desk` names them): check that this session\'s work is saved where the next session will find it, and make any missing update. Give each one verdict:',
    ...lines,
    '   - `updated <page>`: only for a write the program recorded for this conversation. A preflight is not a write.',
    '   - `nothing new: <why>`.',
    '   - `needs update`: then make the update before you answer, and answer `updated`.',
    '   - `waits for Eric: <what needs his yes>`: for a gated edit you could not make. Never write "updated" with a note that it still waits.',
    '   - A Hub that belongs to another seat: answer `updated <page>` only for a write already made there within this seat\'s permissions; otherwise answer `nothing new` and say where the work went. This closeout gives no permission to write there.',
    seatHub
      ? `3. **Your own Hub** (\`${seatHub}\`): close what is done (\`hub edit --mode close-item\`) and add pointers only to \`## Now\` and \`## Next\`, so a fresh session can resume from the Hub alone.`
      : '3. This seat\'s Hub is not open, so Now and Next cannot be updated. Say where the next session should resume from.',
    '4. **End with a fenced block**, one reports line, then one line per open Book and Hub:',
    '```closeout',
    'reports: none: <why>',
    ...example,
    '```',
    '5. **After the block**, only if something is stuck: a list headed `Needs you (<count>):`, one numbered line per item, saying what is stuck and exactly what Eric should answer ("yes", "no" or "retry"). Leave it out when nothing needs him.',
  ].join('\n');
}

export const NEEDS_YOU_RULE =
  'If any item waits for Eric\'s yes or could not be done, add a list after the block headed "Needs you (<count>):", one numbered line per item: what is stuck, and exactly what Eric should answer (for example "yes" or "no", or "retry"). Leave it out when nothing needs him.'

/**
 * An update that needs Eric's yes (a gated edit) cannot be made before the
 * answer, so it gets its own verdict. Live, 2026-10-04: deskpost-desk answered
 * "updated ...; Now's entry waits for Eric's yes", and the row went green.
 */
export const WAITS_RULE =
  'An update you could not make because it needs Eric\'s yes (a gated edit) is answered "waits for Eric: <what needs his yes>", never "updated" with a note.'


export const REPORTS_EARLIER_RULE =
  'A Report you already filed earlier this session for one of these is not filed again: answer "none" and name it, like `reports: none: filed earlier, "<title>"`.'

/**
 * The save request, sent as the plugin (framed, never asUser). The brevity
 * rule comes first and last; the Reports step only when Library commands
 * failed (decision 1); the block is ```save in /closeout's format.
 */
export function saveText(
  open: readonly OpenItem[],
  seat: string | null,
  seatHub: string | null,
  trouble: readonly string[],
  since: string,
): string {
  const lines = open.map(o => `- ${o.kind === 'book' ? 'Book' : 'Hub'} ${o.name}${o.where ? ` (${o.where})` : ''}`)
  const example = [
    ...(trouble.length > 0 ? ['reports: filed "<title>"'] : []),
    ...open.slice(0, 2).map(o =>
      o.kind === 'hub' && o.name === seatHub ? `hub ${o.name}: updated _project (Now, Next)`
        : o.kind === 'hub' ? `hub ${o.name}: nothing new: read only` : `book ${o.name}: nothing new: no work for this Book since ${since}`,
    ),
  ]
  return [
    `Eric ran /save. ${SAVE_MARKER}`,
    // Live, 2026-10-04: a seat fresh from a long job answered in one status line with no block.
    'This is a checked save, not a status question: go through each item below, make any write it needs, then answer with the ```save block. The block is required, even when every item is "nothing new". Keep it short; this is not a wrap-up.',
    ...(trouble.length > 0
      ? [
          'Reports: these Library commands ended in an error this session. For each, decide: a defect (file it to the Report Inbox now, with the failing command and its output: `library capture reports --title "<what broke>" --content-path <file>`), or your own mistake?',
          ...trouble.map(t => `- ${t}`),
          REPORTS_EARLIER_RULE,
        ]
      : []),
    ...(open.length > 0
      ? [
          `For each open Book and Hub below: is the work since ${since} saved where the next session will find it? If not, make that update now.`,
          ...lines,
          'For each, answer "updated" (name the page), "nothing new" (say why), or "needs update". A Hub that belongs to another seat: answer "updated" (name the page) only for a write already made there within this seat\'s permissions; otherwise answer "nothing new" and say where the work went. This save gives no permission to write there.',
          WAITS_RULE,
        ]
      : []),
    ...(seatHub
      ? [`In this seat's Hub (${seatHub}), close what is done (hub edit --mode close-item) and add pointers only to Now and Next, so a fresh session could resume from it alone. If nothing changed since ${since}, skip it and answer "nothing new" with that reason.`]
      : seat
        ? [`This seat's Hub (${seat}) is not open, so Now and Next cannot be saved.`]
        : []),
    `End with a fenced block: ${trouble.length > 0 ? 'one reports line ("filed" with each title, or "none" with why), then ' : ''}one line per item, like:`,
    '```save',
    ...example,
    '```',
    NEEDS_YOU_RULE,
    'An answer without this block is a failed save. Stop after the block and its "Needs you" list, if any: no summary. Carry on with the same work on the next prompt.',
  ].join('\n')
}



// Writer evidence: decode receipts, then match them against independently parsed writer commands.
type JsonObject = Record<string, unknown>;
function object(value: unknown): JsonObject | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as JsonObject : null;
}

/** All complete top-level documents; braces in JSON strings never terminate a document. */
export function checkpointResults(value: unknown): unknown[] {
  if (Array.isArray(value)) return value.flatMap(checkpointResults);
  const record = object(value);
  if (record) {
    for (const key of ['stdout', 'output', 'text', 'content']) if (record[key] !== undefined) return checkpointResults(record[key]);
    return [record];
  }
  if (typeof value !== 'string') return [];
  try { return checkpointResults(JSON.parse(value)); } catch { /* shell framing surrounds the documents */ }
  const results: unknown[] = [];
  for (let start = 0; start < value.length; start++) {
    if (value[start] !== '{' && value[start] !== '[') continue;
    if(value[start]==='{' && !/^[\s]*["}]/.test(value.slice(start+1))) continue;
    let quoted = false, escaped = false, end = start;
    const stack: string[] = [];
    let malformed = false;
    for (; end < value.length; end++) {
      const ch = value[end];
      if (quoted) { if (escaped) escaped = false; else if (ch === '\\') escaped = true; else if (ch === '"') quoted = false; continue; }
      if (ch === '"') quoted = true;
      else if (ch === '{' || ch === '[') stack.push(ch);
      else if (ch === '}' || ch === ']') {
        if (stack.pop() !== (ch === '}' ? '{' : '[')) { malformed = true; break; }
        if (!stack.length) { end++; break; }
      }
    }
    if (stack.length || malformed || quoted) continue;
    try {
      results.push(...checkpointResults(JSON.parse(value.slice(start, end))));
      start = end - 1;
    } catch { /* Keep scanning after a malformed candidate, including nested starts. */ }
  }
  return results;
}

type Writer = { kind: 'hub' | 'book' | 'capture' | 'letters' | 'triage'; name?: string; page?: string; where?: string };
/** `$name`, `${name}`, `$name.Member` (a loop's `$p.BaseName`), `$(...)` and `%name%` (kickoffs/s180 row 2(h)). */
function variable(value: string | undefined): boolean { return !!value && /^(?:\$(?:\{?[\w:]+\}?(?:\.\w+)*|\(.*\))|%\w+%)$/s.test(value); }
function literal(value: string | undefined): string | undefined { return value && !variable(value) ? value : undefined; }

/** Quoted command text and heredoc bodies are data, never another command. */
function shellStatements(command: string): string[][] {
  const lines = command.split('\n'), safe: string[] = [];
  for (let i=0; i<lines.length; i++) {
    const line = lines[i]!;
    const hereString = /@["']\s*\r?$/.test(line);
    safe.push(hereString ? line.replace(/@["']\s*\r?$/, '') : line);
    const delimiters = [...line.matchAll(/(?<!<)<<(?!<)(-?)\s*(["']?)([A-Za-z_]\w*)\2/g)];
    for (const d of delimiters) while (++i < lines.length) {
      const body = lines[i]!.replace(/\r$/, ''); if ((d[1] ? body.replace(/^\t+/, '') : body) === d[3]) break;
    }
    if (hereString) {
      while (++i < lines.length && !/^["']@/.test(lines[i]!)) { /* PowerShell here-string */ }
      if (i < lines.length) safe.push(lines[i]!.slice(2));
    }
  }
  const text = safe.join('\n'), statements: string[][] = []; let tokens: string[] = [], token='', quote='', escaped=false;
  // Open `${`, `$(`, `@{`, `@(` still in the word, so their closes stay in it too (kickoffs/s180 row 2(h)).
  const held: string[] = [];
  const word = () => { if (token) { tokens.push(token); token=''; } };
  const statement = () => { word(); if(tokens.length) statements.push(tokens); tokens=[]; };
  for (let i=0; i<text.length; i++) {
    const ch=text[i]!;
    if (escaped) { token+=ch; escaped=false; continue; }
    if (quote) { if(ch===quote) quote=''; else if(ch==='`' && quote==='"') escaped=true; else token+=ch; continue; }
    if(ch==='"'||ch==="'") { quote=ch; continue; }
    if((ch==='{'||ch==='(') && (held.length || /[$@]$/.test(token))) { held.push(ch); token+=ch; continue; }
    if(held.length) { if(ch===(held[held.length-1]==='{'?'}':')')) held.pop(); else if(ch==='}'||ch===')') held.length=0; token+=ch; continue; }
    // A block's braces and parentheses end a statement, so `foreach (...) { deskpost ... }` keeps its writer.
    if(ch==='{'||ch==='}'||ch==='('||ch===')') { statement(); continue; }
    if(ch===';'||ch==='\n'||ch==='|'||(ch==='&' && text[i+1]==='&')) { statement(); if(text[i+1]===ch) i++; continue; }
    if(/\s/.test(ch)) word(); else token+=ch;
  }
  statement(); return statements;
}
function libraryStatements(command: string): string[][] {
  return shellStatements(command).flatMap(words => {
    while(words[0]==='&' || /^(?:do|then|else|elif)$/.test(words[0] ?? '') || /^[A-Za-z_]\w*=/.test(words[0] ?? '')) words.shift();
    const exe=words.shift() ?? '';
    if(!/(?:^|[\\/])(?:deskpost|library)(?:\.exe|\.cmd)?$/i.test(exe)) return [];
    if(words[0]==='--workspace') words.splice(0,2);
    if(words.includes('--preflight')) return [];
    return [words];
  });
}
function writers(command: string): Writer[] {
  return libraryStatements(command).flatMap<Writer>(words => {
    const option=(name:string) => literal(words[words.indexOf(name)+1]);
    const opt=(name:string) => words.includes(name) ? option(name) : undefined;
    const [verb,action,name,page]=words;
    if(verb==='hub'&&action==='edit') return [{kind:'hub',name:literal(name)?.replace(/^projects\//,''),page:words.includes('--page') ? opt('--page') : '_project'}];
    if(verb==='book' && ['add-page','replace-page','graduate'].includes(action ?? ''))
      return [{kind:'book',name:literal(name),page:literal(page)?.startsWith('--') ? undefined : literal(page),where:'shelf'}];
    if(verb==='collection' && ['add-page','replace-page'].includes(action ?? ''))
      return [{kind:'book',name:literal(name),page:literal(page)?.startsWith('--') ? undefined : literal(page),where:'collection'}];
    if(verb==='shared' && action==='refresh')
      return [{kind:'book',name:literal(name),page:'_book',where:'shared'}];
    if(verb==='shared' && ['add-page','replace-page'].includes(action ?? ''))
      return [{kind:'book',name:literal(name),page:literal(page)?.startsWith('--') ? undefined : literal(page),where:'shared'}];
    if(verb==='capture') return [{kind:'capture',name:literal(action),where:'shelf'}];
    if(verb==='letters'&&action==='close') return [{kind:'letters',name:'letters',page:literal(name),where:'shelf'}];
    if(verb==='reports'&&action==='amend') return [{kind:'book',name:'reports',page:literal(name),where:'shelf'}];
    if(verb==='triage'&&action==='batch') return [{kind:'triage'}];
    return [];
  });
}

function canonicalWrite(value: unknown, at: number, form?: 'file' | 'deleted'): CheckpointWrite | null {
  if(typeof value!=='string') return null;
  const p=value.replace(/\\/g,'/');
  if(/[\x00-\x1f\x7f]/.test(p) || p.startsWith('/') || /^[A-Za-z]:/.test(p) || p.split('/').some(s=>!s || s==='.' || s==='..')) return null;
  const hub=/^(?:collection\/)?(?:archive\/)?projects\/([a-z0-9][a-z0-9-]*)\/(.+)$/.exec(p);
  if(hub) return {kind:'hub',name:hub[1]!,page:hub[2]!.replace(/\.md$/,''),at};
  const notebook = /^notebook\/(.+)$/.exec(p);
  if (notebook) return { kind: 'notebook', name: 'notebook', page: notebook[1]!.replace(/\.md$/, ''), at };
  const book=/^(shelf(?:\/_archive)?|collection\/(?:books|archive)|books|archive|shared(?:\/archive)?)\/([a-z0-9][a-z0-9-]*)\/(.+)$/.exec(p);
  if(!book) return null;
  const relative = book[3]!;
  const page = form === 'deleted' ? 'deleted:' + relative
    : relative.startsWith('wiki/') && relative.length > 5 ? relative.slice(5).replace(/\.md$/, '')
      : form === 'file' && !relative.startsWith('wiki/') ? 'file:' + relative : null;
  if (!page) return null;
  return {kind:'book',name:book[2]!,page,where:book[1]!.startsWith('shelf')?'shelf':book[1]!.startsWith('collection/')?'collection':'shared',at};
}

/** Receipt decoder alone is useful for fixtures; observation also requires a matching command. */
export function checkpointWrites(value: unknown, at: number): CheckpointWrite[] {
  const r=object(value);
  if(!r || r.written===false || r.preflight===true || r.error || r.refusal) return [];
  if((r.written!==undefined && typeof r.written!=='boolean') || (r.status!==undefined && typeof r.status!=='string')) return [];
  const status=String(r.status ?? '');
  if(['planned','preview','refused','failed','error','unchanged'].includes(status)) return [];
  const shared=r.verdict==='written' && r.shared_library_write===true && typeof r.book==='string' && /^shared\/[a-z0-9][a-z0-9-]*$/.test(r.book);
  if(typeof r.book==='string' && r.book.startsWith('shared/') && !shared) return [];
  if(r.written!==true && !['added','written','captured','closed','amended'].includes(status) && !shared) return [];
  const paths=[r.page_path,r.page,r.note_page];
  if(status==='closed' && typeof r.book==='string' && typeof r.letter==='string') paths.push(r.book+'/wiki/'+r.letter);
  if(status==='amended' && typeof r.book==='string' && typeof r.report==='string') paths.push(r.book+'/wiki/'+r.report);
  if(Array.isArray(r.pages)) for(const entry of r.pages) { const page=object(entry); if(page) paths.push(page.page ?? page.page_path); }
  const out: CheckpointWrite[]=[];
  for(const p of paths) {
    const w=canonicalWrite(p,at);
    if(shared && (w?.where!=='shared' || r.book!=='shared/'+w.name)) continue;
    if(w && !out.some(x=>itemKey(x.kind,x.name,x.where)===itemKey(w.kind,w.name,w.where)&&x.page===w.page)) out.push(w);
  }
  if(status==='captured' && out.some(w=>w.kind==='book'&&w.name==='reports')) {
    const report=out.find(w=>w.kind==='book'&&w.name==='reports')!;
    out.push({...report,kind:'report',...(typeof r.note_title==='string'?{title:r.note_title}:{})});
  }
  return out;
}

/** Triage's own successful, non-skipped outcomes; no journal or preflight is consulted. */
function triageWrites(value: unknown, at: number): CheckpointWrite[] {
  const r=object(value);
  if(!r || r.written===false || r.preflight===true || r.error || r.refusal || (r.written!==undefined && typeof r.written!=='boolean') || r.operation!=='Library Triage' || r.status!=='complete' || !Array.isArray(r.outcomes)) return [];
  return r.outcomes.flatMap(value => {
    const outcome=object(value);
    if(!outcome || outcome.state!=='succeeded' || outcome.skipped!==false || outcome.error) return [];
    const result=object(outcome.result);
    if(!result) return [];
    const status=String(result.status ?? '');
    const writes=checkpointWrites(['updated','stamped','copied','discarded'].includes(status)?{...result,written:true}:result,at);
    return [...writes,...checkpointWrites(result.note_close,at)];
  });
}

export type CheckpointToolResult = {
  tool_name?: string; tool_input?: unknown; tool_response?: unknown; tool_use_id?: string;
  tool?: string; input?: unknown; result?: unknown; call_id?: string;
  command?: string; cmd?: string; output?: unknown; exit_code?: number; exitCode?: number;
  session_id?: string; conversation?: string; turn_id?: string; hook_event_name?: string; error?: unknown;
};

/** Decode literal commands from Codex exec scripts without running JavaScript. */
function codexExecCommands(value: unknown): string {
  if (typeof value !== 'string') return '';
  const commands: string[] = [];
  for (const match of value.matchAll(/\bexec_command\s*\(\s*\{\s*cmd\s*:\s*("(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|`(?:\\[\s\S]|[^`\\])*`)(?=\s*[,}])/g)) {
    const quoted = match[1]!;
    if (quoted.startsWith('`') && /(?<!\\)\$\{/.test(quoted)) continue;
    try {
      commands.push(quoted.slice(1, -1).replace(/\\(?:u\{([\da-f]+)\}|u([\da-f]{4})|x([\da-f]{2})|(\r?\n)|([\s\S]))/gi,
        (_escape, point: string, unicode: string, hex: string, newline: string, simple: string) => point || unicode || hex
          ? String.fromCodePoint(parseInt(point || unicode || hex, 16)) : newline ? ''
          : ({ '0': '\0', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t', v: '\v' } as Record<string, string>)[simple] ?? simple));
    } catch { /* A malformed literal cannot establish a writer. */ }
  }
  return commands.join('\n');
}

export function observeCheckpointResult(state: CheckpointState, event: CheckpointToolResult, at: number, ledgerOnly = false): CheckpointState {
  for(const id of [event.tool_use_id,event.call_id,event.turn_id]) if(id!==undefined && typeof id!=='string') throw Error('Tool call and turn identities must be strings.');
  const conversation=event.conversation ?? event.session_id;
  if(conversation!==undefined && conversation!==state.conversation) throw Error('Tool result belongs to another conversation.');
  const rawInput=event.tool_input ?? event.input, input=object(rawInput) ?? {};
  const command=String(input.command ?? input.cmd ?? event.command ?? event.cmd ?? codexExecCommands(typeof rawInput==='string' ? rawInput : input.code ?? input.input));
  const response=event.tool_response ?? event.result ?? event.output;
  const r=object(response);
  const output=r?.stdout ?? r?.output ?? r?.content ?? response ?? event.error;
  const rendered=typeof output==='string'?output:JSON.stringify(output ?? '');
  const framedExit=/Process exited with code (\d+)|Exit code:\s*(\d+)/i.exec(rendered);
  const exit=event.exit_code ?? event.exitCode ?? r?.exit_code ?? r?.exitCode ?? (framedExit ? Number(framedExit[1] ?? framedExit[2]) : undefined);
  const failedChunk = (value: unknown): boolean => {
    if (typeof value==='string') { try { return failedChunk(JSON.parse(value)); } catch { return false; } }
    if (Array.isArray(value)) return value.some(failedChunk);
    const chunk=object(value);
    return !!chunk && (typeof chunk.exit_code==='number' && chunk.exit_code!==0 || ['stdout','output','text','content'].some(key => failedChunk(chunk[key])));
  };
  const failed=exit!==undefined && exit!==0 || failedChunk(response) || event.hook_event_name==='PostToolUseFailure' || !!r?.error || r?.isError===true;
  const pending=exit===undefined && (r?.session_id!==undefined || r?.sessionId!==undefined || /(?:Process|Script) running with (?:session|cell) ID/i.test(rendered));
  if(pending) return {...state,tracking:true}; // The terminal result may reuse this call id; do not consume it yet.
  const id=event.tool_use_id ?? event.call_id ?? '';
  // Hash fallback is deterministic: c22 should pass a real tool-call id whenever the harness exposes one.
  const key=id || evidenceHash(JSON.stringify(event));
  if(state.seen.includes(key)) return state;
  const intents=ledgerOnly ? [] : writers(command);
  const writes: CheckpointWrite[]=[];
  if(!failed && !pending) for(const document of checkpointResults(output)) {
    for(const w of [...checkpointWrites(document,at),...(intents.some(i=>i.kind==='triage')?triageWrites(document,at):[])]) {
      if(intents.some(intent => {
        const kind=w.kind==='report'?'book':w.kind;
        if(intent.kind==='triage') return triageWrites(document,at).some(t=>itemKey(t.kind,t.name,t.where)===itemKey(w.kind,w.name,w.where)&&t.page===w.page);
        if(intent.kind==='hub' && kind!=='hub' || intent.kind!=='hub' && kind!=='book') return false;
        if(intent.name && intent.name!==w.name || intent.where && intent.where!==w.where) return false;
        if(intent.page && intent.page.replace(/\.md$/,'')!==w.page) return false;
        if(w.kind==='report' && intent.kind!=='capture') return false;
        return true;
      })) writes.push(w);
    }
  }
  const turnKey=event.turn_id ? 'turn:'+event.turn_id : null;
  const newTurn=turnKey!==null && !state.seen.includes(turnKey);
  const next=observeCheckpoint({...state,turnsSince:state.turnsSince+(newTurn?1:0),seen:newTurn?[...state.seen,turnKey!]:state.seen},writes,key);
  if(failed && libraryStatements(command).length) return {...next,trouble:[...next.trouble,{id:key,text:command+' -> '+rendered.slice(0,300),at}]};
  return next;
}

function evidenceHash(text: string): string {
  // Imported once by the kernel core; no dependency on either harness.
  return createHash('sha256').update(text).digest('hex');
}

/** The audit is deliberately independent of shell syntax: the process already has its arguments. */
export const LEDGER_WRITERS: Record<string, readonly string[]> = {
  // graduate has no apply half at this base; sources is read-only without its mutation flag.
  book: ['add-page', 'replace-page', 'sources', 'reader-map'],
  collection: ['add-page', 'replace-page'], capture: [''], compile: [''],
  hub: ['edit', 'new', 'copy-pages', 'rename', 'tidy', 'archive'], kickoff: ['receive'],
  letters: ['close'], reports: ['amend', 'withdraw', 'send-pending'], postbox: ['check'], notebook: ['render'],
  publish: ['', 'batch', 'refresh'], reset: ['', 'restore'],
  shared: ['add-page', 'replace-page', 'remove-page', 'new-book', 'promote', 'catalog-line', 'archive', 'restore', 'sources', 'upkeep', 'refresh'],
  shelf: ['new', 'rename', 'remove', 'stub', 'tidy', 'carry', 'recall', 'archive', 'restore', 'describe'],
  triage: ['batch'], undo: [''], redo: [''], 'basic-memory': ['import'],
};
export type LedgerRecord = {
  schema: 1; entry: string; state: 'started' | 'committed' | 'unchanged' | 'rolled-back' | 'failed'; at: number;
  verb: string; action: string; mode: string | null; seat: string | null;
  claude_session: string | null; codex_thread: string | null;
  invocation?: ReturnType<typeof journalInvocation>;
  targets?: CheckpointWrite[] | null; unattributed?: boolean;
  target?: string; settledJournal?: string;
  retryKey?: string; retryAfter?: number;
  receiveAttempt?: { key: string; outcome: 'refused' | 'completed' };
  /** A shared add-page or remove-page that changed its page and not the reader map: the page's change record. */
  sharedPageRecord?: string;
  /** A map-only repair: the change record it verified as this Library's completed page change. */
  sharedRepairOf?: string;
};
// sharedwrite.ts's change record id: a stamp, the Library's id and a random part.
const SHARED_RECORD = /^[0-9]{8}T[0-9]{6}Z-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-[0-9a-f]{8}$/;

/** The partial shared write's own record, from the refusal that names the map-only repair (kickoffs/s282 row 3). */
function sharedPartialRecord(record: LedgerRecord, refusal: string | undefined): string | undefined {
  if (record.verb !== 'shared' || !['add-page', 'remove-page'].includes(record.action) || refusal === undefined) return undefined;
  const id = /^The page was (?:written|removed); [\s\S]*\nRepair: deskpost shared [^\r\n]*\nThe same command verifies the completed page change and updates only the reader map; apply its new preview\.\nPage change record: ([^\r\n]+)$/.exec(refusal)?.[1];
  return id !== undefined && SHARED_RECORD.test(id) ? id : undefined;
}

/** The repair's receipt names the change it verified before writing only the reader map. */
function sharedRepairRecord(record: LedgerRecord, receipts: unknown[]): string | undefined {
  if (record.verb !== 'shared' || !['add-page', 'remove-page'].includes(record.action)) return undefined;
  const ids = receipts.flatMap(value => {
    const r = object(value), id = r?.completed_record_id;
    return r?.status === 'written' && typeof id === 'string' && SHARED_RECORD.test(id) ? [id] : [];
  });
  return ids.length === 1 ? ids[0] : undefined;
}
export type LedgerRun = { workspace: string; record: LedgerRecord; receipts: unknown[];
  journalEvidence?: { paths: string[]; safeAtStart: boolean; writes: Map<string, boolean> } };
let activeReceive: { run: LedgerRun; seatId: string } | null = null;

/** Receive's shared recovery record cannot identify a CLI invocation. Bind evidence to its own ledger entry. */
export function noteKickoffReceive(workspace: string, seat: string, seatId: string, letter: string, hub: string, digest: string,
  outcome: 'refused' | 'completed'): void {
  if (!activeReceive || activeReceive.seatId !== seatId) return;
  const { run } = activeReceive;
  if (run.workspace !== workspace || run.record.seat !== seat) return;
  const { claude_session, codex_thread } = run.record;
  run.record.receiveAttempt = { outcome, key: evidenceHash(JSON.stringify([seat, seatId, claude_session, codex_thread, letter, hub, digest])) };
}

const LEDGER_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;

function safeLedgerPath(workspace: string, components: string[]): string {
  let current = workspace;
  for (const component of components) {
    current = path.join(current, component);
    try { if (fs.lstatSync(current).isSymbolicLink()) throw Error('Ledger paths cannot contain symbolic links or junctions.'); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
  }
  return current;
}
function ledgerPath(workspace: string, conversation: string): string {
  if (!LEDGER_ID.test(conversation)) throw Error('Invalid ledger conversation identity.');
  return safeLedgerPath(workspace, ['internal', 'checkpoints', 'ledger', conversation + '.jsonl']);
}
function ledgerFailure(workspace: string, conversation: string): string {
  return safeLedgerPath(workspace, ['internal', 'checkpoints', 'ledger-unreadable-' + conversation]);
}
function appendLedger(run: LedgerRun, record: LedgerRecord): void {
  for (const id of new Set([record.claude_session, record.codex_thread])) {
    if (!id) continue;
    try {
      const file = ledgerPath(run.workspace, id);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.appendFileSync(file, JSON.stringify(record) + '\n', 'utf8');
    } catch {
      // This side channel survives a ledger directory that is unwritable. Never change a command's result.
      try { fs.writeFileSync(ledgerFailure(run.workspace, id), 'unreadable\n', { flag: 'wx' }); } catch { /* The reader also probes accessibility. */ }
    }
  }
}

function safeJournalPath(file: string): string {
  const root = path.parse(file).root;
  return safeLedgerPath(root, file.slice(root.length).split(path.sep));
}

/** Probe just the supplied paths. A failed probe or a link means unknown evidence. */
function canProbeJournalPaths(paths: string[]): boolean {
  try {
    for (const file of paths) safeJournalPath(file);
    return true;
  } catch { return false; }
}

function replacementRetryKey(workspace: string, seatId: string, args: string[], content: string): string | undefined {
  try {
    const file = resolveContentPath(workspace, content);
    if (!fs.statSync(file).isFile()) return undefined;
    const digest = createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    return evidenceHash(JSON.stringify([seatId, args, file, digest]));
  } catch { return undefined; }
  finally { takeContentPathNote(); }
}

/** Failure is advisory only, including resolution failures before the verb has selected a Library. */
export function startWriteLedger(argv: string[]): LedgerRun | null {
  activeReceive = null;
  setJournalWriteNotes();
  try {
    const claude_session = process.env['CLAUDE_CODE_SESSION_ID'] || null, codex_thread = process.env['CODEX_THREAD_ID'] || null;
    if (!claude_session && !codex_thread) return null;
    if ([claude_session, codex_thread].some(id => id !== null && !LEDGER_ID.test(id))) return null;
    let args = argv;
    if (args[0] === '--workspace') args = [...args.slice(2), '--workspace', args[1]!];
    const verb = args[0] ?? '', actions = LEDGER_WRITERS[verb];
    if (!actions) return null;
    const action = actions.includes(args[1] ?? '') ? args[1] ?? '' : '';
    if (!actions.includes(action)) return null;
    const parsed = parseArguments(commandAction(verb, args.slice(1)).argv, argumentTable(verb, action));
    if (['preflight', 'dry-run', 'help', 'list'].some(name => parsed.flags.has(name)) || parsed.positional.some(word => ['-h', '-?', '/?'].includes(word))) return null;
    if (verb === 'book' && action === 'sources' && !parsed.flags.has('set') && !parsed.flags.has('mark-compiled')) return null;
    const option = (name: string) => parsed.options.get(name);
    const workspace = requireWorkspace({ explicit: option('workspace') });
    const seat = writingSeat(workspace, option('seat'));
    // A Shelf replacement binds the old page hash. Match the new input bytes too, without saving the text or arguments.
    const content = option('content-path');
    const retryKey = verb === 'book' && action === 'replace-page' && option('base-sha256') && seat?.id && content && !option('sources-compiled')
      ? replacementRetryKey(workspace, seat.id, args, content) : undefined;
    const record: LedgerRecord = { schema: 1, entry: randomUUID(), state: 'started', at: Date.now(), verb, action,
      mode: option('mode') ?? null, seat: seat?.name ?? null, claude_session, codex_thread,
      ...(verb === 'hub' && action === 'edit' ? { invocation: journalInvocation() } : {}),
      ...(retryKey ? { retryKey } : {}),
      ...(['book', 'hub'].includes(verb) && parsed.positional[0] ? { target: parsed.positional[0] } : {}) };
    // Local capture journals before writing a note or outbox entry. A routed Report can instead create
    // a delivery intent before it journals a Shelf page, so an empty journal is insufficient there.
    const journaledCapture = verb === 'capture' && (parsed.positional[0] !== 'reports' || parsed.flags.has('local'));
    const paths = verb === 'book' || journaledCapture || (verb === 'letters' && action === 'close')
      ? [path.join(workspace, 'internal', 'shelf-journals')]
      : verb === 'hub' && action === 'edit' ? [path.join(workspace, 'internal', 'publication-journals')]
      : verb === 'publish' && action === 'refresh' && readMarker(workspace)?.['backend'] === 'local'
        ? [path.join(workspace, 'internal', 'publication-journals'), ...(option('journal-path') ? [path.resolve(option('journal-path')!)] : [])] : null;
    const journalEvidence = paths ? { paths, safeAtStart: canProbeJournalPaths(paths), writes: new Map<string, boolean>() } : undefined;
    const run: LedgerRun = { workspace, record, receipts: [], journalEvidence };
    appendLedger(run, record);
    if (verb === 'kickoff' && action === 'receive' && seat?.id) activeReceive = { run, seatId: seat.id };
    setJournalWriteNotes(journalEvidence?.writes);
    return run;
  } catch { return null; }
}

function postboxFilingWrites(r: JsonObject, at: number): CheckpointWrite[] {
  if (!Array.isArray(r.filed)) return [];
  return r.filed.flatMap(filing => {
    const note = object(filing)?.note_page;
    if (typeof note !== 'string' || !/^shelf\/(reports|letters)\/wiki\//.test(note)) return [];
    const target = canonicalWrite(note, at);
    if (!target) return [];
    return target.name === 'reports' ? [target, { ...target, kind: 'report' }] : [target];
  });
}

function sharedUpkeepWrites(r: JsonObject, at: number): CheckpointWrite[] {
  const book = typeof r.book === 'string' && /^shared\/[a-z0-9][a-z0-9-]*$/.test(r.book) ? r.book : null;
  if (!book || r.verdict !== 'written' || r.shared_library_write !== true ||
      r.note !== `_deskpost/upkeep/${book.slice('shared/'.length)}.md`) return [];
  const target = canonicalWrite(book + '/' + r.note, at, 'file');
  return target ? [target] : [];
}

function notebookResetWrites(r: JsonObject, at: number): CheckpointWrite[] {
  if (r.status !== 'completed' || !Array.isArray(r.rebuilt_files) ||
      typeof r.workspace !== 'string' || !path.isAbsolute(r.workspace) ||
      typeof r.target !== 'string' || !path.isAbsolute(r.target)) return [];
  const target = path.relative(r.workspace, r.target).split(path.sep).join('/');
  if (target !== 'notebook' && !target.startsWith('notebook/')) return [];
  return r.rebuilt_files.flatMap(file => {
    const write = typeof file === 'string' ? canonicalWrite(target + '/' + file, at) : null;
    return write ? [write] : [];
  });
}

function shelfRemovalWrites(r: JsonObject, at: number): CheckpointWrite[] {
  const book = typeof r.book === 'string' && /^shelf\/[a-z0-9][a-z0-9-]*$/.test(r.book) ? r.book : null;
  if (!book || r.status !== 'deleted' || !Array.isArray(r.files)) return [];
  return r.files.flatMap(file => {
    const relative = object(file)?.relative;
    const write = typeof relative === 'string' ? canonicalWrite(book + '/' + relative, at, 'deleted') : null;
    return write ? [write] : [];
  });
}

function shelfDescriptionWrites(r: JsonObject, at: number): CheckpointWrite[] {
  const book = typeof r.book === 'string' && /^shelf\/[a-z0-9][a-z0-9-]*$/.test(r.book) ? r.book : null;
  if (!book || r.status !== 'described' || !Array.isArray(r.files)) return [];
  return r.files.flatMap(file => {
    const write = typeof file === 'string' && file.startsWith(book + '/') ? canonicalWrite(file, at, 'file') : null;
    return write ? [write] : [];
  });
}

function publicationWrites(r: JsonObject, at: number): CheckpointWrite[] {
  const book = typeof r.book_path === 'string' && /^books\/[a-z0-9][a-z0-9-]*\/wiki$/.test(r.book_path) ? r.book_path : null;
  if (!book || r.publication_complete !== true || !Array.isArray(r.created_records)) return [];
  if (r.destination !== 'collection' && r.destination !== 'shared') return [];
  if (r.created_records.length === 0) {
    return [{ kind: 'book', name: book.split('/')[1]!, page: 'Book (completion)', where: r.destination, at }];
  }
  const prefix = r.destination === 'collection' ? 'collection/' : '';
  return r.created_records.flatMap(file => {
    const write = typeof file === 'string' && file.startsWith(book + '/') ? canonicalWrite(prefix + file, at) : null;
    return write ? [write] : [];
  });
}

function sharedBookWrites(r: JsonObject, at: number, action: 'promote' | 'new-book' | 'catalog-line'): CheckpointWrite[] {
  const book = typeof r.book === 'string' && /^shared\/[a-z0-9][a-z0-9-]*$/.test(r.book) ? r.book : null;
  if (!book || r.verdict !== 'written') return [];
  const slug = book.slice('shared/'.length);
  const catalog: CheckpointWrite = { kind: 'book', name: slug, page: 'file:/books/README.md', where: 'shared', at };
  if (action === 'catalog-line') return r.shared_library_write === true && r.page === 'books/README.md' ? [catalog] : [];
  if (!Array.isArray(r.records) || action === 'new-book' && r.shared_library_write !== true) return [];
  const targets = r.records.flatMap(record => {
    const page = object(record)?.page;
    if (page === 'books/README.md') return [catalog];
    const write = typeof page === 'string' && page.startsWith(`books/${slug}/`) ? canonicalWrite(page, at, 'file') : null;
    return write ? [write] : [];
  });
  if (action === 'new-book') return targets;
  if (r.records.length === 0) targets.push({ kind: 'book', name: slug, page: 'Book (completion)', where: 'shared', at });
  const moved = object(r.archive)?.moved_note;
  if (moved === `collection/archive/${slug}/wiki/_moved.md`) {
    const write = canonicalWrite(moved, at);
    if (write) targets.push(write);
  }
  return targets;
}

function sharedSourcesWrites(r: JsonObject, at: number): CheckpointWrite[] {
  const book = typeof r.book === 'string' && /^shared\/[a-z0-9][a-z0-9-]*$/.test(r.book) ? r.book : null;
  if (!book || r.verdict !== 'written' || r.shared_library_write !== true || r.page !== `books/${book.slice('shared/'.length)}/_sources.md`) return [];
  const write = canonicalWrite(r.page, at, 'file');
  return write ? [write] : [];
}

/** Decodes the verb's emitted receipt, including compound receipts and undo/redo paths. */
export function ledgerReceipt(value: unknown, at: number, command?: Pick<LedgerRecord, 'verb' | 'action' | 'receiveAttempt'>): { written: boolean; targets: CheckpointWrite[] } {
  const r = object(value);
  if (!r || r.written === false || r.preflight === true || r.error || r.refusal ||
    ['planned', 'preview', 'refused', 'failed', 'error', 'unchanged'].includes(String(r.status))) return { written: false, targets: [] };
  if (r.operation === 'Library Triage' && Array.isArray(r.outcomes)) {
    const receipts = r.outcomes.flatMap(value => {
      const outcome = object(value), result = object(outcome?.result);
      if (!result || outcome?.state !== 'succeeded' || outcome.skipped !== false || outcome.error) return [];
      const receipt = ledgerReceipt(['updated', 'stamped', 'copied', 'discarded'].includes(String(result.status)) ? { ...result, written: true } : result, at);
      return [receipt, ledgerReceipt(result.note_close, at)];
    });
    return { written: receipts.some(receipt => receipt.written), targets: receipts.flatMap(receipt => receipt.targets) };
  }
  if (command?.verb === 'kickoff' && command.action === 'receive' && r.status === 'already-received') {
    return { written: false, targets: [] };
  }
  const triage = triageWrites(r, at);
  const written = r.written === true || r.renamed === true || r.archive_complete === true || r.restored === true || r.created === true && Array.isArray(r.written) && r.written.length > 0 || r.verdict === 'written' || r.imported === true && Number(r.files_written) > 0 ||
    r.operation === 'Render the Notebook master index' && typeof r.master_index_path === 'string' ||
    r.publication_complete === true || Array.isArray(r.created_records) && r.created_records.length > 0 || Array.isArray(r.filed) && r.filed.length > 0 ||
    ['added', 'written', 'captured', 'closed', 'amended', 'undone', 'redone', 'withdrawn', 'sent', 'rendered', 'complete', 'completed', 'published', 'refreshed', 'restored', 'archived', 'removed', 'deleted', 'renamed', 'created', 'carried', 'recalled', 'described', 'stubbed', 'tidied', 'sent-pending', 'received'].includes(String(r.status));
  const targets = [...checkpointWrites(r, at), ...triage];
  // A verified receive accounts for its page, Hub and letter, including stages recovered from an earlier attempt.
  if (command?.receiveAttempt?.outcome === 'completed' && r.status === 'received' &&
      typeof r.kickoff === 'string' && typeof r.letter === 'string') {
    const hub = /^projects\/([a-z0-9-]+)\/kickoffs\//.exec(r.kickoff)?.[1];
    if (hub) targets.push({ kind: 'hub', name: hub, page: '_project', at });
    const letter = canonicalWrite('shelf/letters/wiki/' + r.letter, at);
    if (letter) targets.push(letter);
  }
  if (command?.verb === 'postbox' && command.action === 'check') targets.push(...postboxFilingWrites(r, at));
  if (command?.verb === 'shared' && command.action === 'upkeep') targets.push(...sharedUpkeepWrites(r, at));
  if (command?.verb === 'reset' && command.action === '') targets.push(...notebookResetWrites(r, at));
  if (command?.verb === 'shelf' && command.action === 'remove') targets.push(...shelfRemovalWrites(r, at));
  if (command?.verb === 'shelf' && command.action === 'describe') targets.push(...shelfDescriptionWrites(r, at));
  if (command?.verb === 'publish' && ['', 'refresh'].includes(command.action)) {
    const publication = r.status === 'complete' ? object(r.publication) : null;
    const deletion = publication && r.local_book_deleted === true ? object(r.deletion) : null;
    targets.push(...publicationWrites(publication ?? r, at));
    if (deletion) targets.push(...shelfRemovalWrites(deletion, at));
  }
  if (command?.verb === 'shared' && (command.action === 'promote' || command.action === 'new-book' || command.action === 'catalog-line')) {
    targets.push(...sharedBookWrites(r, at, command.action));
  }
  if (command?.verb === 'shared' && command.action === 'sources') targets.push(...sharedSourcesWrites(r, at));
  for (const candidate of [...(Array.isArray(r.paths) ? r.paths : []), ...(Array.isArray(r.written) ? r.written : []), r.note, r.capture_note, r.path, r.page_file, r.kickoff, r.reader_map, r.article_path, r.topic_index_path, r.master_index_path,
    ...(r.status === 'withdrawn' && typeof r.book === 'string' && typeof r.report === 'string' ? [r.book + '/wiki/' + r.report] : [])]) {
    const p = object(candidate);
    const target = canonicalWrite(p ? p.path ?? p.page_path ?? p.page : candidate, at);
    if (target) targets.push(target);
  }
  return { written: written || targets.length > 0, targets: targets.filter((w, index) =>
    targets.findIndex(other => itemKey(other.kind, other.name, other.where) === itemKey(w.kind, w.name, w.where) && other.page === w.page) === index) };
}

function refusedBeforeWriting(record: LedgerRecord, refusal: string): boolean {
  // These messages are emitted by the named writers' validation paths before their first domain write.
  if (record.verb === 'reset' && record.action === '') {
    return refusal === 'Reset aborted: review the preflight. Rerun the current preflight and pass its exact plan_id as --plan-id.' ||
      refusal.startsWith('Reset refused and nothing was moved: ') || refusal.startsWith('Reset aborted and nothing was moved: ');
  }
  if (record.verb === 'shared') {
    return refusal.startsWith("Nothing was written: the plan_id given is not this preview's. ") ||
      refusal.startsWith('Nothing was written: no upkeep grant from this Library names seat ');
  }
  if (record.verb === 'kickoff' && record.action === 'receive') {
    return /^There is no letter notes\/[a-z0-9][a-z0-9-]* in the letters Book\. Nothing was written\.$/.test(refusal);
  }
  if (record.verb === 'capture' && record.action === '') {
    const firstLine = refusal.split(/\r?\n/, 1)[0]!;
    return refusal === 'The note body is empty; nothing was captured.' ||
      /^--answers names notes\/[^/\r\n]+, and Book 'letters' has no such note\. Nothing was captured\.$/.test(refusal) ||
      /^A clock time typed on line [1-9]\d* is refused: /.test(firstLine) ||
      firstLine.startsWith('The placeholder {seat} cannot be filled: ') ||
      firstLine.startsWith('The placeholder {git <ref>} cannot be filled: ') ||
      firstLine.startsWith('--carried is internal to Deskpost: ') ||
      // The option grammar, checked before the capture reads a seat's notes or journals anything (kickoffs/s293 row 2).
      /^--why must be one of: [^\r\n]*; '[^\r\n]*' is not one\.$/.test(refusal) ||
      /^CaptureDate must be a calendar date written yyyy-MM-dd; '[^\r\n]*' is not one\.$/.test(refusal) ||
      // captureVerb checks the Book and the note's name before it reads a seat's notes or journals anything (kickoffs/s282 row 2).
      /^No Shelf Book '[^'\r\n]*' is listed in shelf\/_catalog\.md\.$/.test(refusal) ||
      refusal === 'Title is required: the body has no leading H1 to name the note, so pass --title.' ||
      /^The note body holds only its heading '[^\r\n]*', so it has no text: nothing was captured\. On Windows the deskpost launcher ends --body at its first line break; write the text to a file and pass --content-path <file>\.$/.test(refusal);
  }
  if (record.verb === 'reports' && record.action === 'withdraw') {
    // reportsVerb refuses these before it takes the Book lock (kickoffs/s282 row 1). A failure under the lock comes back
    // as "The Report was not withdrawn. ...", and a sent Report's control path, so neither is listed.
    const changed = ' Nothing was changed.';
    return [
      "deskpost reports withdraw does not take --seat: the filing seat is resolved from this session's binding or launcher, never typed, so no shell can change another seat's Report." + changed,
      'deskpost reports withdraw names one Report as notes/<page>, for example deskpost reports withdraw notes/2026-10-17-a-fault --note "not a defect: my setup".' + changed,
      'reports withdraw needs --note "<reason>", one line saying why the Report is withdrawn, for example --note "not a defect: my setup".' + changed,
      "Shelf Book 'reports' is not a capture Book (its catalog entry needs '- **Kind:** capture')." + changed,
      "No Shelf Book 'reports' is listed in shelf/_catalog.md.",
      'Virtual Desk configuration is missing .open-books.',
      "Shelf Book 'reports' is closed. Open it with deskpost desk open book reports --location shelf before withdrawing one of its Reports with deskpost reports withdraw.",
      "Shelf Book 'reports' is archived and read-only. Restore it with deskpost shelf restore reports before withdrawing one of its Reports with deskpost reports withdraw.",
    ].includes(refusal) ||
      /^--note holds [^\r\n]* \([^\r\n]*\): a closed_note is one line of text with no control character, since it is written into the Report's frontmatter\. Nothing was changed\.$/.test(refusal) ||
      refusal.startsWith('deskpost reports withdraw changes a Report this seat filed, so it needs a seat. ') && refusal.endsWith(changed);
  }
  if (record.verb !== 'letters' || record.action !== 'close') return false;

  if (refusal === 'deskpost letters close names one letter as notes/<page>, for example deskpost letters close notes/2026-10-09-a-question --note "answered by message". Nothing was closed.') return true;

  // closableLetter runs before the mutation, both on entry and again under the Book lock.
  const prefix = 'The letter was not closed. ', suffix = '. Rollback: not required.';
  const validation = refusal.startsWith(prefix) && refusal.endsWith(suffix)
    ? refusal.slice(prefix.length, -suffix.length) : refusal;
  return [
    /^letters close names notes\/[^/\r\n]+, and Book 'letters' has no such note\. Nothing was closed\.$/,
    /^notes\/[^/\r\n]+ carries frontmatter this program does not trust \([^\r\n]+\), so letters close refuses it: repair the note's frontmatter by hand, or close it with triage\. Nothing was closed\.$/,
    /^notes\/[^/\r\n]+ was addressed to an earlier seat named '[^'\r\n]+' \(its for_seat_id is not this seat's\), so this seat cannot close it\. Nothing was closed\.$/,
    /^notes\/[^/\r\n]+ is a letter for seat '[^'\r\n]+', not for this seat '[^'\r\n]+', so this seat cannot close it\. Nothing was closed\.$/,
    /^notes\/[^/\r\n]+ is addressed to no seat, so it is not a letter letters close can close\. Nothing was closed\.$/,
    /^notes\/[^/\r\n]+ is already closed \(review: done\), so letters close refuses it\. Reason: (?:closed meanwhile by this seat|no proof of this seat closing it \(including a triage close\)|closed by another seat|changed text or invalid close proof)\. Nothing was closed\.$/,
    /^notes\/[^/\r\n]+ was reopened and still carries (?:answered_by|routed_to): reopen is for triage, not for a second close; write a new letter\. Nothing was closed\.$/,
  ].some(pattern => pattern.test(validation));
}

export function finishWriteLedger(run: LedgerRun | null, exit: number, beforeDispatch = false, refusal?: string): void {
  if (!run) return;
  try {
    const at = Date.now(), receipts = run.receipts.map(value => ledgerReceipt(value, at, run.record));
    const written = receipts.some(r => r.written), targets = receipts.flatMap(r => r.targets);
    const evidence = run.journalEvidence;
    const safe = evidence?.safeAtStart && canProbeJournalPaths(evidence.paths);
    const awaitingRecovery = run.record.verb === 'capture' && run.receipts.some(value => object(value)?.status === 'waiting-for-recovery');
    // Capture and letter close can change the Book before they attempt their first journal write.
    const canUseEmptyJournal = run.record.verb !== 'capture' && !(run.record.verb === 'letters' && run.record.action === 'close');
    const unchanged = exit === 0 || beforeDispatch || (canUseEmptyJournal && safe && evidence.writes.size === 0) ||
      (refusal !== undefined && refusedBeforeWriting(run.record, refusal));
    const state = awaitingRecovery ? 'started' : written ? 'committed' : unchanged ? 'unchanged' : 'started';
    // Only a returned failure with the Shelf replacement's verified rollback can be settled by a retry.
    // Interrupted processes and failed rollbacks keep their own gap, even if a later invocation succeeds.
    const retryAfter = state === 'started' && run.record.retryKey && safe && [...evidence.writes.values()].includes(true) &&
      refusal?.startsWith('The page was not replaced. ') && refusal.endsWith('. Rollback: complete and verified.') ? at : undefined;
    if (state === 'committed' && safe) {
      for (const [journal, completed] of evidence.writes) {
        if (completed && canProbeJournalPaths([journal]) && fs.existsSync(journal)) {
          claimLedgerJournal(run.workspace, journal, run.record.entry);
        }
      }
    }
    const { receiveAttempt, ...record } = run.record;
    const scopedReceive = (exit === 1 && state === 'started' && receiveAttempt?.outcome === 'refused') ||
      (exit === 0 && state === 'committed' && receiveAttempt?.outcome === 'completed');
    const sharedPageRecord = state === 'started' && exit !== 0 ? sharedPartialRecord(run.record, refusal) : undefined;
    const sharedRepairOf = state === 'committed' && exit === 0 ? sharedRepairRecord(run.record, run.receipts) : undefined;
    appendLedger(run, { ...record, ...(scopedReceive ? { receiveAttempt } : {}),
      ...(sharedPageRecord === undefined ? {} : { sharedPageRecord }), ...(sharedRepairOf === undefined ? {} : { sharedRepairOf }), state, at: state === 'started' ? run.record.at : at, ...(retryAfter === undefined ? {} : { retryAfter }), ...(state === 'committed' ? { targets: targets.length ? targets : null,
      ...(targets.length ? {} : { unattributed: true }) } : {}) });
  } catch { /* Ledger failures never become command failures. */ }
  finally {
    if (activeReceive?.run === run) activeReceive = null;
    clearJournalWriteNotes(run.journalEvidence?.writes);
  }
}

/** An exclusive claim also covers interrupted entries in other conversations. */
function claimLedgerJournal(workspace: string, journal: string, entry: string): boolean {
  try {
    const root = safeLedgerPath(workspace, ['internal', 'checkpoints', 'ledger']);
    for (const name of fs.readdirSync(root).filter(name => name.endsWith('.jsonl'))) {
      const file = safeLedgerPath(workspace, ['internal', 'checkpoints', 'ledger', name]);
      for (const line of fs.readFileSync(file, 'utf8').split('\n').filter(Boolean)) {
        const record = JSON.parse(line) as LedgerRecord;
        if (record.settledJournal === journal && record.entry !== entry) return false;
      }
    }
    const relative = path.relative(workspace, journal).split(path.sep).join('/');
    const file = safeLedgerPath(workspace, ['internal', 'checkpoints', 'journal-claims', evidenceHash(relative)]);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    try { fs.writeFileSync(file, entry, { flag: 'wx' }); return true; }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error; return fs.readFileSync(file, 'utf8') === entry; }
  } catch { return false; }
}

// One read owns this inventory. List each folder and stat each path only when
// reached, so an earlier match still short-circuits later filesystem errors.
interface LedgerCandidate {
  file: string;
  stat?: fs.Stats;
  evidence?: { text: string; journal: JsonObject | null };
}

function ledgerFolders(workspace: string) {
  return ['publication-journals', 'shelf-journals', 'triage-journals'].map(directory => {
    const root = path.join(workspace, 'internal', directory);
    let files: LedgerCandidate[] | undefined;
    return (): LedgerCandidate[] => files ??= fs.existsSync(root)
      ? fs.readdirSync(root).filter(name => name.endsWith('.json')).map(name => ({ file: path.join(root, name) }))
      : [];
  });
}

/** A journal is only completion evidence after its verified undo block was recorded. */
function completedLedgerJournal(workspace: string, record: LedgerRecord, until: number, used: Set<string>, folders: ReturnType<typeof ledgerFolders>): { targets: CheckpointWrite[]; journal: string } | null {
  const hubEdit = record.verb === 'hub' && record.action === 'edit';
  for (const files of folders) {
    for (const candidate of files()) {
      const { file } = candidate;
      const stat = candidate.stat ??= fs.statSync(file);
      if (used.has(file)) continue;
      if (stat.birthtimeMs < record.at || Math.floor(stat.mtimeMs) > until) continue;
      if (!candidate.evidence) {
        const text = fs.readFileSync(file, 'utf8');
        candidate.evidence = { text, journal: object(JSON.parse(text.replace(/^\uFEFF/, ''))) };
      }
      const { journal, text } = candidate.evidence, undo = object(journal?.undo);
      if (!undo || undo.written_by_seat !== record.seat || !Array.isArray(undo.paths) || !undo.paths.length) continue;
      // Only an explicit command identity can settle an interrupted writer. Unknown journal forms stay uncertain.
      const identity = String(journal?.operation ?? '');
      const named = identity === `${record.verb}-${record.action}` || record.verb === 'book' && (
        record.action === 'add-page' && /^Add page .+/.test(identity) || record.action === 'replace-page' && /^Replace page .+/.test(identity)) ||
        hubEdit && identity === 'project-edit';
      if (!named) continue;
      if (hubEdit) {
        const expected = object(record.invocation), actual = object(journal?.invocation);
        if (!expected || !actual || typeof expected.process_id !== 'number' || typeof expected.process_started_utc !== 'string' ||
          expected.process_id !== actual.process_id || expected.process_started_utc !== actual.process_started_utc ||
          expected.claude_session !== record.claude_session || expected.codex_thread !== record.codex_thread ||
          actual.claude_session !== record.claude_session || actual.codex_thread !== record.codex_thread) continue;
      }
      if (record.mode && journal?.mode !== record.mode) {
        // The ledger stores the CLI spelling, while a Hub journal records the resolved mode (for example, ReplaceSection).
        if (!hubEdit || identity !== 'project-edit' || typeof journal?.mode !== 'string' ||
          journal.mode.toLowerCase() !== record.mode.replaceAll('-', '').toLowerCase()) continue;
      }
      if (record.target && journal?.book_root !== `shelf/${record.target}` && journal?.book_root !== `collection/books/${record.target}` && journal?.project_slug !== record.target) continue;
      const targets: CheckpointWrite[] = [];
      let verified = true;
      for (const item of undo.paths) {
        const entry = object(item), relative = entry?.path;
        if (typeof relative !== 'string' || relative.includes('\\') || path.isAbsolute(relative) || relative.split('/').some(p => !p || p === '.' || p === '..')) { verified = false; break; }
        const full = path.join(workspace, relative);
        const hash = fs.existsSync(full) ? createHash('sha256').update(fs.readFileSync(full)).digest('hex') : null;
        if (hash !== entry!.after_sha256) { verified = false; break; }
        const target = canonicalWrite(relative, stat.mtimeMs);
        if (target) targets.push(target);
      }
      // A pending journal can be completed in place. Check the bytes and
      // metadata again after verifying targets, before taking a live claim.
      if (!verified || fs.readFileSync(file, 'utf8') !== text) continue;
      const current = fs.statSync(file);
      if (current.dev !== stat.dev || current.ino !== stat.ino || current.ctimeMs !== stat.ctimeMs ||
          current.birthtimeMs !== stat.birthtimeMs || current.mtimeMs !== stat.mtimeMs) continue;
      if (claimLedgerJournal(workspace, file, record.entry)) { used.add(file); return { targets, journal: file }; }
    }
  }
  return null;
}

export function readWriteLedger(workspace: string, conversation: string): {
  ledger: 'readable' | 'unreadable'; entries: (LedgerRecord | (Omit<LedgerRecord, 'state'> & { state: 'uncertain' | 'recovered' }))[];
} {
  try {
    const file = ledgerPath(workspace, conversation);
    if (fs.existsSync(ledgerFailure(workspace, conversation))) throw Error('A ledger write failed.');
    let probe = file;
    while (!fs.existsSync(probe) && path.dirname(probe) !== probe) probe = path.dirname(probe);
    fs.accessSync(probe, fs.constants.R_OK | fs.constants.W_OK);
    const latest = new Map<string, LedgerRecord>();
    const starts = new Map<string, number>();
    const receiveStarts = new Map<string, number>(), receiveEnds = new Map<string, number>();
    const startPositions = new Map<string, number>(), sharedEnds = new Map<string, number>();
    // A completion must start after the refusal was logged, even when two appends share a timestamp.
    let position = 0;
    if (!fs.existsSync(file)) {
      // A non-directory ledger is a damaged store, not an empty conversation.
      const root = path.dirname(file);
      if (fs.existsSync(root) && !fs.statSync(root).isDirectory()) throw Error('Unreadable ledger folder.');
      return { ledger: 'readable', entries: [] };
    }
    for (const line of fs.readFileSync(file, 'utf8').split('\n').filter(Boolean)) {
      const record = JSON.parse(line) as LedgerRecord;
      if (record.schema !== 1 || typeof record.entry !== 'string' || !Number.isFinite(record.at) ||
        !['started', 'committed', 'unchanged', 'rolled-back', 'failed'].includes(record.state) ||
        ![record.claude_session, record.codex_thread].includes(conversation)) throw Error('Damaged ledger record.');
      if (typeof record.verb !== 'string' || typeof record.action !== 'string' ||
        record.targets != null && (!Array.isArray(record.targets) || !record.targets.every(target => target &&
          ['hub', 'book', 'report', 'notebook'].includes(target.kind) && typeof target.name === 'string' && typeof target.page === 'string' && Number.isFinite(target.at)))) throw Error('Damaged ledger targets.');
      position += 1;
      if (typeof record.sharedPageRecord === 'string') sharedEnds.set(record.entry, position);
      if (record.state === 'started' && !latest.has(record.entry)) {
        startPositions.set(record.entry, position);
        starts.set(record.entry, record.at);
        if (record.verb === 'kickoff' && record.action === 'receive' && !record.receiveAttempt) receiveStarts.set(record.entry, position);
      }
      if (record.receiveAttempt) receiveEnds.set(record.entry, position);
      latest.set(record.entry, record);
    }
    const used = new Set([...latest.values()].flatMap(record => record.settledJournal ? [record.settledJournal] : []));
    const committedRetries = new Map<string, number>(), completedReceives = new Map<string, number>();
    // A map-only repair that verified this partial write's own change record, started after the partial write ended.
    const sharedRepairs = new Map<string, number>();
    for (const record of latest.values()) {
      if (record.verb === 'shared' && record.state === 'committed' && typeof record.sharedRepairOf === 'string' &&
          SHARED_RECORD.test(record.sharedRepairOf) && record.targets?.length && !record.unattributed) {
        const started = startPositions.get(record.entry), key = record.action + '|' + record.sharedRepairOf;
        if (started !== undefined) sharedRepairs.set(key, Math.max(sharedRepairs.get(key) ?? 0, started));
      }
      if (record.verb === 'kickoff' && record.action === 'receive' && record.state === 'committed' &&
          record.receiveAttempt?.outcome === 'completed' && /^[a-f0-9]{64}$/.test(record.receiveAttempt.key) &&
          record.targets?.length && !record.unattributed) {
        const started = receiveStarts.get(record.entry);
        if (started !== undefined) {
          const { key } = record.receiveAttempt;
          completedReceives.set(key, Math.max(completedReceives.get(key) ?? 0, started));
        }
      }
      if (record.state === 'committed' && record.retryKey && record.targets?.length && !record.unattributed) {
        const started = starts.get(record.entry);
        if (started !== undefined) committedRetries.set(record.retryKey, Math.max(committedRetries.get(record.retryKey) ?? 0, started));
      }
    }
    const folders = ledgerFolders(workspace);
    const entries = [...latest.values()].map(record => {
      if (record.state !== 'started') return record;
      if (record.verb === 'kickoff' && record.action === 'receive') {
        const attempt = record.receiveAttempt;
        if (attempt?.outcome === 'refused' && /^[a-f0-9]{64}$/.test(attempt.key) && receiveStarts.has(record.entry) &&
            (completedReceives.get(attempt.key) ?? 0) > (receiveEnds.get(record.entry) ?? Infinity)) {
          return { ...record, state: 'recovered' as const };
        }
        return { ...record, state: 'uncertain' as const };
      }
      if (record.verb === 'shared' && typeof record.sharedPageRecord === 'string' && SHARED_RECORD.test(record.sharedPageRecord) &&
          (sharedRepairs.get(record.action + '|' + record.sharedPageRecord) ?? 0) > (sharedEnds.get(record.entry) ?? Infinity)) {
        return { ...record, state: 'recovered' as const };
      }
      if (record.retryKey && record.retryAfter !== undefined && (committedRetries.get(record.retryKey) ?? 0) > record.retryAfter) {
        return { ...record, state: 'rolled-back' as const };
      }
      const completedJournal = completedLedgerJournal(workspace, record, Date.now(), used, folders);
      if (completedJournal !== null) {
        const { targets, journal: settledJournal } = completedJournal;
        const completed: LedgerRecord = { ...record, state: 'committed', targets: targets.length ? targets : null,
          settledJournal,
          ...(targets.length ? {} : { unattributed: true }) };
        appendLedger({ workspace, record, receipts: [] }, completed);
        return completed;
      }
      return { ...record, state: 'uncertain' as const };
    });
    return { ledger: 'readable', entries };
  } catch { return { ledger: 'unreadable', entries: [] }; }
}

/** Import each committed entry once. Unsettled evidence cannot justify a claim of no new work. */
export function checkpointLedger(state: CheckpointState, workspace: string): CheckpointState {
  const read = readWriteLedger(workspace, state.conversation), seen = new Set(state.ledgerSeen ?? []);
  const added = read.entries.filter(entry => entry.state === 'committed' && !seen.has(entry.entry));
  const writes = added.flatMap(entry => entry.targets ?? []);
  const gaps = read.ledger === 'unreadable' ? ['ledger: unreadable for this conversation.'] : read.entries
    .filter(entry => entry.state === 'uncertain' || entry.at >= (state.savedAt ?? 0) && (entry.unattributed || entry.state === 'committed' && !entry.targets?.length))
    .map(entry => `ledger entry ${entry.entry}: ${entry.state === 'uncertain' ? 'uncertain' : 'unattributed target'} (${entry.verb}${entry.action ? ` ${entry.action}` : ''}).`);
  return { ...state, tracking: state.tracking || read.entries.length > 0, writes: [...state.writes, ...writes], ledgerSeen: [...seen, ...added.map(entry => entry.entry)], ledgerGaps: gaps,
    closeout: writes.length && ['done', 'gaps', 'waits'].includes(state.closeout) ? 'stale' : state.closeout };
}
