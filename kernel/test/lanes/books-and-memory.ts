/**
 * THE BOOKS-AND-MEMORY LANE'S SELF-TEST SECTIONS (PLAN-lane-test-files.md; kickoffs/s210 row 1). This lane's new sections go here,
 * numbered in its range in docs/areas.json `section_ranges` (1200 to 1399), and claim their kernel/src files in
 * `books-and-memory.covers.json` beside this file. kernel/test/selftest.ts awaits `runLane` after its last own section, so all of
 * its initialization has run; the names below are its helpers (./harness.ts says what each is).
 *
 * THE FORMAT IS THE PARSERS' OWN, AT COLUMN ZERO (tools/section-select.mts `sectionRanges`, kernel/test/run-parallel.ts
 * `sectionNumbers` and `knownDeclaredSkips`, tools/ci-manifest.mts): each section is a top-level `async function
 * sectionN(): Promise<void> {` whose closing `}` is at column zero, and `runLane` holds one dispatch line per section at
 * column zero, `if (selected(N)) await sectionN();` or `if (selected(N) && prerequisite(N, () => <condition>, '<reason>'))
 * await sectionN();` on one line, in number order. No formatter runs on this file.
 */
import type { Harness } from './harness.ts';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import { spawn, spawnSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { McpSession, readProjectToolSurface, SessionDropped, structuredRecord } from '../../src/basicmemory.ts';
import { createServerProject, listServerProjects } from '../../src/bmconnection.ts';
import { createHash } from 'node:crypto';
import { createNote } from '../../src/bmwrite.ts';
import { answerReaderTool, readExportPage, readerContext } from '../../src/reader.ts';

/** A child server: synchronous CLI calls must not block its event loop. */
async function startFakeBasicMemory(folder: string, extra: string[] = []): Promise<{ url: string; stop(): void }> {
  const portFile = path.join(os.tmpdir(), `kernel-fake-bm-${process.pid}-${Date.now()}-${Math.floor(Math.random() * 1e6)}.port`);
  const child = spawn(process.execPath, [path.join(HERE, 'fake-basic-memory.ts'), folder, portFile, ...extra], { stdio: 'ignore' });
  const until = Date.now() + 15000;
  while (!(fs.existsSync(portFile) && fs.readFileSync(portFile, 'utf8').trim())) {
    if (Date.now() > until) { child.kill(); throw new Error('the stand-in Basic Memory server did not start'); }
    await sleep(50);
  }
  const port = fs.readFileSync(portFile, 'utf8').trim();
  fs.rmSync(portFile, { force: true });
  return { url: `http://127.0.0.1:${port}/mcp`, stop: () => { child.kill(); } };
}

/** Isolated Library, seat, and shared collection; no real connection or home is inherited. */
async function fixture(label: string, extra: string[] = []) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `kernel-c156-${label}-`));
  const workspace = path.join(root, 'ws'), storage = path.join(root, 'server');
  const put = (relative: string, text: string) => { const full = path.join(root, relative); fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, text); return full; };
  const agent = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 600000)'], { stdio: 'ignore' });
  const env = { LIBRARY_WORKSPACE: '', LIBRARY_WORKSPACES: path.join(root, 'registry'), LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '', CLAUDE_PID: String(agent.pid), AI_LIBRARY_MCP_URL: '', AI_LIBRARY_PROJECT_ID: '', LIBRARY_SHARED_COLLECTION_ROOT: '' };
  const cli = (args: string[], more: Record<string, string> = {}) => runCli([...args, '--workspace', workspace], { cwd: root, env: { ...env, ...more } });
  const json = (r: { stdout: string }): Record<string, any> => { try { return JSON.parse(r.stdout); } catch { return {}; } };
  let server: { url: string; stop(): void } | null = null;
  const dispose = async () => {
    server?.stop(); agent.kill();
    // Only this fixture's disposable Library, storage and registry are removed.
    for (let n = 0; n < 50; n++) { try { fs.rmSync(root, { recursive: true, force: true }); return; } catch { await sleep(100); } }
    throw new Error(`fixture cleanup failed: ${root}`);
  };
  try {
    equal(runCli(['init', workspace, '--registry-root', env.LIBRARY_WORKSPACES], { cwd: root, env }).exit, 0, `${label}: init`);
    equal(cli(['hub', 'new', 'alpha', '--title', 'Alpha']).exit, 0, `${label}: Hub`);
    const enter = ['seat', 'enter', 'first', '--create', '--project', 'alpha', '--agent-pid', String(agent.pid), '--deadline-seconds', '10'];
    equal(cli([...enter, '--plan-id', String(json(cli([...enter, '--preflight']))['plan_id'])]).exit, 0, `${label}: seat`);
    put('server/books/README.md', '# Books\n\n## Open a Book\n');
    put('server/projects/README.md', '# Projects\n\n## Projects\n');
    server = await startFakeBasicMemory(storage, ['--call-log', ...extra]);
    const session = new McpSession(server.url, `selftest-${label}`); await session.initialize();
    put('ws/internal/postbox/state.json', JSON.stringify({ schema: 1, url: server.url, project_name: 'deskpost', project_id: 'aaaaaaaa-1111-4aaa-8aaa-aaaaaaaaaaaa', library_id: 'bbbbbbbb-2222-4bbb-8bbb-bbbbbbbbbbbb', library_card: 'Home' }));
    const setup = cli(['basic-memory', 'setup', '--url', server.url, '--collection', 'stand-in-collection', '--shared-writes', 'on', '--json']);
    equal(setup.exit, 0, `${label}: connection ${setup.stderr}`);
    const gated = (args: string[]) => { const p = cli([...args, '--seat', 'first', '--preflight', '--json']); return cli([...args, '--seat', 'first', '--user-confirmed', '--plan-id', String(json(p)['plan_id']), '--json']); };
    const book = (slug: string, map = '# Reader map\n') => {
      put(`ws/collection/books/${slug}/wiki/_book.md`, `# ${slug}\n`);
      put(`ws/collection/books/${slug}/wiki/_index.md`, map);
      fs.appendFileSync(path.join(workspace, 'collection/books/README.md'), `\n- [[books/${slug}/wiki/_book|${slug}]] — A fixture Book.\n`);
    };
    return { root, workspace, storage, put, cli, json, gated, book, dispose, session };
  } catch (error) { await dispose(); throw error; }
}

async function section1270(): Promise<void> {
  const f = await fixture('1270');
  try {
    equal(f.gated(['shared', 'new-book', 'demo', '--title', 'Demo', '--summary', 'Endings.']).exit, 0, '1270: Book');
    equal(f.cli(['basic-memory', 'open', 'demo', '--seat', 'first', '--json']).exit, 0, '1270: open');
    const content = f.put('content.md', '- added\n- second\n');
    const title = '# Page\r\n\n- first\rinside\r\n';
    const section = '## Log\n\n- log\r\n';
    const trailing = '\n\r\n';
    const last = '## End\n\n- last';
    const cases = [
      ['--append-section', 'Page', title + trailing + section + trailing, title + '- added\r\n- second\r\n' + trailing + section + trailing],
      ['--append-section', 'Log', title + trailing + section + trailing, title + trailing + section + '- added\r\n- second\r\n' + trailing],
      ['--append-section', 'End', title + trailing + last, title + trailing + last + '\n- added\n- second\n'],
      ['--add-section', 'Added', title + trailing + last, title + trailing + last + '\n\n## Added\n\n- added\n- second\n'],
      ['--add-section', 'Added', title + trailing + section + trailing, title + trailing + section + '\r\n## Added\r\n\r\n- added\r\n- second\r\n' + trailing],
    ];
    for (const [index, [option, heading, body, expected]] of cases.entries()) {
      const page = 'page-' + index;
      const stored = f.put('server/books/demo/wiki/' + page + '.md', body!);
      const args = ['shared', 'replace-page', 'demo', page, option!, heading!, '--content-path', content, '--seat', 'first', '--json'];
      const preview = f.cli([...args, '--preflight']);
      equal(preview.exit, 0, '1270: preview ' + preview.stderr);
      if (preview.exit !== 0) continue;
      equal(f.json(preview).proposed_sha256, createHash('sha256').update(expected!).digest('hex'), '1270: byte-exact proposed body');
      const apply = f.cli([...args, '--user-confirmed', '--plan-id', String(f.json(preview).plan_id)]);
      equal(apply.exit, 0, '1270: apply ' + apply.stderr);
      if (apply.exit !== 0) continue;
      const companion = String(f.json(apply).record).replace(/\.md$/, '.body.md');
      const record = fs.readFileSync(path.join(f.storage, companion), 'utf8');
      const encoded = /deskpost-page-base64 v1 [^\n]+\n([A-Za-z0-9+/=\n]+)/.exec(record)?.[1] ?? '';
      equal(Buffer.from(encoded, 'base64').toString('utf8'), expected, '1270: change record body');
      const written = fs.readFileSync(stored, 'utf8');
      const storedBody = written.replace(/^---\n[\s\S]*?\n---\n\n?/, '');
      equal(storedBody, expected!.replace(/\r\n/g, '\n'), '1270: server-folded body');
    }
  } finally { await f.dispose(); }
}

async function section1271(): Promise<void> {
  const f = await fixture('1271');
  try {
    f.put('server/archive/projects/old/_project.md', '# Old Project\n');
    await createNote(f.session, 'aaaaaaaa-1111-4aaa-8aaa-aaaaaaaaaaaa', 'archive/retired/wiki/_book.md', '# Retired Book\n');
    const rebuilt = f.cli(['collection', 'rebuild', '--json']);
    equal(rebuilt.exit, 0, '1271: rebuild ' + rebuilt.stderr);
    check(!rebuilt.stdout.includes('archive/projects/wiki/_book.md'), '1271: the Project archive is skipped');
    const context = readerContext(f.workspace, path.join(f.workspace, 'internal'), 'first');
    const result = await answerReaderTool(context, 'discover_book_pages', { required: () => 'Retired', optional: () => undefined });
    check(result.text.includes('shared archive: all 1 Book(s) searched'), '1271: only the genuine Book is counted: ' + result.text);
  } finally { await f.dispose(); }
}

async function section1200(): Promise<void> {
  const f = await fixture('1200');
  try {
    check(f.cli(['book', '--help']).stdout.includes('deskpost shelf new'), '1200: Book help names the Shelf creation command');
    for (const slug of ['empty', 'resume', 'missing']) f.book(slug, slug === 'missing' ? '# Map\n\n[[books/missing/wiki/absent|Absent]]\n' : '# Map\n\nNo local links.\n');
    const empty = f.gated(['shared', 'promote', 'empty']);
    check(empty.exit === 0, `1200: no-links promote finishes: ${empty.stderr}`);
    // The precise old stop: shared copies exist, local archive moved, Catalog not written.
    for (const name of ['_book', '_index']) await createNote(f.session, 'aaaaaaaa-1111-4aaa-8aaa-aaaaaaaaaaaa', `books/resume/wiki/${name}.md`, fs.readFileSync(path.join(f.workspace, `collection/books/resume/wiki/${name}.md`), 'utf8'));
    const resumeFiles = Object.fromEntries(['_book', '_index'].map(name => [`wiki/${name}.md`, createHash('sha256').update(fs.readFileSync(path.join(f.workspace, `collection/books/resume/wiki/${name}.md`))).digest('hex')]));
    f.put('ws/internal/shared-promote/resume.json', JSON.stringify({ slug: 'resume', collection_id: 'aaaaaaaa-1111-4aaa-8aaa-aaaaaaaaaaaa', files: resumeFiles, relinked: resumeFiles, shared_pages: Object.fromEntries(Object.keys(resumeFiles).map(name => [`books/resume/${name}`, createHash('sha256').update(fs.readFileSync(path.join(f.workspace, `collection/books/resume/${name}`), 'utf8').trim()).digest('hex')])) }));
    f.put('server/books/README.md', fs.readFileSync(path.join(f.storage, 'books/README.md'), 'utf8') + '\n- [[books/resume/wiki/_book|resume]] — A fixture Book.\n');
    fs.mkdirSync(path.join(f.workspace, 'collection/archive'), { recursive: true });
    fs.renameSync(path.join(f.workspace, 'collection/books/resume'), path.join(f.workspace, 'collection/archive/resume'));
    const resumed = f.gated(['shared', 'promote', 'resume']);
    check(resumed.exit === 0, `1200: stopped no-links promote resumes: ${resumed.stderr}`);
    const missing = f.gated(['shared', 'promote', 'missing']);
    check(missing.exit !== 0 && missing.stderr.includes('missing page: archive/missing/wiki/absent.md'), `1200: missing target refused by name: ${missing.stderr}`);
    // The legacy shared writer has the same rule on its supported legacy surface.
    const legacy = await startFakeBasicMemory(f.storage, ['--surface', 'legacy']);
    try {
      f.put('server/books/legacy/wiki/_book.md', '# Legacy\n'); f.put('server/books/legacy/wiki/_index.md', '# Empty map\n');
      const legacyWorkspace = path.join(f.root, 'legacy');
      equal(runCli(['init', legacyWorkspace, '--registry-root', path.join(f.root, 'legacy-reg')]).exit, 0, '1200: legacy init');
      const marker = JSON.parse(fs.readFileSync(path.join(legacyWorkspace, '.library/workspace.json'), 'utf8'));
      marker.backend = 'basic-memory'; marker.collection_id = 'aaaaaaaa-1111-4aaa-8aaa-aaaaaaaaaaaa';
      f.put('legacy/.library/workspace.json', JSON.stringify(marker));
      f.put('legacy/.claude/.library-mcp-url', legacy.url); f.put('legacy/.claude/.library-project', marker.collection_id);
      f.put('legacy/.claude/.library-shared-root', f.storage);
      const result = runCli(['shared', 'archive', 'legacy', '--workspace', legacyWorkspace, '--user-confirmed', '--json']);
      check(result.exit === 0, `1200: legacy no-links archive finishes: ${result.stderr}`);
    } finally { legacy.stop(); }
  } finally { await f.dispose(); }
}

let selected: Harness['selected'], prerequisite: Harness['prerequisite'], check: Harness['check'], equal: Harness['equal'], same: Harness['same'];
let failures: Harness['failures'], runCli: Harness['runCli'], runCliAsync: Harness['runCliAsync'];
let HERE: Harness['HERE'], PROGRAM_ROOT: Harness['PROGRAM_ROOT'], KERNEL_COMMAND: Harness['KERNEL_COMMAND'], isCompiled: Harness['isCompiled'];

async function section1201(): Promise<void> {
  const f = await fixture('1201');
  try {
    for (const slug of ['one', 'two', 'changed']) f.book(slug);
    const args = (slug: string) => ['shared', 'promote', slug, '--seat', 'first'];
    const plans = new Map(['one', 'two', 'changed'].map(slug => [slug, f.json(f.cli([...args(slug), '--preflight', '--json']))['plan_id']]));
    const apply = (slug: string) => f.cli([...args(slug), '--user-confirmed', '--plan-id', String(plans.get(slug)), '--json']);
    equal(apply('one').exit, 0, '1201: first prepared promote applies');
    const second = apply('two');
    equal(second.exit, 0, `1201: unrelated Catalog line keeps second plan valid: ${second.stderr}`);
    const catalog = path.join(f.storage, 'books/README.md');
    fs.appendFileSync(catalog, '\n- [[books/changed/wiki/_book|Other title]] — Another writer.\n');
    const changed = apply('changed');
    check(changed.exit !== 0 && (changed.stderr.includes('plan_id') || changed.stderr.includes('already lists shared/changed')), `1201: own-line change refuses: ${changed.stderr}`);
    check(!fs.existsSync(path.join(f.storage, 'books/changed/wiki/_book.md')), '1201: stale own-line plan wrote nothing');
  } finally { await f.dispose(); }
}

async function section1202(): Promise<void> {
  const f = await fixture('1202');
  try {
    equal(f.gated(['shared', 'new-book', 'demo', '--title', 'Demo', '--summary', 'Title rule.']).exit, 0, '1202: shared Book');
    const content = f.put('content.md', '---\ntitle: start\n---\n# Start\n');
    const args = ['shared', 'add-page', 'demo', 'start', '--content-path', content, '--seat', 'first'];
    const preview = f.cli([...args, '--preflight', '--json']);
    check(preview.exit === 0 && String(f.json(preview)['scope']).includes('title: start'), `1202: preview names file-name title: ${preview.stdout} ${preview.stderr}`);
    equal(f.gated(args).exit, 0, '1202: matching title accepted');
    f.put('content.md', '---\ntitle: Different\n---\n# Body\n');
    f.put('server/.calls.log', '');
    const refused = f.cli(['shared', 'add-page', 'demo', 'other', '--content-path', content, '--seat', 'first', '--preflight', '--json']);
    check(refused.exit !== 0 && refused.stderr.includes('Different') && refused.stderr.includes('other') && refused.stderr.includes('file name'), `1202: different title refused with both titles: ${refused.stderr}`);
    equal(fs.readFileSync(path.join(f.storage, '.calls.log'), 'utf8'), '', '1202: title mismatch sends nothing');
  } finally { await f.dispose(); }
}

async function section1203(): Promise<void> {
  const started = Date.now(), f = await fixture('1203');
  try {
    equal(f.gated(['shared', 'new-book', 'demo', '--title', 'Demo', '--summary', 'Round trip.']).exit, 0, '1203: shared Book');
    equal(f.cli(['basic-memory', 'open', 'demo', '--seat', 'first', '--json']).exit, 0, '1203: open shared Book');
    const content = f.put('content.md', '# Start\n\nThe original body.\n');
    const read = () => f.cli(['mcp', 'call', 'read_open_book_page', '--slug', 'demo', '--page', 'start', '--place', 'shared', '--seat', 'first']);
    for (const writer of ['add-page', 'replace-page']) {
      f.put('content.md', `# Start\n\nBody from ${writer}.\n`);
      equal(f.gated(['shared', writer, 'demo', 'start', '--content-path', content]).exit, 0, `1203: initial ${writer}`);
      const before = read(); equal(before.exit, 0, `1203: validated reader after ${writer}`);
      const page = JSON.parse(before.stdout).result.content[0].text as string;
      f.put('content.md', page);
      const returned = f.gated(['shared', 'replace-page', 'demo', 'start', '--content-path', content]);
      equal(returned.exit, 0, `1203: ${writer} returned page accepted: ${returned.stderr}`);
      equal(f.json(returned)['status'], 'unchanged', `1203: ${writer} returned text unchanged`);
      const after = read();
      const again = JSON.parse(after.stdout).result.content[0].text as string;
      equal(again, page, `1203: ${writer} reader text preserved`);
      equal((again.match(/^---$/gm) ?? []).length, 2, `1203: ${writer} one frontmatter block: ${again}`);
      equal(f.json(f.gated(['shared', 'replace-page', 'demo', 'start', '--content-path', content]))['status'], 'unchanged', `1203: ${writer} second pass unchanged`);
    }
    // EVERY SHARED WRITER TAKES THE READER'S TEXT BACK (kickoffs/s211 row 3): get-page's file, and a section append.
    const taken = path.join(f.root, 'taken', 'start.md');
    const got = f.cli(['shared', 'get-page', 'demo', 'start', '--out', taken, '--seat', 'first', '--json']);
    equal(got.exit, 0, `1203: get-page writes the reader's text: ${got.stderr}`);
    if (!fs.existsSync(taken)) f.put('taken/start.md', JSON.parse(read().stdout).result.content[0].text as string);
    const gotBack = f.gated(['shared', 'replace-page', 'demo', 'start', '--content-path', taken]);
    equal(f.json(gotBack)['status'], 'unchanged', `1203: get-page's file passed back is unchanged: ${gotBack.stderr}`);
    f.put('content.md', '- one\n');
    equal(f.gated(['shared', 'replace-page', 'demo', 'start', '--add-section', 'Log', '--content-path', content]).exit, 0, '1203: a section added');
    const logged = JSON.parse(read().stdout).result.content[0].text as string;
    f.put('content.md', '- two\n');
    const appended = f.gated(['shared', 'replace-page', 'demo', 'start', '--append-section', 'Log', '--content-path', content]);
    equal(appended.exit, 0, `1203: one line appended to a page read through the reader: ${appended.stderr}`);
    const plusOne = JSON.parse(read().stdout).result.content[0].text as string;
    equal(plusOne, logged + '- two\n', "1203: the reader's text is the old text plus that line");
    equal((plusOne.match(/^---$/gm) ?? []).length, 2, `1203: one frontmatter block after the append: ${plusOne}`);
    const current = JSON.parse(read().stdout).result.content[0].text as string;
    f.put('content.md', current.replace(/^title:.*$/m, 'title: Another'));
    const changed = f.cli(['shared', 'replace-page', 'demo', 'start', '--content-path', content, '--seat', 'first', '--preflight', '--json']);
    check(changed.exit !== 0 && changed.stderr.includes('body-only'), `1203: altered frontmatter refused: ${changed.stderr}`);
  } finally { await f.dispose(); console.log(`1203 measured seconds: ${((Date.now() - started) / 1000).toFixed(3)}`); }
}

async function section1205(): Promise<void> {
  const f = await fixture('1205');
  try {
    equal(f.gated(['shared', 'new-book', 'demo', '--title', 'Demo', '--summary', 'Placeholders.']).exit, 0, '1205: shared Book');
    const content = f.put('content.md', '# Start\nBody.\n');
    equal(f.gated(['shared', 'add-page', 'demo', 'start', '--content-path', content]).exit, 0, '1205: seed page');
    for (const writer of ['add-page', 'replace-page']) for (const placeholder of ['{now}', '{today}']) {
      f.put('content.md', `# Body\n${placeholder}\n`); f.put('server/.calls.log', '');
      const result = f.cli(['shared', writer, 'demo', writer === 'add-page' ? 'new' : 'start', '--content-path', content, '--seat', 'first', '--preflight', '--json']);
      check(result.exit !== 0 && result.stderr.includes(placeholder), `1205: ${writer} refuses ${placeholder}: ${result.stderr}`);
      equal(fs.readFileSync(path.join(f.storage, '.calls.log'), 'utf8'), '', `1205: ${writer} ${placeholder} sends nothing`);
    }
    f.put('content.md', '# Literal\n{{now}} and {{today}}\n');
    for (const writer of ['add-page', 'replace-page']) equal(f.gated(['shared', writer, 'demo', writer === 'add-page' ? 'literal' : 'start', '--content-path', content]).exit, 0, `1205: ${writer} doubled braces accepted`);
  } finally { await f.dispose(); }
}

async function section1206(): Promise<void> {
  const f = await fixture('1206');
  try {
    const { findOpenBookLines } = await import('../../src/fulltext.ts');
    f.book('local', '# Reader map\n\nMapneedle\n');
    f.put('ws/collection/books/local/wiki/page.md', '# Page\n\nMapneedle\n');
    const project = 'aaaaaaaa-1111-4aaa-8aaa-aaaaaaaaaaaa';
    for (const [page, text] of [['_book', '# Remote\n'], ['_index', '# Reader map\n\nMapneedle\n'], ['page', '# Page\n\nMapneedle\n']]) await createNote(f.session, project, `books/remote/wiki/${page}.md`, text!);
    const desk = path.join(f.root, 'desk');
    f.put('desk/.open-books', 'books/local\nshared/remote\n');
    const found = await findOpenBookLines({ workspace: f.workspace, deskStateDirectory: desk, query: 'Mapneedle' });
    equal(found.results.length, 2, `1206: only the two pages match: ${JSON.stringify(found.results)}`);
    check(found.results.every(hit => hit.page === 'page') && found.results.some(hit => hit.book_root === 'shared/remote') && found.results.some(hit => hit.book_root === 'books/local'), '1206: local and shared top reader maps skipped');
  } finally { await f.dispose(); }
}

async function section1207(): Promise<void> {
  const f = await fixture('1207');
  try {
    const { findOpenBookLines, formatFullTextResult } = await import('../../src/fulltext.ts');
    const project = 'aaaaaaaa-1111-4aaa-8aaa-aaaaaaaaaaaa';
    for (const slug of ['one', 'two']) for (const page of ['_book', 'a', 'b']) await createNote(f.session, project, `books/${slug}/wiki/${page}.md`, `# ${page}\n\nNeedle\n`);
    f.put('desk/.open-books', 'shared/one\nshared/two\n');
    f.put('server/.calls.log', '');
    const found = await findOpenBookLines({ workspace: f.workspace, deskStateDirectory: path.join(f.root, 'desk'), query: 'Needle', limits: { maxFilesScanned: 1 } });
    const coverage = found as unknown as Record<string, any>;
    equal(found.books_searched, 0, '1207: neither Book counted fully searched');
    equal(coverage['books_partly_searched']?.map((b: any) => b.book).join(), 'one', '1207: first Book named partly searched');
    equal(coverage['books_not_reached']?.map((b: any) => b.book).join(), 'two', '1207: second Book named not reached');
    const words = formatFullTextResult(found);
    check(words.includes('partly searched: one') && words.includes('not reached: two'), `1207: formatted answer names both: ${words}`);
    const log = fs.readFileSync(path.join(f.storage, '.calls.log'), 'utf8');
    equal(log.split('\n').filter(line => line.includes('"tool":"bm_read"')).length, 1, '1207: exactly one page read under the budget');
    check(!log.includes('"path":"books/two/wiki"'), '1207: unreached Book was not listed');
    // Closing after a query still removes a Book's coverage on the unconditional second Desk read.
    f.put('desk/.open-books', 'shared/two\n');
    const closed = await findOpenBookLines({ workspace: f.workspace, deskStateDirectory: path.join(f.root, 'desk'), query: 'Needle', limits: { maxFilesScanned: 1 } });
    check(!String(JSON.stringify((closed as unknown as Record<string, unknown>)['books_partly_searched'])).includes('one'), '1207: closed Book contributes no partial coverage');
  } finally { await f.dispose(); }
}

async function section1208(): Promise<void> {
  const f = await fixture('1208');
  try {
    const { findOpenBookLines, formatFullTextResult } = await import('../../src/fulltext.ts');
    f.put('desk/.open-books', '');
    const options = { workspace: f.workspace, deskStateDirectory: path.join(f.root, 'desk') };
    const phrase = formatFullTextResult(await findOpenBookLines({ ...options, query: 'small longestword' }));
    check(phrase.includes("The phrase 'small longestword' was matched whole, as written. Try one word, such as 'longestword'."), `1208: empty phrase result explains matching: ${phrase}`);
    const single = formatFullTextResult(await findOpenBookLines({ ...options, query: 'longestword' }));
    check(!single.includes('was matched whole'), '1208: single word has no phrase advice');
  } finally { await f.dispose(); }
}

async function section1204(): Promise<void> {
  const f = await fixture('1204');
  try {
    equal(f.gated(['shared', 'new-book', 'demo', '--title', 'Demo', '--summary', 'Map.']).exit, 0, '1204: Book');
    const browse = f.cli(['browse']);
    check(browse.exit === 0 && /Books in the collection \(1\).*?demo \[demo\]/s.test(browse.stdout), `1204: browse lists the new shared Book before a rebuild: ${browse.stdout} ${browse.stderr}`);
    check(browse.stdout.includes('The shared Book list may be incomplete.') &&
      browse.stdout.includes('Run deskpost collection rebuild to refresh it.'), '1204: a locally added entry does not imply full shared coverage');
    const content = f.put('content.md', '# Page\nBody.\n');
    const args = ['shared', 'add-page', 'demo', 'page', '--content-path', content];
    const map = path.join(f.storage, 'books/demo/wiki/_index.md');
    const stale = f.json(f.cli([...args, '--seat', 'first', '--preflight', '--json']));
    fs.appendFileSync(map, '\nAnother writer.\n');
    const refused = f.cli([...args, '--seat', 'first', '--user-confirmed', '--plan-id', stale['plan_id'], '--json']);
    check(refused.exit !== 0 && refused.stderr.includes('plan_id'), '1204: changed map refuses stale preview');
    const added = f.gated(args);
    equal(added.exit, 0, `1204: add ${added.stderr}`);
    check(fs.readFileSync(map, 'utf8').includes('[[books/demo/wiki/page|page]]'), '1204: added page listed');
    check(typeof f.json(added)['map_record_id'] === 'string', '1204: map change recorded');
    for (const from of [true, false]) {
      equal(f.gated(['shared', 'remove-page', 'demo', 'page', ...(from ? ['--from-change', f.json(added)['record_id']] : [])]).exit, 0, '1204: remove');
      check(!fs.readFileSync(map, 'utf8').includes('[[books/demo/wiki/page|page]]'), '1204: removed page dropped');
      if (from) equal(f.gated(args).exit, 0, '1204: add again');
    }
    fs.appendFileSync(map, '\n- [[books/demo/wiki/page|page]]\n');
    const before = fs.readFileSync(map, 'utf8');
    const listed = f.gated(args);
    equal(listed.exit, 0, '1204: already listed add');
    equal(fs.readFileSync(map, 'utf8'), before, '1204: already listed map untouched');
    check(!('map_record_id' in f.json(listed)), '1204: no redundant map record');
    // Seed a second isolated connection so call seven is the map write: two page record writes,
    // the page, then three map record writes. The stand-in changes that target just before writing.
    const race = await fixture('1204-race', ['--change-before', 'bm_write:7']);
    try {
      race.put('server/books/demo/wiki/_book.md', '# Demo\n');
      race.put('server/books/demo/wiki/_index.md', '# Map\n');
      const file = race.put('content.md', '# Page\n');
      const r = race.gated(['shared', 'add-page', 'demo', 'page', '--content-path', file]);
      equal(r.exit, 0, `1204: map conflict retried ${r.stderr}`);
      const text = fs.readFileSync(path.join(race.storage, 'books/demo/wiki/_index.md'), 'utf8');
      check(text.includes('[[books/demo/wiki/page|page]]') && text.includes('another writer'), `1204: retry preserves other writer: ${text}`);
      check(fs.readFileSync(path.join(race.storage, '.writes.log'), 'utf8').split('\n').filter(x => x.endsWith('|books/demo/wiki/_index.md')).length === 2, '1204: map attempted twice');
    } finally { await race.dispose(); }
  } finally { await f.dispose(); }
}

