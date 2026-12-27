/**
 * THE HUBS-AND-LETTERS LANE'S SELF-TEST SECTIONS (PLAN-lane-test-files.md; kickoffs/s210 row 1). This lane's new sections go here,
 * numbered in its range in docs/areas.json `section_ranges` (1400 to 1599), and claim their kernel/src files in
 * `hubs-and-letters.covers.json` beside this file. kernel/test/selftest.ts awaits `runLane` after its last own section, so all of
 * its initialization has run; the names below are its helpers (./harness.ts says what each is).
 *
 * THE FORMAT IS THE PARSERS' OWN, AT COLUMN ZERO (tools/section-select.mts `sectionRanges`, kernel/test/run-parallel.ts
 * `sectionNumbers` and `knownDeclaredSkips`, tools/ci-manifest.mts): each section is a top-level `async function
 * sectionN(): Promise<void> {` whose closing `}` is at column zero, and `runLane` holds one dispatch line per section at
 * column zero, `if (selected(N)) await sectionN();` or `if (selected(N) && prerequisite(N, () => <condition>, '<reason>'))
 * await sectionN();` on one line, in number order. No formatter runs on this file.
 */
import type { Harness } from './harness.ts';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';

let selected: Harness['selected'], prerequisite: Harness['prerequisite'], check: Harness['check'], equal: Harness['equal'], same: Harness['same'];
let failures: Harness['failures'], runCli: Harness['runCli'], runCliAsync: Harness['runCliAsync'];
let HERE: Harness['HERE'], PROGRAM_ROOT: Harness['PROGRAM_ROOT'], KERNEL_COMMAND: Harness['KERNEL_COMMAND'], isCompiled: Harness['isCompiled'];

/** Two live fixture seats; every call names its writer's harness and uses an isolated home. */
async function letterWorkspace(label: string) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), `kernel-${label}-`)));
  const ws = path.join(root, 'ws'), home = path.join(root, 'home');
  fs.mkdirSync(home);
  const env = { HOME: home, USERPROFILE: home, APPDATA: home, LOCALAPPDATA: home, CODEX_HOME: home,
    LIBRARY_WORKSPACE: '', LIBRARY_WORKSPACES: path.join(root, 'reg'), LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '',
    AI_LIBRARY_MCP_URL: '', AI_LIBRARY_PROJECT_ID: '', LIBRARY_SHARED_COLLECTION_ROOT: '' };
  const agents = [0, 1].map(() => {
    const child = process.platform === 'win32'
      ? spawn(process.execPath, ['-e', 'setTimeout(() => {}, 600000)'], { detached: true, stdio: 'ignore' })
      : spawn('sleep', ['600'], { detached: true, stdio: 'ignore' });
    child.unref();
    return child;
  });
  const cli = (who: number, args: string[], assistant = 'claude') => runCli([...args, '--workspace', ws],
    { cwd: root, env: { ...env, CLAUDE_PID: String(agents[who]?.pid ?? process.pid), DESKPOST_ASSISTANT: assistant } });
  /** The same command without waiting for it, so two seats can act at once. */
  const start = (who: number, args: string[]) => runCliAsync([...args, '--workspace', ws],
    { cwd: root, env: { ...env, CLAUDE_PID: String(agents[who]?.pid ?? process.pid), DESKPOST_ASSISTANT: 'claude' } });
  const json = (ran: ReturnType<typeof cli>): Record<string, any> => {
    equal(ran.exit, 0, `${label}: command succeeds: ${ran.stderr}`);
    try { return JSON.parse(ran.stdout); } catch { return {}; }
  };
  const dispose = async () => {
    for (const agent of agents) agent.kill();
    // Only this fixture's stand-in home, Library and registry go after its agents stop.
    const until = Date.now() + 10000;
    for (;;) {
      try { fs.rmSync(root, { recursive: true, force: true }); return; }
      catch (error) {
        if (Date.now() >= until) throw error;
        await new Promise(resolve => setTimeout(resolve, 200));
      }
    }
  };
  try {
    equal(runCli(['init', ws, '--registry-root', env.LIBRARY_WORKSPACES], { cwd: root,
      env: { ...env, CLAUDE_PID: String(process.pid), DESKPOST_ASSISTANT: 'claude' } }).exit, 0, `${label}: init`);
    for (const [who, seat] of ['first', 'second'].entries()) {
      json(cli(who, ['hub', 'new', seat, '--title', seat, '--json']));
      const args = ['seat', 'enter', seat, '--create', '--project', seat, '--agent-pid', String(agents[who]!.pid), '--deadline-seconds', '10'];
      const preflight = json(cli(who, [...args, '--preflight']));
      json(cli(who, [...args, '--plan-id', String(preflight['plan_id'])]));
      equal(cli(who, ['desk', 'open', 'book', 'letters', '--location', 'shelf', '--seat', seat]).exit, 0, `${label}: open letters`);
    }
  } catch (error) { await dispose(); throw error; }
  const file = (page: string) => path.join(ws, 'shelf', 'letters', 'wiki', `${page}.md`);
  const capture = (who: number, args: string[], assistant = 'claude') => json(cli(who,
    ['capture', 'letters', ...args, '--body', 'Please look.', '--json'], assistant));
  const activity = (seat: string, extra: Record<string, unknown>) => {
    const session = '14000000-0000-4000-8000-000000000001';
    fs.writeFileSync(path.join(ws, '.claude', 'seats', seat, 'activity.json'), JSON.stringify({ seat,
      last_seen_utc: '2999-01-01T00:00:00Z', session_id: session, conversation_recorded_utc: '2999-01-01T00:00:00Z',
      message_session_id: session, ...extra }));
  };
  return { root, ws, cli, start, json, capture, file, activity, dispose };
}

/**
 * A LIBRARY WHOSE JOURNALS ARE MOSTLY OTHER PAGES' HUB EDITS (kickoffs/s247 rows 1 and 2): Reports in every copy state,
 * letters, Holding notes, Notebook pages, real journals from hub edit, new-page and close-item, and 1,000 Hub-edit
 * journals for other pages beside them. The written journals take their writers' shapes (triageinventory.ts
 * `journalWriter`); a Hub copy's and a publication's names are of no known writer.
 */
async function journalLibrary(label: string) {
  const w = await letterWorkspace(label);
  try {
    const { tidyJournalStamp } = await import('../../src/hubtidy.ts');
    const journals = path.join(w.ws, 'internal', 'publication-journals');
    const put = (name: string, value: unknown) => {
      fs.mkdirSync(journals, { recursive: true });
      fs.writeFileSync(path.join(journals, name), typeof value === 'string' ? value : JSON.stringify(value));
    };
    const hex = (seed: string, length: number) => createHash('sha256').update(seed).digest('hex').substring(0, length);
    equal(w.cli(0, ['desk', 'open', 'book', 'reports', '--location', 'shelf']).exit, 0, `${label}: Reports open`);
    const report = (title: string): string => {
      const made = w.json(w.cli(0, ['capture', 'reports', '--local', '--title', title, '--body', 'Fixture report', '--json']));
      return String(made.page ?? String(made.note_page).replace(/^.*\/wiki\//, ''));
    };
    const reportFile = (page: string) => path.join(w.ws, 'shelf', 'reports', 'wiki', page + '.md');
    const reports = {
      plain: report('Plain report'), received: report('Received report'), held: report('Held report'),
      copied: report('Copied report'), drifted: report('Drifted report'), undone: report('Undone report'),
      incomplete: report('Incomplete report'), done: report('Done report'),
    };
    fs.writeFileSync(reportFile(reports.received), fs.readFileSync(reportFile(reports.received), 'utf8').replace('review: pending',
      'review: pending\nfrom_library_id: 13131313-1313-4313-8313-131313131313\nfrom_library_card: Far Library'));
    fs.writeFileSync(reportFile(reports.done), fs.readFileSync(reportFile(reports.done), 'utf8').replace('review: pending', 'review: done'));
    const actions = JSON.stringify([{ kind: 'hold', source: 'holding', source_slug: 'reports', source_page: reports.held, record: 'projects/first/notes/held-review' }]);
    const plan = w.json(w.cli(0, ['triage', 'batch', '--actions', actions, '--json', '--preflight']));
    w.json(w.cli(0, ['triage', 'batch', '--actions', actions, '--json', '--user-confirmed', '--plan-id', String(plan.plan_id)]));
    // Hub copies of Reports, as hubcopy.ts names and writes them: current, drifted, undone, and one that never completed.
    const copy = (page: string, fields: Record<string, unknown>, sha?: string) => put(`project-first-${hex('copy ' + page, 64)}.json`, {
      state: 'complete', operation: 'project-copy', project_slug: 'first', error: '', attempted_records: [], ...fields,
      planned_records: [{ path: `projects/first/${page}.md`, source: `shelf/reports/wiki/${page}.md`,
        sha256: sha ?? createHash('sha256').update(fs.readFileSync(reportFile(page))).digest('hex') }] });
    copy(reports.copied, {});
    copy(reports.drifted, {}, 'ab'.repeat(32));
    copy(reports.undone, { undone_by: 'fixture-undo' });
    copy(reports.incomplete, { state: 'incomplete', error: 'fixture failure' });
    w.capture(0, ['--for', 'second', '--title', 'Letter one']);
    w.capture(1, ['--for', 'first', '--title', 'Letter two']);
    equal(w.cli(0, ['desk', 'open', 'book', 'holding', '--location', 'shelf']).exit, 0, `${label}: Holding open`);
    for (const title of ['Holding one', 'Holding two']) w.json(w.cli(0, ['capture', 'holding', '--title', title, '--body', 'Kept for later', '--json']));
    const notebook = path.join(w.ws, 'notebook');
    fs.mkdirSync(path.join(notebook, 'topic'), { recursive: true });
    fs.writeFileSync(path.join(notebook, 'topic', 'page.md'), '# Copied page\n\nNotebook text.\n');
    fs.writeFileSync(path.join(notebook, 'topic', 'legacy.md'), '# Legacy page\n\nNotebook text.\n');
    fs.writeFileSync(path.join(notebook, 'loose.md'), '# Loose page\n\nNotebook text.\n');
    // A legacy publication record (an attempted Book page with no planned records) names a Notebook page.
    put(`fixture-${hex('legacy', 64)}.json`, { state: 'candidate', book_slug: 'fixture', error: '', attempted_records: ['books/fixture/wiki/topic/legacy.md'] });
    // Real Hub journals: edits of _project (sequenced), a new page, a Notebook page put whole into it, and a close.
    const body = (name: string, text: string) => { const file = path.join(w.root, name); fs.writeFileSync(file, text); return file; };
    const edit = (args: string[]) => w.json(w.cli(0, ['hub', 'edit', 'first', ...args, '--json']));
    edit(['--mode', 'add-section', '--section', 'Fixture', '--content-path', body('one.md', 'First line.\n')]);
    edit(['--mode', 'append-section', '--section', 'Fixture', '--content-path', body('two.md', 'Second line.\n')]);
    edit(['--mode', 'new-page', '--page', 'notes/n1', '--content-path', body('n1.md', '# N1\n\nNew page.\n')]);
    edit(['--mode', 'add-section', '--page', 'notes/n1', '--section', 'More', '--content-path', body('more.md', 'More text.\n')]);
    const replace = ['--mode', 'replace-body', '--page', 'notes/n1', '--content-path', path.join(notebook, 'topic', 'page.md')];
    const replacePlan = edit([...replace, '--preflight']);
    edit([...replace, '--user-confirmed', '--plan-id', String(replacePlan.plan_id)]);
    edit(['--mode', 'append-section', '--section', 'Now', '--content-path', body('now.md', '- [x] Fixture item done\n')]);
    edit(['--mode', 'close-item', '--section', 'Now', '--match-text', 'Fixture item done']);
    put(`project-tidy-first-hub-${tidyJournalStamp(new Date('2026-12-01T00:00:00.123Z'))}-${hex('tidy', 8)}.json`, { state: 'complete',
      operation: 'project-tidy', timestamp_utc: '2026-12-01T00:00:00.123Z', project_slug: 'first', page_path: 'projects/first/_project.md', written_sha256: hex('tidy sha', 64) });
    // The decoys: other pages' Hub edits, new pages, tidies and closes, each in its writer's shape.
    const decoy = (name: string, page: string, operation: string, extra: Record<string, unknown> = {}) => put(name, { state: 'complete', operation,
      timestamp_utc: '2026-12-01T12:00:00Z', project_slug: page.split('/')[1], page_path: page, planned_records: [], error: '',
      previous_raw: 'Decoy page text. '.repeat(120), ...extra });
    for (let i = 0; i < 1000; i++) decoy(`project-edit-first-notes-decoy-${i}-20261201-120000-${hex('edit ' + i, 8)}.json`, `projects/first/notes/decoy-${i}.md`, 'project-edit', { sequence: 1000 + i });
    for (let i = 0; i < 5; i++) {
      decoy(`project-edit-second-project-20261201-12000${i}-${hex('second ' + i, 8)}.json`, 'projects/second/_project.md', 'project-edit', { sequence: i + 1 });
      decoy(`project-new-page-first-notes-other-${i}-20261201-120000-${hex('new ' + i, 12)}.json`, `projects/first/notes/other-${i}.md`, 'project-new-page');
      decoy(`project-tidy-second-hub-20261201-12000${i}123-${hex('tidy ' + i, 8)}.json`, 'projects/second/_project.md', 'project-tidy');
      decoy(`project-close-second-20261201-12000${i}123-${hex('close ' + i, 8)}.json`, 'projects/second/_project.md', 'project-close-item');
    }
    // Two journals that cannot be read: one of no known writer, one a Hub edit of first's _project.
    put('zz-broken-unknown.json', 'not a journal');
    put(`project-edit-first-project-20261201-000000-${hex('broken', 8)}.json`, 'not a journal either');
    return { ...w, journals, reports, reportFile };
  } catch (error) { await w.dispose(); throw error; }
}

/** Runs `run` in this process as `seat`, and lists every file it read (relative to `ws`) and how many times it ran Git. */
async function countedRun<T>(ws: string, seat: string, run: () => T | Promise<T>): Promise<{ value: T; reads: string[]; git: number }> {
  const { syncBuiltinESMExports } = await import('node:module');
  const childProcess = (await import('node:child_process')).default as unknown as Record<string, unknown>;
  const fsObject = fs as unknown as Record<string, unknown>;
  const reads: string[] = [];
  let git = 0;
  const saved = new Map<object, Record<string, unknown>>();
  const wrap = (target: Record<string, unknown>, name: string, before: (args: unknown[]) => void) => {
    const original = target[name] as (...args: unknown[]) => unknown;
    saved.set(target, { ...(saved.get(target) ?? {}), [name]: original });
    target[name] = function (this: unknown, ...args: unknown[]) { before(args); return original.apply(this, args); };
  };
  wrap(fsObject, 'readFileSync', args => reads.push(path.relative(ws, path.resolve(String(args[0]))).replace(/\\/g, '/')));
  for (const name of ['execFileSync', 'execSync', 'spawnSync', 'spawn', 'execFile', 'exec']) {
    wrap(childProcess, name, args => { if (/(^|[\\/])git(\.exe)?(\s|$)/i.test(String(args[0]))) git++; });
  }
  syncBuiltinESMExports();
  const priorSeat = process.env['LIBRARY_SEAT'];
  process.env['LIBRARY_SEAT'] = seat;
  try { return { value: await run(), reads, git }; }
  finally {
    if (priorSeat === undefined) delete process.env['LIBRARY_SEAT']; else process.env['LIBRARY_SEAT'] = priorSeat;
    for (const [target, names] of saved) Object.assign(target, names);
    syncBuiltinESMExports();
  }
}

async function section1400(): Promise<void> {
  const w = await letterWorkspace('ring-lines');
  try {
    for (const assistant of ['claude', 'codex']) {
      for (const named of [true, false]) {
        w.activity('second', named ? { message_name: 'second-peer' } : {});
        const letter = w.capture(0, ['--for', 'second', '--title', `${assistant} ${named}`], assistant);
        const ring = `From first: a letter for you, letters ${letter['page']}`;
        equal(letter['ring_line'], ring, `1400: ${assistant} ${named} exact ring line`);
        equal(letter['ring_to'], named ? 'second-peer' : null, `1400: ${assistant} ${named} ring destination`);
        if (named) check(String(letter['next']).includes(`first line "${ring}"`) === (assistant === 'claude'), `1400: ${assistant} ring in next only for a Claude writer`);
        if (assistant === 'codex') check(!String(letter['next']).includes('Ring: SendMessage'), `1400: ${named} Codex writer is asked for no ring`);
        if (assistant === 'codex') {
          const relay = `Tell second: a letter for you, letters ${letter['page']}`;
          equal(letter['relay_line'], relay, `1400: ${named} Codex relay line`);
          const next = String(letter['next']);
          const doorbell = next.indexOf('Ring the recipient through Orca. See "The doorbell" in library-help.');
          const fallback = next.indexOf(`If the Orca ring fails or has no route, put this line in your reply for Eric: "${relay}"`);
          check(doorbell >= 0 && fallback > doorbell, `1400 row 1: ${named} Orca ring before conditional relay`);
          if (!named) {
            const unavailable = next.indexOf('Ring unavailable: not yet named.');
            check(unavailable > doorbell && unavailable < fallback, '1400 row 1: unnamed Claude status before conditional relay');
          }
        } else check(!('relay_line' in letter), `1400: Claude has no relay ${named}`);
      }
    }
    const help = fs.readFileSync(path.join(PROGRAM_ROOT, '.claude/skills/library-help/references/messages-between-seats.md'), 'utf8');
    check(help.includes('**To or from a Codex seat in Orca.** Use Orca mail.') && help.includes("A Codex writer's capture returns a `relay_line` for a held Claude seat."), '1400: library-help describes the Orca ring and relay receipt');
    const lettersHelp = fs.readFileSync(path.join(PROGRAM_ROOT,
      '.claude/skills/library-help/references/letters-and-departments.md'), 'utf8');
    const answeringAndRouting = lettersHelp.split('## Answering and routing')[1]?.split('\n## ')[0] ?? '';
    const [ringAndRelay = '', answerAndRouting = ''] = answeringAndRouting.split('- **Answering:**');
    const answering = answerAndRouting.split('- **Routing:**')[0] ?? '';
    for (const [label, passage, recipient] of [
      ['ring and relay guidance', ringAndRelay, 'the recipient'],
      ['Answering bullet', answering, 'the asker'],
    ] as const) {
      const wording = passage.replace(/\s+/g, ' ');
      const ring = wording.indexOf(`A Codex writer first rings ${recipient} through Orca`);
      const doorbell = wording.indexOf('messages-between-seats.md#the-doorbell', ring);
      const relay = wording.indexOf("Only if the Orca ring fails or has no route does the writer give Eric capture's `relay_line`");
      check(ring >= 0 && doorbell > ring && relay > doorbell &&
        wording.match(/`relay_line`/g)?.length === 1,
      `1400 w90-r2: ${label} rings through Orca first and relays only if it fails or has no route`);
    }
    check(!/puts capture's `relay_line`, when present|or put its `relay_line`/.test(lettersHelp.replace(/\s+/g, ' ')),
      '1400 w90-r2: letters help has no unconditional Codex relay instruction');
    const loop = fs.readFileSync(path.join(PROGRAM_ROOT, 'docs/dev-session-loop.md'), 'utf8');
    const doorbellHelp = help.split('## The doorbell')[1]?.split('\n## ')[0] ?? '';
    for (const [label, instructions] of [['doorbell help', doorbellHelp], ['session loop', loop]] as const) {
      const route = instructions.replace(/\s+/g, ' ');
      const library = route.indexOf("Match the recipient's Library");
      const agent = route.indexOf('`orca agent list --json`');
      const pane = route.indexOf('`paneKey`', agent);
      const terminal = route.indexOf('`handle`', pane);
      check(library >= 0 && library < agent && agent < pane && pane < terminal &&
        route.includes('Never pick a terminal by title or screen text') && route.includes('Desk pane'),
      `1400 row 2: ${label} names the Orca agent-pane route in order`);
    }

    // Exercise the documented lookup against Orca replies without making a live ring.
    type Agent = { title: string; kind: string; paneKey: string };
    const { result: { agents } } = JSON.parse(`{"result":{"agents":[
      {"title":"second","kind":"terminal","paneKey":"tab:agent"},
      {"title":"other","kind":"terminal","paneKey":"other:agent"}
    ]}}`) as { result: { agents: [Agent, Agent] } };
    type Terminal = { tabId: string; leafId: string; handle: string; worktreePath: string; title: string; screen: string };
    const { result: { terminals } } = JSON.parse(`{"result":{"terminals":[
      {"tabId":"tab","leafId":"desk","handle":"desk-handle","worktreePath":"/library","title":"second","screen":"second"},
      {"tabId":"tab","leafId":"agent","handle":"agent-handle","worktreePath":"/library","title":"second","screen":"second"},
      {"tabId":"tab","leafId":"agent","handle":"foreign-handle","worktreePath":"/other","title":"second","screen":"second"}
    ]}}`) as { result: { terminals: [Terminal, Terminal, Terminal] } };
    function documentedHandle(agentReplies: Agent[], terminalReplies: Terminal[]): string | undefined {
      const libraryTerminals = terminalReplies.filter(terminal => terminal.worktreePath === '/library');
      const libraryTabs = new Set(libraryTerminals.map(terminal => terminal.tabId));
      const matchingAgents = agentReplies.filter(agent => {
        const [tabId] = agent.paneKey.split(':');
        return agent.title === 'second' && agent.kind === 'terminal' && tabId !== undefined && libraryTabs.has(tabId);
      });
      const [matchingAgent] = matchingAgents;
      if (matchingAgents.length !== 1 || !matchingAgent) return undefined;
      const [tabId, leafId] = matchingAgent.paneKey.split(':');
      const agentTerminals = libraryTerminals.filter(terminal =>
        terminal.tabId === tabId && terminal.leafId === leafId && terminal.handle);
      return agentTerminals.length === 1 ? agentTerminals[0]?.handle : undefined;
    }
    const usesPaneKey = doorbellHelp.includes('`orca agent list --json`') && doorbellHelp.includes('`paneKey`');
    check(usesPaneKey && documentedHandle(agents, terminals) === 'agent-handle',
      '1400 row 2: documented route picks the agent when both panes show the seat name');
    check(usesPaneKey && documentedHandle(agents, terminals.filter(terminal => terminal.handle !== 'agent-handle')) === undefined,
      '1400 row 2: documented route leaves a missing agent terminal unrung');
    check(usesPaneKey && documentedHandle(agents, [...terminals, { ...terminals[1], handle: 'duplicate' }]) === undefined,
      '1400 row 2: documented route leaves ambiguous terminals unrung');
    check(usesPaneKey && documentedHandle([...agents, agents[0]], terminals) === undefined,
      '1400 row 2: documented route leaves ambiguous agents unrung');
    w.activity('second', { assistant: 'codex' });
    const codex = w.capture(0, ['--for', 'second', '--title', 'Codex recipient'], 'codex');
    check(!('relay_line' in codex) && !('ring_line' in codex), '1400: Codex recipient has no ring or relay');
    equal(w.cli(2, ['hub', 'new', 'closed', '--title', 'Closed']).exit, 0, '1400: closed Hub created');
    equal(w.cli(2, ['seat', 'start', 'closed', '--project', 'closed', '--no-launch']).exit, 0, '1400: free seat created');
    const closed = w.capture(0, ['--for', 'closed', '--title', 'Closed recipient'], 'codex');
    check(!('relay_line' in closed), '1400: closed recipient has no relay');
    w.activity('first', { message_name: 'first-peer' });
    const answer = w.capture(1, ['--answers', String(codex['page']), '--title', 'Answer'], 'claude');
    equal(answer['ring_line'], `From second: a letter for you, letters ${answer['page']}`, '1400: answer rings first asker');
    equal(answer['ring_to'], 'first-peer', '1400: answer ring destination');
  } finally { await w.dispose(); }
}

async function section1401(): Promise<void> {
  const w = await letterWorkspace('follow-up');
  try {
    const read = (page: string) => fs.readFileSync(w.file(page), 'utf8');
    const hash = (page: string) => createHash('sha256').update(fs.readFileSync(w.file(page))).digest('hex');
    for (const how of ['answer', 'own close', 'triage', 'route']) {
      const letter = w.capture(0, ['--for', 'second', '--title', `Closed by ${how}`], 'claude');
      const page = String(letter['page']);
      if (how === 'answer') w.capture(1, ['--answers', page, '--title', 'First answer'], 'codex');
      else if (how === 'own close') equal(w.cli(1, ['letters', 'close', page], 'codex').exit, 0, '1401: own close');
      else if (how === 'route') w.capture(1, ['--for', 'first', '--routes', page, '--title', 'Route'], 'codex');
      else fs.writeFileSync(w.file(page), read(page).replace('review: pending', 'review: done'));
      const before = hash(page);
      const follow = w.capture(1, ['--answers', page, '--title', `Follow-up ${how}`], 'codex');
      equal(follow['for_seat'], 'first', `1401: ${how} reply to first asker`);
      equal(follow['answers'], page, `1401: ${how} JSON links follow-up`);
      if (typeof follow['page'] === 'string') check(read(follow['page']).includes(`answers: ${page}\n`), `1401: ${how} reply frontmatter link`);
      same(follow['answered'], { page, status: 'unchanged' }, `1401: ${how} says unchanged`);
      check(String(follow['next']).includes(`${page} was already closed; this reply is linked to it and leaves it closed.`), `1401: ${how} next explains follow-up`);
      equal(hash(page), before, `1401: ${how} closed bytes unchanged`);
      const wrong = w.cli(0, ['capture', 'letters', '--answers', page, '--title', 'Wrong seat', '--body', 'No'], 'claude');
      check(wrong.exit !== 0 && wrong.stderr.includes("letter for seat 'second'"), `1401: ${how} wrong recipient refused by name`);
      const close = w.cli(1, ['letters', 'close', page, '--json'], 'codex');
      if (how === 'own close') {
        equal(w.json(close)['status'], 'already closed', '1401: repeat own close succeeds unchanged');
        equal(hash(page), before, '1401: repeat close changes no bytes');
        equal(w.cli(1, ['capture', 'letters', '--for', 'first', '--routes', page, '--title', 'Another route', '--body', 'No'], 'codex').exit, 0, '1401: own-close proof still permits route');
      } else if (how === 'answer') {
        // The answer recorded the closer's proof (s236 row 21): a repeat close is a no-op, and routing says already closed.
        equal(close.exit, 0, `1401: answer repeat close exits zero: ${close.stderr}`);
        equal(w.json(close)['status'], 'already closed', '1401: answer repeat close says already closed');
        equal(hash(page), before, '1401: answer repeat close changes no bytes');
        equal(w.cli(1, ['letters', 'close', page, '--json'], 'codex').stdout, close.stdout, '1401: a second repeat close prints the same output');
        const route = w.cli(1, ['capture', 'letters', '--for', 'first', '--routes', page, '--title', 'Another route', '--body', 'No'], 'codex');
        check(route.exit !== 0 && route.stderr.includes('already closed') && !route.stderr.includes('reopened'), `1401: answer route refused as already closed: ${route.stderr}`);
        equal(hash(page), before, '1401: answer route refusal changes no bytes');
      } else {
        check(close.exit !== 0 && close.stderr.includes('already closed'), `1401: ${how} repeat close still refused`);
        const route = w.cli(1, ['capture', 'letters', '--for', 'first', '--routes', page, '--title', 'Another route', '--body', 'No'], 'codex');
        check(route.exit !== 0 && route.stderr.includes('already closed'), `1401: ${how} route still refused`);
      }
    }
    for (const field of ['answered_by', 'routed_to']) {
      const letter = w.capture(0, ['--for', 'second', '--title', `Reopened ${field}`], 'claude');
      const page = String(letter['page']);
      fs.writeFileSync(w.file(page), read(page).replace('review: pending', `review: pending\n${field}: notes/prior`));
      const refused = w.cli(1, ['capture', 'letters', '--answers', page, '--title', 'Reopened answer', '--body', 'No'], 'codex');
      check(refused.exit !== 0 && refused.stderr.includes(`still carries ${field}`), `1401: reopened ${field} still refused`);
    }
  } finally { await w.dispose(); }
}

async function section1402(): Promise<void> {
  const w = await letterWorkspace('reopened-list');
  const started = Date.now();
  try {
    const empty = w.cli(1, ['letters', 'list'], 'codex');
    equal(empty.stdout.trim(), "No open letters for seat 'second'.", '1402: empty list is unchanged');
    const open = w.capture(0, ['--for', 'second', '--title', 'Ordinary open'], 'claude');
    const oldText = w.cli(1, ['letters', 'list'], 'codex').stdout;
    const oldJson = w.json(w.cli(1, ['letters', 'list', '--json'], 'codex'));
    equal(oldJson['count'], 1, '1402: ordinary open count unchanged');
    check(!('reopened_count' in oldJson), '1402: no reopened_count key without reopened letters');
    check(!('reopened' in oldJson['letters'][0]), '1402: ordinary JSON row unchanged');
    const other = w.capture(1, ['--for', 'first', '--title', 'Other seat reopened'], 'codex');
    const reopen = (page: string, field: string) => fs.writeFileSync(w.file(page), fs.readFileSync(w.file(page), 'utf8')
      .replace('review: pending', `review: pending\n${field}: notes/prior`));
    reopen(String(other['page']), 'answered_by');
    equal(w.cli(1, ['letters', 'list'], 'codex').stdout, oldText, '1402: another seat reopened letter does not change output');
    for (const field of ['answered_by', 'routed_to']) {
      const letter = w.capture(0, ['--for', 'second', '--title', `Reopened ${field}`], 'claude');
      const page = String(letter['page']);
      reopen(page, field);
      const text = w.cli(1, ['letters', 'list'], 'codex').stdout;
      const listed = w.json(w.cli(1, ['letters', 'list', '--json'], 'codex'));
      const row = listed['letters'].find((item: Record<string, unknown>) => item['page'] === page);
      equal(row?.['reopened'], true, `1402: ${field} reopened JSON row`);
      check(text.includes(`from first: Reopened ${field}  [reopened: answer with a new letter --for first, or close it with triage]`), `1402: ${field} remedy line`);
      check(!text.includes(String(other['page'])), '1402: other seat still absent');
      check(text.indexOf(String(open['page'])) < text.indexOf(page), '1402: open letters precede reopened letters');
      const count = field === 'answered_by' ? 1 : 2;
      check(text.includes(`1 open letter, ${count} reopened for seat 'second', oldest first:`), `1402: ${field} count line`);
      check(listed['count'] === 1 && listed['reopened_count'] === count, `1402: ${field} JSON counts open and reopened apart: ${JSON.stringify(listed)}`);
      const close = w.cli(1, ['letters', 'close', page], 'codex');
      check(close.exit !== 0 && close.stderr.includes(`still carries ${field}`), `1402: ${field} close still refused`);
    }
  } finally {
    await w.dispose();
    process.stdout.write(`section 1402 elapsed: ${(Date.now() - started) / 1000}s\n`);
  }
}

async function section1403(): Promise<void> {
  const w = await letterWorkspace('tidy-moved-section');
  try {
    for (const [page, prefix, names] of [
      ['host', '# Fixture\n\n## Queue\n\n- [ ] Keep.\n\n', ['Review of s1']],
      ['first', '', ['First review']],
      ['pair', '# Fixture\n\n## Queue\n\n- [ ] Keep.\n\n', ['Review of s1', 'Review of s2']],
    ] as const) {
      const body = prefix + names.map(name => `## ${name}\n\n- Accepted ${name}.\n\n`).join('') + '## Later\n\n- [ ] Keep later.\n';
      const file = path.join(w.ws, 'collection/projects/first', `${page}.md`);
      fs.writeFileSync(file, body);
      const args = ['hub', 'tidy', 'first', '--page', page, ...names.flatMap(name => ['--section', name])];
      const pre = w.json(w.cli(0, [...args, '--preflight'], 'codex'));
      equal(pre['proof'], 'passed', `1403: ${page} preflight preserves every line`);
      const applied = w.json(w.cli(0, [...args, '--user-confirmed', '--plan-id', String(pre['plan_id'])], 'codex'));
      equal(applied['written'], true, `1403: ${page} applied`);
      const after = fs.readFileSync(file, 'utf8');
      const pointers = after.split('\n').filter(line => line.startsWith('Tidied '));
      equal(pointers.length, names.length, `1403: ${page} one pointer per moved section`);
      for (const [index, name] of names.entries()) {
        check(pointers[index]?.includes(` from ## ${name}:`) === true, `1403: ${page} pointer ${index} names ${name}: ${pointers.join(' | ')}`);
        check(!after.split('\n').includes(`## ${name}`), `1403: ${page} moved heading absent`);
      }
      check(!pointers.some(line => /from ## (?:Queue|\(page\)):/.test(line)), `1403: ${page} no host or page name`);
      check(after.indexOf(pointers[0] ?? 'missing pointer') < after.indexOf('## Later'), `1403: ${page} pointer stays before later section`);
      if (prefix) check(after.indexOf('- [ ] Keep.') < after.indexOf(pointers[0] ?? 'missing pointer'), `1403: ${page} pointer follows host content`);
      else check(after.trimStart().startsWith('Tidied '), '1403: first section pointer stands at page top');
      const history = fs.readFileSync(path.join(w.ws, 'collection', String(pre['notes_page_path'])), 'utf8');
      for (const name of names) check(history.includes(`## ${name}\n\n- Accepted ${name}.`), `1403: ${page} history keeps ${name} whole`);
    }
  } finally { await w.dispose(); }
}

async function section1404(): Promise<void> {
  const kc = await import('../../src/kickoffcheck.ts');
  const prohibited = 'STAY OUT OF: Never run `git push origin master`; do not run `node tools/gate.ts --tier push`.';
  same(kc.builderPushLines(prohibited), [], '1404: quoted push prohibitions pass');
  equal(kc.builderPushLines('Run `node tools/gate.ts --tier push`, never skip it.').length, 1, '1404: later never does not excuse an order');
  same(kc.builderPushLines('ROWS:\n1. Run no `gate.ts --tier push`; the lander checks it.'), [], '1404: section 240 no gate form');
  same(kc.builderPushLines('NOT CHARTERED: `node tools/gate.ts --tier push`.'), [], '1404: section 240 exempt heading');
  same(kc.builderPushLines('TRAIN: release-1-2-0\nROWS:\n1. **The 1.2.0 bump commit.** `node tools/gate.ts --tier push`.'), [], '1404: section 240 release');
  equal(kc.builderPushLines('TRAIN: release-1-2-0\nROWS:\n1. Reword the guide; `node tools/gate.ts --tier push`.').length, 1, '1404 s293-r4: a release-prefixed TRAIN alone exempted a push-tier order');
  equal(kc.builderPushLines('Push with `git push origin int/c137:master`.').length, 1, '1404: section 240 master refspec');
  for (const command of ['node ./tools/gate.ts --tier push', 'git -C . push origin HEAD:master', 'git -c core.foo=bar --no-pager --literal-pathspecs push origin HEAD:refs/heads/master']) {
    equal(kc.builderPushLines(`Run \`${command}\`.`).length, 1, `1404: refuse push form ${command}`);
  }
  same(kc.builderPushLines('Run `git -C . push origin int/c155`.'), [], '1404: feature branch push passes');
}

async function section1405(): Promise<void> {
  const kc = await import('../../src/kickoffcheck.ts');
  const areas = { lanes: { 'hubs-and-letters': ['hubs'], tooling: ['tooling'] }, areas: { hubs: [], tooling: ['tools/kickoff-check.mts', 'tools/gate.ts', 'tools/land.mts'] } };
  const text = 'WHY NOW:\n- **Lane:** hubs-and-letters\n- **Cross-lane:** `tools/kickoff-check.mts` for checking.\n- **Cross-lane:** `tools/gate.ts` for gate proof.\nOWNS PATHS:\n- `tools/kickoff-check.mts`\n- `tools/gate.ts`\nSTAY OUT OF: nothing';
  same(kc.laneProblems(text, areas), [], '1405: every Cross-lane line counts');
  const problems = kc.laneProblems(text.replace('STAY OUT OF:', '- `tools/land.mts`\nSTAY OUT OF:'), areas);
  check(problems.length === 1 && problems[0]!.includes('tools/land.mts'), `1405: undeclared third path refused: ${JSON.stringify(problems)}`);
  // kickoffs/s293-r2 row 14: the one-lane rule is gone. A Kickoff over two real lanes, each crossing on its own line, is
  // complete; a crossing left off is named with the line it needs, and nobody is told to give the work to its own lane.
  const real = JSON.parse(fs.readFileSync(path.join(PROGRAM_ROOT, 'docs', 'areas.json'), 'utf8')) as { lanes: Record<string, string[]>; areas: Record<string, string[]> };
  const hub = real.areas['hubs']![0]!, seat = real.areas['seats']![0]!, book = real.areas['books']![0]!;
  const multi = `WHY NOW:\n- **Lane:** hubs-and-letters\n- **Cross-lane:** \`${seat}\` for the seat fix.\n- **Cross-lane:** \`${book}\` for the Book fix.\n` +
    `OWNS PATHS:\n- \`${hub}\`\n- \`${seat}\`\n- \`${book}\`\nSTAY OUT OF: nothing`;
  same(kc.laneProblems(multi, real), [], '1405 s293-r2: a Kickoff over three lanes with its Cross-lane lines was refused');
  check(!kc.kickoffVerdict(multi, { adrFiles: [], areas: real }).problems.some((line: string) => /lane/i.test(line)), '1405 s293-r2: the verdict refused a named crossing');
  const missing = kc.laneProblems(multi.replace(/^- \*\*Cross-lane:\*\* `[^`]+` for the Book fix\.\n/m, ''), real);
  check(missing.length === 1 && missing[0]!.includes(book) && missing[0]!.includes('Cross-lane') && !/own lane|rule 9/.test(missing[0]!),
    `1405 s293-r2: an unnamed crossing was not asked for its line alone: ${JSON.stringify(missing)}`);
  const template = fs.readFileSync(path.join(PROGRAM_ROOT, 'docs', 'kickoff-template.md'), 'utf8');
  check(!/stays in one lane|one lane from docs/.test(template) && template.includes('- **Cross-lane:**'), '1405 s293-r2: the template still keeps a Kickoff in one lane');
  check(!/carries ready items of one car in one lane|stay in that lane's areas/.test(fs.readFileSync(path.join(PROGRAM_ROOT, 'docs', 'dev-loop-orchestrator.md'), 'utf8')), '1405 s293-r2: the authoring guide still keeps a Kickoff in one lane');
}

async function section1406(): Promise<void> {
  const kc = await import('../../src/kickoffcheck.ts');
  const record = { schema: 1, items: [ { id: 'main', status: 'open' }, { id: 'first', status: 'open' }, { id: 'second', status: 'open' }, { id: 'finished', status: 'done' } ] };
  const text = 'TRAIN: main (lane:fixes)\n';
  const bad = kc.trainProblems(text + 'SPARE TRAIN: `finished`, absent\n', record);
  same(bad, ['finished', 'absent'].map(id => `SPARE TRAIN id '${id}' is not an open item in the train register; a spare comes from the open train`), '1406: done and absent spare ids refused');
  same(kc.trainProblems(text + 'SPARE TRAIN: `first`, second\n', record), [], '1406: two open spare ids pass');
  same(kc.trainProblems(text, record), [], '1406: no spare line unchanged');
}

async function section1407(): Promise<void> {
  const kc = await import('../../src/kickoffcheck.ts');
  const owns = "In `kernel/src/verbs.ts`: the `train` declaration's `usage`, `details` and argument table only.";
  const rows = '1. Add `train weigh <id> [--lane <slug>]`.\n   Done when: it sets.\n2. Add `deskpost train check [--json]` and keep `train page --by lane`.\n   Done when: it checks.';
  const text = `OWNS: ${owns}\nOWNS PATHS:\n- \`kernel/src/verbs.ts\`\nSTAY OUT OF: nothing\nROWS:\n${rows}\nCHARTER: build`;
  const warnings = (body: string) => kc.kickoffVerdict(body, { adrFiles: [] }).warnings.filter(line => line.includes('commandAction, kernel/src/verbs.ts'));
  const found = warnings(text);
  check(found.length === 1 && found[0]!.startsWith('row 1 names train weigh,') && !found[0]!.includes('train page'), `1407: warn once for the first new action: ${JSON.stringify(found)}`);
  check(!kc.kickoffVerdict(text, { adrFiles: [] }).problems.some(line => line.includes('commandAction,')), '1407: missing actions ownership warns only');
  same(warnings(text.replace('and argument table', ', `actions` and argument table')), [], '1407: owning actions suppresses the warning');
  same(warnings(text.replace(rows, '1. Keep `train page --by lane`.\n   Done when: it lists.')), [], '1407: existing action passes');
  same(warnings(text.replace('- `kernel/src/verbs.ts`', '- `kernel/src/train.ts`')), [], '1407: no verbs.ts ownership passes');
  same(warnings(text.replace('`train` declaration', '`train` implementation')), [], '1407: other declaration phrasing passes');
  const prefixed = warnings(text.replace('train weigh <id> [--lane <slug>]', 'deskpost train weigh <id>'));
  check(prefixed.length === 1 && prefixed[0]!.startsWith('row 1 names train weigh,'), '1407: optional deskpost prefix');
  same(warnings(text.replace(rows, '1. Read `train --json`, `train <id>` and `unknown set`.\n   Done when: read.')), [], '1407: options, placeholders and unknown verbs pass');
}

async function section1408(): Promise<void> {
  const kc = await import('../../src/kickoffcheck.ts');
  const probes = [
    'No row is done until you run `git push origin master`.',
    'Never forget to run `git push origin master`.',
    "Don't wait for review, just run `git push origin master`.",
    'Never mind the hold, run `git push origin master`.',
    'Do not stop, run `node tools/gate.ts --tier push`.',
    'No need to wait, then `git push origin HEAD:master`.',
    'Run with no `--force` `git push origin master`.',
  ];
  for (const sentence of probes) {
    same(kc.builderPushLines(`ROWS:\n1. ${sentence}`).map(found => found.line), [2], `1408: structural order: ${sentence}`);
    for (const heading of ['STAY OUT OF', 'NOT CHARTERED', 'NOT BUILDING']) {
      same(kc.builderPushLines(`${heading}:\n${sentence}`), [], `1408: prohibition under ${heading}: ${sentence}`);
    }
  }
  for (const command of [
  "npm test | git push origin master",
  "npm test & git push origin master",
  "env X=1 git push origin master",
  "(git push origin master)",
  "git push origin \"master\"",
  "git push --all origin",
  "git push --mirror origin",
  "node.exe tools/gate.ts --tier push",
  "npx tsx tools/gate.ts --tier push",
  "node --env-file .env tools/gate.ts --tier push",
  "node --env-file-if-exists .env tools/gate.ts --tier push"
]) {
    same(kc.builderPushLines('ROWS:\n1. Run '+String.fromCharCode(96)+command+String.fromCharCode(96)+'.').map(found => found.line), [2], '1408: extra push form '+command);
  }
  for (const command of ['git log --all', 'npx tsx tools/other.ts --tier push']) {
    same(kc.builderPushLines('ROWS:\n1. Run '+String.fromCharCode(96)+command+String.fromCharCode(96)+'.'), [], '1408: other command '+command);
  }
  for (const heading of ['ROWS', 'NOT CHARTERED', 'STAY OUT OF', 'NOT BUILDING']) {
    const fence = String.fromCharCode(96).repeat(3);
    same(kc.builderPushLines(`${heading}:\n${fence}powershell\ngit push origin master\n${fence}`).map(found => found.line), heading === 'ROWS' ? [3] : [], `1408: fenced push under ${heading}`);
    same(kc.builderPushLines(`${heading}:\n${fence}\ngit log\n${fence}`), [], `1408: fenced log under ${heading}`);
  }
  const cases: [string, string, number[]][] = [
    ...[
      'git --git-dir .git push origin master',
      'git --work-tree . push origin master',
      'git --namespace example push origin master',
      'git --exec-path tools push origin master',
      'git -P push origin master',
      'node --no-warnings tools/gate.ts --tier push',
      'node --import module tools/gate.ts --tier push',
      'node D:/repo/tools/gate.ts --tier=push',
      'node D:\\repo\\tools\\gate.ts --tier push',
      'npm test && git push origin master',
      'npm test || node tools/gate.ts --tier push',
      'npm test; git push origin master',
    ].map(command => [command, `ROWS:\n1. Run \`${command}\`.`, [2]] as [string, string, number[]]),
    ['git-dir without push', 'ROWS:\n1. Run `git log --git-dir x`.', []],
    ['negation earlier', 'ROWS:\n1. If the hook does not fail, run `git push origin master`.', [2]],
    ['not later', 'ROWS:\n1. Now, not later, run `git push origin HEAD:master`.', [2]],
    ['negation inside code', 'ROWS:\n1. Run `npm test --no-color`, then `git push origin master`.', [2]],
    ['plain order', 'ROWS:\n1. Run `git push origin master`.', [2]],
    ['one-line triple span', 'ROWS:\n```git push origin master```\n1. Run `git push origin master`.', [2, 3]],
    ['unclosed fence leaves later inline order visible', 'ROWS:\n```sh\n1. Run `git push origin master`.', [3]],
    ['two-command prohibition', 'STAY OUT OF: Never run `node tools/gate.ts --tier push` or `git push origin master`.', []],
    ['deferred git-dir form', 'ROWS:\n1. Run `git --git-dir .git push origin master`.', [2]],
    ['stay out opening', 'STAY OUT OF: Do not run `git push origin master`.', []],
    ['close label', 'Close: Never use `git push origin master`.', [1]],
    ['governing suffix', 'ROWS:\n1. For this unit you must not run `git push origin master`.', [2]],
  ];
  for (const [name, text, expected] of cases) {
    const actual = kc.builderPushLines(text).map(found => found.line);
    same(actual, expected, `1408: ${name}: lines ${JSON.stringify(actual)}`);
  }
  for (const heading of ['STAY OUT OF', 'NOT CHARTERED', 'NOT BUILDING', 'ROWS']) {
    for (const boundary of ['NOTE:', 'Context:', '  ROWS:']) {
      const body = `${heading}:\n${boundary} Run \`git push origin master\`.`;
      const starts = kc.sectionStarts(body);
      equal(starts.length, 1, `1408: ${heading} boundary ${boundary} keeps one section`);
      equal(starts[0]?.name, heading, `1408: ${heading} boundary ${boundary} agrees with parser`);
      same(kc.builderPushLines(body).map(found => found.line), heading === 'ROWS' ? [2] : [], `1408: ${heading} boundary ${boundary}`);
    }
  }
  const { spawnSync } = await import('node:child_process');
  const { childEnv } = await import('../gate-env.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-c155-areas-'));
  try {
    for (const file of ['tools/kickoff-check.mts', 'kernel/src/kickoffcheck.ts', 'kernel/src/verbs.ts', 'kernel/src/contentpath.ts', 'kernel/test/gate-lock.ts']) {
      const target = path.join(root, file); fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.copyFileSync(path.join(PROGRAM_ROOT, file), target);
    }
    fs.mkdirSync(path.join(root, 'docs/adr'), { recursive: true });
    fs.writeFileSync(path.join(root, 'docs/areas.json'), '{ malformed');
    const file = path.join(root, 'kickoff.md');
    fs.writeFileSync(file, kc.REQUIRED_SECTIONS.map(name => name === 'ROWS' ? 'ROWS:\n1. Check.\n   Done when: checked.' : name === 'CLOSE' ? 'CLOSE: **Stop.**' : name === 'OWNS PATHS' ? 'OWNS PATHS:\n- `a.ts`' : `${name}: filled`).join('\n'));
    const ran = spawnSync(process.execPath, [path.join(root, 'tools/kickoff-check.mts'), file],
      { env: { ...childEnv(), DESKPOST_GATE_DIR: root, HOME: root, USERPROFILE: root, APPDATA: root, LOCALAPPDATA: root }, encoding: 'utf8', windowsHide: true, timeout: 60000 });
    check(ran.status === 1 && `${ran.stdout}${ran.stderr}`.includes('docs/areas.json'), `1408: malformed areas refused by name: ${ran.status}: ${ran.stdout}${ran.stderr}`);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

async function section1409(): Promise<void> {
  const kc = await import('../../src/kickoffcheck.ts');
  const record = { schema: 1, items: [{ id: 'main', status: 'open' }, { id: 'spare', status: 'open' }, { id: 'finished', status: 'done' }] };
  const main = 'TRAIN: main (lane:fixes)\n';
  same(kc.trainProblems(main + 'SPARE TRAIN: spare (lane:fixes), finished (note), absent\n', record),
    ['finished', 'absent'].map(id => `SPARE TRAIN id '${id}' is not an open item in the train register; a spare comes from the open train`), '1409: every id after notes checked');
  same(kc.trainProblems(main + 'SPARE TRAIN: none (taken elsewhere)\n', record), [], '1409: none with note means no spares');
  check(kc.trainProblems(main + 'SPARE TRAIN: Kickoff Check\n', record).some(line => line.includes('SPARE TRAIN: Kickoff Check')), '1409: no id names its line');
  same(kc.trainProblems(main + 'SPARE TRAIN: none\n', record), [], '1409: none means no spares');
  same(kc.trainProblems(main + 'SPARE TRAIN: spare (lane:fixes)\n', record), [], '1409: spare id stops before note');
  same(kc.trainProblems(main + 'SPARE TRAIN: spare\nSPARE TRAIN: finished\n', record),
    ["SPARE TRAIN id 'finished' is not an open item in the train register; a spare comes from the open train"], '1409: second spare line is checked');
  check(kc.trainProblems(main + 'SPARE TRAIN: spare, Kickoff Check\n', record).some(line => line.includes('Kickoff Check')), '1409: malformed piece after valid id is named');
  same(kc.trainProblems(main + 'SPARE TRAIN: a (lane:fixes), b\n', { schema: 1, items: [...record.items, { id: 'a', status: 'open' }, { id: 'b', status: 'open' }] }), [], '1409: notes keep both valid pieces');
  const { spawnSync } = await import('node:child_process');
  const { childEnv } = await import('../gate-env.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-c155-train-order-'));
  try {
    const file = path.join(root, 'kickoff.md'), register = path.join(root, 'train.json');
    const body = kc.REQUIRED_SECTIONS.map(name => name === 'ROWS' ? 'ROWS:\n1. Check.\n   Done when: checked.' : name === 'CLOSE' ? 'CLOSE: **Stop.**' : name === 'OWNS PATHS' ? 'OWNS PATHS:\n- `a.ts`' : `${name}: main`).join('\n');
    fs.writeFileSync(file, body);
    fs.writeFileSync(register, JSON.stringify(record));
    for (const args of [[file, '--train', register], ['--train', register, file]]) {
      const ran = spawnSync(process.execPath, [path.join(PROGRAM_ROOT, 'tools/kickoff-check.mts'), ...args],
        { env: { ...childEnv(), DESKPOST_GATE_DIR: root, HOME: root, USERPROFILE: root, APPDATA: root, LOCALAPPDATA: root }, encoding: 'utf8', windowsHide: true, timeout: 60000 });
      equal(ran.status, 0, `1409: train argument order ${JSON.stringify(args)}: ${ran.stdout}${ran.stderr}`);
    }
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

async function section1410(): Promise<void> {
  const w = await letterWorkspace('reopened-first-asker');
  const agent = process.platform === 'win32'
    ? spawn(process.execPath, ['-e', 'setTimeout(() => {}, 600000)'], { detached: true, stdio: 'ignore' })
    : spawn('sleep', ['600'], { detached: true, stdio: 'ignore' });
  agent.unref();
  const home = path.join(w.root, 'home');
  const thirdCli = (args: string[]) => runCli([...args, '--workspace', w.ws], { cwd: w.root, env: {
    HOME: home, USERPROFILE: home, APPDATA: home, LOCALAPPDATA: home, CODEX_HOME: home,
    LIBRARY_WORKSPACE: '', LIBRARY_WORKSPACES: path.join(w.root, 'reg'), LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '',
    AI_LIBRARY_MCP_URL: '', AI_LIBRARY_PROJECT_ID: '', LIBRARY_SHARED_COLLECTION_ROOT: '',
    CLAUDE_PID: String(agent.pid), DESKPOST_ASSISTANT: 'codex' } });
  try {
    w.json(thirdCli(['hub', 'new', 'third', '--title', 'Third', '--json']));
    const enter = ['seat', 'enter', 'third', '--create', '--project', 'third', '--agent-pid', String(agent.pid), '--deadline-seconds', '10'];
    const pre = w.json(thirdCli([...enter, '--preflight']));
    w.json(thirdCli([...enter, '--plan-id', String(pre['plan_id'])]));
    equal(thirdCli(['desk', 'open', 'book', 'letters', '--location', 'shelf', '--seat', 'third']).exit, 0, '1410: third opens letters');
    const original = w.capture(0, ['--for', 'second', '--title', 'First asker'], 'claude');
    const routed = w.capture(1, ['--routes', String(original['page']), '--for', 'third', '--title', 'Routed asker'], 'codex');
    const page = String(routed['page']);
    const file = w.file(page);
    const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').replace('review: pending', 'review: pending\nanswered_by: notes/prior');
    fs.writeFileSync(file, text);
    const listed = thirdCli(['letters', 'list']);
    equal(listed.exit, 0, '1410: routed reopened list succeeds');
    check(listed.stdout.includes('answer with a new letter --for first,') && !listed.stdout.includes('--for second'), '1410: routed remedy names first asker, not router: ' + listed.stdout);
    const row = w.json(thirdCli(['letters', 'list', '--json']))['letters'].find((item: Record<string, unknown>) => item['page'] === page);
    equal(row?.['asker'], 'first', '1410: routed JSON asker');
    fs.writeFileSync(file, text.replace(/\norigin_library_id: [^\n]*/g, '').replace('review: pending', 'origin_library_id: 11111111-1111-4111-8111-111111111111\nreview: pending'));
    const away = thirdCli(['letters', 'list']);
    equal(away.exit, 0, '1410: foreign reopened list succeeds');
    check(away.stdout.includes('the first asker is first in another Library; answer with a new letter through the Postbox, or close it with triage') && !away.stdout.includes('--for '), '1410: foreign remedy names Postbox and has no local --for: ' + away.stdout);
    fs.writeFileSync(file, text.replace(/^(?:origin_seat|origin_seat_id|from_seat|from_seat_id):.*\n/gm, ''));
    const missing = thirdCli(['letters', 'list']);
    check(missing.exit === 0 && missing.stdout.includes('[reopened: answer with a new letter, or close it with triage]'), '1410: missing asker has no invented recipient');
    const missingRow = w.json(thirdCli(['letters', 'list', '--json']))['letters'].find((item: Record<string, unknown>) => item['page'] === page);
    equal(missingRow?.['asker'], null, '1410: missing JSON asker is null');
  } finally { agent.kill(); await w.dispose(); }
}

async function section1411(): Promise<void> {
  const w = await letterWorkspace('answer-preview-scope');
  try {
    const letter = w.capture(0, ['--for', 'second', '--title', 'Preview answer'], 'claude');
    const page = String(letter['page']);
    const args = ['capture', 'letters', '--answers', page, '--title', 'Answer preview', '--body', 'Answered.', '--json'];
    const open = w.json(w.cli(1, [...args, '--preflight'], 'codex'));
    const expected = `It also closes ${page} (review: done, reviewed:, answered_by:), journalled with the new note. Nothing is removed.`;
    check(String(open['scope']).endsWith(expected), '1411: open answer scope keeps exact closing text');
    const appliedOpen = w.json(w.cli(1, args, 'codex'));
    equal(appliedOpen['scope'], open['scope'], '1411: open applied scope matches preview');
    const closed = w.json(w.cli(1, [...args, '--preflight'], 'codex'));
    check(String(closed['scope']).endsWith(`It links to ${page}, which is already closed and is left unchanged; nothing is removed.`) && !String(closed['scope']).includes('It also closes'), '1411: closed answer preview says already closed and is left unchanged: ' + closed['scope']);
    const appliedClosed = w.json(w.cli(1, args, 'codex'));
    equal(appliedClosed['scope'], closed['scope'], '1411: closed applied scope matches preview');
    equal(appliedClosed['answered']?.status, 'unchanged', '1411: closed application agrees with scope');
  } finally { await w.dispose(); }
}

async function section1412(): Promise<void> {
  const kc = await import('../../src/kickoffcheck.ts');
  const body = 'TRAIN: main\nWHY NOW: fix\nOWNS PATHS:\n- `a.ts`\nSTAY OUT OF: nothing\nROWS:\n1. Change a.\n   Done when: checked.\nNOT BUILDING:\n2. A sentence without completion.\nNET LINES: small\nCHARTER: build\nCLOSE: **Stop.**';
  same(kc.describeProblems(kc.checkKickoff(body)), [], '1412: NOT BUILDING ends numbered rows');
  const verdict = kc.kickoffVerdict(body, { adrFiles: [] });
  check(verdict.sectionNames.includes('NOT BUILDING') && verdict.sectionNames.includes('NET LINES'), '1412: both headings are recognized');
  const spare = 'OWNS: In `kernel/src/verbs.ts`: the `train` declaration usage only.\nOWNS PATHS:\n- `kernel/src/verbs.ts`\nSTAY OUT OF: nothing\nROWS:\nS1. Add `deskpost train weigh <id>`.\n   Done when: checked.\nCHARTER: build';
  check(kc.kickoffVerdict(spare, { adrFiles: [] }).warnings.some(line => line.startsWith('row S1 names train weigh,')), '1412: spare adding an action warns');
  check(!kc.kickoffVerdict(spare.replace('usage only', 'usage and actions'), { adrFiles: [] }).warnings.some(line => line.includes('commandAction,')), '1412: spare owning actions passes');
}

async function section1413(): Promise<void> {
  const kc = await import('../../src/kickoffcheck.ts');
  const invalid = kc.ownsPaths('OWNS PATHS:\n- `a.ts` extra\nSTAY OUT OF: nothing').problems.join('\n');
  check(invalid.includes('one backticked path or glob per bullet') && invalid.includes('nothing after it'), '1413: invalid entry says its shape');
  for (const absolute of ['/outside/file.ts', 'D:/outside/file.ts']) {
    const problem = kc.ownsPaths(`OWNS PATHS:\n- \`${absolute}\`\nSTAY OUT OF: nothing`).problems.join('\n');
    check(problem.includes('OWNS PATHS lists repository paths') && problem.includes('outside the repository in OWNS'), `1413: outside file has a home: ${absolute}`);
  }
  const { spawnSync } = await import('node:child_process');
  const { childEnv } = await import('../gate-env.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-c155-usage-'));
  try {
    const help = spawnSync(process.execPath, [path.join(PROGRAM_ROOT, 'tools/kickoff-check.mts'), '--help'],
      { env: { ...childEnv(), DESKPOST_GATE_DIR: root, HOME: root, USERPROFILE: root, APPDATA: root, LOCALAPPDATA: root }, encoding: 'utf8', windowsHide: true, timeout: 60000 });
    check(help.status === 2 && help.stdout.includes('--train <register file>') && help.stdout.includes('internal/train/register.json'), '1413: usage names the train register file');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

async function section1414(): Promise<void> {
  const w = await letterWorkspace('letters-read-route');
  try {
    const letter = w.capture(0, ['--for', 'second', '--title', 'Read this letter'], 'codex');
    const page = String(letter['page']);
    const listed = w.cli(1, ['letters', 'list'], 'codex');
    check(listed.stdout.includes(`Read with read_open_book_page: slug letters, page ${page}, place shelf.`), '1414: text names the exact validated reader route');
    const bare = w.cli(1, ['letters'], 'codex');
    equal(bare.exit, 0, '1414: bare letters succeeds');
    equal(bare.stdout, listed.stdout, '1414: bare letters lists the same letters');
    const row = w.json(w.cli(1, ['letters', 'list', '--json'], 'codex'))['letters'].find((item: Record<string, unknown>) => item['page'] === page);
    same(row?.['read_route'], { tool: 'read_open_book_page', book: 'letters', page, place: 'shelf' }, '1414: JSON names tool, Book, page and place');
    equal(w.cli(1, ['desk', 'open', 'book', 'reports', '--location', 'shelf']).exit, 0, '1414: open reports');
    w.json(w.cli(1, ['capture', 'reports', '--title', 'A pending report', '--body', 'Please look.', '--json']));
    const bareReports = w.cli(1, ['reports']);
    check(bareReports.exit === 0 && bareReports.stdout.includes('A pending report'), '1414: bare reports lists the pending report');
    const reports = w.json(w.cli(1, ['reports', '--json']));
    same(reports, w.json(w.cli(1, ['reports', 'list', '--json'])), '1414: bare reports uses the same list action');
    const unknown = w.cli(1, ['reports', 'bogus']);
    check(unknown.exit !== 0 && unknown.stderr.includes("has no action 'bogus'"), '1414: an unknown reports action still refuses');
    const processHelp = runCli(['process']);
    check(processHelp.exit !== 0 && /(?:deskpost|library) process list/.test(processHelp.stderr) && !processHelp.stderr.includes("''"),
      '1414: process requires an action and names its list route');
  } finally { await w.dispose(); }

  // REPORTS LIST READS THE REPORTS BOOK ONCE (kickoffs/s249 row 1): 100 Reports, 30 of them filed under this seat's name,
  // each note read once, and the list is exactly the Reports `reports amend` accepts on the same fixture.
  const { reportsListVerb, reportsVerb } = await import('../../src/capture.ts');
  const r = await letterWorkspace('s249-reports-list');
  try {
    equal(r.cli(0, ['desk', 'open', 'book', 'reports', '--location', 'shelf']).exit, 0, '1414: Reports open for the filing seat');
    const filed = (who: number) => String(r.json(r.cli(who, ['capture', 'reports', '--local', '--title', `Report ${who}`, '--body', 'Fixture report', '--json'])).page);
    const notes = path.join(r.ws, 'shelf', 'reports', 'wiki', 'notes');
    const mine = fs.readFileSync(path.join(notes, path.basename(filed(0)) + '.md'), 'utf8');
    const theirs = fs.readFileSync(path.join(notes, path.basename(filed(1)) + '.md'), 'utf8');
    for (const name of fs.readdirSync(notes)) fs.rmSync(path.join(notes, name));
    // The filing seat's 30: 21 pending and closable, and one of each refusal the check makes (frozen, each triage link,
    // malformed, an earlier seat of the same name, seatless, another Library's); the other seat's 70 are not this seat's.
    const frozen: Array<(text: string) => string> = [
      text => text.replace('review: pending', 'review: done'),
      text => text.replace('review: pending', 'review: pending\nfiled_to: projects/first/notes/fixed'),
      text => text.replace('review: pending', 'review: pending\nsuperseded_by: notes/newer'),
      text => text.replace('review: pending', 'review: pending\nanswered_by: notes/answer'),
      text => text.replace('review: pending', 'review: pending\nrouted_to: notes/routed'),
      text => text.replace('review: pending', 'review: pending\nreview: pending'),
      text => text.replace(/^from_seat_id: .*$/m, 'from_seat_id: ' + '0'.repeat(32)),
      text => text.replace(/^from_seat: .*\n/m, '').replace(/^from_seat_id: .*\n/m, ''),
      text => text.replace('review: pending', 'review: pending\nfrom_library_id: 13131313-1313-4313-8313-131313131313'),
    ];
    const pages: string[] = [];
    for (let i = 0; i < 100; i++) {
      const base = (i < 30 ? mine : theirs).replace(/^captured: .*$/m, `captured: 2026-12-01T06:${String(i % 60).padStart(2, '0')}:00Z`)
        .replace(/^# .*$/m, `# Fixture report ${i}`);
      const text = i < frozen.length ? frozen[i]!(base) : base;
      check(i >= frozen.length || text !== base, `1414: refusal ${i} changes its note`);
      pages.push(`notes/s249-${String(i).padStart(3, '0')}`);
      fs.writeFileSync(path.join(notes, `s249-${String(i).padStart(3, '0')}.md`), text);
    }
    const listed = await countedRun(r.ws, 'first', () => reportsListVerb([], r.ws));
    equal(listed.value.refusal, null, '1414: reports list succeeds in process');
    const noteReads = listed.reads.filter(file => file.startsWith('shelf/reports/wiki/notes/'));
    equal(noteReads.length, 100, '1414: reports list reads 100 notes: ' + noteReads.length);
    equal(new Set(noteReads).size, 100, '1414: reports list reads each of the 100 notes once');
    const value = listed.value.value as Record<string, any>;
    same(value, r.json(r.cli(0, ['reports', 'list', '--json'])), '1414: the command lists what the verb lists');
    const listedPages = (value.reports as Array<{ page: string }>).map(report => report.page);
    same(listedPages, pages.slice(frozen.length, 30), '1414: exactly the filing seat\'s closable Reports are listed');
    // The negative control: `reports amend` looks each note up and checks it, and accepts exactly the listed ones.
    const update = path.join(r.root, 's249-update.md');
    fs.writeFileSync(update, 'A fixture update.\n');
    const amended = await countedRun(r.ws, 'first', () => pages.filter(page => reportsVerb('amend', [page, '--content-path', update], r.ws).refusal === null));
    same(amended.value, listedPages, '1414: the list is exactly the Reports amend accepts');
    // TWO FILES, ONE PAGE (the s249 self-review's Must): on a case-sensitive disk x.MD and x.md are both notes/x, and amend
    // finds x.MD first, so the list leaves x.md out when x.MD is not closable. A stand-in x.MD, the other seat's, serves
    // that disk on every platform.
    fs.writeFileSync(path.join(notes, 's249-collide.md'), mine.replace(/^# .*$/m, '# Collide'));
    const collide = 'notes/s249-collide', shadow = path.join(notes, 's249-collide.MD');
    const { syncBuiltinESMExports } = await import('node:module');
    const fsObject = fs as unknown as Record<string, any>;
    const readdir = fsObject['readdirSync'], read = fsObject['readFileSync'];
    const listWith = async (shadowed: boolean) => {
      try {
        if (shadowed) {
          fsObject['readdirSync'] = function (this: unknown, dir: unknown, ...rest: unknown[]) {
            const items = readdir.call(this, dir, ...rest);
            return path.resolve(String(dir)) === path.resolve(notes) ? [...items, { name: path.basename(shadow), isFile: () => true }] : items;
          };
          fsObject['readFileSync'] = function (this: unknown, file: unknown, ...rest: unknown[]) {
            return path.resolve(String(file)) === shadow ? theirs : read.call(this, file, ...rest);
          };
        }
        const ran = await countedRun(r.ws, 'first', () => reportsListVerb([], r.ws));
        return { pages: (ran.value.value as Record<string, any>).reports.map((report: { page: string }) => report.page) as string[], reads: ran.reads };
      } finally { fsObject['readdirSync'] = readdir; fsObject['readFileSync'] = read; syncBuiltinESMExports(); }
    };
    same((await listWith(false)).pages, [...listedPages, collide], '1414: alone, the pending x.md is listed beside the others');
    const shadowed = await listWith(true);
    same(shadowed.pages, listedPages, '1414: behind the other seat\'s x.MD, x.md alone is left out, as amend would refuse it');
    check(['shelf/reports/wiki/notes/s249-collide.MD', 'shelf/reports/wiki/notes/s249-collide.md'].every(file => shadowed.reads.includes(file)), '1414: the list read both files of the page');
  } finally { await r.dispose(); }
}

async function section1415(): Promise<void> {
  const help = runCli(['hub', 'edit', '--help']);
  equal(help.exit, 0, '1415: hub edit help succeeds');
  check(help.stdout.includes('Every column-zero list entry in ## Now starts with - [ ] or - [x].'), '1415: Now list entry marker rule is in help');
  const w = await letterWorkspace('now-paragraph');
  try {
    const edit = (content: string) => w.cli(0, ['hub', 'edit', 'first', '--mode', 'append-section', '--section', 'Now', '--content', content, '--json']);
    const paragraph = 'This is a new orientation paragraph.';
    const result = edit(paragraph);
    equal(w.json(result).written, true, '1415: the paragraph is written');
    check(result.stderr.includes('WARNING:') && result.stderr.includes(paragraph), '1415: the warning names the paragraph');
    const list = edit('- [ ] Bread for tomorrow');
    equal(w.json(list).written, true, '1415: the checked list format still writes');
    check(!list.stderr.includes(paragraph), '1415: an existing paragraph is not warned about again');
    check(edit('- Missing a checkbox').exit !== 0, '1415: a list entry still requires a checkbox');
  } finally { await w.dispose(); }
}

async function section1416(): Promise<void> {
  const { ownsPaths } = await import('../../src/kickoffcheck.ts');
  for (const entries of ['', '- `/a`', '- `C:a`', '- `a.ts` extra', '- ``', '- `a/../b`', '- `none`\n- `a.ts`']) {
    const problems = ownsPaths(`OWNS PATHS:\n${entries}\nSTAY OUT OF: nothing`).problems;
    check(problems.length > 0 && problems.every(line => line.startsWith('OWNS PATHS:')), `1416: every refusal has the prefix: ${entries}`);
  }
}

async function section1417(): Promise<void> {
  const kc = await import('../../src/kickoffcheck.ts');
  const closed = 'ROWS:\n```sh\nNOT CHARTERED:\ngit push origin master\n```\n1. Run `git push origin master`.';
  same(kc.sectionStarts(closed).map(s => s.name), ['ROWS'], '1417: fenced heading starts no section');
  same(kc.builderPushLines(closed).map(s => s.line), [4, 6], '1417: fenced heading cannot hide either push');
  const unclosed = 'ROWS:\n```sh\n1. Run `git push origin master`.';
  const problems = kc.kickoffVerdict(unclosed, { adrFiles: [] }).problems;
  same(problems.filter(p => p.includes('unclosed code fence')), ['unclosed code fence at line 2'], '1417: unclosed fence refused once');
  same(kc.builderPushLines(unclosed).map(s => s.line), [3], '1417: unclosed fence does not hide inline push');
  same(kc.builderPushLines('ROWS:\n```git push origin master```').map(s => s.line), [2], '1417: one-line span is an order');
  const safe = 'NOT CHARTERED:\n```sh\nROWS:\ngit push origin master\n```';
  same(kc.builderPushLines(safe), [], '1417: fenced heading cannot end prohibition');
  same(kc.kickoffVerdict(closed, { adrFiles: [] }).problems.filter(p => p.includes('unclosed code fence')), [], '1417: closed fence accepted');
}

async function section1418(): Promise<void> {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-train-show-'));
  const home = path.join(root, 'home'), ws = path.join(root, 'ws');
  fs.mkdirSync(home);
  const env = { HOME: home, USERPROFILE: home, APPDATA: home, LOCALAPPDATA: home, CODEX_HOME: home,
    LIBRARY_WORKSPACE: '', LIBRARY_WORKSPACES: path.join(root, 'registry'), LIBRARY_SEAT: 'planner', LIBRARY_SEAT_CLAIM: '',
    AI_LIBRARY_MCP_URL: '', AI_LIBRARY_PROJECT_ID: '', LIBRARY_SHARED_COLLECTION_ROOT: '' };
  const train = (args: string[]) => runCli(['train', ...args, '--workspace', ws], { cwd: root, env });
  try {
    equal(runCli(['init', ws], { cwd: root, env: { ...env, LIBRARY_SEAT: '' } }).exit, 0, '1418: init');
    equal(train(['add', 'sample', '--title', 'Read one item', '--place', 'foundation', '--lane', 'fixes', '--group', 'readers', '--source', 'projects/work/_project']).exit, 0, '1418: add');
    equal(train(['set', 'sample', '--note', 'Keep this note']).exit, 0, '1418: note');
    equal(train(['add', 'other', '--title', 'Other item', '--place', 'bucket:1']).exit, 0, '1418: another item');
    const file = path.join(ws, 'internal/train/register.json'), history = path.join(ws, 'internal/train/history.jsonl');
    const before = fs.readFileSync(file), log = fs.readFileSync(history);
    const item = JSON.parse(before.toString()).items.find((i: any) => i.id === 'sample');
    const text = train(['show', 'sample']);
    equal(text.exit, 0, '1418: text read');
    for (const value of Object.values(item)) check(text.stdout.includes(String(value)), `1418: text holds ${value}`);
    for (const line of log.toString().trim().split('\n').filter(line => JSON.parse(line).id === 'sample')) check(text.stdout.includes(line), '1418: matching history included');
    check(!text.stdout.includes('Other item') && !text.stdout.includes('"id":"other"'), '1418: other item and history omitted');
    const json = train(['show', 'sample', '--json']);
    equal(json.exit, 0, '1418: JSON read');
    same(JSON.parse(json.stdout || '{}'), item, '1418: JSON is stored item');
    const missing = train(['show', 'absent']);
    check(missing.exit === 1 && missing.stderr.includes('absent'), '1418: unknown id refused by name');
    const unknown = train(['unknown-action']);
    check(unknown.exit === 1 && unknown.stderr.includes('show'), '1418: unknown action lists show');
    check(before.equals(fs.readFileSync(file)) && log.equals(fs.readFileSync(history)), '1418: reads and refusals change nothing');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

async function section1419(): Promise<void> {
  const { sectionRangeProblems } = await import('../../src/kickoffcheck.ts');
  const numbering = { section_ranges: { hubs: [1400, 1599], books: [1000, 1199], tools: [1800, 1999] }, grandfathered_sections: {} } as const;
  const body = 'WHY NOW:\n- **Lane:** hubs\n- **Cross-lane:** `kernel/test/lanes/books.ts` for a paired test.\n- **Cross-lane:** `kernel/test/lanes/tools.covers.json` for its claim.\nOWNS PATHS:\n- `kernel/test/lanes/books.ts`\n- `kernel/test/lanes/tools.covers.json`\nSTAY OUT OF: nothing';
  same(sectionRangeProblems(body, numbering), [], '1419: every Cross-lane line counts');
  const missing = body.replace('- **Cross-lane:** `kernel/test/lanes/tools.covers.json` for its claim.\n', '');
  check(sectionRangeProblems(missing, numbering).some(line => line.includes("lane tools's file")), '1419: an unnamed foreign file still refuses');
  same(sectionRangeProblems(body.replace(/books\.ts/g, 'books.*').replace(/tools\.covers\.json/g, 'tools.*'), numbering), [], '1419: patterns on both Cross-lane lines count');
}

async function section1420(): Promise<void> {
  const { docsFileRouteWarnings } = await import('../../src/kickoffcheck.ts');
  const row = (command: string) => `ROWS:\n2. Check.\n   Done when: \`${command}\` passes.\nCLOSE: **Stop.**`;
  for (const command of ['node tools/docs-gate.ts --file', 'node tools/docs-gate.ts --file ', 'node tools/docs-gate.ts --file --json', 'node tools/docs-gate.ts --file ""']) {
    const warnings = docsFileRouteWarnings(row(command));
    check(warnings.length === 1 && warnings[0]?.includes('row 2') === true && warnings[0]?.includes('--file needs a path') === true, `1420: bare file warns: ${command}`);
  }
  same(docsFileRouteWarnings(row('node tools/docs-gate.ts --file docs/readme.md')), [], '1420: document path is allowed');
  check(docsFileRouteWarnings(row('node tools/docs-gate.ts --file kernel/src/cli.ts')).some(line => line.includes('behaviour file')), '1420: behaviour path still warns');
  same(docsFileRouteWarnings('ROWS:\n2. Run `node tools/docs-gate.ts --file`.\n   Done when: checked.'), [], '1420: only Done when is judged');
}

async function section1421(): Promise<void> {
  const { builderPushLines } = await import('../../src/kickoffcheck.ts');
  const orders = ['node --title review tools/gate.ts --tier push', 'node -C development tools/gate.ts --tier push',
    String.raw`node C:\dev\app\tools\gate.ts --tier=push`, 'node /abs/tools/gate.ts --tier push',
    'git push --repo=origin master', 'git push --repo origin master', 'git --git-dir .git push origin master',
    'git -P push origin master', 'git status && git push origin master'];
  const safe = ['node tools/other.ts --tier push', 'node --title tools/gate.ts other.ts --tier push',
    'git log --oneline master', 'git push origin int/w21', 'git push --repo=origin int/w21'];
  for (const command of orders) {
    equal(builderPushLines('ROWS:\n1. Run `' + command + '`.').length, 1, `1421: order: ${command}`);
    equal(builderPushLines('NOT CHARTERED:\n`' + command + '`').length, 0, `1421: prohibition: ${command}`);
  }
  for (const command of safe) equal(builderPushLines('ROWS:\n1. Run `' + command + '`.').length, 0, `1421: safe: ${command}`);
}


async function section1422(): Promise<void> {
  const { builderPushLines } = await import('../../src/kickoffcheck.ts');
  for (const command of ["printf '%s' 'example; git push origin master ; end'", "echo 'a && git push origin master'", 'echo "a || git push origin master"'])
    equal(builderPushLines('ROWS:\n`' + command + '`').length, 0, `1422: quoted text: ${command}`);
  for (const command of ['true; git push origin master', "'node' tools/gate.ts --tier push"])
    equal(builderPushLines('ROWS:\n`' + command + '`').length, 1, `1422: command: ${command}`);
}


async function section1423(): Promise<void> {
  const { spawnSync } = await import('node:child_process');
  const { childEnv } = await import('../gate-env.ts');
  const kc = await import('../../src/kickoffcheck.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-w21-base-'));
  try {
    const { repositoryNeutralEnv } = await import('../../src/gitenv.ts');
    const base = spawnSync('git', ['-C', PROGRAM_ROOT, 'rev-parse', 'HEAD'], { encoding: 'utf8', env: repositoryNeutralEnv() }).stdout.trim();
    fs.writeFileSync(path.join(root, 'slots'), JSON.stringify({ slots: 2, u2Tip: base }));
    const block = kc.templateBlock(fs.readFileSync(path.join(PROGRAM_ROOT, 'docs/kickoff-template.md'), 'utf8'));
    const run = (value: string) => {
      const file = path.join(root, 'kickoff.md');
      fs.writeFileSync(file, block.replace('as committed at `<SHA>`', 'as committed at ' + value));
      return spawnSync(process.execPath, [path.join(PROGRAM_ROOT, 'tools/kickoff-check.mts'), file],
        { encoding: 'utf8', timeout: 60000, env: { ...childEnv(), HOME: root, USERPROFILE: root, APPDATA: root, LOCALAPPDATA: root,
          TEMP: root, TMP: root, TMPDIR: root, DESKPOST_GATE_DIR: root, DESKPOST_KICKOFF_TEST_REPOSITORY: PROGRAM_ROOT } });
    };
    const unquoted = run('4a33b3c6;');
    check(unquoted.status === 1 && unquoted.stdout.includes('header holds "4a33b3c6"'), '1423: unquoted header value named');
    const empty = run('');
    check(empty.status === 1 && empty.stdout.includes('header holds nothing'), '1423: absent header value named');
    const valid = run('`' + base + '`');
    check(valid.status === 0 && !valid.stdout.includes('BASE:'), `1423: full backticked base passes: ${valid.stdout}${valid.stderr}`);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}


async function section1424(): Promise<void> {
  const { builderPushLines } = await import('../../src/kickoffcheck.ts');
  same(builderPushLines('ROWS:\n```sh\necho safe\n```git push origin master```'), [], '1424: closing fence inline span is a marker');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-w21-history-'));
  const ws = path.join(root, 'ws');
  const env = { HOME: root, USERPROFILE: root, APPDATA: root, LOCALAPPDATA: root, CODEX_HOME: root,
    TEMP: root, TMP: root, TMPDIR: root, LIBRARY_WORKSPACE: '', LIBRARY_WORKSPACES: path.join(root, 'registry'),
    LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '', AI_LIBRARY_MCP_URL: '', AI_LIBRARY_PROJECT_ID: '', LIBRARY_SHARED_COLLECTION_ROOT: '' };
  try {
    equal(runCli(['init', ws], { cwd: root, env }).exit, 0, '1424: init');
    equal(runCli(['train', 'add', 'sample', '--title', 'Sample', '--place', 'foundation', '--workspace', ws], { cwd: root, env: { ...env, LIBRARY_SEAT: 'planner' } }).exit, 0, '1424: add');
    fs.appendFileSync(path.join(ws, 'internal/train/history.jsonl'), '\n{damaged\n');
    const result = runCli(['train', 'show', 'sample', '--workspace', ws], { cwd: root, env });
    check(result.exit === 1 && result.stderr.includes('internal/train/history.jsonl') && result.stderr.includes('line 3'), '1424: damaged history names file and line: ' + result.stderr);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}


async function section1425(): Promise<void> {
  const { kickoffVerdict } = await import('../../src/kickoffcheck.ts');
  const body = 'OWNS:\n- New sections 1425 to 1426.\nOWNS PATHS:\n- `a.ts`\nSTAY OUT OF: nothing';
  const started = Date.now();
  const taken = kickoffVerdict(body, { adrFiles: [], covers: { '1425': ['kernel/src/x.ts'] } }).warnings;
  check(taken.some(w => w.includes('1425') && w.includes('taken at the base')), '1425: taken number warns');
  check(!taken.some(w => w.includes('1426') && w.includes('taken at the base')), '1425: free number does not warn');
  check(!kickoffVerdict(body, { adrFiles: [] }).warnings.some(w => w.includes('taken at the base')), '1425: no claims gives no taken warning');
  check(Date.now() - started < 2000, '1425: warnings take under two seconds');
}


async function section1426(): Promise<void> {
  const { kickoffVerdict } = await import('../../src/kickoffcheck.ts');
  const { pathChecks, selectSections } = await import('../../../tools/section-select.mts');
  const mapped = (file: string) => {
    if (pathChecks([file]).length) return true;
    try { selectSections({ changed: [file], selftestHunks: [], selftestText: '', covers: { schema: 1, about: '', sections: {} } }); return true; }
    catch (error) { if ((error as Error).message.startsWith('unmapped changed path ')) return false; throw error; }
  };
  const body = (files: string[]) => 'OWNS PATHS:\n' + files.map(file => '- `' + file + '`').join('\n') + '\nSTAY OUT OF: nothing';
  const warnings = (files: string[], exists = false) => kickoffVerdict(body(files), { adrFiles: [], newPathMapped: file => exists || mapped(file) }).warnings;
  check(warnings(['docs/x.yaml']).some(line => line.includes('docs/x.yaml') && line.includes('tools/check-map.json')), '1426: unmapped new path warns');
  for (const files of [['docs/x.yaml', 'tools/check-map.json'], ['kernel/src/x.ts'], ['tools/x.mts'], ['.githooks/x'], ['docs/x.md'], ['docs/areas.json']])
    check(!warnings(files).some(line => line.includes('unmapped new path')), `1426: mapped or exempt path passes: ${files}`);
  check(!warnings(['docs/x.yaml'], true).some(line => line.includes('unmapped new path')), '1426: existing path passes');
  const inventory = 'tools/INVENTORY.md';
  const map = 'tools/check-map.json';
  const added = 'tools/new.mts', old = 'tools/old.mts';
  const toolBase = { trackedPaths: new Set([old, inventory, map]), mapped: () => false };
  const draft = (name: string, file: string, more: string[] = []) =>
    draftKickoff('   ' + name + ': \x60' + file + '\x60', [file, ...more].map(item => '- \x60' + item + '\x60').join('\n'));
  const addition = draft('Files', added);
  const problems = kickoffVerdict(addition, { adrFiles: [], toolBase }).problems;
  for (const required of [inventory, map]) {
    check(problems.some(line => line.includes(added) && line.includes(required)), '1426: tool addition names ' + required);
  }
  check(kickoffVerdict(draft('Deletes', old), { adrFiles: [], toolBase }).problems
    .some(line => line.includes(old) && line.includes(inventory)), '1426: tool deletion requires inventory ownership');
  same(kickoffVerdict(draft('Files', added, [inventory]), { adrFiles: [], toolBase: { ...toolBase, mapped: () => true } }).problems,
    [], '1426: mapped tool addition with inventory ownership passes');
  same(kickoffVerdict(draft('Files', old), { adrFiles: [], toolBase }).problems, [], '1426: ordinary tool edit passes');
  same(kickoffVerdict(addition, { adrFiles: [] }).problems, [], '1426: form check without checkout facts still passes');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-w21-map-'));
  try {
    const { spawnSync } = await import('node:child_process');
    const { childEnv } = await import('../gate-env.ts');
    const file = path.join(root, 'kickoff.md');
    fs.writeFileSync(file, body(['docs/x.yaml']));
    const ran = spawnSync(process.execPath, [path.join(PROGRAM_ROOT, 'tools/kickoff-check.mts'), file],
      { encoding: 'utf8', timeout: 60000, env: { ...childEnv(), HOME: root, USERPROFILE: root, APPDATA: root, LOCALAPPDATA: root,
        TEMP: root, TMP: root, TMPDIR: root, DESKPOST_GATE_DIR: root } });
    check(ran.stdout.includes('unmapped new path docs/x.yaml'), '1426: source tool supplies its real map predicate');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }

}


async function section1427(): Promise<void> {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-w21-own-page-temp-'));
  const saved = [process.env['TEMP'], process.env['TMP'], process.env['TMPDIR']];
  for (const key of ['TEMP', 'TMP', 'TMPDIR']) process.env[key] = temp;
  try {
  const w = await letterWorkspace('w21-own-page');
  try {
    equal(w.cli(0, ['desk', 'open', 'project', 'first']).exit, 0, '1427: open Hub');
    const body = (page: string) => '# sample kickoff: self link\nTRAIN: sample\nWHY NOW: [[projects/first/' + page + ']]\nOWNS PATHS:\n- `a.ts`\nSTAY OUT OF: nothing\nROWS:\n1. Change.\n   Done when: checked.\nCHARTER: build\nCLOSE: **Stop.**';
    const file = path.join(w.root, 'kickoff.md');
    fs.writeFileSync(file, body('kickoffs/sample'));
    const posted = w.cli(0, ['hub', 'edit', 'first', '--mode', 'new-page', '--page', 'kickoffs/sample', '--content-path', file]);
    equal(posted.exit, 0, '1427: self-link posts: ' + posted.stderr);
    check(fs.existsSync(path.join(w.ws, 'collection/projects/first/kickoffs/sample.md')), '1427: self-link page written');
    fs.writeFileSync(file, body('kickoffs/absent'));
    const absent = w.cli(0, ['hub', 'edit', 'first', '--mode', 'new-page', '--page', 'kickoffs/other', '--content-path', file]);
    check(absent.exit === 1 && absent.stderr.includes('projects/first/kickoffs/absent'), '1427: another absent page refused');
  } finally { await w.dispose(); }
  } finally {
    ['TEMP', 'TMP', 'TMPDIR'].forEach((key, n) => { if (saved[n] === undefined) delete process.env[key]; else process.env[key] = saved[n]; });
    fs.rmSync(temp, { recursive: true, force: true });
  }
}


async function section1428(): Promise<void> {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-w21-r2-close-'));
  const saved = ['TEMP', 'TMP', 'TMPDIR'].map(key => process.env[key]);
  for (const key of ['TEMP', 'TMP', 'TMPDIR']) process.env[key] = temp;
  try {
    const w = await letterWorkspace('w21-r2-close');
    try {
      const letter = w.capture(0, ['--for', 'second', '--title', 'Close values'], 'codex');
      const { pathToFileURL } = await import('node:url');
      const clock = path.join(w.root, 'clock.mjs');
      fs.writeFileSync(clock, "const original = Date.prototype.toISOString; let tick = 0; Date.prototype.toISOString = function () { return original.call(new Date(this.getTime() + 1000 * tick++)); };\n");
      const oldOptions = process.env['NODE_OPTIONS'];
      const closeWithClock = (args: string[], who: number) => {
        process.env['NODE_OPTIONS'] = (oldOptions ?? '') + ' --import=' + pathToFileURL(clock).href;
        try { return w.json(w.cli(who, args, 'codex')); }
        finally { if (oldOptions === undefined) delete process.env['NODE_OPTIONS']; else process.env['NODE_OPTIONS'] = oldOptions; }
      };
      const note = 'handled "exactly"';
      const closed = closeWithClock(['letters', 'close', String(letter['page']), '--note', note, '--json'], 1);
      const stamp = fs.readFileSync(w.file(String(letter['page'])), 'utf8').match(/^reviewed: (.+)$/m)?.[1];
      check(!!stamp && String(closed['scope']).includes('reviewed: ' + stamp), '1428: letter scope names the written stamp');
      check(String(closed['scope']).includes('closed_note: ' + JSON.stringify(note)), '1428: letter scope names exact note');
      check(String(closed['scope']).includes('no new page is written'), '1428: letter scope says no new page');
      equal(w.cli(0, ['desk', 'open', 'book', 'reports', '--location', 'shelf']).exit, 0, '1428: open reports');
      const report = w.json(w.cli(0, ['capture', 'reports', '--local', '--title', 'Withdraw values', '--body', 'Fixture report', '--json'], 'codex'));
      const page = String(report['page'] ?? String(report['note_page']).replace(/^.*\/wiki\//, ''));
      const withdrawn = closeWithClock(['reports', 'withdraw', page, '--note', note, '--json'], 0);
      const text = fs.readFileSync(path.join(w.ws, 'shelf/reports/wiki', page + '.md'), 'utf8');
      const reviewed = text.match(/^reviewed: (.+)$/m)?.[1];
      check(!!reviewed && String(withdrawn['scope']).includes('reviewed: ' + reviewed), '1428: report scope names written stamp');
      check(String(withdrawn['scope']).includes('closed_note: ' + JSON.stringify(note)), '1428: report scope names exact note');
      check(String(withdrawn['scope']).includes('no new page is written'), '1428: report scope says no new page');
    } finally { await w.dispose(); }
  } finally {
    ['TEMP', 'TMP', 'TMPDIR'].forEach((key, n) => { if (saved[n] === undefined) delete process.env[key]; else process.env[key] = saved[n]; });
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

async function section1429(): Promise<void> {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-w21-library-card-temp-'));
  const saved = [process.env['TEMP'], process.env['TMP'], process.env['TMPDIR']];
  for (const key of ['TEMP', 'TMP', 'TMPDIR']) process.env[key] = temp;
  try {
  const w = await letterWorkspace('w21-library-card');
  try {
    const local = w.capture(0, ['--for', 'second', '--title', 'Local letter'], 'codex');
    const remote = w.capture(0, ['--for', 'second', '--title', 'Remote letter'], 'codex');
    const file = w.file(String(remote['page']));
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('review: pending', 'review: pending\nfrom_library_card: Far Library\nfrom_library_id: 14000000-0000-4000-8000-000000000002'));
    const listed = w.cli(1, ['letters', 'list'], 'codex');
    equal(listed.exit, 0, '1429: list');
    check(listed.stdout.includes('from first (Far Library): Remote letter'), '1429: remote sender names Library card');
    const captured = fs.readFileSync(w.file(String(local['page'])), 'utf8').match(/^captured: (.+)$/m)?.[1];
    check(listed.stdout.includes(`  ${captured}  from first: Local letter\n    ${local['page']}\n`), '1429: local sender line unchanged');
  } finally { await w.dispose(); }
  } finally {
    ['TEMP', 'TMP', 'TMPDIR'].forEach((key, n) => { if (saved[n] === undefined) delete process.env[key]; else process.env[key] = saved[n]; });
    fs.rmSync(temp, { recursive: true, force: true });
  }
}


async function section1430(): Promise<void> {
  const { builderPushLines } = await import('../../src/kickoffcheck.ts');
  equal(builderPushLines('ROWS:\n`node -- tools/gate.ts --tier push`').length, 1, '1430: double dash runs gate script');
  equal(builderPushLines('ROWS:\n`node -- tools/other.mts --tier push`').length, 0, '1430: other script');
  equal(builderPushLines('NOT CHARTERED:\n`node -- tools/gate.ts --tier push`').length, 0, '1430: prohibition');
}

async function section1431(): Promise<void> {
  const { builderPushLines } = await import('../../src/kickoffcheck.ts');
  equal(builderPushLines('ROWS:\n`node tools/other.mts tools/gate.ts --tier push`').length, 0, '1431: later gate path is an argument');
  equal(builderPushLines('ROWS:\n`node --title="a b" tools/gate.ts --tier push`').length, 1, '1431: quoted option value stays one word');
  for (const command of ['node --title="a b" tools/other.mts tools/gate.ts --tier push', 'node -- tools/other.mts tools/gate.ts --tier push'])
    equal(builderPushLines('ROWS:\n`' + command + '`').length, 0, '1431: options never turn an argument into the script');
}

async function section1432(): Promise<void> {
  const { kickoffVerdict } = await import('../../src/kickoffcheck.ts');
  const verdict = kickoffVerdict('WHY NOW: [[projects/work/_project]]', { adrFiles: [] });
  same(verdict.warnings.filter(line => line.startsWith('names not checked:')), ['names not checked: no Library; run deskpost kickoff check <file> in a Library to check them'], '1432: bare tool gives names remedy');
}

async function section1433(): Promise<void> {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-w21-r2-posted-'));
  const saved = ['TEMP', 'TMP', 'TMPDIR'].map(key => process.env[key]);
  for (const key of ['TEMP', 'TMP', 'TMPDIR']) process.env[key] = temp;
  try {
    const w = await letterWorkspace('w21-r2-posted');
    try {
      const { KNOWN_SECTIONS } = await import('../../src/kickoffcheck.ts');
      const page = (token: string) => KNOWN_SECTIONS.map(name => name === 'ROWS' ? 'ROWS:\n1. Change.\n   Done when: checked.' : name === 'CLOSE' ? 'CLOSE: **Stop.**' : name === 'OWNS PATHS' ? 'OWNS PATHS:\n- `kernel/a.ts`' : name + ': ' + (name === 'WHY NOW' ? token : 'filled')).join('\n');
      const file = path.join(w.root, 'posted.md');
      fs.writeFileSync(file, page('{now}'));
      const draft = w.cli(0, ['kickoff', 'check', file, '--json']);
      check(draft.exit === 1 && draft.stdout.includes('a posted page: run kickoff check --posted'), '1433: single braces refused with posted remedy');
      const posted = w.cli(0, ['kickoff', 'check', file, '--posted', '--json']);
      check(posted.exit === 0 && JSON.parse(posted.stdout).complete === true, '1433: posted mode accepts single braces: ' + posted.stdout + posted.stderr);
      fs.writeFileSync(file, page('{{now}}'));
      for (const flags of [[], ['--posted']]) {
        const ran = w.cli(0, ['kickoff', 'check', file, ...flags, '--json']);
        check(ran.exit === 0 && JSON.parse(ran.stdout).complete === true, '1433: draft accepted either way: ' + ran.stdout + ran.stderr);
      }
    } finally { await w.dispose(); }
  } finally {
    ['TEMP', 'TMP', 'TMPDIR'].forEach((key, n) => { if (saved[n] === undefined) delete process.env[key]; else process.env[key] = saved[n]; });
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

async function section1434(): Promise<void> {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-w21-r2-context-'));
  const saved = ['TEMP', 'TMP', 'TMPDIR'].map(key => process.env[key]);
  for (const key of ['TEMP', 'TMP', 'TMPDIR']) process.env[key] = temp;
  try {
    const w = await letterWorkspace('w21-r2-context');
    try {
      equal(w.cli(0, ['desk', 'open', 'project', 'first']).exit, 0, '1434: open Hub');
      const ran = w.cli(0, ['hook', 'desk-context', '--seat', 'first', '--agent-pid', '0']);
      equal(ran.exit, 0, '1434: hook');
      const text = JSON.parse(ran.stdout).hookSpecificOutput.additionalContext;
      check(text.includes('read_open_book_page(slug, page)'), '1434: book reader arguments');
      check(text.includes("read_open_project_page(slug, page; root _project)"), '1434: project reader arguments and root');
    } finally { await w.dispose(); }
  } finally {
    ['TEMP', 'TMP', 'TMPDIR'].forEach((key, n) => { if (saved[n] === undefined) delete process.env[key]; else process.env[key] = saved[n]; });
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

async function section1435(): Promise<void> {
  const { countAsks, asksText, projectFolderName } = await import('../../src/asks.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-w21-r3-asks-'));
  const saved = ['TEMP', 'TMP', 'TMPDIR'].map(key => process.env[key]);
  for (const key of ['TEMP', 'TMP', 'TMPDIR']) process.env[key] = root;
  try {
    const workspace = path.join(root, 'ws'), config = path.join(root, 'config');
    const folder = path.join(config, 'projects', projectFolderName(workspace));
    fs.mkdirSync(folder, { recursive: true });
    const file = path.join(folder, 'sample.jsonl');
    fs.writeFileSync(file, JSON.stringify({ type: 'session-owner', accountUuid: 'fixture', timestamp: '2026-01-15T12:00:00' }) + '\n');
    const options = { since: '2026-01-14', until: '2026-01-16', configDirectory: config };
    const safe = countAsks(workspace, options);
    same(safe['skipped_records'], { 'session-owner': 1 }, '1435: known safe type still skipped');
    check(!asksText(safe).includes('Unknown records'), '1435: no unknown line without unknown records');
    fs.appendFileSync(file, JSON.stringify({ type: 'future-metadata', tag: 'fixture' }) + '\n');
    const unknown = countAsks(workspace, options);
    same(unknown['unknown_records'], { 'future-metadata': 1 }, '1435: unknown record counted and named');
    same(unknown['skipped_records'], { 'session-owner': 1 }, '1435: unknown is not a safe skip');
    check(asksText(unknown).includes('Unknown records (not judged): future-metadata 1'), '1435: default text names unjudged record');
    equal(unknown['approvals'], 0, '1435: unknown record never invented as a judged approval');
  } finally {
    ['TEMP', 'TMP', 'TMPDIR'].forEach((key, n) => { if (saved[n] === undefined) delete process.env[key]; else process.env[key] = saved[n]; });
    fs.rmSync(root, { recursive: true, force: true });
  }
}

async function section1436(): Promise<void> {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-w21-r2-insert-'));
  const saved = ['TEMP', 'TMP', 'TMPDIR'].map(key => process.env[key]);
  for (const key of ['TEMP', 'TMP', 'TMPDIR']) process.env[key] = temp;
  try {
    const { newProjectBody } = await import('../../src/hubedit.ts');
    const nested = '# Items\n\n## Now\n\n- [ ] Parent\n  - [ ] Child\n\n## Next\n\nKeep.\n';
    equal(newProjectBody(nested, 'InsertItem', '', '- [ ] Another child', 'Child', false), nested.replace('  - [ ] Child\n', '  - [ ] Child\n  - [ ] Another child\n'), '1436: nested insertion inherits indent in Now');
    let refusedNow = false;
    try { newProjectBody(nested, 'InsertItem', 'Now', '- Missing status', 'Parent', false); }
    catch (error) { refusedNow = String(error).includes('status marker'); }
    check(refusedNow, '1436: insertion keeps the Now status rule');
    const w = await letterWorkspace('w21-r2-insert');
    try {
      equal(w.cli(0, ['desk', 'open', 'project', 'first']).exit, 0, '1436: open Hub');
      const file = path.join(w.ws, 'collection/projects/first/notes/items.md');
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const content = path.join(w.root, 'addition.md');
      fs.writeFileSync(content, '- [ ] Inserted.\n');
      const args = ['hub', 'edit', 'first', '--page', 'notes/items', '--mode', 'insert-item', '--section', 'Queue', '--after', 'First item', '--content-path', content];
      for (const eol of ['\n', '\r\n']) {
        const before = '# Items\n\n## Queue\n\n- [ ] First item\n  continuation\n  - nested\n- [ ] Last item\n\n\n## Later\n\nKeep trailing blanks.\n\n'.replace(/\n/g, eol);
        fs.writeFileSync(file, before);
        const pre = w.cli(0, [...args, '--preflight', '--json']);
        equal(pre.exit, 0, '1436: preflight: ' + pre.stderr);
        check(fs.readFileSync(file, 'utf8') === before, '1436: preflight changes nothing');
        if (pre.exit !== 0) continue;
        const plan = JSON.parse(pre.stdout);
        equal(plan.confirmation_required, false, '1436: insertion ungated');
        const stale = w.cli(0, [...args, '--plan-id', 'stale']);
        check(stale.exit === 1 && stale.stderr.includes('plan-id'), '1436: stale plan refused');
        equal(fs.readFileSync(file, 'utf8'), before, '1436: stale plan preserves bytes');
        const applied = w.cli(0, [...args, '--plan-id', plan.plan_id, '--json']);
        equal(applied.exit, 0, '1436: apply: ' + applied.stderr);
        equal(fs.readFileSync(file, 'utf8'), before.replace('- [ ] Last item', '- [ ] Inserted.' + eol + '- [ ] Last item'), '1436: other bytes preserved including nested lines and endings');
      }
      for (const [match, body] of [['Absent item', '- [ ] First item\n'], ['First item', '- [ ] First item\n- [ ] First item again\n']]) {
        fs.writeFileSync(file, '# Items\n\n## Queue\n\n' + body);
        const call = args.map(value => value === 'First item' ? match! : value);
        const ran = w.cli(0, [...call, '--preflight']);
        check(ran.exit === 1 && ran.stderr.includes(match!), '1436: absent or duplicate match refused by name: ' + ran.stderr);
      }
    } finally { await w.dispose(); }
  } finally {
    ['TEMP', 'TMP', 'TMPDIR'].forEach((key, n) => { if (saved[n] === undefined) delete process.env[key]; else process.env[key] = saved[n]; });
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

async function section1437(): Promise<void> {
  const { builderPushLines } = await import('../../src/kickoffcheck.ts');
  for (const command of ['node --conditions development tools/gate.ts --tier push', 'node --watch-path src tools/gate.ts --tier push', 'node --redirect-warnings warnings.log tools/gate.ts --tier push'])
    equal(builderPushLines('ROWS:\n`' + command + '`').length, 1, '1437: value option still runs gate: ' + command);
  for (const command of ['node --conditions development tools/other.mts tools/gate.ts --tier push', 'node -e "x" tools/gate.ts --tier push', 'node - tools/gate.ts --tier push', 'node --eval="x" tools/gate.ts --tier push', 'node -p "x" tools/gate.ts --tier push', 'node --print "x" tools/gate.ts --tier push'])
    equal(builderPushLines('ROWS:\n`' + command + '`').length, 0, '1437: gate is not the script: ' + command);
  equal(builderPushLines('NOT CHARTERED:\n`node --conditions development tools/gate.ts --tier push`').length, 0, '1437: prohibition stays allowed');
}

async function section1438(): Promise<void> {
  const { kickoffVerdict } = await import('../../src/kickoffcheck.ts');
  const warnings = (pattern: string) => kickoffVerdict('OWNS PATHS:\n- `' + pattern + '`', { adrFiles: [], newPathMapped: () => false }).warnings.filter(line => line.includes('unmapped new path'));
  same(warnings('none'), [], '1438: none is not a new path');
  same(warnings('<path or pattern>'), [], '1438: a placeholder is not a new path');
  check(warnings('docs/x.yaml').some(line => line.includes('docs/x.yaml')), '1438: real unmapped path still warns');
}

async function section1439(): Promise<void> {
  const { kickoffVerdict } = await import('../../src/kickoffcheck.ts');
  const { judgeKickoff } = await import('../../src/hubnewpage.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-w21-r4-hint-'));
  const saved = ['TEMP', 'TMP', 'TMPDIR'].map(key => process.env[key]);
  for (const key of ['TEMP', 'TMP', 'TMPDIR']) process.env[key] = root;
  try {
    const body = 'WHY NOW: {now}';
    const hint = ' (a posted page: run kickoff check --posted)';
    for (const [name, judge] of [
      ['kickoffVerdict', (postedHint: boolean | undefined) => kickoffVerdict(body, { adrFiles: [], postedHint })],
      ['judgeKickoff', (postedHint: boolean | undefined) => judgeKickoff(body, root, { programRoot: PROGRAM_ROOT, train: false, names: false, postedHint })],
    ] as const) {
      const plain = judge(undefined).problems;
      check(plain.some(line => line.includes('{now}')), '1439: ' + name + ' still refuses placeholders');
      check(!plain.some(line => line.includes(hint)), '1439: ' + name + ' defaults to no command hint');
      same(judge(false).problems, plain, '1439: ' + name + ' false keeps plain refusal');
      same(judge(true).problems, plain.map(line => line.includes('{now}') ? line + hint : line), '1439: ' + name + ' opt-in adds only placeholder hint');
    }
  } finally {
    ['TEMP', 'TMP', 'TMPDIR'].forEach((key, n) => { if (saved[n] === undefined) delete process.env[key]; else process.env[key] = saved[n]; });
    fs.rmSync(root, { recursive: true, force: true });
  }
}

async function section1440(): Promise<void> {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-w21-r4-triager-'));
  const saved = ['TEMP', 'TMP', 'TMPDIR'].map(key => process.env[key]);
  for (const key of ['TEMP', 'TMP', 'TMPDIR']) process.env[key] = root;
  const home = path.join(root, 'home'), ws = path.join(root, 'ws');
  fs.mkdirSync(home);
  const env = { HOME: home, USERPROFILE: home, APPDATA: home, LOCALAPPDATA: home, CODEX_HOME: home,
    TEMP: root, TMP: root, TMPDIR: root, LIBRARY_WORKSPACE: '', LIBRARY_WORKSPACES: path.join(root, 'registry'), LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '',
    AI_LIBRARY_MCP_URL: '', AI_LIBRARY_PROJECT_ID: '', LIBRARY_SHARED_COLLECTION_ROOT: '' };
  try {
    equal(runCli(['init', ws], { cwd: root, env }).exit, 0, '1440: init');
    const cache = path.join(ws, 'internal', 'postbox', 'state.json');
    fs.mkdirSync(path.dirname(cache), { recursive: true });
    const pin = { library_id: 'far', seat: 'triager', source: 'follow' };
    const entries = [{ library_id: 'other', library_card: 'Other Office' }, { library_id: 'far', library_card: 'Far Office' }];
    for (const [reports_triager, entries_seen, expected] of [
      [pin, entries, 'Far Office'], [pin, [entries[0]], null], [null, entries, null], [pin, undefined, null],
    ] as const) {
      const state = { schema: 1, reports_triager, entries_seen };
      const before = JSON.stringify(state);
      fs.writeFileSync(cache, before);
      const ran = runCli(['postbox', 'status', '--workspace', ws], { cwd: root, env });
      equal(ran.exit, 0, '1440: status reads cache: ' + ran.stderr);
      if (ran.exit !== 0) continue;
      const result = JSON.parse(ran.stdout);
      equal(result.reports_triager_card, expected, '1440: matching card or null');
      same(result.reports_triager, reports_triager ? { ...reports_triager, library_card: expected } : null,
        '1440: status preserves pin fields and adds the matching card or null');
      equal(fs.readFileSync(cache, 'utf8'), before, '1440: status does not write cache');
    }
  } finally {
    ['TEMP', 'TMP', 'TMPDIR'].forEach((key, n) => { if (saved[n] === undefined) delete process.env[key]; else process.env[key] = saved[n]; });
    fs.rmSync(root, { recursive: true, force: true });
  }
}

async function section1441(): Promise<void> {
  const { builderPushLines } = await import('../../src/kickoffcheck.ts');
  for (const command of ['node -expose-gc tools/gate.ts --tier push', 'node -expose_gc tools/gate.ts --tier push', 'node -stack-size=900 tools/gate.ts --tier push', 'node -prof tools/gate.ts --tier push', 'node --conditions development.js tools/gate.ts --tier push', 'node --disable-warning dev.js tools/gate.ts --tier push', 'node --conditions=development.js tools/gate.ts --tier push', 'node --test-reporter spec.js tools/gate.ts --tier push', 'node --some-future-option x.js tools/gate.ts --tier push', 'node -- tools/gate.ts --tier push'])
    equal(builderPushLines('ROWS:\n`' + command + '`').length, 1, '1441: runs gate: ' + command);
  for (const command of ['node -p 1 tools/gate.ts --tier push', 'node -e 1 tools/gate.ts --tier push', 'node --conditions tools/gate.ts tools/other.mts --tier push', 'node -pe 1 tools/gate.ts --tier push', 'node --run build tools/gate.ts --tier push', 'node tools/other.mts tools/gate.ts --tier push'])
    equal(builderPushLines('ROWS:\n`' + command + '`').length, 0, '1441: gate is not script: ' + command);
  equal(builderPushLines('NOT CHARTERED:\n`node --conditions development.js tools/gate.ts --tier push`').length, 0, '1441: prohibition allowed');
}

async function section1442(): Promise<void> {
  const { NODE_VALUE_OPTIONS } = await import('../../src/kickoffcheck.ts');
  const { execFileSync } = await import('node:child_process');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-w21-r5-node-help-'));
  const saved = ['TEMP', 'TMP', 'TMPDIR'].map(key => process.env[key]);
  for (const key of ['TEMP', 'TMP', 'TMPDIR']) process.env[key] = root;
  try {
    const help = execFileSync(process.execPath, ['--help'], { encoding: 'utf8', timeout: 10000 });
    const options = help.split(/\r?\n/).filter(line => /^  -/.test(line))
      .map(line => line.trim().split(/\s{2,}/)[0]!)
      .filter(column => /(?<!\[)=/.test(column))
      .flatMap(column => column.split(', ').map(alias => alias.split('=')[0]!));
    check(options.includes('--conditions') && options.includes('-C') && options.includes('--inspect-port'), '1442: help parser finds value options and aliases');
    const missing = options.filter(option => !NODE_VALUE_OPTIONS.has(option));
    check(missing.length === 0, '1442: NODE_VALUE_OPTIONS missing: ' + missing.join(', '));
    check(!NODE_VALUE_OPTIONS.has('--stack-size'), '1442: V8 stack size requires equals');
  } finally {
    ['TEMP', 'TMP', 'TMPDIR'].forEach((key, n) => { if (saved[n] === undefined) delete process.env[key]; else process.env[key] = saved[n]; });
    fs.rmSync(root, { recursive: true, force: true });
  }
}

async function section1443(): Promise<void> {
  const { builderPushLines } = await import('../../src/kickoffcheck.ts');
  const { execFileSync } = await import('node:child_process');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-w21-r6-node-eval-'));
  const saved = ['TEMP', 'TMP', 'TMPDIR'].map(key => process.env[key]);
  for (const key of ['TEMP', 'TMP', 'TMPDIR']) process.env[key] = root;
  try {
    fs.mkdirSync(path.join(root, 'tools'));
    fs.writeFileSync(path.join(root, 'tools/gate.ts'), 'console.log("GATE-RAN");\n');
    fs.writeFileSync(path.join(root, 'tools/other.mts'), '');
    fs.writeFileSync(path.join(root, 'development.js'), '');
    const forms = [[], ['-expose-gc'], ['-expose_gc'], ['-prof'], ['-trace-gc'], ['-harmony'],
      ['-stack-size=900'], ['-max-old-space-size=100'], ['-abort-on-uncaught-exception'],
      ['-e'], ['-p'], ['-pe', '1'], ['-e', '1'], ['-p', '1'], ['--eval=1'], ['--print'],
      ['--eval', '1'], ['-'], ['-C', 'development.js'], ['--conditions', 'development.js'],
      ['-r', './development.js'], ['--expose-gc'], ['--'], ['--run', 'build'], ['--title=x'],
      ['-expose-gc', '-pe', '1']];
    for (const form of forms) {
      const args = [...form, 'tools/gate.ts', '--tier', 'push'];
      let ran = false;
      try {
        ran = execFileSync(process.execPath, args, { cwd: root, encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'], timeout: 10000 }).split(/\r?\n/).includes('GATE-RAN');
      } catch (error) {
        // A refused option or eval error did not run the gate; infrastructure failures stay loud.
        if (typeof (error as { status?: unknown }).status !== 'number') throw error;
      }
      const ordered = builderPushLines('ROWS:\n`node ' + args.join(' ') + '`').length === 1;
      equal(ordered, ran, '1443: ' + (form.join(' ') || '(none)') + ': Node ran=' + ran + ', rule ordered=' + ordered);
    }
  } finally {
    ['TEMP', 'TMP', 'TMPDIR'].forEach((key, n) => { if (saved[n] === undefined) delete process.env[key]; else process.env[key] = saved[n]; });
    fs.rmSync(root, { recursive: true, force: true });
  }
}

async function section1444(): Promise<void> {
  const { kickoffNames, checkKickoff } = await import('../../src/kickoffcheck.ts');
  same(kickoffNames('`projects/a` page `notes/x` and `projects/b` page `notes/y`').map(hit => hit.name),
    ['projects/a/notes/x', 'projects/b/notes/y'], '1444: next Hub starts its own page list');
  for (const suffix of ['row 2 says', 'WHERE THINGS STAND']) {
    const text = 'as `projects/work` page `kickoffs/c1` ' + suffix;
    check(checkKickoff(text).pointers.length > 0, '1444: Hub pointer ' + suffix);
  }
  equal(checkKickoff('see `projects/work` page `kickoffs/c1` for the history').pointers.length, 0, '1444: history is not a pointer');
}

async function section1445(): Promise<void> {
  const { commaRowLines, trainProblems } = await import('../../src/kickoffcheck.ts');
  const row = '-' + 'Row ';
  equal(commaRowLines(row + '<row-2-id>').length, 0, '1445: hyphenated row id is one row');
  equal(commaRowLines(row + '<2 row ids>').length, 1, '1445: several row ids remain refused');
  const register = { schema: 1, items: ['a', 'b', 'c'].map(id => ({ id, status: 'open' })) };
  for (const list of ['b, and absent', 'b, absent.'])
    check(trainProblems('TRAIN: a (lane:fixes; this unit also carries ' + list + ')', register).some(line => line.includes("id 'absent' is not an open")), '1445: checks ' + list);
  same(trainProblems('TRAIN: a, b, c (lane:fixes)', register),
    ["TRAIN lists 'b', 'c' after a comma; write it as a (lane:fixes; this unit also carries b, c)"], '1445: one complete repair');
}

async function section1446(): Promise<void> {
  const { newSectionDeclarations, pinnedSectionWarnings, revisionEvidenceWarnings } = await import('../../src/kickoffcheck.ts');
  for (const list of ['19,615', '19, 615']) {
    same(newSectionDeclarations('OWNS:\nNew sections ' + list).numbers, [19, 615], '1446: declares ' + list);
    const text = 'OWNS:\nExisting sections ' + list + '\nOWNS PATHS:\n- `kernel/src/kickoffcheck.ts`\nSTAY OUT OF:\nevery self-test section but 1444 to 1449';
    same(pinnedSectionWarnings(text, { '19': ['kernel/src/kickoffcheck.ts'], '615': ['kernel/src/kickoffcheck.ts'] }), [], '1446: pins ' + list);
  }
  const head = '# c108-r2 kickoff: test\nRevision: **r2**\nOPEN:\n';
  equal(revisionEvidenceWarnings(head + 'D:/dev/scratch/deskpost/c108: the old folder').length, 1, '1446: colon ends old folder');
  equal(revisionEvidenceWarnings(head + 'D:/dev/scratch/deskpost/c108-r2: its own').length, 0, '1446: own folder is safe');
}

async function section1447(): Promise<void> {
  const { spawnSync } = await import('node:child_process');
  const { repositoryNeutralEnv } = await import('../../src/gitenv.ts');
  const { templateBlock } = await import('../../src/kickoffcheck.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-w23-repo-'));
  const saved = ['TEMP', 'TMP', 'TMPDIR'].map(key => process.env[key]);
  for (const key of ['TEMP', 'TMP', 'TMPDIR']) process.env[key] = root;
  try {
    const base = spawnSync('git', ['-C', PROGRAM_ROOT, 'rev-parse', 'HEAD'], { encoding: 'utf8', env: repositoryNeutralEnv() }).stdout.trim();
    const gate = path.join(root, 'gate'), empty = path.join(root, 'empty');
    fs.mkdirSync(gate); fs.mkdirSync(empty);
    fs.writeFileSync(path.join(gate, 'slots'), JSON.stringify({ slots: 2, u2Tip: base }));
    const file = path.join(root, 'kickoff.md');
    const block = templateBlock(fs.readFileSync(path.join(PROGRAM_ROOT, 'docs/kickoff-template.md'), 'utf8'));
    fs.writeFileSync(file, block.replace('as committed at `<SHA>`', 'as committed at `' + base + '`'));
    const run = (args: string[], override = empty) => {
      const r = spawnSync(process.execPath, [path.join(PROGRAM_ROOT, 'tools/kickoff-check.mts'), ...args],
        { cwd: root, encoding: 'utf8', timeout: 60000, env: { ...repositoryNeutralEnv(), DESKPOST_GATE_DIR: gate,
          DESKPOST_KICKOFF_TEST_REPOSITORY: override, TEMP: root, TMP: root, TMPDIR: root } });
      return { code: r.status, out: `${r.stdout}${r.stderr}` };
    };
    const bad = run([file]);
    check(bad.code === 1 && bad.out.includes('BASE: cannot compare'), '1447: empty folder refuses BASE');
    for (const args of [['--repo', PROGRAM_ROOT, file], [file, '--repo', PROGRAM_ROOT]]) {
      const good = run(args);
      check(good.code === 0 && !good.out.includes('BASE:'), '1447: explicit checkout overrides fixture: ' + good.out);
    }
    const missing = run([file, '--repo']);
    check(missing.code === 2 && missing.out.includes("cannot read argument '--repo'"), '1447: missing repo value');
    const unset = run([file], '');
    check(unset.code === 0 && !unset.out.includes('BASE:'), '1447: empty override uses tool checkout: ' + unset.out);
  } finally {
    ['TEMP', 'TMP', 'TMPDIR'].forEach((key, n) => { if (saved[n] === undefined) delete process.env[key]; else process.env[key] = saved[n]; });
    fs.rmSync(root, { recursive: true, force: true });
  }
}

async function section1448(): Promise<void> {
  const { checkLetterGo } = await import('../../src/lettergo.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-w23-go-'));
  const keys = ['TEMP', 'TMP', 'TMPDIR', 'CLAUDE_CONFIG_DIR'];
  const saved = keys.map(key => process.env[key]);
  for (const key of keys) process.env[key] = root;
  try {
    const state = path.join(root, 'state'), seat = path.join(state, 'seats', 'sender');
    const session = '14000000-0000-4000-8000-000000001448';
    fs.mkdirSync(seat, { recursive: true });
    fs.writeFileSync(path.join(seat, 'activity.json'), JSON.stringify({ session_id: session, assistant: 'claude', conversation_recorded_utc: '2026-11-17T12:00:00Z' }));
    const folder = path.join(root, 'projects', 'fixture'); fs.mkdirSync(folder, { recursive: true });
    const now = new Date('2026-11-17T12:00:00Z');
    for (const [text, allowed] of [['\u{1D400}yes', false], ['yes\u{1D400}', false], ['ok, yes.', true], ['\u{1D400} yes', true]] as const) {
      fs.writeFileSync(path.join(folder, session + '.jsonl'), JSON.stringify({ type: 'user', origin: { kind: 'human' }, timestamp: now.toISOString(), message: { content: text } }) + '\n');
      let accepted = false;
      try { accepted = checkLetterGo(state, 'sender', 'launcher', 'yes', now).check === 'transcript'; }
      catch (error) { check((error as Error).message.includes('found no matching typed message'), '1448: expected only boundary refusal: ' + (error as Error).message); }
      equal(accepted, allowed, '1448: whole code point boundary ' + text);
    }
  } finally {
    keys.forEach((key, n) => { if (saved[n] === undefined) delete process.env[key]; else process.env[key] = saved[n]; });
    fs.rmSync(root, { recursive: true, force: true });
  }
}

async function section1449(): Promise<void> {
  const { placeholderProblems } = await import('../../src/kickoffcheck.ts');
  const head = '# w1 kickoff: test\n\nw1, AT seat. author_seat: lead, written {now}.\n';
  same(placeholderProblems(head), [], '1449: header posting time is filled by writer');
  equal(placeholderProblems(head + 'WHY NOW:\n{now}').length, 1, '1449: body placeholder stays refused');
  equal(placeholderProblems(head.replace('{now}', '{today}')).length, 1, '1449: today on header stays refused');
  equal(placeholderProblems(head.replace('{now}', '{session}')).length, 1, '1449: session on header stays refused');
  equal(placeholderProblems(head.replace('{now}', '{now} {now}')).length, 1, '1449: only one posting time allowed');
}

async function section1450(): Promise<void> {
  const w = await letterWorkspace('w28-kept-lines');
  try {
    const edit = (args: string[]) => w.cli(0, ['hub', 'edit', 'first', ...args, '--json']);
    w.json(edit(['--mode', 'append-section', '--section', 'Now', '--content', '- [ ] Keep this line']));
    const replace = ['--mode', 'replace-item', '--section', 'Now', '--match-text', 'Keep this line'];
    const additive = [...replace, '--content', 'Keep this line\n  Keep this detail'];
    const drops = [...replace, '--content', 'Different line'];
    const additivePlan = w.json(edit([...additive, '--preflight']));
    equal(additivePlan.confirmation_required, false, '1450: keeping the old text needs no yes');
    const dropsPlan = w.json(edit([...drops, '--preflight']));
    equal(dropsPlan.confirmation_required, true, '1450: dropping text needs a yes');
    check(edit([...drops, '--plan-id', String(dropsPlan.plan_id)]).exit !== 0, '1450: refuses unconfirmed removal');
    equal(w.json(edit([...additive, '--plan-id', String(additivePlan.plan_id)])).written, true,
      '1450: keeping the old text applies with the plan alone');
  } finally { await w.dispose(); }
}

async function section1451(): Promise<void> {
  const w = await letterWorkspace('w28-supersede');
  try {
    const edit = (args: string[]) => w.cli(0, ['hub', 'edit', 'first', '--mode', 'append-section', '--section', 'Next', ...args, '--json']);
    const old = '- [ ] Run w1: [[projects/first/kickoffs/w1]]';
    const next = '- [ ] Run w2: [[projects/first/kickoffs/w2]]';
    w.json(edit(['--content', old]));
    check(edit(['--supersedes', 'Run missing:', '--content', next, '--preflight']).exit !== 0, '1451: missing Run refuses');
    check(edit(['--supersedes', 'Run w1:', '--content', '- [ ] Ordinary item', '--preflight']).exit !== 0, '1451: ordinary item refuses');
    const args = ['--supersedes', 'Run w1:', '--content', next];
    const plan = w.json(edit([...args, '--preflight']));
    check(String(plan.section_after).includes(old.replace('[ ]', '[x]')) && String(plan.section_after).includes(next),
      '1451: one plan previews both changes');
    equal(w.json(edit([...args, '--plan-id', String(plan.plan_id)])).written, true, '1451: apply');
    const ticked = edit([...args, '--preflight']);
    const message = ticked.stdout + ticked.stderr;
    check(ticked.exit !== 0 && message.includes('Run w1:') && message.includes('already ticked') &&
      message.includes('deskpost hub edit first --mode append-section --section Next --content-path <file>'),
      '1451: ticked Run refuses and names the plain append route');
    w.json(edit(['--content', '- [X] Run w2: [[projects/first/kickoffs/w2]]']));
    const ambiguous = edit(['--supersedes', 'Run w2:', '--content', '- [ ] Run w3: [[projects/first/kickoffs/w3]]', '--preflight']);
    check(ambiguous.exit !== 0 && (ambiguous.stdout + ambiguous.stderr).includes('must name exactly one unticked Run pointer'),
      '1451: a ticked and an unticked match are ambiguous');
  } finally { await w.dispose(); }
}

async function section1452(): Promise<void> {
  const w = await letterWorkspace('w28-many-items');
  try {
    const edit = (args: string[]) => w.cli(0, ['hub', 'edit', 'first', '--section', 'Now', ...args, '--json']);
    w.json(edit(['--mode', 'append-section', '--content', '- [ ] First item\n- [ ] Second item']));
    const tick = ['--mode', 'check-item', '--match-text', 'First item'];
    check(edit([...tick, '--match-text', 'Missing item']).exit !== 0, '1452: missing match refuses');
    const both = [...tick, '--match-text', 'Second item'];
    const plan = w.json(edit([...both, '--preflight']));
    same(plan.items?.map((item: { before: string }) => item.before), ['- [ ] First item', '- [ ] Second item'],
      '1452: preview lists both matches, still unticked');
    equal(w.json(edit([...both, '--plan-id', String(plan.plan_id)])).written, true, '1452: one apply');
    const confirmed = w.json(edit([...both, '--preflight']));
    equal(confirmed.unchanged, true, '1452: both items were ticked');
    const replace = ['--mode', 'replace-item', '--match-text', 'First item', '--match-text', 'Second item', '--content', 'New wording'];
    const replacement = w.json(edit([...replace, '--preflight']));
    equal(replacement.items?.length, 2, '1452: two replacements previewed');
    equal(w.json(edit([...replace, '--user-confirmed', '--plan-id', String(replacement.plan_id)])).written, true,
      '1452: both replacements write together');
  } finally { await w.dispose(); }
}

async function section1453(): Promise<void> {
  const w = await letterWorkspace('w28-remove-page');
  try {
    const edit = (args: string[]) => w.cli(0, ['hub', 'edit', 'first', ...args, '--json']);
    const page = 'notes/old';
    const file = path.join(w.ws, 'collection', 'projects', 'first', 'notes', 'old.md');
    w.json(edit(['--mode', 'new-page', '--page', page, '--title', 'Old', '--content', 'Old text.']));
    w.json(edit(['--mode', 'append-section', '--section', 'Next', '--content', 'See [[projects/first/notes/old]].']));
    const removal = ['--mode', 'remove-page', '--page', page];
    const plan = w.json(edit([...removal, '--preflight']));
    equal(plan.confirmation_required, true, '1453: removal requires approval');
    same(plan.linked_from, ['projects/first/_project'], '1453: preview names the linking page');
    check(edit([...removal, '--plan-id', String(plan.plan_id)]).exit !== 0 && fs.existsSync(file),
      '1453: unconfirmed removal writes nothing');
    const oldBytes = fs.readFileSync(file, 'utf8');
    const result = w.json(edit([...removal, '--user-confirmed', '--plan-id', String(plan.plan_id)]));
    check(result.written && !fs.existsSync(file), '1453: approved removal');
    const assert: typeof import('node:assert').strict = (await import('node:assert')).strict;
    assert.ok(typeof result.journal === 'string' && result.journal.length > 0, '1453: removal returns a journal id');
    const undone = w.cli(0, ['undo', path.basename(result.journal, '.json'), '--json']);
    equal(undone.exit, 0, '1453: undo succeeds: ' + undone.stderr + undone.stdout);
    equal(fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null, oldBytes, '1453: undo restores the old bytes');
    for (const protectedPage of ['_project', 'kickoffs/w1']) {
      check(edit(['--mode', 'remove-page', '--page', protectedPage, '--preflight']).exit !== 0,
        '1453: protected page refuses: ' + protectedPage);
    }
  } finally { await w.dispose(); }
}

async function section1454(): Promise<void> {
  const w = await letterWorkspace('w28-write-once');
  try {
    const kickoff = path.join(w.ws, 'collection', 'projects', 'first', 'kickoffs', 'w1.md');
    const original = '# Original kickoff\n\n## Now\n\n- [x] Completed line\n';
    fs.mkdirSync(path.dirname(kickoff), { recursive: true });
    fs.writeFileSync(kickoff, original);
    const tidy = w.cli(0, ['hub', 'tidy', 'first', '--page', 'kickoffs/w1', '--preflight', '--json']);
    check(tidy.exit !== 0 && (tidy.stderr + tidy.stdout).includes('pages are written once'), '1454: tidy refuses');
    const source = path.join(w.ws, 'notebook', 'w1.md');
    fs.writeFileSync(source, '# Replacement\n');
    const copy = w.cli(0, ['hub', 'copy-pages', 'first', '--source', source, '--title', 'First',
      '--purpose', 'Fixture', '--destination-directory', 'kickoffs', '--preflight', '--json']);
    check(copy.exit !== 0 && (copy.stderr + copy.stdout).includes('pages are written once'), '1454: copy refuses');
    equal(fs.readFileSync(kickoff, 'utf8'), original, '1454: original bytes kept');
  } finally { await w.dispose(); }
}

async function section1455(): Promise<void> {
  const w = await letterWorkspace('w28-tidy-list-sections');
  try {
    const tidy = (args: string[]) => w.cli(0, ['hub', 'tidy', 'first', ...args, '--json']);
    const empty = w.json(tidy(['--preflight']));
    check(empty.nothing_selected && empty.page_size_bytes > 0 && empty.page_limit_bytes === 40000,
      '1455: empty plan carries page size and limit');
    w.json(w.cli(0, ['hub', 'edit', 'first', '--mode', 'add-section', '--section', 'Review',
      '--content', '- [x] Completed elsewhere\n  A nested line.\n- [ ] Still open', '--json']));
    const plan = w.json(tidy(['--preflight']));
    same(plan.moved?.map((item: { section: string }) => item.section), ['Review'], '1455: selects ticked item from Review');
    const assert: typeof import('node:assert').strict = (await import('node:assert')).strict;
    assert.ok(typeof plan.plan_id === 'string' && plan.plan_id.length > 0, '1455: tidy preview returns a plan id');
    const applied = w.json(tidy(['--user-confirmed', '--plan-id', String(plan.plan_id)]));
    check(applied.written || applied.status === 'written', '1455: apply succeeded');
    const body = fs.readFileSync(path.join(w.ws, 'collection', 'projects', 'first', '_project.md'), 'utf8');
    check(body.includes('- [ ] Still open') && !body.includes('Completed elsewhere'), '1455: keeps open item');
    const history = fs.readFileSync(path.join(w.ws, plan.notes_page_file), 'utf8');
    check(history.includes('- [x] Completed elsewhere\n  A nested line.'), '1455: moved full item verbatim');
  } finally { await w.dispose(); }
}

async function section1456(): Promise<void> {
  const w = await letterWorkspace('w28-order-places');
  try {
    const train = (args: string[]) => w.cli(0, ['train', ...args, '--json']);
    for (const [id, place] of [['a', 'running'], ['b', 'bucket:1'], ['c', 'running'], ['d', 'bucket:2'], ['e', 'bucket:2']]) {
      w.json(train(['add', id!, '--title', 'Task ' + id, '--place', place!]));
    }
    const assertOrder = (expected: string[], label: string) => {
      const rows = w.json(train(['page', '--by', 'lane'])) as unknown as { place: string }[];
      same(rows.map(row => row.place), expected, label);
    };
    w.json(train(['move', 'e', '--place', 'bucket:2', '--before', 'c']));
    assertOrder(['bucket:2', 'running', 'bucket:1'], '1456: places order from the first item of the anchor place');
    w.json(train(['move', 'e', '--place', 'bucket:2', '--after', 'b']));
    assertOrder(['running', 'bucket:1', 'bucket:2'], '1456: after reorders all the items of that place');
  } finally { await w.dispose(); }
}

async function section1457(): Promise<void> {
  const w = await letterWorkspace('w28-car-finish');
  try {
    const train = (args: string[]) => w.cli(0, ['train', ...args]);
    const car = 'car:fixture';
    w.json(train(['car', car, '--opened', '--json']));
    const result = w.json(train(['car', car, '--finish-line', 'Every fixture is green', '--plan', 'plans/fixture.md', '--json']));
    equal(result.cars?.[0]?.finish_line, 'Every fixture is green', '1457: finish line persisted');
    equal(result.cars?.[0]?.plan, 'plans/fixture.md', '1457: owning plan persisted');
    w.json(train(['add', 'first', '--title', 'First fixture', '--place', car, '--json']));
    w.json(train(['add', 'second', '--title', 'Second fixture', '--place', car, '--json']));
    const first = train(['close', 'first', '--done', '--note', 'Passed.']);
    check(first.exit === 0 && !first.stdout.includes('Every fixture is green'), '1457: another item remains');
    const last = train(['close', 'second', '--done', '--note', 'Passed.']);
    check(last.exit === 0 && last.stdout.includes('Every fixture is green') && last.stdout.includes('evidence'),
      '1457: closing the last item asks for finish-line evidence');
    // A PLANNED CAR (kickoffs/s236 row 2): its finish line and plan set before it opens, carried when it opens.
    const planned = 'car:planned';
    const before = w.json(train(['car', planned, '--finish-line', 'The planned car is done', '--plan', 'plans/planned.md', '--json']));
    same(before.planned_cars, [{ place: planned, finish_line: 'The planned car is done', plan: 'plans/planned.md' }], '1457: a planned car keeps its finish line before opening');
    w.json(train(['car', car, '--arrived', '--json']));
    const opened = w.json(train(['car', planned, '--opened', '--json']));
    const openedCar = opened.cars?.find((entry: { place: string }) => entry.place === planned);
    equal(openedCar?.finish_line, 'The planned car is done', '1457: opening carries the finish line');
    equal(openedCar?.plan, 'plans/planned.md', '1457: opening carries the owning plan');
    check(!('planned_cars' in opened), '1457: the planned entry is gone once the car opens');
    w.json(train(['add', 'only', '--title', 'Only fixture', '--place', planned, '--json']));
    const closed = train(['close', 'only', '--done', '--note', 'Passed.']);
    check(closed.exit === 0 && closed.stdout.includes('Finish line for car:planned: The planned car is done. Give the evidence that it was met.'),
      '1457: the planned car asks for the same finish-line evidence: ' + closed.stdout);
    // THE LANE FIELD (kickoffs/s236 row 12): a lane place needs no lane hint, and long titles print whole.
    const lanePlaced = train(['add', 'laned', '--title', 'Laned', '--place', 'lane:hubs']);
    check(lanePlaced.exit === 0 && !lanePlaced.stdout.includes('lane field') && !lanePlaced.stdout.includes('no lane'), '1457: a lane place has no lane hint: ' + lanePlaced.stdout);
    const plain = train(['add', 'plain', '--title', 'Plain', '--place', 'bucket:1']);
    check(plain.exit === 0 && plain.stdout.includes('the lane field is unset'), '1457: another place names the lane field: ' + plain.stdout);
    const long = 'A'.repeat(100);
    const longAdd = train(['add', 'long', '--title', long + ' first', '--place', 'bucket:1']);
    check(longAdd.exit === 0 && longAdd.stdout.includes(long + ' first'), '1457: add prints the whole title');
    const retitled = train(['retitle', 'long', '--title', long + ' second']);
    check(retitled.exit === 0 && retitled.stdout.includes('first differ at character 102') && retitled.stdout.includes('first"') && retitled.stdout.includes('second"'),
      '1457: retitle shows a change after character 100: ' + retitled.stdout);
    // THE MANIFEST BLOCK IS KEPT (kickoffs/s268 row 1): a plain replacement note on close and on reopen keeps exactly one
    // byte-for-byte copy of the item's ` || m1 {...}` block, after the new prose.
    const block = ' || m1 {"kind":"work","files":["a.ts"],"done":"Section 1 passes, \\"quoted\\" || m1 {}","after":[]}';
    w.json(train(['add', 'manifested', '--title', 'Manifested', '--place', 'bucket:1', '--json']));
    w.json(train(['set', 'manifested', '--note', 'First prose.' + block, '--json']));
    const read = () => (w.json(train(['--json'])).items as { id: string; status: string; note: string }[]).find(item => item.id === 'manifested')!;
    const copies = (note: string) => note.split(block).length - 1;
    const closedBlock = train(['close', 'manifested', '--done', '--note', 'Closed prose.']);
    const afterClose = read();
    check(closedBlock.exit === 0 && closedBlock.stdout.includes('its manifest block was kept'), '1457: close says the block was kept: ' + closedBlock.stdout);
    check(afterClose.status === 'done' && afterClose.note === 'Closed prose.' + block && copies(afterClose.note) === 1,
      '1457: close keeps one byte-for-byte block after the new prose: ' + afterClose.note);
    const reopenedBlock = train(['reopen', 'manifested', '--note', 'Reopened prose.']);
    const afterReopen = read();
    check(reopenedBlock.exit === 0 && reopenedBlock.stdout.includes('its manifest block was kept'), '1457: reopen says the block was kept: ' + reopenedBlock.stdout);
    check(afterReopen.status === 'open' && afterReopen.note === 'Reopened prose.' + block && copies(afterReopen.note) === 1,
      '1457: reopen keeps one byte-for-byte block after the new prose: ' + afterReopen.note);
    // A note that brings its own block (manifest_note.py --close writes one) is taken as given, never doubled.
    const own = ' || m1 {"kind":"work","closed_by":"abc1234"}';
    w.json(train(['close', 'manifested', '--done', '--note', 'Own prose.' + own, '--json']));
    equal(read().note, 'Own prose.' + own, '1457: a note with its own block is written as given');
    // A note with no block stays as given, its trailing spaces included.
    const noteOf = (id: string) => (w.json(train(['--json'])).items as { id: string; note: string }[]).find(item => item.id === id)?.note;
    w.json(train(['close', 'plain', '--done', '--note', 'No block here.', '--json']));
    equal(noteOf('plain'), 'No block here.', '1457: a note without a block is unchanged');
    // A block JSON.parse cannot read (damaged, or Python's NaN) is kept too, never dropped; the new prose keeps its spaces.
    for (const [id, kept] of [['damaged', ' || m1 {"kind": broken'], ['nan', ' || m1 {"kind":"work","score":NaN}']] as const) {
      w.json(train(['add', id, '--title', 'Unreadable ' + id, '--place', 'bucket:1', '--json']));
      w.json(train(['set', id, '--note', 'Prose || m1 is a word here' + kept, '--json']));
      w.json(train(['close', id, '--done', '--note', 'Closed.  ', '--json']));
      equal(noteOf(id), 'Closed.  ' + kept, `1457: an unreadable block (${id}) is kept byte for byte after the untrimmed prose`);
    }
    // A block is found as Python reads it, NaN included: a `|| m1 {` in the new prose is not a block of its own, and an old
    // `|| m1 {` fragment before the block stays out of what is kept.
    const nanBlock = ' || m1 {"kind":"work","score":NaN}';
    w.json(train(['reopen', 'nan', '--note', 'Saw || m1 { in the log', '--json']));
    equal(noteOf('nan'), 'Saw || m1 { in the log' + nanBlock, '1457: prose holding a marker and a brace keeps the real block');
    w.json(train(['close', 'nan', '--done', '--note', 'Closed again.', '--json']));
    equal(noteOf('nan'), 'Closed again.' + nanBlock, '1457: an old fragment before the block is not kept');
    const infinity = ' || m1 {"kind":"work","score":-Infinity,"done":"NaN \\"Infinity\\""}';
    w.json(train(['reopen', 'nan', '--note', 'Own.' + infinity, '--json']));
    equal(noteOf('nan'), 'Own.' + infinity, '1457: a replacement with its own Infinity block is written as given');
    // A replacement that brings its own block replaces a damaged one.
    w.json(train(['reopen', 'damaged', '--note', 'Repaired.' + own, '--json']));
    equal(noteOf('damaged'), 'Repaired.' + own, '1457: a note with its own block replaces a damaged block');
  } finally { await w.dispose(); }
}

async function section1458(): Promise<void> {
  const { spawnSync } = await import('node:child_process');
  const train = await import('../../src/train.ts') as { commandLiteral?: (value: string, platform: NodeJS.Platform) => string };
  const literal = train.commandLiteral;
  check(typeof literal === 'function', '1458: train exports commandLiteral');
  const quotes = "'\u2018\u2019\u201a\u201b";
  equal(literal?.(quotes, 'win32'), "'" + Array.from(quotes, quote => quote + quote).join('') + "'",
    '1458: PowerShell doubles every single quote character');
  equal(literal?.(quotes, 'linux'), "''\\''" + quotes.slice(1) + "'",
    '1458: POSIX escapes only the ASCII apostrophe');

  const w = await letterWorkspace('w28-closed-train-reference');
  try {
    const append = (who: number, hub: string, content: string) => w.json(w.cli(who, ['hub', 'edit', hub,
      '--mode', 'append-section', '--section', 'Now', '--content', content, '--json']));
    append(0, 'first', '- [ ] Check `fixture-task` for Hub work\n- [x] Done `fixture-task`');
    const item = '- [ ] Review `fixture-task` quotes ' + quotes;
    append(0, 'first', item);
    append(1, 'second', '- [ ] Closed Hub mentions `fixture-task`');
    const page = path.join(w.ws, 'collection', 'projects', 'first', '_project.md');
    const before = fs.readFileSync(page, 'utf8');
    w.json(w.cli(0, ['train', 'add', 'fixture-task', '--title', 'Fixture task', '--place', 'running', '--json']));
    const closed = w.cli(0, ['train', 'close', 'fixture-task', '--done', '--note', 'Passed.']);
    check(closed.exit === 0 && closed.stdout.includes('Check `fixture-task` for Hub work')
      && closed.stdout.includes('deskpost hub edit first --mode check-item'), '1458: close prints the matching open item and command');
    check(!closed.stdout.includes('Done `fixture-task`') && !closed.stdout.includes('Closed Hub mentions'), '1458: ignores the ticked and closed-Hub items');
    equal(fs.readFileSync(page, 'utf8'), before, '1458: close leaves the Hub untouched');

    const command = closed.stdout.split(/\r?\n/).map(line => line.trim())
      .find(line => line.startsWith('deskpost hub edit first --mode check-item') && line.includes('Review'));
    check(command !== undefined, '1458: prints advice for the item containing quotes');
    if (!command) return;
    const args = ['hub', 'edit', 'first', '--mode', 'check-item', '--section', 'Now', '--match-text', item];
    if (process.platform === 'win32') {
      // The real PowerShell parser's answer for this command, captured once at d6c23e53 (kickoffs/s225, standing answer 4):
      // no errors, one statement, and these words. The printed command must stay exactly that form.
      const parsed = { line: "deskpost hub edit first --mode check-item --section 'Now' --match-text '- [ ] Review `fixture-task` quotes ''\u2018\u2018\u2019\u2019\u201a\u201a\u201b\u201b'", words: ["deskpost", "hub", "edit", "first", "--mode", "check-item", "--section", "Now", "--match-text", "- [ ] Review `fixture-task` quotes '\u2018\u2019\u201a\u201b"] };
      equal(command, parsed.line, '1458: the printed command is the form PowerShell was seen to parse');
      equal(JSON.stringify(parsed.words), JSON.stringify(['deskpost', ...args]), '1458: the recorded parse gives the original arguments back');
    } else {
      const result = spawnSync('sh', ['-c', 'set -- ' + command.slice('deskpost '.length) + '\nprintf "%s\\n" "$@"'],
        { encoding: 'utf8', timeout: 8_000 });
      equal(result.status, 0, '1458: sh parses the printed arguments: ' + (result.error ?? result.stderr));
      equal(result.stdout, args.join('\n') + '\n', '1458: sh preserves the original arguments');
    }
  } finally { await w.dispose(); }
}

async function section1459(): Promise<void> {
  const { placeholderProblems } = await import('../../src/kickoffcheck.ts');
  const w = await letterWorkspace('w28-posted-at');
  try {
    const header = 'w1, AT first. author_seat: first, written {posted}.';
    const text = '# w1 kickoff: Fixture\n\n' + header + '\n';
    same(placeholderProblems(text), [], '1459: posting time in the header is allowed');
    equal(placeholderProblems(text + '\nWHY NOW:\n{posted}').length, 1, '1459: the body refuses an unescaped posting time');
    equal(placeholderProblems(text.replace('written ', '')).length, 1, '1459: the header requires written before the placeholder');
    const args = ['hub', 'edit', 'first', '--mode', 'new-page', '--page', 'notes/stamp', '--content', text, '--json'];
    const plan = w.json(w.cli(0, [...args, '--preflight']));
    const applied = w.json(w.cli(0, [...args, '--plan-id', String(plan.plan_id)]));
    check(applied.written, '1459: apply uses the original plan');
    const saved = fs.readFileSync(path.join(w.ws, 'collection', 'projects', 'first', 'notes', 'stamp.md'), 'utf8');
    check(/written \d{4}-\d{2}-\d{2}/.test(saved) && !saved.includes('{posted}'), '1459: header records write time');
  } finally { await w.dispose(); }
}

/**
 * THE POSTBOX REACHES A BASIC MEMORY 1.1 SERVER (kickoffs/s258 row 1, bm-1-1-postbox). On the stand-in's 1.1 tool list (the
 * sixteen tools) and on its 1.0 list, two Libraries set up a Postbox for the first time: the first creates the project by its
 * bare name, with `bm_project_create` on 1.1 and `bm_project` `command: "create"` on 1.0, and the second uses it. A letter
 * goes from one to the other; `letters list` files and lists it, and `postbox check` reaches the server and records
 * `server_tools_missing` as empty. A server offering neither project form, or only half of 1.1's, is refused at check and at
 * setup naming what it lacks, its tools are recorded, and nothing is written to it.
 */
async function section1460(): Promise<void> {
  const SIXTEEN = ['bm_read', 'bm_write', 'bm_edit', 'bm_move', 'bm_delete', 'bm_list', 'bm_find', 'bm_search', 'bm_context', 'bm_man',
    'bm_project_list', 'bm_project_create', 'bm_recent', 'bm_schema_validate', 'bm_schema_infer', 'bm_schema_diff'];
  const NOTE_TOOLS = 'bm_list, bm_read, bm_write, bm_move';
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-s258-postbox-surface-')));
  const servers: { stop(): void }[] = [];
  const start = async (folder: string, extra: string[]): Promise<{ url: string; stop(): void }> => {
    fs.mkdirSync(folder, { recursive: true });
    const portFile = path.join(os.tmpdir(), `kernel-fake-bm-${process.pid}-${Date.now()}-${Math.floor(Math.random() * 1e6)}.port`);
    const child = spawn(process.execPath, [path.join(HERE, 'fake-basic-memory.ts'), folder, portFile, ...extra], { stdio: 'ignore' });
    const stop = () => { try { child.kill(); } catch { /* already gone */ } };
    servers.push({ stop });
    const until = Date.now() + 15000;
    while (!(fs.existsSync(portFile) && fs.readFileSync(portFile, 'utf8').trim())) {
      if (Date.now() > until) { stop(); throw new Error('the stand-in Basic Memory server did not start'); }
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    const port = fs.readFileSync(portFile, 'utf8').trim();
    fs.rmSync(portFile, { force: true });
    return { url: `http://127.0.0.1:${port}/mcp`, stop };
  };
  try {
    const env = { LIBRARY_WORKSPACES: path.join(root, 'reg'), LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '', LIBRARY_WORKSPACE: '', AI_LIBRARY_MCP_URL: '', AI_LIBRARY_PROJECT_ID: '' };
    const cli = (lib: string, args: string[], seat = '') => runCli([...args, '--workspace', lib], { cwd: root, env: { ...env, LIBRARY_SEAT: seat } });
    const json = (ran: { stdout: string }): Record<string, unknown> => { try { return JSON.parse(ran.stdout) as Record<string, unknown>; } catch { return {}; } };
    const state = (lib: string): Record<string, unknown> => JSON.parse(fs.readFileSync(path.join(lib, 'internal', 'postbox', 'state.json'), 'utf8')) as Record<string, unknown>;
    for (const [label, surface] of [['1.1', '1.1'], ['1.0', 'bm']] as [string, string][]) {
      const storage = path.join(root, `server-${label}`);
      const server = await start(storage, ['--surface', surface, '--call-log']);
      const calls = () => fs.readFileSync(path.join(storage, '.calls.log'), 'utf8').split('\n').filter(Boolean)
        .map(line => JSON.parse(line) as { method: string; tool?: string; args?: string[]; project_by?: string })
        .filter(line => line.method === 'tools/call');
      const library = (name: string, card: string, seat: string, action: 'create' | 'use') => {
        const lib = path.join(root, label, name);
        equal(runCli(['init', lib], { cwd: root, env }).exit, 0, `1460 (${label}): the fixture Library ${name} initialises`);
        equal(cli(lib, ['hub', 'new', `work-${seat}`, '--title', `Work ${seat}`]).exit, 0, `1460 (${label}): ${name}'s fixture Hub is made`);
        equal(cli(lib, ['seat', 'start', seat, '--project', `work-${seat}`, '--no-launch']).exit, 0, `1460 (${label}): ${name}'s fixture seat is made`);
        fs.writeFileSync(path.join(lib, '.claude', 'seats', seat, '.open-books'), 'shelf/letters\n');
        const pre = json(cli(lib, ['library', 'card', '--set', card, '--preflight', '--json']));
        equal(cli(lib, ['library', 'card', '--set', card, '--user-confirmed', '--plan-id', String(pre['plan_id'])]).exit, 0, `1460 (${label}): ${name}'s card is set`);
        const preflight = cli(lib, ['postbox', 'setup', '--url', server.url, '--preflight', '--json']);
        const setup = json(preflight);
        check(preflight.exit === 0 && setup['project_name'] === 'deskpost' && setup['project_action'] === action,
          `1460 (${label}): ${name}'s first setup plans to ${action} the project 'deskpost': ${preflight.exit} ${(preflight.stdout + preflight.stderr).slice(0, 400)}`);
        const applied = json(cli(lib, ['postbox', 'setup', '--url', server.url, '--user-confirmed', '--plan-id', String(setup['plan_id'] ?? ''), '--json']));
        check(applied['written'] === true, `1460 (${label}): ${name}'s Postbox is set up: ${JSON.stringify(applied).slice(0, 400)}`);
        return lib;
      };
      const home = library('home', 'Home Office', 'asker', 'create');
      const far = library('far', 'Far Office', 'clerk', 'use');

      // 1. The project, created once by its bare name through the surface's own create call, and used by both Libraries.
      check(fs.existsSync(path.join(storage, '.projects', 'deskpost')), `1460 (${label}): the project 'deskpost' was not created by its bare name`);
      const projectId = String(state(home)['project_id'] ?? '');
      check(/^[0-9a-f]{8}-[0-9a-f]{4}-/.test(projectId) && state(far)['project_id'] === projectId && state(home)['project_name'] === 'deskpost',
        `1460 (${label}): the two Libraries do not record the one created project: ${projectId} ${String(state(far)['project_id'])}`);
      const used = calls();
      const creates = used.filter(line => line.tool === (label === '1.1' ? 'bm_project_create' : 'bm_project') && (line.args ?? []).includes('name'));
      same(creates.map(line => line.args), [label === '1.1' ? ['name', 'output_format', 'path'] : ['command', 'name', 'output_format', 'path']],
        `1460 (${label}): the project was not created once by the surface's create call`);
      const otherForm = label === '1.1' ? ['bm_project'] : ['bm_project_list', 'bm_project_create'];
      check(!used.some(line => otherForm.includes(line.tool ?? '')), `1460 (${label}): the other surface's project tool was called: ${JSON.stringify(used.filter(line => otherForm.includes(line.tool ?? '')))}`);
      check(used.some(line => line.tool === (label === '1.1' ? 'bm_project_list' : 'bm_project')), `1460 (${label}): the projects were not listed through the surface's list call`);

      // 2. A letter from home to far: sent, then filed and listed by far's letters list, with no "Postbox not reached".
      const title = `Across the ${label} Postbox`;
      const sent = cli(home, ['capture', 'letters', '--for', 'clerk', '--library', 'Far Office', '--title', title, '--body', 'Fixture letter over the surface.', '--json'], 'asker');
      equal(sent.exit, 0, `1460 (${label}): the letter to another Library is written: ` + (sent.stdout + sent.stderr).slice(0, 400));
      const sentRows = (json(cli(home, ['letters', 'list', '--sent', '--json'], 'asker'))['letters'] as Record<string, unknown>[] | undefined) ?? [];
      check(sentRows.length === 1 && sentRows[0]!['delivery_state'] === 'sent', `1460 (${label}): the letter was not sent: ${JSON.stringify(sentRows).slice(0, 400)}`);
      const listed = cli(far, ['letters', 'list', '--json'], 'clerk');
      const value = json(listed);
      const letters = (value['letters'] as Record<string, unknown>[] | undefined) ?? [];
      const postbox = (value['postbox'] ?? {}) as Record<string, unknown>;
      const mine = letters.find(letter => letter['title'] === title);
      check(listed.exit === 0 && postbox['checked'] === true && mine !== undefined,
        `1460 (${label}): far's letters list did not reach the Postbox and list the letter: ${listed.exit} ${(listed.stdout + listed.stderr).slice(0, 500)}`);
      const file = path.join(far, 'shelf', 'letters', 'wiki', `${String(mine?.['page'] ?? '')}.md`);
      check(fs.existsSync(file) && fs.readFileSync(file, 'utf8').includes('Fixture letter over the surface.'), `1460 (${label}): the filed letter does not hold its body: ${file}`);
      const plain = cli(far, ['letters', 'list'], 'clerk');
      check(plain.exit === 0 && plain.stdout.includes('Postbox checked now:') && !plain.stdout.includes('Postbox not reached') && plain.stdout.includes(title),
        `1460 (${label}): far's plain letters list names a Postbox problem: ${plain.stdout.slice(0, 500)}`);

      // 3. postbox check reaches the server from both Libraries and records every needed tool as offered.
      for (const lib of [home, far]) {
        const checked = cli(lib, ['postbox', 'check', '--json']);
        check(checked.exit === 0 && json(checked)['reachable'] === true, `1460 (${label}): postbox check did not reach the server: ${checked.exit} ${(checked.stdout + checked.stderr).slice(0, 400)}`);
        const after = state(lib);
        same(after['server_tools_missing'], [], `1460 (${label}): server_tools_missing is not empty`);
        const offered = Array.isArray(after['server_tools']) ? (after['server_tools'] as string[]) : [];
        if (label === '1.1') same([...offered].sort(), [...SIXTEEN].sort(), '1460 (1.1): server_tools is not the sixteen 1.1 tools');
        else check(offered.length === 12 && offered.includes('bm_project') && !offered.includes('bm_project_list'), `1460 (1.0): server_tools is not the twelve 1.0 tools: ${offered.join(', ')}`);
        check(typeof after['server_tools_utc'] === 'string' && !after['unreachable_since'], `1460 (${label}): the check's time was not recorded, or the server was called unreachable`);
      }

      // 4. Servers short of a project form: refused at check and at setup in one line naming what they lack; nothing written.
      const cases: [string, string, string][] = label === '1.1'
        ? [['bm_project_create', `${NOTE_TOOLS}, bm_project_list, bm_project_create`, 'bm_project_create'], ['bm_project_list', `${NOTE_TOOLS}, bm_project_list, bm_project_create`, 'bm_project_list']]
        : [['bm_project', `${NOTE_TOOLS}, bm_project`, 'bm_project']];
      for (const [drop, needs, lacks] of cases) {
        const folder = path.join(root, `short-${label}-${drop}`);
        const short = await start(folder, ['--surface', surface, '--drop-tool', drop]);
        fs.writeFileSync(path.join(home, 'internal', 'postbox', 'state.json'), JSON.stringify({ ...state(home), url: short.url }, null, 2) + '\n');
        const refused = cli(home, ['postbox', 'check', '--json']);
        check(refused.exit !== 0 && refused.stderr.includes(`The Postbox: the Basic Memory server at ${short.url} offers `) && refused.stderr.includes(`; Deskpost needs ${needs}, and it lacks ${lacks}. Nothing was read or written.`),
          `1460 (${label}, no ${drop}): postbox check was not refused naming what the server lacks: ${refused.exit} ${refused.stderr.trim().slice(0, 500)}`);
        const after = state(home);
        same(after['server_tools_missing'], [lacks], `1460 (${label}, no ${drop}): server_tools_missing does not name what is missing`);
        check(!after['unreachable_since'], `1460 (${label}, no ${drop}): a server short of a tool was called unreachable`);
        const fresh = path.join(root, label, `fresh-${drop}`);
        equal(runCli(['init', fresh], { cwd: root, env }).exit, 0, `1460 (${label}, no ${drop}): the fresh Library initialises`);
        const card = json(cli(fresh, ['library', 'card', '--set', 'Fresh Office', '--preflight', '--json']));
        equal(cli(fresh, ['library', 'card', '--set', 'Fresh Office', '--user-confirmed', '--plan-id', String(card['plan_id'])]).exit, 0, `1460 (${label}, no ${drop}): the fresh Library's card is set`);
        const setup = cli(fresh, ['postbox', 'setup', '--url', short.url, '--preflight', '--json']);
        check(setup.exit !== 0 && setup.stderr.includes(`deskpost postbox setup: the Basic Memory server at ${short.url} offers `) && setup.stderr.includes(`; Deskpost needs ${needs}, and it lacks ${lacks}. Nothing was read or written.`),
          `1460 (${label}, no ${drop}): a first setup was not refused naming what the server lacks: ${setup.exit} ${setup.stderr.trim().slice(0, 500)}`);
        check(!fs.existsSync(path.join(folder, '.writes.log')) && !fs.existsSync(path.join(folder, '.projects')), `1460 (${label}, no ${drop}): something was written to the short server`);
        short.stop();
      }
      server.stop();
    }
  } catch (error) {
    failures.push(`section 1460 stopped early: ${(error as Error).message}`);
  } finally {
    for (const server of servers) server.stop();
    fs.rmSync(root, { recursive: true, force: true });
  }
}

async function section1462(): Promise<void> {
  const { kickoffVerdict } = await import('../../src/kickoffcheck.ts');
  const text = 'OWNS:\n- New sections: 1462, 1480.\nROWS:\n0. Base proof.\n   Run LIBRARY_SELFTEST_SECTIONS=1459,1462 node test/run-parallel.ts.\n   Done when: green.\n1. Implement.\n   Run LIBRARY_SELFTEST_SECTIONS=1480 node test/run-parallel.ts.\n   Done when: green.\nRULES:\n- New section 1481.\nOPEN:\n1. Run LIBRARY_SELFTEST_SECTIONS=1481 node test/run-parallel.ts.\nCLOSE:\n**Stop.**\n';
  const warnings = kickoffVerdict(text, { adrFiles: [] }).warnings.filter(line => line.includes('base run'));
  check(warnings.some(line => line.includes('1462')), '1462: detects intersection with row 0');
  check(warnings.some(line => line.includes('1481')), '1462: detects RULES section in OPEN');
  check(!warnings.some(line => line.includes('1480') || line.includes('1459')), '1462: ignores other rows and existing sections');
}

async function section1463(): Promise<void> {
  const kc = await import('../../src/kickoffcheck.ts');
  same(kc.kickoffNames('See `projects/work` page `notes/a`, `notes/b`.').map(row => row.name),
    ['projects/work/notes/a', 'projects/work/notes/b'], '1463: singular page phrase can list pages');
  check(kc.checkKickoff("WHY NOW: as `projects/work` page `kickoffs/w1`'s rule.").pointers.length === 1,
    '1463: recognizes the Hub page pointer');
  const rows = 'ROWS:\n1. The row.\n   Done when: works.\n```text\n42. Numbered example.\n```\n2. The other row.\n   Done when: works.\nCLOSE:\n**Stop.**';
  same(kc.checkKickoff(rows).rowsWithoutDone, [], '1463: ignores numbers in fenced prose');
  const record = { schema: 1, items: [{ id: 'first', status: 'open' }, { id: 'second', status: 'open' }] };
  const found = kc.trainProblems('TRAIN: first (lane:fixes; this unit also carries `second`, and `third`. `fourth`)', record);
  check(found.some(line => line.includes("'third'")) && found.some(line => line.includes("'fourth'")),
    '1463: checks carried IDs after Oxford comma and full stop');
  const repair = kc.trainProblems('TRAIN: first,second,`third` (lane:fixes)', record);
  check(repair.filter(line => line.includes('write it as')).length === 1 && repair[0]?.includes('second, third') === true, '1463: one complete repair');
  same(kc.newSectionNumbers('OWNS: New sections 1463,1464.'), [1463, 1464], '1463: no space after comma is accepted');
  check(kc.revisionEvidenceWarnings('# w1-r2 kickoff: Test\nRevision: **r2**\nOPEN:\nD:/dev/scratch/deskpost/w1: preserve this.').length === 1,
    '1463: colon ends a revision evidence folder');
}

async function section1464(): Promise<void> {
  const { countAsks, projectFolderName } = await import('../../src/asks.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'w28-asks-'));
  try {
    const workspace = path.join(root, 'workspace');
    const folder = path.join(root, 'projects', projectFolderName(workspace));
    fs.mkdirSync(folder, { recursive: true });
    const file = path.join(folder, 'fixture.jsonl');
    for (const key of ['toolApproval', 'decisionAtGate', 'approval']) {
      fs.writeFileSync(file, JSON.stringify({ type: 'new-metadata' }) + '\n' +
        JSON.stringify({ type: 'new-metadata', [key]: 'grant' }) + '\n');
      let message = '';
      try { countAsks(workspace, { configDirectory: root }); }
      catch (error) { message = (error as Error).message; }
      check(message.includes(file) && message.includes('line 2') && message.includes(key), '1464: refuses unknown ' + key);
    }
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

/** A shared open checks the shared Catalog or refuses, and only an exact `_book` link lists a slug (kickoffs/s239 row 1). */
async function section1465(): Promise<void> {
  const w = await letterWorkspace('s239-shared-catalog');
  try {
    const share = path.join(w.root, 'share');
    const markerFile = path.join(w.ws, '.library', 'workspace.json');
    const connect = (storage: string) => {
      const marker = JSON.parse(fs.readFileSync(markerFile, 'utf8').replace(/^﻿/, '')) as Record<string, unknown>;
      marker['connections'] = { basic_memory: { url: 'http://127.0.0.1:9/mcp', collection_id: '22222222-2222-4222-8222-222222222222', collection_name: 'fixture', storage } };
      fs.writeFileSync(markerFile, JSON.stringify(marker, null, 2));
    };
    const { deskFilePath } = await import('../../src/seatdesk.ts');
    const deskBooks = deskFilePath(path.join(w.ws, '.claude'), 'first', 'books');
    const deskBytes = () => fs.existsSync(deskBooks) ? fs.readFileSync(deskBooks, 'utf8') : '';
    const before = deskBytes();
    const open = (slug: string) => w.cli(0, ['desk', 'open', 'book', slug, '--location', 'shared', '--seat', 'first']);

    // An empty storage folder and a missing one: the Catalog cannot be read, so the open is refused, never admitted.
    fs.mkdirSync(share);
    connect(share);
    const empty = open('known');
    check(empty.exit !== 0 && (empty.stdout + empty.stderr).includes('Book Catalog cannot be read') && (empty.stdout + empty.stderr).includes('--storage'),
      '1465: an empty storage folder refuses the shared open: ' + empty.stdout + empty.stderr);
    connect(path.join(w.root, 'no-such-share'));
    const missing = open('known');
    check(missing.exit !== 0 && (missing.stdout + missing.stderr).includes('Book Catalog cannot be read'),
      '1465: a missing storage folder refuses the shared open: ' + missing.stdout + missing.stderr);
    equal(deskBytes(), before, '1465: the refused opens leave the Desk byte-identical');

    // Only an exact link lists a slug: `_book-notes` is another page, not the Book's Catalog entry.
    // A whole storage layout (both catalogs), so the base's own Catalog check runs and the near misses isolate the prefix match.
    for (const catalog of ['books', 'projects']) fs.mkdirSync(path.join(share, catalog));
    fs.writeFileSync(path.join(share, 'projects', 'README.md'), '# Projects\n');
    fs.writeFileSync(path.join(share, 'books', 'README.md'), '# Books\n\n## Open a Book\n\n- [[books/known/wiki/_book-notes|Notes]] - not the Book.\n- [[books/ghost/wiki/_book|unfinished\n' +
      '- [[books/swallow/wiki/_book|unfinished [[books/real/wiki/_book|Real]] - one link\'s close is not another\'s.\n');
    connect(share);
    const near = open('known');
    check(near.exit !== 0 && (near.stdout + near.stderr).includes("lists no Book 'known'"),
      '1465: a _book-notes link does not list the Book: ' + near.stdout + near.stderr);
    const unfinished = open('ghost');
    check(unfinished.exit !== 0 && (unfinished.stdout + unfinished.stderr).includes("lists no Book 'ghost'"),
      '1465: an unfinished link does not list the Book: ' + unfinished.stdout + unfinished.stderr);
    const swallowed = open('swallow');
    check(swallowed.exit !== 0 && (swallowed.stdout + swallowed.stderr).includes("lists no Book 'swallow'"),
      '1465: an unfinished link does not borrow the next link\'s close: ' + swallowed.stdout + swallowed.stderr);
    equal(deskBytes(), before, '1465: the near-miss refusals leave the Desk byte-identical');
    fs.appendFileSync(path.join(share, 'books', 'README.md'), '- [[books/sp<!-- cut -->lit/wiki/_book]]\n');
    const split = open('split');
    check(split.exit !== 0 && (split.stdout + split.stderr).includes("lists no Book 'split'"),
      '1465: a link broken by a comment lists nothing: ' + split.stdout + split.stderr);
    fs.appendFileSync(path.join(share, 'books', 'README.md'), '- [[books/known/wiki/_book|Known]] - the Book.\n- [[books/bare/wiki/_book]]\n- [[books/bracket/wiki/_book|Array [ index]]\n- [[books/cost/wiki/_book|Cost [USD] per item]]\n');
    equal(open('known').exit, 0, '1465: an exact titled link lists the Book');
    equal(open('bare').exit, 0, '1465: an exact untitled link lists the Book');
    equal(open('bracket').exit, 0, '1465: a title holding a single [ still lists the Book');
    equal(open('cost').exit, 0, '1465: a title holding a bracketed word still lists the Book');
    check(deskBytes().includes('shared/known') && deskBytes().includes('shared/bare'), '1465: both listed Books are on the Desk: ' + deskBytes());

    // shared promote's swap (`replacing`) follows its own publish, so an unreadable storage folder does not refuse it.
    const promoted = path.join(w.ws, 'collection', 'books', 'promoted', 'wiki');
    fs.mkdirSync(promoted, { recursive: true });
    fs.writeFileSync(path.join(promoted, '_book.md'), '# Promoted\n');
    equal(w.cli(0, ['desk', 'open', 'book', 'promoted', '--location', 'collection', '--seat', 'first']).exit, 0, '1465: the collection Book opens');
    connect(path.join(w.root, 'no-such-share'));
    const { deskWrite, seatOpenBooks } = await import('../../src/desk.ts');
    // The swap is called in-process, as shared promote calls it, under the seat's own agent so the claim matches.
    const agentPid = (w.json(w.cli(0, ['seat', 'status', '--seat', 'first', '--json']))['seats'] as Record<string, unknown>[])
      .find(row => row['seat'] === 'first')?.['agent_pid'];
    const priorPid = process.env['CLAUDE_PID'];
    let swapError = '';
    try {
      process.env['CLAUDE_PID'] = String(agentPid);
      deskWrite({ workspace: w.ws, action: 'open', kind: 'book', location: 'shared', shelf: 'active', slug: 'promoted', seat: 'first', replacing: 'books/promoted' });
    } catch (error) { swapError = (error as Error).message; }
    finally { if (priorPid === undefined) delete process.env['CLAUDE_PID']; else process.env['CLAUDE_PID'] = priorPid; }
    check(swapError === '' && seatOpenBooks(w.ws, 'first').includes('shared/promoted') && !seatOpenBooks(w.ws, 'first').includes('books/promoted'),
      '1465: the promote swap is not refused for an unreadable storage folder: ' + swapError);
  } finally { await w.dispose(); }
}

/** With no storage folder, a shared open checks the Catalog through the connection or refuses (kickoffs/s241 row 1). */
async function section1484(): Promise<void> {
  const w = await letterWorkspace('s241-shared-catalog-connection');
  // Everything after the fixture is inside the try, so a failed setup or a server that never starts still disposes
  // of the fixture (review read 4).
  let server: Awaited<ReturnType<typeof startPostboxServer>> | undefined;
  try {
    const share = path.join(w.root, 'share');
    fs.mkdirSync(path.join(share, 'books', 'known', 'wiki'), { recursive: true });
    const catalogFile = path.join(share, 'books', 'README.md');
    fs.writeFileSync(catalogFile, '# Books\n\n## Open a Book\n\n- [[books/known/wiki/_book|Known]] - the Book.\n');
    fs.writeFileSync(path.join(share, 'books', 'known', 'wiki', '_book.md'), '# Known\n');
    fs.mkdirSync(path.join(share, 'books', 'unlisted', 'wiki'), { recursive: true });
    fs.writeFileSync(path.join(share, 'books', 'unlisted', 'wiki', '_book.md'), '# Unlisted\n');
    server = await startPostboxServer(share);
    const markerFile = path.join(w.ws, '.library', 'workspace.json');
    // No storage folder, as on Eric's own Library; the stand-in server's own collection id.
    const connect = (url: string) => {
      const marker = JSON.parse(fs.readFileSync(markerFile, 'utf8').replace(/^﻿/, '')) as Record<string, unknown>;
      marker['connections'] = { basic_memory: { url, collection_id: 'aaaaaaaa-1111-4aaa-8aaa-aaaaaaaaaaaa', collection_name: 'fixture', storage: '' } };
      fs.writeFileSync(markerFile, JSON.stringify(marker, null, 2));
    };
    const { deskFilePath } = await import('../../src/seatdesk.ts');
    const deskBooks = deskFilePath(path.join(w.ws, '.claude'), 'first', 'books');
    const deskBytes = () => fs.existsSync(deskBooks) ? fs.readFileSync(deskBooks, 'utf8') : '';
    const open = (slug: string) => w.cli(0, ['desk', 'open', 'book', slug, '--location', 'shared', '--seat', 'first']);
    const said = (ran: { stdout: string; stderr: string }) => ran.stdout + ran.stderr;
    connect(server.url);
    const before = deskBytes();

    // A slug the Catalog does not list is refused, even where the server holds its pages, and a Shelf Book of it is named.
    const unlisted = open('unlisted');
    check(unlisted.exit !== 0 && said(unlisted).includes("lists no Book 'unlisted'") && !said(unlisted).includes('--location shelf'),
      '1484: an unlisted slug is refused through the connection: ' + said(unlisted));
    fs.mkdirSync(path.join(w.ws, 'shelf', 'absent', 'wiki'), { recursive: true });
    const absent = open('absent');
    check(absent.exit !== 0 && said(absent).includes("lists no Book 'absent'") && said(absent).includes('deskpost desk open book absent --location shelf'),
      '1484: an absent slug is refused and the Shelf Book of that slug is named: ' + said(absent));
    equal(deskBytes(), before, '1484: the refused opens leave the Desk byte-identical');

    // A listed slug opens.
    equal(open('known').exit, 0, '1484: a slug the Catalog lists opens');
    check(deskBytes().includes('shared/known'), '1484: the listed Book is on the Desk: ' + deskBytes());
    const opened = deskBytes();

    // No Catalog on the server, and a server that does not answer: the slug cannot be checked, so the open is refused.
    fs.renameSync(catalogFile, catalogFile + '.away');
    const noCatalog = open('unlisted');
    check(noCatalog.exit !== 0 && said(noCatalog).includes('no Book Catalog at books/README.md'),
      '1484: a server with no Catalog refuses the open: ' + said(noCatalog));
    fs.renameSync(catalogFile + '.away', catalogFile);
    connect('http://127.0.0.1:9/mcp');
    const down = open('unlisted');
    check(down.exit !== 0 && said(down).includes('could not be read through the Basic Memory connection') && said(down).includes('--storage'),
      '1484: a server that does not answer refuses the open: ' + said(down));
    equal(deskBytes(), opened, '1484: the unchecked opens leave the Desk byte-identical');

    // A mistyped shelf still opens the active Book, so it is checked as one.
    connect(server.url);
    const misspelt = w.cli(0, ['desk', 'open', 'book', 'unlisted', '--location', 'shared', '--shelf', 'actve', '--seat', 'first']);
    check(misspelt.exit !== 0 && said(misspelt).includes("lists no Book 'unlisted'"), '1484: a mistyped --shelf is still checked: ' + said(misspelt));
    equal(deskBytes(), opened, '1484: the mistyped-shelf refusal leaves the Desk byte-identical');

    // basic-memory open keeps working: it reads the Book's own page through the connection.
    w.cli(0, ['desk', 'close', 'book', 'known', '--location', 'shared', '--seat', 'first']);
    const bmOpen = w.cli(0, ['basic-memory', 'open', 'known', '--seat', 'first']);
    check(bmOpen.exit === 0 && deskBytes().includes('shared/known'), '1484: basic-memory open still opens a shared Book: ' + said(bmOpen));

    // A seat's shared defaults open as seat start opens them (validate, then the Desk write with no Catalog), server or not.
    connect('http://127.0.0.1:9/mcp');
    const { deskWrite, seatOpenBooks, validateDeskBookRoot } = await import('../../src/desk.ts');
    const agentPid = (w.json(w.cli(0, ['seat', 'status', '--seat', 'first', '--json']))['seats'] as Record<string, unknown>[])
      .find(row => row['seat'] === 'first')?.['agent_pid'];
    const priorPid = process.env['CLAUDE_PID'];
    let defaultError = '';
    try {
      process.env['CLAUDE_PID'] = String(agentPid);
      validateDeskBookRoot(w.ws, 'shared/standing');
      deskWrite({ workspace: w.ws, action: 'open', kind: 'book', location: 'shared', shelf: 'active', slug: 'standing', seat: 'first' });
    } catch (error) { defaultError = (error as Error).message; }
    finally { if (priorPid === undefined) delete process.env['CLAUDE_PID']; else process.env['CLAUDE_PID'] = priorPid; }
    check(defaultError === '' && seatOpenBooks(w.ws, 'first').includes('shared/standing'),
      '1484: a seat default shared Book still opens with no storage folder: ' + defaultError);

    // A Catalog read through another connection than the one recorded now is refused, never judged (review read 1).
    const listing = { text: '- [[books/elsewhere/wiki/_book|Elsewhere]]\n', url: 'http://127.0.0.1:9/mcp', collectionId: 'aaaaaaaa-1111-4aaa-8aaa-aaaaaaaaaaaa', storage: '' };
    const viaCatalog = (catalog: { text?: string; url: string; collectionId: string; storage: string }) => {
      try {
        process.env['CLAUDE_PID'] = String(agentPid);
        deskWrite({ workspace: w.ws, action: 'open', kind: 'book', location: 'shared', shelf: 'active', slug: 'elsewhere', seat: 'first', sharedCatalog: catalog });
        return '';
      } catch (error) { return (error as Error).message; }
      finally { if (priorPid === undefined) delete process.env['CLAUDE_PID']; else process.env['CLAUDE_PID'] = priorPid; }
    };
    const beforeSwitch = deskBytes();
    // A storage folder cleared since `desk open` saw it (read 2), and one recorded since the Catalog was read: neither is
    // left unchecked.
    const cleared = { url: listing.url, collectionId: listing.collectionId, storage: share };
    for (const [label, catalog] of [['url', { ...listing, url: server.url }], ['collection', { ...listing, collectionId: 'bbbbbbbb-1111-4bbb-8bbb-bbbbbbbbbbbb' }],
      ['storage folder, since cleared,', cleared]] as const) {
      const message = viaCatalog(catalog);
      check(message.includes('connection changed'), `1484: a Catalog read through another ${label} is refused: ` + message);
    }
    const marker = JSON.parse(fs.readFileSync(markerFile, 'utf8').replace(/^﻿/, '')) as Record<string, any>;
    marker['connections']['basic_memory']['storage'] = share;
    fs.writeFileSync(markerFile, JSON.stringify(marker, null, 2));
    const recorded = viaCatalog(listing);
    check(recorded.includes('connection changed'), '1484: a storage folder recorded since the Catalog was read refuses: ' + recorded);
    equal(viaCatalog(cleared), "The shared collection's Book Catalog lists no Book 'elsewhere', so the Desk was not changed.",
      '1484: with the storage folder it saw, the Desk write reads that folder\'s Catalog');
    connect('http://127.0.0.1:9/mcp');
    equal(deskBytes(), beforeSwitch, '1484: the changed-connection refusals leave the Desk byte-identical');
    equal(viaCatalog(listing), '', '1484: a Catalog read through the recorded connection is judged');
    check(seatOpenBooks(w.ws, 'first').includes('shared/elsewhere'), '1484: the Book that Catalog lists opens');

    // A connection added since `desk open` saw none, and one removed since the Catalog was read (read 3): both refuse, and
    // neither opens the shared Book unchecked nor a same-slug Book of the Library's own collection instead.
    const twin = path.join(w.ws, 'collection', 'books', 'elsewhere', 'wiki');
    fs.mkdirSync(twin, { recursive: true });
    fs.writeFileSync(path.join(twin, '_book.md'), '# Elsewhere here\n');
    const beforeTransitions = deskBytes();
    const added = viaCatalog(null as unknown as typeof listing);
    check(added.includes('connection changed'), '1484: a connection added since desk open saw none refuses: ' + added);
    const unmarked = JSON.parse(fs.readFileSync(markerFile, 'utf8').replace(/^﻿/, '')) as Record<string, unknown>;
    delete unmarked['connections'];
    fs.writeFileSync(markerFile, JSON.stringify(unmarked, null, 2));
    const removed = viaCatalog(listing);
    check(removed.includes('connection changed'), '1484: a connection removed since the Catalog was read refuses: ' + removed);
    equal(deskBytes(), beforeTransitions, '1484: the added and removed connections leave the Desk byte-identical');
    equal(viaCatalog(null as unknown as typeof listing), '', '1484: with no connection seen or recorded, the open goes to the Library\'s own collection');
    check(seatOpenBooks(w.ws, 'first').includes('books/elsewhere'), '1484: the collection Book opens: ' + deskBytes());
    connect('http://127.0.0.1:9/mcp');
  } finally { server?.stop(); await w.dispose(); }
}

/** meanwhile prepare: a missing Reports notes folder is not read, and a fence closes only on its own marker (kickoffs/s239 row 2). */
async function section1466(): Promise<void> {
  const w = await letterWorkspace('s239-meanwhile-edges');
  try {
    const hub = (seat: string) => path.join(w.ws, 'collection', 'projects', seat);
    const put = (file: string, body: string) => {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, body);
    };
    equal(w.cli(0, ['desk', 'open', 'project', 'second', '--seat', 'first']).exit, 0, '1466: open the second builder Hub');
    equal(w.cli(0, ['desk', 'open', 'book', 'reports', '--location', 'shelf', '--seat', 'first']).exit, 0, '1466: open Reports');
    makeDevHub(w.ws, 'first');
    makeDevHub(w.ws, 'second');
    // A backtick fence holding a `~~~` line: the `~~~` does not close it, so its PARTS is hidden and the one after is shown.
    put(path.join(hub('first'), 'kickoffs/w46.md'), '# Run it\n\nTRAIN: one\n\n```text\n~~~\nPARTS: hidden\n~~~\n```\n\n~~~\nROWS: hidden too\n~~~\n\nPARTS:\n\nROWS:\n\n~~~\n```\n~~~\n\nCLOSE:\n\n```\ncode\n```\n\n```text\nexample\n``` end example\n\nSTANDING ANSWERS:\n\n```\nPARTS: hidden again\n````\n\nCHARTER:\n');
    put(path.join(hub('first'), 'notes/2026-11-29-w46-a1.md'), '# Attempt\n\n## Run\n\n- State: started.\n');
    put(path.join(hub('second'), 'kickoffs/c170.md'), '# Triage\n\nROWS:\n');
    put(path.join(hub('second'), 'notes/2026-11-29-c170-a1.md'), '# Attempt\n\n## Handback\n\nOutcome: pushed\nRan: fixture\n');
    put(w.file('notes/handback'), '---\ncaptured: 2026-11-29T04:00:00Z\nreview: pending\nfrom_seat: second\n---\n\n# c170 handback: pushed\n');
    const reportsNotes = path.join(w.ws, 'shelf/reports/wiki/notes');
    put(path.join(reportsNotes, 'late.md'), '---\ncaptured: 2026-11-29T05:00:00Z\nreview: pending\nfrom_seat: second\n---\n\n# late\n');
    const prepare = () => w.json(w.cli(0, ['meanwhile', 'prepare', '--seat', 'first', '--json']));

    const read = prepare();
    same(read.runs?.find((run: { seat: string }) => run.seat === 'first')?.headings, ['TRAIN', 'PARTS', 'ROWS', 'CLOSE', 'STANDING ANSWERS', 'CHARTER'],
      '1466: the PARTS after a backtick fence holding ~~~ is listed, neither fenced heading is, a backtick line inside a ~~~ fence does not hide the CLOSE after it, and closing lines with trailing text or a longer run close');
    equal(read.counts?.reports, 1, '1466: a present Reports folder is counted');
    same(read.runs?.find((run: { seat: string }) => run.seat === 'second')?.late_reports?.map((entry: { title: string }) => entry.title), ['late'],
      '1466: a present Reports folder gives its late Reports');

    fs.rmSync(reportsNotes, { recursive: true });
    const missing = prepare();
    equal(missing.counts?.reports, null, '1466: a missing notes folder of a catalogued Reports Book has no count, never zero');
    check(String(missing.request).includes('pending Reports (not read)'), '1466: the request says Reports were not read');
    equal(missing.runs?.find((run: { seat: string }) => run.seat === 'second')?.late_reports, null, '1466: late Reports are not read, never none');
    check(missing.problems?.some((entry: { source: string; problem: string }) => entry.source === 'Reports notes' && entry.problem.includes('missing')),
      '1466: the missing folder is named: ' + JSON.stringify(missing.problems));
    // The whole wiki folder gone, the Shelf Catalog still listing the Book: the Desk drops it, and it is still not read.
    fs.rmSync(path.join(w.ws, 'shelf/reports/wiki'), { recursive: true });
    const noWiki = prepare();
    equal(noWiki.counts?.reports, null, '1466: a catalogued Reports Book with no wiki folder has no count');
    equal(noWiki.runs?.find((run: { seat: string }) => run.seat === 'second')?.late_reports, null, '1466: its late Reports are not read, never none');

    // kickoffs/s269: a Kickoff `kickoff send` delivered to another office. The sender's outbox names the office; needs-you,
    // the dashboard's run states and meanwhile say so and that its run there is unknown here. A queued copy is not sent.
    const { readNeedsYou } = await import('../../src/needsyou.ts');
    const { builderRunStates } = await import('../../src/dashboard.ts');
    const { buildEnvelope } = await import('../../src/kickoffenvelope.ts');
    const kickoffPage = path.join(hub('second'), 'kickoffs/k9.md');
    put(kickoffPage, '# Sent away\n\nROWS:\n');
    equal(w.cli(1, ['hub', 'edit', 'second', '--mode', 'append-section', '--section', 'Next', '--content', runPointer('second', 'k9'), '--json']).exit, 0,
      '1466: the k9 pointer is posted');
    const deliveryId = 'fixture-20261209t000000z-00000001';
    const entry = { schema: 1, delivery_id: deliveryId, created_utc: '2026-12-09T00:00:00Z', letter_page: 'notes/k9', recipient_library_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      recipient_library_card: 'workshop', for_seat: 'builder', for_seat_id: '', path: 'inbox/k9', digest: '', title: 'Kickoff: k9',
      body: buildEnvelope('k9', fs.readFileSync(kickoffPage, 'utf8')).text, metadata: { from_seat: 'second' },
      state: 'unsent', attempts: 0, sent_utc: null as string | null, sent_path: null, refusal: null, last_error: null };
    const outboxFile = path.join(w.ws, 'internal', 'postbox', 'outbox', `${deliveryId}.json`);
    const outbox = (fields: Partial<typeof entry>) => put(outboxFile, JSON.stringify({ ...entry, ...fields }, null, 2));
    const three = () => ({
      needs: readNeedsYou(w.ws).sections.find(section => section.key === 'kickoffs')!.items.filter(item => item.seat === 'second').map(item => item.text),
      row: builderRunStates(w.ws, 'first').find(row => row.seat === 'second')!,
      meanwhile: prepare(),
    });
    const waiting = 'second: k9, waiting for you to start the seat and say yes.';
    outbox({});
    const queued = three();
    same(queued.needs, [waiting], '1466: a queued, unsent copy keeps needs-you\'s start line');
    same([queued.row.state, queued.row.current, queued.row.sent], ['posted', 'k9', null], '1466: a queued copy is a posted run state with nothing sent');
    check(String(queued.meanwhile.request).includes('\nsecond: posted\n'), '1466: meanwhile keeps the posted line for a queued copy: ' + queued.meanwhile.request);
    outbox({ state: 'sent', sent_utc: '2026-12-09T00:01:00Z' });
    const sent = three();
    same(sent.needs, ['second: k9, sent to workshop; its run state there is unknown here.'], '1466: needs-you names the office and says the state is unknown here');
    same([sent.row.state, sent.row.sent?.office, sent.row.sent?.run_state_here, sent.row.sent?.delivery_id], ['posted', 'workshop', 'unknown', deliveryId],
      '1466: the dashboard run state names the office and an unknown state here: ' + JSON.stringify(sent.row));
    check(String(sent.meanwhile.request).includes('\nsecond: posted, sent to workshop; its run state there is unknown here\n')
      && String(sent.meanwhile.request).includes('second’s Kickoff k9 is sent to workshop; its run state there is unknown here'),
      '1466: meanwhile names the office and says the state is unknown here: ' + sent.meanwhile.request);
    check(!String(sent.meanwhile.request).includes('waiting for you to start'), '1466: meanwhile does not ask to start a sent Kickoff');
    // The office's card missing: its Library id. The page revised since the send: that send is not this page's.
    outbox({ state: 'sent', sent_utc: '2026-12-09T00:01:00Z', recipient_library_card: '' });
    same(three().needs, ['second: k9, sent to aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa; its run state there is unknown here.'], '1466: with no card the Library id names the office');
    put(kickoffPage, '# Sent away\n\nROWS: revised\n');
    const revised = three();
    same([revised.needs, revised.row.sent], [[waiting], null], '1466: a page revised since the send was not sent');
    outbox({ state: 'sent', sent_utc: '2026-12-09T00:01:00Z', metadata: { from_seat: 'first' }, body: buildEnvelope('k9', fs.readFileSync(kickoffPage, 'utf8')).text });
    same(three().needs, [waiting], '1466: a send by another seat is not this Hub\'s');
    const current = buildEnvelope('k9', fs.readFileSync(kickoffPage, 'utf8')).text;
    outbox({ state: 'refused', sent_utc: null, body: current });
    same(three().needs, [waiting], '1466: a refused record is not sent');
    outbox({ state: 'sent', sent_utc: '2026-12-09T00:02:00Z', body: buildEnvelope('k8', fs.readFileSync(kickoffPage, 'utf8')).text });
    same(three().needs, [waiting], '1466: a sent envelope for another Kickoff id is not this one');
    // A matching send whose Kickoff page cannot be read: the page is named, never the Postbox.
    outbox({ state: 'sent', sent_utc: '2026-12-09T00:02:00Z', body: current });
    same(three().needs, ['second: k9, sent to workshop; its run state there is unknown here.'], '1466: the current page\'s send is found again');
    const pageText = fs.readFileSync(kickoffPage, 'utf8');
    fs.rmSync(kickoffPage);
    fs.mkdirSync(kickoffPage);
    const unreadable = three();
    check(unreadable.needs.length === 1 && unreadable.needs[0]!.includes('; its delivery state is unknown here, because projects/second/kickoffs/k9 cannot be read') && !unreadable.needs[0]!.includes('which was not read') && !unreadable.needs[0]!.includes('Postbox'),
      '1466: needs-you names the unreadable Kickoff page: ' + JSON.stringify(unreadable.needs));
    check(String(unreadable.row.problem).includes('k9\'s delivery state is unknown here, because projects/second/kickoffs/k9 cannot be read') && !String(unreadable.row.problem).includes('Postbox'),
      '1466: the run state names the unreadable Kickoff page: ' + unreadable.row.problem);
    check(String(unreadable.meanwhile.request).includes('\nsecond: posted (k9\'s delivery state is unknown here, because projects/second/kickoffs/k9 cannot be read')
      && !String(unreadable.meanwhile.request).includes('which was not read'),
      '1466: meanwhile\'s run line says the delivery state is unknown here: ' + unreadable.meanwhile.request);
    fs.rmdirSync(kickoffPage);
    fs.writeFileSync(kickoffPage, pageText);

    // kickoffs/s269-r2-r2: the production route. `kickoff send` keeps the Kickoff on the sender's Hub and writes no Run
    // pointer here (only `kickoff receive`, in the other office, does), so the sender's page and its `sent` record alone
    // must give the office and an unknown run state, in all three readers. Queued and revised sends are not sent; a
    // handback letter from the seat it went to ends it.
    const awayPage = path.join(hub('first'), 'kickoffs/k7.md');
    put(awayPage, '# Sent from here\n\nROWS:\n');
    const awayId = 'fixture-20261209t000000z-00000002';
    const awayFile = path.join(w.ws, 'internal', 'postbox', 'outbox', `${awayId}.json`);
    const away = (fields: Partial<typeof entry>) => put(awayFile, JSON.stringify({ ...entry, delivery_id: awayId, letter_page: 'notes/k7', title: 'Kickoff: k7',
      body: buildEnvelope('k7', fs.readFileSync(awayPage, 'utf8')).text, metadata: { from_seat: 'first' }, ...fields }, null, 2));
    const fromHere = () => ({
      needs: readNeedsYou(w.ws).sections.find(section => section.key === 'kickoffs')!.items.filter(item => item.seat === 'first' && item.text.includes('k7')).map(item => item.text),
      row: builderRunStates(w.ws, 'first').find(row => row.current === 'k7') ?? null,
      meanwhile: prepare(),
    });
    check(!fs.readFileSync(path.join(hub('first'), '_project.md'), 'utf8').includes('Run k7'), '1466: the sender\'s Hub has no k7 pointer');
    away({});
    check(readNeedsYou(w.ws).sections[0]!.items.some(item => item.text.includes('w46') && item.text.includes('may be running')), '1466: unfinished w46 stays visible');
    const awayQueued = fromHere();
    same([awayQueued.needs, awayQueued.row], [[], null], '1466: a queued send from here shows nothing sent');
    check(!String(awayQueued.meanwhile.request).includes('k7'), '1466: meanwhile names no queued send from here');
    away({ state: 'sent', sent_utc: '2026-12-09T00:03:00Z' });
    const awaySent = fromHere();
    same(awaySent.needs, ['first: k7 for builder, sent to workshop; its run state there is unknown here.'], '1466: needs-you names a send from here with no pointer');
    same([awaySent.row?.seat, awaySent.row?.hub, awaySent.row?.state, awaySent.row?.sent?.office, awaySent.row?.sent?.run_state_here, awaySent.row?.sent?.delivery_id, awaySent.row?.problem],
      ['builder', 'first', 'posted', 'workshop', 'unknown', awayId, undefined], '1466: the run states name the office of a send from here: ' + JSON.stringify(awaySent.row));
    check(String(awaySent.meanwhile.request).includes('\nbuilder: posted, sent to workshop; its run state there is unknown here\n')
      && String(awaySent.meanwhile.request).includes('builder’s Kickoff k7 is sent to workshop; its run state there is unknown here')
      && String(awaySent.meanwhile.request).includes('Kickoff: Sent from here [[projects/first/kickoffs/k7]]'),
      '1466: meanwhile names the office of a send from here: ' + awaySent.meanwhile.request);
    // The dashboard's pane, its status line and kickoff status name the office too, never a bare posted unit.
    const { kickoffStatusText } = await import('../../src/dashboard.ts');
    check(kickoffStatusText(builderRunStates(w.ws, 'first')).includes('builder  posted k7, sent to workshop; its run state there is unknown here'),
      '1466: kickoff status names the office of a send from here');
    const { dashboardReport } = await import('../../src/dashboard.ts');
    const wide = dashboardReport(w.ws, { seat: 'first', columns: 400, now: Date.now() });
    const text = (line: { text: string }[]) => line.map(part => part.text).join('');
    check((wide.pane ?? []).some(line => text(line).includes('Builder builder: posted k7, sent to workshop; its run state there is unknown here')),
      '1466: the pane names the office of a send from here: ' + JSON.stringify((wide.pane ?? []).map(text)));
    check((wide.row ?? []).some(line => text(line).includes('builder sent k7')),
      '1466: the status line says a send from here is sent, in no more room than posted: ' + JSON.stringify((wide.row ?? []).map(text)));
    check(!awaySent.meanwhile.problems?.some((entry: { source: string }) => entry.source.includes('k7')), '1466: a send from here is no meanwhile problem: ' + JSON.stringify(awaySent.meanwhile.problems));
    put(awayPage, '# Sent from here\n\nROWS: revised\n');
    const awayRevised = fromHere();
    same([awayRevised.needs, awayRevised.row], [[], null], '1466: a page revised since the send from here was not sent');
    fs.writeFileSync(awayPage, '# Sent from here\n\nROWS:\n');
    same(fromHere().needs, ['first: k7 for builder, sent to workshop; its run state there is unknown here.'], '1466: the send from here is found again');
    // The sender's page unreadable: needs-you says so in an item (never a problem, which would blank the count); the run
    // states name it in a problem row.
    fs.rmSync(awayPage);
    fs.mkdirSync(awayPage);
    const awayUnread = readNeedsYou(w.ws);
    check(!awayUnread.problems.some(problem => problem.includes('k7')) && awayUnread.sections.find(section => section.key === 'kickoffs')!.items.some(item => item.seat === null
      && item.text.startsWith('Kickoffs sent from here to another office may be missing, because projects/first/kickoffs/k7 cannot be read: ')),
      '1466: an unreadable page sent from here is said in an item: ' + JSON.stringify(awayUnread));
    check(builderRunStates(w.ws, 'first').some(row => row.state === undefined && String(row.problem).startsWith('projects/first/kickoffs/k7 cannot be read: ')),
      '1466: the run states name the unreadable page sent from here');
    fs.rmdirSync(awayPage);
    fs.writeFileSync(awayPage, '# Sent from here\n\nROWS:\n');
    const stillSent = ['first: k7 for builder, sent to workshop; its run state there is unknown here.'];
    const handback = (seat: string, library: string, heading = 'k7 handback: pushed', body = '', forSeat = 'first') => put(w.file('notes/k7-handback'),
      `---\ncaptured: 2026-12-09T05:00:00Z\nreview: pending\nfrom_seat: ${seat}\nfor_seat: ${forSeat}\nfrom_library_id: ${library}\n---\n\n# ${heading}\n${body}`);
    handback('other', entry.recipient_library_id);
    same(fromHere().needs, stillSent, '1466: a k7 handback from another seat does not end the send');
    handback('builder', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
    same(fromHere().needs, stillSent, '1466: a k7 handback from a seat of that name in another office does not end the send');
    handback('builder', entry.recipient_library_id);
    const awayBack = fromHere();
    same([awayBack.needs, awayBack.row], [[], null], '1466: a send whose handback letter has arrived is not shown as sent and unknown');
    check(!String(awayBack.meanwhile.request).includes('k7'), '1466: meanwhile drops a send whose handback letter has arrived');

    // kickoffs/s269-r3: the production letter shape (w88's, from workshop): `# <unit> handback` with no colon and the
    // loop's Ran line naming the sent page's hash. It ends the send only from the seat and Library it went to, addressed
    // to the sender, and only with that Ran line; a hold request and a copy for another seat do not end it.
    const { canonicalPayload } = await import('../../src/kickoffenvelope.ts');
    const { sha256OfText } = await import('../../src/sha.ts');
    const sentHash = sha256OfText(canonicalPayload(fs.readFileSync(awayPage, 'utf8'), 'k7'));
    const ranLine = `\nOutcome: pushed\nRan: kickoffs/k7 r1, sha256 ${sentHash}; attempt notes/2026-12-09-k7-a1\nState: completed.\n`;
    handback('other', entry.recipient_library_id, 'k7 handback', ranLine);
    same(fromHere().needs, stillSent, '1466: a bare k7 handback from another seat does not end the send');
    handback('builder', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'k7 handback', ranLine);
    same(fromHere().needs, stillSent, '1466: a bare k7 handback from a seat of that name in another office does not end the send');
    handback('builder', entry.recipient_library_id, 'k7 handback', '\nOutcome: pushed\nState: completed.\n');
    same(fromHere().needs, stillSent, '1466: a bare k7 handback heading with no Ran line does not end the send');
    handback('builder', entry.recipient_library_id, 'k7 handback', ranLine.replace('kickoffs/k7 ', 'kickoffs/k70 '));
    same(fromHere().needs, stillSent, '1466: a bare k7 handback whose Ran line names another Kickoff does not end the send');
    handback('builder', entry.recipient_library_id, 'k7: pull request 12 open, sensitive: hold it', ranLine);
    same(fromHere().needs, stillSent, '1466: a k7 hold request does not end the send');
    handback('builder', entry.recipient_library_id, 'k7 handback', ranLine, 'library-auditor');
    same(fromHere().needs, stillSent, '1466: a bare k7 handback copy addressed to another seat does not end the send');
    handback('builder', entry.recipient_library_id, 'k7 handback: pushed', ranLine, 'library-auditor');
    same(fromHere().needs, stillSent, '1466: a k7 handback: copy addressed to another seat does not end the send');
    handback('builder', entry.recipient_library_id, 'k7 handback', ranLine);
    const awayBare = fromHere();
    same([awayBare.needs, awayBare.row], [[], null], '1466: the production k7 handback (no colon, a Ran line) ends the send in needs-you and the run states');
    check(!String(awayBare.meanwhile.request).includes('k7'), '1466: meanwhile drops a send whose production handback letter has arrived');

    handback('builder', entry.recipient_library_id, 'K7 continuation handback: pull request 56 open');
    same(fromHere().needs, [], '1466: continuation handback ends k7');

    // Same revision, independent seats and offices. Read each command's facts on the same snapshot.
    const office = entry.recipient_library_id, otherOffice = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    let sequence = 10;
    const deliver = (id: string, seat = 'builder', library = office, title = '', fields: Record<string, unknown> = {}) => {
      const delivery_id = 'fixture-20261209t000000z-' + String(++sequence).padStart(8, '0');
      const body = '# ' + id + '\n\nROWS:\n';
      if (!title) put(path.join(hub('first'), 'kickoffs', id + '.md'), body);
      put(path.join(path.dirname(awayFile), delivery_id + '.json'), JSON.stringify({ ...entry, delivery_id,
        title: title || 'Kickoff: ' + id, body: title ? 'letter' : buildEnvelope(id, body).text,
        state: 'sent', metadata: { from_seat: 'first' }, for_seat: seat, recipient_library_id: library,
        recipient_library_card: library === office ? 'workshop' : 'remote', sent_utc: new Date(Date.UTC(2026, 11, 9, 1, sequence)).toISOString(), ...fields }));
      return delivery_id;
    };
    const deliveries = (id: string, ...expected: string[]) => {
      const rows = builderRunStates(w.ws, 'first').filter(row => row.current === id && row.sent_only);
      const dashboard = dashboardReport(w.ws, { seat: 'first', columns: 400, now: Date.now() });
      const needs = readNeedsYou(w.ws).sections[0]!.items.filter(item => item.text.includes(': ' + id + ' for '));
      same(rows.map(row => row.sent?.delivery_id).sort(), expected.sort(), '1466: kickoff status receipts ' + id);
      same(dashboard.builders?.filter(row => row.current === id).map(row => row.sent?.delivery_id).sort(), expected, '1466: dashboard receipts ' + id);
      equal(needs.length, expected.length, '1466: needs-you deliveries ' + id);
      for (const row of rows) {
        check(needs.some(item => item.text.includes('for ' + row.seat + ', sent to ' + row.sent?.office)) &&
          kickoffStatusText(rows).includes('sent to ' + row.sent?.office), '1466: matching destination ' + id);
      }
    };
    deliver('w32');
    const a = deliver('w32'), b = deliver('w32', 'other'), c = deliver('w32', 'builder', otherOffice);
    deliveries('w32', a, b, c);
    handback('builder', otherOffice, 'W32 handback - pull request 61 at a59c34c1');
    deliveries('w32', a, b);
    handback('builder', office, 'W32 handback - pull request 61 at a59c34c1');
    deliveries('w32', b, c);
    handback('other', office, 'w32, handback received');
    deliveries('w32', a, c);
    for (const [id, heading] of [['w24', 'w24 Handback to deskpost-lead'], ['w27-r2', 'w27-r2 continuation handback: pull request 56 open'],
      ['w31', 'w31—handback'], ['w35', 'w35: final handback']] as const) {
      const receipt = deliver(id);
      for (const [seat, library, recipient] of [['other', office, 'first'], ['builder', otherOffice, 'first'], ['builder', office, 'second']] as const) {
        handback(seat, library, heading, '', recipient);
        deliveries(id, receipt);
      }
      handback('builder', office, heading);
      deliveries(id);
    }
    const threeReceipt = deliver('w3');
    handback('builder', office, 'w32 handback - done');
    deliveries('w3', threeReceipt);
    handback('builder', office, 'w3-b handback: sibling');
    deliveries('w3', threeReceipt);
    const nine = deliver('w9');
    deliver('w9', 'builder', office, 'w9-b is paused');
    deliveries('w9', nine);
    deliver('w91');
    handback('builder', office, 'w9: pull request 12 open, sensitive: hold it');
    deliveries('w9', nine);
    for (const fields of [{ state: 'unsent' }, { state: 'refused' }, { book: 'reports' }, { book: 'notes' }, { metadata: { from_seat: 'second' } },
      { for_seat: 'other' }, { recipient_library_id: otherOffice }]) {
      deliver('w9', 'builder', office, 'w9 is paused: do not receive or run it', fields);
      deliveries('w9', nine);
    }
    deliver('w9', 'builder', office, 'w9 is paused: do not receive or run it');
    deliveries('w9');
    for (const [id, next] of [['w28', 'w28-r2'], ['w32-r2', 'w32-r3'], ['w41-r9', 'w41-r10']] as const) {
      const receipt = deliver(id);
      handback('builder', office, next + ' handback: done');
      deliver(next, 'other');
      deliver(next, 'builder', otherOffice);
      deliver(next, 'builder', office, '', { state: 'refused' });
      deliveries(id, receipt);
      deliver(next);
      deliveries(id);
    }
    handback('builder', office, 'unrelated');
    deliver('w28-r2', 'builder', office, 'w28-r2 is superseded by w28-r3: do not run w28-r2', { book: 'letters' });
    const pending = builderRunStates(w.ws, 'first').filter(row => row.current === 'w28-r2');
    check(pending.length === 2 && !pending.some(row => row.seat === 'builder' && row.sent?.library_id === office), '1466: superseded only at one destination');
    deliver('w39');
    deliver('w39', 'builder', office, 'w39 is withdrawn');
    deliveries('w39');

    // kickoffs/s293 row 10: the production evidence (2026-11-17, 2026-11-29, 2026-12-15). A stop letter may name the unit
    // after other words (`Keep running w80; w81-r3 is retired unrun`, `Next for workshop: run w70-r2; w71-r2 withdrawn
    // (car first)`), and a status answer from the seat and Library it went to may list it as `<unit> done` or
    // `<unit> retired`. Each ends only its own unit, at its own destination; a hold letter and a live line do not.
    const keep = deliver('w80');
    deliver('w81-r3');
    deliver('w81-r3', 'builder', office, 'Keep running w80; w81-r3 is retired unrun');
    deliveries('w81-r3');
    deliveries('w80', keep);
    const withdrawnElsewhere = deliver('w71-r2', 'builder', otherOffice);
    deliver('w71-r2');
    deliver('w71-r2', 'builder', office, 'Next for workshop: run w70-r2; w71-r2 withdrawn (car first)');
    deliveries('w71-r2', withdrawnElsewhere);
    const held = deliver('w72');
    deliver('w72', 'builder', office, 'Next for workshop: w72 is held for the second read');
    deliveries('w72', held);
    deliver('w72', 'builder', office, 'Hold until w72 is withdrawn');
    deliveries('w72', held);
    const longer = deliver('w73');
    deliver('w73', 'builder', office, 'Next for workshop: w73-b withdrawn');
    deliveries('w73', longer);
    const done = deliver('w84'), gone = deliver('w85'), live = deliver('w86'), sibling = deliver('w840');
    const status = '\nWorkshop checked its Hub.\n\nw84 done — pushed.\nw85 retired — withdrawn unrun.\nw86 queued — not started.\nw86 done? No, still running.\n';
    for (const [seat, library, recipient] of [['other', office, 'first'], ['builder', otherOffice, 'first'], ['builder', office, 'second']] as const) {
      handback(seat, library, 'Workshop status for 3 Kickoffs', status, recipient);
      deliveries('w84', done); deliveries('w85', gone);
    }
    handback('builder', office, 'Workshop status for 3 Kickoffs', status);
    deliveries('w84'); deliveries('w85'); deliveries('w86', live); deliveries('w840', sibling);
    // kickoffs/s293-r4 row 2 (library-auditor's M2 on pull request 290): a status line counts only in the letter's own
    // prose. A correctly addressed hold letter that quotes an earlier completion line, in a fenced block or as a `>` quote,
    // leaves the send sent.
    const quoted = deliver('w87');
    handback('builder', office, 'Workshop: w87 is on hold for the second read',
      '\nThe earlier status said:\n\n```text\nw87 done — pushed.\n```\n\n~~~\nw87 retired — withdrawn unrun.\n~~~\n\n> w87 done — pushed.\n\nThat was wrong: w87 is held until the read clears.\n');
    deliveries('w87', quoted);
    // The self-review's G2: a line with an info string inside an open fence is content, not its closer.
    const nested = deliver('w89');
    handback('builder', office, 'Workshop: w89 is on hold',
      '\nQuoted:\n\n```text\n```example\nw89 done — pushed.\n```\n\nw89 stays held.\n');
    deliveries('w89', nested);
    handback('builder', office, 'Workshop status for 2 Kickoffs', '\nAn example:\n\n```text\n```example\n```\n\nw87 done — pushed after the read.\nw89 done — pushed after the read.\n');
    deliveries('w87'); deliveries('w89');
    // The self-review's G3: fence-like lines in an indented code block (four spaces in) are code text, so a status line
    // after the block still ends its send.
    deliver('w90');
    handback('builder', office, 'Workshop status for 1 Kickoff', '\nThe form:\n\n    ```text\n    ```example\n\nw90 done — pushed.\n');
    deliveries('w90');
    // The self-review's G5: a list item's fence opened two spaces in may close four spaces in.
    deliver('w91');
    handback('builder', office, 'Workshop status for 1 Kickoff', '\n- an example:\n  ```text\n  w91 done — quoted.\n    ```\n\nw91 done — pushed.\n');
    deliveries('w91');

    // No source-less time rule, and another seat's Hub closed here is no problem of this seat's; its own Hub still is.
    for (const ran of [read, missing, noWiki, queued.meanwhile, sent.meanwhile]) {
      check(!ran.problems?.some((entry: { source: string }) => entry.source === 'time rule'), '1466: no time rule problem: ' + JSON.stringify(ran.problems));
    }
    equal(w.cli(0, ['desk', 'close', 'project', 'second', '--seat', 'first']).exit, 0, '1466: close the other seat\'s Hub');
    const otherClosed = prepare();
    check(!otherClosed.problems?.some((entry: { source: string }) => entry.source === 'projects/second'), '1466: another seat\'s closed Hub is no problem: ' + JSON.stringify(otherClosed.problems));
    check(String(otherClosed.request).includes('second: not read (closed on this Desk)'), '1466: its run line still says it was not read: ' + otherClosed.request);
    equal(w.cli(0, ['desk', 'close', 'project', 'first', '--seat', 'first']).exit, 0, '1466: close this seat\'s own Hub');
    const ownClosed = prepare();
    check(ownClosed.problems?.some((entry: { source: string; problem: string }) => entry.source === 'projects/first' && entry.problem === 'closed on this Desk'),
      '1466: this seat\'s own closed Hub stays a problem: ' + JSON.stringify(ownClosed.problems));
  } finally { await w.dispose(); }
}

async function section1467(): Promise<void> {
  const w = await letterWorkspace('w28-fill-title');
  try {
    const titled = w.capture(0, ['--for', 'second', '--title', 'Reminder {today} at {now}']);
    check(!/(today|now)/.test(String(titled.page)) && /\d{4}-\d{2}-\d{2}/.test(String(titled.page)),
      '1467: file name is derived from the filled title');
    check(!/\{(?:today|now)\}/.test(String(titled.note_title)), '1467: explicit title is filled');
    const heading = w.json(w.cli(0, ['capture', 'letters', '--for', 'second', '--body', '# {today} A heading\n\nBody.', '--json']));
    check(/^\d{4}-\d{2}-\d{2} A heading$/.test(String(heading.note_title)), '1467: title from H1 is filled too');
    check(/^notes\/\d{4}-\d{2}-\d{2}-a-heading(?:-\d+)?$/.test(String(heading.page)), '1467: date is not repeated in file name');
  } finally { await w.dispose(); }
}

async function section1468(): Promise<void> {
  const w = await letterWorkspace('w28-placeholders-in-code');
  try {
    const body = 'Written {now}. Inline `{now}` and ``example `{today}` ``.\n\n~~~text\n{now} {session}\n~~~\n\nAfter {today}.';
    const captured = w.json(w.cli(0, ['capture', 'letters', '--for', 'second', '--title', 'Code example', '--body', body, '--json']));
    const saved = fs.readFileSync(w.file(String(captured.page)), 'utf8');
    const hub = w.json(w.cli(0, ['hub', 'edit', 'first', '--mode', 'new-page', '--page', 'notes/code',
      '--title', 'Code example', '--content', body, '--json']));
    const hubBody = fs.readFileSync(path.join(w.ws, 'collection', 'projects', 'first', 'notes', 'code.md'), 'utf8');
    for (const text of [saved, hubBody]) {
      check(/Written \d{4}-\d{2}-\d{2}/.test(text) && /After \d{4}-\d{2}-\d{2}/.test(text), '1468: expands prose');
      check(text.includes('Inline `{now}` and ``example `{today}` ``.'), '1468: keeps inline code verbatim');
      check(text.includes('~~~text\n{now} {session}\n~~~'), '1468: keeps fenced code verbatim');
    }
    check(hub.written, '1468: Hub page written');
  } finally { await w.dispose(); }
}

async function section1469(): Promise<void> {
  const w = await letterWorkspace('w28-late-delivery-cache');
  try {
    const state = path.join(w.ws, 'internal', 'postbox', 'state.json');
    fs.mkdirSync(path.dirname(state), { recursive: true });
    const rows = Array.from({ length: 22 }, (_, index) => ({ delivery_id: 'fixture-' + index }));
    fs.writeFileSync(state, JSON.stringify({ schema: 1, library_id: '12121212-1212-4212-8212-121212121212',
      check_history: [{ late_deliveries: rows.slice(0, 12) }, { late_deliveries: rows.slice(12) }] }));
    const status = w.json(w.cli(0, ['postbox', 'status', '--json']));
    same(status.late_deliveries, rows.slice(0, 20), '1469: legacy check history yields a bounded status list');
  } finally { await w.dispose(); }
}

async function section1470(): Promise<void> {
  const w = await letterWorkspace('w28-triager-card');
  try {
    const state = path.join(w.ws, 'internal', 'postbox', 'state.json');
    fs.mkdirSync(path.dirname(state), { recursive: true });
    const id = '12121212-1212-4212-8212-121212121212';
    fs.writeFileSync(state, JSON.stringify({ schema: 1, library_id: id,
      reports_triager: { library_id: id, seat: 'second' }, entries_seen: [{ library_id: id, library_card: 'fixture' }] }));
    const status = w.json(w.cli(0, ['postbox', 'status', '--json']));
    equal(status.reports_triager?.library_id, id, '1470: retains the id');
    equal(status.reports_triager?.library_card, 'fixture', '1470: card appears beside the id');
  } finally { await w.dispose(); }
}

async function section1471(): Promise<void> {
  const w = await letterWorkspace('w28-empty-report-preflight');
  try {
    equal(w.cli(0, ['desk', 'open', 'book', 'reports', '--location', 'shelf']).exit, 0, '1471: reports open');
    const state = path.join(w.ws, 'internal', 'postbox', 'state.json');
    fs.mkdirSync(path.dirname(state), { recursive: true });
    fs.writeFileSync(state, JSON.stringify({ schema: 1, library_id: '12121212-1212-4212-8212-121212121212',
      reports_triager: { library_id: '13131313-1313-4313-8313-131313131313', seat: 'triager', seat_id: '2'.repeat(32) } }));
    const plan = w.json(w.cli(0, ['reports', 'send-pending', '--preflight', '--json']));
    equal(plan.count, 0, '1471: no pending outbound reports');
    check(plan.plan_id == null && plan.confirmation_required === false && /nothing|no .*pending/i.test(String(plan.note)),
      '1471: explains why there is no plan');
  } finally { await w.dispose(); }
}

async function section1472(): Promise<void> {
  const w = await letterWorkspace('w28-triage-confirmation');
  try {
    equal(w.cli(0, ['desk', 'open', 'book', 'holding', '--location', 'shelf']).exit, 0, '1472: Holding Shelf open');
    const note = w.json(w.cli(0, ['capture', 'holding', '--title', 'Triage candidate', '--body', 'An example.', '--json']));
    for (const [kind, expected] of [['discard', true], ['review', false]] as const) {
      const actions = JSON.stringify([{ kind, source: 'holding', source_slug: 'holding', source_page: note.page }]);
      const validate = w.json(w.cli(0, ['triage', 'validate', '--actions', actions, '--json']));
      const batch = w.json(w.cli(0, ['triage', 'batch', '--actions', actions, '--preflight', '--json']));
      equal(batch.confirmation_required, expected, '1472: control batch preflight ' + kind);
      equal(validate.confirmation_required, batch.confirmation_required, '1472: validate matches batch ' + kind);
    }
  } finally { await w.dispose(); }
}

async function section1473(): Promise<void> {
  const { triageInventory } = await import('../../src/triageinventory.ts');
  const w = await letterWorkspace('w28-triage-pending');
  try {
    const pending = w.capture(0, ['--for', 'second', '--title', 'Pending']);
    const source = fs.readFileSync(w.file(String(pending.page)), 'utf8').replace(/^review: pending$/m, 'review: done');
    for (let i = 0; i < 199; i++) fs.writeFileSync(w.file('notes/reviewed-' + i), source + '\n' + 'Long note. '.repeat(6400));
    fs.writeFileSync(path.join(w.ws, 'notebook', 'standalone.md'), '# Standalone\n' + 'Notebook text. '.repeat(5000));
    const measured = Array.from({ length: 3 }, () => {
      const start = performance.now();
      const inventory = triageInventory(w.ws, 'notebook', { pendingOnly: true });
      return { inventory, ms: performance.now() - start };
    });
    const full = triageInventory(w.ws, 'notebook') as Record<string, any>;
    const result = measured[0]!.inventory;
    const expected: Record<string, unknown> = { ...full, pages: [], pages_listed: 'none',
      holding_notes: full.holding_notes.filter((note: { review: string }) => note.review !== 'done'),
      holding_notes_listed: 'pending' };
    same(result, expected, '1473: pending keeps counters, topics and pending records');
    equal(full.holding_note_count, 200, '1473: benchmark covers 200 notes');
    // The command route prints one progress line on standard error and keeps standard output to the JSON (s236 row 6).
    const ran = w.cli(0, ['triage', 'inventory', '--pending', '--json']);
    equal(ran.exit, 0, '1473: pending inventory command succeeds: ' + ran.stderr);
    check(/Reading the capture Books for the notes that wait for triage/.test(ran.stderr), '1473: progress line on standard error');
    equal(JSON.parse(ran.stdout).holding_pending_count, full.holding_pending_count, '1473: standard output is the JSON alone');
    // NO SECOND READ OF A HIDDEN NOTE (kickoffs/s236 self-review): the full inventory reads each reviewed note once more
    // than the pending one does, to hash it; pending leaves that read out.
    const { syncBuiltinESMExports } = await import('node:module');
    const readsOf = (pendingOnly: boolean): Map<string, number> => {
      const reads = new Map<string, number>();
      const original = fs.readFileSync;
      (fs as unknown as Record<string, unknown>)['readFileSync'] = function (this: unknown, file: unknown, ...rest: unknown[]) {
        const key = String(file);
        if (/reviewed-\d+\.md$/.test(key)) reads.set(key, (reads.get(key) ?? 0) + 1);
        return (original as (...args: unknown[]) => unknown).call(this, file, ...rest);
      };
      syncBuiltinESMExports();
      try { triageInventory(w.ws, 'notebook', { pendingOnly }); }
      finally { (fs as unknown as Record<string, unknown>)['readFileSync'] = original; syncBuiltinESMExports(); }
      return reads;
    };
    const fullReads = readsOf(false), pendingReads = readsOf(true);
    check(fullReads.size === 199 && [...fullReads].every(([file, count]) => count === (pendingReads.get(file) ?? 0) + 1),
      '1473: pending inventory skips the hashing read of every hidden note: ' + JSON.stringify([fullReads.size, [...fullReads].slice(0, 2), [...pendingReads].slice(0, 2)]));
    // Hidden reviewed notes without a proved copy are not hashed; the pending note still is.
    check((full.holding_notes as Array<{ review: string; sha256: string }>).every(note => note.sha256 !== ''), '1473: the full inventory hashes every note');
    check((result.holding_notes as Array<{ sha256: string }>).every(note => note.sha256 !== ''), '1473: the listed pending notes keep their hash');
    process.stdout.write('1473 pending inventory milliseconds: ' + measured.map(value => value.ms.toFixed(2)).join(', ') + '\n');
  } finally { await w.dispose(); }

  // READ-ONLY COMMANDS READ ONLY THE JOURNALS THAT CAN NAME THEIR ROWS (kickoffs/s247 row 2), beside 1,000 Hub-edit journals
  // for other pages: the pending inventory and hub history give what the whole read gives.
  const { journalWriter } = await import('../../src/triageinventory.ts');
  const { hubHistory } = await import('../../src/hubhistory.ts');
  const lib = await journalLibrary('s247-journals');
  try {
    const names = fs.readdirSync(lib.journals).filter(name => name.endsWith('.json'));
    // Each writer's real journal takes the shape its rule names (the list checked against the writers, both ways).
    const writers = (prefix: string) => names.filter(name => name.startsWith(prefix) && !/decoy|other|second|-20261201-000000-/.test(name)).map(name => journalWriter(name));
    same(writers('project-edit-first-project-'), Array(3).fill({ writer: 'hub-edit', label: 'first-project' }), '1473: hub edit names its _project journals first-project');
    same(writers('project-edit-first-notes-n1-'), Array(2).fill({ writer: 'hub-edit', label: 'first-notes-n1' }), '1473: hub edit names notes/n1 first-notes-n1');
    same(writers('project-new-page-'), [{ writer: 'hub-new-page', label: 'first-notes-n1' }], '1473: new-page names its journal first-notes-n1');
    same(writers('project-close-'), [{ writer: 'hub-close', label: 'first' }], '1473: close-item names its journal first');
    same(writers('project-tidy-'), [{ writer: 'hub-tidy', label: 'first-hub' }], '1473: a tidy of _project is first-hub');
    same(names.filter(name => /^(project-first-|fixture-|zz-)/.test(name)).map(name => journalWriter(name)), Array(6).fill(null),
      '1473: a Hub copy, a publication and an unknown name are of no known writer');
    same(['project-edit-notes-' + 'a'.repeat(64) + '.json', 'collection-page-' + 'b'.repeat(64) + '.json'].map(name => journalWriter(name)), [null, null],
      '1473: a copy for a slug that starts edit-, and a publication to a Book that starts collection-page-, are not taken for those writers');

    // The pending inventory, with Notebook pages: what the whole inventory gives, reading no tidy or close journal.
    const pendingOf = (full: Record<string, any>) => ({ ...full, pages: [], pages_listed: 'none',
      holding_notes: full.holding_notes.filter((note: { review: string }) => note.review !== 'done'), holding_notes_listed: 'pending' });
    const full = triageInventory(lib.ws, 'notebook') as Record<string, any>;
    const pending = await countedRun(lib.ws, 'first', () => triageInventory(lib.ws, 'notebook', { pendingOnly: true }));
    same(pending.value, pendingOf(full), '1473: the pending inventory gives the whole inventory\'s counts and pending rows');
    same([full.known_current_copy_count, full.legacy_copy_record_count, full.unreadable_journals.length], [1, 1, 2],
      '1473: the fixture has a Notebook copy by hub edit, a legacy copy and two unreadable journals');
    const journalsRead = (reads: string[]) => reads.filter(file => file.startsWith('internal/publication-journals/')).map(file => path.basename(file));
    const read = journalsRead(pending.reads);
    same(read.filter(name => ['hub-tidy', 'hub-close'].includes(journalWriter(name)?.writer ?? '')), [], '1473: with Notebook pages, no tidy or close journal is read');
    equal(read.length, names.filter(name => !['hub-tidy', 'hub-close'].includes(journalWriter(name)?.writer ?? '')).length, '1473: and every journal that can name a Notebook page is');
    // With no Notebook pages, only journals of no known writer are read, and only those of them that cannot be read are named.
    const bare = triageInventory(lib.ws, 'notebook/none') as Record<string, any>;
    const narrow = await countedRun(lib.ws, 'first', () => triageInventory(lib.ws, 'notebook/none', { pendingOnly: true }) as Record<string, any>);
    same(narrow.value, { ...pendingOf(bare), unreadable_journals: bare.unreadable_journals.filter((line: string) => line.startsWith('zz-')) },
      '1473: with no Notebook pages the pending inventory gives the same rows and counts');
    same(journalsRead(narrow.reads).filter(name => journalWriter(name) !== null), [], '1473: and reads no journal of a known writer');
    equal(journalsRead(narrow.reads).length, 6, '1473: every journal of no known writer is still read');
    // The command route gives the same.
    const ran = lib.cli(0, ['triage', 'inventory', '--pending', '--json']);
    equal(ran.exit, 0, '1473: the pending command succeeds: ' + ran.stderr);
    same({ ...JSON.parse(ran.stdout), notebook_scope: undefined }, { ...pending.value, notebook_scope: undefined }, '1473: the command gives the same');

    // Hub history: what parsing every journal gives, in write order, reading only journals that can name the page.
    const everyJournal = names.flatMap(name => {
      try { return [{ name, record: JSON.parse(fs.readFileSync(path.join(lib.journals, name), 'utf8')) as Record<string, any> }]; } catch { return []; }
    });
    for (const page of ['_project', 'notes/n1']) {
      const pagePath = `projects/first/${page}.md`;
      const mine = everyJournal.filter(item => item.record.page_path === pagePath).map(({ record }) => ({ timestamp_utc: record.timestamp_utc ?? null,
        sequence: Number.isSafeInteger(record.sequence) ? record.sequence : null, operation: record.operation ?? null, mode: record.mode ?? null,
        state: record.state ?? null, sha256: record.written_sha256 ?? record.proposed_sha256 ?? null }));
      const byTime = (left: { timestamp_utc: string | null }, right: { timestamp_utc: string | null }) => (left.timestamp_utc ?? '').localeCompare(right.timestamp_utc ?? '');
      const sequenced = mine.filter(entry => entry.sequence !== null).sort((left, right) => left.sequence - right.sequence);
      const timed = mine.filter(entry => entry.sequence === null).sort(byTime);
      const expected: typeof mine = [];
      while (sequenced.length || timed.length) expected.push((!timed.length || (sequenced.length && byTime(sequenced[0]!, timed[0]!) <= 0) ? sequenced : timed).shift()!);
      check(expected.some(entry => entry.sequence === null) && expected.some(entry => entry.sequence !== null),
        `1473: ${page}'s history mixes sequenced and timed entries`);
      const history = await countedRun(lib.ws, 'first', () => hubHistory(['first', page], lib.ws));
      const value = history.value.value as Record<string, any>;
      same(value.entries, expected, `1473: hub history of ${page} gives every entry, in write order`);
      same(value.unreadable_journals, page === '_project' ? names.filter(name => name.startsWith('zz-') || /project-edit-first-project-20261201-000000-/.test(name)).sort() : ['zz-broken-unknown.json'],
        `1473: hub history of ${page} names the unreadable journals that can name it`);
      // The journals that can name the page, by their writers' names as written above, and those of no known writer.
      const canName = page === '_project' ? ['project-edit-first-project-', 'project-close-first-', 'project-tidy-first-hub-'] : ['project-edit-first-notes-n1-', 'project-new-page-first-notes-n1-'];
      same([...journalsRead(history.reads)].sort(), names.filter(name => /^(project-first-|fixture-|zz-)/.test(name) || canName.some(prefix => name.startsWith(prefix))).sort(),
        `1473: hub history of ${page} reads exactly the journals that can name it, each once`);
      const cli = lib.cli(0, ['hub', 'history', 'first', page, '--json']);
      equal(cli.exit, 0, '1473: the history command succeeds: ' + cli.stderr);
      same(JSON.parse(cli.stdout), value, `1473: the history command gives the same for ${page}`);
    }
  } finally { await lib.dispose(); }
}

async function section1474(): Promise<void> {
  const w = await letterWorkspace('w28-letters-sent');
  try {
    const pending = w.capture(0, ['--for', 'second', '--title', 'Pending from first']);
    const closed = w.capture(0, ['--for', 'second', '--title', 'Closed from first']);
    w.json(w.cli(1, ['letters', 'close', String(closed.page), '--json']));
    w.capture(1, ['--for', 'first', '--title', 'Incoming to first']);
    const sent = w.json(w.cli(0, ['letters', 'list', '--sent', '--json']));
    same(sent.letters?.map((entry: { page: string }) => entry.page), [pending.page], '1474: only own pending sent letters');
    equal(sent.letters?.[0]?.for_seat, 'second', '1474: recipient seat');
    const desk = w.json(w.cli(0, ['desk', '--json']));
    equal(desk.letters_from_this_seat_route, 'deskpost letters list --sent', '1474: Desk links to the sent list');
    // In this Library the note is the recipient's own copy: the sender may not close it (kickoffs/s236 self-review).
    const senderClose = w.cli(0, ['letters', 'close', String(pending.page), '--json']);
    check(senderClose.exit !== 0, '1474: the sender cannot close a letter to a seat of this Library: ' + senderClose.stdout);
    equal(w.json(w.cli(0, ['letters', 'list', '--sent', '--json'])).count, 1, '1474: the letter stays pending for its recipient');
  } finally { await w.dispose(); }
}

async function section1475(): Promise<void> {
  const w = await letterWorkspace('w28-letters-closed');
  try {
    const older = w.capture(0, ['--for', 'second', '--title', 'Older closed']);
    const newer = w.capture(0, ['--for', 'second', '--title', 'Newer closed']);
    w.capture(0, ['--for', 'second', '--title', 'Still pending']);
    for (const [note, date] of [[older, '2026-10-01T12:00:00Z'], [newer, '2026-10-02T12:00:00Z']] as const) {
      w.json(w.cli(1, ['letters', 'close', String(note.page), '--note', 'Handled.', '--json']));
      const file = w.file(String(note.page));
      fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/^reviewed: .*$/m, 'reviewed: ' + date));
    }
    const list = (extra: string[]) => w.json(w.cli(1, ['letters', 'list', '--closed', ...extra, '--json']));
    same(list([]).letters?.map((entry: { page: string }) => entry.page), [newer.page, older.page], '1475: newest closed first');
    const since = list(['--since', '2026-10-02']);
    equal(since.count, 1, '1475: timestamp filter');
    equal(since.letters?.[0]?.closed_note, 'Handled.', '1475: close outcome included');
    equal(since.letters?.[0]?.from, 'first', '1475: sender included');
  } finally { await w.dispose(); }
}

async function section1476(): Promise<void> {
  const w = await letterWorkspace('w28-letter-delivery-id');
  try {
    const sent = w.capture(0, ['--for', 'second', '--title', 'Delivery identity']);
    const file = w.file(String(sent.page));
    const delivery = '12121212-1212-4212-8212-121212121212-20261117t120000z-01234567';
    const current = fs.readFileSync(file, 'utf8');
    fs.writeFileSync(file, current.replace('\n---\n', '\ndelivery_id: ' + delivery + '\n---\n'));
    const incoming = w.json(w.cli(1, ['letters', 'list', '--json']));
    equal(incoming.letters?.[0]?.delivery_id, delivery, '1476: stored delivery identifier');
    equal(incoming.letters?.[0]?.for_seat, 'second', '1476: recipient seat');
    const outgoing = w.json(w.cli(0, ['letters', 'list', '--sent', '--json']));
    equal(outgoing.letters?.[0]?.delivery_id, delivery, '1476: same identifier in sent listing');
  } finally { await w.dispose(); }
}

/** A games seat sees no Deskpost front car even when the car records no opener; a Deskpost seat does (kickoffs/s239 row 3). */
async function section1477(): Promise<void> {
  const w = await letterWorkspace('s239-train-no-opener');
  try {
    equal(w.cli(0, ['hub', 'new', 'third', '--title', 'third', '--json']).exit, 0, '1477: third Hub');
    equal(w.cli(0, ['seat', 'start', 'third', '--project', 'third', '--no-launch']).exit, 0, '1477: a free third seat');
    const registryFile = path.join(w.ws, '.claude', 'seats', '_registry.json');
    const registry = JSON.parse(fs.readFileSync(registryFile, 'utf8').replace(/^﻿/, '')) as { seats: Record<string, unknown>[] };
    for (const row of registry.seats) {
      if (row['seat'] === 'first') Object.assign(row, { department: 'deskpost', role: 'orchestrator' });
      if (row['seat'] === 'second') Object.assign(row, { department: 'deskpost', role: 'performer' });
      if (row['seat'] === 'third') Object.assign(row, { department: 'games', role: 'performer' });
    }
    fs.writeFileSync(registryFile, JSON.stringify(registry, null, 2));
    equal(w.cli(0, ['train', 'car', 'car:front', '--opened']).exit, 0, '1477: the first seat opens a car');
    // The car as one opened before `opened_by` existed: no opener recorded.
    const registerFile = path.join(w.ws, 'internal', 'train', 'register.json');
    const register = JSON.parse(fs.readFileSync(registerFile, 'utf8')) as { changed_by: string; cars: Record<string, unknown>[] };
    for (const car of register.cars) delete car['opened_by'];
    fs.writeFileSync(registerFile, JSON.stringify(register, null, 2));
    equal(register.changed_by, 'first', '1477: the register names the seat that last changed it');
    const desk = (seat: string) => w.json(w.cli(0, ['desk', '--seat', seat, '--json']));
    check(desk('third')['train'] == null, '1477: a games seat sees no Deskpost train when the car has no opener: ' + JSON.stringify(desk('third')['train']));
    equal(desk('second')['train']?.['front_car']?.['place'], 'car:front', '1477: another Deskpost seat still sees the front car');
    equal(desk('first')['train']?.['front_car']?.['place'], 'car:front', '1477: the keeper still sees the front car');
    // With no open car the train is shown to every seat as before, whoever last changed the register.
    register.changed_by = 'third';
    for (const car of register.cars) car['arrived'] = car['opened'];
    fs.writeFileSync(registerFile, JSON.stringify(register, null, 2));
    check(desk('second')['train'] != null && desk('third')['train'] != null, '1477: with no open car every seat sees the train');
  } finally { await w.dispose(); }
}

/** hub status: a two-line Run pointer in tidy history names the page its second line links (kickoffs/s239 row 4). */
async function section1479(): Promise<void> {
  const w = await letterWorkspace('s239-wrapped-pointer');
  try {
    const fixture = closeFixture(w, [], []);
    const kickoffs = path.join(fixture.hubDir, 'kickoffs'), notes = path.join(fixture.hubDir, 'notes');
    fs.mkdirSync(kickoffs, { recursive: true });
    fs.mkdirSync(notes, { recursive: true });
    fs.writeFileSync(path.join(notes, '2026-11-29-hub-history-tidy-9.md'), '# History\n\n' +
      '- [x] Run s127 (only after s126 lands): (r2, the revision)\n  [[projects/first/kickoffs/s127-r2]]\n' +
      '- [x] Run p5:\n  [[projects/first/kickoffs/p5]] (r1)\n' +
      '- [x] Run p6: [[projects/first/kickoffs/p6]] (r1)\n' +
      '- [x] Run s130 (after review (urgent)):\n  [[projects/first/kickoffs/s130-r2]]\n' +
      '- [x] Run s131 (search for `(` first): [[projects/first/kickoffs/s131-r2]]\n' +
      '- [x] Run p8:\n  1) See [[projects/first/kickoffs/p7]]\n' +
      '- [x] Run p9:\n  > See [[projects/first/kickoffs/p7]]\n' +
      '- [x] Run p10:\n  Example: `[[projects/first/kickoffs/p7]]`\n' +
      '- [x] Run p11:\n  [[projects/first/notes/guide]] shows `[[projects/first/kickoffs/p7]]` as an example.\n' +
      '- [x] Run p12:\n  [[projects/first/kickoffs/archive/guide]] shows `[[projects/first/kickoffs/p7]]` as an example.\n' +
      '\n1. [x] Run s128:\n   [[projects/first/kickoffs/s128-r2]]\n2.  [x] Run s129:\n    [[projects/first/kickoffs/s129-r2]]\n');
    const old = new Date(Date.now() - 2 * 60 * 60 * 1000);
    for (const id of ['s127-r2', 'p5', 'p6', 'p7', 'p8', 'p9', 'p10', 'p11', 'p12', 's128-r2', 's129-r2', 's130-r2', 's131-r2']) {
      const file = path.join(kickoffs, `${id}.md`);
      fs.writeFileSync(file, `# ${id}\n`);
      fs.utimesSync(file, old, old);
    }
    const status = await hubStatusOf(w, 0, 'first');
    equal(status.exit, 0, '1479: hub status runs: ' + status.text.slice(0, 300));
    same(status.lines.filter(line => line.group === 'orphans').map(line => line.text), ['kickoffs/p7: no Run pointer names it'],
      '1479: a wrapped pointer names its linked page, matching ids keep working, and only the unpointed page is listed');
  } finally { await w.dispose(); }
}

async function section1478(): Promise<void> {
  const help = runCli(['capture', '--help']);
  equal(help.exit, 0, '1478: capture help');
  check(help.stdout.includes("routes back through the asker's Library") && help.stdout.includes('Leave out --library when using --answers'),
    '1478: cross-Library answers infer their destination');
  const letters = runCli(['letters', '--help']);
  for (const [result, command] of [[help, 'capture'], [letters, 'letters']] as const) {
    check(result.stdout.includes('[--title <t>]') && result.stdout.includes("defaults to the body's H1")
      && result.stdout.includes('required when the body has none'), '1478: optional title help for ' + command);
  }
}

/** Make a fixture Hub a dev Hub (kickoffs/s213): a dev Hub is one with `## Repo` (PLAN-hub-redesign.md section 3). */
function makeDevHub(ws: string, slug: string): void {
  const file = path.join(ws, 'collection', 'projects', slug, '_project.md');
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/\n*$/, '\n\n## Repo\n\nA fixture repository.\n'));
}

/** A canonical Run pointer for a fixture Hub. */
const runPointer = (slug: string, id: string, extra = '') => `- [ ] Run ${id}: [[projects/${slug}/kickoffs/${id}]]${extra}`;

async function section1461(): Promise<void> {
  const w = await letterWorkspace('c256-remove-item');
  try {
    const f = closeFixture(w, ['- [ ] Before', '- [ ] Remove this', '  - Nested', '- [x] After'], []);
    const table = '\n## Rows\n\n| Name | Value |\n| :--- | ---: |\n| Same one | First |\n| Same two | Second |\n';
    fs.appendFileSync(f.root, table);
    const edit = (section: string, match: string, ...extra: string[]) =>
      w.cli(0, ['hub', 'edit', 'first', '--mode', 'remove-item', '--section', section, '--match-text', match, ...extra, '--json']);
    const before = f.rootText();
    for (const match of ['Name', ':---', 'Same', 'Missing']) {
      check(edit('Rows', match, '--preflight').exit !== 0, '1461: unsafe match is refused: ' + match);
    }
    check(edit('Rows', 'Same', '--occurrence', '3', '--preflight').exit !== 0, '1461: out of range');
    const list = w.json(edit('Now', 'Remove this', '--preflight'));
    equal(list.item_before, '- [ ] Remove this\n  - Nested', '1461: preview shows the entire item');
    equal(list.confirmation_required, true, '1461: removal needs confirmation');
    check(edit('Now', 'Remove this', '--plan-id', String(list.plan_id)).exit !== 0, '1461: no confirmation');
    check(edit('Now', 'Remove this', '--user-confirmed', '--plan-id', 'incorrect').exit !== 0, '1461: wrong plan');
    equal(f.rootText(), before, '1461: refused edits wrote nothing');
    equal(edit('Now', 'Remove this', '--user-confirmed', '--plan-id', String(list.plan_id)).exit, 0, '1461: remove one list item');
    const row = w.json(edit('Rows', 'Same', '--occurrence', '2', '--preflight'));
    equal(row.item_before, '| Same two | Second |', '1461: preview shows the selected row');
    equal(edit('Rows', 'Same', '--occurrence', '2', '--user-confirmed', '--plan-id', String(row.plan_id)).exit, 0, '1461: remove one row');
    equal(f.rootText(), before.replace('- [ ] Remove this\n  - Nested\n', '').replace('| Same two | Second |\n', ''), '1461: exact page after removal');
  } finally { await w.dispose(); }
}

async function section1498(): Promise<void> {
  const w = await letterWorkspace('c256-add-before');
  try {
    const f = closeFixture(w, ['- [ ] Item'], []);
    const before = f.rootText();
    const edit = (...args: string[]) => w.cli(0, ['hub', 'edit', 'first', ...args, '--json']);
    const add = ['--mode', 'add-section', '--section', 'New', '--content', 'Inserted.'];
    const first = /^## (.+)$/m.exec(before)![1]!;
    check(edit(...add, '--before', 'Missing', '--preflight').exit !== 0, '1498: missing heading refuses');
    for (const mode of ['new-page', 'close-item', 'append-section']) {
      const ran = edit('--mode', mode, '--before', first, '--preflight');
      check(ran.exit !== 0 && (ran.stdout + ran.stderr).includes('--before is for add-section only'), '1498: --before refuses in ' + mode);
    }
    for (const mode of ['new-page', 'close-item', 'add-section']) {
      const ran = edit('--mode', mode, '--column', 'Name', '--preflight');
      check(ran.exit !== 0 && (ran.stdout + ran.stderr).includes('--column is for replace-cell only'), '1498: --column refuses in ' + mode);
    }
    fs.appendFileSync(f.root, '\n## ' + first + '\n');
    check(edit(...add, '--before', first, '--preflight').exit !== 0, '1498: repeated heading refuses');
    fs.writeFileSync(f.root, before);
    equal(edit(...add, '--before', first).exit, 0, '1498: insert before first section');
    equal(f.rootText(), before.replace('## ' + first + '\n', '## New\n\nInserted.\n\n## ' + first + '\n'), '1498: order and text preserved');
    equal(edit('--mode', 'add-section', '--section', 'End', '--content', 'Appended.').exit, 0, '1498: append without --before');
    check(f.rootText().endsWith('## End\n\nAppended.\n'), '1498: appended at the end');

    const { nextSectionLines } = await import('../../src/hubedit.ts');
    const pending = runPointer('first', 'c1');
    closeFixture(w, ['- [ ] Item'], [pending]);
    const intact = fs.readFileSync(f.root);
    const content = path.join(w.root, 'background.md');
    const insert = (...extra: string[]) =>
      edit('--mode', 'add-section', '--section', 'Background', '--before', 'Next', '--content-path', content, ...extra);
    const tickFence = String.fromCharCode(96).repeat(3);
    for (const [text, cause] of [['~~~text\nexample\n', 'fence'], [tickFence + 'text\nexample\n', 'fence'], ['<!-- note\n', 'comment']]) {
      for (const flags of [['--preflight'], []]) {
        fs.writeFileSync(f.root, intact);
        fs.writeFileSync(content, text!);
        const result = insert(...flags);
        check(result.exit !== 0 && (result.stdout + result.stderr).includes(cause!), '1498: refuses open ' + cause + ' in ' + (flags[0] ?? 'direct apply'));
        check(fs.readFileSync(f.root).equals(intact), '1498: refusal leaves original bytes intact');
      }
    }
    for (const text of ['~~~text\n# example\n~~~\n', '<!-- note\n# example\n-->\n']) {
      fs.writeFileSync(f.root, intact);
      fs.writeFileSync(content, text);
      equal(insert('--preflight').exit, 0, '1498: balanced content previews');
      equal(insert().exit, 0, '1498: balanced content applies');
      const written = f.rootText();
      check(written.indexOf('## Background') < written.indexOf('## Next'), '1498: Background is before Next');
      check(nextSectionLines(written).includes(pending), '1498: Next still exposes its pending pointer');
    }
  } finally { await w.dispose(); }
}

async function section1526(): Promise<void> {
  const w = await letterWorkspace('c256-replace-cell');
  try {
    const f = closeFixture(w, ['- [ ] Item'], []);
    const table = '\n## Rows\n\n| Name | Value | Details |\n| --- | --- | --- |\n| First | Old | a\\|b |\n| Second | Keep | c |\n| Short | d |\n';
    fs.appendFileSync(f.root, table + '\n## Repeated\n\n| Name | Value | Value |\n| --- | --- | --- |\n| Repeated | e | f |\n');
    const before = f.rootText();
    const edit = (section: string, match: string, column: string, content: string, ...extra: string[]) =>
      w.cli(0, ['hub', 'edit', 'first', '--mode', 'replace-cell', '--section', section, '--match-text', match, '--column', column, '--content', content, ...extra, '--json']);
    for (const [section, match, column, content] of [
      ['Rows', 'First', 'Unknown', 'New'], ['Rows', 'Short', 'Value', 'New'],
      ['Repeated', 'Repeated', 'Value', 'New'], ['Rows', ' | ', 'Value', 'New'],
      ['Rows', 'First', 'Value', 'one\ntwo'],
    ]) {
      check(edit(section!, match!, column!, content!, '--preflight').exit !== 0, '1526: invalid cell edit refused: ' + [section, match, column]);
    }
    const preview = w.json(edit('Rows', 'First', 'Value', 'new|value', '--preflight'));
    equal(preview.item_before, '| First | Old | a\\|b |', '1526: before row');
    equal(preview.item_after, '| First | new\\|value | a\\|b |', '1526: after row');
    equal(preview.confirmation_required, true, '1526: changed line requires confirmation');
    check(edit('Rows', 'First', 'Value', 'new|value', '--plan-id', String(preview.plan_id)).exit !== 0, '1526: preflight alone is insufficient');
    equal(f.rootText(), before, '1526: no write without confirmation');
    equal(edit('Rows', 'First', 'Value', 'new|value', '--user-confirmed', '--plan-id', String(preview.plan_id)).exit, 0, '1526: replace one cell');
    equal(f.rootText(), before.replace('| First | Old | a\\|b |', '| First | new\\|value | a\\|b |'), '1526: no adjacent change');
    fs.appendFileSync(f.root, '\n## Backslashes\n\n| Name | Value | Details |\n| --- | --- | --- |\n|Third|Old|Keep|\n|Fourth|  |Keep|\n');
    for (const [name, expected] of [['Third', '|Third|folder\\ |Keep|'], ['Fourth', '|Fourth|  folder\\ |Keep|']]) {
      const plan = w.json(edit('Backslashes', name!, 'Value', 'folder\\', '--preflight'));
      equal(plan.item_after, expected, '1526: trailing backslash leaves the next cell intact in ' + name);
      equal(edit('Backslashes', name!, 'Value', 'folder\\', '--user-confirmed', '--plan-id', String(plan.plan_id)).exit, 0, '1526: apply trailing backslash in ' + name);
      check(f.rootText().includes(expected!), '1526: stored row keeps the next cell in ' + name);
    }
    const file = path.join(w.root, 'one-cell.txt');
    fs.writeFileSync(file, 'From file\n');
    const fromFile = w.json(w.cli(0, ['hub', 'edit', 'first', '--mode', 'replace-cell', '--section', 'Backslashes',
      '--match-text', 'Third', '--column', 'Value', '--content-path', file, '--preflight', '--json']));
    equal(fromFile.item_after, '|Third|From file |Keep|', '1526: one-line file may have a final line break');

    fs.appendFileSync(f.root, '\n## No trailing pipe\n\n| Name | Value |\n| --- | --- |\n| One | Old\n| Two | Keep\n');
    const original = f.rootText();
    const clear = w.json(edit('No trailing pipe', 'One', 'Value', '', '--preflight'));
    equal(edit('No trailing pipe', 'One', 'Value', '', '--user-confirmed', '--plan-id', String(clear.plan_id)).exit, 0, '1526: clear final cell without trailing pipe');
    equal(f.rootText(), original.replace('| One | Old\n', '| One | |\n'), '1526: the empty final cell and other cells are preserved');
    const refill = w.json(edit('No trailing pipe', 'One', 'Value', 'Refilled', '--preflight'));
    equal(edit('No trailing pipe', 'One', 'Value', 'Refilled', '--user-confirmed', '--plan-id', String(refill.plan_id)).exit, 0, '1526: refill previously cleared final cell');
    equal(f.rootText(), original.replace('| One | Old\n', '| One | Refilled|\n'), '1526: refill changes only the selected cell');
  } finally { await w.dispose(); }
}

async function section1528(): Promise<void> {
  const w = await letterWorkspace('c256-routed-title');
  try {
    const file = path.join(w.root, 'forward.md');
    const route = (original: string, ...extra: string[]) =>
      w.cli(1, ['capture', 'letters', '--routes', original, '--for', 'first', '--content-path', file, ...extra, '--json']);
    const original = String(w.capture(0, ['--for', 'second', '--title', 'Original letter']).page);
    fs.writeFileSync(file, '# Follow up\n\nPlease take a look.\n');
    const preview = w.json(route(original, '--preflight'));
    equal(preview.note_title, 'Follow up', '1528: preview uses the supplied heading');
    equal(preview.title_source, 'body H1', '1528: preview names the source');
    const written = w.json(route(original));
    equal(written.note_title, 'Follow up', '1528: apply uses the supplied heading');
    if (typeof written.page !== 'string') return;
    const text = fs.readFileSync(w.file(String(written.page)), 'utf8');
    check(text.includes('Originally from seat') && text.includes('## Original letter') && text.includes('# Original letter'), '1528: provenance and original retained');
    check(fs.readFileSync(w.file(original), 'utf8').includes('review: done'), '1528: original closed');
    const another = String(w.capture(0, ['--for', 'second', '--title', 'Another original']).page);
    equal(w.json(route(another, '--title', 'Explicit title', '--preflight')).note_title, 'Explicit title', '1528: explicit route title wins');
    fs.writeFileSync(file, 'No heading.\n');
    const refused = route(another, '--preflight');
    check(refused.exit !== 0 && (refused.stderr + refused.stdout).includes('Title is required'), '1528: neither title nor heading is refused');
  } finally { await w.dispose(); }
}

async function section1535(): Promise<void> {
  for (const [args, flag] of [[['capture', '--help'], '--body'], [['hub', 'edit', '--help'], '--content']] as const) {
    const help = runCli([...args]);
    const line = help.stdout.split(/\r?\n/).find(line => line.includes('On Windows') && line.includes(flag) && line.includes('final one-line'));
    check(line !== undefined && ['--preflight', '--plan-id', '--json', '--content-path'].every(word => line.includes(word)), '1535: Windows advice for ' + flag);
  }
}

async function section1536(): Promise<void> {
  const w = await letterWorkspace('c256-shelf-book-hint');
  try {
    const open = (...args: string[]) => w.cli(0, ['desk', 'open', 'book', ...args]);
    const reports = open('reports');
    check(reports.exit !== 0 && reports.stderr.includes('deskpost desk open book reports --location shelf'), '1536: missing local Book names its Shelf route');
    equal(open('reports', '--location', 'shelf').exit, 0, '1536: suggested Shelf route succeeds');
    const unknown = open('missing-book');
    check(unknown.exit !== 0 && !unknown.stderr.includes('--location shelf'), '1536: nonexistent Book has no Shelf hint');
  } finally { await w.dispose(); }
}

async function section1537(): Promise<void> {
  const { checkLetterGo } = await import('../../src/lettergo.ts');
  const w = await letterWorkspace('c256-queued-go');
  const prior = process.env.CLAUDE_CONFIG_DIR;
  try {
    process.env.CLAUDE_CONFIG_DIR = w.root;
    const state = path.join(w.ws, '.claude');
    const now = new Date('2026-12-19T12:00:00Z');
    const session = '14000000-0000-4000-8000-000000001537';
    fs.writeFileSync(path.join(state, 'seats', 'first', 'activity.json'), JSON.stringify({
      session_id: session, assistant: 'claude', conversation_recorded_utc: now.toISOString(),
    }));
    const folder = path.join(w.root, 'projects', 'fixture');
    fs.mkdirSync(folder, { recursive: true });
    const file = path.join(folder, session + '.jsonl');
    const queue = { type: 'queue-operation', operation: 'enqueue', timestamp: now.toISOString(), content: 'yes, do it' };
    const user = { type: 'user', origin: { kind: 'human' }, timestamp: now.toISOString(), message: { content: queue.content } };
    fs.writeFileSync(file, [queue, { ...user, message: { content: '<system-reminder>yes, do it</system-reminder>' } },
      { ...user, message: { content: '<pasted_content>yes, do it</pasted_content>' } }].map(row => JSON.stringify(row)).join('\n'));
    let refusal = '';
    try { checkLetterGo(state, 'first', 'launcher', queue.content, now); }
    catch (error) { refusal = (error as Error).message; }
    check(refusal.includes('found no matching typed message'), '1537: enqueue record only is refused');
    for (const phrase of ['this conversation', 'last 24 hours', 'Pasted passages', 'excluded tag']) {
      check(refusal.includes(phrase), '1537: refusal explains ' + phrase);
    }
    fs.appendFileSync(file, '\n' + JSON.stringify(user));
    equal(checkLetterGo(state, 'first', 'launcher', queue.content, now).typed, now.toISOString(), '1537: recorded human message after enqueue is accepted');
  } finally {
    if (prior === undefined) delete process.env.CLAUDE_CONFIG_DIR;
    else process.env.CLAUDE_CONFIG_DIR = prior;
    await w.dispose();
  }
}

async function section1542(): Promise<void> {
  const { answerReaderTool, readerContext } = await import('../../src/reader.ts');
  const w = await letterWorkspace('c256-shelf-letter-route');
  try {
    const letter = w.capture(0, ['--for', 'second', '--title', 'Shelf original']);
    const row = w.json(w.cli(1, ['letters', 'list', '--json'])).letters.find((entry: { page: string }) => entry.page === letter.page);
    const context = readerContext(w.ws, path.join(w.ws, '.claude'), 'second');
    const read = (route: { book: string; page: string; place?: string }) => answerReaderTool(context, 'read_open_book_page', {
      required: name => name === 'slug' ? route.book : route.page,
      optional: name => name === 'place' ? route.place : undefined,
    });
    const route = row.read_route;
    equal(route.place, 'shelf', '1542: list chooses the Shelf');
    check((await read(route)).text.includes('# Shelf original'), '1542: list route gets the letter');
    const other = path.join(w.ws, 'collection', 'books', 'letters', 'wiki');
    fs.mkdirSync(other, { recursive: true });
    fs.writeFileSync(path.join(other, '_book.md'), '# Other Letters\n');
    equal(w.cli(1, ['desk', 'open', 'book', 'letters', '--location', 'collection']).exit, 0, '1542: another letters Book opens');
    let refused = '';
    try { await read({ book: route.book, page: route.page }); }
    catch (error) { refused = (error as Error).message; }
    check(refused.includes('open in two places') && !refused.includes('not in this Book'), '1542: the old route refuses ambiguity: ' + refused);
    try {
      check((await read(route)).text.includes('# Shelf original'), '1542: explicit place resolves the Shelf letter with both Books open');
    } catch (error) { check(false, '1542: listed route with both Books open: ' + (error as Error).message); }
  } finally { await w.dispose(); }
}

async function section1569(): Promise<void> {
  const { buildEnvelope } = await import('../../src/kickoffenvelope.ts');
  const { sentElsewhere } = await import('../../src/needsyou.ts');
  const { meanwhilePrepare } = await import('../../src/meanwhile.ts');
  const w = await letterWorkspace('c256-meanwhile-volume');
  try {
    makeDevHub(w.ws, 'first');
    const hub = path.join(w.ws, 'collection', 'projects', 'first');
    const docs = path.join(hub, 'notes'), kickoffs = path.join(hub, 'kickoffs');
    const outbox = path.join(w.ws, 'internal', 'postbox', 'outbox');
    const office = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const captured = '2026-12-19T02:00:00Z';
    const put = (file: string, body: string) => {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, body);
    };
    for (let n = 0; n < 250; n++) put(path.join(docs, '2026-12-19-note-' + n + '.md'), '# A Hub note\n\nRoutine history.\n');
    for (let n = 1; n <= 23; n++) {
      const id = 'w' + n, body = '# Kickoff ' + id + '\n\nROWS:\n';
      const delivery = 'fixture-20261219t000000z-' + String(n).padStart(8, '0');
      put(path.join(kickoffs, id + '.md'), body);
      put(path.join(outbox, delivery + '.json'), JSON.stringify({
        schema: 1, delivery_id: delivery, created_utc: '2026-12-19T00:00:00Z', sent_utc: '2026-12-19T01:00:00Z',
        state: 'sent', book: 'letters', for_seat: 'builder', recipient_library_id: office, recipient_library_card: 'workshop',
        title: 'Kickoff: ' + id, metadata: { from_seat: 'first' }, body: buildEnvelope(id, body).text,
      }));
    }
    equal(sentElsewhere(w.ws, ['first']).sends.length, 23, '1569: all fixture sends are recognized');
    for (let n = 1; n <= 23; n++) {
      put(w.file('notes/handback-' + n), '---\ncaptured: ' + captured + '\nreview: pending\nfrom_seat: builder\nfor_seat: first\nfrom_library_id: ' + office + '\n---\n\n# w' + n + ' handback: pushed\n');
    }
    const args = ['meanwhile', 'prepare', '--seat', 'first', '--json'];
    const times = [];
    for (let run = 0; run < 3; run++) {
      const start = performance.now();
      const result = w.cli(0, args);
      times.push(Math.round(performance.now() - start));
      const data = w.json(result);
      check(!data.runs?.some((row: { sent_only: boolean }) => row.sent_only), '1569: finished sends do not appear as active work');
    }
    const observed = await countedRun(w.ws, 'first', () => meanwhilePrepare(w.ws, 'first'));
    const buckets = Object.fromEntries(['internal/postbox/outbox/', 'shelf/letters/', 'collection/projects/first/notes/', 'collection/projects/first/kickoffs/']
      .map(prefix => [prefix, observed.reads.filter(file => file.startsWith(prefix)).length]));
    process.stdout.write('1569 timing milliseconds ' + JSON.stringify(times) + ', reads by path ' + JSON.stringify(buckets) + ', total reads ' + observed.reads.length + ', Git calls ' + observed.git + '\n');
  } finally { await w.dispose(); }
}

async function section1499(): Promise<void> {
  const { spawnSync } = await import('node:child_process');
  const { childEnv } = await import('../gate-env.ts');
  const lib = await letterWorkspace('kickoff-subjects');
  try {
    const file = path.join(lib.root, 'kickoff.md');
    fs.writeFileSync(file, [
      '# Kickoff', 'Branch `int/x9`.', 'TRAIN: fixture', 'WHY NOW: retire the subject lint',
      '- **Second read:** library-auditor reviews the checker.',
      'OWNS PATHS:', '- `kernel/src/kickoffcheck.ts`', 'STAY OUT OF: everything else',
      'ROWS:', '1. Change the checker.', '   Done when: the checks pass.',
      'COMMANDS:', '- `git commit -m "A free-form subject"`', 'CHARTER: fixture', 'CLOSE:', '**Stop.**',
    ].join('\n'));
    for (const script of ['kernel/src/cli.ts', 'tools/kickoff-check.mts']) {
      const args = script.startsWith('kernel') ? ['kickoff', 'check', file, '--workspace', lib.ws] : [file];
      const ran = spawnSync(process.execPath, [path.join(PROGRAM_ROOT, script), ...args], {
        cwd: lib.root, encoding: 'utf8', timeout: 60000, env: { ...childEnv(),
          HOME: lib.root, USERPROFILE: lib.root, APPDATA: lib.root, LOCALAPPDATA: lib.root, DESKPOST_GATE_DIR: lib.root },
      });
      equal(ran.status, 0, `1499: ${script} accepts a free-form example subject: ${ran.stdout}${ran.stderr}`);
    }
  } finally { await lib.dispose(); }
}

async function section1481(): Promise<void> {
  // THE DESK'S OTHER-SEAT FIELDS, ITS USAGE AND A SHARED OPEN OF AN UNKNOWN SLUG (kickoffs/s236 rows 11, 13 and 16).
  const w = await letterWorkspace('s236-desk-fields');
  try {
    // Row 13: the overview is JSON, said once, with no optional format switch; --json still works.
    const help = w.cli(0, ['desk', '--help']);
    equal(help.exit, 0, '1481: desk help runs');
    check(help.stdout.includes('always as JSON') && !/library desk [^\n]*\[--json\]/.test(help.stdout), '1481: desk help names JSON and no --json switch: ' + help.stdout);
    const asJson = w.cli(0, ['desk', '--seat', 'first', '--json']);
    equal(asJson.exit, 0, '1481: desk --json still runs: ' + asJson.stderr);
    check(typeof JSON.parse(asJson.stdout) === 'object', '1481: desk --json prints JSON');

    // Row 16: a games seat sees no Deskpost front car, and every seat's pending count matches seat cards.
    equal(w.cli(0, ['hub', 'new', 'third', '--title', 'third', '--json']).exit, 0, '1481: third Hub');
    const third = w.cli(0, ['seat', 'start', 'third', '--project', 'third', '--no-launch']);
    equal(third.exit, 0, '1481: a free third seat: ' + third.stderr);
    const registryFile = path.join(w.ws, '.claude', 'seats', '_registry.json');
    const registry = JSON.parse(fs.readFileSync(registryFile, 'utf8').replace(/^﻿/, '')) as { seats: Record<string, unknown>[] };
    for (const row of registry.seats) {
      if (row['seat'] === 'first') Object.assign(row, { department: 'deskpost', role: 'orchestrator' });
      if (row['seat'] === 'third') Object.assign(row, { department: 'games', role: 'performer' });
    }
    fs.writeFileSync(registryFile, JSON.stringify(registry, null, 2));
    const train = w.cli(0, ['train', 'car', 'car:front', '--opened']);
    equal(train.exit, 0, '1481: the first seat opens a car: ' + train.stderr);
    w.capture(1, ['--for', 'first', '--title', 'For first']);
    w.capture(0, ['--for', 'third', '--title', 'For third']);
    const desk = (seat: string) => w.json(w.cli(0, ['desk', '--seat', seat, '--json']));
    const cards = w.json(w.cli(0, ['seat', 'cards', '--all', '--json']));
    const pendingOf = (seat: string): unknown => {
      let found: unknown;
      const walk = (value: unknown): void => {
        if (found !== undefined || value === null || typeof value !== 'object') return;
        if (!Array.isArray(value) && (value as Record<string, unknown>)['seat'] === seat && 'pending_letters' in value) { found = (value as Record<string, unknown>)['pending_letters']; return; }
        for (const child of Object.values(value)) walk(child);
      };
      walk(cards);
      return found;
    };
    const firstDesk = desk('first');
    const thirdDesk = desk('third');
    equal(firstDesk['train']?.['front_car']?.['place'], 'car:front', '1481: the train keeper\'s department sees its front car');
    check(thirdDesk['train'] == null, '1481: a games seat sees no Deskpost train: ' + JSON.stringify(thirdDesk['train']));
    equal(pendingOf('first'), 1, '1481: seat cards counts the held seat\'s letter');
    equal(pendingOf('third'), 1, '1481: seat cards counts the free seat\'s letter');
    equal(firstDesk['this_seat']?.['pending_letters'], pendingOf('first'), '1481: a held seat\'s Desk gives the seat cards count');
    equal(thirdDesk['this_seat']?.['pending_letters'], pendingOf('third'), '1481: a free seat\'s Desk gives the seat cards count');
    check(!JSON.stringify(thirdDesk).includes('For third'), '1481: no letter title on the free seat\'s Desk');

    // Row 11: with a readable shared storage, a slug its Book Catalog does not list is refused and the Desk is unchanged.
    const share = path.join(w.root, 'share');
    for (const catalog of ['books', 'projects']) fs.mkdirSync(path.join(share, catalog), { recursive: true });
    fs.writeFileSync(path.join(share, 'books', 'README.md'), '# Books\n\n## Open a Book\n\n- [[books/known/wiki/_book|Known]] - a listed Book.\n');
    fs.writeFileSync(path.join(share, 'projects', 'README.md'), '# Projects\n');
    const markerFile = path.join(w.ws, '.library', 'workspace.json');
    const marker = JSON.parse(fs.readFileSync(markerFile, 'utf8').replace(/^﻿/, '')) as Record<string, unknown>;
    marker['connections'] = { basic_memory: { url: 'http://127.0.0.1:9/mcp', collection_id: '22222222-2222-4222-8222-222222222222', collection_name: 'fixture', storage: share } };
    fs.writeFileSync(markerFile, JSON.stringify(marker, null, 2));
    const { deskFilePath } = await import('../../src/seatdesk.ts');
    const deskBooks = deskFilePath(path.join(w.ws, '.claude'), 'first', 'books');
    const deskBytes = () => fs.existsSync(deskBooks) ? fs.readFileSync(deskBooks, 'utf8') : '';
    const before = deskBytes();
    const shelfNamed = w.cli(0, ['desk', 'open', 'book', 'letters', '--location', 'shared', '--seat', 'first']);
    check(shelfNamed.exit !== 0 && (shelfNamed.stdout + shelfNamed.stderr).includes('deskpost desk open book letters --location shelf'),
      '1481: an unlisted shared slug names the Shelf Book of that slug: ' + shelfNamed.stdout + shelfNamed.stderr);
    const nowhere = w.cli(0, ['desk', 'open', 'book', 'nowhere', '--location', 'shared', '--seat', 'first']);
    check(nowhere.exit !== 0 && (nowhere.stdout + nowhere.stderr).includes("lists no Book 'nowhere'") && !(nowhere.stdout + nowhere.stderr).includes('--location shelf'),
      '1481: an unlisted slug with no Shelf Book is refused without a Shelf route: ' + nowhere.stderr);
    equal(deskBytes(), before, '1481: the refused opens leave the Desk byte-identical');
    const known = w.cli(0, ['desk', 'open', 'book', 'known', '--location', 'shared', '--seat', 'first']);
    equal(known.exit, 0, '1481: a listed shared slug still opens: ' + known.stderr);
  } finally { await w.dispose(); }
}

async function section1500(): Promise<void> {
  const w = await letterWorkspace('s213-queue-cap');
  try {
    const add = (slug: string, who: number, line: string) => w.cli(who, ['hub', 'edit', slug, '--mode', 'append-section', '--section', 'Next',
      '--content', line, '--json']);
    makeDevHub(w.ws, 'first');
    for (const id of ['s1', 's2', 's3']) equal(add('first', 0, runPointer('first', id)).exit, 0, `1500: dev Hub accepts pending pointer ${id}`);
    const fourth = add('first', 0, runPointer('first', 's4'));
    check(fourth.exit !== 0, '1500: dev Hub refuses a fourth pending pointer');
    check(/at most three pending Run pointers/.test(fourth.stdout + fourth.stderr), '1500: the refusal names the cap of three: ' + fourth.stderr);
    equal(add('second', 1, runPointer('second', 'c1')).exit, 0, '1500: a Hub without ## Repo accepts its first pointer');
    const second = add('second', 1, runPointer('second', 'c2'));
    check(second.exit !== 0, '1500: a Hub without ## Repo still refuses a second pending pointer');
    check((second.stdout + second.stderr).includes('## Next holds one pending Run pointer, and this edit would leave 2: '),
      '1500: a Hub without ## Repo keeps the message word for word: ' + second.stderr);
  } finally { await w.dispose(); }
}

async function section1501(): Promise<void> {
  const w = await letterWorkspace('s213-queue-revise');
  try {
    const edit = (args: string[]) => w.cli(0, ['hub', 'edit', 'first', '--section', 'Next', ...args, '--json']);
    const pointers = () => fs.readFileSync(path.join(w.ws, 'collection', 'projects', 'first', '_project.md'), 'utf8')
      .split(/\r?\n/).filter(line => /^- \[ \] Run /.test(line)).map(line => /Run ([^:]+):/.exec(line)![1]);
    makeDevHub(w.ws, 'first');
    for (const id of ['s1', 's2', 's3']) w.json(edit(['--mode', 'append-section', '--content', runPointer('first', id)]));
    const revise = (from: string, to: string) => {
      const args = ['--mode', 'replace-item', '--match-text', `Run ${from}:`, '--content', `Run ${to}: [[projects/first/kickoffs/${to}]]`];
      const plan = w.json(edit([...args, '--preflight']));
      equal(w.json(edit([...args, '--user-confirmed', '--plan-id', String(plan.plan_id)])).written, true, `1501: revise ${from} to ${to}`);
    };
    revise('s1', 's1-r2');
    same(pointers(), ['s1-r2', 's2', 's3'], '1501: revising the first keeps its place');
    revise('s2', 's2-r2');
    same(pointers(), ['s1-r2', 's2-r2', 's3'], '1501: revising the middle keeps its place');
    w.json(edit(['--mode', 'check-item', '--match-text', 'Run s1-r2:']));
    const sameId = edit(['--mode', 'append-section', '--content', runPointer('first', 's3', ' (again)')]);
    check(sameId.exit !== 0 && /second pending Run pointer for s3/.test(sameId.stdout + sameId.stderr),
      '1501: a second pending pointer for one unit id is refused: ' + sameId.stderr);
    const samePage = edit(['--mode', 'append-section', '--content', '- [ ] Run other: [[projects/first/kickoffs/s3]]']);
    check(samePage.exit !== 0 && /second pending Run pointer for s3/.test(samePage.stdout + samePage.stderr),
      '1501: a second pending pointer to one kickoffs page is refused: ' + samePage.stderr);
    same(pointers(), ['s2-r2', 's3'], '1501: nothing was written by the refusals');
  } finally { await w.dispose(); }
}

/** A complete Kickoff page's text, as section 448 writes one (hub edit checks every kickoffs/ page it writes). */
function kickoffText(id: string, header = ''): string {
  return `# ${id} kickoff\n\n${header}Row 1.\n\nTRAIN: filled\nWHY NOW: filled\nSIZE: filled\nOWNS: filled\nOWNS PATHS:\n- \`a.ts\`\nSTAY OUT OF: filled\nWHERE THINGS STAND: filled\nMERGE: filled\nROWS:\n1. **A row**: change a.\n   Done when: section 1 passes.\nCOMMANDS: filled\nCHARTER: filled\nNOT CHARTERED: filled\nRULES: filled\nSTANDING ANSWERS: filled\nOPEN: filled\nCLOSE:\n- **Stop.**\n`;
}

/** A Kickoff letter from seat `second` to seat `first`, filed as the Postbox files one: a letter whose body is the envelope. */
async function fileKickoffLetter(w: Awaited<ReturnType<typeof letterWorkspace>>, id: string, text: string): Promise<{ letter: string; sha256: string }> {
  const { buildEnvelope } = await import('../../src/kickoffenvelope.ts');
  const envelope = buildEnvelope(id, text);
  const page = String(w.capture(1, ['--for', 'first', '--title', `Kickoff ${id}`])['page']);
  const file = w.file(page);
  const front = /^---\r?\n[\s\S]*?\r?\n---\r?\n/.exec(fs.readFileSync(file, 'utf8'))![0];
  fs.writeFileSync(file, `${front}\n${envelope.text}`);
  return { letter: page, sha256: envelope.sha256 };
}

async function section1502(): Promise<void> {
  const w = await letterWorkspace('s213-receive-queue');
  try {
    makeDevHub(w.ws, 'first');
    const hub = path.join(w.ws, 'collection', 'projects', 'first', '_project.md');
    const runLines = () => fs.readFileSync(hub, 'utf8').split(/\r?\n/).filter(line => /^- \[ \] Run /.test(line));
    const receive = (letter: string) => w.cli(0, ['kickoff', 'receive', letter, '--json']);
    const sent: { id: string; sha256: string; revision: string }[] = [];
    for (const [id, header, revision] of [['k1', '', 'r1'], ['k2-r2', '', 'r2'], ['k3', 'Revision: **r4** (a fixture).\n', 'r4']] as const) {
      const { letter, sha256 } = await fileKickoffLetter(w, id, kickoffText(id, header));
      const ran = receive(letter);
      equal(ran.exit, 0, `1502: receiving ${id} succeeds: ${ran.stderr.slice(0, 400)}`);
      sent.push({ id, sha256, revision });
    }
    same(runLines(), sent.map(({ id, sha256, revision }) => `- [ ] Run ${id}: [[projects/first/kickoffs/${id}]] (${revision}, sha256 \`${sha256}\`, from this Library)`),
      '1502: each received pointer is appended in order with its revision and the page sha256');
    const fourth = await fileKickoffLetter(w, 'k4', kickoffText('k4'));
    const refused = receive(fourth.letter);
    check(refused.exit !== 0 && /at most three pending Run pointers/.test(refused.stderr), '1502: a fourth receive is refused naming the cap: ' + refused.stderr.slice(0, 400));
    check(!fs.existsSync(path.join(w.ws, 'collection', 'projects', 'first', 'kickoffs', 'k4.md')), '1502: the refused receive wrote no page');
    equal(runLines().length, 3, '1502: the refused receive added no pointer');
  } finally { await w.dispose(); }
}

async function section1503(): Promise<void> {
  const { readNeedsYou } = await import('../../src/needsyou.ts');
  const w = await letterWorkspace('s213-needs-you-queue');
  try {
    const add = (line: string) => w.json(w.cli(0, ['hub', 'edit', 'first', '--mode', 'append-section', '--section', 'Next', '--content', line, '--json']));
    const kickoffs = () => readNeedsYou(w.ws).sections.find(section => section.key === 'kickoffs')!.items
      .filter(item => item.seat === 'first').map(item => item.text);
    makeDevHub(w.ws, 'first');
    add(runPointer('first', 's1'));
    same(kickoffs(), ['first: s1, waiting for you to start the seat and say yes.'], '1503: one pointer is one line, as before');
    add(runPointer('first', 's2'));
    add(runPointer('first', 's3'));
    same(kickoffs(), ['first: s1, waiting for you to start the seat and say yes.', 'first: 2 more queued'],
      '1503: the first pointer waits to start and the rest are counted');
    w.json(w.cli(0, ['hub', 'edit', 'first', '--mode', 'check-item', '--section', 'Next', '--match-text', 'Run s1:', '--json']));
    same(kickoffs(), ['first: s2, waiting for you to start the seat and say yes.', 'first: 1 more queued'],
      '1503: after the first is ticked, the second is the one to start');
  } finally { await w.dispose(); }
}

async function section1504(): Promise<void> {
  const { pendingKickoffIds } = await import('../../src/kickoff.ts');
  const { notebookLinks } = await import('../../src/notebooklinks.ts');
  const w = await letterWorkspace('s213-queue-live');
  try {
    makeDevHub(w.ws, 'first');
    const add = (line: string) => w.json(w.cli(0, ['hub', 'edit', 'first', '--mode', 'append-section', '--section', 'Next', '--content', line, '--json']));
    add('- [x] Run s0: [[projects/first/kickoffs/s0]] (done)');
    for (const id of ['s1', 's2', 's3']) add(runPointer('first', id));
    const kickoffs = path.join(w.ws, 'collection', 'projects', 'first', 'kickoffs');
    fs.mkdirSync(kickoffs, { recursive: true });
    for (const id of ['s0', 's1', 's2', 's3']) fs.writeFileSync(path.join(kickoffs, `${id}.md`), `# ${id}\n\nEvidence goes to notebook/first/${id}/run.md.\n`);
    same([...pendingKickoffIds(w.ws, 'first')].sort(), ['s1', 's2', 's3'], '1504: pendingKickoffIds returns every queued id');
    const live = notebookLinks(w.ws).filter(link => link.page.includes('/kickoffs/')).map(link => path.basename(link.page, '.md')).sort();
    same(live, ['s1', 's2', 's3'], '1504: notebookLinks reads every queued Kickoff as live and the ticked one as history');
  } finally { await w.dispose(); }
}

async function section1505(): Promise<void> {
  const w = await letterWorkspace('s213-open-first');
  try {
    makeDevHub(w.ws, 'first');
    for (const id of ['s1', 's2']) w.json(w.cli(0, ['hub', 'edit', 'first', '--mode', 'append-section', '--section', 'Next', '--content', runPointer('first', id), '--json']));
    const open = (who: number, id: string, json = false) => w.cli(who, ['kickoff', 'check', '--open', id, ...(json ? ['--json'] : [])]);
    const first = open(0, 's1');
    check(first.exit === 0 && first.stdout.includes('Run s1') && first.stdout.includes('first pending'), '1505: the first pending pointer passes: ' + first.stdout + first.stderr);
    const firstJson = open(0, 's1', true);
    equal(firstJson.exit, 0, '1505: --json passes the first too');
    try { same(JSON.parse(firstJson.stdout).first, 's1', '1505: --json names the first'); } catch { check(false, '1505: --json is JSON: ' + firstJson.stdout); }
    const second = open(0, 's2');
    check(second.exit === 1 && (second.stdout + second.stderr).includes('the first is Run s1'), '1505: the second is refused naming the first: ' + second.stdout + second.stderr);
    const missing = open(0, 's9');
    check(missing.exit === 1 && (missing.stdout + missing.stderr).includes('the first is Run s1'), '1505: an id not queued is refused naming the first');
    const none = open(1, 's1');
    check(none.exit === 1 && (none.stdout + none.stderr).includes('projects/second has no pending Run pointer'), '1505: no pointer is refused naming the Hub: ' + none.stdout + none.stderr);
    const both = w.cli(0, ['kickoff', 'check', 'some-file.md', '--open', 's1']);
    check(both.exit === 2, '1505: a file and --open together are a usage error');
    const usage = runCli(['kickoff', '--help']);
    check(usage.stdout.includes('kickoff check --open <id> [--json]'), '1505: the usage names --open');
  } finally { await w.dispose(); }
}

async function section1506(): Promise<void> {
  const w = await letterWorkspace('w73-kickoff-next');
  try {
    const help = w.cli(0, ['kickoff', 'next', '--help']);
    equal(help.exit, 0, '1506: help succeeds');
    check(help.stdout.includes('always answers stop') && !/--context|--compacted/.test(help.stdout), '1506: help describes the stop command');
    for (const args of [[], ['--context', 'unknown', '--compacted', '--json']]) {
      const ran = w.cli(0, ['kickoff', 'next', ...args]);
      equal(ran.exit, 0, '1506: next succeeds with default or legacy arguments');
      same(w.json(ran), { decision: 'stop', reason: 'Each Kickoff ends at its handback; Eric starts the next with Run <id>.' }, '1506: each next invocation stops');
    }
    const refused = w.cli(0, ['kickoff', 'next', '--no-such-flag', '--json']);
    equal(refused.exit, 1, '1506: next refuses an undeclared flag');
    same(JSON.parse(refused.stdout), {
      status: 'refused', refusal: refused.stderr.trimEnd(), verb: 'kickoff', action: 'next',
    }, '1506: next prints the refusal object');
  } finally { await w.dispose(); }
}

async function section1507(): Promise<void> {
  const kc = await import('../../src/kickoffcheck.ts');
  const body = kc.KNOWN_SECTIONS.map(name => name === 'ROWS' ? 'ROWS:\n1. Change.\n   Done when: checked.' : name === 'CLOSE' ? 'CLOSE: **Stop.**'
    : name === 'OWNS PATHS' ? 'OWNS PATHS:\n- `kernel/a.ts`' : name + ': filled').join('\n');
  const page = (chain: string | null) => `# x1 kickoff: a fixture\n\nx1, AT seat. author_seat: lead.\nRevision: **r1**.\n${chain === null ? '' : chain + '\n'}\n${body}\n`;
  const problems = (chain: string | null) => kc.kickoffVerdict(page(chain), { adrFiles: [] }).problems;
  same(problems('CHAIN: yes'), problems(null), '1507: a legacy header has no effect on the checker');
  same(problems('CHAIN: no'), [], '1507: an old CHAIN line is harmless');
}

/** How a Kickoff starts, as the builder's guide states it once (kickoffs/s240 row 1). */
const LOOP_DOC_START = "Eric starts each Kickoff with `Run <id>`; the builder runs `deskpost kickoff check --open <id>` for queue order, then compares the page's hash with the Run pointer's sha256 (step 2) before it records Eric's standing yes.";

/** What the loop docs must say about the queue and how a Kickoff starts (kickoffs/s213 rows 10 and 24, s240 row 4), as problem lines. */
function loopDocProblems(docs: { session: string; orchestrator: string; hubDesign?: string }): string[] {
  const problems: string[] = [];
  const need = (doc: string, text: string, what: string) => { if (!doc.replace(/\s+/g, ' ').includes(text)) problems.push(`${what} does not say: ${text}`); };
  const s = docs.session;
  need(s, LOOP_DOC_START, 'dev-session-loop.md');
  need(s, 'deskpost kickoff check --open <id>', 'dev-session-loop.md');
  need(docs.orchestrator, 'A builder Hub queues up to three Kickoffs', 'dev-loop-orchestrator.md');
  need(docs.orchestrator, 'replaces the old pointer where it stands', 'dev-loop-orchestrator.md');
  if (docs.hubDesign !== undefined) {
    for (const text of ['`hub edit --mode close-item`', '`deskpost hub status <slug>`', 'queue of up to three', 'refuses an added or replaced top-level item']) {
      need(docs.hubDesign, text, 'project-hub-design.md');
    }
  }
  return problems;
}

async function section1508(): Promise<void> {
  const read = (name: string) => fs.readFileSync(path.join(PROGRAM_ROOT, 'docs', name), 'utf8');
  const docs = { session: read('dev-session-loop.md'), orchestrator: read('dev-loop-orchestrator.md'), hubDesign: read('project-hub-design.md') };
  same(loopDocProblems(docs), [], '1508: the loop docs state the queue and how a Kickoff starts');
  const noCheck = { ...docs, hubDesign: docs.hubDesign.replace(/`deskpost hub status <slug>`/g, 'hub status') };
  check(loopDocProblems(noCheck).some(line => line.startsWith('project-hub-design.md')), '1508: a design page without the hub status sentence fails the check');
  const flat = (doc: string) => doc.replace(/\s+/g, ' ');
  const noStart = { ...docs, session: flat(docs.session).replace(LOOP_DOC_START, '') };
  check(flat(docs.session).includes(LOOP_DOC_START) && noStart.session !== flat(docs.session), '1508: the start-sentence mutation removed nothing');
  check(loopDocProblems(noStart).includes(`dev-session-loop.md does not say: ${LOOP_DOC_START}`), '1508: a builder guide without the start sentence fails the check by name');
  const queue = 'A builder Hub queues up to three Kickoffs';
  const noQueue = { ...docs, orchestrator: docs.orchestrator.replace(queue, 'A builder Hub holds Kickoffs') };
  check(noQueue.orchestrator !== docs.orchestrator, '1508: the queue-sentence mutation removed nothing');
  check(loopDocProblems(noQueue).includes(`dev-loop-orchestrator.md does not say: ${queue}`), '1508: an orchestrator page without the queue sentence fails the check by name');
}

/** A fixture Hub for close-item (kickoffs/s213 rows 12 to 16): the root's Now and Next set by hand, and its readers. */
function closeFixture(w: Awaited<ReturnType<typeof letterWorkspace>>, now: string[], next: string[]) {
  const hubDir = path.join(w.ws, 'collection', 'projects', 'first');
  const root = path.join(hubDir, '_project.md');
  const text = fs.readFileSync(root, 'utf8').replace(/\r\n/g, '\n');
  const nowAt = text.indexOf('\n## Now\n'), nextAt = text.indexOf('\n## Next\n');
  const afterNext = text.indexOf('\n## ', nextAt + 1);
  fs.writeFileSync(root, text.slice(0, nowAt) + `\n## Now\n\n${now.join('\n')}\n` + `\n## Next\n\n${next.join('\n')}\n` + (afterNext < 0 ? '' : text.slice(afterNext)));
  const close = (match: string, extra: string[] = [], env: Record<string, string> = {}) => runCloseWithEnv(w, match, extra, env);
  const history = () => {
    const notes = path.join(hubDir, 'notes');
    return fs.existsSync(notes) ? fs.readdirSync(notes).filter(name => /-history-tidy-\d+\.md$/.test(name)).sort() : [];
  };
  const read = (file: string) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  return { hubDir, root, close, history, read, rootText: () => read(root), notesText: (name: string) => read(path.join(hubDir, 'notes', name)) };
}

/** close-item through the CLI, with an environment for the test-only fault seam. */
function runCloseWithEnv(w: Awaited<ReturnType<typeof letterWorkspace>>, match: string, extra: string[], env: Record<string, string>) {
  const saved = Object.fromEntries(Object.keys(env).map(key => [key, process.env[key]]));
  Object.assign(process.env, env);
  try { return w.cli(0, ['hub', 'edit', 'first', '--mode', 'close-item', '--match-text', match, ...extra, '--json']); }
  finally { for (const [key, value] of Object.entries(saved)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; } }
}

async function section1510(): Promise<void> {
  const w = await letterWorkspace('s213-close-item');
  try {
    const f = closeFixture(w, [
      '- [ ] A wrapped item that runs on',
      '  to a second line.',
      '- [ ] A parent item',
      '  - [ ] its sub-item',
      '- [x] An item already ticked',
      '- [ ] Same words one',
      '- [ ] Same words two',
    ], ['- [ ] Run s9: [[projects/first/kickoffs/s9]] (r1)', '- [ ] Something else']);
    const ok = (match: string) => { const ran = f.close(match); equal(ran.exit, 0, `1510: close '${match}': ${ran.stderr.slice(0, 300)}`); return ran; };
    const preview = f.close('runs on', ['--preflight']);
    check(preview.exit === 0 && JSON.parse(preview.stdout).proof === 'passed', '1510: --preflight shows the plan with its proof: ' + preview.stdout.slice(0, 200));
    check(f.rootText().includes('runs on'), '1510: --preflight writes nothing');
    ok('runs on');
    const page = f.history()[0]!;
    check(f.notesText(page).includes('- [x] A wrapped item that runs on\n  to a second line.'), '1510: the wrapped item moved whole, ticked');
    check(!f.rootText().includes('A wrapped item'), '1510: the wrapped item left the root');
    ok('A parent item');
    check(f.notesText(page).includes('- [x] A parent item\n  - [ ] its sub-item'), '1510: the item with its sub-item moved whole, only its first box ticked');
    ok('already ticked');
    check(f.notesText(page).includes('- [x] An item already ticked'), '1510: an already ticked item moved unchanged');
    ok('Run s9:');
    check(f.notesText(page).includes('## From ## Next\n\n- [x] Run s9: [[projects/first/kickoffs/s9]] (r1)'), '1510: a Run pointer moved under From ## Next, ticked');
    check(!f.rootText().includes('Run s9:'), '1510: the Run pointer left the root');
    const before = f.rootText(), notesBefore = f.notesText(page);
    const none = f.close('no such words');
    check(none.exit !== 0 && (none.stdout + none.stderr).includes("contains 'no such words'"), '1510: no match is refused: ' + none.stderr);
    const several = f.close('Same words');
    check(several.exit !== 0 && (several.stdout + several.stderr).includes('matches 2 items'), '1510: several matches are refused, naming them: ' + several.stderr);
    check(f.rootText() === before && f.notesText(page) === notesBefore, '1510: the refusals wrote nothing');
    const other = f.close('Something else', ['--section', 'Decisions']);
    check(other.exit !== 0 && (other.stdout + other.stderr).includes('## Now and ## Next only'), '1510: a section other than Now or Next is refused');
  } finally { await w.dispose(); }
}

async function section1511(): Promise<void> {
  const w = await letterWorkspace('s213-close-history');
  try {
    const { localDate } = await import('../../src/localdate.ts');
    const f = closeFixture(w, ['- [ ] First to close', '- [ ] Second to close'], []);
    equal(f.history().length, 0, '1511: the fixture Hub has no history page');
    equal(f.close('First to close').exit, 0, '1511: the first close succeeds');
    const made = `${localDate()}-hub-history-tidy-1.md`;
    same(f.history(), [made], '1511: a Hub with none gets notes/<date>-hub-history-tidy-1');
    const text = f.notesText(made);
    check(text.startsWith('# first: tidy 1\n\n') || /^# .+: tidy 1\n\n/.test(text), '1511: the new page is titled as hub tidy titles one: ' + text.slice(0, 80));
    check(text.includes('\n## From ## Now\n\n- [x] First to close\n'), '1511: the block is under ## From ## Now');
    // A Hub with two history pages: the close appends to the highest, and makes no third.
    const notes = path.join(f.hubDir, 'notes');
    fs.rmSync(path.join(notes, made));
    fs.writeFileSync(path.join(notes, '2026-11-01-hub-history-tidy-1.md'), '# first: tidy 1\n\nOld.\n');
    const second = '# first: tidy 2\n\nMoved from `_project` on 2026-11-02 by `deskpost hub tidy`, word for word.\n\nPrevious history page: [[projects/first/notes/2026-11-01-hub-history-tidy-1]]\n\n## From ## Now\n\n- [x] Tidied before\n';
    fs.writeFileSync(path.join(notes, '2026-11-02-hub-history-tidy-2.md'), second);
    equal(f.close('Second to close').exit, 0, '1511: the close on a Hub with two pages succeeds');
    same(f.history(), ['2026-11-01-hub-history-tidy-1.md', '2026-11-02-hub-history-tidy-2.md'], '1511: no new page is made');
    equal(f.notesText('2026-11-01-hub-history-tidy-1.md'), '# first: tidy 1\n\nOld.\n', '1511: the older page is untouched');
    // The root's pointer still named the first close's page (removed above), so this close retargets it and says so.
    equal(f.notesText('2026-11-02-hub-history-tidy-2.md'), second + `\n## From ## Now (2)\n\nReplaced pointer: Closed items: [[projects/first/notes/${made.slice(0, -3)}]]\n\n- [x] Second to close\n`,
      '1511: the newest page gains the block under a ## From ## Now heading of its own');
  } finally { await w.dispose(); }
}

async function section1512(): Promise<void> {
  const w = await letterWorkspace('s213-close-proof');
  try {
    const f = closeFixture(w, ['- [ ] Opens the history page', '- [ ] The item the faults try to close'], []);
    equal(f.close('Opens the history page').exit, 0, '1512: a first close makes the history page (c) needs');
    const page = f.history()[0]!;
    for (const part of ['a', 'b', 'c']) {
      const root = f.rootText(), notes = f.notesText(page);
      for (const extra of [['--preflight'], []]) {
        const ran = f.close('The item the faults try to close', extra, { LIBRARY_CLOSE_ITEM_FAULT: part });
        check(ran.exit !== 0 && (ran.stdout + ran.stderr).includes(`(${part})`), `1512: corrupting (${part}) is refused naming it${extra.length ? ' at --preflight' : ''}: ${ran.stderr.slice(0, 300)}`);
      }
      check(f.rootText() === root && f.notesText(page) === notes && f.history().length === 1, `1512: corrupting (${part}) wrote nothing`);
    }
    equal(f.close('The item the faults try to close').exit, 0, '1512: without a fault the same close succeeds');
  } finally { await w.dispose(); }
}

async function section1513(): Promise<void> {
  const w = await letterWorkspace('s213-close-pointer');
  try {
    const { localDate } = await import('../../src/localdate.ts');
    const tidied = 'Tidied 2026-11-01 from ## Now: 1 item moved word for word to [[projects/first/notes/2026-11-01-hub-history-tidy-9]] (tidy 9); that page links the one before it.';
    const f = closeFixture(w, [tidied, '', '- [ ] Alpha', '- [ ] Beta', '- [ ] Gamma'], ['- [ ] Only next item']);
    const first = `${localDate()}-hub-history-tidy-1`;
    const pointer = (name: string) => `Closed items: [[projects/first/notes/${name}]]`;
    const nowOf = () => /\n## Now\n([\s\S]*?)\n## Next\n/.exec(f.rootText())![1]!;
    // insert: before the section's first top-level item, with a blank line after it.
    equal(JSON.parse(f.close('Alpha').stdout).pointer_change, 'insert', '1513: the first close inserts the pointer');
    check(nowOf().includes(`${pointer(first)}\n\n- [ ] Beta`), '1513: the pointer stands before the first remaining item: ' + nowOf());
    // none: the pointer already names the page.
    const before = nowOf();
    equal(JSON.parse(f.close('Beta').stdout).pointer_change, 'none', '1513: a close with the pointer current changes no pointer');
    equal(nowOf(), before.replace('- [ ] Beta\n', ''), '1513: only the item left the section');
    // retarget: a newer page made by hub tidy (here by hand), so this close writes there and moves the pointer.
    const newer = '2026-11-18-hub-history-tidy-2';
    fs.writeFileSync(path.join(f.hubDir, 'notes', `${newer}.md`), '# first: tidy 2\n\nMoved by hub tidy.\n');
    equal(JSON.parse(f.close('Gamma').stdout).pointer_change, 'retarget', '1513: a newer page retargets the pointer');
    check(nowOf().includes(pointer(newer)) && !nowOf().includes(pointer(first)), '1513: the pointer now names the newer page');
    check(f.notesText(`${newer}.md`).includes(`Replaced pointer: ${pointer(first)}\n\n- [x] Gamma`), '1513: the old pointer line is on the history block as Replaced pointer');
    // At the section's end when no item is left, one pointer per section, and Tidied paragraphs never touched.
    equal(JSON.parse(f.close('Only next item').stdout).pointer_change, 'insert', '1513: Next gets its own pointer');
    check(/\n## Next\n\n+Closed items: \[\[projects\/first\/notes\/2026-11-18-hub-history-tidy-2\]\]\n/.test(f.rootText()), '1513: with no item left the pointer stands at the section end');
    check(f.rootText().includes(tidied), '1513: the Tidied paragraph is untouched');
    equal(f.rootText().split('\n').filter(line => line.startsWith('Closed items: ')).length, 2, '1513: one pointer in each section');
  } finally { await w.dispose(); }
}

async function section1514(): Promise<void> {
  const help = runCli(['hub', '--help']);
  check(help.stdout.includes('check-item|close-item|replace-item|remove-item|replace-cell'), '1514: the hub edit usage names close-item and the row and cell modes');
  check(runCli(['hub', 'edit', '--help']).stdout.includes('  close-item       --match-text <t> [--section Now|Next]'), '1514: the hub edit help has a close-item line');
  const { hubRefusalJson } = await import('../../src/hubedit.ts');
  equal(hubRefusalJson('edit', "close-item was given a --plan-id that is not this edit's: the page changed.")['reason'], 'stale-plan', '1514: a stale close-item plan id is a stale-plan refusal');
  const w = await letterWorkspace('s213-close-usage');
  try {
    const f = closeFixture(w, ['- [ ] An item'], []);
    const after = w.cli(0, ['hub', 'edit', 'first', '--mode', 'close-item', '--after', 'An item', '--json']);
    check(after.exit !== 0 && (after.stdout + after.stderr).includes('--after is for insert-item only'), '1514: --after with close-item is refused: ' + after.stdout + after.stderr);
    const content = w.cli(0, ['hub', 'edit', 'first', '--mode', 'close-item', '--match-text', 'An item', '--content', 'x', '--json']);
    check(content.exit !== 0 && (content.stdout + content.stderr).includes('takes no content'), '1514: content with close-item is refused');
    const stale = f.close('An item', ['--plan-id', 'project-close-0']);
    check(stale.exit !== 0 && (stale.stdout + stale.stderr).includes("close-item was given a --plan-id that is not this edit's"), '1514: a wrong plan id is refused: ' + stale.stdout + stale.stderr);
    const plan = JSON.parse(f.close('An item', ['--preflight']).stdout);
    equal(f.close('An item', ['--plan-id', String(plan.plan_id)]).exit, 0, '1514: the preflight plan id applies');
  } finally { await w.dispose(); }
}

/** A fixture train register (kickoffs/s213 rows 17 to 20): `open` items open, `done` and `dropped` closed. */
function writeTrain(ws: string, items: [string, 'open' | 'done' | 'dropped', string][], car: string | null): void {
  const file = path.join(ws, 'internal', 'train', 'register.json');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ schema: 1, changed_at: '2026-11-17T00:00:00Z', changed_by: 'lead',
    items: items.map(([id, status, place]) => ({ id, title: id, place, first_asked: '2026-11-01', source: 'fixture', status, note: '' })),
    cars: car === null ? [] : [{ place: car, opened: '2026-11-10', arrived: null }] }, null, 2));
}

async function hubStatusOf(w: Awaited<ReturnType<typeof letterWorkspace>>, who: number, slug: string): Promise<{ exit: number; text: string; lines: { group: string; source: string; text: string }[] }> {
  const text = w.cli(who, ['hub', 'status', slug]);
  const json = w.cli(who, ['hub', 'status', slug, '--json']);
  let lines: { group: string; source: string; text: string }[] = [];
  try { lines = JSON.parse(json.stdout).lines; } catch { lines = []; }
  return { exit: text.exit === 0 && json.exit === 0 ? 0 : 1, text: text.stdout + text.stderr, lines };
}

async function section1515(): Promise<void> {
  const w = await letterWorkspace('s213-hub-status');
  try {
    writeTrain(w.ws, [['open-thing', 'open', 'car:one'], ['done-thing', 'done', 'car:one']], 'car:one');
    const letter = String(w.capture(1, ['--for', 'first', '--title', 'A question'])['page']);
    closeFixture(w, ['- [ ] Waits on `open-thing`', '- [ ] Waits on `done-thing`', '- [ ] Review kickoffs/s0', `- [ ] Answer ${letter}`],
      ['- [x] Run s0: [[projects/first/kickoffs/s0]] (r1)', runPointer('first', 's1'),
        '<!-- - [ ] Run hidden: [[projects/first/kickoffs/hidden]] -->', '```', runPointer('first', 'example'), '```',
        '- [ ] Run a1:', '  [[projects/first/kickoffs/a1-r2|Revised Kickoff]]', '- [ ] Run unlinked: no page given']);
    makeDevHub(w.ws, 'first');
    const json = w.json(w.cli(0, ['hub', 'status', 'first', '--json']));
    same(json['pending_runs'], [
      { id: 's1', page: 'projects/first/kickoffs/s1' },
      { id: 'a1', page: 'projects/first/kickoffs/a1-r2' },
      { id: 'unlinked', page: null },
    ], '1515: pending Run pointers carry their actual link targets in page order');
    const status = await hubStatusOf(w, 0, 'first');
    equal(status.exit, 0, '1515: hub status runs: ' + status.text.slice(0, 300));
    const said = (text: string, source: string) => check(status.lines.some(line => line.text === text && line.source === source), `1515: says "${text}" from ${source}: ${JSON.stringify(status.lines)}`);
    said('train open-thing: open', 'train:open-thing');
    said('train done-thing: done; closed: tick or close this item', 'train:done-thing');
    said('kickoffs/s0: ticked; closed: tick or close this item', 'projects/first/_project ## Next Run s0');
    said('kickoffs/s1: pending', 'projects/first/_project ## Next Run s1');
    said(`letter ${letter}: open`, `letters/${letter}`);
    said('1. Run s1 (the one to open)', 'projects/first/_project ## Next');
    said('first: s1, waiting for you to start the seat and say yes.', 'needs-you:kickoffs');
    check(status.lines.some(line => line.group === 'pages' && line.text.startsWith('_project: ')), '1515: the root page size is shown');
    equal(w.cli(0, ['letters', 'close', letter]).exit, 0, '1515: the letter closes');
    const after = await hubStatusOf(w, 0, 'first');
    check(after.lines.some(line => line.text === `letter ${letter}: closed; closed: tick or close this item`), '1515: a closed letter marks its item');

    // A TICKED RUN'S ATTEMPT (kickoffs/s288 row 2): seat first is held by its agent here. s3's attempt is interrupted, since
    // s4's later yes on the same seat supersedes it; s4's is held; s2's has a valid Handback; s0 has no attempt page; s5's
    // first attempt handed back and its later retry was interrupted, so the retry decides.
    const notes = path.join(w.ws, 'collection', 'projects', 'first', 'notes');
    fs.mkdirSync(notes, { recursive: true });
    const attempt = (unit: string, yes: string, handback: string, n = 1) => fs.writeFileSync(path.join(notes, `2026-12-01-${unit}-a${n}.md`), [
      `# ${unit} attempt ${n}`, '', '## Run', '', `- Kickoff: [[projects/first/kickoffs/${unit}]] r1, author_seat lead.`,
      `- Yes: Eric's standing yes, ${yes}.`, '- Seat: `first`, seat_id `x`.', '- State: started.', '', handback].join('\n'));
    attempt('s2', '2026-12-01T09:00:00-08:00', `## Handback\n\nOutcome: pushed\nRan: kickoffs/s2 r1, sha256 x; attempt notes/2026-12-01-s2-a1\n`);
    attempt('s3', '2026-12-01T10:00:00-08:00', '');
    attempt('s4', '2026-12-01T11:00:00-08:00', '');
    attempt('s5', '2026-12-01T08:00:00-08:00', `## Handback\n\nOutcome: pushed\nRan: kickoffs/s5 r1, sha256 x; attempt notes/2026-12-01-s5-a1\n`);
    attempt('s5', '2026-12-01T10:30:00-08:00', '', 2);
    // Only the older s5 attempt has a new-page journal (the second read's G1): the attempt number still decides.
    const journals = path.join(w.ws, 'internal', 'publication-journals');
    fs.mkdirSync(journals, { recursive: true });
    fs.writeFileSync(path.join(journals, 'project-new-page-first-notes-2026-12-01-s5-a1-20261201-160000-abc.json'), '{}');
    closeFixture(w, ['- [ ] Review kickoffs/s0', '- [ ] Review kickoffs/s2', '- [ ] Review kickoffs/s3', '- [ ] Review kickoffs/s4', '- [ ] Review kickoffs/s5'],
      ['- [x] Run s0: [[projects/first/kickoffs/s0]] (r1)', '- [x] Run s2: [[projects/first/kickoffs/s2]] (r1)',
        '- [x] Run s3: [[projects/first/kickoffs/s3]] (r1)', '- [x] Run s4: [[projects/first/kickoffs/s4]] (r1)', '- [x] Run s5: [[projects/first/kickoffs/s5]] (r1)']);
    const runs = await hubStatusOf(w, 0, 'first');
    const run = (unit: string) => runs.lines.find(line => line.source === `projects/first/_project ## Next Run ${unit}`)?.text;
    equal(run('s0'), 'kickoffs/s0: ticked; closed: tick or close this item', '1515: a ticked Run with no attempt page keeps its closure advice');
    equal(run('s2'), 'kickoffs/s2: ticked; closed: tick or close this item', '1515: a ticked Run whose attempt handed back keeps its closure advice');
    equal(run('s3'), 'kickoffs/s3: ticked; interrupted (notes/2026-12-01-s3-a1)', '1515: an interrupted attempt reads interrupted and gives no closure advice');
    equal(run('s4'), 'kickoffs/s4: ticked; held, may be running (notes/2026-12-01-s4-a1)', '1515: a held attempt gives no closure advice');
    equal(run('s5'), 'kickoffs/s5: ticked; interrupted (notes/2026-12-01-s5-a2)', '1515: an interrupted retry after a Handback reads interrupted and gives no closure advice');
    check(!/kickoffs\/s[345]: ticked; closed/.test(runs.text), '1515: the terminal view advises no close for s3, s4 or s5: ' + runs.text.slice(0, 600));
  } finally { await w.dispose(); }
}

async function section1516(): Promise<void> {
  const w = await letterWorkspace('s213-hub-status-desk');
  try {
    writeTrain(w.ws, [['open-thing', 'open', 'car:one']], null);
    const letter = String(w.capture(1, ['--for', 'first', '--title', 'A question'])['page']);
    const plant = (title: string, date: string, change: (content: string) => string) => {
      const page = String(w.capture(1, ['--for', 'first', '--title', title])['page']);
      const file = w.file(page);
      fs.writeFileSync(file, change(fs.readFileSync(file, 'utf8').replace(/^captured:.*$/m, `captured: ${date}`)));
      return page;
    };
    const oldest = '2026-01-02T00:00:00Z';
    const earlier = plant('Earlier question', oldest, content => content);
    plant('Malformed letter', '2025-01-01T00:00:00Z', content => content.replace('review: pending', 'review: pending\nreview: pending'));
    plant('Reopened letter', '2025-01-02T00:00:00Z', content => content.replace('review: pending', 'review: pending\nanswered_by: notes/prior'));
    plant('Former seat letter', '2025-01-03T00:00:00Z', content => content.replace(/^for_seat_id:.*$/m, `for_seat_id: ${'f'.repeat(32)}`)); // gitleaks:allow (a value this test plants)
    const listed = w.json(w.cli(0, ['letters', 'list', '--json']));
    equal(listed['count'], 2, '1516: letters list counts only the two eligible letters');
    same(listed['letters'].filter((row: { reopened?: boolean }) => !row.reopened).map((row: { page: string }) => row.page),
      [earlier, letter], '1516: only the eligible letters appear as open, oldest first');
    equal(listed['letters'][0]?.captured, oldest, '1516: letters list has the expected oldest eligible date');
    closeFixture(w, [`- [ ] Answer ${letter}`], []);
    const summary = `${listed['count']} open for first, the oldest from ${listed['letters'][0]?.captured}`;
    same((await hubStatusOf(w, 0, 'first')).lines.filter(line => line.group === 'letters').map(line => line.text), [summary],
      '1516: Hub status agrees with letters list');
    // A Hub not open on this Desk: one line, and the view still answers.
    const closedHub = await hubStatusOf(w, 0, 'second');
    equal(closedHub.exit, 0, '1516: a closed Hub does not refuse the view');
    check(closedHub.lines.some(line => line.text === 'projects/second: closed on this Desk' && line.source === 'projects/second'), '1516: a closed Hub is one line');
    check(!closedHub.lines.some(line => line.group === 'pages' || line.group === 'needs-you' || line.group === 'pointers'), '1516: nothing from a closed Hub is read');
    check(closedHub.lines.some(line => line.group === 'train'), '1516: the Library train still shows');
    // The letters Book closed: a count and the oldest date, no letter one by one.
    equal(w.cli(0, ['desk', 'close', 'book', 'letters', '--seat', 'first']).exit, 0, '1516: the letters Book closes');
    const closedLetters = await hubStatusOf(w, 0, 'first');
    equal(closedLetters.exit, 0, '1516: a closed letters Book does not refuse the view');
    check(!closedLetters.lines.some(line => line.text.startsWith('letter ')), '1516: no letter is listed one by one');
    same(closedLetters.lines.filter(line => line.group === 'letters').map(line => line.text), [`letters: closed on this Desk; ${summary}`],
      '1516: a closed Book keeps the same eligible count and oldest date');
  } finally { await w.dispose(); }
}

async function section1517(): Promise<void> {
  const w = await letterWorkspace('s213-hub-status-train');
  try {
    writeTrain(w.ws, [['a-one', 'open', 'car:one'], ['a-two', 'done', 'car:one'], ['a-three', 'open', 'lane:hubs'], ['a-four', 'open', 'bucket:1'],
      ['a-five', 'open', 'car:one'], ['a-six', 'open', 'foundation'], ['a-seven', 'open', 'running']], 'car:one');
    closeFixture(w, ['- [ ] Waits on [[projects/second/kickoffs/c1]]'], []);
    w.json(w.cli(1, ['hub', 'edit', 'second', '--mode', 'append-section', '--section', 'Next', '--content', '- [ ] Run c1: [[projects/second/kickoffs/c1]]', '--json']));
    const status = await hubStatusOf(w, 0, 'first');
    const train = status.lines.filter(line => line.group === 'train').map(line => line.text);
    same(train, ['open car car:one, opened 2026-11-10', 'a-one (car:one)', 'a-three (lane:hubs)', 'a-four (bucket:1)', 'a-five (car:one)', 'a-six (foundation)'],
      '1517: the open car and the first five open items in register order, with their place');
    check(status.text.includes('\nLibrary train\n') && !/lane/i.test(status.text.split('Library train')[1]!.split('\n\n')[0]!.replace('(lane:hubs)', '')), '1517: headed Library train, no lane grouping');
    check(status.lines.some(line => line.text === 'projects/second: closed on this Desk'), '1517: another Hub named but closed is one line');
    equal(w.cli(0, ['desk', 'open', 'project', 'second', '--seat', 'first']).exit, 0, '1517: open the other Hub on this Desk');
    const open = await hubStatusOf(w, 0, 'first');
    check(open.lines.some(line => line.text === 'projects/second kickoffs/c1: pending' && line.source === 'projects/second/_project ## Next Run c1'), '1517: the named pointer of an open Hub shows its state: ' + JSON.stringify(open.lines));
    w.json(w.cli(1, ['hub', 'edit', 'second', '--mode', 'check-item', '--section', 'Next', '--match-text', 'Run c1:', '--json']));
    w.json(w.cli(1, ['hub', 'edit', 'second', '--mode', 'append-section', '--section', 'Next', '--content', '- [ ] Run c2: [[projects/second/kickoffs/c2]]', '--json']));
    const later = await hubStatusOf(w, 0, 'first');
    check(!later.lines.some(line => line.text.includes('c2')), '1517: a pointer this Hub does not name never appears');
    writeTrain(w.ws, [['a-one', 'open', 'car:one']], null);
    check((await hubStatusOf(w, 0, 'first')).lines.some(line => line.group === 'train' && line.text === 'no open car'), '1517: no open car is said');
  } finally { await w.dispose(); }
}

async function section1518(): Promise<void> {
  const w = await letterWorkspace('s213-hub-status-width');
  try {
    writeTrain(w.ws, [['a-very-long-train-item-identifier-that-runs-on-and-on-past-the-edge', 'open', 'car:a-very-long-car-name-too']], 'car:a-very-long-car-name-too');
    const id = 's123-with-a-long-but-readable-kickoff-name';
    closeFixture(w, ['- [ ] Waits on `a-very-long-train-item-identifier-that-runs-on-and-on-past-the-edge`'], [runPointer('first', id)]);
    const status = await hubStatusOf(w, 0, 'first');
    equal(status.exit, 0, '1518: hub status runs');
    const wide = status.text.split(/\r?\n/).filter(line => line.length > 69);
    same(wide, [], '1518: every terminal line is at most 69 columns');
    const action = `first: ${id}, waiting for you to start the seat and say yes.`;
    check(status.lines.some(line => line.group === 'needs-you' && line.text === action), '1518: JSON holds the full action');
    const rendered = status.text.split(/\r?\nNeeds you\r?\n/)[1]?.split(/\r?\n\r?\n/)[0]?.split(/\r?\n/) ?? [];
    check(rendered.length > 1 && rendered[0]!.startsWith('  ') && rendered.slice(1).every(line => line.startsWith('    ')),
      '1518: the action wraps onto indented continuation lines');
    same(rendered.flatMap(line => line.trim().split(/\s+/)), action.split(' '), '1518: the full action is printed without splitting words');
    check(status.lines.length > 5 && status.lines.every(line => typeof line.source === 'string' && line.source.length > 0), '1518: every --json line names its source');
    const { fitLine } = await import('../../src/hubstatus.ts');
    equal(fitLine('x'.repeat(80)).length, 69, '1518: a long line is cut to 69 columns');
  } finally { await w.dispose(); }
}

/** Row 22's refusal names where the detail goes and the close-item command (kickoffs/s213 row 22). */
function namesPointerRemedy(message: string): boolean {
  return message.includes('Put the wording') && message.includes('in the record and point to it here') && message.includes('--mode close-item');
}

async function section1519(): Promise<void> {
  const w = await letterWorkspace('s213-dev-pointers');
  try {
    writeTrain(w.ws, [['known-item', 'open', 'car:one']], null);
    makeDevHub(w.ws, 'first');
    const add = (who: number, slug: string, section: string, line: string) => w.cli(who, ['hub', 'edit', slug, '--mode', 'append-section', '--section', section, '--content', line, '--json']);
    const sized = (bytes: number) => { const head = '- [ ] See [[projects/first/notes/record]] '; return head + 'x'.repeat(bytes - Buffer.byteLength(head)); };
    const long = add(0, 'first', 'Now', sized(601));
    check(long.exit !== 0 && (long.stdout + long.stderr).includes('601 bytes, over 600'), '1519: a 601-byte item is refused: ' + long.stderr.slice(0, 300));
    check(namesPointerRemedy(long.stdout + long.stderr), '1519: the refusal names where the detail goes and close-item');
    equal(add(0, 'first', 'Now', sized(600)).exit, 0, '1519: a 600-byte item with a record is accepted');
    const bare = add(0, 'first', 'Next', '- [ ] Remember to look at the thing later');
    check(bare.exit !== 0 && (bare.stdout + bare.stderr).includes('names no record') && namesPointerRemedy(bare.stdout + bare.stderr), '1519: an item naming no record is refused');
    const unknown = add(0, 'first', 'Now', '- [ ] Waits on `not-a-train-item`');
    check(unknown.exit !== 0 && (unknown.stdout + unknown.stderr).includes("`not-a-train-item` is not in this Library's train register"),
      '1519: the refusal distinguishes an unregistered train id');
    for (const form of ['`known-item`', '[[projects/first/notes/a-page]]', '[[books/handbook/page]]', 'kickoffs/s5', 'notes/2026-11-17-a-letter-page', 'PLAN-hub-redesign.md']) {
      equal(add(0, 'first', 'Now', `- [ ] Waits on ${form}`).exit, 0, `1519: the record form ${form} is accepted`);
    }
    const root = path.join(w.ws, 'collection', 'projects', 'first', '_project.md');
    if (!/^## Decisions/m.test(fs.readFileSync(root, 'utf8'))) {
      equal(w.cli(0, ['hub', 'edit', 'first', '--mode', 'add-section', '--section', 'Decisions', '--content', '- 2026-11-17: a short one ([[projects/first/notes/decision]])', '--json']).exit, 0, '1519: a short linked Decisions entry is accepted');
    }
    const longDecision = add(0, 'first', 'Decisions', `- 2026-11-17: ${'a reason '.repeat(50)}[[projects/first/notes/decision]]`);
    check(longDecision.exit !== 0 && (longDecision.stdout + longDecision.stderr).includes('over 400') &&
      (longDecision.stdout + longDecision.stderr).includes('point to it here with a [[...]] link') &&
      !(longDecision.stdout + longDecision.stderr).includes('--mode close-item'), '1519: a long Decisions entry is refused');
    const bareDecision = add(0, 'first', 'Decisions', '- 2026-11-17: no link here');
    check(bareDecision.exit !== 0 && (bareDecision.stdout + bareDecision.stderr).includes('point to it here with a [[...]] link') &&
      !(bareDecision.stdout + bareDecision.stderr).includes('--mode close-item'), '1519: an unlinked Decisions entry gets only record advice');
    // The same items on a Hub without ## Repo: accepted, as today.
    for (const line of [sized(601), '- [ ] Remember to look at the thing later']) equal(add(1, 'second', 'Now', line).exit, 0, '1519: a Hub without ## Repo accepts ' + line.slice(0, 30));
    // An old long item is never judged: an unrelated edit, and ticking it, both pass and leave it alone.
    const old = '- [ ] An old item written before the check, long and pointing nowhere: ' + 'y'.repeat(700);
    fs.writeFileSync(root, fs.readFileSync(root, 'utf8').replace(/^## Now\r?\n/m, `## Now\n\n${old}\n`));
    equal(add(0, 'first', 'Next', '- [ ] Waits on kickoffs/s6').exit, 0, '1519: an unrelated edit beside an old long item passes');
    equal(w.cli(0, ['hub', 'edit', 'first', '--mode', 'check-item', '--section', 'Now', '--match-text', 'An old item written', '--json']).exit, 0, '1519: ticking an old long item passes');
    check(fs.readFileSync(root, 'utf8').includes(old.replace('[ ]', '[x]')), '1519: the old item is left as it was, ticked');
    // The negative control: a refusal without the remedy sentence fails the assertion above.
    check(!namesPointerRemedy('On a dev Hub, an item in ## Now is a short pointer. Nothing was written.'), '1519: a refusal without the remedy fails the check');
  } finally { await w.dispose(); }
}

async function section1523(): Promise<void> {
  const { closeItemProof } = await import('../../src/hubtidy.ts');
  const pointer = 'Closed items: [[projects/first/notes/2026-11-01-hub-history-tidy-1]]';
  const page = (now: string[], next: string[]) => ['# first', '', '## Now', '', ...now, '', '## Next', '', ...next, ''].join('\n');
  const oldNotes = '# first: tidy 1\n\n## From ## Now\n\n- [x] Old\n';
  const goodNotes = oldNotes + '\n- [x] Alpha\n';
  // Alpha is line 6 (0-based) of a root whose Now already holds the pointer, and line 4 of one with no pointer yet.
  const withPointer = page([pointer, '', '- [ ] Alpha', '- [ ] Beta'], ['- [ ] Gamma']);
  const bare = page(['- [ ] Alpha', '- [ ] Beta'], ['- [ ] Gamma']);
  const proof = (currentBody: string, blockStart: number, proposedBody: string, notesBody = goodNotes) =>
    closeItemProof({ currentBody, proposedBody, blockStart, blockEnd: blockStart, oldNotes, notesBody, pointer });
  same(proof(withPointer, 6, page([pointer, '', '- [ ] Beta'], ['- [ ] Gamma'])), [], '1523: a correct close with the pointer current is accepted');
  same(proof(bare, 4, page([pointer, '', '- [ ] Beta'], ['- [ ] Gamma'])), [], '1523: a correct close inserting the pointer is accepted');
  const refused = (problems: string[], part: string, label: string) => check(problems.length > 0 && problems.every(problem => problem.startsWith(`(${part})`)), `1523: ${label} is refused under (${part}): ${JSON.stringify(problems)}`);
  refused(proof(withPointer, 6, page(['- [ ] Beta'], [pointer, '', '- [ ] Gamma'])), 'a', 'the pointer moved to another section');
  refused(proof(bare, 4, page(['- [ ] Beta'], [pointer, '', '- [ ] Gamma'])), 'a', 'a new pointer written in another section');
  refused(proof(withPointer, 6, page(['- [ ] Beta', '', pointer], ['- [ ] Gamma'])), 'a', 'the pointer moved within its section');
  refused(proof(withPointer, 6, page([pointer, '', pointer, '', '- [ ] Beta'], ['- [ ] Gamma'])), 'a', 'the pointer duplicated');
  refused(proof(withPointer, 6, page([pointer, '', '- [ ] Beta'], ['- [ ] Gamma']), goodNotes + '- [x] Alpha\n'), 'b', 'the block doubled in the history');
  refused(proof(withPointer, 6, page([pointer, '', '- [ ] Beta'], ['- [ ] Gamma']), oldNotes + '\n- [x] Alpha\n\nA line after it.\n'), 'b', 'the block not at the end of the history');
}

async function section1524(): Promise<void> {
  const w = await letterWorkspace('s213r2-close-twin');
  try {
    const f = closeFixture(w, ['- [ ] Twin item', '- [ ] Stays'], []);
    // The same text as the Now item, earlier on the page in Purpose: the close must prove the Now block it planned.
    fs.writeFileSync(f.root, f.rootText().replace(/\n## Purpose\n/, '\n## Purpose\n\n- [ ] Twin item\n'));
    const ran = f.close('Twin item', ['--section', 'Now']);
    equal(ran.exit, 0, '1524: closing the Now item whose text Purpose also holds succeeds: ' + ran.stderr.slice(0, 400));
    const purpose = /\n## Purpose\n([\s\S]*?)\n## /.exec(f.rootText())?.[1] ?? '';
    const now = /\n## Now\n([\s\S]*?)\n## Next\n/.exec(f.rootText())?.[1] ?? '';
    check(purpose.includes('- [ ] Twin item'), '1524: the Purpose line is untouched: ' + purpose);
    check(!now.includes('Twin item') && now.includes('- [ ] Stays'), '1524: the Now item left the root: ' + now);
    check(f.history().length === 1 && f.notesText(f.history()[0]!).endsWith('\n- [x] Twin item\n'), '1524: the history page holds the Now block, ticked');
  } finally { await w.dispose(); }
}

async function section1525(): Promise<void> {
  const w = await letterWorkspace('s213r2-close-half-page');
  try {
    const f = closeFixture(w, ['- [ ] Closes onto a new page'], []);
    equal(f.history().length, 0, '1525: the fixture Hub has no history page');
    const root = f.rootText();
    const ran = f.close('Closes onto a new page', [], { LIBRARY_CLOSE_ITEM_FAULT: 'write' });
    check(ran.exit !== 0 && (ran.stdout + ran.stderr).includes('A test fault stopped the write'), '1525: the throwing write is refused: ' + ran.stderr.slice(0, 400));
    same(f.history(), [], '1525: no new history page is left behind');
    equal(f.rootText(), root, '1525: the root is unchanged');
    equal(f.close('Closes onto a new page').exit, 0, '1525: without the fault the same close succeeds');
  } finally { await w.dispose(); }
}

async function section1527(): Promise<void> {
  const w = await letterWorkspace('s213r2-queue-case');
  try {
    makeDevHub(w.ws, 'first');
    const root = path.join(w.ws, 'collection', 'projects', 'first', '_project.md');
    const append = (line: string) => w.cli(0, ['hub', 'edit', 'first', '--section', 'Next', '--mode', 'append-section', '--content', line, '--json']);
    equal(append(runPointer('first', 's1')).exit, 0, '1527: the first pointer, Run s1, is accepted');
    const before = fs.readFileSync(root, 'utf8');
    const upper = append(runPointer('first', 'S1'));
    check(upper.exit !== 0 && /second pending Run pointer for s1/.test(upper.stdout + upper.stderr), '1527: Run S1: to kickoffs/S1 beside Run s1: is refused as a duplicate: ' + (upper.stdout + upper.stderr).slice(0, 300));
    const idOnly = append('- [ ] Run S1: [[projects/first/kickoffs/other]]');
    check(idOnly.exit !== 0 && /second pending Run pointer for s1/.test(idOnly.stdout + idOnly.stderr), '1527: an id differing only in case is a duplicate');
    const pageOnly = append('- [ ] Run other: [[projects/first/kickoffs/S1]]');
    check(pageOnly.exit !== 0 && /second pending Run pointer for s1/.test(pageOnly.stdout + pageOnly.stderr), '1527: a kickoffs page differing only in case is a duplicate');
    equal(fs.readFileSync(root, 'utf8'), before, '1527: the refusals wrote nothing');
    equal(append(runPointer('first', 's2')).exit, 0, '1527: a different unit is still accepted');
  } finally { await w.dispose(); }
}

async function section1529(): Promise<void> {
  const w = await letterWorkspace('s213r2-kickoff-next-reads');
  try {
    makeDevHub(w.ws, 'first');
    const vault = path.join(w.root, 'vault');
    for (const folder of ['.obsidian', 'Librarian']) fs.mkdirSync(path.join(vault, folder), { recursive: true });
    const preview = w.json(w.cli(0, ['vault', 'connect', vault, '--preflight', '--json']));
    equal(w.cli(0, ['vault', 'connect', vault, '--user-confirmed', '--plan-id', String(preview['plan_id'] ?? '')]).exit, 0, '1529: the vault connects');
    const page = path.join(vault, 'Librarian', 'needs-you.md');
    equal(w.cli(0, ['needs-you', '--write', '--json']).exit, 0, '1529: the needs-you page is written');
    // The queue changes by hand, so a refresh would now rewrite the page.
    const hub = path.join(w.ws, 'collection', 'projects', 'first', '_project.md');
    const original = fs.readFileSync(hub, 'utf8');
    fs.writeFileSync(hub, original.replace(/^## Next[ \t]*$/m, '## Next\n\n' + runPointer('first', 'n1')));
    const bytes = fs.readFileSync(page);
    equal(w.cli(0, ['kickoff', 'check', '--open', 'n1']).exit, 0, '1529: the open check sees the new pointer');
    check(fs.readFileSync(page).equals(bytes), '1529: kickoff check left Librarian/needs-you.md unchanged');
    const next = w.cli(0, ['kickoff', 'next']);
    equal(next.exit, 0, '1529: the compatibility command succeeds');
    equal(w.json(next).decision, 'stop', '1529: the compatibility command stops');
    check(fs.readFileSync(page).equals(bytes), '1529: kickoff next left Librarian/needs-you.md unchanged');
    // The control: the page was stale, so a refreshing write does change it.
    equal(w.cli(0, ['needs-you', '--write', '--json']).exit, 0, '1529: the control write runs');
    check(!fs.readFileSync(page).equals(bytes), '1529: the control: the page was stale, so a write changes it');
  } finally { await w.dispose(); }
}

async function section1530(): Promise<void> {
  const w = await letterWorkspace('s213r2-decisions-remedy');
  try {
    writeTrain(w.ws, [['known-item', 'open', 'car:one']], null);
    makeDevHub(w.ws, 'first');
    const add = (section: string, line: string) => w.cli(0, ['hub', 'edit', 'first', '--mode', 'append-section', '--section', section, '--content', line, '--json']);
    const root = path.join(w.ws, 'collection', 'projects', 'first', '_project.md');
    if (!/^## Decisions/m.test(fs.readFileSync(root, 'utf8'))) {
      equal(w.cli(0, ['hub', 'edit', 'first', '--mode', 'add-section', '--section', 'Decisions', '--content', '- 2026-11-17: a short one ([[projects/first/notes/decision]])', '--json']).exit, 0, '1530: a short linked Decisions entry is accepted');
    }
    // The Now refusal offers record advice and close-item. A Decisions entry gets the record advice alone.
    const remedy = (message: string) => /wording[^.]* in the (linked )?record/.test(message) && message.includes('deskpost hub edit first --mode close-item --match-text');
    const nowItem = add('Now', '- [ ] Remember to look at the thing later');
    check(nowItem.exit !== 0 && remedy(nowItem.stdout + nowItem.stderr), '1530: the Now refusal names the record and close-item: ' + (nowItem.stdout + nowItem.stderr).slice(0, 400));
    const decision = add('Decisions', '- 2026-11-17: no link here');
    check(decision.exit !== 0 && /wording[^.]* in a dated record/.test(decision.stdout + decision.stderr) && !(decision.stdout + decision.stderr).includes('--mode close-item'), '1530: the Decisions refusal names the dated record and no close-item: ' + (decision.stdout + decision.stderr).slice(0, 400));
    check(!remedy("On a dev Hub, a ## Decisions entry is a one-line pointer. Put the decision's wording in a dated record page and link it here. Nothing was written."), '1530: the control: the old Decisions refusal fails the check');
  } finally { await w.dispose(); }
}

async function section1534(): Promise<void> {
  const w = await letterWorkspace('s213r3-decisions-prose');
  try {
    makeDevHub(w.ws, 'first');
    const root = path.join(w.ws, 'collection', 'projects', 'first', '_project.md');
    const add = (section: string, content: string) => w.cli(0, ['hub', 'edit', 'first', '--mode', 'append-section', '--section', section, '--content', content, '--json']);
    if (!/^## Decisions/m.test(fs.readFileSync(root, 'utf8'))) {
      equal(w.cli(0, ['hub', 'edit', 'first', '--mode', 'add-section', '--section', 'Decisions', '--content', '- 2026-11-17: a short one ([[projects/first/notes/decision]])', '--json']).exit, 0, '1534: a short linked Decisions entry is accepted');
    }
    const head = 'On 2026-11-17 we decided this, in prose and with no link: ';
    const long = head + 'w'.repeat(401 - Buffer.byteLength(head));
    equal(Buffer.byteLength(long), 401, '1534: the paragraph is 401 bytes');
    const before = fs.readFileSync(root, 'utf8');
    const refused = add('Decisions', long);
    check(refused.exit !== 0 && /401 bytes, over 400/.test(refused.stdout + refused.stderr) && /links no record/.test(refused.stdout + refused.stderr), '1534: a 401-byte unlinked paragraph is refused: ' + (refused.stdout + refused.stderr).slice(0, 400));
    equal(fs.readFileSync(root, 'utf8'), before, '1534: the refusal wrote nothing');
    const twoLines = add('Decisions', 'A paragraph over two lines,\nwith no link on either.');
    check(twoLines.exit !== 0 && /links no record/.test(twoLines.stdout + twoLines.stderr), '1534: a short unlinked paragraph of two lines is refused');
    equal(add('Decisions', 'Kept as the record says: [[projects/first/notes/decision-2]].').exit, 0, '1534: a short linked paragraph is accepted');
    // A paragraph inside a fence is not an entry.
    equal(add('Decisions', '```\nan example block with no link\n```').exit, 0, '1534: fenced text is not judged');
    // A paragraph already on the page is left alone: an unrelated edit beside it passes.
    fs.writeFileSync(root, fs.readFileSync(root, 'utf8').replace(/^## Decisions\r?\n/m, `## Decisions\n\n${'An old prose decision, long and with no link: ' + 'z'.repeat(500)}\n`));
    equal(add('Decisions', '- 2026-11-18: another short one ([[projects/first/notes/decision-3]])').exit, 0, '1534: an existing paragraph left as it is is not judged');
    // ## Now and ## Next keep their rule: a paragraph there is not judged as an item.
    equal(add('Next', 'A note paragraph in Next, as tidy lines are.').exit, 0, '1534: a paragraph in ## Next keeps today\'s rule');
  } finally { await w.dispose(); }
}

async function section1538(): Promise<void> {
  // c161-r3 row 9's seed line, and a comment over three lines: neither hides a pointer, adds one, or ends ## Next early.
  const forms: [string, string[]][] = [
    ['one-line comment', ['<!-- Add the next action this project can complete. -->']],
    ['three-line comment', ['<!--', 'Add the next action this project can complete.', '-->']],
  ];
  for (const [label, comment] of forms) {
    const w = await letterWorkspace('s213r4-next-comment');
    try {
      const hub = path.join(w.ws, 'collection', 'projects', 'first', '_project.md');
      const underNext = (lines: string[]) => {
        const text = fs.readFileSync(hub, 'utf8');
        const at = text.search(/^## Next[ \t]*\r?\n/m);
        const after = text.indexOf('\n', at) + 1;
        fs.writeFileSync(hub, `${text.slice(0, after)}${lines.join('\n')}\n${text.slice(after)}`);
      };
      const append = (line: string) => w.cli(0, ['hub', 'edit', 'first', '--mode', 'append-section', '--section', 'Next', '--content', line, '--json']);
      // (a) as 734 (a): a comment directly under ## Next, a fenced example, and the comment again last, as c161-r3 row 9's
      // seed left it; one real pointer, then a second is refused (a Hub holding one). The append must not land in the fence.
      // c161-r3 row 9's seed had no item in ## Next, only its comment: the placeholder item goes, so no real list line follows the fence.
      fs.writeFileSync(hub, fs.readFileSync(hub, 'utf8').replace(/^- \[ \] Add the next useful action\.\r?\n/m, ''));
      underNext([...comment, '', 'An example:', '', '```', '- [ ] Run a2: [[projects/first/kickoffs/a2]] (shown, not pending)', '```', '', ...comment, '']);
      check(!/Add the next useful action/.test(fs.readFileSync(hub, 'utf8')), `1538 (${label}): the fixture's ## Next holds no placeholder item`);
      equal(append(runPointer('first', 'a1', ' (the real one)')).exit, 0, `1538 (${label}): the first real pointer beside the comment is accepted`);
      const before = fs.readFileSync(hub, 'utf8');
      const second = append(runPointer('first', 'a3', ' (a second real one)'));
      check(second.exit !== 0 && (second.stdout + second.stderr).includes('this edit would leave 2:'), `1538 (${label}): a second real pointer is refused counting 2: ${second.exit} ${(second.stdout + second.stderr).slice(0, 400)}`);
      equal(fs.readFileSync(hub, 'utf8'), before, `1538 (${label}): the refused pointer wrote nothing`);
      // A Run line inside a comment is no pointer: the Hub with one real pointer and one commented Run line takes an edit
      // that adds no pointer, and a pending count names only the real one.
      underNext(['<!--', '- [ ] Run a2: [[projects/first/kickoffs/a2]] (inside a comment)', '-->', '']);
      equal(append('- [ ] Read the log.').exit, 0, `1538 (${label}): an edit beside a commented Run line is accepted`);
      const third = append(runPointer('first', 'a4'));
      check(third.exit !== 0 && (third.stdout + third.stderr).includes('this edit would leave 2:') && !(third.stdout + third.stderr).includes('Run a2'), `1538 (${label}): the commented Run a2 is not counted: ${(third.stdout + third.stderr).slice(0, 400)}`);
      // (b) as 734 (b): kickoff receive beside a comment finishes every stage, with exactly one real pointer.
      equal(w.cli(0, ['hub', 'edit', 'first', '--mode', 'check-item', '--section', 'Next', '--match-text', 'Run a1:', '--json']).exit, 0, `1538 (${label}): Run a1 is ticked`);
      const { letter } = await fileKickoffLetter(w, 'k1', kickoffText('k1'));
      const ran = w.cli(0, ['kickoff', 'receive', letter, '--json']);
      check(ran.exit === 0 && w.json(ran)['status'] === 'received', `1538 (${label}): receive beside a comment refused: ${(ran.stdout + ran.stderr).slice(0, 400)}`);
      const record = path.join(w.ws, 'internal', 'kickoffs', 'k1.json');
      const stages = fs.existsSync(record) ? (JSON.parse(fs.readFileSync(record, 'utf8')) as { stages: { name: string; state: string }[] }).stages.map(s => `${s.name}:${s.state}`).join(',') : 'no record';
      equal(stages, 'page:done,pointer:done,close:done', `1538 (${label}): the receive finished every stage`);
      equal(fs.readFileSync(hub, 'utf8').split(/\r?\n/).filter(line => /^- \[ \] Run k1:/.test(line)).length, 1, `1538 (${label}): exactly one real k1 pointer`);
    } finally { await w.dispose(); }
  }
}

async function section1540(): Promise<void> {
  // kickoffs/s213-r5 row 2: one reading of ## Next. Each body runs through kickoff check --open's reading, hub edit's pointer count,
  // kickoff receive's pointer stage, hub status's Run queue (kickoffs/s213-r6 row 1), and hub tidy's and close-item's item
  // reading (kickoffs/s214 row 3), and every reader must see the same
  // pointers: the real ones (@REAL), never a hidden one (`(hidden)`, named @ID so that it would collide with the real
  // pointer if it were read).
  const { nextSectionLines } = await import('../../src/hubedit.ts');
  const hidden = '- [ ] Run @ID: [[projects/@HUB/kickoffs/@ID]] (hidden)';
  const cases: { label: string; body: string[]; receivable: boolean }[] = [
    { label: 'a ## heading inside a comment', body: ['<!--', '## Earlier', 'An old note.', '-->', '', '@REAL'], receivable: true },
    { label: 'a fence marker inside a comment', body: ['<!--', '```', '-->', '', '@REAL'], receivable: true },
    { label: 'a comment opened after text on its line', body: ['Explanation <!--', hidden, '-->', '', '@REAL'], receivable: true },
    { label: 'a comment marker inside a fence', body: ['```', '<!--', hidden, '```', '', '@REAL'], receivable: true },
    { label: 'a ~~~ fence', body: ['~~~', hidden, '~~~', '', '@REAL'], receivable: true },
    { label: 'a four-backtick fence holding a three-backtick line', body: ['````', '```', hidden, '```', '````', '', '@REAL'], receivable: true },
    // An append to a section ending inside an unclosed fence has no shown place to land (row 3), so receive cannot finish.
    { label: 'an unclosed fence at the section end', body: ['@REAL', '', '```', hidden], receivable: false },
    { label: 'a one-line comment beside a real pointer', body: ['<!-- The next action this project can complete. -->', '@REAL', `<!-- ${hidden} -->`], receivable: true },
  ];
  const fill = (body: string[], real: string[], id: string, hub: string) =>
    body.flatMap(line => line === '@REAL' ? real : [line.replace(/@ID/g, id).replace(/@HUB/g, hub)]);
  const pendingIds = (lines: string[]) => lines.map(line => /^\s*- \[ \] Run ([A-Za-z0-9._-]+):/.exec(line)?.[1]).filter((id): id is string => id !== undefined);
  // hub status's Run queue of the first Hub, from its --json lines (group `queue`, `<n>. Run <id>`), and the same ids
  // read from its terminal text, which must agree.
  const statusQueue = async (w: Awaited<ReturnType<typeof letterWorkspace>>): Promise<string[]> => {
    const status = await hubStatusOf(w, 0, 'first');
    equal(status.exit, 0, '1540: hub status runs: ' + status.text.slice(0, 300));
    const ids = status.lines.filter(line => line.group === 'queue').map(line => /^\d+\. Run ([A-Za-z0-9._-]+)/.exec(line.text)?.[1] ?? `unreadable: ${line.text}`);
    const printed = [...status.text.matchAll(/^\s*\d+\. Run ([A-Za-z0-9._-]+)/gm)].map(match => match[1]!);
    same(printed, ids, '1540: hub status prints the Run queue its --json lines hold');
    return ids;
  };
  for (const { label, body, receivable } of cases) {
    const w = await letterWorkspace('s213r5-one-next');
    try {
      makeDevHub(w.ws, 'first');
      const hubFile = path.join(w.ws, 'collection', 'projects', 'first', '_project.md');
      const original = fs.readFileSync(hubFile, 'utf8');
      const setNext = (lines: string[]) => fs.writeFileSync(hubFile, original.replace(/^## Next[ \t]*\r?\n/m, `## Next\n\n${lines.join('\n')}\n`));
      const pending = runPointer('first', 'n1');
      const ticked = '- [x] Run f1: [[projects/first/kickoffs/f1]] (r1, done)';
      setNext([ticked, ...fill(body, [pending], 'n1', 'first')]);
      same(pendingIds(nextSectionLines(fs.readFileSync(hubFile, 'utf8'))), ['n1'], `1540 (${label}): hub edit's reading of the first Hub`);
      equal(w.cli(0, ['kickoff', 'check', '--open', 'n1']).exit, 0, `1540 (${label}): the explicit open check sees n1 first`);
      // kickoffs/s213-r6 row 1: hub status's Run queue is one more reader, and names exactly the pointers the others see.
      same(await statusQueue(w), ['n1'], `1540 (${label}): hub status's Run queue of the first Hub`);
      // kickoffs/s214 row 3: hub tidy's item reading is one more reader. The hidden line is ticked here (h1), so a tidy that
      // read it would move it; it must move exactly the real ticked f1, and close-item must find no hidden h1 to close.
      setNext([ticked, ...fill(body, [pending], 'h1', 'first').map(line => line.replace('- [ ] Run h1:', '- [x] Run h1:'))]);
      const tidy = w.cli(0, ['hub', 'tidy', 'first', '--preflight', '--json']);
      let tidied: Record<string, unknown> = {};
      try { tidied = JSON.parse(tidy.stdout); } catch { tidied = {}; }
      const moved = Array.isArray(tidied['moved']) ? (tidied['moved'] as { label?: string }[]).map(item => /Run ([A-Za-z0-9._-]+):/.exec(String(item.label))?.[1] ?? String(item.label)) : [`unreadable: ${(tidy.stdout + tidy.stderr).slice(0, 300)}`];
      same(moved, ['f1'], `1540 (${label}): hub tidy moves exactly the shown ticked item`);
      const closeHidden = w.cli(0, ['hub', 'edit', 'first', '--mode', 'close-item', '--match-text', 'Run h1:', '--preflight', '--json']);
      check(closeHidden.exit !== 0 && (closeHidden.stdout + closeHidden.stderr).includes('No top-level item'), `1540 (${label}): close-item finds no hidden item to close: ${closeHidden.exit} ${(closeHidden.stdout + closeHidden.stderr).slice(0, 300)}`);
      // 2. hub edit's pointer count on a Hub that holds one: unticking b1 would leave exactly a1 and b1 pending.
      const second = path.join(w.ws, 'collection', 'projects', 'second', '_project.md');
      const real = [runPointer('second', 'a1'), '- [x] Run b1: [[projects/second/kickoffs/b1]] (done)'];
      fs.writeFileSync(second, fs.readFileSync(second, 'utf8').replace(/^## Next[ \t]*\r?\n/m, `## Next\n\n${fill(body, real, 'a1', 'second').join('\n')}\n`));
      same(pendingIds(nextSectionLines(fs.readFileSync(second, 'utf8'))), ['a1'], `1540 (${label}): hub edit's reading of the one-pointer Hub`);
      const before = fs.readFileSync(second, 'utf8');
      const untick = w.cli(1, ['hub', 'edit', 'second', '--mode', 'check-item', '--uncheck', '--section', 'Next', '--match-text', 'Run b1:', '--json']);
      const said = /this edit would leave (\d+): (.*?)\. Tick/.exec(untick.stdout + untick.stderr);
      check(untick.exit !== 0 && said !== null, `1540 (${label}): unticking b1 beside a1 is refused: ${untick.exit} ${(untick.stdout + untick.stderr).slice(0, 400)}`);
      same(said === null ? [] : pendingIds(said[2]!.split(' | ')), ['a1', 'b1'], `1540 (${label}): hub edit counts exactly a1 and b1`);
      equal(fs.readFileSync(second, 'utf8'), before, `1540 (${label}): the refused edit wrote nothing`);
      // 3. kickoff receive's pointer stage: the hidden line names k1's own link, and must not count as its pointer.
      setNext([ticked, ...fill(body, [pending], 'k1', 'first')]);
      const { letter } = await fileKickoffLetter(w, 'k1', kickoffText('k1'));
      const ran = w.cli(0, ['kickoff', 'receive', letter, '--json']);
      const received = ran.exit === 0 && w.json(ran)['status'] === 'received';
      equal(received, receivable, `1540 (${label}): receive ${receivable ? 'finishes' : 'cannot finish'}: ${(ran.stdout + ran.stderr).slice(0, 400)}`);
      same(pendingIds(nextSectionLines(fs.readFileSync(hubFile, 'utf8'))), receivable ? ['n1', 'k1'] : ['n1'], `1540 (${label}): the pointers every reader sees after receive`);
      same(await statusQueue(w), receivable ? ['n1', 'k1'] : ['n1'], `1540 (${label}): hub status's Run queue after receive`);
    } finally { await w.dispose(); }
  }
}

async function section1541(): Promise<void> {
  // kickoffs/s213-r5 row 3: an appended pointer lands on a shown line right after the last item's last line, or the
  // append is refused when ## Next ends inside a fence that is never closed.
  const { nextSectionLines } = await import('../../src/hubedit.ts');
  const w = await letterWorkspace('s213r5-append-point');
  try {
    const hub = path.join(w.ws, 'collection', 'projects', 'first', '_project.md');
    const original = fs.readFileSync(hub, 'utf8');
    const setNext = (lines: string[]) => fs.writeFileSync(hub, original.replace(/^## Next[ \t]*\r?\n[\s\S]*$/m, `## Next\n\n${lines.join('\n')}\n\n## Later\n\nLater text.\n`));
    const pointer = runPointer('first', 'a9', ' (appended)');
    const append = () => w.cli(0, ['hub', 'edit', 'first', '--mode', 'append-section', '--section', 'Next', '--content', pointer, '--json']);
    const cases: [string, string[], string][] = [
      ['a fenced example with a blank line inside the last item, prose after',
        ['- [x] Run a1: [[projects/first/kickoffs/a1]] (done)', '  ```', '  example line', '', '  more example', '  ```', '', 'Some prose after the list.'], '  ```'],
      ['an ordinary item with an indented continuation line, prose after',
        ['- [x] Run a1: [[projects/first/kickoffs/a1]] (done)', '  continued on a second line', '', 'Some prose after the list.'], '  continued on a second line'],
    ];
    for (const [label, body, lastLine] of cases) {
      setNext(body);
      const ran = append();
      equal(ran.exit, 0, `1541 (${label}): the append is accepted: ${(ran.stdout + ran.stderr).slice(0, 300)}`);
      const lines = fs.readFileSync(hub, 'utf8').split(/\r?\n/);
      const at = lines.indexOf(pointer);
      check(at > 0 && lines[at - 1] === lastLine, `1541 (${label}): the pointer follows the item's last line '${lastLine}': ${JSON.stringify(lines.slice(Math.max(0, at - 3), at + 3))}`);
      check(lines.indexOf('Some prose after the list.') > at, `1541 (${label}): the pointer lands before the prose`);
      check(nextSectionLines(fs.readFileSync(hub, 'utf8')).includes(pointer), `1541 (${label}): the pointer is on a shown line`);
    }
    // A ## Next holding only an unclosed fence: no shown place to append, so it is refused, naming the fence and the remedy.
    setNext(['```', '- [ ] Run x1: [[projects/first/kickoffs/x1]] (shown as an example)']);
    const before = fs.readFileSync(hub, 'utf8');
    const refused = append();
    const said = refused.stdout + refused.stderr;
    check(refused.exit !== 0 && said.includes('ends inside a fence that is never closed') && said.includes("opened by '```'") && said.includes('Close the fence'),
      `1541 (an unclosed fence): the append is refused naming the fence and closing it as the remedy: ${refused.exit} ${said.slice(0, 400)}`);
    equal(fs.readFileSync(hub, 'utf8'), before, '1541 (an unclosed fence): nothing was written');
    const preflight = w.cli(0, ['hub', 'edit', 'first', '--mode', 'append-section', '--section', 'Next', '--content', pointer, '--preflight', '--json']);
    check(preflight.exit !== 0 && (preflight.stdout + preflight.stderr).includes('never closed'), `1541 (an unclosed fence): --preflight refuses too: ${preflight.exit}`);
  } finally { await w.dispose(); }
}

async function section1520(): Promise<void> {
  // kickoffs/s213 row 27 (s213-r5 row 5): read_open_project_briefing returns today's briefing, then hub status for the Hub.
  const w = await letterWorkspace('s213r5-briefing-status');
  try {
    equal(w.cli(0, ['hub', 'edit', 'first', '--mode', 'append-section', '--section', 'Next', '--content', runPointer('first', 'q1'), '--json']).exit, 0, '1520: a pointer is queued');
    const briefing = () => {
      const ran = w.cli(0, ['mcp', 'call', 'read_open_project_briefing', '--slug', 'first', '--seat', 'first']);
      let text = '';
      try { text = String((JSON.parse(ran.stdout) as { result?: { content?: { text?: string }[] } }).result?.content?.[0]?.text ?? ''); } catch { text = ''; }
      return { exit: ran.exit, stdout: text, stderr: ran.stderr + (text ? '' : ran.stdout) };
    };
    const today = 'These are recorded project connections only; no additional Books were opened automatically.';
    const open = briefing();
    const text = open.stdout;
    check(open.exit === 0 && text.startsWith('Project return briefing - first') && text.includes(today), `1520: today's briefing comes first: ${open.exit} ${(text + open.stderr).slice(0, 400)}`);
    const live = text.indexOf('projects/first: live state, read now');
    check(live > text.indexOf(today), `1520: the live state follows the briefing under its own heading: ${text.slice(0, 600)}`);
    check(text.includes('Run queue') && text.includes('1. Run q1 (the one to open)'), `1520: the status lines are there (the queue): ${text.slice(live, live + 600)}`);
    check(/Letters\n {2}\d+ open for first/.test(text), `1520: with letters open, the letters line has no closed note: ${text.slice(live, live + 800)}`);
    // The Desk limits are hub status's own: with the letters Book closed, a count only, saying so.
    equal(w.cli(0, ['desk', 'close', 'book', 'letters', '--seat', 'first']).exit, 0, '1520: the letters Book closes');
    const closed = briefing().stdout;
    check(closed.includes('letters: closed on this Desk;') && closed.startsWith('Project return briefing - first'), `1520: a closed letters Book reads as a count and says so: ${closed.slice(closed.indexOf('live state'), closed.indexOf('live state') + 800)}`);
    // A failing part of the status: the train register cannot be read. The briefing still returns, the part names why.
    fs.mkdirSync(path.join(w.ws, 'internal', 'train'), { recursive: true });
    fs.writeFileSync(path.join(w.ws, 'internal', 'train', 'register.json'), 'not a register');
    const failing = briefing();
    check(failing.exit === 0 && failing.stdout.startsWith('Project return briefing - first') && failing.stdout.includes(today), `1520: a failing status part still returns the briefing: ${failing.exit} ${(failing.stdout + failing.stderr).slice(0, 400)}`);
    check(failing.stdout.includes('train: unreadable:') && failing.stdout.includes('1. Run q1 (the one to open)'), `1520: the failing part is one line, and the rest still shows: ${failing.stdout.slice(failing.stdout.indexOf('live state'), failing.stdout.indexOf('live state') + 800)}`);
  } finally { await w.dispose(); }
}

async function section1521(): Promise<void> {
  // kickoffs/s213 row 28 (s213-r5 row 6): a catalog of 26 active Hubs is ranked whole, and at most five come back.
  const w = await letterWorkspace('s213r5-catalog-ceiling');
  try {
    for (let n = 1; n <= 24; n++) equal(w.cli(0, ['hub', 'new', `garden-${n}`, '--title', `Garden ${n}`, '--purpose', `Keep garden plot ${n} weeded.`, '--json']).exit, 0, `1521: Hub garden-${n} is made`);
    const catalog = fs.readFileSync(path.join(w.ws, 'collection', 'projects', 'README.md'), 'utf8');
    const entries = (catalog.match(/^\s*-\s+\[\[projects\/[a-z0-9-]+\/_project\|[^\]]+\]\]\s*$/gm) ?? []).length;
    check(entries >= 26, `1521: the active catalog lists 26 entries or more: ${entries}`);
    const ran = w.cli(0, ['mcp', 'call', 'suggest_active_projects', '--query', 'garden', '--seat', 'first']);
    let text = '';
    try { text = String((JSON.parse(ran.stdout) as { result?: { content?: { text?: string }[] } }).result?.content?.[0]?.text ?? ''); } catch { text = ''; }
    check(ran.exit === 0 && text.startsWith('# Active Project suggestions') && !/more than 25/.test(ran.stdout + ran.stderr), `1521: 26 entries are ranked, not refused: ${ran.exit} ${(ran.stdout + ran.stderr).slice(0, 400)}`);
    const shown = text.split('\n').filter(line => /^- Garden \d+ \[garden-\d+\]: matched garden\.$/.test(line)).length;
    equal(shown, 5, `1521: at most five suggestions come back: ${text.slice(0, 600)}`);
  } finally { await w.dispose(); }
}

async function section1539(): Promise<void> {
  // hub-template-placeholders (s213-r5 row 8): a new Hub starts with no placeholder text to remove, the same from local
  // hub new and from New-ProjectHub.ps1, and its first real Next action is the only pointer every reader sees.
  const { nextSectionLines, removeFrontmatter } = await import('../../src/hubedit.ts');
  const placeholders = ['Replace this line.', 'Add the next useful action.', 'Describe what this project is for.'];
  const w = await letterWorkspace('s213r5-no-placeholders');
  try {
    for (const dev of [false, true]) {
      const slug = dev ? 'fresh-dev' : 'fresh';
      equal(w.cli(0, ['hub', 'new', slug, '--title', 'Fresh', ...(dev ? ['--dev'] : []), '--json']).exit, 0, `1539 (dev ${dev}): hub new makes the Hub`);
      const local = removeFrontmatter(fs.readFileSync(path.join(w.ws, 'collection', 'projects', slug, '_project.md'), 'utf8').replace(/^﻿/, '')).replace(/\r\n/g, '\n');
      for (const text of placeholders) check(!local.includes(text), `1539 (dev ${dev}): hub new's Hub holds no '${text}'`);
      check(/^## Next\n\n<!-- [^\n]+ -->\n/m.test(local) && /^## Purpose\n\n<!-- [^\n]+ -->\n/m.test(local), `1539 (dev ${dev}): the empty Purpose and Next keep their guidance as a comment: ${local.slice(0, 400)}`);
      check(local.includes('Orientation and open items only.') && local.includes('remove a pointer when its decision is superseded') === dev, `1539 (dev ${dev}): the guidance text stays`);
      // The byte-for-byte comparison with New-ProjectHub.ps1's body, run through PowerShell, retired (kickoffs/s225).
    }
    // Explicit purpose and actions are kept as given.
    equal(w.cli(0, ['hub', 'new', 'given', '--title', 'Given', '--purpose', 'Grow beans.', '--next-action', 'Plant the beans.', '--json']).exit, 0, '1539: hub new with a purpose and an action');
    const given = fs.readFileSync(path.join(w.ws, 'collection', 'projects', 'given', '_project.md'), 'utf8');
    check(/^## Purpose\r?\n\r?\nGrow beans\.\r?\n/m.test(given) && /^## Next\r?\n\r?\n- \[ \] Plant the beans\.\r?\n/m.test(given), `1539: the given purpose and action are kept: ${given.slice(0, 500)}`);
    // The fixture's own Hub was made by hub new: its first real action is the only pointer hub edit and receive see.
    const hub = path.join(w.ws, 'collection', 'projects', 'first', '_project.md');
    for (const text of placeholders) check(!fs.readFileSync(hub, 'utf8').includes(text), `1539: the fixture Hub holds no '${text}'`);
    equal(w.cli(0, ['hub', 'edit', 'first', '--mode', 'append-section', '--section', 'Next', '--content', runPointer('first', 'a1'), '--json']).exit, 0, '1539: the first real pointer is accepted');
    same(nextSectionLines(fs.readFileSync(hub, 'utf8')).filter(line => /^- \[[ xX]\] /.test(line)), [runPointer('first', 'a1')], '1539: the first real pointer is the only item in Next');
    const second = w.cli(0, ['hub', 'edit', 'first', '--mode', 'append-section', '--section', 'Next', '--content', runPointer('first', 'a2'), '--json']);
    check(second.exit !== 0 && (second.stdout + second.stderr).includes(`this edit would leave 2: ${runPointer('first', 'a1')} | ${runPointer('first', 'a2')}.`), `1539: hub edit counts exactly a1 and the new a2: ${(second.stdout + second.stderr).slice(0, 400)}`);
    equal(w.cli(0, ['hub', 'edit', 'first', '--mode', 'check-item', '--section', 'Next', '--match-text', 'Run a1:', '--json']).exit, 0, '1539: Run a1 is ticked');
    const { letter } = await fileKickoffLetter(w, 'k1', kickoffText('k1'));
    const ran = w.cli(0, ['kickoff', 'receive', letter, '--json']);
    check(ran.exit === 0 && w.json(ran)['status'] === 'received', `1539: receive on a fresh Hub finishes: ${(ran.stdout + ran.stderr).slice(0, 400)}`);
    same(nextSectionLines(fs.readFileSync(hub, 'utf8')).filter(line => /^- \[ \] /.test(line)).map(line => /Run ([^:]+):/.exec(line)?.[1]), ['k1'], '1539: the received k1 is the only pending pointer');
  } finally { await w.dispose(); }
}

async function section1522(): Promise<void> {
  // Both kernel Hub templates put the short-pointer guidance in Now.
  const { projectRootBody } = await import('../../src/collection.ts');
  const sentence = 'On a dev Hub each item is a short pointer to its record; `hub status` shows the live state.';
  for (const dev of [false, true]) {
    const input = { title: 'Seed Check', purpose: 'Compare the seeds.', actions: ['Take the next step.'], dev };
    const kernel = projectRootBody(input.title, input.purpose, input.actions, dev);
    const nowOf = (body: string) => /^## Now\n\n([\s\S]*?)\n\n## Next$/m.exec(body)?.[1] ?? '';
    check(nowOf(kernel).includes(sentence), `1522 (dev ${dev}): the kernel's Now seed holds the sentence: ${nowOf(kernel).slice(-200)}`);
  }

}

async function section1543(): Promise<void> {
  // kickoffs/s213-r6 row 2: the dev seed's Decisions template line is a comment, as every placeholder a reader must remove
  // is (s213-r5 row 8).
  const { projectRootBody } = await import('../../src/collection.ts');
  const { shownText, toLines } = await import('../../src/hubedit.ts');
  const template = '- **<date> -- <what was decided>.** <where its record lives>';
  const decisionsOf = (body: string) => /^## Decisions\n\n([\s\S]*)$/m.exec(body)?.[1] ?? '';
  const input = { title: 'Seed Check', purpose: 'Compare the seeds.', actions: ['Take the next step.'], dev: true };
  const kernel = projectRootBody(input.title, input.purpose, input.actions, true);
  const decisions = decisionsOf(kernel);
  check(decisions.includes('Settled ground, as one-line pointers.'), '1543: the kernel\'s dev seed has its ## Decisions: ' + kernel.slice(-300));
  const shown = shownText(toLines(decisions)).filter((line): line is string => line !== null);
  check(!shown.some(line => line.startsWith('- **<')), '1543: no shown line of the seed\'s ## Decisions is a template item: ' + JSON.stringify(shown));
  check(decisions.includes(`<!-- ${template} -->`), '1543: the template line is kept as a comment: ' + decisions.slice(0, 300));
  check(shown.some(line => line.startsWith('Pointers only:')), '1543: the guidance text stays shown');

}

async function section1544(): Promise<void> {
  // kickoffs/s214 row 1: a Claude Code builder has no checkpoint hook (only Codex registers one, ADR 0079), so it records
  // its closeout by command. The builder does by hand what Codex's hook does:
  // each Hub write's answer goes to `checkpoint observe` as one tool result, then `checkpoint request closeout --harness
  // claude`, then `checkpoint check closeout` with the answer's ```closeout block on standard input.
  const { seatClaimField } = await import('../../src/seatclaim.ts');
  const w = await letterWorkspace('s214-claude-closeout');
  try {
    const { readSeatRegistry } = await import('../../src/desk.ts');
    const seatId = readSeatRegistry(path.join(w.ws, '.claude')).find(row => row.seat === 'first')!.seatId;
    const session = '14000000-0000-4000-8000-000000000001';
    w.activity('first', {});
    const closeoutFile = path.join(w.ws, 'internal', 'checkpoints', seatId, `${session}.json`);
    const home = path.join(w.root, 'home');
    const token = seatClaimField(path.join(w.ws, '.claude'), 'first', 'token') ?? '';
    check(token !== '', '1544: the fixture seat holds a claim token, as a launched seat does');
    // The builder's own environment: the launcher hands it the claim token, so no agent id is needed.
    const builder = (args: string[], input?: string) => runCli([...args, '--seat', 'first', '--workspace', w.ws], { cwd: w.root,
      env: { HOME: home, USERPROFILE: home, APPDATA: home, LOCALAPPDATA: home, CODEX_HOME: home, LIBRARY_WORKSPACE: '',
        LIBRARY_WORKSPACES: path.join(w.root, 'reg'), LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: token, DESKPOST_ASSISTANT: 'claude',
        CLAUDE_CODE_SESSION_ID: session, CODEX_THREAD_ID: session,
        CLAUDE_PID: '', AI_LIBRARY_MCP_URL: '', AI_LIBRARY_PROJECT_ID: '', LIBRARY_SHARED_COLLECTION_ROOT: '' },
      ...(input === undefined ? {} : { input }) });
    // The attempt page, written with a real Hub write whose answer the builder then hands to observe.
    const body = path.join(w.root, 'a1.md');
    fs.writeFileSync(body, '# f1 attempt 1\n\n## Run\n\n- State: done.\n\n## Handback\n\nOutcome: pushed\nRan: kickoffs/f1 r1\n');
    const write = ['hub', 'edit', 'first', '--mode', 'new-page', '--page', 'notes/2026-11-17-f1-a1', '--content-path', body, '--json'];
    const written = builder(write);
    equal(written.exit, 0, '1544: the attempt page is written: ' + written.stderr);
    const observed = builder(['checkpoint', 'observe', '--conversation', session],
      JSON.stringify({ tool_name: 'Bash', tool_use_id: 'toolu_1544_a1', session_id: session, tool_input: { command: `deskpost ${write.join(' ')}` }, tool_response: { stdout: written.stdout } }));
    equal(observed.exit, 0, '1544: checkpoint observe takes the write: ' + observed.stderr);
    const requested = builder(['checkpoint', 'request', 'closeout', '--conversation', session, '--harness', 'claude']);
    equal(requested.exit, 0, '1544: checkpoint request closeout --harness claude runs: ' + requested.stderr);
    let prompt = '';
    try { prompt = String(JSON.parse(requested.stdout)['prompt'] ?? ''); } catch { prompt = ''; }
    check(prompt.startsWith('Closeout before /clear.') && prompt.includes('```closeout'), '1544: the request gives the closeout steps and block: ' + prompt.slice(0, 200));
    const answer = ['Closeout done.', '```closeout', 'reports: none: no Library command failed', 'book letters: nothing new: read only',
      'hub first: updated notes/2026-11-17-f1-a1', '```', ''].join('\n');
    const checked = builder(['checkpoint', 'check', 'closeout', '--conversation', session], answer);
    equal(checked.exit, 0, '1544: checkpoint check closeout runs: ' + checked.stderr);
    let state: Record<string, unknown> = {};
    try { state = JSON.parse(checked.stdout); } catch { state = {}; }
    check(state['closeout'] === 'done' && typeof state['closedOutAt'] === 'number', '1544: the closeout is recorded done: ' + JSON.stringify({ closeout: state['closeout'], gaps: state['gaps'] }));
    // The program records its own writer, so removing checkpoint observations still leaves a checked closeout.
    fs.rmSync(closeoutFile, { force: true });
    builder(['checkpoint', 'request', 'closeout', '--conversation', session, '--harness', 'claude']);
    const bare = builder(['checkpoint', 'check', 'closeout', '--conversation', session], answer);
    let bareState: Record<string, unknown> = {};
    try { bareState = JSON.parse(bare.stdout); } catch { bareState = {}; }
    check(bareState['closeout'] === 'done', '1544: without observe the ledger still closes out: ' + JSON.stringify(bareState['gaps']));
  } finally { await w.dispose(); }
}

async function section1545(): Promise<void> {
  // kickoffs/s214 row 2 (train hub-preflight-size): the answer hub edit gives when it writes never prints whole sections. At
  // 76f034a9 it already held none of the five text fields (none since the port, ca59c7aa), so this is a regression pin
  // (standing answer 9); the preview keeps every field, since sections 13, 202, 256, 527 and 1451 read them there.
  const w = await letterWorkspace('s214-apply-size');
  try {
    const filler = Array.from({ length: 400 }, (_, i) => `- Note ${String(i).padStart(3, '0')}: ${'a long history line kept for size '.repeat(3)}`);
    const big = path.join(w.root, 'big.md');
    fs.writeFileSync(big, filler.join('\n') + '\n');
    w.json(w.cli(0, ['hub', 'edit', 'first', '--mode', 'add-section', '--section', 'Log', '--content-path', big, '--json']));
    const hubFile = path.join(w.ws, 'collection', 'projects', 'first', '_project.md');
    const logSize = Buffer.byteLength(/^## Log\n[\s\S]*?(?=^## |(?![\s\S]))/m.exec(fs.readFileSync(hubFile, 'utf8').replace(/\r\n/g, '\n'))?.[0] ?? '', 'utf8');
    check(logSize > 40 * 1024, `1545: the fixture section holds over 40 KB (${logSize} bytes)`);
    const edit = ['hub', 'edit', 'first', '--mode', 'append-section', '--section', 'Log', '--content', '- [ ] Note 400: one more line.'];
    const preview = w.cli(0, [...edit, '--preflight', '--json']);
    equal(preview.exit, 0, '1545: the preview runs: ' + preview.stderr);
    let plan: Record<string, unknown> = {};
    try { plan = JSON.parse(preview.stdout); } catch { plan = {}; }
    const shown = w.cli(0, [...edit, '--preflight', '--show-sections', '--json']);
    let full: Record<string, unknown> = {};
    try { full = JSON.parse(shown.stdout); } catch { full = {}; }
    check(shown.exit === 0 && String(full['section_after'] ?? '').includes('- [ ] Note 400: one more line.')
      && ['section_before', 'section_body_before', 'section_after'].every(field =>
        typeof full[field] === 'string' && plan[field] === null && typeof plan[field + '_summary'] === 'object'),
    '1545: the preview summarizes all three large section fields and --show-sections returns their text');
    const applied = w.cli(0, [...edit, '--plan-id', String(plan['plan_id'] ?? ''), '--json']);
    equal(applied.exit, 0, '1545: the append writes: ' + applied.stderr);
    const bytes = Buffer.byteLength(applied.stdout, 'utf8');
    check(bytes < 4 * 1024, `1545: the apply answers in under 4 KB (${bytes} bytes)`);
    let answer: Record<string, unknown> = {};
    try { answer = JSON.parse(applied.stdout); } catch { answer = {}; }
    equal(answer['status'], 'written', '1545: the apply says written');
    for (const field of ['section_before', 'section_body_before', 'section_after', 'item_before', 'item_after']) {
      check(!(field in answer), `1545: the apply answer holds no ${field}`);
    }
    check(typeof answer['written_sha256'] === 'string' && typeof answer['journal'] === 'string', '1545: the apply still gives its hash and journal');
    // An item edit on the same big section: its preview holds the item, its apply neither the item nor the section.
    const tick = ['hub', 'edit', 'first', '--mode', 'check-item', '--section', 'Log', '--match-text', 'Note 400:'];
    const tickPreview = w.cli(0, [...tick, '--preflight', '--json']);
    let tickPlan: Record<string, unknown> = {};
    try { tickPlan = JSON.parse(tickPreview.stdout); } catch { tickPlan = {}; }
    check(String(tickPlan['item_after'] ?? '').startsWith('- [x] Note 400:'), '1545: the item preview holds item_after: ' + tickPreview.stdout.slice(0, 200) + tickPreview.stderr);
    const ticked = w.cli(0, [...tick, '--json']);
    let item: Record<string, unknown> = {};
    try { item = JSON.parse(ticked.stdout); } catch { item = {}; }
    check(ticked.exit === 0 && item['status'] === 'written' && Buffer.byteLength(ticked.stdout, 'utf8') < 4 * 1024
      && ['section_before', 'section_body_before', 'section_after', 'item_before', 'item_after'].every(field => !(field in item)),
      '1545: the item edit\'s apply answers in under 4 KB with none of the five fields: ' + ticked.stdout.slice(0, 300) + ticked.stderr);

    // kickoffs/s260 row 1 (train ledger-journal-terminal-writer-hub): each Hub edit journal names the invocation that wrote it.
    // Two verified journals for the same seat and Hub: an assistant's write, then a plain terminal's write to another page.
    const { seatClaimField } = await import('../../src/seatclaim.ts');
    const token = seatClaimField(path.join(w.ws, '.claude'), 'first', 'token') ?? '';
    check(token !== '', '1545: the fixture seat holds a claim token');
    const session = '14000000-0000-4000-8000-000000000260';
    const home = path.join(w.root, 'home');
    // Both conversation variables are always given, so this test's own session can never leak into the plain terminal.
    const as = (conversation: string, args: string[]) => runCli([...args, '--seat', 'first', '--workspace', w.ws, '--json'], { cwd: w.root,
      env: { HOME: home, USERPROFILE: home, APPDATA: home, LOCALAPPDATA: home, CODEX_HOME: home, LIBRARY_WORKSPACE: '',
        LIBRARY_WORKSPACES: path.join(w.root, 'reg'), LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: token, DESKPOST_ASSISTANT: 'claude',
        CLAUDE_CODE_SESSION_ID: conversation, CODEX_THREAD_ID: '', CLAUDE_PID: '', AI_LIBRARY_MCP_URL: '', AI_LIBRARY_PROJECT_ID: '',
        LIBRARY_SHARED_COLLECTION_ROOT: '' } });
    const result = (ran: ReturnType<typeof runCli>, what: string): Record<string, any> => {
      equal(ran.exit, 0, `1545: ${what}: ${ran.stderr}`);
      try { return JSON.parse(ran.stdout); } catch { return {}; }
    };
    const other = path.join(w.root, 's260-other.md');
    fs.writeFileSync(other, '# Other\n\n## Notes\n\nFirst text.\n');
    result(as('', ['hub', 'edit', 'first', '--mode', 'new-page', '--page', 'notes/s260-other', '--content-path', other]), 'the other page is made');
    const replaced = path.join(w.root, 's260-replaced.md');
    fs.writeFileSync(replaced, 'Replaced text.\n');
    // A gated replace-section writes a complete journal whose undo block verifies the page's bytes: the evidence the ledger adopts.
    const replace = (conversation: string, page: string, section: string): Record<string, any> => {
      const edit = ['hub', 'edit', 'first', '--mode', 'replace-section', '--page', page, '--section', section, '--content-path', replaced];
      const plan = result(as(conversation, [...edit, '--preflight']), `${page} preview`);
      const done = result(as(conversation, [...edit, '--user-confirmed', '--plan-id', String(plan['plan_id'])]), `${page} write`);
      try { return JSON.parse(fs.readFileSync(path.join(w.ws, ...String(done['journal']).split('/')), 'utf8').replace(/^\uFEFF/, '')); }
      catch { return {}; }
    };
    const assistant = replace(session, '_project', 'Purpose');
    const terminal = replace('', 'notes/s260-other', 'Notes');
    for (const [who, journal, page] of [['assistant', assistant, '_project'], ['terminal', terminal, 'notes/s260-other']] as const) {
      // Verified as the ledger verifies it (kernel/src/checkpoint.ts, completedLedgerJournal): the undo block names the page
      // written, and its after hash is the SHA-256 of the bytes now saved there.
      const file = `collection/projects/first/${page}.md`, undo = journal['undo']?.['paths'] ?? [];
      const saved = createHash('sha256').update(fs.readFileSync(path.join(w.ws, ...file.split('/')))).digest('hex');
      check(journal['state'] === 'complete' && journal['operation'] === 'project-edit' && journal['project_slug'] === 'first'
        && journal['page_path'] === `projects/first/${page}.md` && journal['undo']?.['written_by_seat'] === 'first'
        && undo.length === 1 && undo[0]?.['path'] === file && undo[0]?.['after_sha256'] === saved,
        `1545: the ${who}'s journal is a verified Hub edit journal of seat first for ${page}: ` + JSON.stringify({ ...journal, previous_body: undefined, saved }).slice(0, 500));
    }
    const a = assistant['invocation'] ?? {}, t = terminal['invocation'] ?? {};
    check(a['claude_session'] === session && a['codex_thread'] === null && Number.isSafeInteger(a['process_id'])
      && typeof a['process_started_utc'] === 'string' && !Number.isNaN(Date.parse(a['process_started_utc'])),
      '1545: the assistant\'s journal names its own invocation: ' + JSON.stringify(a));
    check(t['claude_session'] === null && t['codex_thread'] === null && Number.isSafeInteger(t['process_id'])
      && typeof t['process_started_utc'] === 'string',
      '1545: the plain terminal\'s journal names no conversation: ' + JSON.stringify(t));
    check(t['process_id'] !== a['process_id'] || t['process_started_utc'] !== a['process_started_utc'],
      '1545: the plain terminal\'s journal does not carry the assistant\'s process: ' + JSON.stringify({ a, t }));
    // A value the ledger would not accept as a conversation id is never stamped as one.
    const { journalInvocation } = await import('../../src/hubedit.ts');
    same(journalInvocation({ CLAUDE_CODE_SESSION_ID: 'not an id', CODEX_THREAD_ID: '-leading' }),
      { ...journalInvocation({}), claude_session: null, codex_thread: null }, '1545: an id the ledger refuses stamps null');
    // kickoffs/s293 row 3 (Report 2026-12-20): the section's own text with blank lines before it previews no change.
    const padded = path.join(w.root, 's293-padded.md');
    fs.writeFileSync(padded, '\n\nReplaced text.\n');
    const same293 = result(as('', ['hub', 'edit', 'first', '--mode', 'replace-section', '--page', 'notes/s260-other', '--section', 'Notes', '--content-path', padded, '--preflight']), 'the padded preview');
    check(same293['unchanged'] === true && same293['added_lines'] === 0 && same293['removed_lines'] === 0 && same293['current_sha256'] === same293['proposed_sha256'],
      '1545 s293: leading blank lines counted as a change: ' + JSON.stringify({ unchanged: same293['unchanged'], added: same293['added_lines'], removed: same293['removed_lines'] }));
  } finally { await w.dispose(); }
}

async function section1546(): Promise<void> {
  // kickoffs/s214 row 4 (train hub-tidy-journal-milliseconds): a tidy rolled back and retried in the same second works. The
  // journal is created exclusively and its name held seconds only, so the retry's journal name was the rolled-back one's.
  const tidyModule: Record<string, unknown> = await import('../../src/hubtidy.ts');
  const { seatClaimField } = await import('../../src/seatclaim.ts');
  const stampOf = tidyModule['tidyJournalStamp'] as ((now: Date) => string) | undefined;
  check(typeof stampOf === 'function', '1546: hubtidy.ts gives the journal stamp as tidyJournalStamp');
  if (typeof stampOf === 'function') {
    // A fixed clock: two moments in one second.
    const first = stampOf(new Date('2026-11-18T18:00:00.100Z'));
    const retry = stampOf(new Date('2026-11-18T18:00:00.900Z'));
    equal(first, '20261118-180000100', '1546: the stamp holds the date, the time and the milliseconds');
    check(first !== retry, `1546: two tidies in the same second get two journal names: ${first} and ${retry}`);
  }
  const w = await letterWorkspace('s214-tidy-retry');
  try {
    w.json(w.cli(0, ['hub', 'edit', 'first', '--mode', 'append-section', '--section', 'Now', '--content', '- [x] Finished thing one.', '--json']));
    const journals = () => fs.readdirSync(path.join(w.ws, 'internal', 'publication-journals')).filter(name => name.startsWith('project-tidy-first-hub-'));
    const preview = w.json(w.cli(0, ['hub', 'tidy', 'first', '--preflight', '--json']));
    const apply = ['hub', 'tidy', 'first', '--user-confirmed', '--plan-id', String(preview['plan_id'] ?? ''), '--json'];
    const rolled = runCli([...apply, '--workspace', w.ws], { cwd: w.root, env: { HOME: path.join(w.root, 'home'), USERPROFILE: path.join(w.root, 'home'),
      APPDATA: path.join(w.root, 'home'), LOCALAPPDATA: path.join(w.root, 'home'), LIBRARY_WORKSPACES: path.join(w.root, 'reg'), LIBRARY_SEAT: 'first',
      LIBRARY_SEAT_CLAIM: seatClaimField(path.join(w.ws, '.claude'), 'first', 'token') ?? '', DESKPOST_ASSISTANT: 'claude',
      LIBRARY_HUB_TIDY_FAULT: 'readback', CLAUDE_PID: '', LIBRARY_WORKSPACE: '', CODEX_HOME: path.join(w.root, 'home') } });
    check(rolled.exit !== 0 && (rolled.stdout + rolled.stderr).includes('the page was restored'), '1546: the readback fault rolls the tidy back: ' + (rolled.stdout + rolled.stderr).slice(0, 300));
    equal(journals().length, 1, '1546: the rolled-back tidy left one journal');
    // The retry, at once: the same plan, so with a seconds-only name it collided with the rolled-back journal.
    const retried = w.cli(0, apply);
    check(retried.exit === 0 && (retried.stdout + retried.stderr).includes('"written"'), '1546: the retry finishes: ' + (retried.stdout + retried.stderr).slice(0, 300));
    const names = journals();
    equal(names.length, 2, '1546: the retry wrote a second journal: ' + names.join(', '));
    check(names.every(name => /-\d{8}-\d{9}-[0-9a-f]{8}\.json$/.test(name)), '1546: each journal name holds milliseconds: ' + names.join(', '));
  } finally { await w.dispose(); }
}

async function section1547(): Promise<void> {
  const w = await letterWorkspace('w35-shown-items');
  try {
    const comment = ['<!-- an example: ``` -->', '<!--', '```', '-->'];
    const fixture = closeFixture(w, [
      '```text', '- [x] Example', '```', '',
      ...comment, '- [x] Done item', '- [ ] Open item',
    ], []);
    const tidy = w.json(w.cli(0, ['hub', 'tidy', 'first', '--preflight', '--json']));
    same(tidy?.['moved']?.map((item: { label: string }) => item.label), ['Done item'], '1547: tidy selects only the shown ticked item');
    const desk = w.json(w.cli(0, ['desk', '--json']));
    equal(desk?.['hub_pages']?.find((page: { hub: string; page: string }) => page.hub === 'first' && page.page === '_project')?.ticked_now,
      1, '1547: Desk counts only the shown ticked item');
    const close = fixture.close('Open item', ['--preflight']);
    equal(close.exit, 0, '1547: close-item finds Open item: ' + close.stdout.slice(0, 260) + close.stderr);
    const hidden = fixture.close('Example', ['--preflight']);
    check(hidden.exit !== 0 && (hidden.stdout + hidden.stderr).includes('No top-level item'), '1547: close-item skips the real fence');
    closeFixture(w, [], []);
    fs.appendFileSync(fixture.root, '\n## Log\n\n' + [...comment, '- [ ] Open log item'].join('\n') + '\n');
    const named = w.cli(0, ['hub', 'tidy', 'first', '--section', 'Log', '--preflight', '--json']);
    check(named.exit !== 0 && (named.stdout + named.stderr).includes('Open log item'), '1547: named tidy refuses and names the unticked item');
  } finally { await w.dispose(); }
}

async function section1548(): Promise<void> {
  const w = await letterWorkspace('w35-section-preview');
  try {
    const fixture = closeFixture(w, [], []);
    const longSection = Array.from({ length: 400 }, () => 'Résumé with enough text for a large section. '.repeat(4).trim()).join('\n');
    fs.appendFileSync(fixture.root, '\n## Log\n\n' + longSection + '\n');
    check(Buffer.byteLength(longSection) > 40 * 1024, '1548: the fixture has over 40 KB of section text');
    const appended = 'One more line.';
    const edit = ['hub', 'edit', 'first', '--mode', 'append-section', '--section', 'Log', '--content', appended];
    const preview = w.cli(0, [...edit, '--preflight', '--json']);
    const compact = w.json(preview);
    const full = w.json(w.cli(0, [...edit, '--preflight', '--show-sections', '--json']));
    const bytes = Buffer.byteLength(preview.stdout);
    check(bytes < 4 * 1024 + Buffer.byteLength(appended), `1548: compact preview is under 4 KB plus the change (got ${bytes} bytes)`);
    equal(compact['plan_id'], full['plan_id'], '1548: the flag leaves the plan id unchanged');
    for (const field of ['section_before', 'section_body_before', 'section_after']) {
      const whole = full[field];
      const expected = field === 'section_before' ? '## Log\n\n' + longSection
        : field === 'section_after' ? '## Log\n\n' + longSection + '\n\n' + appended : longSection;
      equal(whole === expected, true, `1548: --show-sections returns the whole ${field}`);
      equal(compact[field] === null, true, `1548: the compact ${field} is null`);
      if (typeof whole === 'string') {
        same(compact[field + '_summary'], {
          lines: whole.split('\n').length,
          bytes: Buffer.byteLength(whole),
          sha256: createHash('sha256').update(whole).digest('hex'),
        }, `1548: the ${field} summary describes the full text`);
      }
      check(!(field + '_summary' in full), `1548: the full preview omits the ${field} summary`);
    }
    // kickoffs/s293 row 3: a summarized preview says how to see the text in full.
    check(String(compact['sections_summarized'] ?? '').includes('--show-sections'), '1548 s293: the summarized preview does not name --show-sections: ' + JSON.stringify(compact['sections_summarized']));
    check(!('sections_summarized' in full), '1548 s293: the full preview still says it is summarized');
    const help = w.cli(0, ['hub', 'edit', '--help']);
    check((help.stdout + help.stderr).includes('[--preflight [--show-sections]') && (help.stdout + help.stderr).includes('add --show-sections to see it in full'), '1548 s293: hub edit --help does not list --show-sections');
    const before = fixture.rootText();
    const refused = w.cli(0, [...edit, '--show-sections', '--json']);
    check(refused.exit !== 0 && (refused.stdout + refused.stderr).includes('--show-sections requires --preflight'), '1548: the flag requires --preflight');
    check(fixture.rootText() === before, '1548: the refusal leaves the page intact');

    const small = w.json(w.cli(0, ['hub', 'edit', 'first', '--mode', 'append-section', '--section', 'Now',
      '--content', '- [ ] An item', '--preflight', '--json']));
    equal(small['section_after'], '## Now\n\n- [ ] An item', '1548: the small section retains its text');
    check(['section_before', 'section_body_before', 'section_after'].every(field =>
      typeof small[field] === 'string' && !(field + '_summary' in small)), '1548: small fields have text and no summaries');
    check(!('sections_summarized' in small), '1548 s293: a small preview says it is summarized');
  } finally { await w.dispose(); }
}

async function section1549(): Promise<void> {
  const w = await letterWorkspace('w36-kickoff-revisions');
  try {
    const cases: [string, boolean, string[], string][] = [
      ['x1', false, ['x1-r2'], 'pending; newer revision kickoffs/x1-r2 posted'],
      ['x1', false, [], 'pending'],
      ['x1-r2', false, ['x1', 'x1-r3', 'x1-r10', 'x1-r9'], 'pending; newer revision kickoffs/x1-r10 posted'],
      ['x1', true, ['x1-r2'], 'ticked'],
      ['x1', false, ['x10', 'x10-r2'], 'pending'],
    ];
    for (const [id, ticked, others, state] of cases) {
      const fixture = closeFixture(w, [], [`- [${ticked ? 'x' : ' '}] Run ${id}: [[projects/first/kickoffs/${id}]]`]);
      const folder = path.join(path.dirname(fixture.root), 'kickoffs');
      fs.mkdirSync(folder, { recursive: true });
      for (const page of [id, ...others]) fs.writeFileSync(path.join(folder, page + '.md'), `# ${page}\n`);
      const status = await hubStatusOf(w, 0, 'first');
      const line = `kickoffs/${id}: ${state}`;
      equal(status.exit, 0, '1549: hub status runs');
      check(status.lines.some(row => row.group === 'pointers' && row.text === line), '1549: JSON says ' + line);
      check(status.text.split('\n').some(row => row.trim() === line), '1549: terminal says ' + line);
      for (const page of [id, ...others]) fs.unlinkSync(path.join(folder, page + '.md'));
    }
  } finally { await w.dispose(); }
}

async function section1570(): Promise<void> {
  const w = await letterWorkspace('desk-conversation');
  try {
    const state = path.join(w.ws, '.claude');
    const folder = path.join(state, 'seats', 'first');
    const bindingFile = path.join(folder, 'binding.json');
    const binding = fs.readFileSync(bindingFile, 'utf8');
    const activityFile = path.join(folder, 'activity.json');
    const id = '15700000-0000-4000-8000-000000000001';
    const other = '15700000-0000-4000-8000-000000000002';
    const config = path.join(w.root, 'claude');
    const codexHome = path.join(w.root, 'codex');
    const transcripts = path.join(config, 'projects', 'fixture');
    fs.mkdirSync(transcripts, { recursive: true });
    fs.mkdirSync(codexHome);
    const transcript = path.join(transcripts, `${id}.jsonl`);
    const record = (assistant: string) => fs.writeFileSync(activityFile, JSON.stringify({
      seat: 'first', session_id: id, conversation_recorded_utc: '2999-01-01T00:00:00Z', assistant }));
    const { spawnSync } = await import('node:child_process');
    const bin = path.join(w.root, 'bin');
    fs.mkdirSync(bin);
    const image = path.join(bin, process.platform === 'win32' ? 'codex.exe' : 'codex');
    try { fs.linkSync(process.execPath, image); } catch { fs.copyFileSync(process.execPath, image); }
    const token = /^token=([0-9a-f]{32})$/m.exec(fs.readFileSync(path.join(folder, '.claim'), 'utf8').replace(/\r/g, ''))?.[1] ?? '';
    const overview = (vars: Record<string, string> = {}) => {
      const ran = spawnSync(image, [path.join(PROGRAM_ROOT, 'kernel/src/cli.ts'), 'desk', '--workspace', w.ws, '--json'], {
        cwd: w.root, encoding: 'utf8', env: { ...process.env, LIBRARY_WORKSPACE: '', LIBRARY_WORKSPACES: path.join(w.root, 'reg'),
          LIBRARY_SEAT: 'first', LIBRARY_SEAT_CLAIM: token, DESKPOST_LAUNCHER_PID: String(process.pid), CLAUDE_PID: '',
          CLAUDE_CONFIG_DIR: config, CODEX_HOME: codexHome, CLAUDE_CODE_SESSION_ID: '', CODEX_THREAD_ID: '', ...vars } });
      equal(ran.status, 0, `1570: fixture Desk succeeds: ${ran.stderr}`);
      return JSON.parse(ran.stdout)['this_seat'];
    };
    record('codex');
    const codex = overview();
    check(codex.title_status === 'not-read' && codex.entry_action === 'resume', '1570 (a): Codex title is not read and conversation resumes');
    record('claude');
    fs.writeFileSync(transcript, JSON.stringify({ type: 'ai-title', aiTitle: 'first' }) + '\n');
    equal(overview().title_status, 'no-title', '1570 (b): the seat name alone is no title');
    record('codex');
    equal(overview({ CLAUDE_CODE_SESSION_ID: other, CODEX_THREAD_ID: id }).is_this_conversation, true, '1570 (c): Codex uses its own id with both variables set');
    record('claude');
    equal(overview({ CLAUDE_CODE_SESSION_ID: id, CODEX_THREAD_ID: other }).is_this_conversation, true, '1570 (c): Claude still uses its own id');
    const desk = await import('../../src/desk.ts');
    const conversation = await import('../../src/conversation.ts');
    const compare = (label: string) => {
      const shared = conversation.seatConversationRecord(state, 'first');
      same(desk.seatConversationRecord(state, 'first'), { sessionId: shared.session_id, source: shared.source, recordedUtc: shared.recorded_utc }, `1570 (d): record readers agree for ${label}`);
    };
    fs.rmSync(activityFile);
    compare('a binding');
    record('codex');
    compare('a newer launcher record');
    fs.rmSync(bindingFile);
    fs.writeFileSync(activityFile, JSON.stringify({ session_id: 'malformed', conversation_recorded_utc: '2999-01-01T00:00:00Z' }));
    compare('a malformed id');
    fs.rmSync(activityFile);
    compare('no record');
    fs.writeFileSync(bindingFile, binding);
    // (g) The Desk's exported reader keeps damaged bindings visible to its callers.
    fs.writeFileSync(bindingFile, '{ not json');
    for (const activity of [true, false]) {
      if (activity) record('codex');
      else fs.rmSync(activityFile);
      let error = '';
      try { desk.seatConversationRecord(state, 'first'); }
      catch (caught) { error = (caught as Error).message; }
      check(error.includes(bindingFile) && error.includes('not valid JSON'),
        `1570 (g): a damaged binding throws ${activity ? 'beside a valid activity record' : 'alone'}`);
    }
    fs.writeFileSync(bindingFile, binding);
    record('claude');
    fs.writeFileSync(transcript, JSON.stringify({ type: 'custom-title', customTitle: 'The reader chose this title' }) + '\n');
    const custom = overview();
    check(custom.title_status === 'titled' && custom.title === 'The reader chose this title', '1570 (e): a custom title is shown');
    const started = performance.now();
    const source = fs.readFileSync(path.join(PROGRAM_ROOT, 'kernel/src/desk.ts'), 'utf8');
    check(!/seatConversationTitle|seatTranscriptRoot|\.jsonl/.test(source) && /import\s*\{[^}]*seatConversationView[^}]*\}\s*from '\.\/conversation\.ts'/s.test(source), '1570 (f): the Desk imports its conversation reader and defines no transcript reader');
    const elapsed = performance.now() - started;
    console.log(`1570 (f): static conversation reader check took ${elapsed.toFixed(1)} milliseconds.`);
    check(elapsed < 1000, '1570 (f): static check takes less than one second');
  } finally { await w.dispose(); }
}

async function section1571(): Promise<void> {
  const w = await letterWorkspace('moved-book-commands');
  const third = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 600000)'], { stdio: 'ignore', windowsHide: true });
  const cli = (who: number, args: string[]) => who === 2 ? runCli([...args, '--workspace', w.ws], { cwd: w.root,
    env: { LIBRARY_WORKSPACE: '', LIBRARY_WORKSPACES: path.join(w.root, 'reg'), LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '',
      HOME: path.join(w.root, 'home'), USERPROFILE: path.join(w.root, 'home'), APPDATA: path.join(w.root, 'home'),
      LOCALAPPDATA: path.join(w.root, 'home'), CODEX_HOME: path.join(w.root, 'home'), CLAUDE_CONFIG_DIR: path.join(w.root, 'home'),
      CLAUDE_PID: String(third.pid), DESKPOST_ASSISTANT: 'claude' } }) : w.cli(who, args);
  let server: ReturnType<typeof spawn> | undefined;
  try {
    const storage = path.join(w.root, 'server');
    fs.mkdirSync(path.join(storage, 'books'), { recursive: true });
    fs.writeFileSync(path.join(storage, 'books/README.md'), '# Books\n\n## Open a Book\n');
    const portFile = path.join(w.root, 'server.port');
    server = spawn(process.execPath, [path.join(HERE, 'fake-basic-memory.ts'), storage, portFile, '--call-log'], { stdio: 'ignore', windowsHide: true });
    const deadline = Date.now() + 15000;
    while (!fs.existsSync(portFile) || !fs.readFileSync(portFile, 'utf8').trim()) {
      if (Date.now() > deadline) throw new Error('1571: fixture Basic Memory server did not start');
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    const url = `http://127.0.0.1:${fs.readFileSync(portFile, 'utf8').trim()}/mcp`;
    const bm = await import('../../src/basicmemory.ts');
    const session = new bm.McpSession(url, 'selftest-1571');
    await session.initialize();
    const stateFile = path.join(w.ws, 'internal/postbox/state.json');
    fs.mkdirSync(path.dirname(stateFile), { recursive: true });
    fs.writeFileSync(stateFile, JSON.stringify({ schema: 1, url, project_name: 'deskpost',
      project_id: 'aaaaaaaa-1111-4aaa-8aaa-aaaaaaaaaaaa', library_id: 'bbbbbbbb-2222-4bbb-8bbb-bbbbbbbbbbbb',
      library_card: 'Home', server_tools_fingerprint: session.toolsFingerprint, server_tools_proven_fingerprint: session.toolsFingerprint }));
    w.json(cli(0, ['basic-memory', 'setup', '--url', url, '--collection', 'stand-in-collection', '--shared-writes', 'on', '--json']));
    w.json(cli(2, ['hub', 'new', 'third', '--title', 'Third', '--json']));
    const enter = ['seat', 'enter', 'third', '--create', '--project', 'third', '--agent-pid', String(third.pid), '--deadline-seconds', '10'];
    const plan = w.json(cli(2, [...enter, '--preflight']));
    w.json(cli(2, [...enter, '--plan-id', String(plan.plan_id)]));
    const wiki = path.join(w.ws, 'collection/books/demo/wiki');
    fs.mkdirSync(wiki, { recursive: true });
    fs.writeFileSync(path.join(wiki, '_book.md'), '---\ntitle: _book\n---\n\n# Demo\n\n## Purpose\n\nA fixture Book.\n');
    fs.writeFileSync(path.join(wiki, '_index.md'), '---\ntitle: _index\n---\n\n# Demo - Reader Map\n\n- [[books/demo/wiki/_book|Book metadata and limits]]\n- [[books/demo/wiki/start|Start]]\n');
    fs.writeFileSync(path.join(wiki, 'start.md'), '# Start\n\nThe fixture text.\n');
    w.json(cli(0, ['collection', 'rebuild', '--json']));
    for (const [who, seat] of ['first', 'second', 'third'].entries())
      equal(cli(who, ['desk', 'open', 'book', 'demo', '--location', 'collection', '--seat', seat]).exit, 0, `1571: ${seat} opens the collection Book`);
    equal(cli(0, ['desk', 'open', 'book', 'demo', '--location', 'collection', '--seat', 'first']).exit, 0,
      '1571: reopening the already open collection copy succeeds');
    const args = ['shared', 'promote', 'demo', '--seat', 'first'];
    const preview = w.json(cli(0, [...args, '--preflight', '--json']));
    const promoted = w.json(cli(0, [...args, '--user-confirmed', '--plan-id', String(preview.plan_id), '--json']));
    equal(promoted.verdict, 'written', '1571: fixture Book is promoted');
    const overview = (who: number, seat: string) => w.json(cli(who, ['desk', '--seat', seat, '--json']));
    const rows = overview(0, 'first').moved_books_still_open as Record<string, any>[];
    same(rows.map(row => row.seat), ['second', 'third'], '1571: one moved-Book row per holding seat');
    const booksFile = (seat: string) => path.join(w.ws, '.claude/seats', seat, '.open-books');
    for (const row of rows) {
      const who = row.seat === 'second' ? 1 : 2;
      const others = ['first', 'second', 'third'].filter(seat => seat !== row.seat);
      const before = others.map(seat => fs.readFileSync(booksFile(seat), 'utf8'));
      const close = cli(who, String(row.close).split(' ').slice(1));
      equal(close.exit, 0, `1571: printed close succeeds for ${row.seat}: ${close.stderr}`);
      check(!/^books\/demo\r?$/m.test(fs.readFileSync(booksFile(row.seat), 'utf8')), `1571: close removes only ${row.seat}'s old entry`);
      same(others.map(seat => fs.readFileSync(booksFile(seat), 'utf8')), before, '1571: close preserves other seats');
      const open = cli(who, String(row.open).split(' ').slice(1));
      equal(open.exit, 0, `1571: printed open succeeds for ${row.seat}: ${open.stderr}`);
      check((overview(who, row.seat).open_books as Record<string, any>[]).some(book => book.root === 'shared/demo'), `1571: ${row.seat} now holds the shared Book`);
      same(others.map(seat => fs.readFileSync(booksFile(seat), 'utf8')), before, '1571: open preserves other seats');
    }
    check(!('moved_books_still_open' in overview(0, 'first')), '1571: no old entry remains');
    equal(cli(1, ['desk', 'close', 'book', 'demo', '--location', 'shared', '--seat', 'second']).exit, 0,
      '1571: second closes the shared copy');
    const archiveWiki = path.join(w.ws, 'collection/archive/demo/wiki');
    fs.mkdirSync(archiveWiki, { recursive: true });
    fs.writeFileSync(path.join(archiveWiki, '_book.md'), '# Demo archive\n');
    const archiveClose = 'deskpost desk close book demo --location collection --shelf archive';
    equal(cli(1, ['desk', 'open', 'book', 'demo', '--location', 'collection', '--shelf', 'archive', '--seat', 'second']).exit, 0,
      '1571: second opens the archived copy only');
    const miss = cli(1, ['desk', 'close', 'book', 'demo', '--location', 'collection', '--seat', 'second']);
    check(miss.exit !== 0 && (miss.stdout + miss.stderr).includes(archiveClose),
      '1571: the active collection close miss names the exact archive close command');
    equal(cli(1, [...archiveClose.split(' ').slice(1), '--seat', 'second']).exit, 0,
      '1571: the printed command closes the archive');
    const transitions = (who: number, seat: string) =>
      (overview(who, seat).book_open_history as { action: string; root: string }[])
        .filter(event => event.root.endsWith('/demo'))
        .map(({ action, root }) => [action, root]);
    same(transitions(0, 'first'), [
      ['open', 'books/demo'], ['close', 'books/demo'], ['open', 'shared/demo'],
    ], '1571: first records the promotion swap and omits the repeated open');
    same(transitions(1, 'second'), [
      ['open', 'books/demo'], ['close', 'books/demo'], ['open', 'shared/demo'],
      ['close', 'shared/demo'], ['open', 'archive/demo'], ['close', 'archive/demo'],
    ], '1571: second records its own transitions and omits the refused close');
  } finally {
    if (server && server.exitCode === null) {
      const stopped = new Promise<void>(resolve => server!.once('exit', () => resolve()));
      server.kill();
      await stopped;
    }
    if (third.exitCode === null) {
      const stopped = new Promise<void>(resolve => third.once('exit', () => resolve()));
      third.kill();
      await stopped;
    }
    await w.dispose();
  }
}

async function section1572(): Promise<void> {
  const w = await letterWorkspace('upkeep-seat-names');
  try {
    const state = path.join(w.ws, '.claude');
    const desk = await import('../../src/desk.ts');
    const live = desk.readSeatRegistry(state).find(row => row.seat === 'first')!.seatId;
    const retired = '15720000000040008000000000000001';
    const missing = '15720000000040008000000000000002';
    const unnamed = '15720000000040008000000000000003';
    const archive = path.join(w.ws, 'internal/seat-archive/old-fixture');
    fs.mkdirSync(archive, { recursive: true });
    fs.writeFileSync(path.join(archive, 'seat.json'), JSON.stringify({ seat: 'old', seat_id: retired, retired_utc: '2026-01-01T00:00:00Z' }));
    const grant = path.join(w.ws, 'internal/shared-upkeep/demo.json');
    fs.mkdirSync(path.dirname(grant), { recursive: true });
    fs.writeFileSync(grant, JSON.stringify({ seat_ids: [live, retired, missing, unnamed], names: ['first', 'old', 'Remembered'] }));
    fs.appendFileSync(path.join(state, 'seats/first/.open-books'), 'shared/demo\n');
    const view = w.json(w.cli(0, ['desk', '--seat', 'first', '--json']));
    const book = (view.open_books as Record<string, any>[]).find(row => row.root === 'shared/demo');
    equal(book?.maintained_by?.[0], 'first', '1572: a live seat keeps its current name');
    equal(book?.maintained_by?.[1], 'old (retired)', '1572: a retirement record names a retired seat');
    equal(book?.maintained_by?.[2], 'Remembered (unknown seat)', '1572: an unknown seat keeps its recorded name');
    equal(book?.maintained_by?.[3], `${unnamed} (unknown seat)`, '1572: an unknown seat without a name keeps its id');
    equal(book?.maintained_by?.length, 4, '1572: the grant has exactly four names');
  } finally { await w.dispose(); }
}

async function section1574(): Promise<void> {
  const w = await letterWorkspace('w52-pointer-quotes');
  try {
    makeDevHub(w.ws, 'first');
    const root = path.join(w.ws, 'collection/projects/first/_project.md');
    const before = fs.readFileSync(root, 'utf8');
    const short = '- [ ] Vérifier la note';
    const long = '- [ ] ' + 'é'.repeat(130);
    const decision = '- 2026-11-22: Vérifier le dossier';
    const body = ['# First', '', '## Repo', 'Fixture', '', '## Now', short, long, '',
      '## Next', '- [ ] Next without a pointer', '', '## Decisions', decision].join('\n');
    const result = w.cli(0, ['hub', 'edit', 'first', '--mode', 'replace-body', '--content', body, '--preflight', '--json']);
    const message = result.stdout + result.stderr;
    check(result.exit !== 0, '1574: the edit refuses the new pointers');
    for (const [section, quote] of [['Now', short], ['Now', long.slice(0, 120) + '…'],
      ['Next', '- [ ] Next without a pointer'], ['Decisions', decision]]) {
      check(message.split('\n').some(line => line.includes('## ' + section) && line.includes('“' + quote + '”')),
        '1574: refusal quotes each entry in its section: ' + quote + ': ' + message);
    }
    equal(fs.readFileSync(root, 'utf8'), before, '1574: refusal leaves the page untouched');
  } finally { await w.dispose(); }
}

async function section1575(): Promise<void> {
  const w = await letterWorkspace('w52-train-pointers');
  try {
    makeDevHub(w.ws, 'first');
    writeTrain(w.ws, [['known-item', 'open', 'car:one']], null);
    const preview = (text: string) => w.cli(0, ['hub', 'edit', 'first', '--mode', 'append-section', '--section',
      'Now', '--content', '- [ ] ' + text, '--preflight', '--json']);
    const unknown = preview('Waits on `missing-one`');
    const message = unknown.stdout + unknown.stderr;
    check(unknown.exit !== 0 && message.includes("`missing-one` is not in this Library's train register") &&
      message.includes('deskpost train add missing-one ...'), '1575: refusal names the missing id and its repair route');
    const two = preview('Waits on `missing-one` and `missing-two`');
    check(two.exit !== 0 && ['missing-one', 'missing-two'].every(id =>
      (two.stdout + two.stderr).includes('deskpost train add ' + id + ' ...')), '1575: both unknown ids get their repair routes');
    const bare = preview('Waits for a record');
    check(bare.exit !== 0 && (bare.stdout + bare.stderr).includes('names no record'), '1575: bare prose keeps the record advice');
    equal(preview('Waits on `known-item`').exit, 0, '1575: registered id passes');
    equal(preview('See [[projects/first/notes/example]] and `missing-one`').exit, 0, '1575: valid link passes beside an absent id');
  } finally { await w.dispose(); }
}

async function section1576(): Promise<void> {
  const w = await letterWorkspace('w52-item-occurrence');
  try {
    const short = 'Closed items: [[projects/first/notes/history]]';
    const long = short + ' and more';
    const fixture = closeFixture(w, ['- [ ] Same task', '- [ ] Same task'], ['- [ ] Existing Next item']);
    const edit = (args: string[]) => w.cli(0, ['hub', 'edit', 'first', ...args, '--json']);
    const tick = ['--mode', 'check-item', '--section', 'Now', '--match-text', 'Same task'];
    const preview = (args: string[]) => {
      const result = edit([...args, '--preflight']);
      check(result.exit === 0, '1576: preview selects the requested item: ' + result.stdout + result.stderr);
      return result.exit === 0 ? w.json(result) : null;
    };
    const apply = (args: string[], id: unknown) => edit([...args, '--user-confirmed', '--plan-id', String(id)]);
    const ambiguous = edit([...tick, '--preflight']);
    check(ambiguous.exit !== 0 && (ambiguous.stdout + ambiguous.stderr).includes(
      "'Same task' matches 2 items; give text unique to one. Matches begin: - [ ] Same task | - [ ] Same task"),
      '1576: no selector preserves the ambiguity refusal');
    const original = fixture.rootText();
    for (const value of ['0', '-1', '1.5', '3']) {
      const invalid = edit([...tick, '--occurrence', value, '--preflight']);
      const problem = value === '3' ? 'out of range' : 'positive whole number';
      check(invalid.exit !== 0 && (invalid.stdout + invalid.stderr).includes(problem),
        '1576: refuses invalid occurrence ' + value);
    }
    check(edit([...tick, '--match-text', 'another', '--occurrence', '1', '--preflight']).exit !== 0,
      '1576: occurrence and repeated matches cannot be combined');
    for (const order of ['1', '2']) {
      const args = [...tick, '--occurrence', order];
      const plan = preview(args);
      if (!plan) continue;
      equal(plan.item_before, '- [ ] Same task', '1576: checkbox preview locates the block');
      equal(plan.item_after, '- [x] Same task', '1576: checkbox preview describes the change');
      check(apply([...tick, '--occurrence', order === '1' ? '2' : '1'], plan.plan_id).exit !== 0,
        '1576: a plan cannot switch occurrences');
      equal(fixture.rootText(), original, '1576: refused apply writes nothing');
      equal(apply(args, plan.plan_id).exit, 0, '1576: selected checkbox applies');
      const checked = order === '1' ? '- [x] Same task\n- [ ] Same task' : '- [ ] Same task\n- [x] Same task';
      check(fixture.rootText().includes(checked), '1576: ticks just occurrence ' + order);
      const untick = [...args, '--uncheck'];
      const undo = preview(untick);
      if (undo) equal(apply(untick, undo.plan_id).exit, 0, '1576: restores checkbox for the next case');
    }

    const next = ['--section', 'Next'];
    const append = edit(['--mode', 'append-section', ...next, '--content', short + '\n' + long]);
    equal(append.exit, 0, '1576: add two paragraph lines');
    const replace = ['--mode', 'replace-item', ...next, '--match-text', short];
    const duplicate = [...replace, '--occurrence', '1', '--content', long];
    const beforeDuplicate = fixture.rootText();
    const refused = edit([...duplicate, '--preflight']);
    check(refused.exit !== 0 && (refused.stdout + refused.stderr).includes('duplicate'),
      '1576: refuses a replacement identical to a sibling');
    equal(fixture.rootText(), beforeDuplicate, '1576: duplicate refusal writes nothing');
    const noop = preview([...replace, '--occurrence', '1', '--content', short]);
    if (noop) equal(noop.unchanged, true, '1576: the selected item is not its own sibling');
    // kickoffs/s293 row 3 (Report 2026-12-09): text on the matched line outside the match that the content does not keep
    // is named; content that keeps it names nothing.
    const kept = preview([...replace, '--occurrence', '2', '--content', short + ' kept and more']);
    if (kept) check(!('removed_outside_match' in kept) && kept.advice === null, '1576 s293: text the content keeps was named as removed: ' + JSON.stringify(kept.removed_outside_match));
    for (const [order, expected] of [['2', long], ['1', short]]) {
      const args = [...replace, '--occurrence', order!, '--content', short + ' changed ' + order];
      const plan = preview(args);
      if (!plan) continue;
      same(plan.removed_outside_match ?? null, order === '2' ? ['and more'] : null, '1576 s293: the preview names the text outside the match it removes');
      check(order !== '2' || String(plan.advice).includes('"and more"'), '1576 s293: the advice does not name the removed text: ' + plan.advice);
      equal(apply(args, plan.plan_id).exit, 0, '1576: applies the selected paragraph replacement');
    }
    // A piece is kept only as whole words: `No` is not kept by `November` (the self-review's F3).
    equal(edit(['--mode', 'append-section', ...next, '--content', 'No release planned']).exit, 0, '1576 s293: add a short paragraph line');
    const words = preview(['--mode', 'replace-item', ...next, '--match-text', 'release planned', '--content', 'November launch']);
    if (words) same(words.removed_outside_match ?? null, ['No'], '1576 s293: a piece inside a longer word is not kept');
    // A piece ending in punctuation is kept where its text stands, even before a digit (the self-review's F6).
    equal(edit(['--mode', 'append-section', ...next, '--content', 'Release v1.2']).exit, 0, '1576 s293: add a version line');
    const version = preview(['--mode', 'replace-item', ...next, '--match-text', 'v1.2', '--content', 'Release v1.3']);
    if (version) check(!('removed_outside_match' in version), '1576 s293: a kept piece was named as removed: ' + JSON.stringify(version.removed_outside_match));
    const digit = preview(['--mode', 'replace-item', ...next, '--match-text', '2', '--occurrence', '2', '--content', 'Release v1.3']);
    if (digit) check(!('removed_outside_match' in digit), '1576 s293: a kept piece before a digit was named as removed: ' + JSON.stringify(digit.removed_outside_match));
    // A character outside the Basic Multilingual Plane is one letter: `\u{10400}` is not kept by `A\u{10400}` (the self-review's F8).
    equal(edit(['--mode', 'append-section', ...next, '--content', '\u{10400} zeta']).exit, 0, '1576 s293: add a line starting with an astral letter');
    const astral = preview(['--mode', 'replace-item', ...next, '--match-text', 'zeta', '--content', 'A\u{10400} next']);
    if (astral) same(astral.removed_outside_match ?? null, ['\u{10400}'], '1576 s293: an astral letter inside a longer word is not kept');
    const now = ['--mode', 'replace-item', '--section', 'Now', '--match-text', 'Same task',
      '--occurrence', '2', '--content', 'Changed task [[projects/first/notes/history]]'];
    const plan = preview(now);
    if (plan) {
      equal(apply(now, plan.plan_id).exit, 0, '1576: Now validation uses the requested block');
      check(fixture.rootText().includes('- [ ] Same task\n- [ ] Changed task'), '1576: replaces only the second Now item');
    }
  } finally { await w.dispose(); }
}

async function section1577(): Promise<void> {
  const w = await letterWorkspace('w52-code-placeholders');
  try {
    const fixture = closeFixture(w, [], []);
    const edit = (args: string[]) => w.cli(0, ['hub', 'edit', 'first', ...args, '--json']);
    const inline = 'Inline `{{now}}`';
    const fence = '~~~\n{{today}}\n~~~';
    const quoted = '> ~~~\n> {{session}}\n> ~~~';
    const literal = [inline, fence, quoted].join('\n\n');
    const append = ['--mode', 'append-section', '--section', 'Next', '--content', 'Date {today}\n\n' + literal];
    const preview = w.json(edit([...append, '--preflight']));
    const advice = String(preview.time_placeholders);
    check(advice.includes('filled') && advice.includes('stored as written') &&
      ['{{now}}', '{{today}}', '{{session}}'].every(word => advice.includes(word)),
      '1577: mixed preview describes prose filling and lists the literal code placeholders');
    equal(edit([...append, '--plan-id', String(preview.plan_id)]).exit, 0, '1577: mixed edit applies');
    check(fixture.rootText().includes(literal) && /Date \d{4}-\d{2}-\d{2}/.test(fixture.rootText()),
      '1577: mixed edit fills prose and preserves every code byte');
    const file = 'notes/literal';
    const newPage = ['--mode', 'new-page', '--page', file, '--title', 'Literal', '--content', literal];
    const plan = w.json(edit([...newPage, '--preflight']));
    const note = String(plan.time_placeholders);
    check(note.includes('stored as written') && !note.includes('filled') &&
      ['{{now}}', '{{today}}', '{{session}}'].every(word => note.includes(word)),
      '1577: new-page warns about code even without prose placeholders');
    equal(edit([...newPage, '--plan-id', String(plan.plan_id)]).exit, 0, '1577: new-page applies');
    check(fs.readFileSync(path.join(w.ws, 'collection/projects/first', file + '.md'), 'utf8').includes(literal),
      '1577: new-page stores every code byte');
    // A NEW SECTION'S HEADING (kickoffs/s268 row 2): {now} in add-section's --section, with a plain body, is named by the
    // preview and filled with the apply's time in the written heading.
    const { fillTimePlaceholders } = await import('../../src/hubedit.ts');
    const heading = ['--mode', 'add-section', '--section', 'Look {now}', '--content', 'Plain body.'];
    const look = w.json(edit([...heading, '--preflight']));
    check(String(look.time_placeholders).includes("'## Look {now}'") && String(look.time_placeholders).includes('filled'),
      '1577: the preview names the heading placeholder: ' + look.time_placeholders);
    const start = new Date();
    const added = w.json(edit([...heading, '--plan-id', String(look.plan_id)]));
    const end = new Date();
    const written = /^## Look (.*)$/m.exec(fixture.rootText())?.[1] ?? '';
    check(added.time_placeholders_filled === true && [start, end].some(at => written === fillTimePlaceholders('{now}', at)),
      '1577: the written heading holds the apply-time value: ' + written);
    equal(added.written_section, 'Look ' + written, '1577: the result names the written heading');
    check(fixture.rootText().includes('## Look ' + written + '\n\nPlain body.') && !written.includes('{'),
      '1577: the plain body is written under the filled heading');
    // A heading that would open a fence on its own line is judged as the heading line it becomes.
    const fenceLike = ['--mode', 'add-section', '--section', '~~~ {today}', '--content', 'Plain body.'];
    const fencePlan = w.json(edit([...fenceLike, '--preflight']));
    check(String(fencePlan.time_placeholders).includes("'## ~~~ {today}'"), '1577: a fence-like heading is still named: ' + fencePlan.time_placeholders);
    const fenceAdded = w.json(edit([...fenceLike, '--plan-id', String(fencePlan.plan_id)]));
    check(/^## ~~~ \d{4}-\d{2}-\d{2}$/m.test(fixture.rootText()) && /^~~~ \d{4}-\d{2}-\d{2}$/.test(String(fenceAdded.written_section)),
      '1577: a fence-like heading is filled: ' + fenceAdded.written_section);
  } finally { await w.dispose(); }
}

async function section1573(): Promise<void> {
  const w = await letterWorkspace('oversized-hub-remedy');
  try {
    fs.writeFileSync(path.join(w.ws, '.claude/seats/first/.open-projects'), 'projects/first\nprojects/second\n');
    const first = path.join(w.ws, 'collection/projects/first');
    const second = path.join(w.ws, 'collection/projects/second');
    fs.appendFileSync(path.join(first, '_project.md'), '\n## Evidence\n\n' + 'Oversized root.\n'.repeat(3000));
    fs.writeFileSync(path.join(first, 'connections.md'), '# Connections\n\n' + 'Oversized connections.\n'.repeat(3000));
    fs.mkdirSync(path.join(second, 'research'), { recursive: true });
    fs.writeFileSync(path.join(second, 'research/large.md'), '# Large page\n\n' + 'Oversized on demand.\n'.repeat(3000));
    const { hubPages } = await import('../../src/hubpages.ts');
    const original = hubPages(w.ws, ['projects/first', 'projects/second']) as Record<string, any>[];
    const view = w.json(w.cli(0, ['desk', '--seat', 'first', '--json']));
    const rows = view.hub_pages as Record<string, any>[];
    check(rows.some(row => row.hub === 'first' && row.page === '_project' && row.over === true), '1573: fixture root exceeds its limit');
    check(rows.some(row => row.page === 'connections' && row.over === true), '1573: fixture connections exceed their limit');
    check(rows.some(row => row.page === 'research/large' && row.over === true), '1573: fixture on demand page exceeds its limit');
    check(rows.some(row => row.hub === 'second' && row.page === '_project' && row.over === false), '1573: other root is within its limit');
    for (const row of rows) {
      if (row.page === '_project' && row.over === true) {
        equal(row.remedy, `deskpost hub tidy ${row.hub} --preflight`, '1573: oversized root names hub tidy');
        equal(Object.keys(row).at(-1), 'remedy', '1573: remedy is the last key');
      } else check(!('remedy' in row), `1573: ${row.hub}/${row.page} has no root remedy`);
      const { remedy: _remedy, ...unchanged } = row;
      same(unchanged, original.find(item => item.hub === row.hub && item.page === row.page), `1573: existing fields stay unchanged for ${row.hub}/${row.page}`);
    }
  } finally { await w.dispose(); }
}

async function section1550(): Promise<void> {
  const w = await letterWorkspace('w36-tidy-named-items');
  try {
    const replacement = ['- [ ] Replaced item', '  - Keep this nested line verbatim.'];
    const done = '- [x] Finished item';
    const kept = '- [ ] Keep this item';
    const plain = 'A standalone archive line.';
    const run = '- [ ] Run x1: [[projects/first/kickoffs/x1]]';
    const fixture = closeFixture(w, [...replacement, done, kept, '', '<!-- Hidden archive item -->', '',
      '```text', 'Fenced archive item', '```'], [run]);
    fs.appendFileSync(fixture.root, '\n## Log\n\n' + plain + '\n\n## Decisions\n\n- Keep this ruling.\n');
    const tidy = (...args: string[]) => w.cli(0, ['hub', 'tidy', 'first', ...args, '--json']);
    const help = w.cli(0, ['hub', 'tidy', '--help']);
    check(help.exit === 0 && help.stdout.includes('--item') && help.stdout.includes('--supersedes'), '1550: help explains named items');
    const before = fixture.rootText();
    const refusal = (args: string[], ...expected: string[]) => {
      const result = tidy(...args, '--preflight');
      const message = result.stdout + result.stderr;
      check(result.exit !== 0 && expected.every(part => message.includes(part)), '1550: refusal explains ' + expected.join(', ') + ': ' + message);
      equal(fixture.rootText(), before, '1550: refusal keeps the Hub intact');
      same(fixture.history(), [], '1550: refusal creates no history');
    };
    refusal(['--item', 'Run x1:'], '--supersedes "Run x1:"');
    refusal(['--item', 'item'], 'Replaced item', 'Finished item');
    refusal(['--item', 'Hidden archive item'], 'No item or line');
    refusal(['--item', 'Fenced archive item'], 'No item or line');
    refusal(['--item', 'Keep this ruling'], 'Decisions');
    refusal(['--item', plain, '--section', 'Log'], '--section', 'Log');

    const items = ['--item', 'nested line verbatim', '--item', plain, '--item', 'Finished item'];
    const preview = tidy(...items, '--preflight');
    equal(preview.exit, 0, '1550: named preflight succeeds: ' + preview.stdout + preview.stderr);
    if (preview.exit !== 0) return;
    const firstPlan = String(w.json(preview)['plan_id']);
    fs.appendFileSync(fixture.root, 'A later change stays here.\n');
    const second = w.json(tidy(...items, '--preflight'));
    const secondPlan = String(second['plan_id']);
    check(firstPlan !== secondPlan, '1550: a page edit changes the plan ID');
    const stale = tidy(...items, '--user-confirmed', '--plan-id', firstPlan);
    check(stale.exit !== 0 && (stale.stdout + stale.stderr).includes('exact plan_id'), '1550: the old plan refuses');
    same(fixture.history(), [], '1550: the old plan creates no history');
    const apply = tidy(...items, '--user-confirmed', '--plan-id', secondPlan);
    equal(apply.exit, 0, '1550: the current plan applies: ' + apply.stdout + apply.stderr);
    const history = fixture.history();
    equal(history.length, 1, '1550: one history page');
    if (history.length !== 1) return;
    const text = fixture.notesText(history[0]!);
    check(text.includes(['## From ## Now', '', ...replacement, done].join('\n')), '1550: the unticked and ticked items move verbatim, in page order');
    check(text.includes('## From ## Log\n\n' + plain), '1550: a named prose line moves under its section');
    equal(text.split(done).length, 2, '1550: the explicitly selected ticked item moves once');
    const after = fixture.rootText();
    check([kept, run, 'A later change stays here.'].every(line => after.includes(line)), '1550: the other lines stay intact');
    check([...replacement, done, plain].every(line => !after.includes(line)), '1550: the moved lines leave the Hub');
  } finally { await w.dispose(); }
}

async function section1551(): Promise<void> {
  const w = await letterWorkspace('w37-tidy-nested-run');
  try {
    const parent = '- [ ] Old plan';
    const pointer = '  - [ ] Run x1: [[projects/first/kickoffs/x1]]';
    const fixture = closeFixture(w, [], [parent, pointer]);
    const args = ['hub', 'tidy', 'first', '--item', 'Old plan', '--json'];
    const before = fs.readFileSync(fixture.root);
    const refusal = w.cli(0, [...args, '--preflight']);
    const message = refusal.stdout + refusal.stderr;
    check(refusal.exit !== 0 && message.includes('--supersedes "Run x1:"'), '1551: the nested pending Run pointer blocks moving its parent: ' + message);
    check(before.equals(fs.readFileSync(fixture.root)), '1551: refusal leaves the Hub byte-identical');
    same(fixture.history(), [], '1551: refusal creates no history');

    const ticked = pointer.replace('[ ]', '[x]');
    fs.writeFileSync(fixture.root, before.toString().replace(pointer, ticked));
    const preview = w.cli(0, [...args, '--preflight']);
    equal(preview.exit, 0, '1551: a ticked nested pointer previews: ' + preview.stdout + preview.stderr);
    if (preview.exit !== 0) return;
    const apply = w.cli(0, [...args, '--user-confirmed', '--plan-id', String(w.json(preview)['plan_id'])]);
    equal(apply.exit, 0, '1551: a ticked nested pointer moves: ' + apply.stdout + apply.stderr);
    const history = fixture.history();
    equal(history.length, 1, '1551: one history page');
    if (history.length !== 1) return;
    check(fixture.notesText(history[0]!).includes(parent + '\n' + ticked), '1551: the complete block moves verbatim');
    check(!fixture.rootText().includes(parent) && !fixture.rootText().includes(ticked), '1551: both lines leave the Hub');
  } finally { await w.dispose(); }
}

async function section1552(): Promise<void> {
  const w = await letterWorkspace('w37-tidy-subheading');
  try {
    const item = '- [ ] Replaced task';
    const fixture = closeFixture(w, [], []);
    fs.appendFileSync(fixture.root, '\n## Log\n\n### Earlier work\n\n' + item + '\n\n## Decisions\n\n### Older rulings\n\n- Keep this ruling\n');
    const tidy = (match: string, ...args: string[]) => w.cli(0, ['hub', 'tidy', 'first', '--item', match, ...args, '--json']);
    const before = fs.readFileSync(fixture.root);
    const refusal = tidy('Keep this ruling', '--preflight');
    const message = refusal.stdout + refusal.stderr;
    check(refusal.exit !== 0 && message.includes("'Decisions'"), '1552: Decisions still protects items under its subheadings: ' + message);
    check(before.equals(fs.readFileSync(fixture.root)), '1552: refusal leaves the Hub byte-identical');
    same(fixture.history(), [], '1552: refusal creates no history');

    const preview = tidy('Replaced task', '--preflight');
    equal(preview.exit, 0, '1552: a named item under a subheading previews: ' + preview.stdout + preview.stderr);
    if (preview.exit !== 0) return;
    const apply = tidy('Replaced task', '--user-confirmed', '--plan-id', String(w.json(preview)['plan_id']));
    equal(apply.exit, 0, '1552: a named item under a subheading moves: ' + apply.stdout + apply.stderr);
    const history = fixture.history();
    equal(history.length, 1, '1552: one history page');
    if (history.length !== 1) return;
    check(fixture.notesText(history[0]!).includes('## From ## Log\n\n' + item), '1552: the item moves verbatim under Log');
    check(!fixture.rootText().includes(item), '1552: the item leaves the Hub');
    check(fixture.rootText().includes('### Older rulings\n\n- Keep this ruling'), '1552: the ruling stays under its subheading');
  } finally { await w.dispose(); }
}

async function section1553(): Promise<void> {
  const w = await letterWorkspace('w38-insert-item');
  try {
    const fixture = closeFixture(w, [], ['A paragraph anchor.', '- [ ] List anchor']);
    const before = fs.readFileSync(fixture.root);
    const insert = (anchor: string, content: string) => w.cli(0, ['hub', 'edit', 'first', '--mode', 'insert-item',
      '--section', 'Next', '--after', anchor, '--content', content, '--preflight', '--json']);
    const paragraph = insert('A paragraph anchor.', '- New item');
    const anchorMessage = paragraph.stdout + paragraph.stderr;
    check(paragraph.exit !== 0 && anchorMessage.includes('A paragraph anchor.') && anchorMessage.includes('append-section'),
      '1553: paragraph anchor names itself and append-section: ' + anchorMessage);
    check(before.equals(fs.readFileSync(fixture.root)), '1553: anchor refusal leaves the page byte-identical');
    equal(insert('List anchor', '- New item').exit, 0, '1553: list content after a list anchor previews');
    const content = insert('List anchor', 'A paragraph to insert.');
    const contentMessage = content.stdout + content.stderr;
    check(content.exit !== 0 && contentMessage.includes('A paragraph to insert.') && contentMessage.includes('1.'),
      '1553: non-list content names its first line and markers: ' + contentMessage);
    check(before.equals(fs.readFileSync(fixture.root)), '1553: content refusal leaves the page byte-identical');
  } finally { await w.dispose(); }
}

async function section1554(): Promise<void> {
  const w = await letterWorkspace('w38-item-remedies');
  try {
    const fixture = closeFixture(w, [], ['A plain line.', '- [ ] Shared one', '- [ ] Shared two']);
    const before = fs.readFileSync(fixture.root);
    const cases: Array<[string, string[]]> = [
      ['replace-item needs a match', ['edit', 'first', '--mode', 'replace-item', '--content', 'New']],
      ['replace-item has no match', ['edit', 'first', '--mode', 'replace-item', '--match-text', 'Missing', '--content', 'New']],
      ['check-item needs a match', ['edit', 'first', '--mode', 'check-item']],
      ['check-item finds a plain line', ['edit', 'first', '--mode', 'check-item', '--match-text', 'A plain line.']],
      ['check-item has an ambiguous match', ['edit', 'first', '--mode', 'check-item', '--match-text', 'Shared']],
      ['insert-item needs an anchor', ['edit', 'first', '--mode', 'insert-item', '--content', '- New']],
      ['insert-item finds a plain anchor', ['edit', 'first', '--mode', 'insert-item', '--after', 'A plain line.', '--content', '- New']],
      ['insert-item needs a list item', ['edit', 'first', '--mode', 'insert-item', '--after', 'Shared one', '--content', 'New']],
      ['tidy has no named match', ['tidy', 'first', '--item', 'Missing']],
    ];
    for (const [label, args] of cases) {
      const refused = w.cli(0, ['hub', ...args, '--preflight', '--json']);
      const message = refused.stdout + refused.stderr;
      check(refused.exit !== 0 && /--match-text|--after|--section|--mode|append-section|replace-item\.|give text unique to one/i.test(message),
        '1554: ' + label + ' names a next step: ' + message);
      if (label === 'check-item finds a plain line') {
        check(message.includes('is not a checkbox') && message.includes('replace-item'), '1554: a plain match names the checkbox remedy');
      }
      check(before.equals(fs.readFileSync(fixture.root)), '1554: ' + label + ' leaves the page byte-identical');
    }
  } finally { await w.dispose(); }
}

async function section1555(): Promise<void> {
  const w = await letterWorkspace('w38-remove-markdown-links');
  try {
    const edit = (...args: string[]) => w.json(w.cli(0, ['hub', 'edit', 'first', ...args, '--json']));
    edit('--mode', 'new-page', '--page', 'notes/old', '--content', '# Old\n\nOld text.');
    edit('--mode', 'new-page', '--page', 'notes/neighbor', '--content', '# Expected\n\n[x](old.md#details)');
    edit('--mode', 'new-page', '--page', 'notes/external', '--content', '# External\n\n[x](https://example.test/notes/old.md)');
    edit('--mode', 'append-section', '--section', 'Next', '--content', 'See [old notes](notes/old.md).');
    const preview = edit('--mode', 'remove-page', '--page', 'notes/old', '--preflight');
    same(preview.linked_from, ['projects/first/_project', 'projects/first/notes/neighbor'],
      '1555: preview names both relative Markdown links and omits the external link');
    edit('--mode', 'new-page', '--page', 'notes/parentheses', '--content', '# Parentheses\n\n[y](old.md#part(one))');
    const withParentheses = edit('--mode', 'remove-page', '--page', 'notes/old', '--preflight');
    same(withParentheses.linked_from, ['projects/first/_project', 'projects/first/notes/neighbor', 'projects/first/notes/parentheses'],
      '1555: preview includes the link with balanced parentheses');
    for (const [name, link] of [
      ['unbalanced', '[y](old.md#part(one)'],
      ['prose', 'old.md#part(one)'],
      ['absolute', '[z](/old.md#part(one))'],
      ['scheme', '[w](https://example.test/old.md#part(one))'],
    ]) {
      edit('--mode', 'new-page', '--page', `notes/${name}`, '--content', `# ${name}\n\n${link}`);
      const omitted = edit('--mode', 'remove-page', '--page', 'notes/old', '--preflight');
      same(omitted.linked_from, withParentheses.linked_from, `1555: ${name} is left out of linked_from`);
    }
  } finally { await w.dispose(); }
}

async function section1556(): Promise<void> {
  const { fillTimePlaceholders, hasTimePlaceholders } = await import('../../src/hubedit.ts');
  const now = new Date(2026, 10, 18, 13, 14);
  for (const prefix of ['> ', '> > ']) {
    const fence = [prefix + '~~~', prefix + '{now}', prefix + '~~~'].join('\n');
    equal(fillTimePlaceholders(fence, now), fence, '1556: quoted fence keeps the placeholder literal');
    check(!hasTimePlaceholders(fence), '1556: quoted fence is skipped when detecting placeholders');
  }
  const prose = '> {now}';
  const fence = '> ~~~\n> {now}\n> ~~~';
  check(hasTimePlaceholders(prose) && !fillTimePlaceholders(prose, now).includes('{now}'),
    '1556: quoted prose still fills');
  equal(fillTimePlaceholders(fence + '\n> {today}', now), fence + '\n> 2026-11-18',
    '1556: quoted prose immediately after the closing fence fills');

  const cases = [
    { label: 'quote ends at a blank line', text: '> ~~~\n> example\n\n{now}', found: true },
    { label: 'quote ends at unquoted prose', text: '> ~~~\n> example\ntext {now}', found: true },
    { label: 'quoted marker inside an ordinary fence', text: '~~~\n> ~~~\n{now}\n~~~', found: false },
    { label: 'prose after an ordinary fence', text: '~~~\n> ~~~\nx\n~~~\n{now}', found: true },
  ];
  for (const { label, text, found } of cases) {
    equal(hasTimePlaceholders(text), found, '1556: detection while ' + label);
    equal(fillTimePlaceholders(text, now), found ? text.replace('{now}', fillTimePlaceholders('{now}', now)) : text,
      '1556: replacement while ' + label);
  }

  const w = await letterWorkspace('w38-quoted-fence');
  try {
    const fixture = closeFixture(w, [], []);
    const result = w.json(w.cli(0, ['hub', 'edit', 'first', '--mode', 'append-section', '--section', 'Next',
      '--content', fence, '--json']));
    check(result.written && fixture.rootText().includes(fence), '1556: apply writes the quoted fence with literal placeholders');
  } finally { await w.dispose(); }
}

async function section1557(): Promise<void> {
  const { pageSizeRemedy } = await import('../../src/hubedit.ts');
  const command = 'deskpost hub tidy first --preflight';
  const now = '## Now\n\n- [ ] A longer entry in Now\n\n## Decisions\n\n- Short';
  const decisions = '## Decisions\n\n- A longer entry in Decisions\n\n## Now\n\n- [ ] Short';
  const nowAdvice = pageSizeRemedy('projects/first/_project.md', now);
  check(nowAdvice.startsWith('Move history to a dated notes/ page, connections to the companion connections page, and accepted limits to the limits page (ADR-0013).') &&
    nowAdvice.includes(command), '1557: Now advice preserves the existing sentence and names tidy');
  const decisionsAdvice = pageSizeRemedy('projects/first/_project.md', decisions);
  check(decisionsAdvice.startsWith('Move whole entries from ## Decisions, word for word, to a dated notes/ record page with new-page; leave one grouped pointer line with replace-section.') &&
    decisionsAdvice.includes(command), '1557: Decisions advice preserves the existing sentence and names tidy');
  check(pageSizeRemedy('_project.md', now).includes('deskpost hub tidy <slug> --preflight'), '1557: an unknown slug uses a placeholder');
  equal(pageSizeRemedy('projects/first/notes/old.md', now), 'Move detail onto a linked page and keep this one to what a reader needs on arrival.',
    '1557: the notes page advice is unchanged');
}

/** hub status advises closing an item only when the item closes on that record (kickoffs/s219 row 1). */
async function section1558(): Promise<void> {
  const w = await letterWorkspace('s219-close-advice');
  try {
    writeTrain(w.ws, [['c-one', 'done', 'car:one'], ['c-two', 'done', 'car:one'], ['c-three', 'done', 'car:one'], ['c-four', 'done', 'car:one'],
      ['c-five', 'done', 'car:one'], ['c-six', 'open', 'car:one']], 'car:one');
    const letter = String(w.capture(1, ['--for', 'first', '--title', 'A question'])['page']);
    closeFixture(w, [
      '- [ ] Waits on `c-one`',
      '- [ ] Waits on `c-two`. Closes when `c-two` closes.',
      '- [ ] Train `c-three` was closed on a weak proof. Closes when Eric answers.',
      '- [ ] Waits on `c-four` and `c-five`. Closes when `c-five` closes.',
      `- [ ] Answer ${letter}. Closes when \`c-six\` closes.`,
      '- [ ] Review kickoffs/k1. Closes when kickoffs/k2 lands.',
    ], ['- [x] Run k1: [[projects/first/kickoffs/k1]] (r1)']);
    equal(w.cli(0, ['letters', 'close', letter]).exit, 0, '1558: the letter closes');
    const status = await hubStatusOf(w, 0, 'first');
    equal(status.exit, 0, '1558: hub status runs: ' + status.text.slice(0, 300));
    const said = (text: string, source: string) => check(status.lines.some(line => line.text === text && line.source === source && line.group === 'pointers'),
      `1558: says "${text}" from ${source}: ${JSON.stringify(status.lines)}`);
    said('train c-one: done; closed: tick or close this item', 'train:c-one');
    said('train c-two: done; closed: tick or close this item', 'train:c-two');
    said('train c-three: done', 'train:c-three');
    said('train c-four: done', 'train:c-four');
    said('train c-five: done; closed: tick or close this item', 'train:c-five');
    said(`letter ${letter}: closed`, `letters/${letter}`);
    said('kickoffs/k1: ticked', 'projects/first/_project ## Next Run k1');
    check(status.lines.every(line => Object.keys(line).sort().join(',') === 'group,source,text'), '1558: each JSON line keeps its shape');
  } finally { await w.dispose(); }
}

/** hub status's terminal view keeps each line's state and advice whole (kickoffs/s219 row 2). */
async function section1559(): Promise<void> {
  const { hubStatusText } = await import('../../src/hubstatus.ts');
  const letter = ('notes/2026-11-19-' + 'sbox-codex-dev-asks-about-the-long-letter-path-'.repeat(2)).slice(0, 89) + 'v';
  equal(letter.length, 90, '1559: the letter path is 90 characters');
  const train = ('t-' + 'long-train-identifier-'.repeat(3)).slice(0, 59) + 'x';
  equal(train.length, 60, '1559: the train id is 60 characters');
  const pointers = [
    { group: 'pointers' as const, source: `letters/${letter}`, text: `letter ${letter}: closed; closed: tick or close this item` },
    { group: 'pointers' as const, source: `train:${train}`, text: `train ${train}: done; closed: tick or close this item` },
    { group: 'pointers' as const, source: `train:${train}-b`, text: `train ${train}: open` },
    { group: 'pointers' as const, source: 'train:short', text: 'train short: open' },
  ];
  const text = hubStatusText({ schema: 1, operation: 'Hub status', hub: 'projects/first', seat: 'first', lines: pointers });
  const printed = text.split('\n');
  same(printed.filter(line => line.length > 69), [], '1559: every printed line is at most 69 columns');
  check(printed.includes('  train short: open'), '1559: the short line is unchanged: ' + text);
  const words = (from: string) => from.split(/[\s;:]+/).filter(Boolean);
  // Each line's state and advice, the text after the record's name, appears whole in the printed text.
  for (const line of pointers) {
    const rest = line.text.slice(line.text.indexOf(': ') + 2);
    check(text.includes(rest), `1559: "${rest}" appears whole: ${text}`);
    for (const word of words(rest)) check(words(text).includes(word), `1559: the word "${word}" appears whole`);
  }
  check(printed.some(line => line.startsWith('  letter notes/2026-11-19-sbox') && line.endsWith('v:')), '1559: the letter line keeps its name\'s start and end: ' + text);
  check(printed.some(line => line === '    closed; closed: tick or close this item'), '1559: the letter\'s state and advice wrap to an indented line: ' + text);
  check(printed.some(line => line.startsWith('  train t-long') && line.endsWith('x: open')), '1559: the train line keeps its name\'s start and end and its state: ' + text);
}

/** hub status names a Kickoff page no Run pointer names, once it is more than an hour old (kickoffs/s219 row 3). */
async function section1560(): Promise<void> {
  const w = await letterWorkspace('s219-orphan-kickoff');
  try {
    const fixture = closeFixture(w, [], ['- [ ] Run p1: [[projects/first/kickoffs/p1]] (r1)']);
    const kickoffs = path.join(fixture.hubDir, 'kickoffs'), notes = path.join(fixture.hubDir, 'notes');
    fs.mkdirSync(kickoffs, { recursive: true });
    fs.mkdirSync(notes, { recursive: true });
    fs.writeFileSync(path.join(notes, '2026-11-01-hub-history-tidy-1.md'), '# History\n\n- [x] Run p2: [[projects/first/kickoffs/p2]] (r1)\n');
    fs.writeFileSync(path.join(notes, '2026-10-01-hub-history-s1-tidy.md'), '# History\n\n- [x] Run s127 (only after s126 lands): [[projects/first/kickoffs/s127]] (r1)\n');
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    for (const id of ['p1', 'p2', 'p3', 'p4', 's127']) {
      const file = path.join(kickoffs, `${id}.md`);
      fs.writeFileSync(file, `# ${id}\n`);
      if (id !== 'p4') fs.utimesSync(file, twoHoursAgo, twoHoursAgo);
    }
    const status = await hubStatusOf(w, 0, 'first');
    equal(status.exit, 0, '1560: hub status runs: ' + status.text.slice(0, 300));
    const orphans = status.lines.filter(line => line.group === 'orphans');
    same(orphans, [{ group: 'orphans', source: 'projects/first/kickoffs/p3', text: 'kickoffs/p3: no Run pointer names it' }],
      '1560: only the unpointed page older than an hour is named');
    same(status.lines.filter(line => line.group === 'queue').map(line => line.text), ['1. Run p1 (the one to open)'],
      '1560: the queue holds only pending Run pointers');
    check(status.text.replace(/\r\n/g, '\n').includes('\nRun queue\n  1. Run p1 (the one to open)\n\nKickoffs without Run pointers\n  kickoffs/p3: no Run pointer names it'),
      '1560: the orphan has a separate terminal heading: ' + status.text);
    equal(w.cli(0, ['desk', 'close', 'project', 'first', '--seat', 'first']).exit, 0, '1560: the Hub closes on the Desk');
    check(!(await hubStatusOf(w, 0, 'first')).lines.some(line => line.text.includes('no Run pointer names it')), '1560: nothing is listed while the Hub is closed');
  } finally { await w.dispose(); }
}

/**
 * THE DIAGNOSTIC TEXT OF A SOURCE (kickoffs/s219 row 4): each argument of `refuse(`, `new Error(` or `new <Name>Error(` /
 * `new <Name>Refusal(`, its string and template literal pieces joined, a `${...}` read as `<x>`. Option tables and
 * argument arrays are never read. `at[i]` is the source index of the message's character i.
 */
function diagnosticLiterals(text: string): { line: (index: number) => number; messages: { message: string; at: number[] }[] } {
  const messages: { message: string; at: number[] }[] = [];
  const call = /(?<![\w.])(?:refuse|new (?:Error|[A-Z]\w*(?:Error|Refusal)))\(/g;
  for (let match = call.exec(text); match !== null; match = call.exec(text)) {
    let index = match.index + match[0].length, depth = 1, message = '';
    const at: number[] = [];
    const put = (piece: string, from: number) => { message += piece; for (let i = 0; i < piece.length; i++) at.push(from); };
    while (index < text.length && depth > 0) {
      const char = text[index]!;
      if (char === "'" || char === '"') {
        let end = index + 1;
        while (end < text.length && text[end] !== char) { put(text[end] === '\\' ? text[end + 1]! : text[end]!, end); end += text[end] === '\\' ? 2 : 1; }
        index = end + 1;
      } else if (char === '`') {
        let end = index + 1;
        while (end < text.length && text[end] !== '`') {
          if (text[end] === '\\') { put(text[end + 1]!, end); end += 2; continue; }
          if (text[end] === '$' && text[end + 1] === '{') {
            const from = end;
            let inner = 1; end += 2;
            while (end < text.length && inner > 0) { if (text[end] === '{') inner++; else if (text[end] === '}') inner--; end++; }
            put('<x>', from);
            continue;
          }
          put(text[end]!, end); end++;
        }
        index = end + 1;
      } else {
        if (char === '(') depth++;
        else if (char === ')') depth--;
        index++;
      }
    }
    messages.push({ message, at });
  }
  return { line: (index: number) => text.slice(0, index).split('\n').length, messages };
}

/** The command each file's refusals answer when they name none: the command line the reader just ran. */
const OWN_COMMAND: Record<string, [string, string][]> = {
  'hubedit.ts': [['hub', 'edit']],
  'hubnewpage.ts': [['hub', 'edit']],
  'hubtidy.ts': [['hub', 'tidy'], ['hub', 'edit']],
  'hubstatus.ts': [['hub', 'status']],
  'kickoffcheck.ts': [['kickoff', 'check']],
  'kickoff.ts': [['kickoff', 'check'], ['kickoff', 'send'], ['kickoff', 'receive']],
};

/** Every remedy in this lane names a command its verb takes (kickoffs/s219 row 4; the due class "A refusal or usage line that does not name its remedy"). */
async function remedyProblems(kernelSource: string): Promise<string[]> {
  const { VERBS, argumentTable } = await import('../../src/verbs.ts');
  const takes = (verb: string, action: string, option: string): boolean => {
    try {
      const table = argumentTable(verb, action);
      return [...(table.valued ?? []), ...(table.repeatable ?? []), ...(table.boolean ?? [])].includes(option);
    } catch { return false; }
  };
  // NAMED SKIPS, each with its reason (the handback lists them): the self-test fault hooks name no option; `--options`
  // is the prose "its --options" in hub edit's and hub tidy's second-word refusal, not an option name.
  const SKIPPED_OPTIONS = new Set(['options']);
  // A refusal another verb passes on (hub edit's Run-pointer refusals reach `kickoff receive`) must name its command.
  const passedOn = /pending Run pointer/;
  const problems: string[] = [];
  for (const name of Object.keys(OWN_COMMAND)) {
    const source = diagnosticLiterals(fs.readFileSync(path.join(kernelSource, name), 'utf8'));
    for (const { message, at } of source.messages) {
      const commands: { at: number; verb: string; action: string }[] = [];
      for (const m of message.matchAll(/\bdeskpost ([a-z][a-z-]*)(?: ([a-z][a-z-]*))?/g)) {
        const declaration = VERBS[m[1]!];
        if (declaration) commands.push({ at: m.index!, verb: m[1]!, action: declaration.actions.includes(m[2] ?? '') ? m[2]! : '' });
      }
      for (const m of message.matchAll(/(?<![\w-])hub ([a-z][a-z-]*)/g)) {
        if (VERBS['hub']!.actions.includes(m[1]!) && !commands.some(c => c.at === m.index! - 'deskpost '.length)) commands.push({ at: m.index!, verb: 'hub', action: m[1]! });
      }
      for (const m of message.matchAll(/--mode (?:<x>|[a-z][a-z-]*)/g)) commands.push({ at: m.index!, verb: 'hub', action: 'edit' });
      commands.sort((a, b) => a.at - b.at);
      for (const m of message.matchAll(/(?<![\w-])--([a-z][a-z0-9-]*)/g)) {
        const option = m[1]!;
        if (SKIPPED_OPTIONS.has(option)) continue;
        const where = `${name}:${source.line(at[m.index!]!)}`;
        const before = commands.filter(c => c.at <= m.index!);
        const command = before[before.length - 1];
        if (command === undefined) {
          if (passedOn.test(message)) problems.push(`${where}: --${option} follows no command the message names, and kickoff receive passes this refusal on: ${message.slice(0, 160)}`);
          else if (!OWN_COMMAND[name]!.some(([verb, action]) => takes(verb, action, option))) problems.push(`${where}: --${option} is not an option of this file's own command: ${message.slice(0, 160)}`);
        } else if (!takes(command.verb, command.action, option)) problems.push(`${where}: --${option} is not an option of ${command.verb}${command.action ? ' ' + command.action : ''}: ${message.slice(0, 160)}`);
      }
    }
  }
  return problems;
}

/** The static check over this lane's refusals: each --option a remedy names is taken by the command it names (kickoffs/s219 row 4). */
async function section1561(): Promise<void> {
  const started = Date.now();
  const kernelSource = path.join(HERE, '..', 'src');
  const problems = await remedyProblems(kernelSource);
  same(problems, [], '1561: every remedy names a command that takes its option');
  // The check judges what it says it judges: a made-up refusal of each kind is caught.
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-s219-remedy-'));
  try {
    for (const name of Object.keys(OWN_COMMAND)) fs.writeFileSync(path.join(scratch, name), '');
    fs.writeFileSync(path.join(scratch, 'hubedit.ts'), [
      "refuse('## Next holds one pending Run pointer. Tick it, or append with --supersedes.');",
      "refuse(`Use deskpost kickoff receive ${letter} --supersedes x.`);",
      "throw new HubEditRefusal('Run --frobnicate first.');",
      "refuse('Supply exactly one of --content or --content-path.');",
      "refuse(`Run deskpost hub edit ${slug} --mode check-item --match-text \"Run x:\".`);",
      "const NODE_VALUE_OPTIONS = ['--nope'];",
    ].join('\n'));
    const caught = await remedyProblems(scratch);
    equal(caught.length, 3, '1561: the planted refusals are caught: ' + JSON.stringify(caught));
    check(caught.some(line => line.startsWith('hubedit.ts:1: --supersedes follows no command')), '1561: an unnamed remedy passed on is caught');
    check(caught.some(line => line.startsWith('hubedit.ts:2: --supersedes is not an option of kickoff receive')), '1561: an option the named verb lacks is caught');
    check(caught.some(line => line.startsWith('hubedit.ts:3: --frobnicate is not an option of this file')), '1561: an option the file\'s own command lacks is caught');
  } finally { fs.rmSync(scratch, { recursive: true, force: true }); }
  const took = Date.now() - started;
  console.log(`1561: the static check took ${took} ms`);
  check(took < 2000, `1561: the static check runs in under 2 seconds (${took} ms)`);
}

/** A receive into a full queue names the commands that clear it and the one to try again (kickoffs/s219 row 4). */
async function section1562(): Promise<void> {
  const w = await letterWorkspace('s219-receive-remedy');
  try {
    closeFixture(w, [], [runPointer('first', 'p1'), runPointer('first', 'p2'), runPointer('first', 'p3')]);
    makeDevHub(w.ws, 'first');
    const hub = path.join(w.ws, 'collection', 'projects', 'first', '_project.md');
    const before = fs.readFileSync(hub, 'utf8');
    const { letter } = await fileKickoffLetter(w, 'k4', kickoffText('k4'));
    const refused = w.cli(0, ['kickoff', 'receive', letter, '--json']);
    const said = refused.stdout + refused.stderr;
    check(refused.exit !== 0, '1562: the receive is refused: ' + said.slice(0, 400));
    check(said.includes('deskpost hub edit first --mode check-item --section Next --match-text "Run p1:"'), '1562: the refusal names the check-item command: ' + said.slice(0, 800));
    check(said.includes('deskpost hub edit first --mode append-section --section Next --supersedes "Run <old id>:" --content-path <file>'), '1562: the refusal names the --supersedes command: ' + said.slice(0, 800));
    check(said.includes(`Then run deskpost kickoff receive ${letter} again.`), '1562: the refusal names receive again: ' + said.slice(0, 800));
    check(!fs.existsSync(path.join(w.ws, 'collection', 'projects', 'first', 'kickoffs', 'k4.md')), '1562: no Kickoff page is written');
    equal(fs.readFileSync(hub, 'utf8'), before, '1562: no pointer is written');
    check(/^review: pending$/m.test(fs.readFileSync(w.file(letter), 'utf8')), '1562: the letter stays open');
  } finally { await w.dispose(); }
}

/** hub tidy's default reaches ticked items in sections that mix prose and lists, and never Decisions (kickoffs/s219 row 6). */
/** The meanwhile request carries the side-work lanes and the program's evidence for them. */
async function section1595(): Promise<void> {
  const w = await letterWorkspace('w46-meanwhile');
  try {
    const hub = (seat: string) => path.join(w.ws, 'collection', 'projects', seat);
    const firstRoot = path.join(hub('first'), '_project.md');
    const put = (file: string, body: string) => {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, body);
    };
    const open = w.cli(0, ['desk', 'open', 'project', 'second', '--seat', 'first']);
    equal(open.exit, 0, '1595: open the second builder Hub: ' + open.stderr);
    const reports = w.cli(0, ['desk', 'open', 'book', 'reports', '--location', 'shelf', '--seat', 'first']);
    equal(reports.exit, 0, '1595: open Reports: ' + reports.stderr);
    makeDevHub(w.ws, 'first');
    makeDevHub(w.ws, 'second');
    const own = fs.readFileSync(firstRoot, 'utf8').replace('A fixture repository.', '- Working tree: `' + w.root + '`');
    put(firstRoot, own.replace('## Next\n', '## Next\n\n' + runPointer('first', 'w47') + '\n'));
    put(path.join(hub('first'), 'kickoffs/w46.md'), '# Prepare the release\n\nTRAIN: one\n\nPARTS:\n\nROWS:\n\nSTANDING ANSWERS:\n\n## Example\n\n```\nPARTS:\n```\n');
    put(path.join(hub('first'), 'notes/2026-11-21-w46-a1.md'), '# First attempt\n\n## Run\n\n- State: started.\n- Base: `abc`; branch `int/w46` (new).\n');
    put(path.join(w.ws, 'internal/publication-journals/project-new-page-first-notes-2026-11-21-w46-a1-20200101-000000-fixture.json'), '{}');
    put(path.join(hub('second'), 'kickoffs/c170.md'), '# Triage reports\n\nROWS:\n');
    put(path.join(hub('second'), 'notes/2026-11-21-c170-a1.md'), '# Second attempt\n\n## Handback\n\nOutcome: pushed\nRan: fixture\n');
    const note = (date: string, title: string) => `---\ncaptured: 2026-11-21T${date}:00:00Z\nreview: pending\nfrom_seat: second\n---\n\n# ${title}\n`;
    put(w.file('notes/handback'), note('04', 'c170 handback: pushed'));
    const report = (name: string, date: string) => put(path.join(w.ws, 'shelf/reports/wiki/notes', name + '.md'), note(date, name));
    report('before', '03');
    report('first-after', '05');
    report('second-after', '06');

    const prepare = () => w.json(w.cli(0, ['meanwhile', 'prepare', '--seat', 'first', '--json']));
    const value = prepare();
    const request = String(value.request);
    check(request.startsWith('side work while first has a unit marked held / second has handed back'), '1595: heading reflects both runs: ' + request.slice(0, 160));
    for (const phrase of [
      'Prepare the release [[projects/first/kickoffs/w46]]', 'notes/2026-11-21-w46-a1', 'Minutes since the attempt was recorded:',
      'notes/2026-11-21-c170-a1]] with a ## Handback', 'first-after', 'second-after', 'Written and not started: w47',
      'second: handed back', 'int/w46; never move it while the run lasts', 'desk/* commit follows this seat’s Hub Now',
      'Working tree: ' + w.root, 'Never touch a builder’s working tree or master',
      'Write a builder Hub only to add a Kickoff page and its one pointer', 'Ask Eric only for decisions, approvals, or credentials',
      'Review second’s handback', 'notes/<date>-c170-review-', 'Draft the next Kickoff in the Notebook',
      'write it to the Hub only on Eric’s word', 'Keep review notes in the Notebook', 'backlog’s candidates',
      'Read these Kickoff headings: TRAIN, PARTS, ROWS, STANDING ANSWERS', 'Prepare the post-publish steps',
      'Gather asks for Eric from this seat’s Hub', 'Needs you report', 'pending Reports (3)', 'letters (0)',
      'Hub pages over their limit', 'Check closeout gaps and waits', 'at most 7 items', 'Give each a size',
      'make one recommendation', 'Start nothing until Eric picks',
    ]) check(request.includes(phrase), '1595: request includes ' + phrase);
    for (const phrase of ['Example', 'release notices owed', 'backlog’s design queue', '(reports/notes/before)']) {
      check(!request.includes(phrase), '1595: request omits ' + phrase);
    }
    const running = value.runs?.find((run: { seat: string }) => run.seat === 'first');
    const handedBack = value.runs?.find((run: { seat: string }) => run.seat === 'second');
    equal(value.hub, 'first', '1595: caller Hub');
    equal(value.active?.length, 2, '1595: both runs active');
    equal(running?.kickoff, 'projects/first/kickoffs/w46', '1595: Kickoff page');
    equal(running?.title, 'Prepare the release', '1595: title comes from H1');
    equal(running?.tree, w.root, '1595: tree comes from ## Repo');
    equal(running?.branch, 'int/w46', '1595: unit branch');
    equal(running?.attempt_page, 'notes/2026-11-21-w46-a1', '1595: attempt page');
    check(running?.minutes_running > 0, '1595: elapsed minutes from the new-page journal');
    same(running?.waiting, ['w47'], '1595: waiting queue');
    same(running?.headings, ['TRAIN', 'PARTS', 'ROWS', 'STANDING ANSWERS'], '1595: actual Kickoff headings, PARTS included and a fenced one not');
    equal(handedBack?.state, 'handed back', '1595: handed-back state');
    equal(handedBack?.minutes_running, null, '1595: no running minutes after a handback');
    same(handedBack?.late_reports?.map((entry: { title: string }) => entry.title), ['first-after', 'second-after'], '1595: only Reports after the handback');
    equal(value.others?.[0]?.state, 'handed back', '1595: other builder state');
    equal(value.counts?.reports, 3, '1595: pending Reports count');
    equal(value.counts?.letters, 0, '1595: pending letters count');
    check(typeof value.counts?.needs_you === 'number' && typeof value.counts?.hub_over_limit === 'number' && value.counts?.closeout,
      '1595: display report facts are present');
    check(value.problems?.some((entry: { problem: string }) => entry.problem.includes('names no working tree')), '1595: missing Repo tree is reported');
    check(!value.problems?.some((entry: { source: string }) => entry.source === 'time rule'), '1595: no source-less time rule is reported (kickoffs/s269)');

    // THE EDGES (kickoffs/s236 row 14): no branch line, no journal, no handback letter, an unreadable Reports folder.
    const attemptFile = path.join(hub('first'), 'notes/2026-11-21-w46-a1.md');
    put(attemptFile, '# First attempt\n\n## Run\n\n- State: started.\n');
    const journals = path.join(w.ws, 'internal/publication-journals');
    const journal = fs.readdirSync(journals).find(name => name.includes('w46-a1'))!;
    fs.renameSync(path.join(journals, journal), path.join(w.root, journal));
    fs.renameSync(w.file('notes/handback'), path.join(w.root, 'handback.md'));
    const edges = prepare();
    const edgeRequest = String(edges.request);
    const edgeRunning = edges.runs?.find((run: { seat: string }) => run.seat === 'first');
    equal(edgeRunning?.branch, null, '1595: no branch line leaves the branch unknown');
    check(edgeRequest.includes('The branch is unknown'), '1595: the request says the branch is unknown');
    check(edges.problems?.some((entry: { source: string; problem: string }) => entry.source === 'projects/first/kickoffs/w46' && entry.problem.includes('elapsed time was not read')),
      '1595: missing running-time evidence is named: ' + JSON.stringify(edges.problems));
    check(edges.problems?.some((entry: { problem: string }) => entry.problem.includes('no c170 handback letter was found; Reports are counted from the attempt page')),
      '1595: a missing handback letter is explained with the attempt fallback');
    const edgeBack = edges.runs?.find((run: { seat: string }) => run.seat === 'second');
    check(Array.isArray(edgeBack?.late_reports), '1595: the attempt fallback still lists late Reports');
    const outside = path.join(w.root, 'outside.md');
    put(outside, '## Run\n\nBranch: `outside-only`\n');
    fs.renameSync(attemptFile, path.join(w.root, 'saved-attempt.md'));
    let linked = false;
    try { fs.symlinkSync(outside, attemptFile, 'file'); linked = true; }
    catch (error) {
      if (process.platform !== 'win32') throw error;
      console.log('1595: file links unavailable on Windows, Linux proof required');
    }
    if (linked) {
      const bad = prepare();
      check(!JSON.stringify(bad).includes('outside-only') && String(bad.request).includes('not a regular file') &&
        String(bad.request).includes('branch is unknown'), '1595: rejected link gives no branch evidence');
      fs.unlinkSync(attemptFile);
    }
    fs.renameSync(path.join(w.root, 'saved-attempt.md'), attemptFile);
    const reportsNotes = path.join(w.ws, 'shelf/reports/wiki/notes');
    fs.renameSync(reportsNotes, path.join(w.root, 'reports-notes'));
    fs.writeFileSync(reportsNotes, 'not a folder');
    const unreadable = prepare();
    equal(unreadable.counts?.reports, null, '1595: an unreadable Reports folder has no count');
    check(String(unreadable.request).includes('pending Reports (not read)'), '1595: the request says Reports were not read');
    equal(unreadable.runs?.find((run: { seat: string }) => run.seat === 'second')?.late_reports, null, '1595: late Reports are not read, never none');
    fs.rmSync(reportsNotes);
    fs.renameSync(path.join(w.root, 'reports-notes'), reportsNotes);
    fs.renameSync(path.join(w.root, 'handback.md'), w.file('notes/handback'));
    fs.renameSync(path.join(w.root, journal), path.join(journals, journal));
    put(attemptFile, '# First attempt\n\n## Run\n\n- State: started.\n- Base: `abc`; branch `int/w46` (new).\n');

    fs.appendFileSync(firstRoot, '\n## Notes\n\nA release notice is owed.\n');
    put(path.join(hub('first'), 'backlog.md'), '# Backlog\n');
    const withPages = String(prepare().request);
    check(withPages.includes('release notices owed'), '1595: show release notices when the Hub names one');
    check(withPages.includes('backlog’s design queue'), '1595: show design queue when the page exists');

    if (process.platform !== 'win32') {
      fs.chmodSync(firstRoot, 0);
      try {
        let readable = true;
        try { fs.readFileSync(firstRoot); } catch { readable = false; }
        if (readable) check(true, '1595: unreadable Project check skipped: this account can read mode 000');
        else {
          const unreadable = prepare();
          check(String(unreadable.request).includes('This seat’s Hub was not read'), '1595: unreadable Hub is named in the request');
          check(unreadable.problems?.some((entry: { source: string }) => entry.source === 'projects/first/_project'),
            '1595: unreadable Project page is named in problems');
        }
      } finally { fs.chmodSync(firstRoot, 0o600); }
    } else check(true, '1595: unreadable Project check skipped: Unix file modes are unavailable');
  } finally { await w.dispose(); }
}

async function section1596(): Promise<void> {
  const w = await letterWorkspace('w46-meanwhile-cli');
  try {
    const seatless = w.cli(2, ['meanwhile', 'prepare']);
    check(seatless.exit !== 0 && (seatless.stdout + seatless.stderr).includes('--seat'), '1596: seatless refusal names --seat: ' + seatless.stderr);
    const args = ['meanwhile', 'prepare', '--seat', 'first'];
    const result = w.json(w.cli(0, [...args, '--json']));
    const human = w.cli(0, args);
    equal(human.exit, 0, '1596: text succeeds: ' + human.stderr);
    equal(human.stdout.trimEnd(), String(result.request).trimEnd(), '1596: plain text and JSON agree');
    const help = w.cli(0, ['meanwhile', '--help']);
    check(help.exit === 0 && help.stdout.includes('meanwhile prepare'), '1596: help lists prepare');
  } finally { await w.dispose(); }
}

async function section1598(): Promise<void> {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-root-copy-')));
  const slug = 'root-copy';
  const title = 'Root copy';
  const collectionId = 'aaaaaaaa-1111-4aaa-8aaa-aaaaaaaaaaaa';
  const env = { LIBRARY_WORKSPACES: path.join(root, 'reg'), LIBRARY_WORKSPACE: '', LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '',
    AI_LIBRARY_MCP_URL: '', AI_LIBRARY_PROJECT_ID: '', LIBRARY_SHARED_COLLECTION_ROOT: '' };
  const sources = ['source/_project.md', 'source/connections.md', 'source/README.md', 'mixed/CoNnEcTiOnS.md'];
  const unavailable = 'Neither preview is available on Basic Memory 1.0.';
  const legacyOnly = 'Only on a legacy attachment';
  const newCommand = `deskpost hub new ${slug} --title <title> --preflight`;
  const editCommand = `deskpost hub edit ${slug} --mode replace-body --page <page> --content-path <file> --preflight`;
  try {
    for (const surface of ['legacy', 'bm']) {
      const storage = path.join(root, `${surface}-storage`);
      const projectPath = `projects/${slug}`;
      const project = path.join(storage, projectPath);
      fs.mkdirSync(project, { recursive: true });
      fs.mkdirSync(path.join(storage, 'books'));
      fs.writeFileSync(path.join(storage, 'books', 'README.md'), '# Book Catalog\n\n## Current entries\n');
      fs.writeFileSync(path.join(storage, 'projects', 'README.md'), '# Active Projects\n\n## Projects\n');
      fs.writeFileSync(path.join(project, '_project.md'), `# ${title}\r\n\r\n## Purpose\r\n\r\nOriginal root.\r\n`);
      fs.writeFileSync(path.join(project, 'connections.md'), '# Original connections\n');
      const snapshot = (name: string) => {
        const file = path.join(project, name);
        return fs.existsSync(file) ? fs.readFileSync(file).toString('hex') : null;
      };
      const rootPages = ['_project.md', 'connections.md', 'README.md', 'CoNnEcTiOnS.md'];
      const before = rootPages.map(snapshot);
      const portFile = path.join(root, `${surface}.port`);
      const server = spawn(process.execPath, [path.join(HERE, 'fake-basic-memory.ts'), storage, portFile, '--surface', surface],
        { stdio: 'ignore', windowsHide: true });
      const closed = new Promise<void>(resolve => server.once('close', () => resolve()));
      try {
        const until = Date.now() + 15000;
        while (!(fs.existsSync(portFile) && fs.readFileSync(portFile, 'utf8').trim())) {
          if (Date.now() > until) throw new Error(`1598: ${surface} fixture server did not start`);
          await new Promise(resolve => setTimeout(resolve, 50));
        }
        const workspace = path.join(root, `${surface}-workspace`);
        equal(runCli(['init', workspace, '--registry-root', env.LIBRARY_WORKSPACES], { cwd: root, env }).exit, 0,
          `1598: initialise the ${surface} fixture`);
        const markerFile = path.join(workspace, '.library', 'workspace.json');
        const marker = JSON.parse(fs.readFileSync(markerFile, 'utf8').replace(/^\uFEFF/, ''));
        fs.writeFileSync(markerFile, JSON.stringify({ ...marker, backend: 'basic-memory', collection_id: collectionId }) + '\n');
        fs.rmSync(path.join(workspace, 'collection'), { recursive: true, force: true });
        const claude = path.join(workspace, '.claude');
        const port = fs.readFileSync(portFile, 'utf8').trim();
        fs.writeFileSync(path.join(claude, '.library-mcp-url'), `http://127.0.0.1:${port}/mcp`);
        fs.writeFileSync(path.join(claude, '.library-project'), collectionId);
        fs.writeFileSync(path.join(claude, '.library-shared-root'), storage);
        const desk = path.join(claude, 'seats', 'alpha');
        fs.mkdirSync(desk, { recursive: true });
        fs.writeFileSync(path.join(desk, '.open-projects'), `${projectPath}\n`);
        const cli = (args: string[]) => runCli([...args, '--workspace', workspace], { cwd: root, env });
        const owner = cli(['collection', 'owner', '--acquire']);
        equal(owner.exit, 0, `1598: acquire ${surface} fixture ownership: ${owner.stderr}`);
        for (const source of sources) {
          const file = path.join(workspace, 'notebook', source);
          fs.mkdirSync(path.dirname(file), { recursive: true });
          fs.writeFileSync(file, '# Proposed body\n');
        }
        const copy = (source: string, destination: string[]) => cli(['hub', 'copy-pages', slug, '--source', `notebook/${source}`,
          '--title', title, '--purpose', 'Copy a fixture page.', ...destination, '--preflight']);
        const refusedRoot = (source: string) => {
          const result = copy(source, ['--at-project-root']);
          const refusal = result.stderr.replace(/\s+/g, ' ').trim();
          check(result.exit > 0 && refusal.includes(`Destination '${projectPath}/${path.basename(source)}' is a Project root page.`),
            `1598: ${surface} ${source} reaches the named root refusal: ${refusal}`);
          check(refusal.includes('_project, connections and README'), `1598: ${surface} lists the protected names: ${refusal}`);
          check(!/\.ps1\b|PowerShell/i.test(refusal), `1598: ${surface} names no PowerShell helper: ${refusal}`);
          check(refusal.includes(`${legacyOnly}, preview creation with ${newCommand}`) &&
            refusal.includes(`${legacyOnly}, preview an existing root page edit with ${editCommand}`),
            `1598: ${surface} qualifies both preview commands as legacy-only: ${refusal}`);
          check(refusal.includes(unavailable), `1598: ${surface} explains Basic Memory 1.0 availability: ${refusal}`);
        };
        const previews = [
          ['hub', 'new', slug, '--title', title, '--preflight'],
          ['hub', 'edit', slug, '--mode', 'replace-body', '--page', '_project', '--content-path',
            path.join(workspace, 'notebook', sources[0]!), '--seat', 'alpha', '--preflight'],
        ];
        if (surface === 'legacy') {
          for (const source of sources) refusedRoot(source);
          const nested = copy('source/connections.md', ['--destination-directory', 'notes']);
          equal(nested.exit, 0, `1598: nested connections preview succeeds: ${nested.stderr}`);
          const plan = JSON.parse(nested.stdout || '{}');
          same(plan.planned_project_records?.map((record: { path: string }) => record.path), [`${projectPath}/notes/connections.md`],
            '1598: nested preview names its destination');
          equal(plan.shared_library_write, false, '1598: nested preview reports no shared Library write');
          for (const args of previews) {
            const result = cli(args);
            equal(result.exit, 0, `1598: legacy hub ${args[1]} preview works: ${result.stderr}`);
          }
        } else {
          for (const args of previews) {
            const result = cli(args);
            check(result.exit > 0 && result.stderr.includes(`hub ${args[1]} is retired on Basic Memory 1.0`),
              `1598: Basic Memory 1.0 retires hub ${args[1]} even in preflight: ${result.stderr.trim()}`);
          }
          refusedRoot('source/_project.md');
        }
        same(rootPages.map(snapshot), before, `1598: ${surface} fixture root pages retain their bytes or remain absent`);
      } finally {
        server.kill();
        await closed;
      }
    }
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

async function section1564(): Promise<void> {
  const w = await letterWorkspace('s219-tidy-reach');
  try {
    const fixture = closeFixture(w, ['- [x] Done in Now', '- [ ] Open in Now'], []);
    const notes = '## Notes\n\nA paragraph about the notes.\n\n- [x] Done in Notes\n  - its nested detail\n- [ ] Open in Notes\n\n## Decisions\n\n- [x] Decided thing\n';
    fs.writeFileSync(fixture.root, fixture.rootText().replace(/\n*$/, '\n\n') + notes);
    const preview = w.json(w.cli(0, ['hub', 'tidy', 'first', '--preflight', '--json']));
    const applied = w.cli(0, ['hub', 'tidy', 'first', '--user-confirmed', '--plan-id', String(preview['plan_id'] ?? ''), '--json']);
    equal(applied.exit, 0, '1564: the tidy applies: ' + (applied.stdout + applied.stderr).slice(0, 400));
    const root = fixture.rootText();
    check(!root.includes('- [x] Done in Now'), '1564: Now\'s ticked item moved');
    check(!root.includes('- [x] Done in Notes') && !root.includes('its nested detail'), '1564: Notes\' ticked item moved whole');
    check(root.includes('A paragraph about the notes.') && root.includes('- [ ] Open in Notes') && root.includes('- [ ] Open in Now'), '1564: the paragraph and the unticked items stay: ' + root);
    check(root.includes('## Decisions\n\n- [x] Decided thing'), '1564: Decisions\' ticked item stays: ' + root);
    const pages = fixture.history();
    equal(pages.length, 1, '1564: one history page: ' + pages.join(', '));
    const history = pages.length ? fixture.notesText(pages[0]!) : '';
    check(history.includes('- [x] Done in Now\n') && history.includes('- [x] Done in Notes\n  - its nested detail\n'), '1564: the history page holds both moved items word for word: ' + history);
    check(!history.includes('Decided thing'), '1564: nothing from Decisions is on the history page');
    const nothing = w.json(w.cli(0, ['hub', 'tidy', 'first', '--preflight', '--json']));
    check(String(nothing['message'] ?? '').includes('no ticked item in any section but Purpose and Decisions'), '1564: the nothing-selected message names what the default reaches: ' + JSON.stringify(nothing));
  } finally { await w.dispose(); }
}

/** deskpost hub notes <slug> lists a Hub's notes pages, newest first (kickoffs/s219 row 7). */
async function section1565(): Promise<void> {
  const w = await letterWorkspace('s219-hub-notes');
  try {
    const notes = path.join(w.ws, 'collection', 'projects', 'first', 'notes');
    fs.mkdirSync(notes, { recursive: true });
    const written: [string, string, number][] = [
      ['2026-11-01-alpha-a1', 'a', 5], ['2026-11-02-beta-a1', 'bb', 4], ['2026-11-03-alpha-history-tidy-1', 'ccc', 3],
      ['2026-11-04-Gamma-Report', 'dddd', 2], ['2026-11-05-beta-a2', 'eeeee', 1],
    ];
    for (const [name, text, hoursAgo] of written) {
      const file = path.join(notes, `${name}.md`);
      fs.writeFileSync(file, text);
      const at = new Date(Date.now() - hoursAgo * 60 * 60 * 1000);
      fs.utimesSync(file, at, at);
    }
    const list = (extra: string[]) => {
      const ran = w.cli(0, ['hub', 'notes', 'first', ...extra, '--json']);
      let pages: { page: string; size_bytes: number; modified_utc: string }[] = [];
      try { pages = JSON.parse(ran.stdout).pages; } catch { pages = []; }
      return { exit: ran.exit, said: ran.stdout + ran.stderr, pages };
    };
    const all = list([]);
    equal(all.exit, 0, '1565: hub notes runs: ' + all.said.slice(0, 300));
    same(all.pages.map(page => page.page), ['notes/2026-11-05-beta-a2', 'notes/2026-11-04-Gamma-Report', 'notes/2026-11-03-alpha-history-tidy-1', 'notes/2026-11-02-beta-a1', 'notes/2026-11-01-alpha-a1'], '1565: every notes page, newest first');
    same(all.pages.map(page => page.size_bytes), [5, 4, 3, 2, 1], '1565: each page\'s size in bytes');
    check(all.pages.every(page => /^\d{4}-\d{2}-\d{2}T/.test(page.modified_utc)), '1565: each page\'s modification time');
    same(list(['--prefix', '2026-11-0']).pages.length, 5, '1565: a prefix every name has keeps all');
    same(list(['--prefix', 'notes/2026-11-01']).pages.map(page => page.page), ['notes/2026-11-01-alpha-a1'], '1565: a prefix after notes/ keeps the names starting with it');
    same(list(['--match', 'ALPHA']).pages.map(page => page.page), ['notes/2026-11-03-alpha-history-tidy-1', 'notes/2026-11-01-alpha-a1'], '1565: a match keeps the names containing it, ignoring case');
    same(list(['--match', 'gamma']).pages.map(page => page.page), ['notes/2026-11-04-Gamma-Report'], '1565: a match ignores the name\'s own case');
    const none = list(['--match', 'nothing-like-this']);
    equal(none.exit, 0, '1565: no match exits 0');
    same(none.pages, [], '1565: no match is an empty list');
    const text = w.cli(0, ['hub', 'notes', 'first']);
    check(text.exit === 0 && text.stdout.includes('projects/first: 5 notes pages, newest first') && text.stdout.includes('  notes/2026-11-05-beta-a2  5 bytes  '), '1565: the terminal view lists them: ' + text.stdout);
    const help = w.cli(0, ['hub', '--help']);
    check(help.stdout.includes('hub notes <slug>') && /Actions: .*\bnotes\b/.test(help.stdout), '1565: hub --help names notes: ' + help.stdout.slice(0, 300));
    equal(w.cli(0, ['desk', 'close', 'project', 'first', '--seat', 'first']).exit, 0, '1565: the Hub closes on the Desk');
    const closed = list([]);
    equal(closed.exit, 1, '1565: a Hub closed on the Desk is refused with exit 1, as hub history is');
    check(closed.said.includes('deskpost desk open project first'), '1565: the refusal names how to open it: ' + closed.said.slice(0, 300));
  } finally { await w.dispose(); }
}

/** new-page writes LF whatever the content file's line ends (kickoffs/s219 row 8). */
async function section1566(): Promise<void> {
  const w = await letterWorkspace('s219-new-page-lf');
  try {
    const body = ['# A page', '', 'First line.', 'Second line.', '', '- an item', ''];
    const sources: [string, string][] = [['lf', body.join('\n')], ['crlf', body.join('\r\n')]];
    const written: Record<string, Buffer> = {};
    for (const [name, text] of sources) {
      const file = path.join(w.root, `${name}.md`);
      fs.writeFileSync(file, text);
      const ran = w.cli(0, ['hub', 'edit', 'first', '--mode', 'new-page', '--page', `notes/2026-11-19-${name}`, '--content-path', file, '--json']);
      equal(ran.exit, 0, `1566: the ${name} page is written: ${(ran.stdout + ran.stderr).slice(0, 300)}`);
      let result: Record<string, unknown> = {};
      try { result = JSON.parse(ran.stdout); } catch { result = {}; }
      equal(result['proposed_sha256'], result['written_sha256'], `1566: the ${name} page's proposed_sha256 equals its written_sha256`);
      const page = path.join(w.ws, 'collection', 'projects', 'first', 'notes', `2026-11-19-${name}.md`);
      written[name] = fs.existsSync(page) ? fs.readFileSync(page) : Buffer.from('');
      check(written[name]!.length > 0 && !written[name]!.includes(0x0d), `1566: the ${name} page holds no carriage return`);
    }
    check(written['crlf']!.equals(written['lf']!), '1566: the page from a CRLF file holds the same bytes as the one from an LF file');
    // A lone CR stays a stray control character, refused with nothing written (section 152 holds the same).
    const lone = path.join(w.root, 'cr.md');
    fs.writeFileSync(lone, body.join('\r'));
    const refused = w.cli(0, ['hub', 'edit', 'first', '--mode', 'new-page', '--page', 'notes/2026-11-19-cr', '--content-path', lone, '--json']);
    check(refused.exit !== 0 && (refused.stdout + refused.stderr).includes('U+000D'), '1566: a lone-CR file is still refused as a stray control character: ' + (refused.stdout + refused.stderr).slice(0, 300));
    check(!fs.existsSync(path.join(w.ws, 'collection', 'projects', 'first', 'notes', '2026-11-19-cr.md')), '1566: the refused lone-CR page is not written');
  } finally { await w.dispose(); }
}

/** The stand-in Basic Memory server the Postbox sections use (selftest.ts `startFakeBasicMemory`), as a child process. */
async function startPostboxServer(folder: string): Promise<{ url: string; stop(): void }> {
  const portFile = path.join(os.tmpdir(), `kernel-fake-bm-${process.pid}-${Date.now()}-${Math.floor(Math.random() * 1e6)}.port`);
  const child = spawn(process.execPath, [path.join(HERE, 'fake-basic-memory.ts'), folder, portFile], { stdio: 'ignore' });
  const until = Date.now() + 15000;
  while (!(fs.existsSync(portFile) && fs.readFileSync(portFile, 'utf8').trim())) {
    if (Date.now() > until) { child.kill(); throw new Error('the stand-in Basic Memory server did not start'); }
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  const port = fs.readFileSync(portFile, 'utf8').trim();
  fs.rmSync(portFile, { force: true });
  return { url: `http://127.0.0.1:${port}/mcp`, stop: () => { try { child.kill(); } catch { /* already gone */ } } };
}

/** A letter to another Library keeps that Library's card on the sender's note, and `letters list --sent` names it (kickoffs/s219 row 9, review-nits-w28 part 1). */
async function section1567(): Promise<void> {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-s219-sent-card-')));
  const storage = path.join(root, 'server');
  fs.mkdirSync(storage, { recursive: true });
  const server = await startPostboxServer(storage);
  try {
    const env = { LIBRARY_WORKSPACES: path.join(root, 'reg'), LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '', LIBRARY_WORKSPACE: '', AI_LIBRARY_MCP_URL: '', AI_LIBRARY_PROJECT_ID: '' };
    const cli = (lib: string, args: string[], seat = '') => runCli([...args, '--workspace', lib], { cwd: root, env: { ...env, LIBRARY_SEAT: seat } });
    const json = (ran: { stdout: string }): Record<string, unknown> => { try { return JSON.parse(ran.stdout) as Record<string, unknown>; } catch { return {}; } };
    const library = (name: string, card: string, seat: string) => {
      const lib = path.join(root, name);
      equal(runCli(['init', lib], { cwd: root, env }).exit, 0, `1567: the fixture Library ${name} initialises`);
      equal(cli(lib, ['hub', 'new', `work-${seat}`, '--title', `Work ${seat}`]).exit, 0, `1567: ${name}'s fixture Hub is made`);
      equal(cli(lib, ['seat', 'start', seat, '--project', `work-${seat}`, '--no-launch']).exit, 0, `1567: ${name}'s fixture seat is made`);
      fs.writeFileSync(path.join(lib, '.claude', 'seats', seat, '.open-books'), 'shelf/letters\n');
      const pre = json(cli(lib, ['library', 'card', '--set', card, '--preflight', '--json']));
      equal(cli(lib, ['library', 'card', '--set', card, '--user-confirmed', '--plan-id', String(pre['plan_id'])]).exit, 0, `1567: ${name}'s card is set`);
      const setup = json(cli(lib, ['postbox', 'setup', '--url', server.url, '--preflight', '--json']));
      const applied = json(cli(lib, ['postbox', 'setup', '--url', server.url, '--user-confirmed', '--plan-id', String(setup['plan_id'] ?? ''), '--json']));
      check(applied['written'] === true, `1567: ${name}'s Postbox is set up: ${JSON.stringify(applied).slice(0, 300)}`);
      return lib;
    };
    const home = library('home', 'Home Office', 'asker');
    library('far', 'Far Office', 'clerk');
    const sent = cli(home, ['capture', 'letters', '--for', 'clerk', '--library', 'Far Office', '--title', 'A question', '--body', 'Could you look at this?', '--json'], 'asker');
    equal(sent.exit, 0, '1567: the letter to another Library is written: ' + (sent.stdout + sent.stderr).slice(0, 400));
    const page = String(json(sent)['note_page'] ?? '').replace(/^.*\/wiki\//, '').replace(/^notes\//, '');
    const file = path.join(home, 'shelf', 'letters', 'wiki', 'notes', `${page}.md`);
    const note = fs.readFileSync(file, 'utf8');
    check(/\nfor_library_id: [0-9a-f-]{36}\nfor_library_card: Far Office\ndelivery_id: /.test(note), '1567: the sent note holds for_library_card after for_library_id: ' + note.slice(0, 700));
    const listed = cli(home, ['letters', 'list', '--sent', '--json'], 'asker');
    const letters = (json(listed)['letters'] as Record<string, unknown>[] | undefined) ?? [];
    check(letters.length === 1 && letters[0]!['for_library_card'] === 'Far Office', '1567: letters list --sent gives the card: ' + listed.stdout.slice(0, 400));
    const text = cli(home, ['letters', 'list', '--sent'], 'asker');
    check(text.stdout.includes('to clerk (Far Office): A question'), '1567: the sent letter\'s line names the card: ' + text.stdout.slice(0, 400));
    const remoteId = /^for_library_id: ([0-9a-f-]{36})$/m.exec(note)?.[1];
    check(!!remoteId && letters[0]?.['for_library_id'] === remoteId && text.stdout.includes(remoteId), '1567: both list formats give the remote Library identifier');
    fs.writeFileSync(file, note.replace(/^for_library_card: .*\r?\n/m, ''));
    const legacy = cli(home, ['letters', 'list', '--sent'], 'asker');
    check(legacy.exit === 0 && legacy.stdout.includes('to clerk (Far Office): A question') && !!remoteId && legacy.stdout.includes(remoteId),
      '1567: a legacy sent note resolves its card by Library identifier: ' + legacy.stdout + legacy.stderr);
    const sentId = /^delivery_id: (.+)$/m.exec(note)?.[1] ?? '';
    const queue = (title: string) => {
      const result = runCli(['capture', 'letters', '--for', 'clerk', '--library', 'Far Office',
        '--title', title, '--body', 'Fixture letter.', '--json', '--workspace', home],
        { cwd: root, env: { ...env, LIBRARY_SEAT: 'asker', LIBRARY_POSTBOX_FAULT: 'hold-send' } });
      equal(result.exit, 0, `1567: ${title} capture succeeds`);
      const notePath = path.join(home, String(json(result)['note_page']) + '.md');
      const id = /^delivery_id: (.+)$/m.exec(fs.readFileSync(notePath, 'utf8'))?.[1] ?? '';
      return { id };
    };
    const queued = queue('Queued fixture');
    const held = queue('Held fixture');
    const refused = queue('Refused fixture');
    const unmatched = queue('Unmatched fixture');
    const outboxPath = (id: string) => path.join(home, 'internal', 'postbox', 'outbox', `${id}.json`);
    const editDelivery = (id: string, fields: Record<string, string>) => {
      const file = outboxPath(id);
      fs.writeFileSync(file, JSON.stringify({ ...JSON.parse(fs.readFileSync(file, 'utf8')), ...fields }));
    };
    editDelivery(queued.id, { created_utc: '2026-01-01T00:00:00Z' });
    editDelivery(held.id, { created_utc: '2026-01-01T00:00:01Z', held: 'fixture hold' });
    editDelivery(refused.id, { state: 'refused' });
    // A matching id from a different recipient must not provide a state.
    editDelivery(unmatched.id, { recipient_library_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', state: 'sent' });

    const plain = cli(home, ['letters', 'list', '--sent'], 'asker');
    const listedStates = cli(home, ['letters', 'list', '--sent', '--json'], 'asker');
    const stateRows = (json(listedStates)['letters'] as Record<string, unknown>[] | undefined) ?? [];
    const expected = [
      { id: sentId, title: 'A question', state: 'sent' },
      { id: queued.id, title: 'Queued fixture', state: 'unsent' },
      { id: held.id, title: 'Held fixture', state: 'held' },
      { id: refused.id, title: 'Refused fixture', state: 'refused' },
      { id: unmatched.id, title: 'Unmatched fixture', state: null },
    ];
    for (const { id, title, state } of expected) {
      equal(stateRows.find(row => row['delivery_id'] === id)?.['delivery_state'], state, `1567: JSON delivery state for ${id}`);
      const block = plain.stdout.split('to clerk (Far Office): ' + title + '\n')[1]?.split('to clerk (Far Office): ')[0] ?? '';
      check(block.includes(`    Delivery state: ${state ?? 'unknown'}\n`), `1567: plain delivery state for ${title}`);
    }

    const reconcile = (value: Record<string, unknown>, reachable: boolean) => {
      equal(value['reachable'], reachable, '1567: postbox reachability');
      equal(value['outbox_unsent'], 2, '1567: unsent count includes held');
      equal(value['outbox_held'], 1, '1567: held count');
      same(value['outbox_unsent_delivery_ids'], [queued.id, held.id], '1567: unsent delivery ids in outbox order');
      same(value['outbox_held_delivery_ids'], [held.id], '1567: held delivery ids');
    };
    const checked = json(cli(home, ['postbox', 'check']));
    reconcile(checked, true);
    equal(checked['held'], checked['outbox_held'], '1567: legacy held agrees with the new count');
    const status = json(cli(home, ['postbox', 'status']));
    equal(status['outbox_unsent'], checked['outbox_unsent'], '1567: status agrees on unsent count');
    equal(status['outbox_held'], checked['outbox_held'], '1567: status agrees on held count');

    const closed = cli(home, ['letters', 'close', `notes/${page}`, '--json'], 'asker');
    check(closed.exit === 0 && json(closed)['shared_library_write'] === false && /^review: done$/m.test(fs.readFileSync(file, 'utf8')),
      '1567: the sender closes its remote letter copy locally: ' + closed.stdout + closed.stderr);
    const sendFirst = json(cli(home, ['postbox', 'check', '--send-first']));
    equal(sendFirst['sent'], 2, '1567: send-first tries the two waiting fixture letters');
    same(sendFirst['outbox_unsent_delivery_ids'], [], '1567: check takes its snapshot after send-first');
    editDelivery(queued.id, { state: 'unsent' });
    editDelivery(held.id, { state: 'unsent' });
    server.stop();
    const offline = json(cli(home, ['postbox', 'check']));
    reconcile(offline, false);
    console.log('1567 outbox proof: ' + JSON.stringify({
      online: { unsent: checked['outbox_unsent_delivery_ids'], held: checked['outbox_held_delivery_ids'] },
      offline: { unsent: offline['outbox_unsent_delivery_ids'], held: offline['outbox_held_delivery_ids'] },
      deliveries: stateRows.map(row => ({ id: row['delivery_id'], state: row['delivery_state'] })),
    }));
  } finally {
    server.stop();
    fs.rmSync(root, { recursive: true, force: true });
  }
}

/** The TRAIN carries split also takes a full stop before a bare id (kickoffs/s219 row 9, review-nits-w28 part 4). */
async function section1568(): Promise<void> {
  const { trainProblems } = await import('../../src/kickoffcheck.ts');
  const register = (ids: string[]) => ({ schema: 1, items: ids.map(id => ({ id, status: 'open' })) });
  const train = 'TRAIN: x (lane:fixes; this unit also carries a. b)';
  same(trainProblems(train, register(['x', 'a', 'b'])), [], '1568: x, a and b are all read, and all open');
  const missingB = trainProblems(train, register(['x', 'a']));
  check(missingB.some(line => line.includes("'b'")) && !missingB.some(line => line.includes("'a'")), '1568: b, after the full stop, is read as an id: ' + JSON.stringify(missingB));
  const missingA = trainProblems(train, register(['x', 'b']));
  check(missingA.some(line => line.includes("'a'")) && !missingA.some(line => line.includes("'b'")), '1568: a, before the full stop, is read as an id: ' + JSON.stringify(missingA));
  same(trainProblems('TRAIN: x (lane:fixes; this unit also carries `a`. `b`)', register(['x', 'a', 'b'])), [], '1568: ids in backticks still split at a full stop');
}

async function section1590(): Promise<void> {
  const w = await letterWorkspace('w43-triager');
  try {
    const state = path.join(w.ws, 'internal', 'postbox', 'state.json');
    const local = '12121212-1212-4212-8212-121212121212';
    const far = '13131313-1313-4313-8313-131313131313';
    const pin = { library_id: local, seat: 'first' };
    const claimants = [pin, { library_id: far, seat: 'reviewer' }];
    const prepare = (who: number, triager: object, remedy?: string) => {
      const answer = w.json(w.cli(who, ['triage', 'prepare', '--json']));
      same(answer.triager, triager, '1590: triager comes from Postbox state');
      const problems = answer.problems ?? [];
      check(problems.every((problem: string) => problem.includes('deskpost')), '1590: all problems name a command');
      check(remedy ? problems.some((problem: string) => problem.includes(remedy)) : problems.length === 0,
        '1590: the expected triager remedy is present');
    };
    prepare(0, { state: 'none' }, 'deskpost reports triager');
    fs.mkdirSync(path.dirname(state), { recursive: true });
    const write = (fields: object) => fs.writeFileSync(state, JSON.stringify({ schema: 1, library_id: local, ...fields }));
    write({});
    prepare(0, { state: 'none' }, 'deskpost reports triager');
    write({ reports_triager: pin });
    prepare(0, { state: 'this-seat' });
    prepare(1, { state: 'other-seat', seat: 'first' }, 'deskpost reports triager');
    write({ reports_triager: claimants[1], entries_seen: [{ library_id: far, library_card: 'far' }] });
    prepare(0, { state: 'other-library', library_id: far, library_card: 'far', seat: 'reviewer' }, 'deskpost reports send-pending');
    write({ reports_triager: pin, reports_triager_conflict: { claimants } });
    prepare(0, { state: 'conflict', claimants }, 'deskpost reports triager --follow');
    fs.writeFileSync(state, 'damaged');
    prepare(0, { state: 'unknown' }, 'deskpost postbox status');
  } finally { await w.dispose(); }
}

async function section1591(): Promise<void> {
  const w = await letterWorkspace('w43-reports');
  try {
    for (const who of [0, 1]) {
      equal(w.cli(who, ['desk', 'open', 'book', 'reports', '--location', 'shelf']).exit, 0, '1591: Reports open');
    }
    const capture = (who: number, title: string): string => {
      const report = w.json(w.cli(who, ['capture', 'reports', '--local', '--title', title, '--body', 'Fixture report', '--json']));
      return String(report.page ?? String(report.note_page).replace(/^.*\/wiki\//, ''));
    };
    const first = capture(0, 'First report');
    const second = capture(1, 'Second report');
    const suspected = capture(0, 'sUsPeCtEd fixture report');
    const suspectedFile = path.join(w.ws, 'shelf', 'reports', 'wiki', suspected + '.md');
    fs.writeFileSync(suspectedFile, fs.readFileSync(suspectedFile, 'utf8').replace('review: pending',
      'review: pending\nfrom_library_id: 13131313-1313-4313-8313-131313131313\nfrom_library_card: Far Library'));

    const record = 'projects/first/notes/held-review';
    const actions = JSON.stringify([{ kind: 'hold', source: 'holding', source_slug: 'reports', source_page: first, record }]);
    const batch = ['triage', 'batch', '--actions', actions, '--json'];
    const plan = w.json(w.cli(0, [...batch, '--preflight']));
    w.json(w.cli(0, [...batch, '--user-confirmed', '--plan-id', String(plan.plan_id)]));

    const prepare = () => w.json(w.cli(0, ['triage', 'prepare', '--json']));
    const noRegister = prepare();
    equal(noRegister.train, null, '1591: no train register');
    same(noRegister.reports?.map((report: any) => report.train_items), [[], [], []], '1591: no register gives empty matches');
    const add = (id: string, title: string, source: string) =>
      w.json(w.cli(0, ['train', 'add', id, '--title', title, '--place', 'running', '--source', source, '--json']));
    const doneTitle = 'Fix ' + second.replace(/^notes\//, '');
    add('first-fix', 'First fix', 'reports/' + first);
    add('second-fix', doneTitle, 'fixture');
    w.json(w.cli(0, ['train', 'close', 'second-fix', '--done', '--note', 'Landed as abc123', '--json']));
    const note = 'Resolves ' + suspected;
    add('note-fix', 'Note fix', 'fixture');
    w.json(w.cli(0, ['train', 'close', 'note-fix', '--done', '--note', note, '--json']));
    add('first-follow-up', 'First follow-up', 'reports/' + first);

    const answer = prepare();
    equal(answer.report_count, 3, '1591: three pending Reports');
    equal(answer.held_count, 1, '1591: one held Report');
    const reports = new Map<string, any>(answer.reports?.map((report: any) => [report.page, report]) ?? []);
    const fields = (page: string) => {
      const { received, filed_by_this_seat, suspected, train_items } = reports.get(page) ?? {};
      return { received, filed_by_this_seat, suspected, train_items };
    };
    same(fields(first), { received: false, filed_by_this_seat: true, suspected: false,
      train_items: [
        { id: 'first-fix', title: 'First fix', status: 'open', place: 'running', note: '' },
        { id: 'first-follow-up', title: 'First follow-up', status: 'open', place: 'running', note: '' },
      ] }, '1591: local filer and source match');
    same(fields(second), { received: false, filed_by_this_seat: false, suspected: false,
      train_items: [{ id: 'second-fix', title: doneTitle, status: 'done', place: 'running', note: 'Landed as abc123' }] }, '1591: other filer and done title match');
    same(fields(suspected), { received: true, filed_by_this_seat: false, suspected: true,
      train_items: [{ id: 'note-fix', title: 'Note fix', status: 'done', place: 'running', note }] }, '1591: received and suspected');
    check(Boolean(reports.get(first)?.held), '1591: held date is present');
    equal(reports.get(first)?.held_record, record, '1591: hold names its record');

    fs.writeFileSync(path.join(w.ws, 'internal', 'train', 'register.json'), 'damaged');
    const damaged = prepare();
    same(damaged.reports?.map((report: any) => report.train_items), [null, null, null], '1591: unreadable register gives unknown matches');
    check(damaged.problems?.some((problem: string) => problem.includes('deskpost train --json')), '1591: unreadable register names its remedy');
    check(damaged.problems?.every((problem: string) => problem.includes('deskpost')), '1591: all problems name a command');
  } finally { await w.dispose(); }

  // PREPARE READS THE REPORTS BOOK ALONE (kickoffs/s247 row 1): the same pending Report rows the whole inventory gives,
  // with no letter, Holding note, Notebook page or other journal read and no Git run.
  const { triagePrepare } = await import('../../src/triage.ts');
  const { triageInventory } = await import('../../src/triageinventory.ts');
  const lib = await journalLibrary('s247-prepare');
  try {
    const full = triageInventory(lib.ws, 'notebook') as Record<string, any>;
    const expected = (full.holding_notes as Array<Record<string, any>>).filter(note => note.book === 'reports' && note.review !== 'done');
    const ran = await countedRun(lib.ws, 'first', () => triagePrepare(lib.ws) as Record<string, any>);
    const rows = (ran.value.reports as Array<Record<string, any>>).map(({ received, filed_by_this_seat, suspected, train_items, ...row }) => row);
    same(rows, expected, '1591: prepare gives the pending Report rows the whole inventory gives');
    const status = (page: string) => expected.find(note => note.page === page)?.copy_status;
    same([status(lib.reports.plain), status(lib.reports.copied), status(lib.reports.drifted), status(lib.reports.undone), status(lib.reports.incomplete)],
      ['no-known-copy-record', 'known-current-copy', 'known-copy-drifted', 'undone', 'no-known-copy-record'], '1591: the fixture covers every copy state');
    equal(expected.length, 7, '1591: seven pending Reports, the done one left out');
    check(Boolean(expected.find(note => note.page === lib.reports.held)?.held), '1591: the held Report is held');
    equal(ran.value.reports.find((report: any) => report.page === lib.reports.received)?.received, true, '1591: the received Report is received');
    // The rows pinned field by field, not only against the shared row builder.
    const row = (page: string) => (ran.value.reports as Array<Record<string, any>>).find(report => report.page === page) ?? {};
    const fileSha = (page: string) => createHash('sha256').update(fs.readFileSync(lib.reportFile(page))).digest('hex');
    same([row(lib.reports.received).from_library_id, row(lib.reports.received).from_library_card], ['13131313-1313-4313-8313-131313131313', 'Far Library'], '1591: the received Report names its Library');
    equal(row(lib.reports.held).held_record, 'projects/first/notes/held-review', '1591: the held Report names its record');
    const copyJournal = (page: string) => `project-first-${createHash('sha256').update('copy ' + page).digest('hex')}.json`;
    same([row(lib.reports.copied).known_projects, row(lib.reports.copied).journals, row(lib.reports.incomplete).journals], [['first'], [copyJournal(lib.reports.copied)], []],
      '1591: the copy names its Hub and journal; the incomplete one none');
    same((['plain', 'received', 'held', 'copied', 'drifted', 'undone', 'incomplete'] as const).map(name => row(lib.reports[name]).title),
      ['Plain report', 'Received report', 'Held report', 'Copied report', 'Drifted report', 'Undone report', 'Incomplete report'], '1591: each row carries its title');
    check([lib.reports.plain, lib.reports.copied, lib.reports.received].every(page => row(page).sha256 === fileSha(page) && row(page).path === `shelf/reports/wiki/${page}.md`
      && row(page).book === 'reports' && row(page).review === 'pending' && row(page).from_seat === 'first'), '1591: each row hashes the bytes of its note and names its path, Book and filer');
    same(Object.keys(row(lib.reports.plain)).sort(), ['book', 'captured', 'copy_status', 'filed_by_this_seat', 'for_seat', 'from_seat', 'journals', 'known_books', 'known_projects',
      'page', 'path', 'received', 'review', 'sha256', 'suspected', 'title', 'train_items'], '1591: a plain Report row has the base fields');
    check(full.holding_books.includes('letters') && full.holding_books.includes('holding') && full.page_count >= 3,
      '1591: the fixture holds letters, Holding notes and Notebook pages: ' + JSON.stringify([full.holding_books, full.page_count]));
    const outside = ran.reads.filter(file => file.startsWith('notebook/') || (file.startsWith('shelf/') && !file.startsWith('shelf/reports/') && file !== 'shelf/_catalog.md'));
    same(outside, [], '1591: prepare reads no letter, Holding note or Notebook page');
    const journalsRead = ran.reads.filter(file => file.startsWith('internal/publication-journals/')).map(file => path.basename(file));
    // Exactly the journals of no known writer, each once: the four Hub copies (the incomplete one included), the legacy
    // publication and the unreadable one; no Hub-edit, new-page, tidy, close or collection-page journal.
    const unknownWriters = fs.readdirSync(lib.journals).filter(name => /^(project-first-|fixture-|zz-)/.test(name)).sort();
    equal(unknownWriters.length, 6, '1591: the fixture has six journals of no known writer');
    same([...journalsRead].sort(), unknownWriters, '1591: prepare reads exactly the journals that can name a Report copy, each once');
    equal(ran.git, 0, '1591: prepare runs no Git');
    // The negative control: the whole inventory, given the same counter, reads the decoys and runs Git.
    const whole = await countedRun(lib.ws, 'first', () => triageInventory(lib.ws, 'notebook'));
    check(whole.reads.filter(file => file.includes('notes-decoy-')).length === 1000 && whole.git > 0, '1591: the counter sees the whole inventory read the decoys and run Git');
    // No Reports Book: no rows, as the inventory gives none.
    fs.rmSync(path.join(lib.ws, 'shelf', 'reports'), { recursive: true, force: true });
    const absent = await countedRun(lib.ws, 'first', () => triagePrepare(lib.ws) as Record<string, any>);
    same([absent.value.reports, absent.value.report_count], [[], 0], '1591: an absent Reports Book gives no Reports');
    same((triageInventory(lib.ws, 'notebook') as Record<string, any>).holding_notes.filter((note: any) => note.book === 'reports'), [], '1591: as the inventory gives none');
  } finally { await lib.dispose(); }
}

async function section1592(): Promise<void> {
  const w = await letterWorkspace('w43-program');
  try {
    const version = w.json(runCli(['--version'])).binary_version;
    check(typeof version === 'string' && version.length > 0, '1592: the program reports a version');
    const answer = w.json(w.cli(0, ['triage', 'prepare', '--json']));
    same(answer.program, { version, tag: 'v' + version }, '1592: prepare gives the installed version and private source tag');
  } finally { await w.dispose(); }
}

async function section1593(): Promise<void> {
  const w = await letterWorkspace('w43-record');
  try {
    const hub = 'projects/first';
    const page = path.join(w.ws, 'collection', hub, 'classes.md');
    const prepare = () => w.json(w.cli(0, ['triage', 'prepare', '--json']));
    const empty = { hub, classes_page: null, classes: null, fields: [] };
    same(prepare().record, empty, '1593: no classes page means no class fields');
    fs.writeFileSync(page, '# Classes\n\n## First class\n\nState: due (seeded for the test)\n\n## Second class\n\nNo state.');
    same(prepare().record, {
      hub, classes_page: hub + '/classes',
      classes: [{ name: 'First class', state: 'due' }, { name: 'Second class', state: null }],
      fields: ['Class', 'Missed by'],
    }, '1593: the Hub supplies class names, states and verdict fields');

    equal(w.cli(0, ['desk', 'close', 'project', 'first']).exit, 0, '1593: close the Hub');
    const closed = prepare();
    same(closed.record, empty, '1593: a closed Hub does not disclose the classes page');
    check(closed.problems?.some((problem: string) => problem.includes('deskpost desk open project first')), '1593: the closed Hub names its remedy');
    check(closed.problems?.every((problem: string) => problem.includes('deskpost')), '1593: all problems name a command');
  } finally { await w.dispose(); }

  const unreadable = await letterWorkspace('w44-unreadable-desk');
  try {
    const desk = path.join(unreadable.ws, '.claude', 'seats', 'first', '.open-projects');
    fs.writeFileSync(path.join(unreadable.ws, 'collection', 'projects/first', 'classes.md'),
      '# Classes\n\n## First class\n\nState: due (seeded for the test)\n');
    const readable = unreadable.json(unreadable.cli(0, ['triage', 'prepare', '--json']));
    equal(readable.record?.classes_page, 'projects/first/classes', '1593: the readable Desk finds the classes page');
    same(readable.record?.classes, [{ name: 'First class', state: 'due' }], '1593: the readable Desk supplies the seeded class');
    let unlock: () => void;
    if (process.platform === 'win32') {
      const { openShareNothing } = await import('../../src/seatclaim.ts');
      const handle = openShareNothing(desk);
      unlock = () => handle.close();
    } else {
      fs.chmodSync(desk, 0);
      unlock = () => fs.chmodSync(desk, 0o600);
    }
    try {
      if (process.platform !== 'win32') {
        let readable = true;
        try { fs.readFileSync(desk); } catch { readable = false; }
        if (readable) {
          check(true, '1593: unreadable Desk case skipped: this account can read mode 000');
          return;
        }
      }
      const result = unreadable.cli(0, ['triage', 'prepare', '--json']);
      equal(result.exit, 0, '1593: prepare answers with an unreadable Desk: ' + result.stdout + result.stderr);
      if (result.exit !== 0) return;
      const answer = unreadable.json(result);
      equal(answer.record?.classes_page, null, '1593: unknown Desk leaves the classes page unknown');
      equal(answer.record?.classes, null, '1593: unknown Desk leaves classes unknown');
      equal(answer.problems?.filter((problem: string) => problem.includes('deskpost desk names the fault')).length,
        1, '1593: the unreadable Desk names its remedy once');
    } finally { unlock(); }
  } finally { await unreadable.dispose(); }
}

async function section1594(): Promise<void> {
  const w = await letterWorkspace('w43-prepare-help');
  try {
    const seatless = w.cli(2, ['triage', 'prepare', '--json']);
    equal(seatless.exit, 1, '1594: seatless prepare refuses');
    const refusal = JSON.parse(seatless.stdout.trim() || '{}');
    check(JSON.stringify(refusal).includes('needs a seat'), '1594: JSON refusal names the missing seat');

    for (const [word, reason] of [['stray', /takes no words/i], ['--no-such-option', /has no --no-such-option/i]] as const) {
      const result = w.cli(0, ['triage', 'prepare', word]);
      equal(result.exit, 1, '1594: prepare refuses ' + word);
      check(reason.test(result.stderr + result.stdout) && (result.stderr + result.stdout).includes(word), '1594: refusal names ' + word);
    }

    const help = w.cli(0, ['triage', '--help']);
    equal(help.exit, 0, '1594: triage help succeeds');
    check(help.stdout.includes('|prepare|') && help.stdout.includes('prepare lists, from this Library'), '1594: help gives usage and details');
    const reference = fs.readFileSync(path.join(PROGRAM_ROOT, '.claude', 'skills', 'library-help', 'references', 'capture-and-triage.md'), 'utf8');
    check(reference.includes('Before a triage, library triage prepare') && /a source it cannot read is a named problem/i.test(reference), '1594: library-help describes prepare');

    for (const book of ['reports', 'holding']) {
      equal(w.cli(0, ['desk', 'open', 'book', book, '--location', 'shelf']).exit, 0, '1594: open ' + book);
    }
    const report = w.json(w.cli(0, ['capture', 'reports', '--local', '--title', 'Local verdict', '--body', 'Fixture Report', '--json']));
    const holding = w.json(w.cli(0, ['capture', 'holding', '--title', 'Held note', '--body', 'Fixture note', '--json']));
    const captureReport = (who: number, title: string, body: string) =>
      w.json(w.cli(who, ['capture', 'reports', '--local', '--title', title, '--body', body, '--json']));
    equal(captureReport(1, 'Other writer', 'Fixture note').duplicate_warning, undefined, '1594: another seat does not match');
    equal(captureReport(0, 'Different body', 'Different note').duplicate_warning, undefined, '1594: a different body does not match');
    const duplicate = captureReport(0, 'Same body', 'Fixture note');
    check(duplicate.status === 'captured' && String(duplicate.duplicate_warning).includes(holding.note_page),
      '1594: another Book accepts the same body and names the earlier capture');
    const heldFile = path.join(w.ws, 'shelf', 'holding', 'wiki', String(holding.page) + '.md');
    const old = new Date(Date.now() - 61 * 60 * 1000).toISOString().replace(/\.\d{3}Z$/, 'Z');
    fs.writeFileSync(heldFile, fs.readFileSync(heldFile, 'utf8').replace(/^captured: .*$/m, 'captured: ' + old));
    equal(captureReport(0, 'Older match', 'Fixture note').duplicate_warning, undefined, '1594: a match over an hour old does not warn');
    const reportPage = report.page ?? String(report.note_page).replace(/^.*\/wiki\//, '');
    const action = { kind: 'review', source: 'holding', source_slug: 'reports', source_page: reportPage, outcome: 'confirmed' };
    const validate = (label: string, fields: object) => {
      const result = w.cli(0, ['triage', 'validate', '--actions', JSON.stringify([{ ...action, ...fields }]), '--json']);
      equal(result.exit, 1, '1594: validate refuses ' + label);
      return result.stdout + result.stderr;
    };
    const original = 'outcome and outcome_note are fields only a review close of a received Report takes.';
    const local = validate('local Report close', { outcome_note: 'x' });
    check(local.includes(original) && local.includes('deskpost triage prepare'), '1594: the local Report close names the verdict record: ' + local);
    for (const [label, fields] of [
      ['local Report hold', { kind: 'hold', record: 'projects/first/notes/held-review' }],
      ['local Report reopen', { reopen: true }],
      ['Holding note close', { source_slug: 'holding', source_page: holding.page }],
    ] as const) {
      const message = validate(label, fields);
      check(message.includes(original) && !message.includes('triage prepare'), '1594: the refusal is unchanged for ' + label + ': ' + message);
    }
    check(help.stdout.includes("A local Report's close takes neither; its verdict goes on the triaging seat's Hub record, which triage prepare names."),
      '1594: help names the local verdict record');
    check(reference.includes("A local Report's close refuses those fields; its verdict goes on the triaging seat's Hub record, which `library triage prepare` names (`record.hub`)."),
      '1594: library-help names the local verdict record');

    const registryPath = path.join(w.ws, '.claude', 'seats', '_registry.json');
    const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
    registry.seats = registry.seats.filter((entry: { seat: string }) => entry.seat !== 'first');
    fs.writeFileSync(registryPath, JSON.stringify(registry));
    const noHub = w.json(w.cli(0, ['triage', 'prepare', '--json']));
    equal(noHub.hub, null, '1594: no Hub registered for this seat');
    check(noHub.problems?.some((problem: string) => problem.includes('deskpost seat status first')), '1594: missing Hub names its remedy');
  } finally { await w.dispose(); }
}

/** append-section adds to one ### subsection (kickoffs/s219 row 5). */
async function section1563(): Promise<void> {
  const w = await letterWorkspace('s219-subsection');
  try {
    const fixture = closeFixture(w, [], []);
    const notes = '## Notes\n\nIntro line.\n\n### A\n\n- a1\n\n### B\n\nPara b.\n\n### C\n\n- c1\n';
    const base = fixture.rootText().replace(/\n*$/, '\n\n') + notes;
    fs.writeFileSync(fixture.root, base);
    const append = (subsection: string, content: string, extra: string[] = []) =>
      w.cli(0, ['hub', 'edit', 'first', '--mode', 'append-section', '--section', 'Notes', '--subsection', subsection, '--content', content, ...extra, '--json']);
    const first = append('A', '- a2');
    equal(first.exit, 0, '1563: append to the first subsection: ' + (first.stdout + first.stderr).slice(0, 400));
    equal(fixture.rootText(), base.replace('### A\n\n- a1\n\n### B', '### A\n\n- a1\n- a2\n\n### B'), '1563: the item joins the first subsection\'s list, before ### B, and nothing else changes');
    const afterFirst = fixture.rootText();
    const last = append('### C', 'Para c.');
    equal(last.exit, 0, '1563: append to the last subsection: ' + (last.stdout + last.stderr).slice(0, 400));
    equal(fixture.rootText(), afterFirst.replace(/### C\n\n- c1\n$/, '### C\n\n- c1\n\nPara c.\n'), '1563: the paragraph ends the last subsection, and nothing else changes');
    const unchanged = fixture.rootText();
    const missing = append('D', '- d1');
    const missingSaid = missing.stdout + missing.stderr;
    check(missing.exit !== 0 && missingSaid.includes("holds no subsection '### D'") && missingSaid.includes("'A', 'B', 'C'"), '1563: a missing heading is refused naming the subsections: ' + missingSaid.slice(0, 400));
    const both = w.cli(0, ['hub', 'edit', 'first', '--mode', 'append-section', '--section', 'Next', '--subsection', 'A',
      '--content', '- [ ] Run x9: [[projects/first/kickoffs/x9]]', '--supersedes', 'Run x1:', '--json']);
    check(both.exit !== 0 && (both.stdout + both.stderr).includes('--subsection cannot be used with --supersedes'), '1563: --subsection with --supersedes is refused: ' + (both.stdout + both.stderr).slice(0, 400));
    equal(fixture.rootText(), unchanged, '1563: the refused edits wrote nothing');
    fs.writeFileSync(fixture.root, unchanged + '\n### B\n\n- b2\n');
    const doubled = append('B', '- b3');
    const doubledSaid = doubled.stdout + doubled.stderr;
    check(doubled.exit !== 0 && doubledSaid.includes("'### B' 2 times") && doubledSaid.includes("'A', 'B', 'C', 'B'"), '1563: a doubled heading is refused naming the subsections: ' + doubledSaid.slice(0, 400));
    equal(fixture.rootText(), unchanged + '\n### B\n\n- b2\n', '1563: the doubled case wrote nothing');
  } finally { await w.dispose(); }
}

async function section1509(): Promise<void> {
  const { readNeedsYou } = await import('../../src/needsyou.ts');
  const { pageComparisonSha256 } = await import('../../src/sha.ts');
  const w = await letterWorkspace('s213-queue-end-to-end');
  try {
    makeDevHub(w.ws, 'first');
    const hubDir = path.join(w.ws, 'collection', 'projects', 'first');
    const edit = (args: string[]) => w.cli(0, ['hub', 'edit', 'first', ...args, '--json']);
    // deskpost-lead-style posting: the page with new-page, then its pointer with the page's sha256.
    for (const id of ['p1', 'p2']) {
      const file = path.join(w.root, `${id}.md`);
      fs.writeFileSync(file, kickoffText(id, 'Revision: **r1**.\n\n'));
      const posted = edit(['--mode', 'new-page', '--page', `kickoffs/${id}`, '--content-path', file]);
      equal(posted.exit, 0, `1509: posting kickoffs/${id}: ${posted.stderr.slice(0, 300)}`);
      const sha = pageComparisonSha256(fs.readFileSync(path.join(hubDir, 'kickoffs', `${id}.md`), 'utf8'));
      w.json(edit(['--mode', 'append-section', '--section', 'Next', '--content', `- [ ] Run ${id}: [[projects/first/kickoffs/${id}]] (r1, sha256 \`${sha}\`, base \`0000000\`, posted; a fixture)`]));
    }
    const received = await fileKickoffLetter(w, 'k3', kickoffText('k3'));
    equal(w.cli(0, ['kickoff', 'receive', received.letter, '--json']).exit, 0, '1509: receiving k3 appends the third pointer');
    const hub = fs.readFileSync(path.join(hubDir, '_project.md'), 'utf8');
    for (const id of ['p1', 'p2', 'k3']) {
      const sha = pageComparisonSha256(fs.readFileSync(path.join(hubDir, 'kickoffs', `${id}.md`), 'utf8'));
      check(hub.split('\n').some(line => line.startsWith(`- [ ] Run ${id}:`) && line.includes(`sha256 \`${sha}\``)), `1509: Run ${id} carries its page hash`);
    }
    const open = (id: string) => w.cli(0, ['kickoff', 'check', '--open', id]).exit;
    same(['p1', 'p2', 'k3'].map(open), [0, 1, 1], '1509: only the first queued pointer opens');
    const needs = () => readNeedsYou(w.ws).sections.find(section => section.key === 'kickoffs')!.items.filter(item => item.seat === 'first').map(item => item.text);
    same(needs(), ['first: p1, waiting for you to start the seat and say yes.', 'first: 2 more queued'], '1509: needs-you before the first starts');
    w.json(edit(['--mode', 'check-item', '--section', 'Next', '--match-text', 'Run p1:']));
    same(needs(), ['first: p2, waiting for you to start the seat and say yes.', 'first: 1 more queued'], '1509: needs-you after the first is ticked');
    same(['p2', 'k3'].map(open), [0, 1], '1509: after the tick the second opens');
  } finally { await w.dispose(); }
}

async function withReadingFixture(section: number, run: (fixture: ReturnType<typeof readingFixture>) => Promise<void> | void): Promise<void> {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), `kernel-${section}-`)));
  try {
    await run(readingFixture(root, section));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

function readingFixture(root: string, section: number) {
  const env = { LIBRARY_WORKSPACES: path.join(root, 'reg'), LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '', LIBRARY_WORKSPACE: '', AI_LIBRARY_MCP_URL: '', AI_LIBRARY_PROJECT_ID: '' };
  const cli = (lib: string, args: string[], seat = '') => runCli([...args, '--workspace', lib], { cwd: root, env: { ...env, LIBRARY_SEAT: seat } });
  const json = (ran: ReturnType<typeof cli>): Record<string, unknown> => {
    equal(ran.exit, 0, `${section}: command succeeds: ${ran.stderr}`);
    try { return JSON.parse(ran.stdout) as Record<string, unknown>; } catch { return {}; }
  };
  const library = (seat: string, card?: string, url?: string) => {
    const lib = path.join(root, seat);
    equal(runCli(['init', lib], { cwd: root, env }).exit, 0, `${section}: ${seat}'s Library initialises`);
    equal(cli(lib, ['hub', 'new', `work-${seat}`, '--title', `Work ${seat}`]).exit, 0, `${section}: ${seat}'s Hub is made`);
    equal(cli(lib, ['seat', 'start', seat, '--project', `work-${seat}`, '--no-launch']).exit, 0, `${section}: ${seat} is made`);
    fs.writeFileSync(path.join(lib, '.claude', 'seats', seat, '.open-books'), 'shelf/letters\nshelf/holding\n');
    if (card && url) {
      const pre = json(cli(lib, ['library', 'card', '--set', card, '--preflight', '--json']));
      equal(cli(lib, ['library', 'card', '--set', card, '--user-confirmed', '--plan-id', String(pre['plan_id'])]).exit, 0, `${section}: ${seat}'s card is set`);
      const setup = json(cli(lib, ['postbox', 'setup', '--url', url, '--preflight', '--json']));
      const applied = json(cli(lib, ['postbox', 'setup', '--url', url, '--user-confirmed', '--plan-id', String(setup['plan_id']), '--json']));
      check(applied['written'] === true, `${section}: ${seat}'s Postbox is set up`);
    }
    return lib;
  };
  const notes = (lib: string) => path.join(lib, 'shelf', 'letters', 'wiki', 'notes');
  const files = (lib: string) => fs.existsSync(notes(lib)) ? fs.readdirSync(notes(lib)) : [];
  const server = async () => {
    const storage = path.join(root, 'server');
    fs.mkdirSync(storage);
    return startPostboxServer(storage);
  };
  return { root, cli, json, library, notes, files, server };
}

// A WOKEN SEAT ANSWERS AN IN-SCOPE REVIEW REQUEST WITHOUT A YES (kickoffs/s293-r2 row 11; Report 2026-12-17, "a seat waits
// on Eric's yes to send a letter answering another seat"). Unattended: no reader answers anything here. The answer is one
// capture with no preview or plan, the asker sees it, and a session that does not hold the seat is told the exact blocker.
async function section1578(): Promise<void> {
  const w = await letterWorkspace('s293-r2-1578');
  try {
    const ask = w.capture(0, ['--why', 'for-seat', '--for', 'second', '--title', 'Review request: read range a..b'], 'claude');
    const page = String(ask['page'] ?? '');
    check(page.startsWith('notes/'), `1578: the review request was not filed: ${JSON.stringify(ask)}`);
    const waiting = w.cli(1, ['letters', 'list'], 'codex');
    check(waiting.exit === 0 && waiting.stdout.includes('Review request'), `1578: the woken seat does not see the request: ${waiting.stdout.slice(0, 300)}`);
    // The answer: no --preflight, no --plan-id, no --user-confirmed, and nothing in its output asks for one.
    const answer = w.cli(1, ['capture', 'letters', '--answers', page, '--title', 'Review answer: no findings', '--body', 'Read a..b; no findings.', '--json'], 'codex');
    const answered = w.json(answer);
    check(answer.exit === 0 && typeof answered['page'] === 'string', `1578: the woken seat could not send its answer: ${answer.stderr.slice(0, 300)}`);
    check(!('plan_id' in answered) && answered['confirmation_required'] !== true && !/user-confirmed|plan-id|approv/i.test(answer.stdout + answer.stderr),
      `1578: the answer asked for approval: ${(answer.stdout + answer.stderr).slice(0, 400)}`);
    const back = w.cli(0, ['letters', 'list'], 'claude');
    check(back.exit === 0 && back.stdout.includes('Review answer'), `1578: the asker does not see the answer: ${back.stdout.slice(0, 300)}`);
    // A session that does not hold the seat: refused, with the blocker named, and nothing written.
    const before = fs.readdirSync(path.join(w.ws, 'shelf', 'letters', 'wiki', 'notes')).length;
    const stray = w.cli(2, ['capture', 'letters', '--answers', page, '--title', 'Stray answer', '--body', 'No'], 'codex');
    check(stray.exit !== 0 && /seat/i.test(stray.stderr) && !/user-confirmed|plan-id/i.test(stray.stderr),
      `1578: a session not holding the seat was not told its blocker: ${stray.exit} ${stray.stderr.slice(0, 300)}`);
    equal(fs.readdirSync(path.join(w.ws, 'shelf', 'letters', 'wiki', 'notes')).length, before, '1578: the refused answer wrote a note');
  } finally { await w.dispose(); }
}

async function section1580(): Promise<void> {
  await withReadingFixture(1580, async t => {
    const local = t.library('local');
    check(!Object.hasOwn(t.json(t.cli(local, ['letters', 'list', '--json'], 'local')), 'postbox'), '1580: no Postbox gives no JSON field');
    equal(t.cli(local, ['letters', 'list'], 'local').stdout.trim(), "No open letters for seat 'local'.", '1580: no Postbox leaves the text alone');

    const server = await t.server();
    try {
      const home = t.library('asker', 'Home Office', server.url);
      const far = t.library('clerk', 'Far Office', server.url);
      const sent = t.json(t.cli(home, ['capture', 'letters', '--for', 'clerk', '--library', 'Far Office',
        '--title', 'A new letter', '--body', 'Please read this.', '--json'], 'asker'));
      const listed = t.json(t.cli(far, ['letters', 'list', '--json'], 'clerk'));
      const letters = listed['letters'] as Record<string, unknown>[] | undefined;
      check(letters?.some(letter => letter['title'] === 'A new letter' && letter['delivery_id'] === sent['delivery_id']) ?? false,
        '1580: letters list finds the delivery without an earlier Postbox check');
      const postbox = listed['postbox'] as Record<string, unknown> | undefined;
      check(postbox?.['checked'] === true && postbox['filed'] === 1, '1580: JSON reports a successful check that filed one letter');

      equal(t.cli(far, ['hub', 'new', 'work-desk', '--title', 'Work desk']).exit, 0, '1580: a second seat\'s Hub is made in Far Office');
      equal(t.cli(far, ['seat', 'start', 'desk', '--project', 'work-desk', '--no-launch']).exit, 0, '1580: a second seat is made in Far Office');
      fs.writeFileSync(path.join(far, '.claude', 'seats', 'desk', '.open-books'), 'shelf/letters\nshelf/holding\n');
      const other = t.json(t.cli(home, ['capture', 'letters', '--for', 'clerk', '--library', 'Far Office',
        '--title', 'For the other seat', '--body', 'Not for desk.', '--json'], 'asker'));
      const plain = t.cli(far, ['letters', 'list'], 'desk');
      equal(plain.exit, 0, '1580: the plain list succeeds: ' + plain.stderr);
      check(plain.stdout.startsWith("No open letters for seat 'desk'.") && !plain.stdout.includes('For the other seat'),
        '1580: the calling seat\'s inbox is empty and names its seat: ' + plain.stdout);
      check(plain.stdout.includes('Postbox checked now: 1 letter or Report filed for this Library, for any of its seats.'),
        '1580: the success line says the one letter was filed for the Library: ' + plain.stdout);
      const clerk = t.json(t.cli(far, ['letters', 'list', '--json'], 'clerk'));
      const clerkLetters = clerk['letters'] as Record<string, unknown>[] | undefined;
      check(clerkLetters?.some(letter => letter['title'] === 'For the other seat' && letter['delivery_id'] === other['delivery_id']) ?? false,
        '1580: the recipient seat lists the delivery filed during the other seat\'s check');
      equal((clerk['postbox'] as Record<string, unknown> | undefined)?.['filed'], 0, '1580: the recipient\'s own check files nothing more');

      const offline = t.library('offline', 'Offline Office', server.url);
      equal(t.cli(offline, ['capture', 'letters', '--for', 'offline', '--title', 'Already filed', '--body', 'Local text.'], 'offline').exit,
        0, '1580: a local letter is filed for the offline case');
      const stateFile = path.join(offline, 'internal', 'postbox', 'state.json');
      const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
      const lastCheck = '2026-11-19T12:00:00Z';
      const { createServer } = await import('node:net');
      const reservation = createServer();
      await new Promise<void>(resolve => reservation.listen(0, '127.0.0.1', resolve));
      const address = reservation.address();
      if (!address || typeof address === 'string') throw new Error('no local port reserved');
      await new Promise<void>((resolve, reject) => reservation.close(error => error ? reject(error) : resolve()));
      fs.writeFileSync(stateFile, JSON.stringify({ ...state, url: `http://127.0.0.1:${address.port}/mcp`, last_check: lastCheck }));
      const start = performance.now();
      const unreachable = t.cli(offline, ['letters', 'list'], 'offline');
      check(unreachable.exit === 0 && performance.now() - start < 30000 && unreachable.stdout.includes('Already filed'),
        '1580: a closed port leaves the earlier letter readable within the child limit');
      check(unreachable.stdout.includes('Postbox not reached') && unreachable.stdout.includes(lastCheck),
        '1580: a closed port is reported with the last successful check time');
    } finally {
      server.stop();
    }
  });
}

async function section1581(): Promise<void> {
  const { openVerdict } = await import('../../src/kickoffcheck.ts');
  const remedy = (text: string) => text.startsWith('projects/') && text.includes('has no pending Run pointer')
    && text.includes('deskpost letters list') && text.includes('deskpost kickoff receive');
  const verdict = openVerdict([], 'second', 's1');
  check(verdict.message.startsWith('projects/second has no pending Run pointer') && remedy(verdict.message),
    '1581: the no-pointer verdict names how to find and receive a Kickoff letter');
  await withReadingFixture(1581, async t => {
    const server = await t.server();
    try {
      const home = t.library('asker', 'Home Office', server.url);
      const far = t.library('clerk', 'Far Office', server.url);
      const page = path.join(home, 'collection', 'projects', 'work-asker', 'kickoffs', 'k1.md');
      fs.mkdirSync(path.dirname(page), { recursive: true });
      fs.writeFileSync(page, `# k1 kickoff\n\nTRAIN: filled\nWHY NOW: filled\nSIZE: filled\nOWNS: filled\nOWNS PATHS:\n- \x60a.ts\x60\nSTAY OUT OF: filled\nWHERE THINGS STAND: filled\nMERGE: filled\nROWS:\n1. **A row**: change a.\n   Done when: section 1 passes.\nCOMMANDS: filled\nCHARTER: filled\nNOT CHARTERED: filled\nRULES: filled\nSTANDING ANSWERS: filled\nOPEN: filled\nCLOSE:\n- **Stop.**\n`);
      const sent = t.json(t.cli(home, ['kickoff', 'send', 'kickoffs/k1', '--library', 'Far Office', '--for', 'clerk', '--json'], 'asker'));
      const opened = t.cli(far, ['kickoff', 'check', '--open', 'k1'], 'clerk');
      check(opened.exit === 1 && remedy((opened.stderr || opened.stdout).trim()),
        '1581: checking before receiving gives the remedy: ' + opened.stdout + opened.stderr);
      const delivery = String(sent['delivery_id'] ?? '');
      const name = t.files(far).find(file => fs.readFileSync(path.join(t.notes(far), file), 'utf8').includes(`\ndelivery_id: ${delivery}\n`));
      check(typeof name === 'string' && delivery !== '', '1581: kickoff check itself already filed the delivery');
      const listed = t.json(t.cli(far, ['letters', 'list', '--json'], 'clerk'));
      const letters = listed['letters'] as Record<string, unknown>[] | undefined;
      check(letters?.some(letter => letter['delivery_id'] === delivery) ?? false, '1581: letters list shows the Kickoff letter');
      if (!name) return;
      const received = t.json(t.cli(far, ['kickoff', 'receive', `notes/${name.replace(/\.md$/, '')}`, '--json'], 'clerk'));
      check(String(received['pointer']).includes('Run k1:'), '1581: receiving the letter creates a pointer');
      equal(t.cli(far, ['kickoff', 'check', '--open', 'k1'], 'clerk').exit, 0, '1581: the received Kickoff can be opened');
    } finally {
      server.stop();
    }
  });
}

async function section1582(): Promise<void> {
  await withReadingFixture(1582, t => {
    const lib = t.library('reader');
    const send = (content: string[]) => t.cli(lib, ['capture', 'letters', '--for', 'reader', ...content], 'reader');
    const bodyFile = path.join(t.root, 'body.md');
    fs.writeFileSync(bodyFile, '# Only a heading\n\n');
    for (const content of [['--body', '# Only a heading'], ['--content-path', bodyFile]]) {
      const before = t.files(lib);
      const ran = send(content);
      check(ran.exit !== 0 && (ran.stdout + ran.stderr).includes('pass --content-path'), `1582: heading alone via ${content[0]} is refused with the remedy`);
      same(t.files(lib), before, `1582: heading alone via ${content[0]} writes no letter`);
    }
    fs.writeFileSync(bodyFile, '# A heading\n\nA line of text.\n');
    const written = send(['--content-path', bodyFile, '--json']);
    t.json(written);
    check(t.files(lib).some(name => fs.readFileSync(path.join(t.notes(lib), name), 'utf8').includes('# A heading\n\nA line of text.')),
      '1582: a letter with a heading and text is written');
    const holding = t.json(t.cli(lib, ['capture', 'holding', '--title', 'T', '--body', 'text', '--json'], 'reader'));
    check(typeof holding['note_page'] === 'string', '1582: a Holding Shelf note with text is written');
  });
}

async function section1583(): Promise<void> {
  await withReadingFixture(1583, t => {
    const lib = t.library('reader');
    const before = t.files(lib);
    const ran = t.cli(lib, ['capture', 'letters', '--answers', 'notes/question', '--library', 'Far Office',
      '--title', 'T', '--body', 'x'], 'reader');
    check(ran.exit !== 0 && (ran.stdout + ran.stderr).includes('--answers notes/<page> alone'),
      '1583: the refusal explains that --answers alone routes a reply');
    same(t.files(lib), before, '1583: the refused answer writes no letter');
  });
}

/** Shared records receive advice from every item naming them, in first-named order. */
async function section1584(): Promise<void> {
  const w = await letterWorkspace('c168-item-advice');
  try {
    writeTrain(w.ws, [['t-a', 'done', 'car:one'], ['t-b', 'open', 'car:one']], 'car:one');
    const letter = String(w.capture(1, ['--for', 'first', '--title', 'Closed record'])['page']);
    equal(w.cli(0, ['letters', 'close', letter]).exit, 0, '1584: the letter closes');
    const records = [
      { name: '`t-a`', source: 'train:t-a', state: 'train t-a: done' },
      { name: 'kickoffs/k1', source: 'projects/first/_project ## Next Run k1', state: 'kickoffs/k1: ticked' },
      { name: letter, source: `letters/${letter}`, state: `letter ${letter}: closed` },
    ];
    const next = ['- [x] Run k1: [[projects/first/kickoffs/k1]]'];
    for (const record of records) {
      for (const scenario of ['later qualifies', 'alone', 'ticked first']) {
        const a = `- [ ] A names ${record.name}. Closes when \`t-b\` closes.`;
        const now = scenario === 'alone' ? [a] : scenario === 'ticked first'
          ? [`- [x] Done names ${record.name}`, a] : [a, `- [ ] B names ${record.name}`];
        closeFixture(w, now, next);
        const status = await hubStatusOf(w, 0, 'first');
        equal(status.exit, 0, `1584: status succeeds for ${record.name}, ${scenario}`);
        const lines = status.lines.filter(line => line.group === 'pointers' && line.source === record.source);
        equal(lines.length, 1, `1584: ${record.name} appears once for ${scenario}`);
        equal(lines[0]?.text, record.state + (scenario === 'later qualifies' ? '; closed: tick or close this item' : ''),
          `1584: ${record.name} advice considers every item for ${scenario}`);
      }
    }
    closeFixture(w, [`- [ ] First ${letter}, then kickoffs/k1, then \`t-a\`. Closes when \`t-b\` closes.`,
      `- [ ] Later ${letter}, kickoffs/k1, \`t-a\``], next);
    const status = await hubStatusOf(w, 0, 'first');
    same(status.lines.filter(line => line.group === 'pointers').map(line => line.source),
      ['train:t-a', 'train:t-b', 'projects/first/_project ## Next Run k1', `letters/${letter}`],
      '1584: record lines retain their first-named order');
  } finally { await w.dispose(); }
}


/** Notes pointers must be shown text, and long revision names keep their pending state. */
async function section1585(): Promise<void> {
  const { hubStatusText } = await import('../../src/hubstatus.ts');
  const id = 'a' + 'long-name-'.repeat(7).slice(0, 68) + 'z';
  equal(id.length, 70, '1585: the revision id has 70 characters');
  const text = hubStatusText({ schema: 1, operation: 'Hub status', hub: 'projects/first', seat: 'first', lines: [
    { group: 'pointers', source: 'projects/first/_project', text: `kickoffs/${id}: pending; newer revision kickoffs/${id}-r2 posted` },
  ] });
  check(text.split('\n').every(line => line.length <= 69), '1585: revision lines fit 69 columns');
  check(text.includes('pending;'), '1585: pending state is whole: ' + text);
  check(text.split('\n').some(line => line.startsWith('  kickoffs/a') && line.includes('z: pending;')),
    '1585: the shortened name retains its first and last characters: ' + text);
  const w = await letterWorkspace('c168-shown-pointer');
  try {
    const fixture = closeFixture(w, [], []);
    const kickoffs = path.join(fixture.hubDir, 'kickoffs'), notes = path.join(fixture.hubDir, 'notes');
    fs.mkdirSync(kickoffs, { recursive: true });
    fs.mkdirSync(notes, { recursive: true });
    const file = path.join(kickoffs, 'p3.md'), history = path.join(notes, 'history.md');
    fs.writeFileSync(file, '# p3\n');
    const old = new Date(Date.now() - 2 * 60 * 60 * 1000);
    fs.utimesSync(file, old, old);
    const pointer = '- [x] Run p3: [[projects/first/kickoffs/p3]]';
    for (const hidden of ['```\n' + pointer + '\n```', '<!--\n' + pointer + '\n-->']) {
      fs.writeFileSync(history, '# History\n\n' + hidden + '\n');
      const status = await hubStatusOf(w, 0, 'first');
      equal(status.exit, 0, '1585: hidden pointer status succeeds');
      check(status.lines.some(line => line.text === 'kickoffs/p3: no Run pointer names it'),
        '1585: a hidden example does not name the orphan: ' + hidden);
    }
    fs.writeFileSync(history, '# History\n\n' + pointer + '\n');
    check(!(await hubStatusOf(w, 0, 'first')).lines.some(line => line.text === 'kickoffs/p3: no Run pointer names it'),
      '1585: a shown pointer names the page');
  } finally { await w.dispose(); }
}


/** A hash belonging to a subsection title is retained; spaced closing hashes are removed. */
async function section1586(): Promise<void> {
  const w = await letterWorkspace('c168-heading-hash');
  try {
    const fixture = closeFixture(w, [], []);
    const base = fixture.rootText().replace(/\n*$/, '\n\n') + '## Notes\n\n### A#\n\n- hash\n\n### A\n\n- plain\n\n### B ##\n\n- closing\n';
    for (const [wanted, before] of [['A#', '- hash'], ['A', '- plain'], ['B', '- closing'], ['### B ##', '- closing']]) {
      fs.writeFileSync(fixture.root, base);
      const ran = w.cli(0, ['hub', 'edit', 'first', '--mode', 'append-section', '--section', 'Notes',
        '--subsection', wanted!, '--content', '- added', '--json']);
      equal(ran.exit, 0, `1586: append under ${wanted}: ${ran.stderr}`);
      equal(fixture.rootText(), base.replace(before!, before + '\n- added'), `1586: only ${wanted} receives the addition`);
    }
  } finally { await w.dispose(); }
}


/** The lane's remedy check reaches plain Error diagnostics. */
async function section1587(): Promise<void> {
  const started = Date.now();
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-c168-remedy-'));
  try {
    for (const name of Object.keys(OWN_COMMAND)) fs.writeFileSync(path.join(scratch, name), '');
    fs.writeFileSync(path.join(scratch, 'hubedit.ts'), "throw new Error('Run --frobnicate first.');\n");
    const caught = await remedyProblems(scratch);
    equal(caught.length, 1, '1587: plain Error is inspected');
    check(caught.some(line => line.startsWith("hubedit.ts:1: --frobnicate is not an option of this file's own command")),
      '1587: the unknown option is diagnosed: ' + JSON.stringify(caught));
    fs.writeFileSync(path.join(scratch, 'hubedit.ts'), "throw new Error('Supply --content-path.');\n");
    same(await remedyProblems(scratch), [], '1587: a valid option in plain Error is accepted');
  } finally { fs.rmSync(scratch, { recursive: true, force: true }); }
  check(Date.now() - started < 2000, '1587: the planted diagnostic check takes under 2 seconds');
}


/** Local Hub previews expose the exact sections and byte length of the root they create. */
async function section1588(): Promise<void> {
  const w = await letterWorkspace('c168-new-preview');
  try {
    for (const dev of [true, false]) {
      const slug = dev ? 'preview-dev' : 'preview-plain';
      const args = ['hub', 'new', slug, '--title', 'T', ...(dev ? ['--dev'] : []), '--json'];
      const root = path.join(w.ws, 'collection', 'projects', slug, '_project.md');
      const preview = w.json(w.cli(0, [...args, '--preflight']));
      check(!fs.existsSync(root), '1588: preview writes no root');
      equal(w.cli(0, args).exit, 0, '1588: the previewed Hub is created');
      const body = fs.readFileSync(root, 'utf8');
      const headings = [...body.matchAll(/^## (.+)$/gm)].map(match => match[1]!.trim());
      same(preview['planned_root_sections'], headings, `1588: ${slug} preview lists written headings in order`);
      equal(preview['planned_root_bytes'], fs.statSync(root).size, `1588: ${slug} preview counts written UTF-8 bytes`);
      check(headings.includes('Repo') === dev, '1588: the development and plain bodies differ');
    }
  } finally { await w.dispose(); }
}


/** Closing an item retargets the first link and preserves all text following it. */
async function section1589(): Promise<void> {
  const w = await letterWorkspace('c168-closed-pointer');
  try {
    const tail = ' (the newest history page; it links the ones before).';
    for (const suffix of [tail, '']) {
      const old = 'Closed items: [[projects/first/notes/old]]' + suffix;
      const fixture = closeFixture(w, [old, '', '- [ ] Close this one'], []);
      const ran = fixture.close('Close this one');
      equal(ran.exit, 0, '1589: close-item succeeds: ' + ran.stderr);
      const pointers = fixture.rootText().split('\n').filter(line => line.startsWith('Closed items:'));
      equal(pointers.length, 1, '1589: the root keeps exactly one pointer');
      const history = fixture.history().at(-1)?.replace(/\.md$/, '');
      equal(pointers[0], `Closed items: [[projects/first/notes/${history}]]${suffix}`, '1589: only the first link target changes');
    }
    const fixture = closeFixture(w, ['Closed items: [[projects/first/notes/old]]',
      'Closed items: [[projects/first/notes/older]]' + tail, '', '- [ ] Refuse this close'], []);
    const before = fixture.rootText();
    const notes = fixture.history().map(name => [name, fixture.notesText(name)]);
    const ran = fixture.close('Refuse this close');
    check(ran.exit !== 0 && (ran.stdout + ran.stderr).includes('holds 2 Closed items lines'), '1589: two pointer lines are refused naming their count');
    equal(fixture.rootText(), before, '1589: refusal keeps the root unchanged');
    same(fixture.history().map(name => [name, fixture.notesText(name)]), notes, '1589: refusal writes no history');
    // THE REPAIR IS NAMED (kickoffs/s288 row 1), also for a pair where one line is a prefix of the other, and it works:
    // the section's content with one pointer, through the named replace-section, lets the close go ahead.
    const repair = 'deskpost hub edit first --mode replace-section --section Now --content-path <file> --preflight';
    check((ran.stdout + ran.stderr).includes(repair), '1589: the refusal names the replace-section repair: ' + (ran.stdout + ran.stderr).slice(0, 400));
    const kept = 'Closed items: [[projects/first/notes/old]]';
    const prefixed = closeFixture(w, [kept, kept + tail, '', '- [ ] Keep this item', '', '- [ ] Close after the repair'], []);
    const prefixedBefore = prefixed.rootText();
    const refused = prefixed.close('Close after the repair');
    check(refused.exit !== 0 && (refused.stdout + refused.stderr).includes('holds 2 Closed items lines') && (refused.stdout + refused.stderr).includes(repair),
      '1589: a prefix pair is refused with the repair named: ' + (refused.stdout + refused.stderr).slice(0, 400));
    equal(prefixed.rootText(), prefixedBefore, '1589: the prefix pair refusal keeps the root unchanged');
    const body = path.join(w.root, 's288-now.md');
    fs.writeFileSync(body, [kept + tail, '', '- [ ] Keep this item', '', '- [ ] Close after the repair', ''].join('\n'));
    const edit = ['hub', 'edit', 'first', '--mode', 'replace-section', '--section', 'Now', '--content-path', body, '--json'];
    const plan = w.cli(0, [...edit, '--preflight']);
    equal(plan.exit, 0, '1589: the named repair previews: ' + plan.stderr.slice(0, 300));
    const applied = w.cli(0, [...edit, '--user-confirmed', '--plan-id', String(JSON.parse(plan.stdout)['plan_id'])]);
    equal(applied.exit, 0, '1589: the named repair applies: ' + applied.stderr.slice(0, 300));
    const repaired = prefixed.rootText().split('\n');
    same(repaired.filter(line => line.startsWith('Closed items:')), [kept + tail], '1589: the repaired section keeps one pointer');
    check(repaired.includes('- [ ] Keep this item') && repaired.includes('- [ ] Close after the repair'), '1589: the repaired section keeps its items');
    const after = prefixed.close('Close after the repair');
    equal(after.exit, 0, '1589: close-item succeeds after the repair: ' + after.stderr.slice(0, 300));
  } finally { await w.dispose(); }
}


/**
 * A SHELF GET-PAGE FOR AN OPEN SHARED BOOK (kickoffs/s288 row 3): with no Shelf Book of the slug, a local collection archive
 * of it and `shared/<slug>` open on the seat's Desk, book get-page writes nothing and names the shared get-page that reads
 * it, with the page, the quoted output path and the seat when one was given; closed, that guidance is gone; an open Shelf
 * copy still exports.
 */
async function section1579(): Promise<void> {
  const w = await letterWorkspace('s288-get-page-shared');
  try {
    const archive = path.join(w.ws, 'collection', 'archive', 'demo', 'wiki');
    fs.mkdirSync(archive, { recursive: true });
    fs.writeFileSync(path.join(archive, 'guide.md'), '# Archived guide\n');
    const books = path.join(w.ws, '.claude', 'seats', 'first', '.open-books');
    const desk = (entries: string[]) => fs.writeFileSync(books, ['shelf/letters', ...entries, ''].join('\n'));
    const folder = path.join(w.root, 'out folder');
    fs.mkdirSync(folder);
    const out = path.join(folder, 'guide copy.md');
    const command = `deskpost shared get-page demo guide --out '${out}'`;
    const get = (extra: string[] = []) => { const ran = w.cli(0, ['book', 'get-page', 'demo', 'guide', '--out', out, ...extra]); return { ...ran, said: ran.stdout + ran.stderr }; };
    desk(['shared/demo']);
    const routed = get();
    // The command ends the message (the self-review's F1), so no full stop is pasted with it.
    check(routed.exit !== 0 && routed.said.trimEnd().endsWith(`Nothing was written. For the open shared Book use: ${command}`), '1579: the refusal ends with the shared get-page: ' + routed.said.slice(0, 500));
    check(!routed.said.includes(' --seat '), '1579: no seat is named when none was given');
    check(!fs.existsSync(out), '1579: the refusal creates no export');
    const seated = get(['--seat', 'first']);
    check(seated.exit !== 0 && seated.said.trimEnd().endsWith(`For the open shared Book use: ${command} --seat first`), '1579: an explicit seat is carried into the command: ' + seated.said.slice(0, 500));
    check(!fs.existsSync(out), '1579: the seated refusal creates no export');
    // An output path the shared get-page cannot take keeps the Shelf error, with no new refusal (the self-review's F5).
    const quoted = path.join(folder, "it's.md");
    const kept = w.cli(0, ['book', 'get-page', 'demo', 'guide', '--out', quoted]);
    check(kept.exit !== 0 && (kept.stdout + kept.stderr).includes("No Shelf Book 'demo'") && !(kept.stdout + kept.stderr).includes('single quote') && !fs.existsSync(quoted),
      '1579: a single-quoted output path keeps the Shelf error: ' + (kept.stdout + kept.stderr).slice(0, 500));
    desk([]);
    const closed = get();
    check(closed.exit !== 0 && !closed.said.includes('shared get-page'), '1579: with the shared Book closed the guidance is gone: ' + closed.said.slice(0, 500));
    check(!fs.existsSync(out), '1579: the closed refusal creates no export');
    equal(w.cli(0, ['shelf', 'new', 'demo', '--title', 'demo', '--summary', 'Curated.']).exit, 0, '1579: the Shelf copy is made');
    const shelfPage = path.join(w.ws, 'shelf', 'demo', 'wiki', 'guide.md');
    fs.writeFileSync(shelfPage, '# Shelf guide\n\nShelf text.\n');
    desk(['shelf/demo', 'shared/demo']);
    const exported = get();
    equal(exported.exit, 0, '1579: an open Shelf copy exports: ' + exported.said.slice(0, 500));
    check(fs.existsSync(out) && fs.readFileSync(out).equals(fs.readFileSync(shelfPage)), '1579: the export is the Shelf page byte for byte');
  } finally { await w.dispose(); }
}

/** Every table of a page as a Markdown reader draws it: a header, its delimiter, then rows up to the first blank line. */
function drawnTables(text: string): string[][] {
  const lines = text.split('\n');
  return lines.flatMap((line, i) => {
    if (!line.startsWith('|') || !/^\|(?: *-+ *\|)+$/.test(lines[i + 1] ?? '')) return [];
    const end = lines.findIndex((row, at) => at > i + 1 && !row.startsWith('|'));
    return [lines.slice(i, end < 0 ? lines.length : end)];
  });
}

/** hub tidy never parts a table's rows from its header (kickoffs/s283 row 1). */
async function section1531(): Promise<void> {
  const w = await letterWorkspace('s283-tidy-table');
  try {
    const f = closeFixture(w, ['- [ ] Open'], []);
    const file = path.join(f.hubDir, 'train.md');
    const head = ['| Item | State |', '| --- | --- |'];
    const row = (name: string) => `| \`${name}\` | ready |`;
    const tidy = (items: string[], extra: string[]) => w.json(w.cli(0, ['hub', 'tidy', 'first', '--page', 'train',
      ...items.flatMap(item => ['--item', item]), ...extra, '--json']));
    const run = (label: string, section: string[], items: string[], tables: string[][]) => {
      fs.writeFileSync(file, ['# Train', '', '## Goal', '', ...section, '', '## After', '', 'Stays.', ''].join('\n'));
      const plan = tidy(items, ['--preflight']);
      equal(plan.proof, 'passed', `1531 (${label}): the preflight passes its proof`);
      const wrote = tidy(items, ['--user-confirmed', '--plan-id', String(plan.plan_id)]);
      const text = f.read(file);
      same(drawnTables(text), tables, `1531 (${label}): the remaining rows stay in their tables: ${text}`);
      const lines = text.split('\n');
      const at = lines.findIndex(line => line.startsWith('Tidied '));
      check(at > 0 && lines[at - 1] === '' && lines[at + 1] === '' && at < lines.indexOf('## After'), `1531 (${label}): the pointer is a paragraph of its own in its section: ${text}`);
      const notes = f.read(path.join(w.ws, String(wrote.notes_page_file)));
      for (const item of items) check(notes.includes(item) && !text.includes(item), `1531 (${label}): ${item} moved word for word`);
      return { lines, at };
    };
    const [a, b, c] = [row('a'), row('b'), row('c')] as const;
    const first = run('first row', [...head, a, b, c], [a], [[...head, b, c]]);
    equal(first.lines[first.at - 2], c, '1531 (first row): the pointer stands after the last row');
    run('middle row', [...head, a, b, c], [b], [[...head, a, c]]);
    run('last row', [...head, a, b, c], [c], [[...head, a, b]]);
    run('every row', [...head, a, b], [a, b], [head]);
    run('rows of two tables', [...head, a, b, '', 'Between.', '', ...head, c, row('d')], [b, c], [[...head, a], [...head, row('d')]]);
    const listed = run('a list right under the table', [...head, a, b, '- A note'], [a], [[...head, b]]);
    equal(listed.lines[listed.at + 2], '- A note', '1531: the table ends where the list starts');
    const prose = run('prose before a table', ['Old prose.', '', 'Kept prose.', '', ...head, a], ['Old prose.'], [[...head, a]]);
    equal(prose.lines[prose.at + 2], 'Kept prose.', '1531: a pointer outside every table stands where the block stood');

    // A second tidy of the section replaces the pointer where it stands, after the table.
    run('again: first', [...head, a, b, c], [a], [[...head, b, c]]);
    const plan = tidy([b], ['--preflight']);
    equal((plan.replaced_pointers as unknown[]).length, 1, '1531: the second tidy replaces the first pointer');
    tidy([b], ['--user-confirmed', '--plan-id', String(plan.plan_id)]);
    same(drawnTables(f.read(file)), [[...head, c]], '1531: a second tidy keeps the last row in its table');

    const { outsideTable } = await import('../../src/hubtidy.ts');
    const { shownText } = await import('../../src/hubedit.ts');
    const fenced = ['```', ...head, a, '```', '', 'x'];
    equal(outsideTable(shownText(fenced), 3), 3, '1531: a table inside a fence is no table');
    equal(outsideTable(shownText([...head, a]), 2), 3, '1531: a table that ends the page ends at its last line');
  } finally { await w.dispose(); }
}

/** Every heading a close or a tidy adds to a history page can be read by name (kickoffs/s283 row 2). */
async function section1532(): Promise<void> {
  const w = await letterWorkspace('s283-history-headings');
  try {
    const f = closeFixture(w, ['- [ ] Now one', '- [ ] Now two', '- [ ] Now three', '- [x] Ticked'], ['- [ ] Next one']);
    const { answerReaderTool, readerContext } = await import('../../src/reader.ts');
    const read = async (page: string, section: string) => {
      const args: Record<string, string> = { slug: 'first', page, section };
      return (await answerReaderTool(readerContext(w.ws, path.join(w.ws, '.claude'), 'first'), 'read_open_project_page',
        { required: name => args[name]!, optional: name => args[name] })).text;
    };
    const closes: [string, string][] = [];
    for (const item of ['Now one', 'Now two', 'Next one', 'Now three']) {
      const preview = w.json(f.close(item, ['--preflight']));
      const done = w.json(f.close(item));
      equal(done.notes_heading, preview.notes_heading, `1532: the preview names the heading ${item} gets`);
      closes.push([item, String(done.notes_heading)]);
    }
    same(closes.map(([, heading]) => heading), ['From ## Now', 'From ## Now (2)', 'From ## Next', 'From ## Now (3)'], '1532: each close has a heading of its own');
    equal(f.history().length, 1, '1532: every close went to one history page');
    const page = `notes/${f.history()[0]!.slice(0, -3)}`;
    for (const [item, heading] of closes) equal(await read(page, heading), `## ${heading}\n\n- [x] ${item}\n`, `1532: ${heading} reads its own entry only`);

    // hub tidy makes the next page; a close after it meets the tidy's heading.
    const plan = w.json(w.cli(0, ['hub', 'tidy', 'first', '--preflight', '--json']));
    const tidied = w.json(w.cli(0, ['hub', 'tidy', 'first', '--user-confirmed', '--plan-id', String(plan.plan_id), '--json']));
    same(tidied.notes_headings, ['From ## Now'], '1532: hub tidy names the heading it made');
    fs.writeFileSync(f.root, f.rootText().replace('\n## Now\n', '\n## Now\n\n- [ ] Now four\n'));
    equal(w.json(f.close('Now four')).notes_heading, 'From ## Now (2)', '1532: a close after a tidy is numbered after it');
    const newest = `notes/${f.history().at(-1)!.slice(0, -3)}`;
    check((await read(newest, 'From ## Now')).includes('- [x] Ticked') && (await read(newest, 'From ## Now (2)')).includes('- [x] Now four'), '1532: both are read apart');

    // A whole section moved beside items keeps its heading, and the items' heading is named around it.
    fs.writeFileSync(path.join(f.hubDir, 'log.md'), '# Log\n\n## Done\n\n- [x] Item\n\n## From ## Done\n\nOlder.\n');
    const both = w.json(w.cli(0, ['hub', 'tidy', 'first', '--page', 'log', '--section', 'From ## Done', '--preflight', '--json']));
    same(both.notes_headings, ['From ## Done (2)', 'From ## Done'], '1532: a moved section never shares a heading with moved items');
  } finally { await w.dispose(); }
}

/** A Kickoff too large for kickoff send is warned of by kickoff check and by its page's preview (kickoffs/s283 row 3). */
async function section1533(): Promise<void> {
  const w = await letterWorkspace('s283-kickoff-size');
  try {
    const { KICKOFF_SIZE_LIMIT } = await import('../../src/kickoff.ts');
    const { buildEnvelope } = await import('../../src/kickoffenvelope.ts');
    const source = path.join(w.root, 'draft.md');
    const bytes = (text: string) => buildEnvelope('s900', text).bytes;
    const sized = (size: number) => {
      const base = kickoffText('s900', 'é<!-- -->\n\n');
      return base.replace('é<!-- -->', () => `é<!-- ${'x'.repeat(size - bytes(base))}-->`);
    };
    const warned = (answer: Record<string, any>) => (answer.warnings as string[]).filter(line => line.includes('kickoff send'));
    const check1 = (text: string) => { fs.writeFileSync(source, text); return w.json(w.cli(0, ['kickoff', 'check', source, '--json'])); };
    const post = (text: string, extra: string[]) => {
      fs.writeFileSync(source, text);
      return w.json(w.cli(0, ['hub', 'edit', 'first', '--mode', 'new-page', '--page', 'kickoffs/s900', '--content-path', source, ...extra, '--json']));
    };
    const atLimit = sized(KICKOFF_SIZE_LIMIT), over = sized(KICKOFF_SIZE_LIMIT + 1);
    equal(bytes(atLimit), KICKOFF_SIZE_LIMIT, '1533: the fixture is exactly at the limit');
    for (const [label, answer] of [['kickoff check', check1], ['the new-page preview', (text: string) => post(text, ['--preflight'])]] as const) {
      same(warned(answer(kickoffText('s900'))), [], `1533: ${label} says nothing of a small Kickoff's size`);
      same(warned(answer(atLimit)), [], `1533: ${label} says nothing at the limit`);
      same(warned(answer(atLimit.replaceAll('\n', '\r\n'))), [], `1533: ${label} measures the bytes sent, not the file's CRLF`);
      const found = warned(answer(over));
      equal(found.length, 1, `1533: ${label} warns once over the limit`);
      check(found[0]?.includes(`${KICKOFF_SIZE_LIMIT + 1} bytes`) === true && found[0].includes(`${KICKOFF_SIZE_LIMIT} bytes`), `1533: ${label} names both sizes: ${found[0]}`);
    }
    equal(post(over, []).written, true, '1533: the warning refuses nothing');
  } finally { await w.dispose(); }
}

async function section1597(): Promise<void> {
  await withReadingFixture(1597, async t => {
    const lib = t.library('first');
    const folder = 'notebook/first/drafts';
    const source = path.join(lib, folder);
    fs.mkdirSync(source, { recursive: true });
    for (const name of ['chosen', 'other']) fs.writeFileSync(path.join(source, name + '.md'), '# ' + name + '\n');
    const share = path.join(t.root, 'share');
    fs.mkdirSync(path.join(share, 'projects'), { recursive: true });
    fs.writeFileSync(path.join(share, 'projects/README.md'), '# Projects\n');
    const plans = path.join(lib, 'internal/triage-plans'), journals = path.join(lib, 'internal/triage-journals');
    const record = path.join(plans, 'earlier.json');
    fs.mkdirSync(plans, { recursive: true });
    fs.writeFileSync(record, JSON.stringify({ batch_id: 'earlier', actions: [] }));
    const snapshot = () => [source, share, path.join(lib, 'collection'), plans, journals].map(dir =>
      fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true, encoding: 'utf8' }).sort().map(name => {
        const file = path.join(dir, name);
        return [name, fs.statSync(file).isFile() ? createHash('sha256').update(fs.readFileSync(file)).digest('hex') : null];
      }) : null);
    const before = snapshot();
    const refusal = (label: string, args: string[]) => {
      const ran = t.cli(lib, ['triage', 'batch', ...args, '--preflight'], 'first');
      equal(ran.exit, 1, '1597: ' + label + ' refuses');
      same(snapshot(), before, '1597: ' + label + ' preserves sources, destinations, plans and journals');
      return ran.stderr + ran.stdout;
    };
    const stored = refusal('stored plan', ['--plan-path', record]);
    check(/generated plan record/i.test(stored) && stored.includes('deskpost triage batch --actions-path <actions-file> --preflight') &&
      /source changes[^.]*new plan/i.test(stored) && /unchanged/i.test(stored), '1597: preview the original array with its content-bound identifier: ' + stored);

    const title = 'Field notes';
    const book = refusal('new shared Book', ['--actions', JSON.stringify([{ kind: 'book', slug: 'field-guide', title,
      summary: 'Notes from the field', source_path: folder + '/chosen.md' }])]);
    check(/local Library with shared writes enabled/i.test(book) &&
      book.includes("deskpost shared new-book field-guide --title 'Field notes' --summary 'Notes from the field' --preflight") &&
      book.includes('deskpost shared add-page field-guide <page> --content-path <file> --preflight'), '1597: create the shared Book then preview each page: ' + book);
    check(/legacy attached Library/i.test(book) && /Shelf Book/.test(book) &&
      book.includes("deskpost publish <shelf-slug> --book-slug field-guide --title 'Field notes' --summary 'Notes from the field' --preflight"),
      '1597: the separate publish preview names both Books: ' + book);

    const marker = path.join(lib, '.library/workspace.json');
    fs.writeFileSync(marker, fs.readFileSync(marker, 'utf8').replace(/"backend":\s*"local"/, '"backend": "basic-memory"'));
    const next = ['Review draft', 'Check sources'];
    const project = refusal('attached Project', ['--actions', JSON.stringify([{ kind: 'project', slug: 'work-first', title,
      purpose: 'Keep notes', source_path: folder, include_pages: ['chosen.md'], next_actions: next }])]);
    check(/Basic Memory 1\.0[^.]*local/i.test(project) &&
      project.includes("deskpost hub edit work-first --mode new-page --page notes/<name> --title 'Field notes' --content-path <file> --preflight"),
      '1597: name the local Hub route: ' + project);
    const copy = /deskpost hub copy-pages [^\r\n]*?--preflight/.exec(project)?.[0];
    check(!!copy && /legacy attached Library/i.test(project), '1597: give an attached Hub preview: ' + project);
    if (!copy) return;
    // Only the fixture's literal words are decoded. The command is never evaluated in a shell.
    const args = Array.from(copy.matchAll(/'([^']*)'|([^\s']+)/g), m => m[1] ?? m[2]!);
    same(args, ['deskpost', 'hub', 'copy-pages', 'work-first', '--source', folder, '--title', title, '--purpose', 'Keep notes',
      '--include-page', 'chosen.md', '--next-action', next[0], '--next-action', next[1], '--preflight'], '1597: copy carries the selection and both next actions');
    const portFile = path.join(t.root, 'legacy.port');
    const server = spawn(process.execPath, [path.join(HERE, 'fake-basic-memory.ts'), share, portFile, '--surface', 'legacy'], { stdio: 'ignore' });
    try {
      const until = Date.now() + 15000;
      while (!fs.existsSync(portFile) || !fs.readFileSync(portFile, 'utf8').trim()) {
        if (Date.now() >= until || server.exitCode !== null) throw new Error('1597: legacy fixture server failed to start');
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      const preview = t.json(runCli([...args.slice(1), '--workspace', lib, '--json'], { cwd: t.root, env: {
        AI_LIBRARY_MCP_URL: 'http://127.0.0.1:' + fs.readFileSync(portFile, 'utf8').trim() + '/mcp', AI_LIBRARY_PROJECT_ID: 'fixture',
        LIBRARY_SHARED_COLLECTION_ROOT: share, LIBRARY_WORKSPACE: '', LIBRARY_WORKSPACES: path.join(t.root, 'reg'), LIBRARY_SEAT: 'first', LIBRARY_SEAT_CLAIM: '',
      } }));
      const records = preview['planned_project_records'] as { source_path: string }[] | undefined;
      same(records?.map(row => row.source_path), [folder + '/chosen.md'], '1597: printed command previews only the selected page');
      same(snapshot(), before, '1597: the separate copy preview writes nothing');
    } finally { server.kill(); }
  });
}

async function section1599(): Promise<void> {
  await withReadingFixture(1599, t => {
    const lib = t.library('first');
    const cli = (args: string[]) => t.cli(lib, args, 'first');
    t.json(cli(['shelf', 'new', 'demo', '--title', 'Demo', '--summary', 'A curated Book.', '--json']));
    fs.appendFileSync(path.join(lib, '.claude', 'seats', 'first', '.open-books'), 'shelf/demo\n');

    const source = path.join(t.root, 'articles');
    const book = path.join(lib, 'shelf', 'demo');
    const wiki = path.join(book, 'wiki');
    const existing = path.join(wiki, 'existing.md');
    const article = '# Existing\n\nThe same text.\n';
    fs.mkdirSync(source);
    fs.writeFileSync(path.join(source, 'existing.md'), article);
    fs.writeFileSync(path.join(source, 'pending.md'), '# Pending\n\nA new article.\n');
    fs.writeFileSync(existing, article);
    fs.writeFileSync(path.join(wiki, '_index.md'), '# Demo\n\nStart with this article.\n\n- [[existing]]\n');

    const snapshot = () => fs.readdirSync(book, { recursive: true, encoding: 'utf8' }).sort().map(name => {
      const file = path.join(book, name);
      return [name, fs.statSync(file).isFile() ? fs.readFileSync(file).toString('base64') : null];
    });
    const args = ['book', 'graduate', 'demo', '--source-path', source, '--json'];
    const before = snapshot();
    const plan = t.json(cli([...args, '--preflight']));
    equal(plan['scope'], 'This preview writes no pages. Identical pages need no action. A target page with different content ' +
      'blocks graduation. Add pending pages one at a time with deskpost book add-page.', '1599: scope describes the read-only preview');
    equal(plan['reader_map_action'], 'when pages are added with deskpost book add-page, each link is appended; this map is curated, so it is not regenerated',
      '1599: reader map action describes the separate writer');
    same([plan['pages_pending'], plan['pages_identical'], plan['pages_divergent']], [1, 1, 0], '1599: clear preview counts');
    same(snapshot(), before, '1599: clear preview preserves all Book paths and bytes');

    const apply = cli(args);
    const refusal = apply.stdout + apply.stderr;
    equal(apply.exit, 1, '1599: apply refuses');
    check(refusal.includes('answers --preflight only'), '1599: refusal describes preview-only behavior');
    check(refusal.includes('Add the pages one at a time with deskpost book add-page.'), '1599: refusal names the separate writer');
    same(snapshot(), before, '1599: refused apply preserves all Book paths and bytes');

    fs.writeFileSync(existing, '# Existing\n\nDifferent text.\n');
    const beforeConflict = snapshot();
    const conflict = t.json(cli([...args, '--preflight']));
    equal(conflict['blocked'], true, '1599: conflicting target blocks graduation');
    equal(conflict['pages_divergent'], 1, '1599: exactly one target diverges');
    same(conflict['divergent_pages'], ['shelf/demo/wiki/existing.md'], '1599: preview names the conflicting target');
    check(!fs.existsSync(path.join(wiki, 'pending.md')), '1599: pending target is still absent');
    same(snapshot(), beforeConflict, '1599: blocked preview preserves all Book paths and bytes');
  });
}

async function section1480(): Promise<void> {
  const { kickoffVerdict } = await import('../../src/kickoffcheck.ts');
  const target = 'kernel/src/kickoffcheck.ts';
  const draft = draftKickoff('   Run \x60LIBRARY_SELFTEST_SECTIONS=555,1479,1480,1482,1483 node kernel/test/selftest.ts\x60.',
    '- \x60' + target + '\x60')
    .replace('OWNS PATHS:', 'OWNS: new section 1482.\nOWNS PATHS:')
    .replace('STAY OUT OF: everything else', 'STAY OUT OF: every self-test section but 1479 to 1482')
    .replace('CHARTER:', '2. Add section 1482.\n   Done when: the section passes.\nCHARTER:');
  const options = { adrFiles: [], covers: { '554': [target] } };
  const missing = (warnings: string[]) => warnings.filter(line => line.includes('missing at the base'));
  const verdict = kickoffVerdict(draft, { ...options, existingSections: new Set([554, 555, 1479]) });
  same(missing(verdict.warnings), [1480, 1481, 1483].map(n => 'Self-test selection names section ' + n + ', which is missing at the base.'),
    '1480: run and pin selections report each missing number once and allow a declared new section');
  check(verdict.warnings.some(line => line.includes('554') && line.includes('outside STAY OUT OF')),
    '1480: existing pin warning still names the out-of-range claim');
  same(missing(kickoffVerdict(draft, options).warnings), [], '1480: no checkout facts means no existence warnings');
  const wrapped = draft.replace('CLOSE:', 'OPEN:\nRun LIBRARY_SELFTEST_SECTIONS="555,\n1482" before editing.\nCLOSE:');
  check(kickoffVerdict(wrapped, options).warnings.some(line => line.includes('section 1482 appears in a base run')),
    '1480: a wrapped base run still warns about a newly declared section');
}

function draftKickoff(fields: string, owns = '- `src/**`', header = ''): string {
  return `# c1 kickoff: form fixtures\n\nRevision: **r1**. Base as committed at \`0123456789abcdef0123456789abcdef01234567\`; branch int/c1.\n${header}\nTRAIN: fixture\nWHY NOW: exercise the draft form\nOWNS PATHS:\n${owns}\nSTAY OUT OF: everything else\nROWS:\n1. Change a source file.\n${fields}\n   Done when: fixture passes.\nCHARTER: fixture only\nCLOSE:\n**Stop.**\n`;
}

async function section1482(): Promise<void> {
  const {syncBuiltinESMExports} = await import('node:module');
  const {captureVerb: routeLetter} = await import('../../src/capture.ts');
  const {shelfTidyVerb: archive} = await import('../../src/shelftidy.ts');
  const {listFilesRecursive: files} = await import('../../src/shelfbook.ts');
  for (const race of [false,true]) {
    const fixture = await letterWorkspace('1482-route');
    const prior = process.env['LIBRARY_SEAT'];
    const open = fs.openSync;
    try {
      const page = String(fixture.capture(0,['--for','second','--title','Direct close']).page);
      fixture.json(fixture.cli(1,['letters','close',page]));
      const bytes = fs.readFileSync(fixture.file(page),'utf8');
      const route = ['letters','--routes',page,'--for','first','--title','Forward','--body','Forward'];
      const snapshot = () => {
        const hash = createHash('sha256');
        for (const root of ['shelf/letters','shelf/_archive','internal/book-manifests','internal/shelf-journals'])
          for (const f of files(path.join(fixture.ws,root))) hash.update(f).update(fs.readFileSync(f));
        return hash.digest('hex');
      };
      let before = '', archived = '';
      const move = () => {
        const args = ['letters','--archive'], now = Date.now()+16*86400000;
        const plan = archive([...args,'--preflight'],fixture.ws,now);
        const done = archive([...args,'--user-confirmed','--plan-id',String(plan.plan_id)],fixture.ws,now);
        const slug = (done.parts as {slug:string}[])[0]!.slug;
        fixture.json(fixture.cli(1,['desk','open','book',slug,'--location','shelf','--shelf','archive']));
        archived = path.join(fixture.ws,'shelf','_archive',slug,'wiki',page+'.md');
        before = snapshot();
      };
      process.env['LIBRARY_SEAT']='second';
      // Interpose once immediately before the exclusive create, after the unlocked check.
      if (race) fs.openSync = (...args: Parameters<typeof open>) => {
        if (args[1]==='wx' && path.basename(String(args[0]))==='shelf-letters.lock') {
          fs.openSync = open;
          syncBuiltinESMExports();
          move();
        }
        return open(...args);
      };
      else {
        move();
        const preview = fixture.cli(1,['capture',...route,'--preflight']);
        check(preview.exit!==0 && /archived letter/i.test(preview.stderr) && snapshot()===before,
          '1482: first check refuses the archived route before locking');
      }
      syncBuiltinESMExports();
      const result = race ? routeLetter(route,fixture.ws).refusal : fixture.cli(1,['capture',...route]).stderr;
      check(!!before,'1482: archive completed before route lock, race='+race);
      check(/archived letter/i.test(result ?? '') && snapshot()===before,
        '1482: archived route refused without writes, race='+race+' '+result);
      if (!before || snapshot()!==before) continue;
      equal(fixture.json(fixture.cli(1,['letters','close',page])).status,'already closed','1482: archived repeat close');
      const answer = fixture.capture(1,['--answers',page,'--title','Follow up']);
      check(fs.readFileSync(fixture.file(String(answer.page)),'utf8').includes('answers: '+page) &&
        fs.readFileSync(archived,'utf8')===bytes,'1482: follow-up leaves archived letter intact');
    } finally {
      fs.openSync = open;
      syncBuiltinESMExports();
      if (prior===undefined) delete process.env['LIBRARY_SEAT']; else process.env['LIBRARY_SEAT']=prior;
      await fixture.dispose();
    }
  }
  const w = await letterWorkspace('1482');
  try {
    const file = w.file('notes/old');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const body = '---\nreview: done\nreviewed: 2020-01-01T00:00:00Z\n---\n# Old letter\n';
    fs.writeFileSync(file, body);
    const twin = w.file('reviewed/2020-01/old');
    fs.mkdirSync(path.dirname(twin), { recursive: true });
    fs.writeFileSync(twin, body + 'Different letter');
    fs.writeFileSync(w.file('notes/neighbour'), body);
    const args = ['shelf','tidy','letters','--archive'];
    const {listFilesRecursive} = await import('../../src/shelfbook.ts');
    const snapshot = () => {
      const hash = createHash('sha256');
      for (const root of ['shelf/letters','shelf/_archive','internal/book-manifests']) {
        for (const f of listFilesRecursive(path.join(w.ws,root))) hash.update(f).update(fs.readFileSync(f));
      }
      return hash.digest('hex');
    };
    fs.writeFileSync(file,body.replace('review: done','review: pending'));
    const before = snapshot();
    const conflict = w.cli(0,[...args,'--preflight']);
    check(conflict.exit !== 0 && /ambiguous/i.test(conflict.stderr + conflict.stdout), '1482: ambiguous old address refuses');
    equal(snapshot(),before,'1482: collision leaves roots, neighbours, lookup and stores unchanged');
    for (const command of [[...args,'--plan-id','stale','--user-confirmed'],['letters','close','notes/old'],
        ['capture','letters','--answers','notes/old','--title','Follow-up','--body','Follow-up']]) {
      const blocked = w.cli(0,command);
      check(blocked.exit!==0 && /ambiguous/i.test(blocked.stderr+blocked.stdout) && snapshot()===before,
        '1482: no wrong-letter operation '+command.join(' ')+' '+blocked.stderr);
    }
    fs.unlinkSync(twin);
    fs.writeFileSync(file,body);
    const preview = w.json(w.cli(0,[...args,'--preflight']));
    equal(fs.readFileSync(file,'utf8'), body, '1482: preview moves nothing');
    fs.appendFileSync(file, 'Changed');
    check(w.cli(0,[...args,'--plan-id',preview.plan_id ?? '', '--user-confirmed']).exit !== 0 && fs.existsSync(w.file('notes/neighbour')), '1482: stale plan refuses before any move');
    const {getShelfBook,getArchivedShelfBook} = await import('../../src/shelfbook.ts');
    const {getStoredBookManifest} = await import('../../src/manifeststore.ts');
    const {answerReaderTool,readerContext} = await import('../../src/reader.ts');
    const {findBookPages} = await import('../../src/discovery.ts');
    const {findOpenBookLines} = await import('../../src/fulltext.ts');
    const {deliveryNote,incomingIdentity,receiveReportOutcome} = await import('../../src/reportsend.ts');
    const {letterAddresses} = await import('../../src/capture.ts');
    const book = getShelfBook(w.ws,'letters');
    const context = readerContext(w.ws,path.join(w.ws,'.claude'),'first');
    const read = async (slug:string,page:string) => (await answerReaderTool(context,'read_open_book_page',{
      required: name=>name==='slug'?slug:page, optional:()=>undefined})).text;
    const date = '2020-02-01T00:00:00Z';
    const first = 'notes/2020-01-01-ask';
    const reply = 'reviewed/2020-02/2020-02-01-answer';
    fs.mkdirSync(path.dirname(w.file(reply)),{recursive:true});
    fs.writeFileSync(w.file(first),body.replace('review: done','review: done\nanswered_by: notes/2020-02-01-answer\ndelivery_id: w93-in\nfrom_library_id: 11111111-1111-4111-8111-111111111111\npostbox_wire_digest: w93-receipt').replace('Old letter','Askheading')+'Questionbody');
    fs.writeFileSync(w.file(reply),body.replace('review: done','review: done\nanswers: '+first+'\ndelivery_id: w93-out').replace('2020-01-01T00:00:00Z',date).replace('Old letter','Replyheading')+'Replybody');
    fs.writeFileSync(file,body.replace('Old letter','Oldheading').replace('review: done','review: done\noutcome: declined\ndelivery_id: w93-verdict\nfrom_library_id: 11111111-1111-4111-8111-111111111111\npostbox_wire_digest: receipt2')+'Oldbody');
    fs.writeFileSync(w.file('notes/neighbour'),body.replace('Old letter','Nextheading')+'Nextbody');
    const keep = ['Kickoff: w93','w93 handback: parked','w93 handback\nRan: kickoffs/w93 r1','prefix handback: desk'];
    const {sentElsewhere} = await import('../../src/needsyou.ts');
    const {buildEnvelope} = await import('../../src/kickoffenvelope.ts');
    const {hubStatus} = await import('../../src/hubstatus.ts');
    const folder = path.join(w.ws,'collection','projects','first');
    fs.mkdirSync(path.join(folder,'kickoffs'),{recursive:true});
    fs.writeFileSync(path.join(folder,'kickoffs','w93.md'),'# W93\n');
    const root = path.join(folder,'_project.md');
    fs.writeFileSync(root,fs.readFileSync(root,'utf8').replace('## Now','## Now\n\n- Follow '+first));
    equal(w.cli(0,['desk','open','project','first']).exit,0,'1482: fixture Hub opens');
    const hub = () => JSON.stringify(hubStatus(w.ws,'first','first').lines);
    const remote = '11111111-1111-4111-8111-111111111111';
    const outbox = path.join(w.ws,'internal','postbox','outbox');
    fs.mkdirSync(outbox,{recursive:true});
    fs.writeFileSync(path.join(outbox,'fixture.json'),JSON.stringify({schema:1,delivery_id:'fixture',state:'sent',
      book:'letters',metadata:{from_seat:'first'},for_seat:'second',recipient_library_id:remote,created_utc:date,
      body:buildEnvelope('w93','# W93\n').text}));
    fs.writeFileSync(w.file('notes/envelope'),body+buildEnvelope('w93','# W93\n').text);
    fs.writeFileSync(w.file('notes/malformed'),body.replace('review: done','review: done\nreview: done'));
    const outstanding = () => sentElsewhere(w.ws,['first']).sends.length;
    equal(outstanding(),1,'1482: positive control for a sent Kickoff');
    const train = path.join(w.ws,'internal','train');
    fs.mkdirSync(train,{recursive:true});
    fs.writeFileSync(path.join(train,'register.json'),JSON.stringify({schema:1,changed_by:'first',changed_at:'2019-12-01T00:00:00Z',items:[]}));
    const tally = () => w.json(w.cli(0,['desk','--json'])).train?.handbacks_since;
    for (const folder of ['notes','reviewed/2020-01']) for (const [i,title] of keep.entries())
      fs.writeFileSync(w.file(folder+'/keep'+i+folder.slice(0,1)),body.replace('Old letter',title).replace('review: done',
        'review: done\ncaptured: 2019-12-31T00:00:00Z\nfor_seat: first\nfrom_seat: second\nfrom_library_id: '+remote));
    equal(outstanding(),0,'1482: finished remote unit');
    equal(tally(),4,'1482: Desk tallies both locations');
    fs.writeFileSync(w.file('notes/duplicate'),fs.readFileSync(w.file(first)));
    const duplicate = w.cli(0,[...args,'--preflight']);
    check(duplicate.exit!==0 && /Ambiguous/.test(duplicate.stderr+duplicate.stdout) && !letterAddresses(book).length,'1482: duplicate delivery stops all moves');
    fs.unlinkSync(w.file('notes/duplicate'));
    const ready = snapshot();
    const plan = w.json(w.cli(0,[...args,'--preflight']));
    equal(snapshot(),ready,'1482: preview writes no Book data');
    check(w.cli(0,args).exit!==0 && snapshot()===ready,'1482: no move without explicit approval');
    equal(plan.moves?.length,4,'1482: retain all handback and Kickoff variants in both locations');
    const apply = [...args,'--plan-id',plan.plan_id,'--user-confirmed'];
    const {shelfTidyVerb} = await import('../../src/shelftidy.ts');
    const was = process.env['LIBRARY_SEAT'];
    const fault = process.env['LIBRARY_LETTER_ARCHIVE_FAULT'];
    try {
      process.env['LIBRARY_SEAT']='first';
      process.env['LIBRARY_LETTER_ARCHIVE_FAULT']='after-removal';
      let stopped = '';
      try { shelfTidyVerb(apply.slice(2),w.ws); } catch(error) { stopped=String(error); }
      check(stopped.includes('Interrupted after source removal'), '1482: simulated interruption '+stopped);
      delete process.env['LIBRARY_LETTER_ARCHIVE_FAULT'];
      const repair = shelfTidyVerb([...args.slice(2),'--preflight'],w.ws);
      equal(shelfTidyVerb([...args.slice(2),'--plan-id',String(repair.plan_id),'--user-confirmed'],w.ws).status,'recovered','1482: recover exact journal');
      check(fs.existsSync(file) && !fs.existsSync(path.join(w.ws,'shelf','_archive','letters-2020-01')),'1482: restored without duplicates');
    } finally {
      if(was===undefined) delete process.env['LIBRARY_SEAT']; else process.env['LIBRARY_SEAT']=was;
      if(fault===undefined) delete process.env['LIBRARY_LETTER_ARCHIVE_FAULT']; else process.env['LIBRARY_LETTER_ARCHIVE_FAULT']=fault;
    }
    w.json(w.cli(0,apply));
    equal(w.json(w.cli(0,[...args,'--preflight'])).moves?.length,0,'1482: second preview is empty');
    check(fs.existsSync(w.file('notes/envelope')) && fs.existsSync(w.file('notes/malformed')),'1482: embedded envelope and malformed letter retained');
    equal(outstanding(),0,'1482: sent remains finished');
    equal(tally(),4,'1482: handback count unchanged');
    check(hub().includes('deskpost desk open book letters-2020-01') && !hub().includes('Questionbody'),'1482: closed part gives only route '+hub().slice(0,400));
    const rows = letterAddresses(book);
    equal(rows.length,4,'1482: one reservation per moved letter');
    const closed = await read('letters',first).catch(e=>String(e));
    check(closed.includes('deskpost desk open book letters-2020-01 --location shelf --shelf archive') && !closed.includes('Questionbody'),'1482: closed archive only gives route: '+closed);
    for (const slug of ['letters-2020-01','letters-2020-02']) {
      const saved = snapshot();
      const restore = w.cli(0,['shelf','restore',slug,'--preflight']);
      check(restore.exit!==0 && /Letter archive parts/.test(restore.stderr+restore.stdout),'1482: no ordinary restore');
      const blocked = w.cli(0,['shelf','restore',slug,'--plan-id','no']);
      check(blocked.exit!==0 && /Letter archive parts/.test(blocked.stderr+blocked.stdout) && snapshot()===saved,'1482: restore apply leaves both roots and records unchanged');
      equal(w.cli(0,['desk','open','book',slug,'--location','shelf','--shelf','archive']).exit,0,'1482: archive opens');
      check(getArchivedShelfBook(w.ws,slug).isCapture && getStoredBookManifest(w.ws,slug,'shelf-archive').status==='ok','1482: archive retains capture privacy and has manifest');
    }
    check(hub().includes(first+': closed'),'1482: open part confirms historical pointer '+hub().slice(0,400));
    for (const row of rows) {
      const raw = fs.readFileSync(path.join(getArchivedShelfBook(w.ws,row.slug).wikiPath,row.page+'.md'),'utf8');
      const heading = /^# (.+)/m.exec(raw)![1]!;
      const token = raw.trim().split('\n').at(-1)!;
      const options = {workspace:w.ws,deskStateDirectory:context.deskDirectory!};
      const discover = await answerReaderTool(context,'discover_book_pages',{required:()=>heading,optional:()=>undefined});
      check(discover.text.includes(row.page),'1482: discover_book_pages returns '+row.page);
      const scoped = await answerReaderTool(context,'search_open_books',{required:()=>token,optional:name=>name==='books'?[row.slug]:undefined});
      check(scoped.text.includes(row.page),'1482: search_open_books returns '+row.page);
      check(findBookPages({...options,query:heading}).results.some(hit=>hit.book===row.slug && hit.page===row.page),'1482: discover '+heading);
      check((await findOpenBookLines({...options,query:token,books:[row.slug]})).results.some(hit=>hit.page===row.page),'1482: find '+token);
      for (const [slug,page] of [[row.slug,row.page],['letters',row.original],['letters',row.page]] as const)
        check((await read(slug,page)).includes(raw.trim()),'1482: exact content through '+slug+'/'+page);
    }
    check((await read('letters',first)).includes('answered_by: notes/2020-02-01-answer') && (await read('letters','notes/2020-02-01-answer')).includes('answers: '+first),'1482: both links across months');
    equal(deliveryNote(book,'w93-out',true)?.page,reply,'1482: sender copy');
    equal(deliveryNote(book,'w93-in',true),null,'1482: received is not sent');
    equal(incomingIdentity(w.ws,'w93-in')?.receipt,'w93-receipt','1482: replay receipt survives without intent');
    const {incomingConflict} = await import('../../src/reportsend.ts');
    const filing:import('../../src/postbox.ts').PostboxFiling = {deliveryId:'w93-in',book:'letters',kind:'letter',
      wireDigest:'w93-receipt',body:'Questionbody',droppedKeys:0,fromSeat:'first',forSeat:'second',forSeatId:'',originSeat:'first',originSeatId:'',answersDeliveryId:'',fields:[]};
    equal(incomingConflict(w.ws,filing),null,'1482: identical replay');
    const {captureVerb} = await import('../../src/capture.ts');
    const replay = captureVerb(['letters','--title','Replay'],w.ws,{postbox:filing});
    equal((replay.value as {status?:string}|null)?.status,'already-filed','1482: no duplicate after replay '+replay.refusal);
    const outcome = receiveReportOutcome(w.ws,{...filing,kind:'outcome',deliveryId:'w93-verdict',wireDigest:'receipt2',forSeatId:'1'.repeat(32),
      fields:[['closes_delivery_id','report'],['outcome','declined'],['outcome_gen','1']]});
    equal(outcome.effect,'already filed','1482: no repeated effect after outcome intent expires');
    const {applyOutcomeEffect} = await import('../../src/capture.ts');
    const {withBookLocks} = await import('../../src/locks.ts');
    const receiptState = snapshot();
    const pendingEffect = { delivery_id:'w93-verdict', payload:{filing:{...filing,kind:'outcome',
      fields:[['closes_delivery_id','absent'],['outcome_gen','1']]}} } as unknown as import('../../src/intent.ts').IntentRecord;
    let reason = '';
    try {
      withBookLocks(w.ws,['shelf/reports','shelf/letters'],20,locks=>applyOutcomeEffect(w.ws,pendingEffect,
        new Map(locks.map(lock=>[lock.bookRoot==='shelf/reports'?'reports':'letters',lock]))));
    } catch(error) { reason=String(error); }
    check(reason.includes('pending for recovery') && snapshot()===receiptState,'1482: never discard an unexpected archived effect or edit the part');
    check(!fs.existsSync(file) && !fs.existsSync(w.file(first)),'1482: no recreated copies');
    equal(incomingConflict(w.ws,{...filing,wireDigest:'changed'})?.conflict,'changed','1482: changed delivery is a conflict');
    equal(w.cli(0,['desk','close','book','letters','--location','shelf']).exit,0,'1482: close letters');
    check(!hub().includes(first),'1482: no pointer state with letters closed');
    equal(w.cli(0,['desk','open','book','letters','--location','shelf']).exit,0,'1482: reopen letters');
    const old = path.join(w.root,'old');
    fs.mkdirSync(path.join(old,'shelf','letters','wiki','notes'),{recursive:true});
    fs.copyFileSync(path.join(w.ws,'shelf','_catalog.md'),path.join(old,'shelf','_catalog.md'));
    fs.writeFileSync(path.join(old,'shelf','letters','wiki',first+'.md'),body);
    const carry = w.cli(0,['shelf','carry',old,'--book','letters','--preflight']);
    check(carry.exit!==0 && /reserved by letter history/.test(carry.stderr+carry.stdout),'1482: carry refuses history: '+carry.stderr);
    fs.unlinkSync(path.join(old,'shelf','letters','wiki',first+'.md'));
    const original = String(w.capture(0,['--for','second','--title','Renewed subject']).page);
    equal(w.cli(1,['letters','close',original]).exit,0,'1482: close once');
    const oldFile = path.join(old,'shelf','letters','wiki',original+'.md');
    fs.copyFileSync(w.file(original),oldFile);
    const carryArgs = ['shelf','carry',old,'--book','letters'];
    const carryPlan = w.json(w.cli(0,[...carryArgs,'--preflight']));
    const future = Date.now()+16*86400000;
    try {
      process.env['LIBRARY_SEAT']='first';
      const move = (now:number) => {
        const preview = shelfTidyVerb([...args.slice(2),'--preflight'],w.ws,now);
        return shelfTidyVerb([...args.slice(2),'--user-confirmed','--plan-id',String(preview.plan_id)],w.ws,now);
      };
      const edge = new Date(Math.floor(future/86400000)*86400000-86400000).toISOString();
      fs.writeFileSync(w.file('notes/exact'),body.replace('2020-01-01T00:00:00Z',edge));
      fs.writeFileSync(w.file('notes/bad'),body.replace('2020-01-01','2020-02-30'));
      const retained = ['W32 handback - pull request 61 at a59c34c1','w24 Handback to deskpost-lead',
        'w27-r2 continuation handback: pull request 56 open','w42: handback','w51, handback','w42: final handback','w51, final handback',
        'w71 - final handback','w72—final handback','w75-r2 handback\nRan: kickoffs/w75-r2 r2'];
      // Extra retention from w93-r2 even without whitespace after the hyphen.
      retained.push('w61-handback','Re: what the handback said','Kickoff: audit-check');
      const moving = ['Neighbour'];
      // needsyou.ts at 2e701d04: bare requires Ran, every heading separator counts
      // independently of Ran. Exercise the receiver's table in both archive locations.
      for (const id of ['w24','w27-int','w27-int-r2','audit-check','7day','w27-']) {
        const match = '\nRan: kickoffs/'+id.toUpperCase()+' r1';
        for (const ran of [match,'\nRan: kickoffs/w25 r1','']) {
          // "w27- handback" also counts as a heading for w27.
          (ran === match || id === 'w27-' ? retained : moving).push(id+' handback'+ran);
          for (const suffix of [' Handback to deskpost-lead',': handback',', final handback',
            '–handback','—final handback','- handback','-\tfinal handback']) {
            retained.push(id+suffix+ran);
          }
        }
      }
      const cases = ['notes','reviewed/2020-01'].flatMap(folder => [...retained,...moving].map((title,i) =>
        ({title,file:w.file(folder+'/form'+folder[0]+i),stays:i<retained.length})));
      for (const item of cases) fs.writeFileSync(item.file,body.replace('Old letter',item.title));
      move(future);
      check(fs.existsSync(w.file('notes/exact')) && fs.existsSync(w.file('notes/bad')),'1482: strict age and calendar date');
      const staleCarry = w.cli(0,[...carryArgs,'--plan-id',carryPlan.plan_id,'--user-confirmed']);
      check(staleCarry.exit!==0 && /reserved by letter history/.test(staleCarry.stderr+staleCarry.stdout) && !fs.existsSync(w.file(original)),'1482: stale carry cannot recreate an archived letter');
      for (const item of cases) equal(fs.existsSync(item.file),item.stays,'1482: '+item.file+' '+item.title);
      const part = letterAddresses(book).find(row=>row.original===original)!.slug;
      equal(w.cli(1,['desk','open','book',part,'--location','shelf','--shelf','archive']).exit,0,'1482: recipient opens archive');
      equal(w.json(w.cli(1,['letters','close',original])).status,'already closed','1482: verified repeat close');
      check(w.cli(1,['letters','list','--closed']).stdout.includes(original),'1482: list includes open archive');
      check(w.capture(0,['--for','second','--title','Renewed subject']).page!==original,'1482: historical name not reused');
      for(let i=0;i<4998;i++) fs.writeFileSync(w.file('notes/bulk'+i),body.replace('2020-01-01','2020-03-01'));
      const rolled = move(future);
      const slugs = (rolled.parts as {slug:string}[]).map(row=>row.slug);
      same(slugs,['letters-2020-03','letters-2020-03-2'],'1482: month rolls before reaching the cap');
      const rolledState = snapshot();
      for (const slug of slugs) {
        equal(getStoredBookManifest(w.ws,slug,'shelf-archive').status,'ok','1482: current continuation');
        check(w.cli(0,['shelf','restore',slug,'--preflight']).exit!==0,'1482: restore refuses both parts');
        const blocked = w.cli(0,['shelf','restore',slug,'--plan-id','no']);
        check(blocked.exit!==0 && /Letter archive parts/.test(blocked.stderr+blocked.stdout) && snapshot()===rolledState,'1482: restore does not disturb full or continuation part');
      }
    } finally {
      if(was===undefined) delete process.env['LIBRARY_SEAT']; else process.env['LIBRARY_SEAT']=was;
    }
  } finally { await w.dispose(); }

  // CLOSED LETTERS ARE FILED AFTER ONE FULL UTC DAY, UNDER A LOCK A NEW LETTER DOES NOT CANCEL (kickoffs/s297 row 1).
  const d = await letterWorkspace('1482-daily');
  const seat = process.env['LIBRARY_SEAT'], open = fs.openSync, readFile = fs.readFileSync;
  try {
    process.env['LIBRARY_SEAT']='first';
    const {createRecord} = await import('../../src/intent.ts');
    const {getStoredBookManifest} = await import('../../src/manifeststore.ts');
    const day = 86400000, now = Date.now(), today = Math.floor(now/day)*day;
    const stamp = (time:number) => new Date(time).toISOString().slice(0,19)+'Z';
    const text = (title:string,closed:number|null) => '---\nreview: '+(closed===null?'pending':'done\nreviewed: '+stamp(closed))+
      '\nfrom_seat: first\nfor_seat: second\n---\n# '+title+'\nBody\n';
    const put = (page:string,title:string,closed:number|null,book='letters') => {
      const file = path.join(d.ws,'shelf',book,'wiki',page+'.md');
      fs.mkdirSync(path.dirname(file),{recursive:true});
      fs.writeFileSync(file,text(title,closed));
    };
    const reserveLetter = (id:string,page:string) => {
      createRecord(d.ws,{delivery_id:id,kind:'fixture',direction:'outgoing',book:'letters',payload:{},
        identities:{delivery_ids:[id],pages:[{book:'letters',page}]},stages:[{name:'fixture',book:'letters'}]});
      return path.join(d.ws,'internal','postbox','outbox',id+'.intent.json');
    };
    const daily = ['letters','--archive'];
    const preview = () => archive([...daily,'--preflight'],d.ws,now) as Record<string,any>;
    // `atLock` runs once, after the full plan and just before the first lock file is created.
    const apply = (planId:string,atLock:()=>void = ()=>{}) => {
      fs.openSync = (...args: Parameters<typeof open>) => {
        if (args[1]==='wx' && /^shelf-(?:_archive-)?letters.*\.lock$/.test(path.basename(String(args[0])))) {
          fs.openSync = open;
          syncBuiltinESMExports();
          atLock();
        }
        return open(...args);
      };
      syncBuiltinESMExports();
      try { return archive([...daily,'--user-confirmed','--plan-id',planId],d.ws,now) as Record<string,any>; }
      finally { fs.openSync = open; syncBuiltinESMExports(); }
    };
    const dayBefore = today-day-1000, yesterday = today-day;
    put('notes/due','Due',dayBefore);
    put('notes/older','Older',Date.parse('2020-01-05T00:00:00Z'));
    put('notes/yesterday','Yesterday',yesterday);
    put('notes/unanswered','Unanswered',null);
    put('notes/reserved','Reserved',dayBefore);
    put('notes/handed','w93 handback: parked',dayBefore);
    put('notes/chartered','Kickoff: w93',dayBefore);
    reserveLetter('s297-kept','notes/reserved');
    const stays = ['yesterday','unanswered','reserved','handed','chartered'];
    const one = preview();
    same((one.moves as {page:string}[]).map(row=>row.page),['notes/due','notes/older'],'1482: a letter closed the day before yesterday is due, one closed yesterday is not');

    // Another capture Book keeps its own 14 days, and so does plain tidy of letters.
    equal(d.cli(0,['desk','open','book','reports','--location','shelf']).exit,0,'1482: Reports open');
    put('notes/thirteen','Thirteen',now-13*day,'reports');
    put('notes/fifteen','Fifteen',now-15*day,'reports');
    const reports = archive(['reports','--preflight'],d.ws,now) as Record<string,any>;
    equal(reports.days,14,'1482: another capture Book still waits 14 days');
    same((reports.move as {page:string}[]).map(row=>row.page),['notes/fifteen'],'1482: only the older Report is due');
    same((archive(['letters','--preflight'],d.ws,now).move as {page:string}[]).map(row=>row.page),['notes/older'],'1482: plain tidy of letters keeps 14 days');

    // A letter captured and another closed do not cancel the run, before the apply or between its plan and its lock.
    const waiting = [0,1].map(i=>String(d.capture(0,['--for','second','--title','Waiting '+i]).page));
    const agreed = preview();
    const arrived: string[] = [];
    const arrive = (i:number) => {
      arrived.push(String(d.capture(0,['--for','second','--title','Arrived '+i]).page));
      d.json(d.cli(1,['letters','close',waiting[i]!]));
    };
    arrive(0);
    equal(preview().plan_id,agreed.plan_id,'1482: a new letter leaves the plan id alone');
    let filed: Record<string,any> = {}, refused = '';
    try { filed = apply(agreed.plan_id,()=>arrive(1)); } catch (error) { refused = String(error); }
    equal(filed.status,'archived','1482: a new letter does not cancel the run '+refused);
    const pages = files(path.join(d.ws,'shelf','letters','wiki')).filter(file=>file.endsWith('.md'));
    equal(filed.remaining,pages.length,'1482: the page count holds the letters that arrived');
    const map = fs.readFileSync(d.file('_index'),'utf8');
    for (const page of [...arrived,...waiting,...stays.map(stem=>'notes/'+stem)])
      check(fs.existsSync(d.file(page)) && map.includes('[['+page+'|'),'1482: kept, and in the map: '+page);
    check(waiting.every(page=>/^review: done$/m.test(fs.readFileSync(d.file(page),'utf8'))),'1482: both letters stay closed');
    const stored = getStoredBookManifest(d.ws,'letters');
    equal(stored.status,'ok','1482: the letters Book is described after the run');
    equal((stored.manifest as {page_count?:number}|null)?.page_count,pages.filter(file=>path.basename(path.dirname(file))==='notes').length,'1482: its stored count holds them too');

    const {newBookManifestForShelfBook} = await import('../../src/manifest.ts');
    const {getShelfBook,getArchivedShelfBook} = await import('../../src/shelfbook.ts');
    same(stored.manifest,newBookManifestForShelfBook(getShelfBook(d.ws,'letters')),'1482: the stored manifest is the ordinary one');
    for (const {slug} of (filed.parts ?? []) as {slug:string}[])
      same(getStoredBookManifest(d.ws,slug,'shelf-archive').manifest,newBookManifestForShelfBook(getArchivedShelfBook(d.ws,slug)),'1482: so is the one of '+slug);

    // What the lock protects: any change to what the run moves or writes to stops it before anything moves.
    const part = 'letters-'+stamp(dayBefore).slice(0,7);
    const wiki = path.join(d.ws,'shelf','_archive',part,'wiki');
    const lookup = path.join(d.ws,'shelf','letters','_letter-addresses.json');
    const state = () => {
      const hash = createHash('sha256');
      for (const root of ['shelf/letters','shelf/_archive','internal/book-manifests','internal/shelf-journals'])
        for (const file of files(path.join(d.ws,root))) hash.update(file).update(fs.readFileSync(file));
      return hash.digest('hex');
    };
    const rewrite = (file:string,change:(before:string)=>string) => {
      const before = fs.readFileSync(file,'utf8');
      fs.writeFileSync(file,change(before));
      return () => fs.writeFileSync(file,before);
    };
    if (refused) try { apply(preview().plan_id); } catch { /* the check above failed; the next one says what is missing */ }
    check(fs.existsSync(lookup) && fs.existsSync(wiki),'1482: the monthly Book was written');
    if (!fs.existsSync(lookup) || !fs.existsSync(wiki)) return;
    put('notes/next','Next',dayBefore);
    put('notes/also','Also',dayBefore);
    const changes: Record<string,()=>()=>void> = {
      'a letter reopened': ()=>rewrite(d.file('notes/next'),()=>text('Next',null)),
      'a letter edited': ()=>rewrite(d.file('notes/next'),before=>before+'Edited\n'),
      'a letter gone': ()=>{ const undo = rewrite(d.file('notes/next'),before=>before); fs.unlinkSync(d.file('notes/next')); return undo; },
      'a letter reserved': ()=>{ const record = reserveLetter('s297-late','notes/next'); return ()=>fs.unlinkSync(record); },
      'an address list changed': ()=>rewrite(lookup,before=>JSON.stringify((JSON.parse(before) as unknown[]).slice(1))+'\n'),
      'a page added to its monthly Book': ()=>{ const file = path.join(wiki,'notes','stray.md'); fs.writeFileSync(file,text('Stray',dayBefore)); return ()=>fs.unlinkSync(file); },
      'a page missing from its monthly Book': ()=>{ const file = path.join(wiki,'notes','due.md'); const undo = rewrite(file,before=>before); fs.unlinkSync(file); return undo; },
    };
    for (const [name,change] of Object.entries(changes)) for (const moment of ['before the apply','before the lock']) {
      const plan = preview();
      equal(plan.moves.length,2,'1482: positive control: '+name);
      let undo = () => {}, changed = '', stopped = '';
      const act = () => { undo = change(); changed = state(); };
      if (moment==='before the apply') act();
      try { apply(plan.plan_id,moment==='before the lock' ? act : undefined); } catch (error) { stopped = String(error); }
      check(!!changed && !!stopped && state()===changed,'1482: '+name+' '+moment+' stops the run before anything moves: '+stopped);
      undo();
    }

    // Under the lock no filed letter is read again, unless its monthly Book is written to: the whole second plan is gone.
    const reread: string[] = [];
    let locked = false;
    fs.readFileSync = ((...args: Parameters<typeof readFile>) => {
      if (locked && /[\\/]letters-2020-01[\\/]wiki[\\/]/.test(String(args[0]))) reread.push(String(args[0]));
      return readFile(...args);
    }) as typeof readFile;
    try { equal(apply(preview().plan_id,()=>{ locked = true; }).status,'archived','1482: the unchanged plan still runs'); }
    finally { fs.readFileSync = readFile; syncBuiltinESMExports(); }
    check(locked,'1482: the lock was reached');
    same(reread,[],'1482: filed letters are not read again under the lock');
  } finally {
    fs.openSync = open; fs.readFileSync = readFile;
    syncBuiltinESMExports();
    if (seat===undefined) delete process.env['LIBRARY_SEAT']; else process.env['LIBRARY_SEAT']=seat;
    await d.dispose();
  }

  // THE LETTER BOX CLEANS ITSELF (kickoffs/s299): filing by a letter write, and finding a filed letter by its name.
  const b = await letterWorkspace('1482-filing');
  const real = { read: fs.readFileSync, list: fs.readdirSync, now: Date.now }, asSeat = process.env['LIBRARY_SEAT'];
  const patched = () => syncBuiltinESMExports();
  const restore = () => { fs.readFileSync = real.read; fs.readdirSync = real.list; Date.now = real.now; patched(); };
  try {
    const {createRecord} = await import('../../src/intent.ts');
    const {getShelfBook} = await import('../../src/shelfbook.ts');
    const {getStoredBookManifest} = await import('../../src/manifeststore.ts');
    const {newBookManifestForShelfBook} = await import('../../src/manifest.ts');
    const {readerContext,answerReaderTool} = await import('../../src/reader.ts');
    const {lettersListVerb,letterReservations} = await import('../../src/capture.ts');
    const {findOpenBookLines,formatFullTextResult} = await import('../../src/fulltext.ts');
    const {hubStatus} = await import('../../src/hubstatus.ts');
    const {triageInventory} = await import('../../src/triageinventory.ts');
    process.env['LIBRARY_SEAT'] = 'second';
    const day = 86400000, start = Date.now();
    const iso = (time:number) => new Date(time).toISOString().slice(0,19)+'Z';
    const home = path.join(b.ws,'shelf','letters'), filedRoot = path.join(home,'filed');
    const filedAt = (page:string) => path.join(filedRoot,page.slice(6,13),page.slice(6)+'.md');
    const put = (page:string,options:{closed?:number|null;extra?:string;body?:string} = {}) => {
      const closed = options.closed===undefined ? start-30*day : options.closed;
      const text = '---\ncaptured: 2026-01-02T00:00:00Z\nreview: '+(closed===null?'pending':'done\nreviewed: '+iso(closed))+
        '\nfrom_seat: first\nfor_seat: second\n'+(options.extra??'')+'---\n\n# Subject '+page.slice(6)+'\n\n'+(options.body??'Token'+page.replace(/\W/g,''))+'\n';
      fs.mkdirSync(path.dirname(b.file(page)),{recursive:true});
      fs.writeFileSync(b.file(page),text);
      if (closed!==null) fs.utimesSync(b.file(page),new Date(closed),new Date(closed));
      return text;
    };
    const inNotes = () => fs.readdirSync(path.join(home,'wiki','notes')).filter(name=>name.endsWith('.md')).map(name=>'notes/'+name.slice(0,-3));
    const inFiled = () => files(filedRoot).map(file=>'notes/'+path.basename(file,'.md'));
    const map = () => fs.readFileSync(b.file('_index'),'utf8');
    const write = (title:string) => {
      const made = routeLetter(['letters','--for','first','--title',title,'--body','Please look.'],b.ws);
      equal(made.refusal,null,'1482: a letter write succeeds: '+title);
      return made.value as Record<string,any>;
    };

    // The command's own output is the same with something to file as without.
    const plainCapture = Object.keys(b.capture(0,['--for','second','--title','Plain'])).sort();
    const plainClose = Object.keys(b.json(b.cli(1,['letters','close',inNotes()[0]!]))).sort();

    // A2 and A6: what moves, what never does, fifty at a time, past sixty that cannot.
    const originals = new Map<string,string>();
    const blocked = Array.from({length:60},(_,i)=>'notes/2025-01-01-blocked-'+String(i).padStart(2,'0'));
    for (const page of blocked) {
      originals.set(page,put(page));
      fs.mkdirSync(path.dirname(filedAt(page)),{recursive:true});
      fs.writeFileSync(filedAt(page),'Another letter');
    }
    const due = Array.from({length:120},(_,i)=>'notes/2025-'+String(2+i%9).padStart(2,'0')+'-03-due-'+String(i).padStart(3,'0'));
    for (const page of due) originals.set(page,put(page));
    const stays: Record<string,{closed?:number|null;extra?:string}> = {
      'notes/2025-01-01-waiting':{closed:null}, 'notes/2025-01-01-six-days':{closed:start-6*day},
      'notes/2025-01-01-malformed':{extra:'review: done\n'}, 'notes/undated-letter':{}, 'notes/2025-13-01-no-such-month':{},
      'notes/2025-01-01-reserved':{},
    };
    for (const key of ['from_library_id','for_library_id','origin_library_id'])
      stays['notes/2025-01-01-office-'+key.replace(/_/g,'-')] = {extra:key+': 11111111-1111-4111-8111-111111111111\n'};
    stays['notes/2025-01-01-office-delivery'] = {extra:'delivery_id: w1-delivery\n'};
    for (const [page,options] of Object.entries(stays)) originals.set(page,put(page,options));
    put('notes/2025-01-01-bad-stamp');
    originals.set('notes/2025-01-01-bad-stamp',fs.readFileSync(b.file('notes/2025-01-01-bad-stamp'),'utf8').replace(/reviewed: .*/,'reviewed: 2025-02-30T00:00:00Z'));
    fs.writeFileSync(b.file('notes/2025-01-01-bad-stamp'),originals.get('notes/2025-01-01-bad-stamp')!);
    createRecord(b.ws,{delivery_id:'s299-kept',kind:'fixture',direction:'outgoing',book:'letters',payload:{},
      identities:{delivery_ids:['s299-kept'],pages:[{book:'letters',page:'notes/2025-01-01-reserved'}]},stages:[{name:'fixture',book:'letters'}]});
    const keep = [...blocked,...Object.keys(stays),'notes/2025-01-01-bad-stamp'];
    const ask = String(b.capture(0,['--for','second','--title','Close me']).page);
    const moved = () => due.filter(page=>fs.existsSync(filedAt(page)));
    equal(moved().length,50,'1482: one letter write files fifty, past sixty that cannot move');
    same(Object.keys(b.capture(0,['--for','second','--title','Same output'])).sort(),plainCapture,'1482: a capture that files says nothing new');
    same(Object.keys(b.json(b.cli(1,['letters','close',ask]))).sort(),plainClose,'1482: nor does a close');
    equal(moved().length,120,'1482: captures and closes alone file every old letter');
    check(due.every(page=>!fs.existsSync(b.file(page))),'1482: a filed letter is no longer in notes/');
    check(keep.every(page=>fs.existsSync(b.file(page))),'1482: kept: '+keep.filter(page=>!fs.existsSync(b.file(page))));
    check(blocked.every(page=>fs.readFileSync(filedAt(page),'utf8')==='Another letter'),'1482: a taken place is never written over');
    check([...originals].every(([page,text])=>fs.readFileSync(due.includes(page)?filedAt(page):b.file(page),'utf8')===text),'1482: every letter is there byte for byte');
    check(due.every(page=>!map().includes('[['+page+'|')) && map().includes('[['+ask+'|'),'1482: the map lists what notes/ holds');
    same(getStoredBookManifest(b.ws,'letters').manifest,newBookManifestForShelfBook(getShelfBook(b.ws,'letters')),'1482: and so does the index');
    for (const page of blocked) { fs.unlinkSync(b.file(page)); fs.unlinkSync(filedAt(page)); }

    // A4: found by its old name with the Book open, and by nothing with it closed.
    const one = due[0]!;
    const context = readerContext(b.ws,path.join(b.ws,'.claude'),'second');
    const read = async (page:string) => (await answerReaderTool(context,'read_open_book_page',{required:name=>name==='slug'?'letters':page,optional:()=>undefined})).text;
    check((await read(one)).includes('# Subject '+one.slice(6)),'1482: a filed letter opens by its old name');
    const guard = (file:string) => runCli(['hook','shelf-read','--workspace',b.ws,'--seat','second'],
      {cwd:b.root,input:JSON.stringify({tool_name:'Read',tool_input:{file_path:file}})}).stdout;
    const hubFolder = path.join(b.ws,'collection','projects','second');
    const hubPage = path.join(hubFolder,'_project.md');
    fs.writeFileSync(hubPage,fs.readFileSync(hubPage,'utf8').replace('## Now','## Now\n\n- Follow '+one));
    equal(b.cli(1,['desk','open','project','second']).exit,0,'1482: the Hub opens');
    const pointers = () => JSON.stringify(hubStatus(b.ws,'second','second').lines);
    check(pointers().includes('letter '+one+': closed'),'1482: a Hub pointer to a filed letter still reads closed');
    const openVerdict = [guard(filedAt(one)),guard(b.file(ask))];
    equal(b.cli(1,['desk','close','book','letters','--location','shelf']).exit,0,'1482: letters closes');
    let refusal = '';
    try { await read(one); } catch (error) { refusal = String(error); }
    check(/closed/.test(refusal) && !refusal.includes('Subject'),'1482: refused with the Book closed: '+refusal);
    const closedVerdict = [guard(filedAt(one)),guard(b.file(ask))];
    check(closedVerdict.every(text=>/deny/.test(text) && text.includes('desk open book letters')),'1482: the guard refuses a direct read of both: '+closedVerdict);
    equal(/deny/.test(openVerdict[0]!),/deny/.test(openVerdict[1]!),'1482: and judges both alike with the Book open');
    check(!pointers().includes(one),'1482: no pointer state with letters closed');
    equal(b.cli(1,['desk','open','book','letters','--location','shelf']).exit,0,'1482: letters opens again');

    // A letter written in January and closed months later is listed from the day it was closed.
    const late = 'notes/2025-01-20-long-open', closedOn = start-20*day;
    put(late,{closed:closedOn});
    write('File the late one');
    check(fs.existsSync(filedAt(late)),'1482: filed under the month in its name');
    const listed = (since?:number) => (lettersListVerb(['--closed',...(since===undefined?[]:['--since',iso(since)])],b.ws).value as {letters:{page:string}[]}).letters.map(row=>row.page);
    check(listed(closedOn).includes(late) && !listed(closedOn).includes(one),'1482: --closed --since the day it was closed');
    check(!listed(closedOn+1000).includes(late),'1482: and not since a later time');
    const everything = listed();
    check([...due,late].every(page=>everything.filter(row=>row===page).length===1),'1482: with no date each filed letter is listed once');

    // A real close, aged and filed: a repeat close, an answer, a newer note and a new letter of the same title.
    const age = (page:string) => {
      const old = iso(start-40*day), proof = fs.readFileSync(b.file(page),'utf8').replace(/reviewed: .*/,'reviewed: '+old).replace(/closed_read_hash: .*\n/,'');
      const hash = createHash('sha256').update(proof).digest('hex');
      fs.writeFileSync(b.file(page),proof.replace(/\n---\n/,'\nclosed_read_hash: '+hash+'\n---\n'));
    };
    const asked = String(b.capture(0,['--for','second','--title','Asked once']).page);
    b.json(b.cli(1,['letters','close',asked]));
    age(asked);
    const agedText = fs.readFileSync(b.file(asked),'utf8');
    const twin = String(b.capture(0,['--for','second','--title','Asked once']).page);
    check(fs.existsSync(filedAt(asked)) && twin!==asked,'1482: the twin capture filed it');
    const third = String(b.capture(0,['--for','second','--title','Asked once']).page);
    check(third!==asked && third!==twin,'1482: a filed name is not used again: '+third);
    equal(b.json(b.cli(1,['letters','close',asked])).status,'already closed','1482: a repeat close of a filed letter');
    const reply = b.capture(1,['--answers',asked,'--title','Follow up']);
    check(fs.readFileSync(b.file(String(reply.page)),'utf8').includes('answers: '+asked) && (reply.answered as {status?:string}).status==='unchanged','1482: an answer links to it');
    const newer = b.capture(1,['--for','first','--title','Newer note','--supersedes',asked]);
    equal((newer.superseded as {status?:string}).status,'unchanged','1482: a newer note names it');
    equal(fs.readFileSync(filedAt(asked),'utf8'),agedText,'1482: none of these changed it');
    const routedOn = b.capture(1,['--routes',asked,'--for','first','--title','On']);
    check(!fs.existsSync(b.file(asked)) && fs.readFileSync(filedAt(asked),'utf8').includes('routed_to: '+routedOn.page),'1482: this seat can still route a letter it closed, and it stays filed');
    check(letterReservations(getShelfBook(b.ws,'letters')).has(asked),'1482: a carry or a conflict copy finds the name taken');
    check((await read('notes/2025-02-03-no-such-letter').then(()=>'',error=>String(error))).includes('not in this Book'),'1482: a name never used is still refused');

    // One filed between a listing and the read: seen once, whichever side it was read on.
    const racing = ['notes/2025-03-01-race-a','notes/2025-03-01-race-b'];
    const race = (victim:string,when:string) => {
      let done = false;
      fs.readFileSync = ((...args: Parameters<typeof real.read>) => {
        if (!done && path.resolve(String(args[0]))===path.resolve(b.file(when))) {
          const result = when===victim ? null : real.read(...args);
          done = true;
          fs.mkdirSync(path.dirname(filedAt(victim)),{recursive:true});
          fs.renameSync(b.file(victim),filedAt(victim));
          if (result!==null) return result;
        }
        return real.read(...args);
      }) as typeof real.read;
      patched();
      return () => { restore(); check(done,'1482: the rename was forced on '+victim); fs.renameSync(filedAt(victim),b.file(victim)); };
    };
    for (const page of racing) put(page);
    const find = (query:string,limits?:{maxFilesScanned?:number}) => findOpenBookLines({workspace:b.ws,deskStateDirectory:path.join(b.ws,'.claude','seats','second'),query,books:['letters'],...(limits?{limits}:{})});
    for (const [victim,when] of [[racing[0]!,racing[0]!],[racing[0]!,racing[1]!],[racing[1]!,racing[0]!]] as const) {
      const token = 'Token'+victim.replace(/\W/g,'');
      let settle = race(victim,when);
      const rows = listed().filter(page=>page===victim);
      settle();
      same(rows,[victim],'1482: the closed list has '+victim+' once, moved at '+when);
      settle = race(victim,when);
      const hits = await find(token);
      settle();
      same(hits.results.map(hit=>hit.page),[victim],'1482: a search has '+victim+' once, moved at '+when);
      equal(hits.books_searched,1,'1482: and searched the Book whole');
    }
    let settle = race(racing[0]!,racing[1]!);
    const inventory = triageInventory(b.ws);
    settle();
    check((inventory['holding_notes'] as {page:string}[]).some(row=>row.page===racing[0]),'1482: triage uses the text it read');

    // A search reads the filed letters last, newest month first, and says when it did not reach them all.
    const newest = inFiled().sort().reverse();
    const whole = await find('Token');
    check(whole.results.length>0 && !whole.match_count_is_floor && whole.books_partly_searched.length===0,'1482: a search covers notes/ and filed letters');
    let jump = 0;
    const order: string[] = [];
    Date.now = () => real.now()+jump;
    fs.readFileSync = ((...args: Parameters<typeof real.read>) => {
      if (String(args[0]).startsWith(filedRoot)) { order.push('notes/'+path.basename(String(args[0]),'.md')); if (order.length===3) jump = 11000; }
      return real.read(...args);
    }) as typeof real.read;
    patched();
    const cut = await find('Token');
    restore();
    same(order,newest.slice(0,3),'1482: the newest filed letters are read first, until the time is up');
    check(cut.match_count_is_floor && cut.books_searched===0 && /letters \(its older, filed letters were not all searched\)/.test(formatFullTextResult(cut)),
      '1482: a search out of time names the filed letters: '+formatFullTextResult(cut).slice(0,600));

    // The coverage words are true at the edges: a budget spent inside the last filed letter, and one spent with none filed.
    const lastFiled = inFiled().sort()[0]!, lastText = fs.readFileSync(filedAt(lastFiled),'utf8');
    fs.writeFileSync(filedAt(lastFiled),lastText+'Token again\n');
    const pagesInAll = (await find('Token')).pages_scanned;
    const edge = await find('Token',{maxFilesScanned:pagesInAll});
    check(edge.books_searched===0 && edge.books_partly_searched[0]?.['filed_letters']==='not all searched','1482: a budget spent inside the last filed letter says so');
    fs.writeFileSync(filedAt(lastFiled),lastText);
    const exact = await find('Nowhere at all',{maxFilesScanned:pagesInAll});
    check(exact.books_searched===1 && !exact.books_partly_searched.length,'1482: a budget that just covers every page is a whole search');
    const aside = path.join(home,'aside');
    fs.renameSync(filedRoot,aside);
    const noneFiled = await find('Token',{maxFilesScanned:1});
    fs.renameSync(aside,filedRoot);
    check(noneFiled.books_partly_searched.length===1 && !('filed_letters' in noneFiled.books_partly_searched[0]!),'1482: with none filed, a cut search does not speak of filed letters');

    // A Book renamed since keeps its filed letters readable and searchable.
    const renamed = path.join(b.ws,'shelf','old-letters'), catalog = path.join(b.ws,'shelf','_catalog.md'), desk = path.join(b.ws,'.claude','seats','second','.open-books');
    const saved = [catalog,desk].map(file=>[file,fs.readFileSync(file,'utf8')] as const);
    fs.renameSync(home,renamed);
    for (const [file,text] of saved) fs.writeFileSync(file,text.replaceAll('shelf/letters','shelf/old-letters'));
    try {
      const text = (await answerReaderTool(context,'read_open_book_page',{required:name=>name==='slug'?'old-letters':one,optional:()=>undefined})).text;
      check(text.includes('# Subject '+one.slice(6)),'1482: a filed letter opens in a renamed Book');
      const hits = await findOpenBookLines({workspace:b.ws,deskStateDirectory:path.dirname(desk),query:'Token'+one.replace(/\W/g,''),books:['old-letters']});
      same(hits.results.map(hit=>hit.page),[one],'1482: and a search finds it there');
      // Two such Books, open together: their filed letters are read newest first across both.
      const other = path.join(b.ws,'shelf','older-letters'), crossed: string[] = [];
      const entry = fs.readFileSync(catalog,'utf8').split(/^(?=## )/m).find(section=>section.includes('shelf/old-letters'))!;
      fs.appendFileSync(catalog,'\n'+entry.replace(/^## .*/,'## Older Letters').replaceAll('old-letters','older-letters')+'\n');
      fs.appendFileSync(desk,'shelf/older-letters\n');
      fs.mkdirSync(path.join(other,'wiki','notes'),{recursive:true});
      fs.copyFileSync(path.join(renamed,'wiki','_book.md'),path.join(other,'wiki','_book.md'));
      for (const name of ['2025-03-02-between','2099-01-01-newest']) {
        fs.mkdirSync(path.join(other,'filed',name.slice(0,7)),{recursive:true});
        fs.writeFileSync(path.join(other,'filed',name.slice(0,7),name+'.md'),'Elsewhere\n');
      }
      fs.readFileSync = ((...args: Parameters<typeof real.read>) => {
        if (/[\\/]filed[\\/]/.test(String(args[0]))) crossed.push(path.basename(String(args[0]),'.md'));
        return real.read(...args);
      }) as typeof real.read;
      patched();
      await findOpenBookLines({workspace:b.ws,deskStateDirectory:path.dirname(desk),query:'Elsewhere',books:['old-letters','older-letters']});
      restore();
      fs.rmSync(other,{recursive:true});
      check(crossed[0]==='2099-01-01-newest' && crossed.includes('2025-03-02-between') && crossed.length>100,'1482: positive control: both Books were read '+crossed.length);
      same(crossed,[...crossed].sort().reverse(),'1482: filed letters of two Books are read newest first');
    } finally {
      fs.renameSync(renamed,home);
      for (const [file,text] of saved) fs.writeFileSync(file,text);
    }

    // A3: the same files of the Book are read with 20,000 filed letters as with 1,000.
    for (const page of inNotes()) if (/^notes\/2025-/.test(page)) fs.unlinkSync(b.file(page));
    const bulk = path.join(filedRoot,'2024-05');
    fs.mkdirSync(bulk,{recursive:true});
    const grow = (from:number,to:number) => { for (let i=from;i<to;i++) fs.writeFileSync(path.join(bulk,'2024-05-01-bulk-'+i+'.md'),'Filed'); };
    const touched = (title:string) => {
      const seen: string[] = [];
      const note = (kind:string,target:unknown) => { const name = path.resolve(String(target)); if (name.startsWith(home+path.sep) || name===home) seen.push(kind+' '+path.relative(home,name)); };
      fs.readFileSync = ((...args: Parameters<typeof real.read>) => { note('read',args[0]); return real.read(...args); }) as typeof real.read;
      fs.readdirSync = ((...args: any[]) => { note('list',args[0]); return (real.list as any)(...args); }) as typeof real.list;
      patched();
      let page = '';
      try { page = String(write(title).page); } finally { restore(); }
      fs.unlinkSync(b.file(page));
      return seen.filter(line=>!line.includes(path.basename(page))).sort();
    };
    grow(0,1000);
    const small = touched('Counted');
    grow(1000,20000);
    const large = touched('Counted');
    check(small.length>5,'1482: positive control: the count sees the Book read');
    same(large,small,'1482: 20,000 filed letters cost a write no more files than 1,000');
    check(!large.some(line=>line.includes('filed')),'1482: and none of them is listed or read');
    fs.rmSync(bulk,{recursive:true});

    // A5: killed between two renames. Nothing is lost or doubled, and the next letter write brings the map up to date.
    const crash = Array.from({length:12},(_,i)=>'notes/2025-04-01-crash-'+i);
    const crashText = new Map(crash.map(page=>[page,put(page)]));
    write('Before');
    for (const page of crash) if (!fs.existsSync(b.file(page))) fs.renameSync(filedAt(page),b.file(page));
    const {spawnSync} = await import('node:child_process');
    const killed = spawnSync(isCompiled()?'node':process.execPath,['--input-type=module','-e',`
      import fs from 'node:fs';
      import {syncBuiltinESMExports} from 'node:module';
      const rename = fs.renameSync;
      let left = 5;
      fs.renameSync = (from,to) => { if (/[\\\\/]filed[\\\\/]/.test(String(to)) && left-- === 0) process.exit(9); return rename(from,to); };
      syncBuiltinESMExports();
      const {captureVerb} = await import('./src/capture.ts');
      captureVerb(['letters','--for','first','--title','Cut off','--body','Cut off'],process.argv[1]);
    `,b.ws],{cwd:path.join(PROGRAM_ROOT,'kernel'),encoding:'utf8',env:{...process.env,LIBRARY_SEAT:'second'}});
    equal(killed.status,9,'1482: the write was killed between two renames: '+killed.stderr);
    equal(crash.filter(page=>fs.existsSync(filedAt(page))).length,5,'1482: five were filed');
    const once = () => crash.every(page=>Number(fs.existsSync(b.file(page)))+Number(fs.existsSync(filedAt(page)))===1 &&
      fs.readFileSync(fs.existsSync(b.file(page))?b.file(page):filedAt(page),'utf8')===crashText.get(page));
    check(once(),'1482: no letter is missing or doubled');
    // A Windows source run records no start time in its lock, so a dead holder's is taken by its age.
    const leftLock = path.join(b.ws,'internal','book-locks','shelf-letters.lock');
    if (fs.existsSync(leftLock)) fs.utimesSync(leftLock,new Date(start-day),new Date(start-day));
    check(listed().filter(page=>crash.includes(page)).length===12,'1482: the next command lists all of them');
    write('After');
    check(once() && crash.every(page=>fs.existsSync(filedAt(page)) && !map().includes('[['+page+'|')) && getStoredBookManifest(b.ws,'letters').status==='ok',
      '1482: the next write files the rest and brings the map up to date');

    // A5: two seats write and read while letters are filed, and none is refused.
    for (let i=0;i<240;i++) put('notes/2025-05-01-busy-'+String(i).padStart(3,'0'));
    const busy = await Promise.all([0,1].flatMap(who=>[
      (async()=>{ const out = []; for (let i=0;i<3;i++) out.push(await b.start(who,['capture','letters','--for',who?'first':'second','--title','Busy '+who+' '+i,'--body','Busy','--json'])); return out; })(),
      (async()=>{ const out = []; for (let i=0;i<3;i++) out.push(await b.start(1,who?['letters','list','--closed']:['letters','close',ask])); return out; })(),
    ]));
    for (const ran of busy.flat()) equal(ran.exit,0,'1482: not refused beside another seat: '+ran.stderr);
    write('Finish');
    const filedNow = inFiled(), left = inNotes();
    check(Array.from({length:240},(_,i)=>'notes/2025-05-01-busy-'+String(i).padStart(3,'0')).every(page=>filedNow.includes(page)!==left.includes(page)),'1482: each busy letter is in one place');
    equal(filedNow.filter(page=>page.includes('busy')).length,240,'1482: and all are filed');

    // A filed letter is history to the Notebook link scan, which a reset and doctor ask (kickoffs/s299-r2 row 1a).
    const {inboundNotebookLinks,deadNotebookLinks} = await import('../../src/notebooklinks.ts');
    const linking = 'notes/2025-06-02-names-a-page';
    put(linking,{body:'See notebook/second/gone/page for it.'});
    put('notes/2025-06-03-still-waiting',{closed:null,body:'See notebook/second/gone/other for it.'});
    write('File the linking one');
    check(fs.existsSync(filedAt(linking)),'1482: the letter naming a Notebook page is filed');
    same(deadNotebookLinks(b.ws).map(link=>link.path),['notebook/second/gone/other'],'1482: doctor warns of the waiting letter only');
    check(!JSON.stringify(inboundNotebookLinks(b.ws,'notebook/second',['gone'])).includes(linking.slice(6)),'1482: and a reset is not stopped by the filed one');
    check(JSON.stringify(inboundNotebookLinks(b.ws,'notebook/second',['gone'])).includes('still-waiting'),'1482: positive control: a waiting letter still stops it');
    fs.unlinkSync(b.file('notes/2025-06-03-still-waiting'));

    // A carry takes the old workspace's filed letters, once, and knows one filed here already (row 1a).
    const oldHome = path.join(b.root,'old'), carriedName = 'notes/2025-07-01-carried';
    const oldFiled = path.join(oldHome,'shelf','letters','filed','2025-07',carriedName.slice(6)+'.md');
    fs.mkdirSync(path.dirname(oldFiled),{recursive:true});
    fs.mkdirSync(path.join(oldHome,'shelf','letters','wiki','notes'),{recursive:true});
    fs.copyFileSync(path.join(b.ws,'shelf','_catalog.md'),path.join(oldHome,'shelf','_catalog.md'));
    const carriedText = put(carriedName);
    fs.renameSync(b.file(carriedName),oldFiled);
    const carryArgs = ['shelf','carry',oldHome,'--book','letters'];
    const carryPlan = b.json(b.cli(1,[...carryArgs,'--preflight']));
    same(carryPlan.carry,[carriedName.slice(6)+'.md'],'1482: the carry preview counts a filed letter');
    b.json(b.cli(1,[...carryArgs,'--plan-id',String(carryPlan.plan_id),'--user-confirmed']));
    equal(fs.existsSync(b.file(carriedName)) && fs.readFileSync(b.file(carriedName),'utf8'),carriedText,'1482: it arrives in notes/ byte for byte');
    // The old workspace files a letter between the listing and the read.
    const {shelfCarryVerb} = await import('../../src/shelfcarry.ts');
    const inOldNotes = path.join(oldHome,'shelf','letters','wiki','notes',carriedName.slice(6)+'.md');
    fs.renameSync(oldFiled,inOldNotes);
    fs.unlinkSync(b.file(carriedName));
    let listedOld = false;
    fs.readdirSync = ((...args: any[]) => {
      const result = (real.list as any)(...args);
      if (!listedOld && path.resolve(String(args[0]))===path.dirname(inOldNotes)) { listedOld = true; fs.renameSync(inOldNotes,oldFiled); }
      return result;
    }) as typeof real.list;
    patched();
    let midway: unknown = null;
    const inPlace = fs.existsSync;
    // Whatever asks first is told the letter is still in notes/, as it would be an instant before the move.
    (fs as any).existsSync = (target: any) => path.resolve(String(target))===inOldNotes || inPlace(target);
    patched();
    try { midway = shelfCarryVerb([oldHome,'--book','letters','--preflight'],b.ws)['carry']; } catch (error) { midway = String(error); }
    (fs as any).existsSync = inPlace;
    restore();
    check(listedOld,'1482: the old workspace filed it after the listing');
    same(midway,[carriedName.slice(6)+'.md'],'1482: a carry follows a letter filed while it reads');
    // And a letter changed there between the plan and its write is refused, as before.
    const again = shelfCarryVerb([oldHome,'--book','letters','--preflight'],b.ws);
    let reads = 0, refusedCarry = '';
    fs.readFileSync = ((...args: Parameters<typeof real.read>) => {
      // Read by the plan, by the plan made again under the lock, and then to be written.
      if (path.resolve(String(args[0]))===oldFiled && ++reads===3) fs.appendFileSync(oldFiled,'Changed\n');
      return real.read(...args);
    }) as typeof real.read;
    patched();
    try { shelfCarryVerb([oldHome,'--book','letters','--user-confirmed','--plan-id',String(again['plan_id'])],b.ws); } catch (error) { refusedCarry = String(error); }
    restore();
    check(reads===3 && /changed in the old workspace/.test(refusedCarry) && !fs.existsSync(b.file(carriedName)),'1482: a letter changed while it is carried is refused: '+reads+' '+refusedCarry);
    fs.writeFileSync(oldFiled,carriedText);
    fs.writeFileSync(b.file(carriedName),carriedText);
    write('File the carried one');
    check(fs.existsSync(filedAt(carriedName)),'1482: a later letter write files it here');
    const secondCarry = b.json(b.cli(1,[...carryArgs,'--preflight']));
    same([secondCarry.carry,secondCarry.already_here],[[],[carriedName.slice(6)+'.md']],'1482: a second carry finds it here');

    // The undo list passes over an undo file removed after it was listed (row 1a).
    const {undoList} = await import('../../src/undo.ts');
    const statSync = fs.statSync;
    const extra = path.join(b.root,'extra.md');
    // Twice, so the first edit is stale and the list looks for the later journal that touched its page.
    for (const text of ['A first purpose.','A second purpose.']) {
      fs.writeFileSync(extra,text);
      const edit = ['hub','edit','second','--mode','replace-section','--section','Purpose','--content-path',extra];
      b.json(b.cli(1,[...edit,'--user-confirmed','--plan-id',String(b.json(b.cli(1,[...edit,'--preflight'])).plan_id)]));
    }
    for (const call of [1,2]) {
      const victim = path.join(b.ws,'internal','shelf-journals','20250101-000000-shelf-letters-0000000'+call+'.json');
      fs.writeFileSync(victim,'{}');
      let calls = 0, problem = '', listedRows = -1;
      (fs as any).statSync = (...args: any[]) => {
        if (path.resolve(String(args[0]))===path.resolve(victim) && ++calls===call) fs.unlinkSync(victim);
        return (statSync as any)(...args);
      };
      patched();
      try { listedRows = (undoList(b.ws)['entries'] as unknown[]).length; } catch (error) { problem = String(error); }
      finally { (fs as any).statSync = statSync; patched(); }
      check(calls===call && listedRows>0 && !problem,'1482: undo --list goes on when a listed file has gone, at read '+call+' '+calls+' '+problem);
      fs.rmSync(victim,{force:true});
    }

    // A route takes the letter's text from its own reading, so one filed just after it was checked is still routed whole.
    const passing = String(b.capture(0,['--for','second','--title','Passing on']).page);
    b.json(b.cli(1,['letters','close',passing]));
    let handed = false;
    fs.readFileSync = ((...args: Parameters<typeof real.read>) => {
      const result = real.read(...args);
      if (!handed && path.resolve(String(args[0]))===path.resolve(b.file(passing))) {
        handed = true;
        fs.mkdirSync(path.dirname(filedAt(passing)),{recursive:true});
        fs.renameSync(b.file(passing),filedAt(passing));
      }
      return result;
    }) as typeof real.read;
    patched();
    const onward = routeLetter(['letters','--routes',passing,'--for','first','--title','Onward','--body','Onward'],b.ws);
    restore();
    check(handed && onward.refusal===null && fs.readFileSync(b.file(String((onward.value as {page?:string}|null)?.page)),'utf8').includes('Please look.'),'1482: a letter filed while it is routed is routed whole: '+onward.refusal);

    // Old undo files of the letters Book go, ten a write; every other one stays.
    const journals = path.join(b.ws,'internal','shelf-journals');
    const stampOf = (time:number) => iso(time).replace(/[-:]/g,'').replace('T','-').slice(0,15);
    const undoFile = (time:number,root:string,id:string,value:Record<string,unknown> = {}) => {
      const name = stampOf(time)+'-'+root.replace(/\//g,'-')+'-'+id+'.json';
      fs.writeFileSync(path.join(journals,name),JSON.stringify({schema:1,operation:'fixture',book_root:root,entries:[],...value}));
      return name;
    };
    const gone = Array.from({length:14},(_,i)=>undoFile(start-15*day-i*1000,'shelf/letters','0000000'+i.toString(16)));
    const kept = [undoFile(start-13*day,'shelf/letters','aaaaaaa1'), undoFile(start-20*day,'shelf/letters','aaaaaaa2',{undo:{schema:1}}),
      undoFile(start-20*day,'shelf/reports','aaaaaaa3'), undoFile(start-20*day,'shelf/_archive/letters-2025-01','aaaaaaa4'),
      undoFile(start-20*day,'shelf/letters','aaaaaaa5',{book_root:'shelf/letters-abc'})];
    const present = (names:string[]) => names.filter(name=>fs.existsSync(path.join(journals,name))).length;
    // An interrupted archive run: a letter write refuses as before, and neither letters nor undo files move.
    const recovery = path.join(b.ws,'internal','letter-archive-recovery.json');
    put('notes/2025-06-01-during-recovery');
    fs.writeFileSync(recovery,JSON.stringify({plan_id:'x',roots:['shelf/letters'],journal:gone[0],digest:'x',created:[]}));
    const waits = routeLetter(['letters','--for','first','--title','Waits','--body','Waits'],b.ws);
    check(/interrupted letters archive/.test(waits.refusal??'') && fs.existsSync(b.file('notes/2025-06-01-during-recovery')) && present(gone)===14,'1482: nothing is filed or removed while an archive waits: '+waits.refusal);
    fs.unlinkSync(recovery);
    write('Undo one');
    check(present(gone)>=4 && present(gone)<14,'1482: at most ten undo files a write, left '+present(gone));
    for (let i=0;i<20 && present(gone);i++) write('Undo '+i);
    equal(present(gone),0,'1482: the old undo files are gone');
    equal(present(kept),kept.length,'1482: a newer one, one with an undo block and those of other Books stay');
  } finally {
    restore();
    if (asSeat===undefined) delete process.env['LIBRARY_SEAT']; else process.env['LIBRARY_SEAT']=asSeat;
    await b.dispose();
  }
}

async function section1483(): Promise<void> {
  const w = await letterWorkspace('1483');
  try {
    const { getShelfBook, listFilesRecursive } = await import('../../src/shelfbook.ts');
    const { newBookManifestFromPages, newBookManifestForShelfBook } = await import('../../src/manifest.ts');
    const { getStoredBookManifest } = await import('../../src/manifeststore.ts');
    const { findBookPages } = await import('../../src/discovery.ts');
    const book = getShelfBook(w.ws,'letters');
    const {spawnSync} = await import('node:child_process');
    const {bookManifestStorePath, nextGeneration, recordCommitFailure} = await import('../../src/manifeststore.ts');
    const store = bookManifestStorePath(w.ws,'letters');
    const marker = path.join(store,'dirty.json');
    fs.writeFileSync(path.join(w.root,'.open-books'),'shelf/letters\n');
    for (const phase of ['generation','pointer']) {
      const target = phase==='generation' ? path.join(store,'generations',nextGeneration(w.ws,'letters')+'.json') : path.join(store,'current.json');
      const child = spawnSync(isCompiled() ? 'node' : process.execPath,['--input-type=module','-e',`
        import {enterBookMutation,completeBookMutation} from './src/mutation.ts';
        import {enterBookLock,exitBookLock} from './src/locks.ts';
        const workspace = process.argv[1], lock = enterBookLock(workspace,'shelf/letters');
        try {
          const mutation = enterBookMutation({workspace,slug:'letters',lock,reason:'fixture'});
          const result = completeBookMutation(mutation);
          if (result.status!=='dirty' || !result.summary.includes(process.env.LIBRARY_WRITE_FAULT_PATH)) throw Error(result.summary);
          console.log(mutation.markerOwner);
        } finally { exitBookLock(lock); }
      `,w.ws],{cwd:path.join(PROGRAM_ROOT,'kernel'),encoding:'utf8',env:{...process.env,LIBRARY_WRITE_FAULT_PATH:target}});
      equal(child.status,0,'1483: fault at '+phase+' '+child.stderr);
      const raw = fs.readFileSync(marker,'utf8'), dirty = JSON.parse(raw);
      equal(dirty.operation_id,child.stdout.trim(),'1483: original owner '+phase);
      equal(dirty.failure,'commit','1483: safe cause '+phase);
      recordCommitFailure({workspace:w.ws,slug:'letters',collection:'shelf',markerOwner:'foreign'},new Error('above the manifest cap of'));
      const found = findBookPages({workspace:w.ws,deskStateDirectory:w.root,query:'letters'});
      const reason = String(found.books_unavailable.find(b=>b.book==='letters')?.reason);
      check(/commit failed/i.test(reason) && !/stopped/i.test(reason) && !found.results.some(r=>r.book==='letters') &&
        fs.readFileSync(marker,'utf8')===raw,'1483: '+phase+' after exit '+reason);
    }
    equal(w.cli(0,['shelf','rebuild','letters']).exit,0,'1483: repair fault fixture');
    const count = () => listFilesRecursive(book.wikiPath).filter(f => f.endsWith('.md')).length;
    const write = (page:string, stamp:string, review = 'done') => {
      const f = w.file(page);
      fs.mkdirSync(path.dirname(f),{recursive:true});
      fs.writeFileSync(f, '---\nreview: '+review+'\n'+(stamp ? 'reviewed: '+stamp+'\n':'')+'---\n# Heading '+page+'\nBodytoken'+path.basename(page)+'\n');
    };
    write('notes/invalid','2020-02-30T00:00:00Z');
    write('notes/recent',new Date().toISOString());
    write('notes/missing','');
    write('notes/open','','pending');
    write('reviewed/2020-01/old','2020-01-01T00:00:00Z');
    write('reviewed/2020-01/_index','');
    for(let i=count();i<5000;i++) write('notes/n'+i, i<30?'2020-01-01T00:00:00Z':'',i<30?'done':'pending');
    const memory = (n:number,isCapture = true) => newBookManifestFromPages({slug:'letters', title:'Letters',isCapture,
      pages:Array.from({length:n},(_,i)=>({path:'notes/p'+i,text:'# Page',bytes:Buffer.from('# Page')}))});
    equal(count(),5000,'1483: exact cap including maps');
    check(!!memory(5000,false) && !!newBookManifestForShelfBook(book),'1483: both builders accept cap');
    for(let i=0;i<8;i++) write('notes/extra'+i,'2020-01-01T00:00:00Z');
    // THE CAP IS FOR CURATED BOOKS (kickoffs/s299): a capture Book's manifest lists no page, so there it bounded nothing.
    const attempt = (build:()=>unknown) => { try { build(); return ''; } catch(e) { return String(e); } };
    for(const build of [()=>memory(5008),()=>newBookManifestForShelfBook(book)]) equal(attempt(build),'','1483: both builders accept a capture Book over the cap');
    const curated = path.join(w.root,'curated');
    fs.mkdirSync(curated);
    for(let i=0;i<5001;i++) fs.writeFileSync(path.join(curated,'p'+i+'.md'),'# Page');
    for(const [build,pages] of [[()=>memory(5008,false),'5008'],[()=>newBookManifestForShelfBook({...book,slug:'curated',isCapture:false,wikiPath:curated,notesPath:path.join(curated,'notes')}),'5001']] as const) {
      const message = attempt(build);
      check(message.includes(pages) && message.includes('5000'),'1483: both builders refuse a curated Book over the cap: '+message);
    }
    fs.rmSync(curated,{recursive:true});
    const tidy = ['shelf','tidy','letters'];
    const apply = (args:string[]) => {
      const plan = w.json(w.cli(0,[...args,'--preflight']));
      return w.json(w.cli(0,[...args,'--plan-id',plan.plan_id ?? '', '--user-confirmed']));
    };
    const excess = w.cli(0,['shelf','rebuild','letters']);
    equal(excess.exit,0,'1483: a letters Book over 5,000 pages is indexed '+excess.stderr);
    apply(tidy);
    check(count() >= 5008,'1483: ordinary tidy does not reduce inventory');
    equal(getStoredBookManifest(w.ws,'letters').status,'ok','1483: and stays indexed after a write');
    fs.writeFileSync(path.join(w.root,'.open-books'),'shelf/letters\n');
    const discovery = findBookPages({workspace:w.ws,deskStateDirectory:w.root,query:'Heading'});
    check(!discovery.books_unavailable.some(b=>b.book==='letters'),'1483: Discovery reads the letters Book '+JSON.stringify(discovery.books_unavailable));
    const {setBookManifestDirty} = await import('../../src/manifeststore.ts');
    setBookManifestDirty({workspace:w.ws,slug:'letters',reason:'legacy'});
    check(findBookPages({workspace:w.ws,deskStateDirectory:w.root,query:'Heading'}).books_unavailable.some(b=>b.book==='letters' && String(b.repair).includes('shelf rebuild letters') && !String(b.repair).includes('--archive')),'1483: an over-limit marker left by an older program points to the rebuild');
    setBookManifestDirty({workspace:w.ws,slug:'reports',reason:'legacy'});
    check(findBookPages({workspace:w.ws,deskStateDirectory:w.root,query:'Heading'}).books_unavailable.some(b=>b.book==='reports' && String(b.repair).includes('shelf rebuild reports')),'1483: ordinary repair');
    equal(w.cli(0,['shelf','rebuild','reports']).exit,0,'1483: ordinary rebuild succeeds');
    equal(getStoredBookManifest(w.ws,'reports').status,'ok','1483: ordinary manifest current');
    const {findOpenBookLines} = await import('../../src/fulltext.ts');
    const {getArchivedShelfBook} = await import('../../src/shelfbook.ts');
    const {deskStateDirectory} = await import('../../src/seatdesk.ts');
    const receipt = apply([...tidy,'--archive']);
    for (const stem of ['open','missing','recent','invalid']) {
      const retained = listFilesRecursive(book.wikiPath).find(f=>path.basename(f)===stem+'.md');
      check(!!retained,'1483: retained '+stem);
    }
    const {answerReaderTool,readerContext} = await import('../../src/reader.ts');
    const context = readerContext(w.ws,path.join(w.ws,'.claude'),'first');
    for (const row of receipt.moves) {
      const dest = path.join(getArchivedShelfBook(w.ws,row.slug).wikiPath,row.page+'.md');
      check(!fs.existsSync(w.file(row.page)) && createHash('sha256').update(fs.readFileSync(dest)).digest('hex')===row.sha256,'1483: exact move '+row.page);
    }
    for (const slug of ['letters', ...receipt.parts.map((part:{slug:string})=>part.slug)]) {
      if (slug!=='letters') equal(w.cli(0,['desk','open','book',slug,'--location','shelf','--shelf','archive']).exit,0,'1483: open part');
      const b = slug==='letters'?book:getArchivedShelfBook(w.ws,slug);
      const files = listFilesRecursive(b.wikiPath).filter(f=>f.endsWith('.md'));
      const search = await findOpenBookLines({workspace:w.ws,deskStateDirectory:deskStateDirectory(path.join(w.ws,'.claude'),'first'),
        query:slug==='letters'?'Bodytokenopen':'Bodytokenextra0',books:[slug]});
      const query = slug==='letters'?'Bodytokenopen':'Bodytokenextra0';
      const tool = await answerReaderTool(context,'search_open_books',{required:()=>query,optional:name=>name==='books'?[slug]:undefined});
      check(tool.text.includes(query) && tool.text.includes(search.results[0]!.page),'1483: tool identifies the exact hit in '+slug);
      check(tool.text.includes('1 matching line(s) from '+(files.length-1)+' page(s)') &&
        !/at least 1 matching|Showing the first|Books partly searched|Books not reached|answer is incomplete|Books CLOSED while/.test(tool.text),
        '1483: formatted scoped result gives complete exact coverage '+slug);
      equal(search.pages_scanned,files.length-1,'1483: every page except top reader map scanned');
      check(files.length<5000 && search.results.length===1 && !search.truncated && !search.match_count_is_floor &&
        !search.books_unavailable.length && !search.books_partly_searched.length && !search.books_not_reached.length &&
        !search.pages_withheld.length && !search.books_closed_during_query.length, '1483: complete scoped search '+slug+' '+JSON.stringify(search).slice(0,800));
    }
    const markers = await import('../../src/manifeststore.ts');
    const legacy = markers.readBookManifestDirty(w.ws,'letters');
    equal(legacy,null,'1483: repaired marker cleared');
    const lookup = path.join(w.ws,'shelf','letters','_letter-addresses.json');
    const savedLookup = fs.readFileSync(lookup,'utf8');
    w.capture(0,['--for','second','--title','After recovery']);
    equal(fs.readFileSync(lookup,'utf8'),savedLookup,'1483: ordinary capture cannot initiate a move');
    equal(getStoredBookManifest(w.ws,'letters').status,'ok','1483: archive repairs active manifest');
    for(let i=count();i<5008;i++) write('notes/new'+i,'','pending');
    const short = w.json(w.cli(0,[...tidy,'--archive','--preflight']));
    equal(short.shortfall,9,'1483: insufficient eligibility counts room needed below cap');
    equal(short.moves?.length,0,'1483: never relax the age boundary');

    // THE ROOM RULE HOLDS FOR THE PAGES PRESENT UNDER THE LOCK (kickoffs/s297 row 1): 4,999 left is room, one more is not.
    const {syncBuiltinESMExports} = await import('node:module');
    const {shelfTidyVerb} = await import('../../src/shelftidy.ts');
    const seat = process.env['LIBRARY_SEAT'], open = fs.openSync;
    try {
      process.env['LIBRARY_SEAT']='first';
      for(let i=5007;count()>4999;i--) fs.unlinkSync(w.file('notes/new'+i));
      const now = Date.now(), args = ['letters','--archive'];
      write('notes/due',new Date(Math.floor(now/86400000)*86400000-86401000).toISOString());
      const full = shelfTidyVerb([...args,'--preflight'],w.ws,now);
      equal(full.remaining,4999,'1483: 4,999 pages left');
      equal(full.shortfall,0,'1483: 4,999 pages left is room');
      const run = () => shelfTidyVerb([...args,'--user-confirmed','--plan-id',String(full.plan_id)],w.ws,now);
      const addresses = fs.readFileSync(lookup,'utf8');
      let late = false, stopped = '';
      fs.openSync = (...given: Parameters<typeof open>) => {
        if (!late && given[1]==='wx' && /^shelf-(?:_archive-)?letters.*\.lock$/.test(path.basename(String(given[0])))) {
          late = true;
          write('notes/late','','pending');
        }
        return open(...given);
      };
      syncBuiltinESMExports();
      try { run(); } catch (error) { stopped = String(error); }
      finally { fs.openSync = open; syncBuiltinESMExports(); }
      check(late && /room for 1 page/.test(stopped),'1483: one new letter breaks the room rule under the lock: '+stopped);
      check(fs.existsSync(w.file('notes/due')) && fs.readFileSync(lookup,'utf8')===addresses &&
        getStoredBookManifest(w.ws,'letters').status==='ok','1483: the broken room rule moves nothing');
      fs.rmSync(w.file('notes/late'),{force:true});
      let again = '';
      try { again = String(run().status); } catch (error) { again = String(error); }
      equal(again,'archived','1483: the same plan runs once the room is back');
      equal(count(),4999,'1483: 4,999 pages after the move');

      // A1 (kickoffs/s299): 6,300 letters are indexed, searched to the last page, and leave a small undo file.
      const {captureVerb} = await import('../../src/capture.ts');
      for(let i=count();i<6299;i++) write('notes/2025-01-01-z'+i,'','pending');
      const made = captureVerb(['letters','--for','second','--title','Over six thousand','--body','Bodytokenovertop'],w.ws);
      equal(made.refusal,null,'1483: a letter is written past 6,000 pages');
      equal(count(),6300,'1483: 6,300 pages');
      equal(getStoredBookManifest(w.ws,'letters').status,'ok','1483: the index is built past the old limit');
      const desk = {workspace:w.ws,deskStateDirectory:deskStateDirectory(path.join(w.ws,'.claude'),'first')};
      check(!findBookPages({...desk,query:'Letters'}).books_unavailable.some(b=>b.book==='letters'),'1483: discover_book_pages reads the letters Book');
      const last = listFilesRecursive(book.wikiPath).filter(f=>f.endsWith('.md')).at(-1)!;
      fs.appendFileSync(last,'Lastpageword\n');
      const deep = await findOpenBookLines({...desk,query:'Lastpageword',books:['letters']});
      equal(deep.results.length,1,'1483: a search finds a word on the last page');
      check(deep.pages_scanned===6299 && !deep.match_count_is_floor && deep.books_searched===1,'1483: and covers every page: '+deep.pages_scanned);
      const undoFolder = path.join(w.ws,'internal','shelf-journals');
      const newest = fs.readdirSync(undoFolder).filter(name=>name.includes('-shelf-letters-'))
        .map(name=>({name,at:fs.statSync(path.join(undoFolder,name)).mtimeMs})).sort((x,y)=>y.at-x.at)[0]!.name;
      const undo = JSON.parse(fs.readFileSync(path.join(undoFolder,newest),'utf8'));
      check(undo.trimmed_after_commit==='reader-map' && fs.statSync(path.join(undoFolder,newest)).size<20000,'1483: the undo file no longer holds the reader map');
    } finally {
      if (seat===undefined) delete process.env['LIBRARY_SEAT']; else process.env['LIBRARY_SEAT']=seat;
    }
  } finally { await w.dispose(); }
}

async function section1485(): Promise<void> {
  const { kickoffVerdict } = await import('../../src/kickoffcheck.ts');
  const fields = '   Files: `src/nested/file.ts#1979-1985`, `src/file.ts#gitleaks`, `<path/to/file>`, `evidence.txt`';
  const input = `INPUT: \`D:/fixture/one artifact.zip\` windows sha256 ${'a'.repeat(64)}`;
  const tools = 'TOOLS:\n- inspect --version\n- check path/to/file';
  const verdict = (body: string) => kickoffVerdict(body, { adrFiles: [] }).problems;
  same(verdict(draftKickoff(fields, undefined, `${input}\n${tools}`)), [], '1485: whole well-formed page passes');
  same(verdict(draftKickoff('   Files: none. The OWNS PATHS above except evidence.')), [], '1485: prose and none pass');
  const wrongGlob = verdict(draftKickoff(fields, '- `src/*`'));
  check(wrongGlob.some(problem => problem.includes('row 1 Files: src/nested/file.ts is outside OWNS PATHS')), '1485: glob that misses reports row and file');
  check(wrongGlob.every(problem => !problem.includes('src/file.ts')), '1485: glob that matches accepts the function suffix');
  for (const bad of [input.replace(/a$/, 'z'), input + ' another.zip', 'INPUT: one.zip two.zip windows sha256 ' + 'a'.repeat(64)]) {
    check(verdict(draftKickoff(fields, undefined, bad)).some(problem => problem.includes('INPUT:')), `1485: rejects ${bad}`);
  }
  for (const syntax of ['|', '>', '<', ';', '&&', '`', '$(']) {
    check(verdict(draftKickoff(fields, undefined, `TOOLS:\n- inspect ${syntax} next`)).some(problem => problem.includes('TOOLS:')), `1485: rejects shell syntax ${syntax}`);
  }
}

async function section1486(): Promise<void> {
  const { kickoffVerdict } = await import('../../src/kickoffcheck.ts');
  const retired = 'tools/section-times.mts';
  const adr = 'docs/adr/0092-bounded-commit-hooks-share-three-gate-slots.md';
  const options = { adrFiles: [], trackedDeletionMentions: { [retired]: [{ file: adr, line: 26 }] } };
  const declaration = '   Deletes: `' + retired + '`';
  const page = (extra = '', owns = '- `tools/**`\n- `docs/**`') => draftKickoff(declaration + extra, owns);
  const problems = (body: string) => kickoffVerdict(body, options).problems;
  const mentionsAdr = (body: string) => problems(body).some(problem => problem.includes(adr + ':26'));
  check(mentionsAdr(page()), '1486: broad ownership by itself leaves a live use unsettled');
  same(problems(page('\n   Files: `' + adr + '`')), [], '1486: owned file named in a row settles the live use');
  same(problems(page('\n   History: `' + adr + '`: It records how the former check was measured.')), [], '1486: explicit history settles the use');
  check(mentionsAdr(page('\n   History: `docs/other.md`: It is historical.')), '1486: another historical file leaves this use unsettled');
  check(mentionsAdr(page('\n   History: `' + adr + '`:')), '1486: history without a reason leaves the use unsettled');
  check(problems(page('', '- `docs/**`')).some(problem => problem.includes(retired + ' is outside OWNS PATHS')), '1486: deleted path must be owned');
  for (const value of ['none', '`tools/*`', '`../old.ts`', '`tools/old.ts` extra']) {
    check(problems(draftKickoff('   Deletes: ' + value, '- `tools/**`')).some(problem => problem.includes('Deletes:')), '1486: refuse malformed deletion ' + value);
  }
  const noSearch = kickoffVerdict(page(), { adrFiles: [] });
  same(noSearch.problems, [], '1486: a writer can check the form without a checkout');
  same(noSearch.warnings, ['Deletes: tracked mentions were not searched'], '1486: a writer reports one skipped search');
  same(kickoffVerdict(draftKickoff(''), { adrFiles: [] }).warnings, [], '1486: no deletion needs no search');
}

const receiptFixtureBase = '0123456789abcdef0123456789abcdef01234567';

function receiptFixturePage(id: string): string {
  return draftKickoff('', '- `none`')
    .replace('# c1 kickoff:', '# ' + id + ' kickoff:')
    .replace('TRAIN: fixture', 'TRAIN: `release-fixture`')
    .replace('WHY NOW: exercise the draft form', 'WHY NOW:\n- **Audit:** library-auditor answered [[letters/notes/audit-answer]].');
}

function receiptFixtureCases(dir: string, body: string, destination: import('../../src/hubnewpage.ts').KickoffDestination) {
  const hash = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex');
  const normal = { schema: 1, base: receiptFixtureBase, destinations: [destination], inputs: [{ ok: true }], probes: [{ ok: true }] };
  const address = destination.kind === 'hub' ? 'hub ' + destination.hub : 'send ' + destination.library + ' ' + destination.seat;
  const wrong = destination.kind === 'hub' ? { ...destination, hub: 'elsewhere' } : { ...destination, seat: 'elsewhere' };
  const wrongAddress = address.replace(/\S+$/, 'elsewhere');
  const stamp = (id: string, draft = body, changes: Record<string, unknown> = {}, lineAddress = address) => {
    const file = path.join(dir, 'receipt-' + id + '.json');
    const pageHash = hash(draft);
    const receipt = JSON.stringify({ ...normal, page_sha256: pageHash, ...changes });
    fs.writeFileSync(file, receipt, 'utf8');
    const digest = hash(receipt);
    const line = `PREFLIGHT: receipt sha256 ${digest}, base ${receiptFixtureBase}, destinations ${lineAddress}\n`;
    return { file, pageHash, draft, digest, line, page: draft.replace(/^TRAIN:/m, line + 'TRAIN:') };
  };
  const good = stamp('match');
  const duplicate = good.page.replace(/^TRAIN:/m, good.line + 'TRAIN:');
  const probe = stamp('failed-probe', body, { probes: [{ ok: false }] });
  const input = stamp('failed-input', body, { inputs: [{ ok: false }] });
  const mismatch = stamp('destination', body, { destinations: [wrong] }, wrongAddress);
  const differs = stamp('line-destination', body, {}, wrongAddress);
  const swapped = stamp('wrong-schema', body, { schema: 2 });
  const fixed = stamp('placeholder', body.replace('CHARTER: fixture only', 'CHARTER: fixture {{now}}'));
  return {
    good,
    failures: [
      { page: body, file: '', reason: 'requires --preflight-receipt' },
      { ...good, page: good.page.replace('fixture passes', 'fixture succeeds'), reason: 'page_sha256' },
      { ...mismatch, reason: 'actual destination' },
      { ...differs, reason: 'destinations must match' },
      { ...good, page: good.page.replace('as committed at `' + receiptFixtureBase, 'as committed at `' + 'b'.repeat(40)), reason: 'same base' },
      { ...probe, reason: 'entry in probes' },
      { ...input, reason: 'entry in inputs' },
      { ...good, page: duplicate, reason: 'exactly one PREFLIGHT:' },
      { ...good, page: good.page.replace('receipt sha256', 'receipt hash'), reason: 'exactly one PREFLIGHT:' },
      { ...good, page: good.page.replace(good.digest, '0'.repeat(64)), reason: 'sha256 does not match' },
      { ...swapped, reason: 'schema 1' },
      { ...fixed, reason: 'fixed bytes' },
    ],
  };
}

async function section1487(): Promise<void> {
  const w = await letterWorkspace('c223-hub-receipt');
  try {
    const hub = path.join(w.ws, 'collection', 'projects', 'first');
    const page = path.join(hub, 'kickoffs', 'c1.md');
    const rootBefore = fs.readFileSync(path.join(hub, '_project.md'), 'utf8');
    const audit = w.file('notes/audit-answer');
    fs.mkdirSync(path.dirname(audit), { recursive: true });
    fs.writeFileSync(audit, '# Fixture audit answer\n');
    const cases = receiptFixtureCases(w.root, receiptFixturePage('c1'), { kind: 'hub', hub: 'first' });
    const source = path.join(w.root, 'draft.md');
    const post = (id: string, text: string, receipt: string, extra: string[] = []) => {
      fs.writeFileSync(source, text, 'utf8');
      return w.cli(0, ['hub', 'edit', 'first', '--mode', 'new-page', '--page', 'kickoffs/' + id, '--content-path', source,
        ...(receipt ? ['--preflight-receipt', receipt] : []), ...extra, '--json']);
    };
    for (const { page: draft, file, reason } of cases.failures) {
      for (const extra of [['--preflight'], []]) {
        const ran = post('c1', draft, file, extra);
        check(ran.exit !== 0 && (ran.stderr + ran.stdout).includes(reason), '1487: Hub refusal for ' + reason + ' ' + extra + ': ' + ran.stderr);
        check(!fs.existsSync(page), '1487: refusal wrote no page for ' + reason);
        equal(fs.readFileSync(path.join(hub, '_project.md'), 'utf8'), rootBefore, '1487: refusal wrote no pointer for ' + reason);
      }
    }
    const { good } = cases;
    const plan = w.json(post('c1', good.page, good.file, ['--preflight']));
    check(typeof plan.plan_id === 'string' && !fs.existsSync(page), '1487: matching receipt yields a read-only preview');
    const wrote = w.json(post('c1', good.page, good.file, ['--plan-id', String(plan.plan_id)]));
    const { answerReaderTool, readerContext } = await import('../../src/reader.ts');
    const args: Record<string, string> = { slug: 'first', page: 'kickoffs/c1' };
    const answer = await answerReaderTool(readerContext(w.ws, path.join(w.ws, '.claude'), 'first'), 'read_open_project_page',
      { required: name => args[name]!, optional: name => args[name] });
    equal(answer.text, good.page, '1487: the reader returns the stamped bytes unchanged');
    equal(answer.sha256, wrote.written_sha256, '1487: the write journal binds the reader hash');
    equal(createHash('sha256').update(answer.text.replace(good.line, '')).digest('hex'), good.pageHash, '1487: reader bytes minus stamp match receipt');
    check(w.json(post('ordinary', kickoffText('ordinary'), '')).written === true, '1487: ordinary Hub posting requires no receipt');
    const withExample = kickoffText('example', '\x60\x60\x60text\nTRAIN: release-example\n\x60\x60\x60\n\n');
    check(w.json(post('example', withExample, '')).written === true, '1487: a code sample does not set the primary train item');
  } finally { await w.dispose(); }
}

async function section1488(): Promise<void> {
  await withReadingFixture(1488, async t => {
    const server = await t.server();
    try {
      const home = t.library('asker', 'Home Office', server.url);
      const far = t.library('clerk', 'Far Office', server.url);
      const resolved = t.json(t.cli(home, ['postbox', 'resolve', 'Far Office', '--json'], 'asker'));
      const library = String(resolved.library_id);
      const cases = receiptFixtureCases(t.root, receiptFixturePage('c1'), { kind: 'send', library, seat: 'clerk' });
      const source = path.join(home, 'collection', 'projects', 'work-asker', 'kickoffs');
      fs.mkdirSync(source, { recursive: true });
      const send = (id: string, body: string, receipt = '') => {
        fs.writeFileSync(path.join(source, id + '.md'), body, 'utf8');
        return t.cli(home, ['kickoff', 'send', 'kickoffs/' + id, '--library', 'Far Office', '--for', 'clerk',
          ...(receipt ? ['--preflight-receipt', receipt] : []), '--json'], 'asker');
      };
      const outbox = path.join(home, 'internal', 'postbox', 'outbox');
      const list = () => fs.existsSync(outbox) ? fs.readdirSync(outbox) : [];
      const before = [t.files(home), list()];
      for (const { page, file, reason } of cases.failures) {
        const ran = send('c1', page, file);
        check(ran.exit !== 0 && (ran.stderr + ran.stdout).includes(reason), '1488: send refusal for ' + reason + ': ' + ran.stderr);
        same([t.files(home), list()], before, '1488: refusal wrote no letter or outbox entry for ' + reason);
      }
      const { good } = cases;
      const sent = t.json(send('c1', good.page, good.file));
      equal((sent.postbox as Record<string, unknown> | undefined)?.state, 'sent', '1488: matching receipt sent one envelope');
      t.json(t.cli(far, ['letters', 'list', '--json'], 'clerk'));
      const name = t.files(far).find(file => fs.readFileSync(path.join(t.notes(far), file), 'utf8').includes('\ndelivery_id: ' + sent.delivery_id + '\n'));
      check(name !== undefined, '1488: the second Library filed the sent envelope');
      const received = t.json(t.cli(far, ['kickoff', 'receive', 'notes/' + name?.replace(/\.md$/, ''), '--json'], 'clerk'));
      equal(received.status, 'received', '1488: receive accepts the stamped envelope without a local receipt');
      const hub = path.join(far, 'collection', 'projects', 'work-clerk');
      equal(fs.readFileSync(path.join(hub, 'kickoffs', 'c1.md'), 'utf8'), good.page, '1488: receive keeps stamp and all payload bytes');
      equal(fs.readFileSync(path.join(hub, '_project.md'), 'utf8').match(/^- \[ \] Run c1:/gm)?.length, 1, '1488: receive writes one pointer');
      equal(t.json(send('ordinary', kickoffText('ordinary'))).status, 'sent-or-queued', '1488: ordinary send requires no receipt');
    } finally { server.stop(); }
  });
}

async function section1489(): Promise<void> {
  const { kickoffVerdict, templateBlock } = await import('../../src/kickoffcheck.ts');
  const raw = fs.readFileSync(path.join(PROGRAM_ROOT, 'docs', 'kickoff-template.md'), 'utf8');
  const block = templateBlock(raw);
  const deletionFields = /^```text\r?\n(   Deletes:[\s\S]*?)\r?\n```/m.exec(raw)?.[1];
  check(deletionFields !== undefined, '1489: the template includes the optional deletion fields');
  const base = '906d204d21961ea90e4426c77b0cdf1126ffdb17';
  const filled = block
    .replace(/^PREFLIGHT:.*\r?\n/m, '')
    .replace(/^# .*$/m, '# c1 kickoff: retire the example tool')
    .replaceAll('<SHA>', base)
    .replaceAll('<path or pattern>', 'docs/fixture.md`\n- `tools/example-retired.mts')
    .replaceAll('<path>', 'docs/fixture.md')
    .replace(/^   Files:.*$/m, line => line + '\n' + deletionFields)
    .replaceAll('example-retired.mts', 'retired-tool.mts')
    .replaceAll('example-history.md', 'fixture-history.md')
    .replace(/^CLOSE:[\s\S]*$/m, 'CLOSE:\n- File the handback.\n**Stop.**\n')
    .replace(/<[^<>]*>/g, 'fixture');
  const opts = { adrFiles: [], trackedDeletionMentions: {
    'tools/retired-tool.mts': [{ file: 'docs/fixture-history.md', line: 2 }, { file: 'docs/fixture.md', line: 3 }],
  } };
  same(kickoffVerdict(filled, opts).problems, [], '1489: the filled template passes with a real base, owned Files and settled deletions');
  same(kickoffVerdict(block, { adrFiles: [] }).warnings, [], '1489: the ordinary template makes no deletion declaration');
  check(filled.includes(base) && !filled.includes('<'), '1489: all placeholders were filled or removed');
  check(kickoffVerdict(filled.replace(/^.*History:.*\r?\n/m, ''), opts).problems.some(p => p.includes('docs/fixture-history.md:2')),
    '1489: the historical entry in the template settles its mention');
  const guide = fs.readFileSync(path.join(PROGRAM_ROOT, 'docs', 'dev-loop-orchestrator.md'), 'utf8');
  for (const label of ['Deletes:', 'History:', 'INPUT:', 'TOOLS:', 'PREFLIGHT:']) {
    equal(raw.split(label).length - 1, 1, '1489: template names ' + label + ' once');
    equal(guide.split(label).length - 1, 1, '1489: authoring guide names ' + label + ' once');
  }
}

// Observe the original journal before the command can trim it. Faults affect only this CLI child.
async function observeNoteChange(w: Awaited<ReturnType<typeof letterWorkspace>>, page: string,
  args: string[], fault: 'dirty' | 'rollback' | null = null) {
  const { pathToFileURL } = await import('node:url');
  const { bookManifestStorePath } = await import('../../src/manifeststore.ts');
  const slug = args[0] === 'reports' ? 'reports' : 'letters';
  const label = args.slice(0, 2).join(' ') + ' ' + (fault ?? 'commit');
  const wiki = path.join(w.ws, 'shelf', slug, 'wiki');
  const note = path.join(wiki, page + '.md'), map = path.join(wiki, '_index.md');
  const pointer = path.join(bookManifestStorePath(w.ws, slug), 'current.json');
  const directory = path.join(w.ws, 'internal', 'shelf-journals');
  const observation = path.join(w.root, 'original-' + args[1] + '-' + fault + '.json');
  const preload = path.join(w.root, 'observe.mjs');
  const conversation = 'c251-' + args[1] + '-' + fault;
  fs.appendFileSync(map, 'Large reader map\n'.repeat(4000));
  const before = [note, map].map(file => fs.readFileSync(file));
  fs.writeFileSync(preload, `
    import fs from 'node:fs';
    import path from 'node:path';
    import { syncBuiltinESMExports } from 'node:module';
    const { writeFileSync, renameSync } = fs;
    const { directory, observation, pointer, map, fault, conversation } =
      ${JSON.stringify({ directory, observation, pointer, map, fault, conversation })};
    process.env.CODEX_THREAD_ID = conversation;
    process.env.CLAUDE_CODE_SESSION_ID = '';
    fs.writeFileSync = (file, data, ...options) => {
      const result = writeFileSync(file, data, ...options);
      if (typeof file === 'string' && path.dirname(file) === directory && file.endsWith('.json'))
        writeFileSync(observation, JSON.stringify({ file, data, time: fs.statSync(file).mtimeMs }));
      return result;
    };
    let failed = false;
    fs.renameSync = (from, to) => {
      if (fault === 'dirty' && to === pointer) throw Error('fixture manifest failure');
      renameSync(from, to);
      if (fault === 'rollback' && to === map && !failed) {
        failed = true;
        throw Error('fixture failure after map replacement');
      }
    };
    syncBuiltinESMExports();
  `);
  const old = process.env['NODE_OPTIONS'];
  let result;
  try {
    process.env['NODE_OPTIONS'] = (old ?? '') + ' --import=' + pathToFileURL(preload).href;
    result = w.cli(0, [...args, '--json']);
  } finally {
    if (old === undefined) delete process.env['NODE_OPTIONS']; else process.env['NODE_OPTIONS'] = old;
  }
  if (!fs.existsSync(observation)) throw Error(label + ' missing journal: ' + result.stderr);
  const { file, data, time } = JSON.parse(fs.readFileSync(observation, 'utf8'));
  const original = JSON.parse(data);
  for (const [i, name] of [note, map].entries()) {
    const entry = original.entries.find((e: { path: string }) => e.path === name);
    check(entry?.sha256 === createHash('sha256').update(before[i]!).digest('hex') &&
      entry.content_base64 === before[i]!.toString('base64'), label + ' original bytes and hash for ' + name);
  }
  const journal = fs.readFileSync(file, 'utf8');
  if (fault) equal(journal === data, true, label + ' full journal unchanged');
  if (fault === 'rollback') {
    check(result.exit !== 0 && result.stderr.includes('fixture failure after map replacement'), label + result.stderr);
    check(fs.readFileSync(note).equals(before[0]!) && fs.readFileSync(map).equals(before[1]!), label + ' restored both files');
    return;
  }
  const receipt = w.json(result);
  const amended = args[1] === 'amend';
  const index = fs.readFileSync(map, 'utf8');
  check(fs.readFileSync(note, 'utf8').includes(amended ? 'update_count: 1' : 'review: done'), label + ' changed note');
  check(!index.includes('Large reader map') && (amended ? index.includes('(updated ') :
    index.split('## Reviewed')[1]?.includes(page) === true), label + ' regenerated map');
  if (fault === 'dirty') {
    check(String(receipt.manifest).includes('fixture manifest failure'), label + ' dirty manifest');
    return;
  }
  if (args[0] !== 'kickoff') check(/^generation \d+ committed$/.test(String(receipt.manifest)), label + ' committed');
  delete original.entries.find((e: { path: string }) => e.path === map).content_base64;
  original.trimmed_after_commit = 'reader-map';
  check(Buffer.byteLength(journal) < 20_000, label + ' journal under 20 KB, got ' + Buffer.byteLength(journal));
  check(JSON.stringify(JSON.parse(journal)) === JSON.stringify(original), label + ' only map bytes replaced by trim marker');
  check(Math.abs(fs.statSync(file).mtimeMs - time) < 0.001, label + ' modification time preserved');
  return { file, data, time, conversation, note, map };
}

async function section1496(): Promise<void> {
  const w = await letterWorkspace('committed-journals');
  try {
    const page = String(w.capture(1, ['--for', 'first', '--title', 'Direct close']).page);
    await observeNoteChange(w, page, ['letters', 'close', page, '--note', 'Finished']);
    makeDevHub(w.ws, 'first');
    const { letter } = await fileKickoffLetter(w, 'k1', kickoffText('k1'));
    await observeNoteChange(w, letter, ['kickoff', 'receive', letter]);
    equal(w.cli(0, ['desk', 'open', 'book', 'reports', '--location', 'shelf']).exit, 0, '1496: open Reports');
    const report = String(w.json(w.cli(0, ['capture', 'reports', '--local', '--title', 'Test', '--body', 'Fixture', '--json'])).page);
    const update = path.join(w.root, 'update.md');
    fs.writeFileSync(update, 'More evidence.');
    await observeNoteChange(w, report, ['reports', 'amend', report, '--content-path', update]);
    await observeNoteChange(w, report, ['reports', 'withdraw', report, '--note', 'Resolved']);
  } finally { await w.dispose(); }
}

async function section1497(): Promise<void> {
  const w = await letterWorkspace('close-recovery');
  try {
    const page = String(w.capture(1, ['--for', 'first', '--title', 'Recovery']).page);
    const close = ['letters', 'close', page, '--note', 'Finished'];
    await observeNoteChange(w, page, close, 'rollback');
    const { file, data, time, conversation, note, map } = (await observeNoteChange(w, page, close))!;
    const readers = () => {
      const undo = w.json(w.cli(0, ['undo', '--list', '--json']));
      const status = w.json(w.cli(0, ['checkpoint', 'status', '--conversation', conversation, '--json']));
      const doctor = JSON.parse(w.cli(0, ['doctor', '--json']).stdout).library_checks
        .filter((row: { check: string }) => row.check.startsWith('undo.'));
      equal(doctor.length, 2, '1497: both doctor undo checks ran');
      check(status.writes?.some((row: { page: string }) => row.page === page), '1497: close tracked in conversation ' + JSON.stringify(status));
      same(status.ledgerGaps, [], '1497: completed close leaves no ledger gap');
      return { undo, status, doctor };
    };
    const trimmed = readers();
    const { restoreBookJournal } = await import('../../src/journal.ts');
    const current = [note, map].map(name => fs.readFileSync(name, 'utf8'));
    let refusal = '';
    try { restoreBookJournal(file); } catch (error) { refusal = (error as Error).message; }
    equal(refusal, 'The capture journal was trimmed after commit and cannot be used for rollback.', '1497: rollback refused');
    check([note, map].every((name, i) => fs.readFileSync(name, 'utf8') === current[i]), '1497: refusal changed nothing');
    fs.writeFileSync(file, data);
    fs.utimesSync(file, time / 1000, time / 1000);
    same(readers(), trimmed, '1497: readers see identical results with the full close journal');
    const other = String(w.capture(1, ['--for', 'first', '--title', 'Dirty close']).page);
    await observeNoteChange(w, other, ['letters', 'close', other, '--note', 'Finished'], 'dirty');
    equal(w.cli(0, ['desk', 'open', 'book', 'reports', '--location', 'shelf']).exit, 0, '1497: open Reports');
    const report = String(w.json(w.cli(0, ['capture', 'reports', '--local', '--title', 'Dirty', '--body', 'Fixture', '--json'])).page);
    const update = path.join(w.root, 'update.md');
    fs.writeFileSync(update, 'More evidence.');
    await observeNoteChange(w, report, ['reports', 'amend', report, '--content-path', update], 'rollback');
    await observeNoteChange(w, report, ['reports', 'amend', report, '--content-path', update], 'dirty');
  } finally { await w.dispose(); }
}

async function section1490(): Promise<void> {
  const w = await letterWorkspace('capture-journal-size');
  try {
    const question = w.capture(0, ['--why', 'for-seat', '--for', 'second', '--title', 'Original question']);
    const questionFile = w.file(String(question.page));
    const questionBytes = fs.readFileSync(questionFile);
    const mapFile = w.file('_index');
    const mapBytes = Buffer.concat([fs.readFileSync(mapFile), Buffer.from('Large fixture reader map\n'.repeat(5000))]);
    fs.writeFileSync(mapFile, mapBytes);
    check(mapBytes.length > 100_000, '1490: pre-capture map exceeds 100 KB');
    const directory = path.join(w.ws, 'internal', 'shelf-journals');
    const hash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
    const snapshot = () => new Map(fs.readdirSync(directory).map(name => [name, hash(fs.readFileSync(path.join(directory, name)))]));
    const before = snapshot();
    const answer = w.capture(1, ['--answers', String(question.page), '--title', 'Answer']);
    equal(answer.status, 'captured', '1490: reply is captured');
    check(/^generation \d+ committed$/.test(String(answer.manifest)), '1490: receipt names the committed manifest');
    equal(answer.reader_map, 'shelf/letters/wiki/_index.md', '1490: receipt names the reader map');
    const after = snapshot();
    const added = [...after.keys()].filter(name => !before.has(name));
    equal(added.length, 1, '1490: exactly one new journal file');
    check([...before].every(([name, digest]) => after.get(name) === digest), '1490: all prior journals are byte-identical');
    const file = path.join(directory, added[0]!);
    const bytes = fs.readFileSync(file);
    check(bytes.length < 20_000, '1490: committed capture journal is under 20 KB, got ' + bytes.length + ' bytes');
    const journal = JSON.parse(bytes.toString('utf8'));
    equal(journal.trimmed_after_commit, 'reader-map', '1490: journal identifies its trim');
    equal(journal.schema, 2, '1490: journal schema is preserved');
    equal(journal.operation, 'Capture note ' + path.basename(w.file(String(answer.page))), '1490: journal records the capture');
    equal(journal.book_root, 'shelf/letters', '1490: journal records the Book');
    equal(journal.operation_digest, '', '1490: journal preserves the operation digest field');
    check(Number.isFinite(Date.parse(journal.recorded)), '1490: journal records the capture time');
    const map = journal.entries.find((entry: { path: string }) => entry.path === mapFile);
    check(map?.existed === true && map.sha256 === hash(mapBytes) && !Object.hasOwn(map, 'content_base64'),
      '1490: map entry retains its path, prior existence and hash and drops the preimage');
    const original = journal.entries.find((entry: { path: string }) => entry.path === questionFile);
    same(original, { path: questionFile, existed: true, sha256: hash(questionBytes),
      content_base64: questionBytes.toString('base64') }, '1490: the answered letter keeps its exact prior bytes');

    // Save the current files before attempting rollback: the first entry names the newly captured reply.
    const paths = [w.file(String(answer.page)), mapFile, questionFile];
    const currentFiles = paths.map(name => hash(fs.readFileSync(name)));
    const { restoreBookJournal } = await import('../../src/journal.ts');
    let refusal = '';
    try { restoreBookJournal(file); } catch (error) { refusal = (error as Error).message; }
    check(refusal.includes('trimmed after commit'), '1490: rollback refuses the trim marker');
    same(paths.map(name => fs.existsSync(name) && hash(fs.readFileSync(name))), currentFiles,
      '1490: rollback touched neither the new reply nor either existing file');
  } finally { await w.dispose(); }
}

/** A process-local observer can reach the real CLI write boundaries without changing production code. */
async function captureJournalFaultFixture(label: string) {
  const w = await letterWorkspace(label);
  const directory = path.join(w.ws, 'internal', 'shelf-journals');
  const map = path.join(w.ws, 'shelf', 'holding', 'wiki', '_index.md');
  const { pathToFileURL } = await import('node:url');
  const { bookManifestStorePath } = await import('../../src/manifeststore.ts');
  const pointer = path.join(bookManifestStorePath(w.ws, 'holding'), 'current.json');
  const preload = path.join(w.root, 'observe-capture.mjs');
  const observation = path.join(w.root, 'observation.json');
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(preload, [
    'import fs from "node:fs";',
    'import path from "node:path";',
    'import { syncBuiltinESMExports } from "node:module";',
    'const {writeFileSync, renameSync} = fs;',
    'const fault = process.env.C227_CAPTURE_FAULT;',
    'const [directory, map, pointer, observation] = ' + JSON.stringify([directory, map, pointer, observation]) + ';',
    'const journal = file => typeof file === "string" && path.dirname(file) === directory && file.endsWith(".json");',
    'const kill = () => process.kill(process.pid, "SIGKILL");',
    'fs.writeFileSync = (file, data, ...options) => {',
    '  const result = writeFileSync(file, data, ...options);',
    '  if (journal(file)) {',
    '    writeFileSync(observation, JSON.stringify({file, before: fs.readFileSync(file, "utf8"), mtime: fs.statSync(file).mtimeMs}));',
    '    if (fault === "before-mutation") kill();',
    '  }',
    '  return result;',
    '};',
    'let mapWriteFailed = false;',
    'fs.renameSync = (from, to) => {',
    '  if (to === map && fault === "rollback" && !mapWriteFailed) {',
    '    mapWriteFailed = true;',
    '    renameSync(from, to);',
    '    throw Error("fixture failure after replacing the map");',
    '  }',
    '  if (to === pointer && fault === "dirty") throw Error("fixture manifest commit failure");',
    '  if (journal(to)) {',
    '    const seen = JSON.parse(fs.readFileSync(observation, "utf8"));',
    '    writeFileSync(observation, JSON.stringify({...seen, staged: fs.readFileSync(from, "utf8")}));',
    '    if (fault === "before-rename") kill();',
    '    if (fault === "rename-error") throw Error("fixture trim rename failure");',
    '    renameSync(from, to);',
    '    if (fault === "after-rename") kill();',
    '  } else renameSync(from, to);',
    '};',
    'syncBuiltinESMExports();',
  ].join('\n'));
  const capture = (fault: string) => {
    const result = runCli(['capture', 'holding', '--title', 'Journal fixture note', '--body', 'Fixture only.',
      '--workspace', w.ws, '--json'], { cwd: w.root, env: {
        LIBRARY_WORKSPACES: path.join(w.root, 'reg'), LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '', CLAUDE_PID: '',
        CLAUDE_CODE_SESSION_ID: '', CODEX_THREAD_ID: label, C227_CAPTURE_FAULT: fault,
        NODE_OPTIONS: (process.env['NODE_OPTIONS'] ?? '') + ' --import=' + pathToFileURL(preload).href,
      } });
    if (!fs.existsSync(observation)) throw new Error('capture never wrote its journal: ' + result.stderr);
    const seen = JSON.parse(fs.readFileSync(observation, 'utf8')) as {
      file: string; before: string; mtime: number; staged?: string;
    };
    return { result, ...seen, after: fs.readFileSync(seen.file, 'utf8') };
  };
  return { ...w, capture, conversation: label, directory, map };
}

async function section1491(): Promise<void> {
  for (const fault of ['before-mutation', 'rollback', 'dirty']) {
    const f = await captureJournalFaultFixture('capture-journal-' + fault);
    try {
      const originalMap = Buffer.from('\uFEFF# Holding Shelf\r\n\r\nOriginal map bytes.\r\n');
      fs.writeFileSync(f.map, originalMap);
      const notesDirectory = path.join(path.dirname(f.map), 'notes');
      const notes = fs.readdirSync(notesDirectory);
      const { result, file, before, after, staged } = f.capture(fault);
      equal(after, before, '1491: full journal remains byte-identical for ' + fault);
      equal(staged, undefined, '1491: trim was never reached for ' + fault);
      const entry = JSON.parse(after).entries.find((item: { path: string }) => item.path === f.map);
      equal(entry?.content_base64, originalMap.toString('base64'), '1491: full journal keeps map bytes for ' + fault);
      if (fault === 'dirty') {
        const receipt = f.json(result);
        equal(receipt.status, 'captured', '1491: dirty capture still reports captured');
        check(String(receipt.manifest).includes('fixture manifest commit failure'), '1491: manifest reports the injected fault');
        continue;
      }
      check(result.exit !== 0, '1491: capture did not succeed for ' + fault);
      equal(fs.readFileSync(f.map).toString('base64'), originalMap.toString('base64'), '1491: original BOM and CRLF survived ' + fault);
      same(fs.readdirSync(notesDirectory), notes, '1491: no new note survives ' + fault);
      if (fault === 'rollback') {
        check(result.stderr.includes('fixture failure after replacing the map') && result.stderr.includes('Rollback: complete and verified'),
          '1491: fault reached the map write and rollback verified its restore: ' + result.stderr);
        continue;
      }
      const id = path.basename(file, '.json');
      const undo = f.cli(0, ['undo', id]);
      const operation = JSON.parse(before).operation;
      equal(undo.stderr.trim(), operation + ' writes no undo journal yet: internal/shelf-journals/' + id +
        '.json records nothing undo can reverse. Nothing was changed.', '1491: old-style full journal keeps the exact undo refusal');
      const ledger = await import('../../src/checkpoint.ts');
      const gap = ledger.readWriteLedger(f.ws, f.conversation).entries.at(-1);
      equal(gap?.state, 'uncertain', '1491: interrupted capture has no completion receipt');
      check(ledger.checkpointLedger(ledger.emptyCheckpoint(f.conversation), f.ws).ledgerGaps?.some(
        line => line.startsWith('ledger entry ' + gap?.entry + ': uncertain (capture).')) === true,
      '1491: closeout names the gap even with the full journal present');
    } finally { await f.dispose(); }
  }
}

async function section1492(): Promise<void> {
  for (const fault of ['success', 'before-rename', 'after-rename', 'rename-error']) {
    const f = await captureJournalFaultFixture('capture-trim-' + fault);
    try {
      const { result, file, before, after, mtime, staged } = f.capture(fault);
      check(staged !== undefined, '1492: reached trim rename for ' + fault);
      const full = JSON.parse(before);
      const preimage = full.entries.find((entry: { path: string }) => entry.path === f.map);
      check(typeof preimage?.content_base64 === 'string', '1492: the original journal carries the map bytes for ' + fault);
      if (preimage) delete preimage.content_base64;
      full.trimmed_after_commit = 'reader-map';
      same(JSON.parse(staged ?? '{}'), full, '1492: staging changes only the map preimage and marker for ' + fault);
      if (fault === 'success' || fault === 'after-rename') {
        equal(after, staged, '1492: rename left the complete trimmed journal for ' + fault);
        check(Math.abs(fs.statSync(file).mtimeMs - mtime) < 0.001,
          '1492: trimmed journal retains its modification time within filesystem timestamp precision for ' + fault);
      } else equal(after, before, '1492: full journal survives the interrupted or failed rename for ' + fault);
      if (fault === 'success' || fault === 'rename-error') {
        equal(f.json(result).status, 'captured', '1492: capture reports success for ' + fault);
        same(fs.readdirSync(f.directory), [path.basename(file)], '1492: no staging file remains after ' + fault);
        const ledger = await import('../../src/checkpoint.ts');
        same(ledger.checkpointLedger(ledger.emptyCheckpoint(f.conversation), f.ws).ledgerGaps, [],
          '1492: completed capture has no closeout ledger gap for ' + fault);
      } else check(result.exit !== 0, '1492: process was killed at the rename boundary for ' + fault);
    } finally { await f.dispose(); }
  }
}

async function section1493(): Promise<void> {
  const { needsSecondRead } = await import('../../src/kickoffcheck.ts');
  // Keep fixture spellings out of filename-based reader discovery.
  const releasePrepareName = ['release-prepare', 'ts'].join('.');
  const releasePrepare = 'tools/' + releasePrepareName;
  for (const file of ['kernel/src/locks.ts', releasePrepare]) {
    const windows = file.replaceAll('/', '\\');
    for (const spelling of [file, './' + file, 'app/' + file, 'D:/dev/projects/deskpost/app/' + file,
      'D:\\dev\\projects\\deskpost\\codex-dev\\' + windows]) {
      check(needsSecondRead(spelling), '1493: sensitive path in accepted spelling ' + spelling);
    }
  }
  check(needsSecondRead('locks.ts'), '1493: existing kernel basename is accepted');

  for (const file of [
    releasePrepare, ['tools/build-release', 'ts'].join('.'), ['tools/test-built-release', 'ts'].join('.'),
    ['tools/release-readme-check', 'ts'].join('.'), ['tools/release-tag-check', 'ts'].join('.'),
    ['tools/mirror-fixture/fixture', 'sh'].join('.'),
    ['tools/lander', 'mts'].join('.'), ['tools/land', 'mts'].join('.'),
    'tools/lander/Docker' + 'file', ['tools/push-guard', 'mts'].join('.'),
    '.forgejo/workflows/ci.yml', ['tools/staged-secrets', 'mts'].join('.'),
    'AGENTS.md', 'CLAUDE.md', 'templates/workspace-instructions.md', '.claude/skills/library-help/SKILL.md',
    '.claude/skills/library-help/references/messages-between-seats.md', 'templates/seats/builder.json',
    'kernel/src/seattemplates.ts', 'docs/dev-loop-orchestrator.md', 'docs/dev-session-loop.md',
    'docs/kickoff-template.md', 'docs/releasing.md', '.codex/config.template.toml', '.codex/hooks.template.json',
    '.codex/workspace-config.template.toml',
  ]) check(needsSecondRead(file), '1493: second-reader floor includes ' + file);

  for (const file of ['README.md', 'kernel/src/hubstatus.ts', 'docs/roadmap.md', releasePrepareName,
    'D:/scratch/' + releasePrepare, releasePrepare + '.bak', 'tools/' + '*.ts']) {
    check(!needsSecondRead(file), '1493: no sensitive path match for ' + file);
  }
}

async function section1494(): Promise<void> {
  const { secondReadProblems } = await import('../../src/kickoffcheck.ts');
  const lander = ['tools/lander', 'mts'].join('.');
  const owns = (paths: string[], secondRead = '') =>
    'WHY NOW:\n' + secondRead + '\n\nOWNS PATHS:\n' + paths.map(file => '- `' + file + '`').join('\n');
  const refusal = (file: string) =>
    'OWNS names sensitive path ' + file + ': needs a WHY NOW - **Second read:** line naming library-auditor (Decision 2026-10-27)';
  for (const file of ['.forgejo/workflows/ci.yml', lander, 'CLAUDE.md']) {
    same(secondReadProblems(owns([file])), [refusal(file)], '1494: refusal names ' + file);
    same(secondReadProblems(owns([file], '- **Second read:** library-auditor reads the head.')), [],
      '1494: second read satisfies the check for ' + file);
  }
  same(secondReadProblems(owns(['kernel/src/hubstatus.ts'])), [], '1494: ordinary path passes without a second read');
  same(secondReadProblems(owns([lander, 'locks.ts'])), [refusal(lander)],
    '1494: first new match wins over a later legacy match');
  same(secondReadProblems(owns(['locks.ts', lander])), [refusal('kernel/src/locks.ts')],
    '1494: first legacy match wins over a later new match');
}

async function section1495(): Promise<void> {
  const { kickoffParts } = await import('../../src/kickoffcheck.ts');
  const lines = [
    '# A Kickoff',
    'TRAIN: shell-guard-quoted-note',
    'WHY NOW:',
    'OWNS: kernel/src/guards.ts: one change only.  ',
    'OWNS PATHS:',
    '- `kernel/src/guards.ts`',
    'STAY OUT OF (outside this run): everything else',
    'WHERE THINGS STAND (after the previous',
    '  run: both checks passed):  x  ',
    'ROWS:',
    '```text',
    'NOT CHARTERED: a fenced lookalike',
    '```',
    'CHARTER:',
    'CLOSE:',
    '**Stop.**',
    '',
  ];
  const expected = [
    { name: 'TRAIN', line: 1, endLine: 2, inlineText: 'shell-guard-quoted-note' },
    { name: 'WHY NOW', line: 2, endLine: 3, inlineText: '' },
    { name: 'OWNS', line: 3, endLine: 4, inlineText: 'kernel/src/guards.ts: one change only.' },
    { name: 'OWNS PATHS', line: 4, endLine: 6, inlineText: '' },
    { name: 'STAY OUT OF', line: 6, endLine: 7, inlineText: 'everything else' },
    { name: 'WHERE THINGS STAND', line: 7, endLine: 9, inlineText: 'x' },
    { name: 'ROWS', line: 9, endLine: 13, inlineText: '' },
    { name: 'CHARTER', line: 13, endLine: 14, inlineText: '' },
    { name: 'CLOSE', line: 14, endLine: 17, inlineText: '' },
  ];
  same(kickoffParts(lines.join('\n')), expected, '1495: every part has its extent and inline text in page order');
  same(kickoffParts(lines.join('\r\n')), expected, '1495: CRLF has the same extents, including the trailing empty line');
}

export async function runLane(h: Harness): Promise<void> {
  ({ selected, prerequisite, check, equal, same, failures, runCli, runCliAsync, HERE, PROGRAM_ROOT, KERNEL_COMMAND, isCompiled } = h);
if (selected(1400)) await section1400();
if (selected(1401)) await section1401();
if (selected(1402)) await section1402();
if (selected(1403)) await section1403();
if (selected(1404)) await section1404();
if (selected(1405)) await section1405();
if (selected(1406)) await section1406();
if (selected(1407)) await section1407();
if (selected(1408)) await section1408();
if (selected(1409)) await section1409();
if (selected(1410)) await section1410();
if (selected(1411)) await section1411();
if (selected(1412)) await section1412();
if (selected(1413)) await section1413();
if (selected(1414)) await section1414();
if (selected(1415)) await section1415();
if (selected(1416)) await section1416();
if (selected(1417)) await section1417();
if (selected(1418)) await section1418();
if (selected(1419)) await section1419();
if (selected(1420)) await section1420();
if (selected(1421)) await section1421();
if (selected(1422)) await section1422();
if (selected(1423)) await section1423();
if (selected(1424)) await section1424();
if (selected(1425)) await section1425();
if (selected(1426)) await section1426();
if (selected(1427)) await section1427();
if (selected(1428)) await section1428();
if (selected(1429)) await section1429();
if (selected(1430)) await section1430();
if (selected(1431)) await section1431();
if (selected(1432)) await section1432();
if (selected(1433)) await section1433();
if (selected(1434)) await section1434();
if (selected(1435)) await section1435();
if (selected(1436)) await section1436();
if (selected(1437)) await section1437();
if (selected(1438)) await section1438();
if (selected(1439)) await section1439();
if (selected(1440)) await section1440();
if (selected(1441)) await section1441();
if (selected(1442)) await section1442();
if (selected(1443)) await section1443();
if (selected(1444)) await section1444();
if (selected(1445)) await section1445();
if (selected(1446)) await section1446();
if (selected(1447)) await section1447();
if (selected(1448)) await section1448();
if (selected(1449)) await section1449();
if (selected(1450)) await section1450();
if (selected(1451)) await section1451();
if (selected(1452)) await section1452();
if (selected(1453)) await section1453();
if (selected(1454)) await section1454();
if (selected(1455)) await section1455();
if (selected(1456)) await section1456();
if (selected(1457)) await section1457();
if (selected(1458)) await section1458();
if (selected(1459)) await section1459();
if (selected(1460)) await section1460();
if (selected(1461)) await section1461();
if (selected(1462)) await section1462();
if (selected(1463)) await section1463();
if (selected(1464)) await section1464();
if (selected(1465)) await section1465();
if (selected(1466)) await section1466();
if (selected(1467)) await section1467();
if (selected(1468)) await section1468();
if (selected(1469)) await section1469();
if (selected(1470)) await section1470();
if (selected(1471)) await section1471();
if (selected(1472)) await section1472();
if (selected(1473)) await section1473();
if (selected(1474)) await section1474();
if (selected(1475)) await section1475();
if (selected(1476)) await section1476();
if (selected(1477)) await section1477();
if (selected(1478)) await section1478();
if (selected(1479)) await section1479();
if (selected(1480)) await section1480();
if (selected(1481)) await section1481();
if (selected(1482)) await section1482();
if (selected(1483)) await section1483();
if (selected(1484)) await section1484();
if (selected(1485)) await section1485();
if (selected(1486)) await section1486();
if (selected(1487)) await section1487();
if (selected(1488)) await section1488();
if (selected(1489)) await section1489();
if (selected(1490)) await section1490();
if (selected(1491) && prerequisite(1491, () => !isCompiled() && KERNEL_COMMAND.length === 0, 'capture write fault observer needs the source CLI')) await section1491();
if (selected(1492) && prerequisite(1492, () => !isCompiled() && KERNEL_COMMAND.length === 0, 'capture rename observer needs the source CLI')) await section1492();
if (selected(1493)) await section1493();
if (selected(1494)) await section1494();
if (selected(1495)) await section1495();
if (selected(1496) && prerequisite(1496, () => !isCompiled() && KERNEL_COMMAND.length === 0, 'journal observer needs the source CLI')) await section1496();
if (selected(1497) && prerequisite(1497, () => !isCompiled() && KERNEL_COMMAND.length === 0, 'journal observer needs the source CLI')) await section1497();
if (selected(1498)) await section1498();
if (selected(1499)) await section1499();
if (selected(1500)) await section1500();
if (selected(1501)) await section1501();
if (selected(1502)) await section1502();
if (selected(1503)) await section1503();
if (selected(1504)) await section1504();
if (selected(1505)) await section1505();
if (selected(1506)) await section1506();
if (selected(1507)) await section1507();
if (selected(1508)) await section1508();
if (selected(1509)) await section1509();
if (selected(1510)) await section1510();
if (selected(1511)) await section1511();
if (selected(1512)) await section1512();
if (selected(1513)) await section1513();
if (selected(1514)) await section1514();
if (selected(1515)) await section1515();
if (selected(1516)) await section1516();
if (selected(1517)) await section1517();
if (selected(1518)) await section1518();
if (selected(1519)) await section1519();
if (selected(1520)) await section1520();
if (selected(1521)) await section1521();
if (selected(1522)) await section1522();
if (selected(1523)) await section1523();
if (selected(1524)) await section1524();
if (selected(1525)) await section1525();
if (selected(1526)) await section1526();
if (selected(1527)) await section1527();
if (selected(1528)) await section1528();
if (selected(1529)) await section1529();
if (selected(1530)) await section1530();
if (selected(1531)) await section1531();
if (selected(1532)) await section1532();
if (selected(1533)) await section1533();
if (selected(1534)) await section1534();
if (selected(1535)) await section1535();
if (selected(1536)) await section1536();
if (selected(1537)) await section1537();
if (selected(1538)) await section1538();
if (selected(1539)) await section1539();
if (selected(1540)) await section1540();
if (selected(1541)) await section1541();
if (selected(1542)) await section1542();
if (selected(1543)) await section1543();
if (selected(1544)) await section1544();
if (selected(1545)) await section1545();
if (selected(1546)) await section1546();
if (selected(1547)) await section1547();
if (selected(1548)) await section1548();
if (selected(1549)) await section1549();
if (selected(1569)) await section1569();
if (selected(1570) && prerequisite(1570, () => !isCompiled(), 'requires the source launcher stand-in')) await section1570();
if (selected(1571) && prerequisite(1571, () => !isCompiled(), 'requires source fixtures')) await section1571();
if (selected(1572) && prerequisite(1572, () => !isCompiled(), 'requires source fixtures')) await section1572();
if (selected(1575) && prerequisite(1575, () => !isCompiled(), 'requires source fixtures')) await section1575();
if (selected(1576) && prerequisite(1576, () => !isCompiled(), 'requires source fixtures')) await section1576();
if (selected(1577) && prerequisite(1577, () => !isCompiled(), 'requires source fixtures')) await section1577();
if (selected(1574) && prerequisite(1574, () => !isCompiled(), 'requires source fixtures')) await section1574();
if (selected(1573) && prerequisite(1573, () => !isCompiled(), 'requires source fixtures')) await section1573();
if (selected(1550)) await section1550();
if (selected(1551)) await section1551();
if (selected(1552)) await section1552();
if (selected(1553)) await section1553();
if (selected(1554)) await section1554();
if (selected(1555)) await section1555();
if (selected(1556)) await section1556();
if (selected(1557)) await section1557();
if (selected(1558)) await section1558();
if (selected(1559)) await section1559();
if (selected(1560)) await section1560();
if (selected(1561)) await section1561();
if (selected(1562)) await section1562();
if (selected(1563)) await section1563();
if (selected(1595)) await section1595();
if (selected(1596)) await section1596();
if (selected(1597)) await section1597();
if (selected(1599)) await section1599();
if (selected(1598)) await section1598();
if (selected(1564)) await section1564();
if (selected(1565)) await section1565();
if (selected(1566)) await section1566();
if (selected(1567)) await section1567();
if (selected(1568)) await section1568();
if (selected(1590)) await section1590();
if (selected(1591)) await section1591();
if (selected(1592)) await section1592();
if (selected(1593)) await section1593();
if (selected(1594)) await section1594();
if (selected(1578)) await section1578();
if (selected(1580)) await section1580();
if (selected(1581)) await section1581();
if (selected(1582)) await section1582();
if (selected(1583)) await section1583();
if (selected(1584)) await section1584();
if (selected(1585)) await section1585();
if (selected(1586)) await section1586();
if (selected(1587)) await section1587();
if (selected(1588)) await section1588();
if (selected(1589)) await section1589();
if (selected(1579)) await section1579();
}
