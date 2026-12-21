/**
 * THE NOTEBOOK-AND-INSTALL LANE'S SELF-TEST SECTIONS (PLAN-lane-test-files.md; kickoffs/s210 row 1). This lane's new sections go here,
 * numbered in its range in docs/areas.json `section_ranges` (1600 to 1799), and claim their kernel/src files in
 * `notebook-and-install.covers.json` beside this file. kernel/test/selftest.ts awaits `runLane` after its last own section, so all of
 * its initialization has run; the names below are its helpers (./harness.ts says what each is).
 *
 * THE FORMAT IS THE PARSERS' OWN, AT COLUMN ZERO (tools/section-select.mts `sectionRanges`, kernel/test/run-parallel.ts
 * `sectionNumbers` and `knownDeclaredSkips`, tools/ci-manifest.mts): each section is a top-level `async function
 * sectionN(): Promise<void> {` whose closing `}` is at column zero, and `runLane` holds one dispatch line per section at
 * column zero, `if (selected(N)) await sectionN();` or `if (selected(N) && prerequisite(N, () => <condition>, '<reason>'))
 * await sectionN();` on one line, in number order. No formatter runs on this file.
 */
import type { Harness } from './harness.ts';
import type { SetupAnswers } from '../../src/setup.ts';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { spawnSync } from 'node:child_process';

let selected: Harness['selected'], prerequisite: Harness['prerequisite'], check: Harness['check'], equal: Harness['equal'], same: Harness['same'];
let failures: Harness['failures'], runCli: Harness['runCli'], runCliAsync: Harness['runCliAsync'];
let HERE: Harness['HERE'], PROGRAM_ROOT: Harness['PROGRAM_ROOT'], KERNEL_COMMAND: Harness['KERNEL_COMMAND'], isCompiled: Harness['isCompiled'];

function refusalFixture(label: string) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), label)));
  const env = { HOME: root, USERPROFILE: root, APPDATA: root, LOCALAPPDATA: root, TEMP: root, TMP: root, TMPDIR: root,
    LIBRARY_WORKSPACE: '', LIBRARY_WORKSPACES: path.join(root, 'registry'), LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '',
    AI_LIBRARY_MCP_URL: '', AI_LIBRARY_PROJECT_ID: '', LIBRARY_SHARED_COLLECTION_ROOT: '' };
  const run = (args: string[]) => runCli(args, { cwd: root, env });
  return { root, env, run, dispose: () => fs.rmSync(root, { recursive: true, force: true }) };
}

function refusalObject(ran: { stdout: string; stderr: string }, verb: string, action: string | null, label: string) {
  let value: unknown;
  try { value = JSON.parse(ran.stdout); } catch { check(false, label + ': exactly one JSON object'); return; }
  same(value, { status: 'refused', refusal: ran.stderr.trimEnd(), verb, action }, label + ': refusal object');
}

async function section1600(): Promise<void> {
  const w = refusalFixture('c160-1600-');
  try {
    for (const args of [['hub', 'edit', 'projects/x', '--mode', 'check-item', '--section', 'Now', '--match-text', 'a', '--preflight'],
      ['capture', 'reports'], ['book', 'nosuch'], ['desk'], ['hub', 'edit', '--nosuch']]) {
      const plain = w.run(args), json = w.run([...args, '--json']);
      equal(json.exit, 1, '1600: exit ' + args.join(' '));
      equal(json.stderr, plain.stderr, '1600: unchanged standard error');
      if (args[0] === 'hub' && args[2] === 'projects/x') {
        try {
          const value = JSON.parse(json.stdout);
          equal(value.status, 'refused', '1600: hub workspace status');
          equal(value.verb, 'hub edit', '1600: hub workspace verb');
          equal(value.message, json.stderr.trimEnd(), '1600: hub workspace message');
        } catch { check(false, '1600: hub workspace exactly one object'); }
      } else refusalObject(json, args[0]!, args[0] === 'hub' ? 'edit' : null, '1600: ' + args.join(' '));
    }
    for (const args of [['nosuch', '--json'], ['desk'], ['seat', 'start', 'nosuch', '--', '--json']]) {
      const ran = w.run(args);
      equal(ran.exit, 1, '1600: plain refusal exit'); equal(ran.stdout, '', '1600: no JSON requested by this command');
    }
    const workspace = path.join(w.root, 'ws');
    equal(w.run(['init', workspace, '--registry-root', w.env.LIBRARY_WORKSPACES]).exit, 0, '1600: init fixture');
    const own = w.run(['hub', 'edit', 'nosuch', '--mode', 'check-item', '--section', 'Now', '--match-text', 'a', '--workspace', workspace, '--json']);
    equal(own.exit, 1, '1600: hub own refusal');
    try { const value = JSON.parse(own.stdout); equal(value.verb, 'hub edit', '1600: preserves hub own object'); }
    catch { check(false, '1600: hub prints exactly one object'); }
    const { runClosing } = await import('../../src/install.ts');
    const child = path.join(w.root, 'refuse.mjs');
    fs.writeFileSync(child, "process.stdout.write(JSON.stringify({status:'refused',refusal:'fixture refusal'})+'\\n'); process.stderr.write('fixture refusal\\n'); process.exitCode=1;\n");
    const said: string[] = [];
    const closing = runClosing({ args: { json: false } as Parameters<typeof runClosing>[0]['args'], say: text => said.push(text) }, process.execPath, [child]);
    equal(closing.report, null, '1600: refusal is no report'); equal(closing.detail, 'fixture refusal', '1600: closing detail');
    check(said.includes('fixture refusal'), '1600: closing says standard error');
  } finally { w.dispose(); }
}