async function section1209(): Promise<void> {
  const started = Date.now();
  const { splitLocalFrontmatter } = await import('../../src/localcatalog.ts');
  const { noteBody } = await import('../../src/basicmemory.ts');
  const { stripTypeScriptTypes } = await import('node:module');
  const source = fs.readFileSync(path.join(PROGRAM_ROOT, 'kernel/src/sharedwrite.ts'), 'utf8');
  // Run the production readers, rather than copies of their frontmatter patterns.
  const sameSource = source.match(/function sameText\([\s\S]*?\n\}/)![0];
  const sameReader = new Function('splitLocalFrontmatter', 'bodyOf', stripTypeScriptTypes(sameSource) + '; return sameText;')(splitLocalFrontmatter, (content: string) => noteBody({ file_path: '', title: '', content }));
  const withoutSource = source.match(/const withoutFrontmatter = ([^\n]+);/)![1];
  const without = new Function('splitLocalFrontmatter', 'return ' + stripTypeScriptTypes(`const reader = ${withoutSource};`).replace(/^const reader = /, '').replace(/;\s*$/, '') + ';')(splitLocalFrontmatter);
  const expression = source.match(/const frontmatter = ([^\n]+);/)![1];
  const blockReader = new Function('splitLocalFrontmatter', 'proposed', 'return ' + expression + ';');
  for (const [name, text] of [
    ['none', '# Body\n'], ['plain', '---\ntitle: page\n---\n# Body\n'],
    ['BOM', '\uFEFF---\ntitle: page\n---\n# Body\n'], ['spaces', '---\ntitle: page\n--- \n# Body\n'],
    ['tab', '---\ntitle: page\n---\t\n# Body\n'], ['CRLF', '---\r\ntitle: page\r\n---\r\n# Body\r\n'],
    ['body delimiter', '---\ntitle: page\n---\n# Body\n---\nLater\n'],
  ]) {
    const expected = splitLocalFrontmatter(text!);
    equal(without(text), expected.body, `1209: ${name} withoutFrontmatter body agrees`);
    check(sameReader(expected.body, text), `1209: ${name} sameText agrees`);
    const got = blockReader(splitLocalFrontmatter, text);
    const block = typeof got === 'string' ? got : got === null ? '' : Array.isArray(got) ? got[0] : text!.slice(0, text!.length - got.body.length);
    equal(block, text!.slice(0, text!.length - expected.body.length), `1209: ${name} body-only block agrees`);
  }
  const f = await fixture('1209');
  try {
    f.put('server/books/demo/wiki/_book.md', '# Demo\n');
    const file = f.put('content.md', '# Body\n');
    f.put('server/books/demo/wiki/page.md', '---\ntitle: page\ntype: note\npermalink: books/demo/wiki/page\n---\n# Body\n');
    const current = fs.readFileSync(path.join(f.storage, 'books/demo/wiki/page.md'), 'utf8');
    f.put('content.md', '\uFEFF' + current);
    const returned = f.gated(['shared', 'replace-page', 'demo', 'page', '--content-path', file]);
    equal(f.json(returned)['status'], 'unchanged', `1209: BOM reader text writes nothing ${returned.stderr}`);
    f.put('content.md', current.replace('title: page', 'title: Different'));
    const different = f.cli(['shared', 'replace-page', 'demo', 'page', '--content-path', file, '--seat', 'first', '--preflight', '--json']);
    check(different.exit !== 0 && different.stderr.includes('body-only'), '1209: changed block refused');
  } finally { await f.dispose(); console.log(`1209 measured seconds: ${((Date.now() - started) / 1000).toFixed(3)}`); }
}

async function section1210(): Promise<void> {
  const f = await fixture('1210');
  try {
    const { findOpenBookLines, formatFullTextResult } = await import('../../src/fulltext.ts');
    for (const slug of ['moved', 'missing']) f.book(slug);
    fs.mkdirSync(path.join(f.workspace, 'collection/archive'), { recursive: true });
    for (const slug of ['moved', 'missing']) fs.renameSync(path.join(f.workspace, `collection/books/${slug}`), path.join(f.workspace, `collection/archive/${slug}`));
    f.put('ws/collection/archive/moved/wiki/_moved.md', '# Moved\n\nMoved to shared/moved.\n');
    f.put('desk/.open-books', 'books/moved\nbooks/missing\n');
    const result = await findOpenBookLines({ workspace: f.workspace, deskStateDirectory: path.join(f.root, 'desk'), query: 'needle' });
    const moved = result.books_unavailable.find(x => x['book'] === 'moved')!;
    check(String(moved['reason']).includes('moved to shared/moved'), `1210: moved Book named ${JSON.stringify(moved)}`);
    check(String(moved['repair']).includes('deskpost basic-memory open moved') && String(moved['repair']).includes('deskpost desk close book moved --location collection'), '1210: both moved commands');
    const missing = result.books_unavailable.find(x => x['book'] === 'missing')!;
    equal(missing['repair'], 'restore the Book directory, or close it with deskpost desk close book missing', '1210: missing restore advice preserved');
    check(formatFullTextResult(result).includes('moved to shared/moved'), '1210: tool text carries moved advice');
  } finally { await f.dispose(); }
}

async function section1211(): Promise<void> {
  const f = await fixture('1211');
  const legacy = await startFakeBasicMemory(f.storage, ['--surface', 'legacy']);
  try {
    const ws = path.join(f.root, 'legacy');
    equal(runCli(['init', ws, '--registry-root', path.join(f.root, 'legacy-reg')]).exit, 0, '1211: init');
    const marker = JSON.parse(fs.readFileSync(path.join(ws, '.library/workspace.json'), 'utf8'));
    marker.backend = 'basic-memory'; marker.collection_id = 'aaaaaaaa-1111-4aaa-8aaa-aaaaaaaaaaaa';
    f.put('legacy/.library/workspace.json', JSON.stringify(marker));
    f.put('legacy/.claude/.library-mcp-url', legacy.url); f.put('legacy/.claude/.library-project', marker.collection_id);
    f.put('legacy/.claude/.library-shared-root', f.storage);
    for (const slug of ['empty', 'missing']) {
      f.put(`server/books/${slug}/wiki/_book.md`, `# ${slug}\n`);
      f.put(`server/books/${slug}/wiki/_index.md`, slug === 'empty' ? '# Map\nNo local links.\n' : '# Map\n[[books/missing/wiki/absent|Absent]]\n');
      f.put(`server/books/${slug}/nested/page.md`, '# Nested\n');
    }
    const empty = runCli(['shared', 'archive', 'empty', '--workspace', ws, '--user-confirmed', '--json']);
    equal(empty.exit, 0, `1211: legacy no-links archive finishes ${empty.stderr}`);
    check(fs.existsSync(path.join(f.storage, 'archive/empty/nested/page.md')), '1211: nested relative path moved');
    check(!fs.existsSync(path.join(f.storage, 'books/empty/wiki/_book.md')), '1211: source moved');
    const missing = runCli(['shared', 'archive', 'missing', '--workspace', ws, '--user-confirmed', '--json']);
    check(missing.exit !== 0 && missing.stderr.includes('missing page: archive/missing/wiki/absent.md'), `1211: missing link still refused ${missing.stderr}`);
    const moves = fs.readFileSync(path.join(f.storage, '.writes.log'), 'utf8').split('\n').filter(x => x.includes('|move books/empty -> archive/empty'));
    equal(moves.length, 1, '1211: one directory move line');
  } finally { legacy.stop(); await f.dispose(); }
}

async function section1212(): Promise<void> {
  const f = await fixture('1212');
  try {
    const { findOpenBookLines, formatFullTextResult } = await import('../../src/fulltext.ts');
    for (const [page, text] of [['_book', '# Demo\n'], ['_index', '# Map\n'], ['zlast', '# Last\n']]) await createNote(f.session, 'aaaaaaaa-1111-4aaa-8aaa-aaaaaaaaaaaa', `books/demo/wiki/${page}.md`, text!);
    f.put('desk/.open-books', 'shared/demo\n');
    const result = await findOpenBookLines({ workspace: f.workspace, deskStateDirectory: path.join(f.root, 'desk'), query: 'no hit', limits: { maxFilesScanned: 2 } });
    equal(result.pages_scanned, 2, `1212: both pages read ${JSON.stringify(result)}`);
    equal(result.pages_withheld.length, 0, `1212: no withheld pages ${JSON.stringify(result.pages_withheld)}`);
    equal(result.books_partly_searched.length, 0, '1212: exact last page fully searched');
    equal(result.books_searched, 1, '1212: exhausted complete Book counted searched');
    const clean = { ...result, query: 'small\tlongestword', match_count_is_floor: false, budget_note: '', books_partly_searched: [], books_not_reached: [] };
    check(formatFullTextResult(clean).includes("Try one word, such as 'longestword'."), '1212: phrase splits on tab');
    check(!formatFullTextResult({ ...clean, query: 'small longestword', books_unavailable: [{ book: 'broken', reason: 'unreadable', repair: 'repair' }] }).includes('was matched whole'), '1212: unreadable Book suppresses phrase hint');
    check(!formatFullTextResult({ ...clean, query: 'small longestword', pages_withheld: [{ book: 'demo', page: 'page', reason: 'unreadable' }] }).includes('was matched whole'), '1212: unreadable page suppresses phrase hint');
    check(!formatFullTextResult({ ...clean, query: 'small longestword', books_partly_searched: [{ book: 'demo' }] }).includes('was matched whole'), '1212: partial Book suppresses phrase hint');
  } finally { await f.dispose(); }
}

async function section1213(): Promise<void> {
  const f = await fixture('1213');
  try {
    f.book('demo'); f.put('ws/collection/books/demo/wiki/x/page.md', '# Secret body\n');
    f.put('ws/collection/projects/alpha/x/page.md', '# Secret body\n');
    f.put('ws/.claude/seats/first/.open-books', 'books/demo\n');
    f.put('ws/.claude/seats/first/.open-projects', 'projects/alpha\n');
    for (const tool of ['read_open_book_page', 'read_open_project_page']) {
      const r = f.cli(['mcp', 'call', tool, '--slug', tool === 'read_open_book_page' ? 'demo' : 'alpha', '--page', 'notes/x/page', '--seat', 'first']);
      const envelope = f.json(r)['result'];
      const text = (envelope?.content?.[0]?.text ?? r.stderr).replace(/^(?:Book|Project) read rejected: /, '');
      check(envelope?.isError === true, `1213: ${tool} refuses`);
      equal(text.split('.')[0] + '.', tool === 'read_open_book_page' ? 'That page is not in this Book.' : 'That page is not in this Project.', `1213: ${tool} first sentence unchanged`);
      check(text.includes('Did you mean x/page?') && !text.includes('Secret body'), `1213: ${tool} suggests extra-prefix page ${text}`);
    }
  } finally { await f.dispose(); }
}

async function section1214(): Promise<void> {
  const f = await fixture('1214');
  try {
    f.book('letters'); f.book('closed');
    f.put('ws/collection/books/letters/wiki/notes/same.md', '# Private letter body\n');
    f.put('ws/collection/books/closed/wiki/notes/same.md', '# Closed body\n');
    f.put('ws/.claude/seats/first/.open-books', 'books/letters\n');
    f.put('ws/.claude/seats/first/.open-projects', 'projects/alpha\n');
    const read = (page: string) => {
      const r = f.cli(['mcp', 'call', 'read_open_project_page', '--slug', 'alpha', '--page', page, '--seat', 'first']);
      return (f.json(r)['result']?.content?.[0]?.text ?? r.stderr).replace(/^Project read rejected: /, '');
    };
    const text = read('notes/same');
    check(text.startsWith('That page is not in this Project.'), '1214: first sentence unchanged');
    check(text.includes('read_open_book_page') && text.includes('letters') && text.includes('notes/same'), `1214: names open Book and read route ${text}`);
    check(!text.includes('Private letter body') && !text.includes('Closed body') && !text.includes("slug: closed"), '1214: no content or closed Book disclosed');
    equal(read('notes/absent'), "That page is not in this Project. A Project Hub's root page is '_project'.", '1214: absent everywhere preserves wording');
  } finally { await f.dispose(); }
}

async function section1216(): Promise<void> {
  const f = await fixture('1216');
  try {
    const gated = (args: string[]) => { const p = f.cli([...args, '--preflight', '--json']); return f.cli([...args, '--user-confirmed', '--plan-id', String(f.json(p)['plan_id']), '--json']); };
    f.book('empty', '# Map\nNo local links.\n');
    equal(gated(['shared', 'archive', 'empty']).exit, 0, '1216: no-links archive');
    const restored = gated(['shared', 'restore', 'empty']);
    equal(restored.exit, 0, `1216: no-links restore ${restored.stderr}`);
    const original = '# Map\n[[books/links/wiki/_book|Root]]\nbooks/links/wiki/_book\ncollection/books/links/wiki/_book\nshared/books/links/wiki/_book\n';
    f.book('links', original);
    equal(gated(['shared', 'archive', 'links']).exit, 0, '1216: path archive');
    equal(gated(['shared', 'restore', 'links']).exit, 0, '1216: path restore');
    equal(fs.readFileSync(path.join(f.workspace, 'collection/books/links/wiki/_index.md'), 'utf8'), original, '1216: all path forms round-trip');
    f.book('missing', '# Map\n[[books/missing/wiki/_book|Root]]\n');
    equal(gated(['shared', 'archive', 'missing']).exit, 0, '1216: seed missing-page archive');
    f.put('ws/collection/archive/missing/wiki/_index.md', '# Map\n[[archive/missing/wiki/absent|Absent]]\n');
    const missing = gated(['shared', 'restore', 'missing']);
    check(missing.exit !== 0 && missing.stderr.includes('missing page: books/missing/wiki/absent.md'), `1216: missing target still refused ${missing.stderr}`);
    check(!fs.existsSync(path.join(f.workspace, 'collection/books/missing')), '1216: missing page never moves Book');
  } finally { await f.dispose(); }
}

async function section1217(): Promise<void> {
  const f = await fixture('1217');
  try {
    equal(f.cli(['shelf', 'new', 'demo', '--title', 'Demo', '--summary', 'Publish.']).exit, 0, '1217: Shelf Book');
    f.put('ws/shelf/demo/wiki/page.md', '# Page\nBody.\n');
    equal(f.cli(['shelf', 'rebuild', 'demo']).exit, 0, '1217: rebuild');
    f.put('ws/.claude/seats/first/.open-books', 'shelf/demo\n');
    const r = f.cli(['publish', 'demo', '--title', 'Demo', '--summary', 'Publish.', '--preflight', '--json']);
    equal(r.exit, 0, `1217: preview ${r.stderr}`);
    const route = String(f.json(r)['shared_route'] ?? '');
    check(route.includes('deskpost shared promote') && route.includes('shared new-book'), `1217: connected preview names shared route ${r.stdout}`);
    // s242: the Shelf deletion's default reason names the destination the publish verifies, this Library's own collection,
    // never the shared collection that only the gated shared promote reaches; a supplied --reason is kept as given.
    const own = "Published and verified in this Library's own collection.";
    equal(String(f.json(r)['local_delete_plan']?.['reason'] ?? ''), own, '1217: publish deletion reason names the verified destination');
    const supplied = f.cli(['publish', 'demo', '--title', 'Demo', '--summary', 'Publish.', '--reason', 'Kept by hand in collection/books/demo.', '--preflight', '--json']);
    equal(String(f.json(supplied)['local_delete_plan']?.['reason'] ?? ''), 'Kept by hand in collection/books/demo.', `1217: supplied reason verbatim ${supplied.stderr}`);
    const batchFile = f.put('batch.json', JSON.stringify({ items: [{ shelf_book_slug: 'demo', book_slug: 'demo', book_title: 'Demo', summary: 'Publish.' }] }));
    const batch = f.cli(['publish', 'batch', '--plan', batchFile, '--preflight', '--json']);
    equal(batch.exit, 0, `1217: batch preview ${batch.stderr}`);
    equal(String(f.json(batch)['items']?.[0]?.['child_plan']?.['local_delete_plan']?.['reason'] ?? ''), own, '1217: batch deletion reason names the verified destination');
    const { defaultDeleteReason } = await import('../../src/publish.ts');
    equal(defaultDeleteReason(false), 'Published and verified in the shared collection.', '1217: a shared-backend publish names the shared collection');
    check(!defaultDeleteReason(true).includes('shared'), '1217: a local publish never names the shared collection');
  } finally { await f.dispose(); }
}

async function section1218(): Promise<void> {
  const { stripTypeScriptTypes } = await import('node:module');
  const source = fs.readFileSync(path.join(PROGRAM_ROOT, 'kernel/src/shelfcarry.ts'), 'utf8');
  const implementation = source.match(/function carriedBytes\([\s\S]*?\n\}/)![0];
  const carry: (bytes: Buffer) => Buffer = new Function(stripTypeScriptTypes(implementation) + '; return carriedBytes;')();
  for (const tail of ['  go_words: still here\n', '\tgo_words: still here\r\n']) {
    const original = Buffer.from('---\nreview: pending\ngo_words: old\n---\n' + tail);
    const bytes = Buffer.from(original);
    const expected = Buffer.from('---\nreview: pending\n---\n' + tail);
    check(carry(bytes).equals(expected), `1218: strips only the frontmatter field: ${JSON.stringify(tail)}`);
    check(bytes.equals(original), '1218: input bytes untouched');
  }
  const ordinary = Buffer.from('---\r\nreview: pending\r\ngo_words: old\r\n---\r\nOrdinary letter.\r\n');
  const expectedOrdinary = Buffer.from('---\r\nreview: pending\r\n---\r\nOrdinary letter.\r\n');
  check(carry(ordinary).equals(expectedOrdinary), '1218: ordinary letter carries without go field');
  // Node emits the TypeScript-strip warning on the next turn; leave the suite's result line last.
  await sleep(0);
}

async function section1219(): Promise<void> {
  // ONE SECTION OF A SHARED PAGE ADDED OR EXTENDED, AND NOTHING ELSE MOVES (kickoffs/s211 row 1).
  const f = await fixture('1219');
  try {
    equal(f.gated(['shared', 'new-book', 'demo', '--title', 'Demo', '--summary', 'Sections.']).exit, 0, '1219: shared Book');
    equal(f.cli(['basic-memory', 'open', 'demo', '--seat', 'first', '--json']).exit, 0, '1219: open shared Book');
    const content = f.put('content.md', '# Notes\n\nIntro line.\n\n## One\n\n- first item\n\n## Two\n\nSome prose.\n\n```text\n## not a heading\n```\n\n## Three\n\nLast line.\n');
    equal(f.gated(['shared', 'add-page', 'demo', 'notes', '--content-path', content]).exit, 0, '1219: seed page');
    const read = () => { const r = f.cli(['mcp', 'call', 'read_open_book_page', '--slug', 'demo', '--page', 'notes', '--place', 'shared', '--seat', 'first']); return JSON.parse(r.stdout).result.content[0].text as string; };
    const changes = (preview: Record<string, any>, tag: string) => ((preview['diff'] ?? []) as string[]).slice(2).filter((line) => line.startsWith(tag)).map((line) => line.slice(1));
    const cases: { option: string; heading: string; body: string; added: string[]; expected: (before: string) => string }[] = [
      { option: '--append-section', heading: 'Notes', body: 'More intro.\n', added: ['', 'More intro.'], expected: (before) => before.replace('Intro line.\n\n## One', 'Intro line.\n\nMore intro.\n\n## One') },
      { option: '--append-section', heading: 'One', body: '- second item\n', added: ['- second item'], expected: (before) => before.replace('- first item\n', '- first item\n- second item\n') },
      { option: '--append-section', heading: 'Two', body: 'More prose.\n', added: ['', 'More prose.'], expected: (before) => before.replace('```\n\n## Three', '```\n\nMore prose.\n\n## Three') },
      { option: '--add-section', heading: 'Four', body: 'Added body.\n', added: ['', '## Four', '', 'Added body.'], expected: (before) => before.replace(/\n+$/, '') + '\n\n## Four\n\nAdded body.\n' },
    ];
    for (const one of cases) {
      const before = read();
      check((before.match(/^---$/gm) ?? []).length === 2, `1219: ${one.option} ${one.heading}: the page has one frontmatter block: ${before}`);
      f.put('content.md', one.body);
      const args = ['shared', 'replace-page', 'demo', 'notes', one.option, one.heading, '--content-path', content, '--seat', 'first'];
      const preview = f.cli([...args, '--preflight', '--json']);
      const planned = f.json(preview);
      check(preview.exit === 0, `1219: ${one.option} ${one.heading} previews: ${preview.stderr}`);
      equal(changes(planned, '-').join('|'), '', `1219: ${one.option} ${one.heading} removes no line`);
      equal(changes(planned, '+').sort().join('|'), [...one.added].sort().join('|'), `1219: ${one.option} ${one.heading} adds exactly its lines`);
      const applied = f.cli([...args, '--user-confirmed', '--plan-id', String(planned['plan_id']), '--json']);
      equal(applied.exit, 0, `1219: ${one.option} ${one.heading} applies: ${applied.stderr}`);
      equal(read(), one.expected(before), `1219: ${one.option} ${one.heading}: every other byte of the reader's text is equal`);
    }
    const settled = read();
    f.put('content.md', Array.from({ length: 45 }, (_, at) => 'Added line ' + at).join('\n') + '\n');
    const long = f.json(f.cli(['shared', 'replace-page', 'demo', 'notes', '--append-section', 'Notes', '--content-path', content, '--seat', 'first', '--preflight', '--json']));
    equal(long['diff']?.length, 40, '1219: long diff is capped');
    equal(long['diff_truncated'], true, '1219: long diff discloses truncation');
    const refusals: { why: string; body: string; args: string[]; names: string }[] = [
      { why: 'a level-two heading in the content', body: '## Sneaky\nline\n', args: ['--append-section', 'One'], names: '--append-section' },
      { why: 'a frontmatter block in the content', body: '---\ntitle: notes\n---\nline\n', args: ['--add-section', 'Five'], names: '--add-section' },
      { why: 'append to a missing section', body: 'line\n', args: ['--append-section', 'Missing'], names: '--add-section' },
      { why: 'add an existing section', body: 'line\n', args: ['--add-section', 'One'], names: '--append-section' },
      { why: 'both options', body: 'line\n', args: ['--append-section', 'One', '--add-section', 'Five'], names: '--add-section' },
    ];
    // EVERY REFUSAL ALSO ON APPLY (kickoffs/s211-r2 row 2, Nit 4): with the plan_id of an earlier preview, never applied.
    f.put('content.md', '- never applied\n');
    const earlier = String(f.json(f.cli(['shared', 'replace-page', 'demo', 'notes', '--append-section', 'One', '--content-path', content, '--seat', 'first', '--preflight', '--json']))['plan_id']);
    for (const one of refusals) {
      f.put('content.md', one.body);
      for (const mode of [['--preflight'], ['--user-confirmed', '--plan-id', earlier]]) {
        const refused = f.cli(['shared', 'replace-page', 'demo', 'notes', ...one.args, '--content-path', content, '--seat', 'first', ...mode, '--json']);
        check(refused.exit !== 0 && refused.stderr.includes(one.names), `1219: ${one.why} refused naming ${one.names} (${mode[0]}): ${refused.stdout} ${refused.stderr}`);
      }
    }
    for (const mode of [['--preflight'], ['--user-confirmed', '--plan-id', earlier]]) {
      const fromChange = f.cli(['shared', 'replace-page', 'demo', 'notes', '--append-section', 'One', '--from-change', '20261115T000000Z-aaaaaaaa-0000-4000-8000-000000000000-00000000', '--base', '--seat', 'first', ...mode, '--json']);
      check(fromChange.exit !== 0 && fromChange.stderr.includes('--from-change') && fromChange.stderr.includes('--append-section'), `1219: --from-change with --append-section refused (${mode[0]}): ${fromChange.stderr}`);
    }
    equal(read(), settled, '1219: every refusal wrote nothing');
    // A CRLF PAGE KEEPS ITS LINE ENDINGS (kickoffs/s211-r2 row 2, Nit 1). The stand-in folds CRLF on every write_note, so
    // the page is written through it and its stored file then given CRLF; the text sent is the one proposed_sha256 names,
    // which the plan_id binds and the apply writes.
    f.put('content.md', '# Crlf\n\nIntro.\n\n## One\n\n- first\n');
    equal(f.gated(['shared', 'add-page', 'demo', 'crlf', '--content-path', content]).exit, 0, '1219: seed the CRLF page');
    const stored = path.join(f.storage, 'books', 'demo', 'wiki', 'crlf.md');
    fs.writeFileSync(stored, fs.readFileSync(stored, 'utf8').replace(/\r?\n/g, '\r\n'));
    const crlfBody = '# Crlf\r\n\r\nIntro.\r\n\r\n## One\r\n\r\n- first\r\n';
    f.put('content.md', '- added\n');
    const crlfArgs = ['shared', 'replace-page', 'demo', 'crlf', '--append-section', 'One', '--content-path', content, '--seat', 'first'];
    const crlfPlan = f.json(f.cli([...crlfArgs, '--preflight', '--json']));
    const digest = (text: string) => createHash('sha256').update(text).digest('hex');
    equal(crlfPlan['current_sha256'], digest(crlfBody), '1219: the CRLF page is read with its CRLF line endings');
    equal(crlfPlan['proposed_sha256'], digest(crlfBody + '- added\r\n'), '1219: a CRLF page gains its line with CRLF, every other byte equal');
    equal(f.cli([...crlfArgs, '--user-confirmed', '--plan-id', String(crlfPlan['plan_id']), '--json']).exit, 0, '1219: the CRLF append applies');
    // AN UPKEEP-GRANTED SEAT applies with --plan-id alone, as with a whole replace-page.
    equal(f.gated(['shared', 'upkeep', 'demo', '--seats', 'first']).exit, 0, '1219: upkeep granted');
    f.put('content.md', '- third item\n');
    const args = ['shared', 'replace-page', 'demo', 'notes', '--append-section', 'One', '--content-path', content, '--seat', 'first'];
    const kept = f.json(f.cli([...args, '--preflight', '--json']));
    equal(kept['confirmation_required'], false, '1219: an upkeep-granted section append needs no yes');
    const alone = f.cli([...args, '--plan-id', String(kept['plan_id']), '--json']);
    equal(alone.exit, 0, `1219: --plan-id alone applies under upkeep: ${alone.stderr}`);
    equal(read(), settled.replace('- second item\n', '- second item\n- third item\n'), '1219: the upkeep append added only its line');
  } finally { await f.dispose(); }
}

async function section1220(): Promise<void> {
  // A SHARED PAGE TAKEN OUT TO A FILE WITH THE READER'S HASH, AND THE PREVIEW NAMES THE SAME HASH (kickoffs/s211 row 2).
  const f = await fixture('1220');
  try {
    for (const slug of ['demo', 'other']) equal(f.gated(['shared', 'new-book', slug, '--title', slug, '--summary', 'Get page.']).exit, 0, `1220: shared Book ${slug}`);
    equal(f.cli(['basic-memory', 'open', 'demo', '--seat', 'first', '--json']).exit, 0, '1220: open shared Book demo only');
    const content = f.put('content.md', '# Notes\n\nIntro line.\n\n## One\n\n- first item\n');
    for (const slug of ['demo', 'other']) equal(f.gated(['shared', 'add-page', slug, 'notes', '--content-path', content]).exit, 0, `1220: seed page in ${slug}`);
    const read = () => { const r = f.cli(['mcp', 'call', 'read_open_book_page', '--slug', 'demo', '--page', 'notes', '--place', 'shared', '--seat', 'first']); const items = JSON.parse(r.stdout).result.content; return { text: items[0].text as string, sha256: String(items[1]?.text ?? '').replace(/^sha256: /, '') }; };
    const before = read();
    check(/^[0-9a-f]{64}$/.test(before.sha256), `1220: the reader gives a hash: ${before.sha256}`);
    const out = path.join(f.root, 'out', 'notes.md');
    const got = f.cli(['shared', 'get-page', 'demo', 'notes', '--out', out, '--seat', 'first', '--json']);
    equal(got.exit, 0, `1220: get-page runs: ${got.stderr}`);
    const answer = f.json(got);
    equal(answer['sha256'], before.sha256, "1220: get-page's sha256 is the reader's");
    equal(createHash('sha256').update(fs.existsSync(out) ? fs.readFileSync(out) : Buffer.alloc(0)).digest('hex'), before.sha256, "1220: the file's hash is the reader's");
    equal(fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '', before.text, "1220: the file is the reader's text, frontmatter and body");
    check(String(answer['next'] ?? '').includes('replace-page demo notes --content-path') && String(answer['next'] ?? '').includes('--preflight'), `1220: next takes it back: ${answer['next']}`);
    check(String(answer['page'] ?? '').includes('notes') && String(answer['out'] ?? '') !== '', `1220: page and out named: ${got.stdout}`);
    // A PATH WITH A SPACE STAYS ONE ARGUMENT in the next line (kickoffs/s211-r2 row 2, Nit 5).
    const spaced = path.join(f.root, 'out with space', 'notes.md');
    const spacedNext = String(f.json(f.cli(['shared', 'get-page', 'demo', 'notes', '--out', spaced, '--seat', 'first', '--json']))['next'] ?? '');
    check(spacedNext.includes(`--content-path '${spaced}'`) && spacedNext.includes('--preflight'), `1220: next quotes a path with a space: ${spacedNext}`);
    const closedOut = path.join(f.root, 'out', 'other.md');
    const closed = f.cli(['shared', 'get-page', 'other', 'notes', '--out', closedOut, '--seat', 'first', '--json']);
    check(closed.exit !== 0 && closed.stderr.includes('closed') && !fs.existsSync(closedOut), `1220: a Book closed on the Desk is refused with no file: ${closed.stderr}`);
    const taken = f.put('out/taken.md', 'keep me\n');
    const exists = f.cli(['shared', 'get-page', 'demo', 'notes', '--out', taken, '--seat', 'first', '--json']);
    check(exists.exit !== 0 && exists.stderr.includes('--out'), `1220: an existing --out is refused: ${exists.stderr}`);
    equal(fs.readFileSync(taken, 'utf8'), 'keep me\n', '1220: the existing file is kept');
    if (!fs.existsSync(out)) f.put('out/notes.md', before.text); // already failed above; the rest still runs
    const back = f.json(f.cli(['shared', 'replace-page', 'demo', 'notes', '--content-path', out, '--seat', 'first', '--preflight', '--json']));
    equal(back['status'], 'unchanged', '1220: the file passed back unchanged answers unchanged');
    fs.writeFileSync(out, fs.readFileSync(out, 'utf8').replace('Intro line.', 'Intro line, edited.'));
    const edited = f.cli(['shared', 'replace-page', 'demo', 'notes', '--content-path', out, '--seat', 'first', '--preflight', '--json']);
    const preview = f.json(edited);
    check(edited.exit === 0, `1220: the edited file previews: ${edited.stderr}`);
    const diff = ((preview['diff'] ?? []) as string[]).slice(2);
    equal(diff.filter((line) => line.startsWith('-')).join('|') + ' / ' + diff.filter((line) => line.startsWith('+')).join('|'), '-Intro line. / +Intro line, edited.', '1220: one line edited previews a one-line diff');
    equal(preview['reader_sha256'], before.sha256, "1220: the preview's reader_sha256 is the reader's hash before the write");
    equal(f.cli(['shared', 'replace-page', 'demo', 'notes', '--content-path', out, '--seat', 'first', '--user-confirmed', '--plan-id', String(preview['plan_id']), '--json']).exit, 0, '1220: the edit applies');
    equal(read().text, before.text.replace('Intro line.', 'Intro line, edited.'), "1220: the reader's text changed in that line only");
  } finally { await f.dispose(); }
}

async function section1221(): Promise<void> {
  // A SEARCH NAMES THE OPEN BOOKS IT READS (kickoffs/s211-r2 spare S1, train search-one-book).
  const f = await fixture('1221');
  try {
    const { answerReaderTool, readerContext } = await import('../../src/reader.ts');
    const { toolArgumentRefusal } = await import('../../src/mcpserve.ts');
    for (const slug of ['one', 'two', 'three']) {
      equal(f.gated(['shared', 'new-book', slug, '--title', slug, '--summary', 'Search one.']).exit, 0, `1221: shared Book ${slug}`);
      f.put('content.md', `# Page\n\nNeedle in ${slug}.\n`);
      equal(f.gated(['shared', 'add-page', slug, 'page', '--content-path', path.join(f.root, 'content.md')]).exit, 0, `1221: page in ${slug}`);
    }
    for (const slug of ['one', 'two']) equal(f.cli(['basic-memory', 'open', slug, '--seat', 'first', '--json']).exit, 0, `1221: open ${slug}`);
    const context = readerContext(f.workspace, path.join(f.workspace, '.claude'), 'first');
    const search = async (extra: Record<string, unknown>) => {
      const asked: Record<string, unknown> = { query: 'Needle', ...extra };
      try { return (await answerReaderTool(context, 'search_open_books', { required: (name) => String(asked[name] ?? ''), optional: (name) => asked[name] ?? null })).text; } catch (error) { return `REFUSED: ${(error as Error).message}`; }
    };
    const both = await search({});
    for (const slug of ['one', 'two']) {
      const example = 'read_open_book_page(' + JSON.stringify({ slug, page: 'page', place: 'shared' }) + ')';
      equal(both.split(example).length - 1, 1, '1221: one example for ' + slug + '/page');
    }
    const missing = f.cli(['shared', 'get-page', 'one', 'wiki/page', '--out', path.join(f.root, 'missing.md'), '--seat', 'first']);
    check(missing.exit !== 0 && missing.stderr.includes('Did you mean one/page?'), '1221: a get-page miss names the Book and canonical path');
    check(both.includes('Needle in one') && both.includes('Needle in two') && !both.includes('Needle in three'), `1221: no books searches every open Book, as before: ${both}`);
    const empty = await search({ books: [] });
    check(empty.startsWith('REFUSED') && empty.includes('at least one open Book slug') && !empty.includes('Needle'), `1221: empty books refuses before searching: ${empty}`);
    const onlyOne = await search({ books: ['one'] });
    check(onlyOne.includes('Needle in one') && !onlyOne.includes('Needle in two'), `1221: books ["one"] returns only one's lines: ${onlyOne}`);
    const closed = await search({ books: ['one', 'three'] });
    check(closed.startsWith('REFUSED') && closed.includes("'three'") && closed.includes('one, two') && !closed.includes('Needle'), `1221: a closed slug is refused naming it and the open ones: ${closed}`);
    check((await search({ books: 'one' })).startsWith('REFUSED'), '1221: books that is not a list is refused');
    equal(toolArgumentRefusal('search_open_books', { query: 'Needle', books: ['one'] }), null, '1221: the tool declares books');
  } finally { await f.dispose(); }
}

async function section1222(): Promise<void> {
  const f = await fixture('1222');
  try {
    equal(f.gated(['shared', 'new-book', 'demo', '--title', 'Demo', '--summary', 'Endings.']).exit, 0, '1222: Book');
    equal(f.cli(['basic-memory', 'open', 'demo', '--seat', 'first', '--json']).exit, 0, '1222: open');
    const content = f.put('content.md', '- added\n');
    const digest = (text: string) => createHash('sha256').update(text).digest('hex');
    for (const ending of ['\n', '\r\n', 'mixed']) {
      const body = ending === 'mixed' ? '# Page\r\n\n## Log\n\n- first\n' : ['# Page', '', '## Log', '', '- first', ''].join(ending);
      const stored = f.put('server/books/demo/wiki/page.md', body);
      const args = ['shared', 'replace-page', 'demo', 'page', '--append-section', 'Log', '--content-path', content];
      const r = f.cli([...args, '--seat', 'first', '--preflight', '--json']);
      equal(r.exit, 0, `1222: ${JSON.stringify(ending)} preview ${r.stderr}`);
      equal(f.json(r)['proposed_sha256'], digest(body + '- added' + (ending === 'mixed' ? '\n' : ending)), '1222: all existing endings preserved');
    }
    f.put('server/books/demo/wiki/page.md', '# Page\n');
    const special = path.join(f.root, process.platform === 'win32' ? 'space $dollar `tick' : 'space "quote $dollar `tick', 'page.md');
    const r = f.cli(['shared', 'get-page', 'demo', 'page', '--out', special, '--seat', 'first', '--json']);
    equal(r.exit, 0, `1222: get-page ${r.stderr}`);
    const next = String(f.json(r)['next'] ?? '');
    // The shared grammar subset: one literal single-quoted argument, no embedded single quote.
    const posix = /--content-path '([^']*)' --preflight$/.exec(next)?.[1];
    const powershell = /--content-path '((?:[^'\u2018-\u201b]|['\u2018-\u201b]{2})*)' --preflight$/.exec(next)?.[1]?.replace(/(['\u2018-\u201b])\1/g, '$1');
    equal(posix, special, `1222: POSIX parser reads literal path ${next}`);
    equal(powershell, special, `1222: PowerShell parser reads literal path ${next}`);
    const apostrophe = path.join(f.root, "it's", 'page.md');
    const refused = f.cli(['shared', 'get-page', 'demo', 'page', '--out', apostrophe, '--seat', 'first', '--json']);
    check(refused.exit !== 0 && /single quote/i.test(refused.stderr) && !fs.existsSync(apostrophe), '1222: single quote refused before writing');
    for (const quote of ['\u2018', '\u2019', '\u201a', '\u201b']) {
      const out = path.join(f.root, `curly${quote}`, 'page.md');
      const got = f.cli(['shared', 'get-page', 'demo', 'page', '--out', out, '--seat', 'first', '--json']);
      check(got.exit !== 0 && /nothing was written/i.test(got.stderr) && !fs.existsSync(out), `1222: U+${quote.codePointAt(0)!.toString(16)} refused before writing`);
    }
  } finally { await f.dispose(); }
}

async function section1232(): Promise<void> {
  const started = Date.now();
  const f = await fixture('1232', ['--change-before', 'bm_write:7', '--change-before', 'bm_write:11']);
  try {
    f.put('server/books/demo/wiki/_book.md', '# Demo\n');
    f.put('server/books/demo/wiki/_index.md', '# Map\n');
    f.put('server/books/demo/wiki/page.md', '# Page\n');
    equal(f.cli(['basic-memory', 'open', 'demo', '--seat', 'first', '--json']).exit, 0, '1232: open');
    const out = path.join(f.root, 'space $dollar `tick', 'page.md');
    const next = String(f.json(f.cli(['shared', 'get-page', 'demo', 'page', '--out', out, '--seat', 'first', '--json']))['next']);
    // One actual repair output pins the helper's use; every quote character then crosses the real parser too.
    const content = f.put('content\u2019;Write-Output marker;#.md', '# Page\n');
    const failed = f.gated(['shared', 'add-page', 'demo', 'new-page', '--content-path', content]);
    const repair = /Repair: (deskpost shared [^\r\n]* --preflight)/.exec(failed.stderr)?.[1];
    check(!!repair, `1232: actual repair printed: ${failed.stderr}`);
    const cases = [{ line: next, path: out }, ...(repair ? [{ line: repair, path: content }] : [])];
    const shared = await import('../../src/sharedwrite.ts');
    check(typeof shared.quoteSharedCommandPath === 'function', '1232: the repair quoting helper is available for every character');
    if (typeof shared.quoteSharedCommandPath === 'function') {
      for (const quote of ["'", '\u2018', '\u2019', '\u201a', '\u201b', '\u2032']) {
        const value = path.join(f.root, `path${quote};Write-Output marker;#.md`);
        cases.push({ line: `deskpost shared add-page demo page --content-path ${shared.quoteSharedCommandPath(value, 'win32')} --preflight`, path: value });
      }
    }
    // The real PowerShell parser's answer for each printed command, captured once at d6c23e53 (kickoffs/s225, standing
    // answer 4), with the fixture folder written <root>: every one parsed with no errors as one statement, and the
    // value after --content-path is the path, whole. The printed commands must stay exactly those forms.
    const parsed: { line: string; value: string }[] = [
      { line: "deskpost shared replace-page demo page --content-path '<root>\\space $dollar `tick\\page.md' --preflight", value: "<root>\\space $dollar `tick\\page.md" },
      { line: "deskpost shared add-page demo new-page --content-path '<root>\\content\u2019\u2019;Write-Output marker;#.md' --preflight", value: "<root>\\content\u2019;Write-Output marker;#.md" },
      { line: "deskpost shared add-page demo page --content-path '<root>\\path'';Write-Output marker;#.md' --preflight", value: "<root>\\path';Write-Output marker;#.md" },
      { line: "deskpost shared add-page demo page --content-path '<root>\\path\u2018\u2018;Write-Output marker;#.md' --preflight", value: "<root>\\path\u2018;Write-Output marker;#.md" },
      { line: "deskpost shared add-page demo page --content-path '<root>\\path\u2019\u2019;Write-Output marker;#.md' --preflight", value: "<root>\\path\u2019;Write-Output marker;#.md" },
      { line: "deskpost shared add-page demo page --content-path '<root>\\path\u201a\u201a;Write-Output marker;#.md' --preflight", value: "<root>\\path\u201a;Write-Output marker;#.md" },
      { line: "deskpost shared add-page demo page --content-path '<root>\\path\u201b\u201b;Write-Output marker;#.md' --preflight", value: "<root>\\path\u201b;Write-Output marker;#.md" },
      { line: "deskpost shared add-page demo page --content-path '<root>\\path\u2032;Write-Output marker;#.md' --preflight", value: "<root>\\path\u2032;Write-Output marker;#.md" },
    ];
    const shown = cases.map(item => ({ line: item.line.split(f.root).join('<root>'), path: item.path.split(f.root).join('<root>') }));
    equal(shown.length, parsed.length, '1232: every printed command has its recorded parse');
    for (const [index, item] of shown.entries()) {
      equal(item.line, parsed[index]?.line, `1232: the printed command is the form PowerShell was seen to parse, for ${item.path}`);
      equal(parsed[index]?.value, item.path, `1232: the recorded parse gives back one literal path argument, ${item.path}`);
    }
  } finally { await f.dispose(); }
  check(Date.now() - started < 20000, `1232: focused proof under 20 seconds (${Date.now() - started}ms)`);
}

async function section1223(): Promise<void> {
  const f = await fixture('1223');
  try {
    equal(f.gated(['shared', 'new-book', 'demo', '--title', 'Demo', '--summary', 'Now prose.']).exit, 0, '1223: Book');
    const original = '# Book page\n\n## Now\n\nPlain paragraphs.\n';
    const content = f.put('content.md', original);
    equal(f.gated(['shared', 'add-page', 'demo', 'page', '--content-path', content]).exit, 0, '1223: page');
    f.put('content.md', '- ordinary list entry\n');
    const appended = f.gated(['shared', 'replace-page', 'demo', 'page', '--append-section', 'Now', '--content-path', content]);
    equal(appended.exit, 0, `1223: Book Now accepts ordinary list: ${appended.stderr}`);
    check(fs.readFileSync(path.join(f.storage, 'books/demo/wiki/page.md'), 'utf8').includes('- ordinary list entry'), '1223: Book addition written');
    f.put('ws/collection/projects/alpha/prose.md', original);
    const refused = f.cli(['hub', 'edit', 'alpha', '--page', 'prose', '--mode', 'append-section', '--section', 'Now', '--content-path', content]);
    check(refused.exit !== 0 && /status marker/.test(refused.stderr), `1223: Hub Now still refuses: ${refused.stderr}`);
    equal(fs.readFileSync(path.join(f.workspace, 'collection/projects/alpha/prose.md'), 'utf8'), original, '1223: Hub untouched');
  } finally { await f.dispose(); }
}

async function section1224(): Promise<void> {
  const f = await fixture('1224');
  try {
    equal(f.cli(['shelf', 'new', 'demo', '--title', 'Demo', '--summary', 'Hashes.']).exit, 0, '1224: Book');
    f.put('ws/shelf/demo/wiki/page.md', '# Page\n\n## One\n\nFirst.\n\n## Two\n\nSecond.\n');
    f.put('ws/collection/projects/alpha/page.md', '# Page\n\n## One\n\nFirst.\n\n## Two\n\nSecond.\n');
    f.put('ws/.claude/seats/first/.open-books', 'shelf/demo\n');
    f.put('ws/.claude/seats/first/.open-projects', 'projects/alpha\n');
    for (const [tool, slug] of [['read_open_book_page', 'demo'], ['read_open_project_page', 'alpha']]) {
      const args = ['mcp', 'call', tool!, '--slug', slug!, '--page', 'page', '--seat', 'first'];
      const full = JSON.parse(f.cli(args).stdout).result.content;
      const section = JSON.parse(f.cli([...args, '--section', 'One']).stdout).result.content;
      check(/^sha256: [a-f0-9]{64}$/.test(full[1]?.text ?? ''), `1224: ${tool} full label unchanged`);
      equal(section[1]?.text, 'page ' + full[1]?.text, `1224: ${tool} section names whole-page hash`);
      check(section[0]?.text.includes('First.') && !section[0]?.text.includes('Second.'), `1224: ${tool} section text only`);
    }

    const small = '### Summary\n\nReviewed café.\n\n#### Details\n\nStill in Summary.\n';
    const large = '### Logs\n\n' + 'log line\n'.repeat(15000);
    const page = '# Attempt\n\n## Handback\n\n```text\n### Hidden\n```\n\n' +
      small + '\n' + large + '\n## Next\n\n### Summary\n\nSeparate section.\n';
    f.put('ws/collection/projects/alpha/attempt.md', page);
    const args = ['mcp', 'call', 'read_open_project_page', '--slug', 'alpha', '--page', 'attempt', '--seat', 'first'];
    const read = (name: string) => JSON.parse(f.cli([...args, '--section', name]).stdout).result;
    const index = read('Handback');
    equal(index.isError, false, '1224: oversized Handback returns a successful subsection listing');
    const listing: string = index.content[0].text;
    check(listing.includes(`### Summary (${Buffer.byteLength(small)} bytes)`), '1224: lists Summary with its UTF-8 size');
    check(listing.includes(`### Logs (${Buffer.byteLength(large)} bytes)`), '1224: lists Logs with its UTF-8 size');
    check(!/Hidden|Details|log line|Separate section/.test(listing), '1224: listing omits fenced and deeper headings and bodies');
    check(listing.includes('## Handback / ### Summary'), '1224: repeated names get a qualified selector');
    equal(read('Summary').isError, true, '1224: bare duplicated names are ambiguous');
    const subsection = read('## Handback / ### Summary');
    equal(subsection.isError, false, '1224: reads a named ### subsection');
    equal(subsection.content[0].text, small, '1224: includes the deeper heading and stops before its sibling');
    check(/^page sha256: [a-f0-9]{64}$/.test(index.content[1]?.text ?? ''), '1224: listing labels the whole-page hash');
    equal(subsection.content[1]?.text, index.content[1]?.text, '1224: subsection has the same whole-page hash');
    equal(read('## Next / ### Summary').content[0].text, '### Summary\n\nSeparate section.\n', '1224: qualifier selects the other parent');
    f.put('ws/collection/projects/alpha/unique.md', '# Attempt\n\n## Handback\n\n' + small);
    const unique = JSON.parse(f.cli(['mcp', 'call', 'read_open_project_page', '--slug', 'alpha', '--page', 'unique', '--seat', 'first', '--section', 'Summary']).stdout).result;
    equal(unique.content[0].text, small, '1224: a unique subsection still works by bare name');
  } finally { await f.dispose(); }
}

async function section1225(): Promise<void> {
  const started = Date.now();
  for (const action of ['add-page', 'remove-page']) {
    const first = action === 'add-page' ? 7 : 6;
    const f = await fixture('1225-' + action, ['--change-before', `bm_write:${first}`, '--change-before', `bm_write:${first + 4}`]);
    try {
      f.put('server/books/demo/wiki/_book.md', '# Demo\n');
      const mapFile = f.put('server/books/demo/wiki/_index.md', '# Map\n' + (action === 'remove-page' ? '\n- [[books/demo/wiki/page]] and [[books/demo/wiki/other|Other]]\n- [[books/demo/wiki/page|Page]]\n' : ''));
      const content = f.put('content.md', '# Page\n\nKept unchanged.\n');
      const page = path.join(f.storage, 'books/demo/wiki/page.md');
      if (action === 'remove-page') f.put('server/books/demo/wiki/page.md', '# Page\n\nKept unchanged.\n');
      const args = ['shared', action, 'demo', 'page', ...(action === 'add-page' ? ['--content-path', content] : [])];
      const failed = f.gated(args);
      check(failed.exit !== 0, `1225: ${action} map conflicts twice`);
      const answer = failed.stderr + failed.stdout;
      check(answer.includes(action === 'add-page' ? 'page was written' : 'page was removed') && answer.includes('reader map was not written'), `1225: partial result says what landed ${answer}`);
      check(!answer.includes("this Book's line"), '1225: no Catalog wording');
      const repair = /Repair: (deskpost shared [^\r\n]* --preflight)/.exec(answer)?.[1];
      check(!!repair, `1225: repair command named ${answer}`);
      const before = fs.existsSync(page) ? fs.readFileSync(page, 'utf8') : null;
      const writesFile = path.join(f.storage, '.writes.log');
      const beforeWrites = fs.readFileSync(writesFile, 'utf8');
      if (repair) {
        const words = [...repair.matchAll(/'([^']*)'|([^\s]+)/g)].map(m => m[1] ?? m[2]!);
        const repairArgs = words.slice(1).filter(w => w !== '--preflight');
        const fixed = f.gated(repairArgs);
        equal(fixed.exit, 0, `1225: named repair succeeds ${fixed.stderr}`);
        equal(f.json(fixed)['status'], 'written', '1225: map-only repair reports written status');
        if (action === 'remove-page') {
          const map = fs.readFileSync(mapFile, 'utf8');
          check(map.includes('[[books/demo/wiki/other|Other]]') && !map.includes('[[books/demo/wiki/page'), '1225: removal keeps the neighboring link');
        }
      }
      const writes = fs.readFileSync(writesFile, 'utf8').slice(beforeWrites.length).split('\n').map(line => line.split('|')[1]?.replace(/^(?:edit|delete) /, ''));
      check(!writes.includes('books/demo/wiki/page.md'), `1225: ${action} repair sent no page write or removal: ${writes.join(', ')}`);
      check(writes.includes('books/demo/wiki/_index.md'), `1225: ${action} repair wrote the map`);
      const map = fs.readFileSync(mapFile, 'utf8');
      equal(map.includes('[[books/demo/wiki/page|page]]'), action === 'add-page', '1225: repaired map matches page state');
      check(map.includes('another writer'), '1225: concurrent map text preserved');
      equal(fs.existsSync(page) ? fs.readFileSync(page, 'utf8') : null, before, '1225: repair never rewrites the page');
      if (action === 'add-page') {
        // The injected conflicts have run. Reuse this Library and server for an ordinary add.
        const withUnaliased = map + '\n- [[books/demo/wiki/linked]]\n';
        fs.writeFileSync(mapFile, withUnaliased);
        const added = f.gated(['shared', 'add-page', 'demo', 'linked', '--content-path', content]);
        equal(added.exit, 0, '1225: add page with an existing map link');
        equal(fs.readFileSync(mapFile, 'utf8'), withUnaliased, '1225: existing unaliased link is kept once');
      }
    } finally { await f.dispose(); }
  }
  check(Date.now() - started < 30000, `1225: focused proof under 30 seconds (${Date.now() - started}ms)`);
}

async function section1226(): Promise<void> {
  const f = await fixture('1226');
  try {
    equal(f.cli(['shelf', 'new', 'letters-like', '--title', 'Letters', '--summary', 'Reader remedy.']).exit, 0, '1226: Book');
    f.put('ws/shelf/letters-like/wiki/notes/x.md', '# A letter\n');
    f.put('ws/.claude/seats/first/.open-projects', 'projects/alpha\n');
    const args = ['mcp', 'call', 'read_open_project_page', '--slug', 'alpha', '--page', 'notes/x', '--seat', 'first'];
    const read = () => JSON.parse(f.cli(args).stdout).result.content[0].text as string;
    const original = read();
    check(original.includes('That page is not in this Project.') && !original.includes('read_open_book_page'), '1226: original refusal');
    f.put('ws/.claude/seats/first/.open-books', 'shelf/letters-like\n');
    const withBook = read();
    check(withBook.startsWith(original) && withBook.includes('read_open_book_page') && withBook.includes('slug: letters-like') && withBook.includes('page: notes/x'), `1226: remedy names open Book ${withBook}`);
    f.put('ws/.claude/seats/first/.open-books', '');
    equal(read(), original, '1226: no such open Book leaves refusal unchanged');
  } finally { await f.dispose(); }
}

async function section1227(): Promise<void> {
  const f = await fixture('1227');
  try {
    const { answerReaderTool, readerContext, readerEnvelope } = await import('../../src/reader.ts');
    const { toolArgumentRefusal } = await import('../../src/mcpserve.ts');
    const content = '# First heading\n\n## One\n\nPrivate body words.\n';
    equal(f.cli(['shelf', 'new', 'demo', '--title', 'Demo', '--summary', 'Hash only.']).exit, 0, '1227: Book');
    f.put('ws/shelf/demo/wiki/page.md', content);
    f.put('ws/collection/projects/alpha/page.md', content);
    f.put('ws/.claude/seats/first/.open-books', 'shelf/demo\n');
    f.put('ws/.claude/seats/first/.open-projects', 'projects/alpha\n');
    const context = readerContext(f.workspace, path.join(f.workspace, '.claude'), 'first');
    for (const [tool, slug] of [['read_open_book_page', 'demo'], ['read_open_project_page', 'alpha']]) {
      const ask = (extra: Record<string, unknown>) => {
        const given: Record<string, unknown> = { slug, page: 'page', ...extra };
        return answerReaderTool(context, tool!, { required: name => String(given[name] ?? ''), optional: name => given[name] });
      };
      const full = await ask({});
      const only = await ask({ hash_only: true });
      equal(only.text, `sha256: ${full.sha256}\nlines: 5\ntitle: First heading`, `1227: ${tool} summary is whole-page hash, line count and title`);
      check(!JSON.stringify(readerEnvelope(1, only.text, false, only.sha256)).includes('Private body words'), '1227: no body in envelope');
      equal((await ask({ hash_only: false })).text, full.text, '1227: false unchanged');
      equal(toolArgumentRefusal(tool!, { slug, page: 'page', hash_only: true }), null, '1227: tool declares boolean');
      let invalid = false;
      try { await ask({ hash_only: 'true' }); } catch { invalid = true; }
      check(invalid, '1227: nonboolean refused');
      let missing = false;
      try { await ask({ hash_only: true, page: 'missing' }); } catch { missing = true; }
      check(missing, '1227: missing page checks retained');
      const desk = tool === 'read_open_book_page' ? 'books' : 'projects';
      const deskFile = path.join(f.workspace, `.claude/seats/first/.open-${desk}`);
      const saved = fs.readFileSync(deskFile, 'utf8'); fs.writeFileSync(deskFile, '');
      let closed = false;
      try { await ask({ hash_only: true }); } catch { closed = true; }
      check(closed, '1227: closed read checks retained'); fs.writeFileSync(deskFile, saved);
    }
  } finally { await f.dispose(); }
}

async function section1229(): Promise<void> {
  const f = await fixture('1229');
  try {
    const { findBookPages, formatDiscoveryResult } = await import('../../src/discovery.ts');
    equal(f.cli(['shelf', 'new', 'inbox', '--title', 'Inbox', '--summary', 'Capture coverage.', '--capture']).exit, 0, '1229: capture Book');
    f.put('ws/shelf/inbox/wiki/000-fixtures/2001.md', '# Secret subject\n\nUnsearched body.\n');
    for (let page = 1; page <= 2000; page++) {
      f.put(`ws/shelf/inbox/wiki/000-fixtures/${String(page).padStart(4, '0')}.md`, '# Other subject\n');
    }
    equal(f.cli(['shelf', 'rebuild', 'inbox']).exit, 0, '1229: manifest');
    const defaults = 'shelf/holding\nshelf/letters\nshelf/reports\n';
    f.put('ws/.claude/seats/first/.open-books', defaults);
    const search = () => findBookPages({ workspace: f.workspace, query: 'Secret', deskStateDirectory: path.join(f.workspace, '.claude/seats/first') });
    const closed = formatDiscoveryResult(search());
    check(closed.includes('Capture notes were not searched: shelf/inbox') && closed.includes('search_open_books') && closed.includes('deskpost triage inventory'), `1229: closed coverage and remedies ${closed}`);
    check(!closed.includes('Unsearched body.'), '1229: coverage never exposes body');
    f.put('ws/.claude/seats/first/.open-books', defaults + 'shelf/inbox\n');
    const open = search();
    check(!formatDiscoveryResult(open).includes('Capture notes were not searched:'), '1229: no warning when no capture notes were skipped');
    equal(open.shelf_books_searched, open.shelf_books_total, '1229: open capture Book counted as searched');
    equal(open.match_count, 1, '1229: only the late capture title matches');
    equal(open.results[0]?.page, '000-fixtures/2001', '1229: finds the capture title after 2,000 earlier pages');

    fs.renameSync(path.join(f.workspace, 'shelf/inbox/wiki'), path.join(f.workspace, 'shelf/inbox/wiki-saved'));
    f.put('ws/shelf/inbox/wiki', 'A file in place of the wiki directory.');
    const unreadable = search();
    equal(unreadable.shelf_books_searched, open.shelf_books_searched - 1, '1229: unreadable capture Book not counted as searched');
    check(unreadable.books_unavailable.some(book => book.book_root === 'shelf/inbox' && book.status === 'unreadable'),
      '1229: unreadable capture Book named in coverage');
  } finally { await f.dispose(); }
}

async function section1230(): Promise<void> {
  const f = await fixture('1230');
  try {
    const { findOpenBookLines, formatFullTextResult } = await import('../../src/fulltext.ts');
    for (const slug of ['one', 'two']) {
      equal(f.cli(['shelf', 'new', slug, '--title', slug, '--summary', 'Budget.']).exit, 0, `1230: ${slug}`);
      f.put(`ws/shelf/${slug}/wiki/page.md`, '# Page\nNeedle\n');
    }
    f.put('ws/.claude/seats/first/.open-books', 'shelf/one\nshelf/two\n');
    const result = await findOpenBookLines({ workspace: f.workspace, query: 'Needle', deskStateDirectory: path.join(f.workspace, '.claude/seats/first'), limits: { maxFilesScanned: 1 } });
    equal(result.books_searched, 0, '1230: incomplete local Books never counted as searched');
    equal(result.books_partly_searched.map(b => b['book']).join(), 'one', '1230: first local Book named partial');
    equal(result.books_not_reached.map(b => b['book']).join(), 'two', '1230: second local Book named not reached');
    const answer = formatFullTextResult(result);
    check(answer.includes('Books partly searched: one.') && answer.includes('Books not reached: two.'), `1230: answer names every unfinished Book ${answer}`);
  } finally { await f.dispose(); }
}

async function section1231(): Promise<void> {
  const f = await fixture('1231');
  try {
    const { answerReaderTool, readerContext } = await import('../../src/reader.ts');
    const { toolArgumentRefusal } = await import('../../src/mcpserve.ts');
    for (const slug of ['alpha', 'beta', 'closed']) {
      f.put(`ws/collection/projects/${slug}/_project.md`, `# ${slug}\n`);
      f.put(`ws/collection/projects/${slug}/notes/page.md`, `# Page\nNeedle ${slug}\n`);
    }
    f.put('ws/.claude/seats/first/.open-projects', 'projects/alpha\nprojects/beta\n');
    const context = readerContext(f.workspace, path.join(f.workspace, '.claude'), 'first');
    const search = (given: Record<string, unknown>) => answerReaderTool(context, 'search_open_books', { required: name => String(given[name] ?? ''), optional: name => given[name] });
    const result = (await search({ query: 'Needle', place: 'project' })).text;
    check(result.includes('projects/alpha') && result.includes('projects/beta') && !result.includes('Needle closed'), `1231: only open Projects ${result}`);
    check(result.includes('notes/page:2: Needle alpha') && result.includes('notes/page:2: Needle beta'), '1231: canonical page and line');
    equal(toolArgumentRefusal('search_open_books', { query: 'Needle', place: 'project' }), null, '1231: project place declared');
    const books = (await search({ query: 'Needle', place: 'shelf' })).text;
    check(!books.includes('Needle alpha') && !books.includes('Needle beta'), '1231: Book place unchanged');
    f.put('ws/.claude/seats/first/.open-projects', 'projects/alpha\narchive/projects/alpha\n');
    const ambiguous = (await search({ query: 'Needle', place: 'project' })).text;
    check(!ambiguous.includes('Needle alpha') && ambiguous.includes('ambiguous'), `1231: ambiguous Project withheld ${ambiguous}`);
    const { markerPath, readMarker } = await import('../../src/workspace.ts');
    const { markerConnection } = await import('../../src/basicmemory.ts');
    const connection = markerConnection(f.workspace)!;
    f.put('ws/.claude/.library-mcp-url', connection.url);
    f.put('ws/.claude/.library-project', connection.collection_id);
    fs.writeFileSync(markerPath(f.workspace), JSON.stringify({ ...readMarker(f.workspace), backend: 'basic-memory' }));
    for (const slug of ['alpha', 'beta', 'closed']) f.put(`server/projects/${slug}/notes/page.md`, `# Remote page\nRemote needle ${slug}\n`);
    f.put('ws/.claude/seats/first/.open-projects', 'projects/alpha\nprojects/beta\n');
    const remoteCall = f.cli(['mcp', 'call', 'search_open_books', '--query', 'Remote needle', '--place', 'project', '--seat', 'first']);
    const remote = String(JSON.parse(remoteCall.stdout).result.content[0].text);
    check(remote.includes('[projects/alpha] notes/page:2: Remote needle alpha') && remote.includes('[projects/beta] notes/page:2: Remote needle beta') && !remote.includes('Remote needle closed'), `1231: shared Project pages use the same open checks ${remote}`);
  } finally { await f.dispose(); }
}

async function section1233(): Promise<void> {
  const f = await fixture('1233');
  try {
    f.book('local-only');
    f.put('server/books/README.md', '# Connection catalog\n\n- [[books/remote-only/wiki/_book|Remote only]]\n');
    const read = () => JSON.parse(f.cli(['mcp', 'call', 'read_book_catalog', '--location', 'all', '--seat', 'first']).stdout).result;
    const all = read();
    check(!all.isError && all.content[0].text.includes('local-only') && all.content[0].text.includes('remote-only'), '1233: all includes local and connected Books');
    check(all.content[0].text.includes('## Basic Memory connection') && all.content[0].text.indexOf('local-only') < all.content[0].text.indexOf('## Basic Memory connection'), '1233: connection has its own heading after the local catalog');
    f.put('server/books/README.md', '');
    const partial = read();
    check(!partial.isError && partial.content[0].text.includes('local-only') && partial.content[0].text.includes("connection's catalog was left out") && partial.content[0].text.includes('no readable content'), '1233: a failed connection catalog is named without losing the local catalog');
    const marker = JSON.parse(fs.readFileSync(path.join(f.workspace, '.library/workspace.json'), 'utf8'));
    delete marker.connections;
    f.put('ws/.library/workspace.json', JSON.stringify(marker));
    const expected = fs.readFileSync(path.join(f.workspace, 'collection/books/README.md'), 'utf8') + '\n\n---\n\n' + fs.readFileSync(path.join(f.workspace, 'shelf/_catalog.md'), 'utf8') + '\n\nShared Books open with deskpost desk open book <slug> --location shared; Shelf Books with --location shelf. Both are read through read_open_book_page.';
    equal(read().content[0].text, expected, '1233: without a connection the answer stays unchanged');
  } finally { await f.dispose(); }
}

async function section1234(): Promise<void> {
  const f = await fixture('1234');
  try {
    equal(f.cli(['shelf', 'new', 'demo', '--title', 'Demo', '--summary', 'Missing pages.']).exit, 0, '1234: ordinary Book');
    f.put('ws/shelf/demo/wiki/_index.md', '# Map\n');
    f.put('ws/shelf/demo/wiki/topic/_index.md', '# Topic map\n');
    for (const slug of ['letters', 'reports']) f.put(`ws/shelf/${slug}/wiki/_book.md`, `# ${slug}\n`);
    f.put('ws/.claude/seats/first/.open-books', 'shelf/demo\nshelf/letters\nshelf/reports\n');
    const read = (slug: string, page: string) => JSON.parse(f.cli(['mcp', 'call', 'read_open_book_page', '--slug', slug, '--page', page, '--seat', 'first']).stdout).result;
    for (const page of ['index', 'topic/index']) {
      const result = read('demo', page);
      const suggested = page.replace(/index$/, '_index');
      check(result.isError && result.content[0].text.includes(`Did you mean ${suggested}?`), `1234: ${page} suggests ${suggested}: ${result.content[0].text}`);
    }
    for (const [slug, route] of [['letters', 'deskpost letters list'], ['reports', 'deskpost triage inventory']]) {
      const result = read(slug!, 'absent');
      check(result.isError && result.content[0].text.includes('That page is not in this Book.') && result.content[0].text.includes(route), `1234: ${slug} names its notes route: ${result.content[0].text}`);
    }
    equal(read('demo', 'absent').content[0].text, 'Book read rejected: That page is not in this Book.', '1234: ordinary Book refusal unchanged');
  } finally { await f.dispose(); }
}

async function section1235(): Promise<void> {
  const f = await fixture('1235');
  try {
    equal(f.gated(['shared', 'new-book', 'demo', '--title', 'Demo', '--summary', 'Unchanged upkeep.']).exit, 0, '1235: make Book');
    equal(f.gated(['shared', 'upkeep', 'demo', '--seats', 'first']).exit, 0, '1235: grant upkeep');
    const args = ['shared', 'upkeep', 'demo', '--seats', 'first', '--seat', 'first'];
    const preview = f.json(f.cli([...args, '--preflight', '--json']));
    f.put('server/.calls.log', '');
    const applied = f.cli([...args, '--user-confirmed', '--plan-id', String(preview['plan_id']), '--json']);
    const answer = f.json(applied);
    equal(applied.exit, 0, `1235: unchanged apply ${applied.stderr}`);
    equal(answer['status'], 'unchanged', '1235: unchanged status');
    check(typeof preview['plan_id'] === 'string' && preview['plan_id'].trim().length > 0, '1235: preview has a non-empty plan');
    check(Array.isArray(preview['diff']) && preview['diff'].length > 0, '1235: preview has a non-empty diff');
    equal(answer['plan_id'], preview['plan_id'], '1235: preview plan retained');
    same(answer['diff'], preview['diff'], '1235: preview diff retained');
    check(String(answer['next']).includes('no server write'), '1235: answer names no write');
    check(!/bm_write|bm_edit|bm_delete/.test(fs.readFileSync(path.join(f.storage, '.calls.log'), 'utf8')), '1235: unchanged grant writes no server note');
  } finally { await f.dispose(); }
}


async function section1236(): Promise<void> {
  const f = await fixture('1236');
  try {
    equal(f.gated(['shared', 'new-book', 'demo', '--title', 'Demo', '--summary', 'Hash forms.']).exit, 0, '1236: make Book');
    equal(f.cli(['basic-memory', 'open', 'demo', '--seat', 'first', '--json']).exit, 0, '1236: open Book');
    const content = f.put('content.md', '# Page\nOriginal body.\n');
    equal(f.gated(['shared', 'add-page', 'demo', 'page', '--content-path', content]).exit, 0, '1236: seed page');
    const read = JSON.parse(f.cli(['mcp', 'call', 'read_open_book_page', '--slug', 'demo', '--page', 'page', '--place', 'shared', '--seat', 'first']).stdout).result;
    const hash = String(read.content[1].text).replace('sha256: ', '');
    f.put('content.md', '# Page\nChanged body.\n');
    const args = ['shared', 'replace-page', 'demo', 'page', '--content-path', content, '--seat', 'first'];
    const preview = f.json(f.cli([...args, '--preflight', '--json']));
    equal(preview['reader_sha256'], hash, '1236: preview reader hash matches exact reader');
    const answer = f.json(f.cli([...args, '--user-confirmed', '--plan-id', String(preview['plan_id']), '--json']));
    equal(answer['reader_sha256'], hash, '1236: apply keeps reader comparison hash');
    const usage = f.cli(['shared', 'replace-page', '--seat', 'first', '--preflight']);
    check(usage.stderr.includes('page body without frontmatter'), '1236: usage says content takes page body without frontmatter');
  } finally { await f.dispose(); }
}


async function section1237(): Promise<void> {
  const f = await fixture('1237');
  try {
    const { findBookPages, formatDiscoveryResult } = await import('../../src/discovery.ts');
    equal(f.cli(['shelf', 'new', 'inbox', '--title', 'Inbox', '--summary', 'Capture coverage.', '--capture']).exit, 0, '1237: capture Book');
    f.put('ws/shelf/inbox/wiki/notes/private.md', '# Hidden subject\nPrivate body.\n');
    equal(f.cli(['shelf', 'rebuild', 'inbox']).exit, 0, '1237: rebuild');
    f.put('ws/.claude/seats/first/.open-books', 'shelf/holding\nshelf/letters\nshelf/reports\n');
    const answer = formatDiscoveryResult(findBookPages({ workspace: f.workspace, query: 'Hidden', deskStateDirectory: path.join(f.workspace, '.claude/seats/first') }));
    check(answer.includes('Capture notes were not searched: shelf/inbox') && answer.includes('Open the Book and use search_open_books'), '1237: closed capture names missing coverage and route');
    check(!answer.includes('Hidden subject') && !answer.includes('Private body'), '1237: closed notes stay unread');
  } finally { await f.dispose(); }
}


async function section1238(): Promise<void> {
  const { sharedFolder, sharedPage, sharedFailureClass } = await import('../../src/sharedmanifests.ts');
  const session = { surface: 'bm', callTool: async () => { throw new Error('page not found, invalid upkeep note, lock held'); } } as unknown as McpSession;
  let failure: unknown;
  try { await sharedFolder(session, 'fixture-project', 'books/demo/wiki/x.md'); } catch (error) { failure = error; }
  equal(sharedFailureClass(failure), 'listing failed', '1238: a folder ending in .md is a folder regardless of error words');
  try { await sharedPage(session, { id: 'fixture-project', name: 'fixture-project' }, 'books/demo/wiki/x.md', 'books/demo/wiki/x'); } catch (error) { failure = error; }
  equal(sharedFailureClass(failure), 'page would not read', '1238: page provenance ignores message');
  equal(sharedFailureClass(new Error('listing failed')), 'server error', '1238: unclassified transport error has no guessed class');
}


async function section1239(): Promise<void> {
  const f = await fixture('1239');
  try {
    const { readExactOrNull } = await import('../../src/basicmemory.ts');
    f.put('server/books/demo/wiki/neighbour.md', '---\ntitle: Neighbour\npermalink: books/demo/wiki/asked\n---\n# Private neighbour body\n');
    for (const surface of ['bm', 'legacy']) {
      const server = surface === 'bm' ? null : await startFakeBasicMemory(f.storage, ['--surface', 'legacy']);
      const session = server ? new McpSession(server.url, '1239-legacy') : f.session;
      try {
        if (server) await session.initialize();
        let said = '';
        try { await readExactOrNull(session, 'aaaaaaaa-1111-4aaa-8aaa-aaaaaaaaaaaa', 'books/demo/wiki/asked.md'); } catch (error) { said = (error as Error).message; }
        check(said.includes('not found') && said.includes('near match') && said.includes('books/demo/wiki/neighbour.md'), `1239: ${surface} refuses near match as not found: ${said}`);
        check(!said.includes('Private neighbour body'), '1239: neighbour body is not returned');
      } finally { server?.stop(); }
    }
  } finally { await f.dispose(); }
}


async function section1240(): Promise<void> {
  const { answerLine } = await import('../../src/mcpserve.ts');
  const response = await answerLine(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }), { workspace: '', stateDirectory: '', bound: null, hadMarker: false, id: '', refusal: null }, undefined);
  const tools = JSON.parse(response!).result.tools as { name: string; description: string }[];
  for (const name of ['read_book_catalog', 'read_open_book_page', 'search_open_books']) {
    const tool = tools.find(tool => tool.name === name);
    check(tool?.description.startsWith('place is where the Book is; location is the same argument.') === true, `1240: ${name} starts with the two argument names`);
  }
}