async function section1601(): Promise<void> {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'c160-1601-')));
  const env = { HOME: root, USERPROFILE: root, APPDATA: root, LOCALAPPDATA: root, TEMP: root, TMP: root, TMPDIR: root,
    LIBRARY_WORKSPACE: '', LIBRARY_WORKSPACES: path.join(root, 'registry'), LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '',
    AI_LIBRARY_MCP_URL: '', AI_LIBRARY_PROJECT_ID: '', LIBRARY_SHARED_COLLECTION_ROOT: '' };
  try {
    for (const action of ['edit', 'tidy']) for (const json of [false, true]) {
      const ran = runCli(['hub', action, 'projects/x', ...(action === 'edit' ? ['--mode', 'check-item', '--section', 'Now', '--match-text', 'a'] : []),
        '--preflight', ...(json ? ['--json'] : [])], { cwd: root, env });
      equal(ran.exit, 1, `1601: ${action} ${json}: exit`);
      check(ran.stderr.includes('no Library workspace was selected'), '1601: workspace refusal');
      try {
        const value = JSON.parse(ran.stdout);
        equal(value.status, 'refused', '1601: status'); equal(value.verb, 'hub ' + action, '1601: verb');
        equal(value.message, ran.stderr.trimEnd(), '1601: same message as standard error');
      } catch { check(false, `1601: ${action} ${json}: exactly one object`); }
    }
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

async function section1602(): Promise<void> {
  const w = refusalFixture('c160-1602-');
  try {
    for (const args of [['kickoff', 'check', 'a.md', 'b.md'], ['kickoff', 'check', 'a.md', '--nosuch']]) {
      const plain = w.run(args), json = w.run([...args, '--json']);
      equal(plain.exit, 2, '1602: usage exits 2: ' + args.join(' '));
      equal(json.exit, 2, '1602: JSON usage exits 2');
      check(plain.stderr.includes(args.includes('--nosuch') ? 'has no --nosuch.' : 'was given 1 more: b.md.'), '1602: original refusal words');
      equal(json.stderr, plain.stderr, '1602: JSON keeps standard error');
      refusalObject(json, 'kickoff', 'check', '1602: usage refusal');
    }
    const send = w.run(['kickoff', 'send', '--nosuch', '--json']);
    equal(send.exit, 1, '1602: other action still exits 1');
    refusalObject(send, 'kickoff', 'send', '1602: send refusal');
  } finally { w.dispose(); }
}


async function section1603(): Promise<void> {
  const { enterSeatClaim, exitSeatClaim } = await import('../../src/seatclaim.ts');
  const w = refusalFixture('c160-1603-');
  const workspace = path.join(w.root, 'ws');
  let claim: ReturnType<typeof enterSeatClaim> | null = null;
  try {
    equal(w.run(['init', workspace, '--registry-root', w.env.LIBRARY_WORKSPACES]).exit, 0, '1603: init');
    equal(w.run(['hub', 'new', 'alpha', '--title', 'Alpha', '--workspace', workspace]).exit, 0, '1603: Hub');
    equal(w.run(['seat', 'start', 'first', '--project', 'alpha', '--command', 'codex', '--no-launch', '--workspace', workspace]).exit, 0, '1603: seat');
    claim = enterSeatClaim(path.join(workspace, '.claude'), 'first');
    const env = { ...w.env, LIBRARY_SEAT: 'first', LIBRARY_SEAT_CLAIM: claim.token, CLAUDE_PID: String(process.pid), DESKPOST_LAUNCHER_PID: '' };
    const cli = (args: string[], input?: string) => runCli(['checkpoint', ...args, '--conversation', 'c160-fixture', '--workspace', workspace],
      { cwd: w.root, env, ...(input === undefined ? {} : { input }) });
    for (const kind of ['closeout', 'save']) {
      const none = cli(['check', kind, '--json']);
      equal(none.stderr.trimEnd(), 'No pending request of that kind.', '1603: no request unchanged');
      check(none.exit !== 0, '1603: no request refuses');
      refusalObject(none, 'checkpoint', 'check', '1603: no request object');
      equal(cli(['request', kind]).exit, 0, '1603: request ' + kind);
      const answer = '```' + kind + '\n' + (kind === 'closeout' ? 'reports: none: fixture only\n' : '') + 'hub alpha: nothing new: fixture only\n```';
      const checked = cli(['check', kind], answer);
      equal(checked.exit, 0, '1603: first check ' + kind + ': ' + checked.stderr);
      const status = JSON.parse(checked.stdout)[kind === 'closeout' ? 'closeout' : 'saveState'];
      for (const json of [false, true]) {
        const again = cli(['check', kind, ...(json ? ['--json'] : [])], answer);
        check(again.exit !== 0, '1603: second check refuses');
        check(again.stderr.includes('already checked') && again.stderr.includes(status), '1603: checked state named');
        check(again.stderr.includes('deskpost checkpoint request ' + kind) && again.stderr.includes('once'), '1603: one check and new request remedy');
        if (json) refusalObject(again, 'checkpoint', 'check', '1603: second check object');
      }
    }
  } finally { exitSeatClaim(claim); w.dispose(); }
}


async function section1604(): Promise<void> {
  const { planView } = await import('../../src/setup.ts');
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'c160-1604-')));
  const registry = path.join(root, 'registry');
  try {
    const answers: import('../../src/setup.ts').SetupAnswers = { schema: 1, version: '9.9.9', install_root: path.join(root, 'program'),
      install_state: 'repair', from_version: '9.9.9', library: null, library_state: 'none', repair: false, make_default: false,
      overlap_accepted: false, assistant: null, path_change: false };
    const refresh: import('../../src/setup.ts').SetupPlan = { schema: 1, operation: 'Plan a Deskpost setup', answers, library: null, register: null,
      refresh: [{ workspace: path.join(root, 'served'), decision: 'refresh', reason: null, plan: null }] };
    const repair: import('../../src/setup.ts').SetupPlan = { ...refresh, refresh: [],
      answers: { ...answers, library: path.join(root, 'ws'), library_state: 'existing', repair: true } };
    for (const plan of [refresh, repair, { ...repair, answers: { ...repair.answers, unguarded: true } }]) {
      const dry = planView(plan, registry, true).rows.map(row => row.note).join('\n');
      check(!dry.includes('will be') && !/(?<!would be )repaired \(/.test(dry), '1604: dry-run plan never promises a write: ' + dry);
      check(dry.includes('would'), '1604: dry-run plan says would');
    }
    check(planView(refresh, registry, true).rows.some(row => row.note.includes('would be brought up to date')), '1604: refresh dry-run');
    check(planView(repair, registry, true).rows.some(row => row.note === 'existing Library, would be repaired (its managed files brought up to date)'), '1604: repair dry-run');
    const unguarded = { ...repair, answers: { ...repair.answers, unguarded: true } };
    check(planView(unguarded, registry, true).rows.some(row => row.note.includes('would be registered again')), '1604: guard dry-run');
    check(planView(refresh, registry).rows.some(row => row.note.includes('will be brought up to date')), '1604: real refresh unchanged');
    check(planView(repair, registry).rows.some(row => row.note === 'existing Library, repaired (its managed files brought up to date)'), '1604: real repair unchanged');
    check(planView(unguarded, registry).rows.some(row => row.note.includes('they are registered again')), '1604: real guard repair unchanged');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

async function section1605(): Promise<void> {
  const { VERBS } = await import('../../src/verbs.ts');
  const w = refusalFixture('c160-1605-');
  const started = Date.now();
  try {
    const cases = Object.entries(VERBS).filter(([, declaration]) => declaration.ported)
      .flatMap(([verb, declaration]) => Object.keys(declaration.arguments).map(action => ({ verb, action,
        exit: declaration.usageExitCode?.[action] ?? 1 })));
    check(cases.length >= 155, '1605: at least the 155 ported verb/action pairs at 2659382f');
    check(cases.some(entry => entry.verb === 'kickoff' && entry.action === 'check'), '1605: includes kickoff check');
    check(cases.some(entry => entry.verb === 'hub' && entry.action === 'edit'), '1605: includes hub edit');
    for (let index = 0; index < cases.length; index += 8) {
      await Promise.all(cases.slice(index, index + 8).map(async entry => {
        const args = [entry.verb, ...(entry.action ? [entry.action] : []), '--c160-no-such-flag', '--json'];
        const ran = await runCliAsync(args, { cwd: w.root, env: w.env });
        equal(ran.exit, entry.exit, '1605: ' + args.join(' ') + ' exit');
        refusalObject(ran, entry.verb, entry.action || null, '1605: ' + entry.verb + ' ' + entry.action);
      }));
    }
    console.log('1605: ' + cases.length + ' verb/action pairs, ' + (Date.now() - started) + ' milliseconds');
    // Run 130 took 40.6 seconds with six CI workers; the Windows focused run took 17.213 seconds.
    check(Date.now() - started < 90_000, '1605: every verb check stays under 90 seconds');
  } finally { w.dispose(); }
}


async function section1606(): Promise<void> {
  const { notebookLinks } = await import('../../src/notebooklinks.ts');
  const w = refusalFixture('c160-1606-');
  try {
    const folder = path.join(w.root, 'collection', 'projects', 'alpha');
    fs.mkdirSync(folder, { recursive: true });
    const slash = w.root.replace(/\\/g, '/');
    fs.writeFileSync(path.join(folder, '_project.md'), '# Links\nlib/notebook/t/n.md\nlib\\notebook\\t\\n.md\n' +
      slash + '/notebook/t/n.md\nnotebook/t/n.md\n' + slash.toUpperCase().replace(/\//g, '\\') + '\\notebook\\t\\n.md\n');
    const links = notebookLinks(w.root);
    same(links.map(link => link.line), [4, 5, 6], '1606: only this root or bare Notebook paths');
    check(links.every(link => link.path === 'notebook/t/n.md'), '1606: canonical Notebook link');
  } finally { w.dispose(); }
}


async function section1607(): Promise<void> {
  const { emptyCheckpoint, observeCheckpointResult } = await import('../../src/checkpoint.ts');
  const state = emptyCheckpoint('c160-fixture', 'seat-one');
  const receipt = { status: 'amended', book: 'shelf/reports', report: 'notes/defect' };
  const observe = (output: unknown, exit_code = 0, command = 'deskpost reports amend notes/defect --content-path update.md') =>
    observeCheckpointResult(state, { command, output: JSON.stringify(output), exit_code }, 50);
  const writes = observe(receipt).writes;
  equal(writes.length, 1, '1607: amend is one reports write');
  equal(writes[0]?.kind, 'book', '1607: Book write');
  equal(writes[0]?.name, 'reports', '1607: reports Book');
  equal(writes[0]?.page, 'notes/defect', '1607: Report page');
  equal(writes[0]?.where, 'shelf', '1607: Shelf location');
  for (const refused of [{ ...receipt, status: 'refused' }, { ...receipt, refusal: 'no' }, { ...receipt, written: false }, { ...receipt, preflight: true }])
    equal(observe(refused).writes.length, 0, '1607: unsuccessful amend is no write');
  equal(observe(receipt, 1).writes.length, 0, '1607: failed process is no write');
  equal(observe(receipt, 0, 'deskpost reports amend notes/other').writes.length, 0, '1607: wrong page is no write');
  equal(observe({ ...receipt, book: 'shelf/letters' }).writes.length, 0, '1607: wrong Book is no write');
}


async function section1608(): Promise<void> {
  const { emptyCheckpoint, observeCheckpointResult, fillText } = await import('../../src/checkpoint.ts');
  const prompt = fillText([{ kind: 'hub', name: 'alpha' }, { kind: 'book', name: 'reports', where: 'shelf' }], 'alpha');
  const updatedLine = prompt.split('\n').find(line => line.includes('`updated <page>`')) ?? '';
  const cases: [string, unknown, string][] = [
    ['deskpost hub edit alpha --page notes/one', { status: 'written', page_path: 'projects/alpha/notes/one.md' }, 'hub edit'],
    ...['add-page', 'replace-page', 'graduate'].map(action => ['deskpost book ' + action + ' demo guide', { status: 'added', page: 'shelf/demo/wiki/guide.md' }, action] as [string, unknown, string]),
    ...['add-page', 'replace-page'].map(action => ['deskpost collection ' + action + ' demo guide', { status: 'added', page: 'collection/books/demo/wiki/guide.md' }, action] as [string, unknown, string]),
    ...['add-page', 'replace-page'].map(action => ['deskpost shared ' + action + ' demo guide', { verdict: 'written', book: 'shared/demo', page: 'books/demo/wiki/guide.md', shared_library_write: true }, action] as [string, unknown, string]),
    ['deskpost shared refresh demo', { verdict: 'written', book: 'shared/demo', page: 'books/demo/wiki/_book.md', shared_library_write: true }, 'shared refresh'],
    ['deskpost capture reports', { status: 'captured', note_page: 'shelf/reports/wiki/notes/defect.md' }, 'capture'],
    ['deskpost letters close notes/one', { status: 'closed', book: 'shelf/letters', letter: 'notes/one' }, 'letters close'],
    ['deskpost triage batch', { operation: 'Library Triage', status: 'complete', outcomes: [{ state: 'succeeded', skipped: false, result: { status: 'written', page: 'shelf/demo/wiki/guide.md' } }] }, 'triage batch'],
    ['deskpost reports amend notes/defect', { status: 'amended', book: 'shelf/reports', report: 'notes/defect' }, 'reports amend'],
  ];
  const source = fs.readFileSync(path.join(PROGRAM_ROOT, 'kernel/src/checkpoint.ts'), 'utf8');
  const writerSource = source.slice(source.indexOf('function writers('), source.indexOf('\nfunction canonicalWrite('));
  const declared: string[] = [];
  for (const branch of writerSource.split('\n').filter(line => line.includes('if(') && line.includes("verb==='"))) {
    const verbs = [...branch.matchAll(/verb==='([^']+)'/g)].map(match => match[1]!);
    const group = /\[([^\]]+)\]\.includes\(action/.exec(branch);
    const actions = group ? [...group[1]!.matchAll(/'([^']+)'/g)].map(match => match[1]!)
      : [...branch.matchAll(/action==='([^']+)'/g)].map(match => match[1]!);
    for (const verb of verbs) for (const action of actions.length ? actions : ['']) declared.push((verb + ' ' + action).trim());
  }
  const covered = cases.map(([command]) => command.split(' ').slice(1, command.startsWith('deskpost capture ') ? 2 : 3).join(' '));
  same(covered.sort(), declared.sort(), '1608: fixtures cover every writer branch both ways');
  for (const [command, output, wording] of cases) {
    const observed = observeCheckpointResult(emptyCheckpoint('c160-fixture', 'seat-one'), { command, output: JSON.stringify(output), exit_code: 0 }, 50);
    check(observed.writes.length > 0, '1608: fixture counts ' + command);
    equal(updatedLine, '   - `updated <page>`: only for a write the program recorded for this conversation. A preflight is not a write.', '1608: prompt names the program record for ' + wording);
  }
  const notACommand = observeCheckpointResult(emptyCheckpoint('c160-fixture', 'seat-one'), {
    command: 'deskpost collection graduate demo guide',
    output: JSON.stringify({ status: 'added', page: 'collection/books/demo/wiki/guide.md' }), exit_code: 0,
  }, 50);
  equal(notACommand.writes.length, 0, '1608: nonexistent collection graduate is not counted');
}


async function section1609(): Promise<void> {
  const w = refusalFixture('c160-1609-');
  const { hostRemedies } = await import('../../src/remedy.ts');
  const started = Date.now();
  try {
    const workspace = path.join(w.root, 'ws');
    equal(w.run(['init', workspace, '--registry-root', w.env.LIBRARY_WORKSPACES]).exit, 0, '1609: init');
    // Captured at 2659382fa7636d507bec266ae39674466f5916a1 in a detached worktree (c160-r5 row 3).
    const missing = path.join(w.root, 'missing.md');
    const cases: [string[], number, string][] = [
      [['kickoff', 'check'], 2, 'usage: library kickoff check <file> [--json] [--posted]\n'],
      [['kickoff', 'check', missing], 2, `kickoff-check: cannot read ${missing}: ENOENT: no such file or directory, open '${missing}'\n`],
      [['kickoff', 'check', 'a.md', '--workspace'], 2, '--workspace needs a value after it.\n'],
      [['kickoff', 'check', '--open'], 2, '--open needs a value after it.\n'],
      [['kickoff', 'check', 'a.md', '--open', 'c264'], 2, 'usage: library kickoff check --open <id> [--json]\n'],
      [['kickoff', 'check', '--open', '   '], 2, 'usage: library kickoff check --open <id> [--json]\n'],
      [['reports', 'triager', 'clerk', '--preflight'], 1, 'This Library has no Postbox yet: deskpost postbox setup --url <mcp-url> --preflight.\n'],
    ];
    for (const [args, exit, stderr] of cases) {
      const command = [...args.slice(0, 2), '--workspace', workspace, ...args.slice(2)];
      const plain = w.run(command.filter(word => word !== '--json'));
      const json = w.run([...command.slice(0, 2), '--json', ...command.slice(2)]);
      equal(json.exit, exit, '1609: exit ' + args.join(' '));
      equal(json.stderr, plain.stderr, '1609: unchanged standard error');
      equal(json.stderr, hostRemedies(stderr), '1609: standard error matches captured base bytes, as this host words them');
      refusalObject(json, args[0]!, args[1]!, '1609: ' + args.join(' '));
    }
    // judgeKickoff handles malformed text as verdict problems; no input text makes its judge throw.
    check(Date.now() - started < 20_000, '1609: direct refusal cases stay under 20 seconds');
  } finally { w.dispose(); }
}

async function section1610(): Promise<void> {
  const w = refusalFixture('c160-1610-');
  try {
    const temp = path.join(w.root, 'temp'), home = path.join(w.root, 'home');
    fs.mkdirSync(temp); fs.mkdirSync(home);
    const env = { ...w.env, TEMP: temp, TMP: temp, TMPDIR: temp, HOME: home, USERPROFILE: home, LIBRARY_WORKSPACES: '' };
    const registry = path.join(home, '.library', 'workspaces.json');
    const inside = path.join(temp, 'inside'), outside = path.join(w.root, 'outside');
    const run = (args: string[]) => runCli(args, { cwd: w.root, env });
    const skipped = run(['init', inside, '--json']);
    equal(skipped.exit, 0, '1610: temporary init: ' + skipped.stderr);
    equal(JSON.parse(skipped.stdout).registration, 'skipped-temporary', '1610: temporary registration skipped');
    equal(JSON.parse(skipped.stdout).registry, registry, '1610: intended registry reported');
    check(!fs.existsSync(registry), '1610: home registry not created');
    const text = run(['init', inside]);
    check(text.stdout.includes('not added to this machine\'s Library list because it is in the temp directory') && text.stdout.includes('deskpost library default ' + inside), '1610: sentence and remedy');
    check(!text.stdout.includes('Registered in'), '1610: no false registration');
    const registered = run(['init', outside, '--json']);
    equal(registered.exit, 0, '1610: outside init');
    check(JSON.parse(registered.stdout).registration !== 'skipped-temporary', '1610: outside registered');
    check(fs.readFileSync(registry, 'utf8').includes(outside.replace(/\\/g, '\\\\')), '1610: outside in registry');
    check(run(['init', outside]).stdout.includes('Registered in'), '1610: outside keeps original line');
    const fixtureRegistry = path.join(temp, 'registry');
    const explicit = run(['init', inside, '--registry-root', fixtureRegistry, '--json']);
    equal(explicit.exit, 0, '1610: explicit fixture registry');
    check(JSON.parse(explicit.stdout).registration !== 'skipped-temporary', '1610: temp registry written');
    check(fs.existsSync(path.join(fixtureRegistry, 'workspaces.json')), '1610: explicit registry exists');
  } finally { w.dispose(); }
}

async function section1611(): Promise<void> {
  const w = refusalFixture('c160-1611-');
  try {
    const temp = path.join(w.root, 'temp'), home = path.join(w.root, 'home');
    fs.mkdirSync(temp); fs.mkdirSync(home);
    const env = { ...w.env, TEMP: temp, TMP: temp, TMPDIR: temp, HOME: home, USERPROFILE: home, LIBRARY_WORKSPACES: '' };
    const run = (args: string[]) => runCli(args, { cwd: w.root, env });
    for (const [folder, skipped] of [[path.join(temp, 'ws'), true], [path.join(w.root, 'outside'), false]] as const) {
      const init = run(['init', folder, '--registry-root', path.join(temp, 'registry'), '--json']);
      equal(init.exit, 0, '1611: init');
      const plan = path.join(w.root, 'plan.json');
      fs.writeFileSync(plan, JSON.stringify({ schema: 1, operation: 'Plan a Deskpost setup', answers: { make_default: false },
        library: null, register: { workspace: folder, id: JSON.parse(init.stdout).id } }));
      const applied = run(['setup', '--apply', '--plan-file', plan, '--json']);
      equal(applied.exit, 0, '1611: setup apply: ' + applied.stderr);
      equal(JSON.parse(applied.stdout).library.registration === 'skipped-temporary', skipped, '1611: registration decision');
      const text = run(['setup', '--apply', '--plan-file', plan]);
      equal(text.exit, 0, '1611: setup text');
      check(text.stdout.includes('was left as it is'), '1611: left as it is');
      if (skipped) {
        check(text.stdout.includes('not added to this machine\'s Library list because it is in the temp directory') && text.stdout.includes('deskpost library default ' + folder), '1611: temp sentence and remedy');
        check(!fs.existsSync(path.join(home, '.library', 'workspaces.json')), '1611: no home registry written');
      } else check(text.stdout.includes('is registered'), '1611: normal wording unchanged');
    }
  } finally { w.dispose(); }
}

async function section1612(): Promise<void> {
  const {powerShellLiteral,newCodexHooksDocument}=await import('../../src/init.ts');
  const w=refusalFixture('c182-1612-');
  try {
    // PowerShell Parser/CodexBindings.ps1 oracle comparison retired (c182). Keep every
    // quote/injection vector against the kernel escaping and actual JSON renderer.
    for(const code of [0x27,0x2018,0x2019,0x201a,0x201b]) {
      const quote=String.fromCharCode(code),root=path.join(w.root,'quote'+quote+';Write-Output marker;#');
      const target=path.join(root,'kernel/src/cli.ts').replaceAll('\\','/');
      const literal="'"+target.replaceAll(quote,quote+quote)+"'";
      equal(powerShellLiteral(target),literal,`1612: escaped literal for quote ${code}`);
      equal(`& 'node' ${powerShellLiteral(target)} hook checkpoint`,`& 'node' ${literal} hook checkpoint`,`1612: injection stays inside argument for quote ${code}`);
      const document=JSON.parse(newCodexHooksDocument(path.join(PROGRAM_ROOT,'.codex/hooks.template.json'),path.join(root,'.claude/hooks'),root));
      const stop=document.hooks.Stop[0].hooks[0];
      check(typeof stop.commandWindows==='string'&&stop.commandWindows.endsWith(' hook checkpoint'),`1612: checkpoint registered for quote ${code}`);
      if(process.platform==='win32') check(stop.commandWindows.includes(literal),`1612: renderer retains escaped path for quote ${code}`);
      else check(stop.commandWindows.includes('marker;#'),`1612: rendered argument retains injection text as data for quote ${code}`);
      check(JSON.stringify(document).includes('shell-shelf-read'),`1612: guard registration kept for quote ${code}`);
    }
  } finally {w.dispose();}
}

async function section1613(): Promise<void> {
  const { spawn } = await import('node:child_process');
  const { McpSession } = await import('../../src/basicmemory.ts');
  const { emptyCheckpoint, observeCheckpointResult } = await import('../../src/checkpoint.ts');
  const w = refusalFixture('c160-1613-'), workspace = path.join(w.root, 'ws'), storage = path.join(w.root, 'server');
  const agent = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 600000)'], { stdio: 'ignore', windowsHide: true });
  let server: ReturnType<typeof spawn> | null = null;
  const env = { ...w.env, CLAUDE_PID: String(agent.pid) };
  const cli = (args: string[]) => runCli([...args, '--workspace', workspace], { cwd: w.root, env });
  const put = (relative: string, text: string) => { const file = path.join(w.root, relative); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); return file; };
  try {
    equal(cli(['init', workspace, '--registry-root', w.env.LIBRARY_WORKSPACES]).exit, 0, '1613: init');
    equal(cli(['hub', 'new', 'alpha', '--title', 'Alpha']).exit, 0, '1613: Hub');
    const enter = ['seat', 'enter', 'first', '--create', '--project', 'alpha', '--agent-pid', String(agent.pid), '--deadline-seconds', '10'];
    equal(cli([...enter, '--plan-id', JSON.parse(cli([...enter, '--preflight']).stdout).plan_id]).exit, 0, '1613: seat');
    put('server/books/README.md', '# Books\n\n## Open a Book\n'); put('server/projects/README.md', '# Projects\n\n## Projects\n');
    const port = path.join(w.root, 'server.port');
    server = spawn(process.execPath, [path.join(HERE, 'fake-basic-memory.ts'), storage, port], { stdio: 'ignore', windowsHide: true });
    const until = Date.now() + 15000;
    while (!fs.existsSync(port) || !fs.readFileSync(port, 'utf8').trim()) {
      if (Date.now() > until) throw Error('1613: stand-in server did not start');
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    const url = 'http://127.0.0.1:' + fs.readFileSync(port, 'utf8').trim() + '/mcp';
    const session = new McpSession(url, 'c160-1613'); await session.initialize();
    put('ws/internal/postbox/state.json', JSON.stringify({ schema: 1, url, project_name: 'deskpost', project_id: 'aaaaaaaa-1111-4aaa-8aaa-aaaaaaaaaaaa',
      library_id: 'bbbbbbbb-2222-4bbb-8bbb-bbbbbbbbbbbb', library_card: 'Fixture', server_tools_fingerprint: session.toolsFingerprint, server_tools_proven_fingerprint: session.toolsFingerprint }));
    equal(cli(['basic-memory', 'setup', '--url', url, '--collection', 'stand-in-collection', '--shared-writes', 'on', '--json']).exit, 0, '1613: connection');
    const gated = (args: string[]) => {
      const preview = cli([...args, '--seat', 'first', '--preflight', '--json']);
      equal(preview.exit, 0, '1613: preview: ' + preview.stderr);
      return cli([...args, '--seat', 'first', '--user-confirmed', '--plan-id', JSON.parse(preview.stdout).plan_id, '--json']);
    };
    equal(gated(['shared', 'new-book', 'demo', '--title', 'Demo', '--summary', 'Fixture.']).exit, 0, '1613: shared Book');
    const content = put('content.md', '# Start\n');
    for (const action of ['add-page', 'replace-page']) {
      if (action === 'replace-page') fs.writeFileSync(content, '# Start\n\nChanged.\n');
      const args = ['shared', action, 'demo', 'start', '--content-path', content];
      const ran = gated(args);
      equal(ran.exit, 0, '1613: apply: ' + ran.stderr);
      const receipt = JSON.parse(ran.stdout);
      console.log('1613 actual ' + action + ' receipt: ' + JSON.stringify(receipt));
      const command = 'deskpost shared ' + action + ' demo start --content-path content.md';
      const observe = (output: unknown, commandLine = command, exit_code = 0) => observeCheckpointResult(emptyCheckpoint('fixture', 'first'), { command: commandLine, output: JSON.stringify(output), exit_code }, 50).writes;
      const writes = observe(receipt);
      equal(writes.length, 1, '1613: one shared Book write per success');
      if (writes.length) same({ kind: writes[0]!.kind, name: writes[0]!.name, where: writes[0]!.where, page: writes[0]!.page }, { kind: 'book', name: 'demo', where: 'shared', page: 'start' }, '1613: correct page and Book');
      equal(observe(receipt, command + ' --preflight').length, 0, '1613: preflight command counts none');
      equal(observe(receipt, command, 1).length, 0, '1613: failed process counts none');
      equal(observe(receipt, command.replace('demo start', 'other start')).length, 0, '1613: mismatched command counts none');
      for (const invalid of [{ ...receipt, status: 'refused' }, { ...receipt, verdict: 'refused' }, { ...receipt, preflight: true }, { ...receipt, written: false }, { ...receipt, shared_library_write: false }, { ...receipt, book: 'shared/other' }])
        equal(observe(invalid).length, 0, '1613: refused, preview, failed or mismatched receipt counts none');
      for (const contradiction of [
        { verdict: 'refused' }, { verdict: 'preview' }, { verdict: 'written', shared_library_write: false },
      ]) equal(observe({ ...receipt, status: 'written', written: true, ...contradiction }).length, 0, '1613: generic success cannot override incomplete shared receipt: ' + JSON.stringify(contradiction));
    }
  } finally {
    server?.kill(); agent.kill();
    // Remove only this section's disposable Library and stand-in server after stopping its children.
    for (let attempt = 0; attempt < 50; attempt++) {
      try { fs.rmSync(w.root, { recursive: true, force: true }); break; }
      catch { await new Promise(resolve => setTimeout(resolve, 100)); }
    }
    check(!fs.existsSync(w.root), '1613: fixture children stopped and cleanup finished');
  }
}

async function section1614(): Promise<void> {
  const w = refusalFixture('c160-1614-');
  try {
    const source = fs.readFileSync(path.join(PROGRAM_ROOT, 'install.sh'), 'utf8').replace(/\r\n/g, '\n');
    check(!source.includes('refresh-served'), '1614: installer has no unapproved refresh');
    const start = source.indexOf('# --- the closing check'), end = source.indexOf('# --- end of manual Library update ---');
    check(start >= 0 && end > start, '1614: installer explains the manual Library update');
    if (start < 0 || end <= start) return;
    const closing = source.slice(start, end);
    const quoteStart = source.indexOf('sh_quote()');
    check(quoteStart >= 0, '1614: shared POSIX quoting function');
    const functions = quoteStart < 0 ? '' : source.slice(quoteStart, source.indexOf('\n}', quoteStart) + 2);
    const posix = (value: string) => value.replace(/\\/g, '/').replace(/^([A-Za-z]):/, (_, drive: string) => '/' + drive.toLowerCase());
    const quote = (value: string) => "'" + value.replace(/'/g, "'\"'\"'") + "'";
    // The installer's own failure functions (kickoffs/s293 row 8): `fail` before the switch, `fail_switched` after it.
    const failures293 = source.split('\n').filter(line => /^fail(?:_switched)?\(\) \{/.test(line));
    equal(failures293.length, 2, '1614 s293: the installer defines fail and fail_switched');
    const failFunctions = failures293.join('\n');
    // Green; the first doctor failing; the served-by doctor failing after an upgrade (`now` set). Exit 3 is the switched
    // install's own status, and the message still says how to roll back.
    for (const [name, first, served, upgrade, status] of [['green', 0, 0, false, 0], ['doctor', 1, 0, false, 3], ['served', 0, 1, true, 3]] as const) {
      const exit = first;
      const root = path.join(w.root, 'install-' + name), log = path.join(root, 'calls');
      const binary = path.join(root, 'current', 'bin', 'library');
      fs.mkdirSync(path.dirname(binary), { recursive: true });
      fs.writeFileSync(binary, `#!/bin/sh\nprintf '%s\\n' "$@" "$PATH" >> ${quote(posix(log))}\ncase "$PATH" in "$BIN_DIR":*) ;; *) exit 1 ;; esac\n[ "\${2:-}" = --served-by ] && exit ${served}\nexit ${exit}\n`, { mode: 0o755 });
      const script = path.join(root, 'step.sh');
      fs.writeFileSync(script, `set -eu\nINSTALL_ROOT=${quote(posix(root))}\nexport BIN_DIR="$INSTALL_ROOT/bin"\nDESKPOST_WORKSPACE=''\n${upgrade ? 'now=1\n' : ''}${failFunctions}\nsay() { printf '%s\\n' "$1"; }\n${functions}\n${closing}\n`);
      const ran = spawnSync('sh', [posix(script)], { cwd: root, encoding: 'utf8', windowsHide: true, timeout: 10000 });
      equal(ran.status, status, `1614: the ${name} closing check exits ${status}: ` + ran.stderr);
      check(fs.existsSync(log), '1614: doctor was called: ' + ran.stderr);
      if (fs.existsSync(log) && !upgrade) {
        const calls = fs.readFileSync(log, 'utf8').trimEnd().split('\n');
        equal(calls.length, 2, '1614: doctor ran once with one argument');
        equal(calls[0], 'doctor', '1614: doctor argument');
        check(calls[1]?.startsWith(posix(root) + '/bin:') === true, '1614: install bin first on doctor PATH');
      }
      if (status) {
        check(ran.stderr.includes(name === 'served' ? 'library doctor found a problem in the Libraries' : 'library doctor is not green'), '1614: existing doctor failure message');
        check(ran.stderr.includes('It is in place; DESKPOST_ROLLBACK=1 switches back.'), '1614 s293: a switched failure still says how to roll back');
        check(!ran.stdout.includes('were not brought up to date'), '1614: failure prints no manual update line');
      } else {
        const lines = ran.stdout.trimEnd().split('\n');
        check(lines.at(-2)?.includes('is not on PATH; add it to your shell profile.') === true, '1614: PATH advice precedes update line');
        check(lines.at(-1)?.includes('were not brought up to date by this installer') === true && lines.at(-1)?.includes(' init <folder>') === true, '1614: manual update is last');
      }
    }
    // A failure before the switch keeps the generic status.
    const before = path.join(w.root, 'before.sh');
    fs.writeFileSync(before, `${failFunctions}\nfail 'the archive did not verify'\n`);
    const early = spawnSync('sh', [posix(before)], { cwd: w.root, encoding: 'utf8', windowsHide: true, timeout: 10000 });
    equal(early.status, 1, '1614 s293: a failure before the switch keeps status 1: ' + early.stderr);
    check(source.includes('# Exit status: 0 installed and doctor green; 3 installed and switched') && source.includes('1 any other failure, which before the switch'), '1614 s293: the installer documents its exit statuses');
    const root = posix(w.root) + '/$(touch marker)`touch marker`"\'root';
    const advice = source.split('\n').find(line => line.startsWith('say "The Libraries'))!;
    const plugin = source.split('\n').find(line => line.includes('Run: claude plugin marketplace add'))!;
    for (const [line, prefix, suffix, expected] of [
      [advice, '; run ', ' init <folder>', root + '/current/bin/library'],
      [plugin, 'marketplace add ', ' && claude plugin install', root + '/current'],
    ] as const) {
      const printScript = path.join(w.root, 'print.sh');
      fs.writeFileSync(printScript, `INSTALL_ROOT=${quote(root)}\nsay() { printf '%s\\n' "$1"; }\n${functions}\n${line}\n`);
      const printed = spawnSync('sh', [posix(printScript)], { cwd: w.root, encoding: 'utf8', windowsHide: true, timeout: 10000 });
      equal(printed.status, 0, '1614: print command for hostile root: ' + printed.stderr);
      const from = printed.stdout.indexOf(prefix), to = printed.stdout.indexOf(suffix, from + prefix.length);
      check(from >= 0 && to > from, '1614: printed command boundaries');
      if (from < 0 || to <= from) continue;
      const words = printed.stdout.slice(from + prefix.length, to);
      const parseScript = path.join(w.root, 'parse.sh');
      fs.writeFileSync(parseScript, `sh -c ${quote(`printf '%s\\n' ${words}`)}\n`);
      const parsed = spawnSync('sh', [posix(parseScript)], { cwd: w.root, encoding: 'utf8', windowsHide: true, timeout: 10000 });
      equal(parsed.status, 0, '1614: printed command parsed by sh: ' + parsed.stderr);
      equal(parsed.stdout, expected + '\n', '1614: printed path round trips byte for byte');
      check(!fs.existsSync(path.join(w.root, 'marker')), '1614: printed command executes no root content');
    }
  } finally { w.dispose(); }
}

async function section1615(): Promise<void> {
  const { scopeIndexDrift, invokeNotebookRender } = await import('../../src/notebook.ts');
  const w = refusalFixture('c160-1615-');
  try {
    const root = path.join(w.root, 'notebook', 'first');
    const scope: import('../../src/notebooklayout.ts').NotebookScope = { workspace: w.root, root, seat: 'first', layout: 'seat-owned', activates: false, relative: 'notebook/first' };
    fs.mkdirSync(path.join(root, 'topic'), { recursive: true });
    const master = path.join(root, '_master-index.md'), prior = '# Notebook Index\n';
    fs.writeFileSync(master, prior);
    const drift = scopeIndexDrift(scope).join('\n');
    check(drift.includes("create the topic's _index.md with your own file tools"), '1615: drift names own file tools');
    check(drift.includes('library notebook render'), '1615: drift names repair command');
    let refusal = '';
    try { invokeNotebookRender(scope); } catch (error) { refusal = (error as Error).message; }
    check(refusal.includes("Create the topic's _index.md with your own file tools"), '1615: render refusal names own file tools');
    check(refusal.includes('library notebook render'), '1615: render refusal names repair command');
    equal(fs.readFileSync(master, 'utf8'), prior, '1615: refusal preserves master index');
    fs.writeFileSync(path.join(root, 'topic', '_index.md'), '# Repaired topic\n');
    equal(invokeNotebookRender(scope).topic_count, 1, '1615: own file tools then render repairs it');
    same(scopeIndexDrift(scope), [], '1615: repaired index has no drift');
  } finally { w.dispose(); }
}

async function section1616(): Promise<void> {
  const { powerShellLiteral } = await import('../../src/init.ts');
  for (const code of [0x27, 0x2018, 0x2019, 0x201a, 0x201b]) {
    const quote = String.fromCharCode(code);
    equal(powerShellLiteral('a' + quote + 'b'), "'a" + quote + quote + "b'", '1616: quote doubled ' + code);
  }
  equal(powerShellLiteral('C:/plain/path'), "'C:/plain/path'", '1616: plain path unchanged');
}

async function section1617(): Promise<void> {
  const { emptyCheckpoint, observeCheckpointResult } = await import('../../src/checkpoint.ts');
  const command = 'deskpost reports amend notes/defect --content-path update.md';
  const receipt = { status: 'amended', book: 'shelf/reports', report: 'notes/defect' };
  const writes = (output: unknown, cmd = command, exit_code = 0) => observeCheckpointResult(emptyCheckpoint('fixture', 'first'), { command: cmd, output: JSON.stringify(output), exit_code }, 50).writes;
  same(writes(receipt).map(({ kind, name, where, page }) => ({ kind, name, where, page })), [{ kind: 'book', name: 'reports', where: 'shelf', page: 'notes/defect' }], '1617: successful amend is one Reports Book write');
  equal(writes(receipt, command + ' --preflight').length, 0, '1617: preflight command is no write');
  equal(writes(receipt, command, 1).length, 0, '1617: failed command is no write');
  for (const invalid of [{ ...receipt, status: 'preview' }, { ...receipt, status: 'refused' }, { ...receipt, preflight: true }, { ...receipt, written: false }, { ...receipt, refusal: 'not allowed' }])
    equal(writes(invalid).length, 0, '1617: preview, refusal or failure is no write');
}

async function section1618(): Promise<void> {
  const { notebookLinks } = await import('../../src/notebooklinks.ts');
  const w = refusalFixture('c160-1618-');
  try {
    const project = path.join(w.root, 'collection', 'projects', 'alpha');
    fs.mkdirSync(project, { recursive: true });
    const slash = w.root.replace(/\\/g, '/');
    fs.writeFileSync(path.join(project, '_project.md'), [
      '# Links', 'lib/notebook/t/n.md', 'lib\\notebook\\t\\n.md', 'mynotebook/t/n.md',
      'notebook/t/n.md', slash + '/notebook/t/n.md', slash.replace(/\//g, '\\') + '\\notebook\\t\\n.md',
      'lib/mynotebook/t/n.md', 'notebook-x/t/n.md', '',
    ].join('\n'));
    const links = notebookLinks(w.root);
    same(links.map(link => link.line), [5, 6, 7], '1618: bare and this Library root count; longer relative paths do not');
    check(links.every(link => link.path === 'notebook/t/n.md'), '1618: every accepted path is canonical');
  } finally { w.dispose(); }
}

async function section1619(): Promise<void> {
  const w = refusalFixture('c160-1619-');
  try {
    const source = fs.readFileSync(path.join(PROGRAM_ROOT, 'install.sh'), 'utf8').replace(/\r\n/g, '\n');
    const start = source.indexOf('sh_quote() {'), end = source.indexOf('\n}', start);
    check(start >= 0 && end > start, '1619: shared POSIX quoting function');
    if (start < 0 || end <= start) return;
    const functions = source.slice(start, end + 2);
    const posix = (value: string) => value.replace(/\\/g, '/').replace(/^([A-Za-z]):/, (_, drive: string) => '/' + drive.toLowerCase());
    const quote = (value: string) => "'" + value.replace(/'/g, "'\"'\"'") + "'";
    const run = (script: string) => {
      const file = path.join(w.root, 'step.sh');
      fs.writeFileSync(file, script + '\n');
      return spawnSync('sh', [posix(file)],
        { cwd: w.root, env: { ...process.env, ...w.env }, encoding: 'utf8', windowsHide: true, timeout: 10000 });
    };
    const sed = run('command -v sed');
    equal(sed.status, 0, '1619: locate the system sed before changing PATH');
    check(sed.stdout.trim().startsWith('/'), '1619: system sed has an absolute path');
    if (sed.status !== 0 || !sed.stdout.trim().startsWith('/')) return;
    const folders = [path.join(w.root, 'bsd-sed'), path.join(w.root, 'refusing-sed')];
    for (const folder of folders) fs.mkdirSync(folder);
    fs.writeFileSync(path.join(folders[0]!, 'sed'), `#!/bin/sh\n${quote(sed.stdout.trim())} "$@" | awk '{print}'\n`, { mode: 0o755 });
    fs.writeFileSync(path.join(folders[1]!, 'sed'), "#!/bin/sh\nprintf 'sed called\\n' >&2\nexit 1\n", { mode: 0o755 });
    const values = ["a'$(y)`z`\"b", "ends'", '', 'line one\nline two'];
    for (const value of values) {
      const baseline = run(functions + '\nsh_quote ' + quote(value));
      for (const [label, folder] of [['system', null], ['BSD-like sed', folders[0]], ['refusing sed', folders[1]]] as const) {
        const prefix = folder ? `PATH=${quote(posix(folder))}:"$PATH"\n` : '';
        const ran = run(functions + '\n' + prefix + 'sh_quote ' + quote(value));
        equal(ran.status, 0, `1619: ${label}: quote exits zero`);
        equal(ran.stderr, '', `1619: ${label}: quote has no standard error`);
        equal(ran.stdout, baseline.stdout, `1619: ${label}: identical quote bytes for ${JSON.stringify(value)}`);
        check(ran.stdout.endsWith("'") && !ran.stdout.endsWith('\n'), `1619: ${label}: ends at closing quote`);
        const roundTrip = run('sh -c ' + quote("printf '%s' " + ran.stdout));
        equal(roundTrip.status, 0, `1619: ${label}: round-trip exits zero`);
        equal(roundTrip.stderr, '', `1619: ${label}: round-trip has no standard error`);
        equal(roundTrip.stdout, value, `1619: ${label}: literal value round-trips`);
      }
    }
  } finally { w.dispose(); }
}

async function section1620(): Promise<void> {
  const started = performance.now();
  const { spawn } = await import('node:child_process');
  let server: ReturnType<typeof spawn> | null = null;
  const ledger = await import('../../src/checkpoint.ts');
  check(typeof ledger.readWriteLedger === 'function', '1620: front door ledger exists');
  if (typeof ledger.readWriteLedger !== 'function') return;
  const { enterSeatClaim, exitSeatClaim } = await import('../../src/seatclaim.ts');
  const w = refusalFixture('c167-1620-'), workspace = path.join(w.root, 'ws');
  const { argumentTable, commandAction } = await import('../../src/verbs.ts');
  let claim: ReturnType<typeof enterSeatClaim> | null = null;
  const env = { ...w.env, CODEX_HOME: path.join(w.root, 'codex'), CLAUDE_CONFIG_DIR: path.join(w.root, 'claude'),
    CODEX_THREAD_ID: 'c167-ledger-codex', CLAUDE_CODE_SESSION_ID: 'c167-ledger-claude',
    LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '', CLAUDE_PID: String(process.pid) };
  const cli = (args: string[]) => runCli([...args, '--workspace', workspace], { cwd: w.root, env });
  const put = (name: string, body: string) => { const file = path.join(w.root, name); fs.writeFileSync(file, body); return file; };
  const receipts: Record<string, unknown> = {};
  const run = (label: string, args: string[], gated = false) => {
    let command = args;
    const before = ledger.readWriteLedger(workspace, env.CODEX_THREAD_ID).entries.length;
    if (gated) {
      const preview = cli([...args, '--preflight', '--json']);
      equal(preview.exit, 0, '1620: preview ' + label + ': ' + preview.stderr);
      equal(ledger.readWriteLedger(workspace, env.CODEX_THREAD_ID).entries.length, before, '1620: preview writes no ledger ' + label);
      if (preview.exit !== 0) return null;
      const action = commandAction(args[0]!, args.slice(1)).action;
      const confirms = argumentTable(args[0]!, action).boolean?.includes('user-confirmed');
      const plan = JSON.parse(preview.stdout);
      command = [...args, ...(confirms ? ['--user-confirmed'] : []), '--plan-id', plan.refresh_plan_id ?? plan.plan_id];
    }
    const result = cli([...command, '--json']);
    equal(result.exit, 0, '1620: ' + label + ': ' + result.stderr);
    if (result.exit !== 0) return null;
    const receipt = JSON.parse(result.stdout); receipts[label] = receipt;
    const read = ledger.readWriteLedger(workspace, env.CODEX_THREAD_ID), entry = read.entries.at(-1);
    equal(read.entries.length, before + 1, '1620: one entry ' + label);
    equal(entry?.state, 'committed', '1620: committed ' + label);
    check(!!entry?.targets?.length || entry?.unattributed === true, '1620: targets or explicit unattributed ' + label);
    const named = entry?.targets?.map(target => target.page);
    if (label === 'shelf describe') same(named, ['_book', 'file:_catalog-entry.md'], '1620: Shelf description targets');
    if (label === 'shelf remove') same(named, receipt.files.map((file: { relative: string }) => 'deleted:' + file.relative), '1620: Shelf deletion targets');
    if (label === 'reset') same(named, ['first/_master-index'], '1620: rebuilt Notebook index');
    if (label === 'publish') same(named, [...receipt.publication.created_records.map((file: string) => file.split('/wiki/')[1]!.replace(/\.md$/, '')), ...receipt.deletion.files.map((file: { relative: string }) => 'deleted:' + file.relative)], '1620: published pages and deleted Shelf files');
    if (label === 'shared sources') same(named, ['file:_sources.md'], '1620: shared sources file');
    if (label === 'shared new-book' || label === 'shared catalog-line') {
      same(named, label === 'shared new-book' ? ['_book', '_index', 'file:/books/README.md'] : ['file:/books/README.md'], '1620: named ' + label + ' targets');
      check(!entry?.unattributed && !ledger.checkpointLedger(ledger.emptyCheckpoint(env.CODEX_THREAD_ID), workspace).ledgerGaps?.some(gap => gap.includes(entry!.entry)), '1620: no closeout gap for ' + label);
    }
    if (label === 'shared promote') same(named, [
      ...receipt.records.map((file: { page: string }) => file.page === 'books/README.md' ? 'file:/books/README.md' : file.page.split('/wiki/')[1]!.replace(/\.md$/, '')),
      '_moved',
    ], '1620: promoted pages and local move note');
    same(ledger.readWriteLedger(workspace, env.CLAUDE_CODE_SESSION_ID).entries, read.entries, '1620: both identities ' + label);
    console.log('1620 writer ' + label + ': ' + JSON.stringify(entry));
    const records = fs.readFileSync(path.join(workspace, 'internal/checkpoints/ledger', env.CODEX_THREAD_ID + '.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line)).filter(row => row.entry === entry?.entry);
    same(records.map(row => row.state), ['started', 'committed'], '1620: exactly one start and completion ' + label);
    return receipt;
  };
  try {
    equal(cli(['init', workspace, '--registry-root', w.env.LIBRARY_WORKSPACES]).exit, 0, '1620: init');
    equal(cli(['hub', 'new', 'alpha', '--title', 'Alpha']).exit, 0, '1620: initial Hub');
    equal(cli(['seat', 'start', 'first', '--project', 'alpha', '--command', 'codex', '--no-launch']).exit, 0, '1620: seat');
    claim = enterSeatClaim(path.join(workspace, '.claude'), 'first'); env.LIBRARY_SEAT = 'first'; env.LIBRARY_SEAT_CLAIM = claim.token;
    const content = put('content.md', '# Page\n\nOriginal.\n'), addition = put('addition.md', 'Added.\n');
    run('hub new', ['hub', 'new', 'beta', '--title', 'Beta']);
    run('hub edit add-section', ['hub', 'edit', 'alpha', '--mode', 'add-section', '--section', 'Evidence', '--content-path', addition]);
    run('hub edit append-section', ['hub', 'edit', 'alpha', '--mode', 'append-section', '--section', 'Evidence', '--content-path', addition]);
    run('hub edit replace-section', ['hub', 'edit', 'alpha', '--mode', 'replace-section', '--section', 'Evidence', '--content-path', addition], true);
    run('hub edit remove-section', ['hub', 'edit', 'alpha', '--mode', 'remove-section', '--section', 'Evidence'], true);
    const item = put('item.md', '- [ ] Fixture task.\n');
    run('hub edit append Now', ['hub', 'edit', 'alpha', '--mode', 'append-section', '--section', 'Now', '--content-path', item]);
    run('hub edit check-item', ['hub', 'edit', 'alpha', '--mode', 'check-item', '--section', 'Now', '--match-text', 'Fixture task.'], true);
    const second = put('second.md', '- [ ] Another fixture.\n');
    run('hub edit insert-item', ['hub', 'edit', 'alpha', '--mode', 'insert-item', '--section', 'Now', '--after', 'Fixture task.', '--content-path', second]);
    const replaced = put('replaced.md', '- [ ] Another fixture with evidence.\n');
    run('hub edit replace-item', ['hub', 'edit', 'alpha', '--mode', 'replace-item', '--section', 'Now', '--match-text', 'Another fixture.', '--content-path', replaced], true);
    run('hub edit close-item', ['hub', 'edit', 'alpha', '--mode', 'close-item', '--section', 'Now', '--match-text', 'Fixture task.']);
    run('hub edit new-page', ['hub', 'edit', 'alpha', '--mode', 'new-page', '--page', 'notes/proof', '--content-path', content]);
    run('hub edit remove-page', ['hub', 'edit', 'alpha', '--mode', 'remove-page', '--page', 'notes/proof'], true);
    const body = put('hub-body.md', '# Alpha\n\n## Purpose\n\nFixture.\n\n## Now\n\n- [ ] Remaining task.\n\n## Next\n\n## Extra\n\nFixture.\n');
    run('hub edit replace-body', ['hub', 'edit', 'alpha', '--mode', 'replace-body', '--content-path', body], true);
    run('shelf new', ['shelf', 'new', 'demo', '--title', 'Demo', '--summary', 'Fixture.']);
    equal(cli(['desk', 'open', 'book', 'demo', '--location', 'shelf']).exit, 0, '1620: open Book');
    run('book add-page', ['book', 'add-page', 'demo', 'guide', '--content-path', content]);
    const replacement = put('replacement.md', '# Page\n\nRevised.\n');
    const preview = cli(['book', 'replace-page', 'demo', 'guide', '--content-path', replacement, '--preflight']);
    equal(preview.exit, 0, '1620: replace preview');
    run('book replace-page', ['book', 'replace-page', 'demo', 'guide', '--content-path', replacement, '--base-sha256', JSON.parse(preview.stdout).current_sha256]);
    fs.writeFileSync(path.join(workspace, 'shelf/demo/wiki/_index.md'), '# Demo\n');
    run('book reader-map', ['book', 'reader-map', 'demo']);
    const mapArgs = ['book', 'reader-map', 'demo', '--workspace', workspace, '--json'];
    const withoutLedger = runCli(mapArgs, { cwd: w.root, env: { ...env, CODEX_THREAD_ID: '', CLAUDE_CODE_SESSION_ID: '' } });
    // A directory at the ledger file path refuses append on both Windows and POSIX, without an elevated-user bypass.
    fs.mkdirSync(path.join(workspace, 'internal/checkpoints/ledger/unwritable-fixture.jsonl'));
    const failedLedger = runCli(mapArgs, { cwd: w.root, env: { ...env, CODEX_THREAD_ID: 'unwritable-fixture', CLAUDE_CODE_SESSION_ID: '' } });
    same(failedLedger, withoutLedger, '1620: ledger write failure leaves stdout, stderr and exit identical');
    equal(failedLedger.exit, 0, '1620: ledger write failure preserves successful unchanged command');
    equal(ledger.readWriteLedger(workspace, 'unwritable-fixture').ledger, 'unreadable', '1620: failed append is unreadable on next read');
    const graduateBefore = ledger.readWriteLedger(workspace, env.CODEX_THREAD_ID).entries.length;
    const graduate = cli(['book', 'graduate', 'demo', '--source-path', content]);
    check(graduate.exit !== 0, '1620: graduate has no applying writer');
    check(!ledger.LEDGER_WRITERS.book!.includes('graduate'), '1620: preview-only graduate removed from writer audit');
    equal(ledger.readWriteLedger(workspace, env.CODEX_THREAD_ID).entries.length, graduateBefore, '1620: graduate has no mutation ledger');
    const sources = put('sources.json', JSON.stringify({ schema: 1, pin: null, sources: [{ id: 'manual', address: 'https://example.invalid/manual', kind: 'web', feeds: [] }] }));
    const sourcePreview = cli(['book', 'sources', 'demo', '--set', '--content-path', sources, '--preflight']);
    equal(sourcePreview.exit, 0, '1620: sources preview');
    run('book sources', ['book', 'sources', 'demo', '--set', '--content-path', sources, '--base-sha256', JSON.parse(sourcePreview.stdout).current_sha256]);
    run('shelf describe', ['shelf', 'describe', 'demo', '--summary', 'Revised fixture.'], true);
    const note = run('hub edit for undo', ['hub', 'edit', 'alpha', '--mode', 'replace-section', '--section', 'Extra', '--content-path', replacement], true);
    if (note) {
      const undone = run('undo', ['undo', path.basename(String(note.journal), '.json')]);
      if (undone) run('redo', ['redo', String(undone.id)]);
    }
    const report = run('capture', ['capture', 'reports', '--title', 'Fixture report', '--content-path', addition]);
    equal(cli(['desk', 'open', 'book', 'reports', '--location', 'shelf']).exit, 0, '1620: open Reports');
    if (report) run('reports amend', ['reports', 'amend', String(report.note_page).replace(/^shelf\/reports\/wiki\//, '').replace(/\.md$/, ''), '--content-path', addition]);
    if (report) run('reports withdraw', ['reports', 'withdraw', String(report.note_page).replace(/^shelf\/reports\/wiki\//, '').replace(/\.md$/, ''), '--note', 'Fixture resolved.']);
    run('shelf new letter Book', ['shelf', 'new', 'mail', '--title', 'Mail', '--summary', 'Fixture letters.', '--capture', '--letters']);
    // The fixture's own seat receives and closes its letter through the same writer as a real seat.
    const letter = run('capture letter', ['capture', 'letters', '--title', 'Fixture letter', '--for', 'first', '--why', 'for-seat', '--content-path', addition]);
    equal(cli(['desk', 'open', 'book', 'letters', '--location', 'shelf']).exit, 0, '1620: open letters');
    if (letter) run('letters close', ['letters', 'close', String(letter.note_page).replace(/^shelf\/letters\/wiki\//, '').replace(/\.md$/, ''), '--note', 'Read fixture.']);
    run('publish', ['publish', 'demo', '--title', 'Demo', '--summary', 'Fixture.'], true);
    equal(cli(['desk', 'open', 'book', 'demo', '--location', 'collection']).exit, 0, '1620: open collection Book');
    run('collection add-page', ['collection', 'add-page', 'demo', 'extra', '--content-path', content], true);
    run('collection replace-page', ['collection', 'replace-page', 'demo', 'extra', '--content-path', replacement], true);
    run('shelf recall', ['shelf', 'recall', 'demo', '--shelf-slug', 'recalled'], true);
    equal(cli(['desk', 'open', 'book', 'recalled', '--location', 'shelf']).exit, 0, '1620: open recall');
    run('book add recalled page', ['book', 'add-page', 'recalled', 'later', '--content-path', content]);
    run('publish refresh', ['publish', 'refresh', 'recalled', '--title', 'Demo', '--summary', 'Refreshed fixture.'], true);
    run('shelf new disposable', ['shelf', 'new', 'disposable', '--title', 'Disposable', '--summary', 'Fixture.']);
    equal(cli(['desk', 'open', 'book', 'disposable', '--location', 'shelf']).exit, 0, '1620: open disposable');
    run('book add disposable page', ['book', 'add-page', 'disposable', 'guide', '--content-path', content]);
    run('shelf stub', ['shelf', 'stub', 'disposable', 'guide', '--canonical', 'demo/guide'], true);
    equal(cli(['desk', 'close', 'book', 'disposable', '--location', 'shelf']).exit, 0, '1620: close disposable');
    run('shelf rename', ['shelf', 'rename', 'disposable', 'renamed'], true);
    run('shelf archive', ['shelf', 'archive', 'renamed'], true);
    run('shelf restore', ['shelf', 'restore', 'renamed'], true);
    run('shelf remove', ['shelf', 'remove', 'renamed'], true);
    run('shelf new batch Book', ['shelf', 'new', 'batch-book', '--title', 'Batch', '--summary', 'Fixture.']);
    equal(cli(['desk', 'open', 'book', 'batch-book', '--location', 'shelf']).exit, 0, '1620: open batch Book');
    run('batch Book page', ['book', 'add-page', 'batch-book', 'guide', '--content-path', content]);
    const batch = put('batch.json', JSON.stringify({ items: [{ shelf_book_slug: 'batch-book', book_slug: 'batch-book', book_title: 'Batch', summary: 'Fixture.' }] }));
    run('publish batch', ['publish', 'batch', '--plan', batch], true);
    const raw = path.join(workspace, 'raw', 'fixture'); fs.mkdirSync(raw, { recursive: true }); fs.writeFileSync(path.join(raw, 'source.txt'), 'Source.');
    const synthesis = put('synthesis.md', '# Evidence\n\n## Key Takeaways\n\nFixture.\n');
    run('compile', ['compile', 'fixture', '--topic', 'proof', '--topic-title', 'Proof', '--topic-overview', 'Fixture.', '--article-slug', 'article', '--content-path', synthesis, '--source-file', 'source.txt']);
    run('notebook render', ['notebook', 'render']);
    const reset = run('reset', ['reset'], true);
    if (reset) run('reset restore', ['reset', 'restore', '--quarantine', path.basename(String(reset.quarantine_directory)), '--topic', 'proof'], true);
    const triageNote = run('capture for triage', ['capture', 'holding', '--title', 'Triage fixture', '--why', 'no-home', '--content-path', addition]);
    equal(cli(['desk', 'open', 'book', 'holding', '--location', 'shelf']).exit, 0, '1620: open Holding Shelf');
    if (triageNote) {
      const actions = put('triage.json', JSON.stringify([{ kind: 'review', source: 'holding', source_slug: 'holding', source_page: String(triageNote.note_page).replace(/^shelf\/holding\/wiki\//, '').replace(/\.md$/, '') }]));
      run('triage batch', ['triage', 'batch', '--actions-path', actions], true);
    }
    const done = put('done.md', '- [x] Decided fixture.\n');
    run('hub append done', ['hub', 'edit', 'alpha', '--mode', 'append-section', '--section', 'Now', '--content-path', done]);
    run('hub tidy', ['hub', 'tidy', 'alpha'], true);
    const { buildEnvelope } = await import('../../src/kickoffenvelope.ts');
    const kickoff = put('kickoff-letter.md', buildEnvelope('fixture-unit', '# Fixture unit\n\nRevision: **r1**.\n\nTRAIN: fixture\n\nWHY NOW: Fixture.\n\nOWNS PATHS:\n- `fixture.md`\n\nSTAY OUT OF: all else\n\nROWS:\n1. Exercise the fixture.\n   Done when: fixture passes.\n\nCHARTER: Fixture only.\n\nCLOSE: **Stop.**\n').text);
    const delivery = run('capture kickoff letter', ['capture', 'letters', '--title', 'Fixture Kickoff', '--for', 'first', '--why', 'for-seat', '--content-path', kickoff]);
    if (delivery) run('kickoff receive', ['kickoff', 'receive', String(delivery.note_page).replace(/^shelf\/letters\/wiki\//, '').replace(/\.md$/, '')]);
    const old = path.join(w.root, 'old');
    const oldEnv = { ...w.env, CODEX_THREAD_ID: '', CLAUDE_CODE_SESSION_ID: '', CODEX_HOME: env.CODEX_HOME, CLAUDE_CONFIG_DIR: env.CLAUDE_CONFIG_DIR };
    equal(runCli(['init', old, '--registry-root', w.env.LIBRARY_WORKSPACES], { cwd: w.root, env: oldEnv }).exit, 0, '1620: old Library for carry');
    fs.writeFileSync(path.join(old, 'shelf/holding/wiki/notes/carried-fixture.md'), '---\ntitle: Carried fixture\ncaptured: 2026-01-01\nreview: pending\n---\n\nFixture.\n');
    run('shelf carry', ['shelf', 'carry', old, '--book', 'holding'], true);
    const oldDone = path.join(workspace, 'shelf/holding/wiki/notes/old-done.md');
    fs.writeFileSync(oldDone, '---\ntitle: Old done\ncaptured: 2026-01-01\nreview: done\nreviewed: 2026-01-01\n---\n\nFixture.\n');
    run('shelf tidy', ['shelf', 'tidy', 'holding', '--days', '0'], true);
    run('hub rename', ['hub', 'rename', 'beta', 'gamma', '--title', 'Gamma'], true);
    equal(cli(['desk', 'close', 'book', 'demo', '--location', 'collection']).exit, 0, '1620: close collection Book');
    run('shared archive', ['shared', 'archive', 'demo'], true);
    run('shared restore', ['shared', 'restore', 'demo'], true);
    const storage = path.join(w.root, 'server'); fs.mkdirSync(path.join(storage, 'books'), { recursive: true }); fs.mkdirSync(path.join(storage, 'projects'));
    fs.writeFileSync(path.join(storage, 'books/README.md'), '# Books\n\n## Open a Book\n'); fs.writeFileSync(path.join(storage, 'projects/README.md'), '# Projects\n\n## Projects\n');
    const port = path.join(w.root, 'server.port');
    server = spawn(process.execPath, [path.join(HERE, 'fake-basic-memory.ts'), storage, port], { stdio: 'ignore', windowsHide: true });
    const until = Date.now() + 15000;
    while (!fs.existsSync(port) || !fs.readFileSync(port, 'utf8').trim()) { if (Date.now() > until) throw Error('1620: stand-in server did not start'); await new Promise(resolve => setTimeout(resolve, 50)); }
    const url = 'http://127.0.0.1:' + fs.readFileSync(port, 'utf8').trim() + '/mcp';
    const { McpSession } = await import('../../src/basicmemory.ts'); const session = new McpSession(url, 'c167-1620'); await session.initialize();
    fs.mkdirSync(path.join(workspace, 'internal/postbox'), { recursive: true });
    fs.writeFileSync(path.join(workspace, 'internal/postbox/state.json'), JSON.stringify({ schema: 1, url, project_name: 'deskpost', project_id: 'aaaaaaaa-1111-4aaa-8aaa-aaaaaaaaaaaa', library_id: 'bbbbbbbb-2222-4bbb-8bbb-bbbbbbbbbbbb', library_card: 'Fixture', server_tools_fingerprint: session.toolsFingerprint, server_tools_proven_fingerprint: session.toolsFingerprint }));
    equal(cli(['basic-memory', 'setup', '--url', url, '--collection', 'stand-in-collection', '--storage', storage, '--shared-writes', 'on', '--json']).exit, 0, '1620: connection');
    run('shared new-book', ['shared', 'new-book', 'shared-demo', '--title', 'Shared demo', '--summary', 'Fixture.'], true);
    run('shared add-page', ['shared', 'add-page', 'shared-demo', 'guide', '--content-path', content], true);
    run('shared replace-page', ['shared', 'replace-page', 'shared-demo', 'guide', '--content-path', replacement], true);
    run('shared catalog-line', ['shared', 'catalog-line', 'shared-demo', '--title', 'Revised shared demo', '--summary', 'Revised fixture.'], true);
    const sharedSources = put('shared-sources.md', '# Sources\n\n```json\n' + fs.readFileSync(sources, 'utf8') + '\n```\n');
    run('shared sources', ['shared', 'sources', 'shared-demo', '--content-path', sharedSources], true);
    run('shared remove-page', ['shared', 'remove-page', 'shared-demo', 'guide'], true);
    run('shared promote', ['shared', 'promote', 'demo'], true);
    run('basic-memory import', ['basic-memory', 'import'], true);
    // Standing answer 9: the old Hub writers require the retired Basic Memory writer surface;
    // the delivery writers require a second Library's triager or an addressed incoming delivery.
    // Their receipt shapes are recorded from their front-door return objects, with no live server claim.
    for (const [verb, action, receipt, why] of [
      ['hub', 'copy-pages', { operation: 'Copy Local Pages to Project', created_records: ['projects/legacy/_project.md'], shared_library_write: true }, 'requires the retired Basic Memory writer surface'],
      ['hub', 'archive', { operation: 'Archive Project Hub', status: 'archived' }, 'requires the retired Basic Memory writer surface'],
      ['reports', 'send-pending', { status: 'sent-pending', count: 1, deliveries: [] }, 'requires a second Library with its pinned triager'],
      ['postbox', 'check', { filed: [{ book: 'letters', note_page: 'shelf/letters/wiki/notes/incoming' }] }, 'requires an addressed delivery from a second Library'],
    ] as const) {
      const at = Date.now(), record: import('../../src/checkpoint.ts').LedgerRecord = { schema: 1, entry: 'recorded-' + verb + '-' + action, state: 'started', at, verb, action, mode: null, seat: 'first', claude_session: env.CLAUDE_CODE_SESSION_ID, codex_thread: env.CODEX_THREAD_ID };
      for (const id of [env.CLAUDE_CODE_SESSION_ID, env.CODEX_THREAD_ID]) fs.appendFileSync(path.join(workspace, 'internal/checkpoints/ledger', id + '.jsonl'), JSON.stringify(record) + '\n');
      ledger.finishWriteLedger({ workspace, record, receipts: [receipt] }, 0);
      equal(ledger.readWriteLedger(workspace, env.CODEX_THREAD_ID).entries.at(-1)?.state, 'committed', '1620: recorded receipt ' + verb + ' ' + action);
      if (verb === 'postbox') {
        const entry = ledger.readWriteLedger(workspace, env.CODEX_THREAD_ID).entries.at(-1);
        same(entry?.targets, [{ kind: 'book', name: 'letters', page: 'notes/incoming', where: 'shelf', at: entry?.at }], '1620: Postbox target');
      }
      console.log(`1620 writer ${verb} ${action}: fixture: none (${why}); recorded receipt: ${JSON.stringify(receipt)}`);
    }
    const before = ledger.readWriteLedger(workspace, env.CODEX_THREAD_ID).entries.length;
    const refused = cli(['book', 'add-page', 'missing', 'guide', '--content-path', content]);
    equal(refused.exit, 1, '1620: refusal exit');
    const last = ledger.readWriteLedger(workspace, env.CODEX_THREAD_ID).entries.at(-1);
    equal(last?.state, 'unchanged', '1620: refused writer wrote nothing');
    equal(last?.targets, undefined, '1620: refused writer no targets');
    equal(ledger.readWriteLedger(workspace, env.CODEX_THREAD_ID).entries.length, before + 1, '1620: refused writer one entry');
    same(ledger.readWriteLedger(workspace, 'unrelated').entries, [], '1620: unrelated conversation empty');
  } finally {
    if (server && server.exitCode === null) { const stopped = new Promise(resolve => server!.once('exit', resolve)); server.kill(); await stopped; }
    exitSeatClaim(claim); w.dispose(); console.log('1620 elapsed seconds: ' + ((performance.now() - started) / 1000).toFixed(2));
  }
}

async function section1621(): Promise<void> {
  const ledger = await import('../../src/checkpoint.ts');
  check(typeof ledger.readWriteLedger === 'function', '1621: ledger reader exists');
  if (typeof ledger.readWriteLedger !== 'function') return;
  const { createHash } = await import('node:crypto');
  const w = refusalFixture('c167-1621-');
  const root = path.join(w.root, 'internal', 'checkpoints', 'ledger');
  fs.mkdirSync(root, { recursive: true });
  const at = Date.now() - 1000;
  const record: import('../../src/checkpoint.ts').LedgerRecord = { schema: 1, entry: 'fixture-entry', state: 'started', at,
    verb: 'book', action: 'add-page', mode: null, seat: 'first', claude_session: 'fixture-claude', codex_thread: 'fixture-codex' };
  const write = () => { for (const id of ['fixture-claude', 'fixture-codex']) fs.writeFileSync(path.join(root, id + '.jsonl'), JSON.stringify(record) + '\n'); };
  try {
    write();
    equal(ledger.readWriteLedger(w.root, 'fixture-codex').entries[0]?.state, 'uncertain', '1621: started without journal uncertain');
    const journals = path.join(w.root, 'internal', 'shelf-journals'); fs.mkdirSync(journals);
    const journal = path.join(journals, 'fixture.json'); fs.writeFileSync(journal, JSON.stringify({ entries: [] }));
    equal(ledger.readWriteLedger(w.root, 'fixture-codex').entries[0]?.state, 'uncertain', '1621: prior-state journal is not completion');
    const page = 'shelf/demo/wiki/proof.md', file = path.join(w.root, page); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, 'proof');
    const undo = { written_by_seat: 'first', paths: [{ path: page, after_sha256: createHash('sha256').update('proof').digest('hex') }] };
    fs.writeFileSync(journal, JSON.stringify({ operation: 'book-add-page', book_root: 'shelf/demo', undo }));
    fs.utimesSync(journal, new Date(at + 100), new Date(at + 100));
    const completed = ledger.readWriteLedger(w.root, 'fixture-codex');
    equal(completed.entries[0]?.state, 'committed', '1621: verified completed journal commits');
    equal(completed.entries[0]?.targets?.[0]?.page, 'proof', '1621: journal target');
    same(ledger.readWriteLedger(w.root, 'fixture-claude').entries, completed.entries, '1621: reconciled under both identities');
    const other = { ...record, entry: 'other-conversation-entry', claude_session: 'other-conversation', codex_thread: 'other-conversation' };
    fs.writeFileSync(path.join(root, 'other-conversation.jsonl'), JSON.stringify(other) + '\n');
    equal(ledger.readWriteLedger(w.root, 'other-conversation').entries[0]?.state, 'uncertain', '1621: another conversation cannot reuse a settled journal');
    equal(ledger.readWriteLedger(w.root, 'other-conversation').entries[0]?.state, 'uncertain', '1621: another conversation stays uncertain on reread');
    const racePage = 'shelf/race/wiki/proof.md', raceFile = path.join(w.root, racePage);
    fs.mkdirSync(path.dirname(raceFile), { recursive: true }); fs.writeFileSync(raceFile, 'race proof');
    fs.writeFileSync(path.join(journals, 'race.json'), JSON.stringify({ operation: 'book-add-page', book_root: 'shelf/race', undo: { written_by_seat: 'first', paths: [{ path: racePage, after_sha256: createHash('sha256').update('race proof').digest('hex') }] } }));
    const { Worker } = await import('node:worker_threads');
    const { pathToFileURL } = await import('node:url');
    const barrier = new SharedArrayBuffer(4), workers: InstanceType<typeof Worker>[] = [];
    try {
      const readers = ['race-one', 'race-two'].map(conversation => {
        fs.writeFileSync(path.join(root, conversation + '.jsonl'), JSON.stringify({ ...record, entry: conversation, target: 'race', claude_session: conversation, codex_thread: conversation }) + '\n');
        const worker = new Worker(`const {parentPort, workerData} = require('node:worker_threads');
          import(workerData.module).then(({readWriteLedger}) => { parentPort.postMessage('ready');
            Atomics.wait(new Int32Array(workerData.barrier), 0, 0);
            parentPort.postMessage(readWriteLedger(workerData.workspace, workerData.conversation).entries[0]?.state);
          }).catch(error => { throw error; });`, { eval: true, workerData: { module: pathToFileURL(path.join(PROGRAM_ROOT, 'kernel/src/checkpoint.ts')).href, workspace: w.root, conversation, barrier },
          env: { ...process.env, ...w.env, CLAUDE_CODE_SESSION_ID: conversation, CODEX_THREAD_ID: conversation, CODEX_HOME: path.join(w.root, 'codex'), CLAUDE_CONFIG_DIR: path.join(w.root, 'claude') } });
        workers.push(worker);
        const ready = new Promise<void>((resolve, reject) => { worker.once('message', () => resolve()); worker.once('error', reject); });
        const result = new Promise<string>((resolve, reject) => { worker.on('message', value => { if (value !== 'ready') resolve(String(value)); }); worker.once('error', reject); });
        return { ready, result };
      });
      await Promise.all(readers.map(reader => reader.ready)); Atomics.store(new Int32Array(barrier), 0, 1); Atomics.notify(new Int32Array(barrier), 0);
      same((await Promise.all(readers.map(reader => reader.result))).sort(), ['committed', 'uncertain'], '1621: simultaneous conversations claim one journal once');
    } finally { await Promise.all(workers.map(worker => worker.terminate())); }
    // One completion belongs to one writer, and must identify its command and target.
    const secondJournal = path.join(journals, 'second.json'); fs.copyFileSync(journal, secondJournal);
    const first = { ...record, entry: 'first-interrupted', target: 'other' };
    const second = { ...record, entry: 'second-interrupted', target: 'demo' };
    const third = { ...second, entry: 'third-interrupted' };
    fs.writeFileSync(path.join(root, 'fixture-codex.jsonl'), [first, second, third].map(r => JSON.stringify(r)).join('\n') + '\n');
    let recovered = ledger.readWriteLedger(w.root, 'fixture-codex');
    equal(recovered.entries[0]?.state, 'uncertain', '1621: another Book journal cannot settle writer');
    equal(recovered.entries.filter(r => r.state === 'committed').length, 1, '1621: one journal settles at most one writer');
    recovered = ledger.readWriteLedger(w.root, 'fixture-codex');
    equal(recovered.entries[2]?.state, 'uncertain', '1621: journal remains consumed after reread');
    const saved = { ...ledger.emptyCheckpoint('fixture-codex'), savedAt: Date.now() + 1000 };
    check(ledger.checkpointLedger(saved, w.root).ledgerGaps!.some(g => g.includes('first-interrupted')), '1621: clean save cannot hide unresolved writer');
    fs.writeFileSync(journal, JSON.stringify({ operation: 'book-replace-page', book_root: 'shelf/demo', undo }));
    write();
    equal(ledger.readWriteLedger(w.root, 'fixture-codex').entries[0]?.state, 'uncertain', '1621: another action cannot settle writer');
    fs.writeFileSync(journal, JSON.stringify({ operation: 'book-add-page', book_root: 'shelf/demo', undo }));
    write(); fs.writeFileSync(file, 'changed');
    equal(ledger.readWriteLedger(w.root, 'fixture-codex').entries[0]?.state, 'uncertain', '1621: mismatched after hash uncertain');
    const run = { workspace: w.root, record, receipts: [{ status: 'unchanged' }] };
    ledger.finishWriteLedger(run, 0);
    equal(ledger.readWriteLedger(w.root, 'fixture-codex').entries[0]?.state, 'unchanged', '1621: unchanged is not committed');
    equal(ledger.readWriteLedger(w.root, 'fixture-codex').entries[0]?.targets, undefined, '1621: unchanged no targets');
    fs.writeFileSync(path.join(w.root, 'internal', 'checkpoints', 'ledger-unreadable-fixture-codex'), 'unreadable');
    equal(ledger.readWriteLedger(w.root, 'fixture-codex').ledger, 'unreadable', '1621: failed write retained for next read');
    const fixture = await checkpointFixture('ledger-options');
    try {
      const other = path.join(fixture.root, 'second-library');
      equal(fixture.cli(['init', other, '--registry-root', fixture.env.LIBRARY_WORKSPACES]).exit, 0, '1621: second Library');
      const content = fixture.put('capture.md', 'Fixture.\n');
      // Run the real writer with both workspace options, keeping the parser's last value.
      const repeated = runCli(['capture', 'reports', '--title', 'Repeated workspace', '--content-path', content, '--workspace', fixture.workspace, '--workspace', other], { cwd: fixture.root, env: fixture.env });
      equal(repeated.exit, 0, '1621: repeated workspace capture');
      equal(ledger.readWriteLedger(other, fixture.env.CODEX_THREAD_ID).entries.at(-1)?.state, 'committed', '1621: last workspace gets ledger');
      const beforeTitle = ledger.readWriteLedger(fixture.workspace, fixture.env.CODEX_THREAD_ID).entries.length;
      const title = fixture.cli(['capture', 'reports', '--title', '--list', '--content-path', content]);
      equal(title.exit, 0, '1621: option value resembles flag');
      equal(ledger.readWriteLedger(fixture.workspace, fixture.env.CODEX_THREAD_ID).entries.at(-1)?.state, 'committed', '1621: title list is ledgered');
      equal(ledger.readWriteLedger(fixture.workspace, fixture.env.CODEX_THREAD_ID).entries.length, beforeTitle + 1, '1621: title list adds writer entry');
    } finally { fixture.dispose(); }
    const recovery = await checkpointFixture('writer-failures');
    try {
      const { pathToFileURL } = await import('node:url');
      const module = pathToFileURL(path.join(PROGRAM_ROOT, 'kernel/src/checkpoint.ts')).href;
      const journalModule = pathToFileURL(path.join(PROGRAM_ROOT, 'kernel/src/journal.ts')).href;
      const script = recovery.put('finish.mjs', `import fs from 'node:fs'; import path from 'node:path';
        import {startWriteLedger,finishWriteLedger,readWriteLedger,checkpointLedger,emptyCheckpoint} from ${JSON.stringify(module)};
        import {noteJournalWrite} from ${JSON.stringify(journalModule)};
        const [workspace,conversation,args,change,beforeDispatch,receipt]=process.argv.slice(2);
        const run=startWriteLedger([...JSON.parse(args),'--workspace',workspace]);
        if(!run) throw Error('Writer did not start');
        if(change!=='null') {
          const {file,text}=JSON.parse(change);fs.mkdirSync(path.dirname(file),{recursive:true});
          noteJournalWrite(file,()=>fs.writeFileSync(file,text));
        }
        if(receipt!=='null') run.receipts.push(JSON.parse(receipt));
        finishWriteLedger(run,receipt==='null'?1:0,beforeDispatch==='true');
        console.log(JSON.stringify({started:run.record.at,entry:readWriteLedger(workspace,conversation).entries.at(-1),gaps:checkpointLedger(emptyCheckpoint(conversation),workspace).ledgerGaps}));`);
      const attempt = (id: string, args: string[], change: { file: string; text: string } | null = null, beforeDispatch = false, receipt: unknown = null) => {
        recovery.conversation(id);
        const ran = spawnSync(process.execPath, [script, recovery.workspace, id, JSON.stringify(args), JSON.stringify(change), String(beforeDispatch), JSON.stringify(receipt)], { cwd: recovery.root, env: { ...process.env, ...recovery.env }, encoding: 'utf8', windowsHide: true, timeout: 15000 });
        equal(ran.status, 0, '1621: simulated writer finishes ' + id + ': ' + ran.stderr); return JSON.parse(ran.stdout);
      };
      const args = ['publish', 'refresh', 'missing'];
      let result = attempt('no-journal', args); equal(result.entry.state, 'unchanged', '1621: refusal with no journal wrote nothing');
      const changed = path.join(recovery.workspace, 'internal/publication-journals/changed.json');
      result = attempt('changed-journal', args, { file: changed, text: '{}' });
      equal(result.entry.state, 'uncertain', '1621: changed journal remains uncertain'); equal(result.entry.at, result.started, '1621: interrupted writer keeps its start time'); check(result.gaps.some((gap: string) => gap.includes(result.entry.entry)), '1621: changed journal gives a named gap');
      result = attempt('old-journal', args); equal(result.entry.state, 'unchanged', '1621: old unchanged journal does not make a gap');
      const custom = path.join(recovery.workspace, 'internal/custom-journal.json');
      result = attempt('custom-journal', [...args, '--journal-path', custom], { file: custom, text: '{}' }); equal(result.entry.state, 'uncertain', '1621: custom journal path counts');
      result = attempt('relative-custom-journal', [...args, '--journal-path', 'relative-journal.json'], { file: path.join(recovery.root, 'relative-journal.json'), text: '{}' }); equal(result.entry.state, 'uncertain', '1621: relative custom journal follows the writer working directory');
      const linked = path.join(recovery.workspace, 'internal/linked-journals');
      fs.symlinkSync(path.dirname(changed), linked, process.platform === 'win32' ? 'junction' : 'dir');
      result = attempt('unknown-journal-evidence', [...args, '--journal-path', linked]); equal(result.entry.state, 'uncertain', '1621: a linked journal probe is unknown evidence');
      result = attempt('before-dispatch', ['capture', 'reports', '--title', 'Fixture'], null, true); equal(result.entry.state, 'unchanged', '1621: refusal before dispatch wrote nothing');
      const captureRecord = { ...record, verb: 'capture', action: '', claude_session: null, codex_thread: 'facts-capture-refusals' };
      for (const [refusal, state] of [
        ['A clock time typed on line 2 is refused: use {now}.', 'unchanged'],
        ['The placeholder {seat} cannot be filled: no seat is available.', 'unchanged'],
        ['The placeholder {git <ref>} cannot be filled: no commit was found.', 'unchanged'],
        ['--carried is internal to Deskpost: use the ordinary capture path.', 'unchanged'],
        ['An unlisted capture refusal.', 'started'],
      ]) {
        const run = { workspace: recovery.workspace, record: captureRecord, receipts: [] };
        ledger.finishWriteLedger(run, 1, false, refusal + '\nAdditional detail.');
        const records = fs.readFileSync(path.join(recovery.workspace, 'internal/checkpoints/ledger/facts-capture-refusals.jsonl'), 'utf8');
        equal(JSON.parse(records.trimEnd().split('\n').at(-1)!).state, state, '1621: ' + refusal);
      }
      result = attempt('without-journal-evidence', ['capture', 'reports', '--title', 'Fixture']); equal(result.entry.state, 'uncertain', '1621: a dispatched failure with no journal evidence stays uncertain'); check(result.gaps.some((gap: string) => gap.includes(result.entry.entry)), '1621: a dispatched failure with no journal evidence gives a named gap');
      for (const [id, argv] of [['capture-partial', ['capture', 'holding']], ['close-partial', ['letters', 'close', 'notes/fixture']]] as const) {
        const journal = path.join(recovery.workspace, 'internal/shelf-journals', id + '.json');
        result = attempt(id, [...argv], { file: journal, text: '{}' });
        equal(result.entry.state, 'uncertain', '1621: ' + id + ' retains a gap after starting its journal');
        check(result.gaps.some((gap: string) => gap.includes(result.entry.entry)), '1621: ' + id + ' gives a named gap');
      }
      result = attempt('report-awaits-recovery', ['capture', 'reports'], null, false, {
        status: 'waiting-for-recovery', note_page: 'shelf/reports/wiki/notes/proposed',
      });
      equal(result.entry.state, 'uncertain', '1621: a queued Report still needs recovery');
      check(result.gaps.some((gap: string) => gap.includes(result.entry.entry)), '1621: incomplete Report capture gives a named gap');
      recovery.conversation('c224-r2-letter-setup');
      const letterBody = recovery.put('letter.md', 'Fixture letter.\n');
      const captureLetter = ['capture', 'letters', '--title', 'Fixture letter', '--why', 'for-seat', '--content-path', letterBody];
      equal(recovery.cli(['hub', 'new', 'beta', '--title', 'Beta']).exit, 0, '1621: other recipient Hub');
      const second = recovery.cli(['seat', 'start', 'second', '--project', 'beta', '--command', 'codex', '--no-launch']);
      equal(second.exit, 0, '1621: other letter recipient: ' + second.stderr);
      equal(recovery.cli(['desk', 'open', 'book', 'letters', '--location', 'shelf']).exit, 0, '1621: open letters');
      const fileLetter = (seat: string): string => {
        const filed = recovery.cli([...captureLetter, '--for', seat, '--json']);
        if (filed.exit !== 0) throw Error('1621: could not file letter for ' + seat + ': ' + filed.stderr);
        return String(JSON.parse(filed.stdout).note_page).replace(/^shelf\/letters\/wiki\//, '').replace(/\.md$/, '');
      };
      const ownLetter = fileLetter('first');
      const otherLetter = fileLetter('second');

      recovery.conversation('c224-refusals');
      const empty = recovery.put('empty.md', '');
      const refusalCases = [
        { args: ['reset'], says: 'Reset aborted: review the preflight.' },
        { args: ['capture', 'holding', '--content-path', empty], says: 'nothing was captured.' },
        { args: ['capture', 'reports', '--content-path', empty], says: 'nothing was captured.' },
        { args: ['letters', 'close', 'missing'], says: 'Nothing was closed.' },
        { args: ['letters', 'close', 'notes/missing'], says: "Book 'letters' has no such note." },
        { args: ['letters', 'close', otherLetter], says: "is a letter for seat 'second', not for this seat 'first'" },
      ];
      for (const { args, says } of refusalCases) {
        const refused = recovery.cli(args);
        equal(refused.exit, 1, '1621: refuses ' + args.join(' '));
        check(refused.stderr.includes(says), '1621: intended refusal: ' + refused.stderr);
        equal(ledger.readWriteLedger(recovery.workspace, recovery.env.CODEX_THREAD_ID).entries.at(-1)?.state, 'unchanged', '1621: refusal leaves no write');
      }
      equal(recovery.cp(['request', 'closeout']).exit, 0, '1621: request closeout after refusals');
      const answer = '```closeout\nreports: none: fixture only\nbook letters: nothing new: fixture only\nhub alpha: nothing new: fixture only\n```';
      const closed = recovery.cp(['check', 'closeout'], answer);
      equal(closed.exit, 0, '1621: check closeout after refusals');
      same(JSON.parse(closed.stdout).gaps, [], '1621: no gap after refusals');

      const directorySnapshot = (relative: string) => {
        const folder = path.join(recovery.workspace, relative);
        return fs.existsSync(folder) ? fs.readdirSync(folder).sort().map(name => [name, fs.readFileSync(path.join(folder, name), 'utf8')]) : null;
      };
      for (const [id, args, message] of [
        ['w85-missing-receive', ['kickoff', 'receive', 'notes/w85-missing'],
          'There is no letter notes/w85-missing in the letters Book. Nothing was written.'],
        ['w85-missing-answer', ['capture', 'letters', '--answers', 'notes/w85-missing', '--content-path', letterBody],
          "--answers names notes/w85-missing, and Book 'letters' has no such note. Nothing was captured."],
      ] as const) {
        recovery.conversation(id);
        const paths = ['internal/kickoffs', 'collection/projects/alpha/kickoffs', 'shelf/letters/wiki/notes', 'internal/postbox/outbox'];
        const snapshots = paths.map(directorySnapshot);
        const hubFile = path.join(recovery.workspace, 'collection/projects/alpha/_project.md');
        const hub = fs.readFileSync(hubFile, 'utf8');
        const refused = recovery.cli([...args]);
        equal(refused.exit, 1, '1621: ' + id + ' exits 1');
        equal(refused.stderr.trim(), message, '1621: ' + id + ' existing refusal');
        same(paths.map(directorySnapshot), snapshots, '1621: ' + id + ' leaves receive stages, letters and outbox unchanged');
        equal(fs.readFileSync(hubFile, 'utf8'), hub, '1621: ' + id + ' leaves pointers unchanged');
        equal(recovery.cp(['request', 'closeout']).exit, 0, '1621: request closeout for ' + id);
        const verdict = recovery.cp(['check', 'closeout'], answer);
        equal(verdict.exit, 0, '1621: check closeout for ' + id);
        equal(JSON.parse(verdict.stdout).closeout, 'done', '1621: closeout done for ' + id);
        same(JSON.parse(verdict.stdout).gaps, [], '1621: no gap for ' + id);
      }

      const { bookManifestStorePath, setBookManifestDirty } = await import('../../src/manifeststore.ts');
      const dirtyMarker = path.join(bookManifestStorePath(recovery.workspace, 'letters', 'shelf'), 'dirty.json');
      const shelfJournals = path.join(recovery.workspace, 'internal/shelf-journals');
      const savedJournals = shelfJournals + '-saved';
      for (const [writer, argv] of [
        ['capture', [...captureLetter, '--for', 'first']],
        ['letters-close', ['letters', 'close', ownLetter]],
      ] as const) {
        for (const alreadyDirty of [false, true]) {
          const id = writer + (alreadyDirty ? '-dirty' : '-clean');
          recovery.conversation(id);
          if (alreadyDirty) setBookManifestDirty({ workspace: recovery.workspace, slug: 'letters', reason: 'Earlier fixture mutation' });
          equal(fs.existsSync(dirtyMarker), alreadyDirty, '1621: dirty marker before ' + id);
          fs.renameSync(shelfJournals, savedJournals);
          try {
            // Block journal setup without making the ledger's path probe fail.
            fs.writeFileSync(shelfJournals, 'A file where the journal directory belongs.');
            const failed = recovery.cli([...argv]);
            equal(failed.exit, 1, '1621: writer fails before its journal ' + id);
            check(failed.stderr.includes('shelf-journals') && failed.stderr.includes('Rollback: not required.'), '1621: journal setup failed ' + id + ': ' + failed.stderr);
          } finally {
            fs.rmSync(shelfJournals, { force: true });
            fs.renameSync(savedJournals, shelfJournals);
          }
          const entry = ledger.readWriteLedger(recovery.workspace, id).entries.at(-1);
          equal(recovery.cp(['request', 'closeout']).exit, 0, '1621: request closeout after ' + id);
          const checked = recovery.cp(['check', 'closeout'], answer);
          equal(checked.exit, 0, '1621: check closeout after ' + id);
          check(entry && JSON.parse(checked.stdout).gaps.some((gap: string) => gap.includes(entry.entry)), '1621: closeout names the failed writer ' + id);
          // Each fixture case owns its dirty marker, whether or not the writer clears it.
          fs.rmSync(dirtyMarker, { force: true });
        }
      }

      const article = path.join(recovery.workspace, 'notebook/topics/partial/article.md');
      result = attempt('compile-partial', ['compile', 'raw/batch', '--topic', 'partial', '--topic-title', 'Partial', '--topic-overview', 'Fixture.', '--article-slug', 'article'], { file: article, text: 'Partial article.\n' });
      equal(result.entry.state, 'uncertain', '1621: a compile that fails after its article write stays uncertain'); check(result.gaps.some((gap: string) => gap.includes(result.entry.entry)), '1621: a partial compile gives a named gap');
      equal(recovery.cli(['shelf', 'new', 'partial', '--title', 'Partial', '--summary', 'Fixture.']).exit, 0, '1621: partial publisher source');
      equal(recovery.cli(['desk', 'open', 'book', 'partial', '--location', 'shelf']).exit, 0, '1621: open partial source');
      const source = recovery.put('source.md', '# Page\n\nFixture source.\n');
      equal(recovery.cli(['book', 'add-page', 'partial', 'guide', '--content-path', source]).exit, 0, '1621: partial source page');
      equal(recovery.cli(['book', 'reader-map', 'partial']).exit, 0, '1621: partial source map');
      const replaceInput = recovery.put('retry.md', '# Page\n\nReplacement.\n');
      const replace = ['book', 'replace-page', 'partial', 'guide', '--content-path', replaceInput];
      const replacePreview = recovery.cli([...replace, '--preflight']);
      equal(replacePreview.exit, 0, '1621: retry preflight: ' + replacePreview.stderr);
      replace.push('--base-sha256', JSON.parse(replacePreview.stdout).current_sha256);
      const guide = path.join(recovery.workspace, 'shelf/partial/wiki/guide.md');
      const original = fs.readFileSync(guide, 'utf8');
      recovery.conversation('c224-retry');
      const afterFault = (args: string[]) => {
        const ran = runCli([...args, '--workspace', recovery.workspace], { cwd: recovery.root, env: { ...recovery.env, LIBRARY_BOOK_REPLACE_PAGE_FAULT: 'after-write' } });
        equal(ran.exit, 1, '1621: failed replacement');
        check(ran.stderr.includes('Rollback: complete and verified.'), '1621: verified rollback: ' + ran.stderr);
        equal(fs.readFileSync(guide, 'utf8'), original, '1621: original page restored');
        return ledger.readWriteLedger(recovery.workspace, recovery.env.CODEX_THREAD_ID).entries.at(-1)?.entry;
      };
      fs.writeFileSync(replaceInput, '# Page\n\nDifferent replacement.\n');
      const other = afterFault(replace);
      fs.writeFileSync(replaceInput, '# Page\n\nReplacement.\n');
      const retried = afterFault(replace);
      const retryGaps = () => ledger.checkpointLedger(ledger.emptyCheckpoint(recovery.env.CODEX_THREAD_ID), recovery.workspace).ledgerGaps ?? [];
      check(retryGaps().some(gap => gap.includes(retried!)), '1621: failed attempt has a gap before retry');
      const replacement = recovery.cli(replace);
      equal(replacement.exit, 0, '1621: successful retry: ' + replacement.stderr);
      check(!retryGaps().some(gap => gap.includes(retried!)), '1621: matching retry clears only its own gap');
      check(retryGaps().some(gap => gap.includes(other!)), '1621: different input bytes at the same path retain their gap');
      equal(recovery.cp(['request', 'closeout']).exit, 0, '1621: request closeout after retry');
      const retryAnswer = answer.replace('hub alpha:', 'book partial: updated guide\nhub alpha:');
      const retryClosed = recovery.cp(['check', 'closeout'], retryAnswer);
      equal(retryClosed.exit, 0, '1621: check closeout after retry');
      same(JSON.parse(retryClosed.stdout).gaps, retryGaps(), '1621: closeout reports only the different attempt');
      const refresh = ['publish', 'refresh', 'partial', '--title', 'Partial', '--summary', 'Fixture.'];
      const preview = recovery.cli([...refresh, '--preflight']); equal(preview.exit, 0, '1621: partial publisher preflight: ' + preview.stderr);
      const plan = JSON.parse(preview.stdout || '{}');
      recovery.conversation('real-stale-approval');
      equal(recovery.cli([...refresh, '--user-confirmed', '--plan-id', 'stale-approval']).exit, 1, '1621: real publisher refuses stale approval');
      equal(ledger.readWriteLedger(recovery.workspace, recovery.env.CODEX_THREAD_ID).entries.at(-1)?.state, 'unchanged', '1621: real stale approval wrote nothing');
      const wiki = path.join(recovery.workspace, 'collection/books/partial/wiki'); fs.mkdirSync(path.join(wiki, '_index.md'), { recursive: true });
      recovery.conversation('real-partial-refresh');
      const partial = recovery.cli([...refresh, '--user-confirmed', '--plan-id', plan.refresh_plan_id]);
      equal(partial.exit, 1, '1621: real publisher fails on second record'); check(fs.existsSync(path.join(wiki, '_book.md')), '1621: real failed refresh retains first write');
      check(partial.stderr.includes('Journal:') && fs.existsSync(path.join(bookManifestStorePath(recovery.workspace, 'partial', 'collection'), 'dirty.json')), '1621: real failed refresh retains journal and mutation marker: ' + partial.stderr);
      const interrupted = ledger.readWriteLedger(recovery.workspace, recovery.env.CODEX_THREAD_ID).entries.at(-1);
      equal(interrupted?.state, 'uncertain', '1621: real failed refresh is uncertain'); check(ledger.checkpointLedger(ledger.emptyCheckpoint(recovery.env.CODEX_THREAD_ID), recovery.workspace).ledgerGaps!.some(gap => gap.includes(interrupted!.entry)), '1621: real partial refresh gives a named gap');
      const hubModule = pathToFileURL(path.join(PROGRAM_ROOT, 'kernel/src/hubedit.ts')).href;
      const hubWriter = recovery.put('interrupted-hub.mjs', `
        import { startWriteLedger, finishWriteLedger } from ${JSON.stringify(module)};
        import { hubEdit } from ${JSON.stringify(hubModule)};
        const [workspace, args, outcome] = process.argv.slice(2);
        const edit = JSON.parse(args);
        const run = startWriteLedger(['hub', 'edit', ...edit, '--workspace', workspace]);
        if (!run) throw Error('Hub ledger entry did not start');
        const receipt = outcome === 'no-write' ? null : await hubEdit(edit, workspace);
        if (outcome === 'finished') {
          run.receipts.push(receipt);
          finishWriteLedger(run, 0);
        }
        // Exiting without finishWriteLedger models an interruption at this point.
        console.log(JSON.stringify({ entry: run.record.entry, started: run.record.at, receipt }));
      `);
      const hubContent = recovery.put('hub-replacement.md', 'A replacement section.\n');
      const terminalPage = recovery.put('terminal-page.md', '# Terminal page\n\n## Notes\n\nOriginal section.\n');
      const terminalEnv = { ...recovery.env, CLAUDE_CODE_SESSION_ID: '', CODEX_THREAD_ID: '' };
      const terminal = (args: string[]) => runCli([...args, '--workspace', recovery.workspace], { cwd: recovery.root, env: terminalEnv });
      const created = terminal(['hub', 'edit', 'alpha', '--mode', 'new-page', '--page', 'notes/terminal', '--content-path', terminalPage]);
      equal(created.exit, 0, '1621: create the separate terminal page: ' + created.stderr);
      const hubEdit = (page: string, section: string, content: string, mode = 'replace-section') =>
        ['alpha', '--mode', mode, '--page', page, '--section', section, '--content-path', content];
      const approvedHubEdit = (args: string[]) => {
        const preview = terminal(['hub', 'edit', ...args, '--preflight']);
        equal(preview.exit, 0, '1621: preview Hub edit: ' + preview.stderr);
        return [...args, '--user-confirmed', '--plan-id', JSON.parse(preview.stdout).plan_id];
      };
      const startHub = (id: string, edit: string[], outcome: string) => {
        recovery.conversation(id);
        const ran = spawnSync(process.execPath, [hubWriter, recovery.workspace, JSON.stringify(edit), outcome],
          { cwd: recovery.root, env: { ...process.env, ...recovery.env }, encoding: 'utf8', windowsHide: true, timeout: 15000 });
        equal(ran.status, 0, '1621: Hub writer ' + id + ': ' + ran.stderr);
        return JSON.parse(ran.stdout);
      };
      const { createHash } = await import('node:crypto');
      const pinJournalTime = (file: string, started: number) => {
        // Keep these immediate recovery reads independent of filesystem clock precision.
        const time = new Date(started);
        fs.utimesSync(file, time, time);
      };
      const hubJournal = (receipt: { journal: string }, page: string, started: number) => {
        const file = path.join(recovery.workspace, receipt.journal);
        const journal = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
        const relative = `collection/projects/alpha/${page}.md`;
        const after = createHash('sha256').update(fs.readFileSync(path.join(recovery.workspace, relative))).digest('hex');
        same([journal.state, journal.operation, journal.project_slug, journal.mode],
          ['complete', 'project-edit', 'alpha', 'ReplaceSection'], '1621: completed Hub section edit for ' + page);
        equal(journal.undo.written_by_seat, 'first', '1621: Hub journal names its seat for ' + page);
        same(journal.undo.paths.map((item: { path: string; after_sha256: string }) => [item.path, item.after_sha256]),
          [[relative, after]], '1621: Hub undo block verifies the page and its after hash for ' + page);
        pinJournalTime(file, started);
        return { file, journal };
      };
      const readHubEntry = (id: string, entry: string) =>
        ledger.readWriteLedger(recovery.workspace, id).entries.find(record => record.entry === entry);

      const negative = 'c236-terminal-writer';
      // Use the accepted spelling stored by the journal, so the base reaches its adoption decision.
      const interruptedHub = startHub(negative, hubEdit('_project', 'Purpose', hubContent, 'ReplaceSection'), 'no-write');
      equal(readHubEntry(negative, interruptedHub.entry)?.state, 'uncertain', '1621: the interrupted writer starts without a completed write');
      const applied = terminal(['hub', 'edit', ...approvedHubEdit(hubEdit('notes/terminal', 'Notes', hubContent))]);
      equal(applied.exit, 0, '1621: plain terminal edits the other page: ' + applied.stderr);
      const plain = hubJournal(JSON.parse(applied.stdout), 'notes/terminal', interruptedHub.started).journal.invocation;
      same([plain.claude_session, plain.codex_thread], [null, null], '1621: terminal Hub journal has no conversation');
      const afterTerminal = readHubEntry(negative, interruptedHub.entry);
      equal(afterTerminal?.state, 'uncertain', '1621: terminal journal cannot settle a different invocation');
      equal(afterTerminal?.targets?.[0]?.page, undefined, '1621: interrupted writer cannot claim the terminal page');

      for (const kind of ['matching', 'missing', 'mismatched', 'finished'] as const) {
        const id = 'c236-hub-' + kind;
        const content = recovery.put(id + '.md', 'Replacement for ' + kind + '.\n');
        const mode = kind === 'matching' ? 'replace-section' : 'ReplaceSection';
        const writer = startHub(id, approvedHubEdit(hubEdit('_project', 'Purpose', content, mode)),
          kind === 'finished' ? 'finished' : 'interrupted');
        const { file, journal } = hubJournal(writer.receipt, '_project', writer.started);
        const stamp = journal.invocation;
        if (kind === 'missing' || kind === 'finished') delete journal.invocation;
        if (kind === 'mismatched') journal.invocation = { ...stamp, process_started_utc: '2000-01-01T00:00:00.000Z' };
        if (kind !== 'matching') {
          fs.writeFileSync(file, JSON.stringify(journal));
          pinJournalTime(file, writer.started);
        }
        const read = readHubEntry(id, writer.entry);
        const complete = kind === 'matching' || kind === 'finished';
        equal(read?.state, complete ? 'committed' : 'uncertain', '1621: Hub ledger state for ' + kind);
        equal(read?.targets?.[0]?.page, complete ? '_project' : undefined, '1621: Hub ledger target for ' + kind);
        if (!complete) {
          fs.writeFileSync(file, JSON.stringify({ ...journal, invocation: stamp }));
          pinJournalTime(file, writer.started);
          const restored = readHubEntry(id, writer.entry);
          equal(restored?.state, 'committed', '1621: restoring the original stamp recovers the ' + kind + ' case');
          equal(restored?.targets?.[0]?.page, '_project', '1621: restored stamp recovers its own page for ' + kind);
        }
      }
    } finally { recovery.dispose(); }
    fs.writeFileSync(path.join(root, 'damaged.jsonl'), '{');
    equal(ledger.readWriteLedger(w.root, 'damaged').ledger, 'unreadable', '1621: malformed ledger is not empty');
  } finally { w.dispose(); }
}

async function checkpointFixture(label: string) {
  const { enterSeatClaim, exitSeatClaim } = await import('../../src/seatclaim.ts');
  const w = refusalFixture('c167-' + label + '-'), workspace = path.join(w.root, 'ws');
  const env = { ...w.env, CODEX_HOME: path.join(w.root, 'codex'), CLAUDE_CONFIG_DIR: path.join(w.root, 'claude'),
    CODEX_THREAD_ID: '', CLAUDE_CODE_SESSION_ID: '', CLAUDE_PID: String(process.pid), LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '' };
  const cli = (args: string[], input?: string) => runCli([...args, '--workspace', workspace], { cwd: w.root, env, ...(input === undefined ? {} : { input }) });
  equal(cli(['init', workspace, '--registry-root', w.env.LIBRARY_WORKSPACES]).exit, 0, label + ': init');
  equal(cli(['hub', 'new', 'alpha', '--title', 'Alpha']).exit, 0, label + ': Hub');
  equal(cli(['seat', 'start', 'first', '--project', 'alpha', '--command', 'codex', '--no-launch']).exit, 0, label + ': seat');
  const claim = enterSeatClaim(path.join(workspace, '.claude'), 'first'); env.LIBRARY_SEAT = 'first'; env.LIBRARY_SEAT_CLAIM = claim.token;
  env.CODEX_THREAD_ID = label; env.CLAUDE_CODE_SESSION_ID = label;
  const cp = (args: string[], input?: string) => cli(['checkpoint', ...args, '--conversation', env.CODEX_THREAD_ID], input);
  const put = (name: string, body: string) => { const file = path.join(w.root, name); fs.writeFileSync(file, body); return file; };
  const conversation = (id: string) => { env.CODEX_THREAD_ID = id; env.CLAUDE_CODE_SESSION_ID = id; };
  const { argumentTable, commandAction } = await import('../../src/verbs.ts');
  const gated = (args: string[]) => {
    const preview = cli([...args, '--preflight', '--json']); equal(preview.exit, 0, label + ': preview: ' + preview.stderr);
    if (preview.exit !== 0) return preview;
    const confirms = argumentTable(args[0]!, commandAction(args[0]!, args.slice(1)).action).boolean?.includes('user-confirmed');
    return cli([...args, ...(confirms ? ['--user-confirmed'] : []), '--plan-id', JSON.parse(preview.stdout).plan_id, '--json']);
  };
  return { ...w, workspace, env, cli, cp, put, conversation, gated, dispose: () => { exitSeatClaim(claim); w.dispose(); } };
}

async function section1622(): Promise<void> {
  const { spawn } = await import('node:child_process');
  let server: ReturnType<typeof spawn> | null = null;
  const w = await checkpointFixture('ledger-checkpoint');
  const request = () => { const result = w.cp(['request', 'closeout']); equal(result.exit, 0, '1622: request: ' + result.stderr); return JSON.parse(result.stdout); };
  const cancel = () => equal(w.cp(['cancel']).exit, 0, '1622: cancel');
  try {
    const root = path.join(w.workspace, 'collection/projects/alpha/_project.md');
    fs.writeFileSync(root, '# Alpha\n\n## Purpose\n\nFixture.\n\n## Now\n\n- [x] Finished.\n\n## Next\n\n## Evidence\n\nOriginal.\n');
    equal(w.cli(['hub', 'edit', 'alpha', '--mode', 'close-item', '--section', 'Now', '--match-text', 'Finished.']).exit, 0, '1622: close item');
    let asked = request(); equal(asked.writes.filter((write: { kind: string }) => write.kind === 'hub').length, 1, '1622: close-item counted once'); cancel();
    const body = w.put('body.md', '# Fixture\n\nChanged.\n');
    const capture = w.cli(['capture', 'reports', '--title', 'Ledger Report', '--content-path', body]); equal(capture.exit, 0, '1622: capture');
    const page = JSON.parse(capture.stdout).note_page.replace(/^shelf\/reports\/wiki\//, '').replace(/\.md$/, '');
    equal(w.cli(['desk', 'open', 'book', 'reports', '--location', 'shelf']).exit, 0, '1622: open reports');
    asked = request(); check(asked.prompt.includes('Pending Report filed this conversation: ' + JSON.parse(capture.stdout).note_title), '1622: pending Report title included'); cancel();
    w.conversation('only-amend');
    const update = w.put('update.md', 'More fixture evidence.\n');
    const amended = w.cli(['reports', 'amend', page, '--content-path', update]); equal(amended.exit, 0, '1622: amend: ' + amended.stderr);
    asked = request(); equal(asked.writes.length, 1, '1622: only amend counted once'); check(asked.prompt.includes(page), '1622: amendment listed');
    let answer = '```closeout\nreports: none: fixture only\nbook reports: updated ' + page + '\nhub alpha: nothing new: no write recorded\n```';
    let checked = w.cp(['check', 'closeout'], answer); equal(checked.exit, 0, '1622: check amendment'); equal(JSON.parse(checked.stdout).closeout, 'done', '1622: only amendment closes');
    w.conversation('before-undo');
    const args = ['hub', 'edit', 'alpha', '--mode', 'replace-section', '--section', 'Evidence', '--content-path', body];
    const preview = w.cli([...args, '--preflight']); equal(preview.exit, 0, '1622: replace preview');
    const changed = w.cli([...args, '--user-confirmed', '--plan-id', JSON.parse(preview.stdout).plan_id]); equal(changed.exit, 0, '1622: replace');
    const journal = path.basename(JSON.parse(changed.stdout).journal, '.json');
    w.conversation('only-undo'); const undo = w.cli(['undo', journal]); equal(undo.exit, 0, '1622: undo');
    asked = request(); equal(asked.writes.length, 1, '1622: only undo counted once');
    answer = '```closeout\nreports: none: fixture only\nbook reports: nothing new: no write recorded\nhub alpha: updated _project\n```';
    checked = w.cp(['check', 'closeout'], answer); equal(JSON.parse(checked.stdout).closeout, 'done', '1622: only undo closes');
    w.conversation('only-redo'); equal(w.cli(['redo', JSON.parse(undo.stdout).id]).exit, 0, '1622: redo');
    asked = request(); equal(asked.writes.length, 1, '1622: only redo counted once'); cancel();
    const storage = path.join(w.root, 'server'); fs.mkdirSync(path.join(storage, 'books'), { recursive: true }); fs.mkdirSync(path.join(storage, 'projects'));
    fs.writeFileSync(path.join(storage, 'books/README.md'), '# Books\n\n## Open a Book\n'); fs.writeFileSync(path.join(storage, 'projects/README.md'), '# Projects\n\n## Projects\n');
    const port = path.join(w.root, 'server.port');
    server = spawn(process.execPath, [path.join(HERE, 'fake-basic-memory.ts'), storage, port], { stdio: 'ignore', windowsHide: true });
    const until = Date.now() + 15000;
    while (!fs.existsSync(port) || !fs.readFileSync(port, 'utf8').trim()) { if (Date.now() > until) throw Error('1622: stand-in server did not start'); await new Promise(resolve => setTimeout(resolve, 50)); }
    const url = 'http://127.0.0.1:' + fs.readFileSync(port, 'utf8').trim() + '/mcp';
    const { McpSession } = await import('../../src/basicmemory.ts'); const session = new McpSession(url, 'c167-1622'); await session.initialize();
    fs.mkdirSync(path.join(w.workspace, 'internal/postbox'), { recursive: true });
    fs.writeFileSync(path.join(w.workspace, 'internal/postbox/state.json'), JSON.stringify({ schema: 1, url, project_name: 'deskpost', project_id: 'aaaaaaaa-1111-4aaa-8aaa-aaaaaaaaaaaa', library_id: 'bbbbbbbb-2222-4bbb-8bbb-bbbbbbbbbbbb', library_card: 'Fixture', server_tools_fingerprint: session.toolsFingerprint, server_tools_proven_fingerprint: session.toolsFingerprint }));
    equal(w.cli(['basic-memory', 'setup', '--url', url, '--collection', 'stand-in-collection', '--shared-writes', 'on', '--json']).exit, 0, '1622: connection');
    equal(w.gated(['shared', 'new-book', 'demo', '--title', 'Demo', '--summary', 'Fixture.']).exit, 0, '1622: shared Book');
    for (const action of ['add-page', 'replace-page']) {
      w.conversation('only-shared-' + action);
      const file = action === 'add-page' ? body : update;
      const result = w.gated(['shared', action, 'demo', 'guide', '--content-path', file]); equal(result.exit, 0, '1622: shared ' + action + ': ' + result.stderr);
      asked = request(); equal(asked.writes.length, 1, '1622: shared ' + action + ' counted once'); equal(asked.writes[0]?.where, 'shared', '1622: shared location'); cancel();
    }
    w.conversation('refused-and-preview');
    equal(w.cli(['hub', 'edit', 'alpha', '--mode', 'append-section', '--section', 'Evidence', '--content-path', update, '--preflight']).exit, 0, '1622: preview');
    equal(w.cli(['hub', 'edit', 'missing', '--mode', 'append-section', '--section', 'Evidence', '--content-path', update]).exit, 1, '1622: refused writer');
    asked = request(); equal(asked.writes.length, 0, '1622: refused writer and preview count no writes'); cancel();
    w.conversation('indirect-writer');
    const python = w.put('writer.py', 'import subprocess, sys\nraise SystemExit(subprocess.run(sys.argv[1:]).returncode)\n');
    const indirect = spawnSync(process.platform === 'win32' ? 'python' : 'python3', ['-I', python, process.execPath, path.join(PROGRAM_ROOT, 'kernel/src/cli.ts'), 'hub', 'edit', 'alpha', '--mode', 'new-page', '--page', 'notes/indirect', '--content-path', body, '--workspace', w.workspace], { env: { ...process.env, ...w.env }, encoding: 'utf8', windowsHide: true, timeout: 15000 });
    equal(indirect.status, 0, '1622: Python subprocess writer: ' + indirect.stderr);
    asked = request(); equal(asked.writes.length, 1, '1622: indirect writer counted'); equal(asked.writes[0]?.page, 'notes/indirect', '1622: indirect target'); cancel();
    w.conversation('uncertain-writer');
    const ledger = path.join(w.workspace, 'internal/checkpoints/ledger/uncertain-writer.jsonl');
    fs.mkdirSync(path.dirname(ledger), { recursive: true });
    const interrupted = { schema: 1, state: 'started', at: Date.now(), mode: null, seat: 'first',
      claude_session: 'uncertain-writer', codex_thread: 'uncertain-writer' };
    fs.writeFileSync(ledger, [
      { ...interrupted, entry: 'missing-end', verb: 'book', action: 'add-page' },
      { ...interrupted, entry: 'missing-capture-end', verb: 'capture', action: '' },
    ].map(entry => JSON.stringify(entry)).join('\n') + '\n');
    asked = request(); check(asked.prompt.includes('incomplete') && asked.prompt.includes('missing-end'), '1622: uncertain list named');
    checked = w.cp(['check', 'closeout'], answer.replace('hub alpha: updated _project', 'hub alpha: nothing new: no write recorded'));
    const gaps = JSON.parse(checked.stdout).gaps;
    check(gaps.includes('ledger entry missing-end: uncertain (book add-page).'), '1622: the gap names the verb and action');
    check(gaps.includes('ledger entry missing-capture-end: uncertain (capture).'), '1622: the capture gap names only its verb');
    equal(w.cli(['desk', 'close', 'book', 'reports', '--location', 'shelf']).exit, 0, '1622: close reports before updated Hub cases');
    for (const kind of ['uncertain', 'unattributed', 'unreadable', 'no-open-item']) {
      const conversation = 'gap-' + kind, entry = 'incomplete-' + kind; w.conversation(conversation);
      equal(w.cli(['hub', 'edit', 'alpha', '--mode', 'append-section', '--section', 'Evidence', '--content', 'Written beside incomplete evidence.']).exit, 0, '1622: successful Hub write beside ' + kind);
      const file = path.join(w.workspace, 'internal/checkpoints/ledger', conversation + '.jsonl');
      if (kind !== 'unreadable') fs.appendFileSync(file, JSON.stringify({ schema: 1, entry, state: kind === 'unattributed' ? 'committed' : 'started', at: Date.now(), verb: 'book', action: 'add-page', target: 'missing', mode: null, seat: 'first', claude_session: conversation, codex_thread: conversation, ...(kind === 'unattributed' ? { targets: null, unattributed: true } : {}) }) + '\n');
      if (kind === 'no-open-item') {
        equal(w.cli(['desk', 'close', 'project', 'alpha']).exit, 0, '1622: close Hub for empty Desk');
      }
      asked = request();
      if (kind === 'unreadable') fs.writeFileSync(file, '{');
      const block = '```closeout\nreports: none: fixture only\n' + (kind === 'no-open-item' ? '' : 'hub alpha: updated _project\n') + '```';
      const result = JSON.parse(w.cp(['check', 'closeout'], block).stdout);
      equal(result.closeout, 'gaps', '1622: incomplete evidence prevents clean closeout beside ' + kind);
      check(result.gaps.some((gap: string) => gap.includes(kind === 'unreadable' ? 'ledger: unreadable for this conversation.' : entry)), '1622: incomplete evidence named for ' + kind);
      equal(result.gaps.length, 1, '1622: each ledger gap appears once for ' + kind);
    }
  } finally {
    if (server && server.exitCode === null) { const stopped = new Promise(resolve => server!.once('exit', resolve)); server.kill(); await stopped; }
    w.dispose();
  }
}

async function section1626(): Promise<void> {
  const { emptyCheckpoint, observeCheckpoint, beginCheckpoint, checkCheckpoint } = await import('../../src/checkpoint.ts');
  const open = [{ kind: 'hub' as const, name: 'alpha' }];
  const block = '```closeout\nreports: none: fixture only\nhub alpha: nothing new: no write recorded\n```';
  const state = beginCheckpoint(observeCheckpoint(emptyCheckpoint('fixture'), []), { id: 'request', kind: 'closeout', at: 1, since: null, open, hub: 'alpha', trouble: [] });
  const lineStarted = performance.now();
  const lf = checkCheckpoint(state, 'request', block, open, 2), crlf = checkCheckpoint(state, 'request', block.replace(/\n/g, '\r\n'), open, 2);
  same(crlf, lf, '1626: CRLF and LF have identical verdicts'); equal(crlf.closeout, 'done', '1626: CRLF closeout accepted');
  const lineElapsed = performance.now() - lineStarted;
  const w = await checkpointFixture('checkpoint-refusals');
  const identity = ['--conversation', w.env.CODEX_THREAD_ID];
  const timings: { label: string; elapsed: number }[] = [];
  const command = (args: string[], input?: string) => { const started = performance.now(); const ran = w.cp(args, input); timings.push({ label: args.join(' '), elapsed: performance.now() - started }); return ran; };
  const refusal = (ran: { exit: number; stdout: string; stderr: string }, label: string) => {
    equal(ran.exit, 1, '1626: refusal exits one: ' + label);
    try { const value = JSON.parse(ran.stdout); equal(value.status, 'refused', '1626: one JSON refusal without --json: ' + label); }
    catch { check(false, '1626: one JSON refusal without --json: ' + label + ': ' + ran.stdout); }
  };
  try {
    const cases = [['status'], ['status', '--conversation', '../bad'], ['unknown', ...identity], ['status', ...identity, '--unknown'],
      ['request', 'unknown', ...identity], ['request', 'closeout', ...identity, '--decided', 'unknown'], ['check', 'closeout', ...identity]];
    const results = await Promise.all(cases.map(async args => { const started = performance.now(); const ran = await runCliAsync(['checkpoint', ...args, '--workspace', w.workspace], { cwd: w.root, env: w.env }); timings.push({ label: args.join(' '), elapsed: performance.now() - started }); return ran; }));
    results.forEach((ran, index) => refusal(ran, cases[index]!.join(' ')));
    const badDecision = command(['request', 'closeout', '--decided', 'invented']);
    refusal(badDecision, 'invalid tidy decision');
    check(badDecision.stderr.includes('--decided is tidied, declined or tidy-refused'), '1626: bad decided value names the choices');
    for (const input of ['{}', '{"status":"written","page_path":"projects/alpha/_project.md"}']) {
      const ran = command(['observe'], input); refusal(ran, 'tool-result shape'); check(ran.stderr.includes('tool-result') && ran.stderr.includes('shape'), '1626: bare receipt shape named');
    }
    equal(w.cp(['request', 'closeout']).exit, 0, '1626: request');
    refusal(command(['request', 'closeout']), 'pending request');
    refusal(command(['check', 'closeout', '--request-id', 'wrong'], block), 'bad request id');
    refusal(command(['check', 'save'], block), 'wrong kind');
    equal(w.cp(['check', 'closeout'], block).exit, 0, '1626: correct check');
    refusal(command(['check', 'closeout'], block), 'already checked');
    const slowest = timings.reduce((a, b) => a.elapsed > b.elapsed ? a : b);
    check(slowest.elapsed < 10000 && lineElapsed < 10000, '1626: every refusal and line-ending check finishes in ten seconds: ' + slowest.label);
    console.log('1626 slowest refusal seconds: ' + (slowest.elapsed / 1000).toFixed(2) + '; line-ending seconds: ' + (lineElapsed / 1000).toFixed(2));
  } finally { w.dispose(); }
}

async function section1623(): Promise<void> {
  const { createHash } = await import('node:crypto');
  const w = await checkpointFixture('prepare-closeout');
  const root = path.join(w.workspace, 'collection/projects/alpha/_project.md');
  const snapshot = (folder: string): string => {
    const rows: string[] = [];
    const walk = (at: string) => { for (const entry of fs.readdirSync(at, { withFileTypes: true })) {
      const file = path.join(at, entry.name); if (entry.isDirectory()) walk(file);
      else {
        let fingerprint: string;
        try { fingerprint = createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }
        catch (error) { if ((error as NodeJS.ErrnoException).code !== 'EBUSY') throw error; const stat = fs.statSync(file); fingerprint = 'held claim:' + stat.size + ':' + stat.mtimeMs; }
        rows.push(path.relative(folder, file) + ':' + fingerprint);
      }
    } }; walk(folder); return rows.sort().join('\n');
  };
  const prepare = () => {
    const before = snapshot(w.workspace), ran = w.cp(['prepare', 'closeout', '--json']);
    equal(ran.exit, 0, '1623: prepare: ' + ran.stderr); equal(snapshot(w.workspace), before, '1623: prepare changes no Library file');
    return JSON.parse(ran.stdout);
  };
  const body = (ticked: boolean, over: boolean) => '# Alpha\n\n## Purpose\n\n' + (over ? 'x'.repeat(41000) : 'Fixture.') +
    '\n\n## Now\n\n- [ ] Remains.\n  - [x] Nested.\n' + (ticked ? '- [x] Finished now.\n' : '') +
    '\n## Next\n\n' + (ticked ? '- [X] Finished next.\n' : '');
  const closeNow = { argv: ['deskpost', 'hub', 'edit', 'alpha', '--mode', 'close-item', '--section', 'Now', '--match-text', '- [x] Finished now.'] };
  const closeNext = { argv: ['deskpost', 'hub', 'edit', 'alpha', '--mode', 'close-item', '--section', 'Next', '--match-text', '- [X] Finished next.'] };
  const sizeTidy = {
    when: 'The Hub is still over its limit after closing ticked items',
    preflight: ['deskpost', 'hub', 'tidy', 'alpha', '--preflight'],
    apply: ['deskpost', 'hub', 'tidy', 'alpha', '--user-confirmed'],
    plan_id_from: 'the preflight result; append --plan-id and that exact value',
  };
  try {
    for (const [ticked, over, commands] of [
      [false, false, []],
      [true, false, [closeNow, closeNext]],
      [false, true, [sizeTidy]],
      [true, true, [closeNow, closeNext, sizeTidy]],
    ] as const) {
      fs.writeFileSync(root, body(ticked, over));
      same(prepare(), { tidy: commands.length ? { decided: 'tidied', commands } : null }, `1623: tidy commands when ticked ${ticked}, over ${over}`);
    }
    // kickoffs/s293 row 5: ## Now holds two Closed items lines, so its close-item would refuse. The replace-section repair
    // comes first for that section; ## Next, with one pointer, keeps its plain close-item. Preparing changes nothing.
    const pointer = (n: number) => `Closed items: [[projects/alpha/notes/2026-12-0${n}-hub-history-tidy-${n}]]`;
    fs.writeFileSync(root, '# Alpha\n\n## Purpose\n\nFixture.\n\n## Now\n\n' + pointer(1) + '\n\n' + pointer(2) + '\n\n- [x] Finished now.\n\n## Next\n\n' + pointer(3) + '\n\n- [X] Finished next.\n');
    const doubled = fs.readFileSync(root, 'utf8');
    const repairNow = {
      when: '## Now holds 2 Closed items lines, so close-item refuses there until it holds one',
      repair: "Put ## Now's body, with one Closed items line, in a file, preview the replacement with it, then apply it",
      preflight: ['deskpost', 'hub', 'edit', 'alpha', '--mode', 'replace-section', '--section', 'Now', '--content-path', '<file>', '--preflight'],
      apply: ['deskpost', 'hub', 'edit', 'alpha', '--mode', 'replace-section', '--section', 'Now', '--content-path', '<file>', '--user-confirmed'],
      plan_id_from: 'the preflight result; append --plan-id and that exact value',
    };
    same(prepare(), { tidy: { decided: 'tidied', commands: [repairNow, closeNow, closeNext] } }, '1623 s293: the repair comes before the blocked close-item, and Next keeps its own');
    equal(fs.readFileSync(root, 'utf8'), doubled, '1623 s293: preparing left the Hub unchanged');
    equal(w.cli(['desk', 'close', 'project', 'alpha']).exit, 0, '1623: close Hub');
    same(prepare(), { tidy: null }, '1623: closed Hub has no tidy');
    equal(w.cli(['desk', 'open', 'project', 'alpha']).exit, 0, '1623: reopen Hub');
    for (const decided of ['tidied', 'declined', 'tidy-refused']) {
      const ran = w.cp(['request', 'closeout', '--decided', decided, '--json']); equal(ran.exit, 0, '1623: request decision');
      const value = JSON.parse(ran.stdout); equal(value.request?.decided, decided, '1623: decision recorded');
      check(!String(value.prompt).includes('close what is done'), '1623: omit the tidy instruction after ' + decided);
      equal(w.cp(['cancel']).exit, 0, '1623: cancel');
    }
    const bad = w.cp(['request', 'closeout', '--decided', 'invented', '--json']); equal(bad.exit, 1, '1623: bad decision refuses'); equal(JSON.parse(bad.stdout).status, 'refused', '1623: decision refusal object');
    const vault = path.join(w.root, 'vault'); fs.mkdirSync(path.join(vault, 'Librarian'), { recursive: true }); fs.mkdirSync(path.join(vault, '.obsidian'));
    const marker = path.join(w.workspace, '.library/workspace.json'), current = JSON.parse(fs.readFileSync(marker, 'utf8'));
    current.connections = { ...current.connections, vault: { path: vault, librarian_folder: 'Librarian', features: ['needs-you'] } }; fs.writeFileSync(marker, JSON.stringify(current));
    prepare();
    check(!fs.existsSync(path.join(vault, 'Librarian/needs-you.md')), '1623: read-only prepare writes no connected vault page');
    const undecided = w.cp(['request', 'closeout', '--json']);
    equal(undecided.exit, 0, '1623: request for refreshing check');
    check(String(JSON.parse(undecided.stdout).prompt).includes('close what is done'), '1623: request without a decision still includes the tidy instruction');
    equal(w.cp(['check', 'closeout'], '```closeout\nreports: none: fixture only\nhub alpha: nothing new: fixture only\n```').exit, 0, '1623: checkpoint check still runs');
    const vaultPage = path.join(vault, 'Librarian/needs-you.md');
    check(fs.existsSync(vaultPage), '1623: checkpoint check still refreshes vault');
    if (fs.existsSync(vaultPage)) fs.writeFileSync(vaultPage, 'fixture stale page');
    // Exercise the successful postbox command's refresh callback without needing a mail server.
    const { refreshAfterCommand } = await import('../../src/needsyou.ts');
    refreshAfterCommand(['postbox', 'check', '--workspace', w.workspace]);
    check(fs.existsSync(vaultPage) && fs.readFileSync(vaultPage, 'utf8') !== 'fixture stale page', '1623: postbox check still refreshes vault');
  } finally { w.dispose(); }
}

async function section1624(): Promise<void> {
  const { desiredHookRegistration } = await import('../../src/init.ts');
  const { namesHook } = await import('../../src/hookregistry.ts');
  const w = await checkpointFixture('claude-hooks');
  try {
    const settings = fs.readFileSync(path.join(PROGRAM_ROOT, '.claude/settings.json'), 'utf8');
    for (const compiled of [false, true]) {
      const program = path.join(w.root, compiled ? 'compiled' : 'source'); fs.mkdirSync(path.join(program, '.claude'), { recursive: true }); fs.writeFileSync(path.join(program, '.claude/settings.json'), settings);
      fs.mkdirSync(path.join(program, 'kernel/src'), { recursive: true }); fs.writeFileSync(path.join(program, 'kernel/src/cli.ts'), '// Render-only fixture.\n');
      if (compiled) { fs.mkdirSync(path.join(program, 'bin')); fs.writeFileSync(path.join(program, 'bin/library.exe'), ''); fs.writeFileSync(path.join(program, 'bin/library'), ''); }
      const hooks = desiredHookRegistration(program) as Record<string, { hooks: { command: string; args?: string[] }[] }[]>;
      for (const event of ['UserPromptSubmit', 'PostToolUse', 'Stop']) {
        const entries = (hooks[event] ?? []).flatMap(block => block.hooks).filter(hook => namesHook([hook.command, ...(hook.args ?? [])].join(' '), 'checkpoint'));
        equal(entries.length, 1, `1624: exactly one ${event} checkpoint, compiled ${compiled}`);
        const text = entries.map(hook => [hook.command, ...(hook.args ?? [])].join(' ')).join('');
        check(compiled ? /bin[\\/]library/.test(text) : text.includes('kernel/src/cli.ts'), '1624: correct executable form');
        check(!text.includes('.ps1'), '1624: no script hook');
      }
    }
    const payload = { session_id: w.env.CODEX_THREAD_ID, prompt_id: 'prompt-one', cwd: w.workspace };
    const hook = (name: string, extra: Record<string, unknown> = {}) => w.cli(['hook', 'checkpoint'], JSON.stringify({ ...payload, hook_event_name: name, ...extra }));
    const prompt = hook('UserPromptSubmit'); equal(prompt.exit, 0, '1624: prompt hook');
    check(prompt.stdout.includes('Checkpoint conversation id: claude-hooks') && prompt.stdout.includes('Checkpoint turn id: prompt-one') && prompt.stdout.includes('Checkpoint harness: claude'), '1624: Claude identity reaches context');
    equal(w.cp(['request', 'closeout', '--harness', 'claude', '--turn', 'prompt-one']).exit, 0, '1624: request');
    equal(hook('PostToolUse', { tool_name: 'Bash', tool_use_id: 'fixture-tool', tool_input: { command: 'printf fixture' }, tool_response: 'fixture' }).exit, 0, '1624: tool hook');
    const stopped = hook('Stop', { last_assistant_message: '```closeout\nreports: none: fixture only\nhub alpha: nothing new: no write recorded\n```', stop_hook_active: false });
    equal(stopped.exit, 0, '1624: Stop hook'); equal(JSON.parse(w.cp(['status']).stdout).closeout, 'done', '1624: actual Claude final answer checked');
    equal(w.cp(['request', 'closeout', '--harness', 'claude', '--turn', 'prompt-one']).exit, 0, '1624: unanswered request');
    check(hook('UserPromptSubmit').stdout.includes('request waits'), '1624: same turn retains request');
    const next = hook('UserPromptSubmit', { prompt_id: 'prompt-two' }); equal(next.exit, 0, '1624: next prompt');
    const state = JSON.parse(w.cp(['status']).stdout); equal(state.request, null, '1624: next Claude prompt cancels pending request'); equal(state.closeout, 'none', '1624: interruption never completes closeout');
  } finally { w.dispose(); }
}

async function section1625(): Promise<void> {
  const { createHash } = await import('node:crypto');
  const { planLibraryInit, applyLibraryInit } = await import('../../src/init.ts');
  const w = await checkpointFixture('shared-closeout-skill');
  const hash = (text: string) => createHash('sha256').update(text).digest('hex');
  const seed = (workspace: string, location: string, kind: string) => {
    const folder = path.join(workspace, location, 'save'); fs.mkdirSync(folder, { recursive: true });
    const body = '---\nname: save\ndescription: Fixture old skill.\n---\nOld owned save.\n';
    fs.writeFileSync(path.join(folder, 'SKILL.md'), body);
    if (kind !== 'foreign') fs.writeFileSync(path.join(folder, '.deskpost-managed.json'), JSON.stringify({ schema: 1, files: { 'SKILL.md': [hash(body)] } }));
    if (kind === 'edited') fs.appendFileSync(path.join(folder, 'SKILL.md'), 'Reader addition.\n');
    return folder;
  };
  try {
    for (const kind of ['owned', 'edited', 'foreign']) {
      const workspace = path.join(w.root, kind);
      const init = () => w.cli(['init', workspace, '--registry-root', w.env.LIBRARY_WORKSPACES]);
      equal(init().exit, 0, '1625: initial fixture ' + kind);
      for (const location of ['.claude/skills', '.agents/skills']) {
        for (const skill of ['library-help', 'closeout']) check(fs.existsSync(path.join(workspace, location, skill, 'SKILL.md')), '1625: installed ' + location + '/' + skill);
        seed(workspace, location, kind);
      }
      const ran = init(); equal(ran.exit, 0, '1625: retire ' + kind + ': ' + ran.stderr);
      for (const location of ['.claude/skills', '.agents/skills']) {
        const folder = path.join(workspace, location, 'save');
        equal(fs.existsSync(folder), kind !== 'owned', '1625: save folder fate ' + kind + ' ' + location);
        check(ran.stdout.includes(location + '/save') && ran.stdout.toLowerCase().includes(kind === 'owned' ? 'removed' : 'kept'), '1625: named human line ' + kind);
        if (kind === 'edited') check(fs.readFileSync(path.join(folder, 'SKILL.md'), 'utf8').includes('Reader addition.'), '1625: reader edit retained');
        if (kind === 'foreign') check(!fs.existsSync(path.join(folder, '.deskpost-managed.json')), '1625: foreign save never adopted');
      }
    }
    const folder = seed(w.workspace, '.agents/skills', 'owned');
    const plan = planLibraryInit({ workspacePath: w.workspace, programRoot: PROGRAM_ROOT, registryRoot: w.env.LIBRARY_WORKSPACES });
    check(JSON.stringify(plan.result).includes('removed'), '1625: retirement named in plan');
    fs.writeFileSync(path.join(folder, 'reader.md'), 'Reader work.\n');
    let refused = false; try { applyLibraryInit(plan); } catch { refused = true; }
    check(refused && fs.existsSync(path.join(folder, 'reader.md')), '1625: changed folder refuses stale removal');
    const asked = w.cp(['request', 'closeout', '--harness', 'claude']); equal(asked.exit, 0, '1625: Claude request');
    check(JSON.parse(asked.stdout).prompt.includes('closeout skill'), '1625: Claude uses the shared closeout skill');
    for (const location of ['.agents/skills', '.claude/skills']) {
      const file = path.join(PROGRAM_ROOT, location, 'closeout/SKILL.md');
      const skill = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
      check(skill.includes('checkpoint prepare closeout') && skill.includes('--decided') && skill.includes('tidy-refused') &&
        !skill.includes('ask_first'), '1625: shared automatic tidy workflow ' + location);
    }
  } finally { w.dispose(); }
}

async function section1627(): Promise<void> {
  const { readHookLedger } = await import('../../src/hookledger.ts');
  const w = await checkpointFixture('desk-snapshots');
  const state = path.join(w.workspace, '.claude'), settings = path.join(state, 'settings.local.json');
  const clear = { type: 'command', command: process.execPath, args: [path.join(PROGRAM_ROOT, 'kernel/src/cli.ts'), 'hook', 'compact-clear', '--state-directory', state] };
  fs.writeFileSync(settings, JSON.stringify({ hooks: { PostCompact: [{ hooks: [clear] }], SessionStart: [{ hooks: [clear] }] } }));
  Object.assign(w.env, { DESKPOST_ASSISTANT: 'claude' });
  let prefix = 'mcp__validated-book-reader__';
  const session = 'snapshot-conversation';
  const context = () => {
    const ran = w.cli(['hook', 'desk-context', '--seat', 'first', '--agent-pid', '0', '--reader-tool-prefix', prefix], JSON.stringify({ session_id: session, hook_event_name: 'UserPromptSubmit' }));
    equal(ran.exit, 0, '1627: context hook'); return ran.stdout.trim() ? String(JSON.parse(ran.stdout).hookSpecificOutput?.additionalContext ?? '') : '';
  };
  const letter = (title: string) => {
    const file = w.put('letter.md', 'Fixture letter.\n');
    const ran = w.cli(['capture', 'letters', '--for', 'first', '--why', 'for-seat', '--title', title, '--content-path', file]); equal(ran.exit, 0, '1627: capture letter');
    return String(JSON.parse(ran.stdout).note_page).replace(/^shelf\/letters\/wiki\//, '').replace(/\.md$/, '');
  };
  try {
    const a = context(); check(a.includes('Virtual Desk'), '1627: A sent'); equal(context(), '', '1627: A again withheld');
    equal(w.cli(['desk', 'open', 'book', 'reports', '--location', 'shelf']).exit, 0, '1627: B Desk');
    const b = context(); check(b.includes('reports') && b !== a, '1627: B sent');
    equal(w.cli(['desk', 'close', 'book', 'reports', '--location', 'shelf']).exit, 0, '1627: return to A');
    equal(context(), a, '1627: A after B sent again');
    equal((readHookLedger(state).get(session) ?? []).filter(key => key.startsWith('desk-context:')).length, 1, '1627: only last Desk snapshot retained');
    equal(w.cli(['desk', 'open', 'book', 'letters', '--location', 'shelf']).exit, 0, '1627: open letters');
    const first = letter('First ordinary letter'); check(context().includes('Letters wait'), '1627: first letter served');
    equal(w.cli(['letters', 'close', first, '--note', 'Read fixture.']).exit, 0, '1627: close first letter');
    letter('Replacement ordinary letter'); check(context().includes('Letters wait'), '1627: replacement letter with same count served');
    letter('c9 handback: fixture complete');
    equal(w.cli(['desk', 'close', 'book', 'letters', '--location', 'shelf']).exit, 0, '1627: close letters before handback check');
    const hub = path.join(w.workspace, 'collection/projects/alpha/_project.md');
    fs.writeFileSync(hub, fs.readFileSync(hub, 'utf8').replace(/^## Next[ \t]*\r?$/m, '## Next\n\n- [ ] Run c8: [[projects/alpha/kickoffs/c8]]') + '\n## Repo\n\nFixture repository.\n');
    const ready = context(); check(ready.includes('Handback waits: c9 handback: fixture complete'), '1627: newest handback title'); check(ready.includes('Ready to start: Run c8'), '1627: first pending Run pointer');
    equal(w.cli(['hook', 'compact-clear', '--state-directory', state], JSON.stringify({ hook_event_name: 'PostCompact', session_id: session })).exit, 0, '1627: actual compaction clear');
    check(context().includes('Ready to start: Run c8'), '1627: compaction sends snapshot again');
    Object.assign(w.env, { DESKPOST_ASSISTANT: 'codex' }); prefix = 'mcp__validated_book_reader__';
    check(context().includes('Virtual Desk'), '1627: Codex first snapshot'); equal(context(), '', '1627: Codex unchanged snapshot withheld where clear reaches');
    fs.writeFileSync(settings, JSON.stringify({ hooks: {} }));
    check(context().includes('Virtual Desk'), '1627: Codex repeats without a reachable clear'); check(context().includes('Virtual Desk'), '1627: Codex repeats every prompt without a clear');
    fs.writeFileSync(settings, JSON.stringify({ hooks: { PostCompact: [{ hooks: [clear] }], SessionStart: [{ hooks: [clear] }] } }));
    // Replace only this disposable fixture's serve ledger with an unreadable file slot.
    const ledger = path.join(state, '.hook-served.json'); fs.rmSync(ledger, { force: true }); fs.mkdirSync(ledger);
    check(context().includes('Virtual Desk'), '1627: unreadable ledger sends'); check(context().includes('Virtual Desk'), '1627: unreadable ledger keeps sending');
  } finally { w.dispose(); }
}

async function section1628(): Promise<void> {
  const { ledgerReceipt, LEDGER_WRITERS } = await import('../../src/checkpoint.ts');
  const at = 1;
  const decode = (verb: string, action: string, receipt: unknown) => Reflect.apply(ledgerReceipt, null, [receipt, at, { verb, action }]);
  const filed = (note_page: string | null) => ({ note_page });
  same(decode('postbox', 'check', { filed: [
    filed('shelf/reports/wiki/notes/report'), filed('shelf/letters/wiki/notes/letter'), filed('shelf/letters/wiki/notes/outcome'),
  ] }), { written: true, targets: [
    { kind: 'book', name: 'reports', page: 'notes/report', where: 'shelf', at },
    { kind: 'report', name: 'reports', page: 'notes/report', where: 'shelf', at },
    { kind: 'book', name: 'letters', page: 'notes/letter', where: 'shelf', at },
    { kind: 'book', name: 'letters', page: 'notes/outcome', where: 'shelf', at },
  ] }, '1628: Postbox names a Report, letter and outcome');
  same(decode('postbox', 'check', { filed: [] }), { written: false, targets: [] }, '1628: empty check unchanged');
  same(decode('postbox', 'check', { filed: [filed(null)] }), { written: true, targets: [] }, '1628: null filing unattributed');
  check(LEDGER_WRITERS.shared!.includes('upkeep'), '1628: upkeep is tracked');
  for (const detail of [{ any_seat: true }, { blocks_removed: 1 }]) {
    const receipt = { verdict: 'written', book: 'shared/demo', note: '_deskpost/upkeep/demo.md', shared_library_write: true, ...detail };
    same(decode('shared', 'upkeep', receipt), { written: true, targets: [
      { kind: 'book', name: 'demo', page: 'file:_deskpost/upkeep/demo.md', where: 'shared', at },
    ] }, '1628: upkeep grant or off names a Book file');
  }
}

async function section1629(): Promise<void> {
  const { ledgerReceipt } = await import('../../src/checkpoint.ts');
  const at = 1, workspace = path.resolve('fixture-workspace');
  const reset = { status: 'completed', workspace, target: path.join(workspace, 'notebook', 'first'), rebuilt_files: ['_master-index.md'] };
  const removed = { status: 'deleted', book: 'shelf/demo', files: [{ relative: 'wiki/guide.md' }, { relative: '_catalog-entry.md' }] };
  const described = { status: 'described', book: 'shelf/demo', files: ['shelf/demo/wiki/_book.md', 'shelf/demo/_catalog-entry.md'] };
  const decode = (verb: string, action: string, receipt: unknown) => ledgerReceipt(receipt, at, { verb, action });
  same(decode('reset', '', reset), { written: true, targets: [
    { kind: 'notebook', name: 'notebook', page: 'first/_master-index', at },
  ] }, '1629: reset names the seat index');
  same(decode('reset', '', { ...reset, target: path.join(workspace, 'notebook') }), { written: true, targets: [
    { kind: 'notebook', name: 'notebook', page: '_master-index', at },
  ] }, '1629: reset names the legacy index');
  same(decode('reset', '', { ...reset, target: path.resolve(workspace, '..', 'notebook') }), { written: true, targets: [] }, '1629: reset target outside workspace');
  same(decode('shelf', 'remove', removed), { written: true, targets: [
    { kind: 'book', name: 'demo', page: 'deleted:wiki/guide.md', where: 'shelf', at },
    { kind: 'book', name: 'demo', page: 'deleted:_catalog-entry.md', where: 'shelf', at },
  ] }, '1629: Shelf removal names deleted files');
  same(decode('shelf', 'describe', described), { written: true, targets: [
    { kind: 'book', name: 'demo', page: '_book', where: 'shelf', at },
    { kind: 'book', name: 'demo', page: 'file:_catalog-entry.md', where: 'shelf', at },
  ] }, '1629: Shelf description names the page and entry file');
  for (const [verb, action, receipt] of [['reset', '', reset], ['shelf', 'remove', removed], ['shelf', 'describe', described]] as const) {
    same(decode(verb, action, { ...receipt, status: 'failed' }), { written: false, targets: [] }, '1629: failed ' + verb + ' ' + action);
  }
}

async function section1630(): Promise<void> {
  const { ledgerReceipt } = await import('../../src/checkpoint.ts');
  const at = 1;
  const decode = (verb: string, action: string, receipt: unknown) => ledgerReceipt(receipt, at, { verb, action });
  const publish = { destination: 'shared', publication_complete: true, book_path: 'books/demo/wiki',
    created_records: ['books/demo/wiki/_book.md', 'books/demo/wiki/guide.md'], reused_records: ['books/demo/wiki/reused.md'] };
  const promote = { book: 'shared/demo', verdict: 'written', records: [
    { page: 'books/demo/wiki/guide.md' }, { page: 'books/README.md' },
  ], archive: { moved_note: 'collection/archive/demo/wiki/_moved.md' } };
  const sources = { book: 'shared/demo', verdict: 'written', shared_library_write: true, page: 'books/demo/_sources.md' };
  const target = (page: string, where = 'shared') => ({ kind: 'book', name: 'demo', page, where, at });
  same(decode('publish', '', publish), { written: true, targets: [target('_book'), target('guide')] }, '1630: publish names created pages');
  same(decode('publish', '', { ...publish, destination: 'collection' }), { written: true, targets: [
    target('_book', 'collection'), target('guide', 'collection'),
  ] }, '1630: local publication names collection pages');
  same(decode('publish', '', { ...publish, created_records: [] }), { written: true, targets: [target('Book (completion)')] }, '1630: completed reuse names the Book');
  same(decode('publish', '', { ...publish, publication_complete: false }), { written: true, targets: [] }, '1630: partial publication keeps prior result');
  same(decode('shared', 'promote', promote), { written: true, targets: [
    target('guide'), target('file:/books/README.md'), target('_moved', 'collection'),
  ] }, '1630: promotion names pages, catalog file and move note');
  same(decode('shared', 'promote', { ...promote, records: [], archive: 'already archived' }), { written: true, targets: [target('Book (completion)')] }, '1630: promotion completion names the Book');
  same(decode('shared', 'promote', { ...promote, verdict: undefined }), { written: false, targets: [] }, '1630: unfinished promotion');
  same(decode('shared', 'sources', sources), { written: true, targets: [target('file:_sources.md')] }, '1630: shared sources file');
  same(decode('shared', 'sources', { ...sources, verdict: undefined }), { written: false, targets: [] }, '1630: unfinished sources');
  same(decode('shared', 'add-page', { ...sources, page: 'books/demo/wiki/_sources.md' }), { written: true, targets: [
    target('_sources'),
  ] }, '1630: wiki page is distinct from the sources file');
}

async function section1631(): Promise<void> {
  const w = await checkpointFixture('named-target');
  const checkTarget = (detail: string, expectedGap?: string, kind: 'book' | 'hub' = 'book') => {
    const book = kind === 'book' ? 'updated ' + detail : 'nothing new: fixture only';
    const hub = kind === 'hub' ? 'updated ' + detail : 'nothing new: fixture only';
    const answer = '```closeout\nreports: none: fixture only\nbook demo: ' + book + '\nhub alpha: ' + hub + '\n```';
    const result = w.cp(['check', 'closeout'], answer);
    equal(result.exit, 0, '1631: check ' + detail + ': ' + result.stderr);
    const checked = JSON.parse(result.stdout);
    equal(checked.closeout, expectedGap ? 'gaps' : 'done', '1631: verdict for ' + detail);
    same(checked.gaps, expectedGap ? [expectedGap] : [], '1631: gaps for ' + detail);
  };
  const request = () => {
    const result = w.cp(['request', 'closeout']);
    equal(result.exit, 0, '1631: request: ' + result.stderr);
    return JSON.parse(result.stdout);
  };
  try {
    equal(w.cli(['shelf', 'new', 'demo', '--title', 'Demo', '--summary', 'Fixture.']).exit, 0, '1631: create Shelf Book');
    equal(w.cli(['desk', 'open', 'book', 'demo', '--location', 'shelf']).exit, 0, '1631: open Shelf Book');
    w.conversation('named-target-describe');
    const described = w.gated(['shelf', 'describe', 'demo', '--summary', 'Revised fixture.']);
    equal(described.exit, 0, '1631: describe: ' + described.stderr);
    const line = String(request().prompt).split('\n').find(row => row.includes('Recorded write: book demo@shelf file:'));
    equal(line?.trim(), 'Recorded write: book demo@shelf file:_catalog-entry.md.', '1631: prompt names the actual file');
    if (line) checkTarget(line.trim().replace('Recorded write: book demo@shelf ', ''));

    const cases = [
      ['guide', ['guide', '`guide`', '`guide.md`', 'guide; revised', 'shelf/demo/wiki/guide.md']],
      ['_project', ['`_project.md`', '_project: Now refreshed', '_project(Now, Next)']],
      ['file:_sources.md', ['file:_sources.md', '`file:_sources.md`', 'file:_sources.md, revised']],
      ['deleted:wiki/old.md', ['deleted:wiki/old.md', '`deleted:wiki/old.md`']],
      ['Book (completion)', ['Book (completion)', '`Book (completion)`']],
      ['file:/books/README.md', ['file:/books/README.md', '`file:/books/README.md`']],
    ] as const;
    const ledgerRoot = path.join(w.workspace, 'internal/checkpoints/ledger');
    const tryTarget = (page: string, detail: string, id: number, expectedGap?: string, kind: 'book' | 'hub' = 'book') => {
      const conversation = 'named-target-' + id;
      w.conversation(conversation);
      const record = { schema: 1, entry: 'fixture-write', at: Date.now(), verb: 'book', action: 'add-page',
        mode: null, seat: 'first', claude_session: conversation, codex_thread: conversation };
      const target = kind === 'hub' ? { kind, name: 'alpha' } : { kind, name: 'demo', where: 'shelf' };
      fs.writeFileSync(path.join(ledgerRoot, conversation + '.jsonl'), [
        { ...record, state: 'started' },
        { ...record, state: 'committed', targets: [{ ...target, page, at: record.at }] },
      ].map(row => JSON.stringify(row)).join('\n') + '\n');
      request();
      checkTarget(detail, expectedGap, kind);
    };
    let id = 0;
    for (const [page, details] of cases) {
      for (const detail of details) tryTarget(page, detail, ++id);
    }
    tryTarget('_project', '`_project.md`', ++id, undefined, 'hub');
    for (const [page, detail] of [
      ['file:_sources.md', 'file'], ['Book (completion)', 'Book'], ['file:_sources.md', 'file:_sources'],
      ['file:_sources.md', '`file:_sources`'], ['guide', 'unwritten'], ['guide', 'guide.other'],
    ] as const) {
      tryTarget(page, detail, ++id, 'Book demo (shelf): named page does not match a successful write.');
    }
  } finally { w.dispose(); }
}

async function section1632(): Promise<void> {
  const fixture = refusalFixture('c233-1632-');
  try {
    const workspace = path.join(fixture.root, 'lib');
    equal(fixture.run(['init', workspace, '--registry-root', fixture.env.LIBRARY_WORKSPACES]).exit, 0, '1632: create Library');
    const statePath = path.join(workspace, 'internal', 'postbox', 'state.json');
    fs.mkdirSync(path.dirname(statePath), { recursive: true });
    const noteTools = ['bm_list', 'bm_read', 'bm_write', 'bm_move'];
    const projectTools11 = ['bm_project_list', 'bm_project_create'];

    function result(tools: string[], cachedMissing: string[]) {
      fs.writeFileSync(statePath, JSON.stringify({
        schema: 1,
        url: 'http://127.0.0.1:9/mcp',
        project_name: 'deskpost',
        project_id: 'aaaaaaaa-1111-4aaa-8aaa-aaaaaaaaaaaa',
        library_id: 'bbbbbbbb-2222-4bbb-8bbb-bbbbbbbbbbbb',
        library_card: 'Home',
        server_tools_utc: '2026-12-07T20:00:00Z',
        server_tools: tools,
        server_tools_missing: cachedMissing,
      }));
      const run = fixture.run(['doctor', '--json', '--workspace', workspace]);
      const checks = JSON.parse(run.stdout).library_checks as { check: string; status: string; detail: string }[];
      return checks.find(row => row.check === 'postbox.server-tools');
    }

    equal(result([...noteTools, 'bm_project'], [])?.status, 'pass', '1632: Basic Memory 1.0 passes');
    equal(result([...noteTools, ...projectTools11], ['bm_project'])?.status, 'pass', '1632: Basic Memory 1.1 passes with an old missing-tool cache');
    const incomplete = result([...noteTools, 'bm_project_list'], []);
    equal(incomplete?.status, 'warn', '1632: neither project form is complete');
    check(incomplete?.detail.includes('it lacks bm_project, bm_project_create') ?? false,
      '1632: warning names the missing project tools');
    const missingNote = result([...noteTools.filter(tool => tool !== 'bm_move'), ...projectTools11], []);
    equal(missingNote?.status, 'warn', '1632: a missing note tool warns on Basic Memory 1.1');
    check(missingNote?.detail.endsWith('it lacks bm_move.') ?? false, '1632: warning names the missing note tool');
  } finally { fixture.dispose(); }
}

async function section1640(): Promise<void> {
  const { spawn } = await import('node:child_process');
  const { createHash } = await import('node:crypto');
  const w = refusalFixture('c175-1640-'), workspace = path.join(w.root, 'ws'), storage = path.join(w.root, 'server');
  let server: ReturnType<typeof spawn> | null = null;
  const put = (relative: string, text: string) => { const file = path.join(w.root, relative); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); return file; };
  const cli = (args: string[]) => runCli([...args, '--workspace', workspace], { cwd: w.root, env: w.env });
  try {
    equal(w.run(['init', workspace, '--registry-root', w.env.LIBRARY_WORKSPACES]).exit, 0, '1640: init');
    equal(cli(['hub', 'new', 'alpha', '--title', 'Alpha']).exit, 0, '1640: Hub');
    equal(cli(['seat', 'start', 'first', '--project', 'alpha', '--no-launch']).exit, 0, '1640: seat');
    put('server/books/README.md', '# Books\n\n## Open a Book\n');
    put('server/projects/README.md', '# Projects\n\n## Projects\n');
    put('server/books/demo/wiki/_book.md', '# Demo\n\n## Purpose\n\nShared fixture.\n');
    const body = '# Guide\n\nThe distinctive c175 needle is here.\n';
    put('server/books/demo/wiki/guide.md', body);
    const port = path.join(w.root, 'server.port');
    server = spawn(process.execPath, [path.join(HERE, 'fake-basic-memory.ts'), storage, port], { stdio: 'ignore', windowsHide: true });
    const until = Date.now() + 15000;
    while (!fs.existsSync(port) || !fs.readFileSync(port, 'utf8').trim()) {
      if (Date.now() > until) throw Error('1640: stand-in server did not start');
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    const url = 'http://127.0.0.1:' + fs.readFileSync(port, 'utf8').trim() + '/mcp';
    // The same legacy Basic Memory shape section 36's basicMemoryWorkspace constructs.
    const markerFile = path.join(workspace, '.library/workspace.json');
    const marker = JSON.parse(fs.readFileSync(markerFile, 'utf8'));
    marker.backend = 'basic-memory'; marker.collection_id = 'aaaaaaaa-1111-4aaa-8aaa-aaaaaaaaaaaa';
    fs.writeFileSync(markerFile, JSON.stringify(marker));
    put('ws/.claude/.library-mcp-url', url); put('ws/.claude/.library-project', marker.collection_id);
    // Remove this fixture's first registration so this measures what Basic Memory init selects.
    fs.rmSync(path.join(workspace, '.mcp.json'));
    equal(w.run(['init', workspace, '--registry-root', w.env.LIBRARY_WORKSPACES]).exit, 0, '1640: Basic Memory init');
    const reader = JSON.parse(fs.readFileSync(path.join(workspace, '.mcp.json'), 'utf8')).mcpServers['validated-book-reader'];
    console.log('1640 registered reader: ' + JSON.stringify(reader));
    const kernel = !/powershell|pwsh|\.ps1/i.test(JSON.stringify(reader));
    check(kernel, '1640: Basic Memory init registers the kernel reader');
    if (!kernel) return;
    put('ws/.claude/seats/first/.open-books', 'books/demo\n');
    const requests = [
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'c175', version: '1' } } },
      { jsonrpc: '2.0', method: 'notifications/initialized' },
      { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'read_open_book_page', arguments: { slug: 'demo', page: 'guide' } } },
      { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'search_open_books', arguments: { query: 'distinctive c175 needle' } } },
    ].map(request => JSON.stringify(request)).join('\n') + '\n';
    const served = spawnSync(reader.command, reader.args, { cwd: workspace, input: requests, encoding: 'utf8', timeout: 30000, windowsHide: true,
      env: { ...process.env, ...w.env, LIBRARY_SEAT: 'first', CLAUDE_PID: '' } });
    const messages = (served.stdout ?? '').split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line));
    const page = messages.find(row => row.id === 2)?.result;
    const search = messages.find(row => row.id === 3)?.result;
    check(page?.isError === false && page.content?.[0]?.text === body, '1640: shared page text through registered stdio reader: ' + JSON.stringify(page));
    check(JSON.stringify(page).includes(createHash('sha256').update(body).digest('hex')), '1640: shared page SHA256');
    check(search?.isError === false && JSON.stringify(search).includes('guide') && JSON.stringify(search).includes('distinctive c175 needle'), '1640: shared full-text hit through registered stdio reader: ' + JSON.stringify(search));
    equal(served.status, 0, '1640: registered reader exits cleanly: ' + served.stderr);
  } catch (error) { failures.push('1640: ' + (error as Error).message); }
  finally { if (server !== null) { server.kill(); await new Promise(resolve => server!.once('exit', resolve)); } w.dispose(); }
}


async function section1641(): Promise<void> {
  const { librariesServedByRoot } = await import('../../src/installs.ts');
  const { planRefreshes, refreshServed, requireSafeRegistrationSwitch, setupApply, REFRESH_APPROVAL } = await import('../../src/setup.ts');
  const w = refusalFixture('c175-1641-');
  const root = path.join(w.root, 'install'), current = path.join(root, 'current'), version = '0.0.1';
  const put = (file: string, text: string) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };
  const script = (program: string, name: string) => ({ command: 'powershell.exe', args: ['-NoProfile', '-File', path.join(program, '.claude', name).replace(/\\/g, '/')] });
  try {
    put(path.join(current, 'bin/library.exe'), 'MZ'); put(path.join(current, 'bin/library'), 'fixture');
    put(path.join(root, 'current.json'), JSON.stringify({ schema: 1, version }));
    const alpha = path.join(w.root, 'alpha'), beta = path.join(w.root, 'beta'), foreign = path.join(w.root, 'foreign');
    const gamma = path.join(w.root, 'gamma'), elsewhere = path.join(w.root, 'elsewhere');
    for (const workspace of [alpha, beta, foreign, gamma, elsewhere]) equal(w.run(['init', workspace, '--registry-root', w.env.LIBRARY_WORKSPACES]).exit, 0, '1641: init fixture');
    // These are fixture registrations from an older release, with no kernel registration left.
    for (const workspace of [alpha, beta, foreign, gamma, elsewhere]) {
      for (const relative of ['.claude/settings.json', '.claude/settings.local.json', '.codex/hooks.json', '.mcp.json']) put(path.join(workspace, relative), '{}');
      put(path.join(workspace, '.codex/config.toml'), '# Managed by `library init`. Re-run it after moving the program; edits here are replaced.\n');
    }
    put(path.join(alpha, '.claude/settings.local.json'), JSON.stringify({ hooks: { PreToolUse: [{ hooks: [script(current, 'hooks/Guard-ShelfBookRead.ps1')] }] } }));
    const workspaceAdapter = { command: 'powershell.exe', args: ['-NoProfile', '-File', '.claude/adapters/Validated-BookReader.ps1'] };
    put(path.join(alpha, '.mcp.json'), JSON.stringify({ mcpServers: { 'validated-book-reader': workspaceAdapter } }));
    put(path.join(alpha, '.codex/config.toml'), '# Managed by `library init`. Re-run it after moving the program; edits here are replaced.\n[mcp_servers.validated-book-reader]\ncommand = "powershell.exe"\nargs = ' + JSON.stringify(workspaceAdapter.args) + '\n');
    put(path.join(alpha, '.codex/hooks.json'), JSON.stringify({ hooks: { PreToolUse: [{ hooks: [script(current, 'hooks/Guard-BasicMemoryRead.ps1')] }] } }));
    const old = path.join(root, 'versions/0.0.0');
    const adapter = script(old, 'adapters/Validated-BookReader.ps1');
    put(path.join(beta, '.codex/config.toml'), '# Managed by `library init`. Re-run it after moving the program; edits here are replaced.\n[mcp_servers.validated-book-reader]\ncommand = "powershell.exe"\nargs = ' + JSON.stringify(adapter.args) + '\n');
    put(path.join(foreign, '.claude/settings.local.json'), JSON.stringify({ hooks: { Stop: [{ hooks: [script(path.join(w.root, 'reader-program'), 'hooks/notify.ps1')] }] } }));
    // A Codex hook whose only binding is `commandWindows`, into this install's old version, and the same into another install.
    const windowsOnly = (program: string) => JSON.stringify({ hooks: { PreToolUse: [{ matcher: 'shell', hooks: [{ type: 'command',
      commandWindows: `powershell.exe -NoProfile -ExecutionPolicy Bypass -File "${path.join(program, '.claude', 'hooks', 'Guard-BasicMemoryRead.ps1').replace(/\\/g, '/')}"` }] }] } });
    put(path.join(gamma, '.codex/hooks.json'), windowsOnly(old));
    put(path.join(elsewhere, '.codex/hooks.json'), windowsOnly(path.join(w.root, 'other-install', 'versions', '0.0.0')));
    // `commandWindows` is its own view (s228 row 1): beside a blank `command`, and beside an `args` that belongs to no view.
    const delta = path.join(w.root, 'delta'), epsilon = path.join(w.root, 'epsilon');
    for (const workspace of [delta, epsilon]) {
      equal(w.run(['init', workspace, '--registry-root', w.env.LIBRARY_WORKSPACES]).exit, 0, '1641: init fixture');
      for (const relative of ['.claude/settings.json', '.claude/settings.local.json', '.codex/hooks.json', '.mcp.json']) put(path.join(workspace, relative), '{}');
      put(path.join(workspace, '.codex/config.toml'), '# Managed by `library init`. Re-run it after moving the program; edits here are replaced.\n');
    }
    const withBeside = (extra: Record<string, unknown>) => { const tree = JSON.parse(windowsOnly(old)); Object.assign(tree.hooks.PreToolUse[0].hooks[0], extra); return JSON.stringify(tree); };
    put(path.join(delta, '.codex/hooks.json'), withBeside({ command: '' }));
    put(path.join(epsilon, '.codex/hooks.json'), withBeside({ args: ['--carried'] }));
    const { libraryScriptRegistrations } = await import('../../src/installs.ts');
    for (const workspace of [delta, epsilon]) {
      const rows = libraryScriptRegistrations(workspace);
      check(rows.length === 1 && /Guard-BasicMemoryRead\.ps1$/.test(rows[0]!.file), '1641: commandWindows read as its own view in ' + path.basename(workspace) + ': ' + JSON.stringify(rows));
    }
    // The same script through `command` and `commandWindows` is one registration.
    const twice = path.join(w.root, 'twice');
    const both = JSON.parse(windowsOnly(old)); const bothEntry = both.hooks.PreToolUse[0].hooks[0]; bothEntry.command = bothEntry.commandWindows;
    put(path.join(twice, '.codex/hooks.json'), JSON.stringify(both));
    equal(libraryScriptRegistrations(twice).length, 1, '1641: one script through both fields is one registration');
    const scriptWarning = (workspace: string) => (JSON.parse(w.run(['doctor', '--workspace', workspace, '--json']).stdout).library_checks as { check: string; status: string; detail: string }[])
      .find(row => row.check === 'workspace.powershell-registrations' && row.status === 'warn')?.detail ?? '';
    check(scriptWarning(gamma).includes('.codex/hooks.json') && scriptWarning(gamma).includes(`deskpost init ${gamma}`), '1641: doctor names the commandWindows script and its repair');
    const found = librariesServedByRoot(root, w.env.LIBRARY_WORKSPACES).served;
    same(found.sort(), [alpha, beta, gamma, delta, epsilon].sort(), '1641: current scripts, version-only Codex adapter and commandWindows-only hooks are served; foreign script and other install excluded');
    const entries = planRefreshes(found, PROGRAM_ROOT, current, w.env.LIBRARY_WORKSPACES);
    check(entries.length === 5 && entries.every(entry => entry.decision === 'refresh'), '1641: every script-only Library can refresh: ' + JSON.stringify(entries.map(entry => entry.reason)));
    const candidate = path.join(w.root, 'release-without-scripts');
    fs.mkdirSync(candidate);
    const approved = entries.flatMap(entry => entry.plan ? [entry.plan] : []);
    const oldPointer = fs.readFileSync(path.join(root, 'current.json'));
    const blocked = (plans: typeof approved, target: string) => {
      let refusal = '';
      try { requireSafeRegistrationSwitch(root, candidate, plans, w.env.LIBRARY_WORKSPACES); }
      catch (error) { refusal = String(error); }
      check(refusal.includes(target) && refusal.includes(`deskpost init "${target}"`), '1641: refusal names the workspace and repair: ' + refusal);
      check(!refusal.includes(foreign) && !refusal.includes(elsewhere), '1641: foreign and reader-owned scripts are outside this switch');
      same([...fs.readFileSync(path.join(root, 'current.json'))], [...oldPointer], '1641: refusal leaves version metadata byte-identical');
    };
    blocked([], alpha);
    blocked(approved.filter(plan => plan.workspace !== beta), beta);
    requireSafeRegistrationSwitch(root, candidate, approved, w.env.LIBRARY_WORKSPACES);
    const conflicting = path.join(gamma, '.codex/hooks.json');
    const initial = fs.readFileSync(conflicting);
    fs.appendFileSync(conflicting, '\n');
    blocked(approved, gamma);
    fs.writeFileSync(conflicting, initial);
    // The approval is written by setup's own apply, beside the plan in `.pending`, on every platform (s228 row 2); the
    // receipt then holds that file's text, as the installer's commit records it (install.ts, `refresh_pending`).
    const pendingFolder = path.join(root, '.pending');
    setupApply({ schema: 1, operation: 'Plan a Deskpost setup', answers: { schema: 1, version, install_root: root, kept_libraries: [], make_default: false } as unknown as SetupAnswers,
      library: null, register: null, refresh: entries }, pendingFolder);
    const approvalText = fs.readFileSync(path.join(pendingFolder, REFRESH_APPROVAL), 'utf8');
    put(path.join(root, 'install-receipt.json'), JSON.stringify({ schema: 1, owned: [], pending: null, refresh_pending: approvalText }));
    fs.rmSync(pendingFolder, { recursive: true, force: true });
    const refreshed = refreshServed(root, PROGRAM_ROOT, w.env.LIBRARY_WORKSPACES);
    const visited = (refreshed.value.refresh as { libraries: { workspace: string; status: string }[] }).libraries;
    check(visited.length === 5 && visited.every(row => row.status === 'refreshed'), '1641: approved refresh brings every Library up to date: ' + JSON.stringify(visited));
    for (const workspace of [alpha, beta, gamma, delta, epsilon]) for (const relative of ['.claude/settings.json', '.claude/settings.local.json', '.codex/hooks.json', '.mcp.json']) {
      const text = fs.readFileSync(path.join(workspace, relative), 'utf8');
      const registrations = JSON.stringify(JSON.parse(text), (key, value) => key === 'matcher' ? undefined : value);
      check(!/powershell|\.ps1/i.test(registrations), '1641: refresh removes old registrations from ' + workspace + '/' + relative);
    }
    for (const workspace of [alpha, beta, gamma, delta, epsilon]) {
      const text = fs.readFileSync(path.join(workspace, '.codex/config.toml'), 'utf8').split(/\r?\n/).filter(line => !line.trim().startsWith('#')).join('\n');
      check(!/powershell|\.ps1/i.test(text), '1641: refresh replaces Codex reader');
    }
    // The migrated Library runs the kernel in each harness, and doctor's warning has cleared.
    const gammaReader = JSON.parse(fs.readFileSync(path.join(gamma, '.mcp.json'), 'utf8')).mcpServers['validated-book-reader'];
    check(/[\\/]bin[\\/]library(\.exe)?$/i.test(gammaReader?.command ?? '') && gammaReader.args[0] === 'mcp', '1641: refreshed reader is the kernel binary: ' + JSON.stringify(gammaReader));
    const gammaHooks = JSON.parse(fs.readFileSync(path.join(gamma, '.codex/hooks.json'), 'utf8')).hooks;
    check(JSON.stringify(gammaHooks).includes('bin/library') && JSON.stringify(gammaHooks).includes(' hook '), '1641: refreshed Codex hooks run the kernel');
    // Doctor's row is there and passes: a missing row is no cleared warning (s228 row 2).
    for (const workspace of [alpha, beta, gamma, delta, epsilon]) same(registrationRows(w, workspace), ['pass'], '1641: exactly one passing registration row after the refresh in ' + path.basename(workspace));
    // A refused or kept Library is left byte for byte and carries the existing finish command.
    const bytes = (workspace: string) => ['.claude/settings.json', '.claude/settings.local.json', '.codex/hooks.json', '.codex/config.toml', '.mcp.json']
      .map(relative => fs.readFileSync(path.join(workspace, relative), 'utf8')).join('\u0000');
    const foreignBefore = bytes(foreign), elsewhereBefore = bytes(elsewhere);
    const approval = { ...JSON.parse(approvalText), libraries: [{ workspace: foreign, decision: 'refused', reason: 'fixture foreign hook', writes: [], directories: [] }], kept: [elsewhere] };
    put(path.join(root, 'install-receipt.json'), JSON.stringify({ schema: 1, owned: [], pending: null, refresh_pending: approval }));
    const kept = refreshServed(root, PROGRAM_ROOT, w.env.LIBRARY_WORKSPACES);
    check(kept.humanText.includes(`deskpost init ${foreign}`), '1641: refused Library keeps its repair line');
    check(kept.humanText.includes(`Kept as it is: ${elsewhere}`) && kept.humanText.includes(`deskpost init ${elsewhere}`), '1641: kept Library is named with its repair line');
    check(bytes(foreign) === foreignBefore && bytes(elsewhere) === elsewhereBefore, '1641: refused and kept Libraries keep their bytes');

    if (process.platform === 'linux') {
      // Take the shell route directly from the release before migration to the release without scripts.
      const { createHash } = await import('node:crypto');
      const shellRoot = path.join(w.root, 'shell-install');
      const beforeMigration = path.join(shellRoot, 'versions/0.0.1');
      const migration = path.join(shellRoot, 'versions/0.0.2');
      const candidateVersion = path.join(shellRoot, 'versions/0.0.3');
      const shellCurrent = path.join(shellRoot, 'current');
      const record = path.join(shellRoot, 'current.json');
      const legacy = path.join(w.root, 'shell-legacy');
      const legacyHook = path.join(legacy, '.claude/settings.local.json');
      const release = path.join(w.root, 'shell-release');
      const unpacked = path.join(w.root, 'release-0.0.3');
      const platform = 'linux-' + (process.arch === 'x64' ? 'x64' : 'arm64');
      const tuple = { platform, plugin_version: '0.0.3', binary_version: '0.0.3', workspace_schema: 1, compiled: true };
      const archive = path.join(release, `deskpost-0.0.3-${platform}.zip`);
      const legacyTree = (tree: string, version: string) => {
        const releaseTuple = { ...tuple, plugin_version: version, binary_version: version };
        put(path.join(tree, 'release.json'), JSON.stringify(releaseTuple));
        put(path.join(tree, 'bin/library'), [
          '#!/bin/sh',
          'case "$1" in',
          `  --version) printf '%s\\n' '${JSON.stringify(releaseTuple)}' ;;`,
          '  doctor) exec "$DESKPOST_TEST_NODE" "$DESKPOST_TEST_CLI" "$@" ;;',
          "  *) echo 'setup --plan needs --answers <file>, --resources <program tree> and --out <file>.' >&2; exit 1 ;;",
          'esac',
          '',
        ].join('\n'));
        fs.chmodSync(path.join(tree, 'bin/library'), 0o755);
        put(path.join(tree, '.claude/hooks/Guard-ShelfBookRead.ps1'), '');
        put(path.join(tree, '.claude/adapters/Validated-BookReader.ps1'), '');
      };
      legacyTree(beforeMigration, '0.0.1');
      fs.symlinkSync(beforeMigration, shellCurrent, 'dir');
      put(record, JSON.stringify({ schema: 1, version: '0.0.1', previous: '', archive_sha256: 'fixture archive' }) + '\n');
      equal(w.run(['init', legacy, '--registry-root', w.env.LIBRARY_WORKSPACES]).exit, 0, '1641 shell: init a registered Library');
      const legacyText = JSON.stringify({ hooks: { PreToolUse: [{ hooks: [script(shellCurrent, 'hooks/Guard-ShelfBookRead.ps1')] }] } });
      put(legacyHook, legacyText);
      const originalRecord = fs.readFileSync(record);
      check(!fs.existsSync(migration), '1641 shell: the intervening release is absent');

      // The fixture supplies the release tuple and delegates the guard to the actual setup verb.
      put(path.join(unpacked, 'release.json'), JSON.stringify(tuple));
      put(path.join(unpacked, 'bin/library'), [
        '#!/bin/sh',
        'case "$1" in',
        `  --version) printf '%s\\n' '${JSON.stringify(tuple)}' ;;`,
        '  doctor) exit 0 ;;',
        '  *) exec "$DESKPOST_TEST_NODE" "$DESKPOST_TEST_CLI" "$@" ;;',
        'esac',
        '',
      ].join('\n'));
      fs.mkdirSync(release);
      const packed = spawnSync('python3', ['-m', 'zipfile', '-c', archive, path.basename(unpacked)], {
        cwd: w.root, env: { ...process.env, ...w.env }, encoding: 'utf8', timeout: 30000,
      });
      if (packed.status !== 0) throw new Error('could not pack the Linux fixture archive: ' + (packed.stderr || packed.error));
      put(path.join(release, 'SHA256SUMS'), createHash('sha256').update(fs.readFileSync(archive)).digest('hex') + '  ' + path.basename(archive) + '\n');
      const runShell = (rollback = false) => spawnSync('sh', [path.join(PROGRAM_ROOT, 'install.sh')], {
        cwd: w.root,
        env: {
          ...process.env, ...w.env, DESKPOST_RELEASE: release, DESKPOST_INSTALL_ROOT: shellRoot,
          DESKPOST_BIN_DIR: path.join(w.root, 'shell-bin'), DESKPOST_WORKSPACE: '', DESKPOST_PLUGIN: '0',
          DESKPOST_ROLLBACK: rollback ? '1' : '0', DESKPOST_TEST_NODE: process.execPath, DESKPOST_TEST_CLI: path.join(PROGRAM_ROOT, 'kernel/src/cli.ts'),
        },
        encoding: 'utf8', timeout: 30000,
      });
      const refused = runShell();
      const said = `${refused.stdout ?? ''}\n${refused.stderr ?? ''}`;
      equal(refused.status, 1, '1641 shell: direct upgrade with a kept script registration is refused: ' + said);
      check(said.includes(`deskpost init "${legacy}"`), '1641 shell: refusal names the Library and repair');
      equal(fs.readlinkSync(shellCurrent), beforeMigration, '1641 shell: current still points to the old version');
      check(fs.readFileSync(record).equals(originalRecord), '1641 shell: refusal leaves current.json byte-identical');
      check(!fs.existsSync(candidateVersion), '1641 shell: refusal happens before the new version is placed');
      equal(fs.readFileSync(legacyHook, 'utf8'), legacyText, '1641 shell: refusal preserves the existing registration');

      put(legacyHook, '{}');
      const offline = path.join(w.root, 'shell-offline');
      equal(w.run(['init', offline, '--registry-root', w.env.LIBRARY_WORKSPACES]).exit, 0, '1641 shell: register a Library that goes offline');
      fs.renameSync(offline, offline + '-moved');
      const unavailable = runShell();
      equal(unavailable.status, 1, '1641 shell: refuses an unreachable registered Library');
      check(unavailable.stderr.includes(offline) && unavailable.stderr.includes('could not be reached'), '1641 shell: refuses with the unreachable Library named');
      equal(fs.readlinkSync(shellCurrent), beforeMigration, '1641 shell: unavailable Library leaves current unchanged');
      check(fs.readFileSync(record).equals(originalRecord), '1641 shell: unavailable Library leaves current.json byte-identical');
      fs.renameSync(offline + '-moved', offline);
      const upgraded = runShell();
      equal(upgraded.status, 0, '1641 shell: direct upgrade succeeds when the registration is gone: ' + upgraded.stderr);
      equal(fs.readlinkSync(shellCurrent), candidateVersion, '1641 shell: current points straight to the new version');
      equal(JSON.parse(fs.readFileSync(record, 'utf8')).previous, '0.0.1', '1641 shell: rollback metadata keeps the before-migration version');
      check(!fs.existsSync(migration), '1641 shell: successful upgrade skipped the intervening release');
      const upgradedRecord = fs.readFileSync(record);
      fs.renameSync(offline, offline + '-moved');
      const unreachableRollback = runShell(true);
      check(unreachableRollback.status === 1 && unreachableRollback.stderr.includes(offline), '1641 shell: rollback names an unreachable Library and refuses');
      equal(fs.readlinkSync(shellCurrent), candidateVersion, '1641 shell: unavailable Library leaves the rollback link unchanged');
      check(fs.readFileSync(record).equals(upgradedRecord), '1641 shell: unavailable Library leaves the rollback record unchanged');
      fs.renameSync(offline + '-moved', offline);
      const rolledBack = runShell(true);
      equal(rolledBack.status, 0, '1641 shell: rollback to the script-bearing version succeeds: ' + rolledBack.stderr);
      equal(fs.readlinkSync(shellCurrent), beforeMigration, '1641 shell: rollback activates the script-bearing version');
      const later = path.join(w.root, 'shell-while-rolled-back');
      equal(w.run(['init', later, '--registry-root', w.env.LIBRARY_WORKSPACES]).exit, 0, '1641 shell: register a Library while rolled back');
      put(path.join(later, '.claude/settings.local.json'), legacyText);
      const rolledBackRecord = fs.readFileSync(record);
      const rollForward = runShell(true);
      equal(rollForward.status, 1, '1641 shell: rolling forward through rollback refuses the new registration');
      check(rollForward.stderr.includes(later), '1641 shell: forward refusal names the Library initialized during rollback');
      equal(fs.readlinkSync(shellCurrent), beforeMigration, '1641 shell: forward refusal preserves current');
      check(fs.readFileSync(record).equals(rolledBackRecord), '1641 shell: forward refusal preserves current.json');

      const oldest = path.join(shellRoot, 'versions/0.0.0');
      legacyTree(oldest, '0.0.0');
      put(record, JSON.stringify({ schema: 1, version: '0.0.1', previous: '0.0.0', archive_sha256: 'fixture archive' }));
      const legacyRecord = fs.readFileSync(record);
      fs.renameSync(offline, offline + '-moved');
      const legacyOffline = runShell(true);
      check(legacyOffline.status === 1 && legacyOffline.stderr.includes(offline), '1641 shell: a rollback between old releases also names an offline Library');
      fs.renameSync(offline + '-moved', offline);
      const oldHook = path.join(oldest, '.claude/hooks/Guard-ShelfBookRead.ps1');
      fs.unlinkSync(oldHook);
      const missingScript = runShell(true);
      check(missingScript.status === 1 && missingScript.stderr.includes('Guard-ShelfBookRead.ps1'), '1641 shell: old-to-old rollback refuses a missing script');
      equal(fs.readlinkSync(shellCurrent), beforeMigration, '1641 shell: old-to-old refusals preserve current');
      check(fs.readFileSync(record).equals(legacyRecord), '1641 shell: old-to-old refusals preserve current.json');
      put(oldHook, '');
      const legacyRollback = runShell(true);
      equal(legacyRollback.status, 0, '1641 shell: rollback works between two older script-bearing releases: ' + legacyRollback.stderr);
      equal(fs.readlinkSync(shellCurrent), oldest, '1641 shell: old-to-old rollback activates the target');
    }

    // The compiled installer arm needs both an actual prior release and the release under test.
    const tree = releaseTreeUnderTest();
    const previousTree = process.env['LIBRARY_SELFTEST_SCRIPT_BEARING_TREE'];
    if (process.platform !== 'win32') console.log('SKIP 1641 installer arm: the installer commit path runs on Windows only');
    else if (tree === null) console.log('SKIP 1641 installer arm: requires the Windows compiled release tree under test (LIBRARY_SELFTEST_KERNEL naming its bin/library.exe)');
    else if (!previousTree) console.log('SKIP 1641 installer arm: LIBRARY_SELFTEST_SCRIPT_BEARING_TREE must name an extracted Windows release with the legacy reader');
    else await installerRefreshArm(w, tree, previousTree);
  } catch (error) { failures.push('1641: ' + (error as Error).message); }
  finally { w.dispose(); }
}

/** Doctor's `workspace.powershell-registrations` rows for one Library, by status. */
function registrationRows(w: ReturnType<typeof refusalFixture>, workspace: string): string[] {
  return (JSON.parse(w.run(['doctor', '--workspace', workspace, '--json']).stdout).library_checks as { check: string; status: string }[])
    .filter(row => row.check === 'workspace.powershell-registrations').map(row => row.status);
}

/** The compiled release tree this suite runs from, on Windows: the folder above `bin/library.exe` holding `release.json`. */
function releaseTreeUnderTest(): string | null {
  if (process.platform !== 'win32' || KERNEL_COMMAND.length !== 1 || !/\.exe$/i.test(KERNEL_COMMAND[0]!)) return null;
  const tree = path.dirname(path.dirname(path.resolve(KERNEL_COMMAND[0]!)));
  return fs.existsSync(path.join(tree, 'release.json')) ? tree : null;
}

/** 1641's Windows arm: a working script registration, interruption, refusal, and a successful upgrade. */
async function installerRefreshArm(w: ReturnType<typeof refusalFixture>, tree: string, previousTree: string): Promise<void> {
  const { createHash } = await import('node:crypto');
  const { newCodexHooksDocument } = await import('../../src/init.ts');
  const { libraryScriptRegistrations } = await import('../../src/installs.ts');
  const prog = path.join(w.root, 'prog'), zeta = path.join(w.root, 'zeta');
  const env: Record<string, string | undefined> = { ...process.env, ...w.env, DESKPOST_USER_PATH: ';', DESKPOST_INSTALL_FAULT_AFTER: '' };
  for (const key of Object.keys(env)) if (/^path$/i.test(key)) delete env[key];
  // No real install's shim on PATH, as the installer sections run it.
  env['PATH'] = (process.env['PATH'] ?? process.env['Path'] ?? '').split(';').filter(entry => entry && !fs.existsSync(path.join(entry, 'deskpost.cmd'))).join(';');
  const install = (from: string, label: string, fault: string, ...args: string[]) => {
    const ran = spawnSync(path.join(from, 'bin', 'library.exe'), ['install', '--extracted', from, '--archive-sha256', createHash('sha256').update(label).digest('hex'),
      '--install-root', prog, '--no-path-change', '--yes', ...args], {
      cwd: w.root, env: { ...env, DESKPOST_INSTALL_FAULT_AFTER: fault }, encoding: 'utf8', timeout: 300000, input: '',
    });
    return { exit: ran.status ?? -1, said: `${ran.stdout ?? ''} ${ran.stderr ?? ''}`.replace(/\s+/g, ' ').trim() };
  };
  const first = install(previousTree, 'c214 1641 previous', '');
  equal(first.exit, 0, '1641 installer arm: the install completes: ' + first.said);
  // A Library an earlier release left with only its scripts into this install.
  equal(w.run(['init', zeta, '--registry-root', w.env.LIBRARY_WORKSPACES]).exit, 0, '1641 installer arm: init');
  const current = path.join(prog, 'current');
  const retired = path.join(current, '.claude/adapters/Validated-BookReader.ps1');
  const workspaceAdapter = { command: 'powershell.exe', args: ['-NoProfile', '-File', retired.replace(/\\/g, '/')] };
  // Init ran from the tree under test, another program, so every registration is replaced, Codex's included.
  for (const relative of ['.claude/settings.json', '.codex/hooks.json']) fs.writeFileSync(path.join(zeta, relative), '{}');
  fs.writeFileSync(path.join(zeta, '.codex/config.toml'), '# Managed by `library init`. Re-run it after moving the program; edits here are replaced.\n[mcp_servers.validated-book-reader]\ncommand = "powershell.exe"\nargs = ' + JSON.stringify(workspaceAdapter.args) + '\n');
  fs.writeFileSync(path.join(zeta, '.claude/settings.local.json'), '{}');
  fs.writeFileSync(path.join(zeta, '.mcp.json'), JSON.stringify({ mcpServers: { 'validated-book-reader': workspaceAdapter } }));
  const oldReaders = libraryScriptRegistrations(zeta);
  check(oldReaders.length === 2 && oldReaders.every(row => fs.statSync(row.file).size > 0), '1641 installer arm: both legacy registrations resolve to the installed old adapter');
  same(registrationRows(w, zeta), ['warn'], '1641 installer arm: doctor warns before the upgrade');
  // The upgrade: the same tree under a newer version.
  const newer = path.join(w.root, 'tree-newer');
  fs.cpSync(tree, newer, { recursive: true });
  const edited: string[] = [];
  for (const [file, field] of [['release.json', 'plugin_version'], ['.codex-plugin/plugin.json', 'version'], ['.claude-plugin/plugin.json', 'version']] as const) {
    const full = path.join(newer, ...file.split('/'));
    if (!fs.existsSync(full)) continue;
    fs.writeFileSync(full, fs.readFileSync(full, 'utf8').replace(new RegExp(`("${field}"\\s*:\\s*")([^"]*)"`), '$1$2+s228"'));
    edited.push(file);
  }
  // The release's own inventory names each file's hash, so the edited ones are re-hashed as selftest.ts reversionedTree does.
  const inventoryFile = path.join(newer, '.inventory.json');
  if (fs.existsSync(inventoryFile)) {
    const inventory = JSON.parse(fs.readFileSync(inventoryFile, 'utf8').replace(/^﻿/, '')) as { files: { path: string; sha256: string }[] };
    for (const entry of inventory.files) if (edited.includes(entry.path)) entry.sha256 = createHash('sha256').update(fs.readFileSync(path.join(newer, ...entry.path.split('/')))).digest('hex');
    fs.writeFileSync(inventoryFile, JSON.stringify(inventory, null, 2) + '\n');
  }
  const record = path.join(prog, 'current.json');
  const registrationFiles = ['.claude/settings.json', '.claude/settings.local.json', '.codex/hooks.json', '.codex/config.toml', '.mcp.json'];
  const hash = (file: string) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  const snapshot = () => ({
    current: fs.realpathSync(current),
    record: hash(record),
    registrations: Object.fromEntries(registrationFiles.map(relative => [relative, hash(path.join(zeta, relative))])),
  });
  const before = snapshot();
  const update = (fault: string, ...args: string[]) => install(newer, 'c214 1641 candidate', fault, ...args);
  const kept = update('', '--keep-libraries');
  check(kept.exit !== 0 && kept.said.includes(zeta) && kept.said.includes('deskpost init'), '1641: the native switch refuses a kept legacy Library: ' + kept.said);
  same(snapshot(), before, '1641: keeping a legacy Library preserves both pointers and every registration byte');

  const paused = update('refreshing-registrations');
  check(paused.exit !== 0 && paused.said.includes("fault injected after 'refreshing-registrations'"), '1641: stops after planning, before refresh: ' + paused.said);
  same(snapshot(), before, '1641: a stop before refresh preserves both pointers and every registration byte');
  const changed = path.join(zeta, '.mcp.json');
  const oldBytes = fs.readFileSync(changed);
  fs.appendFileSync(changed, '\n');
  const afterEdit = snapshot();
  const refused = update('', '--resume', 'finish');
  check(refused.exit !== 0 && refused.said.includes(zeta) && refused.said.includes('retired registrations'), '1641: the frozen refresh refuses the intervening edit: ' + refused.said);
  const refusedState = snapshot();
  same(refusedState, afterEdit, '1641: refresh refusal preserves both pointers and every registration byte');
  console.log('1641 refresh refusal snapshots: ' + JSON.stringify({ before: afterEdit, after: refusedState }));
  fs.writeFileSync(changed, oldBytes);
  const undone = update('', '--resume', 'undo');
  equal(undone.exit, 0, '1641: undo of the parked plan: ' + undone.said);
  same(snapshot(), before, '1641: undo leaves the pre-upgrade Library and both pointers intact');

  const refreshed = update('registrations-refreshed');
  check(refreshed.exit !== 0 && refreshed.said.includes("fault injected after 'registrations-refreshed'"), '1641: stops after refreshing the Library, before activation: ' + refreshed.said);
  const restored = snapshot();
  same(restored, before, '1641: a stop between refresh and activation restores the old pointers and every registration byte before retry');
  console.log('1641 restored before activation snapshots: ' + JSON.stringify({ before, after: restored }));
  const clear = update('', '--resume', 'undo');
  equal(clear.exit, 0, '1641: clear the interrupted transaction: ' + clear.said);

  const interrupted = update('activated');
  check(interrupted.exit !== 0 && interrupted.said.includes("fault injected after 'activated'"), '1641: stops immediately after activation: ' + interrupted.said);
  const activated = snapshot();
  check(activated.current !== before.current && activated.record !== before.record, '1641: both pointers identify the activated release when stopped');
  equal(JSON.parse(fs.readFileSync(record, 'utf8')).version, path.basename(activated.current), '1641: activation leaves matching pointers');
  check(!libraryScriptRegistrations(zeta).length, '1641: no legacy script registrations immediately after the activation stop');
  const reader = JSON.parse(fs.readFileSync(path.join(zeta, '.mcp.json'), 'utf8')).mcpServers['validated-book-reader'];
  const readerExe = /\.exe$/i.test(reader.command) ? reader.command : reader.command + '.exe';
  equal(fs.realpathSync(readerExe), path.join(activated.current, 'bin', 'library.exe'), '1641: the migrated reader resolves to the active binary immediately after the stop');
  equal(reader.args[0], 'mcp', '1641: the new registration runs the kernel reader');
  console.log('1641 activation stop snapshots: ' + JSON.stringify({ before, after: activated }));
  const activateUndo = update('', '--resume', 'undo');
  equal(activateUndo.exit, 0, '1641: undo of the interrupted activation: ' + activateUndo.said);
  same(snapshot(), before, '1641: undo after activation restores both pointers and each prior registration byte');
  const upgrade = update('');
  equal(upgrade.exit, 0, '1641 installer arm: the upgrade completes: ' + upgrade.said);
  const finished = snapshot();
  equal(finished.current, activated.current, '1641: completing the interrupted upgrade preserves the active version');
  same(finished.registrations, activated.registrations, '1641: completing the interrupted upgrade preserves the refreshed registration bytes');
  const receipt = JSON.parse(fs.readFileSync(path.join(prog, 'install-receipt.json'), 'utf8')) as Record<string, unknown>;
  check(!('refresh_pending' in receipt) && !fs.existsSync(path.join(prog, '.pending')), '1641 installer arm: the committed approval was run and cleared');
  const problems = await nonKernelRegistrations(zeta);
  check(!problems.length, '1641 installer arm: the Library runs only the kernel after the upgrade: ' + problems.join('; '));
  const expectedHooks = JSON.parse(newCodexHooksDocument(path.join(current, '.codex', 'hooks.template.json'), current, current)).hooks;
  const installedHooks = JSON.parse(fs.readFileSync(path.join(zeta, '.codex', 'hooks.json'), 'utf8')).hooks;
  same(installedHooks, expectedHooks, '1641 installer arm: every expected Codex hook is registered after the upgrade');
  same(registrationRows(w, zeta), ['pass'], '1641 installer arm: exactly one passing registration row after the upgrade');

  const runInstalled = (exe: string, args: string[]) => spawnSync(exe, [...args, '--json'], {
    cwd: w.root, env, encoding: 'utf8', timeout: 300000, input: '',
  });
  const activeExe = path.join(current, 'bin', 'library.exe');
  const retainedExe = path.join(finished.current, 'bin', 'library.exe');
  const rollback = runInstalled(activeExe, ['rollback', '--yes']);
  equal(rollback.status, 0, '1641: rollback to the actual script-bearing release: ' + rollback.stdout + rollback.stderr);
  equal(fs.realpathSync(current), before.current, '1641: rollback activates the actual older binary');
  equal(JSON.parse(fs.readFileSync(record, 'utf8')).previous, path.basename(finished.current), '1641: rollback retains the candidate as the return target');
  const legacy = path.join(w.root, 'registered-on-previous');
  const oldInit = runInstalled(activeExe, ['init', legacy]);
  equal(oldInit.status, 0, '1641: the active older binary registers a new Library: ' + oldInit.stdout + oldInit.stderr);
  const legacyMcp = path.join(legacy, '.mcp.json');
  const document = JSON.parse(fs.readFileSync(legacyMcp, 'utf8'));
  // The saved 1.7.3 binary registers its native reader on fresh init but still ships the reader script.
  // Restore a registration a Library could have carried from its earlier setup while using this install.
  document.mcpServers['validated-book-reader'] = workspaceAdapter;
  fs.writeFileSync(legacyMcp, JSON.stringify(document));
  check(libraryScriptRegistrations(legacy).some(row => row.label.includes('validated-book-reader') && fs.existsSync(row.file)),
    '1641: the older Library can still use its legacy reader before returning');
  const rolledBack = snapshot();
  const legacyBytes = registrationFiles.map(relative => hash(path.join(legacy, relative)));
  const returnRefused = runInstalled(retainedExe, ['rollback', '--yes']);
  check(returnRefused.status !== 0 && (returnRefused.stdout + returnRefused.stderr).includes(legacy) &&
    (returnRefused.stdout + returnRefused.stderr).includes('retired registrations'),
    '1641: the retained candidate refuses the return with the registered Library named: ' + returnRefused.stdout + returnRefused.stderr);
  same(snapshot(), rolledBack, '1641: the refused return preserves the current junction, record and existing Library registrations');
  same(registrationFiles.map(relative => hash(path.join(legacy, relative))), legacyBytes, '1641: the refused return preserves the older Library registrations');
  check(JSON.parse(fs.readFileSync(path.join(prog, 'install-receipt.json'), 'utf8')).pending === null,
    '1641: the refused return does not leave a pending rollback');
  const refreshedLegacy = runInstalled(activeExe, ['init', legacy]);
  equal(refreshedLegacy.status, 0, '1641: init under the older binary refreshes the registered Library: ' + refreshedLegacy.stdout + refreshedLegacy.stderr);
  const returnAllowed = runInstalled(retainedExe, ['rollback', '--yes']);
  equal(returnAllowed.status, 0, '1641: the same candidate route works once the retired registration is gone: ' + returnAllowed.stdout + returnAllowed.stderr);
  equal(fs.realpathSync(current), finished.current, '1641: the candidate is active after the safe return');
  equal(JSON.parse(fs.readFileSync(record, 'utf8')).version, path.basename(finished.current), '1641: the record agrees after the safe return');
}

async function section1642(): Promise<void> {
  const { planLibraryInit } = await import('../../src/init.ts');
  const w = refusalFixture('c175-1642-'), workspace = path.join(w.root, 'ws');
  const put = (relative: string, value: unknown) => fs.writeFileSync(path.join(workspace, relative), JSON.stringify(value));
  const script = (relative: string) => ({ command: 'powershell.exe', args: ['-NoProfile', '-File', path.join(PROGRAM_ROOT, relative).replace(/\\/g, '/')] });
  const doctor = () => JSON.parse(w.run(['doctor', '--workspace', workspace, '--json']).stdout).library_checks as { check: string; status: string; detail: string }[];
  try {
    equal(w.run(['init', workspace, '--registry-root', w.env.LIBRARY_WORKSPACES]).exit, 0, '1642: init');
    // An older init's Deskpost guard shares a tracked block with the reader's own hook and its matcher.
    const readerHook = { type: 'command', command: 'reader-owned-notify', args: ['--quiet'] };
    const tracked = JSON.parse(fs.readFileSync(path.join(workspace, '.claude/settings.json'), 'utf8'));
    // An event that loses no entry is kept as it was, even an empty one (s228 row 1).
    tracked.hooks = { PreToolUse: [{ matcher: 'Read', hooks: [script('.claude/hooks/Guard-BasicMemoryRead.ps1'), readerHook] }], Stop: [] };
    put('.claude/settings.json', tracked);
    const hooks = { PreToolUse: [{ hooks: [script('.claude/hooks/Guard-ShelfBookRead.ps1')] }], Stop: [{ hooks: [{ command: 'powershell.exe', args: ['-File', path.join(w.root, 'reader-notify.ps1')] }] }] };
    put('.claude/settings.local.json', { hooks });
    put('.mcp.json', { mcpServers: { 'validated-book-reader': script('.claude/adapters/Validated-BookReader.ps1') } });
    put('.codex/hooks.json', { hooks: { PreToolUse: [{ hooks: [script('.claude/hooks/Guard-BasicMemoryRead.ps1')] }] } });
    const config = path.join(workspace, '.codex/config.toml');
    fs.writeFileSync(config, fs.readFileSync(config, 'utf8').replace(/^command = .*$/m, 'command = "powershell.exe"').replace(/^args = .*$/m, 'args = ' + JSON.stringify(script(['.claude/adapters/Validated-BookReader', 'ps1'].join('.')).args)));
    const warnings = doctor().filter(row => row.check === 'workspace.powershell-registrations' && row.status === 'warn');
    equal(warnings.length, 1, '1642: one warning per Library');
    const text = warnings[0]?.detail ?? '';
    console.log('1642 warning: ' + text);
    check(text.includes('.claude/settings.local.json') && text.includes('PreToolUse') && text.includes('.mcp.json') && text.includes('.codex/hooks.json') && text.includes('.codex/config.toml') && text.includes(`deskpost init ${workspace}`), '1642: warning names each owned registration and repair');
    check(text.includes('.claude/settings.json hooks PreToolUse') && text.includes('Guard-BasicMemoryRead.ps1'), '1642: warning names the tracked legacy entry');
    check(!text.includes('reader-notify') && !text.includes('reader-owned-notify'), '1642: reader hooks are unjudged');
    // A foreign hook in the managed file still refuses, and nothing is written.
    const local = path.join(workspace, '.claude/settings.local.json'), localBefore = fs.readFileSync(local, 'utf8');
    const trackedBefore = fs.readFileSync(path.join(workspace, '.claude/settings.json'), 'utf8');
    const refused = w.run(['init', workspace, '--registry-root', w.env.LIBRARY_WORKSPACES]);
    check(refused.exit !== 0 && refused.stderr.includes('reader-notify') && refused.stderr.includes('nothing has been written'), '1642: foreign managed hook refuses: ' + refused.stderr);
    check(fs.readFileSync(local, 'utf8') === localBefore && fs.readFileSync(path.join(workspace, '.claude/settings.json'), 'utf8') === trackedBefore, '1642: refusal keeps both settings files');
    // Remove only the fixture's foreign hook before the authorised init refresh.
    delete (hooks as Partial<typeof hooks>).Stop; put('.claude/settings.local.json', { hooks });
    equal(w.run(['init', workspace, '--registry-root', w.env.LIBRARY_WORKSPACES]).exit, 0, '1642: re-init replaces old scripts');
    const after = JSON.parse(fs.readFileSync(path.join(workspace, '.claude/settings.json'), 'utf8'));
    same(after.hooks, { PreToolUse: [{ matcher: 'Read', hooks: [readerHook] }], Stop: [] }, '1642: tracked reader hook and matcher survive, untouched Stop: [] kept, Deskpost entry removed');
    same(registrationRows(w, workspace), ['pass'], '1642: exactly one passing registration row after init');

    // ONE RULE FOR EVERY VIEW (s228-r2 row 2): a Codex entry is Deskpost's only when every view it has is, so one whose
    // other view is the reader's own is not replaced whole; the managed file refuses and keeps its bytes.
    const codexHooks = path.join(workspace, '.codex/hooks.json'), codexHooksBefore = fs.readFileSync(codexHooks, 'utf8');
    const deskpostGuard = `powershell.exe -NoProfile -File "${path.join(PROGRAM_ROOT, '.claude', 'hooks', 'Guard-BasicMemoryRead.ps1').replace(/\\/g, '/')}"`;
    for (const [label, entry] of [
      ['foreign commandWindows', { type: 'command', command: deskpostGuard, commandWindows: 'reader-owned-guard.exe --check' }],
      ['foreign command', { type: 'command', command: 'reader-owned-guard --check', commandWindows: deskpostGuard }],
    ] as const) {
      const mixed = JSON.stringify({ hooks: { PreToolUse: [{ hooks: [entry] }] } });
      fs.writeFileSync(codexHooks, mixed);
      const kept = w.run(['init', workspace, '--registry-root', w.env.LIBRARY_WORKSPACES]);
      check(kept.exit !== 0 && kept.stderr.includes('reader-owned-guard') && kept.stderr.includes('nothing has been written'), `1642: a Codex entry with a ${label} is not Deskpost's: exit ${kept.exit} ${kept.stderr}`);
      equal(fs.readFileSync(codexHooks, 'utf8'), mixed, `1642: the entry with a ${label} is kept byte for byte`);
    }
    fs.writeFileSync(codexHooks, codexHooksBefore);
    // Every script doctor names is Deskpost's (s228-r2 row 2): the three helper scripts an earlier release registered are
    // migrated, and the hooks folder is matched in any case.
    const helpers = { PreToolUse: [{ hooks: [script('.claude/hooks/HookContext.ps1'), script('.claude/hooks/ProgramRoot.ps1'), script('.CLAUDE/Hooks/ShelfBoundary.ps1')] }] };
    put('.claude/settings.local.json', { hooks: helpers });
    const helped = w.run(['init', workspace, '--registry-root', w.env.LIBRARY_WORKSPACES]);
    const helpedText = fs.readFileSync(path.join(workspace, '.claude/settings.local.json'), 'utf8');
    check(helped.exit === 0 && !/HookContext|ProgramRoot\.ps1|ShelfBoundary/i.test(helpedText), `1642: the helper scripts are migrated: exit ${helped.exit} ${helped.stderr.trim().slice(0, 300)}`);

    // A managed hook into this install's earlier version folder is migrated, not taken for a foreign hook.
    const install = path.join(w.root, 'install'), current = path.join(install, 'current'), versioned = path.join(w.root, 'version-ws');
    fs.mkdirSync(path.join(current, 'bin'), { recursive: true });
    fs.writeFileSync(path.join(current, 'bin', 'library.exe'), 'MZ'); fs.writeFileSync(path.join(current, 'bin', 'library'), 'fixture');
    fs.writeFileSync(path.join(install, 'current.json'), JSON.stringify({ schema: 1, version: '0.0.1' }));
    const options = { workspacePath: versioned, programRoot: PROGRAM_ROOT, registerAs: current, registryRoot: w.env.LIBRARY_WORKSPACES };
    const target = path.join(versioned, '.claude', 'settings.local.json');
    const wanted = planLibraryInit(options).writes.find(write => write.path === target)!.content;
    const rooted = current.replace(/\\/g, '/'), old = path.join(install, 'versions', '0.0.0').replace(/\\/g, '/');
    check(wanted.includes(rooted), '1642: fixture render names the current folder');
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, wanted.split(rooted).join(old));
    const planned = planLibraryInit(options).writes.find(write => write.path === target);
    same(JSON.parse(planned?.content ?? '{}').hooks, JSON.parse(wanted).hooks, '1642: version-folder hooks replaced by the current render');

    // Ownership is exact (s228 row 1): a sibling folder whose name starts with `current`, and a reader's own script that
    // happens to sit under this install's `versions/<v>/.claude`, are not Deskpost's and refuse, with nothing written.
    const backup = wanted.split(rooted).join(path.join(install, 'current-backup').replace(/\\/g, '/'));
    const readerScript = { hooks: { Stop: [{ hooks: [{ command: 'powershell.exe', args: ['-NoProfile', '-File', `${old}/.claude/hooks/reader-notify.ps1`] }] }] } };
    for (const [label, text, named] of [['current-backup', backup, 'current-backup'], ['versions reader script', JSON.stringify(readerScript), 'reader-notify']] as const) {
      fs.writeFileSync(target, text);
      let refusal = '';
      try { planLibraryInit(options); } catch (error) { refusal = (error as Error).message; }
      check(refusal.includes(named) && refusal.includes('nothing has been written'), `1642: ${label} hook is not Deskpost's and refuses: ${refusal || 'planned a write'}`);
      equal(fs.readFileSync(target, 'utf8'), text, `1642: ${label} refusal keeps the file`);
    }
    // kickoffs/s293 row 6: a connected local Library with no shared Book list is told to rebuild it; one disconnected, or
    // with the list recorded, is not.
    const roster = (rows: { check: string; status: string; detail: string }[]) => rows.find(row => row.check === 'shared.discovery-roster');
    const disconnected = roster(doctor());
    check(disconnected?.status === 'pass' && !disconnected.detail.includes('collection rebuild'), '1642 s293: a disconnected Library is told to rebuild: ' + JSON.stringify(disconnected));
    const markerFile = path.join(workspace, '.library', 'workspace.json');
    const marker = JSON.parse(fs.readFileSync(markerFile, 'utf8').replace(/^\uFEFF/, ''));
    equal(marker.backend, 'local', '1642 s293: the fixture Library is local');
    marker.connections = { ...(marker.connections ?? {}), basic_memory: { url: 'http://127.0.0.1:9/mcp', collection_id: 'fixture-shared' } };
    fs.writeFileSync(markerFile, JSON.stringify(marker));
    const missing = roster(doctor());
    check(missing?.status === 'warn' && missing.detail.includes('deskpost collection rebuild'), '1642 s293: a connected Library with no shared Book list is not told to rebuild: ' + JSON.stringify(missing));
    const rosterFile = path.join(workspace, 'internal', 'book-manifests', 'shared', '_roster.json');
    fs.mkdirSync(path.dirname(rosterFile), { recursive: true });
    fs.writeFileSync(rosterFile, JSON.stringify({ schema: 1, generated_utc: '2026-12-20T00:00:00Z', books: [] }));
    const present = roster(doctor());
    check(present?.status === 'pass' && !present.detail.includes('collection rebuild'), '1642 s293: a recorded shared Book list is told to rebuild: ' + JSON.stringify(present));
  } catch (error) { failures.push('1642: ' + (error as Error).message); }
  finally { w.dispose(); }
}


async function section1643(): Promise<void> {
  const { planLibraryInit } = await import('../../src/init.ts');
  const w = refusalFixture('c175-r2-1643-'), workspace = path.join(w.root, 'ws');
  const mcp = path.join(workspace, '.mcp.json');
  const other = { command: 'reader-owned-server', args: ['one', 'two'], env: { FIXTURE: 'kept' } };
  try {
    equal(w.run(['init', workspace, '--registry-root', w.env.LIBRARY_WORKSPACES]).exit, 0, '1643: first init');
    const fresh = JSON.parse(fs.readFileSync(mcp, 'utf8'));
    const expected = fresh.mcpServers['validated-book-reader'];
    const changed = structuredClone(fresh);
    changed.mcpServers.other = other;
    const reader = changed.mcpServers['validated-book-reader'];
    const stateAt = reader.args.indexOf('--state-directory');
    check(stateAt >= 0, '1643: registered reader names its state directory');
    reader.args[stateAt + 1] = path.join(w.root, 'old-place', '.claude');
    fs.writeFileSync(mcp, JSON.stringify(changed));
    const again = w.run(['init', workspace, '--registry-root', w.env.LIBRARY_WORKSPACES]);
    equal(again.exit, 0, '1643: same program re-init: ' + again.stderr);
    const replaced = JSON.parse(fs.readFileSync(mcp, 'utf8'));
    same(replaced.mcpServers['validated-book-reader'], expected, '1643: own reader replaced whole');
    same(replaced.mcpServers.other, other, '1643: second server survives replacement');

    // An earlier release's adapter, started by a fully qualified Windows PowerShell, is this program's and replaced whole.
    const shell = 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe';
    const adapter = { command: shell, args: ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(PROGRAM_ROOT, '.claude', 'adapters', 'Validated-BookReader.ps1')] };
    fs.writeFileSync(mcp, JSON.stringify({ mcpServers: { 'validated-book-reader': adapter, other } }));
    const migrated = w.run(['init', workspace, '--registry-root', w.env.LIBRARY_WORKSPACES]);
    equal(migrated.exit, 0, '1643: qualified PowerShell adapter re-init: ' + migrated.stderr);
    const adapted = JSON.parse(fs.readFileSync(mcp, 'utf8'));
    same(adapted.mcpServers['validated-book-reader'], expected, '1643: qualified PowerShell adapter replaced whole by the kernel reader');
    same(adapted.mcpServers.other, other, '1643: second server survives adapter replacement');

    const foreign = structuredClone(fresh);
    foreign.mcpServers.other = other;
    const alien = foreign.mcpServers['validated-book-reader'];
    if (alien.args[0] === 'mcp') alien.command = path.join(w.root, 'other-program', 'bin', path.basename(alien.command));
    else alien.args[0] = path.join(w.root, 'other-program', 'kernel', 'src', 'cli.ts');
    const before = JSON.stringify(foreign, null, 2) + '\n';
    fs.writeFileSync(mcp, before);
    const refused = w.run(['init', workspace, '--registry-root', w.env.LIBRARY_WORKSPACES]);
    check(refused.exit !== 0, '1643: another program refused');
    check(refused.stderr.includes('other-program') && refused.stderr.includes('nothing has been written'), '1643: refusal names program and no write');
    equal(fs.readFileSync(mcp, 'utf8'), before, '1643: refusal preserves file bytes and second server');

    // Another install's adapter is not this program's, in `.mcp.json` or in a managed Codex config (s228 row 1).
    const otherAdapter = { command: 'powershell.exe', args: ['-NoProfile', '-File', path.join(w.root, 'other-install', 'current', '.claude', 'adapters', 'Validated-BookReader.ps1').replace(/\\/g, '/')] };
    const otherBefore = JSON.stringify({ mcpServers: { 'validated-book-reader': otherAdapter, other } }, null, 2) + '\n';
    fs.writeFileSync(mcp, otherBefore);
    const otherRefused = w.run(['init', workspace, '--registry-root', w.env.LIBRARY_WORKSPACES]);
    check(otherRefused.exit !== 0 && otherRefused.stderr.includes('other-install') && otherRefused.stderr.includes('nothing has been written'), '1643: another install\'s adapter refused in .mcp.json: ' + otherRefused.exit + ' ' + otherRefused.stderr);
    equal(fs.readFileSync(mcp, 'utf8'), otherBefore, '1643: .mcp.json adapter refusal keeps its bytes');
    fs.writeFileSync(mcp, JSON.stringify(fresh));
    const config = path.join(workspace, '.codex', 'config.toml'), configFresh = fs.readFileSync(config, 'utf8');
    const configOther = configFresh.replace(/^command = .*$/m, 'command = "powershell.exe"').replace(/^args = .*$/m, 'args = ' + JSON.stringify(otherAdapter.args));
    check(configOther !== configFresh && configOther.includes('other-install'), '1643: Codex fixture names the other install');
    fs.writeFileSync(config, configOther);
    const codexRefused = w.run(['init', workspace, '--registry-root', w.env.LIBRARY_WORKSPACES]);
    check(codexRefused.exit !== 0 && codexRefused.stderr.includes('other-install') && codexRefused.stderr.includes('nothing has been written'), '1643: another install\'s adapter refused in .codex/config.toml: ' + codexRefused.exit + ' ' + codexRefused.stderr);
    equal(fs.readFileSync(config, 'utf8'), configOther, '1643: Codex config refusal keeps its bytes');
    fs.writeFileSync(config, configFresh);
    // A valid TOML comment after the reader's `args` leaves it this program's (s228-r2 row 2): re-init replaces the file.
    const configCommented = configFresh.replace(/^(args = .*)$/m, '$1 # the reader, kept by hand');
    check(configCommented !== configFresh, '1643: Codex fixture carries a comment after args');
    fs.writeFileSync(config, configCommented);
    const commented = w.run(['init', workspace, '--registry-root', w.env.LIBRARY_WORKSPACES]);
    check(commented.exit === 0 && fs.readFileSync(config, 'utf8') === configFresh, '1643: a commented args line is this program\'s reader: ' + commented.exit + ' ' + commented.stderr);
    fs.writeFileSync(config, configFresh);

    if (process.platform === 'win32') {
      const current = path.join(w.root, 'install', 'current'), versionWorkspace = path.join(w.root, 'version-ws');
      fs.mkdirSync(path.join(current, 'bin'), { recursive: true });
      fs.writeFileSync(path.join(current, 'bin', 'library.exe'), 'MZ');
      fs.writeFileSync(path.join(w.root, 'install', 'current.json'), JSON.stringify({ schema: 1, version: '0.0.1' }));
      const options = { workspacePath: versionWorkspace, programRoot: PROGRAM_ROOT, registerAs: current, registryRoot: w.env.LIBRARY_WORKSPACES };
      const first = planLibraryInit(options);
      const target = path.join(versionWorkspace, '.mcp.json');
      const wanted = JSON.parse(first.writes.find(write => write.path === target)!.content);
      const old = structuredClone(wanted);
      old.mcpServers['validated-book-reader'].command = path.join(w.root, 'install', 'versions', '0.0.0', 'bin', 'library.exe');
      old.mcpServers['validated-book-reader'].args.push('--old-argument');
      old.mcpServers.other = other;
      fs.mkdirSync(versionWorkspace, { recursive: true });
      fs.writeFileSync(target, JSON.stringify(old));
      const plan = planLibraryInit(options);
      const planned = JSON.parse(plan.writes.find(write => write.path === target)!.content);
      same(planned.mcpServers['validated-book-reader'], wanted.mcpServers['validated-book-reader'], '1643: version reader replaced whole with current');
      same(planned.mcpServers.other, other, '1643: version replacement keeps second server');
    }
  } catch (error) { failures.push('1643: ' + (error as Error).message); }
  finally { w.dispose(); }
}

async function section1644(): Promise<void> {
  const ledger = await import('../../src/checkpoint.ts');
  const { noteJournalWrite, setJournalWriteNotes } = await import('../../src/journal.ts');
  const { createHash } = await import('node:crypto');
  const { pathToFileURL } = await import('node:url');
  const w = refusalFixture('w50-1644-');
  const hash = (body: string) => createHash('sha256').update(body).digest('hex');
  const runFixture = (workspace: string, withLaterWriter: boolean) => {
    const journals = path.join(workspace, 'internal', 'publication-journals');
    const ledgerRoot = path.join(workspace, 'internal', 'checkpoints', 'ledger');
    const conversation = 'w50-fixture';
    fs.mkdirSync(journals, { recursive: true });
    fs.mkdirSync(ledgerRoot, { recursive: true });
    // The two records share a stamp so only the exclusive claim can protect the later writer's journal.
    const invocation = {
      process_id: 1, process_started_utc: new Date().toISOString(), claude_session: null, codex_thread: conversation,
    };
    const start = (entry: string): import('../../src/checkpoint.ts').LedgerRecord => {
      const record = { schema: 1, entry, state: 'started', at: Date.now() - 1000,
        verb: 'hub', action: 'edit', mode: 'replace-body', seat: 'first',
        claude_session: null, codex_thread: conversation, target: 'alpha',
        invocation } as const;
      fs.appendFileSync(path.join(ledgerRoot, conversation + '.jsonl'), JSON.stringify(record) + '\n');
      return record;
    };
    const journal = (name: string, complete: boolean, stamp: import('../../src/checkpoint.ts').LedgerRecord['invocation']) => {
      const page = 'collection/projects/alpha/notes/' + name + '.md';
      const file = path.join(workspace, page);
      const journalPath = path.join(journals, name + '.json');
      const identity = { operation: 'project-edit', mode: 'ReplaceBody', project_slug: 'alpha', invocation: stamp };
      fs.mkdirSync(path.dirname(file), { recursive: true });
      noteJournalWrite(journalPath, () => fs.writeFileSync(journalPath, JSON.stringify(identity)));
      fs.writeFileSync(file, name);
      if (complete) {
        const undo = { written_by_seat: 'first', paths: [{ path: page, after_sha256: hash(name) }] };
        noteJournalWrite(journalPath, () => fs.writeFileSync(journalPath, JSON.stringify({ ...identity, undo })));
        // Recovery reads immediately in this fixture. Pin the completion time to the same clock as the ledger.
        const completed = new Date(Date.now() - 100);
        fs.utimesSync(journalPath, completed, completed);
      }
      return { page, journalPath };
    };
    const earlier = start('writer-a');
    journal('a', !withLaterWriter, earlier.invocation);
    if (!withLaterWriter) {
      const [recovered] = ledger.readWriteLedger(workspace, conversation).entries;
      equal(recovered?.state, 'committed', '1644: sole interrupted writer recovers from its complete journal');
      equal(recovered?.targets?.[0]?.page, 'notes/a', '1644: recovered writer has its own target');
      return;
    }
    const later = start('writer-b');
    const writes = new Map<string, boolean>();
    setJournalWriteNotes(writes);
    const { page } = journal('b', true, later.invocation);
    ledger.finishWriteLedger({ workspace, record: later, receipts: [{ written: true, page_file: page }],
      journalEvidence: { paths: [journals], safeAtStart: true, writes } }, 0);
    const entries = ledger.readWriteLedger(workspace, conversation).entries;
    equal(entries.find(entry => entry.entry === earlier.entry)?.state, 'uncertain', '1644: earlier pending writer stays uncertain');
    const finished = entries.find(entry => entry.entry === later.entry);
    equal(finished?.state, 'committed', '1644: later finished writer stays committed');
    equal(finished?.targets?.[0]?.page, 'notes/b', '1644: later writer retains its own target');
    const checkpoint = ledger.checkpointLedger(ledger.emptyCheckpoint(conversation), workspace);
    check(checkpoint.ledgerGaps?.some(gap => gap.includes('ledger entry writer-a: uncertain')) === true,
      '1644: checkpoint names the earlier writer in a gap');
  };
  try {
    runFixture(path.join(w.root, 'later-writer'), true);
    runFixture(path.join(w.root, 'sole-writer'), false);
  } finally { w.dispose(); }

  const fixture = await checkpointFixture('journal-notes');
  try {
    const { workspace, env } = fixture;
    const publications = path.join(workspace, 'internal', 'publication-journals');
    const shelf = path.join(workspace, 'internal', 'shelf-journals');
    const claims = path.join(workspace, 'internal', 'checkpoints', 'journal-claims');
    const foreign = path.join(publications, 'foreign.json');
    const claimPath = (journal: string) => path.join(claims, hash(path.relative(workspace, journal).split(path.sep).join('/')));
    const latest = (id: string): import('../../src/checkpoint.ts').LedgerRecord => {
      const file = path.join(workspace, 'internal', 'checkpoints', 'ledger', id + '.jsonl');
      return JSON.parse(fs.readFileSync(file, 'utf8').trimEnd().split('\n').at(-1)!);
    };
    const claimedBy = (journal: string, id: string) => {
      const file = claimPath(journal);
      equal(fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null, latest(id).entry, '1644: own claim for ' + id);
    };
    const unreadable = path.join(publications, 'old-0.json');
    for (const directory of [publications, shelf]) {
      fs.mkdirSync(directory, { recursive: true });
      for (let index = 0; index < 1000; index++) fs.writeFileSync(path.join(directory, 'old-' + index + '.json'), '{}');
    }

    const preload = fixture.put('observe-journals.mjs', `import fs from 'node:fs';
      import path from 'node:path';
      import { syncBuiltinESMExports } from 'node:module';
      import { execFileSync } from 'node:child_process';
      const [publication, shelf, foreign, unreadable] = [${[publications, shelf, foreign, unreadable].map(value => JSON.stringify(value)).join(', ')}];
      const fault = process.env.JOURNAL_FIXTURE_FAULT;
      const { readFileSync, readdirSync, writeFileSync, appendFileSync } = fs;
      let oldReads = 0, listings = 0, injected = false;
      const tracked = file => file === publication || file === shelf;
      const ledger = () => /\\b(?:ledgerJournalSnapshot|startWriteLedger|finishWriteLedger)\\b/.test(new Error().stack);
      fs.readFileSync = function (file, ...args) {
        if (typeof file === 'string' && tracked(path.dirname(file)) && path.basename(file).startsWith('old-') && ledger()) {
          oldReads++;
        }
        if (file === unreadable && fault === 'unreadable') throw Object.assign(Error('fixture unreadable journal'), { code: 'EACCES' });
        return readFileSync(file, ...args);
      };
      fs.readdirSync = function (file, ...args) {
        if (tracked(file) && ledger()) listings++;
        return readdirSync(file, ...args);
      };
      const writeForeign = () => {
        execFileSync(process.execPath, ['-e', 'require("node:fs").writeFileSync(process.argv[1], "{}")', foreign],
          { windowsHide: true });
      };
      fs.appendFileSync = function (file, ...args) {
        const result = appendFileSync(file, ...args);
        if (!injected && fault === 'foreign-on-refusal' && String(file).endsWith('.jsonl')) {
          injected = true;
          writeForeign();
        }
        return result;
      };
      fs.writeFileSync = function (file, data, ...args) {
        if (!injected && typeof file === 'string' && tracked(path.dirname(file)) && file.endsWith('.json')) {
          injected = true;
          if (fault === 'foreign-on-write') writeForeign();
          if (fault === 'partial') {
            writeFileSync(file, String(data).slice(0, 8), ...args);
            throw Error('fixture journal write failed part-way');
          }
        }
        return writeFileSync(file, data, ...args);
      };
      syncBuiltinESMExports();
      process.on('exit', () => process.stderr.write('\\nfixture journal reads=' + oldReads + ', listings=' + listings + '\\n'));`);
    const observed = (id: string, args: string[], exit = 0, fault = '') => {
      fixture.conversation(id);
      const result = spawnSync(process.execPath, ['--import', pathToFileURL(preload).href, path.join(PROGRAM_ROOT, 'kernel/src/cli.ts'),
        ...args, '--workspace', workspace], {
        cwd: fixture.root, env: { ...process.env, ...env, JOURNAL_FIXTURE_FAULT: fault },
        encoding: 'utf8', windowsHide: true, timeout: 30000,
      });
      equal(result.status, exit, '1644: ' + id + ': ' + result.stderr);
      if (result.status !== exit) throw Error('1644: ' + id + ': ' + (result.error ?? result.stderr));
      equal(result.stderr.match(/fixture journal reads=\d+, listings=\d+/)?.[0], 'fixture journal reads=0, listings=0',
        '1644: only writer and claim reads allowed for ' + id);
      return result;
    };
    const body = fixture.put('body.md', '# Guide\n\nFixture body.\n');
    const hub = ['hub', 'edit', 'alpha'];
    const root = path.join(workspace, 'collection/projects/alpha/_project.md');
    fs.writeFileSync(root, '# Alpha\n\n## Purpose\n\nFixture.\n\n## Now\n\n- [x] Finished.\n\n## Next\n\n## Evidence\n\nOriginal.\n');
    const append = [...hub, '--mode', 'append-section', '--section', 'Evidence', '--content-path', body];
    const ordinary = JSON.parse(observed('ordinary', append, 0, 'foreign-on-write').stdout);
    claimedBy(path.resolve(workspace, ordinary.journal), 'ordinary');
    check(fs.existsSync(foreign) && !fs.existsSync(claimPath(foreign)), '1644: command does not claim a concurrent writer journal');

    const newPage = JSON.parse(observed('new-page', [...hub, '--mode', 'new-page', '--page', 'notes/guide', '--content-path', body]).stdout);
    claimedBy(path.resolve(workspace, newPage.journal), 'new-page');
    const closed = JSON.parse(observed('close-item', [...hub, '--mode', 'close-item', '--section', 'Now', '--match-text', 'Finished.']).stdout);
    claimedBy(path.resolve(workspace, closed.journal), 'close-item');

    equal(fixture.cli(['shelf', 'new', 'guide', '--title', 'Guide', '--summary', 'Fixture.']).exit, 0, '1644: source Book');
    equal(fixture.cli(['desk', 'open', 'book', 'guide', '--location', 'shelf']).exit, 0, '1644: open source Book');
    const oldShelfNames = new Set(fs.readdirSync(shelf));
    const add = ['book', 'add-page', 'guide'];
    observed('add-page', [...add, 'guide', '--content-path', body]);
    const bookJournals = fs.readdirSync(shelf).filter(name => !oldShelfNames.has(name));
    equal(bookJournals.length, 1, '1644: one new Book journal');
    if (bookJournals.length === 1) claimedBy(path.join(shelf, bookJournals[0]!), 'add-page');
    equal(fixture.cli(['book', 'reader-map', 'guide']).exit, 0, '1644: source reader map');

    const explicit = fixture.put('existing-journal.json', '{}');
    const refresh = ['publish', 'refresh', 'guide', '--title', 'Guide', '--summary', 'Fixture.', '--journal-path', explicit];
    const preview = fixture.cli([...refresh, '--preflight']);
    equal(preview.exit, 0, '1644: refresh preview: ' + preview.stderr);
    const published = JSON.parse(observed('explicit-refresh',
      [...refresh, '--user-confirmed', '--plan-id', JSON.parse(preview.stdout).refresh_plan_id]).stdout);
    equal(published.journal_path, explicit, '1644: refresh uses existing explicit journal');
    claimedBy(explicit, 'explicit-refresh');

    const unaffected = JSON.parse(observed('unreadable-old-file', append, 0, 'unreadable').stdout);
    claimedBy(path.resolve(workspace, unaffected.journal), 'unreadable-old-file');
    const refused = [...hub, '--mode', 'append-section', '--section', 'Missing', '--content-path', body];
    observed('refused', refused, 1);
    equal(latest('refused').state, 'unchanged', '1644: no attempted journal on refusal');
    fs.unlinkSync(foreign);
    observed('refused-concurrent', refused, 1, 'foreign-on-refusal');
    check(fs.existsSync(foreign), '1644: another writer wrote during refusal');
    equal(latest('refused-concurrent').state, 'unchanged', '1644: concurrent journal does not make refusal uncertain');
    const partial = observed('partial', [...add, 'partial', '--content-path', body], 1, 'partial');
    check(partial.stderr.includes('fixture journal write failed part-way'), '1644: fault interrupted the journal write');
    equal(latest('partial').state, 'started', '1644: partial journal attempt stays started');

    const oldConversation = process.env.CODEX_THREAD_ID;
    const oldClaude = process.env.CLAUDE_CODE_SESSION_ID;
    delete process.env.CLAUDE_CODE_SESSION_ID;
    const start = (id: string) => {
      process.env.CODEX_THREAD_ID = id;
      const run = ledger.startWriteLedger([...hub, '--workspace', workspace]);
      if (!run) throw Error('1644: no ledger run for ' + id);
      return run;
    };
    const commit = (run: ReturnType<typeof start>) => {
      run.receipts.push({ written: true, page_file: 'collection/projects/alpha/_project.md' });
      ledger.finishWriteLedger(run, 1);
    };
    try {
      let run = start('same-name');
      noteJournalWrite(explicit, () => fs.writeFileSync(explicit, '{"same":true}'));
      commit(run);
      equal(latest('same-name').state, 'committed', '1644: written receipt wins over failure code');
      claimedBy(explicit, 'explicit-refresh');

      run = start('removed');
      const removed = path.join(publications, 'removed.json');
      noteJournalWrite(removed, () => fs.writeFileSync(removed, '{}'));
      fs.unlinkSync(removed);
      ledger.finishWriteLedger(run, 1);
      equal(latest('removed').state, 'started', '1644: completed attempt still counts after deleting the journal');
      run = start('same-process');
      ledger.finishWriteLedger(run, 1);
      equal(latest('same-process').state, 'unchanged', '1644: next run has no notes from the last');

      run = start('linked');
      const link = path.join(publications, 'linked');
      fs.symlinkSync(shelf, link, process.platform === 'win32' ? 'junction' : 'dir');
      const linked = path.join(link, 'fixture.json');
      noteJournalWrite(linked, () => fs.writeFileSync(linked, '{}'));
      commit(run);
      check(fs.existsSync(linked) && !fs.existsSync(claimPath(linked)), '1644: linked path never claimed');
    } finally {
      if (oldConversation === undefined) delete process.env.CODEX_THREAD_ID;
      else process.env.CODEX_THREAD_ID = oldConversation;
      if (oldClaude === undefined) delete process.env.CLAUDE_CODE_SESSION_ID;
      else process.env.CLAUDE_CODE_SESSION_ID = oldClaude;
    }
  } finally { fixture.dispose(); }
}

/**
 * Each Deskpost registration a Library holds that is not a kernel invocation, or names a script, the adapter or PowerShell.
 * With `binaryOf`, each must also be the compiled form: that program's own `bin/library[.exe]`, on disk (s228 row 2).
 */
async function nonKernelRegistrations(workspace: string, binaryOf?: string): Promise<string[]> {
  const { entryInvocation, isKernelBinary, sourceKernelScript, programOfBinary } = await import('../../src/machine.ts');
  const problems: string[] = [];
  const read = (relative: string) => { const file = path.join(workspace, relative); return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null; };
  const banned = /powershell|pwsh|\.ps1\b|validated-bookreader/i;
  const kernel = (entry: unknown, verb: 'hook' | 'mcp', label: string) => {
    const invocation = entryInvocation(entry);
    const ok = invocation !== null && (isKernelBinary(invocation.program) ? invocation.args[0] === verb : sourceKernelScript(invocation) !== null && invocation.args[1] === verb);
    if (!ok) problems.push(`${label} is not a kernel ${verb}: ${JSON.stringify(entry)}`);
    if (banned.test(JSON.stringify(entry))) problems.push(`${label} names a script or PowerShell: ${JSON.stringify(entry)}`);
    if (binaryOf !== undefined && invocation !== null) {
      const program = invocation.program.replace(/\\/g, '/');
      const onDisk = [program, program + '.exe'].some(file => fs.existsSync(file));
      if (!isKernelBinary(program) || path.resolve(programOfBinary(program)) !== path.resolve(binaryOf) || !onDisk) problems.push(`${label} is not the compiled kernel of ${binaryOf}: ${JSON.stringify(entry)}`);
    }
  };
  const hookEntries = (hooks: unknown) => Object.entries((hooks ?? {}) as Record<string, { hooks?: unknown[] }[]>)
    .flatMap(([event, blocks]) => (Array.isArray(blocks) ? blocks : []).flatMap(block => (block.hooks ?? []).map(entry => ({ event, entry: entry as Record<string, unknown> }))));
  const local = read('.claude/settings.local.json');
  const localHooks = hookEntries(local === null ? null : JSON.parse(local).hooks);
  if (!localHooks.length) problems.push('.claude/settings.local.json registers no kernel hook');
  for (const { event, entry } of localHooks) kernel(entry, 'hook', `.claude/settings.local.json ${event}`);
  const tracked = read('.claude/settings.json');
  if (tracked !== null && JSON.parse(tracked).hooks !== undefined) problems.push('.claude/settings.json holds a hook block: ' + JSON.stringify(JSON.parse(tracked).hooks));
  const mcp = read('.mcp.json');
  kernel(mcp === null ? null : JSON.parse(mcp).mcpServers?.['validated-book-reader'], 'mcp', '.mcp.json reader');
  const config = (read('.codex/config.toml') ?? '').split(/\r?\n/).filter(line => !line.trim().startsWith('#'));
  const at = config.findIndex(line => line.trim() === '[mcp_servers.validated-book-reader]');
  const field = (name: string) => { const line = config.slice(at + 1).find(row => row.trim().startsWith(name + ' =')); return line === undefined ? undefined : JSON.parse(line.slice(line.indexOf('=') + 1)); };
  if (at < 0) problems.push('.codex/config.toml registers no reader');
  else kernel({ command: field('command'), args: field('args') }, 'mcp', '.codex/config.toml reader');
  if (banned.test(config.join('\n'))) problems.push('.codex/config.toml names a script or PowerShell');
  const codex = read('.codex/hooks.json');
  const codexHooks = hookEntries(codex === null ? null : JSON.parse(codex).hooks);
  if (!codexHooks.length) problems.push('.codex/hooks.json registers no kernel hook');
  for (const { event, entry } of codexHooks) for (const key of ['command', 'commandWindows']) {
    if (typeof entry[key] !== 'string') problems.push(`.codex/hooks.json ${event} has no ${key}`);
    else kernel({ command: entry[key] }, 'hook', `.codex/hooks.json ${event} ${key}`);
  }
  // The checkpoint and computer-use hooks are rendered apart from the others, so their presence is checked by name.
  for (const verb of ['checkpoint', 'computer-use']) {
    if (!codexHooks.some(({ entry }) => new RegExp(` hook ${verb}( |$)`).test(String(entry['command'])))) problems.push(`.codex/hooks.json registers no ${verb} hook`);
  }
  return problems;
}

async function section1645(): Promise<void> {
  const { planLibraryInit, applyLibraryInit } = await import('../../src/init.ts');
  const w = refusalFixture('s227-1645-');
  const toBasicMemory = (workspace: string) => {
    const markerFile = path.join(workspace, '.library/workspace.json');
    const marker = JSON.parse(fs.readFileSync(markerFile, 'utf8'));
    marker.backend = 'basic-memory'; marker.collection_id = 'bbbbbbbb-2222-4bbb-8bbb-bbbbbbbbbbbb';
    fs.writeFileSync(markerFile, JSON.stringify(marker));
    fs.writeFileSync(path.join(workspace, '.claude/.library-mcp-url'), 'http://127.0.0.1:9/mcp');
    fs.writeFileSync(path.join(workspace, '.claude/.library-project'), marker.collection_id);
    fs.rmSync(path.join(workspace, '.mcp.json'));
  };
  // Every hook the program's own tracked settings register, as `<event> <verb>`: all twelve, each a kernel verb (s228 row 3).
  const { entryInvocation } = await import('../../src/machine.ts');
  // Each row is `<event> <matcher> <verb>`, so a changed matcher fails as surely as a dropped hook (s228-r2 row 2).
  const verbOf = (entry: unknown) => {
    const args = entryInvocation(entry)?.args ?? [];
    const at = args.indexOf('hook');
    return at < 0 ? '(no verb) ' + JSON.stringify(entry) : args[at + 1]!;
  };
  const hookVerbs = (hooks: Record<string, { matcher?: string; hooks?: unknown[] }[]>) => Object.entries(hooks ?? {}).flatMap(([event, blocks]) => blocks.flatMap(block => (block.hooks ?? []).map(entry =>
    `${event} ${block.matcher ?? '(any)'} ${verbOf(entry)}`))).sort();
  const tracked = hookVerbs(JSON.parse(fs.readFileSync(path.join(PROGRAM_ROOT, '.claude', 'settings.json'), 'utf8')).hooks);
  equal(tracked.length, 12, '1645: the tracked settings register twelve hooks: ' + tracked.join('; '));
  check(!tracked.some(row => row.includes('(no verb)')), '1645: every tracked hook is a kernel verb: ' + tracked.join('; '));
  // Codex's hooks as the template places them, `<event> <matcher> <command verb>/<commandWindows verb>`: each token the
  // render expands, named by the verb it becomes (s228-r2 row 2).
  const TOKEN_VERB: Record<string, string> = {
    COMPUTER_USE_GUARD: 'computer-use', BASIC_MEMORY_GUARD: 'basic-memory-read', SHELL_GUARD: 'shell-shelf-read', PATCH_GUARD: 'shelf-read',
    DESK_CONTEXT: 'desk-context', COMPACT_CLEAR: 'compact-clear', SEAT_START: 'seat-start', SEARCH_HIT: 'search-hit', CHECKPOINT: 'checkpoint', CHECKPOINT_WINDOWS: 'checkpoint',
  };
  type CodexHooks = Record<string, { matcher?: string; hooks?: Record<string, unknown>[] }[]>;
  const codexRows = (hooks: CodexHooks, verb: (text: unknown) => string) => Object.entries(hooks ?? {}).flatMap(([event, blocks]) => blocks.flatMap(block => (block.hooks ?? []).map(entry =>
    `${event} ${block.matcher ?? '(any)'} ${verb(entry['command'])}/${verb(entry['commandWindows'])}`))).sort();
  const codexTemplate = codexRows(JSON.parse(fs.readFileSync(path.join(PROGRAM_ROOT, '.codex', 'hooks.template.json'), 'utf8')).hooks, text => TOKEN_VERB[/^__([A-Z_]+)_COMMAND__$/.exec(String(text))?.[1] ?? ''] ?? `(unknown token) ${String(text)}`);
  check(!codexTemplate.some(row => row.includes('(unknown token)')), '1645: every Codex template token is named: ' + codexTemplate.join('; '));
  const codexHooksOf = (workspace: string) => codexRows(JSON.parse(fs.readFileSync(path.join(workspace, '.codex', 'hooks.json'), 'utf8')).hooks, text => verbOf({ command: String(text) }));
  const claudeHooksOf = (workspace: string) => hookVerbs(JSON.parse(fs.readFileSync(path.join(workspace, '.claude', 'settings.local.json'), 'utf8')).hooks);
  const judge = async (workspace: string, label: string, form: RegExp, binaryOf?: string) => {
    const problems = await nonKernelRegistrations(workspace, binaryOf);
    check(!problems.length, `1645: ${label} registers only the kernel: ${problems.join('; ')}`);
    same(claudeHooksOf(workspace), tracked, `1645: ${label} registers every tracked hook, by event, matcher and verb`);
    same(codexHooksOf(workspace), codexTemplate, `1645: ${label} registers every Codex hook the template places, by event, matcher and each view's verb`);
    const reader = JSON.parse(fs.readFileSync(path.join(workspace, '.mcp.json'), 'utf8')).mcpServers['validated-book-reader'];
    check(form.test(String(reader.command)) || form.test(String(reader.args[0])), `1645: ${label} reader is the ${String(form)} form: ` + JSON.stringify(reader));
  };
  try {
    console.log(`1645 self-test pid ${process.pid}, fixture ${w.root}, started ${new Date().toISOString()}`);
    const source = /[\\/]kernel[\\/]src[\\/]cli\.ts$/i;
    const compiled = /[\\/]bin[\\/]library(\.exe)?$/i;
    // From source, through the command, as a reader runs it.
    for (const [name, basic] of [['source-local', false], ['source-basic-memory', true]] as const) {
      const workspace = path.join(w.root, name);
      const init = () => w.run(['init', workspace, '--registry-root', w.env.LIBRARY_WORKSPACES]);
      equal(init().exit, 0, `1645: ${name} init`);
      if (basic) { toBasicMemory(workspace); const again = init(); equal(again.exit, 0, `1645: ${name} re-init: ${again.stderr}`); }
      // A compiled kernel under test registers itself, its binary (s228).
      await judge(workspace, name, isCompiled() || (KERNEL_COMMAND.length === 1 && compiled.test(KERNEL_COMMAND[0]!)) ? compiled : source);
    }
    // Compiled: an installed release's own resource tree, holding the files init reads and the fixture kernel binary, and
    // no kernel source (s228 row 2), so every registration, the Codex checkpoint and computer-use hooks too, is its binary.
    const install = path.join(w.root, 'install'), current = path.join(install, 'current');
    for (const name of ['.claude', '.codex', '.agents', '.codex-plugin', 'templates', 'docs/templates']) fs.cpSync(path.join(PROGRAM_ROOT, name), path.join(current, name), { recursive: true });
    const executable = path.join(current, 'bin', process.platform === 'win32' ? 'library.exe' : 'library');
    fs.mkdirSync(path.dirname(executable), { recursive: true });
    fs.writeFileSync(executable, process.platform === 'win32' ? 'MZ' : 'fixture');
    fs.writeFileSync(path.join(install, 'current.json'), JSON.stringify({ schema: 1, version: '0.0.1' }));
    const compiledInit = (workspace: string) => applyLibraryInit(planLibraryInit({ workspacePath: workspace, programRoot: current, registerAs: current, registryRoot: w.env.LIBRARY_WORKSPACES }));
    for (const [name, basic] of [['compiled-local', false], ['compiled-basic-memory', true]] as const) {
      const workspace = path.join(w.root, name);
      compiledInit(workspace);
      if (basic) { toBasicMemory(workspace); compiledInit(workspace); }
      await judge(workspace, name, compiled, current);
    }
    // Without its executable the same tree no longer renders the compiled form, and the compiled judge says so.
    fs.rmSync(executable, { force: true });
    const missing = path.join(w.root, 'compiled-missing');
    compiledInit(missing);
    const unbuilt = await nonKernelRegistrations(missing, current);
    console.log('1645 executable removed: ' + unbuilt.join('; '));
    check(unbuilt.some(problem => problem.includes('is not the compiled kernel')), '1645: the compiled judge fails once the fixture executable is removed');
    // The check itself fails on an earlier release's registration, in a scratch copy.
    const scratch = path.join(w.root, 'old-registration');
    fs.cpSync(path.join(w.root, 'source-local'), scratch, { recursive: true });
    const adapter = { command: 'powershell.exe', args: ['-NoProfile', '-File', path.join(PROGRAM_ROOT, '.claude', 'adapters', 'Validated-BookReader.ps1')] };
    fs.writeFileSync(path.join(scratch, '.mcp.json'), JSON.stringify({ mcpServers: { 'validated-book-reader': adapter } }));
    const caught = await nonKernelRegistrations(scratch);
    console.log('1645 negative control: ' + caught.join('; '));
    check(caught.some(problem => problem.startsWith('.mcp.json reader')), '1645: the check names an old adapter registration');
    // The shape checks catch a dropped Codex guard, a changed Claude matcher and a wrong `commandWindows` verb (s228-r2 row 2).
    const codexFile = path.join(w.root, 'source-local', '.codex', 'hooks.json'), claudeFile = path.join(w.root, 'source-local', '.claude', 'settings.local.json');
    const shapeOf = (file: string, edit: (value: { hooks: CodexHooks }) => void) => {
      const scratchShape = path.join(w.root, 'shape-control');
      fs.rmSync(scratchShape, { recursive: true, force: true });
      fs.cpSync(path.join(w.root, 'source-local'), scratchShape, { recursive: true });
      const target = path.join(scratchShape, path.relative(path.join(w.root, 'source-local'), file));
      const value = JSON.parse(fs.readFileSync(target, 'utf8'));
      edit(value);
      fs.writeFileSync(target, JSON.stringify(value));
      return { codex: codexHooksOf(scratchShape), claude: claudeHooksOf(scratchShape) };
    };
    const droppedGuard = shapeOf(codexFile, value => { value.hooks['PreToolUse'] = value.hooks['PreToolUse']!.filter(block => !(block.hooks ?? []).some(entry => / hook shell-shelf-read( |$)/.test(String(entry['command'])))); });
    check(JSON.stringify(droppedGuard.codex) !== JSON.stringify(codexTemplate), '1645: a dropped Codex guard is caught');
    const changedMatcher = shapeOf(claudeFile, value => { const block = Object.values(value.hooks).flat().find(entry => entry.matcher !== undefined)!; block.matcher = 'Changed'; });
    check(JSON.stringify(changedMatcher.claude) !== JSON.stringify(tracked), '1645: a changed Claude matcher is caught');
    const wrongVerb = shapeOf(codexFile, value => { const entry = value.hooks['UserPromptSubmit']!.flatMap(block => block.hooks ?? []).find(item => / hook desk-context( |$)/.test(String(item['commandWindows'])))!; entry['commandWindows'] = String(entry['commandWindows']).replace(' hook desk-context', ' hook seat-start'); });
    check(JSON.stringify(wrongVerb.codex) !== JSON.stringify(codexTemplate), '1645: a wrong commandWindows verb is caught');
    console.log(`1645 ended ${new Date().toISOString()}`);
  } catch (error) { failures.push('1645: ' + (error as Error).message); }
  finally { w.dispose(); }
}

async function section1646(): Promise<void> {
  const w = refusalFixture('w60-1646-');
  try {
    const { notebookResetTargets } = await import('../../src/notebook.ts');
    const { enterSeatRegistryLock, exitBookLock } = await import('../../src/locks.ts');
    const { newSeatVerdict } = await import('../../src/seat.ts');
    const workspace = path.join(w.root, 'ws');
    const run = (args: string[]) => w.run([...args, '--workspace', workspace]);
    equal(w.run(['init', workspace]).exit, 0, '1646: initialise fixture Library');
    const seats = path.join(workspace, '.claude', 'seats');
    const actor = path.join(seats, 'actor');
    fs.mkdirSync(actor, { recursive: true });
    for (const file of ['.open-books', '.open-projects']) fs.writeFileSync(path.join(actor, file), '');
    fs.writeFileSync(path.join(seats, '_registry.json'), JSON.stringify({
      schema: 1, seats: [{ seat: 'actor', seat_id: 'a'.repeat(32), project: 'actor-hub' }],
    }));
    const notebook = path.join(workspace, 'notebook');
    for (const topic of ['stranded-topic', 'unmapped-topic']) fs.mkdirSync(path.join(notebook, topic), { recursive: true });
    const internal = path.join(workspace, 'internal');
    fs.writeFileSync(path.join(internal, 'notebook-topic-owners.json'), JSON.stringify({
      schema: 1,
      topics: ['stranded-topic', 'missing-topic'].map(topic => ({
        topic, scope: 'owned', seat: 'stranded', project: 'stranded-hub', seat_id: 'e'.repeat(32),
        recorded_utc: '2026-01-01T00:00:00Z',
      })),
    }));
    const expectAdvice = (label: string, message: string, fragments: string[]) => {
      for (const fragment of fragments) check(message.includes(fragment), `1646: ${label} includes "${fragment}": ${message}`);
      check(!/Set-NotebookTopicOwner/i.test(message), `1646: ${label} names the retired helper: ${message}`);
    };
    const doctor = () => {
      const result = run(['doctor', '--json']);
      const rows = JSON.parse(result.stdout).checks as { check: string; status: string; detail: string }[];
      return rows.find(row => row.check === 'desk.seat-retirement-identity')!;
    };
    const verdict = () => newSeatVerdict(workspace, 'stranded', '', [], true);
    const doctorDetails = ['notebook/stranded-topic', "seat 'stranded'", 'no registry entry', 'retirement record in internal/seat-archive/'];
    const seatDetails = ["Seat name 'stranded' cannot be used yet", 'notebook/stranded-topic', 'notebook/missing-topic',
      'incarnation ' + 'e'.repeat(32), 'retirement record in internal/seat-archive/', 'choose another available seat name'];
    const legacyDoctor = doctor();
    equal(legacyDoctor.status, 'fail', '1646: shared Notebook retirement check fails');
    expectAdvice('shared doctor', legacyDoctor.detail, [...doctorDetails, 'deskpost migrate --preflight']);
    const legacySeat = verdict();
    check(!legacySeat.creatable, '1646: both ownership rows block seat name reuse');
    expectAdvice('shared seat name', legacySeat.reason, [...seatDetails, 'deskpost migrate --preflight']);

    const lock = enterSeatRegistryLock(workspace);
    try {
      const selection = notebookResetTargets({ workspace, seat: 'actor', wholeTree: true, allIdleSeats: false });
      same(selection.unmapped.map(row => row.topic), ['unmapped-topic'], '1646: the unmapped topic stays unmapped');
      same(selection.unaccounted.map(row => row.topic), ['stranded-topic'], '1646: the stranded topic stays unaccounted for');
      same(selection.targets, [], '1646: neither topic becomes a reset target');
      equal(selection.refusals.length, 2, '1646: both cases still refuse');
      expectAdvice('unmapped refusal', selection.refusals[0] ?? '', ['owned by no seat: unmapped-topic', 'deskpost migrate --preflight',
        'assign it to an existing seat', 'set it aside']);
      expectAdvice('whole-tree refusal', selection.refusals[1] ?? '', ['owning seat cannot be accounted for',
        `stranded-topic (seat stranded, incarnation ${'e'.repeat(32)})`, 'internal/seat-archive/', "acting seat 'actor'", 'deskpost migrate --preflight']);
    } finally { exitBookLock(lock); }

    fs.writeFileSync(path.join(internal, 'notebook-layout.json'), JSON.stringify({ schema: 1, layout: 'seat-owned' }));
    const seatOwnedDoctor = doctor();
    equal(seatOwnedDoctor.status, 'fail', '1646: surviving record still triggers the retirement check');
    const survivingSeat = verdict();
    check(!survivingSeat.creatable, '1646: surviving record still blocks seat name reuse');
    for (const [label, detail, fragments] of [
      ['seat-owned doctor', seatOwnedDoctor.detail, doctorDetails],
      ['seat-owned seat name', survivingSeat.reason, seatDetails],
    ] as const) {
      expectAdvice(label, detail, [...fragments, 'already uses seat-owned Notebooks', 'Library maintainer', 'internal/notebook-topic-owners.json']);
    }
    fs.rmSync(path.join(internal, 'notebook-topic-owners.json'));
    equal(doctor().status, 'pass', '1646: seat-owned Notebook with no ownership record passes the retirement check');
    check(verdict().creatable, '1646: without the surviving record the seat name is available');
  } finally { w.dispose(); }
}

// SECTION 1647. A COMPLETED COMPILE NAMES CURRENT COMMANDS (s232 row 1). The article's `next` once named three PowerShell
// helpers the release no longer ships. A real compile of a fresh article must finish, and its `next` must be the exact
// sentence naming `triage batch`, a Shelf Book then `publish`, and `hub edit --mode new-page`.
async function section1647(): Promise<void> {
  const { enterSeatClaim, exitSeatClaim } = await import('../../src/seatclaim.ts');
  const { seatNotebookRelative } = await import('../../src/notebooklayout.ts');
  const w = refusalFixture('s232-1647-'), workspace = path.join(w.root, 'ws');
  let claim: ReturnType<typeof enterSeatClaim> | null = null;
  try {
    equal(w.run(['init', workspace, '--registry-root', w.env.LIBRARY_WORKSPACES]).exit, 0, '1647: init');
    equal(w.run(['hub', 'new', 'alpha', '--title', 'Alpha', '--workspace', workspace]).exit, 0, '1647: Hub');
    equal(w.run(['seat', 'start', 'first', '--project', 'alpha', '--command', 'codex', '--no-launch', '--workspace', workspace]).exit, 0, '1647: seat');
    claim = enterSeatClaim(path.join(workspace, '.claude'), 'first');
    const env = { ...w.env, LIBRARY_SEAT: 'first', LIBRARY_SEAT_CLAIM: claim.token, CLAUDE_PID: String(process.pid), DESKPOST_LAUNCHER_PID: '' };
    const raw = path.join(workspace, 'raw', 'fixture'); fs.mkdirSync(raw, { recursive: true }); fs.writeFileSync(path.join(raw, 'source.txt'), 'Source.');
    const synthesis = path.join(w.root, 'synthesis.md'); fs.writeFileSync(synthesis, '# Evidence\n\n## Key Takeaways\n\nFixture.\n');
    const ran = runCli(['compile', 'fixture', '--topic', 'proof', '--topic-title', 'Proof', '--topic-overview', 'Fixture.', '--article-slug', 'article',
      '--content-path', synthesis, '--source-file', 'source.txt', '--workspace', workspace, '--json'], { cwd: w.root, env });
    equal(ran.exit, 0, '1647: compile exits zero: ' + ran.stderr);
    if (ran.exit !== 0) return;
    const receipt = JSON.parse(ran.stdout);
    equal(receipt.status, 'complete', '1647: the compile completed');
    const expectedPath = `${seatNotebookRelative('first')}/proof/article.md`;
    equal(receipt.article_path, expectedPath, '1647: article_path names the written Notebook file');
    check(fs.existsSync(path.join(workspace, ...expectedPath.split('/'))), '1647: the article is on disk');
    const expected = 'After the article has been written, use article_path as source_path in the actions file for deskpost triage batch --actions-path <file> --preflight. ' +
      'To publish, file the article in a Shelf Book first, then preview deskpost publish <shelf-slug> --title <title> --summary <summary> --preflight. ' +
      'For a local Hub page, run deskpost hub edit <hub> --mode new-page --page notes/<name> --content-path <article_path> --preflight from the Library workspace root.';
    equal(receipt.next, expected, '1647: next names the current commands');
    check(!/\.ps1/.test(String(receipt.next)), '1647: next names no PowerShell helper');

    // NOTEBOOK GROWTH (kickoffs/s267, notebook-growth-notebook): the day's first committed write records the Notebook as
    // it found it, a plain render and doctor record nothing, and doctor reads size, age and growth from the shared
    // reading in notebook.ts. Dates are UTC days; each date check accepts the day before or after a midnight crossing.
    const { readNotebookGrowth } = await import('../../src/notebook.ts');
    const root = path.join(workspace, ...seatNotebookRelative('first').split('/'));
    const scope = { workspace, root, seat: 'first', relative: seatNotebookRelative('first'), layout: 'seat-owned' as const, activates: false };
    const day = 86_400_000, now = new Date(), today = now.toISOString().slice(0, 10);
    const daysAgo = (n: number) => new Date(now.getTime() - n * day).toISOString().slice(0, 10);
    const article = path.join(root, 'proof', 'article.md');
    fs.utimesSync(article, new Date(now.getTime() - 3.5 * day), new Date(now.getTime() - 3.5 * day));
    const growthDir = path.join(workspace, 'internal', 'notebook-growth');
    const names = fs.existsSync(growthDir) ? fs.readdirSync(growthDir) : [];
    equal(names.length, 1, '1647: the new-topic write recorded one observation file');
    if (names.length !== 1) return;
    const history = path.join(growthDir, names[0]!);
    const firstBytes = fs.statSync(article).size;
    const firstRows = JSON.parse(fs.readFileSync(history, 'utf8')) as { date: string; bytes: number; article_count: number }[];
    check(firstRows.length === 1 && [daysAgo(1), today].includes(firstRows[0]!.date), '1647: one observation, dated the write\'s day: ' + JSON.stringify(firstRows));
    same(firstRows.map((row) => ({ bytes: row.bytes, article_count: row.article_count })), [{ bytes: 0, article_count: 0 }],
      '1647: the observation is the Notebook as the write found it');
    same(readNotebookGrowth(scope, new Date(`${firstRows[0]!.date}T12:00:00Z`)).growth, null, '1647: with no earlier day there is no growth');
    same({ ...readNotebookGrowth(scope, now), growth: null }, { bytes: firstBytes, article_count: 1, oldest_article_days: 3, growth: null },
      '1647: the reading has size and age');

    // Two dated observations from earlier days: growth is measured from the newer of them.
    const planted = JSON.stringify([{ date: daysAgo(2), bytes: 1, article_count: 0 }, { date: daysAgo(1), bytes: firstBytes, article_count: 1 }]) + '\n';
    fs.writeFileSync(history, planted);
    const rendered = runCli(['notebook', 'render', '--workspace', workspace, '--json'], { cwd: w.root, env });
    equal(rendered.exit, 0, '1647: a plain render succeeds: ' + rendered.stderr);
    const plainDoctor = runCli(['doctor', '--workspace', workspace, '--json'], { cwd: w.root, env });
    equal(fs.readFileSync(history, 'utf8'), planted, '1647: a plain render and doctor record no observation');
    same(fs.readdirSync(growthDir), names, '1647: a plain render and doctor write no growth file of their own');
    const earlyRow = (JSON.parse(plainDoctor.stdout).library_checks as { check: string; status: string; detail: string }[]).find((row) => row.check === 'notebook.growth');
    equal(earlyRow?.detail, `notebook/first: 1 article(s), ${firstBytes} bytes; oldest article changed 3 day(s) ago; since ${daysAgo(1)}: 0 article(s), 0 bytes.`,
      '1647: doctor compares with the newer earlier-day observation');

    // A Notebook write that adds a topic: indexed when it returns, and growth counts it.
    const next = runCli(['compile', 'fixture', '--topic', 'another', '--topic-title', 'Another', '--topic-overview', 'Fixture.',
      '--article-slug', 'article', '--content-path', synthesis, '--source-file', 'source.txt', '--workspace', workspace, '--json'], { cwd: w.root, env });
    equal(next.exit, 0, '1647: the second topic compiles: ' + next.stderr);
    if (next.exit !== 0) return;
    check(fs.readFileSync(path.join(root, '_master-index.md'), 'utf8').includes('[[another/_index|Another]]'), '1647: the new topic is in _master-index.md when the write returns');
    const addedBytes = fs.statSync(path.join(root, 'another', 'article.md')).size;
    const rows = JSON.parse(fs.readFileSync(history, 'utf8')) as { date: string; bytes: number; article_count: number }[];
    same(rows[0], { date: daysAgo(1), bytes: firstBytes, article_count: 1 }, '1647: the write keeps the newest earlier observation');
    check(rows.length === 2 && [today, daysAgo(-1)].includes(rows[1]!.date), '1647: and adds one dated the write\'s day: ' + JSON.stringify(rows));
    same({ bytes: rows[1]?.bytes, article_count: rows[1]?.article_count }, { bytes: firstBytes, article_count: 1 }, '1647: recorded as the write found the Notebook');
    same(readNotebookGrowth(scope, now), { bytes: firstBytes + addedBytes, article_count: 2, oldest_article_days: 3, growth: { since: daysAgo(1), bytes: addedBytes, article_count: 1 } },
      '1647: the shared reading compares with the earlier day');
    const desk = runCli(['desk', '--workspace', workspace, '--json'], { cwd: w.root, env });
    equal((JSON.parse(desk.stdout).notebook ?? {}).article_count, 2, '1647: the Desk counts the same articles as the shared reading: ' + desk.stderr);
    const doctor = runCli(['doctor', '--workspace', workspace, '--json'], { cwd: w.root, env });
    const row = (JSON.parse(doctor.stdout).library_checks as { check: string; status: string; detail: string }[]).find((item) => item.check === 'notebook.growth');
    equal(row?.status, 'pass', '1647: notebook.growth passes');
    // Past midnight the write's own row is the newest earlier day, and it too shows the added topic.
    check([daysAgo(1), rows[1]!.date].some((since) => row?.detail === `notebook/first: 2 article(s), ${firstBytes + addedBytes} bytes; ` +
      `oldest article changed 3 day(s) ago; since ${since}: +1 article(s), +${addedBytes} bytes.`), '1647: doctor reports size, age and growth from the shared reading: ' + row?.detail);

    // A later write the same day records nothing more.
    const before = fs.readFileSync(history, 'utf8'), dayBefore = new Date().toISOString().slice(0, 10);
    const third = runCli(['compile', 'fixture', '--topic', 'third', '--topic-title', 'Third', '--topic-overview', 'Fixture.',
      '--article-slug', 'article', '--content-path', synthesis, '--source-file', 'source.txt', '--workspace', workspace, '--json'], { cwd: w.root, env });
    equal(third.exit, 0, '1647: the third topic compiles: ' + third.stderr);
    if (dayBefore === new Date().toISOString().slice(0, 10) && dayBefore === rows[1]!.date) equal(fs.readFileSync(history, 'utf8'), before, '1647: a second write the same day records nothing');

    // A Reset takes topics away and writes no internal/ record but its quarantine and journal: no observation.
    fs.rmSync(history);
    const resetPlan = runCli(['reset', '--preflight', '--workspace', workspace, '--json'], { cwd: w.root, env });
    equal(resetPlan.exit, 0, '1647: reset preflight: ' + resetPlan.stderr);
    const reset = runCli(['reset', '--plan-id', String(JSON.parse(resetPlan.stdout || '{}').plan_id), '--workspace', workspace, '--json'], { cwd: w.root, env });
    equal(reset.exit, 0, '1647: reset applies: ' + reset.stderr);
    check(!fs.existsSync(path.join(root, 'proof')), '1647: the reset quarantined the topics');
    same(fs.readdirSync(growthDir), [], '1647: a reset records no growth observation');
  } finally { exitSeatClaim(claim); w.dispose(); }
}

function recoveryStore(workspace: string) {
  const root = path.join(workspace, 'internal'), ledger = path.join(root, 'checkpoints', 'ledger');
  const folders = ['publication', 'shelf', 'triage'].map(kind => path.join(root, kind + '-journals'));
  for (const folder of [ledger, ...folders]) fs.mkdirSync(folder, { recursive: true });
  const conversation = 'scan', file = path.join(ledger, conversation + '.jsonl');
  const start = (entry: string, target = entry) => ({
    schema: 1, entry, state: 'started', seat: 'first', at: Date.now() - 60000,
    verb: 'book', action: 'add-page', target, mode: null, claude_session: null, codex_thread: conversation,
  });
  const append = (...rows: object[]) => fs.appendFileSync(file, rows.map(row => JSON.stringify(row) + '\n').join(''));
  const page = 'shelf/alpha/wiki/test.md', target = path.join(workspace, page);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, '');
  const proof = (name: string, hash = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855') => ({
    operation: 'book-add-page', book_root: 'shelf/' + name,
    undo: { written_by_seat: 'first', paths: [{ path: page, after_sha256: hash }] },
  });
  return { folders, ledger, conversation, file, start, append, page, target, proof };
}

// Keep the probes local to a synchronous command, including when a negative control aborts it.
async function recoveryProbe() {
  const { default: native } = await import('node:fs');
  const { syncBuiltinESMExports } = await import('node:module');
  const { statSync, readdirSync, readFileSync } = native;
  return <T>(observe: (op: string, file: string) => void, run: () => T) => {
    try {
      for (const op of ['statSync', 'readdirSync', 'readFileSync'] as const) {
        Object.assign(native, { [op]: new Proxy(native[op] as Function, {
          apply(fn, self, args) {
            if (typeof args[0] === 'string') observe(op, args[0]);
            return Reflect.apply(fn, self, args);
          },
        }) });
      }
      syncBuiltinESMExports();
      return run();
    } finally {
      Object.assign(native, { statSync, readdirSync, readFileSync });
      syncBuiltinESMExports();
    }
  };
}

async function section1648(): Promise<void> {
  const { runCheckpointVerb } = await import('../../src/checkpointverb.ts');
  const probe = await recoveryProbe(), w = await checkpointFixture('scan');
  const oldClaim = process.env.LIBRARY_SEAT_CLAIM;
  try {
    process.env.LIBRARY_SEAT_CLAIM = w.env.LIBRARY_SEAT_CLAIM;
    equal(w.cp(['request', 'save']).exit, 0, '1648: pending save');
    const s = recoveryStore(w.workspace);
    const late = new Date('2099-01-01T00:00:00Z');
    for (const folder of s.folders) {
      for (let i = 0; i < 10000; i++) {
        const file = path.join(folder, i + '.json');
        fs.writeFileSync(file, i === 0 ? '{}' : i === 1 ? '{' : '[]');
        if (i !== 0) fs.utimesSync(file, late, late);
      }
    }
    // Fixture creation can take longer than a minute. Anchor the window to the file.
    const verified = path.join(s.folders[0]!, '0.json');
    fs.writeFileSync(verified, JSON.stringify(s.proof('alpha')));
    const at = fs.statSync(verified).birthtimeMs;
    fs.utimesSync(verified, new Date(at), new Date(at));
    s.append({ ...s.start('verified', 'alpha'), at });
    s.append(...Array.from({ length: 100 }, (_, i) => s.start('lost-' + i)));
    const measure = (action: string) => {
      const listed = new Set<string>(), discovered = new Set<string>(), read = new Set<string>();
      let repeat = '', checks = 0, claims = 0, targets = 0;
      const before = performance.now();
      const result = probe((op, file) => {
        if (op === 'readdirSync' && file === s.ledger) claims++;
        if (op === 'readFileSync' && file === s.target) targets++;
        const listing = op === 'readdirSync';
        if (!s.folders.includes(listing ? file : path.dirname(file))) return;
        if (op === 'readFileSync') { read.add(file); return; }
        if (!listing && !file.endsWith('.json')) return;
        if (!listing && read.delete(file)) { checks++; return; }
        const seen = listing ? listed : discovered;
        if (seen.has(file)) { repeat = file; throw Error('Repeated discovery'); }
        seen.add(file);
      }, () => runCheckpointVerb([action, '--conversation', s.conversation, '--workspace', w.workspace, '--seat', 'first']).value);
      const ms = Math.round(performance.now() - before);
      console.log('1648', action, JSON.stringify({ ms, listings: listed.size, stats: discovered.size, checks, claims, targets, repeat }));
      equal(repeat, '', '1648: discovery repeated ' + repeat);
      same([listed.size, discovered.size], [3, 30000], '1648: one discovery per path');
      same([checks, claims, targets], action === 'status' ? [1, 1, 1] : [0, 0, 0], '1648: verify and claim only once');
      return result as unknown as import('../../src/checkpoint.ts').CheckpointState;
    };
    const status = measure('status');
    equal(status.ledgerGaps?.length, 100, '1648: all writers uncertain');
    check(!!status.request, '1648: request still pending');
    const cancel = measure('cancel');
    equal(cancel.ledgerGaps?.length, 100, '1648: second read retains uncertainty');
    check(!cancel.request, '1648: request cancelled');
  } finally {
    if (oldClaim === undefined) delete process.env.LIBRARY_SEAT_CLAIM;
    else process.env.LIBRARY_SEAT_CLAIM = oldClaim;
    w.dispose();
  }
}


async function section1649(): Promise<void> {
  const { readWriteLedger, checkpointLedger, emptyCheckpoint } = await import('../../src/checkpoint.ts');
  const probe = await recoveryProbe(), w = refusalFixture('recovery-');
  // Keep the default starts (cutoff minus one minute) before file creation.
  const now = Date.now, cutoff = Math.floor(now() / 1000) * 1000 + 30000;
  try {
    Date.now = () => cutoff;
    const s = recoveryStore(w.root), { start, append, proof, conversation } = s;
    const read = () => readWriteLedger(w.root, conversation);
    const view = () => checkpointLedger(emptyCheckpoint(conversation), w.root);
    const claims = () => {
      const root = path.join(s.ledger, '..', 'journal-claims');
      return fs.readdirSync(root).map(name => fs.readFileSync(path.join(root, name), 'utf8')).sort();
    };
    const put = (name: string, body: unknown, at = cutoff - 1000, folder = 0) => {
      const file = path.join(s.folders[folder]!, name + '.json');
      fs.writeFileSync(file, typeof body === 'string' ? body : JSON.stringify(body));
      fs.utimesSync(file, new Date(at), new Date(at));
      return file;
    };
    const first = put('first', proof('alpha'), cutoff);
    const birth = fs.statSync(first).birthtimeMs;
    put('alternative', proof('alpha'), cutoff - 1, 1);
    put('shape', []);
    put('outside', '{', cutoff + 1000);
    put('wrong', { ...proof('wrong'), operation: 'book-remove' });
    put('bad', proof('bad', 'wrong hash'));
    const taken = put('taken', proof('taken'));
    fs.writeFileSync(path.join(s.ledger, 'other.jsonl'), JSON.stringify({ ...start('owner'), codex_thread: 'other', state: 'committed', settledJournal: taken }));
    const single = put('single', proof('single'));
    const old = put('old', proof('old'));
    const targets = [{ kind: 'book', name: 'alpha', page: 'test', where: 'shelf', at: cutoff }];
    const receive = (entry: string) => ({ ...start(entry), verb: 'kickoff', action: 'receive' });
    const key = 'a'.repeat(64);
    append({ ...start('winner', 'alpha'), at: birth }, start('one', 'single'), start('two', 'single'),
      start('wrong'), start('bad'), start('taken'), start('interrupted'),
      { ...start('old'), at: fs.statSync(old).birthtimeMs + 1 },
      { ...start('rollback'), retryKey: 'retry', retryAfter: cutoff - 2 },
      { ...start('no-retry'), retryKey: 'retry', retryAfter: cutoff - 1 },
      { ...start('retry'), at: cutoff - 1, retryKey: 'retry' },
      { ...start('retry'), retryKey: 'retry', state: 'committed', targets },
      receive('refused'), { ...receive('refused'), receiveAttempt: { key, outcome: 'refused' } },
      receive('received'), { ...receive('received'), state: 'committed', targets, receiveAttempt: { key, outcome: 'completed' } },
      receive('later'), { ...receive('later'), receiveAttempt: { key, outcome: 'refused' } });
    const uncertain = ['two', 'wrong', 'bad', 'taken', 'interrupted', 'old', 'no-retry', 'later'];
    const expected = { winner: 'committed', one: 'committed', two: 'uncertain', wrong: 'uncertain', bad: 'uncertain',
      taken: 'uncertain', interrupted: 'uncertain', old: 'uncertain', rollback: 'rolled-back', 'no-retry': 'uncertain',
      retry: 'committed', refused: 'recovered', received: 'committed', later: 'uncertain' };
    for (const pass of [1, 2]) {
      const { entries } = read();
      const states = Object.fromEntries(entries.map(row => [row.entry, row.state]));
      const settled = entries.filter(row => row.settledJournal).map(row => [row.entry, path.relative(w.root, row.settledJournal!), row.targets]);
      const gaps = view().ledgerGaps?.map(line => line.split(' ')[2]?.replace(':', ''));
      console.log('1649', JSON.stringify({ pass, states, settled, gaps, claims: claims() }));
      same(states, expected, '1649: individual outcomes');
      same(settled, [['winner', path.relative(w.root, first), targets],
        ['one', path.relative(w.root, single), [{ ...targets[0], at: cutoff - 1000 }]]], '1649: first eligible proof and timestamps');
      same(claims(), ['one', 'winner'], '1649: exclusive claims');
      same(gaps, uncertain, '1649: gaps by writer');
    }
    const race = recoveryStore(path.join(w.root, 'rewrite'));
    const pending = path.join(race.folders[0]!, 'pending.json');
    fs.writeFileSync(pending, JSON.stringify({ operation: 'book-add-page' }));
    race.append(start('race'));
    const raceRead = () => readWriteLedger(path.join(w.root, 'rewrite'), conversation);
    const before = fs.readFileSync(race.file, 'utf8');
    const claimRoot = path.join(race.ledger, '..', 'journal-claims');
    let changed = false;
    const raced = probe((op, file) => {
      if (file === pending && op === 'readFileSync' && !changed) {
        changed = true;
        fs.writeFileSync(pending, JSON.stringify(proof('race')));
        const late = new Date(cutoff + 1000);
        fs.utimesSync(pending, late, late);
      }
    }, raceRead);
    const state = raced.entries.at(-1)?.state;
    console.log('1649 rewrite', state, fs.existsSync(claimRoot));
    check(changed, '1649: rewrote between discovery and read');
    equal(state, 'uncertain', '1649: late completion cannot settle');
    check(before === fs.readFileSync(race.file, 'utf8'), '1649: no stale append');
    check(!fs.existsSync(claimRoot), '1649: no stale claim');
    Date.now = () => cutoff + 1000;
    equal(raceRead().entries.at(-1)?.state, 'committed', '1649: fresh read sees completion');
    equal(fs.readdirSync(claimRoot).length, 1, '1649: fresh claim');
    Date.now = () => cutoff;
    put('malformed', '{');
    same(read(), { ledger: 'unreadable', entries: [] }, '1649: eligible parse error');
    same(view().ledgerGaps, ['ledger: unreadable for this conversation.'], '1649: unreadable gap');
  } finally { Date.now = now; w.dispose(); }
}


/** kickoffs/s282 rows 1 and 2: a refusal its writer gives before any write settles; a write stopped part way does not. */
async function section1650(): Promise<void> {
  const ledger = await import('../../src/checkpoint.ts');
  const w = await checkpointFixture('s282-1650');
  const main = w.env.CODEX_THREAD_ID, other = 's282-1650-uncertain';
  const entries = (conversation = main) => ledger.readWriteLedger(w.workspace, conversation).entries;
  const gaps = (conversation = main) => ledger.checkpointLedger(ledger.emptyCheckpoint(conversation), w.workspace).ledgerGaps ?? [];
  const refused = (args: string[], says: string, label: string) => {
    const ran = w.cli(args);
    check(ran.exit !== 0 && ran.stderr.includes(says), `1650: ${label} refused: ${ran.stderr.slice(0, 300)}`);
    equal(entries().at(-1)?.state, 'unchanged', `1650: ${label} settles as unchanged`);
  };
  try {
    // Row 1: a Report withdrawal refused while the Book is closed and without its note, then done.
    const filed = w.cli(['capture', 'reports', '--local', '--title', 'A fixture fault', '--body', 'Something broke.', '--json']);
    equal(filed.exit, 0, '1650: Report filed: ' + filed.stderr);
    const page = String(JSON.parse(filed.stdout || '{}').note_page ?? '').replace(/^.*\/wiki\//, '').replace(/\.md$/, '');
    check(/^notes\/[^/]+$/.test(page), '1650: Report page ' + page);
    refused(['reports', 'withdraw', page, '--note', 'not a defect'], "Shelf Book 'reports' is closed.", 'withdraw from a closed Book');
    const opened = w.cli(['desk', 'open', 'book', 'reports', '--location', 'shelf']);
    equal(opened.exit, 0, '1650: open reports: ' + opened.stderr);
    refused(['reports', 'withdraw', page], 'reports withdraw needs --note', 'withdraw without its note');
    refused(['reports', 'withdraw', 'nonsense', '--note', 'x'], 'names one Report as notes/<page>', 'withdraw of no page');
    const done = w.cli(['reports', 'withdraw', page, '--note', 'not a defect', '--json']);
    equal(done.exit, 0, '1650: withdraw with its note: ' + done.stderr);
    const withdrawn = entries().at(-1);
    equal(withdrawn?.state, 'committed', '1650: the withdrawal is committed');
    same(withdrawn?.targets?.map(t => [t.kind, t.name, t.page]), [['book', 'reports', page]], '1650: the withdrawal names its Report');

    // Row 2: captures refused before writing.
    refused(['capture', 'letters', '--body', 'A body with no heading.'], 'Title is required', 'capture with no heading and no --title');
    refused(['capture', 'status', '--title', 'Wrong Book', '--body', 'Text.'], "No Shelf Book 'status' is listed", 'capture to no such Book');
    refused(['capture', 'letters', '--body', '# Only a heading'], 'holds only its heading', 'capture of a heading alone');
    // kickoffs/s293 row 2 (Report 2026-12-20): a bad --why or capture date is refused before anything is written, and
    // settles as unchanged, so closeout finds no gap.
    const shelfFiles = () => { const out: string[] = []; const walk = (at: string) => { for (const entry of fs.readdirSync(at, { withFileTypes: true })) entry.isDirectory() ? walk(path.join(at, entry.name)) : out.push(path.join(at, entry.name)); }; walk(path.join(w.workspace, 'shelf')); return out.sort().join('|'); };
    const shelfBefore = shelfFiles();
    refused(['capture', 'letters', '--why', 'not-a-category', '--title', 'Bad why', '--body', 'Text.'], '--why must be one of', 'capture with a bad --why');
    refused(['capture', 'letters', '--capture-date', '2026-02-30', '--title', 'Bad date', '--body', 'Text.'], 'CaptureDate must be a calendar date', 'capture with a bad capture date');
    equal(shelfFiles(), shelfBefore, '1650 s293: a refused --why or capture date wrote a file');
    same(gaps(), [], '1650: closeout finds no gap after the refusals and the withdrawal');
    // The checkpoint's own status is closeout's reading of this conversation's ledger.
    const status = w.cp(['status', '--json']);
    equal(status.exit, 0, '1650: checkpoint status: ' + status.stderr);
    const read = JSON.parse(status.stdout || '{}');
    same(read.ledgerGaps, [], '1650: checkpoint status names no ledger gap');
    check((read.writes ?? []).some((write: { name?: string; page?: string }) => write.name === 'reports' && write.page === page), '1650: checkpoint status records the withdrawal: ' + status.stdout.slice(0, 400));

    // Negative controls, in their own conversation: a write that failed after it began stays uncertain.
    w.conversation(other);
    const fault = w.env as Record<string, string>;
    const again = w.cli(['reports', 'withdraw', page, '--note', 'again']);
    check(again.exit !== 0, '1650: a second withdrawal of the same Report is refused');
    equal(entries(other).at(-1)?.state, 'uncertain', '1650: a refusal off the list stays uncertain');
    const second = w.cli(['capture', 'reports', '--local', '--title', 'Another fault', '--body', 'Broke again.', '--json']);
    const secondPage = String(JSON.parse(second.stdout || '{}').note_page ?? '').replace(/^.*\/wiki\//, '').replace(/\.md$/, '');
    fault.LIBRARY_REPORTS_FAULT = 'after-note';
    const rolled = w.cli(['reports', 'withdraw', secondPage, '--note', 'stopped part way']);
    delete fault.LIBRARY_REPORTS_FAULT;
    check(rolled.exit !== 0 && rolled.stderr.includes('The Report was not withdrawn.'), '1650: a fault under the lock is refused: ' + rolled.stderr.slice(0, 300));
    equal(entries(other).at(-1)?.state, 'uncertain', '1650: a withdrawal stopped under the lock stays uncertain');
    const at = Date.now(), interrupted: import('../../src/checkpoint.ts').LedgerRecord = { schema: 1, entry: 's282-interrupted-capture', state: 'started', at,
      verb: 'capture', action: '', mode: null, seat: 'first', claude_session: other, codex_thread: other };
    fs.appendFileSync(path.join(w.workspace, 'internal/checkpoints/ledger', other + '.jsonl'), JSON.stringify(interrupted) + '\n');
    equal(entries(other).find(e => e.entry === interrupted.entry)?.state, 'uncertain', '1650: an interrupted capture stays uncertain');
    const unlisted = { ...interrupted, entry: 's282-unlisted-capture' };
    ledger.finishWriteLedger({ workspace: w.workspace, record: unlisted, receipts: [] }, 1, false, 'The note was not captured. A disk fault. Rollback: complete.');
    equal(entries(other).find(e => e.entry === unlisted.entry)?.state, 'uncertain', '1650: a capture refusal off the list stays uncertain');
    const withdrawShape = { ...interrupted, entry: 's282-amend-closed', verb: 'reports', action: 'amend' };
    ledger.finishWriteLedger({ workspace: w.workspace, record: withdrawShape, receipts: [] }, 1, false, 'reports withdraw needs --note "<reason>", one line saying why the Report is withdrawn, for example --note "not a defect: my setup". Nothing was changed.');
    equal(entries(other).find(e => e.entry === withdrawShape.entry)?.state, 'uncertain', '1650: a withdrawal refusal settles only a withdrawal');
    const gapsOther = gaps(other);
    for (const entry of ['s282-interrupted-capture', 's282-unlisted-capture', 's282-amend-closed']) {
      check(gapsOther.some(gap => gap.includes(entry)), '1650: closeout names the gap ' + entry);
    }
    equal(gapsOther.length, 5, '1650: every negative control is a gap: ' + gapsOther.join(' | '));
  } finally { w.dispose(); }
}

/** kickoffs/s282 row 3: a shared add-page whose map write failed is settled by the map-only repair of its own change. */
async function section1651(): Promise<void> {
  const { spawn } = await import('node:child_process');
  const ledger = await import('../../src/checkpoint.ts');
  const w = refusalFixture('s282-1651-'), workspace = path.join(w.root, 'ws'), storage = path.join(w.root, 'server');
  const agent = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 600000)'], { stdio: 'ignore', windowsHide: true });
  let server: ReturnType<typeof spawn> | null = null;
  const conversation = 's282-1651', other = 's282-1651-other';
  const env = { ...w.env, CLAUDE_PID: String(agent.pid), CODEX_HOME: path.join(w.root, 'codex'), CLAUDE_CONFIG_DIR: path.join(w.root, 'claude') };
  const ids = { CODEX_THREAD_ID: conversation, CLAUDE_CODE_SESSION_ID: conversation };
  const cli = (args: string[], more: Record<string, string> = {}) => runCli([...args, '--workspace', workspace], { cwd: w.root, env: { ...env, ...more } });
  const put = (relative: string, text: string) => { const file = path.join(w.root, relative); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); return file; };
  const entries = (id = conversation) => ledger.readWriteLedger(workspace, id).entries;
  const gaps = (id = conversation) => ledger.checkpointLedger(ledger.emptyCheckpoint(id), workspace).ledgerGaps ?? [];
  try {
    equal(cli(['init', workspace, '--registry-root', w.env.LIBRARY_WORKSPACES]).exit, 0, '1651: init');
    equal(cli(['hub', 'new', 'alpha', '--title', 'Alpha']).exit, 0, '1651: Hub');
    const enter = ['seat', 'enter', 'first', '--create', '--project', 'alpha', '--agent-pid', String(agent.pid), '--deadline-seconds', '10'];
    equal(cli([...enter, '--plan-id', JSON.parse(cli([...enter, '--preflight']).stdout).plan_id]).exit, 0, '1651: seat');
    put('server/books/README.md', '# Books\n\n## Open a Book\n'); put('server/projects/README.md', '# Projects\n\n## Projects\n');
    put('server/books/demo/wiki/_book.md', '# Demo\n'); put('server/books/demo/wiki/_index.md', '# Map\n');
    // Another writer changes the reader map before each of add-page's two map writes, as section 1225 does.
    const port = path.join(w.root, 'server.port');
    server = spawn(process.execPath, [path.join(HERE, 'fake-basic-memory.ts'), storage, port, '--change-before', 'bm_write:7', '--change-before', 'bm_write:11'], { stdio: 'ignore', windowsHide: true });
    const until = Date.now() + 15000;
    while (!fs.existsSync(port) || !fs.readFileSync(port, 'utf8').trim()) {
      if (Date.now() > until) throw Error('1651: stand-in server did not start');
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    const url = 'http://127.0.0.1:' + fs.readFileSync(port, 'utf8').trim() + '/mcp';
    put('ws/internal/postbox/state.json', JSON.stringify({ schema: 1, url, project_name: 'deskpost', project_id: 'aaaaaaaa-1111-4aaa-8aaa-aaaaaaaaaaaa',
      library_id: 'bbbbbbbb-2222-4bbb-8bbb-bbbbbbbbbbbb', library_card: 'Fixture' }));
    equal(cli(['basic-memory', 'setup', '--url', url, '--collection', 'stand-in-collection', '--shared-writes', 'on', '--json']).exit, 0, '1651: connection');
    const gated = (args: string[]) => {
      const preview = cli([...args, '--seat', 'first', '--preflight', '--json'], ids);
      equal(preview.exit, 0, '1651: preview: ' + preview.stderr);
      return cli([...args, '--seat', 'first', '--user-confirmed', '--plan-id', String(JSON.parse(preview.stdout || '{}').plan_id), '--json'], ids);
    };
    const content = put('content.md', '# Page\n\nKept unchanged.\n');
    const failed = gated(['shared', 'add-page', 'demo', 'page', '--content-path', content]);
    const answer = failed.stderr + failed.stdout;
    check(failed.exit !== 0 && answer.includes('reader map was not written'), '1651: the page lands and its map does not: ' + answer.slice(0, 400));
    const record = /Page change record: ([^\s]+)/.exec(answer)?.[1];
    check(!!record, '1651: the refusal names the page change record: ' + answer.slice(-300));
    const partial = entries().at(-1);
    equal(partial?.state, 'uncertain', '1651: the partial write is uncertain before its repair');
    equal(partial?.sharedPageRecord, record, '1651: the ledger keeps the partial write\'s change record');
    check(gaps().some(gap => gap.includes(partial?.entry ?? '?')), '1651: closeout names the partial write before its repair');
    // The named repair is the same command; it is run with the same arguments rather than parsed from its quoted path.
    const repair = /Repair: (deskpost shared [^\r\n]* --preflight)/.exec(answer)?.[1] ?? '';
    check(repair.startsWith('deskpost shared add-page demo page --content-path '), '1651: the repair is the same command: ' + repair);
    const fixed = gated(['shared', 'add-page', 'demo', 'page', '--content-path', content]);
    equal(fixed.exit, 0, '1651: the map-only repair applies: ' + fixed.stderr);
    equal(JSON.parse(fixed.stdout || '{}').completed_record_id, record, '1651: the repair names the change it verified');
    const settled = entries();
    equal(settled.find(e => e.entry === partial?.entry)?.state, 'recovered', '1651: the partial write is settled by its repair');
    const repaired = settled.at(-1);
    equal(repaired?.state, 'committed', '1651: the repair is committed');
    equal(repaired?.sharedRepairOf, record, '1651: the repair records the change it verified');
    same(repaired?.targets?.map(t => [t.kind, t.name, t.where, t.page]), [['book', 'demo', 'shared', 'page']], '1651: closeout attributes the page write');
    same(gaps(), [], '1651: closeout finds no gap after the repair');

    // Negative controls in another conversation: only the repair of the same change, after it, settles a partial write.
    const file = path.join(workspace, 'internal/checkpoints/ledger', other + '.jsonl');
    const at = Date.now(), target = { kind: 'book' as const, name: 'demo', page: 'page', where: 'shared', at };
    const id = (n: number) => `20261219T000000Z-bbbbbbbb-2222-4bbb-8bbb-bbbbbbbbbbbb-0000000${n}`;
    const line = (entry: string, action: string, state: string, extra: Record<string, unknown> = {}) => fs.appendFileSync(file, JSON.stringify({
      schema: 1, entry, state, at, verb: 'shared', action, mode: null, seat: 'first', claude_session: other, codex_thread: other, ...extra }) + '\n');
    const partialLines = (entry: string, action: string, page: string) => { line(entry, action, 'started'); line(entry, action, 'started', { sharedPageRecord: page }); };
    const repairLines = (entry: string, action: string, of: string | undefined) => { line(entry, action, 'started'); line(entry, action, 'committed', { targets: [target], ...(of ? { sharedRepairOf: of } : {}) }); };
    partialLines('neg-other-write', 'add-page', id(1)); repairLines('neg-other-write-replace', 'replace-page', undefined);
    partialLines('neg-other-change', 'add-page', id(2)); repairLines('neg-other-change-repair', 'add-page', id(9));
    repairLines('neg-early-repair', 'add-page', id(3)); partialLines('neg-before-repair', 'add-page', id(3));
    line('neg-interrupted', 'add-page', 'started');
    partialLines('neg-other-action', 'add-page', id(4)); repairLines('neg-other-action-repair', 'remove-page', id(4));
    partialLines('neg-bad-id', 'add-page', 'not-a-record'); repairLines('neg-bad-id-repair', 'add-page', 'not-a-record');
    const negatives = ['neg-other-write', 'neg-other-change', 'neg-before-repair', 'neg-interrupted', 'neg-other-action', 'neg-bad-id'];
    const states = entries(other);
    for (const entry of negatives) equal(states.find(e => e.entry === entry)?.state, 'uncertain', '1651: stays uncertain: ' + entry);
    same(gaps(other).length, negatives.length, '1651: closeout names each negative control: ' + gaps(other).join(' | '));
    partialLines('pos-matched', 'add-page', id(5)); repairLines('pos-matched-repair', 'add-page', id(5));
    equal(entries(other).find(e => e.entry === 'pos-matched')?.state, 'recovered', '1651: the positive control settles beside them');
    // A repair whose own map write failed names the same record, so the later repair settles both.
    partialLines('pos-first', 'add-page', id(6)); partialLines('pos-failed-repair', 'add-page', id(6)); repairLines('pos-later-repair', 'add-page', id(6));
    for (const entry of ['pos-first', 'pos-failed-repair']) equal(entries(other).find(e => e.entry === entry)?.state, 'recovered', '1651: settled by the later repair: ' + entry);
  } finally {
    server?.kill(); agent.kill();
    // Remove only this section's disposable Library and stand-in server after stopping its children.
    for (let attempt = 0; attempt < 50; attempt++) {
      try { fs.rmSync(w.root, { recursive: true, force: true }); break; }
      catch { await new Promise(resolve => setTimeout(resolve, 100)); }
    }
    check(!fs.existsSync(w.root), '1651: fixture children stopped and cleanup finished');
  }
}

async function section1652(): Promise<void> {
  const { tokenizeCommand } = await import('../../src/machine.ts');
  const w = refusalFixture('c261-1652-');
  try {
    const workspace = path.join(w.root, 'Library with spaces');
    equal(w.run(['init', workspace, '--registry-root', w.env.LIBRARY_WORKSPACES]).exit, 0, '1652: install a fixture registry row');
    const command = ['library', 'forget', workspace];
    const preview = w.run([...command, '--preflight', '--json']);
    equal(preview.exit, 0, '1652: JSON preview');
    const { plan_id: planId } = JSON.parse(preview.stdout);
    const human = w.run([...command, '--preflight']);
    equal(human.exit, 0, '1652: plain preview');
    const apply = human.stdout.split(/\r?\n/).find(line => line.startsWith('deskpost library forget '));
    equal(apply, "deskpost library forget '" + workspace + "' --user-confirmed --plan-id " + planId,
      '1652: preflight puts the complete command on its own line');
    if (!apply) return;
    const [shim, ...args] = tokenizeCommand(apply);
    equal(shim, 'deskpost', '1652: the line names the installed command');
    const result = w.run(args);
    equal(result.exit, 0, '1652: arguments copied from the apply line forget the fixture: ' + result.stderr);
    equal(w.run([...command, '--preflight']).exit, 1, '1652: row is gone');
    check(fs.existsSync(path.join(workspace, '.library', 'workspace.json')), '1652: the Library folder stays');
  } finally { w.dispose(); }
}

export async function runLane(h: Harness): Promise<void> {
  ({ selected, prerequisite, check, equal, same, failures, runCli, runCliAsync, HERE, PROGRAM_ROOT, KERNEL_COMMAND, isCompiled } = h);
if (selected(1600)) await section1600();
if (selected(1601)) await section1601();
if (selected(1602)) await section1602();
if (selected(1603)) await section1603();
if (selected(1604)) await section1604();
if (selected(1605)) await section1605();
if (selected(1606)) await section1606();
if (selected(1607)) await section1607();
if (selected(1608)) await section1608();
if (selected(1609)) await section1609();
if (selected(1610)) await section1610();
if (selected(1611)) await section1611();
if (selected(1612)) await section1612();
if (selected(1613) && prerequisite(1613, () => !isCompiled(), 'requires the source fake server')) await section1613();
if (selected(1614) && prerequisite(1614, () => spawnSync('sh', ['-c', 'exit 0'], { encoding: 'utf8' }).status === 0, 'requires working sh')) await section1614();
if (selected(1615)) await section1615();
if (selected(1616)) await section1616();
if (selected(1617)) await section1617();
if (selected(1618)) await section1618();
if (selected(1619) && prerequisite(1619, () => spawnSync('sh', ['-c', 'exit 0'], { encoding: 'utf8' }).status === 0, 'requires working sh (skipped on Windows without sh on PATH)')) await section1619();
if (selected(1620)) await section1620();
if (selected(1621)) await section1621();
if (selected(1622) && prerequisite(1622, () => spawnSync(process.platform === 'win32' ? 'python' : 'python3', ['-I', '-c', 'pass'], { windowsHide: true, timeout: 5000 }).status === 0, 'requires Python for the subprocess writer')) await section1622();
if (selected(1623)) await section1623();
if (selected(1624)) await section1624();
if (selected(1625)) await section1625();
if (selected(1626)) await section1626();
if (selected(1627)) await section1627();
if (selected(1628)) await section1628();
if (selected(1629)) await section1629();
if (selected(1630)) await section1630();
if (selected(1631)) await section1631();
if (selected(1632)) await section1632();
if (selected(1640)) await section1640();
if (selected(1641)) await section1641();
if (selected(1642)) await section1642();
if (selected(1643)) await section1643();
if (selected(1644)) await section1644();
if (selected(1645)) await section1645();
if (selected(1646)) await section1646();
if (selected(1647)) await section1647();
if (selected(1648)) await section1648();
if (selected(1649)) await section1649();
if (selected(1650)) await section1650();
if (selected(1651) && prerequisite(1651, () => !isCompiled(), 'requires the source fake server')) await section1651();
if (selected(1652)) await section1652();
}