async function section1241(): Promise<void> {
  const f = await fixture('1241');
  try {
    const result = f.cli(['hub', 'new', 'new-hub', '--title', 'New Hub', '--preflight', '--json']);
    const preview = f.json(result);
    equal(result.exit, 0, `1241: preview ${result.stderr}`);
    same(preview['would_write'], ['collection/projects/new-hub/connections.md', 'collection/projects/new-hub/_project.md', 'collection/projects/README.md'], '1241: preview lists real workspace paths');
    equal(preview['project_path'], 'collection/projects/new-hub', '1241: project path');
    equal(preview['confirmation_required'], false, '1241: additive creation needs no confirmation');
    check(String(preview['next']).includes('deskpost hub new') && String(preview['next']).includes('same arguments') && String(preview['next']).includes('without the preview flag'), '1241: next names apply');
    for (const file of preview['would_write']) if (!file.endsWith('README.md')) check(!fs.existsSync(path.join(f.workspace, file)), '1241: preview creates no page');
  } finally { await f.dispose(); }
}



async function section1243(): Promise<void> {
  const f = await fixture('1243');
  const legacy = await startFakeBasicMemory(f.storage, ['--surface', 'legacy']);
  try {
    const ws = path.join(f.root, 'legacy');
    equal(runCli(['init', ws, '--registry-root', path.join(f.root, 'legacy-reg')]).exit, 0, '1243: init');
    const marker = JSON.parse(fs.readFileSync(path.join(ws, '.library/workspace.json'), 'utf8'));
    marker.backend = 'basic-memory'; marker.collection_id = 'aaaaaaaa-1111-4aaa-8aaa-aaaaaaaaaaaa';
    f.put('legacy/.library/workspace.json', JSON.stringify(marker));
    f.put('legacy/.claude/.library-mcp-url', legacy.url); f.put('legacy/.claude/.library-project', marker.collection_id);
    f.put('legacy/.claude/.library-shared-root', f.storage);
    f.put('server/books/demo/wiki/_book.md', '# Demo\n');
    f.put('server/books/demo/wiki/_index.md', '# Map\n[[books/demo/wiki/topic/page|Page]]\n');
    f.put('server/books/demo/wiki/topic/page.md', '# Page\nNested body.\n');
    const result = runCli(['shared', 'archive', 'demo', '--workspace', ws, '--user-confirmed', '--json']);
    equal(result.exit, 0, `1243: legacy archive ${result.stderr}`);
    check(!fs.existsSync(path.join(f.storage, 'books/demo')), '1243: source directory moved');
    check(fs.readFileSync(path.join(f.storage, 'archive/demo/wiki/topic/page.md'), 'utf8').includes('Nested body.'), '1243: nested body moved');
    const map = fs.readFileSync(path.join(f.storage, 'archive/demo/wiki/_index.md'), 'utf8');
    check(map.includes('archive/demo/wiki/topic/page') && !map.includes('books/demo/wiki/topic/page'), '1243: reader map reached and rewritten');
    equal(fs.readFileSync(path.join(f.storage, '.writes.log'), 'utf8').split('\n').filter(line => line.includes('|move books/demo -> archive/demo')).length, 1, '1243: whole directory moved once');
  } finally { legacy.stop(); await f.dispose(); }
}


async function section1244(): Promise<void> {
  const f = await fixture('1244');
  let holder: ReturnType<typeof spawn> | undefined;
  try {
    const { rebuildSharedManifests } = await import('../../src/sharedmanifests.ts');
    equal(f.gated(['shared', 'new-book', 'demo', '--title', 'Demo', '--summary', 'Lock classes.']).exit, 0, '1244: make Book');
    const ready = path.join(f.root, 'holder-ready');
    const script = f.put('holder.mjs', `import fs from 'node:fs';\nimport { enterBookLock } from ${JSON.stringify(new URL('../../src/locks.ts', import.meta.url).href)};\nenterBookLock(${JSON.stringify(f.workspace)}, 'shared/demo');\nfs.writeFileSync(${JSON.stringify(ready)}, 'ready');\nsetInterval(() => {}, 1000);\n`);
    holder = spawn(process.execPath, [script], { stdio: 'ignore' });
    const deadline = Date.now() + 15000;
    while (!fs.existsSync(ready) && Date.now() < deadline) await sleep(50);
    check(fs.existsSync(ready), '1244: second holder took the Book lock');
    const roster = (): { slug: string; unavailable_class?: string }[] =>
      JSON.parse(fs.readFileSync(path.join(f.workspace, 'internal/book-manifests/shared/_roster.json'), 'utf8')).books;
    await rebuildSharedManifests(f.workspace);
    equal(roster().find(book => book.slug === 'demo')?.unavailable_class, "the Book's lock was held", '1244: real held Book lock');
    holder.kill();
    await new Promise<void>(resolve => holder!.once('exit', () => resolve()));
    holder = undefined;
    // The stopped holder's lock is this fixture's; remove it before testing the export refusal.
    fs.rmSync(path.join(f.workspace, 'internal/book-locks/shared-demo.lock'));
    f.put('ws/internal/book-locks/collection-export.lock', 'fixture export running\n');
    await rebuildSharedManifests(f.workspace);
    equal(roster().find(book => book.slug === 'demo')?.unavailable_class, 'server error', '1244: collection export is not a held Book lock');

    // Remove the fixture's export lock, then create a Book after the rebuild has listed active Books.
    fs.rmSync(path.join(f.workspace, 'internal/book-locks/collection-export.lock'));
    const callTool = McpSession.prototype.callTool;
    McpSession.prototype.callTool = function (name, args) {
      if (name === 'bm_list' && args.path === 'archive' && args.page === 1) {
        const created = f.gated(['shared', 'new-book', 'late-book', '--title', 'Late Book', '--summary', 'Made during rebuild.']);
        equal(created.exit, 0, '1244: concurrent Book creation ' + created.stderr);
      }
      return callTool.call(this, name, args);
    };
    try {
      await rebuildSharedManifests(f.workspace);
    } finally {
      McpSession.prototype.callTool = callTool;
    }
    same(roster().map(book => book.slug).sort(), ['demo', 'late-book'], '1244: rebuild keeps the concurrently added roster entry');
  } finally { holder?.kill(); await f.dispose(); }
}

async function section1245(): Promise<void> {
  const { hostRemedies, readerText, NOT_SHIPPED } = await import('../../src/remedy.ts');
  const helper = 'tools/CodexBindings.ps1';
  const words = 'pass -Seat and tools/CodexBindings.ps1 and library desk';
  const marked = readerText(words);
  for (const flavor of ['posix', 'win32-compiled', 'win32'] as const) {
    const authored = flavor === 'win32' ? helper : flavor === 'win32-compiled'
      ? 'CodexBindings' + NOT_SHIPPED : helper + ' (a PowerShell helper; this machine has no PowerShell to run it)';
    equal(hostRemedies(`Run ${helper} now; ${marked}`, flavor), `Run ${authored} now; ${words}`,
      `1245: ${flavor} preserves marked words and uses host wording outside`);
    equal(hostRemedies('\uE001\uE000' + words, flavor), words, `1245: ${flavor} handles stray and unmatched marks`);
    equal(hostRemedies(readerText('a\uE001b\uE000c'), flavor), 'abc', `1245: ${flavor} emits no marks`);
  }
}

async function section1246(): Promise<void> {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-train-reader-text-'));
  try {
    const workspace = path.join(root, 'library');
    const env = { LIBRARY_SEAT: 'planner', LIBRARY_SEAT_CLAIM: '', LIBRARY_WORKSPACES: path.join(root, 'registry') };
    const init = runCli(['init', workspace], { cwd: root, env: { ...env, LIBRARY_SEAT: '' } });
    equal(init.exit, 0, `1246: init: ${init.stderr}`);
    if (init.exit !== 0) return;
    const title = 'Fix pass -Seat and tools/Archive-ShelfBook.ps1 -Action restore demo and library desk "half';
    const note = 'see pass -WorkspacePath and tools/CodexBindings.ps1:202';
    const id = 'reader-words';
    const clean = (text: string, label: string) => check(!/[\uE000\uE001]/.test(text), `1246: ${label} contains no marks`);
    const readerValues = [
      { marker: 'Archive-ShelfBook', value: title, quotedSummary: /^(Added|Closed|Retitled) / },
      { marker: 'CodexBindings', value: note, quotedSummary: /^Set / },
    ];
    const train = (args: string[], ...expected: string[]) => {
      const result = runCli(['train', ...args, '--workspace', workspace], { cwd: root, env });
      const label = args.join(' ') || 'train';
      equal(result.exit, 0, `1246: ${label}: ${result.stderr}`);
      clean(result.stdout, label);
      for (const value of expected) check(result.stdout.includes(value), `1246: ${label} preserves ${value}`);
      for (const line of result.stdout.split(/\r?\n/)) {
        for (const { marker, value, quotedSummary } of readerValues) {
          if (!line.includes(marker)) continue;
          const quoted = line.startsWith('{') || args.includes('--json') || quotedSummary.test(line);
          const expectedValue = quoted ? JSON.stringify(value) : value;
          check(line.includes(expectedValue), `1246: ${label} preserves ${expectedValue} on this line: ${line}`);
        }
      }
      return result.stdout;
    };
    train(['add', id, '--title', title, '--place', 'foundation'], JSON.stringify(title));
    train(['set', id, '--note', note], JSON.stringify(note));
    train(['retitle', id, '--title', title], JSON.stringify(title));
    const show = train(['show', id], 'Title: ' + title, 'Note: ' + note);
    const history = show.split(/\r?\n/).slice(show.split(/\r?\n/).indexOf('History:') + 1).filter(Boolean);
    check(history.some(line => line.includes(JSON.stringify(title))), '1246: history preserves the saved title');
    check(history.some(line => line.includes(JSON.stringify(note))), '1246: history preserves the saved note');
    train([], title + '; ' + note);
    train(['page'], title + '; ' + note);
    train(['page', '--by', 'lane'], title + '; ' + note);
    train(['close', id, '--done', '--note', note], JSON.stringify(title), note);
    train(['reopen', id, '--note', note], note);
    const json = train(['show', id, '--json']);
    const register = fs.readFileSync(path.join(workspace, 'internal', 'train', 'register.json'), 'utf8');
    clean(register, 'register');
    const answer = JSON.parse(json);
    equal(answer.title, title, '1246: JSON title');
    equal(answer.note, note, '1246: JSON note');
    const item = JSON.parse(register).items.find((item: { id: string }) => item.id === id);
    equal(item.title, title, '1246: register title');
    equal(item.note, note, '1246: register note');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

async function section1247(): Promise<void> {
  const { hostRemedies, NOT_SHIPPED } = await import('../../src/remedy.ts');
  const helper = 'tools/CodexBindings.ps1';
  const installed = 'CodexBindings' + NOT_SHIPPED;
  const transition = `Unclosed "prefix; note: "" -> "x ${helper}:202"`;
  equal(hostRemedies(transition, 'win32-compiled'), transition, '1247: the empty prior value survives a stray opening quote');
  const adjacent = '"pass -Seat""library desk"';
  equal(hostRemedies(adjacent, 'posix'), adjacent, '1247: adjacent quoted values protect both commands');
  const continued = 'Unclosed "prefix pass -Seat\n' + JSON.stringify(`library desk and ${helper}:202`);
  equal(hostRemedies(continued, 'posix'), continued.replace('pass -Seat', 'pass --seat'),
    '1247: an unmatched quote cannot cross a line');
  const escaped = JSON.stringify(`pass -Seat and "library desk" and ${helper}:202`);
  equal(hostRemedies(`${adjacent}${escaped} Run ${helper} now.`, 'win32-compiled'),
    `${adjacent}${escaped} Run ${installed} now.`, '1247: escaped quotes and adjacent values keep all passes outside');
}

// --- 1248. A DRIFTED RECALL GOES HOME BY THE READER'S CHOICE, WITH THE DRIFTED PAGES KEPT (kickoffs/s221 row 1). ------
// Pika-page's shape: a Book recalled to the Shelf, its collection copy archived, then a nested `_index.md` and one page
// changed in the archive and one page added at a path the Shelf copy also holds. The restore says the drift and
// applies; the return refuses without --accept-drift, binds each drifted page with it, keeps each one's old text under
// internal/shelf-recalls before writing over it, and writes nothing when that copy cannot be made.
async function recallFixture(label: string, withFoldedPage = false) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), `kernel-${label}-`)));
  const env = { LIBRARY_WORKSPACES: path.join(root, 'reg'), LIBRARY_SEAT: 'first', LIBRARY_SEAT_CLAIM: '', LIBRARY_WORKSPACE: '', AI_LIBRARY_MCP_URL: '', AI_LIBRARY_PROJECT_ID: '', LIBRARY_SHARED_COLLECTION_ROOT: '' };
  const lib = path.join(root, 'lib');
  const cli = (args: string[], extra: Record<string, string> = {}) => runCli([...args, '--workspace', lib], { cwd: root, env: { ...env, ...extra } });
  // `cli` without its `--workspace` (kickoffs/s221-r2 row 2): the words as given, from the folder given.
  const bare = (args: string[], cwd: string, extra: Record<string, string> = {}) => runCli(args, { cwd, env: { ...env, ...extra } });
  const json = (ran: { stdout: string }): Record<string, any> => { try { return JSON.parse(ran.stdout); } catch { return {}; } };
  const said = (ran: { stdout: string; stderr: string }) => (ran.stderr + ran.stdout).replace(/\s+/g, ' ');
  const at = (relative: string) => path.join(lib, ...relative.split('/'));
  const put = (relative: string, text: string) => { const full = at(relative); fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, text); return full; };
  const read = (relative: string) => fs.readFileSync(at(relative), 'utf8');
  const sha = (relative: string) => createHash('sha256').update(fs.readFileSync(at(relative))).digest('hex');
  const setDesk = (...roots: string[]) => put('.claude/seats/first/.open-books', roots.map((line) => line + '\n').join(''));
  const gated = (args: string[]) => { const plan = json(cli([...args, '--preflight', '--json'])); return { plan, ran: cli([...args, '--user-confirmed', '--plan-id', String(plan['plan_id'] ?? ''), '--json']) }; };
  const dispose = async () => {
    for (let n = 0; n < 50; n++) { try { fs.rmSync(root, { recursive: true, force: true }); return; } catch { await sleep(100); } }
  };
  try {
    equal(runCli(['init', lib], { cwd: root, env: { ...env, LIBRARY_SEAT: '' } }).exit, 0, `${label}: init`);
    equal(cli(['hub', 'new', 'work', '--title', 'Work']).exit, 0, `${label}: Hub`);
    equal(cli(['seat', 'start', 'first', '--project', 'work', '--no-launch']).exit, 0, `${label}: seat`);
    equal(cli(['shelf', 'new', 'demo', '--title', 'Demo', '--summary', 'A curated Book.', '--json']).exit, 0, `${label}: Shelf Book`);
    setDesk('shelf/demo');
    put('shelf/demo/wiki/alpha.md', '# Alpha\n\nThe first page.\n');
    const foldedLink = withFoldedPage ? '- [[topic/folded|Folded]]\n' : '';
    put('shelf/demo/wiki/topic/_index.md', '# Topic\n\n- [[beta|Beta]]\n' + foldedLink);
    if (withFoldedPage) put('shelf/demo/wiki/topic/folded.md', '# Folded\n\nA nested page.\n');
    put('shelf/demo/wiki/beta.md', '# Beta\n\nThe second page.\n');
    const exit = gated(['publish', 'demo', '--title', 'Demo', '--summary', 'A curated Book.']);
    check(exit.ran.exit === 0 && !fs.existsSync(at('shelf/demo')), `${label}: the Book did not leave the Shelf: ${said(exit.ran).slice(0, 300)}`);
    setDesk('books/demo');
    if (withFoldedPage) {
      const index = 'collection/books/demo/wiki/topic/_index.md';
      const valid = read(index);
      put(index, valid.replace('topic/folded|', 'topic/folded-other|'));
      const missing = gated(['shelf', 'recall', 'demo']).ran;
      check(missing.exit !== 0 && said(missing).includes('does not list topic/folded'), `${label}: a prefix is not a reachable link`);
      put(index, valid);
    }
    const recalled = gated(['shelf', 'recall', 'demo']);
    check(recalled.ran.exit === 0 && fs.existsSync(at('internal/shelf-recalls/demo.json')), `${label}: recall: ${said(recalled.ran).slice(0, 300)}`);
    setDesk('shelf/demo');
  } catch (error) { await dispose(); throw error; }
  return { root, lib, env, cli, bare, json, said, at, put, read, sha, setDesk, gated, dispose };
}

async function section1248(): Promise<void> {
  const f = await recallFixture('s221-1248');
  try {
    // THE SHELF COPY MOVES ON: a new page, and an edit.
    f.put('shelf/demo/wiki/topic/gamma.md', '# Gamma\n\nWritten on the Shelf.\n');
    f.put('shelf/demo/wiki/alpha.md', '# Alpha\n\nThe first page, edited on the Shelf.\n');
    const archived = f.gated(['shared', 'archive', 'demo']);
    check(archived.ran.exit === 0 && fs.existsSync(f.at('collection/archive/demo/wiki/_book.md')), `1248: archive: ${f.said(archived.ran).slice(0, 300)}`);
    // THE ARCHIVE DRIFTS: a nested map rewritten, a page changed, and a page added at a path the Shelf copy holds.
    f.put('collection/archive/demo/wiki/topic/_index.md', '# Topic\n\n- [[archive/demo/wiki/beta|Beta]]\n');
    f.put('collection/archive/demo/wiki/alpha.md', '# Alpha\n\nThe first page, edited in the archive.\n');
    f.put('collection/archive/demo/wiki/topic/gamma.md', '# Gamma\n\nWritten in the archive.\n');
    const old = { alpha: f.read('collection/archive/demo/wiki/alpha.md'), index: f.read('collection/archive/demo/wiki/topic/_index.md'), gamma: f.read('collection/archive/demo/wiki/topic/gamma.md') };

    // (a) THE RESTORE SAYS THE DRIFT AND APPLIES.
    const restore = f.gated(['shared', 'restore', 'demo']);
    const drift = restore.plan['recall_drift'] ?? {};
    check(JSON.stringify(drift.changed ?? []) === JSON.stringify(['alpha.md', 'topic/_index.md']) && JSON.stringify(drift.added ?? []) === JSON.stringify(['topic/gamma.md']) && (drift.removed ?? []).length === 0,
      `1248: the restore preview did not carry recall_drift with all three pages: ${JSON.stringify(restore.plan).slice(0, 400)}`);
    check(restore.ran.exit === 0 && fs.existsSync(f.at('collection/books/demo/wiki/_book.md')), `1248: the restore did not apply: ${f.said(restore.ran).slice(0, 300)}`);
    check(String(f.json(restore.ran)['next'] ?? '').includes('--accept-drift'), `1248: the restore result did not name --accept-drift: ${restore.ran.stdout.slice(0, 600)}`);

    // (b) WITHOUT THE FLAG THE RETURN REFUSES, NAMING ALL THREE ROUTES.
    const plain = f.cli(['publish', 'refresh', 'demo', '--preflight']);
    check(plain.exit !== 0 && ['--accept-drift', 'kept under internal/shelf-recalls', 'deskpost shelf recall demo --shelf-slug <new-slug>', 'deskpost shelf remove demo'].every((word) => f.said(plain).includes(word)),
      `1248: the return without --accept-drift did not refuse naming the routes: ${f.said(plain).slice(0, 500)}`);

    // WITH IT, EACH DRIFTED PAGE IS LISTED WITH ITS HASH, AND A PAGE THAT CHANGES AGAIN VOIDS THE APPROVAL.
    const preview = f.json(f.cli(['publish', 'refresh', 'demo', '--accept-drift', '--preflight']));
    const accepted = (preview['drift_accepted'] ?? []) as { path: string; change: string; sha256: string | null }[];
    const wanted = ['alpha.md', 'topic/_index.md', 'topic/gamma.md'].map((page) => `collection/books/demo/wiki/${page}`);
    check(wanted.every((page) => accepted.some((row) => row.path === page && row.sha256 === f.sha(page))) && accepted.length === 3,
      `1248: the preview did not list the three drifted pages with their hashes: ${JSON.stringify(accepted)}`);
    const firstId = String(preview['refresh_plan_id'] ?? '');
    f.put('collection/books/demo/wiki/alpha.md', old.alpha + 'Changed again after the preview.\n');
    const voided = f.cli(['publish', 'refresh', 'demo', '--accept-drift', '--user-confirmed', '--plan-id', firstId]);
    check(voided.exit !== 0 && f.read('collection/books/demo/wiki/alpha.md').includes('Changed again') && !fs.existsSync(f.at('internal/shelf-recalls/demo-drift')),
      `1248: a page changed after the preview did not void the approval: ${f.said(voided).slice(0, 300)}`);
    f.put('collection/books/demo/wiki/alpha.md', old.alpha);

    // THE COPY CANNOT BE MADE (standing answer 8): a file planted where the copy folder goes, and the return writes nothing.
    f.put('internal/shelf-recalls/demo-drift', 'Not a folder.\n');
    const blockedId = String(f.json(f.cli(['publish', 'refresh', 'demo', '--accept-drift', '--preflight']))['refresh_plan_id'] ?? '');
    const blocked = f.cli(['publish', 'refresh', 'demo', '--accept-drift', '--user-confirmed', '--plan-id', blockedId]);
    check(blocked.exit !== 0 && f.said(blocked).includes('could not be kept under internal/shelf-recalls/demo-drift') && f.read('collection/books/demo/wiki/alpha.md') === old.alpha && f.read('collection/books/demo/wiki/topic/gamma.md') === old.gamma,
      `1248: a failed copy did not refuse the whole return: ${f.said(blocked).slice(0, 400)}`);
    fs.rmSync(f.at('internal/shelf-recalls/demo-drift'));

    // THE CONFIRMED RETURN WRITES THE SHELF COPY AND KEEPS THE OLD TEXT, BYTE FOR BYTE.
    const id = String(f.json(f.cli(['publish', 'refresh', 'demo', '--accept-drift', '--preflight']))['refresh_plan_id'] ?? '');
    const done = f.cli(['publish', 'refresh', 'demo', '--accept-drift', '--user-confirmed', '--plan-id', id]);
    const kept = f.json(done)['drift_kept'] ?? {};
    const folder = String(kept.folder ?? '');
    check(done.exit === 0 && folder.startsWith('internal/shelf-recalls/demo-drift/'), `1248: the confirmed return did not run and name its folder: ${f.said(done).slice(0, 400)}`);
    for (const page of ['alpha.md', 'topic/_index.md', 'topic/gamma.md']) {
      equal(f.read(`collection/books/demo/wiki/${page}`), f.read(`shelf/demo/wiki/${page}`), `1248: the return did not write the Shelf copy's ${page}`);
    }
    if (folder) {
      equal(f.read(`${folder}/alpha.md`), old.alpha, '1248: the old alpha.md was not kept byte for byte');
      equal(f.read(`${folder}/topic/_index.md`), old.index, '1248: the old nested _index.md was not kept byte for byte');
      equal(f.read(`${folder}/topic/gamma.md`), old.gamma, '1248: the added page was not kept byte for byte');
    }

    // THE SAME THROUGH `publish --replace-existing --accept-drift`, which deletes the Shelf copy after.
    f.put('collection/books/demo/wiki/alpha.md', '# Alpha\n\nChanged in the collection again.\n');
    f.put('collection/books/demo/wiki/topic/delta.md', '# Delta\n\nAdded in the collection.\n');
    f.put('shelf/demo/wiki/topic/delta.md', '# Delta\n\nAdded on the Shelf.\n');
    const second = { alpha: f.read('collection/books/demo/wiki/alpha.md'), delta: f.read('collection/books/demo/wiki/topic/delta.md') };
    const shelfAlpha = f.read('shelf/demo/wiki/alpha.md');
    const publishPlan = f.json(f.cli(['publish', 'demo', '--replace-existing', '--accept-drift', '--preflight']));
    const nested = (publishPlan['publication_plan']?.['drift_accepted'] ?? []) as { path: string }[];
    check(nested.length === 2, `1248: the publish preview did not list the two drifted pages: ${JSON.stringify(publishPlan).slice(0, 400)}`);
    const published = f.cli(['publish', 'demo', '--replace-existing', '--accept-drift', '--user-confirmed', '--plan-id', String(publishPlan['plan_id'] ?? '')]);
    const keptAgain = String(f.json(published)['publication']?.['drift_kept']?.['folder'] ?? '');
    check(published.exit === 0 && !fs.existsSync(f.at('shelf/demo')) && f.read('collection/books/demo/wiki/alpha.md') === shelfAlpha, `1248: publish --accept-drift did not return the Book and remove the Shelf copy: ${f.said(published).slice(0, 400)}`);
    if (keptAgain) {
      equal(f.read(`${keptAgain}/alpha.md`), second.alpha, '1248: publish did not keep the old alpha.md');
      equal(f.read(`${keptAgain}/topic/delta.md`), second.delta, '1248: publish did not keep the added delta.md');
    } else check(false, '1248: publish named no drift_kept folder');

    // EACH RETURN KEEPS ITS PAGES IN A FOLDER OF ITS OWN (kickoffs/s221-r2 row 1), called directly at one fixed instant,
    // as two returns in the same moment would. The first call makes the instant's folder; its page is then planted with
    // a known text, as an earlier return's backup.
    const { keepDriftedPages } = await import('../../src/publish.ts');
    const instant = new Date('2026-11-20T01:02:03.456Z');
    const whole = (relative: string) => (fs.existsSync(f.at(relative)) ? f.read(relative) : '(missing)');
    const planted = keepDriftedPages(f.lib, 'direct', 'demo', ['alpha.md'], instant).folder;
    f.put(`${planted}/alpha.md`, 'Kept by an earlier return.\n');
    // (a) A SECOND RETURN AT THE SAME INSTANT GETS THE NEXT FREE NAME, AND THE EARLIER BACKUP IS UNCHANGED.
    const again = keepDriftedPages(f.lib, 'direct', 'demo', ['alpha.md', 'topic/_index.md'], instant);
    equal(again.folder, `${planted}-2`, '1248: a second return at the same instant did not get a folder of its own');
    equal(whole(`${planted}/alpha.md`), 'Kept by an earlier return.\n', '1248: a second return wrote over an earlier backup');
    equal(whole(`${again.folder}/alpha.md`), f.read('collection/books/demo/wiki/alpha.md'), '1248: the second return did not keep alpha.md');
    // (b) A COPY THAT FAILS AFTER ITS FOLDER IS MADE REMOVES ONLY THAT FOLDER.
    let refusal = '';
    try { keepDriftedPages(f.lib, 'direct', 'demo', ['alpha.md', 'missing.md'], instant); } catch (error) { refusal = (error as Error).message; }
    check(refusal.includes(`could not be kept under ${planted}-3 `) && !fs.existsSync(f.at(`${planted}-3`)),
      `1248: a failed copy did not refuse and remove only its own folder: ${refusal}`);
    equal(whole(`${planted}/alpha.md`), 'Kept by an earlier return.\n', '1248: a failed copy removed an earlier backup');
    equal(whole(`${again.folder}/topic/_index.md`), f.read('collection/books/demo/wiki/topic/_index.md'), '1248: a failed copy removed the second backup');
  } catch (error) { failures.push('section 1248 stopped early: ' + (error as Error).message); }
  finally { await f.dispose(); }
}

// --- 1249. THE RESTORE ROUTE SAYS WHERE THE SHELF COPY GOES (kickoffs/s221 row 2). --------------------------------------
// The restore's next names both returns and what each does with the Shelf copy; a refresh of a recalled Book says the copy
// was kept and how it goes; and `publish --replace-existing` on the restore route returns the Book and deletes the copy,
// the batch refusal's claim (publish.ts, "deskpost publish ... deletes it after") proved end to end.
async function section1249(): Promise<void> {
  const f = await recallFixture('s221-1249');
  try {
    f.put('shelf/demo/wiki/alpha.md', '# Alpha\n\nThe first page, edited on the Shelf.\n');
    const cycle = (label: string) => {
      const archived = f.gated(['shared', 'archive', 'demo']);
      check(archived.ran.exit === 0, `1249: ${label} archive: ${f.said(archived.ran).slice(0, 300)}`);
      const restored = f.gated(['shared', 'restore', 'demo']);
      check(restored.ran.exit === 0, `1249: ${label} restore: ${f.said(restored.ran).slice(0, 300)}`);
      return String(f.json(restored.ran)['next'] ?? '');
    };
    const next = cycle('first');
    for (const words of ['deskpost publish demo --replace-existing --preflight returns the Book and deletes the Shelf copy after', 'deskpost publish refresh demo --preflight returns it and keeps the copy', 'deskpost shared list-entry demo --preflight']) {
      check(next.includes(words), `1249: the restore next did not say "${words}": ${next}`);
    }
    check(!next.includes('--accept-drift'), `1249: a restore with no drift named --accept-drift: ${next}`);

    // A REFRESH KEEPS THE COPY AND SAYS SO.
    const id = String(f.json(f.cli(['publish', 'refresh', 'demo', '--preflight']))['refresh_plan_id'] ?? '');
    const refreshed = f.cli(['publish', 'refresh', 'demo', '--user-confirmed', '--plan-id', id]);
    const shelfCopy = String(f.json(refreshed)['shelf_copy'] ?? '');
    check(refreshed.exit === 0 && shelfCopy === 'kept at shelf/demo; deskpost shelf remove demo --preflight removes it once the Book is home' && fs.existsSync(f.at('shelf/demo/wiki/alpha.md')),
      `1249: the refresh of a recalled Book did not carry shelf_copy: ${f.said(refreshed).slice(0, 400)}`);

    // `publish --replace-existing` ON THE RESTORE ROUTE RETURNS THE BOOK AND DELETES THE COPY.
    cycle('second');
    f.put('shelf/demo/wiki/alpha.md', '# Alpha\n\nEdited on the Shelf a second time.\n');
    const plan = f.json(f.cli(['publish', 'demo', '--replace-existing', '--preflight']));
    const published = f.cli(['publish', 'demo', '--replace-existing', '--user-confirmed', '--plan-id', String(plan['plan_id'] ?? '')]);
    check(published.exit === 0 && !fs.existsSync(f.at('shelf/demo')) && f.read('collection/books/demo/wiki/alpha.md') === '# Alpha\n\nEdited on the Shelf a second time.\n' && !fs.existsSync(f.at('internal/shelf-recalls/demo.json')),
      `1249: publish --replace-existing did not return the Book and delete the Shelf copy: ${f.said(published).slice(0, 400)}`);
  } catch (error) { failures.push('section 1249 stopped early: ' + (error as Error).message); }
  finally { await f.dispose(); }
}

// --- 1250. EVERY GATED SHELF PREVIEW NAMES ITS EXACT APPLY COMMAND, AND IT WORKS AS WRITTEN (kickoffs/s221 rows 3 and 4). --
// The prevention of "A refusal or usage line that does not name its remedy" for the Shelf and restore verbs: in one fixture
// Library, each gated preview's `next` (or a refusal's named command) is taken, split as a shell would split it, and run as
// written; each must exit 0 and make its change.
// The platform names the shell: on Windows (PowerShell) a doubled apostrophe inside quotes is one apostrophe; elsewhere
// (sh) a backslash outside quotes takes the next character literally, which is how '\'' carries an apostrophe.
function shellWords(line: string, platform: NodeJS.Platform = process.platform): string[] {
  const words: string[] = [];
  let current = '', quoted = false, started = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index]!;
    if (quoted) {
      if (char === "'" && platform === 'win32' && line[index + 1] === "'") { current += "'"; index += 1; }
      else if (char === "'") quoted = false;
      else current += char;
    } else if (char === "'") { quoted = true; started = true; }
    else if (char === '\\' && platform !== 'win32' && index + 1 < line.length) { current += line[index + 1]; index += 1; started = true; }
    else if (char === ' ') { if (started) words.push(current); current = ''; started = false; }
    else { current += char; started = true; }
  }
  if (started) words.push(current);
  return words;
}

async function section1250(): Promise<void> {
  // Unframe Windows words before reading doubled quotes and their adjacent backslashes.
  const argumentWords = (line: string, platform: NodeJS.Platform = process.platform) => {
    const words = shellWords(line, platform);
    if (platform !== 'win32') return words;
    return words.map(word => word.startsWith('"') && word.endsWith('"')
      ? word.slice(1, -1).replace(/(\\*)""/g, (_, slashes: string) => slashes.slice(slashes.length / 2) + '"')
        .replace(/\\+$/, slashes => slashes.slice(slashes.length / 2))
      : word);
  };
  // EACH SHELL'S QUOTING IS READ AS THAT SHELL READS IT (kickoffs/s221-r3 row 1): the platform is an argument, so the
  // POSIX form of an apostrophe ('\'') is checked on Windows too, and the doubled form ('') on Linux.
  const { quoteSharedCommandPath } = await import('../../src/sharedwrite.ts');
  equal(quoteSharedCommandPath('', 'win32'), "'\"\"'", '1250: Windows passes the empty argument to the native command');
  equal(quoteSharedCommandPath('x y\\', 'win32'), "'\"x y\\\\\"'", '1250: Windows preserves a trailing backslash before the native closing quote');
  equal(quoteSharedCommandPath('a\\"b c', 'win32'), "'\"a\\\\\"\"b c\"'", '1250: Windows preserves a backslash before a literal double quote');
  equal(quoteSharedCommandPath('a"b', 'win32'), `'"a""b"'`, '1250: Windows native quoting preserves an embedded double quote');
  equal(quoteSharedCommandPath('a"b', 'linux'), `'a"b'`, '1250: POSIX single quotes preserve an embedded double quote');
  for (const platform of ['win32', 'linux'] as NodeJS.Platform[]) {
    for (const value of ["A curated Book, the reader's own.", 'plain', 'two  spaces', "it's"]) {
      const words = argumentWords(`deskpost publish refresh demo --summary ${quoteSharedCommandPath(value, platform)} --plan-id x`, platform);
      check(words.length === 8 && words[5] === value,
        `1250: the ${platform} splitter reads ${JSON.stringify(value)} back as ${JSON.stringify(words)}`);
    }
  }
  const f = await recallFixture('s221-1250', true);
  check(f.read('shelf/demo/wiki/_index.md').includes('[[topic/_index|') && !f.read('shelf/demo/wiki/_index.md').includes('[[topic/folded|'), '1250: recalled page is reachable through its folded topic index');
  // EACH `next` RUNS EXACTLY AS PRINTED (kickoffs/s221-r2 row 2): nothing appended, from a folder outside the fixture
  // Library and with no Library registered, so a command that does not name its Library fails.
  const elsewhere = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-s221-1250-elsewhere-')));
  try {
    const commandIn = (text: string) => { const at = text.indexOf('deskpost '); return at < 0 ? '' : text.substring(at); };
    const unregistered = { LIBRARY_WORKSPACES: path.join(elsewhere, 'reg') };
    const asPrinted = (next: string, extra: Record<string, string> = {}) =>
      (next ? f.bare(argumentWords(next).slice(1), elsewhere, { ...extra, ...unregistered }) : { exit: -1, stdout: '', stderr: 'no next' });
    const runNext = (label: string, args: string[], extra: Record<string, string> = {}) => {
      const preview = f.cli([...args, '--preflight', '--json'], extra);
      const next = commandIn(String(f.json(preview)['next'] ?? ''));
      check(preview.exit === 0 && next.startsWith(`deskpost ${args[0]} ${args[1]} `) && next.includes(`--plan-id ${String(f.json(preview)['plan_id'] ?? f.json(preview)['refresh_plan_id'] ?? '')}`),
        `1250: the ${label} preview did not name its apply command: ${f.said(preview).slice(0, 400)}`);
      const ran = asPrinted(next, extra);
      check(ran.exit === 0, `1250: the ${label} next did not apply as written (${next}): ${f.said(ran).slice(0, 400)}`);
      return next;
    };

    // THE RESTORE ROUTE: shared restore, then publish refresh of the recalled Book.
    const archived = f.gated(['shared', 'archive', 'demo']);
    check(archived.ran.exit === 0, `1250: archive: ${f.said(archived.ran).slice(0, 300)}`);
    f.setDesk('archive/demo');
    const blocked = f.cli(['shared', 'restore', 'demo', '--preflight']);
    const closeArchive = 'deskpost desk close book demo --location collection --shelf archive';
    check(blocked.exit !== 0 && blocked.stderr.includes('Seats first hold archive/demo open') && blocked.stderr.includes(closeArchive),
      `1250: restore refusal names the holding seat and the close command: ${f.said(blocked)}`);
    check(fs.existsSync(f.at('collection/archive/demo/wiki/_book.md')) && !fs.existsSync(f.at('collection/books/demo')),
      '1250: refused restore leaves the archive in place');
    f.setDesk('shelf/demo');
    runNext('shared restore', ['shared', 'restore', 'demo']);
    check(fs.existsSync(f.at('collection/books/demo/wiki/_book.md')), '1250: shared restore did not put the Book back');
    f.put('shelf/demo/wiki/alpha.md', '# Alpha\n\nEdited on the Shelf before the refresh.\n');
    const refreshNext = runNext('publish refresh', ['publish', 'refresh', 'demo', '--summary', "A curated Book, the reader's own."]);
    check(refreshNext.includes('--summary') && refreshNext.includes('--user-confirmed'), `1250: the refresh next lost the preview's own arguments: ${refreshNext}`);
    equal(f.read('collection/books/demo/wiki/alpha.md'), '# Alpha\n\nEdited on the Shelf before the refresh.\n', '1250: the refresh did not write the Shelf copy');

    // THE SIX GATED SHELF VERBS, on a second Shelf Book.
    equal(f.cli(['shelf', 'new', 'notes', '--title', 'Notes', '--summary', 'A second Book.', '--json']).exit, 0, '1250: second Shelf Book');
    f.put('shelf/notes/wiki/page.md', '# Page\n\nA page to stub.\n');
    f.setDesk('shelf/demo', 'shelf/notes');
    runNext('shelf describe', ['shelf', 'describe', 'notes', '--summary', 'A summary with spaces, and a comma.']);
    check(f.read('shelf/notes/_catalog-entry.md').includes('A summary with spaces, and a comma.'), '1250: describe did not change the summary');
    const quotedSummary = 'It\'s a "quoted" summary.';
    runNext('shelf describe with a quoted summary', ['shelf', 'describe', 'notes', '--summary', quotedSummary]);
    check(f.read('shelf/notes/_catalog-entry.md').includes(quotedSummary), '1250: describe lost the summary quotes');
    // A RELATIVE `--workspace` (kickoffs/s221-r2 row 2): the preview runs from the fixture's root naming `lib`, and its
    // next, run from another folder, applies to the same Library.
    const relative = f.bare(['shelf', 'describe', 'notes', '--summary', 'Named from a relative path.', '--workspace', 'lib', '--preflight', '--json'], f.root);
    const relativeNext = commandIn(String(f.json(relative)['next'] ?? ''));
    check(relative.exit === 0 && relativeNext.startsWith('deskpost shelf describe '), `1250: the relative preview did not name its apply command: ${f.said(relative).slice(0, 400)}`);
    const relativeRan = asPrinted(relativeNext);
    check(relativeRan.exit === 0 && f.read('shelf/notes/_catalog-entry.md').includes('Named from a relative path.'),
      `1250: the relative preview's next did not apply to the same Library (${relativeNext}): ${f.said(relativeRan).slice(0, 400)}`);
    runNext('shelf rename', ['shelf', 'rename', 'notes', 'kept', '--new-title', 'Kept Notes']);
    check(fs.existsSync(f.at('shelf/kept/wiki/page.md')) && !fs.existsSync(f.at('shelf/notes')), '1250: rename did not move the Book');
    runNext('shelf stub', ['shelf', 'stub', 'kept', 'page', '--canonical', 'demo/alpha', '--reason', 'Moved to Demo.']);
    check(f.read('shelf/kept/wiki/page.md').includes('Superseded'), '1250: stub did not write the stub');
    f.setDesk('shelf/demo');
    runNext('shelf archive', ['shelf', 'archive', 'kept', '--reason', 'Resting for now.']);
    check(fs.existsSync(f.at('shelf/_archive/kept')) && !fs.existsSync(f.at('shelf/kept')), '1250: archive did not move the Book');
    runNext('shelf restore', ['shelf', 'restore', 'kept']);
    check(fs.existsSync(f.at('shelf/kept/wiki/page.md')), '1250: restore did not put the Book back');
    // ROW 4: A SECOND SEAT HOLDS THE BOOK OPEN. The refusal names a command that seat can run, and it works.
    // The second seat's own live session, held by a stand-in agent process, as the lane's fixture holds its first seat.
    const agent = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 600000)'], { stdio: 'ignore' });
    const asSecond = { LIBRARY_SEAT: 'second', CLAUDE_PID: String(agent.pid) };
    try {
      equal(f.cli(['hub', 'new', 'other', '--title', 'Other']).exit, 0, '1250: second Hub');
      const enter = ['seat', 'enter', 'second', '--create', '--project', 'other', '--agent-pid', String(agent.pid), '--deadline-seconds', '10'];
      const enterPlan = f.cli([...enter, '--preflight'], asSecond);
      const entered = f.cli([...enter, '--plan-id', String(f.json(enterPlan)['plan_id'] ?? '')], asSecond);
      check(entered.exit === 0, `1250: second seat: ${f.said(enterPlan).slice(0, 400)} / ${f.said(entered).slice(0, 300)}`);
      f.put('.claude/seats/second/.open-books', 'shelf/kept\n');
      const held = f.cli(['shelf', 'remove', 'kept', '--preflight', '--json']);
      const close = (f.said(held).match(/deskpost desk close book kept --location shelf/) ?? [''])[0];
      check(held.exit !== 0 && close !== '' && f.said(held).includes('second is running: ask it to run deskpost desk close book kept --location shelf') && f.said(held).includes('deskpost capture letters --why for-seat --for second') && !held.stdout.includes('"plan_id"'),
        `1250: the open-at-other-seats refusal named no command for the seat: ${f.said(held).slice(0, 500)}`);
      const closed = close ? f.cli(shellWords(close).slice(1), asSecond) : { exit: -1, stdout: '', stderr: 'no command' };
      check(closed.exit === 0 && !f.read('.claude/seats/second/.open-books').includes('shelf/kept'), `1250: the named close did not run for the second seat: ${f.said(closed).slice(0, 400)}`);
    } finally { agent.kill(); }
    // A SEAT NOT RUNNING (kickoffs/s293-r2 row 18): no letter reaches it, so the refusal says to start it and close
    // the Book there; the named start and close then clear it.
    equal(f.cli(['hub', 'new', 'third-work', '--title', 'Third work']).exit, 0, '1250 s293-r2: third Hub');
    const third = f.cli(['seat', 'start', 'third', '--project', 'third-work', '--no-launch']);
    check(third.exit === 0, `1250 s293-r2: an idle third seat: ${f.said(third).slice(0, 500)}`);
    f.put('.claude/seats/third/.open-books', 'shelf/kept\n');
    const idle = f.cli(['shelf', 'remove', 'kept', '--preflight', '--json']);
    check(idle.exit !== 0 && f.said(idle).includes('third is not running: start it with deskpost seat start third and run deskpost desk close book kept --location shelf there') &&
      !f.said(idle).includes('--for third') && !idle.stdout.includes('"plan_id"'),
      `1250 s293-r2: the refusal named no route for an idle seat: ${f.said(idle).slice(0, 500)}`);
    const firstDesk = f.read('.claude/seats/first/.open-books');
    f.put('.claude/seats/first/.open-books', firstDesk + (firstDesk.includes('shelf/kept\n') ? '' : 'shelf/kept\n'));
    const publishIdle = f.cli(['publish', 'kept', '--title', 'Kept', '--summary', 'A Book.', '--preflight', '--json']);
    f.put('.claude/seats/first/.open-books', firstDesk);
    check(publishIdle.exit !== 0 && f.said(publishIdle).includes('third is not running: start it with deskpost seat start third'),
      `1250 s293-r2: publish's refusal named no route for an idle seat: ${f.said(publishIdle).slice(0, 500)}`);
    f.put('.claude/seats/third/.open-books', '');
    // COLLECTION OWNER --STATUS NAMES THE CONNECTION (kickoffs/s293-r2 row 18), read-only and with shared writes on.
    const markerFile = f.at('.library/workspace.json');
    const markerText = fs.readFileSync(markerFile, 'utf8');
    try {
      for (const sharedWrites of [false, true]) {
        const marker = JSON.parse(markerText) as Record<string, unknown>;
        marker['connections'] = { basic_memory: { url: 'http://127.0.0.1:9/mcp', collection_id: '22222222-2222-4222-8222-222222222222', collection_name: 'team-books', storage: '', shared_writes: sharedWrites } };
        fs.writeFileSync(markerFile, JSON.stringify(marker, null, 2) + '\n');
        const status = f.cli(['collection', 'owner', '--status', '--json']);
        const value = f.json(status);
        check(status.exit === 0 && value['basic_memory']?.['url'] === 'http://127.0.0.1:9/mcp' && value['basic_memory']?.['collection_name'] === 'team-books' &&
          String(value['refusal']).includes("shared collection 'team-books' through its Basic Memory connection (http://127.0.0.1:9/mcp)") &&
          !String(value['refusal']).includes('no Basic Memory endpoint is configured') &&
          String(value['refusal']).includes(sharedWrites ? 'deskpost shared add-page, replace-page and remove-page' : '--shared-writes on'),
          `1250 s293-r2: owner status did not name the connection (shared writes ${sharedWrites}): ${f.said(status).slice(0, 600)}`);
      }
    } finally { fs.writeFileSync(markerFile, markerText); }
    const plain = f.json(f.cli(['collection', 'owner', '--status', '--json']));
    check(!('basic_memory' in plain), `1250 s293-r2: owner status named a connection the marker does not hold: ${JSON.stringify(plain).slice(0, 300)}`);
    runNext('shelf remove', ['shelf', 'remove', 'kept', '--reason', 'Done with it.']);
    check(!fs.existsSync(f.at('shelf/kept')), '1250: remove did not delete the Book');
  } catch (error) { failures.push('section 1250 stopped early: ' + (error as Error).message); }
  finally { await f.dispose(); fs.rmSync(elsewhere, { recursive: true, force: true }); }

  // ROW 5: `shared promote` SAYS IT IS WORKING, one standard error line per page in order, against the stand-in server.
  const p = await fixture('s221-1250-promote');
  try {
    p.book('pages', '# Map\n\n- [[books/pages/wiki/one|One]]\n- [[books/pages/wiki/two|Two]]\n');
    p.put('ws/collection/books/pages/wiki/one.md', '# One\n\nThe first page.\n');
    p.put('ws/collection/books/pages/wiki/two.md', '# Two\n\nThe second page.\n');
    const opened = ['desk', 'open', 'book', 'pages', '--location', 'collection', '--seat', 'first'];
    const closed = ['desk', 'close', 'book', 'pages', '--location', 'collection', '--seat', 'first'];
    equal(p.cli(opened).exit, 0, '1250: open the local Book before promotion');
    equal(p.cli(closed).exit, 0, '1250: close the local Book before promotion');
    const promotePlan = p.json(p.cli(['shared', 'promote', 'pages', '--seat', 'first', '--preflight', '--json']));
    equal(promotePlan['estimated_write_seconds'], 100, '1250: preflight estimates four pages and Catalog');
    const promoted = p.gated(['shared', 'promote', 'pages']);
    equal(p.json(promoted)['status'], 'written', '1250: finished promotion reports written status');
    const reopen = 'deskpost basic-memory open pages --seat first';
    same(p.json(promoted)['reopen'], [{ seat: 'first', open: reopen }], '1250: promotion prints the reopening command for the seat that closed the Book');
    const upkeep = p.gated(['shared', 'upkeep', 'pages', '--seats', 'first']);
    equal(p.json(upkeep)['status'], 'written', '1250: upkeep grant reports written status');
    const catalog = JSON.parse(p.cli(['mcp', 'call', 'read_book_catalog', '--location', 'collection', '--seat', 'first']).stdout).result;
    equal(catalog.content[0].text, 'The local collection is empty. Promoted Books are in the shared collection.', '1250: emptied local catalog names the destination');
    const lines = promoted.stderr.split(/\r?\n/).filter((line) => line.startsWith('Writing page ') || line.startsWith('Wrote '));
    const total = lines.length - 1;
    const inOrder = total >= 4 && lines.slice(0, total).every((line, index) => line.startsWith(`Writing page ${index + 1} of ${total}: books/pages/`));
    check(promoted.exit === 0 && inOrder && lines[total] === `Wrote ${total} pages and the Catalog line.` && ['one.md', 'two.md'].every((page) => lines.some((line) => line.endsWith(`books/pages/wiki/${page}`))),
      `1250: promote did not write one progress line per page in order: ${promoted.exit} ${promoted.stderr.slice(0, 600)}`);
    check(JSON.parse(promoted.stdout)['schema'] !== undefined, `1250: promote --json output is no longer one JSON document: ${promoted.stdout.slice(0, 200)}`);

    equal(p.cli(reopen.split(' ').slice(1)).exit, 0, '1250: the printed command opens the promoted Book');
    equal(p.json(p.gated(['shared', 'promote', 'pages']))['reopen'], undefined, '1250: a rerun omits a seat that already reopened the Book');
    const heading = 'Reading "as printed" & keeping it whole';
    const content = p.put('shared section.md', 'A quoted heading survives.\n');
    const args = ['shared', 'replace-page', 'pages', 'one', '--add-section', heading, '--content-path', content, '--seat', 'first'];
    const preview = p.cli([...args, '--preflight']);
    const next = String(p.json(preview)['next'] ?? '');
    check(preview.exit === 0 && next.startsWith('deskpost shared replace-page '),
      `1250: the shared replace-page preview did not name its apply command: ${preview.stderr || preview.stdout.slice(0, 400)}`);
    if (next.startsWith('deskpost shared replace-page ')) {
      const apply = argumentWords(next).slice(1);
      equal(apply[apply.indexOf('--add-section') + 1], heading, '1250: the printed heading is one unchanged argument');
      const applied = p.cli(apply);
      equal(applied.exit, 0, `1250: shared replace-page apply command: ${applied.stderr}`);
      check(fs.readFileSync(path.join(p.storage, 'books/pages/wiki/one.md'), 'utf8').includes(`## ${heading}\n`),
        '1250: replace-page lost the quotes in the heading');
    }
    if (process.platform === 'win32') {
      for (const heading of ['@heading', '-name.part']) {
        const preflight = p.cli(['shared', 'replace-page', 'pages', 'one', '--add-section', heading,
          '--content-path', content, '--seat', 'first', '--preflight']);
        check(preflight.exit === 0 && String(p.json(preflight)['next']).includes("--add-section '" + heading + "' "),
          '1250: quote the heading that PowerShell would interpret: ' + heading);
      }
      const expansion = p.cli(['shared', 'replace-page', 'pages', 'one', '--add-section', 'A "literal" percent %NAME%',
        '--content-path', content, '--seat', 'first', '--preflight']);
      check(expansion.exit === 0 && typeof p.json(expansion)['plan_id'] === 'string' && p.json(expansion)['next'] === undefined,
        '1250: the preview keeps its plan without printing a command the Windows shim would expand');
    }
  } catch (error) { failures.push('section 1250 promote/replace case stopped early: ' + (error as Error).message); }
  finally { await p.dispose(); }
}

// --- 1251. THE BACKUP KEEPS EXACTLY THE PAGES THE RETURN WRITES OVER (kickoffs/s221-r2 row 3). ---------------------------
// A recalled Book whose collection copy drifted three ways: beta.md removed from the Shelf copy and then changed in the
// collection, alpha.md changed in the collection to exactly the Shelf copy's text, and the nested map changed in both to
// different texts. An accepted refresh writes over only the map, so only the map is kept and listed in drift_kept, and
// the collection's beta.md and alpha.md are left as they were.
async function section1251(): Promise<void> {
  const f = await recallFixture('s221r2-1251');
  try {
    const shelfAlpha = '# Alpha\n\nThe first page, edited on the Shelf.\n';
    f.put('shelf/demo/wiki/alpha.md', shelfAlpha);
    f.put('collection/books/demo/wiki/alpha.md', shelfAlpha);
    fs.rmSync(f.at('shelf/demo/wiki/beta.md'));
    const collectionBeta = '# Beta\n\nChanged in the collection after the Shelf copy let it go.\n';
    f.put('collection/books/demo/wiki/beta.md', collectionBeta);
    f.put('shelf/demo/wiki/topic/_index.md', '# Topic\n\n- [[alpha|Alpha]]\n');
    const collectionIndex = '# Topic\n\n- [[beta|Beta]]\n\nChanged in the collection.\n';
    f.put('collection/books/demo/wiki/topic/_index.md', collectionIndex);

    const preview = f.cli(['publish', 'refresh', 'demo', '--accept-drift', '--preflight', '--json']);
    const id = String(f.json(preview)['refresh_plan_id'] ?? '');
    check(preview.exit === 0 && id !== '', `1251: the refresh preview did not run: ${f.said(preview).slice(0, 400)}`);
    const done = f.cli(['publish', 'refresh', 'demo', '--accept-drift', '--user-confirmed', '--plan-id', id, '--json']);
    const kept = f.json(done)['drift_kept'] ?? {};
    const folder = String(kept.folder ?? '');
    check(done.exit === 0 && folder.startsWith('internal/shelf-recalls/demo-drift/'), `1251: the accepted refresh did not run and name its folder: ${f.said(done).slice(0, 400)}`);
    equal(JSON.stringify(kept.pages ?? null), JSON.stringify(['topic/_index.md']), '1251: drift_kept did not list exactly the page the return wrote over');
    if (folder) {
      equal(f.read(`${folder}/topic/_index.md`), collectionIndex, '1251: the old map was not kept byte for byte');
      check(!fs.existsSync(f.at(`${folder}/alpha.md`)) && !fs.existsSync(f.at(`${folder}/beta.md`)), '1251: a page the return left alone was kept');
    }
    equal(f.read('collection/books/demo/wiki/topic/_index.md'), '# Topic\n\n- [[alpha|Alpha]]\n', '1251: the return did not write the Shelf copy of the map');
    equal(f.read('collection/books/demo/wiki/beta.md'), collectionBeta, '1251: the collection beta.md did not stay as it was');
    equal(f.read('collection/books/demo/wiki/alpha.md'), shelfAlpha, '1251: the collection alpha.md did not stay as it was');
  } catch (error) { failures.push('section 1251 stopped early: ' + (error as Error).message); }
  finally { await f.dispose(); }
}

// --- 1252. SHARED BOOK REFRESH BINDS AND VERIFIES THE LIVE TREE (w57). --------------------------------------------------
async function section1252(): Promise<void> {
  const { readWriteLedger } = await import('../../src/checkpoint.ts');
  const { pageManifestDigest, psSortCompare, splitFrontmatter } = await import('../../src/publish.ts');
  const wiki = 'books/live/wiki';
  const root = '---\ntitle: _book\ntype: note\npermalink: books/live/wiki/book\nbook_version: "9.2"\nplanned_page_count: 1\npage_manifest_sha256: old\napproved_plan_id: from-shelf\nsource_digest_sha256: original\nsource_boundary: shelf/live/wiki\npublication_state: complete\ntags: []\n---\n\n# Live';
  const digest = (text: string) => createHash('sha256').update(text).digest('hex');
  for (const scenario of ['normal', 'rendered', 'stale-metadata', 'stale-count', 'stale-digest', 'late-edit', 'missing-folder']) {
    const faults = scenario === 'stale-metadata' ? ['--stale-book-metadata']
      : scenario === 'stale-count' ? ['--stale-book-field', 'planned_page_count']
      : scenario === 'stale-digest' ? ['--stale-book-field', 'page_manifest_sha256']
      : scenario === 'late-edit' ? ['--late-book-page', `${wiki}/nested/beta.md`]
      : scenario === 'missing-folder' ? ['--malformed-list', 'not-found:2'] : [];
    const f = await fixture(`1252-${scenario}`, faults);
    try {
      const read = (page: string) => fs.readFileSync(path.join(f.storage, page), 'utf8');
      const readRoot = () => read(`${wiki}/_book.md`);
      const catalog = read('books/README.md');
      const initialRoot = scenario === 'rendered' ? root.replace('tags: []\n', '').replace('title: _book\n', 'tags: []\ntitle: _book\n') + '\n' : root;
      f.put(`server/${wiki}/_book.md`, initialRoot);
      const pageText = (page: string, body: string) => `---\npermalink: ${wiki}/${page.replace('_', '')}\n---\n\n${body}`;
      const storePage = (page: string, body: string) => f.put(`server/${wiki}/${page}.md`, pageText(page, body));
      storePage('_index', '# Map\n');
      const sources = [['Guide', '\n# Guide\n\n'], ['2024-notes', '# Notes\r\nMore notes\r\n'], ['a-b', '# Hyphen'], ['aa', '# Letters']];
      for (const [page, body] of sources) storePage(page!, body!);
      storePage('nested/beta', '# Beta');
      const thread = `w57-refresh-${scenario}`;
      const env = { CODEX_THREAD_ID: thread, CLAUDE_CODE_SESSION_ID: '' };
      const committed = () => readWriteLedger(f.workspace, thread).entries.filter(entry => entry.state === 'committed');
      const writeCalls = () => read('.calls.log').trim().split('\n').map(line => JSON.parse(line))
        .filter(row => ['bm_write', 'bm_edit', 'bm_delete', 'bm_move'].includes(row.tool));
      const command = ['shared', 'refresh', 'live'];
      const run = (args: string[], flags: string[]) => f.cli([...args, '--seat', 'first', '--json', ...flags], env);
      const preview = (args = command) => run(args, ['--preflight']);
      const apply = (id: string, args = command) => run(args, ['--user-confirmed', '--plan-id', id]);
      const first = preview();
      equal(writeCalls().length, 0, '1252: preview sends no writes');
      equal(committed().length, 0, '1252: preview commits no ledger target');
      if (scenario === 'missing-folder') {
        check(first.exit !== 0 && /nested/.test(first.stderr + first.stdout), '1252: a listed nested folder that disappears refuses');
        check(!fs.existsSync(path.join(f.storage, '_deskpost', 'changes', 'live')), '1252: missing folder writes no record');
        continue;
      }
      check(first.exit === 0, `1252: preview works with only the connected Book: ${first.stderr}`);
      const plan = f.json(first);
      check(typeof plan.plan_id === 'string', '1252: preview binds the live tree');
      storePage('nested/beta', '# Changed');
      const stale = apply(String(plan.plan_id));
      check(stale.exit !== 0 && /plan_id/.test(stale.stderr), '1252: nested edit invalidates the plan');
      check(!fs.existsSync(path.join(f.storage, '_deskpost', 'changes', 'live')), '1252: stale plan writes no record');
      equal(writeCalls().length, 0, '1252: stale plan writes nothing remotely');
      equal(committed().length, 0, '1252: stale plan commits no target');
      const fresh = f.json(preview());
      const records = [['_book', scenario === 'rendered' ? '# Live\n' : '# Live'], ['_index', '# Map\n'],
        ...[...sources, ['nested/beta', '# Changed']].sort(([left], [right]) => psSortCompare(left!, right!))];
      const manifest = pageManifestDigest(records.map(([page, body]) => ({
        path: `${wiki}/${page}.md`, source: null, sha256: digest(page === '_book' || page === '_index' ? body! : splitFrontmatter(pageText(page!, body!)).body),
      })));
      if (scenario === 'normal' || scenario === 'rendered') {
        equal(fresh.metadata?.page_manifest_sha256?.after, manifest, '1252: manifest follows publisher order and body rules');
      }
      const done = apply(String(fresh.plan_id));
      const receipt = f.json(done);
      if (scenario === 'stale-metadata') {
        check(done.exit !== 0 && /unsettled/.test(done.stderr + done.stdout), '1252: matching body with stale metadata stays unsettled');
        equal(writeCalls().filter(row => row.args.includes('expected_checksum')).length, 1, '1252: uncertain target write was sent once');
        equal(readRoot(), root, '1252: uncertain target still has stale frontmatter and the expected body');
        equal(committed().length, 0, '1252: unsettled write commits no target');
        continue;
      }
      if (scenario === 'late-edit') {
        const said = done.stderr + done.stdout;
        check(done.exit !== 0 && said.includes('nested/beta.md') && /record.*stays/.test(said), '1252: edit after apply read refuses and names retained record');
        equal(readRoot(), root, '1252: late edit leaves metadata untouched');
        const changeFolder = path.join(f.storage, '_deskpost', 'changes', 'live');
        check(fs.existsSync(changeFolder) && fs.readdirSync(changeFolder).some(file => /-[0-9a-f]{8}\.md$/.test(file)),
          '1252: late edit keeps the change record');
        equal(committed().length, 0, '1252: late edit commits no target');
        equal(writeCalls().filter(row => row.args.includes('expected_checksum')).length, 0, '1252: late edit sends no conditional write');
        continue;
      }
      if (scenario === 'stale-count' || scenario === 'stale-digest') {
        check(done.exit !== 0 && /does not read back as written/.test(done.stderr + done.stdout), '1252: readback refuses ' + scenario);
        equal(committed().length, 0, '1252: failed readback commits no target for ' + scenario);
        continue;
      }
      equal(receipt.verdict, 'written', `1252: refresh verifies its write: ${done.stderr}`);
      equal(receipt.page, `${wiki}/_book.md`, '1252: canonical receipt target');
      if (receipt.verdict !== 'written') continue;
      const renderedRoot = scenario === 'rendered' ? root.replace('permalink: books/live/wiki/book\n', 'permalink: books/live/wiki/book\ntags: []\n').replace('publication_state: complete\ntags: []', 'publication_state: complete') : root;
      equal(readRoot(), renderedRoot.replace('planned_page_count: 1', `planned_page_count: ${records.length}`).replace('page_manifest_sha256: old', `page_manifest_sha256: ${manifest}`),
        '1252: only the two generated fields change');
      equal(JSON.stringify(committed().map(entry => entry.targets?.map(({kind, name, page, where}) => ({kind, name, page, where})))),
        JSON.stringify([[{kind: 'book', name: 'live', page: '_book', where: 'shared'}]]), '1252: closeout attributes exactly the metadata page');
      if (scenario === 'normal') {
        const count = writeCalls().length;
        equal(f.json(apply(String(f.json(preview()).plan_id))).status, 'unchanged', '1252: repeated refresh is unchanged');
        equal(writeCalls().length, count, '1252: unchanged refresh sends no write');
        equal(committed().length, 1, '1252: unchanged refresh commits no target');
      }
      for (const [page, body] of records.slice(1)) equal(read(`${wiki}/${page}.md`), pageText(page!, body!), '1252: keeps ' + page);
      equal(read('books/README.md'), catalog, '1252: keeps the Catalog');
      const reconcile = f.json(f.cli(['shared', 'reconcile', 'live', '--json'], env));
      equal(reconcile.counts?.current, 1, '1252: reconcile sees the metadata-only write as current');
      const restore = String(receipt.restore).split(' ').slice(1);
      const restored = apply(String(f.json(preview(restore)).plan_id), restore);
      equal(f.json(restored).verdict, 'written', `1252: receipt restore runs: ${restored.stderr}`);
      equal(readRoot(), renderedRoot, '1252: restore puts the old metadata and body back');
      const reserved = preview(['shared', 'replace-page', 'live', '_book', '--from-change', String(receipt.record_id), '--base']);
      check(reserved.exit !== 0 && /must not name the Book metadata page/.test(reserved.stderr + reserved.stdout), '1252: ordinary replacement keeps _book reserved');
    } finally { await f.dispose(); }
  }
}

async function section1253(): Promise<void> {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-reader-launch-hooks-'));
  try {
    const workspace = path.join(root, 'ws');
    const env = { LIBRARY_WORKSPACE: '', LIBRARY_WORKSPACES: path.join(root, 'reg'), LIBRARY_SEAT: '',
      LIBRARY_SEAT_CLAIM: '', CLAUDE_CONFIG_DIR: path.join(root, 'claude-config'),
      AI_LIBRARY_MCP_URL: '', AI_LIBRARY_PROJECT_ID: '' };
    equal(runCli(['init', workspace, '--registry-root', env.LIBRARY_WORKSPACES], { cwd: root, env }).exit, 0,
      '1253: init for mcp serve');
    const state = path.join(workspace, '.claude');
    const settings = (file: string, hooks: { command: string; args?: string[] }[]) =>
      fs.writeFileSync(path.join(state, file), JSON.stringify({
        hooks: { PreToolUse: [{ hooks: hooks.map((hook) => ({ type: 'command', ...hook })) }] },
      }));
    const basicMemory = { command: '"C:/program/bin/library" hook basic-memory-read' };
    const shelf = { command: 'node', args: ['C:/program/kernel/src/cli.ts', 'hook', 'shelf-read'] };
    const request = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize' }) + '\n';
    const launch = () => runCli(['mcp', 'serve', '--workspace', workspace], { cwd: root, env, input: request });
    settings('settings.json', [basicMemory, shelf]);
    settings('settings.local.json', [basicMemory, { ...shelf, args: ['C:/program/kernel/src/cli.ts', 'hook', 'shell-shelf-read'] }]);
    const shadowed = launch();
    equal(shadowed.exit, 0, '1253: mcp serve starts with shadowing');
    check(shadowed.stderr.includes('settings.local.json declares its own hooks block and does not register: hook shelf-read')
      && !shadowed.stderr.includes('guard hook not registered:') && !shadowed.stderr.includes('.ps1'),
    `1253: only the shadowed Shelf guard is named by its verb: ${shadowed.stderr.trim()}`);
    equal(JSON.parse(shadowed.stdout).id, 1, '1253: stdout remains JSON-RPC');

    settings('settings.local.json', [basicMemory, shelf]);
    equal(launch().stderr, '', '1253: kernel binary and source registrations count');

    fs.unlinkSync(path.join(state, 'settings.json'));
    const basicMemoryScript = path.join(root, 'hooks', 'Guard-BasicMemoryRead.ps1');
    const shelfScript = path.join(root, 'hooks', 'Guard-ShelfBookRead.ps1');
    // Registration metadata only. Neither script is invoked.
    settings('settings.local.json', [
      { command: 'powershell.exe', args: ['-File', basicMemoryScript] },
      { command: `powershell.exe -File "${shelfScript}"` },
    ]);
    const legacy = launch();
    equal(legacy.exit, 0, '1253: mcp serve starts with script-only settings');
    check(['basic-memory-read', 'shelf-read'].every(verb => legacy.stderr.includes('guard hook not registered: hook ' + verb)),
      '1253: scripts do not satisfy either kernel hook check: ' + legacy.stderr);
    check(legacy.stderr.includes('settings.local.json declares its own hooks block and does not register: hook basic-memory-read, hook shelf-read'),
      '1253: the local hooks block shadows both required verbs: ' + legacy.stderr);
    const reply = JSON.parse(legacy.stdout);
    check(reply.jsonrpc === '2.0' && reply.id === 1 && reply.result?.serverInfo,
      '1253: script-only metadata preserves the initialize reply: ' + legacy.stdout);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

type WriteFixture = Awaited<ReturnType<typeof fixture>>;
function events(f: WriteFixture) {
  return fs.readFileSync(path.join(f.storage, '.calls.log'), 'utf8').trim().split('\n')
    .map(line => JSON.parse(line) as { phase?: string; nth?: number; tool?: string });
}

function plannedWrite(f: WriteFixture, page: string, add = false) {
  const args = ['shared', add ? 'add-page' : 'replace-page', 'demo', page, '--seat', 'first',
    '--content-path', f.put(page + '.md', '# New\n'), '--json'];
  const preview = f.cli([...args, '--preflight']);
  check(preview.exit === 0, 'shared preview: ' + preview.stderr);
  return [...args, '--user-confirmed', '--plan-id', String(f.json(preview).plan_id)];
}

async function writeScenario(label: string, steps: string[], add = false) {
  const target = 'books/demo/wiki/start.md';
  const f = await fixture(label, [...steps.flatMap(step => ['--write-step', step]),
    ...(label === 'during' ? ['--change-before', 'bm_write:4'] : []),
    ...(label === 'add-landed' ? ['--hide-listed', 'start.md:1'] : []),
    ...(label === 'changed' ? ['--late-book-page', target] : [])]);
  try {
    f.put('server/books/demo/wiki/_book.md', '# Demo\n');
    if (!add) f.put('server/' + target, '---\npermalink: books/demo/wiki/start\n---\n\n# Start\n');
    const args = plannedWrite(f, 'start', add);
    if (label === 'stale') f.put('server/' + target, '# Later\n');
    const result = f.cli(args, { HOME: f.root, USERPROFILE: f.root, LIBRARY_MCP_TIMEOUT_MS: '1500',
      LIBRARY_TEST_WRITE_WAIT_MS: label === 'budget' ? '1100' : '20',
      LIBRARY_TEST_WRITE_BUDGET_MS: label === 'budget' ? '3300' : '10000' });
    if (label === 'during') check(fs.readFileSync(path.join(f.storage, target), 'utf8').includes('Changed by another writer'),
      '1257 another writer kept the page');
    const log = events(f);
    return { result, receipt: f.json(result), log, writes: log.filter(x => x.tool === 'bm_write').length };
  } finally { await f.dispose(); }
}

async function section1256(): Promise<void> {
  for (const mode of ['replace', 'add', 'landed', 'hang', 'add-landed', 'add-hang']) {
    const add = mode.startsWith('add'), n = add ? 3 : 4, retry = mode === 'add' || mode === 'replace';
    const { result, receipt, log, writes } = await writeScenario(mode,
      retry ? [n + ':busy', (n + 1) + ':busy'] : [n + ':' + mode.replace('add-', '')], add);
    check(result.exit === 0 && receipt.verdict === 'written', '1256 ' + mode + ': ' + result.stderr);
    equal(writes, n + (retry ? 2 : 0), '1256 ' + mode + ': target sent three times on busy, once if landed');
    same(log.filter(x => x.phase === 'accepted').map(x => x.nth),
      [...Array.from({ length: n - 1 }, (_, i) => i + 1), writes], '1256 ' + mode + ': companions, record and target accepted once');
    if (retry) {
      equal((result.stderr.match(/waiting/gi) ?? []).length, 2, '1256 two visible waits');
      for (const call of [n, n + 1]) {
        const between = log.slice(log.findIndex(x => x.phase === 'finish' && x.nth === call) + 1,
          log.findIndex(x => x.phase === 'start' && x.nth === call + 1));
        check(between.some(x => x.tool === 'bm_list'), '1256 settled before resend');
      }
    }
  }

  for (const mode of ['busy', 'landed', 'input-changed']) {
    const f = await fixture('1256-refresh', ['--write-step', '4:' + mode]);
    try {
      f.put('server/books/demo/wiki/_book.md', '---\npermalink: books/demo/wiki/book\nplanned_page_count: 1\npage_manifest_sha256: old\ntags: []\n---\n\n# Demo\n');
      f.put('server/books/demo/wiki/start.md', '---\npermalink: books/demo/wiki/start\n---\n\n# Start\n');
      const args = ['shared', 'refresh', 'demo', '--seat', 'first', '--json'];
      const preview = f.cli([...args, '--preflight']);
      const result = f.cli([...args, '--user-confirmed', '--plan-id', String(f.json(preview).plan_id)],
        { HOME: f.root, USERPROFILE: f.root, LIBRARY_TEST_WRITE_WAIT_MS: '20' });
      check(mode === 'input-changed' ? result.exit !== 0 && /changed during the wait/.test(result.stderr) : result.exit === 0,
        '1256 refresh ' + mode + ': ' + preview.stderr + result.stderr);
      equal(events(f).filter(x => x.tool === 'bm_write').length, mode === 'busy' ? 5 : 4, '1256 refresh attempts ' + mode);
    } finally { await f.dispose(); }
  }
}

async function section1257(): Promise<void> {
  const { readSeatBinding } = await import('../../src/seatclaim.ts');
  for (const map of [false, true]) for (const busy of [false, true]) {
    const target = map ? 'books/demo/wiki/_index.md' : 'books/README.md';
    const label = '1257 ' + target + (busy ? ' busy' : ' server conflict');
    // An add sends three writes for the page before the map's two companions, record and target.
    const nth = map ? 7 : 4;
    const f = await fixture('1257-reapply', ['--write-step', nth + (busy ? ':busy' : ':typed-REVISION_CONFLICT'),
      ...busy ? [] : ['--change-before', 'bm_write:' + nth]]);
    try {
      f.put('server/books/demo/wiki/_book.md', '# Demo\n');
      const initial = map ? '---\npermalink: books/demo/wiki/index\n---\n\n# Map\n' : '---\npermalink: books/readme\n---\n\n# Books\n\n## Open a Book\n\n- [[books/demo/wiki/_book|Demo]] — Original\n';
      const newer = initial.replace(map ? 'Map' : 'Original', 'Concurrent');
      const file = f.put('server/' + target, initial);
      const args = map ? plannedWrite(f, 'start', true) : (() => {
        const command = ['shared', 'catalog-line', 'demo', '--title', 'Demo', '--summary', 'Requested', '--seat', 'first', '--json'];
        const preview = f.cli([...command, '--preflight']);
        check(preview.exit === 0, label + preview.stderr);
        return [...command, '--user-confirmed', '--plan-id', String(f.json(preview).plan_id)];
      })();
      const agent = readSeatBinding(path.join(f.workspace, '.claude'), 'first')!.agent_pid;
      const child = spawn(process.execPath, [path.join(HERE, '..', 'src', 'cli.ts'), ...args, '--workspace', f.workspace], {
        cwd: f.root, env: { ...process.env, HOME: f.root, USERPROFILE: f.root, LIBRARY_WORKSPACE: '',
          LIBRARY_WORKSPACES: path.join(f.root, 'registry'), CLAUDE_PID: String(agent), LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '',
          LIBRARY_TEST_WRITE_WAIT_MS: '1000', AI_LIBRARY_MCP_URL: '', AI_LIBRARY_PROJECT_ID: '', LIBRARY_SHARED_COLLECTION_ROOT: '' },
      });
      let said = '', edited = false;
      child.stdout.resume();
      child.stderr.on('data', data => {
        said += data;
        if (!edited && said.includes('Waiting before checking ' + target)) {
          fs.writeFileSync(file, newer);
          edited = true;
        }
      });
      const code = await new Promise<number | null>((resolve, reject) => {
        child.on('error', reject);
        child.on('close', resolve);
      });
      const after = fs.readFileSync(file, 'utf8');
      // Only the target is replaced. All change records, companions and the added page are creates.
      const calls: { tool?: string; args?: string[] }[] = events(f);
      equal(calls.filter(x => x.tool === 'bm_write' && x.args?.includes('expected_checksum')).length,
        busy ? 1 : 2, label + ' target sends');
      if (busy) {
        check(edited && code === 1 && said.includes('changed during the wait') && said.includes('deskpost shared reconcile demo'), label + ': ' + said);
        equal(after, newer, label + ' keeps the concurrent edit');
      } else {
        check(code === 0 && after.includes('Changed by another writer') && after.includes(map ? '[[books/demo/wiki/start|start]]' : 'Requested'),
          label + ' recalculated once: ' + said + after);
      }
    } finally { await f.dispose(); }
  }
  const changed = await writeScenario('during', ['4:busy']);
  check(changed.result.exit !== 0 && changed.result.stderr.includes('changed during the wait') && changed.result.stderr.includes('deskpost shared reconcile demo'), '1257 changed while waiting reports a conflict');
  equal(changed.writes, 4, '1257 changed during wait: one target write');
  for (const mode of ['budget', 'unsettled', 'typed-REVISION_CONFLICT', 'typed-ALREADY_EXISTS', 'typed-OUTCOME_UNKNOWN',
    'typed-LOCKED', 'typed-UNTYPED', 'other', 'changed', 'stale']) {
    const budget = mode === 'budget';
    const { result, writes } = await writeScenario(mode, budget ? ['1:busy', '3:busy'] : ['4:' + mode]);
    const said = result.stderr + result.stdout;
    check(result.exit !== 0, '1257 refuses ' + mode);
    equal(writes, mode === 'stale' ? 0 : budget || mode === 'changed' ? 3 : 4,
      '1257 ' + mode + ': ' + (budget || ['changed', 'stale'].includes(mode) ? 'zero' : 'one') + ' target write');
    if (budget || mode === 'unsettled') {
      check((budget ? /not written/ : /unsettled/).test(said) && said.includes('deskpost shared reconcile demo')
        && said.includes('--preflight'), '1257 recovery for ' + mode + ': ' + said);
    }
  }
}

async function section1258(): Promise<void> {
  const { readSeatBinding } = await import('../../src/seatclaim.ts');
  const f = await fixture('1258', ['--write-step', '1:ok:1600', '--write-step', '9:ok:1600', '--write-step', '17:ok:15000']);
  const children = new Set<ReturnType<typeof spawn>>();
  const start = (lib: WriteFixture, args: string[], runtime: string, limit = '20000') => {
    const agent = readSeatBinding(path.join(lib.workspace, '.claude'), 'first')!.agent_pid;
    const child = spawn(runtime, [path.join(HERE, '..', 'src', 'cli.ts'), ...args, '--workspace', lib.workspace], {
      cwd: lib.root, env: { ...process.env, HOME: f.root, USERPROFILE: f.root, LIBRARY_WORKSPACE: '',
        LIBRARY_WORKSPACES: path.join(lib.root, 'registry'), CLAUDE_PID: String(agent), LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '',
        LIBRARY_TEST_WRITE_BUDGET_MS: limit, AI_LIBRARY_MCP_URL: '', AI_LIBRARY_PROJECT_ID: '', LIBRARY_SHARED_COLLECTION_ROOT: '' },
    });
    children.add(child);
    let said = '';
    child.stdout.on('data', data => said += data);
    child.stderr.on('data', data => said += data);
    const done = new Promise<{ code: number | null; said: string }>((resolve, reject) => {
      child.on('error', reject);
      child.on('close', code => { children.delete(child); resolve({ code, said }); });
    });
    return { child, done };
  };
  let second: WriteFixture | undefined;
  try {
    second = await fixture('1258-second');
    const setup = second.cli(['basic-memory', 'setup', '--url', f.session.endpoint, '--collection', 'stand-in-collection', '--shared-writes', 'on', '--json']);
    equal(setup.exit, 0, '1258 second Library connects to the same server: ' + setup.stderr);
    f.put('server/books/demo/wiki/_book.md', '# Demo\n');
    const plan = (lib: WriteFixture, page: string) => {
      f.put('server/books/demo/wiki/' + page + '.md', '# Original\n');
      return plannedWrite(lib, page);
    };
    const mixed = process.platform !== 'win32' && spawnSync('bun', ['--version']).status === 0;
    for (const [index, lib] of [f, second].entries()) {
      const a = plan(f, 'left' + index), b = plan(lib, 'right' + index);
      const pair = await Promise.all([start(f, a, process.execPath).done, start(lib, b, mixed && index ? 'bun' : process.execPath).done]);
      for (const r of pair) check(r.code === 0, '1258 concurrent apply: ' + r.said.slice(0, 500));
      check(pair.some(r => /Waiting for process \d+/.test(r.said)), '1258 visible wait for the other writer');
      const phases = events(f).filter(x => x.phase === 'start' || x.phase === 'finish');
      equal(phases.length, (index + 1) * 16, '1258 eight writes per pair');
      check(phases.every((x, i) => x.phase === (i % 2 ? 'finish' : 'start') && x.nth === 1 + Math.floor(i / 2)),
        '1258 no overlapping writes');
    }
    const first = plan(f, 'killed'), next = plan(second, 'survivor');
    const holder = start(f, first, process.execPath);
    const until = Date.now() + 10000;
    while (!events(f).some(x => x.phase === 'start' && x.nth === 17)) {
      if (Date.now() > until) throw new Error('1258 holder did not start writing');
      await sleep(50);
    }
    const refused = await start(second, next, process.execPath, '300').done;
    check(refused.code !== 0 && refused.said.includes('held by process ' + holder.child.pid), '1258 names the holder on timeout: ' + refused.said);
    holder.child.kill('SIGKILL');
    await holder.done;
    const began = Date.now();
    const resumed = await start(second, next, process.execPath, '4000').done;
    check(resumed.code === 0 && Date.now() - began < 8000, '1258 dead writer released within seconds: ' + resumed.said.slice(0, 500));
  } finally {
    for (const child of children) child.kill();
    await second?.dispose();
    await f.dispose();
  }
}

async function section1259(): Promise<void> {
  const f = await fixture('1259');
  try {
    const seat = ['--seat', 'first', '--json'];
    equal(f.gated(['shared', 'new-book', 'demo', '--title', 'Demo', '--summary', 'Edit fixture.']).exit, 0, '1259: create');
    equal(f.cli(['basic-memory', 'open', 'demo', ...seat]).exit, 0, '1259: open');
    const seed = f.put('seed.md', '# Page\nOriginal.\n');
    equal(f.gated(['shared', 'add-page', 'demo', 'page', '--content-path', seed]).exit, 0, '1259: seed');
    const archive = f.put(path.join('ws', 'collection', 'archive', 'demo', 'wiki', 'page.md'), '# Archived\n');
    const stored = path.join(f.storage, 'books/demo/wiki/page.md');
    const current = () => fs.readFileSync(stored, 'utf8');
    const take = (out: string) => f.cli(['shared', 'get-page', 'demo', 'page', '--out', out, ...seat]);
    const edit = path.join(f.root, 'edit.md');
    const original = current(), exported = f.json(take(edit));
    const hash = exported.sha256;
    const read = f.json(f.cli(['mcp', 'call', 'read_open_book_page', '--slug', 'demo', '--page', 'page', '--place', 'shared', ...seat])).result;
    const file = fs.readFileSync(edit, 'utf8');
    check(file.startsWith('---\n') && file === read.content[0].text && file.includes('Original.'), '1259: shared export with frontmatter');
    equal(hash, createHash('sha256').update(file).digest('hex'), '1259: export hash');
    equal(read.content[1].text, 'sha256: ' + hash, '1259: reader hash');
    f.put('edit.md', file.replace('Original.', 'Mine.'));
    check(take(edit).exit !== 0 && fs.readFileSync(edit, 'utf8').includes('Mine.'), '1259: no overwrite');
    const args = ['replace-page', 'demo', 'page', '--content-path', edit, ...seat];
    const local = () => f.cli(['collection', ...args, '--preflight']);
    const wrong = local();
    check(wrong.exit !== 0 && wrong.stderr.includes('deskpost shared replace-page demo page'), '1259: route to shared writer');
    const replace = (base: string, ...mode: string[]) => f.cli(['shared', ...args, '--base-sha256', base, ...mode]);
    const preview = f.json(replace(hash, '--preflight'));
    check(!!preview.plan_id && preview.diff?.length > 0 && preview.reader_sha256 === hash && preview.current_sha256 !== hash, '1259: base accepted with diff and both hashes');
    equal(current(), original, '1259: preview and wrong writer leave shared intact');
    check(f.cli(['shared', ...args, '--plan-id', String(preview.plan_id), '--user-confirmed']).exit !== 0 && current() === original, '1259: cannot drop the base from an approved plan');
    check(replace(hash, '--plan-id', String(preview.plan_id)).exit !== 0 && current() === original, '1259: a matching base does not grant approval');
    check(replace('oops', '--preflight').stderr.includes('64'), '1259: malformed hash');
    const stale = (base: string, ...mode: string[]) => {
      const before = current(), result = replace(base, ...mode);
      check(result.exit !== 0 && result.stderr.includes('shared get-page demo page') && !f.json(result).plan_id && current() === before, '1259: stale ' + mode[0] + ' refused without plan or write');
    };
    f.put('seed.md', '# Page\nTheirs.\n');
    equal(f.gated(['shared', 'replace-page', 'demo', 'page', '--content-path', seed]).exit, 0, '1259: intervening edit');
    stale(hash, '--preflight');
    stale(hash, '--user-confirmed', '--plan-id', String(preview.plan_id));
    const next = f.json(take(path.join(f.root, 'next.md'))).sha256;
    f.put('edit.md', '# Page\nMine.\n');
    const updated = f.json(replace(next, '--preflight'));
    check(!!updated.plan_id, '1259: fresh export accepted');
    fs.writeFileSync(stored, current().replace(/^title:.*$/m, 'title: Revised'));
    stale(next, '--preflight');
    stale(next, '--user-confirmed', '--plan-id', String(updated.plan_id));
    f.put('edit.md', '# Page\nTheirs.\n');
    stale(next, '--preflight');
    const fresh = f.json(take(path.join(f.root, 'fresh.md'))).sha256;
    equal(f.json(replace(fresh, '--preflight')).status, 'unchanged', '1259: same body with fresh base');
    f.put('edit.md', '# Page\nMine.\n');
    const plan = f.json(replace(fresh, '--preflight'));
    check(replace(fresh, '--plan-id', String(plan.plan_id), '--user-confirmed').exit === 0 && current().includes('Mine.'), '1259: confirmed fresh edit');
    equal(f.cli(['desk', 'close', 'book', 'demo', '--location', 'shared', ...seat]).exit, 0, '1259: close');
    const closed = local();
    check(closed.exit !== 0 && closed.stderr.includes('read-only') && !closed.stderr.includes('shared replace-page'), '1259: closed archive route');
    equal(fs.readFileSync(archive, 'utf8'), '# Archived\n', '1259: archive intact');
    f.book('demo');
    check(local().stderr.includes('not open at seat'), '1259: active local still needs opening');
  } finally { await f.dispose(); }
}

async function section1397(): Promise<void> {
  const { resolveCollectionId, resolveMcpUrl } = await import('../../src/basicmemory.ts');
  const f = await fixture('1397');
  try {
    const seat = ['--seat', 'first'];
    const openShelf = ['desk', 'open', 'book', 'advice', '--location', 'shelf'];
    const body = f.put('page.md', '# Advice fixture\n');
    const created = f.cli(['shelf', 'new', 'advice', '--title', 'Advice', '--summary', 'Route fixture.', '--json']);
    equal(created.exit, 0, '1397: create curated Shelf Book');
    const shelfRoute = 'deskpost desk open book advice --location shelf';
    equal(f.json(created).next, 'Add pages with deskpost book add-page advice <page> --content-path <file>, which needs the Book open: ' + shelfRoute + '.',
      '1397: creation names the writer and the desk route');
    const shelfPage = path.join(f.workspace, 'shelf', 'advice', 'wiki', 'page.md');
    const hook = runCli(['hook', 'shelf-read', '--workspace', f.workspace, ...seat], {
      cwd: f.root, input: JSON.stringify({ tool_name: 'Read', tool_input: { file_path: path.join(path.dirname(shelfPage), '_index.md') } }),
    });
    const denied = f.json(hook).hookSpecificOutput;
    check(hook.exit === 0 && denied?.permissionDecision === 'deny' && denied.permissionDecisionReason.includes(shelfRoute),
      '1397: the closed Shelf guard denies and names the desk route: ' + hook.stdout + hook.stderr);

    const read = (place: string, slug: string) => f.json(f.cli([
      'mcp', 'call', 'read_open_book_page', '--slug', slug, '--page', 'page', '--place', place, ...seat,
    ])).result;
    f.put('ws/.claude/seats/first/.open-books', 'books/advice\n');
    const missing = read('collection', 'advice');
    check(missing?.isError && missing.content[0].text.includes('This Book is not in the collection') && missing.content[0].text.includes(shelfRoute),
      '1397: stale collection entry points to the Shelf: ' + JSON.stringify(missing));
    equal(f.cli([...openShelf, ...seat]).exit, 0, '1397: follow the Shelf open route');
    const addShelf = ['book', 'add-page', 'advice', 'page', '--content-path', body, ...seat];
    const shelfPreview = f.cli([...addShelf, '--preflight', '--json']);
    check(shelfPreview.exit === 0 && f.json(shelfPreview).page === 'shelf/advice/wiki/page.md' && !fs.existsSync(shelfPage),
      '1397: Shelf writer preview names the exact target and writes nothing: ' + shelfPreview.stderr);
    const added = f.cli(addShelf);
    equal(added.exit, 0, '1397: follow the Shelf writer route: ' + added.stderr);
    const shelved = read('shelf', 'advice');
    check(!shelved?.isError && shelved?.content[0].text.includes('# Advice fixture'), '1397: read back the Shelf page');

    f.book('local');
    const wrong = f.cli(['book', 'add-page', 'local', 'page', '--content-path', body, ...seat]);
    check(wrong.exit !== 0 && wrong.stderr.includes('deskpost collection add-page local page --content-path <file> --preflight, then --user-confirmed --plan-id <id>'),
      '1397: wrong writer names the exact gated route: ' + wrong.stderr);
    equal(f.cli(['desk', 'open', 'book', 'local', '--location', 'collection', ...seat]).exit, 0, '1397: open the collection Book');
    const written = f.gated(['collection', 'add-page', 'local', 'page', '--content-path', body]);
    equal(written.exit, 0, '1397: follow the collection writer route: ' + written.stderr);
    const local = read('collection', 'local');
    check(!local?.isError && local?.content[0].text.includes('# Advice fixture'), '1397: read back the collection page');

    const escapes = '[Outside](../../other/wiki/page.md)';
    const stays = '[Same Book](../page.md#heading)';
    const clean = `# Link preview\n\n${stays} and [Outside website](https://example.com).\n\n` +
      '```md\n[Example](../../other/wiki/example.md)\n```\n';
    const linkPage = f.put('links.md', clean + '\n' + escapes + '\n');
    f.put('ws/collection/books/local/wiki/guide/existing.md', '# Original\n');
    for (const [verb, target] of [['add-page', 'guide/new'], ['replace-page', 'guide/existing']]) {
      const preview = f.cli(['collection', verb!, 'local', target!, '--content-path', linkPage, '--preflight', '--json', ...seat]);
      const warnings = f.json(preview).link_warnings;
      check(preview.exit === 0 && warnings?.length === 1 && warnings[0].includes(escapes) && warnings[0].includes('plain text "Outside"'),
        `1397: ${verb} warns for the escaping Markdown link only: ${preview.stdout} ${preview.stderr}`);
    }
    f.put('links.md', clean);
    for (const [verb, target] of [['add-page', 'guide/new'], ['replace-page', 'guide/existing']]) {
      const preview = f.cli(['collection', verb!, 'local', target!, '--content-path', linkPage, '--preflight', '--json', ...seat]);
      check(preview.exit === 0 && f.json(preview).link_warnings === undefined,
        `1397: ${verb} preview leaves a same-Book relative link alone: ${preview.stdout} ${preview.stderr}`);
    }
    check(!fs.existsSync(path.join(f.workspace, 'collection/books/local/wiki/guide/new.md')) &&
      fs.readFileSync(path.join(f.workspace, 'collection/books/local/wiki/guide/existing.md'), 'utf8') === '# Original\n',
      '1397: link previews leave page bytes alone');

    const markerPath = path.join(f.workspace, '.library', 'workspace.json');
    const connected = JSON.parse(fs.readFileSync(markerPath, 'utf8'));
    const unconnected = { ...connected };
    delete unconnected.connections;
    const marker = (value: unknown) => f.put('ws/.library/workspace.json', JSON.stringify(value));
    marker(unconnected);
    const refused = (action: () => unknown, expected: string) => {
      let message = '';
      try { action(); } catch (error) { message = (error as Error).message; }
      equal(message, expected, '1397: resolver refusal');
    };
    refused(() => resolveMcpUrl(f.workspace),
      'This Library has no Basic Memory connection, so there is nothing to talk to. Connect one with `deskpost basic-memory setup --url <url> --collection <name>`. The Library itself needs no connection.');
    const collectionName = 'stand-in-collection';
    const collectionId = 'aaaaaaaa-1111-4aaa-8aaa-aaaaaaaaaaaa';
    const endpoint = connected.connections.basic_memory.url;
    const connection = ['basic-memory', 'setup', '--url', endpoint, '--collection', collectionName];
    const uninitialised = path.join(f.root, 'uninitialised');
    fs.mkdirSync(uninitialised);
    const initEnv = { LIBRARY_WORKSPACES: path.join(f.root, 'registry') };
    const needsInit = runCli([...connection, '--workspace', uninitialised], { cwd: f.root, env: initEnv });
    const { hostRemedies, REMEDY_HOST } = await import('../../src/remedy.ts');
    const remedyHost = process.platform === 'win32' && KERNEL_COMMAND.length === 1 && /\.exe$/i.test(KERNEL_COMMAND[0]!)
      ? 'win32-compiled'
      : REMEDY_HOST;
    const expectedRefusal = hostRemedies('has no workspace marker, so it is not a Library. Run library init first.', remedyHost);
    check(needsInit.exit !== 0 && needsInit.stderr.includes(expectedRefusal),
      '1397: uninitialised workspace names the init route: ' + needsInit.stderr);
    equal(runCli(['init', uninitialised, '--registry-root', initEnv.LIBRARY_WORKSPACES], { cwd: f.root, env: initEnv }).exit,
      0, '1397: follow the init route in the new fixture directory');
    const retried = runCli([...connection, '--workspace', uninitialised], { cwd: f.root, env: initEnv });
    equal(retried.exit, 0, '1397: the refused setup works after init: ' + retried.stderr);
    equal(resolveCollectionId(uninitialised), collectionId, '1397: setup records the fake collection in the new marker');
    equal(f.cli(connection).exit, 0, '1397: follow the connection setup route with the fake endpoint');
    equal(resolveMcpUrl(f.workspace), endpoint, '1397: read back the saved endpoint');
    equal(resolveCollectionId(f.workspace), collectionId, '1397: resolve the name stand-in-collection to the fake server UUID');
    equal(f.cli(['basic-memory', 'setup', '--shared-writes', 'off']).exit, 0, '1397: disable writes on the connected fixture');
    const enabled = ['basic-memory', 'setup', '--shared-writes', 'on'];
    const sharedPreview = () => f.cli(['shared', 'new-book', 'refused', '--title', 'Refused', '--summary', 'Fixture.', '--preflight', ...seat]);
    const off = sharedPreview();
    check(off.exit !== 0 && off.stderr.includes('deskpost basic-memory setup --shared-writes on. Nothing was written.'),
      '1397: shared writer names the opt-in route: ' + off.stderr);
    check(!fs.existsSync(path.join(f.storage, 'books', 'refused')), '1397: refusal writes no shared Book');

    marker({ ...unconnected, backend: 'basic-memory', collection_id: collectionId });
    const legacyCollectionId = process.env['AI_LIBRARY_PROJECT_ID'];
    delete process.env['AI_LIBRARY_PROJECT_ID'];
    try {
      refused(() => resolveCollectionId(f.workspace),
        'No collection id is configured, so no shared Book or Project Hub can be addressed. Set AI_LIBRARY_PROJECT_ID to the collection id.');
    } finally {
      if (legacyCollectionId !== undefined) process.env['AI_LIBRARY_PROJECT_ID'] = legacyCollectionId;
    }
    f.put('ws/.claude/.library-project', collectionId);
    const attached = (args: string[]) => runCli([...args, '--workspace', f.workspace], {
      cwd: f.root, env: { LIBRARY_WORKSPACE: '', LIBRARY_WORKSPACES: path.join(f.root, 'registry'),
        LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '', AI_LIBRARY_MCP_URL: '', AI_LIBRARY_PROJECT_ID: '', LIBRARY_SHARED_COLLECTION_ROOT: '' },
    });
    const noEndpoint = attached(['mcp', 'call', 'read_book_catalog', '--location', 'shared', ...seat]);
    const noEndpointReply = f.json(noEndpoint).result;
    check(noEndpointReply?.isError && noEndpointReply.content[0].text.includes('Set AI_LIBRARY_MCP_URL to the endpoint URL.'),
      '1397: attached reader names the missing endpoint variable: ' + noEndpoint.stdout + noEndpoint.stderr);
    const owner = ['collection', 'owner'];
    const confused = attached([...owner, '--acquire', '--release']);
    check(confused.exit !== 0 && confused.stderr.includes('Run one of deskpost collection owner --acquire, deskpost collection owner --release or deskpost collection owner --status.'),
      '1397: owner refusal names the three operations: ' + confused.stderr);
    check(!fs.existsSync(path.join(f.storage, '.owner')), '1397: conflicting owner options write no record');

    f.put('ws/.claude/.library-mcp-url', endpoint);
    f.put('ws/.claude/.library-shared-root', f.storage);
    const acquired = attached([...owner, '--acquire', '--json']);
    check(acquired.exit === 0 && f.json(acquired).outcome === 'acquired', '1397: follow the owner acquire route: ' + acquired.stderr);
    check(fs.existsSync(path.join(f.storage, '.owner')), '1397: the acquire route writes to the checked record directory');
    equal(f.json(attached([...owner, '--status', '--json'])).role, 'writable', '1397: owner status reads back the claim');
    const released = attached([...owner, '--release', '--json']);
    check(released.exit === 0 && f.json(released).outcome === 'released', '1397: follow the owner release route: ' + released.stderr);

    marker(connected);
    equal(f.cli(['basic-memory', 'setup', '--shared-writes', 'off']).exit, 0, '1397: restore the local fixture with writes disabled');
    equal(f.cli(enabled).exit, 0, '1397: follow the opt-in route');
    equal(sharedPreview().exit, 0, '1397: shared preview succeeds after opt-in');
    check(!fs.existsSync(path.join(f.storage, 'books', 'refused')), '1397: successful preview writes no shared Book');
    const sharedCreated = f.gated(['shared', 'new-book', 'refused', '--title', 'Refused', '--summary', 'Fixture.']);
    check(sharedCreated.exit === 0 && fs.existsSync(path.join(f.storage, 'books', 'refused', 'wiki', '_book.md')),
      '1397: applying the route writes to the checked server path: ' + sharedCreated.stderr);

    const settings = f.put('launch-state/settings.json', '{"hooks":{}}\n');
    const launchReader = () => runCli(['mcp', 'serve', '--workspace', f.workspace, '--state-directory', path.dirname(settings)], {
      cwd: f.root, env: { CLAUDE_CONFIG_DIR: path.join(f.root, 'claude-config') },
      input: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize' }) + '\n',
    });
    const launch = launchReader();
    equal(launch.exit, 0, '1397: mcp serve starts with an empty hooks block');
    check(['basic-memory-read', 'shelf-read'].every(verb => launch.stderr.includes('guard hook not registered: hook ' + verb)),
      '1397: stderr names both missing kernel hook verbs: ' + launch.stderr);
    const reply = f.json(launch);
    check(reply.jsonrpc === '2.0' && reply.id === 1 && reply.result?.serverInfo,
      '1397: initialize reply reaches stdout: ' + launch.stdout);
    const binary = path.join(f.root, 'bin', process.platform === 'win32' ? 'library.exe' : 'library');
    const source = path.join(f.root, 'kernel', 'src', 'cli.ts');
    fs.writeFileSync(settings, JSON.stringify({ hooks: { PreToolUse: [{ hooks: [
      { type: 'command', command: `"${binary}" hook basic-memory-read` },
      { type: 'command', command: 'node', args: [source, 'hook', 'shelf-read'] },
    ] }] } }));
    const registered = launchReader();
    equal(registered.exit, 0, '1397: mcp serve starts with both kernel hooks');
    equal(registered.stderr, '', '1397: native paths for the binary and source registrations satisfy the launch check');
    equal(f.json(registered).id, 1, '1397: current hooks preserve the initialize reply');
  } finally { await f.dispose(); }
}

async function section1399(): Promise<void> {
  const f = await fixture('1399');
  try {
    const slug = 'orchestrator-handbook', seat = ['--seat', 'first'];
    equal(f.gated(['shared', 'new-book', slug, '--title', 'Handbook', '--summary', 'Fixture.']).exit, 0, '1399: create');
    equal(f.cli(['basic-memory', 'open', slug, ...seat]).exit, 0, '1399: open');
    const read = (page: string) => f.json(f.cli(['mcp', 'call', 'read_open_book_page', '--slug', slug, '--page', page, '--place', 'shared', ...seat])).result;
    const wiki = 'books/' + slug + '/wiki/';
    for (const [asked, found] of [['index', wiki + '_index'], ['old', wiki + 'replacement'], ['foreign', 'books/other/wiki/private'], ['outside', 'books/' + slug + '/private']] as const) {
      const body = '---\ntitle: Fixture\npermalink: ' + wiki + asked + '\n---\n# Withheld text\n';
      f.put('server/' + found + '.md', body);
      const result = read(asked), message = result.content[0].text;
      check(result.isError && result.content.length === 1 && !/Withheld text|private|sha256|[0-9a-f]{64}/i.test(message), '1399: withhold ' + asked);
      if (found.startsWith(wiki)) {
        check(message.includes('That page is not in this Book') && /reader map.*_index/i.test(message), '1399: map for ' + asked + ': ' + message);
        check(/near match/i.test(message) && message.includes(found.slice(wiki.length)), '1399: near match for ' + asked);
      } else check(message.includes('different record'), '1399: other path withheld');
    }
    const miss = read('never-here');
    check(miss.isError && /That page is not in this Book.*reader map.*_index/i.test(miss.content[0].text) && !/near match/i.test(miss.content[0].text), '1399: map for absent page');
    const exact = read('_index');
    check(!exact.isError && exact.content[0].text.includes('Withheld text') && exact.content[1].text === 'sha256: ' + createHash('sha256').update(exact.content[0].text).digest('hex'), '1399: exact page with hash');
    f.put('server/' + wiki + 'empty.md', ' \n');
    check(read('empty').content[0].text.includes('no readable content'), '1399: exact empty');
    fs.renameSync(path.join(f.storage, wiki, '_book.md'), path.join(f.root, 'removed.md'));
    check(read('never-here').content[0].text.includes('archived or removed'), '1399: missing Book');
    equal(f.cli(['desk', 'close', 'book', slug, '--location', 'shared', ...seat]).exit, 0, '1399: close');
    check(read('_index').isError, '1399: closed');
  } finally { await f.dispose(); }
}

async function section1398(): Promise<void> {
  const f = await fixture('1398');
  try {
    const seat = ['--seat', 'first'];
    const shelf = 'shelf-fixture';
    const shared = 'shared-fixture';
    const content = f.put('body.md', '# Page\n\nKernel reader fixture.\n');
    equal(f.cli(['shelf', 'new', shelf, '--title', 'Shelf fixture', '--summary', 'Local fixture.']).exit, 0, '1398: create Shelf Book');
    equal(f.cli(['desk', 'open', 'book', shelf, '--location', 'shelf', ...seat]).exit, 0, '1398: open Shelf Book');
    equal(f.cli(['book', 'add-page', shelf, 'page', '--content-path', content, ...seat]).exit, 0, '1398: write Shelf page');
    equal(f.gated(['shared', 'new-book', shared, '--title', 'Shared fixture', '--summary', 'Synthetic Basic Memory.']).exit, 0, '1398: create shared Book');
    equal(f.cli(['basic-memory', 'open', shared, ...seat]).exit, 0, '1398: open shared Book');
    equal(f.gated(['shared', 'add-page', shared, 'page', '--content-path', content]).exit, 0, '1398: write shared page');
    const read = (place: string, slug: string) => f.json(f.cli([
      'mcp', 'call', 'read_open_book_page', '--slug', slug, '--page', 'page', '--place', place, ...seat,
    ])).result;
    for (const [place, slug] of [['shelf', shelf], ['shared', shared]]) {
      const response = read(place!, slug!);
      check(!response?.isError && response?.content[0].text.includes('Kernel reader fixture.'), '1398: read the ' + place + ' page');
    }
    equal(f.cli(['desk', 'close', 'book', shared, '--location', 'shared', ...seat]).exit, 0, '1398: close shared Book');
    check(read('shared', shared)?.isError, '1398: the reader refuses a closed shared Book');
  } finally { await f.dispose(); }
}

async function section1255(): Promise<void> {
  const f = await fixture('1255');
  try {
    const parts = [
      ['TRAIN', 'TRAIN: reader-proof'],
      ['WHY NOW', 'WHY NOW:\n\nA reason.\n\n```text\nROWS: example inside a fence\n```'],
      ['OWNS PATHS', 'OWNS PATHS:\n\n- kernel/src/reader.ts'],
      ['STAY OUT OF', 'STAY OUT OF: other files'],
      ['ROWS', 'ROWS (wrapped detail'],
      ['CHARTER', 'CHARTER: one row'],
      ['OPEN', 'OPEN: ready ): proof'],
      ['CLOSE', 'CLOSE:\n\n**Stop.**'],
    ] as const;
    // ROWS borrows a closing line from OPEN for heading recognition, but its response ends before CHARTER.
    const content = '# Reader proof\n\n' + parts.map(([, text]) => text).join('\n\n') + '\n';
    const page = 'kickoffs/proof';
    f.put('ws/collection/projects/alpha/' + page + '.md', content);
    f.put('ws/collection/projects/alpha/notes/proof.md', content);
    f.put('ws/.claude/seats/first/.open-projects', 'projects/alpha\n');

    const requests = [
      { page },
      ...parts.map(([part]) => ({ page, part })),
      { page, part: 'UNKNOWN' },
      { page: 'notes/proof', part: 'ROWS' },
      { page, part: 'ROWS', section: 'Example' },
      { page, part: 'ROWS', hash_only: true },
      { page, part: 1 },
      { page, part: 'ROWS', slug: 'closed' },
    ];
    const input = requests.map((args, id) => JSON.stringify({
      jsonrpc: '2.0', id, method: 'tools/call',
      params: { name: 'read_open_project_page', arguments: { slug: 'alpha', ...args } },
    })).join('\n') + '\n';
    const served = runCli(['mcp', 'serve', '--workspace', f.workspace, '--seat', 'first'], {
      cwd: f.root,
      env: { LIBRARY_WORKSPACE: '', LIBRARY_WORKSPACES: path.join(f.root, 'registry'),
        LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '', CLAUDE_CONFIG_DIR: path.join(f.root, 'claude-config'),
        AI_LIBRARY_MCP_URL: '', AI_LIBRARY_PROJECT_ID: '', LIBRARY_SHARED_COLLECTION_ROOT: '' },
      input,
    });
    equal(served.exit, 0, '1255: validated-reader server starts');
    const responses = served.stdout.trim().split('\n').map(line => JSON.parse(line).result);
    equal(responses.length, requests.length, '1255: each request has a response');
    equal(responses[0]?.content?.[0]?.text, content, '1255: whole-page read is unchanged');
    const hash = responses[0]?.content?.[1]?.text;
    check(/^sha256: [a-f0-9]{64}$/.test(hash), '1255: whole-page read has a separate hash item');
    for (const [index, [label, expected]] of parts.entries()) {
      same(responses[index + 1]?.content, [
        { type: 'text', text: expected + '\n' },
        { type: 'text', text: 'page ' + hash },
      ], '1255: exact bounded part and whole-page hash for ' + label);
    }
    const refusalReasons = ['was not found', 'under kickoffs/', 'cannot be combined',
      'cannot be combined', 'exact label', "Project 'closed' is closed"];
    for (const [index, reason] of refusalReasons.entries()) {
      const response = responses[1 + parts.length + index];
      check(response?.isError === true && response?.content?.length === 1 && response.content[0]?.text.includes(reason),
        '1255: request returns only its refusal for ' + reason);
    }

    const body = '# Export proof\n\n````patch\nkeep this\n```\n\n````\n\nOutside.\n';
    const letter = '---\nfrom_seat: first\nfor_seat: first\nfrom_source: binding\n---\n\n' + body;
    f.put('ws/collection/projects/alpha/notes/export.md', body);
    f.put('ws/shelf/letters/wiki/notes/export.md', letter);
    f.put('ws/.claude/seats/first/.open-books', 'shelf/letters\n');
    const context = readerContext(f.workspace, path.join(f.workspace, '.claude'), 'first');
    const letterDisplay = f.json(f.cli(['mcp', 'call', 'read_open_book_page', '--slug', 'letters', '--page', 'notes/export', '--seat', 'first']));
    check(letterDisplay['result']?.content?.[0]?.text.startsWith('A letter from seat'), '1255: ordinary letter reads have a display preface');
    const sources = [
      { source: { kind: 'hub', slug: 'alpha', page: 'notes/export' } as const, content: body, desk: 'projects' },
      { source: { kind: 'letter', page: 'notes/export' } as const, content: letter, desk: 'books' },
    ];
    for (const { source, content, desk } of sources) {
      const whole = await readExportPage(context, source);
      same(whole, { text: content, sha256: createHash('sha256').update(content).digest('hex') }, '1255: raw ' + source.kind + ' page and hash');
      same(await readExportPage(context, source, 'patch'), { text: 'keep this\n```\n\n', sha256: whole.sha256 }, '1255: fenced ' + source.kind + ' part keeps the page hash');
      f.put(`ws/.claude/seats/first/.open-${desk}`, '');
      for (const part of [undefined, 'patch']) {
        try {
          await readExportPage(context, source, part);
          check(false, '1255: exporting a closed ' + source.kind + ' succeeded');
        } catch (error) {
          check(/closed|not open/i.test((error as Error).message), '1255: export refuses a closed ' + source.kind + ' at the Desk');
        }
      }
    }
  } finally { await f.dispose(); }
}

async function section1254(): Promise<void> {
  const cases = [
    { label: '1.0', flag: 'bm', split: false, deleteTool: false, toolCount: 12 },
    { label: '1.1', flag: '1.1', split: true, deleteTool: false, toolCount: 16 },
    { label: '1.1 with delete', flag: '1.1', split: true, deleteTool: true, toolCount: 17 },
  ];
  const expected = [
    { name: 'stand-in-collection', id: 'aaaaaaaa-1111-4aaa-8aaa-aaaaaaaaaaaa', path: '/stand-in-collection' },
    { name: 'main', id: 'bbbbbbbb-2222-4bbb-8bbb-bbbbbbbbbbbb', path: '/main' },
  ];
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-c230-'));
  const servers: Array<{ stop(): void }> = [];
  const start = async (folder: string, args: string[]) => {
    const storage = path.join(root, folder);
    fs.mkdirSync(storage);
    const server = await startFakeBasicMemory(storage, ['--call-log', ...args]);
    servers.push(server);
    const session = new McpSession(server.url, 'selftest-1254');
    await session.initialize();
    const calls = () => fs.readFileSync(path.join(storage, '.calls.log'), 'utf8').trim().split('\n')
      .map((line) => JSON.parse(line) as { method: string; tool?: string; args?: string[] });
    return { session, calls };
  };
  const refusal = async (run: () => Promise<unknown>): Promise<unknown> => {
    try { await run(); return null; } catch (error) { return error; }
  };
  try {
    for (const fixture of cases) {
      const list = fixture.split ? 'bm_project_list' : 'bm_project';
      const create = fixture.split ? 'bm_project_create' : 'bm_project';
      const remove = fixture.split ? 'bm_project_delete' : 'bm_project';
      // On 1.0 all tool calls share one counter. The first list is resent, then create, list, create, list, delete.
      const args = [
        '--surface', fixture.flag, '--drop-session-after', `${list}:1`,
        '--drop-session-after', `${create}:${fixture.split ? 2 : 5}`,
        ...(!fixture.split || fixture.deleteTool ? ['--drop-session-after', `${remove}:${fixture.split ? 1 : 7}`] : []),
        ...(fixture.deleteTool ? ['--offer-project-delete'] : []),
      ];
      const { session, calls } = await start(`surface-${fixture.toolCount}`, args);
      const label = `1254: ${fixture.label}`;
      equal(session.surface, 'bm', `${label} keeps the note tool surface`);
      equal(session.tools?.length, fixture.toolCount, `${label} advertises the expected tool count`);
      equal(session.tools?.includes('bm_project_delete'), fixture.deleteTool, `${label} advertises optional delete only when enabled`);
      equal(readProjectToolSurface(session.tools).version, fixture.split ? '1.1' : '1.0', `${label} identifies the project tools`);
      same(await listServerProjects(session), expected, `${label} reads the same project list after a session drop`);
      equal(calls().filter((call) => call.tool === list).length, 2, `${label} resends the dropped read once`);

      const sent = await createServerProject(session, 'added', '/new-project');
      equal(sent.dropped, false, `${label} receives the create receipt`);
      const receipt = structuredRecord(sent.response) as { external_id?: string; created?: boolean };
      check(receipt?.created === true && !!receipt.external_id, `${label} receives the new project identifier`);
      same((await listServerProjects(session)).at(-1), { name: 'added', id: receipt?.external_id, path: '/new-project' }, `${label} lists the project created through the helper`);
      same(calls().filter((call) => call.tool === create && call.args?.includes('name'))[0]?.args?.sort(),
        fixture.split ? ['name', 'output_format', 'path'] : ['command', 'name', 'output_format', 'path'],
        `${label} sends the correct create arguments`);

      // Exercise callTool, whose retry depends on the tool classification, independently of the send-once helper.
      const nameAndPath = { name: 'dropped', path: '/dropped', output_format: 'json' };
      const createBefore = calls().filter((call) => call.tool === create).length;
      const createError = await refusal(() => session.callTool(create, fixture.split ? nameAndPath : { ...nameAndPath, command: 'create' }));
      check(createError instanceof SessionDropped, `${label} recognizes create as a write on session drop`);
      equal(calls().filter((call) => call.tool === create).length - createBefore, 1, `${label} sends the dropped create once`);
      check((await listServerProjects(session)).some((project) => project.name === 'dropped' && project.path === '/dropped'),
        `${label} reads back the landed create after the drop`);

      if (!fixture.split || fixture.deleteTool) {
        const deleteBefore = calls().filter((call) => call.tool === remove).length;
        const deleteError = await refusal(() => session.callTool(remove, fixture.split ? { name: 'added' } : { command: 'delete', name: 'added' }));
        check(deleteError instanceof SessionDropped, `${label} recognizes delete as a write on session drop`);
        equal(calls().filter((call) => call.tool === remove).length - deleteBefore, 1, `${label} sends the dropped delete once`);
        if (fixture.split) check(!(await listServerProjects(session)).some((project) => project.name === 'added'), `${label} reads back the landed delete`);
      }
    }
    const missing = await start('incomplete', ['--surface', '1.1', '--drop-tool', 'bm_project_create', '--offer-project-delete']);
    same(readProjectToolSurface(missing.session.tools), { version: 'unknown', missing: ['bm_project', 'bm_project_create'] },
      '1254: an incomplete tool list names exactly the missing alternatives');
    for (const run of [() => listServerProjects(missing.session), () => createServerProject(missing.session, 'blocked', '/blocked')]) {
      const error = await refusal(run);
      check(error instanceof Error && error.message.includes('It lacks bm_project, bm_project_create.'),
        '1254: the caller refuses with the missing project tools');
    }
    check(missing.calls().every((call) => call.method !== 'tools/call'), '1254: the incomplete surface sends no project call');

    for (const mode of ['error', 'empty']) {
      const legacy = await start(`legacy-${mode}`, ['--surface', 'legacy', '--tools-list', mode]);
      equal(legacy.session.tools, null, `1254: legacy tools/list ${mode} leaves the tool list unavailable`);
      same(await listServerProjects(legacy.session), expected, `1254: legacy project listing still works after tools/list ${mode}`);
    }
  } finally {
    for (const server of servers) server.stop();
    fs.rmSync(root, { recursive: true, force: true });
  }
}

async function section1272(): Promise<void> {
  const { findOpenBookLines, formatFullTextResult } = await import('../../src/fulltext.ts');
  const f = await fixture('1272');
  try {
    equal(f.cli(['shelf', 'new', 'first-book', '--title', 'First Book', '--summary', 'Long.']).exit, 0, '1272: large Shelf Book');
    const project = 'aaaaaaaa-1111-4aaa-8aaa-aaaaaaaaaaaa';
    await createNote(f.session, project, 'books/later-book/wiki/_book.md', '# Later Book\n');
    await createNote(f.session, project, 'books/later-book/wiki/answer.md', 'Only this page has the unique needle.\n');
    f.put('ws/.claude/seats/first/.open-books', 'shelf/first-book\nshared/later-book\n');
    const deskStateDirectory = path.join(f.workspace, '.claude/seats/first');
    for (let index = 0; index < 5; index += 1) f.put(`ws/shelf/first-book/wiki/page-${index}.md`, '# Unrelated page\n');
    f.put('ws/shelf/first-book/wiki/zz-answer.md', 'Found after the first share.\n');
    const underCap = await findOpenBookLines({
      workspace: f.workspace, query: 'Found after the first share', deskStateDirectory, limits: { maxFilesScanned: 10 },
    });
    same(underCap.results.map(hit => [hit.book, hit.page]), [['first-book', 'zz-answer']], '1272: the first Book can use the later Book’s unused share');
    equal(underCap.books_searched, 2, '1272: both Books are fully searched when they fit');
    check(!underCap.match_count_is_floor, '1272: a share does not make completed coverage partial');

    f.put('ws/.claude/seats/first/.open-books', 'shared/first-shared\nshared/later-book\n');
    for (const page of ['_book', 'a', 'b', 'c', 'zz-answer']) {
      await createNote(f.session, project, `books/first-shared/wiki/${page}.md`, page === 'zz-answer' ? 'Last shared page.\n' : '# Unrelated page\n');
    }
    const sharedUnderCap = await findOpenBookLines({
      workspace: f.workspace, query: 'Last shared page', deskStateDirectory, limits: { maxFilesScanned: 8 },
    });
    same(sharedUnderCap.results.map(hit => [hit.book, hit.page]), [['first-shared', 'zz-answer']], '1272: a shared Book also resumes within the cap');
    equal(sharedUnderCap.pages_scanned, 7, '1272: resuming a shared Book does not scan pages again');
    equal(sharedUnderCap.books_searched, 2, '1272: both shared Books are fully searched when they fit');

    f.put('ws/.claude/seats/first/.open-books', 'shelf/first-book\nshared/later-book\n');
    for (let index = 5; index < 5001; index += 1) {
      f.put(`ws/shelf/first-book/wiki/page-${index}.md`, '# Unrelated page\n');
    }
    const result = await findOpenBookLines({
      workspace: f.workspace, query: 'unique needle', deskStateDirectory, limits: { maxFilesScanned: 5000 },
    });
    same(result.results.map(hit => [hit.book, hit.page]), [['later-book', 'answer']], `1272: the later shared Book supplies the only hit: ${formatFullTextResult(result)}`);
    equal(result.pages_scanned, 5000, '1272: the first Book uses the remaining pages without exceeding the cap');
    same(result.books_partly_searched.map(row => row['book']), ['first-book'], '1272: the first Book is partial');
    equal(result.books_searched, 1, '1272: the later Book was fully searched');
    same(result.books_not_reached, [], '1272: both Books were reached');
    check(result.match_count_is_floor && formatFullTextResult(result).includes('5000-page scan budget'), '1272: answer explains incomplete coverage');
  } finally { await f.dispose(); }
}

/** Inject fetch failures into real CLI calls while letting successful requests reach the stand-in. */
function mcpFaults(f: Awaited<ReturnType<typeof fixture>>) {
  const log = f.put('mcp-requests.log', '');
  const preload = f.put('mcp-faults.mjs', `
import { appendFileSync } from 'node:fs';
const realFetch = globalThis.fetch;
const faults = JSON.parse(process.env.C260_MCP_FAULTS);
globalThis.fetch = async (target, options) => {
  const { method } = JSON.parse(options.body);
  appendFileSync(process.env.C260_MCP_LOG, method + '\\n');
  const code = faults[method]?.shift();
  if (code) throw new TypeError('fetch failed', { cause: { code } });
  return realFetch(target, options);
};
`);
  return (args: string[], faults: Record<string, string[]>) => {
    fs.writeFileSync(log, '');
    const result = f.cli(args, {
      NODE_OPTIONS: `--import=${pathToFileURL(preload).href}`,
      C260_MCP_FAULTS: JSON.stringify(faults),
      C260_MCP_LOG: log,
      LIBRARY_POSTBOX_UNREACHABLE: '',
    });
    return { result, requests: fs.readFileSync(log, 'utf8').trim().split('\n').filter(Boolean) };
  };
}

async function section1273(): Promise<void> {
  const f = await fixture('1273');
  try {
    const call = mcpFaults(f);
    for (const args of [['basic-memory', 'status'], ['postbox', 'check']]) {
      for (const code of ['EPERM', 'EACCES']) {
        const { result, requests } = call(args, { initialize: [code] });
        const output = result.stdout + result.stderr;
        check(output.includes(`connection was denied (${code})`) && output.includes('Sandbox network restrictions can cause this'),
          `1273: ${args.join(' ')} explains ${code}: ${output}`);
        same(requests, ['initialize'], `1273: ${args.join(' ')} attempts ${code} once`);
      }
    }
  } finally { await f.dispose(); }
}

async function section1274(): Promise<void> {
  const { createOutboxEntry, payloadDigest, readOutbox } = await import('../../src/postbox.ts');
  const f = await fixture('1274');
  try {
    const call = mcpFaults(f);
    const statePath = 'ws/internal/postbox/state.json';
    const state = JSON.parse(fs.readFileSync(path.join(f.root, statePath), 'utf8'));
    f.put(statePath, JSON.stringify({ ...state, project_name: 'stand-in-collection' }));
    const recipient = 'cccccccc-3333-4333-8333-cccccccccccc';
    const body = '# Fixture letter\n\nA delivery to the stand-in.\n';
    const cases: { id: string; faults: Record<string, string[]>; attempts: number; sent: boolean }[] = [
      { id: 'reset-once', faults: { initialize: ['ECONNRESET'] }, attempts: 2, sent: true },
      { id: 'reset-twice', faults: { initialize: ['ECONNRESET', 'ECONNRESET'] }, attempts: 2, sent: false },
      { id: 'other-failure', faults: { initialize: ['EHOSTUNREACH'] }, attempts: 1, sent: false },
      { id: 'notification-reset', faults: { 'notifications/initialized': ['ECONNRESET'] }, attempts: 1, sent: false },
    ];
    for (const { id, faults, attempts, sent } of cases) {
      const inbox = `postbox/inbox/${recipient}/${id}.md`;
      createOutboxEntry(f.workspace, {
        schema: 1, book: 'letters', delivery_id: id, created_utc: new Date().toISOString(), letter_page: `notes/${id}`,
        recipient_library_id: recipient, recipient_library_card: 'Test Office', for_seat: 'reader', for_seat_id: '1'.repeat(32),
        path: inbox, digest: payloadDigest(body), title: 'Fixture letter', body, metadata: {}, state: 'unsent', attempts: 0,
        sent_utc: null, sent_path: null, refusal: null, last_error: null,
      });
      f.put('server/.calls.log', '');
      const { result, requests } = call(['postbox', 'send', '--only', id, '--json'], faults);
      const writes = fs.readFileSync(path.join(f.storage, '.calls.log'), 'utf8').split('\n').filter(line => line.includes('"tool":"bm_write"'));
      equal(result.exit, 0, `1274: ${id} reports the outcome: ${result.stderr}`);
      equal(requests.filter(method => method === 'initialize').length, attempts, `1274: ${id} initialize attempts`);
      equal(requests.filter(method => method === 'notifications/initialized').length, sent || id === 'notification-reset' ? 1 : 0,
        `1274: ${id} does not retry the initialized notification`);
      equal(f.json(result).sent, sent ? 1 : 0, `1274: ${id} reports deliveries: ${result.stdout}`);
      equal(readOutbox(f.workspace).find(entry => entry.delivery_id === id)?.state, sent ? 'sent' : 'unsent', `1274: ${id} durable outbox state`);
      equal(writes.length, sent ? 1 : 0, `1274: ${id} sends at most one letter write`);
      equal(fs.existsSync(path.join(f.storage, inbox)), sent, `1274: ${id} inbox delivery`);
    }
  } finally { await f.dispose(); }
}

export async function runLane(h: Harness): Promise<void> {
  ({ selected, prerequisite, check, equal, same, failures, runCli, runCliAsync, HERE, PROGRAM_ROOT, KERNEL_COMMAND, isCompiled } = h);

if (selected(1200) && prerequisite(1200, () => !isCompiled(), 'requires source stand-in')) await section1200();
if (selected(1201) && prerequisite(1201, () => !isCompiled(), 'requires source stand-in')) await section1201();
if (selected(1202) && prerequisite(1202, () => !isCompiled(), 'requires source stand-in')) await section1202();
if (selected(1203) && prerequisite(1203, () => !isCompiled(), 'requires source stand-in')) await section1203();
if (selected(1204) && prerequisite(1204, () => !isCompiled(), 'requires source stand-in')) await section1204();
if (selected(1205) && prerequisite(1205, () => !isCompiled(), 'requires source stand-in')) await section1205();
if (selected(1206) && prerequisite(1206, () => !isCompiled(), 'requires source stand-in')) await section1206();
if (selected(1207) && prerequisite(1207, () => !isCompiled(), 'requires source stand-in')) await section1207();
if (selected(1208) && prerequisite(1208, () => !isCompiled(), 'requires source stand-in')) await section1208();
if (selected(1209) && prerequisite(1209, () => !isCompiled(), 'requires source stand-in')) await section1209();

if (selected(1210) && prerequisite(1210, () => !isCompiled(), 'requires source stand-in')) await section1210();

if (selected(1211) && prerequisite(1211, () => !isCompiled(), 'requires source stand-in')) await section1211();

if (selected(1212) && prerequisite(1212, () => !isCompiled(), 'requires source stand-in')) await section1212();

if (selected(1213) && prerequisite(1213, () => !isCompiled(), 'requires source stand-in')) await section1213();

if (selected(1214) && prerequisite(1214, () => !isCompiled(), 'requires source stand-in')) await section1214();

if (selected(1216) && prerequisite(1216, () => !isCompiled(), 'requires source stand-in')) await section1216();

if (selected(1217) && prerequisite(1217, () => !isCompiled(), 'requires source stand-in')) await section1217();

if (selected(1218) && prerequisite(1218, () => !isCompiled(), 'requires source stand-in')) await section1218();

if (selected(1219) && prerequisite(1219, () => !isCompiled(), 'requires source stand-in')) await section1219();

if (selected(1220) && prerequisite(1220, () => !isCompiled(), 'requires source stand-in')) await section1220();

if (selected(1221) && prerequisite(1221, () => !isCompiled(), 'requires source stand-in')) await section1221();

if (selected(1222) && prerequisite(1222, () => !isCompiled(), 'requires source stand-in')) await section1222();

if (selected(1223) && prerequisite(1223, () => !isCompiled(), 'requires source stand-in')) await section1223();

if (selected(1224) && prerequisite(1224, () => !isCompiled(), 'requires source stand-in')) await section1224();

if (selected(1225) && prerequisite(1225, () => !isCompiled(), 'requires source stand-in')) await section1225();

if (selected(1226) && prerequisite(1226, () => !isCompiled(), 'requires source stand-in')) await section1226();

if (selected(1227) && prerequisite(1227, () => !isCompiled(), 'requires source stand-in')) await section1227();

if (selected(1229) && prerequisite(1229, () => !isCompiled(), 'requires source stand-in')) await section1229();

if (selected(1230) && prerequisite(1230, () => !isCompiled(), 'requires source stand-in')) await section1230();

if (selected(1231) && prerequisite(1231, () => !isCompiled(), 'requires source stand-in')) await section1231();

if (selected(1232) && prerequisite(1232, () => process.platform === 'win32' && !isCompiled(), 'requires Windows (the printed commands are the Windows form) and the source stand-in')) await section1232();

if (selected(1233) && prerequisite(1233, () => !isCompiled(), 'requires source stand-in')) await section1233();

if (selected(1234) && prerequisite(1234, () => !isCompiled(), 'requires source stand-in')) await section1234();

if (selected(1235) && prerequisite(1235, () => !isCompiled(), 'requires source stand-in')) await section1235();

if (selected(1236) && prerequisite(1236, () => !isCompiled(), 'requires source stand-in')) await section1236();

if (selected(1237) && prerequisite(1237, () => !isCompiled(), 'requires source stand-in')) await section1237();

if (selected(1238) && prerequisite(1238, () => !isCompiled(), 'requires source stand-in')) await section1238();

if (selected(1239) && prerequisite(1239, () => !isCompiled(), 'requires source stand-in')) await section1239();

if (selected(1240) && prerequisite(1240, () => !isCompiled(), 'requires source stand-in')) await section1240();

if (selected(1241) && prerequisite(1241, () => !isCompiled(), 'requires source stand-in')) await section1241();

if (selected(1243) && prerequisite(1243, () => !isCompiled(), 'requires source stand-in')) await section1243();

if (selected(1244) && prerequisite(1244, () => !isCompiled(), 'requires source stand-in')) await section1244();
if (selected(1245)) await section1245();
if (selected(1246)) await section1246();
if (selected(1247)) await section1247();
if (selected(1248) && prerequisite(1248, () => !isCompiled(), 'requires source stand-in')) await section1248();
if (selected(1249) && prerequisite(1249, () => !isCompiled(), 'requires source stand-in')) await section1249();
if (selected(1250) && prerequisite(1250, () => !isCompiled(), 'requires source stand-in')) await section1250();
if (selected(1251) && prerequisite(1251, () => !isCompiled(), 'requires source stand-in')) await section1251();
if (selected(1252) && prerequisite(1252, () => !isCompiled(), 'requires source stand-in')) await section1252();
if (selected(1253)) await section1253();
if (selected(1254) && prerequisite(1254, () => !isCompiled(), 'requires source stand-in')) await section1254();
if (selected(1255)) await section1255();
if (selected(1256) && prerequisite(1256, () => !isCompiled(), 'requires source stand-in')) await section1256();
if (selected(1257) && prerequisite(1257, () => !isCompiled(), 'requires source stand-in')) await section1257();
if (selected(1258) && prerequisite(1258, () => !isCompiled(), 'requires source stand-in')) await section1258();
if (selected(1259) && prerequisite(1259, () => !isCompiled(), 'requires source stand-in')) await section1259();
if (selected(1270) && prerequisite(1270, () => !isCompiled(), 'requires source stand-in')) await section1270();
if (selected(1271) && prerequisite(1271, () => !isCompiled(), 'requires source stand-in')) await section1271();
if (selected(1272) && prerequisite(1272, () => !isCompiled(), 'requires source stand-in')) await section1272();
if (selected(1273) && prerequisite(1273, () => !isCompiled(), 'requires source stand-in')) await section1273();
if (selected(1274) && prerequisite(1274, () => !isCompiled(), 'requires source stand-in')) await section1274();
if (selected(1397) && prerequisite(1397, () => !isCompiled(), 'requires source stand-in')) await section1397();
if (selected(1398) && prerequisite(1398, () => !isCompiled(), 'requires source stand-in')) await section1398();
if (selected(1399) && prerequisite(1399, () => !isCompiled(), 'requires source stand-in')) await section1399();

}
