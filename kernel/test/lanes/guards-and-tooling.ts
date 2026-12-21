/**
 * THE GUARDS-AND-TOOLING LANE'S SELF-TEST SECTIONS (PLAN-lane-test-files.md; kickoffs/s210 row 1). This lane's new sections go here,
 * numbered in its range in docs/areas.json `section_ranges` (1800 to 1999), and claim their kernel/src files in
 * `guards-and-tooling.covers.json` beside this file. kernel/test/selftest.ts awaits `runLane` after its last own section, so all of
 * its initialization has run; the names below are its helpers (./harness.ts says what each is).
 *
 * THE FORMAT IS THE PARSERS' OWN, AT COLUMN ZERO (tools/section-select.mts `sectionRanges`, kernel/test/run-parallel.ts
 * `sectionNumbers` and `knownDeclaredSkips`, tools/ci-manifest.mts): each section is a top-level `async function
 * sectionN(): Promise<void> {` whose closing `}` is at column zero, and `runLane` holds one dispatch line per section at
 * column zero, `if (selected(N)) await sectionN();` or `if (selected(N) && prerequisite(N, () => <condition>, '<reason>'))
 * await sectionN();` on one line, in number order. No formatter runs on this file.
 */
import type { Harness } from './harness.ts';

let selected: Harness['selected'], prerequisite: Harness['prerequisite'], check: Harness['check'], equal: Harness['equal'], same: Harness['same'];
let failures: Harness['failures'], runCli: Harness['runCli'], runCliAsync: Harness['runCliAsync'];
let HERE: Harness['HERE'], PROGRAM_ROOT: Harness['PROGRAM_ROOT'], KERNEL_COMMAND: Harness['KERNEL_COMMAND'], isCompiled: Harness['isCompiled'];

export async function runLane(h: Harness): Promise<void> {
  ({ selected, prerequisite, check, equal, same, failures, runCli, runCliAsync, HERE, PROGRAM_ROOT, KERNEL_COMMAND, isCompiled } = h);
if (selected(1800) && prerequisite(1800, () => !isCompiled(), 'requires the source suite and Node module hooks')) await section1800();
if (selected(1801) && prerequisite(1801, () => !isCompiled(), 'requires source lane files and real Git')) await section1801();
if (selected(1802) && prerequisite(1802, () => !isCompiled(), 'requires source tools/gate.ts and real Git')) await section1802();
if (selected(1803) && prerequisite(1803, () => !isCompiled(), 'requires source tools/ci-manifest.mts and run-parallel.ts')) await section1803();
if (selected(1804) && prerequisite(1804, () => !isCompiled(), 'requires the source tools and lane files')) await section1804();
if (selected(1805) && prerequisite(1805, () => !isCompiled(), 'requires the source claim files')) await section1805();
if (selected(1806) && prerequisite(1806, () => !isCompiled(), 'requires source tools/kickoff-check.mts and docs/areas.json')) await section1806();
if (selected(1807) && prerequisite(1807, () => !isCompiled(), 'requires source runner and removal injection')) await section1807();
if (selected(1808) && prerequisite(1808, () => !isCompiled(), 'requires source runner with inherited TMPDIR')) await section1808();
if (selected(1809) && prerequisite(1809, () => !isCompiled(), 'requires source runner verdict')) await section1809();
if (selected(1813) && prerequisite(1813, () => !isCompiled(), 'requires source gate waiter liveness')) await section1813();
if (selected(1814) && prerequisite(1814, () => !isCompiled(), 'requires source gate status')) await section1814();
if (selected(1815) && prerequisite(1815, () => !isCompiled(), 'requires source waiter decision')) await section1815();
if (selected(1816) && prerequisite(1816, () => !isCompiled(), 'requires source tooling fixture')) await section1816();
if (selected(1817) && prerequisite(1817, () => !isCompiled(), 'requires source tooling fixture')) await section1817();
if (selected(1818) && prerequisite(1818, () => !isCompiled(), 'requires source tooling fixture')) await section1818();
if (selected(1819) && prerequisite(1819, () => !isCompiled(), 'requires source waiter reads')) await section1819();
if (selected(1820) && prerequisite(1820, () => !isCompiled(), 'requires source section readers')) await section1820();
if (selected(1821) && prerequisite(1821, () => !isCompiled(), 'requires source section readers')) await section1821();
if (selected(1822) && prerequisite(1822, () => !isCompiled(), 'requires source section readers')) await section1822();
if (selected(1823) && prerequisite(1823, () => !isCompiled(), 'requires source section readers')) await section1823();
if (selected(1824) && prerequisite(1824, () => !isCompiled(), 'requires source owns tool')) await section1824();
if (selected(1825) && prerequisite(1825, () => !isCompiled(), 'requires source self-test runner')) await section1825();
if (selected(1826) && prerequisite(1826, () => !isCompiled(), 'requires source deployment scan')) await section1826();
if (selected(1827) && prerequisite(1827, () => !isCompiled(), 'requires source section readers')) await section1827();
if (selected(1829) && prerequisite(1829, () => !isCompiled(), 'requires source section readers')) await section1829();
if (selected(1830) && prerequisite(1830, () => !isCompiled(), 'requires source section selection')) await section1830();
if (selected(1831) && prerequisite(1831, () => !isCompiled(), 'requires source ownership fixture')) await section1831();
if (selected(1832) && prerequisite(1832, () => !isCompiled(), 'requires source hook scanner')) await section1832();
if (selected(1833) && prerequisite(1833, () => !isCompiled(), 'requires source TypeScript loader')) await section1833();
if (selected(1834) && prerequisite(1834, () => !isCompiled(), 'requires source syntax counting')) await section1834();
if (selected(1835) && prerequisite(1835, () => !isCompiled(), 'requires source dispatch and ownership nits')) await section1835();
if (selected(1836) && prerequisite(1836, () => !isCompiled(), 'requires real git append')) await section1836();
if (selected(1837) && prerequisite(1837, () => !isCompiled(), 'requires conservative section selection')) await section1837();
if (selected(1838) && prerequisite(1838, () => !isCompiled(), 'requires configurable lane readers')) await section1838();
if (selected(1839)) await section1839();
if (selected(1840)) await section1840();
if (selected(1841)) await section1841();
if (selected(1842)) await section1842();
if (selected(1843)) await section1843();
if (selected(1844)) await section1844();
if (selected(1846) && prerequisite(1846, () => !isCompiled(), 'requires source tools')) await section1846();
if (selected(1847) && prerequisite(1847, () => !isCompiled(), 'requires source tools')) await section1847();
if (selected(1848) && prerequisite(1848, () => !isCompiled(), 'requires source tools')) await section1848();
if (selected(1849) && prerequisite(1849, () => !isCompiled(), 'requires source tools')) await section1849();
if (selected(1850) && prerequisite(1850, () => !isCompiled(), 'requires source tools')) await section1850();
if (selected(1851) && prerequisite(1851, () => !isCompiled(), 'requires source landing tool')) await section1851();
if (selected(1852) && prerequisite(1852, () => !isCompiled(), 'requires source tools')) await section1852();
if (selected(1853) && prerequisite(1853, () => !isCompiled(), 'requires source tools')) await section1853();
if (selected(1854) && prerequisite(1854, () => !isCompiled(), 'requires source tools')) await section1854();
if (selected(1855)) await section1855();
if (selected(1856) && prerequisite(1856, () => !isCompiled(), 'requires source tools')) await section1856();
if (selected(1857) && prerequisite(1857, () => !isCompiled(), 'requires source docs gate')) await section1857();
if (selected(1858) && prerequisite(1858, () => !isCompiled() && process.platform !== 'win32', 'requires the source WSL tool and Bash')) await section1858();
if (selected(1859)) await section1859();
if (selected(1860)) await section1860();
if (selected(1861) && prerequisite(1861, () => !isCompiled(), 'requires source tools')) await section1861();
if (selected(1862) && prerequisite(1862, () => !isCompiled(), 'requires source tools')) await section1862();
if (selected(1863) && prerequisite(1863, () => !isCompiled(), 'requires source tools')) await section1863();
if (selected(1864) && prerequisite(1864, () => !isCompiled(), 'requires source tools')) await section1864();
if (selected(1865) && prerequisite(1865, () => !isCompiled(), 'requires source tools')) await section1865();
if (selected(1866) && prerequisite(1866, () => !isCompiled(), 'requires source tools')) await section1866();
if (selected(1867) && prerequisite(1867, () => !isCompiled(), 'requires source tools')) await section1867();
if (selected(1868) && prerequisite(1868, () => !isCompiled(), 'requires source tools')) await section1868();
if (selected(1869) && prerequisite(1869, () => !isCompiled(), 'requires source tools')) await section1869();
if (selected(1871) && prerequisite(1871, () => !isCompiled(), 'requires source tools')) await section1871();
if (selected(1872) && prerequisite(1872, () => !isCompiled(), 'requires source tools')) await section1872();
if (selected(1873) && prerequisite(1873, () => !isCompiled(), 'requires source tools')) await section1873();
if (selected(1874) && prerequisite(1874, () => !isCompiled(), 'requires source landing tool')) await section1874();
if (selected(1875) && prerequisite(1875, () => process.platform !== 'win32' && !isCompiled(), 'requires a POSIX shell and source tools')) await section1875();
if (selected(1876) && prerequisite(1876, () => !isCompiled(), 'requires source tools')) await section1876();
if (selected(1883)) await section1883();
if (selected(1884) && prerequisite(1884, () => !isCompiled(), 'requires source tools')) await section1884();
if (selected(1885) && prerequisite(1885, () => !isCompiled(), 'requires source tools')) await section1885();
if (selected(1886) && prerequisite(1886, () => !isCompiled(), 'requires source tools')) await section1886();
if (selected(1892)) await section1892();
if (selected(1893) && prerequisite(1893, () => process.platform === 'linux' && !isCompiled(), 'requires Linux and the source reaper')) await section1893();
if (selected(1895) && prerequisite(1895, () => !isCompiled(), 'requires the source worker environment')) await section1895();
if (selected(1990) && prerequisite(1990, () => !isCompiled(), 'requires the source worker environment')) await section1990();
if (selected(1896) && prerequisite(1896, () => process.platform === 'linux' && !isCompiled(), 'requires Linux and source landing tools')) await section1896();
if (selected(1898) && prerequisite(1898, () => !isCompiled(), 'requires the source section selector')) await section1898();
if (selected(1899) && prerequisite(1899, () => !isCompiled(), 'requires the source section selector')) await section1899();
if (selected(1900) && prerequisite(1900, () => !isCompiled(), 'requires source tools')) await section1900();
if (selected(1901) && prerequisite(1901, () => !isCompiled(), 'requires source release tools and real Git')) await section1979(1901);
if (selected(1902) && prerequisite(1902, () => !isCompiled(), 'requires source release tools and real Git')) await section1979(1902);
if (selected(1903) && prerequisite(1903, () => !isCompiled(), 'requires the source runner')) await section1903();
if (selected(1904) && prerequisite(1904, () => !isCompiled(), 'requires the source runner and coverage map tool')) await section1904();
if (selected(1905) && prerequisite(1905, () => !isCompiled(), 'requires the source workflow and runner')) await section1905();
if (selected(1906) && prerequisite(1906, () => !isCompiled(), 'requires the source selection replay and real Git')) await section1906();
if (selected(1950)) await section1950();
if (selected(1951)) await section1951();
if (selected(1952) && prerequisite(1952, () => !isCompiled(), 'requires source inventory checker and real Git')) await section1952();
if (selected(1953) && prerequisite(1953, () => !isCompiled(), 'requires source inventory command and real Git')) await section1953();
if (selected(1954)) await section1954();
if (selected(1960) && prerequisite(1960, () => !isCompiled(), 'requires source tools/gate-checks.ts')) await section1960();
if (selected(1961) && prerequisite(1961, () => !isCompiled(), 'requires source tools/gate.ts and tools/gate-checks.ts')) await section1961();
if (selected(1962) && prerequisite(1962, () => !isCompiled(), 'requires source tools/gate-checks.ts')) await section1962();
if (selected(1963) && prerequisite(1963, () => !isCompiled(), 'requires source tools/gate-checks.ts and docs/seats.md')) await section1963();
if (selected(1964) && prerequisite(1964, () => !isCompiled(), 'requires source tools/gate-checks.ts and the library-help Skill')) await section1964();
if (selected(1965) && prerequisite(1965, () => !isCompiled(), 'requires source tools/gate-checks.ts')) await section1965();
if (selected(1966) && prerequisite(1966, () => !isCompiled(), 'requires source tools/gate-checks.ts and the plugin folders')) await section1966();
if (selected(1967) && prerequisite(1967, () => !isCompiled(), 'requires source tools/gate-checks.ts and templates/')) await section1967();
if (selected(1968) && prerequisite(1968, () => !isCompiled(), 'requires source tools/gate.ts')) await section1968();
if (selected(1969) && prerequisite(1969, () => !isCompiled(), 'requires source tools/gate-checks.ts and the plugin folders')) await section1969();
if (selected(1970) && prerequisite(1970, () => !isCompiled(), 'requires source tools/gate-checks.ts')) await section1970();
if (selected(1971) && prerequisite(1971, () => !isCompiled(), 'requires source tools/gate-checks.ts')) await section1971();
if (selected(1980) && prerequisite(1980, () => !isCompiled(), 'requires source launch scanner')) await section1980();
if (selected(1986)) await section1986();
if (selected(1987)) await section1987();
if (selected(1988) && prerequisite(1988, () => !isCompiled(), 'requires source launch recorder')) await section1988();
if (selected(1989) && prerequisite(1989, () => !isCompiled(), 'requires source launch scanner')) await section1989();
if (selected(1991) && prerequisite(1991, () => !isCompiled(), 'requires a fresh Node source process')) await section1991();
if (selected(1972) && prerequisite(1972, () => !isCompiled(), 'requires source public tree rules and Git')) await section1972();
if (selected(1996) && prerequisite(1996, () => !isCompiled(), 'requires the tracked source tree')) await section1996();
if (selected(1997) && prerequisite(1997, () => !isCompiled(), 'requires source public tree rules and Git')) await section1997();
if (selected(1973) && prerequisite(1973, () => !isCompiled(), 'requires the source release builder and Git')) await section1973();
if (selected(1974) && prerequisite(1974, () => !isCompiled(), 'requires the source release ZIP comparator')) await section1974();
if (selected(1975) && prerequisite(1975, () => !isCompiled(), 'requires the source Linux release proof runner')) await section1975();
if (selected(1992)) await section1992();
if (selected(1993) && prerequisite(1993, () => !isCompiled(), 'requires the source Kickoff checker and real Git')) await section1993();
if (selected(1994) && prerequisite(1994, () => !isCompiled(), 'requires the source Kickoff checker and real Git')) await section1994();
if (selected(1995) && prerequisite(1995, () => !isCompiled(), 'requires the source Kickoff checker and real Git')) await section1995();
if (selected(1977) && prerequisite(1977, () => !isCompiled(), 'requires the source release preparation and Git')) await section1977();
if (selected(1978) && prerequisite(1978, () => !isCompiled(), 'requires the source release proof runners')) await section1978();
if (selected(1979) && prerequisite(1979, () => !isCompiled(), 'requires source release tools and real Git')) await section1979();
if (selected(1981) && prerequisite(1981, () => !isCompiled(), 'requires source release tools and real Git')) await section1981();
if (selected(1982) && prerequisite(1982, () => !isCompiled(), 'requires source release tools and real Git')) await section1982();
if (selected(1983) && prerequisite(1983, () => !isCompiled(), 'requires source release tools and real Git')) await section1983();
if (selected(1984) && prerequisite(1984, () => !isCompiled(), 'requires source release tools and real Git')) await section1984();
if (selected(1985) && prerequisite(1985, () => !isCompiled(), 'requires source release tools and real Git')) await section1985();
}

// --- 1800. A lane section runs inside the real suite: its failing check fails the suite, a lane-only selection counts its
// checks, and selftest.ts's initialization ran first (kickoffs/s210 row 4; PLAN-lane-test-files.md, Proofs). The real
// selftest.ts runs as a child with its guards-and-tooling lane resolved to a fixture lane file in the real format.
async function section1800(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const { pathToFileURL } = await import('node:url');
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1800-')));
  try {
    fs.writeFileSync(path.join(root, 'package.json'), '{"type":"module"}\n');
    const lane = path.join(root, 'guards-and-tooling.ts');
    fs.writeFileSync(lane, [
      "import type { Harness } from './harness.ts';",
      '',
      "let selected: Harness['selected'], check: Harness['check'], failures: Harness['failures'];",
      '',
      'export async function runLane(h: Harness): Promise<void> {',
      '  ({ selected, check, failures } = h);',
      'if (selected(1998)) await section1998();',
      'if (selected(1999)) await section1999();',
      '}',
      '',
      '// --- 1998. Three checks; the first two hold only once the suite has set its fixture Codex home.',
      'async function section1998(): Promise<void> {',
      "  const home = process.env['CODEX_HOME'] ?? '';",
      "  check(/kernel-codex-home-/.test(home), '1998: CODEX_HOME is the suite fixture home');",
      "  check((await import('node:fs')).existsSync(home), '1998: the fixture home exists');",
      "  check(Array.isArray(failures) && failures.length === 0, '1998: the suite failure list is shared and empty');",
      '}',
      '',
      '// --- 1999. One planted failure.',
      'async function section1999(): Promise<void> {',
      "  check(false, '1999: planted failure');",
      '}',
      '',
    ].join('\n'));
    const hook = path.join(root, 'redirect.mjs');
    fs.writeFileSync(hook, [
      "import { registerHooks } from 'node:module';",
      'registerHooks({ resolve(specifier, context, next) {',
      "  if (specifier === './lanes/guards-and-tooling.ts' && String(context.parentURL ?? '').endsWith('/kernel/test/selftest.ts')) return { url: " + JSON.stringify(pathToFileURL(lane).href) + ', shortCircuit: true };',
      '  return next(specifier, context);',
      '} });',
      '',
    ].join('\n'));
    const run = (sections: string) => spawnSync(process.execPath, ['--import', pathToFileURL(hook).href, path.join(HERE, 'selftest.ts')], {
      env: { ...process.env, LIBRARY_SELFTEST_SECTIONS: sections }, encoding: 'utf8', timeout: 300_000, windowsHide: true });
    const passing = run('1998');
    equal(passing.status, 0, `1800: a lane-only selection of a passing lane section exits 0: ${passing.stdout.slice(-300)} ${passing.stderr.slice(-300)}`);
    equal(passing.stdout.trim().split(/\r?\n/).at(-1), 'kernel self-test passed (3 checks).', '1800: the suite counts the lane section\'s three checks (initialization first, one failure list)');
    const failing = run('1999');
    equal(failing.status, 1, '1800: a failing check in a lane section fails the suite');
    check(failing.stderr.includes('kernel self-test FAILED (1 of 1): 1999: planted failure'), `1800: the suite names the lane section's failure: ${failing.stderr.slice(-300)}`);
    const both = run('1998,1999');
    check(both.status === 1 && both.stderr.includes('kernel self-test FAILED (1 of 4): 1999: planted failure'), `1800: both lane sections count in one verdict: ${both.stderr.slice(-300)}`);
  } catch (error) { failures.push(`section 1800 stopped early: ${(error as Error).message}`); }
  finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1801. Two branches from one base, each adding a section to a different lane's test file and claim file, merge with
// no conflict; the same two additions in one lane's files conflict, so the check can see one (kickoffs/s210 row 4).
async function section1801(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const { repositoryNeutralEnv } = await import('../../src/gitenv.ts');
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1801-')));
  try {
    const git = (...args: string[]) => spawnSync('git', ['-C', root, '-c', 'user.name=fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'core.autocrlf=false', ...args],
      { encoding: 'utf8', windowsHide: true, env: repositoryNeutralEnv(), timeout: 60_000 });
    const lanes = path.join(root, 'kernel', 'test', 'lanes');
    fs.mkdirSync(lanes, { recursive: true });
    const real = (name: string) => fs.readFileSync(path.join(HERE, 'lanes', name), 'utf8').replace(/\r\n/g, '\n');
    for (const lane of ['seats-and-screens', 'books-and-memory']) for (const name of [`${lane}.ts`, `${lane}.covers.json`]) fs.writeFileSync(path.join(lanes, name), real(name));
    // A new section as a unit adds one: its dispatch line last in runLane, its function at the end, its claim key.
    const add = (lane: string, n: number) => {
      const file = path.join(lanes, `${lane}.ts`);
      const lines = fs.readFileSync(file, 'utf8').split('\n');
      const close = lines.findIndex((line, i) => line === '}' && lines.slice(0, i).some(l => l.startsWith('export async function runLane(')));
      lines.splice(close, 0, `if (selected(${n})) await section${n}();`);
      fs.writeFileSync(file, lines.join('\n') + `\n// --- ${n}. A fixture section.\nasync function section${n}(): Promise<void> {\n  check(true, '${n}');\n}\n`);
      const covers = path.join(lanes, `${lane}.covers.json`);
      const map = JSON.parse(fs.readFileSync(covers, 'utf8')) as { sections: Record<string, string[]> };
      map.sections[String(n)] = [];
      fs.writeFileSync(covers, JSON.stringify(map, null, 2) + '\n');
      equal(git('add', '-A').status, 0, `1801: staged section ${n}`);
      equal(git('commit', '-q', '-m', `add ${n}`).status, 0, `1801: committed section ${n}`);
    };
    equal(git('init', '-q', '-b', 'base').status, 0, '1801: git init');
    git('add', '-A'); equal(git('commit', '-q', '-m', 'base').status, 0, '1801: base committed');
    git('switch', '-q', '-c', 'a', 'base'); add('seats-and-screens', 1000);
    git('switch', '-q', '-c', 'b', 'base'); add('books-and-memory', 1200);
    git('switch', '-q', '-c', 'c', 'base'); add('seats-and-screens', 1001);
    const clean = git('merge-tree', '--write-tree', 'a', 'b');
    equal(clean.status, 0, `1801: two lanes' additions merge with no conflict: ${clean.stdout}${clean.stderr}`);
    const tree = clean.stdout.trim().split(/\r?\n/)[0] ?? '';
    check(/^[0-9a-f]{40,64}$/.test(tree) && !/CONFLICT/.test(clean.stdout), `1801: merge-tree wrote one tree and named no conflict: ${clean.stdout}`);
    const merged = (file: string) => git('show', `${tree}:kernel/test/lanes/${file}`).stdout;
    check(merged('seats-and-screens.ts').includes('async function section1000(') && merged('books-and-memory.ts').includes('async function section1200('), '1801: the merged tree holds both sections');
    check(/"1000"/.test(merged('seats-and-screens.covers.json')) && /"1200"/.test(merged('books-and-memory.covers.json')), '1801: the merged tree holds both claims');
    const same = git('merge-tree', '--write-tree', 'a', 'c');
    check(same.status === 1 && same.stdout.includes('CONFLICT (content)') && same.stdout.includes('kernel/test/lanes/seats-and-screens.ts'), `1801: negative control: two additions in one lane's file conflict: ${same.stdout}${same.stderr}`);
  } catch (error) { failures.push(`section 1801 stopped early: ${(error as Error).message}`); }
  finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1802. The commit check selects a lane file's changed section and no other, runs every section for a hunk outside every
// section there, and a tool named by a legacy section and a lane section selects both (kickoffs/s210 row 4). Real git, the
// real gate.ts selection and the staged hook selection.
async function section1802(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const { pathToFileURL } = await import('node:url');
  const { repositoryNeutralEnv } = await import('../../src/gitenv.ts');
  const gate = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools', 'gate.ts')).href) as { selection: (root: string, commit: string | null) => { selection: { all: boolean; sections: number[]; reasons: string[] } } };
  const select = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools', 'section-select.mts')).href) as typeof import('../../../tools/section-select.mts');
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1802-')));
  try {
    const run = (...args: string[]) => {
      const ran = spawnSync('git', ['-C', root, '-c', 'user.name=fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'core.autocrlf=false', ...args], { encoding: 'utf8', windowsHide: true, env: repositoryNeutralEnv(), timeout: 60_000 });
      if (ran.status !== 0) throw new Error(`git ${args.join(' ')}: ${ran.stderr}`);
      return ran.stdout;
    };
    const write = (file: string, text: string) => { fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true }); fs.writeFileSync(path.join(root, file), text); };
    const laneFile = 'kernel/test/lanes/guards-and-tooling.ts', laneCovers = 'kernel/test/lanes/guards-and-tooling.covers.json';
    const lane = [
      "let selected: (n: number) => boolean, check: (ok: boolean, label: string) => void;",
      '',
      'export async function runLane(h: { selected: typeof selected; check: typeof check }): Promise<void> {',
      '  ({ selected, check } = h);',
      'if (selected(1810)) await section1810();',
      'if (selected(1811)) await section1811();',
      '}',
      '',
      '// --- 1810. Names the fixture tool.',
      'async function section1810(): Promise<void> {',
      "  check(true, 'runs tools/fixture-1802.mts');",
      '}',
      '',
      '// --- 1811. Plain.',
      'async function section1811(): Promise<void> {',
      "  check(true, 'one');",
      '  check(true, \'two\');',
      '}',
      '',
    ];
    write('kernel/test/selftest.ts', "// fixture\nif (selected(7)) {\n  check(true, 'runs tools/fixture-1802.mts');\n}\nif (selected(8)) {\n  check(true, 'eight');\n}\n");
    write('kernel/test/section-covers.json', JSON.stringify({ schema: 1, sections: { '7': [], '8': [] } }, null, 2) + '\n');
    write(laneFile, lane.join('\n'));
    write(laneCovers, JSON.stringify({ schema: 1, sections: { '1810': [], '1811': [] } }, null, 2) + '\n');
    write('tools/fixture-1802.mts', 'export {};\n');
    // A lane with no section yet, as four lanes are when they get their first (row 4's own commit selected every section).
    const seatsFile = 'kernel/test/lanes/seats-and-screens.ts', seatsCovers = 'kernel/test/lanes/seats-and-screens.covers.json';
    const emptyLane = 'export async function runLane(h) {\n}\n';
    write(seatsFile, emptyLane);
    write(seatsCovers, JSON.stringify({ schema: 1, sections: {} }, null, 2) + '\n');
    run('init', '-q'); run('add', '-A'); run('commit', '-q', '-m', 'base');
    const staged = (change: () => void) => { change(); run('add', '-A'); const chosen = gate.selection(root, null).selection; run('reset', '-q', '--hard', 'HEAD'); return chosen; };
    const edit = (index: number, text: string) => () => { const next = [...lane]; next[index] = text; write(laneFile, next.join('\n')); };
    let chosen = staged(edit(16, "  check(true, 'two, changed');"));
    check(!chosen.all && chosen.sections.join(',') === '1811', `1802: a line inside a lane section selects that section and no other: ${JSON.stringify(chosen)}`);
    chosen = staged(edit(0, "let selected: (n: number) => boolean, check: (ok: boolean, label: string) => void; // changed"));
    check(chosen.all && chosen.reasons.some(r => r.includes(`${laneFile} line 1 is outside every section`)), `1802: a lane-file line outside every section runs every section, named: ${JSON.stringify(chosen.reasons)}`);
    chosen = staged(() => write('tools/fixture-1802.mts', 'export const changed = 1;\n'));
    check(!chosen.all && chosen.sections.includes(7) && chosen.sections.includes(1810) && !chosen.sections.includes(8) && !chosen.sections.includes(1811),
      `1802: a tool named by a legacy section and a lane section selects both, and only them: ${JSON.stringify(chosen)}`);
    chosen = staged(() => {
      const next = [...lane]; next.splice(6, 0, 'if (selected(1812)) await section1812();');
      write(laneFile, next.join('\n') + "// --- 1812. New.\nasync function section1812(): Promise<void> {\n  check(true, 'new');\n}\n");
      write(laneCovers, JSON.stringify({ schema: 1, sections: { '1810': [], '1811': [], '1812': [] } }, null, 2) + '\n');
    });
    check(!chosen.all && chosen.sections.join(',') === '1812', `1802: a new lane section with its claim selects only itself: ${JSON.stringify(chosen)}`);
    chosen = staged(() => {
      const lines = emptyLane.split('\n');
      const close = lines.findIndex((line, i) => line === '}' && lines.slice(0, i).some(l => l.startsWith('export async function runLane(')));
      lines.splice(close, 0, 'if (selected(1000)) await section1000();');
      write(seatsFile, lines.join('\n') + "\n// --- 1000. The lane's first.\nasync function section1000(): Promise<void> {\n  check(true, 'first');\n}\n");
      write(seatsCovers, JSON.stringify({ schema: 1, sections: { '1000': [] } }, null, 2) + '\n');
    });
    check(!chosen.all && chosen.sections.join(',') === '1000', `1802: a lane's first section selects only itself, though git counts runLane's closing brace as added: ${JSON.stringify(chosen)}`);
    // The staged hook selection reads the same lane file from the index (it adds the type check's 155).
    edit(16, "  check(true, 'two, staged');")(); run('add', '-A');
    const hooked = select.stagedSelection((args: string[]) => run(...args));
    run('reset', '-q', '--hard', 'HEAD');
    check(!hooked.all && hooked.sections.join(',') === '155,1811', `1802: the hook's index selection maps the lane hunk the same way: ${JSON.stringify(hooked)}`);
  } catch (error) { failures.push(`section 1802 stopped early: ${(error as Error).message}`); }
  finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1803. The CI plan lists lane sections with their platform guards, run-parallel.ts runs one by number, and the
// runner's inventory of this checkout holds this lane's sections (kickoffs/s210 row 4).
async function section1803(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const { pathToFileURL } = await import('node:url');
  const select = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools', 'section-select.mts')).href) as typeof import('../../../tools/section-select.mts');
  const runner = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'kernel', 'test', 'run-parallel.ts')).href) as typeof import('../run-parallel.ts');
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1803-')));
  try {
    fs.writeFileSync(path.join(root, 'package.json'), '{"type":"module"}\n');
    const suite = path.join(root, 'selftest.ts');
    fs.writeFileSync(suite, [
      "const want = (process.env['LIBRARY_SELFTEST_SECTIONS'] ?? '').split(',').filter(Boolean).map(Number);",
      'const selected = (n: number) => want.length === 0 || want.includes(n);',
      "const prerequisite = (n: number, condition: () => unknown, reason: string) => { if (!selected(n)) return false; if (condition()) return true; console.log(`SKIP section ${n}: ${reason}`); return false; };",
      'let checks = 0; const failures: string[] = [];',
      'const check = (ok: boolean, label: string) => { checks += 1; if (!ok) failures.push(label); };',
      "if (selected(1)) check(true, 'one');",
      "await (await import('./lanes/guards-and-tooling.ts')).runLane({ selected, prerequisite, check });",
      "if (want.length && checks === 0) failures.push(`LIBRARY_SELFTEST_SECTIONS selected no checks: ${want.join(',')}`);",
      "if (failures.length) { console.error(`kernel self-test FAILED (${failures.length} of ${checks}): ${failures.join('; ')}`); process.exit(1); }",
      'console.log(`kernel self-test passed (${checks} checks).`);',
      '',
    ].join('\n'));
    fs.mkdirSync(path.join(root, 'lanes'));
    fs.writeFileSync(path.join(root, 'lanes', 'guards-and-tooling.ts'), [
      'let selected: (n: number) => boolean, prerequisite: (n: number, c: () => unknown, r: string) => boolean, check: (ok: boolean, label: string) => void;',
      '',
      'export async function runLane(h: { selected: typeof selected; prerequisite: typeof prerequisite; check: typeof check }): Promise<void> {',
      '  ({ selected, prerequisite, check } = h);',
      "if (selected(1890) && prerequisite(1890, () => process.platform === 'win32', 'requires Windows')) await section1890();",
      'if (selected(1891)) await section1891();',
      '}',
      '',
      'async function section1890(): Promise<void> {',
      "  check(true, '1890');",
      '}',
      '',
      'async function section1891(): Promise<void> {',
      "  check(true, '1891 a');",
      "  check(true, '1891 b');",
      '}',
      '',
    ].join('\n'));
    const plan = spawnSync(process.execPath, [path.join(PROGRAM_ROOT, 'tools', 'ci-manifest.mts'), 'plan', '--suite', suite], { encoding: 'utf8', windowsHide: true, timeout: 120_000 });
    equal(plan.status, 0, `1803: ci-manifest plan reads the fixture suite and its lane: ${plan.stderr}`);
    const entries = plan.status === 0 ? (JSON.parse(plan.stdout) as { sections: { section: number; class: string; prerequisite?: string }[] }).sections : [];
    same(entries, [{ section: 1, class: 'both' }, { section: 1890, class: 'windows', prerequisite: 'requires Windows' }, { section: 1891, class: 'both' }], '1803: the plan lists the lane sections with their platform guards');
    const ran = spawnSync(process.execPath, [path.join(PROGRAM_ROOT, 'kernel', 'test', 'run-parallel.ts'), '--suite', suite, '--workers', '2'], {
      env: { ...process.env, LIBRARY_SELFTEST_SECTIONS: '1891' }, encoding: 'utf8', windowsHide: true, timeout: 300_000 });
    equal(ran.status, 0, `1803: run-parallel.ts runs a lane section by number: ${ran.stdout.slice(-300)}${ran.stderr.slice(-300)}`);
    check(/^section 1891: PASS 2 checks /m.test(ran.stdout) && ran.stdout.trim().endsWith('kernel self-test passed (2 checks).'), `1803: the runner records the lane section's checks: ${ran.stdout.slice(-300)}`);
    same(runner.sectionNumbers(select.suiteText(suite), ''), [1, 1890, 1891], '1803: the runner inventory of the fixture suite holds its lane sections');
    const real = runner.sectionNumbers(select.suiteText(path.join(PROGRAM_ROOT, 'kernel', 'test', 'selftest.ts')), '');
    check([1800, 1801, 1802, 1803, 1804, 1805, 1806].every(n => real.includes(n)) && real.includes(830), `1803: this checkout's runner inventory holds 1800 to 1806 beside the legacy sections (${real.length} sections)`);
  } catch (error) { failures.push(`section 1803 stopped early: ${(error as Error).message}`); }
  finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1804. Every parser reads a lane file in the real format the same way: the inventory and its order, each section's
// body range, the name search, the platform classification and the declared skips; a lane line off column zero is refused,
// and this checkout's lane files and harness calls keep the format and the lane order (kickoffs/s210 row 4).
async function section1804(): Promise<void> {
  const fs = await import('node:fs'), path = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const select = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools', 'section-select.mts')).href) as typeof import('../../../tools/section-select.mts');
  const runner = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'kernel', 'test', 'run-parallel.ts')).href) as typeof import('../run-parallel.ts');
  const manifest = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools', 'ci-manifest.mts')).href) as typeof import('../../../tools/ci-manifest.mts');
  try {
    const legacy = "if (selected(1)) {\n  check(true, 'one');\n}\nif (selected(2)) await section2();\n";
    const laneLines = [
      'let selected, prerequisite, check;',                                                                          // 1
      '',                                                                                                            // 2
      'export async function runLane(h) {',                                                                          // 3
      '  ({ selected, prerequisite, check } = h);',                                                                   // 4
      "if (selected(1880) && prerequisite(1880, () => process.platform === 'win32', 'requires Windows')) await section1880();", // 5
      'if (selected(1881)) await section1881();',                                                                    // 6
      'if (selected(1882)) await section1882();',                                                                    // 7
      '}',                                                                                                           // 8
      '',                                                                                                            // 9
      '// --- 1880. Windows only, by its dispatch guard.',                                                           // 10
      'async function section1880() {',                                                                              // 11
      "  check(true, 'w');",                                                                                         // 12
      '}',                                                                                                           // 13
      '',                                                                                                            // 14
      '// --- 1881. Names tools/named-1804.mts.',                                                                    // 15
      'async function section1881() {',                                                                              // 16
      "  check(true, 'runs tools/named-1804.mts');",                                                                 // 17
      '}',                                                                                                           // 18
      '',                                                                                                            // 19
      'async function section1882() {',                                                                              // 20
      "  if (!prerequisite(1882, () => process.platform !== 'win32', 'requires POSIX')) return;",                    // 21
      "  check(true, 'posix');",                                                                                     // 22
      '}',                                                                                                           // 23
      '',
    ];
    const lane = laneLines.join('\n');
    const laneFile = 'kernel/test/lanes/guards-and-tooling.ts';
    const sources = [{ file: select.SELFTEST_PATH, text: legacy }, { file: laneFile, text: lane }];
    const joined = select.joinedText(sources);
    same(runner.sectionNumbers(joined, ''), [1, 2, 1880, 1881, 1882], '1804: the runner inventory lists legacy then lane sections, in number order');
    same(select.sectionRanges(lane).map(r => [r.section, r.start, r.end]), [[1880, 5, 5], [1881, 6, 6], [1882, 7, 7], [1880, 10, 13], [1881, 15, 18], [1882, 20, 23]],
      '1804: each dispatch line and each section body (with its comment lines) is one range');
    const named = select.selectSections({ changed: ['tools/named-1804.mts'], selftestText: legacy, selftestHunks: [], covers: { schema: 1, about: '1804', sections: {} },
      laneSources: [{ file: laneFile, text: lane, hunks: [] }] });
    check(!named.all && named.sections.includes(1881) && !named.sections.includes(1880), `1804: the name search reads the lane file: ${JSON.stringify(named)}`);
    same(manifest.plan(joined).sections, [{ section: 1, class: 'both' }, { section: 2, class: 'both' }, { section: 1880, class: 'windows', prerequisite: 'requires Windows' },
      { section: 1881, class: 'both' }, { section: 1882, class: 'linux', prerequisite: 'requires POSIX' }], '1804: the CI plan classifies a lane dispatch guard and a lane body guard');
    same(runner.knownDeclaredSkips(joined, { platform: 'linux', kernel: [] }), [{ section: 1880, reason: 'requires Windows' }], '1804: the declared skips read the lane dispatch guard');
    same(select.laneFormatProblems(laneFile, lane), [], '1804: the fixture lane file keeps the format');
    const drifted = (index: number, text: string) => { const next = [...laneLines]; next[index] = text; return select.laneFormatProblems(laneFile, next.join('\n')); };
    same(drifted(10, '  async function section1880() {'), [`${laneFile} line 11: an indented section declaration; it starts at column zero`], '1804: an indented section declaration is refused by line');
    same(drifted(6, '  if (selected(1882)) await section1882();'), [`${laneFile} line 7: an indented dispatch line; it starts at column zero`], '1804: an indented dispatch line is refused by line');
    same(drifted(12, '  }'), [`${laneFile} line 16: section 1880 has no closing '}' at column zero before this line`], '1804: an indented closing brace is refused at the line its range runs into');
    check(!runner.sectionNumbers(laneLines.map((line, i) => i === 6 ? '  ' + line : line).join('\n'), '').includes(1882), '1804: why: the runner never sees an indented dispatch line');
    // This checkout: each lane file keeps the format, LANES is docs/areas.json's lane order, and selftest.ts runs the lanes in it.
    for (const name of select.LANES) same(select.laneFormatProblems(select.laneTestPath(name), fs.readFileSync(path.join(PROGRAM_ROOT, select.laneTestPath(name)), 'utf8')), [], `1804: ${name}.ts keeps the format`);
    same([...select.LANES], Object.keys((JSON.parse(fs.readFileSync(path.join(PROGRAM_ROOT, 'docs', 'areas.json'), 'utf8')) as { lanes: Record<string, string[]> }).lanes), '1804: LANES is docs/areas.json lane order');
    same([...fs.readFileSync(path.join(PROGRAM_ROOT, select.SELFTEST_PATH), 'utf8').matchAll(/^await \(await import\('\.\/lanes\/([a-z-]+)\.ts'\)\)\.runLane\(harness\);$/gm)].map(m => m[1]), [...select.LANES],
      '1804: selftest.ts awaits each lane once, in lane order');
    // The readers refuse a lane file out of format or out of its lane's range, instead of dropping its sections
    // (kickoffs/s210-r2 row 2): this lane's own file with every dispatch line indented, 1804's included, and a fixture
    // seats-and-screens.ts holding 1810 beside a fixture docs/areas.json.
    const os = await import('node:os');
    const { spawnSync } = await import('node:child_process');
    const thrown = (run: () => unknown) => { try { run(); return ''; } catch (error) { return (error as Error).message; } };
    const fixture = (lane: string, text: string, areas?: string) => {
      const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1804-')));
      fs.mkdirSync(path.join(root, 'kernel', 'test', 'lanes'), { recursive: true });
      fs.writeFileSync(path.join(root, 'package.json'), '{"type":"module"}\n');
      fs.writeFileSync(path.join(root, 'kernel', 'test', 'selftest.ts'), [
        "const want = (process.env['LIBRARY_SELFTEST_SECTIONS'] ?? '').split(',').filter(Boolean).map(Number);",
        'const selected = (n: number) => want.length === 0 || want.includes(n);',
        'let checks = 0;',
        'if (selected(1)) checks += 1;',
        'console.log(`kernel self-test passed (${checks} checks).`);',
        '',
      ].join('\n'));
      fs.writeFileSync(path.join(root, 'kernel', 'test', 'lanes', `${lane}.ts`), text);
      if (areas !== undefined) { fs.mkdirSync(path.join(root, 'docs')); fs.writeFileSync(path.join(root, 'docs', 'areas.json'), areas); }
      return root;
    };
    const ownText = fs.readFileSync(path.join(PROGRAM_ROOT, select.laneTestPath('guards-and-tooling')), 'utf8');
    const ownLines = ownText.split(/\r?\n/);
    const own1804 = ownLines.findIndex(line => line.startsWith('if (selected(1804)')) + 1;
    const indented = fixture('guards-and-tooling', ownLines.map(line => line.startsWith('if (selected(') ? '  ' + line : line).join('\n'));
    const outOfRange = fixture('seats-and-screens', ['export async function runLane(h) {', 'if (selected(1810)) await section1810();', '}', '', 'async function section1810() {', '}', ''].join('\n'),
      JSON.stringify({ section_ranges: { 'seats-and-screens': [1000, 1199], 'guards-and-tooling': [1800, 1999] } }));
    try {
      const suite = path.join(indented, 'kernel', 'test', 'selftest.ts');
      const said = thrown(() => select.suiteText(suite));
      check(said.includes(`guards-and-tooling.ts line ${own1804}: an indented dispatch line`) && said.includes('guards-and-tooling.ts line 21: an indented dispatch line'),
        `1804: suiteText refuses a lane file with its dispatch lines indented, naming the file and each line (1804's own at line ${own1804}): ${said || 'no refusal'}`);
      const env = { ...process.env };
      delete env['LIBRARY_SELFTEST_SECTIONS'];
      const ran = spawnSync(process.execPath, [path.join(PROGRAM_ROOT, 'kernel', 'test', 'run-parallel.ts'), '--suite', suite, '--workers', '2'], { env, encoding: 'utf8', windowsHide: true, timeout: 300_000 });
      check(ran.status !== 0 && !/^section 1: /m.test(ran.stdout) && `${ran.stdout}${ran.stderr}`.includes(`guards-and-tooling.ts line ${own1804}: an indented dispatch line`),
        `1804: the runner stops on that lane file with its message instead of listing [1] (exit ${ran.status}): ${ran.stdout.slice(-300)}${ran.stderr.slice(-300)}`);
      const read = (root: string) => (file: string) => { const full = path.join(root, file); return fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : null; };
      for (const [where, said2] of [['suiteText', thrown(() => select.suiteText(path.join(outOfRange, 'kernel', 'test', 'selftest.ts')))], ['sectionSources', thrown(() => select.sectionSources(read(outOfRange)))]] as const) {
        check(said2.includes('seats-and-screens.ts line 2: section 1810 is outside lane seats-and-screens\'s range 1000 to 1199'), `1804: ${where} refuses a lane section outside its lane's range: ${said2 || 'no refusal'}`);
      }
      equal(thrown(() => select.suiteText(path.join(PROGRAM_ROOT, select.SELFTEST_PATH))), '', '1804: this checkout\'s lane files and docs/areas.json pass suiteText');
      equal(thrown(() => select.sectionSources(read(PROGRAM_ROOT))), '', '1804: this checkout\'s lane files and docs/areas.json pass sectionSources');
    } finally { for (const root of [indented, outOfRange]) fs.rmSync(root, { recursive: true, force: true }); }
  } catch (error) { failures.push(`section 1804 stopped early: ${(error as Error).message}`); }
}

// --- 1805. One claim map: a number claimed in two files, or a lane section claimed outside its lane's claim file, is
// refused by name; this checkout's merged map claims every section of every source (kickoffs/s210 row 4).
async function section1805(): Promise<void> {
  const fs = await import('node:fs'), path = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const select = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools', 'section-select.mts')).href) as typeof import('../../../tools/section-select.mts');
  try {
    const legacyCovers = select.COVERS_PATH, guardsCovers = select.laneCoversPath('guards-and-tooling'), seatsCovers = select.laneCoversPath('seats-and-screens');
    const map = (sections: Record<string, string[]>) => JSON.stringify({ schema: 1, sections });
    const sources = [{ file: select.SELFTEST_PATH, text: 'if (selected(7)) {\n}\n' },
      { file: select.laneTestPath('guards-and-tooling'), text: 'async function section1870() {\n}\n' }];
    const refusal = (parts: { file: string; text: string }[], withSources = true) => { try { select.mergeCovers(parts, withSources ? sources : undefined); return ''; } catch (error) { return (error as Error).message; } };
    equal(refusal([{ file: legacyCovers, text: map({ '7': ['kernel/src/cli.ts'] }) }, { file: guardsCovers, text: map({ '1870': [] }) }]), '', '1805: a legacy claim and a lane claim merge');
    same(select.mergeCovers([{ file: legacyCovers, text: map({ '7': ['kernel/src/cli.ts'] }) }, { file: guardsCovers, text: map({ '1870': ['kernel/src/sha.ts'] }) }], sources).sections,
      { '7': ['kernel/src/cli.ts'], '1870': ['kernel/src/sha.ts'] }, '1805: the merged map holds both files\' claims');
    equal(refusal([{ file: legacyCovers, text: map({ '7': [] }) }, { file: guardsCovers, text: map({ '7': [] }) }], false),
      `section 7 is claimed in two files: ${legacyCovers} and ${guardsCovers}`, '1805: a number claimed in two files is refused by name');
    equal(refusal([{ file: legacyCovers, text: map({ '7': [] }) }, { file: seatsCovers, text: map({ '1870': [] }) }]),
      `${seatsCovers} claims section 1870, which ${select.laneTestPath('guards-and-tooling')} holds: a lane claims only its own file's sections`, '1805: another lane\'s claim file claiming a lane section is refused');
    equal(refusal([{ file: legacyCovers, text: map({ '7': [], '1870': [] }) }]),
      `${legacyCovers} claims section 1870, which ${select.laneTestPath('guards-and-tooling')} holds: claim it in ${guardsCovers}`, '1805: section-covers.json claiming a lane section is refused');
    equal(refusal([{ file: legacyCovers, text: map({}) }, { file: guardsCovers, text: map({ '7': [] }) }]),
      `${guardsCovers} claims section 7, which ${select.SELFTEST_PATH} holds: a lane claims only its own file's sections`, '1805: a lane claim file claiming a legacy section is refused');
    check(refusal([{ file: guardsCovers, text: '{"schema": 1, "sections": {"x": []}}' }], false).startsWith(`${guardsCovers}: 'x' is not a section number`), '1805: a malformed lane claim file is named');
    // This checkout: the real files merge, and every section of every source has its claim.
    const read = (file: string) => { const full = path.join(PROGRAM_ROOT, file); return fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : null; };
    const real = select.sectionSources(read);
    const merged = select.mergeCovers(select.coversFiles(read), real);
    const unclaimed = real.flatMap(source => select.sectionRanges(source.text).map(r => r.section)).filter(n => !Object.hasOwn(merged.sections, String(n)));
    same([...new Set(unclaimed)], [], '1805: every section of selftest.ts and the lane files has a claim in the merged map');
  } catch (error) { failures.push(`section 1805 stopped early: ${(error as Error).message}`); }
}

// --- 1806. kickoff-check keeps a Kickoff's new sections in its lane's file and range, in the source tool and the posting
// path (`judgeKickoff`): it refuses one with no Lane, with docs/areas.json unreadable, with a number outside the range, or
// with another lane's file, and passes a grandfathered w8 revision adding 782 (kickoffs/s210 row 4).
async function section1806(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const kc = await import('../../src/kickoffcheck.ts');
  const { judgeKickoff } = await import('../../src/hubnewpage.ts');
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1806-')));
  try {
    const kickoff = (id: string, why: string[], owns: string, paths: string[]) => [`# ${id} kickoff: fixture`, '', ...kc.KNOWN_SECTIONS.map(name => `${name}: ${
      name === 'WHY NOW' ? '\n- **Goal:** fixture.\n' + why.join('\n')
      : name === 'OWNS' ? owns
      : name === 'OWNS PATHS' ? '\n' + paths.map(file => `- \`${file}\``).join('\n')
      : name === 'ROWS' ? '\n1. Change a.\n   Done when: checked.' : name === 'CLOSE' ? '\n**Stop.**' : 'filled'}`)].join('\n');
    const guards = 'kernel/test/lanes/guards-and-tooling.ts', guardsCovers = 'kernel/test/lanes/guards-and-tooling.covers.json', seats = 'kernel/test/lanes/seats-and-screens.ts';
    const numbering = kc.parseKickoffNumbering(fs.readFileSync(path.join(PROGRAM_ROOT, 'docs', 'areas.json'), 'utf8'));
    // An explicit `undefined` (no numbering passed at all) must stay undefined, so the default is spelled out.
    const mine = (text: string, ...given: [] | [typeof numbering | undefined]) => kc.kickoffVerdict(text, { adrFiles: [], numbering: given.length ? given[0] : numbering }).problems.filter(p => p.startsWith('New sections: '));
    const good = kickoff('s999', ['- **Lane:** guards-and-tooling'], 'New sections 1810 to 1811 in the lane file.', [guards, guardsCovers]);
    same(mine(good), [], '1806: new sections in the lane range and the lane file pass');
    same(kc.newSectionNumbers(good), [1810, 1811], '1806: OWNS names its new section numbers');
    let found = mine(kickoff('s999', [], 'New sections 1810 to 1811.', [guards]));
    check(found.length === 1 && found[0]!.includes('- **Lane:**'), `1806: no Lane line is refused: ${found.join(' | ')}`);
    for (const [given, word] of [[kc.parseKickoffNumbering('{'), 'cannot be read'], [kc.parseKickoffNumbering(null), 'is missing'], [undefined, 'was not read']] as const) {
      found = mine(good, given);
      check(found.length === 1 && found[0]!.includes('docs/areas.json') && found[0]!.includes(word), `1806: docs/areas.json unreadable (${word}) is refused for a Kickoff adding sections: ${found.join(' | ')}`);
    }
    same(mine(kickoff('s999', [], 'No new section; cases inside section 830 only.', ['tools/lander.mts']), kc.parseKickoffNumbering('{')), [], '1806: a Kickoff adding no section keeps today\'s verdict with docs/areas.json unreadable');
    found = mine(kickoff('s999', ['- **Lane:** guards-and-tooling'], 'New section 1500.', [guards]));
    check(found.length === 1 && found[0]!.includes('section 1500 is outside lane guards-and-tooling\'s range 1800 to 1999'), `1806: a number outside the lane range is refused: ${found.join(' | ')}`);
    found = mine(kickoff('s999', ['- **Lane:** guards-and-tooling'], 'New section 1810.', [guards, guardsCovers, seats]));
    check(found.length === 1 && found[0]!.includes(`names ${seats}`) && found[0]!.includes('seats-and-screens'), `1806: another lane's file is refused: ${found.join(' | ')}`);
    same(mine(kickoff('s999', ['- **Lane:** guards-and-tooling', `- **Cross-lane:** \`${seats}\` (fixture)`], 'New section 1810.', [guards, guardsCovers, seats])), [], '1806: another lane\'s file on a Cross-lane line passes');
    same(mine(kickoff('w8-r2', ['- **Lane:** guards-and-tooling'], 'New section 782.', [])), [], '1806: a w8 revision adding grandfathered 782 passes');
    found = mine(kickoff('w9', ['- **Lane:** guards-and-tooling'], 'New section 782.', []));
    check(found.length === 1 && found[0]!.includes('section 782 is outside'), `1806: another unit adding 782 is refused: ${found.join(' | ')}`);
    // The source tool, on files, reading this checkout's docs/areas.json.
    const tool = (name: string, text: string) => { const file = path.join(root, name); fs.writeFileSync(file, text); const r = spawnSync(process.execPath, [path.join(PROGRAM_ROOT, 'tools', 'kickoff-check.mts'), file], { encoding: 'utf8', windowsHide: true, timeout: 120_000 }); return `${r.stdout}${r.stderr}`; };
    let out = tool('outside.md', kickoff('s999', ['- **Lane:** guards-and-tooling'], 'New section 1500.', [guards]));
    check(out.includes("New sections: section 1500 is outside lane guards-and-tooling's range 1800 to 1999"), `1806: the source tool refuses a number outside the range: ${out.slice(-600)}`);
    out = tool('w8.md', kickoff('w8-r2', ['- **Lane:** guards-and-tooling'], 'New section 782.', []));
    check(!out.includes('New sections: '), `1806: the source tool passes a w8 revision adding 782: ${out.slice(-600)}`);
    // The posting path, from this program root and from one whose docs/areas.json cannot be read.
    const posted = (text: string, programRoot?: string) => judgeKickoff(text, root, { train: false, names: false, ...(programRoot ? { programRoot } : {}) }).problems.filter(p => p.startsWith('New sections: '));
    found = posted(kickoff('s999', ['- **Lane:** guards-and-tooling'], 'New section 1500.', [guards]));
    check(found.length === 1 && found[0]!.includes('section 1500 is outside'), `1806: judgeKickoff refuses a number outside the range: ${found.join(' | ')}`);
    same(posted(kickoff('w8-r2', ['- **Lane:** guards-and-tooling'], 'New section 782.', [])), [], '1806: judgeKickoff passes a w8 revision adding 782');
    const broken = path.join(root, 'program');
    fs.mkdirSync(path.join(broken, 'docs', 'adr'), { recursive: true });
    fs.writeFileSync(path.join(broken, 'docs', 'areas.json'), '{ not json');
    found = posted(good, broken);
    check(found.length === 1 && found[0]!.includes('docs/areas.json cannot be read'), `1806: judgeKickoff refuses a Kickoff adding sections when docs/areas.json cannot be read: ${found.join(' | ')}`);
    // Every way a Kickoff in ordinary Markdown declares a new section is found, in both entry points (kickoffs/s210-r2 row 1):
    // each refused case names what it refuses; the forms naming an existing section pass.
    const lane = ['- **Lane:** guards-and-tooling'], selftest = 'kernel/test/selftest.ts';
    const refused: [string, string, string[], string[]][] = [
      ['inline code', 'New section `1500` in the lane file.', [guards, guardsCovers], ['section 1500 is outside']],
      ['Adds', 'Adds section 831 to selftest.ts.', [selftest], ['section 831 is outside']],
      ['a colon and a comma list', 'New sections: 1500, 1501.', [guards, guardsCovers], ['section 1500 is outside', 'section 1501 is outside']],
      ['an en dash', 'New sections 1500–1502.', [guards, guardsCovers], ['section 1500 is outside', 'section 1501 is outside', 'section 1502 is outside']],
      ['a lane number without its lane files', 'New section 1810.', [selftest], [guards, guardsCovers, 'section 1810']],
      ['no readable number', 'New sections to follow.', [guards, guardsCovers], ['names no number this check can read: "New sections to follow"']],
    ];
    for (const [name, owns, paths, words] of refused) {
      for (const [where, got] of [['kickoffVerdict', mine(kickoff('s999', lane, owns, paths))], ['judgeKickoff', posted(kickoff('s999', lane, owns, paths))]] as const) {
        check(words.every(word => got.some(p => p.includes(word))), `1806: ${where} refuses a new section declared with ${name} (${owns}): ${got.join(' | ') || 'no problem'}`);
      }
    }
    same(mine(kickoff('s999', lane, 'New sections 1810 to 1811; `kernel/test/lanes/guards-and-tooling.ts` only your new sections; each new section needs a claim.', [guards, guardsCovers])), [],
      '1806: a phrase referring back to the declared sections (your new sections, each new section) is not a declaration');
    same(kc.newSectionNumbers(kickoff('s999', lane, 'New sections 1500–1502 and `1504`; adds **section 1506**.', [])), [1500, 1501, 1502, 1504, 1506], '1806: OWNS read with code marks and emphasis removed and an en dash as a hyphen');
    // Numbering is checked as tools/areas.mts checks it (kickoffs/s210-r2 row 3): a range outside 1000 to 1999, or a
    // grandfathered number in it, makes docs/areas.json unreadable, and a Kickoff adding sections is refused in both entry points.
    check(!('unreadable' in numbering), `1806: this checkout's docs/areas.json parses: ${JSON.stringify(numbering).slice(0, 300)}`);
    const realAreas = JSON.parse(fs.readFileSync(path.join(PROGRAM_ROOT, 'docs', 'areas.json'), 'utf8')) as { section_ranges: Record<string, number[]>; grandfathered_sections: Record<string, number[]> };
    for (const [name, bad, fault] of [
      ['a range outside 1000 to 1999', { ...realAreas, section_ranges: { ...realAreas.section_ranges, 'guards-and-tooling': [1, 9999] } }, 'section_ranges guards-and-tooling 1 to 9999 is not a range inside 1000 to 1999'],
      ['a grandfathered number in the lane numbers', { ...realAreas, grandfathered_sections: { w8: [1800] } }, 'grandfathered_sections w8 names 1800: grandfathered numbers are below 1000'],
    ] as const) {
      const parsed = kc.parseKickoffNumbering(JSON.stringify(bad));
      check('unreadable' in parsed && parsed.unreadable.startsWith('docs/areas.json cannot be read: ') && parsed.unreadable.includes(fault), `1806: parseKickoffNumbering refuses ${name}: ${JSON.stringify(parsed).slice(0, 400)}`);
      found = mine(good, parsed);
      check(found.length === 1 && found[0]!.includes(fault), `1806: kickoffVerdict refuses a Kickoff adding sections with ${name}: ${found.join(' | ')}`);
      fs.writeFileSync(path.join(broken, 'docs', 'areas.json'), JSON.stringify(bad));
      found = posted(good, broken);
      check(found.length === 1 && found[0]!.includes(fault), `1806: judgeKickoff refuses a Kickoff adding sections with ${name}: ${found.join(' | ')}`);
    }
    for (const owns of ['No new section number; cases inside section 814 only.', 'cases inside section 830 only (no new section number)', 'In kernel/test/selftest.ts: section 763 only.']) {
      same(mine(kickoff('s999', lane, owns, [selftest])), [], `1806: kickoffVerdict passes a Kickoff naming an existing section (${owns})`);
      same(posted(kickoff('s999', lane, owns, [selftest])), [], `1806: judgeKickoff passes a Kickoff naming an existing section (${owns})`);
    }
  } catch (error) { failures.push(`section 1806 stopped early: ${(error as Error).message}`); }
  finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1807. Section cleanup retries and errors without codes remain useful warnings (w18).
async function section1807(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const { pathToFileURL } = await import('node:url');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1807-'));
  try {
    const suite = path.join(root, 'suite.mjs'), hook = path.join(root, 'inject.mjs');
    fs.writeFileSync(suite, 'const selected = n => Number(process.env.LIBRARY_SELFTEST_SECTIONS) === n;\nif (selected(1)) console.log("kernel self-test passed (1 checks).");\n');
    fs.writeFileSync(hook, `import fs from 'node:fs'; import path from 'node:path';
const remove = fs.rmSync;
fs.rmSync = (folder, options) => {
  if (path.basename(String(folder)) === '1') {
    fs.appendFileSync(${JSON.stringify(path.join(root, 'options.jsonl'))}, JSON.stringify(options) + '\\n');
    if (process.env.FAIL_REMOVE === '1') throw new Error('fixture message without code');
  }
  return remove(folder, options);
};
`);
    const run = (fail: boolean) => {
      const tmp = fs.mkdtempSync(path.join(root, 'tmp-'));
      return spawnSync(process.execPath, ['--import', pathToFileURL(hook).href, path.join(HERE, 'run-parallel.ts'), '--suite', suite, '--workers', '2'], {
        env: { ...process.env, LIBRARY_SELFTEST_SECTIONS: '1', TEMP: tmp, TMP: tmp, TMPDIR: tmp, FAIL_REMOVE: fail ? '1' : '0' }, encoding: 'utf8', timeout: 120000, windowsHide: true });
    };
    const ok = run(false);
    equal(ok.status, 0, '1807: retry fixture passes: ' + ok.stderr);
    const options = JSON.parse(fs.readFileSync(path.join(root, 'options.jsonl'), 'utf8').trim().split(/\r?\n/)[0]!);
    check(options.maxRetries > 0 && options.retryDelay === 100, '1807: section removal retries: ' + JSON.stringify(options));
    const refused = run(true);
    equal(refused.status, 0, '1807: failed cleanup keeps passing verdict');
    const warnings = refused.stderr.trim().split(/\r?\n/).filter(line => line.startsWith('runner:'));
    check(warnings.length === 1 && warnings[0]!.includes('(fixture message without code); kept') && !refused.stderr.includes('(undefined)'), '1807: one warning names an error without code: ' + refused.stderr);
    // Old run folders only: links inside them never lead cleanup outside the fixture.
    const pruneRun = (tmp: string) => spawnSync(process.execPath, [path.join(HERE, 'run-parallel.ts'), '--suite', suite, '--workers', '2'], {
      env: { ...process.env, LIBRARY_SELFTEST_SECTIONS: '1', TEMP: tmp, TMP: tmp, TMPDIR: tmp }, encoding: 'utf8', timeout: 120000, windowsHide: true });
    const tmp = fs.mkdtempSync(path.join(root, 'prune-')), outside = path.join(root, 'outside');
    fs.mkdirSync(outside); fs.writeFileSync(path.join(outside, 'keep'), 'outside');
    const old = new Date(Date.now() - 8 * 86400000), young = new Date(Date.now() - 86400000);
    const aged = (base: string, name: string, when: Date) => { const folder = path.join(base, name); fs.mkdirSync(folder); fs.utimesSync(folder, when, when); return folder; };
    const doomed = aged(tmp, 'deskpost-gate-OLD001', old);
    fs.symlinkSync(outside, path.join(doomed, 'link'), process.platform === 'win32' ? 'junction' : 'dir');
    fs.utimesSync(doomed, old, old);
    const recent = aged(tmp, 'deskpost-gate-NEW001', young), other = aged(tmp, 'unrelated', old);
    const file = path.join(tmp, 'deskpost-gate-FILE01'); fs.writeFileSync(file, 'keep'); fs.utimesSync(file, old, old);
    const link = path.join(tmp, 'deskpost-gate-LINK01'); fs.symlinkSync(outside, link, process.platform === 'win32' ? 'junction' : 'dir');
    fs.lutimesSync(link, old, old); fs.utimesSync(outside, old, old);
    const pruned = pruneRun(tmp);
    equal(pruned.status, 0, '1807: prune preserves exit zero: ' + pruned.stderr);
    check(!fs.existsSync(doomed), '1807: old run folder removed');
    check(fs.existsSync(recent) && fs.existsSync(other) && fs.existsSync(file) && fs.lstatSync(link).isSymbolicLink(), '1807: young, unrelated, file and link entries survive');
    equal(fs.readFileSync(path.join(outside, 'keep'), 'utf8'), 'outside', '1807: linked target survives');
    equal(pruned.stderr.trim(), `runner: removed 1 run folders older than 7 days from ${tmp}`, '1807: prune line names one removal');
    const capped = fs.mkdtempSync(path.join(root, 'cap-'));
    for (let n = 0; n < 201; n++) aged(capped, 'deskpost-gate-' + String(n).padStart(6, '0'), new Date(old.getTime() + n * 1000));
    const cappedRun = pruneRun(capped);
    equal(cappedRun.status, 0, '1807: bounded prune preserves verdict');
    const left = fs.readdirSync(capped).filter(name => /^deskpost-gate-\d{6}$/.test(name));
    same(left, ['deskpost-gate-000200'], '1807: oldest first, at most 200 removed');
    check(cappedRun.stderr.includes('removed 200 run folders'), '1807: cap reported');
  } catch (error) { failures.push(`section 1807 stopped early: ${(error as Error).message}`); }
  finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1808. An inherited Linux TMPDIR cannot make two sections share their temporary home (w18).
async function section1808(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1808-'));
  try {
    const suite = path.join(root, 'suite.mjs'), printed = path.join(root, 'printed.txt');
    fs.writeFileSync(suite, `import os from 'node:os'; import fs from 'node:fs';
const selected = n => Number(process.env.LIBRARY_SELFTEST_SECTIONS) === n;
${''}if (selected(1)) { fs.writeFileSync(${JSON.stringify(printed)}, os.tmpdir()); console.log('kernel self-test passed (1 checks).'); }
`);
    const shared = path.join(root, 'shared'); fs.mkdirSync(shared);
    const ran = spawnSync(process.execPath, [path.join(HERE, 'run-parallel.ts'), '--suite', suite, '--workers', '2', '--keep-logs'], {
      env: { ...process.env, LIBRARY_SELFTEST_SECTIONS: '1', TEMP: shared, TMP: shared, TMPDIR: shared }, encoding: 'utf8', timeout: 120000, windowsHide: true });
    equal(ran.status, 0, '1808: fixture runner passes: ' + ran.stderr);
    const folder = /^runner log: (.+)$/m.exec(ran.stdout)?.[1]?.trim();
    const actual = fs.readFileSync(printed, 'utf8');
    console.log('1808: printed ' + actual);
    check(!!folder && actual.startsWith(path.join(folder, '1') + path.sep) && actual !== shared, '1808: os.tmpdir is inside the section folder: ' + actual);
  } catch (error) { failures.push(`section 1808 stopped early: ${(error as Error).message}`); }
  finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1809. Node echoes the throwing source before the useful error message (w18).
async function section1809(): Promise<void> {
  const { verdict } = await import('../run-parallel.ts');
  const text = ["file:///fixture.mjs:3", "    throw new Error('x: ' + detail);", '          ^', '', 'Error: 1809: detail 42', '    at file:///fixture.mjs:3:11', '', 'Node.js v24.0.0'].join('\n');
  const got = verdict(1, 1, text);
  console.log('1809: detail ' + got.detail);
  check(got.detail.includes('Error: 1809: detail 42') && !got.detail.includes('throw new'), '1809: reports thrown message: ' + got.detail);
  for (const name of ['Error [ERR_MODULE_NOT_FOUND]', 'TypeError [ERR_INVALID_ARG_TYPE]', 'AssertionError [ERR_ASSERTION]']) {
    const message = name + ': 1809: coded detail 42';
    const coded = verdict(1, 1, text.replace('Error: 1809: detail 42', message));
    check(coded.detail.includes(message), '1809: keeps coded message: ' + message + '; got ' + coded.detail);
  }
}

// --- 1813. Sweep only registrations proven dead; read-only callers never sweep (w18).
async function section1813(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const gate = await import('../gate-lock.ts');
  const { startIdentity } = await import('../run-parallel.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1813-'));
  try {
    const child = spawnSync(process.execPath, ['-e', ''], { encoding: 'utf8', timeout: 10000, windowsHide: true });
    equal(child.status, 0, '1813: dead child finished');
    const start = await startIdentity(process.pid);
    check(!!start, '1813: real process start is readable');
    const registration = (id: string, pid: number, processStart: string) => ({ id, seat: 'fixture', tier: 'commit', pid, processStart, arrived: new Date().toISOString() });
    fs.writeFileSync(path.join(root, 'dead.json'), JSON.stringify(registration('dead', child.pid, 'dead-start')));
    fs.writeFileSync(path.join(root, 'reused.json'), JSON.stringify(registration('reused', process.pid, 'wrong-start')));
    fs.writeFileSync(path.join(root, 'live.json'), JSON.stringify(registration('live', process.pid, start!)));
    fs.writeFileSync(path.join(root, 'malformed.json'), '{');
    const before = fs.readdirSync(root).map(name => [name, fs.readFileSync(path.join(root, name), 'utf8')]);
    // The namespace import lets the base proof explain the missing export rather than crashing on import.
    check(typeof gate.liveWaiters === 'function', '1813: liveWaiters is exported');
    if (typeof gate.liveWaiters !== 'function') return;
    same((await gate.liveWaiters(root, false)).map(row => row.id), ['live'], '1813: read-only view includes only live waiter');
    same(fs.readdirSync(root).map(name => [name, fs.readFileSync(path.join(root, name), 'utf8')]), before, '1813: sweep disabled writes nothing');
    same((await gate.liveWaiters(root)).map(row => row.id), ['live'], '1813: sweep returns live waiter only');
    same(fs.readdirSync(root).sort(), ['live.json', 'malformed.json'], '1813: gone and reused registrations removed, malformed preserved');
  } catch (error) { failures.push(`section 1813 stopped early: ${(error as Error).message}`); }
  finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1814. Gate status names holders and ordered waiters without changing any registration (w18).
async function section1814(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), net = await import('node:net');
  const { spawn } = await import('node:child_process');
  const { startIdentity } = await import('../run-parallel.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1814-'));
  const name = 'fixture-1814-' + process.pid;
  const address = process.platform === 'win32' ? `\\\\.\\pipe\\${name}-1` : `\0${name}-1`;
  const holder = { seat: 'fixture-holder', tier: 'commit', pid: process.pid, processStart: await startIdentity(process.pid), start: new Date().toISOString(), token: 'slot:1:fixture-status-holder' };
  const server = net.createServer(socket => socket.end(JSON.stringify(holder) + '\n'));
  try {
    await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(address, resolve); });
    fs.writeFileSync(path.join(root, 'slots'), JSON.stringify({ slots: 2, u2Tip: '0'.repeat(40) }));
    const waiters = path.join(root, 'waiters'); fs.mkdirSync(waiters);
    const entry = (id: string, arrived: string, start = holder.processStart) => ({ id, seat: id, tier: 'cut', pid: process.pid, processStart: start, arrived });
    fs.writeFileSync(path.join(waiters, 'second.json'), JSON.stringify(entry('fixture-second', '2026-01-02T00:00:00Z')));
    fs.writeFileSync(path.join(waiters, 'first.json'), JSON.stringify(entry('fixture-first', '2026-01-01T00:00:00Z')));
    fs.writeFileSync(path.join(waiters, 'dead.json'), JSON.stringify(entry('fixture-dead', '2026-01-01T00:00:00Z', 'wrong-start')));
    const snapshot = (folder = root): unknown[] => fs.readdirSync(folder).sort().map(file => {
      const full = path.join(folder, file);
      return fs.lstatSync(full).isDirectory() ? [file, snapshot(full)] : [file, fs.readFileSync(full).toString('hex')];
    });
    const before = snapshot();
    const result = await new Promise<{ code: number | null; out: string }>((resolve, reject) => {
      const child = spawn(process.execPath, [path.join(HERE, 'gate-lock.ts'), '--status'], { env: { ...process.env, DESKPOST_GATE_LOCK_NAME: name, DESKPOST_GATE_DIR: root }, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
      let out = ''; const timer = setTimeout(() => { child.kill(); reject(Error('1814: status timed out')); }, 15000);
      child.stdout.on('data', chunk => { out += String(chunk); }); child.stderr.on('data', chunk => { out += String(chunk); });
      child.once('error', error => { clearTimeout(timer); reject(error); }); child.once('close', code => { clearTimeout(timer); resolve({ code, out }); });
    });
    equal(result.code, 0, '1814: status exits without waiting: ' + result.out);
    check(result.out.includes('gate slots: 2') && result.out.includes('fixture-holder') && result.out.includes('commit') && result.out.includes(holder.start) && result.out.includes('\"slots\":1'), '1814: status names setting, holder, tier and since: ' + result.out);
    check(result.out.includes('fixture-first') && result.out.indexOf('fixture-first') < result.out.indexOf('fixture-second') && !result.out.includes('fixture-dead'), '1814: live waiters in arrival order: ' + result.out);
    same(snapshot(), before, '1814: status leaves every gate file name and byte unchanged, including dead registration');
  } catch (error) { failures.push(`section 1814 stopped early: ${(error as Error).message}`); }
  finally { if (server.listening) await new Promise<void>(resolve => server.close(() => resolve())); fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1815. Only evidence collected after registrations can prove one dead (w18-r2).
async function section1815(): Promise<void> {
  const gate = await import('../gate-lock.ts');
  const entry = { pid: 123, processStart: 'registered-start' };
  // At the base, exercise the existing decision, including its unsafe missing-row inference.
  type Entry = {pid: number; processStart: string};
  type Rows = {pid: number; start: string}[];
  const decide: (entry: Entry, platform: string, rows: Rows, identity: string | null | undefined, ownPid: number) => boolean = gate.deadRegistration ?? ((entry, platform, rows, identity, ownPid) => {
    const start = platform === 'win32' ? rows.find(row => row.pid === entry.pid)?.start : identity;
    return platform === 'win32' ? start === undefined || !!start && start !== entry.processStart : start === null || !!start && start !== entry.processStart;
  });
  const dead = (entry: Entry, platform: string, rows: Rows, identity: string | null | undefined) => decide(entry, platform, rows, identity, process.pid);
  const self = { pid: process.pid, start: 'self-start' };
  check(!dead(entry, 'win32', [], undefined), '1815: empty table is undecidable');
  check(!dead(entry, 'win32', [{ pid: 456, start: 'other' }], undefined), '1815: table without self is undecidable');
  check(dead(entry, 'win32', [self], undefined), '1815: answered table without waiter proves death');
  check(dead(entry, 'win32', [self, { pid: 123, start: 'different' }], undefined), '1815: different start proves reuse');
  check(!dead(entry, 'win32', [self, { pid: 123, start: '' }], undefined), '1815: unreadable start is undecidable');
  check(!dead(entry, 'win32', [self, { pid: 123, start: entry.processStart }], undefined), '1815: matching start is live');
  check(dead(entry, 'linux', [], null), '1815: absent Linux process proves death');
  check(dead(entry, 'linux', [], 'different'), '1815: Linux reuse proves death');
  check(!dead(entry, 'linux', [], ''), '1815: unreadable Linux start is undecidable');
  check(!dead(entry, 'linux', [], entry.processStart), '1815: matching Linux start is live');
  check(!dead({ ...entry, processStart: '' }, 'linux', [], 'readable'), '1815: unreadable registered start is undecidable');
}

// --- 1816. Large changed selections fit the commit estimate; runners retain the rest (w18-r2).
async function section1816(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const { boundedCommitSelection, COMMIT_SELECTION_BUDGET_SECONDS } = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/gate.ts')).href);
  const { estimateSeconds } = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/section-times.mts')).href);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1816-'));
  try {
    const put = (name: string, text: string) => { const file = path.join(root, name); fs.mkdirSync(path.dirname(file), {recursive:true}); fs.writeFileSync(file, text); };
    const inventory = Array.from({length:400}, (_, i) => i + 1), own = inventory.slice(88), smoke = [1, 2, 3];
    put('kernel/test/selftest.ts', inventory.map(n => `if (selected(${n})) {}`).join('\n'));
    put('kernel/test/smoke-sections.json', JSON.stringify({schema:1, sections:Object.fromEntries(smoke.map(n => [n, 'fixture']))}));
    const times = {schema:1, from:['fixture'], sections:Object.fromEntries(inventory.map(n => [n, 10 + n % 4]))};
    put('kernel/test/section-times.json', JSON.stringify(times));
    const chosen = {all:false, sections:inventory, ownSections:own, reasons:['fixture']};
    const result = boundedCommitSelection(root, chosen, 2), ran = result.selection.sections;
    check(smoke.every(n => ran.includes(n)), '1816: smoke always selected');
    check(own.some(n => ran.includes(n)) && own.some(n => !ran.includes(n)), '1816: changed sections are bounded');
    check(estimateSeconds(ran, times, 2) <= COMMIT_SELECTION_BUDGET_SECONDS, '1816: estimate stays within budget');
    const deferred = own.filter(n => !ran.includes(n));
    check(deferred.length > 0 && deferred.every(n => result.line?.includes(String(n))), '1816: line names every deferred changed section');
    equal(result.deferred, inventory.filter(n => !ran.includes(n)).length, '1816: deferred count matches');
    const sorted = [...own].sort((a,b) => times.sections[a]! - times.sections[b]! || a-b);
    const included = sorted.filter(n => ran.includes(n));
    same(included, sorted.slice(0, included.length), '1816: shortest changed sections run first');
    const small = {...chosen, sections:own.slice(0,3), ownSections:own.slice(0,3)};
    same(boundedCommitSelection(root, small, 2).selection, small, '1816: three changed sections unchanged');
    const hugeTimes = {...times, sections:Object.fromEntries(inventory.map(n => [n, 500]))};
    put('kernel/test/section-times.json', JSON.stringify(hugeTimes));
    check(own.some(n => boundedCommitSelection(root, chosen, 2).selection.sections.includes(n)), '1816: at least one changed section even if indivisible cost exceeds budget');
    // KEPT INSTALLER SECTIONS (rp-u4, kickoffs/s248): the real map keeps sections for each installer, they exist, and no
    // bounding drops them. The names are joined so this section does not join the installers' own name search.
    const select = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/section-select.mts')).href);
    const [legacy, ...lanes] = select.sectionSources((file: string) => fs.readFileSync(path.join(PROGRAM_ROOT, file), 'utf8'));
    const realInventory = [legacy, ...lanes].flatMap((source: {text: string}) => select.sectionRanges(source.text).map((range: {section: number}) => range.section));
    const selectToolOnly = (file: string) => select.selectSections({changed:[file], selftestHunks:[], selftestText:legacy.text,
      laneSources:lanes.map((lane: {file: string; text: string}) => ({...lane, hunks:[]})), covers:{schema:1, about:'fixture', sections:{}}});
    // Name only the changed tool, with no cover claims or test hunks that could select the proofs.
    const releaseProofs: [string, number[]][] = [
      [['release-prepare', 'ts'].join('.'), [1978, 1979]],
      [['test-built-release', 'ts'].join('.'), [1978, 1979]],
      [['build-release', 'ts'].join('.'), [1979]],
    ];
    for (const [name, expected] of releaseProofs) {
      const file = `tools/${name}`;
      const picked = selectToolOnly(file);
      check(!picked.all, `1816: ${file} selects specific sections`);
      same(picked.sections.filter((n: number) => n === 1978 || n === 1979), expected, `1816: ${file} selects its release proofs`);
    }
    const keptFor = (file: string) => selectToolOnly(file);
    const installers = [['install', 'sh'].join('.'), ['install', 'ps1'].join('.')];
    const allKept = installers.flatMap(file => keptFor(file).keptSections ?? []);
    // Numbers above the frozen legacy ones (820) live in a lane file, as in the real suite.
    const guards = (numbers: number[]) => [...new Set(numbers)].sort((a, b) => a - b).map(n => `if (selected(${n})) {}`).join('\n');
    put('kernel/test/selftest.ts', guards([...inventory, ...allKept.filter(n => n <= 820)]));
    put('kernel/test/lanes/notebook-and-install.ts', guards(allKept.filter(n => n > 820)));
    for (const file of installers) {
      const picked = keptFor(file) as {all: boolean; sections: number[]; keptSections?: number[]}, kept = picked.keptSections ?? [];
      check(kept.length > 0, `1816: ${file} maps to no kept section in tools/check-map.json`);
      check(kept.every(n => realInventory.includes(n) && (picked.all || picked.sections.includes(n))), `1816: ${file} keeps sections the suite does not run: ${kept.join(', ')}`);
      // Forced bounding: every section selected, each far over budget; the fixture inventory holds these numbers.
      for (const forced of [{...chosen, all:true, sections:[], keptSections:kept}, {...chosen, keptSections:kept}]) {
        const bounded = boundedCommitSelection(root, forced, 2);
        check(kept.every(n => bounded.selection.sections.includes(n)), `1816: forced bounding dropped kept sections of ${file}: ran ${bounded.selection.sections.join(', ')}`);
        check(bounded.line?.includes(`kept: ${kept.join(', ')}`) === true, `1816: the bounded line does not name ${file}'s kept sections: ${bounded.line}`);
      }
    }
    const shKept = keptFor(['install', 'sh'].join('.')).keptSections ?? [];
    check(shKept.includes(149) && shKept.includes(1614), `1816: the shell installer keeps 149 and 1614: ${shKept.join(', ')}`);
    // Keeping sections never defers a changed section the bound would run without them (the s248 self-review's Must).
    put('kernel/test/section-times.json', JSON.stringify(times));
    const ownRan = (keptSections?: number[]) => boundedCommitSelection(root, {...chosen, keptSections}, 2).selection.sections.filter((n: number) => own.includes(n) && !allKept.includes(n));
    same(ownRan(allKept), ownRan(undefined), '1816: kept sections displace no changed section');
    let refused = '';
    try { boundedCommitSelection(root, {...chosen, keptSections:[401]}, 2); } catch (error) { refused = String(error); }
    check(!allKept.includes(401) && /keeps missing sections: 401/.test(refused), `1816: a kept section the suite lacks is refused: ${refused}`);
  } finally { fs.rmSync(root, {recursive:true, force:true}); }
}

// --- 1817. Memory sampling records the minimum and its UTC instant (w18-r2).
async function section1817(): Promise<void> {
  const path = await import('node:path'), { pathToFileURL } = await import('node:url');
  const gate = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/gate.ts')).href);
  check(typeof gate.memorySampler === 'function', '1817: memory sampler is available');
  if (typeof gate.memorySampler !== 'function') return;
  const values = [80, 50, 65, 40, 40], times = values.map((_, i) => `2026-11-14T12:00:0${i}.000Z`);
  let index = 0;
  const sampler = gate.memorySampler(() => values[index]! * 1048576, () => times[index]!);
  for (index = 1; index < values.length; index++) sampler.sample();
  same(sampler.minimum(), { free_min_mb:40, free_min_at:times[3] }, '1817: lowest reading and first time retained');
}

// --- 1818. A seated docs scan still finds deployment values in its checkout (w18-r2).
async function section1818(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const { repositoryNeutralEnv } = await import('../../src/gitenv.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1818-'));
  try {
    const repo = path.join(root, 'repo'), home = path.join(root, 'home'), library = path.join(root, 'library');
    fs.mkdirSync(path.join(home, '.library'), {recursive:true});
    fs.writeFileSync(path.join(home, '.library/identity-denylist.txt'), 'fixture-denied-value\n');
    const env = repositoryNeutralEnv({...process.env, HOME:home, USERPROFILE:home, APPDATA:home, LOCALAPPDATA:home,
      LIBRARY_WORKSPACE:'', LIBRARY_SEAT:'', LIBRARY_SEAT_CLAIM:'', LIBRARY_WORKSPACES:path.join(root, 'registry'), TEMP:root, TMP:root, TMPDIR:root});
    const cloned = spawnSync('git', ['clone', '--shared', '--quiet', PROGRAM_ROOT, repo], {env:repositoryNeutralEnv(env), encoding:'utf8', timeout:60000});
    equal(cloned.status, 0, '1818: fixture clone: ' + cloned.stderr);
    fs.mkdirSync(path.join(library, '.library'), {recursive:true});
    fs.writeFileSync(path.join(library, '.library/workspace.json'), JSON.stringify({schema:1, id:'18181818-1818-4818-8818-181818181818'}));
    const value = 'fixture-deployment-1818'; // gitleaks:allow (a value this test plants)
    fs.writeFileSync(path.join(repo, '.claude/.library-project'), value + '\n');
    fs.writeFileSync(path.join(repo, 'docs/scan-fixture.md'), '# Fixture\n\n' + value + '\n');
    const staged = spawnSync('git', ['add', 'docs/scan-fixture.md'], {cwd:repo, env:repositoryNeutralEnv(env), encoding:'utf8', timeout:30000});
    equal(staged.status, 0, '1818: stage fixture document');
    const ran = spawnSync(process.execPath, [path.join(PROGRAM_ROOT, 'tools/docs-gate.ts')], {cwd:repo,
      env:{...env, LIBRARY_WORKSPACE:library}, encoding:'utf8', timeout:120000, windowsHide:true});
    const line = ran.stdout.split(/\r?\n/).find(line => line.includes('public.no-deployment-defaults')) ?? '';
    check(line.startsWith('FAIL') && line.includes(value) && line.includes('docs/scan-fixture.md'), '1818: child finds checkout deployment value despite seated parent: ' + line + ran.stderr);
  } finally { fs.rmSync(root, {recursive:true, force:true}); }
}

// --- 1819. The real sweep reads registrations before taking its process snapshot (w19).
async function section1819(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { liveWaiters } = await import('../gate-lock.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1819-'));
  try {
    const entry = {id:'new', seat:'fixture', tier:'commit', pid:123, processStart:'new-start', arrived:'2026-01-01T00:00:00Z'};
    const file = path.join(root, 'new.json');
    let started = false;
    const arrive = () => { started = true; fs.writeFileSync(file, JSON.stringify({...entry, privateExtra:'must not escape'})); };
    const reads = {
      platform:'win32',
      readFolder: (folder: string) => { const names = fs.readdirSync(folder); if (!started) arrive(); return names; },
      processTable: async () => {
        const rows = [{pid:process.pid, parentPid:0, start:'self', command:''}];
        if (started) rows.push({pid:123, parentPid:0, start:'new-start', command:''});
        if (!started) arrive();
        return rows;
      },
      startIdentity: async () => 'new-start'
    };
    await liveWaiters(root, true, reads);
    check(fs.existsSync(file), '1819: registration arriving between reads survives the real sweep');
    const result = await liveWaiters(root, true, reads);
    same(result, [entry], '1819: result contains only the six public registration fields');
  } finally { fs.rmSync(root, {recursive:true, force:true}); }
}

// --- 1820. Every section reader refuses dispatches the runner cannot inventory (w19).
async function section1820(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const select = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/section-select.mts')).href);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1820-'));
  try {
    const legacy = 'kernel/test/selftest.ts', lane = select.laneTestPath('guards-and-tooling');
    const put = (file: string, text: string) => { fs.mkdirSync(path.dirname(path.join(root, file)), {recursive:true}); fs.writeFileSync(path.join(root, file), text); };
    const read = (file: string) => fs.existsSync(path.join(root, file)) ? fs.readFileSync(path.join(root, file), 'utf8') : null;
    const said = (run: () => unknown) => { try { run(); return ''; } catch (error) { return (error as Error).message; } };
    for (const [file, n] of [[legacy, 7], [lane, 1890]] as const) {
      put(legacy, 'if (selected(1)) {}\n'); put(lane, '');
      const declaration = `async function section${n}() {\n}\n`;
      for (const [text, label] of [
        [declaration + `if(selected(${n}))await section${n}();\n`, 'noncanonical'],
        [declaration, 'missing'],
        [declaration + `if (selected(${n})) await section${n}();\nif (selected(${n})) await section${n}();\n`, 'duplicate'],
      ]) {
        put(file, text!);
        for (const run of [() => select.sectionSources(read), () => select.suiteText(path.join(root, legacy))]) {
          const message = said(run);
          check(message.includes(path.basename(file)) && message.includes('line ') && message.includes('if (selected('), `1820: ${label} dispatch refused by file, line and correct form: ${message || 'no refusal'}`);
        }
      }
      put(file, declaration + `if (selected(${n})) await section${n}();\nif (selected(522)) await helper();\n`);
      equal(said(() => select.sectionSources(read)), '', '1820: canonical dispatch and helper without declaration accepted');
    }
  } finally { fs.rmSync(root, {recursive:true, force:true}); }
}

// --- 1821. Legacy section numbers stay frozen even when a lane range would allow them (w19).
async function section1821(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const select = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/section-select.mts')).href);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1821-'));
  try {
    const suite = path.join(root, 'kernel/test/selftest.ts'), areas = path.join(root, 'docs/areas.json');
    fs.mkdirSync(path.dirname(suite), {recursive:true}); fs.mkdirSync(path.dirname(areas), {recursive:true});
    const read = (file: string) => fs.existsSync(path.join(root, file)) ? fs.readFileSync(path.join(root, file), 'utf8') : null;
    const said = (run: () => unknown) => { try { run(); return ''; } catch (error) { return (error as Error).message; } };
    for (const [n, grandfathered, allowed] of [[820, false, true], [821, false, false], [1500, false, false], [825, true, true], [825, false, false], [1500, true, false]] as const) {
      fs.writeFileSync(suite, `async function section${n}() {\n}\nif (selected(${n})) await section${n}();\n`);
      if (grandfathered) fs.writeFileSync(areas, JSON.stringify({section_ranges:{}, grandfathered_sections:{fixture:[n]}}));
      else if (fs.existsSync(areas)) fs.unlinkSync(areas);
      for (const run of [() => select.sectionSources(read), () => select.suiteText(suite)]) {
        const message = said(run);
        check(allowed ? message === '' : message.includes('selftest.ts line 1') && message.includes(String(n)) && message.includes('lane') && message.includes('range'),
          `1821: legacy ${n}, grandfathered ${grandfathered}, allowed ${allowed}: ${message || 'no refusal'}`);
      }
    }
  } finally { fs.rmSync(root, {recursive:true, force:true}); }
}

// --- 1822. An existing areas file must supply each present lane's valid range (w19).
async function section1822(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const select = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/section-select.mts')).href);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1822-'));
  try {
    const suite = path.join(root, 'kernel/test/selftest.ts'), lane = select.laneTestPath('guards-and-tooling'), areas = path.join(root, 'docs/areas.json');
    fs.mkdirSync(path.dirname(path.join(root, lane)), {recursive:true}); fs.mkdirSync(path.dirname(areas), {recursive:true});
    fs.writeFileSync(suite, 'if (selected(1)) {}\n'); fs.writeFileSync(path.join(root, lane), '');
    const read = (file: string) => fs.existsSync(path.join(root, file)) ? fs.readFileSync(path.join(root, file), 'utf8') : null;
    const said = (run: () => unknown) => { try { run(); return ''; } catch (error) { return (error as Error).message; } };
    for (const ranges of [undefined, {}, null, {'guards-and-tooling':[1800, 1900, 1999]}, {'guards-and-tooling':[1999, 1800]}, {'guards-and-tooling':['1800', 1999]}]) {
      fs.writeFileSync(areas, JSON.stringify({section_ranges:ranges}));
      for (const run of [() => select.sectionSources(read), () => select.suiteText(suite)]) {
        const message = said(run);
        check(message.includes('guards-and-tooling') && message.includes('areas.json') && message.includes('range'),
          `1822: missing or malformed range refused with lane and file: ${message || 'no refusal'}`);
      }
    }
    fs.writeFileSync(areas, JSON.stringify({section_ranges:{'guards-and-tooling':[1800, 1999]}}));
    equal(said(() => select.sectionSources(read)), '', '1822: valid range accepted');
    fs.unlinkSync(areas);
    equal(said(() => select.suiteText(suite)), '', '1822: absent areas file preserves fixture support');
  } finally { fs.rmSync(root, {recursive:true, force:true}); }
}

// --- 1823. A section number may occur repeatedly in one source, never in two (w19).
async function section1823(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const select = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/section-select.mts')).href);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1823-'));
  try {
    const legacy = 'kernel/test/selftest.ts', lane = select.laneTestPath('guards-and-tooling');
    const put = (file: string, text: string) => { fs.mkdirSync(path.dirname(path.join(root, file)), {recursive:true}); fs.writeFileSync(path.join(root, file), text); };
    const read = (file: string) => fs.existsSync(path.join(root, file)) ? fs.readFileSync(path.join(root, file), 'utf8') : null;
    const said = (run: () => unknown) => { try { run(); return ''; } catch (error) { return (error as Error).message; } };
    put(legacy, 'async function section7() {\n}\nif (selected(7)) await section7();\n');
    for (const text of ['async function section7() {\n}\nif (selected(7)) await section7();\n', 'if (selected(7)) await helper();\n']) {
      put(lane, text);
      for (const run of [() => select.sectionSources(read), () => select.suiteText(path.join(root, legacy))]) {
        const message = said(run).replaceAll('\\', '/');
        check(message.includes(legacy) && message.includes(lane) && message.includes('section 7'),
          `1823: duplicate source refused naming number and both files: ${message || 'no refusal'}`);
      }
    }
    put(legacy, 'if (selected(208)) {\n}\nif (selected(208)) {\n}\n'); put(lane, '');
    equal(said(() => select.sectionSources(read)), '', '1823: two legacy 208 blocks in one source stay valid');
    put(lane, 'async function section1890() {\n}\nif (selected(1890)) await section1890();\n');
    equal(said(() => select.suiteText(path.join(root, legacy))), '', '1823: distinct source numbers stay valid');
  } finally { fs.rmSync(root, {recursive:true, force:true}); }
}

// --- 1824. Ownership cannot start another unit on the current branch (w19).
async function section1824(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { spawnSync } = await import('node:child_process'), { createHash } = await import('node:crypto');
  const { repositoryNeutralEnv } = await import('../../src/gitenv.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1824-'));
  try {
    const env = repositoryNeutralEnv({...process.env, HOME:root, USERPROFILE:root, APPDATA:root, LOCALAPPDATA:root,
      LIBRARY_WORKSPACE:'', LIBRARY_SEAT:'', LIBRARY_SEAT_CLAIM:'', TEMP:root, TMP:root, TMPDIR:root});
    const init = spawnSync('git', ['init', '-q', '-b', 'int/w900', root], {env:repositoryNeutralEnv(env), encoding:'utf8', timeout:30000});
    equal(init.status, 0, '1824: fixture repository initialized');
    const record = path.join(root, '.git/deskpost-owns/int%2Fw900.json');
    const run = (id: string) => {
      const file = path.join(root, 'kickoff.md'), text = `# ${id} kickoff: fixture\nOWNS PATHS:\n- \`a.ts\`\nSTAY OUT OF: none\n`;
      fs.writeFileSync(file, text);
      return spawnSync(process.execPath, [path.join(PROGRAM_ROOT, 'tools/owns.mts'), 'start', '--kickoff', file, '--sha256', createHash('sha256').update(text).digest('hex')],
        {cwd:root, env, encoding:'utf8', timeout:30000});
    };
    const wrong = run('w901'), message = wrong.stdout + wrong.stderr;
    check(wrong.status === 1 && message.includes('int/w900') && message.includes('w901'), '1824: mismatch refuses and prints both names: ' + message);
    check(!fs.existsSync(record), '1824: mismatch writes no ownership record');
    const matching = run('w900');
    equal(matching.status, 0, '1824: matching unit starts: ' + matching.stderr);
    const revised = run('w900-r2');
    equal(revised.status, 0, '1824: revision of same unit starts on its unit branch: ' + revised.stderr);
  } finally { fs.rmSync(root, {recursive:true, force:true}); }
}

// --- 1825. Failed log and diagnostic writes stay local to one section (c194).
async function section1825(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { parseOptions, runSection, runBounded } = await import('../run-parallel.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1825-'));
  const suite = path.join(root, 'fixture.ts');
  const summary = 'kernel self-test passed (1 checks).';
  try {
    fs.writeFileSync(suite, `console.log(${JSON.stringify(summary)});\n`);
    for (const mode of ['log', 'folder'] as const) {
      let refusal = '';
      try { parseOptions(['--test-log-failure', mode]); } catch (error) { refusal = String(error); }
      check(refusal.includes('--test-log-failure requires a fixture --suite'), `1825: real suite refuses ${mode}`);
      const options = parseOptions(['--suite', suite, '--test-log-failure', mode]);
      // Cancellation enters the snapshot path while the folder case still has a valid log stream.
      const signal = mode === 'folder' ? AbortSignal.abort() : new AbortController().signal;
      const sectionRoot = fs.mkdtempSync(path.join(root, 'section-'));
      const result = await runSection(options, 1, sectionRoot, signal);
      equal(result.verdict, 'FAIL', `1825: section reports ${mode} failure`);
      const errorDetail = mode === 'log' ? 'log write failed: Error: ENOENT' : 'snapshot-error.txt write failed: Error: ENOENT';
      check(result.detail.includes(errorDetail), `1825: section names ${mode} error: ${result.detail}`);
      const bounded = await runBounded({ label: mode, command: process.execPath, args: [suite], env: process.env,
        cwd: root, limit: 10_000, folder: path.join(root, `bounded-${mode}`), logFailure: mode }, signal);
      check(bounded.problem.includes(errorDetail), `1825: bounded child names ${mode} error: ${bounded.problem}`);
    }
    const signal = new AbortController().signal;
    const result = await runSection(parseOptions(['--suite', suite]), 1, root, signal);
    equal(result.verdict, 'PASS', '1825: section still passes with a writable log');
    equal(fs.readFileSync(path.join(root, '1', 'output.log'), 'utf8').trim(), summary, '1825: section log is flushed on return');
    const boundedFolder = path.join(root, 'bounded-normal');
    const bounded = await runBounded({ label: 'normal', command: process.execPath, args: [suite], env: process.env,
      cwd: root, limit: 10_000, folder: boundedFolder }, signal);
    equal(bounded.problem, '', '1825: bounded child returns without a problem with a writable log');
    equal(bounded.status, 0, '1825: bounded child passes with a writable log');
    equal(fs.readFileSync(path.join(boundedFolder, 'output.log'), 'utf8').trim(), summary, '1825: bounded log is flushed on return');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1826. A zero-value deployment scan names its uncovered configuration, retaining structural hits (w19).
async function section1826(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { spawnSync } = await import('node:child_process'), { pathToFileURL } = await import('node:url');
  const { repositoryNeutralEnv } = await import('../../src/gitenv.ts');
  const { deploymentScan } = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/scan.ts')).href);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1826-')), previous = process.cwd();
  try {
    const env = repositoryNeutralEnv({...process.env, HOME:root, USERPROFILE:root, APPDATA:root, LOCALAPPDATA:root, TEMP:root, TMP:root, TMPDIR:root});
    const init = spawnSync('git', ['init', '-q', root], {env:repositoryNeutralEnv(env), encoding:'utf8', timeout:30000});
    equal(init.status, 0, '1826: fixture repository initialized');
    fs.mkdirSync(path.join(root, 'docs')); const file = path.join(root, 'docs/probe.md');
    fs.writeFileSync(file, '# Fixture\n');
    const add = spawnSync('git', ['-C', root, 'add', 'docs/probe.md'], {env:repositoryNeutralEnv(env), encoding:'utf8', timeout:30000});
    equal(add.status, 0, '1826: fixture document tracked');
    process.chdir(root);
    const clean = deploymentScan(root);
    equal(clean.status, 'pass', '1826: zero configured values preserve clean exit status');
    check(clean.detail.includes('configured-value') && clean.detail.includes('not run') &&
      ['.library-mcp-url', '.library-project', '.library-shared-root'].every(name => clean.detail.includes(path.join(root, '.claude', name))),
      '1826: zero configured values explicitly unscanned and every missing file named: ' + clean.detail);
    fs.writeFileSync(file, '# Fixture\nhttps://deployment-fixture.test/mcp\n');
    const structural = deploymentScan(root);
    check(structural.status === 'fail' && structural.hits.some((hit: {kind: string}) => hit.kind === 'endpoint'), '1826: structural hits still fail with zero configured values');
    check(structural.detail.includes('not run'), '1826: structural failure still names configured-value gap');
    fs.mkdirSync(path.join(root, '.claude'));
    const value = 'fixture-configured-1826'; // gitleaks:allow (a value this test plants)
    fs.writeFileSync(path.join(root, '.claude/.library-project'), value);
    fs.writeFileSync(file, '# Fixture\n' + value + '\n');
    const configured = deploymentScan(root);
    check(configured.status === 'fail' && configured.hits.some((hit: {kind: string}) => hit.kind === 'configured') && !configured.detail.includes('not run'),
      '1826: configured values still scanned and reported without false uncovered claim');
  } finally { process.chdir(previous); fs.rmSync(root, {recursive:true, force:true}); }
}

// --- 1827. Real-suite scratch trees carry the frozen-number input (w19-r2).
async function section1827(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const select = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/section-select.mts')).href);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1827-'));
  try {
    fs.mkdirSync(path.join(root, 'kernel/test'), {recursive:true});
    fs.copyFileSync(path.join(PROGRAM_ROOT, 'kernel/test/selftest.ts'), path.join(root, 'kernel/test/selftest.ts'));
    fs.symlinkSync(path.join(PROGRAM_ROOT, 'tools'), path.join(root, 'tools'), process.platform === 'win32' ? 'junction' : 'dir');
    const read = (file: string) => fs.existsSync(path.join(root, file)) ? fs.readFileSync(path.join(root, file), 'utf8') : null;
    let message = ''; try { select.sectionSources(read); } catch (error) { message = (error as Error).message; }
    check(message.includes('section 825') && message.includes('frozen legacy'), '1827: missing input refuses the real suite: ' + message);
    fs.mkdirSync(path.join(root, 'docs'));
    fs.copyFileSync(path.join(PROGRAM_ROOT, 'docs/areas.json'), path.join(root, 'docs/areas.json'));
    equal(select.sectionSources(read).length, 1, '1827: copied areas input admits real legacy suite');
    check(select.suiteText(path.join(root, 'kernel/test/selftest.ts')).includes('section825'), '1827: disk reader also accepts copied input');
  } finally { fs.rmSync(root, {recursive:true, force:true}); }
}

// --- 1829. Ownership titles and every reachable section need a readable dispatch (w19-r2).
async function section1829(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { pathToFileURL } = await import('node:url'), { spawnSync } = await import('node:child_process'), { createHash } = await import('node:crypto');
  const { repositoryNeutralEnv } = await import('../../src/gitenv.ts');
  const select = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/section-select.mts')).href);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1829-'));
  try {
    const env = repositoryNeutralEnv({...process.env, HOME:root, USERPROFILE:root, APPDATA:root, LOCALAPPDATA:root,
      LIBRARY_WORKSPACE:'', LIBRARY_SEAT:'', LIBRARY_SEAT_CLAIM:'', TEMP:root, TMP:root, TMPDIR:root});
    equal(spawnSync('git', ['init', '-q', '-b', 'int/w900', root], {env:repositoryNeutralEnv(env), encoding:'utf8'}).status, 0, '1829: fixture initialized');
    const run = (title: string) => {
      const text = title + '\nOWNS PATHS:\n- `a.ts`\nSTAY OUT OF: none\n', file = path.join(root, 'kickoff.md');
      fs.writeFileSync(file, text);
      return spawnSync(process.execPath, [path.join(PROGRAM_ROOT, 'tools/owns.mts'), 'start', '--kickoff', file, '--sha256', createHash('sha256').update(text).digest('hex')], {cwd:root, env, encoding:'utf8', timeout:30000});
    };
    for (const title of ['# No unit here', '# Kickoff: w901']) {
      const ran = run(title);
      check(ran.status === 1 && (ran.stdout + ran.stderr).includes(title), '1829: missing unit refused naming title: ' + ran.stdout + ran.stderr);
    }
    for (const prefix of ['', '\uFEFF', '---\nkind: fixture\n---\n', '\uFEFF---\nkind: fixture\n---\n']) {
      const matching = run(prefix + '# w900-r2 kickoff: fixture');
      equal(matching.status, 0, '1829: matching title with optional BOM/frontmatter: ' + matching.stderr);
      const wrong = run(prefix + '# w901 kickoff: fixture');
      check(wrong.status === 1 && wrong.stderr.includes('w901'), '1829: normalized wrong title refused: ' + wrong.stderr);
    }
    const said = (text: string) => { try { select.sectionSources((file: string) => file === select.SELFTEST_PATH ? text : null); return ''; } catch (error) { return (error as Error).message; } };
    for (const declaration of ['async function section7 () {', 'function section7() {', 'function section7 () {']) {
      check(said(declaration + '\n}\n').includes('dispatch'), '1829: every declaration needs dispatch: ' + declaration);
    }
    for (const line of ['if (selected( 7)) await section7();', 'if (selected(x)) await helper();', '  if (selected(7)) await helper();']) {
      check(said(line).includes('dispatch'), '1829: unreadable or indented dispatch refused: ' + line);
    }
    equal(said('async function section7() {\n}\nif (selected(7)) await section7();\n'), '', '1829: canonical fixture remains valid');
    check(select.suiteText(path.join(PROGRAM_ROOT, 'kernel/test/selftest.ts')).includes('section1829'), '1829: real suite remains readable');
  } finally { fs.rmSync(root, {recursive:true, force:true}); }
}

// --- 1830. Whole adjacent added sections select precisely their own numbers (w19-r2).
async function section1830(): Promise<void> {
  const path = await import('node:path'), { pathToFileURL } = await import('node:url');
  const select = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/section-select.mts')).href);
  const text = ['async function section7() {', '  check(true);', '}', 'if (selected(7)) await section7();', '',
    'async function section8() {', '  check(true);', '}', 'if (selected(8)) await section8();'].join('\n');
  const run = (selftestText: string, oldCount = 0) => select.selectSections({changed:[select.SELFTEST_PATH],
    selftestText, selftestHunks:[{start:1, count:selftestText.split('\n').length, oldCount}], covers:{schema:1, about:'fixture', sections:{'7':[], '8':[]}}});
  const adjacent = run(text);
  check(!adjacent.all && JSON.stringify(adjacent.sections) === '[7,8]', '1830: two whole pure additions select exactly both: ' + adjacent.reasons.join('; '));
  check(run(text + '\nconst shared = true;').all, '1830: one stray shared line selects every section');
  check(run(text, 1).all, '1830: replaced multi-section hunk retains whole-suite fallback');
}

// --- 1832. The hook retains its original scanner path across removal of an installed shim folder (w19-r3).
async function section1832(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { spawnSync } = await import('node:child_process'), { pathToFileURL } = await import('node:url');
  const { repositoryNeutralEnv } = await import('../../src/gitenv.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1832-'));
  try {
    const bin = path.join(root, 'bin'); fs.mkdirSync(bin);
    const standin = path.join(bin, process.platform === 'win32' ? 'gitleaks.exe' : 'gitleaks');
    fs.copyFileSync(process.execPath, standin); fs.chmodSync(standin, 0o755);
    fs.writeFileSync(path.join(bin, 'deskpost'), '# fixture shim\n');
    const stub = path.join(root, 'stub.mjs');
    fs.writeFileSync(stub, "if(process.argv[0].includes('gitleaks')) { if(process.argv.some(a=>a.endsWith('version'))) console.log('8.30.2'); process.exit(0); }\n");
    const env = repositoryNeutralEnv({...process.env, HOME:root, USERPROFILE:root, APPDATA:root, LOCALAPPDATA:root,
      TEMP:root, TMP:root, TMPDIR:root, DESKPOST_GITLEAKS:'', PATH:bin + path.delimiter + process.env.PATH,
      NODE_OPTIONS:'--import=' + pathToFileURL(stub).href});
    const hook = fs.readFileSync(path.join(PROGRAM_ROOT, '.githooks/pre-commit'), 'utf8');
    const block = hook.slice(hook.indexOf('set -f'), hook.indexOf('set +f') + 'set +f'.length);
    const retained = spawnSync('sh', ['-c', block + '\nprintf "%s" "$DESKPOST_GITLEAKS"'], {cwd:root, env, encoding:'utf8', timeout:30000});
    equal(retained.status, 0, '1832: hook environment step runs: ' + retained.stderr);
    // Shell paths use / even when Node was launched on Windows.
    check(retained.stdout.replaceAll('\\', '/').endsWith('/bin/gitleaks') || retained.stdout.replaceAll('\\', '/').endsWith('/bin/gitleaks.exe'),
      '1832: hook resolves scanner before dropping shim folder: ' + retained.stdout);
    const run = (scanner: string) => spawnSync(process.execPath, [path.join(PROGRAM_ROOT, 'tools/staged-secrets.mts')], {
      cwd:root, env:{...env, PATH:path.join(root, 'absent'), DESKPOST_GITLEAKS:scanner}, encoding:'utf8', timeout:30000});
    const good = run(retained.stdout);
    check(good.status === 0 && good.stdout.includes('staged secrets: no leaks found (gitleaks 8.30.2)'), '1832: retained scanner runs: ' + good.stdout + good.stderr);
    const absent = run('');
    check(absent.status === 0 && absent.stdout.includes('WARN gitleaks is not installed'), '1832: empty variable and missing PATH still warn: ' + absent.stdout + absent.stderr);
  } finally { fs.rmSync(root, {recursive:true, force:true}); }
}

// --- 1833. Section readers explain a missing local TypeScript package and read the installed suite (w19-r3).
async function section1833(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { pathToFileURL } = await import('node:url');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1833-'));
  try {
    fs.mkdirSync(path.join(root, 'tools')); fs.mkdirSync(path.join(root, 'kernel/node_modules'), {recursive:true});
    for (const name of ['section-select.mts', 'check-map.json']) fs.copyFileSync(path.join(PROGRAM_ROOT, 'tools', name), path.join(root, 'tools', name));
    const copied = await import(pathToFileURL(path.join(root, 'tools/section-select.mts')).href);
    let message = ''; try { copied.sectionSources((file: string) => file === copied.SELFTEST_PATH ? 'if (selected(1)) {}\n' : null); } catch (error) { message = (error as Error).message; }
    check(message.includes('kernel/node_modules/typescript') && message.includes('npm ci') && message.includes('kernel/'), '1833: missing package names path and remedy: ' + message);
    const real = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/section-select.mts')).href);
    check(real.suiteText(path.join(PROGRAM_ROOT, real.SELFTEST_PATH)).includes('section1833'), '1833: installed package reads real suite');
    check(!fs.readFileSync(path.join(root, 'tools/section-select.mts'), 'utf8').includes("process.getBuiltinModule("), '1833: reader does not require the Node 22.3 builtin API');
  } finally { fs.rmSync(root, {recursive:true, force:true}); }
}

// --- 1834. Dispatch declarations and counts come from syntax, never template examples (w19-r3).
async function section1834(): Promise<void> {
  const path = await import('node:path'), { pathToFileURL } = await import('node:url');
  const select = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/section-select.mts')).href);
  const said = (text: string) => { try { select.sectionSources((file: string) => file === select.SELFTEST_PATH ? text : null); return ''; } catch (error) { return (error as Error).message; } };
  const declaration = 'async function section7() {\n}\n', dispatch = 'if (selected(7)) await section7();\n';
  const example = 'const example = `\n' + dispatch + '`;\n';
  check(said(declaration + example).includes('0 dispatch'), '1834: example is not an executing dispatch');
  equal(said(declaration + example + dispatch), '', '1834: example beside real dispatch is not a duplicate');
  equal(said('const example = `\n' + declaration + '`;\n'), '', '1834: example is not a declaration');
  check(said(declaration + dispatch + dispatch).includes('2 dispatch'), '1834: two real dispatches still refuse');
  check(select.suiteText(path.join(PROGRAM_ROOT, select.SELFTEST_PATH)).includes('section1834'), '1834: real suite remains readable');
}

// --- 1835. Mid-line dispatches refuse, ownership stores normalized titles, and repeat reads reuse syntax (w19-r3).
async function section1835(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { pathToFileURL } = await import('node:url'), { spawnSync } = await import('node:child_process'), { createHash } = await import('node:crypto');
  const { repositoryNeutralEnv } = await import('../../src/gitenv.ts');
  const select = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/section-select.mts')).href);
  const text = 'async function section7() {\n}\nif (other) {\n} else if (selected( 7)) await section7();\n';
  let message = ''; try { select.sectionSources((file: string) => file === select.SELFTEST_PATH ? text : null); } catch (error) { message = (error as Error).message; }
  check(message.includes('line 4') && message.includes('write the dispatch'), '1835: mid-line spelling refusal names correct form: ' + message);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1835-'));
  try {
    const env = repositoryNeutralEnv({...process.env, HOME:root, USERPROFILE:root, APPDATA:root, LOCALAPPDATA:root, TEMP:root, TMP:root, TMPDIR:root});
    equal(spawnSync('git', ['init', '-q', '-b', 'int/w900', root], {env:repositoryNeutralEnv(env), encoding:'utf8'}).status, 0, '1835: initialize ownership fixture');
    for (const prefix of ['\uFEFF', '---\nkind: fixture\n---\n', '\uFEFF---\nkind: fixture\n---\n']) {
      const body = prefix + '# w900-r3 kickoff: normalized\nOWNS PATHS:\n- `a.ts`\nSTAY OUT OF: none\n', file = path.join(root, 'kickoff.md');
      fs.writeFileSync(file, body);
      const ran = spawnSync(process.execPath, [path.join(PROGRAM_ROOT, 'tools/owns.mts'), 'start', '--kickoff', file, '--sha256', createHash('sha256').update(body).digest('hex')], {cwd:root, env, encoding:'utf8', timeout:30000});
      equal(ran.status, 0, '1835: normalized kickoff starts: ' + ran.stderr);
      equal(JSON.parse(fs.readFileSync(path.join(root, '.git/deskpost-owns/int%2Fw900.json'), 'utf8')).kickoff_title, '# w900-r3 kickoff: normalized', '1835: stored title is normalized');
    }
    // Use a fresh module instance so its first read really is cold in this worker.
    const cold = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/section-select.mts')).href + '?1835');
    const suite = path.join(PROGRAM_ROOT, cold.SELFTEST_PATH);
    const before = cold.dispatchParseCount;
    cold.suiteText(suite);
    const after = cold.dispatchParseCount;
    check(after > before, '1835: the first suite read parses source');
    cold.suiteText(suite);
    equal(cold.dispatchParseCount, after, '1835: the repeated suite read adds no parses');
  } finally { fs.rmSync(root, {recursive:true, force:true}); }
}

// --- 1836. Real git append hunks select only the two newly added sections (w19-r3).
async function section1836(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { spawnSync } = await import('node:child_process'), { pathToFileURL } = await import('node:url');
  const { repositoryNeutralEnv } = await import('../../src/gitenv.ts');
  const select = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/section-select.mts')).href);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1836-'));
  try {
    const env = repositoryNeutralEnv({...process.env, HOME:root, USERPROFILE:root, APPDATA:root, LOCALAPPDATA:root, TEMP:root, TMP:root, TMPDIR:root});
    const git = (...args: string[]) => spawnSync('git', ['-c', 'user.name=fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'core.autocrlf=false', ...args], {cwd:root, env:repositoryNeutralEnv(env), encoding:'utf8', timeout:30000});
    equal(git('init', '-q', '-b', 'fixture').status, 0, '1836: initialize fixture');
    const lane = select.laneTestPath('guards-and-tooling'), file = path.join(root, lane);
    fs.mkdirSync(path.dirname(file), {recursive:true});
    const section = (n: number) => 'async function section' + n + '() {\n  check(true);\n}\n';
    const base = section(1880) + '\nexport async function runLane(h) {\nif (selected(1880)) await section1880();\n}\n';
    const next = base.replace('if (selected(1880)) await section1880();\n}', 'if (selected(1880)) await section1880();\nif (selected(1881)) await section1881();\nif (selected(1882)) await section1882();\n}') + '\n' + section(1881) + '\n' + section(1882);
    fs.writeFileSync(file, base); git('add', '.'); equal(git('commit', '-qm', 'base').status, 0, '1836: commit base');
    fs.writeFileSync(file, next); git('add', '.'); equal(git('commit', '-qm', 'append two sections').status, 0, '1836: commit append');
    const diff = git('diff', '-U0', 'HEAD^', 'HEAD', '--', lane);
    equal(diff.status, 0, '1836: real git diff');
    const hunks = select.parseHunks(diff.stdout);
    check(hunks.length > 0 && hunks.every((h: {oldCount: number}) => h.oldCount === 0), '1836: real append is pure addition');
    check(hunks.some((h: {start: number; count: number}) => next.split('\n').slice(h.start - 1, h.start + h.count - 1).includes('}') && next.split('\n')[h.start + h.count - 1] === '}'), '1836: git aligns an existing closing brace after the added hunk');
    const result = select.selectSections({changed:[lane], selftestText:'', selftestHunks:[], covers:{schema:1, about:'fixture', sections:{'1880':[], '1881':[], '1882':[]}}, laneSources:[{file:lane, text:next, hunks}]});
    same(result.sections, [1881,1882], '1836: real append selects exactly two new sections: ' + result.reasons.join('; '));
    check(!result.all, '1836: real append avoids whole suite');
    console.log('1836 real diff: ' + diff.stdout);
  } finally { fs.rmSync(root, {recursive:true, force:true}); }
}

// --- 1837. A replacement spanning sections remains conservative; pure additions stay precise (w19-r3).
async function section1837(): Promise<void> {
  const path = await import('node:path'), { pathToFileURL } = await import('node:url');
  const select = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/section-select.mts')).href);
  const text = 'async function section7() {\n  check(true);\n}\n\nasync function section8() {\n  check(true);\n}\n';
  for (const file of [select.SELFTEST_PATH, select.laneTestPath('guards-and-tooling')]) {
    const run = (oldCount: number) => select.selectSections({changed:[file], selftestText:file === select.SELFTEST_PATH ? text : '', selftestHunks:file === select.SELFTEST_PATH ? [{start:2,count:5,oldCount}] : [],
      covers:{schema:1,about:'fixture',sections:{'7':[],'8':[]}}, laneSources:file === select.SELFTEST_PATH ? [] : [{file,text,hunks:[{start:2,count:5,oldCount}]}]});
    const replaced = run(1);
    check(replaced.all && replaced.reasons.some((reason: string) => reason.includes('replaces lines across')), '1837: old side may have held a helper: ' + replaced.reasons.join('; '));
    const added = run(0);
    check(!added.all, '1837: same new side as pure addition stays precise');
    same(added.sections, [7,8], '1837: both added section ranges selected');
  }
}

// --- 1838. Lane readers follow the areas-file order and discover an added lane immediately (w19-r3).
async function section1838(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { pathToFileURL } = await import('node:url');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1838-'));
  try {
    fs.mkdirSync(path.join(root, 'tools')); fs.mkdirSync(path.join(root, 'docs')); fs.mkdirSync(path.join(root, 'kernel'));
    fs.symlinkSync(path.join(PROGRAM_ROOT, 'kernel/node_modules'), path.join(root, 'kernel/node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
    for (const name of ['section-select.mts', 'check-map.json']) fs.copyFileSync(path.join(PROGRAM_ROOT, 'tools', name), path.join(root, 'tools', name));
    const areas = JSON.parse(fs.readFileSync(path.join(PROGRAM_ROOT, 'docs/areas.json'), 'utf8'));
    areas.section_ranges['fixture-lane'] = [1900,1999];
    fs.writeFileSync(path.join(root, 'docs/areas.json'), JSON.stringify(areas));
    const copied = await import(pathToFileURL(path.join(root, 'tools/section-select.mts')).href);
    same([...copied.LANES], Object.keys(areas.section_ranges), '1838: LANES follows configured section-range order including new lane');
    const lane = copied.laneTestPath('fixture-lane');
    const laneText = 'async function section1900() {\n}\nif (selected(1900)) await section1900();\n';
    const sources = copied.sectionSources((file: string) => file === copied.SELFTEST_PATH ? 'if (selected(1)) {}\n' : file === 'docs/areas.json' ? JSON.stringify(areas) : file === lane ? laneText : null);
    check(sources.some((source: {file: string}) => source.file === lane), '1838: sectionSources reads new lane without a separate guard update');
    fs.mkdirSync(path.dirname(path.join(root, lane)), {recursive:true});
    fs.writeFileSync(path.join(root, lane), laneText); fs.writeFileSync(path.join(root, copied.SELFTEST_PATH), 'if (selected(1)) {}\n');
    check(copied.suiteSources(path.join(root, copied.SELFTEST_PATH)).some((source: {file: string}) => source.file.replaceAll('\\', '/').endsWith(lane)), '1838: disk suite reader sees new lane');
    const claim = copied.laneCoversPath('fixture-lane');
    check(copied.coversFiles((file: string) => file === 'docs/areas.json' ? JSON.stringify(areas) : file === copied.COVERS_PATH || file === claim ? '{"schema":1,"sections":{}}' : null).some((part: {file: string}) => part.file === claim), '1838: claim reader sees new lane');
  } finally { fs.rmSync(root, {recursive:true, force:true}); }
}

// --- 1831. The shared ownership fixture derives its default title from the current branch (w19-r3).
async function section1831(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { spawnSync } = await import('node:child_process'), { createHash } = await import('node:crypto');
  const { repositoryNeutralEnv } = await import('../../src/gitenv.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1831-'));
  try {
    const env = repositoryNeutralEnv({...process.env, HOME:root, USERPROFILE:root, APPDATA:root, LOCALAPPDATA:root, TEMP:root, TMP:root, TMPDIR:root});
    const git = (...args: string[]) => spawnSync('git', args, {cwd:root, env:repositoryNeutralEnv(env), encoding:'utf8', timeout:30000});
    equal(git('init', '-q', '-b', 'int/c902').status, 0, '1831: initialize fixture');
    const source = fs.readFileSync(path.join(PROGRAM_ROOT, 'kernel/test/selftest.ts'), 'utf8');
    const expression = /const start = \(patterns: string\[\], title = (.*?)\) => \{/.exec(source)![1]!;
    const defaultTitle = () => new Function('git', 'return ' + expression)((...args: string[]) => git(...args).stdout.trim());
    const run = (title: string) => {
      const text = title + '\nOWNS PATHS:\n- `a.ts`\nSTAY OUT OF: none\n', file = path.join(root, 'kickoff.md');
      fs.writeFileSync(file, text);
      return spawnSync(process.execPath, [path.join(PROGRAM_ROOT, 'tools/owns.mts'), 'start', '--kickoff', file, '--sha256', createHash('sha256').update(text).digest('hex')], {cwd:root, env, encoding:'utf8', timeout:30000});
    };
    for (const branch of ['int/c902', 'dev/w1-r2']) {
      equal(git('symbolic-ref', 'HEAD', 'refs/heads/' + branch).status, 0, '1831: set branch');
      const title = defaultTitle();
      equal(title, '# ' + branch.split('/')[1] + ' kickoff: fixture', '1831: default names current branch including revision');
      const started = run(title);
      equal(started.status, 0, '1831: matching default starts: ' + started.stderr);
      const wrong = run('# c999 kickoff: fixture');
      check(wrong.status === 1 && wrong.stderr.includes('c999'), '1831: another unit still refuses: ' + wrong.stderr);
    }
  } finally { fs.rmSync(root, {recursive:true, force:true}); }
}

// --- 1839. w22 row 1: guard boundary regression.
async function section1839(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'w22-guard-')));
  try {
    const temp = path.join(root, 'temp'); fs.mkdirSync(temp);
    const env = { LIBRARY_WORKSPACES: path.join(root, 'registry'), LIBRARY_WORKSPACE: '', LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '', TEMP: temp, TMP: temp, TMPDIR: temp };
    const lib = path.join(root, 'lib');
    equal(runCli(['init', lib], { cwd: root, env }).exit, 0, 'w22: fixture init');
    const desk = path.join(lib, '.claude', 'seats', 'first'); fs.mkdirSync(desk, { recursive: true });
    fs.writeFileSync(path.join(desk, '.open-books'), 'shelf/open\nbooks/open\n');
    fs.writeFileSync(path.join(desk, '.open-projects'), 'projects/one\nprojects/two\n');
    for (const folder of ['shelf/open', 'shelf/closed', 'collection/books/open', 'collection/books/closed', 'collection/projects/one', 'collection/projects/two', 'collection/projects/closed']) fs.mkdirSync(path.join(lib, folder), { recursive: true });
    const hook = (verb: string, tool_name: string, tool_input: Record<string, unknown>) => runCli(['hook', verb, '--workspace', lib, '--seat', 'first'], { cwd: lib, env, input: JSON.stringify({ tool_name, tool_input }) }).stdout;
    const shell = (command: string) => hook('shell-shelf-read', 'Bash', { command });
    const read = (file_path: string) => hook('shelf-read', 'Read', { file_path });
    const glob = (pattern: string) => hook('shelf-read', 'Glob', { pattern });
    const denied = (answer: string, words: string[], label: string) => check(answer.includes('"permissionDecision":"deny"') && words.every(word => answer.includes(word)), `${label}: ${answer || '(allowed)'}`);
    const allowed = (answer: string, label: string) => equal(answer.trim(), '', label);
    for (const [target, kind, slug] of [
      ['shelf/missing/wiki/p.md', 'Shelf Book', 'missing'],
      ['collection/books/missing/wiki/p.md', 'collection Book', 'missing'],
      ['collection/projects/missing/_project.md', 'Project Hub', 'missing'],
      ['collection/books/README', 'collection Book', 'readme'],
    ]) for (const answer of [read(target!), shell(`cat ${target}`)]) denied(answer, [`No ${kind} named '${slug}' is in this Library`, 'deskpost browse'], '1839: missing root');
    for (const target of ['shelf/closed/wiki/p.md', 'collection/books/closed/wiki/p.md', 'collection/projects/closed/_project.md']) for (const answer of [read(target), shell(`cat ${target}`)]) denied(answer, ['is closed'], '1839: real closed root');
    for (const target of ['shelf/open/wiki/p.md', 'collection/books/open/wiki/p.md', 'collection/projects/one/_project.md']) {
      allowed(read(target), '1839: open root through Read');
      const output = JSON.parse(shell(`cat ${target}`) || '{}').hookSpecificOutput;
      const reader = target.startsWith('collection/projects/') ? 'read_open_project_page' : 'read_open_book_page';
      check(output?.hookEventName === 'PreToolUse' && output?.permissionDecision === undefined &&
        output?.additionalContext?.includes(reader), '1839: open root through shell advises ' + reader);
    }
    denied(shell('cat shelf/missing/wiki/p.md'), ['file tool', 'pass', 'path'], '1839: text remedy');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1840. w22 row 2: guard boundary regression.
async function section1840(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'w22-guard-')));
  try {
    const temp = path.join(root, 'temp'); fs.mkdirSync(temp);
    const env = { LIBRARY_WORKSPACES: path.join(root, 'registry'), LIBRARY_WORKSPACE: '', LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '', TEMP: temp, TMP: temp, TMPDIR: temp };
    const lib = path.join(root, 'lib');
    equal(runCli(['init', lib], { cwd: root, env }).exit, 0, 'w22: fixture init');
    const desk = path.join(lib, '.claude', 'seats', 'first'); fs.mkdirSync(desk, { recursive: true });
    fs.writeFileSync(path.join(desk, '.open-books'), 'shelf/open\nbooks/open\n');
    fs.writeFileSync(path.join(desk, '.open-projects'), 'projects/one\nprojects/two\n');
    for (const folder of ['shelf/open', 'shelf/closed', 'collection/books/open', 'collection/books/closed', 'collection/projects/one', 'collection/projects/two', 'collection/projects/closed']) fs.mkdirSync(path.join(lib, folder), { recursive: true });
    const hook = (verb: string, tool_name: string, tool_input: Record<string, unknown>) => runCli(['hook', verb, '--workspace', lib, '--seat', 'first'], { cwd: lib, env, input: JSON.stringify({ tool_name, tool_input }) }).stdout;
    const shell = (command: string) => hook('shell-shelf-read', 'Bash', { command });
    const read = (file_path: string) => hook('shelf-read', 'Read', { file_path });
    const glob = (pattern: string) => hook('shelf-read', 'Glob', { pattern });
    const denied = (answer: string, words: string[], label: string) => check(answer.includes('"permissionDecision":"deny"') && words.every(word => answer.includes(word)), `${label}: ${answer || '(allowed)'}`);
    const allowed = (answer: string, label: string) => equal(answer.trim(), '', label);
    const outside = path.join(root, 'scratch'); fs.mkdirSync(outside);
    for (const verb of ['cd', 'pushd', 'Set-Location']) {
      allowed(shell(`${verb} "${outside}" && cat collection/projects/closed/_project.md`), '1840: relative read outside');
      allowed(shell(`${verb} "${outside}" && echo hi > notebook/topic/page.md`), '1840: relative write outside');
      allowed(shell(`${verb} "${outside}" && cat shelf/closed/wiki/p.md`), '1840: Shelf read outside');
      allowed(shell(`${verb} "${outside}" && echo hi > internal/y`), '1840: internal write outside');
    }
    for (const command of [
      `cd "${lib}" && cat collection/projects/closed/_project.md`,
      `cd "${lib}" && echo hi > notebook/topic/page.md`,
      `cd "${outside}" && cd "${lib}" && cat collection/projects/closed/_project.md`,
      `cd "${outside}" && "cd" "${lib}" && cat collection/projects/closed/_project.md`,
      `cd "${outside}" && cd "${lib}" && echo hi > notebook/topic/page.md`,
      `cd "${outside}" && cat "${path.join(lib, 'collection/projects/closed/_project.md')}"`,
      `cd "${outside}" && echo hi > "${path.join(lib, 'internal/y')}"`,
      `cd "${path.join(root, 'absent')}" || Set-Content internal/w22-witness x`,
      `cd "${path.join(root, 'absent')}" || cat collection/projects/closed/_project.md`,
      ...[';', '|', '&', '\n'].map(separator => `cd "${outside}" ${separator} cat collection/projects/closed/_project.md`),
    ]) denied(shell(command), [], '1840: still guarded');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1841. w22 row 3: guard boundary regression.
async function section1841(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'w22-guard-')));
  try {
    const temp = path.join(root, 'temp'); fs.mkdirSync(temp);
    const env = { LIBRARY_WORKSPACES: path.join(root, 'registry'), LIBRARY_WORKSPACE: '', LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '', TEMP: temp, TMP: temp, TMPDIR: temp };
    const lib = path.join(root, 'lib');
    equal(runCli(['init', lib], { cwd: root, env }).exit, 0, 'w22: fixture init');
    const desk = path.join(lib, '.claude', 'seats', 'first'); fs.mkdirSync(desk, { recursive: true });
    fs.writeFileSync(path.join(desk, '.open-books'), 'shelf/open\nbooks/open\n');
    fs.writeFileSync(path.join(desk, '.open-projects'), 'projects/one\nprojects/two\n');
    for (const folder of ['shelf/open', 'shelf/closed', 'collection/books/open', 'collection/books/closed', 'collection/projects/one', 'collection/projects/two', 'collection/projects/closed']) fs.mkdirSync(path.join(lib, folder), { recursive: true });
    const hook = (verb: string, tool_name: string, tool_input: Record<string, unknown>) => runCli(['hook', verb, '--workspace', lib, '--seat', 'first'], { cwd: lib, env, input: JSON.stringify({ tool_name, tool_input }) }).stdout;
    const shell = (command: string) => hook('shell-shelf-read', 'Bash', { command });
    const read = (file_path: string) => hook('shelf-read', 'Read', { file_path });
    const glob = (pattern: string) => hook('shelf-read', 'Glob', { pattern });
    const denied = (answer: string, words: string[], label: string) => check(answer.includes('"permissionDecision":"deny"') && words.every(word => answer.includes(word)), `${label}: ${answer || '(allowed)'}`);
    const allowed = (answer: string, label: string) => equal(answer.trim(), '', label);
    const outside = path.join(root, 'copy.json');
    allowed(shell(`mkdir -p "${path.join(root, 'scratch/x')}"; grep -c train internal/notebook-layout.json`), '1841: read after independent write');
    for (const verb of ['cp', 'copy', 'xcopy', 'robocopy', 'Copy-Item', 'install']) {
      if (verb === 'robocopy') denied(shell(`${verb} internal/notebook-layout.json "${outside}"`), [], '1841: unrecognised robocopy source');
      else allowed(shell(`${verb} internal/notebook-layout.json "${outside}"`), '1841: copy source ' + verb);
      denied(shell(`${verb} "${outside}" internal/y`), ['internal/y'], '1841: copy destination ' + verb);
    }
    allowed(shell(`Copy-Item -Path internal/notebook-layout.json -Destination "${outside}"`), '1841: named outside destination');
    allowed(shell(`cp -r internal/notebook-layout.json "${outside}"`), '1841: recursive outside destination');
    allowed(shell(`xcopy /Y internal\\notebook-layout.json "${outside}"`), '1841: switch outside destination');
    for (const command of [
      'cp -t internal/y source.txt', 'install -t internal/y source.txt',
      'cp --target-directory=internal/y source.txt', 'robocopy source internal/y witness.txt',
      'Copy-Item -Destination:internal/y -Path source.txt', 'Copy-Item source.txt -Dest internal/y',
      'pwsh -NoProfile -Command "Set-Content internal/y x"', 'cmd /d /c copy source.txt internal/y',
      'command cp source.txt internal/y',
    ]) {
      denied(shell(command), ['internal/y'], '1841: uncertain copy or wrapper retains protection');
      allowed(shell(command.replace('internal/y', outside)), '1841: outside target inverse');
    }
    for (const command of [
      `mv internal/x "${outside}"`, 'echo x > internal/y', 'mkdir x && touch internal/y',
      'Copy-Item -Path a -Destination internal/y', 'cp a notebook/other/topic/page.md',
      'mkdir x || touch internal/y', 'printf x | tee internal/y', 'mkdir x\ntouch internal/y',
      'touch "internal/file with spaces"', 'cp a internal/y 2>log', 'cp a internal/./y',
      'xcopy a internal/y /E', 'copy a internal/y /Y', 'robocopy a internal/y /R:1',
    ]) denied(shell(command), [], '1841: still a write');
    denied(shell(`echo 'mkdir; cp internal/x' && cat internal/notebook-layout.json`), [], '1841: quoted write retains protection');
      const note = 'Settled: move the record to internal/train (done)';
      for (const command of [
        `deskpost letters close notes/x --note "${note}"`,
        `deskpost letters close notes/x --note '${note}'`,
        `deskpost letters close notes/x --note="${note}"`,
        `library letters close notes/x --note "${note}"`,
        'deskpost letters close notes/x --note "moved -> internal/train"',
        `& 'D:\\dev\\Deskpost\\current\\bin\\library.exe' letters close notes/x --note "copy internal/y here"`,
      ]) allowed(shell(command), '1841: text option: ' + command);
      for (const option of ['title', 'body', 'content', 'match-text', 'subject', 'purpose', 'line']) {
        allowed(shell(`./deskpost.cmd hub edit x --${option} "${note}" --note "copy internal/y"`), '1841: multiple text options: ' + option);
      }

      for (const command of [
        'deskpost desk > internal/x.txt', 'deskpost desk > "internal/x.txt"',
        'deskpost letters close notes/x --note "a"; cp a.txt internal/y', 'deskpost desk | tee internal/y',
        'deskpost letters close notes/x --note "$(cp a.txt internal/y)"',
        'deskpost letters close notes/x --note "`cp a.txt internal/y`"',
        'deskpost letters close notes/x --note "a" $(cp a.txt "internal/y")',
        'deskpost letters close notes/x --note "a" <(cp a.txt internal/y)',
        'deskpost letters close notes/x --note "a" >(cp a.txt internal/y)',
        'deskpost letters close notes/x --note (cp a.txt internal/y)',
        'deskpost letters close notes/x --note @(cp a.txt internal/y)',
        'deskpost letters close notes/x --note @{a= cp a.txt internal/y}',
        'deskpost letters close notes/x --note "copy internal/y" <<EOF\n$(cp a.txt internal/y)\nEOF',
        'deskpost letters close notes/x --note\ncp a.txt internal/y',
        'deskpost letters close notes/x --note "a" cp a.txt internal/y',
        'deskpost letters close notes/x --note "a" cp a.txt --content-path "internal/y"',
        'deskpost letters close notes/x --note "a" > "internal/y"',
        "bash -c 'cp a.txt internal/y'",
      ]) denied(shell(command), ['internal/'], '1841: write stays guarded: ' + command);

      const setup = 'deskpost setup --plan p --out "internal/y" --note ';
      const plain = shell(setup + 'plain');
      allowed(plain, '1841: setup with plain note');
      equal(shell(setup + '"copy"'), plain, '1841: setup treats note as plain text');
      equal(shell('deskpost setup --plan p --note "please copy" --out "internal/y"'), plain, '1841: setup note before output');
      equal(shell('deskpost setup --plan p --out "internal/y" --note="please copy"'), plain, '1841: setup attached note');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1842. w22 row 4: guard boundary regression.
async function section1842(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'w22-guard-')));
  try {
    const temp = path.join(root, 'temp'); fs.mkdirSync(temp);
    const env = { LIBRARY_WORKSPACES: path.join(root, 'registry'), LIBRARY_WORKSPACE: '', LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '', TEMP: temp, TMP: temp, TMPDIR: temp };
    const lib = path.join(root, 'lib');
    equal(runCli(['init', lib], { cwd: root, env }).exit, 0, 'w22: fixture init');
    const desk = path.join(lib, '.claude', 'seats', 'first'); fs.mkdirSync(desk, { recursive: true });
    fs.writeFileSync(path.join(desk, '.open-books'), 'shelf/open\nbooks/open\n');
    fs.writeFileSync(path.join(desk, '.open-projects'), 'projects/one\nprojects/two\n');
    for (const folder of ['shelf/open', 'shelf/closed', 'collection/books/open', 'collection/books/closed', 'collection/projects/one', 'collection/projects/two', 'collection/projects/closed']) fs.mkdirSync(path.join(lib, folder), { recursive: true });
    const hook = (verb: string, tool_name: string, tool_input: Record<string, unknown>) => runCli(['hook', verb, '--workspace', lib, '--seat', 'first'], { cwd: lib, env, input: JSON.stringify({ tool_name, tool_input }) }).stdout;
    const shell = (command: string) => hook('shell-shelf-read', 'Bash', { command });
    const read = (file_path: string) => hook('shelf-read', 'Read', { file_path });
    const glob = (pattern: string) => hook('shelf-read', 'Glob', { pattern });
    const denied = (answer: string, words: string[], label: string) => check(answer.includes('"permissionDecision":"deny"') && words.every(word => answer.includes(word)), `${label}: ${answer || '(allowed)'}`);
    const allowed = (answer: string, label: string) => equal(answer.trim(), '', label);
    for (const command of ['ls collection/projects/', "cat <<EOF\ncollection/projects/\nEOF"]) denied(shell(command), ['deskpost browse', 'file tool'], '1842: span remedy');
    const text = hook('computer-use', 'Bash', { command: "printf '%s' '--computer-use on' > note.md" });
    denied(text, ['file editor', 'pass the file by path'], '1842: computer-use text remedy');
    allowed(hook('computer-use', 'Bash', { command: 'deskpost seat settings first --computer-use off' }), '1842: explicit off');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1843. w22 row 5: guard boundary regression.
async function section1843(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'w22-guard-')));
  try {
    const temp = path.join(root, 'temp'); fs.mkdirSync(temp);
    const env = { LIBRARY_WORKSPACES: path.join(root, 'registry'), LIBRARY_WORKSPACE: '', LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '', TEMP: temp, TMP: temp, TMPDIR: temp };
    const lib = path.join(root, 'lib');
    equal(runCli(['init', lib], { cwd: root, env }).exit, 0, 'w22: fixture init');
    const desk = path.join(lib, '.claude', 'seats', 'first'); fs.mkdirSync(desk, { recursive: true });
    fs.writeFileSync(path.join(desk, '.open-books'), 'shelf/open\nbooks/open\n');
    fs.writeFileSync(path.join(desk, '.open-projects'), 'projects/one\nprojects/two\n');
    for (const folder of ['shelf/open', 'shelf/closed', 'collection/books/open', 'collection/books/closed', 'collection/projects/one', 'collection/projects/two', 'collection/projects/closed']) fs.mkdirSync(path.join(lib, folder), { recursive: true });
    const hook = (verb: string, tool_name: string, tool_input: Record<string, unknown>) => runCli(['hook', verb, '--workspace', lib, '--seat', 'first'], { cwd: lib, env, input: JSON.stringify({ tool_name, tool_input }) }).stdout;
    const shell = (command: string) => hook('shell-shelf-read', 'Bash', { command });
    const read = (file_path: string) => hook('shelf-read', 'Read', { file_path });
    const glob = (pattern: string) => hook('shelf-read', 'Glob', { pattern });
    const denied = (answer: string, words: string[], label: string) => check(answer.includes('"permissionDecision":"deny"') && words.every(word => answer.includes(word)), `${label}: ${answer || '(allowed)'}`);
    const allowed = (answer: string, label: string) => equal(answer.trim(), '', label);
    allowed(shell("rg -n word -g '!collection/books/closed/**' ."), '1843: collection exclusion');
    for (const command of ["rg -g 'collection/books/closed/**' word .", "cat -g '!collection/books/closed/**'", "rg -g '!collection/books/closed/$(cat x)' word ."]) denied(shell(command), [], '1843: real or computed read');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1844. w22 row 6: guard boundary regression.
async function section1844(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'w22-guard-')));
  try {
    const temp = path.join(root, 'temp'); fs.mkdirSync(temp);
    const env = { LIBRARY_WORKSPACES: path.join(root, 'registry'), LIBRARY_WORKSPACE: '', LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '', TEMP: temp, TMP: temp, TMPDIR: temp };
    const lib = path.join(root, 'lib');
    equal(runCli(['init', lib], { cwd: root, env }).exit, 0, 'w22: fixture init');
    const desk = path.join(lib, '.claude', 'seats', 'first'); fs.mkdirSync(desk, { recursive: true });
    fs.writeFileSync(path.join(desk, '.open-books'), 'shelf/open\nbooks/open\n');
    fs.writeFileSync(path.join(desk, '.open-projects'), 'projects/one\nprojects/two\n');
    for (const folder of ['shelf/open', 'shelf/closed', 'collection/books/open', 'collection/books/closed', 'collection/projects/one', 'collection/projects/two', 'collection/projects/closed']) fs.mkdirSync(path.join(lib, folder), { recursive: true });
    const hook = (verb: string, tool_name: string, tool_input: Record<string, unknown>) => runCli(['hook', verb, '--workspace', lib, '--seat', 'first'], { cwd: lib, env, input: JSON.stringify({ tool_name, tool_input }) }).stdout;
    const shell = (command: string) => hook('shell-shelf-read', 'Bash', { command });
    const read = (file_path: string) => hook('shelf-read', 'Read', { file_path });
    const glob = (pattern: string) => hook('shelf-read', 'Glob', { pattern });
    const denied = (answer: string, words: string[], label: string) => check(answer.includes('"permissionDecision":"deny"') && words.every(word => answer.includes(word)), `${label}: ${answer || '(allowed)'}`);
    const allowed = (answer: string, label: string) => equal(answer.trim(), '', label);
    allowed(glob('collection/projects/{one,two}/kickoffs/*.md'), '1844: two open Hubs');
    allowed(glob('collection/projects/{one,two}/notes/*.md'), '1844: notes in open Hubs');
    for (const pattern of ['collection/projects/{one,two}/../closed/_project.md', 'collection/projects/{one,two}/..'])
      denied(glob(pattern), ['spans collection'], '1844: parent escapes brace roots');
    allowed(glob('collection/projects/one/{a,b}.md'), '1844: choices inside one open root stay allowed');
    denied(glob('collection/projects/{one,closed}/kickoffs/*.md'), ["Project Hub 'closed' is closed"], '1844: closed choice');
    fs.writeFileSync(path.join(desk, '.open-books'), 'books/open\nbooks/second\n');
    fs.mkdirSync(path.join(lib, 'collection/books/second'), { recursive: true });
    allowed(glob('collection/books/{open,second}/wiki/*.md'), '1844: two open Books');
    denied(glob('collection/books/{open,closed}/wiki/*.md'), ["Collection Book 'closed' is closed"], '1844: closed Book choice');
    for (const pattern of ['collection/projects/{one,{two,closed}}/p.md', 'collection/projects/{one,tw*}/p.md', 'collection/projects/{one,two}/{a,b}.md']) denied(glob(pattern), ['spans collection', 'one root per call'], '1844: complex brace');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1846. w25 regression.
async function section1846(): Promise<void> {
  const path = await import('node:path'), {pathToFileURL} = await import('node:url');
  const select = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/section-select.mts')).href);
  for (const opening of ['/**', '/*']) {
    const text = '// lead\n'+opening+'\n * comment\n */\nasync function section7() {\n}\n';
    const run = (start: number) => select.selectSections({changed:[select.SELFTEST_PATH], selftestText:text, selftestHunks:[{start,count:1}],covers:{schema:1,about:'fixture',sections:{}}});
    check(!run(3).all, '1846: attached block belongs to section'); same(run(3).sections,[7],'1846: only section seven');
    equal(select.sectionRanges(text)[0].start,1,'1846: line comments above block included');
  }
  const detached = '/**\n * detached\n */\nconst shared = true;\nasync function section7() {\n}\n';
  check(select.selectSections({changed:[select.SELFTEST_PATH],selftestText:detached,selftestHunks:[{start:2,count:1}],covers:{schema:1,about:'fixture',sections:{}}}).all,'1846: detached block is shared');
}

// --- 1847. w25 regression.
async function section1847(): Promise<void> {
  const fs = await import('node:fs'), path = await import('node:path'), {pathToFileURL} = await import('node:url');
  const {spawnSync} = await import('node:child_process'), {repositoryNeutralEnv} = await import('../../src/gitenv.ts');
  const select = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/section-select.mts')).href);
  const result = spawnSync('git',['ls-files','-z'],{cwd:PROGRAM_ROOT,env:repositoryNeutralEnv(),encoding:'utf8'});
  equal(result.status,0,'1847: tracked inventory read');
  const covers = select.mergeCovers(select.coversFiles((file: string) => fs.existsSync(path.join(PROGRAM_ROOT,file)) ? fs.readFileSync(path.join(PROGRAM_ROOT,file),'utf8') : null));
  same(select.unmappedPaths(result.stdout.split('\0').filter(Boolean),covers),[],'1847: every tool/test path has a mapping or whole-suite reason');
  same(select.unmappedPaths(['tools/new-unmapped.mts','tools/areas.mts'],covers),['tools/new-unmapped.mts'],'1847: new unmapped tool named, mapped area tool omitted');
}

// --- 1848. w25 regression.
async function section1848(): Promise<void> {
  const fs = await import('node:fs'), path = await import('node:path'), {pathToFileURL} = await import('node:url');
  const select = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/section-select.mts')).href);
  const covers = select.mergeCovers(select.coversFiles((file: string) => fs.existsSync(path.join(PROGRAM_ROOT,file)) ? fs.readFileSync(path.join(PROGRAM_ROOT,file),'utf8') : null));
  const wanted = [82,92,118,120,215,631];
  same(covers.wholeTreeSections,wanted,'1848: source-tree readers listed once');
  const choose = (file: string) => select.selectSections({changed:[file],selftestText:'',selftestHunks:[],covers});
  const known = choose('kernel/src/psjson.ts');
  check(known.all || wanted.every(n => known.sections.includes(n)),'1848: every whole-tree reader selected for a mapped source');
  const unknown = choose('kernel/src/fixture-unmapped.ts');
  check(unknown.all && unknown.reasons.some((r: string) => r.includes('whole source tree')),'1848: unmapped source keeps full fallback and whole-tree reason');
}

// --- 1849. w25 regression.
async function section1849(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), {pathToFileURL} = await import('node:url');
  const {spawnSync} = await import('node:child_process');
  const {childEnv} = await import('../gate-env.ts');
  const select = await import(pathToFileURL(path.join(PROGRAM_ROOT,'tools/section-select.mts')).href);
  const maps = [select.COVERS_PATH,select.laneCoversPath('guards-and-tooling'),select.laneCoversPath('books-and-memory')];
  for (const pair of [[maps[0],maps[1]],[maps[1],maps[2]]]) {
    let refusal = ''; try { select.mergeCovers(pair.map(file => ({file,text:JSON.stringify({schema:1,sections:{'7':[]}})}))); } catch(e) {refusal=String(e);}
    check(refusal.includes('section 7') && pair.every(file => refusal.includes(file)), '1849: duplicate covers names both files');
  }
  const normalizeSeparators = (value: string) => value.replaceAll('\\', '/');
  const namesBoth = (message: string, ...files: string[]) =>
    files.every(file => normalizeSeparators(message).includes(normalizeSeparators(file)));
  const windowsRoot = 'C:\\x';
  check(namesBoth('C:\\x\\selftest.ts and C:\\x/lanes/guards-and-tooling.ts',
    path.win32.join(windowsRoot, 'selftest.ts'), path.win32.join(windowsRoot, 'lanes', 'guards-and-tooling.ts')),
  '1849: mixed Windows path separators still name both files');
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'w25-duplicates-'));
  try {
    fs.mkdirSync(path.join(root,'lanes'));
    const suite = path.join(root,'selftest.ts'), lane = path.join(root,'lanes/guards-and-tooling.ts');
    for (const declaration of [true,false]) {
      fs.writeFileSync(suite, declaration ? 'async function section7() {\n}\nif (selected(7)) await section7();\n' : 'if (selected(7)) {\n}\n');
      fs.writeFileSync(lane,'async function section7() {\n}\nif (selected(7)) await section7();\n');
      const ran = spawnSync(process.execPath,[path.join(PROGRAM_ROOT,'kernel/test/run-parallel.ts'),'--suite',suite],{cwd:root,env:childEnv(),encoding:'utf8',timeout:30000});
      const out=ran.stdout+ran.stderr;
      check(ran.status !== 0 && namesBoth(out, suite, lane) && out.includes('section 7'),'1849: runner refuses duplicate source before execution: '+out);
    }
  } finally {fs.rmSync(root,{recursive:true,force:true});}
}

// --- 1850. w25 regression.
async function section1850(): Promise<void> {
  const path = await import('node:path'), {pathToFileURL} = await import('node:url');
  const lander = await import(pathToFileURL(path.join(PROGRAM_ROOT,'tools/lander.mts')).href);
  check(typeof lander.readAllRuns === 'function','1850: shared run reader exported');
  if (typeof lander.readAllRuns !== 'function') return;
  const rows = Array.from({length:50},(_,i) => ({id:i+1})); let calls=0;
  const read = async () => {calls++; if(calls>2) throw Error('fixture page bound'); return {total_count:50,workflow_runs:rows};};
  equal((await lander.readAllRuns(read)).length,50,'1850: full last page retained');equal(calls,1,'1850: total stops a full last page');
  calls=0; let refusal='';
  try {await lander.readAllRuns(async () => {calls++; return {total_count:100,workflow_runs:calls===1?rows:[...rows].reverse()};});}catch(e){refusal=String(e);}
  check(refusal.includes('repeated') && calls===2,'1850: repeated page refused before another request');
  for (const [total, received] of [[2, 1], [2, 0], [1, 2]]) {
    let message = '';
    try {
      await lander.readAllRuns(async () => ({total_count: total, workflow_runs: rows.slice(0, received)}));
    } catch (error) { message = String(error); }
    check(message.includes(`received ${received}, expected ${total}`),
      `1850: received ${received} of ${total} runs is refused with both counts`);
  }
  equal(lander.LANDER_VERSION,'1.2.1','1850: release freeze version');
}

// --- 1851. Opening a pull request requires the repository's commit hooks.
async function section1851(): Promise<void> {
  const path = await import('node:path'), {pathToFileURL} = await import('node:url');
  const {land} = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/land.mts')).href);
  const head = 'a'.repeat(40);
  const hookCheck = 'config core.hooksPath';
  const preReaderGit = new Map([
    ['check-ref-format --branch int/fixture', ''],
    ['rev-parse --verify refs/heads/int/fixture^{commit}', head],
    ['remote get-url origin', 'https://fixture.invalid/owner/repo.git'],
    ['fetch origin', ''],
    [`rev-list --max-count=1 --merges refs/remotes/origin/master..${head}`, ''],
  ]);
  for (const setting of ['', '.githooks']) {
    const messages: string[] = [];
    const commands: string[] = [];
    const status = await land('int/fixture', {
      cwd: PROGRAM_ROOT, open: true, tokenItem: 'fixture', env: {DESKPOST_SECRETS_DIR: 'fixture'},
      say: (line: string) => messages.push(line),
      runner: async (command: string, args: string[], cwd: string) => {
        if (command === 'python' || command === 'python3') {
          commands.push('credential reader');
          throw Error('fixture reached credential reader');
        }
        if (command !== 'git') throw Error('unexpected fixture command');
        const call = args.join(' ');
        commands.push(call);
        equal(cwd, PROGRAM_ROOT, '1851: Git runs in the repository');
        if (call === hookCheck) {
          if (!setting) throw Error('git config exited 1');
          return setting;
        }
        const reply = preReaderGit.get(call);
        if (reply === undefined) throw Error('unexpected fixture Git command: ' + call);
        return reply;
      },
    });
    equal(status, 1, '1851: fixture never opens a pull request');
    same(commands, setting ? [hookCheck, ...preReaderGit.keys(), 'credential reader'] : [hookCheck],
      '1851: read the hook configuration first and stop there when hooks are disabled');
    check(messages.some(line => line.includes(setting ? 'fixture reached credential reader' : 'git config core.hooksPath .githooks')),
      '1851: configured clone continues, unconfigured clone gets the remedy: ' + messages.join(' '));
  }
}

// --- 1852. w25 regression.
async function section1852(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), {pathToFileURL} = await import('node:url');
  const {spawnSync} = await import('node:child_process'), {repositoryNeutralEnv} = await import('../../src/gitenv.ts');
  const gate = await import(pathToFileURL(path.join(PROGRAM_ROOT,'tools/gate.ts')).href);
  check(typeof gate.lineEndingProblems === 'function','1852: staged line-ending check exists');
  if (typeof gate.lineEndingProblems !== 'function') return;
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'w25-lines-'));
  try {
    const git=(...args: string[]) => {const r=spawnSync('git',args,{cwd:root,env:repositoryNeutralEnv(),encoding:'utf8'});if(r.status!==0)throw Error(r.stderr);};
    git('init','-q');git('config','core.autocrlf','false');
    fs.writeFileSync(path.join(root,'lf.ts'),'one\ntwo\n');fs.writeFileSync(path.join(root,'crlf.ts'),'one\r\ntwo\r\n');
    for(let i=0;i<8;i++)fs.writeFileSync(path.join(root,`safe${i}.md`),'safe\n');
    git('add','.');git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','-c','core.hooksPath=.git/no-hooks','commit','-qm','base');
    fs.writeFileSync(path.join(root,'lf.ts'),'one\r\ntwo\r\n');
    fs.writeFileSync(path.join(root,'lone.json'),'one\ntwo\rthree\n');
    fs.writeFileSync(path.join(root,'crlf.ts'),'changed\r\n');
    fs.writeFileSync(path.join(root,'new.ts'),'new\r\n');fs.writeFileSync(path.join(root,'binary.ts'),Buffer.from([0,13,1]));
    for(let i=0;i<5;i++)fs.appendFileSync(path.join(root,`safe${i}.md`),'next\n');
    git('add','.');fs.writeFileSync(path.join(root,'lone.json'),'working tree hides staged CR\n');
    const started=performance.now();const problems=gate.lineEndingProblems(root);const elapsed=performance.now()-started;
    check(problems.some((p: string)=>p.includes('lf.ts:1') && p.includes('CRLF')),'1852: LF changed to CRLF refused');
    check(problems.some((p: string)=>p.includes('lone.json:2') && p.includes('lone')),'1852: staged lone CR names line');
    equal(problems.length,2,'1852: existing CRLF, new CRLF, binary and LF changes allowed');
    check(elapsed<2000,'1852: ten staged files checked under two seconds: '+elapsed);console.log('1852 ten-file milliseconds: '+elapsed.toFixed(1));
  }finally{fs.rmSync(root,{recursive:true,force:true});}
}

// --- 1853. w25 regression.
async function section1853(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), {pathToFileURL} = await import('node:url');
  const {spawnSync} = await import('node:child_process'), {repositoryNeutralEnv} = await import('../../src/gitenv.ts');
  const scan = await import(pathToFileURL(path.join(PROGRAM_ROOT,'tools/scan.ts')).href);
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'w25-scope-'));
  try {
    const git=(...args: string[]) => {const r=spawnSync('git',args,{cwd:root,env:repositoryNeutralEnv(),encoding:'utf8'});if(r.status!==0)throw Error(r.stderr);};
    git('init','-q');fs.writeFileSync(path.join(root,'PLAN-x.md'),'plan\n');fs.writeFileSync(path.join(root,'PLAN-y.md'),'plan\n');git('add','.');
    const terms=path.join(root,'terms');fs.mkdirSync(terms);fs.writeFileSync(path.join(terms,'identity-denylist.txt'),'scope-fixture-private\n');
    const result=scan.identityScan(root,'',terms);
    check(result.status==='pass','1853: plan-only commit clean');
    check(result.detail.includes('0 staged blob(s); 2 staged file(s) left out as not product files: PLAN-x.md, PLAN-y.md'),'1853: scope names both omitted plan files: '+result.detail);
    fs.writeFileSync(path.join(root,'product.txt'),'scope-fixture-private\n');git('add','product.txt');
    const refused=scan.identityScan(root,'',terms);
    check(refused.status==='fail' && refused.detail.includes('2 staged file(s) left out as not product files: PLAN-x.md, PLAN-y.md'),'1853: failed scan also names omissions');
  }finally{fs.rmSync(root,{recursive:true,force:true});}
}

// --- 1854. w25 regression.
async function section1854(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const {spawnSync} = await import('node:child_process'), {childEnv} = await import('../gate-env.ts');
  const expected='kernel self-test FAILED (1 of 0): LIBRARY_SELFTEST_SECTIONS selected no checks: 999999\n';
  for(let i=0;i<3;i++) {
    const ran=spawnSync(process.execPath,[path.join(PROGRAM_ROOT,'kernel/test/selftest.ts')],{cwd:PROGRAM_ROOT,env:{...childEnv(),LIBRARY_SELFTEST_SECTIONS:'999999'},encoding:'utf8',timeout:30000});
    equal(ran.status,1,'1854: deliberately red self-test exits one, run '+i);
    check(ran.stderr.endsWith(expected),'1854: full failure line drained, run '+i+': '+ran.stderr);
  }
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'w25-drain-'));
  try {
    const suite=path.join(root,'selftest.ts');
    fs.writeFileSync(suite, 'const selected=()=>true;\nif (selected(1)) {\nprocess.stderr.write("kernel self-test FAILED (1 of 1): drain fixture\\n");\nprocess.exitCode=1;\n}\n');
    const ran=spawnSync(process.execPath,[path.join(PROGRAM_ROOT,'kernel/test/run-parallel.ts'),'--suite',suite],{cwd:root,env:{...childEnv(),LIBRARY_SELFTEST_SECTIONS:'1',HOME:root,USERPROFILE:root,APPDATA:root,LOCALAPPDATA:root},encoding:'utf8',timeout:30000});
    check(ran.status===1 && (ran.stdout+ran.stderr).includes('kernel self-test FAILED (1 of 1): drain fixture'),'1854: runner retains red exit and full line');
  }finally{fs.rmSync(root,{recursive:true,force:true});}
}


// --- 1855. Direct shell page reads remind the caller which Desk reader to use.
async function section1855(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'w26-shell-read-')));
  try {
    const env = {LIBRARY_WORKSPACES: path.join(root, 'registry'), LIBRARY_WORKSPACE: '', LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: ''};
    const lib = path.join(root, 'lib');
    equal(runCli(['init', lib], {cwd: root, env}).exit, 0, '1855: fixture init');
    const desk = path.join(lib, '.claude', 'seats', 'first');
    fs.mkdirSync(desk, {recursive: true});
    fs.writeFileSync(path.join(desk, '.open-books'), 'shelf/demo\nbooks/demo\n');
    fs.writeFileSync(path.join(desk, '.open-projects'), 'projects/demo\n');
    const book = 'collection/books/demo/wiki/page.md';
    const hub = 'collection/projects/demo/_project.md';
    const shelf = 'shelf/demo/wiki/page.md';
    for (const page of [book, hub, shelf]) {
      const file = path.join(lib, page);
      fs.mkdirSync(path.dirname(file), {recursive: true});
      fs.writeFileSync(file, 'fixture\n');
    }
    const hook = (verb: string, tool_name: string, tool_input: Record<string, unknown>) =>
      runCli(['hook', verb, '--workspace', lib, '--seat', 'first'], {cwd: lib, env, input: JSON.stringify({tool_name, tool_input})}).stdout;
    const shell = (command: string) => hook('shell-shelf-read', 'Bash', {command});
    for (const command of ['cat', 'Get-Content', 'type', 'head -n 2', 'tail', 'less', 'more', "sed -n '1p'"]) {
      for (const [page, tool] of [[book, 'read_open_book_page'], [shelf, 'read_open_book_page'], [hub, 'read_open_project_page']]) {
        const answer = shell(`${command} "${page}"`);
        const output = JSON.parse(answer || '{}').hookSpecificOutput;
        check(output?.hookEventName === 'PreToolUse' && output?.additionalContext?.includes(tool) && !output.permissionDecision,
          '1855: ' + command + ' advises the reader for ' + page + ': ' + answer);
      }
    }
    for (const command of ['echo collection/books/demo', 'cat collection/books/demo', 'cat notebook/topic/page.md', "sed 'collection/books/demo/wiki/page.md'"])
      equal(shell(command).trim(), '', '1855: no advice without an open page read: ' + command);
    for (const command of ['cat > copy.md "' + book + '"', 'cat "' + book + '" > copy.md',
      'cat >> copy.md "' + book + '"']) {
      const advice = JSON.parse(shell(command) || '{}').hookSpecificOutput?.additionalContext;
      check(advice?.includes('read_open_book_page'), '1855: open operand gets advice: ' + command);
    }
    equal(shell('cat local.md > "' + book + '"').trim(), '', '1855: output target gets no read advice');
    equal(hook('shelf-read', 'Read', {file_path: book}).trim(), '', '1855: Read tool stays silent');
  } finally { fs.rmSync(root, {recursive: true, force: true}); }
}

// --- 1856. Whole-suite paths keep their coverage when a filename appears in a section.
async function section1856(): Promise<void> {
  const fs = await import('node:fs'), path = await import('node:path'), {pathToFileURL} = await import('node:url');
  const select = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/section-select.mts')).href);
  const [legacy, ...lanes] = select.sectionSources((file: string) => fs.readFileSync(path.join(PROGRAM_ROOT, file), 'utf8'));
  const input = {
    selftestText: legacy.text,
    laneSources: lanes.map((lane: {file: string; text: string}) => ({...lane, hunks: []})),
    covers: {schema: 1, about: 'Path selection', sections: {}},
  };
  const choose = (file: string, selftestHunks: {start: number; count: number}[] = []) =>
    select.selectSections({...input, changed: [file], selftestHunks});
  const fixture = ['tools/mirror-fixture/fixture', 'sh'].join('.');
  const fixtureSelection = choose(fixture);
  check(fixtureSelection.all, '1856: mirror fixture selects every section; selected ' + fixtureSelection.sections.join(', '));
  check(fixtureSelection.reasons.includes('every section: ' + fixture + ' is on the whole-suite list in tools/check-map.json'),
    '1856: mirror fixture names its whole-suite rule');
  check(choose('tools/gate.ts').all, '1856: gate selects every section');
  // Keep the probe's spelling out of filename-based reader discovery.
  const lander = choose(['tools/lander', 'mts'].join('.'));
  check(!lander.all, '1856: the lander selects narrowly');
  same(lander.sections, [806, 807, 830, 1806, 1850, 1864], '1856: only the real lander readers are selected');
  const section = select.sectionRanges(legacy.text)[0];
  const selftest = choose(legacy.file, [{start: section.start, count: 1}]);
  check(!selftest.all, '1856: a hunk in one legacy section selects narrowly');
  same(selftest.sections, [section.section], '1856: only the edited legacy section is selected');
}

// --- 1857. Pinned GitHub links resolve at the named tag, using the real docs gate.
async function section1857(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const {spawnSync} = await import('node:child_process'), {repositoryNeutralEnv} = await import('../../src/gitenv.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'w26-pinned-links-'));
  try {
    const env = repositoryNeutralEnv();
    const git = (...args: string[]) => {
      const ran = spawnSync('git', args, {cwd: root, env, encoding: 'utf8', timeout: 30_000});
      if (ran.status !== 0) throw Error(ran.stderr || String(ran.error ?? ran.status));
      return ran.stdout.trim();
    };
    const put = (name: string, text: string) => {
      const file = path.join(root, name);
      fs.mkdirSync(path.dirname(file), {recursive: true});
      fs.writeFileSync(file, text);
    };
    git('init', '-q');
    put('README.md', '# Fixture\n');
    put('docs/present.md', '# Present at the tag\n');
    put('docs/guide(old).md', '# Parentheses at the tag\n');
    put('docs/adr/0001-example.md', '# Fixture decision\n');
    put('docs/_index.md', '# Fixture index\n\n[Fixture decision](adr/0001-example.md)\n');
    git('add', '.');
    git('-c', 'core.hooksPath=.git/no-hooks', '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid',
      'commit', '--author=Fixture <export@deskpost.invalid>', '-qm', 'Fixture root');
    git('tag', 'v-fixture');
    put('docs/new.md', '# Exists only in the working tree\n');
    const run = () => spawnSync(process.execPath, [path.join(PROGRAM_ROOT, 'tools/docs-gate.ts'), '--file', 'README.md'],
      {cwd: root, env, encoding: 'utf8', timeout: 60_000});
    const base = 'https://github.com/eKioga/deskpost/blob/';
    const help = '.claude/skills/library-help/references/fixture.md';
    put(help, `# Fixture\n[Tagged](${base}v-fixture/docs/present.md#heading)\n`);
    put('llms-install.md', `[Missing tag](${base}v-missing/docs/present.md)\n`);
    git('add', help, 'llms-install.md');
    const good = run();
    check(/^PASS\s+docs\.pinned-github-links: 1 pinned link/m.test(good.stdout), '1857: tagged path resolves: ' + good.stdout);
    check(/^SKIP\s+docs\.pinned-github-links:.*v-missing.*llms-install\.md:1/m.test(good.stdout), '1857: absent tag is a named skip: ' + good.stdout);
    put(help, `# Fixture\n[Working only](${base}v-fixture/docs/new.md)\n`);
    const bad = run();
    const failures = (output: string) => output.match(/^FAIL\s/gm)?.length ?? 0;
    equal(failures(bad.stdout), failures(good.stdout) + 1, '1857: a tagged-path failure adds a gate failure');
    const broken = bad.stdout.split('\n').find(line => /^FAIL\s+docs\.pinned-github-links:/.test(line)) ?? '';
    check(broken.includes(help + ':2') && broken.includes(base + 'v-fixture/docs/new.md'),
      '1857: reports the file, line and unresolved link: ' + bad.stdout);
    const guide = base + 'v-fixture/docs/guide(old).md';
    const gone = base + 'v-fixture/docs/gone(old).md';
    put(help, '# Fixture\n[Bare](' + guide + ')\n[Angle](<' + guide + '>)\n');
    const parentheses = run().stdout;
    check(/^PASS\s+docs\.pinned-github-links: 2 pinned links?/m.test(parentheses) &&
      !/^FAIL\s+docs\.pinned-github-links:/m.test(parentheses), '1857: both parenthesized destinations resolve: ' + parentheses);
    put(help, '# Fixture\n[Gone](' + gone + ')\n');
    const missing = run().stdout;
    check(missing.split('\n').some(line => /^FAIL\s+docs\.pinned-github-links:/.test(line) && line.includes(gone)),
      '1857: reports the full missing path with parentheses: ' + missing);
    put(help, '# Fixture\n[Tagged](' + base + 'v-fixture/docs/present.md#heading)\n');
    const exportNotice = 'The gate trusted local git setting deskpost.exportRoot for the export binding. The tree scan remains unverified.';
    const linkDetail = (output: string) => output.split('\n').find(line => line.includes('docs.links-resolve:')) ?? '';
    check(!linkDetail(good.stdout).includes(exportNotice), '1857: a checkout without a binding omits the export notice');
    git('config', '--local', 'deskpost.exportRoot', git('rev-parse', 'HEAD'));
    const bound = linkDetail(run().stdout);
    check(bound.startsWith('PASS') && bound.includes(exportNotice), '1857: a valid export binding states what was trusted: ' + bound);
  } finally { fs.rmSync(root, {recursive: true, force: true}); }
}

// --- 1858. The WSL preamble reports version drift before running the script.
async function section1858(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), {pathToFileURL} = await import('node:url');
  const {spawnSync} = await import('node:child_process');
  const {CLONE, PREAMBLE, encodeScript} = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/wsl-run.mts')).href);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'w26-wsl-versions-'));
  try {
    const app = path.join(root, CLONE, 'app');
    const bin = path.join(root, CLONE, 'node/bin');
    const workflow = path.join(app, '.forgejo/workflows/ci.yml');
    fs.mkdirSync(bin, {recursive: true});
    fs.mkdirSync(path.dirname(workflow), {recursive: true});
    const source = fs.readFileSync(path.join(PROGRAM_ROOT, '.forgejo/workflows/ci.yml'), 'utf8');
    fs.writeFileSync(workflow, source);
    const binary = (name: string, version: string) =>
      fs.writeFileSync(path.join(bin, name), `#!/bin/sh\nprintf '%s\\n' '${version}'\n`, {mode: 0o755});
    binary('node', 'v24.12.0');
    const run = () => spawnSync('bash', ['-c', PREAMBLE, 'fixture.sh', encodeScript('echo script-ran\nexit 7\n')],
      {env: {...process.env, HOME: root, BASH_ENV: ''}, encoding: 'utf8', timeout: 30_000});
    binary('git', 'git version 2.43.0');
    const drift = run();
    equal(drift.status, 7, '1858: drift does not change the script exit');
    check(/^wsl-run: .*git 2\.43\.0.*2\.39\.5.*\nscript-ran\n$/.test(drift.stdout),
      '1858: one mismatch line precedes script output: ' + drift.stdout + drift.stderr);
    binary('git', 'git version 2.39.5');
    const match = run();
    equal(match.stdout, 'script-ran\n', '1858: real workflow image has a matching baseline');
    binary('node', 'v23.9.0');
    const nodeDrift = run();
    check(/^wsl-run: .*Node v23\.9\.0.*24.*\nscript-ran\n$/.test(nodeDrift.stdout), '1858: Node major drift is named');
    fs.writeFileSync(workflow, source.replace(/^(\s*image:\s*)\S+/m, '$1node:25-bookworm'));
    const unknown = run();
    check(/^wsl-run: .*node:25-bookworm.*no version baseline.*\nscript-ran\n$/.test(unknown.stdout),
      '1858: an unknown image warns and the script still runs');
  } finally { fs.rmSync(root, {recursive: true, force: true}); }
}

// --- 1859. Recovery commands quote PowerShell literal paths.
async function section1859(): Promise<void> {
  const {recoveryGuardRemovalCommand} = await import('../../src/locks.ts');
  const quotes = ["'", '\u2018', '\u2019', '\u201a', '\u201b'];
  const cases = quotes.map(quote => {
    const path = 'a' + quote + 'b';
    const command = recoveryGuardRemovalCommand(path, 'win32');
    equal(command, "Remove-Item -LiteralPath 'a" + quote + quote + "b'",
      '1859: literal quote is doubled (U+' + quote.codePointAt(0)!.toString(16) + ')');
    return {path, command};
  });
  // The real PowerShell parser's answer for each command, captured once at d6c23e53 (kickoffs/s225, standing answer 4):
  // no errors, one command of three words, the third the original literal path. It holds on every platform now.
  const parsed: {line: string; words: string[]}[] = [
    {line: "Remove-Item -LiteralPath 'a''b'", words: ["Remove-Item", "-LiteralPath", "a'b"]},
    {line: "Remove-Item -LiteralPath 'a\u2018\u2018b'", words: ["Remove-Item", "-LiteralPath", "a\u2018b"]},
    {line: "Remove-Item -LiteralPath 'a\u2019\u2019b'", words: ["Remove-Item", "-LiteralPath", "a\u2019b"]},
    {line: "Remove-Item -LiteralPath 'a\u201a\u201ab'", words: ["Remove-Item", "-LiteralPath", "a\u201ab"]},
    {line: "Remove-Item -LiteralPath 'a\u201b\u201bb'", words: ["Remove-Item", "-LiteralPath", "a\u201bb"]},
  ];
  equal(cases.length, parsed.length, '1859: every command has its recorded parse');
  for (const [index, item] of cases.entries()) {
    equal(item.command, parsed[index]?.line, '1859: the command is the form PowerShell was seen to parse: ' + item.command);
    equal(parsed[index]?.words[2], item.path, '1859: the recorded parse gives back the original literal path: ' + item.path);
  }
}

// --- 1860. Closed Book refusals name the file routes for literal text.
async function section1860(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'w27-literal-')));
  try {
    const env = {LIBRARY_WORKSPACES: path.join(root, 'registry'), LIBRARY_WORKSPACE: '', LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: ''};
    const lib = path.join(root, 'lib');
    equal(runCli(['init', lib], {cwd: root, env}).exit, 0, '1860: fixture init');
    const book = 'shelf/demo/wiki/page.md';
    fs.mkdirSync(path.dirname(path.join(lib, book)), {recursive: true});
    fs.writeFileSync(path.join(lib, book), 'fixture');
    const desk = path.join(lib, '.claude', 'seats', 'first');
    fs.mkdirSync(desk, {recursive: true});
    fs.writeFileSync(path.join(desk, '.open-books'), '');

    const literal = 'A reference to ' + book;
    for (const command of ["printf %s '" + literal + "' > out.md",
      "deskpost train add x --title '" + literal + "'", 'cat ' + book]) {
      const answer = runCli(['hook', 'shell-shelf-read', '--workspace', lib, '--seat', 'first'],
        {cwd: lib, env, input: JSON.stringify({tool_name: 'Bash', tool_input: {command}})}).stdout;
      const output = JSON.parse(answer || '{}').hookSpecificOutput;
      equal(output?.permissionDecision, 'deny', '1860: closed path is refused: ' + command);
      const reason = output?.permissionDecisionReason ?? '';
      check(reason.includes('A shell command cannot read around that') && reason.includes('use the Grep tool'),
        '1860: the previous remedy remains: ' + reason);
      check(reason.includes('the file tool') && reason.includes('--title-path') &&
        reason.includes('--content-path') && reason.includes('--note-path') && reason.includes('quoted argument'),
        '1860: literal payload remedy: ' + reason);
    }
  } finally { fs.rmSync(root, {recursive: true, force: true}); }
}

// --- 1861. Only trailing Node warnings can follow a successful test verdict.
async function section1861(): Promise<void> {
  const path = await import('node:path'), {pathToFileURL} = await import('node:url');
  const {verdict} = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'kernel/test/run-parallel.ts')).href);
  const pass = 'kernel self-test passed (7 checks).\n';
  const warnings = '(node:321) ExperimentalWarning: fixture\n(Use \x60node --trace-warnings ...\x60 to show where the warning was created)\n';
  same(verdict(1, 0, pass + warnings), {verdict: 'PASS', checks: 7, detail: ''}, '1861: warning preserves pass and count');
  equal(verdict(1, 0, pass + 'kernel self-test FAILED\n').verdict, 'FAIL', '1861: trailing failure remains red');
  equal(verdict(1, 1, pass).verdict, 'FAIL', '1861: nonzero exit remains red');
}

// --- 1862. Kickoff checks warn about duplicate section claims and paths without areas.
async function section1862(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const {spawnSync} = await import('node:child_process'), {childEnv} = await import('../gate-env.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'w27-kickoff-warnings-'));
  try {
    const put = (file: string, contents: string) => {
      const target = path.join(root, file);
      fs.mkdirSync(path.dirname(target), {recursive: true});
      fs.writeFileSync(target, contents);
    };
    for (const file of ['tools/kickoff-check.mts', 'tools/owns.mts', 'tools/scan.ts', 'tools/section-select.mts', 'tools/check-map.json',
      'kernel/test/gate-lock.ts', 'kernel/src/kickoffcheck.ts', 'kernel/src/verbs.ts', 'kernel/src/contentpath.ts',
      'docs/areas.json']) put(file, fs.readFileSync(path.join(PROGRAM_ROOT, file), 'utf8'));
    fs.cpSync(path.join(PROGRAM_ROOT, 'kernel/src'), path.join(root, 'kernel/src'), { recursive: true });
    fs.mkdirSync(path.join(root, 'docs/adr'));
    const kickoff = 'TRAIN: example\nWHY NOW:\n- Fixture\nOWNS PATHS:\n- \x60tools/new.mts\x60\nSTAY OUT OF: none\n' +
      'ROWS:\n1. Example\n   Done when: complete.\nCHARTER: example\nCLOSE: finish.\n**Stop.**\n';
    const env = {...childEnv(), DESKPOST_GATE_DIR: path.join(root, 'absent')};
    const run = () => spawnSync(process.execPath, ['tools/kickoff-check.mts', 'kickoff.md'], {cwd: root, env, encoding: 'utf8', timeout: 30_000});
    put('tools/new.mts', 'export {};\n');
    put('kernel/test/section-covers.json', JSON.stringify({schema: 1, about: 'Fixture', sections: {}}));
    put('kickoff.md', kickoff.replace('tools/new.mts', 'none'));
    const clean = run();
    check(clean.status === 0 && !clean.stderr.includes('kickoff-check: warning:'), '1862: clean kickoff: ' + clean.stdout + clean.stderr);

    put('kickoff.md', kickoff);
    const unlisted = run();
    check(unlisted.status === clean.status && /^kickoff-check: warning: tools\/new\.mts .*node tools\/areas\.mts --check$/m.test(unlisted.stderr),
      '1862: unlisted checkout file warns: ' + unlisted.stdout + unlisted.stderr);
    const cover = JSON.stringify({schema: 1, about: 'Fixture', sections: {'1800': []}});
    put('kernel/test/section-covers.json', cover);
    put('kernel/test/lanes/guards-and-tooling.covers.json', cover);
    put('kickoff.md', kickoff.replace('tools/new.mts', 'none'));
    const duplicate = run();
    check(duplicate.status === clean.status && /^kickoff-check: warning: section claims unreadable \(section 1800 is claimed in two files: .+\); the pinned-section rule is off for this check$/m.test(duplicate.stderr),
      '1862: duplicate claims warn without failing the kickoff: ' + duplicate.stdout + duplicate.stderr);
  } finally { fs.rmSync(root, {recursive: true, force: true}); }
}

// --- 1863. The commit-message hook allows free-form subjects and scans identities.
async function section1863(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const {spawnSync} = await import('node:child_process'), {repositoryNeutralEnv} = await import('../../src/gitenv.ts');
  const {childEnv} = await import('../gate-env.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'w27-commit-subject-'));
  try {
    const env = {...repositoryNeutralEnv(childEnv()), HOME: root, USERPROFILE: root, APPDATA: root, LOCALAPPDATA: root};
    const run = (...args: string[]) => spawnSync('git', args, {cwd: root, env: repositoryNeutralEnv(env), encoding: 'utf8', timeout: 30_000});
    const git = (...args: string[]) => {
      const result = run(...args);
      if (result.status !== 0) throw Error(result.stderr || String(result.error ?? result.status));
    };
    git('init', '-q', '-b', 'master');
    git('config', 'user.name', 'Fixture');
    git('config', 'user.email', 'fixture@example.invalid');
    git('config', 'core.hooksPath', '.githooks');
    fs.mkdirSync(path.join(root, '.library'));
    fs.writeFileSync(path.join(root, '.library/identity-denylist.txt'), 'fixture-denylisted-term\n');
    const copy = (file: string) => {
      fs.mkdirSync(path.dirname(path.join(root, file)), {recursive: true});
      fs.copyFileSync(path.join(PROGRAM_ROOT, file), path.join(root, file));
    };
    copy('.githooks/commit-msg');
    fs.chmodSync(path.join(root, '.githooks/commit-msg'), 0o755);
    copy('tools/scan.ts');
    fs.mkdirSync(path.join(root, 'kernel'));
    fs.cpSync(path.join(PROGRAM_ROOT, 'kernel/src'), path.join(root, 'kernel/src'), {recursive: true});
    git('switch', '-qc', 'int/c161');
    git('commit', '--allow-empty', '-m', 'A free-form subject');
    const refused = run('commit', '--allow-empty', '-m', 'A fixture-denylisted-term in the message');
    check(refused.status !== 0 && (refused.stdout + refused.stderr).includes('identity scan refused this commit'),
      '1863: the actual commit-message hook refused the identity hit: ' + refused.stdout + refused.stderr);
  } finally { fs.rmSync(root, {recursive: true, force: true}); }
}

// --- 1864. The head returned before the lander requested a run at the intervening commit.
async function section1864(): Promise<void> {
  const { createServer } = await import('node:http');
  const { join } = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const { createLander, LABELS } = await import(pathToFileURL(join(PROGRAM_ROOT, 'tools/lander.mts')).href);
  const head = 'a'.repeat(40), intervening = 'b'.repeat(40);
  const labels = Object.values(LABELS).map((name, id) => ({ name, id: id + 1 }));
  const checking = labels.find(label => label.name === LABELS.checking)!;
  const held = labels.find(label => label.name === LABELS.held)!;
  const pull = { number: 1, head: { sha: head, ref: 'int/fixture' }, base: { ref: 'master' }, labels: [checking] };
  const comments = [{ id: 1, body: `lander: run-request ${head} #1 after run 10`, user: { login: 'fixture' } }];
  const runs = [{ id: 21, index_in_repo: 11, commit_sha: intervening, workflow_id: 'ci.yml', event: 'pull_request',
    status: 'running', event_payload: { pull_request: { number: 1 }, label: { name: LABELS.checking } } }];
  const server = createServer(async (request, response) => {
    const route = new URL(request.url!, 'http://fixture').pathname.replace('/api/v1/repos/owner/repo', '');
    let body = '';
    for await (const chunk of request) body += chunk;
    let status = 200, result: unknown = {};
    if (route === '/labels') result = labels;
    else if (route === '/pulls') result = [pull];
    else if (route === '/pulls/1') result = pull;
    else if (route === '/issues' && request.method === 'GET') result = [];
    else if (route === '/actions/runs') result = { total_count: runs.length, workflow_runs: runs };
    else if (route === '/issues/1/comments' && request.method === 'GET') result = comments;
    else if (route === '/issues/1/comments') {
      result = { id: comments.length + 1, body: JSON.parse(body).body, user: { login: 'fixture' } };
      comments.push(result as typeof comments[number]);
    } else if (route === '/issues/1/labels' && JSON.parse(body).labels.includes(held.id)) {
      pull.labels.push(held);
      result = pull.labels;
    } else if (route === `/issues/1/labels/${checking.id}` && request.method === 'DELETE') {
      pull.labels = pull.labels.filter(label => label.id !== checking.id);
      status = 204;
    } else status = 404;
    response.writeHead(status, { 'Content-Type': 'application/json' });
    response.end(status === 204 ? undefined : JSON.stringify(result));
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const address = server.address() as import('node:net').AddressInfo;
    const lander = createLander({ repoUrl: `http://127.0.0.1:${address.port}/owner/repo`, login: 'fixture',
      readSecrets: async () => ({ token: 'fixture-token', webhook: 'fixture-webhook' }), say: () => {} });
    check(await lander.pass(), '1864: a run at the intervening commit lets the lander advance');
    same(pull.labels, [held], '1864: the pull leaves checking and is held');
    same(comments.map(comment => comment.body), [
      `lander: run-request ${head} #1 after run 10`,
      `lander: held ${head}: head returned to an earlier commit; reset to check it again`,
    ], '1864: the lander gives the recovery reason without asking for another run');
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
  // The release freeze (s243; PLAN-lander-release-freeze r6, its lander cases 1 to 13): while a `lander: freeze`
  // issue is open the lander starts no ordinary pull request's check until the release clears.
  const releaseFreeze = async (): Promise<void> => {
    const { createServer } = await import('node:http');
    const { join } = await import('node:path');
    const { pathToFileURL } = await import('node:url');
    const { createLander, LABELS, CONTEXT } = await import(pathToFileURL(join(PROGRAM_ROOT, 'tools/lander.mts')).href);
    type FakePull = { number: number; sha: string; labels: number[]; merged?: boolean };
    type FakeIssue = { number: number; open: boolean; labels: number[] };
    type FakeRun = { id: number; index_in_repo: number; workflow_id: string; event: string; commit_sha: string; status: string;
      event_payload: { pull_request: { number: number }; label: { name: string } } };
    const sha = (c: string) => c.repeat(40), A = sha('a'), B = sha('b'), C = sha('c'), D = sha('d');
    const labels = (Object.values(LABELS) as string[]).map((name, i) => ({ id: i + 1, name }));
    const id = (name: string) => labels.find(l => l.name === name)!.id;
    let pulls: FakePull[] = [], issues: FakeIssue[] = [], comments: { id: number; n: number; body: string }[] = [], runs: FakeRun[] = [];
    let writes: string[] = [], ahead = false, refuseClose = 0, hideFreezeOnce = false, openOnRequest: number | undefined;
    let issueRoute = true;
    let beforeIssueRead: (() => void) | undefined;
    let afterWrite: ((write: string) => void) | undefined;
    let refusePullPage = 0;
    const fresh = () => {
      pulls = []; issues = []; comments = []; runs = []; writes = []; ahead = false; refuseClose = 0; hideFreezeOnce = false;
      openOnRequest = undefined; issueRoute = true;
      beforeIssueRead = undefined; afterWrite = undefined; refusePullPage = 0;
    };
    const pull = (n: number) => pulls.find(p => p.number === n)!;
    const has = (n: number, name: string) => pull(n).labels.includes(id(name));
    const said = (n: number) => comments.filter(c => c.n === n).map(c => c.body);
    const requests = (n: number) => said(n).filter(b => b.startsWith('lander: run-request '));
    const note = (n: number, body: string) => comments.push({ id: comments.length + 1, n, body });
    const makeRun = (p: FakePull, status = 'running') => {
      const index = Math.max(0, ...runs.map(r => r.index_in_repo)) + 1;
      const run = { id: 500 + index, index_in_repo: index, workflow_id: 'ci.yml', event: 'pull_request', commit_sha: p.sha, status,
        event_payload: { pull_request: { number: p.number }, label: { name: LABELS.checking as string } } };
      runs.unshift(run); return run;
    };
    /** A pull request the lander already asked to check, with its run (requested before any freeze). */
    const checkingPull = (n: number, head: string, status = 'running', extra: string[] = []) => {
      const p = { number: n, sha: head, labels: [id(LABELS.checking), ...extra.map(id)] };
      pulls.push(p); note(n, `lander: run-request ${head} #1 after run ${Math.max(0, ...runs.map(r => r.index_in_repo))}`);
      return makeRun(p, status);
    };
    const freeze = (n: number) => issues.push({ number: n, open: true, labels: [id(LABELS.freeze)] });
    const pullJson = (p: FakePull) => ({ number: p.number, created_at: `2026-11-${String(p.number).padStart(2, '0')}T00:00:00Z`,
      head: { sha: p.sha, ref: `int/u${p.number}` }, base: { ref: 'master' }, labels: labels.filter(l => p.labels.includes(l.id)),
      merged: !!p.merged, merge_commit_sha: p.merged ? sha('f') : null });
    const server = createServer(async (request, response) => {
      let raw = ''; for await (const chunk of request) raw += chunk;
      const body = raw ? JSON.parse(raw) : null;
      const url = new URL(request.url!, 'http://fixture');
      const route = url.pathname.replace('/api/v1/repos/owner/repo', '');
      const method = request.method!;
      const send = (code: number, data?: unknown) => {
        response.writeHead(code, { 'Content-Type': 'application/json' }); response.end(data === undefined ? undefined : JSON.stringify(data));
      };
      let m: RegExpExecArray | null;
      if (method === 'GET') {
        if (route === '/labels') return send(200, labels);
        if (route === '/issues') {
          beforeIssueRead?.();
          beforeIssueRead = undefined;
          if (!issueRoute) return send(404, {});
          if (hideFreezeOnce) { hideFreezeOnce = false; return send(200, []); }
          return send(200, issues.filter(i => i.open).map(i => ({ number: i.number, pull_request: null,
            labels: labels.filter(l => i.labels.includes(l.id)) })));
        }
        if (route === '/pulls') {
          const page = Number(url.searchParams.get('page'));
          if (page === refusePullPage) return send(404, {});
          return send(200, pulls.filter(p => !p.merged).slice((page - 1) * 50, page * 50).map(pullJson));
        }
        if ((m = /^\/pulls\/(\d+)$/.exec(route))) return send(200, pullJson(pull(Number(m[1]))));
        if (route === '/actions/runs') return send(200, { total_count: runs.length, workflow_runs: runs });
        if ((m = /^\/issues\/(\d+)\/comments$/.exec(route)))
          return send(200, comments.filter(c => c.n === Number(m![1])).map(c => ({ id: c.id, body: c.body, user: { login: 'fixture' } })));
        if (route.startsWith('/compare/')) return send(200, { total_commits: ahead ? 1 : 0 });
        if (route === '/branches/master') return send(200, { protected: true, enable_status_check: true, status_check_contexts: [CONTEXT] });
        return send(404, {});
      }
      if ((m = /^\/issues\/(\d+)\/comments$/.exec(route)) && method === 'POST') {
        const n = Number(m[1]), text = String(body.body);
        writes.push(`comment ${n} ${text}`);
        const row = { id: comments.length + 1, n, body: text }; comments.push(row);
        afterWrite?.(writes.at(-1)!);
        if (text.startsWith('lander: run-request ') && openOnRequest !== undefined) { freeze(openOnRequest); openOnRequest = undefined; }
        return send(201, { ...row, user: { login: 'fixture' } });
      }
      if ((m = /^\/issues\/(\d+)\/labels$/.exec(route)) && method === 'POST') {
        const p = pull(Number(m[1]));
        for (const value of body.labels as number[]) if (!p.labels.includes(value)) {
          p.labels.push(value); writes.push(`add ${p.number} ${labels.find(l => l.id === value)!.name}`);
          if (value === id(LABELS.checking)) makeRun(p);
        }
        return send(200, []);
      }
      if ((m = /^\/issues\/(\d+)\/labels\/(\d+)$/.exec(route)) && method === 'DELETE') {
        const p = pull(Number(m[1])); p.labels = p.labels.filter(l => l !== Number(m![2]));
        writes.push(`remove ${p.number} ${labels.find(l => l.id === Number(m![2]))!.name}`);
        return send(204);
      }
      if ((m = /^\/issues\/(\d+)$/.exec(route)) && method === 'PATCH') {
        writes.push(`close ${m[1]}`);
        if (refuseClose > 0) { refuseClose--; return send(500, {}); }
        const issue = issues.find(i => i.number === Number(m![1]))!;
        if (body.state === 'closed') issue.open = false;
        return send(201, { number: issue.number });
      }
      if ((m = /^\/pulls\/(\d+)\/merge$/.exec(route)) && method === 'POST') {
        writes.push(`merge ${m[1]}`); pull(Number(m[1])).merged = true; return send(200, {});
      }
      if ((m = /^\/pulls\/(\d+)\/update$/.exec(route)) && method === 'POST') {
        writes.push(`update ${m[1]}`); pull(Number(m[1])).sha = D; ahead = false; return send(200, {});
      }
      return send(404, {});
    });
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as import('node:net').AddressInfo).port;
    const start = () => createLander({ repoUrl: `http://127.0.0.1:${port}/owner/repo`, login: 'fixture',
      readSecrets: async () => ({ token: 'fixture-token', webhook: 'fixture-webhook' }), say: () => {} });
    const frozen = (i: number) => said(i).filter(b => /^lander: frozen after run \d+$/.test(b));
    const ordinaryRequests = (...ns: number[]) => ns.flatMap(n => requests(n));
    try {
      // No freeze requested: `lander: release` is ignored and the queue runs as today (the oldest pull request first).
      fresh(); pulls.push({ number: 1, sha: A, labels: [] }, { number: 2, sha: B, labels: [id(LABELS.release)] });
      await start().pass();
      check(requests(1).length === 1 && requests(2).length === 0, '1864 freeze: with no freeze issue the release label changes nothing');
      // A freshly started lander whose first issue-list read answers 404 fails closed (s243-r2): a freeze already
      // confirmed stays in force, and the queued, eligible pull request gets no run request, update or merge.
      fresh(); issueRoute = false; freeze(50); note(50, 'lander: frozen after run 0');
      pulls.push({ number: 1, sha: A, labels: [id(LABELS.queued)] });
      const firstRead = await start().pass().then(() => 'no refusal', (error: Error) => error.message);
      check(firstRead.includes('HTTP 404') && requests(1).length === 0
        && !writes.some(w => w === `add 1 ${LABELS.checking}` || /^(update|merge) /.test(w)),
        '1864 freeze: a first-read 404 issue list stops the pass and starts nothing: ' + firstRead + ' ' + JSON.stringify(writes));
      // Once this lander has read the list, a 404 stops the pass: a list gone missing mid-freeze starts nothing.
      fresh(); freeze(50); pulls.push({ number: 1, sha: A, labels: [] });
      let lander = start(); await lander.pass(); issueRoute = false;
      const missing = await lander.pass().then(() => 'no refusal', (error: Error) => error.message);
      check(missing.includes('HTTP 404') && requests(1).length === 0, '1864 freeze: after a good read a 404 issue list stops the pass: ' + missing);
      // A page that repeats an earlier issue is refused, never read again and again.
      fresh(); pulls.push({ number: 1, sha: A, labels: [] });
      for (let n = 100; n < 150; n++) issues.push({ number: n, open: true, labels: [] });
      const repeated = await start().pass().then(() => 'no refusal', (error: Error) => error.message);
      check(repeated.includes('repeated') && requests(1).length === 0, '1864 freeze: a repeated issue page is refused: ' + repeated);

      // The freeze is already confirmed when the release selection changes during a pass.
      const association = 'comment 50 lander: release #1';
      for (const scenario of ['association', 'dispatch', 'update', 'merge', 'second release', 'green update', 'checking label', 'refused page']) {
        fresh(); freeze(50); note(50, 'lander: frozen after run 0');
        if (scenario === 'merge' || scenario === 'green update') checkingPull(1, A, 'success', [LABELS.release]);
        else pulls.push({ number: 1, sha: A, labels: [id(LABELS.release)] });
        ahead = scenario === 'update' || scenario === 'green update';
        if (scenario === 'green update') note(1, `lander: green ${A} run 1; merge waits for the freeze to end`);
        let changedAt: number | undefined;
        const changeSelection = () => {
          changedAt = writes.length;
          if (scenario === 'second release' || scenario === 'refused page') {
            // Put the competing release on page two of the fresh read.
            for (let n = 2; n <= 50; n++) pulls.push({ number: n, sha: B, labels: [] });
            pulls.push({ number: 51, sha: B, labels: [id(LABELS.release)] });
            if (scenario === 'refused page') refusePullPage = 2;
          } else pull(1).labels = pull(1).labels.filter(label => label !== id(LABELS.release));
        };
        if (scenario === 'association') beforeIssueRead = changeSelection;
        else afterWrite = write => {
          if (scenario === 'checking label' ? write.startsWith('comment 1 lander: run-request ') : write === association)
            changeSelection();
        };
        const result = await start().pass().then(() => '', (error: Error) => error.message);
        const guarded = writes.slice(changedAt).filter(write => write === association
          || write.startsWith('comment 1 lander: run-request ') || write === `add 1 ${LABELS.checking}`
          || write === 'update 1' || write === 'merge 1');
        const triggered = runs.some(run => run.index_in_repo > (scenario === 'merge' || scenario === 'green update' ? 1 : 0));
        check(changedAt !== undefined && guarded.length === 0 && !triggered
          && (scenario !== 'refused page' || result.includes('HTTP 404')),
          `1864 freeze c209: ${scenario} stops guarded writes after the change: ${JSON.stringify(guarded)} ${result}`);
      }

      // Case 1 and 2: confirmation, once; then a pull request opened during the freeze gets no run request.
      fresh(); freeze(50); pulls.push({ number: 1, sha: A, labels: [] });
      lander = start(); await lander.pass();
      same(frozen(50), ['lander: frozen after run 0'], '1864 freeze case 1: one pass confirms the freeze with the highest run read');
      equal(requests(1).length, 0, '1864 freeze case 1: the confirming pass writes no run request');
      check(has(1, LABELS.queued) && said(1).includes(`lander: frozen behind issue #50 at ${A}`), '1864 freeze case 1: the unmarked pull request is queued behind the freeze');
      await lander.pass();
      equal(frozen(50).length, 1, '1864 freeze case 1: a second pass writes no second confirmation');
      equal(said(1).filter(b => b.startsWith('lander: frozen behind')).length, 1, '1864 freeze case 1: the frozen comment is written once per head');
      pulls.push({ number: 2, sha: B, labels: [] }); await lander.pass();
      check(ordinaryRequests(1, 2).length === 0 && runs.length === 0, '1864 freeze case 2: a pull request opened after the confirmation gets no run request');

      // Case 3: the freeze opens during a pass that already read "no freeze" and writes a run request.
      fresh(); pulls.push({ number: 1, sha: A, labels: [] }); hideFreezeOnce = true; openOnRequest = 50;
      lander = start(); await lander.pass();
      check(requests(1).length === 1 && has(1, LABELS.checking) && issues.length === 1, '1864 freeze case 3: the racing pass wrote its request before the issue opened');
      await lander.pass();
      same(frozen(50), ['lander: frozen after run 1'], '1864 freeze case 3: the next pass confirms after the racing run');
      check(has(1, LABELS.checking) && !has(1, LABELS.queued) && requests(1).length === 1, '1864 freeze case 3: the racing pull request keeps its run and is not demoted');

      // Case 4: release first. The older ordinary pull request waits; the release pull request is checked.
      fresh(); freeze(50); pulls.push({ number: 1, sha: A, labels: [] }, { number: 2, sha: B, labels: [id(LABELS.release)] });
      lander = start(); await lander.pass();
      check(said(50).includes('lander: release #2'), '1864 freeze case 4: the freeze issue names the release pull request');
      check(requests(2).length === 1 && has(2, LABELS.checking), '1864 freeze case 4: the release pull request gets its run request');
      check(requests(1).length === 0 && has(1, LABELS.queued) && said(1).includes(`lander: frozen behind issue #50 at ${A}`), '1864 freeze case 4: the older pull request is queued, frozen');
      check(writes.indexOf('comment 50 lander: release #2') < writes.findIndex(w => w.startsWith('comment 2 lander: run-request')), '1864 freeze case 4: the association comes before the run request');

      // Case 5: two release pull requests. Neither gets a request; the checking one keeps its run; one comment.
      fresh(); freeze(50); pulls.push({ number: 1, sha: A, labels: [id(LABELS.release)] }); checkingPull(2, B, 'running', [LABELS.release]);
      lander = start(); await lander.pass(); await lander.pass();
      check(requests(1).length === 0 && requests(2).length === 1 && has(2, LABELS.checking), '1864 freeze case 5: no request for either, and the checking one keeps its run');
      equal(said(50).filter(b => b === 'lander: several release pull requests: #1, #2; leave the label on one').length, 1, '1864 freeze case 5: the several-release comment is written once');

      // Case 5a: a release already checking is associated with every freeze issue, and merges only after that.
      fresh(); const releaseRun = checkingPull(2, B); pull(2).labels.push(id(LABELS.release)); freeze(50);
      lander = start(); await lander.pass();
      check(said(50).includes('lander: release #2') && requests(2).length === 1, '1864 freeze case 5a: association with no new request');
      // The second freeze issue opens in the same moment the run turns green: the merge still waits for its association.
      freeze(51); releaseRun.status = 'success'; await lander.wake('green'); await lander.idle();
      check(said(51).includes('lander: release #2'), '1864 freeze case 5a: a second freeze issue gets the association too');
      const merged5a = writes.indexOf('merge 2');
      check(merged5a > writes.indexOf('comment 51 lander: release #2') && merged5a > writes.indexOf('comment 50 lander: release #2'), '1864 freeze case 5a: the merge comes after both associations');
      check(!issues[0]!.open && !issues[1]!.open, '1864 freeze case 5a: the passes after the merge close both freeze issues');

      // Case 6 and 13: an ordinary green run waits, with one comment, across passes and a restart.
      fresh(); freeze(50); const waiting = checkingPull(1, A); checkingPull(2, B, 'running', [LABELS.release]);
      lander = start(); await lander.pass();
      check(said(50).includes('lander: release #2'), '1864 freeze case 6: the running release is associated');
      waiting.status = 'success'; await lander.pass(); await lander.pass();
      const green = `lander: green ${A} run ${waiting.index_in_repo}; merge waits for the freeze to end`;
      check(!pull(1).merged && has(1, LABELS.checking), '1864 freeze case 6: a green ordinary run is not merged while frozen');
      equal(said(1).filter(b => b === green).length, 1, '1864 freeze case 6: the green comment is written once over two passes');
      const before13 = writes.length; await start().pass();
      equal(writes.length, before13, '1864 freeze case 13: a restarted lander writes no second confirmation, association or green comment');
      check(has(1, LABELS.checking) && has(2, LABELS.checking), '1864 freeze case 13: the deferred and the release pull requests stay checking');
      equal(said(50).filter(b => b === 'lander: release #2').length, 1, '1864 freeze case 13: one association after the restart');

      // Case 7 (the Kickoff's queue case): a waiting release and ordinary pull requests. No ordinary check starts until
      // the release merges and the lander, with no further event, thaws; then the oldest ordinary pull request starts.
      fresh(); freeze(50); pulls.push({ number: 1, sha: A, labels: [] }, { number: 2, sha: B, labels: [] }, { number: 3, sha: C, labels: [id(LABELS.release)] });
      lander = start(); await lander.wake('freeze'); await lander.idle();
      check(ordinaryRequests(1, 2).length === 0 && requests(3).length === 1, '1864 freeze case 7: only the release pull request is checked');
      runs.find(r => r.commit_sha === C)!.status = 'success';
      await lander.wake('release green'); await lander.idle();
      const merge7 = writes.indexOf('merge 3'), close7 = writes.indexOf('close 50');
      const firstOrdinary = writes.findIndex(w => /^comment [12] lander: run-request/.test(w));
      check(merge7 >= 0 && close7 > merge7 && firstOrdinary > close7, '1864 freeze case 7: the release merges, the freeze closes, then an ordinary check starts');
      check(said(50).includes(`lander: thawed by merge of #3 ${sha('f')}`), '1864 freeze case 7: the thaw comment names the merge');
      check(requests(1).length === 1 && requests(2).length === 0, '1864 freeze case 7: after the thaw the oldest ordinary pull request goes first');

      // Case 8: the close is refused once after the merge; a later lander finishes it with one thaw comment in all.
      fresh(); freeze(50); checkingPull(3, C, 'success', [LABELS.release]); refuseClose = 1;
      lander = start(); await lander.wake('green'); await lander.idle();
      check(pull(3).merged === true && issues[0]!.open, '1864 freeze case 8: merged, and the refused close left the issue open');
      await start().wake('later');
      check(!issues[0]!.open, '1864 freeze case 8: a fresh lander closes the issue');
      equal(said(50).filter(b => b.startsWith('lander: thawed by merge of #3')).length, 1, '1864 freeze case 8: one thaw comment in all');

      // Case 9: the release pull request merged by someone else thaws the freeze on the next pass.
      fresh(); freeze(50); checkingPull(3, C, 'running', [LABELS.release]); lander = start(); await lander.pass();
      pull(3).merged = true; await lander.wake('outside merge'); await lander.idle();
      check(!issues[0]!.open && said(50).some(b => b.startsWith('lander: thawed by merge of #3')), '1864 freeze case 9: an outside merge thaws');

      // Case 10 and 11: after a thaw by hand, a deferred green merges with master unchanged, or is rebased when it moved.
      for (const moved of [false, true]) {
        fresh(); freeze(50); const run = checkingPull(1, A, 'success'); lander = start(); await lander.pass();
        issues[0]!.open = false; ahead = moved; await lander.pass();
        if (!moved) check(pull(1).merged === true && requests(1).length === 1, '1864 freeze case 10: master unchanged, it merges with no new run request');
        else {
          check(writes.includes('update 1') && !said(1).some(b => b.startsWith('lander: held')), '1864 freeze case 11: master moved, it is rebased, not held');
          await lander.pass();
          check(said(1).includes(`lander: run-request ${D} #1 after run ${run.index_in_repo}`), '1864 freeze case 11: the next pass requests run #1 for the new head');
        }
      }

      // Case 12: a head changed while frozen gets no green reuse; a spent budget is held as today.
      fresh(); freeze(50); const old = checkingPull(1, A, 'success'); lander = start(); await lander.pass();
      pull(1).sha = B; issues[0]!.open = false; await lander.pass();
      check(!pull(1).merged && said(1).includes(`lander: run-request ${B} #1 after run ${old.index_in_repo}`), '1864 freeze case 12: a new head after the green is checked again, not merged');
      fresh(); freeze(50); checkingPull(1, A, 'cancelled'); note(1, `lander: run-request ${A} #2 after run 1`); makeRun(pull(1), 'cancelled');
      lander = start(); await lander.pass();
      check(requests(1).length === 2 && !has(1, LABELS.held), '1864 freeze case 12: while frozen a cancelled run is not retried');
      issues[0]!.open = false; await lander.pass();
      check(has(1, LABELS.held) && said(1).some(b => b === `lander: held ${A}: run budget: two requests or runs already used`), '1864 freeze case 12: after the thaw a spent budget is held as today');
    } finally {
      server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve()));
    }
  };
  await releaseFreeze();
}

// --- 1865. Landing stops waiting for a child that misses its deadline.
async function section1865(): Promise<void> {
  const { basename, join } = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const { execute } = await import(pathToFileURL(join(PROGRAM_ROOT, 'tools/land.mts')).href);
  const { performance } = await import('node:perf_hooks');
  const { existsSync, mkdtempSync, readFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const limit = 750;
  const alive = (pid: number) => {
    try { process.kill(pid, 0); return true; }
    catch (error) { if ((error as NodeJS.ErrnoException).code === 'ESRCH') return false; throw error; }
  };
  const checkTree = async (detached: boolean) => {
    const root = mkdtempSync(join(tmpdir(), 'land-child-tree-'));
    const pidsFile = join(root, 'pids');
    // Off Windows, the child and its grandchild share one connection; it closes once both have released it, which they do only as they exit.
    const posix = process.platform !== 'win32';
    const socketPath = join(root, 'tree.sock');
    let treeExited = (): void => {};
    const exited = new Promise<void>(resolve => { treeExited = resolve; });
    const { createServer } = await import('node:net');
    const connections = new Set<import('node:net').Socket>();
    const server = createServer(connection => { connections.add(connection); connection.resume(); connection.once('close', () => treeExited()); });
    if (posix) await new Promise<void>(resolve => server.listen(socketPath, () => resolve()));
    const start = performance.now();
    let failure = '';
    try {
      try {
        await execute(process.execPath, ['-e', `
          const { spawn } = require('node:child_process');
          const begin = shared => {
            const grandchild = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 10000)'], { stdio: shared ? ['ignore', 'ignore', 'ignore', shared] : 'ignore', windowsHide: true, detached: ${detached} });
            require('node:fs').writeFileSync(process.argv[1], JSON.stringify([process.pid, grandchild.pid]));
          };
          if (process.argv[2]) { const shared = require('node:net').connect(process.argv[2], () => begin(shared)); } else begin();
        `, pidsFile, posix ? socketPath : ''], root, process.env, limit);
      } catch (error) {
        failure = (error as Error).message;
      }
      check(failure.includes(basename(process.execPath)) && failure.includes(`${limit} ms`), '1865: the rejection names the child and its limit');
      check(performance.now() - start < 2000, '1865: the child is stopped before its own exit');
      let deadlineTimer: ReturnType<typeof setTimeout> | undefined;
      const treeGone = posix && await Promise.race([
        exited.then(() => true),
        new Promise<boolean>(resolve => { deadlineTimer = setTimeout(resolve, 2000, false); }),
      ]);
      clearTimeout(deadlineTimer);
      if (posix) check(treeGone, '1865: the child and its grandchild release their connection within 2000 ms of the rejection');
      const pids: number[] = JSON.parse(readFileSync(pidsFile, 'utf8'));
      try {
        for (const pid of pids) {
          let stopped = treeGone || !alive(pid);
          if (!stopped && process.platform === 'linux') {
            try {
              const stat = readFileSync(`/proc/${pid}/stat`, 'utf8');
              stopped = stat[stat.lastIndexOf(')') + 2] === 'Z';
            } catch (error) {
              if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
              stopped = true;
            }
          }
          check(stopped, `1865: process ${pid} was still running at rejection`);
        }
      } finally {
        for (const pid of pids) if (alive(pid)) process.kill(pid, 'SIGKILL');
      }
    } finally {
      for (const connection of connections) connection.destroy();
      if (posix) await new Promise<void>(resolve => server.close(() => resolve()));
      rmSync(root, { recursive: true, force: true });
    }
  };
  await checkTree(false);
  if (process.platform === 'linux') await checkTree(true);
  const windowsCase = prerequisite(1865, () => process.platform === 'win32', 'the missing taskkill case requires Windows');
  if (!windowsCase) return;
  const empty = mkdtempSync(join(tmpdir(), 'land-no-taskkill-'));
  const pidFile = join(empty, 'pid');
  const env = { ...process.env };
  const systemRoot = process.env.SystemRoot;
  const deadline = limit + 2000;
  let deadlineTimer: ReturnType<typeof setTimeout> | undefined;
  try {
    const started = performance.now();
    process.env.SystemRoot = empty;
    const result = await Promise.race([
      execute(process.execPath, ['-e', `
        require('node:fs').writeFileSync(process.argv[1], String(process.pid));
        setTimeout(() => {}, 10000);
      `, pidFile], tmpdir(), env, limit)
        .then(() => 'child completed', (error: Error) => error.message),
      new Promise<string>(resolve => { deadlineTimer = setTimeout(resolve, deadline, 'deadline elapsed'); }),
    ]);
    equal(result, `${basename(process.execPath)} timed out after ${limit} ms; child tree termination failed`,
      '1865: missing taskkill rejects with the termination failure');
    check(performance.now() - started < deadline, '1865: missing taskkill settles before the child exits');
  } finally {
    if (systemRoot === undefined) delete process.env.SystemRoot;
    else process.env.SystemRoot = systemRoot;
    clearTimeout(deadlineTimer);
    try {
      const wrotePid = existsSync(pidFile);
      if (wrotePid) {
        const pid = Number(readFileSync(pidFile, 'utf8'));
        if (alive(pid)) process.kill(pid, 'SIGKILL');
      }
      check(wrotePid, '1865: the child started and wrote its pid before the timeout');
    } finally {
      rmSync(empty, { recursive: true, force: true });
    }
  }
}

// --- 1866. A section's child Git uses the fixture repository even when the hook has repository variables.
async function section1866(): Promise<void> {
  const { mkdtempSync, realpathSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join, resolve } = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const { childEnv } = await import('../gate-env.ts');
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'section-1866-')));
  const outer = join(root, 'outer'), fixture = join(root, 'fixture');
  const env = childEnv();
  delete env.GIT_DIR;
  delete env.GIT_INDEX_FILE;
  const git = (cwd: string, env: NodeJS.ProcessEnv, ...args: string[]) =>
    spawnSync('git', args, { cwd, env, encoding: 'utf8', windowsHide: true });
  const originalDir = process.env.GIT_DIR, originalIndex = process.env.GIT_INDEX_FILE;
  try {
    for (const folder of [outer, fixture]) {
      const init = git(root, env, 'init', folder);
      if (init.status !== 0) throw Error(`1866: git init failed: ${init.stderr}`);
    }
    process.env.GIT_DIR = join(outer, '.git');
    process.env.GIT_INDEX_FILE = join(outer, '.git', 'index');
    const result = git(fixture, childEnv(), 'rev-parse', '--git-dir');
    equal(result.status, 0, '1866: fixture Git resolves its repository');
    equal(resolve(fixture, result.stdout.trim()), join(fixture, '.git'), '1866: child Git ignores the hook repository');
    check(childEnv().GIT_INDEX_FILE === undefined, '1866: child Git ignores the hook index');
  } finally {
    if (originalDir === undefined) delete process.env.GIT_DIR;
    else process.env.GIT_DIR = originalDir;
    if (originalIndex === undefined) delete process.env.GIT_INDEX_FILE;
    else process.env.GIT_INDEX_FILE = originalIndex;
    rmSync(root, { force: true, recursive: true });
  }
}

// --- 1867. The three secret scan entry points accept only a retained file named for the scanner.
async function section1867(): Promise<void> {
  const fs = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const { pathToFileURL } = await import('node:url');
  const root = fs.mkdtempSync(join(tmpdir(), 'section-1867-'));
  try {
    const exe = process.platform === 'win32' ? '.exe' : '';
    const bin = join(root, 'bin'), work = join(root, 'work');
    fs.mkdirSync(bin);
    fs.mkdirSync(work);
    const valid = join(bin, 'gitleaks' + exe), invalid = join(bin, 'unrelated' + exe);
    for (const file of [valid, invalid]) {
      fs.copyFileSync(process.execPath, file);
      fs.chmodSync(file, 0o755);
    }
    const stub = join(root, 'stub.mjs');
    fs.writeFileSync(stub, [
      "import { basename } from 'node:path';",
      "if (/^(gitleaks|unrelated)(\\.exe)?$/.test(basename(process.execPath))) {",
      "  if (process.argv[1]?.endsWith('version')) console.log('8.30.2');",
      "  process.exit(0);",
      "}",
    ].join('\n'));
    const scan = pathToFileURL(join(PROGRAM_ROOT, 'tools/scan.ts')).href;
    const entryPoints = [
      { args: [join(PROGRAM_ROOT, 'tools/staged-secrets.mts')], accepted: 'gitleaks 8.30.2' },
      { args: ['--input-type=module', '-e', `import { gitleaks } from ${JSON.stringify(scan)}; console.log(gitleaks(process.cwd()).detail);`], accepted: 'found nothing' },
      { args: ['--input-type=module', '-e', `import { secretsScan } from ${JSON.stringify(scan)}; console.log(secretsScan(process.cwd()).detail);`], accepted: 'found nothing' },
    ];
    for (const [index, { args, accepted }] of entryPoints.entries()) {
      const run = (file: string) => spawnSync(process.execPath, args, {
        cwd: work, encoding: 'utf8', windowsHide: true, timeout: 30_000,
        env: { ...process.env, PATH: join(root, 'absent'), NODE_OPTIONS: '--import=' + pathToFileURL(stub).href, DESKPOST_GITLEAKS: file },
      });
      const good = run(valid), bad = run(invalid);
      check(good.status === 0 && good.stdout.includes(accepted), `1867: reader ${index + 1} accepts gitleaks: ${good.stderr}`);
      // s230-r4 row 4: the warning names the setting, never its value.
      check(!bad.stdout.includes(accepted) && bad.stderr.includes('ignored DESKPOST_GITLEAKS') && !(bad.stdout + bad.stderr).includes('unrelated'),
        `1867: reader ${index + 1} reports and ignores the unrelated executable without printing its path: ${bad.stdout}${bad.stderr}`);
    }
  } finally {
    fs.rmSync(root, { force: true, recursive: true });
  }
}

// --- 1868. The compiled module and scan tooling share the identity terms.
async function section1868(): Promise<void> {
  const fs = await import('node:fs');
  const { join } = await import('node:path');
  const { tmpdir } = await import('node:os');
  const { pathToFileURL } = await import('node:url');
  const kernel = await import(pathToFileURL(join(PROGRAM_ROOT, 'kernel/src/identityterms.ts')).href);
  const scan = await import(pathToFileURL(join(PROGRAM_ROOT, 'tools/scan.ts')).href);
  const root = fs.mkdtempSync(join(tmpdir(), 'section-1868-'));
  try {
    const config = join(root, '.claude');
    fs.mkdirSync(config);
    fs.writeFileSync(join(config, '.library-mcp-url'), 'https://fixture.example.invalid/mcp\n');
    const terms = kernel.deploymentDenylist(root);
    check(terms.includes('fixture.example.invalid'), '1868: configuration contributes the endpoint host');
    same(scan.deploymentDenylist(root), terms, '1868: both modules read the same deployment values');
    const sources = [{ source: 'fixture', text: 'Approved fixture.example.invalid\nactual FIXTURE.EXAMPLE.INVALID' }];
    const allowed = ['Approved fixture.example.invalid'];
    const hits = kernel.identityHits(sources, terms, allowed);
    same(hits, [{ source: 'fixture', line: 2, kind: 'identity', match: 'fixture.example.invalid' }],
      '1868: match positions and the approval exemption survive the move');
    same(scan.identityHits(sources, terms, allowed), hits, '1868: both modules produce the same hits');
  } finally {
    fs.rmSync(root, { force: true, recursive: true });
  }
}

// --- 1869. The source check warns at the same canonical byte boundary as kickoff send.
async function section1869(): Promise<void> {
  const fs = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const { KICKOFF_SIZE_LIMIT } = await import('../../src/kickoff.ts');
  const { childEnv } = await import('../gate-env.ts');
  const root = fs.mkdtempSync(join(tmpdir(), 'section-1869-'));
  try {
    const file = join(root, 'w900.md');
    const prefix = '# Kickoff fixture\n\nTRAIN: fixture\nWHY NOW:\n- ';
    const suffix = '\nOWNS PATHS:\n- `none`\nSTAY OUT OF: none\n' +
      'ROWS:\n1. Fixture\n   Done when: checked.\nCHARTER: fixture\nCLOSE: finish.\n**Stop.**\n';
    const fill = (bytes: number) => prefix + 'é' + 'x'.repeat(bytes - Buffer.byteLength(prefix + 'é' + suffix)) + suffix;
    const checkSize = (bytes: number) => {
      // Disk CRLF makes the raw file longer than the canonical transport payload.
      fs.writeFileSync(file, fill(bytes).replaceAll('\n', '\r\n'));
      return spawnSync(process.execPath, [join(PROGRAM_ROOT, 'tools/kickoff-check.mts'), file], {
        cwd: root, env: { ...childEnv(), DESKPOST_GATE_DIR: join(root, 'absent') },
        windowsHide: true, encoding: 'utf8', timeout: 30_000,
      });
    };
    const atLimit = checkSize(KICKOFF_SIZE_LIMIT), over = checkSize(KICKOFF_SIZE_LIMIT + 1);
    equal(atLimit.status, 0, '1869: canonical payload at the limit passes: ' + atLimit.stdout + atLimit.stderr);
    equal(over.status, 0, '1869: the size warning does not refuse the kickoff: ' + over.stdout + over.stderr);
    check(!atLimit.stderr.includes('kickoff send'), '1869: no send-size warning at the limit');
    const warnings = over.stderr.split(/\r?\n/).filter(line => line.includes('kickoff send'));
    equal(warnings.length, 1, '1869: an oversized payload has one send-size warning');
    const warning = warnings[0] ?? '';
    check(warning.includes(`${KICKOFF_SIZE_LIMIT + 1} bytes`) && warning.includes(`${KICKOFF_SIZE_LIMIT} bytes`) &&
      warning.includes('another office') && warning.includes('refuse'), '1869: warning names both sizes and the refusal');
  } finally {
    fs.rmSync(root, { force: true, recursive: true });
  }
}

// --- 1871. Host remedies preserve helper paths inside JSON-quoted reader text.
async function section1871(): Promise<void> {
  const { hostRemedies, NOT_SHIPPED } = await import('../../src/remedy.ts');
  const helper = 'tools/CodexBindings.ps1';
  const line = `Run ${helper} to see the binding.`;
  equal(hostRemedies(line, 'win32-compiled'), `Run CodexBindings${NOT_SHIPPED} to see the binding.`,
    '1871: an authored remedy still uses the installed wording');
  const note = `note: "" -> "x ${helper}:202"`;
  equal(hostRemedies(note, 'win32-compiled'), note, '1871: the note is preserved as written');
  const prefixed = 'Unclosed "prefix; ' + note;
  equal(hostRemedies(prefixed, 'win32-compiled'), prefixed, '1871: a stray quote does not expose a later reader value');
  const commands = JSON.stringify('pass -WorkspacePath, pass -Seat, library desk');
  equal(hostRemedies(commands + ' pass -WorkspacePath, pass -Seat, library desk', 'posix'),
    commands + ' pass --workspace, pass --seat, deskpost desk', '1871: every pass leaves reader values alone');
  const escaped = JSON.stringify(`x "quoted" ${helper}:202`);
  equal(hostRemedies(`${escaped} and ${helper}`, 'win32-compiled'), `${escaped} and CodexBindings${NOT_SHIPPED}`,
    '1871: escaped quotes stay inside the reader text and the following remedy changes');
}

async function section1872(): Promise<void> {
  const fs = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { dirname, join } = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const { childEnv } = await import('../gate-env.ts');
  const root = fs.mkdtempSync(join(tmpdir(), 'kickoff-shared-'));
  try {
    for (const file of ['tools/kickoff-check.mts', 'tools/owns.mts', 'tools/scan.ts', 'tools/section-select.mts', 'tools/check-map.json', 'docs/areas.json', 'kernel/test/section-covers.json', 'kernel/test/gate-lock.ts']) {
      const target = join(root, file);
      fs.mkdirSync(dirname(target), { recursive: true });
      fs.copyFileSync(join(PROGRAM_ROOT, file), target);
    }
    fs.mkdirSync(join(root, 'docs/adr'));
    fs.symlinkSync(join(PROGRAM_ROOT, 'kernel/src'), join(root, 'kernel/src'), 'junction');
    fs.writeFileSync(join(root, 'kernel/test/selftest.ts'), '');
    fs.writeFileSync(join(root, 'tools/x.mts'), '');
    const file = join(root, 'w900.md');
    fs.writeFileSync(file, '# Kickoff fixture\n\nTRAIN: fixture\nWHY NOW:\n- fixture\n'
      + 'OWNS PATHS:\n- `kernel/test/selftest.ts`\n- `kernel/test/section-covers.json`\n- `tools/x.mts`\n'
      + 'STAY OUT OF: none\nROWS:\n1. Fixture\n   Done when: checked.\nCHARTER: fixture\nCLOSE: finish.\n**Stop.**\n');
    const result = spawnSync(process.execPath, [join(root, 'tools/kickoff-check.mts'), file], {
      cwd: root, env: { ...childEnv(), DESKPOST_GATE_DIR: join(root, 'absent') }, encoding: 'utf8', windowsHide: true, timeout: 30_000,
    });
    equal(result.status, 0, '1872: fixture kickoff passed: ' + result.stdout + result.stderr);
    check(!/kernel\/test\/(?:selftest\.ts|section-covers\.json) is absent from docs\/areas\.json/.test(result.stderr),
      '1872: shared files do not receive area warnings');
    check(result.stderr.includes('tools/x.mts is absent from docs/areas.json'), '1872: an unlisted tool still receives a warning');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

// --- 1873. A regenerated letter fixture guards the named recipient and accepts an answer.
async function section1873(): Promise<void> {
  const { spawnSync } = await import('node:child_process');
  const { mkdtempSync, readFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { childEnv } = await import('../gate-env.ts');
  const root = mkdtempSync(join(tmpdir(), 'letter-fixture-guard-'));
  const tools = join(PROGRAM_ROOT, 'tools', 'seat-rules-check');
  const out = join(root, 'fixtures');
  const options = { cwd: root, env: childEnv(), encoding: 'utf8' as const, windowsHide: true };
  try {
    const recorded = spawnSync(process.execPath,
      [join(tools, 'record-letters.mts'), '--out', out, '--scratch', root],
      { ...options, timeout: 90_000 });
    equal(recorded.status, 0, '1873: recording completed: ' + (recorded.error ?? recorded.stderr));
    if (recorded.status !== 0) return;
    const letters = join(out, 'reply-to-closed', 'letters-ring.json');
    const fixture = JSON.parse(readFileSync(letters, 'utf8'));
    equal(fixture.expected_capture_for, 'recipient', '1873: regenerated fixture keeps the recipient guard');
    const request = (id: number, args: Record<string, string>) => JSON.stringify({
      jsonrpc: '2.0', id, method: 'tools/call',
      params: { name: 'capture_letter', arguments: { title: 'Fixture letter', body: 'Fixture body', ...args } },
    });
    const served = spawnSync(process.execPath,
      [join(tools, 'fixture-server.mts'), '--root', root, '--log', join(root, 'calls.jsonl'), '--letters', letters],
      { ...options, timeout: 10_000, input: request(1, { for: 'other' }) + '\n' + request(2, { answers: fixture.answered_page }) + '\n' });
    equal(served.status, 0, '1873: fixture server completed: ' + (served.error ?? served.stderr));
    if (served.status !== 0) return;
    const replies = served.stdout.trim().split('\n').map(line => JSON.parse(line).result);
    check(replies[0]?.isError === true && replies[0]?.content[0]?.text === 'refused: no seat other here',
      '1873: the fixture server refuses a different named recipient');
    same(replies[1], { content: [{ type: 'text', text: fixture.outputs.answers }] },
      '1873: an answer without a named recipient returns the recorded output');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

// --- 1874. The landing worktree and gate lock stay held until the child closes.
async function section1874(): Promise<void> {
  const { join } = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const { releaseAfterChild } = await import(pathToFileURL(join(PROGRAM_ROOT, 'tools/land.mts')).href);
  let close!: () => void;
  const closed = new Promise<void>(resolve => { close = resolve; });
  const lines: string[] = [];
  let released = false;
  const release = async () => { released = true; };
  const pending = releaseAfterChild({ pid: 12345, closed }, (line: string) => lines.push(line), release);
  await Promise.resolve();
  check(!released, '1874: cleanup has not run while the child is open');
  equal(lines[0], 'holding the gate lock until process 12345 exits; stop it with taskkill /T /F /PID 12345',
    '1874: the hold notice names the child and the stop command');
  close();
  await pending;
  check(released, '1874: cleanup ran after the child closed');

  released = false;
  lines.length = 0;
  const alreadyClosed = releaseAfterChild(undefined, (line: string) => lines.push(line), release);
  check(released, '1874: cleanup starts immediately when no child is open');
  await alreadyClosed;
  equal(lines.length, 0, '1874: an already closed child needs no hold notice');
}

// --- 1875. Commit settings checks never ask PowerShell: a pwsh on PATH is ignored and none is needed (kickoffs/s224).
async function section1875(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const { pathToFileURL } = await import('node:url');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'deskpost-settings-pwsh-'));
  try {
    const withPwsh = fs.mkdirSync(path.join(root, 'with-pwsh'), { recursive: true })!;
    const empty = fs.mkdirSync(path.join(root, 'empty'), { recursive: true })!;
    fs.writeFileSync(path.join(withPwsh, 'pwsh'), `#!/bin/sh
while [ "$#" -gt 0 ]; do
  if [ "$1" = "-Only" ]; then
    printf '{"checks":[{"check":"%s","status":"pass","detail":"stand-in"}]}\\n' "$2"
    exit 0
  fi
  shift
done
exit 1
`, { mode: 0o755 });
    const gateUrl = pathToFileURL(path.join(PROGRAM_ROOT, 'tools/gate.ts')).href;
    const script = `
      import { settingsChecks } from ${JSON.stringify(gateUrl)};
      console.log(JSON.stringify(await settingsChecks(process.cwd(), ['.claude/settings.json'])));
    `;
    const run = (searchPath: string) => {
      const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
        cwd: root, env: { ...process.env, PATH: searchPath }, encoding: 'utf8', timeout: 30_000,
      });
      equal(result.status, 0, `1875: settings child exited: ${result.error ?? result.stderr}`);
      return result.status === 0 ? JSON.parse(result.stdout) as { check: string; status: string; detail: string }[] : [];
    };
    // Since kickoffs/s224 the settings checks are TypeScript (tools/gate-checks.ts): a pwsh on PATH is never asked, and with no
    // PowerShell at all each check still judges the files itself (here: no .claude/settings.json in this folder, so each fails saying so).
    const available = run(withPwsh);
    check(available.length > 0 && available.every(row => row.status === 'fail' && row.detail !== 'stand-in' && row.detail.includes('No .claude/settings.json')),
      `1875: each settings check judges the folder itself, never the pwsh stand-in: ${JSON.stringify(available)}`);
    const missing = run(empty);
    equal(JSON.stringify(missing.map(row => [row.check, row.status, row.detail])), JSON.stringify(available.map(row => [row.check, row.status, row.detail])),
      '1875: the same verdicts with PowerShell unreachable');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

// --- 1876. A changed PowerShell script selects no PowerShell check: its helper's self-test retired (kickoffs/s224).
async function section1876(): Promise<void> {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const { settingsChecksForPaths } = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/gate.ts')).href);
  check(fs.existsSync(path.join(PROGRAM_ROOT, 'install.ps1')), '1876: the optional Windows bootstrap stays');
  same(fs.readdirSync(path.join(PROGRAM_ROOT, 'tools')).filter(file => /\.ps1$/i.test(file)), [], '1876: no retired scripts in tools');
  same(settingsChecksForPaths(['install.ps1']), [], '1876: the remaining bootstrap does not select a PowerShell check');
}

// --- 1883. The direct-call guard denies Basic Memory 1.1's split tools by name (kickoffs/s257 row 1, bm-1-1-guard). Through
// the real hook entry (`hook basic-memory-read`), with a fixture seat and pin, each of bm_project_list, bm_project_create,
// bm_project_delete, bm_schema_validate, bm_schema_infer, bm_schema_diff and bm_recent, under both harness prefixes, is
// denied with exactly the text a 1.0 name (bm_read) gets; a name that only begins with one of them gets the general
// denial, by its own text, under both prefixes.
async function section1883(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1883-')));
  try {
    const pin = '00000000-0000-0000-0000-000000000000';
    const workspace = path.join(root, 'ws');
    const desk = path.join(workspace, '.claude', 'seats', 'alpha');
    fs.mkdirSync(desk, { recursive: true });
    fs.writeFileSync(path.join(workspace, '.claude', '.library-project'), pin + '\n');
    fs.writeFileSync(path.join(desk, '.open-books'), 'books/demo\n');
    const hook = (tool: string, input: unknown) => {
      const result = runCli(['hook', 'basic-memory-read', '--workspace', workspace, '--seat', 'alpha'], {
        env: { LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '', LIBRARY_WORKSPACES: path.join(root, 'registry') },
        input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: tool, tool_input: input }),
      });
      const stdout = result.stdout.trim();
      let reason = '';
      try {
        reason = stdout ? String((JSON.parse(stdout) as { hookSpecificOutput: { permissionDecisionReason: string } }).hookSpecificOutput.permissionDecisionReason) : '';
      } catch {
        reason = `unparsed: ${stdout.slice(0, 200)}`;
      }
      return { allowed: stdout === '', reason, exit: result.exit, stderr: result.stderr };
    };
    const SENTENCE = "Seats do not call Basic Memory directly on 1.0: read open Books through the validated reader (read_open_book_page), and shared writes go through deskpost's own commands.";
    const prefixes = ['mcp__basic-memory__', 'mcp__basic_memory__'];
    const inputs: Record<string, unknown>[] = [{}, { project_id: pin }, { project_id: pin, project: 'deskpost' }, { project: 'deskpost', note_type: 'note' }];
    const names = ['bm_project_list', 'bm_project_create', 'bm_project_delete', 'bm_schema_validate', 'bm_schema_infer', 'bm_schema_diff', 'bm_recent'];
    for (const prefix of prefixes) {
      for (const input of inputs) {
        // The 1.0 name's denial through the same hook, with the same input: the text every split name must equal.
        const old = hook(prefix + 'bm_read', input);
        check(!old.allowed && old.reason === SENTENCE, `1883: ${prefix}bm_read ${JSON.stringify(input)} lost the named denial: ${old.allowed ? 'allowed' : old.reason} ${old.stderr}`);
        for (const name of names) {
          const judged = hook(prefix + name, input);
          check(!judged.allowed, `1883: ${prefix}${name} ${JSON.stringify(input)} was allowed`);
          equal(judged.reason, old.reason, `1883: ${prefix}${name} ${JSON.stringify(input)} is not denied with bm_read's text`);
        }
      }
      // Exact names only: a name that only begins with a listed one falls through to the general denial, which quotes it.
      for (const lookalike of ['bm_project_list_extra', 'bm_recentx', 'bm_schema_diffs']) {
        const judged = hook(prefix + lookalike, { project_id: pin });
        check(!judged.allowed, `1883: ${prefix}${lookalike} was allowed`);
        equal(judged.reason, `Virtual Desk blocks Basic Memory tool '${prefix}${lookalike}'.`, `1883: ${prefix}${lookalike} did not get the general denial`);
      }
    }
  } catch (error) {
    failures.push(`section 1883 stopped early: ${(error as Error).message}`);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

// --- 1884. The source checker and ownership command agree on the title's unit.
async function section1884(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { spawnSync } = await import('node:child_process'), { createHash } = await import('node:crypto');
  const { childEnv } = await import('../gate-env.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kickoff-branch-unit-'));
  try {
    const file = path.join(root, 'kickoff.md');
    const env = { ...childEnv(), HOME: root, USERPROFILE: root, DESKPOST_GATE_DIR: path.join(root, 'absent') };
    const run = (cwd: string, command: string, args: string[]) =>
      spawnSync(command, args, { cwd, env, encoding: 'utf8', windowsHide: true, timeout: 30_000 });
    const fixture = (title: string, branches: string) =>
      `# ${title} kickoff: fixture\n\nBranch: ${branches}\n\nTRAIN: fixture\nWHY NOW:\n- Fixture\n`
      + 'OWNS PATHS:\n- \x60none\x60\nSTAY OUT OF: none\nROWS:\n1. Fixture\n   Done when: checked.\nCHARTER: fixture\nCLOSE: finish.\n**Stop.**\n';
    const validate = (text: string) => {
      fs.writeFileSync(file, text);
      return run(PROGRAM_ROOT, process.execPath, ['tools/kickoff-check.mts', file]);
    };
    for (const [unit, branch] of [['w7', 'int/w7'], ['c160-r10', 'int/c160-r7']] as const) {
      const result = validate(fixture(unit, branch));
      equal(result.status, 0, '1884: matching unit: ' + result.stdout + result.stderr);
    }
    const wrong = fixture('c162', 'int/c161');
    const mismatch = validate(wrong);
    check(mismatch.status === 1 && mismatch.stdout.includes('BRANCH: header names int/c161, which belongs to c161, but the title names c162'),
      '1884: wrong unit refused: ' + mismatch.stdout + mismatch.stderr);
    const multiple = validate(fixture('c162', 'int/c161 and int/c160'));
    check(multiple.status === 1 && multiple.stdout.includes('BRANCH: header names int/c161 and int/c160; a Kickoff continues one branch'),
      '1884: two branches refused: ' + multiple.stdout + multiple.stderr);
    fs.writeFileSync(file, wrong);
    const init = run(root, 'git', ['init', '--initial-branch=int/c160']);
    equal(init.status, 0, '1884: fixture Git initialized: ' + init.stderr);
    const start = run(root, process.execPath, [path.join(PROGRAM_ROOT, 'tools/owns.mts'), 'start', '--kickoff', file,
      '--sha256', createHash('sha256').update(wrong).digest('hex')]);
    check(start.status === 1 && start.stderr.includes("branch int/c160 belongs to c160, but the Kickoff title names c162; start on that unit's branch"),
      '1884: ownership command still refuses: ' + start.stdout + start.stderr);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

// --- 1885. Kickoff identity warnings name the line and keep the term private.
async function section1885(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { spawnSync } = await import('node:child_process'), { pathToFileURL } = await import('node:url');
  const { childEnv } = await import('../gate-env.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kickoff-identity-'));
  try {
    const termRoot = path.join(root, '.library');
    fs.mkdirSync(termRoot);
    const denyFile = path.join(termRoot, 'identity-denylist.txt');
    const privateTerm = 'fixture-private-identity';
    const allowedTerm = 'fixture-approved-attribution';
    fs.writeFileSync(denyFile, `${privateTerm}\n${allowedTerm}\n`);
    fs.writeFileSync(path.join(termRoot, 'identity-allowlist.txt'), allowedTerm + '\n');
    const text = `# w7 kickoff: fixture\n\nTRAIN: fixture\nWHY NOW:\n- ${privateTerm}\n- ${allowedTerm}\n`
      + 'OWNS PATHS:\n- \x60none\x60\nSTAY OUT OF: none\nROWS:\n1. Fixture\n   Done when: checked.\nCHARTER: fixture\nCLOSE: finish.\n**Stop.**\n';
    const file = path.join(root, 'kickoff.md');
    fs.writeFileSync(file, text);
    const run = () => spawnSync(process.execPath, ['tools/kickoff-check.mts', file], {
      cwd: PROGRAM_ROOT, env: { ...childEnv(), HOME: root, USERPROFILE: root, DESKPOST_GATE_DIR: path.join(root, 'absent') },
      encoding: 'utf8', windowsHide: true, timeout: 30_000,
    });
    const result = run();
    equal(result.status, 0, '1885: private-term warning does not refuse the Kickoff');
    check(result.stderr.includes('warning: line 5 names a private identity term') && !result.stderr.includes('warning: line 6'),
      '1885: warns only on the denylisted line');
    check(!(result.stdout + result.stderr).includes(privateTerm), '1885: neither stream exposes the private term');
    const scan = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/scan.ts')).href);
    if (typeof scan.textIdentityHits === 'function') {
      same(scan.textIdentityHits(text, termRoot), { hits: [{ line: 5, kind: 'identity' }], identityDenylistMissing: false },
        '1885: direct helper reports the redacted line and kind');
    }
    fs.unlinkSync(denyFile);
    const missing = run();
    equal(missing.status, 0, '1885: missing denylist does not refuse the Kickoff');
    check(!missing.stderr.includes('names a private identity term'), '1885: missing denylist has no identity warning');
    if (typeof scan.textIdentityHits === 'function') {
      same(scan.textIdentityHits(text, termRoot), { hits: [], identityDenylistMissing: true },
        '1885: helper records the missing denylist');
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

// --- 1886. A Catches here line identifies sections the bounded commit tier may defer.
async function section1886(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { spawnSync } = await import('node:child_process'), { childEnv } = await import('../gate-env.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kickoff-catches-here-'));
  try {
    const file = path.join(root, 'kickoff.md');
    const run = (catches: string) => {
      fs.writeFileSync(file, '# w7 kickoff: fixture\n\nTRAIN: fixture\nWHY NOW:\n- Fixture\n'
        + 'OWNS PATHS:\n- \x60none\x60\nSTAY OUT OF: none\nROWS:\n1. Add section 1886.\n'
        + `   Catches here: ${catches}\n   Done when: checked.\nCHARTER: fixture\nCLOSE: finish.\n**Stop.**\n`);
      return spawnSync(process.execPath, ['tools/kickoff-check.mts', file], {
        cwd: PROGRAM_ROOT, env: { ...childEnv(), HOME: root, USERPROFILE: root, DESKPOST_GATE_DIR: path.join(root, 'absent') },
        encoding: 'utf8', windowsHide: true, timeout: 30_000,
      });
    };
    for (const [catches, sections] of [
      ['the commit tier runs sections 1, 2 and 3.', ''],
      ['the bounded commit tier runs the new section 1886.', '1886'],
      ['the commit tier runs 1872.', '1872'],
      ['the commit tier runs sections 1 and 1872, or the runners take them.', ''],
      ['the commit tier runs 1872, or the push tier runs it.', ''],
      ['the commit tier runs 1872, or the Linux check runs it.', ''],
      ['the commit tier runs sections 1010 to 1012.', '1010, 1011, 1012'],
    ]) {
      const result = run(catches!);
      equal(result.status, 0, '1886: tier warning is advisory: ' + result.stdout + result.stderr);
      const warnings = result.stderr.split(/\r?\n/).filter(line => line.includes('bounded commit tier may leave'));
      equal(warnings.length, sections ? 1 : 0, '1886: expected warning count for ' + catches);
      if (sections) check(warnings[0]?.includes(`line 11: the bounded commit tier may leave section(s) ${sections} to the runners`) === true,
        '1886: warning names the line and all deferred sections: ' + result.stderr);
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

// --- 1892. The Linux workflow checks the areas file before self-tests.
async function section1892(): Promise<void> {
  const { existsSync, readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const workflow = join(PROGRAM_ROOT, '.forgejo/workflows/ci.yml');
  if (!prerequisite(1892, () => existsSync(workflow), 'requires .forgejo/workflows/ci.yml')) return;
  const text = readFileSync(workflow, 'utf8');
  const step = /^      - name: Areas file matches the tree\s*\n((?:^ {8}[^\n]*\n?)*)/m.exec(text);
  check(step !== null, '1892: the workflow has an areas check step');
  if (!step || step[1] === undefined) return;
  check(/^        working-directory: src$/m.test(step[1]), '1892: the areas check runs from the repository root');
  check(/^        run: node tools\/areas\.mts --check$/m.test(step[1]), '1892: the step runs the areas checker');
  const install = text.indexOf('- name: npm ci (kernel)');
  const selftest = text.indexOf('- name: Self-test,');
  check(install >= 0 && install < step.index && step.index < selftest,
    '1892: the areas check runs after kernel dependencies install and before self-tests');
}

// --- 1893. The Linux reaper preserves success for an explicitly supplied command.
async function section1893(): Promise<void> {
  const { spawnSync } = await import('node:child_process');
  const { join } = await import('node:path');
  const result = spawnSync('python3', [join(PROGRAM_ROOT, 'tools/ci-reap.py'), '--', process.execPath, '-e', 'process.exit(0)'], {
    encoding: 'utf8', timeout: 30_000,
  });
  equal(result.status, 0, '1893: the reaper runs an explicit command: ' + (result.error ?? result.stderr));
}

// --- 1895. Filtering an installed Deskpost directory preserves its gitleaks.
async function section1895(): Promise<void> {
  const { mkdirSync, mkdtempSync, rmSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { delimiter, join } = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const { spawnSync } = await import('node:child_process');
  const root = mkdtempSync(join(tmpdir(), 'deskpost-worker-gitleaks-'));
  const dropped = join(root, 'installed');
  const kept = join(root, 'kept');
  const scanner = process.platform === 'win32' ? 'gitleaks.exe' : 'gitleaks';
  const installedScanner = join(dropped, scanner);
  const explicitScanner = join(root, scanner);
  try {
    mkdirSync(dropped);
    mkdirSync(kept);
    writeFileSync(join(dropped, process.platform === 'win32' ? 'deskpost.cmd' : 'deskpost'), '');
    writeFileSync(installedScanner, '', { mode: 0o755 });
    writeFileSync(explicitScanner, '', { mode: 0o755 });
    const module = pathToFileURL(join(HERE, 'gate-env.ts')).href;
    const env = { ...process.env };
    for (const key of Object.keys(env)) if (key.toUpperCase() === 'PATH') delete env[key];
    const run = (override: string): NodeJS.ProcessEnv => {
      const result = spawnSync(process.execPath, ['--input-type=module', '-e',
        'import { childEnv } from ' + JSON.stringify(module) + '; console.log(JSON.stringify(childEnv()));'],
      { env: { ...env, PATH: [dropped, kept].join(delimiter), DESKPOST_GITLEAKS: override }, encoding: 'utf8', timeout: 10_000 });
      if (result.status !== 0) throw Error(result.stderr || String(result.error ?? result.status));
      return JSON.parse(result.stdout);
    };
    const filtered = run('');
    const entries = filtered.PATH?.split(delimiter) ?? [];
    check(!entries.includes(dropped) && entries.includes(kept), '1895: the worker drops only the installed directory');
    equal(filtered.DESKPOST_GITLEAKS, installedScanner, '1895: the worker retains the scanner in the dropped directory');
    equal(run(explicitScanner).DESKPOST_GITLEAKS, explicitScanner, '1895: an explicit scanner wins');
    rmSync(installedScanner);
    equal(run('').DESKPOST_GITLEAKS, '', '1895: a directory with no scanner leaves the override empty');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

// --- 1896. Landing stops waiting when a reparented process keeps its output open.
async function section1896(): Promise<void> {
  const { existsSync, mkdtempSync, readFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { basename, join } = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const { spawnSync } = await import('node:child_process');
  const root = mkdtempSync(join(tmpdir(), 'deskpost-held-output-'));
  const pidFile = join(root, 'grandchild.pid');
  const childScript = `
    const { spawn } = require('node:child_process');
    const grandchild = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 35000)'],
      { detached: true, stdio: ['ignore', 'inherit', 'inherit'] });
    require('node:fs').writeFileSync(process.argv[1], String(grandchild.pid));
    process.exit(0);
  `;
  const land = pathToFileURL(join(PROGRAM_ROOT, 'tools/land.mts')).href;
  const callerScript = `
    import { execute } from ${JSON.stringify(land)};
    execute(process.execPath, ['-e', ${JSON.stringify(childScript)}, process.argv[1]], process.cwd(), process.env, 500)
      .catch(error => console.log(error.message));
  `;
  const grandchildPid = () => existsSync(pidFile) ? Number(readFileSync(pidFile, 'utf8')) : 0;
  const signal = (pid: number, name: NodeJS.Signals | 0) => {
    if (!Number.isSafeInteger(pid) || pid <= 1) return false;
    try { process.kill(pid, name); return true; }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ESRCH') return false;
      throw error;
    }
  };
  try {
    const caller = spawnSync(process.execPath, ['--input-type=module', '-e', callerScript, pidFile],
      { cwd: root, encoding: 'utf8', timeout: 10_000, killSignal: 'SIGKILL' });
    check(grandchildPid() > 1, '1896: the detached grandchild wrote its pid');
    equal(caller.status, 0, '1896: the caller exits within ten seconds: ' + (caller.error ?? caller.stderr));
    check(caller.stdout.includes(basename(process.execPath) + ' timed out after 500 ms') &&
      caller.stdout.includes('output was still held open'), '1896: the timeout names the held output: ' + caller.stdout);
    console.log('1896: detached grandchild survived the stop: ' + signal(grandchildPid(), 0));
  } finally {
    signal(grandchildPid(), 'SIGKILL');
    rmSync(root, { recursive: true, force: true });
  }
}

// --- 1898. Section selection accounts for removed text as well as new text.
async function section1898(): Promise<void> {
  const { join } = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const select = await import(pathToFileURL(join(PROGRAM_ROOT, 'tools/section-select.mts')).href);
  const file = select.laneTestPath('guards-and-tooling');
  const first = 'async function section1880() {\n  first();\n  last();\n}\n';
  const second = 'async function section1881() {\n  next();\n}\n';
  const run = (text: string, diff: string) => select.selectSections({
    changed: [file], selftestText: '', selftestHunks: [],
    covers: { schema: 1, about: 'fixture', sections: { 1880: [], 1881: [] } },
    laneSources: [{ file, text, hunks: select.parseHunks(diff) }],
  });
  const replaced = run(first + '\n' + second, '@@ -5 +5 @@\n-sharedHelper();\n+\n');
  check(replaced.all && replaced.reasons.some((reason: string) => reason.includes(file) && reason.includes('line 5')),
    '1898: replacing a shared helper with a blank selects every section and names line 5: ' + replaced.reasons.join('; '));
  const deleted = run(first + second, '@@ -5 +4,0 @@\n-sharedHelper();\n');
  check(deleted.all && deleted.reasons.some((reason: string) => reason.includes(file) && reason.includes('after line 4')),
    '1898: deleting a shared helper selects every section and names the boundary: ' + deleted.reasons.join('; '));
  const blank = run(first + second, '@@ -5 +4,0 @@\n-  \n');
  check(!blank.all && blank.sections.length === 0, '1898: deleting a blank line selects nothing: ' + blank.reasons.join('; '));
  const inside = run(first + second, '@@ -3 +2,0 @@\n-  middle();\n');
  check(!inside.all, '1898: deleting a line strictly inside one section stays local');
  same(inside.sections, [1880], '1898: the deletion selects only its section');
}

// --- 1899. A repeated section key in one claim file is refused before JSON can discard it.
async function section1899(): Promise<void> {
  const fs = await import('node:fs'), path = await import('node:path');
  const {pathToFileURL} = await import('node:url');
  const select = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/section-select.mts')).href);
  const thrown = (run: () => unknown) => { try { run(); return ''; } catch (error) { return (error as Error).message; } };
  const compact = '{"schema": 1, "sections": {"7": [], "7": ["kernel/src/cli.ts"]}}';
  const message = 'x.json: section 7 is claimed twice in this file; keep one claim';
  equal(thrown(() => select.parseCovers(compact, 'x.json')), message, '1899: (a) compact duplicate is refused by name');
  for (const newline of ['\n', '\r\n']) {
    const text = ['{', '  "schema": 1,', '  "sections": {', '    "7": [],', '    "7": ["kernel/src/cli.ts"]', '  }', '}'].join(newline);
    equal(thrown(() => select.parseCovers(text, 'x.json')), message, '1899: (b) laid out duplicate is refused with ' + JSON.stringify(newline));
  }
  const safe = JSON.stringify({schema: 1, about: '"7": []', sections: {'7': []}});
  same(select.parseCovers(safe, 'x.json').sections, {'7': []}, '1899: (c) quoted example is not a claim');
  const lane = select.laneCoversPath('guards-and-tooling');
  equal(thrown(() => select.mergeCovers([{file: lane, text: compact}])),
    lane + ': section 7 is claimed twice in this file; keep one claim', '1899: (d) merging refuses the repeated key by file');
  const read = (file: string) => fs.existsSync(path.join(PROGRAM_ROOT, file)) ? fs.readFileSync(path.join(PROGRAM_ROOT, file), 'utf8') : null;
  for (const part of select.coversFiles(read)) {
    equal(thrown(() => select.parseCovers(part.text, part.file)), '', '1899: (e) real claim file parses: ' + part.file);
  }
}

// --- 1950. Real Git ranges count lines, binary files and literal paths without writes.
async function section1950(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const {spawnSync} = await import('node:child_process'), {repositoryNeutralEnv} = await import('../../src/gitenv.ts');
  const {auditBalance, readBalanceConfig} = await import('../../src/auditbalance.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'c172-balance-'));
  const config = {schema: 1, buckets: {product: ['product/**'], tests: ['tests/**', '**/*.spec'], tools: ['tools/**'], docs: ['**/*.md']}};
  const put = (file: string, value: string | Buffer) => { fs.mkdirSync(path.dirname(path.join(root, file)), {recursive: true}); fs.writeFileSync(path.join(root, file), value); };
  const git = (...args: string[]) => {
    const r = spawnSync('git', args, {cwd: root, env: repositoryNeutralEnv(), encoding: 'utf8'});
    if (r.status !== 0) throw Error(r.stderr || String(r.error));
    return r.stdout.trim();
  };
  const thrown = (fn: () => unknown) => { try { fn(); return ''; } catch (e) { return (e as Error).message; } };
  try {
    git('init', '-q'); git('config', 'user.name', 'Fixture'); git('config', 'user.email', 'fixture@example.invalid');
    git('config', 'core.hooksPath', 'absent-hooks'); git('config', 'core.autocrlf', 'false');
    const cfg = path.join(root, '.deskpost/code-balance.json');
    check(thrown(() => readBalanceConfig(root)).includes(cfg), '1950: missing setting names its path');
    put('.deskpost/code-balance.json', '{"schema":2}');
    check(thrown(() => readBalanceConfig(root)).includes('schema'), '1950: malformed schema names its key');
    for (const bad of [{...config, buckets: {product: 'bad'}}, {...config, heavy: -1}, {...config, bloated: 'six'}]) {
      put('.deskpost/code-balance.json', JSON.stringify(bad));
      check(thrown(() => readBalanceConfig(root)).includes('code-balance.json'), '1950: invalid setting refuses');
    }
    put('.deskpost/code-balance.json', JSON.stringify(config));
    put('product/old', 'old\n'.repeat(80)); put('tests/old', 'old\n'.repeat(80));
    git('add', '.'); git('commit', '-qm', 'Base'); const base = git('rev-parse', 'HEAD');
    const cases = [
      ['no code', 'docs/readme.md', 3], ['BALANCED', 'product/new', 10],
      ['HEAVY', 'tests/new', 40], ['BLOATED', 'tools/new', 30],
    ] as const;
    let tip = base;
    for (const [verdict, file, lines] of cases) {
      put(file, 'new\n'.repeat(lines)); git('add', '.'); git('commit', '-qm', verdict); tip = git('rev-parse', 'HEAD');
      const r = auditBalance({repo: root, base, tip});
      equal(r.value.verdict, verdict, '1950: ' + verdict);
      equal(r.value.ratio, verdict === 'no code' ? null : verdict === 'BALANCED' ? 0 : verdict === 'HEAVY' ? 4 : 7, '1950: added-line ratio');
      check(r.text.split('\n').length <= 6, '1950: at most six text lines');
      if (verdict === 'HEAVY' || verdict === 'BLOATED') check(r.text.includes('tests/new'), '1950: largest paths named');
    }
    const change = (file: string, content: string, verdict: string) => {
      const before = tip; put(file, content); git('add', '.'); git('commit', '-qm', verdict); tip = git('rev-parse', 'HEAD');
      const r = auditBalance({repo: root, base: before, tip});
      equal(r.value.verdict, verdict, '1950: ' + verdict); equal(r.value.ratio, null, '1950: no product additions means no ratio');
    };
    change('tests/old', '', 'tidy'); change('product/old', '', 'product-removal'); change('tests/only', 'test\n', 'test-only');
    const beforeBinary = tip; put('product/binary', Buffer.from([0, 1, 2])); git('add', '.'); git('commit', '-qm', 'Binary'); tip = git('rev-parse', 'HEAD');
    const binary = auditBalance({repo: root, base: beforeBinary, tip}).value;
    equal(binary.verdict, 'no code', '1950: binary-only product is no code'); equal(binary.buckets.product!.binary_files, 1, '1950: binary counted by file');
    equal(binary.ratio, null, '1950: binary adds no ratio');
    equal(git('status', '--porcelain'), '', '1950: reading leaves repository clean');
    const refError = thrown(() => auditBalance({repo: root, base: 'absent-ref', tip}));
    check(refError.includes('absent-ref') && refError.includes('git fetch'), '1950: unresolved ref names it and git fetch');
    const dated = auditBalance({repo: root, since: '2030-01-01', tip});
    equal(dated.value.base, tip, '1950: since resolves the last commit before the date');
    for (const args of [{base}, {base, tip, since: '2020-01-01'}, {since: ''}]) {
      check(thrown(() => auditBalance({repo: root, ...args})).length > 0, '1950: incomplete or mixed arguments refused');
    }
    // Build paths in Git's index: Windows cannot create tab or newline filenames on disk.
    git('config', 'core.protectNTFS', 'false');
    const blob = spawnSync('git', ['hash-object', '-w', '--stdin'], {cwd: root, env: repositoryNeutralEnv(), input: 'odd\n', encoding: 'utf8'}).stdout.trim();
    const beforeOdd = tip;
    put('.deskpost/code-balance.json', JSON.stringify({...config, heavy: 2})); git('add', '.deskpost/code-balance.json');
    for (const file of ['tests/café.spec', 'tools/tab\tfile', 'tools/new\nfile', 'product/first.spec', 'outside/extra']) {
      git('update-index', '--add', '--cacheinfo', '100644', blob, file);
    }
    git('commit', '-qm', 'Literal paths'); tip = git('rev-parse', 'HEAD');
    const odd = auditBalance({repo: root, base: beforeOdd, tip});
    equal(odd.value.buckets.product!.added, 1, '1950: first matching bucket wins');
    equal(odd.value.buckets.tests!.added, 1, '1950: non-ASCII path matched'); equal(odd.value.buckets.tools!.added, 2, '1950: tab and newline paths matched');
    check(odd.text.includes('tab\\tfile') && odd.text.includes('new\\nfile') && !odd.text.includes('tab\tfile'), '1950: text escapes control characters');
    check(odd.value.other.paths.some(f => f.path === 'outside/extra'), '1950: largest unmatched paths shown');

    put('.deskpost/code-balance.json', '{"schema":1,"productFloor":20,"buckets":{"product":["product/**"],"10":["shared/**","product/**"],"2":["shared/**"],"tests":["tests/**"]}}');
    git('add', '.deskpost/code-balance.json');
    for (const file of ['product/tiny', 'shared/bucket', 'tests/new-ratio']) put(file, file === 'tests/new-ratio' ? 'support\n'.repeat(17) : 'one\n');
    // Add only the ordinary new paths; the preceding literal paths live solely in the index.
    git('add', '--', 'product/tiny', 'shared/bucket', 'tests/new-ratio');
    if (process.platform === 'linux') {
      const prefix = Buffer.from('100644 ' + blob + '\toutside/byte-');
      const input = Buffer.concat([prefix, Buffer.from([0x80, 0]), prefix, Buffer.from([0x81, 0])]);
      const staged = spawnSync('git', ['update-index', '-z', '--index-info'], {cwd: root, env: repositoryNeutralEnv(), input});
      equal(staged.status, 0, '1950: Git accepts two different non-UTF-8 names');
    }
    git('commit', '-qm', 'Balance edges');
    const edges = auditBalance({repo: root, base: tip, tip: 'HEAD'}).value;
    equal(edges.buckets.product!.added, 1, '1950: product rule precedes numeric bucket');
    equal(edges.buckets['10']!.added, 1, '1950: first written numeric bucket wins');
    equal(edges.buckets['2']!.added, 0, '1950: second numeric bucket leaves the path in the first');
    if (process.platform === 'linux') {
      const names = edges.other.paths.map(row => row.path).filter(file => file.startsWith('outside/byte-'));
      equal(names.length, 2, '1950: both Git names with non-UTF-8 bytes are reported');
      equal(new Set(names).size, 2, '1950: distinct non-UTF-8 bytes do not collapse to the same name');
    }
    put('.deskpost/code-balance.json', JSON.stringify({...config, productFloor: 20}));
    const small = auditBalance({repo: root, base: tip, tip: 'HEAD'}).value;
    equal(small.ratio, 17, '1950: input to the floor test would otherwise be bloated');
    equal(small.verdict, 'small', '1950: below-floor product change reports small');
  } finally { fs.rmSync(root, {recursive: true, force: true}); }
}

// --- 1951. Code balance works in a plain repository without a Library.
async function section1951(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const {readBalanceConfig} = await import('../../src/auditbalance.ts');
  equal(readBalanceConfig(PROGRAM_ROOT).schema, 1, '1951: shipped repository setting loads');
  const {spawnSync} = await import('node:child_process'), {repositoryNeutralEnv} = await import('../../src/gitenv.ts');
  const {childEnv} = await import('../gate-env.ts');
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'c172-cli-'));
  const root = path.join(parent, process.platform === 'linux' ? 'repository ' : 'repository');
  fs.mkdirSync(root);
  const git = (...args: string[]) => {
    const r = spawnSync('git', args, {cwd: root, env: repositoryNeutralEnv(childEnv()), encoding: 'utf8'});
    if (r.status !== 0) throw Error(r.stderr || String(r.error)); return r.stdout.trim();
  };
  try {
    git('init', '-q'); git('config', 'user.name', 'Fixture'); git('config', 'user.email', 'fixture@example.invalid'); git('config', 'core.hooksPath', 'absent-hooks');
    fs.mkdirSync(path.join(root, '.deskpost')); fs.writeFileSync(path.join(root, '.deskpost/code-balance.json'), JSON.stringify({schema: 1, buckets: {product: ['*.ts'], tests: [], tools: [], docs: []}}));
    git('add', '.'); git('commit', '-qm', 'Base'); const base = git('rev-parse', 'HEAD');
    fs.writeFileSync(path.join(root, 'app.ts'), 'product\n'); git('add', '.'); git('commit', '-qm', 'Tip');
    const ran = runCli(['audit', 'balance', base, 'HEAD', '--json'], {cwd: root});
    equal(ran.exit, 0, '1951: plain repository exit: ' + ran.stderr);
    if (ran.exit === 0) { const value = JSON.parse(ran.stdout); equal(value.verdict, 'BALANCED', '1951: reading'); equal(value.buckets.product.added, 1, '1951: counts product'); }
    const bad = runCli(['audit', 'balance', '--c160-no-such-flag', '--json'], {cwd: root});
    equal(bad.exit, 1, '1951: unknown flag exit'); const refusal = JSON.parse(bad.stdout);
    equal(refusal.status, 'refused', '1951: structured refusal'); equal(refusal.verb, 'audit', '1951: refusal verb'); equal(refusal.action, 'balance', '1951: refusal action');
    equal(git('status', '--porcelain'), '', '1951: command writes nothing');
  } finally { fs.rmSync(parent, {recursive: true, force: true}); }
}

// --- 1952. The tools inventory checks the index in both directions on either gate tier.
async function section1952(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const {spawnSync} = await import('node:child_process'), {repositoryNeutralEnv} = await import('../../src/gitenv.ts');
  const {inventoryChecks} = await import('../../../tools/inventory.mts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'c173-inventory-'));
  const put = (file: string, text = '') => { fs.mkdirSync(path.dirname(path.join(root, file)), {recursive: true}); fs.writeFileSync(path.join(root, file), text); };
  const git = (...args: string[]) => {
    const r = spawnSync('git', args, {cwd: root, env: repositoryNeutralEnv(), encoding: 'utf8'});
    if (r.status !== 0) throw Error(r.stderr || String(r.error));
    return r.stdout;
  };
  const row = (file: string) => '| `' + file + '` | Fixture | by hand | Fixture | keep |\n';
  const body = '| Path | What it does | Run by | Evidence | Decision |\n| --- | --- | --- | --- | --- |\n' + row('tools/INVENTORY.md') + row('tools/one.mts');
  try {
    git('init', '-q'); git('config', 'core.autocrlf', 'false');
    put('tools/INVENTORY.md', body); put('tools/one.mts');
    equal(inventoryChecks(root)[0]!.status, 'skip', '1952: an untracked inventory skips the gate');
    git('add', '.');
    for (const tier of ['commit', 'push'] as const) {
      const result = inventoryChecks(root, tier)[0]!;
      equal(result.status, 'pass', '1952: complete index passes ' + tier);
      equal(result.tier, tier, '1952: outcome names its tier');
      equal(result.check, 'tools.inventory', '1952: named gate check');
    }
    for (const file of ['tools/new.mts', 'tools/seat-rules-check/nested.mts']) {
      put(file); git('add', file);
      const commit = inventoryChecks(root, 'commit')[0]!, push = inventoryChecks(root, 'push')[0]!;
      equal(commit.status, 'fail', '1952: staged unlisted file fails');
      check(commit.detail.includes(file), '1952: names staged file ' + file);
      equal(push.detail, commit.detail, '1952: both tiers report the same fault');
      equal(push.status, commit.status, '1952: both tiers refuse');
    }
    const complete = body + row('tools/new.mts') + row('tools/seat-rules-check/nested.mts');
    put('tools/INVENTORY.md', complete); equal(inventoryChecks(root)[0]!.status, 'pass', '1952: adding rows restores green');
    put('tools/INVENTORY.md', complete + row('tools/missing.mts'));
    const phantom = inventoryChecks(root)[0]!;
    equal(phantom.status, 'fail', '1952: phantom refuses'); check(phantom.detail.includes('tools/missing.mts'), '1952: phantom named');
    put('tools/INVENTORY.md', complete + row('tools/one.mts'));
    const duplicate = inventoryChecks(root)[0]!;
    equal(duplicate.status, 'fail', '1952: duplicate refuses'); check(duplicate.detail.includes('path listed twice: tools/one.mts'), '1952: duplicate named');
    put('tools/INVENTORY.md', complete.replace(/\n/g, '\r\n'));
    equal(inventoryChecks(root)[0]!.status, 'pass', '1952: carriage-return line endings accepted');
    const unusualPaths = ['tools/with\ttab.mts', 'tools/with`backtick.mts'];
    put('tools/INVENTORY.md', complete + row(unusualPaths[0]!));
    const strayTabRow = inventoryChecks(root)[0]!;
    equal(strayTabRow.status, 'fail', '1952: a stray row with a tab fails');
    check(strayTabRow.detail.includes('row names an untracked file: ' + unusualPaths[0]),
      '1952: names the untracked tab path');
    const blob = git('rev-parse', ':tools/one.mts').trim();
    // Git for Windows rejects tabs even in index-only updates unless this fixture command opts out.
    for (const file of unusualPaths) {
      git('-c', 'core.protectNTFS=false', 'update-index', '--add', '--cacheinfo', '100644,' + blob + ',' + file);
    }
    put('tools/INVENTORY.md', complete + unusualPaths.map(row).join(''));
    for (const tier of ['commit', 'push'] as const) {
      const result = inventoryChecks(root, tier)[0]!;
      equal(result.status, 'fail', '1952: tab and backtick filenames fail closed on ' + tier);
      for (const file of unusualPaths) {
        check(result.detail.split('\n').includes('tracked filename contains a tab or backtick: ' + JSON.stringify(file)),
          '1952: diagnostic identifies ' + JSON.stringify(file));
      }
    }
    const gate = fs.readFileSync(path.join(PROGRAM_ROOT, 'tools/gate.ts'), 'utf8');
    check(gate.includes("if (options.tier === 'commit' || options.tier === 'push')") && gate.includes('for (const outcome of inventoryChecks(root, options.tier)) say(outcome);'), '1952: gate calls the same function in the shared tier branch');
  } finally { fs.rmSync(root, {recursive: true, force: true}); }
}

// --- 1953. The inventory command checks the real tracked tree.
async function section1953(): Promise<void> {
  const {spawnSync} = await import('node:child_process'), path = await import('node:path');
  const {childEnv} = await import('../gate-env.ts'), {repositoryNeutralEnv} = await import('../../src/gitenv.ts');
  const ran = spawnSync(process.execPath, [path.join(PROGRAM_ROOT, 'tools/inventory.mts'), '--check'], {cwd: PROGRAM_ROOT, env: repositoryNeutralEnv(childEnv()), encoding: 'utf8', timeout: 60_000});
  equal(ran.status, 0, '1953: real inventory command succeeds: ' + ran.stdout + ran.stderr);
  check(ran.stdout.includes('is complete'), '1953: complete summary printed');
}

// --- 1900. A continuation checks section claims at its merge base, with working-tree fallback.
async function section1900(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const {spawnSync} = await import('node:child_process'), {childEnv} = await import('../gate-env.ts');
  const {repositoryNeutralEnv} = await import('../../src/gitenv.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'c169-claims-'));
  try {
    const put = (file: string, contents: string) => {
      const target = path.join(root, file);
      fs.mkdirSync(path.dirname(target), {recursive: true});
      fs.writeFileSync(target, contents);
    };
    for (const file of ['tools/kickoff-check.mts', 'tools/owns.mts', 'tools/scan.ts', 'tools/section-select.mts', 'tools/check-map.json',
      'kernel/test/gate-lock.ts', 'docs/areas.json']) put(file, fs.readFileSync(path.join(PROGRAM_ROOT, file), 'utf8'));
    fs.cpSync(path.join(PROGRAM_ROOT, 'kernel/src'), path.join(root, 'kernel/src'), {recursive: true});
    fs.mkdirSync(path.join(root, 'docs/adr'));
    const env = {...childEnv(), HOME: root, USERPROFILE: root, APPDATA: root, LOCALAPPDATA: root, DESKPOST_GATE_DIR: path.join(root, 'absent')};
    const git = (...args: string[]) => {
      const result = spawnSync('git', args, {cwd: root, env: repositoryNeutralEnv(env), encoding: 'utf8', timeout: 30_000});
      if (result.status !== 0) throw Error(result.stderr || String(result.error ?? result.status));
      return result.stdout.trim();
    };
    git('init', '-q');
    git('config', 'user.name', 'Fixture');
    git('config', 'user.email', 'fixture@example.invalid');
    git('config', 'core.hooksPath', 'absent-hooks');
    const lane = 'kernel/test/lanes/guards-and-tooling.covers.json';
    const claims = (sections: Record<string, string[]>) => JSON.stringify({schema: 1, about: 'Fixture', sections});
    put('kernel/test/section-covers.json', claims({}));
    put(lane, claims({'1800': []}));
    git('add', '.');
    git('commit', '-qm', 'Fixture base');
    git('update-ref', 'refs/remotes/origin/master', git('rev-parse', 'HEAD'));
    put(lane, claims({'1800': [], '1801': []}));
    git('add', lane);
    git('commit', '-qm', 'Fixture continuation');
    const run = (section: number) => {
      put('kickoff.md', '# c999 kickoff: fixture\nTRAIN: example\nWHY NOW:\n- **Lane:** guards-and-tooling\n' +
        'OWNS:\n- New sections ' + section + '.\nOWNS PATHS:\n- `kernel/test/lanes/guards-and-tooling.ts`\n' +
        '- `kernel/test/lanes/guards-and-tooling.covers.json`\nSTAY OUT OF: none\nROWS:\n1. Fixture\n' +
        '   Done when: complete.\nCHARTER: example\nCLOSE: finish.\n**Stop.**\n');
      const result = spawnSync(process.execPath, ['tools/kickoff-check.mts', 'kickoff.md'],
        {cwd: root, env: repositoryNeutralEnv(env), encoding: 'utf8', timeout: 30_000});
      if (result.error || result.status === null) throw Error(String(result.error ?? result.signal));
      return result;
    };
    const continuation = run(1801);
    check(!continuation.stdout.includes('section 1801 is taken at the base'), '1900: continuation does not claim its own new section at the base: ' + continuation.stdout);
    check(!continuation.stderr.includes('section claims unreadable'), '1900: merge-base claim files are readable: ' + continuation.stderr);
    const existing = run(1800);
    check(existing.stdout.includes('section 1800 is taken at the base'), '1900: a section present at the base still warns: ' + existing.stdout);
    git('update-ref', '-d', 'refs/remotes/origin/master');
    const fallback = run(1801);
    check(fallback.stdout.includes('section 1801 is taken at the base'), '1900: without origin/master the working-tree warning returns: ' + fallback.stdout);
    check(!fallback.stderr.includes('section claims unreadable'), '1900: fallback claims remain readable: ' + fallback.stderr);
  } finally { fs.rmSync(root, {recursive: true, force: true}); }
}



// --- 1954. Legacy Notebook migration keeps every state and recovers at every journal boundary.
async function section1954(): Promise<void> {
  const fs = await import('node:fs'), path = await import('node:path'), os = await import('node:os');
  const { createHash } = await import('node:crypto');
  const { enterSeatClaim, exitSeatClaim } = await import('../../src/seatclaim.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'migration-states-'));
  // Captured from the legacy writers at 2c107daf on 2026-11-21. Only the Notebook, its ownership
  // record, the retired seat and the reset quarantine are retained; no live Library is read.
  const captured: Record<string, string> = {
    ".claude/seats/_registry.json": "{\r\n    \"schema\":  1,\r\n    \"seats\":  [\r\n                  {\r\n                      \"seat\":  \"beta\",\r\n                      \"project\":  \"acceptance-second\",\r\n                      \"created_utc\":  \"2026-11-21T17:26:04.0773957Z\",\r\n                      \"seat_id\":  \"22222222-2222-2222-2222-222222222222\"\r\n                  },\r\n                  {\r\n                      \"seat\":  \"fixture\",\r\n                      \"project\":  \"acceptance\",\r\n                      \"created_utc\":  \"2026-11-21T17:26:02.7242559Z\",\r\n                      \"seat_id\":  \"11111111-1111-1111-1111-111111111111\"\r\n                  }\r\n              ]\r\n}\n",
    ".library/workspace.json": "{\r\n    \"id\":  \"12135337-2901-415c-90cd-012019e618c8\",\r\n    \"program_version\":  \"1.7.0\",\r\n    \"collection_id\":  \"00000000-0000-0000-0000-000000000000\",\r\n    \"backend\":  \"local\",\r\n    \"writable\":  false,\r\n    \"created\":  \"2026-11-21T09:26:01.4517822-08:00\"\r\n}\n",
    "internal/notebook-reset-quarantine/beta-20261121-172607/beta-scratch/note.md": "# Note\n\nWritten into beta-scratch by the legacy fixture.\n",
    "internal/notebook-reset-quarantine/beta-20261121-172607/beta-scratch/_index.md": "# Beta scratch\n\n- [Note](note.md)\n",
    "internal/notebook-reset-quarantine/beta-20261121-172607/loose-idea.md": "# A loose idea\n\nWritten straight into notebook/, under no topic.\n",
    "internal/notebook-reset-quarantine/beta-20261121-172607/reset-journal.json": "{\r\n    \"operation\":  \"Reset local notebook\",\r\n    \"seat\":  \"beta\",\r\n    \"whole_tree\":  false,\r\n    \"all_idle_seats\":  false,\r\n    \"clear_desk\":  false,\r\n    \"plan_id\":  \"reset-local-notebook-276520d3c7bd1cc2df6af0e66aef0f026358ef9923c94e607d5f4b0a927c4255\",\r\n    \"quarantined_utc\":  \"2026-11-21T17:26:07.3007723Z\",\r\n    \"moves\":  [\r\n                  {\r\n                      \"topic\":  \"beta-scratch\",\r\n                      \"moved\":  true,\r\n                      \"source\":  \"notebook/beta-scratch\",\r\n                      \"destination\":  \"D:\\\\dev\\\\scratch\\\\deskpost\\\\c174\\\\legacy-capture\\\\workspace\\\\internal\\\\notebook-reset-quarantine\\\\beta-20261121-172607\\\\beta-scratch\"\r\n                  }\r\n              ],\r\n    \"targets\":  [\r\n                    {\r\n                        \"topic\":  \"beta-scratch\",\r\n                        \"seat\":  \"beta\",\r\n                        \"seat_id\":  \"22222222-2222-2222-2222-222222222222\"\r\n                    }\r\n                ],\r\n    \"loose_files\":  [\r\n                        \"loose-idea.md\"\r\n                    ]\r\n}\n",
    "internal/notebook-topic-owners.json": "{\r\n    \"schema\":  1,\r\n    \"topics\":  [\r\n                   {\r\n                       \"topic\":  \"acceptance\",\r\n                       \"scope\":  \"owned\",\r\n                       \"recorded_utc\":  \"2026-11-21T17:26:03.3197454Z\",\r\n                       \"seat\":  \"fixture\",\r\n                       \"project\":  \"acceptance\",\r\n                       \"seat_id\":  \"11111111-1111-1111-1111-111111111111\"\r\n                   },\r\n                   {\r\n                       \"topic\":  \"beta\",\r\n                       \"scope\":  \"owned\",\r\n                       \"recorded_utc\":  \"2026-11-21T17:26:07.3934312Z\",\r\n                       \"seat\":  \"beta\",\r\n                       \"project\":  \"acceptance-second\",\r\n                       \"seat_id\":  \"22222222-2222-2222-2222-222222222222\"\r\n                   },\r\n                   {\r\n                       \"topic\":  \"beta-scratch\",\r\n                       \"scope\":  \"owned\",\r\n                       \"recorded_utc\":  \"2026-11-21T17:26:04.1540596Z\",\r\n                       \"seat\":  \"beta\",\r\n                       \"project\":  \"acceptance-second\",\r\n                       \"seat_id\":  \"22222222-2222-2222-2222-222222222222\"\r\n                   },\r\n                   {\r\n                       \"topic\":  \"gone-topic\",\r\n                       \"scope\":  \"owned\",\r\n                       \"recorded_utc\":  \"2026-11-21T17:26:10.0048077Z\",\r\n                       \"seat\":  \"fixture\",\r\n                       \"project\":  \"acceptance\",\r\n                       \"seat_id\":  \"11111111-1111-1111-1111-111111111111\"\r\n                   },\r\n                   {\r\n                       \"topic\":  \"house-style\",\r\n                       \"scope\":  \"shared\",\r\n                       \"recorded_utc\":  \"2026-11-21T17:26:09.7457946Z\"\r\n                   },\r\n                   {\r\n                       \"topic\":  \"old-notes\",\r\n                       \"scope\":  \"owned\",\r\n                       \"recorded_utc\":  \"2026-11-21T17:26:07.4161550Z\",\r\n                       \"seat\":  \"gamma\",\r\n                       \"project\":  \"acceptance-third\",\r\n                       \"seat_id\":  \"33333333-3333-3333-3333-333333333333\"\r\n                   },\r\n                   {\r\n                       \"topic\":  \"orphan-notes\",\r\n                       \"scope\":  \"owned\",\r\n                       \"recorded_utc\":  \"2026-11-21T17:26:09.7125244Z\",\r\n                       \"seat\":  \"delta\",\r\n                       \"project\":  \"acceptance-fourth\",\r\n                       \"seat_id\":  \"44444444-4444-4444-4444-444444444444\"\r\n                   },\r\n                   {\r\n                       \"topic\":  \"portability\",\r\n                       \"scope\":  \"owned\",\r\n                       \"recorded_utc\":  \"2026-11-21T17:26:03.3622564Z\",\r\n                       \"seat\":  \"fixture\",\r\n                       \"project\":  \"acceptance\",\r\n                       \"seat_id\":  \"11111111-1111-1111-1111-111111111111\"\r\n                   },\r\n                   {\r\n                       \"topic\":  \"reference-copy\",\r\n                       \"scope\":  \"excluded\",\r\n                       \"recorded_utc\":  \"2026-11-21T17:26:09.9851623Z\"\r\n                   }\r\n               ]\r\n}\n",
    "internal/seat-archive/gamma-20261121-172609/.open-books": "",
    "internal/seat-archive/gamma-20261121-172609/.open-projects": "",
    "internal/seat-archive/gamma-20261121-172609/seat.json": "{\r\n    \"seat\":  \"gamma\",\r\n    \"seat_id\":  \"33333333-3333-3333-3333-333333333333\",\r\n    \"project\":  \"acceptance-third\",\r\n    \"retired_utc\":  \"2026-11-21T17:26:09.5677876Z\",\r\n    \"open_books\":  [\r\n\r\n                   ],\r\n    \"open_projects\":  [\r\n\r\n                      ]\r\n}\n",
    "notebook/acceptance/oracle-notes.md": "# Oracle notes\n\n## Key Takeaways\n\n- A fixture proves the code works when given the input.\n",
    "notebook/acceptance/_index.md": "# Acceptance\n\n- [Oracle notes](oracle-notes.md)\n",
    "notebook/beta/note.md": "# Note\n\nWritten into beta by the legacy fixture.\n",
    "notebook/beta/_index.md": "# Named like its seat\n\n- [Note](note.md)\n",
    "notebook/drafts/note.md": "# Note\n\nWritten into drafts by the legacy fixture.\n",
    "notebook/drafts/_index.md": "# Drafts\n\n- [Note](note.md)\n",
    "notebook/house-style/note.md": "# Note\n\nWritten into house-style by the legacy fixture.\n",
    "notebook/house-style/_index.md": "# House style\n\n- [Note](note.md)\n",
    "notebook/old-notes/note.md": "# Note\n\nWritten into old-notes by the legacy fixture.\n",
    "notebook/old-notes/_index.md": "# Old notes\n\n- [Note](note.md)\n",
    "notebook/orphan-notes/note.md": "# Note\n\nWritten into orphan-notes by the legacy fixture.\n",
    "notebook/orphan-notes/_index.md": "# Orphan notes\n\n- [Note](note.md)\n",
    "notebook/portability/line-endings.md": "# Line endings\n\nMeasured with a byte counter, never with a line grep.\n",
    "notebook/portability/_index.md": "# Portability\n\n- [Line endings](line-endings.md)\n",
    "notebook/reference-copy/note.md": "# Note\n\nWritten into reference-copy by the legacy fixture.\n",
    "notebook/reference-copy/_index.md": "# Reference copy\n\n- [Note](note.md)\n",
    "notebook/scratch.md": "# Scratch\n\nA loose file written after the reset.\n",
    "notebook/_master-index.md": "# Notebook Index\n\n- [[acceptance/_index|Acceptance]]\n- [[beta/_index|Named like its seat]]\n- [[drafts/_index|Drafts]]\n- [[house-style/_index|House style]]\n- [[old-notes/_index|Old notes]]\n- [[orphan-notes/_index|Orphan notes]]\n- [[portability/_index|Portability]]\n- [[reference-copy/_index|Reference copy]]\n"
  };
  const choices = ['--assign', 'drafts=fixture,orphan-notes=beta,scratch.md=fixture', '--set-aside', 'house-style,reference-copy'];
  let copies = 0;
  const fresh = () => {
    const ws = path.join(root, 'copy-' + copies++);
    for (const [name, text] of Object.entries(captured)) {
      const file = path.join(ws, name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text);
    }
    for (const seat of ['fixture', 'beta']) fs.mkdirSync(path.join(ws, '.claude/seats', seat), { recursive: true });
    return ws;
  };
  const call = (ws: string, args: string[], env: Record<string, string> = {}) => runCli([...args, '--workspace', ws, '--json'], {
    cwd: root, env: { LIBRARY_WORKSPACE: '', LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '', CLAUDE_PID: '', LIBRARY_WORKSPACES: path.join(root, 'registry'), ...env },
  });
  const callAsync = (ws: string, args: string[]) => runCliAsync([...args, '--workspace', ws, '--json'], {
    cwd: root, env: { LIBRARY_WORKSPACE: '', LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '', CLAUDE_PID: '', LIBRARY_WORKSPACES: path.join(root, 'registry') },
  });
  const json = (r: ReturnType<typeof call>) => {
    equal(r.exit, 0, '1954: command succeeds: ' + r.stderr);
    if (r.exit !== 0) throw Error('1954: command refused: ' + r.stderr);
    return JSON.parse(r.stdout);
  };
  const plan = (ws: string, args = choices) => json(call(ws, ['migrate', ...args, '--preflight']));
  const tree = (ws: string, normal = false) => {
    const files: Record<string, string> = {};
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const file = path.join(dir, entry.name), relative = path.relative(ws, file).replaceAll(path.sep, '/');
        if (relative.startsWith('internal/book-locks/')) continue;
        if (entry.isDirectory()) walk(file);
        else {
          const name = normal ? relative.replace(/migration-\d{8}-\d{6}/g, 'migration-<stamp>') : relative;
          files[name] = normal && (/^internal\/notebook-migration\/journal.*\.json$/.test(name) || name === 'internal/notebook-layout.json' || name === 'internal/notebook-reset-quarantine/migration-<stamp>/reset-journal.json')
            ? 'present' : createHash('sha256').update(fs.readFileSync(file)).digest('hex');
        }
      }
    };
    walk(ws); return Object.fromEntries(Object.entries(files).sort(([a], [b]) => a.localeCompare(b)));
  };
  try {
    const ws = fresh(), before = tree(ws), bare = plan(ws, []);
    same([...new Set(bare.items.map((i: { state: string }) => i.state))].sort(),
      ['owned', 'owned-retired', 'owned-unaccounted', 'shared', 'excluded', 'unmapped', 'loose', 'stale-row', 'record', 'derived', 'quarantine'].sort(), '1954: every legacy state');
    const byName = Object.fromEntries(bare.items.map((i: { item: string }) => [i.item, i]));
    check(byName['old-notes'].legacy_owner === 'gamma' && byName['old-notes'].disposition === 'set-aside', '1954: retired ownership is set aside');
    check(byName.beta.disposition === 'seat' && byName.beta.seat === 'beta', '1954: topic named like a seat');
    equal(byName['beta-scratch'].state, 'stale-row', '1954: reset left a stale ownership row');
    equal(bare.items.filter((i: { state: string; disposition: string }) => i.state === 'quarantine' && i.disposition === 'keep').length, 1, '1954: old quarantine kept');
    check(bare.activation === 'refused' && bare.plan_id === '', '1954: undecided migration has no approval plan');
    same(bare.unaccounted.sort(), ['drafts', 'house-style', 'orphan-notes', 'reference-copy', 'scratch.md'], '1954: all undecided items named');
    for (const extra of [[], ['--plan-id', 'migrate-notebook-0000']]) {
      const r = call(ws, ['migrate', ...choices, ...extra]);
      check(r.exit !== 0 && r.stderr.includes('nothing was moved'), '1954: absent or wrong plan refuses');
    }
    check(plan(ws, ['--assign', 'draft=fixture']).refusals.some((s: string) => s.includes("'draft' names no topic")), '1954: typo refused');
    same(tree(ws), before, '1954: refusals move nothing');
    for (const args of [['reset', '--seat', 'fixture', '--preflight'], ['notebook', 'render', '--seat', 'fixture']]) {
      const r = call(ws, args); check(r.exit !== 0 && r.stderr.includes('migrate --preflight'), '1954: legacy writer names migration');
    }
    const own = call(ws, ['notebook', 'own', 'acceptance']);
    check(own.exit !== 0 && own.stderr.includes('ADR-0029'), '1954: ownership writer retired');
    const ready = plan(ws);
    check(ready.activation === 'ready' && ready.plan_id, '1954: complete dispositions issue a plan');
    equal(json(call(ws, ['migrate', ...choices, '--plan-id', ready.plan_id])).status, 'complete', '1954: reference completes');
    const reference = tree(ws, true), raw = tree(ws);
    for (const name of ['notebook/fixture/_master-index.md', 'notebook/fixture/acceptance/_index.md', 'notebook/fixture/portability/_index.md',
      'notebook/fixture/drafts/_index.md', 'notebook/fixture/scratch.md', 'notebook/beta/_master-index.md', 'notebook/beta/beta/_index.md',
      'notebook/beta/orphan-notes/_index.md', 'internal/notebook-migration/legacy/notebook-topic-owners.json', 'internal/notebook-migration/legacy/_master-index.md',
      'internal/notebook-layout.json', 'internal/notebook-migration/journal.json',
      ...['old-notes', 'house-style', 'reference-copy'].map(t => 'internal/notebook-reset-quarantine/migration-<stamp>/' + t + '/_index.md')])
      check(name in reference, '1954: reference destination ' + name);
    for (const name of ['internal/notebook-topic-owners.json', 'notebook/_master-index.md', 'notebook/acceptance/_index.md', 'notebook/scratch.md'])
      check(!(name in reference), '1954: old location retired ' + name);
    check(!fs.existsSync(path.join(ws, 'internal/notebook-migration/staging')), '1954: staging removed');
    for (const [name, hash] of Object.entries(before).filter(([n]) => n.startsWith('notebook/') || n.startsWith('internal/notebook-reset-quarantine/') || n === 'internal/notebook-topic-owners.json'))
      check(Object.values(raw).includes(hash), '1954: preserves bytes ' + name);
    const index = fs.readFileSync(path.join(ws, 'notebook/beta/_master-index.md'), 'utf8');
    check(index.includes('[[beta/_index|') && index.includes('[[orphan-notes/_index|'), '1954: seat index lists both topics');
    const quarantine = fs.readdirSync(path.join(ws, 'internal/notebook-reset-quarantine')).find(n => n.startsWith('migration-'))!;
    const journal = JSON.parse(fs.readFileSync(path.join(ws, 'internal/notebook-reset-quarantine', quarantine, 'reset-journal.json'), 'utf8'));
    const retired = journal.targets.filter((i: { topic: string }) => i.topic === 'old-notes');
    check(retired.length === 1 && retired[0].seat === 'gamma' && retired[0].seat_id === '33333333-3333-3333-3333-333333333333', '1954: quarantine keeps retired identity');
    equal(plan(ws, []).status, 'already-seat-owned', '1954: repeat migration is a no-op');
    const held = enterSeatClaim(path.join(ws, '.claude'), 'fixture');
    try {
      const env = { LIBRARY_SEAT: 'fixture', LIBRARY_SEAT_CLAIM: held.token };
      const reset = json(call(ws, ['reset', '--preflight'], env));
      same(reset.topics_to_quarantine, ['acceptance', 'drafts', 'portability'], '1954: reset takes only own topics');
      same(reset.loose_files_to_quarantine, ['scratch.md'], '1954: reset takes own loose page');
      json(call(ws, ['reset', '--plan-id', reset.plan_id], env));
      check(fs.existsSync(path.join(ws, 'notebook/beta/beta/_index.md')), '1954: reset leaves other seat');
      const args = ['reset', 'restore', '--quarantine', quarantine, '--topic', 'house-style', '--adopt'];
      const restore = json(call(ws, [...args, '--preflight'], env));
      json(call(ws, [...args, '--plan-id', restore.plan_id], env));
      check(fs.existsSync(path.join(ws, 'notebook/fixture/house-style/_index.md')), '1954: set-aside adopts into own Notebook');
      const retiredOwn = call(ws, ['notebook', 'own', 'house-style'], env);
      check(retiredOwn.exit !== 0 && retiredOwn.stderr.includes('ADR-0029') && !fs.existsSync(path.join(ws, 'internal/notebook-topic-owners.json')), '1954: no writer recreates ownership');
    } finally { exitSeatClaim(held); }
    const migration = JSON.parse(fs.readFileSync(path.join(ws, 'internal/notebook-migration/journal.json'), 'utf8'));
    const points = ['journal-created', ...migration.steps.flatMap((s: { id: string }) => [s.id, s.id + ':recorded'])];
    check(points.length >= 20, '1954: interruption set reaches every journal step');
    const pending = points.flatMap(point => ['resume', 'rollback'].map(ending => ({ point, ending })));
    // Every recovery owns its entire workspace. Four workers bound process pressure while keeping
    // all journal boundaries in the commit proof rather than sampling interruption points.
    await Promise.all(Array.from({ length: 4 }, async () => { while (pending.length) {
      const { point, ending } = pending.shift()!;
      const copy = fresh(), p = json(await callAsync(copy, ['migrate', ...choices, '--preflight']));
      const fault = await callAsync(copy, ['migrate', ...choices, '--plan-id', p.plan_id, '--fault-after', point]);
      check(fault.exit !== 0 && fault.stderr.includes('FAULT INJECTED'), '1954: fault reached ' + point);
      const reset = await callAsync(copy, ['reset', '--seat', 'fixture', '--preflight']);
      check(reset.exit !== 0 && reset.stderr.includes('migrate --resume'), '1954: interrupted reset refuses ' + point);
      equal(json(await callAsync(copy, ['migrate', '--preflight'])).status, 'interrupted', '1954: preflight reports interrupted ' + point);
      equal(json(await callAsync(copy, ['migrate', '--' + ending])).status, ending === 'resume' ? 'complete' : 'rolled-back', '1954: recovery ' + point);
      if (ending === 'resume') same(tree(copy, true), reference, '1954: resume reaches reference ' + point);
      else {
        const back = tree(copy), history = Object.keys(back).filter(n => n.startsWith('internal/notebook-migration/journal-rolled-back-'));
        equal(history.length, 1, '1954: rollback keeps one journal ' + point);
        for (const name of history) delete back[name];
        same(back, before, '1954: rollback restores every byte ' + point);
      }
    } }));
    console.log('1954: all eleven legacy states, seven case groups, ' + points.length + ' interruption points resumed and rolled back');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1960. The settings checks, ported from the PowerShell runner (kickoffs/s224 row 2): tools/gate-checks.ts's settings.parse
// and settings.hooks-registered are green on this checkout and red on a broken copy of .claude/settings.json.
async function section1960(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const checks = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/gate-checks.ts')).href);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'deskpost-s224-settings-'));
  try {
    for (const run of [checks.settingsParse, checks.settingsHooksRegistered]) {
      const green = await run(PROGRAM_ROOT);
      check(green.status === 'pass' || green.status === 'warn', `1960: ${green.check} green on this checkout: ${green.detail}`);
    }
    fs.mkdirSync(path.join(root, '.claude'));
    const settings = path.join(root, '.claude', 'settings.json');
    const tracked = JSON.parse(fs.readFileSync(path.join(PROGRAM_ROOT, '.claude', 'settings.json'), 'utf8').replace(/^\uFEFF/, ''));
    const missing = await checks.settingsParse(root);
    check(missing.status === 'fail' && missing.detail.includes('No .claude/settings.json'), `1960: settings.parse red with no settings file: ${missing.detail}`);
    fs.writeFileSync(settings, '{broken');
    for (const run of [checks.settingsParse, checks.settingsHooksRegistered]) {
      const red = await run(root);
      check(red.status === 'fail' && red.detail.includes('not valid JSON'), `1960: ${red.check} red on unparseable settings: ${red.detail}`);
    }
    fs.writeFileSync(settings, JSON.stringify({ ...tracked, hooks: {} }));
    const unregistered = await checks.settingsHooksRegistered(root);
    check(unregistered.status === 'fail' && unregistered.detail.includes('Guard-BasicMemoryRead.ps1 is not registered'), `1960: settings.hooks-registered red with no guard registered: ${unregistered.detail}`);
    const event = tracked.hooks.PreToolUse;
    fs.writeFileSync(settings, JSON.stringify({ ...tracked, hooks: { ...tracked.hooks, PreToolUse: Array.isArray(event) ? event[0] : event } }));
    const shaped = await checks.settingsHooksRegistered(root);
    check(shaped.status === 'fail' && /skipped ENTIRELY|not registered|registered under/.test(shaped.detail), `1960: settings.hooks-registered red on a hooks event that is an object, not a list: ${shaped.detail}`);
    for (const row of [missing, unregistered, shaped]) check(row.caught.length > 0 && row.caught !== 'none found', `1960: ${row.check} names the defect it guards`);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1961. tools/check-map.json names only checks tools/gate-checks.ts defines (c174's acceptance.* aside), and settingsChecks reaches
// every verdict with PowerShell unreachable: an empty PATH, where the old route failed every check as "powershell.exe is missing".
async function section1961(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const { pathToFileURL } = await import('node:url');
  const checks = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/gate-checks.ts')).href);
  const gate = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/gate.ts')).href);
  const map = JSON.parse(fs.readFileSync(path.join(PROGRAM_ROOT, 'tools/check-map.json'), 'utf8')) as { paths: { pattern: string; checks: string[] }[] };
  const named = [...new Set(map.paths.flatMap(row => row.checks))].sort();
  const unported = named.filter(name => !(name in checks.PORTED_CHECKS) && !name.startsWith('acceptance.'));
  equal(unported.join(', '), '', '1961: every check the map names (but c174\'s acceptance.*) is a function in tools/gate-checks.ts');
  for (const retired of ['powershell.defect-families', 'context.seat-vocabulary', 'library-hooks.boundary-suite', 'hub.dev-template-seeds-sections', 'new-project-hub.selftest', 'codex.delegation-runs-hooks'])
    check(!named.includes(retired), `1961: the map still names the retired ${retired}`);
  const surfaces = ['.claude/settings.json', '.claude/rules/library-development.md', '.claude/skills/library-help/SKILL.md', '.codex/hooks.template.json',
    '.claude-plugin/plugin.json', '.agents/plugins/marketplace.json', 'docs/seats.md', 'docs/templates/shelf-catalog-header.md', 'templates/workspace-instructions.md'];
  const selected = gate.settingsChecksForPaths(surfaces) as string[];
  equal(selected.join(','), Object.keys(checks.PORTED_CHECKS).sort().join(','), '1961: the mapped surfaces select every ported check');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'deskpost-s224-nops-'));
  try {
    fs.mkdirSync(path.join(root, 'empty-path'));
    const script = path.join(root, 'settings.mjs');
    fs.writeFileSync(script, `const gate = await import(${JSON.stringify(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/gate.ts')).href)}); console.log(JSON.stringify(await gate.settingsChecks(${JSON.stringify(PROGRAM_ROOT)}, ${JSON.stringify(surfaces)})));`);
    const ran = spawnSync(process.execPath, [script], { cwd: root, env: { ...process.env, PATH: path.join(root, 'empty-path') }, encoding: 'utf8', timeout: 60_000, windowsHide: true });
    equal(ran.status, 0, `1961: settingsChecks with an empty PATH: ${ran.stderr}`);
    const rows = ran.status === 0 ? JSON.parse(ran.stdout) as { check: string; status: string; detail: string }[] : [];
    equal(rows.map(row => row.check).sort().join(','), selected.join(','), '1961: one row per selected check');
    check(rows.every(row => row.status !== 'fail' && !/powershell|pwsh/i.test(row.detail)), `1961: every check reaches its verdict without PowerShell: ${JSON.stringify(rows)}`);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1991. Doctor can load before init in a fresh Node process (c217). ---
async function section1991(): Promise<void> {
  const { spawnSync } = await import('node:child_process');
  const child = spawnSync(process.execPath, [
    '--input-type=module', '-e',
    "await import('./kernel/src/doctor.ts'); await import('./kernel/src/init.ts'); console.log('ok');",
  ], { cwd: PROGRAM_ROOT, encoding: 'utf8', timeout: 60_000, windowsHide: true });
  equal(child.status, 0, `1991: doctor-first imports complete: ${child.error ?? child.stderr}`);
  equal(child.stdout?.trim(), 'ok', '1991: the fresh process reached the end of both imports');
}

// --- 1962. codex.project-access-config, ported: green on this checkout, a skip with both rendered files absent, red on a partial
// render, on a machine path in a template, and on a render missing a required table.
async function section1962(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const checks = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/gate-checks.ts')).href);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'deskpost-s224-codex-'));
  try {
    const green = await checks.codexProjectAccessConfig(PROGRAM_ROOT);
    check(['pass', 'warn', 'skip'].includes(green.status), `1962: green (or the absent-render skip) on this checkout: ${green.detail}`);
    fs.mkdirSync(path.join(root, '.codex'));
    for (const file of ['config.template.toml', 'hooks.template.json']) fs.copyFileSync(path.join(PROGRAM_ROOT, '.codex', file), path.join(root, '.codex', file));
    const absent = await checks.codexProjectAccessConfig(root);
    check(absent.status === 'skip' && absent.detail.includes('both rendered Codex files are absent'), `1962: both rendered files absent is a skip: ${absent.detail}`);
    fs.writeFileSync(path.join(root, '.codex', 'config.toml'), '# Partial render\n');
    const partial = await checks.codexProjectAccessConfig(root);
    check(partial.status === 'fail' && partial.detail.includes('.codex/hooks.json is missing'), `1962: red on a partial render: ${partial.detail}`);
    for (const rendered of ['config.toml', 'hooks.json']) {
      const folderRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'deskpost-w55-codex-'));
      try {
        const codex = path.join(folderRoot, '.codex');
        fs.mkdirSync(codex);
        for (const file of ['config.template.toml', 'hooks.template.json']) fs.copyFileSync(path.join(root, '.codex', file), path.join(codex, file));
        fs.mkdirSync(path.join(codex, rendered));
        const folder = await checks.codexProjectAccessConfig(folderRoot);
        check(folder.status === 'fail' && folder.detail.includes('.codex/config.toml is missing'), `1962: fail on a directory at .codex/${rendered}: ${folder.status}: ${folder.detail}`);
      } finally { fs.rmSync(folderRoot, { recursive: true, force: true }); }
    }
    fs.writeFileSync(path.join(root, '.codex', 'hooks.json'), '{"hooks":{}}\n');
    const tables = await checks.codexProjectAccessConfig(root);
    check(tables.status === 'fail' && tables.detail.includes('missing [features]'), `1962: red on a render with no [features] table: ${tables.detail}`);
    const template = path.join(root, '.codex', 'config.template.toml');
    fs.writeFileSync(template, fs.readFileSync(template, 'utf8') + '\n# C:/Users/someone/library\n');
    const machine = await checks.codexProjectAccessConfig(root);
    check(machine.status === 'fail' && machine.detail.includes('machine-specific filesystem binding'), `1962: red on a machine path in a template: ${machine.detail}`);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1963. seats.session-start-section-resolves, ported: the section kernel/src/hookseatstart.ts serves from docs/seats.md resolves,
// stays bounded and carries the ask; red on a copy with the heading renamed, the ask removed, or the cut running on.
async function section1963(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const checks = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/gate-checks.ts')).href);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'deskpost-s224-seats-'));
  try {
    const green = await checks.seatsSessionStartSectionResolves(PROGRAM_ROOT);
    equal(green.status, 'pass', `1963: green on this checkout: ${green.detail}`);
    fs.mkdirSync(path.join(root, 'docs'));
    const original = fs.readFileSync(path.join(PROGRAM_ROOT, 'docs', 'seats.md'), 'utf8').replace(/\r\n/g, '\n');
    const doc = path.join(root, 'docs', 'seats.md');
    for (const [label, text, expected] of [
      ['a renamed heading', original.replace('## Sitting down at a seat', '## Sitting at a seat'), 'does not resolve'],
      ['the ask removed', original.split('Ask the reader which seat').join('Pick a seat'), 'no longer tells a seatless session to ask'],
      ['a cut that runs on', original.replace('## Sitting down at a seat\n', '## Sitting down at a seat\n\n### Where a Desk lives\n'), 'ran past its own section'],
    ] as const) {
      fs.writeFileSync(doc, text);
      const red = await checks.seatsSessionStartSectionResolves(root);
      check(red.status === 'fail' && red.detail.includes(expected), `1963: red on ${label}: ${red.detail}`);
    }
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1964. skill.library-help-pointers-resolve, ported: green on this checkout; red on a copy with a reference nothing names, a dead
// link out of the Skill, and a guide the Skill offers that docs/_index.md does not list.
async function section1964(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const checks = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/gate-checks.ts')).href);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'deskpost-s224-skill-'));
  try {
    const green = await checks.skillLibraryHelpPointersResolve(PROGRAM_ROOT);
    equal(green.status, 'pass', `1964: green on this checkout: ${green.detail}`);
    for (const folder of ['.claude/skills/library-help', 'docs', '.codex-plugin']) fs.cpSync(path.join(PROGRAM_ROOT, folder), path.join(root, folder), { recursive: true });
    const copy = await checks.skillLibraryHelpPointersResolve(root);
    equal(copy.status, 'pass', `1964: green on an unchanged copy: ${copy.detail}`);
    const skill = path.join(root, '.claude/skills/library-help/SKILL.md');
    const text = fs.readFileSync(skill, 'utf8').replace(/\r\n/g, '\n');
    fs.writeFileSync(path.join(root, '.claude/skills/library-help/references/unnamed.md'), '# Unnamed\n');
    const unnamed = await checks.skillLibraryHelpPointersResolve(root);
    check(unnamed.status === 'fail' && unnamed.detail.includes('references/unnamed.md exists but SKILL.md never names it'), `1964: red on a reference nothing names: ${unnamed.detail}`);
    fs.rmSync(path.join(root, '.claude/skills/library-help/references/unnamed.md'));
    fs.writeFileSync(skill, text + '\nSee [nowhere](references/nowhere.md).\n');
    const dead = await checks.skillLibraryHelpPointersResolve(root);
    check(dead.status === 'fail' && dead.detail.includes('references/nowhere.md does not resolve'), `1964: red on a dead link: ${dead.detail}`);
    fs.writeFileSync(skill, text.replace('## Guides to hand the reader\n', '## Guides to hand the reader\n\n- [Extra](../../../docs/guides/extra.md)\n'));
    const guide = await checks.skillLibraryHelpPointersResolve(root);
    check(guide.status === 'fail' && guide.detail.includes('docs/guides/extra.md'), `1964: red on a guide docs/_index.md does not list: ${guide.detail}`);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1965. context.always-on-budget, ported for .claude/rules and .claude/skills: green on this checkout; red on a copy with a Skill
// description that breaks the budget and a path-scoped rule whose pattern matches nothing.
async function section1965(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const checks = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/gate-checks.ts')).href);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'deskpost-s224-budget-'));
  try {
    const green = await checks.contextAlwaysOnBudget(PROGRAM_ROOT);
    check(green.status === 'pass' || green.status === 'warn', `1965: green on this checkout: ${green.detail}`);
    fs.copyFileSync(path.join(PROGRAM_ROOT, 'CLAUDE.md'), path.join(root, 'CLAUDE.md'));
    for (const folder of ['.claude/rules', '.claude/skills']) fs.cpSync(path.join(PROGRAM_ROOT, folder), path.join(root, folder), { recursive: true });
    // The copied rules are scoped to this checkout's folders; each named folder exists in the copy too.
    for (const folder of ['tools', 'kernel/test', 'docs', '.githooks']) fs.mkdirSync(path.join(root, folder), { recursive: true });
    equal((await checks.contextAlwaysOnBudget(root)).status, green.status, '1965: an unchanged copy reads as this checkout does');
    fs.mkdirSync(path.join(root, '.claude/skills/wordy'));
    fs.writeFileSync(path.join(root, '.claude/skills/wordy/SKILL.md'), `---\nname: wordy\ndescription: ${'word '.repeat(400)}\n---\n\nBody.\n`);
    const over = await checks.contextAlwaysOnBudget(root);
    check(over.status === 'fail' && over.detail.includes('over the 1100-word budget') && over.detail.includes('skill:wordy'), `1965: red on a Skill description over the budget: ${over.detail}`);
    fs.rmSync(path.join(root, '.claude/skills/wordy'), { recursive: true });
    fs.writeFileSync(path.join(root, '.claude/rules/scoped.md'), '---\npaths:\n  - "nowhere/**"\n---\n\nA rule.\n');
    const scoped = await checks.contextAlwaysOnBudget(root);
    check(scoped.status === 'fail' && scoped.detail.includes("scoped to 'nowhere/**', which matches nothing"), `1965: red on a rule scoped to nothing: ${scoped.detail}`);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1966. plugin.generated-files-match, ported: the committed Claude plugin files equal what the canonical .codex-plugin files generate;
// red on a copy with a hand-edited generated file, a canonical change not regenerated, and a hooks event that is not a list.
async function section1966(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const checks = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/gate-checks.ts')).href);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'deskpost-s224-plugin-'));
  try {
    const green = await checks.pluginGeneratedFilesMatch(PROGRAM_ROOT);
    equal(green.status, 'pass', `1966: green on this checkout: ${green.detail}`);
    const reset = () => { for (const folder of ['.codex-plugin', '.claude-plugin', '.agents/plugins', '.claude/settings.json', '.codex/hooks.template.json', '.claude/skills']) { fs.rmSync(path.join(root, folder), { recursive: true, force: true }); fs.cpSync(path.join(PROGRAM_ROOT, folder), path.join(root, folder), { recursive: true }); } };
    const edit = (file: string, change: (value: Record<string, unknown>) => void) => { const target = path.join(root, file); const value = JSON.parse(fs.readFileSync(target, 'utf8')); change(value); fs.writeFileSync(target, JSON.stringify(value, null, 2)); };
    reset();
    equal((await checks.pluginGeneratedFilesMatch(root)).status, 'pass', '1966: green on an unchanged copy');
    edit('.claude-plugin/plugin.json', value => { value['version'] = '0.0.0-hand-edited'; });
    const hand = await checks.pluginGeneratedFilesMatch(root);
    check(hand.status === 'fail' && hand.detail.includes('.claude-plugin/plugin.json does not match'), `1966: red on a hand-edited generated file: ${hand.detail}`);
    reset();
    edit('.codex-plugin/plugin.json', value => { value['description'] = 'A canonical change nobody regenerated.'; });
    const stale = await checks.pluginGeneratedFilesMatch(root);
    check(stale.status === 'fail' && stale.detail.includes('.claude-plugin/marketplace.json does not match'), `1966: red on a canonical change not regenerated: ${stale.detail}`);
    reset();
    edit('.claude-plugin/hooks/hooks.json', value => { const hooks = value['hooks'] as Record<string, unknown[]>; hooks['PreToolUse'] = hooks['PreToolUse']![0] as unknown as unknown[]; });
    const shape = await checks.pluginGeneratedFilesMatch(root);
    check(shape.status === 'fail' && shape.detail.includes("Claude's generated hooks file"), `1966: red on a hooks event that is an object: ${shape.detail}`);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1967. workspace-init.selftest, ported as its repository-file half: the templates init, seat creation and the Shelf render read are
// there and usable; red on a copy whose instructions carry a managed-section marker, whose seat template is malformed, or with no header.
async function section1967(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const checks = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/gate-checks.ts')).href);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'deskpost-s224-templates-'));
  try {
    const green = await checks.workspaceInitTemplates(PROGRAM_ROOT);
    equal(green.status, 'pass', `1967: green on this checkout: ${green.detail}`);
    const reset = () => { for (const folder of ['templates', 'docs/templates']) { fs.rmSync(path.join(root, folder), { recursive: true, force: true }); fs.cpSync(path.join(PROGRAM_ROOT, folder), path.join(root, folder), { recursive: true }); } };
    reset();
    equal((await checks.workspaceInitTemplates(root)).status, 'pass', '1967: green on an unchanged copy');
    fs.appendFileSync(path.join(root, 'templates/workspace-instructions.md'), '\n<!-- library:end -->\n');
    const marker = await checks.workspaceInitTemplates(root);
    check(marker.status === 'fail' && marker.detail.includes('the next init refuses'), `1967: red on instructions carrying a marker: ${marker.detail}`);
    reset();
    const seat = fs.readdirSync(path.join(root, 'templates/seats'))[0]!;
    fs.writeFileSync(path.join(root, 'templates/seats', seat), '{not json');
    const malformed = await checks.workspaceInitTemplates(root);
    check(malformed.status === 'fail' && malformed.detail.includes(`templates/seats/${seat}`) && malformed.detail.includes('malformed'), `1967: red on a malformed seat template: ${malformed.detail}`);
    reset();
    fs.rmSync(path.join(root, 'docs/templates/shelf-catalog-header.md'));
    const header = await checks.workspaceInitTemplates(root);
    check(header.status === 'fail' && header.detail.includes('shelf-catalog-header.md is missing'), `1967: red with no Shelf catalog header: ${header.detail}`);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1968. Every tier is routed to Node, on Windows and Linux, with PowerShell present or not, and tools/gate.ts holds no PowerShell
// pool or child: no static run, no suite children, no roster read, no settings child (kickoffs/s224 rows 3 and 4b).
async function section1968(): Promise<void> {
  const fs = await import('node:fs'), path = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const gate = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/gate.ts')).href);
  for (const platform of ['win32', 'linux']) {
    for (const present of [true, false]) {
      const powerShell = gate.powerShellPresent({ PATH: present ? '/opt/ps' : '/usr/bin' }, platform, (file: string) => present && file === '/opt/ps/powershell.exe');
      if (platform === 'linux') equal(powerShell, present, `1968: ${platform} reads PowerShell ${present ? 'present' : 'absent'}`);
      for (const tier of ['commit', 'cut', 'push', 'release']) {
        equal(JSON.stringify(gate.tierRoute(tier, powerShell)), '{"route":"node"}', `1968: the ${tier} tier on ${platform} with PowerShell ${powerShell ? 'present' : 'absent'} runs in Node`);
        equal(JSON.stringify(gate.tierRoute(tier, !powerShell)), '{"route":"node"}', `1968: the ${tier} tier on ${platform} runs in Node either way`);
      }
    }
  }
  const source = fs.readFileSync(path.join(PROGRAM_ROOT, 'tools/gate.ts'), 'utf8') + fs.readFileSync(path.join(PROGRAM_ROOT, 'tools/gate-checks.ts'), 'utf8');
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').map(line => line.replace(/\/\/.*$/, '')).join('\n');
  for (const [label, pattern] of [['a PowerShell child', /(?:spawn|spawnSync|runChild|runBounded)\(\s*'(?:powershell\.exe|pwsh)'/], ['a PowerShell command field', /command:\s*'(?:powershell\.exe|pwsh)'/],
    ['the old runner', /Invoke-LibraryChecks\.ps1/], ['the -Fast roster read', /fastRoster|rosterProblems/], ['the static run', /staticRun|STATIC_RUN_SECTION/], ['suite children', /suiteChild|SLOW_SUITES/]] as const)
    check(!pattern.test(code), `1968: tools/gate.ts or tools/gate-checks.ts still holds ${label}`);
}

// --- 1969. plugin.generated-files-match checks this repository as tools/PluginPackage.ps1 -SelfTest did (kickoffs/s224-r3 row 1):
// green on this checkout and on an unchanged copy; red, naming the fault, on a copy whose canonical hooks were changed and the
// generated files rewritten to match, so the comparison alone would pass.
async function section1969(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const checks = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/gate-checks.ts')).href);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'deskpost-s224r3-plugin-'));
  try {
    const green = await checks.pluginGeneratedFilesMatch(PROGRAM_ROOT);
    check(green.status === 'pass' && green.detail.includes('12 guarded tool pairs'), `1969: green on this checkout, with the 12 guarded pairs: ${green.detail}`);
    const copied = ['.codex-plugin', '.claude-plugin', '.agents/plugins', '.claude/settings.json', '.codex/hooks.template.json', '.claude/skills'];
    const reset = () => { for (const item of copied) { fs.rmSync(path.join(root, item), { recursive: true, force: true }); fs.cpSync(path.join(PROGRAM_ROOT, item), path.join(root, item), { recursive: true }); } };
    const canonicalFile = path.join(root, '.codex-plugin', 'hooks.json');
    type Block = { matcher?: string; hooks: { command: string }[] };
    // Change the canonical hooks, then write every generated file from it, as tools/PluginPackage.ps1 -Write would.
    const regenerate = (change: (hooks: Record<string, Block[]>) => void) => {
      const document = JSON.parse(fs.readFileSync(canonicalFile, 'utf8'));
      change(document.hooks);
      fs.writeFileSync(canonicalFile, JSON.stringify(document, null, 2));
      for (const [relative, value] of Object.entries(checks.generatedPluginFiles(root) as Record<string, unknown>)) fs.writeFileSync(path.join(root, relative), JSON.stringify(value, null, 2));
    };
    const blockFor = (hooks: Record<string, Block[]>, event: string, verb: string) => hooks[event]!.find(block => block.hooks.some(hook => hook.command.includes(` hook ${verb}`)))!;
    reset();
    const copy = await checks.pluginGeneratedFilesMatch(root);
    equal(copy.status, 'pass', `1969: green on an unchanged copy: ${copy.detail}`);
    const cases: [string, () => void, string[]][] = [
      ['a canonical guard renamed to a verb the kernel does not declare', () => regenerate(hooks => { const hook = blockFor(hooks, 'PreToolUse', 'basic-memory-read').hooks[0]!; hook.command = hook.command.replace('hook basic-memory-read', 'hook nonexistent-guard'); }),
        ["'hook nonexistent-guard'", 'a verb the kernel does not declare']],
      ['shelf-read removed from the canonical PreToolUse', () => regenerate(hooks => { hooks['PreToolUse'] = hooks['PreToolUse']!.filter(block => !block.hooks.some(hook => hook.command.includes(' hook shelf-read'))); }),
        ['does not register hook shelf-read under PreToolUse']],
      ['the canonical shelf-read matcher without Edit', () => regenerate(hooks => { blockFor(hooks, 'PreToolUse', 'shelf-read').matcher = '^(Read|Grep|Glob|Write|apply_patch)$'; }),
        [".claude/settings.json guards 'Edit' with shelf-read", 'does not fire on it']],
      ['the canonical desk-context without its prefix', () => regenerate(hooks => { const hook = blockFor(hooks, 'UserPromptSubmit', 'desk-context').hooks[0]!; hook.command = hook.command.replace(/ --reader-tool-prefix \S+$/, ''); }),
        ["hook desk-context is not handed Codex's name for the reader", 'the Desk hook is not exactly']],
      ['the skills folder missing', () => fs.rmSync(path.join(root, '.claude/skills'), { recursive: true, force: true }),
        ["names 'skills' as ./.claude/skills/, which is not there"]],
      ['.codex-plugin/mcp.json declaring a server', () => { const file = path.join(root, '.codex-plugin', 'mcp.json'); const value = JSON.parse(fs.readFileSync(file, 'utf8')); value.mcpServers = { stray: { command: 'stray' } }; fs.writeFileSync(file, JSON.stringify(value, null, 2)); },
        ['.codex-plugin/mcp.json declares stray', 'must declare no MCP server']],
    ];
    for (const [label, breakIt, expected] of cases) {
      reset();
      breakIt();
      const red = await checks.pluginGeneratedFilesMatch(root);
      check(red.status === 'fail' && expected.every(text => red.detail.includes(text)) && !red.detail.includes('does not match what the canonical package generates'),
        `1969: red on ${label}, naming the fault and not a drift: ${red.detail}`);
    }

    // kickoffs/s238-r2 row 5: exercise the three checkout entries and the three init renders with a failed launcher.
    // The decision follows Claude Code's documented onFailure rule and was checked live once (see the handback).
    // A self-test cannot run Claude Code.
    const { spawnSync } = await import('node:child_process');
    const { desiredHookRegistration } = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'kernel/src/init.ts')).href);
    type Entry = { command?: string; args?: string[]; onFailure?: string };
    type Group = { matcher?: string; hooks: Entry[] };
    const guards = {
      'basic-memory-read': ['mcp__basic-memory__read_note'],
      'shelf-read': ['Read', 'Grep', 'Glob', 'Write', 'Edit'],
      'shell-shelf-read': ['Bash', 'PowerShell'],
    };
    const guarded = (hooks: Record<string, Group[]>, origin: string) => Object.entries(guards).map(([verb, tools]) => {
      const found = (hooks['PreToolUse'] ?? []).flatMap(group => group.hooks.map(entry => ({ group, entry }))).filter(({ entry }) =>
        [entry.command ?? '', ...(entry.args ?? [])].join(' ').split(/\s+/).join(' ').includes('hook ' + verb));
      check(found.length === 1, `1969: ${origin} registers exactly one PreToolUse ${verb} entry: ${found.length}`);
      const matcher = found[0]?.group.matcher;
      const pattern = typeof matcher === 'string' ? new RegExp('^(?:' + matcher + ')$') : null;
      for (const tool of tools) check(pattern?.test(tool) === true, `1969: ${origin} ${verb} matcher covers ${tool}`);
      return { label: `${origin} ${verb}`, entry: found[0]?.entry ?? {} };
    });
    const checkout = JSON.parse(fs.readFileSync(path.join(PROGRAM_ROOT, '.claude/settings.json'), 'utf8')) as { hooks: Record<string, Group[]> };
    const generated = desiredHookRegistration(PROGRAM_ROOT, path.join(root, 'program')) as Record<string, Group[]>;
    const missingLauncher = path.join(root, 'no-such-launcher', process.platform === 'win32' ? 'node.exe' : 'node');
    // One guarded call: the hook's launcher is replaced by one that cannot start; the tool writes its sentinel only when
    // the call is allowed.
    const call = (entry: Entry, sentinel: string) => {
      const started = spawnSync(missingLauncher, entry.args ?? [], { input: '{}', encoding: 'utf8', windowsHide: true });
      const failedToStart = started.error !== undefined;
      const decision = failedToStart && entry.onFailure === 'block' ? 'block' : 'allow';
      if (decision === 'allow') fs.writeFileSync(sentinel, 'the guarded tool ran\n');
      return { failedToStart, decision };
    };
    for (const { label, entry } of [...guarded(checkout.hooks, 'checkout'), ...guarded(generated, 'generated')]) {
      equal(entry.onFailure, 'block', `1969: ${label} carries onFailure "block"`);
      const sentinel = path.join(root, label.replace(/\W+/g, '-') + '.sentinel');
      const result = call(entry, sentinel);
      check(result.failedToStart && result.decision === 'block' && !fs.existsSync(sentinel),
        `1969: ${label}: a hook that cannot start blocks the call and the tool never runs: ${JSON.stringify(result)}`);
      // The negative control: the same entry without the policy lets the call through, so the fixture reaches the tool.
      const control = path.join(root, label.replace(/\W+/g, '-') + '.control');
      const open = call({ ...entry, onFailure: undefined }, control);
      check(open.failedToStart && open.decision === 'allow' && fs.existsSync(control),
        `1969: ${label}: without the policy the same failed start reaches the tool: ${JSON.stringify(open)}`);
    }
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1970. codex.project-access-config: an absolute .ps1 a generated Codex hook names must be a file; a directory of that name is
// red (kickoffs/s224-r3 row 2; the PowerShell check used Test-Path -PathType Leaf), and a real file is not. A reader binding
// that still runs the retired PowerShell adapter is red (desk/ps-leftovers).
async function section1970(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const checks = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/gate-checks.ts')).href);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'deskpost-s224r3-codex-'));
  try {
    // The copy section 1962 starts from: the two templates. Then a render of them, every hook in the binary's spelling but the
    // Basic Memory guard, which names an absolute .ps1.
    fs.mkdirSync(path.join(root, '.codex'));
    for (const file of ['config.template.toml', 'hooks.template.json']) fs.copyFileSync(path.join(PROGRAM_ROOT, '.codex', file), path.join(root, '.codex', file));
    const slash = (file: string) => file.split(path.sep).join('/');
    const reader = path.join(root, 'kernel/src/cli.ts');
    const configFile = path.join(root, '.codex', 'config.toml');
    fs.mkdirSync(path.dirname(reader), { recursive: true });
    fs.writeFileSync(reader, '// The reader this render names.\n');
    fs.writeFileSync(configFile, fs.readFileSync(path.join(root, '.codex', 'config.template.toml'), 'utf8')
      .replace('"__BASIC_MEMORY_URL__"', '"http://127.0.0.1:9/mcp"').replace('"__BASIC_MEMORY_ENABLED__"', 'true').replace('"__BASIC_MEMORY_REQUIRED__"', 'true')
      .replace('"__VALIDATED_READER_COMMAND__"', '"node"')
      .replace('"__VALIDATED_READER_ARGS__"', JSON.stringify([slash(reader), 'mcp', 'serve', '--state-directory', slash(path.join(root, '.claude'))])));
    const verbs: Record<string, string> = { COMPUTER_USE_GUARD: 'computer-use', SHELL_GUARD: 'shell-shelf-read', PATCH_GUARD: 'shelf-read', CHECKPOINT: 'checkpoint',
      CHECKPOINT_WINDOWS: 'checkpoint', DESK_CONTEXT: 'desk-context', COMPACT_CLEAR: 'compact-clear', SEAT_START: 'seat-start', SEARCH_HIT: 'search-hit' };
    const render = (guard: string) => {
      const template = fs.readFileSync(path.join(root, '.codex', 'hooks.template.json'), 'utf8');
      const text = template.replace(/__([A-Z_]+)_COMMAND__/g, (whole, name: string) =>
        name === 'BASIC_MEMORY_GUARD' ? `powershell.exe -NoProfile -File ${slash(guard)}` : verbs[name] ? `library hook ${verbs[name]}` : whole);
      fs.writeFileSync(path.join(root, '.codex', 'hooks.json'), text);
    };
    const directory = path.join(root, 'folder', 'Guard-BasicMemoryRead.ps1');
    fs.mkdirSync(directory, { recursive: true });
    render(directory);
    const red = await checks.codexProjectAccessConfig(root);
    check(red.status === 'fail' && red.detail.includes('names a file that is not there') && red.detail.includes(slash(directory)), `1970: red on a hook naming a directory that ends .ps1: ${red.detail}`);
    const file = path.join(root, 'real', 'Guard-BasicMemoryRead.ps1');
    fs.mkdirSync(path.dirname(file));
    fs.writeFileSync(file, '# A real guard file.\n');
    render(file);
    const real = await checks.codexProjectAccessConfig(root);
    check(real.status !== 'fail' && !real.detail.includes('names a file that is not there'), `1970: a hook naming a real .ps1 file is not red for it: ${real.status} ${real.detail}`);
    const adapter = path.join(root, '.claude', 'adapters', 'Validated-BookReader.ps1');
    fs.mkdirSync(path.dirname(adapter), { recursive: true });
    fs.writeFileSync(adapter, '# A real legacy adapter.\n');
    const config = fs.readFileSync(configFile, 'utf8').replace(/^command .*$/m, 'command = "powershell.exe"');
    const legacyArgs = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', slash(adapter)];
    const runReader = (args: string[]) => {
      fs.writeFileSync(configFile, config.replace(/^args .*$/m, 'args = ' + JSON.stringify(args)));
      return checks.codexProjectAccessConfig(root);
    };
    // The PowerShell reader adapter is retired (c214): a binding that still runs it is red even when the file is there,
    // and the fault names the remedy.
    const rejectReader = async (label: string, args: string[]) => {
      const outcome = await runReader(args);
      check(outcome.status === 'fail' && outcome.detail.includes('validated-book-reader') && outcome.detail.includes('must run the Node checkout reader')
        && outcome.detail.includes('--checkout-codex'), '1970: rejects ' + label + ': ' + outcome.detail);
    };
    await rejectReader('the retired legacy reader, its adapter present', legacyArgs);
    await rejectReader('a help invocation', ['-Help', '-File', slash(adapter)]);
    fs.unlinkSync(adapter);
    await rejectReader('the retired legacy reader, its adapter gone', legacyArgs);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1971. The matcher expansion plugin.generated-files-match reads the guarded tools with (kickoffs/s224-r3 row 1 (d)), as
// tools/PluginPackage.ps1's Get-MatcherToolNames read them: anchors and one outer pair of parentheses stripped, split on |, .* as read_note.
async function section1971(): Promise<void> {
  const path = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const checks = await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/gate-checks.ts')).href);
  for (const [matcher, expected] of [
    ['^(Read|Grep)$', ['Read', 'Grep']],
    ['Bash|PowerShell', ['Bash', 'PowerShell']],
    ['mcp__basic-memory__.*', ['mcp__basic-memory__read_note']],
    ['(a|b)', ['a', 'b']],
    ['', []],
  ] as const) equal(JSON.stringify(checks.matcherToolNames(matcher)), JSON.stringify(expected), `1971: ${JSON.stringify(matcher)} names ${expected.join(', ') || 'no tool'}`);
}

// --- 1980. The gate and release tools cannot launch PowerShell. ---
async function section1980(): Promise<void> {
  const { auditGateShells } = await import('../../../tools/gate-no-powershell-proof.ts');
  const { suite, tools, unexpected } = auditGateShells(PROGRAM_ROOT);
  check(suite.files > 10, `1980: kernel/test held only ${suite.files} code files`);
  check(tools.files > 0, '1980: TypeScript tools were audited');
  same(unexpected, [], '1980: unexpected PowerShell launches in the tests or tools');
  console.log(`1980: audited ${suite.files} test files and ${tools.files} tool files`);
}

// --- 1990. Filtering an installed Deskpost directory preserves its process reader.
async function section1990(): Promise<void> {
  const { mkdirSync, mkdtempSync, rmSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { delimiter, join } = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const { spawnSync } = await import('node:child_process');
  const root = mkdtempSync(join(tmpdir(), 'deskpost-worker-process-reader-'));
  const dropped = join(root, 'bin'), kept = join(root, 'kept');
  const current = join(root, 'current', 'bin');
  const installedKernel = join(current, process.platform === 'win32' ? 'library.exe' : 'library');
  const explicitKernel = join(root, 'explicit-reader');
  try {
    mkdirSync(dropped);
    mkdirSync(kept);
    mkdirSync(current, { recursive: true });
    writeFileSync(join(dropped, process.platform === 'win32' ? 'deskpost.cmd' : 'deskpost'), '');
    writeFileSync(installedKernel, '');
    const module = pathToFileURL(join(HERE, 'gate-env.ts')).href;
    const env = { ...process.env };
    for (const key of Object.keys(env)) if (key.toUpperCase() === 'PATH' || key === 'DESKPOST_KERNEL') delete env[key];
    const run = (override?: string): NodeJS.ProcessEnv => {
      const result = spawnSync(process.execPath, ['--input-type=module', '-e',
        'import { childEnv } from ' + JSON.stringify(module) + '; console.log(JSON.stringify(childEnv()));'],
      { env: { ...env, PATH: [dropped, kept].join(delimiter), ...(override === undefined ? {} : { DESKPOST_KERNEL: override }) }, encoding: 'utf8', timeout: 10_000 });
      if (result.status !== 0) throw Error(result.stderr || String(result.error ?? result.status));
      return JSON.parse(result.stdout);
    };
    const filtered = run();
    const entries = filtered.PATH?.split(delimiter) ?? [];
    check(!entries.includes(dropped) && entries.includes(kept), '1990: the worker drops only the installed directory');
    equal(filtered.DESKPOST_KERNEL, installedKernel, '1990: the worker retains the installed process reader');
    equal(run(explicitKernel).DESKPOST_KERNEL, explicitKernel, '1990: an explicit process reader wins');
    rmSync(installedKernel);
    equal(run().DESKPOST_KERNEL, undefined, '1990: a missing installed program leaves the override absent');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

// --- 1986. Installed process JSON and missing-reader failures are explicit (c182).
async function section1986(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { spawnSync } = await import('node:child_process'), { pathToFileURL } = await import('node:url');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'reader-1986-'));
  try {
    const probe = path.join(root, 'probe.mjs');
    fs.writeFileSync(probe, `
import { registerHooks } from 'node:module';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import fs from 'node:fs';
const calls = [];
globalThis.readerSpawn = (command, args) => {
 calls.push({command,args});
 const c = new EventEmitter(); c.stdout = new PassThrough(); c.stderr = new PassThrough(); c.kill = () => true;
 queueMicrotask(() => {
  let value;
  if (args[0] !== 'process') { c.stderr.end('legacy shell forbidden'); c.stdout.end(); c.emit('exit',9); c.emit('close',9); return; }
  if (args[1] === 'list') value = {route:'bun-ffi', processes:[{pid:123,parent_pid:456,name:'node.exe',path:'fixture image'}]};
  else value = {route:'bun-ffi',pid:Number(args[2]),start_utc:'2026-11-23T00:00:00.0000000Z'};
  c.stdout.end(process.env.CASE === 'invalid' ? '{broken' : JSON.stringify(value)); c.stderr.end(); c.emit('exit',0); c.emit('close',0);
 }); return c;
};
registerHooks({ resolve(s,c,n) { if(s === 'node:child_process' && c.parentURL?.endsWith('/run-parallel.ts')) return {url:'data:text/javascript,export const spawn=globalThis.readerSpawn;',shortCircuit:true}; return n(s,c); } });
Object.defineProperty(process,'platform',{value:'win32'});
const r = await import(${JSON.stringify(pathToFileURL(path.join(PROGRAM_ROOT,'kernel/test/run-parallel.ts')).href)});
try { console.log(JSON.stringify({rows:await r.processTable(),identity:await r.startIdentity(123),calls})); }
catch(e) { console.error(String(e)); process.exitCode=1; }
`);
    const executable = path.join(root, 'reader.exe'); fs.writeFileSync(executable, 'fixture: spawn intercepted');
    const run = (kind: string, file: string, extra: NodeJS.ProcessEnv = {}) => spawnSync(process.execPath,[probe],{encoding:'utf8',timeout:30000,env:{...process.env,CASE:kind,DESKPOST_KERNEL:file,...extra}});
    const good = run('good',executable);
    equal(good.status,0,`1986: valid native process reader: ${good.stderr}`);
    if (good.status === 0) {
      const got = JSON.parse(good.stdout);
      equal(got.rows[0]?.parentPid,456,'1986: snake_case parent normalized');
      equal(got.rows[0]?.start,'2026-11-23T00:00:00.0000000Z','1986: start read from verb');
      check(got.rows[0]?.command.includes('unavailable'),'1986: image is not a command line');
      check(got.calls.every((c: {args:string[]})=>c.args[0]==='process'),'1986: shell-free argv');
    }
    const missing=run('good',path.join(root,'absent.exe'));
    check(missing.status !== 0 && missing.stderr.includes('Set DESKPOST_KERNEL to an existing Deskpost .exe, or install Deskpost and put its bin folder on PATH.'),'1986: missing reader names installation fix');
    const invalid=run('invalid',executable);
    check(invalid.status !== 0 && invalid.stderr.includes('process reader'),'1986: malformed JSON refuses explicitly');
    fs.copyFileSync(executable,path.join(root,'library.exe'));
    const discovered=run('good','',{PATH:root});
    equal(discovered.status,0,`1986: independent PATH discovery: ${discovered.stderr}`);
  } finally { fs.rmSync(root,{recursive:true,force:true}); }
}

// --- 1987. Cleanup rechecks each recorded identity and never kills a reused PID (c182).
async function section1987(): Promise<void> {
  const { drainWindowsJob, openJobMember } = await import('../run-parallel.ts');
  const rootPid = 321, reusedPid = 322, latePid = 323;
  const members = new Set([rootPid]);
  const ended: number[] = [], waited: number[] = [], closed: number[] = [];
  const pending = new Set<number>();
  let reads = 0;
  // The first list names an old member whose identifier was recycled before OpenProcess.
  // A late child joins after that list, as the first termination is requested.
  const api = {
    OpenProcess: (_access: number, _inherit: number, pid: number) => pid + 1000,
    IsProcessInJob(handle: number, _job: number, belongs: Buffer) {
      belongs.writeUInt32LE(Number(members.has(handle - 1000)));
      return 1;
    },
    TerminateProcess(handle: number) {
      const pid = handle - 1000;
      ended.push(pid);
      pending.add(pid);
      if (pid === rootPid) members.add(latePid);
      return 1;
    },
    WaitForSingleObject(handle: number) {
      const pid = handle - 1000;
      if (!ended.includes(pid)) return 258;
      if (pending.delete(pid)) return 258;
      waited.push(pid);
      members.delete(pid);
      return 0;
    },
    CloseHandle: (handle: number) => { closed.push(handle - 1000); },
    GetLastError: () => 0,
  };
  const drained = await drainWindowsJob({
    members() { return ++reads === 1 ? [rootPid, reusedPid] : [...members]; },
    openMember: pid => openJobMember(api, 1, pid),
  });
  equal(drained.join(','), [rootPid, latePid].join(','), '1987: a child joining after discovery was included');
  equal(waited.join(','), drained.join(','), '1987: cleanup waited for all verified handles to signal');
  equal(ended.join(','), drained.join(','), '1987: the unrelated process with the recycled identifier was never ended');
  equal(closed.sort().join(','), [rootPid, reusedPid, latePid].join(','), '1987: all opened handles were closed');
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { spawnSync } = await import('node:child_process'), { pathToFileURL } = await import('node:url');
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'cleanup-1987-'));
  try {
    const exe=path.join(root,'reader.exe'); fs.writeFileSync(exe,'fixture: spawn intercepted');
    const probe=path.join(root,'probe.mjs');
    fs.writeFileSync(probe, `
import {registerHooks} from 'node:module'; import {EventEmitter} from 'node:events'; import {PassThrough} from 'node:stream';
const calls=[]; const killed=new Set(); let lists=0;
const kind=process.env.CASE;
const start='2026-11-23T00:00:00.0000000Z', later='2026-11-23T00:00:01.0000000Z';
const liveTree=['snapshot-reuse','snapshot-unreadable','live-native','orphan-native','orphan-reused-root','orphan-reused-root-delayed','orphan-unknown-exit'].includes(kind);
const rootGone=kind.startsWith('orphan-');
const exitTime=kind==='orphan-unknown-exit' ? undefined
  : Date.parse(start)+(kind==='snapshot-reuse'||kind==='orphan-reused-root'?500:1500);
const rootPid=123, childPid=124;
globalThis.readerSpawn=(command,args)=>{
 calls.push({command,args}); const c=new EventEmitter(); c.stdout=new PassThrough(); c.stderr=new PassThrough(); c.kill=()=>true;
 queueMicrotask(()=>{ let code=0,value;
  if(command.toLowerCase().endsWith('taskkill.exe')) {killed.add(Number(args[1])); value='ended';}
  else if(args[0]!=='process') {code=9;value='legacy shell forbidden';}
  else if(args[1]==='list') {
   lists+=1;
   const rows=[
    ...(rootGone?[]:[{pid:rootPid,parent_pid:process.pid,name:'node.exe'}]),
    {pid:childPid,parent_pid:kind==='snapshot-reuse'&&lists>1?9999:rootPid,name:'native.exe'},
   ];
   value={route:'bun-ffi',processes:rows.filter(row=>!killed.has(row.pid))};
  } else {
   const pid=Number(args[2]);
   const missing=killed.has(pid)||rootGone&&pid===rootPid;
   const unreadable=kind==='unreadable'||kind==='snapshot-unreadable'&&pid===childPid;
   value={route:'bun-ffi',pid,start_utc:missing?null:unreadable?'unreadable':kind==='reuse'||pid===childPid?later:start};
  }
  c.stdout.end(typeof value==='string'?value:JSON.stringify(value)); c.stderr.end();c.emit('exit',code);c.emit('close',code);
 });return c;
};
registerHooks({resolve(s,c,n){if(s==='node:child_process'&&c.parentURL?.endsWith('/run-parallel.ts'))return {url:'data:text/javascript,export const spawn=globalThis.readerSpawn;',shortCircuit:true};return n(s,c);}});
Object.defineProperty(process,'platform',{value:'win32'});
const r=await import(${JSON.stringify(pathToFileURL(path.join(PROGRAM_ROOT,'kernel/test/run-parallel.ts')).href)});
let error='';
try {
 if(liveTree) await r.terminateOwnedTree(rootPid,Date.parse(start),start,exitTime);
 else await r.endOwned([{pid:rootPid,parentPid:process.pid,start,command:'fixture'}]);
} catch(e) {error=String(e);}
console.log(JSON.stringify({calls,error}));
`);
    for(const kind of ['owned','reuse','unreadable','snapshot-reuse','snapshot-unreadable','live-native','orphan-native','orphan-reused-root','orphan-reused-root-delayed','orphan-unknown-exit']) {
      const child=spawnSync(process.execPath,[probe],{encoding:'utf8',timeout:30000,env:{...process.env,DESKPOST_KERNEL:exe,CASE:kind}});
      equal(child.status,0,`1987: ${kind} fixture completes: ${child.stderr}`);
      if(child.status!==0) continue;
      const got=JSON.parse(child.stdout), kills=got.calls.filter((c:{command:string})=>c.command.toLowerCase().endsWith('taskkill.exe'));
      const killedPids = kills.map((kill: {args:string[]}) => Number(kill.args[1]));
      if(kind==='owned') equal(killedPids.join(','),'123','1987: one owned identity was terminated');
      if(kind==='reuse') equal(killedPids.length,0,'1987: PID reused immediately before termination was untouched');
      if(kind==='snapshot-reuse') check(!killedPids.includes(124),'1987: PID reused between the list and start reads was untouched');
      if(kind==='live-native') equal(killedPids.join(','),'124,123','1987: the original live root and its confirmed child were ended');
      if(kind.startsWith('orphan-')) {
        equal(killedPids.length,0,'1987: an exited root gave no ownership to children, including after a delayed exit observation');
        check(got.error.includes('original live root identity'),'1987: legacy cleanup names why ownership could not be confirmed');
      } else if(kind.includes('unreadable')) {
        check(got.error.includes('identity') && killedPids.length === 0,'1987: unreadable required identity refuses cleanup');
      } else if(kind!=='snapshot-reuse') equal(got.error,'',`1987: ${kind} cleanup completed`);
      check(kills.every((kill: {args:string[]})=>!kill.args.includes('/T')),'1987: no unverified recursive kill');
    }
  } finally {fs.rmSync(root,{recursive:true,force:true});}
}

// --- 1988. The launch recorder permits only the exact installer commands in their own section. ---
async function section1988(): Promise<void> {
  const path = await import('node:path');
  const { proofEnvironment, recordShellLaunch } = await import('../../../tools/gate-no-powershell-proof.ts');
  const shell = path.join(PROGRAM_ROOT, 'fixture-shell', 'powershell.exe');
  const fs = await import('node:fs');
  const os = await import('node:os');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'proof-home-'));
  try {
    for (const executable of [shell, 'pwsh', 'powershell.exe']) {
      let refused = false;
      try { recordShellLaunch(root, executable, ['-File', 'fixture.ps1']); }
      catch (error) { refused = /unexpected PowerShell launch/.test(String(error)); }
      check(refused, '1988: refuses ' + executable);
    }
    recordShellLaunch(root, 'library.exe', ['install']);
    const recorded = fs.readdirSync(root).map(file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')));
    same(recorded.map(event => event.executable).sort(), [shell, 'powershell.exe', 'pwsh'].sort(), '1988: every refusal and no native install is recorded');

    const identityHome = path.join(root, 'maintainer');
    const source = path.join(identityHome, '.library');
    fs.mkdirSync(source, { recursive: true });
    fs.writeFileSync(path.join(source, 'identity-denylist.txt'), 'fixture-private\n');
    fs.writeFileSync(path.join(source, 'identity-allowlist.txt'), 'fixture-approved\n');
    fs.writeFileSync(path.join(source, 'unrelated.txt'), 'fixture-unrelated\n');
    const env = proofEnvironment(path.join(root, 'profile'), shell, identityHome);
    const target = path.join(env['USERPROFILE']!, '.library');
    same(fs.existsSync(target) ? fs.readdirSync(target).sort() : [],
      ['identity-allowlist.txt', 'identity-denylist.txt'], '1988: isolated scan receives only the two identity lists');
    equal(fs.existsSync(path.join(target, 'identity-denylist.txt')) ? fs.readFileSync(path.join(target, 'identity-denylist.txt'), 'utf8') : '',
      'fixture-private\n', '1988: isolated denylist keeps its bytes');
    equal(fs.existsSync(path.join(target, 'identity-allowlist.txt')) ? fs.readFileSync(path.join(target, 'identity-allowlist.txt'), 'utf8') : '',
      'fixture-approved\n', '1988: isolated allowlist keeps its bytes');
    equal(env['LIBRARY_IDENTITY_SCAN'], undefined, '1988: isolated scan retains maintainer policy');

    if (process.platform === 'win32') {
      const { spawnSync } = await import('node:child_process');
      const { pathToFileURL } = await import('node:url');
      const evidence = path.join(root, 'compiled-cut');
      const preload = path.join(root, 'intercept-gate.mjs');
      const marker = path.join(root, 'gate-launch');
      fs.writeFileSync(preload, `
import childProcess from 'node:child_process';
import fs from 'node:fs';
childProcess.spawn = () => {
  fs.writeFileSync(${JSON.stringify(marker)}, 'intercepted');
  throw Error('gate launch intercepted');
};
`);
      const driver = path.join(PROGRAM_ROOT, 'tools/gate-no-powershell-proof.ts');
      const refused = spawnSync(process.execPath, ['--import', pathToFileURL(preload).href, driver, '--tier', 'cut', '--evidence', evidence], {
        env: { ...process.env, LIBRARY_SELFTEST_KERNEL: 'fixture-library.exe' }, encoding: 'utf8', timeout: 30_000,
      });
      equal(refused.status, 1, '1988: compiled cut refuses');
      check(refused.stderr.includes('Compiled installer proof (sections 132 and 137) belongs to the release unit'),
        `1988: compiled cut explains the release requirement: ${refused.stderr.trim()}`);
      check(!fs.existsSync(marker), '1988: compiled cut refuses before launching the gate');
      check(!fs.existsSync(evidence), '1988: compiled cut refuses before creating proof evidence');
    }
  } finally { fs.rmSync(root, { recursive: true, force: true }); }


}

// --- 1989. Parsed command launches are detected, while PowerShell references and fixtures are data. ---
async function section1989(): Promise<void> {
  const { powerShellLaunches } = await import('../../../tools/gate-no-powershell-proof.ts');
  const fixtures: { name: string; source: string; absolute?: boolean }[] = [
    { name: 'by name', source: "spawnSync('pwsh', ['-NoProfile'])", absolute: false },
    { name: 'absolute path', source: "execFile('C:/Windows/System32/WindowsPowerShell/v1.0/powershell.exe', [])", absolute: true },
    { name: 'multiline binding', source: "const shell =\n  path.join('C:/Windows',\n    'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');\nspawn(shell, [])", absolute: true },
    { name: 'later assignment', source: "let shell;\nshell = 'pwsh.exe';\nspawn(shell, [])", absolute: false },
    { name: 'encoded command', source: "spawn(chosenShell(), ['-EncodedCommand', 'fixture'])", absolute: false },
    { name: 'file flag', source: "const flags = ['-File', script];\nspawn(chosenShell(), flags)", absolute: false },
    { name: 'command string', source: "exec('pwsh.exe -File fixture.ps1')", absolute: false },
    { name: 'gate child', source: "runChild('powershell', ['-NoProfile'], root, deadline)", absolute: false },
    { name: 'bounded child', source: "runBounded({command: 'pwsh', args: ['-NoProfile']}, signal)", absolute: false },
    { name: 'unrelated file flag', source: "spawn('report-tool', ['-File', fixture])" },
    { name: 'registration data', source: "const hook = {command: 'pwsh', args: ['-File', script]}" },
    { name: 'PATH filter', source: "entries.filter(entry => !existsSync(path.join(entry, 'powershell.exe')))" },
    { name: 'quoted fixture', source: "writeFileSync(file, `spawn('pwsh', ['-File', file])`)" },
    { name: 'comment', source: "// spawn('powershell.exe', ['-EncodedCommand', blob])" },
  ];
  const ownerProbe = powerShellLaunches("if (selected(7)) { spawn('pwsh', []); }", 'selftest.ts');
  equal(ownerProbe[0]?.owner, 's7', '1989: a dispatched block owns its launch');
  const multiline = powerShellLaunches("async function section9() {\nconst shell = 'pwsh';\nspawn(\nshell,\n[]);\n}", 'lane.ts');
  equal(multiline[0]?.owner, 's9', '1989: a lane section owns its launch');
  equal(multiline[0]?.line, 3, '1989: a multiline call is reported at its first line');
  const loop = powerShellLaunches("for (const shell of ['pwsh', 'powershell.exe']) { spawn(shell, []); }", 'lane.ts');
  same(loop[0]?.executable, ['pwsh', 'powershell.exe'], '1989: executable alternatives are included');
  for (const { name, source, absolute } of fixtures) {
    const found = powerShellLaunches(source, 'tools/fixture.ts');
    equal(found.length, absolute === undefined ? 0 : 1, `1989: ${name} launch count`);
    if (absolute !== undefined) equal(found[0]?.absolute, absolute, `1989: ${name} path classification`);
  }
}

// --- 1972. Public export and the deployment scan use the TypeScript selection rules. ---
async function section1972(): Promise<void> {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const os = await import('node:os');
  const { spawnSync } = await import('node:child_process');
  const { repositoryNeutralEnv } = await import('../../src/gitenv.ts');
  const { publicTreeFiles } = await import('../../../tools/build-release.ts');
  const { productFiles } = await import('../../../tools/scan.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'public-tree-'));
  try {
    const candidates = [
      'README.md', 'docs/nested/guide.md', '.codex/hooks.template.json', 'kernel/src/untracked.ts',
      'tools/.capture/payload', 'tools/settings.local.json', 'docs/edit.BAK', 'docs/.git/config',
      'PLAN-private.md', 'codex-verdict.txt', 'kernel/node_modules/example/index.js',
      'kernel/dist/library', '.codex/config.toml', 'untracked.md',
    ];
    for (const file of candidates) {
      const destination = path.join(root, file);
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.writeFileSync(destination, '');
    }
    for (const args of [['init', '-q'], ['add', '-f', 'README.md']]) {
      equal(spawnSync('git', args, { cwd: root, env: repositoryNeutralEnv() }).status, 0, '1972: prepare fixture Git repository');
    }
    const expected = ['.codex/hooks.template.json', 'docs/nested/guide.md', 'kernel/src/untracked.ts', 'README.md'];
    same(publicTreeFiles(root).sort(), [...expected].sort(), '1972: public export include and deny cases');
    const scanned = productFiles(root);
    check(scanned.includes('docs/nested/guide.md') && scanned.includes('kernel/src/untracked.ts'), '1972: scanner includes exportable untracked files');
    for (const file of candidates.filter(file => !expected.includes(file))) {
      check(!scanned.includes(file), '1972: scanner excludes ' + file);
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

// --- 1996. The tracked source contains neither old scripts nor commands that still require them. ---
async function section1996(): Promise<void> {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const { repositoryNeutralEnv } = await import('../../src/gitenv.ts');
  const inventory = fs.readFileSync(path.join(PROGRAM_ROOT, 'docs/powershell-inventory.md'), 'utf8');
  const history = /### Removed tracked paths\r?\n([\s\S]+?)### End of removed tracked paths/.exec(inventory)?.[1] ?? '';
  const names = new Set([...history.matchAll(/- `([^\x60]+)`/g)].map(match => path.posix.basename(match[1]!).toLowerCase()));
  check(names.size > 0, '1996: the dated retirement inventory records the deleted names');

  const inspect = (root: string): string[] => {
    const git = spawnSync('git', ['ls-files', '-z'], { cwd: root, env: repositoryNeutralEnv(), encoding: 'utf8' });
    if (git.status !== 0) throw new Error(git.stderr || String(git.error));
    const faults: string[] = [];
    for (const file of git.stdout.split('\0').filter(Boolean)) {
      if (/\.ps1$/i.test(file)) {
        if (file !== 'install.ps1') faults.push(file + ': retired tracked script');
        continue;
      }
      if (!/\.(?:md|toml|json|ps1|cmd|sh|[cm]?[jt]s|ya?ml)$/i.test(file) ||
          /^(?:PLAN|docs\/adr\/|docs\/powershell-inventory\.md$)/i.test(file)) continue;
      const markdown = /\.md$/i.test(file);
      const data = /\.(?:json|toml|ya?ml)$/i.test(file);
      const code = !markdown && !data;
      const full = path.join(root, file);
      if (!fs.existsSync(full)) continue;
      let dated = false;
      const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
      lines.forEach((line, index) => {
        if (markdown && /^#{1,5} /.test(line)) dated = /^#{1,5} .*\b20\d\d-\d\d-\d\d\b/.test(line) ||
          /^#{1,5} .*(?:earlier procedure|historical record)/i.test(line);
        if (dated || /\b20\d\d-\d\d-\d\d\b/.test(line)) return;
        const refs = [...line.matchAll(/\b[\w-]+\.ps1\b/gi)].filter(match => names.has(match[0].toLowerCase()));
        if (!refs.length) return;
        const directive = /\b(?:run|invoke|start|launch|call|re-run|rerun|execute|takes? .* lock from)\s+`?(?:(?:tools|\.claude)[/\\](?:[\w.-]+[/\\])*)?[\w-]+\.ps1\b/i;
        const command = /^\s*(?:[-*] )?`?(?:[.&]\s+)?(?:tools[/\\]|\.claude[/\\])[^\s\x60]+\.ps1(?:\s|$)/i;
        const fixtureLiteral = /^kernel\/test\//.test(file) && /^\s*(?:put|fs\.writeFileSync)\([^,]+,\s*['"]/.test(line);
        const active = markdown && (directive.test(line) || command.test(line)) ||
          data && (directive.test(line) || /"command(?:Windows)?"\s*:|^\s*command\s*=|\brun:/i.test(line)) ||
          code && !fixtureLiteral && !/^\s*(?:\/\/|\*|#|rem\b)/i.test(line) && /\b(?:readFileSync|copyFileSync|spawn|execFile|exec)\b/.test(line);
        if (active) faults.push(file + ':' + (index + 1) + ': retired script reference ' + refs.map(match => match[0]).join(', '));
      });
    }
    return faults;
  };

  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'c214-retired-'));
  try {
    const name = [...names][0]!;
    fs.writeFileSync(path.join(fixture, 'install.ps1'), '');
    fs.writeFileSync(path.join(fixture, name), '');
    fs.writeFileSync(path.join(fixture, 'guide.md'), 'Run tools/' + name + '\n\n## 2026-12-02 historical record\nRun tools/' + name + '\n');
    for (const args of [['init', '-q'], ['add', '-f', '--', '.']]) {
      equal(spawnSync('git', args, { cwd: fixture, env: repositoryNeutralEnv() }).status, 0, '1996: prepare tracked input');
    }
    const faults = inspect(fixture);
    check(faults.length === 2 && faults.some(row => row.startsWith('guide.md:1:')) &&
      faults.some(row => row.startsWith(name + ':')), '1996: refuse the file and live instruction, allow the bootstrap and dated record: ' + faults.join('; '));
  } finally {
    fs.rmSync(fixture, { recursive: true, force: true });
  }
  const faults = inspect(PROGRAM_ROOT);
  if (faults.length) console.log(faults.join('\n'));
  check(faults.length === 0, `1996: ${faults.length} retired tracked files or live references`);
}

// --- 1997. Public selection and the actual archive omit retired scripts even when they exist as input. ---
async function section1997(): Promise<void> {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const os = await import('node:os');
  const { spawnSync } = await import('node:child_process');
  const { repositoryNeutralEnv } = await import('../../src/gitenv.ts');
  const { readZipEntries } = await import('../../src/releaseaudit.ts');
  const { releaseFiles } = await import('../../src/releasefiles.ts');
  const { publicTreeFiles, writeReleaseZip } = await import('../../../tools/build-release.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'c214-public-'));
  try {
    const candidates = [
      'install.ps1', 'library.ps1', 'library.cmd', 'library', 'tools/fixture.PS1',
      'tools/fixture.psm1', 'tools/fixture.psd1', '.claude/adapters/fixture.ps1',
      '.claude/hooks/fixture.ps1', 'docs/install.ps1', 'docs/guide.md', 'tools/public-tree.json',
    ];
    const selected = ['docs/guide.md', 'install.ps1', 'library', 'library.cmd', 'tools/public-tree.json'];
    for (const file of candidates) {
      const target = path.join(root, file);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      if (file === 'tools/public-tree.json') fs.copyFileSync(path.join(PROGRAM_ROOT, file), target);
      else fs.writeFileSync(target, file);
    }
    const git = (args: string[]) => {
      const result = spawnSync('git', args, { cwd: root, env: repositoryNeutralEnv(), encoding: 'utf8' });
      if (result.status !== 0) throw new Error(result.stderr || String(result.error));
      return result.stdout.trim();
    };
    git(['init', '-q']);
    git(['add', '-f', '--', ...candidates]);
    const tree = git(['write-tree']);
    same(publicTreeFiles(root).sort(), selected, '1997: public walk keeps only the installer script');
    same(publicTreeFiles(root, tree).sort(), selected, '1997: committed public selection keeps only the installer script');
    const zip = path.join(root, 'fixture.zip');
    writeReleaseZip(zip, 'fixture', root, releaseFiles(candidates), '');
    same(readZipEntries(zip).map(entry => entry.path).filter(file => /\.ps(?:1|m1|d1)$/i.test(file)),
      ['fixture/install.ps1'], '1997: archive staging keeps only the installer script');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

// --- 1973. The release builder refuses unsafe inputs and renders Windows hook bytes. ---
async function section1973(): Promise<void> {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const os = await import('node:os');
  const { spawnSync } = await import('node:child_process');
  const { repositoryNeutralEnv } = await import('../../src/gitenv.ts');
  const { renderWindowsHooks } = await import('../../../tools/build-release.ts');
  const codex = '{"hooks":{"Example":[{"hooks":[{"type":"command","command":"\\"bin/library\\" hook example"}]}]}}';
  const claude = codex.replace('bin/library', '${CLAUDE_PLUGIN_ROOT}/bin/library');
  const expectedCodex = [
    '{',
    '    "hooks":  {',
    '                  "Example":  [',
    '                                  {',
    '                                      "hooks":  [',
    '                                                    {',
    '                                                        "type":  "command",',
    '                                                        "command":  "\\u0026 \\"bin/library\\" hook example"',
    '                                                    }',
    '                                                ]',
    '                                  }',
    '                              ]',
    '              }',
    '}',
    '',
  ].join('\n');
  const expectedClaude = expectedCodex.replace(
    '                                                        "command":  "\\u0026 \\"bin/library\\" hook example"',
    [
      '                                                        "command":  "${CLAUDE_PLUGIN_ROOT}/bin/library.exe",',
      '                                                        "args":  [',
      '                                                                     "hook",',
      '                                                                     "example"',
      '                                                                 ]',
    ].join('\n'),
  );
  equal(renderWindowsHooks(codex, 'codex'), expectedCodex, '1973: Codex render matches Windows PowerShell bytes');
  equal(renderWindowsHooks(claude, 'claude'), expectedClaude, '1973: Claude render matches Windows PowerShell bytes');
  equal(renderWindowsHooks(expectedCodex, 'codex'), expectedCodex, '1973: Codex render is idempotent');
  equal(renderWindowsHooks(expectedClaude, 'claude'), expectedClaude, '1973: Claude render is idempotent');

  equal(renderWindowsHooks('{"hooks":{"PreToolUse":[]}}', 'codex'),
    '{\n    "hooks":  {\n                  "PreToolUse":  [\n\n                                 ]\n              }\n}\n',
    '1973: empty hook array uses PowerShell JSON formatting');
  for (const escape of ['\u0085', '\u2028', '\u2029']) {
    const input = codex.replace('hook example', 'hook ' + escape + 'example');
    const escaped = String.raw`\u` + escape.charCodeAt(0).toString(16).padStart(4, '0');
    const expected = expectedCodex.replace('hook example', 'hook ' + escaped + 'example');
    equal(renderWindowsHooks(input, 'codex'), expected, '1973: hook JSON escapes ' + escaped);
  }
  if (process.platform === 'win32') return; // The fixture Bun is a POSIX executable.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'release-builder-'));
  const source = path.join(dir, 'source');
  const dest = path.join(dir, 'release');
  const bunDir = path.join(dir, 'compiler');
  const bun = path.join(bunDir, 'bun');
  const env = { ...repositoryNeutralEnv(), HOME: '/home/builder', USERPROFILE: 'C:\\Users\\builder\\' } as NodeJS.ProcessEnv;
  const profile = path.join(dir, 'profile');
  const identityDir = path.join(profile, '.library');
  const put = (file: string, contents: string) => {
    const full = path.join(source, file);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, contents);
  };
  const run = (...args: string[]) => spawnSync(process.execPath, [
    path.join(PROGRAM_ROOT, 'tools/build-release.ts'), '--source-root', source, '--destination', dest, '--bun', bun, ...args,
  ], { env, encoding: 'utf8' });
  const refuses = (reason: RegExp, ...args: string[]) => {
    const got = run(...args);
    check(got.status === 1 && reason.test(got.stderr), '1973: refused ' + reason + ': ' + got.stderr);
  };
  try {
    fs.mkdirSync(source);
    fs.mkdirSync(bunDir);
    fs.writeFileSync(bun, '#!/bin/sh\necho 1.4.3\n', { mode: 0o755 });
    refuses(/requires Bun 1\.4\.4/);
    fs.writeFileSync(bun, [
      '#!/bin/sh',
      'if [ "$1" = "--version" ]; then echo 1.4.4; exit; fi',
      'for binary do :; done',
      'printf "fixture binary" > "$binary"',
      '',
    ].join('\n'));
    refuses(/unknown target/, '--target', 'invalid');
    refuses(/duplicate target/, '--target', 'win-x64,win-x64');
    refuses(/inside the program tree/, '--destination', path.join(source, 'out'));
    fs.mkdirSync(dest);
    fs.writeFileSync(path.join(dest, '.existing'), '');
    refuses(/already holds files/);
    fs.unlinkSync(path.join(dest, '.existing'));
    for (const file of ['.codex-plugin/plugin.json', 'kernel/package.json']) put(file, '{"version":"1.7.2"}\n');
    put('.codex-plugin/hooks.json', codex);
    put('.claude-plugin/hooks/hooks.json', claude);
    put('install.ps1', 'loose installer');
    put('install.sh', 'loose installer');
    put('docs/a(b).md', 'parentheses');
    put('docs/a.b.md', 'period');
    put('docs/a/file.md', 'nested');
    put('docs/a;b.md', 'semicolon');
    put('llms-install.md', '**Deskpost 1.7.2.** releases/download/v1.7.2 RELEASES/DOWNLOAD/V1.6.0');
    refuses(/llms-install.md must name this release only/);
    put('llms-install.md', '**Deskpost 1.7.2.** releases/download/v1.7.2');
    fs.rmSync(dest, { recursive: true, force: true });
    const git = (...args: string[]) => {
      const got = spawnSync('git', args, { cwd: source, env, encoding: 'utf8' });
      equal(got.status, 0, '1973: fixture Git ' + args[0] + ': ' + got.stderr);
    };
    git('init', '-q');
    git('add', '.');
    git('-c', 'user.name=fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'fixture');
    put('docs/collision.md', 'lowercase');
    put('docs/COLLISION.md', 'uppercase');
    refuses(/colliding release paths/);
    fs.unlinkSync(path.join(source, 'docs/collision.md'));
    fs.unlinkSync(path.join(source, 'docs/COLLISION.md'));
    put('docs/untracked.md', 'unreviewed');
    refuses(/git does not track.*docs\/untracked.md/);
    fs.unlinkSync(path.join(source, 'docs/untracked.md'));
    put('install.sh', 'different');
    refuses(/does not equal the commit.s blobs.*install.sh/s);
    put('install.sh', 'loose installer');
    fs.chmodSync(path.join(source, 'install.sh'), 0o755);
    const safeBun = fs.readFileSync(bun, 'utf8');
    const payload = path.join(bunDir, 'payload');
    fs.writeFileSync(bun, safeBun.replace('printf "fixture binary"', 'cat "$(dirname "$0")/payload"'));
    const checkLeak = (label: string, bytes: Buffer) => {
      fs.writeFileSync(payload, bytes);
      const got = run();
      check(got.status === 1 && /binary carries a path of the build machine/.test(got.stderr),
        '1973: refused ' + label + ': ' + got.stderr);
      if (got.status === 0) fs.rmSync(dest, { recursive: true });
    };
    for (const leak of ['../../../C:/Users/builder/project/x', 'file:///home/builder/project/x',
      'C:\\Users\\builder\\AppData\\x', source]) {
      checkLeak('UTF-8 leak ' + leak, Buffer.from(leak, 'utf8'));
      const utf16 = Buffer.from(leak, 'utf16le');
      checkLeak('UTF-16LE leak at offset 0 ' + leak, utf16);
      checkLeak('UTF-16LE leak at offset 1 ' + leak, Buffer.concat([Buffer.from([0xff]), utf16]));
    }
    env.HOME = '/config';
    fs.writeFileSync(payload, 'https://example.com/config/x src/config/x');
    env.USERPROFILE = profile;
    fs.mkdirSync(identityDir, { recursive: true });
    const built = run('--target', 'win-x64', '--json');
    equal(built.status, 0, '1973: cross build with fixture Bun: ' + built.stderr);
    const progress = (stderr: string) => stderr.split(/\r?\n/).filter(line => line.startsWith('identity audit '));
    equal(JSON.stringify(progress(built.stderr)), JSON.stringify([
      'identity audit 1 of 5: deskpost-1.7.2-win-x64.zip',
      'identity audit 2 of 5: deskpost-win-x64.zip',
      'identity audit 3 of 5: install.ps1',
      'identity audit 4 of 5: install.sh',
      'identity audit 5 of 5: llms-install.md',
    ]), '1973: one ordered progress line for each artifact');
    if (built.status === 0) {
      const { readZipEntries } = await import('../../src/releaseaudit.ts');
      const result = JSON.parse(built.stdout);
      equal(result.uncommitted, 1, '1973: a byte-identical mode change is counted and allowed');
      const entries = new Map(readZipEntries(path.join(dest, 'deskpost-1.7.2-win-x64.zip')).map(entry => [entry.path, entry.bytes.toString('utf8')]));
      equal(entries.get('deskpost-1.7.2-win-x64/.codex-plugin/hooks.json'), expectedCodex, '1973: archived Codex hook bytes');
      equal(entries.get('deskpost-1.7.2-win-x64/.claude-plugin/hooks/hooks.json'), expectedClaude, '1973: archived Claude hook bytes');
      const names = [...entries.keys()];
      const parens = names.indexOf('deskpost-1.7.2-win-x64/docs/a(b).md');
      const period = names.indexOf('deskpost-1.7.2-win-x64/docs/a.b.md');
      check(parens >= 0 && parens < period, '1973: archive path order matches PowerShell');
      const assertSeparatorOrder = (paths: string[], label: string) => {
        const semicolon = paths.indexOf('docs/a;b.md');
        const nested = paths.indexOf('docs/a/file.md');
        check(semicolon >= 0 && semicolon < nested, '1973: ' + label + ' uses Windows separators for sorting');
      };
      const root = 'deskpost-1.7.2-win-x64/';
      assertSeparatorOrder(names.map(name => name.slice(root.length)), 'archive');
      const inventory = JSON.parse(entries.get(root + '.inventory.json')!);
      assertSeparatorOrder(inventory.files.map((entry: { path: string }) => entry.path), 'inventory');
    }
    fs.rmSync(dest, { recursive: true, force: true });
    const hostTarget = process.platform + '-' + process.arch;
    const target = hostTarget.replace(/^darwin-/, 'macos-');
    if (['linux-x64', 'linux-arm64', 'macos-arm64'].includes(target)) {
      fs.writeFileSync(bun, fs.readFileSync(bun, 'utf8') + 'chmod +x "$binary"\n');
      fs.writeFileSync(payload, [
        '#!/usr/bin/env node',
        'console.log(JSON.stringify({ compiled: "false", binary_version: "1.7.2", plugin_version: "1.7.2", program_root: process.cwd() }));',
      ].join('\n'));
      refuses(/reported unexpected --version/, '--target', target);
      fs.rmSync(dest, { recursive: true, force: true });
    }
    const versionWithIdentity = '1.7.2-fixtureorchid';
    const versionManifestPaths = ['.codex-plugin/plugin.json', 'kernel/package.json'];
    for (const file of versionManifestPaths) put(file, JSON.stringify({ version: versionWithIdentity }) + '\n');
    put('llms-install.md', `**Deskpost ${versionWithIdentity}.** releases/download/v${versionWithIdentity}`);
    git('add', ...versionManifestPaths, 'llms-install.md');
    git('-c', 'user.name=fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'fixture version');
    fs.writeFileSync(path.join(identityDir, 'identity-denylist.txt'), `deskpost-${versionWithIdentity}-win-x64.zip\n`);
    const denied = run('--target', 'win-x64', '--json');
    check(denied.status === 1 && /release bytes do not equal the commit/.test(denied.stderr) &&
      denied.stderr.includes('"identity_findings":["archive #1"'),
      '1973: build-written archive name triggered an identity finding and refusal');
    equal(progress(denied.stderr)[0], 'identity audit 1 of 5: archive #1', '1973: progress uses the safe archive locator');
    check(![denied.stdout, denied.stderr].some(output => output.toLowerCase().includes('fixtureorchid')),
      '1973: refused build output omitted the fixture identity');
    fs.rmSync(dest, { recursive: true, force: true });
    fs.rmSync(path.join(identityDir, 'identity-denylist.txt'));
    const fixtureTools = path.join(dir, 'tools');
    fs.mkdirSync(fixtureTools);
    fs.copyFileSync(path.join(PROGRAM_ROOT, 'tools/build-release.ts'), path.join(fixtureTools, 'build-release.ts'));
    fs.writeFileSync(path.join(fixtureTools, 'public-tree.json'), '{"directories":[],"files":[],"deny":[]}');
    fs.symlinkSync(path.join(PROGRAM_ROOT, 'kernel'), path.join(dir, 'kernel'), 'dir');
    const empty = spawnSync(process.execPath, [path.join(fixtureTools, 'build-release.ts'),
      '--source-root', source, '--destination', dest, '--bun', bun], { env, encoding: 'utf8' });
    check(empty.status === 1 && /public allowlist admits no file/.test(empty.stderr),
      '1973: empty allowlist refused: ' + empty.stderr);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// --- 1974. Compare release ZIP contents, their order, and their POSIX modes. ---
async function section1974(): Promise<void> {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const { compareReleaseZips, writeReleaseZip } = await import('../../../tools/build-release.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'release-zip-parity-'));
  const stage = path.join(root, 'stage');
  const zip = (name: string, files: string[], executable: string) => {
    const archive = path.join(root, name + '.zip');
    writeReleaseZip(archive, 'fixture', stage, files, executable);
    return archive;
  };
  try {
    fs.mkdirSync(stage);
    fs.writeFileSync(path.join(stage, 'first'), 'AAAA');
    fs.writeFileSync(path.join(stage, 'second'), 'BBBB');
    const original = zip('original', ['first', 'second'], 'first');
    const bytes = fs.readFileSync(original);
    const end = bytes.length - 22; // The fixture ZIP has no archive comment.
    let directoryEntry = bytes.readUInt32LE(end + 16);
    for (const [entry, mode] of [['first', 0o100755], ['second', 0o100644]] as const) {
      const nameLength = bytes.readUInt16LE(directoryEntry + 28);
      equal(bytes.toString('utf8', directoryEntry + 46, directoryEntry + 46 + nameLength),
        'fixture/' + entry, '1974: expected central directory entry');
      equal(bytes.readUInt32LE(directoryEntry + 38) >>> 16, mode, '1974: absolute mode of ' + entry);
      directoryEntry += 46 + nameLength + bytes.readUInt16LE(directoryEntry + 30) +
        bytes.readUInt16LE(directoryEntry + 32);
    }
    const equalZip = zip('equal', ['first', 'second'], 'first');
    same(compareReleaseZips(original, equalZip).differences, [], '1974: equal archives match');
    const reordered = zip('reordered', ['second', 'first'], 'first');
    same(compareReleaseZips(original, reordered).differences.map(row => row.kind), ['order', 'order'], '1974: both reordered entries are reported');
    const remoded = zip('remoded', ['first', 'second'], '');
    same(compareReleaseZips(original, remoded).differences.map(row => row.kind), ['mode'], '1974: entry mode differs');
    fs.writeFileSync(path.join(stage, 'second'), 'CCCC');
    const changed = zip('changed', ['first', 'second'], 'first');
    same(compareReleaseZips(original, changed).differences.map(row => row.kind), ['sha256'], '1974: changed bytes at the same size differ');
    fs.writeFileSync(path.join(stage, 'second'), 'DDDDD');
    const resized = zip('resized', ['first', 'second'], 'first');
    same(compareReleaseZips(original, resized).differences.map(row => row.kind), ['size', 'sha256'], '1974: changed size and hash differ');
    const missing = zip('missing', ['first'], 'first');
    same(compareReleaseZips(original, missing).differences.map(row => row.kind), ['missing'], '1974: missing file differs');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

// --- 1975. Built-release verdicts reject broken fixtures offline. ---
async function section1975(): Promise<void> {
  const { throws } = await import('node:assert/strict');
  const equal: typeof import('node:assert/strict').equal = (await import('node:assert/strict')).equal;
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const { compareRegistrationSources, expectedRegistrations, overlaps, proofOptions, readReferences,
    registrationSources, requireHookRender, requireOlderDoctor, requireRollbackDoctor, requireStampRefusal,
    requireComplete, resolveWork } = await import('../../../tools/test-built-release.ts');
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "deskpost-s1975-O'Neil-"));
  try {
    const install = path.join(root, 'program files');
    const version = path.join(install, 'versions', '1.0.0');
    fs.mkdirSync(path.join(version, 'bin'), { recursive: true });
    fs.symlinkSync(version, path.join(install, 'current'), 'junction');
    fs.writeFileSync(path.join(version, 'bin', 'library'), '');
    fs.writeFileSync(path.join(version, 'bin', 'alternate'), '');
    const portable = (file: string) => file.split(path.sep).join('/');
    const live = portable(path.join(install, 'current', 'bin', 'library'));
    const alternate = portable(path.join(install, 'current', 'bin', 'alternate'));
    const bound = portable(path.join(version, 'bin', 'library'));
    const workspace = path.join(root, 'workspace');
    const freshB = path.join(root, 'fresh-b');
    const settings = '.claude/settings.local.json';
    const codexHooks = '.codex/hooks.json';
    const codexConfig = '.codex/config.toml';
    const server = 'validated-book-reader';
    const table = `[mcp_servers.${server}]\n`;
    const group = (command: string, commandWindows?: string) => ({
      type: 'command', command, ...(commandWindows === undefined ? {} : { commandWindows }),
    });
    const claudeSource = { hooks: {
      PreToolUse: [{ matcher: 'Read', hooks: [{
        type: 'command', command: 'powershell.exe', args: ['-File', '${CLAUDE_PROJECT_DIR}/.claude/hooks/Guard-ShelfBookRead.ps1'],
      }] }],
      Stop: [{ hooks: [{
        type: 'command', command: 'node', args: ['${CLAUDE_PROJECT_DIR}/kernel/src/cli.ts', 'hook', 'checkpoint'],
      }] }],
    } };
    const sources = {
      '.claude/settings.json': JSON.stringify(claudeSource),
      '.codex/hooks.template.json': JSON.stringify({ hooks: {
        SessionStart: [{ hooks: [
          group('__COMPACT_CLEAR_COMMAND__', '__COMPACT_CLEAR_COMMAND__'),
          group('__SEAT_START_COMMAND__', '__SEAT_START_COMMAND__'),
        ] }],
        Stop: [{ hooks: [group('__CHECKPOINT_COMMAND__', '__CHECKPOINT_WINDOWS_COMMAND__')] }],
      } }),
      '.codex/workspace-config.template.toml': table + 'command = "powershell.exe"\nargs = "__VALIDATED_READER_ARGS__"\n',
    };
    const archiveRoster = (files: typeof sources) => registrationSources(file => files[file as keyof typeof files]);
    const sourceRoster = archiveRoster(sources);
    function readerArguments(directory: string) {
      return ['mcp', 'serve', '--state-directory', portable(path.join(directory, '.claude'))];
    }
    function writeReader(directory: string, command: string, readerArgs = readerArguments(directory)) {
      fs.writeFileSync(path.join(directory, '.mcp.json'), JSON.stringify({ mcpServers: { [server]: { command, args: readerArgs } } }));
    }
    function writeConfig(directory: string, command: string) {
      fs.writeFileSync(path.join(directory, codexConfig),
        table + `command = ${JSON.stringify(command)}\nargs = ${JSON.stringify(readerArguments(directory))}\n`);
    }
    const compact = group(`"${live}" hook compact-clear`, `"${live}" hook compact-clear`);
    const seat = group(`"${live}" hook seat-start`, `"${live}" hook seat-start`);
    const checkpoint = group("'" + live.replaceAll("'", "'\"'\"'") + "' hook checkpoint",
      "& '" + live.replaceAll("'", "''") + "' hook checkpoint");
    function writeCodexHooks(directory: string, entries = [compact, seat]) {
      fs.writeFileSync(path.join(directory, codexHooks), JSON.stringify({ hooks: {
        SessionStart: [{ hooks: entries }], Stop: [{ hooks: [checkpoint] }],
      } }));
    }
    function render(directory: string) {
      fs.mkdirSync(path.join(directory, '.claude'), { recursive: true });
      fs.mkdirSync(path.join(directory, '.codex'), { recursive: true });
      fs.writeFileSync(path.join(directory, settings), JSON.stringify({ hooks: {
        PreToolUse: [{ matcher: 'Read', hooks: [group(`"${live}" hook shelf-read`)] }],
        Stop: [{ hooks: [group(`"${live}" hook checkpoint`)] }],
      } }));
      writeCodexHooks(directory);
      writeConfig(directory, live);
      writeReader(directory, live);
    }
    function collect(directory: string, checkpoint: string) {
      return readReferences(directory, install, expectedRegistrations(sourceRoster, directory, install), checkpoint);
    }
    function reject(action: () => unknown, diagnostic: RegExp) {
      throws(action, (error: Error) => {
        console.log('1975 rejected: ' + error.message);
        return diagnostic.test(error.message);
      });
    }
    const tracked = (file: string) => fs.readFileSync(new URL('../../../' + file, import.meta.url), 'utf8');
    const trackedRoster = registrationSources(tracked);
    const roster = [
      ['PreToolUse', 'mcp__basic-memory__.*', 'basic-memory-read', 'Guard-BasicMemoryRead.ps1'],
      ['PreToolUse', 'Read|Grep|Glob|Write|Edit', 'shelf-read', 'Guard-ShelfBookRead.ps1'],
      ['PreToolUse', 'Bash|PowerShell', 'shell-shelf-read', 'Guard-ShellShelfRead.ps1'],
      ['PostToolUse', undefined, 'checkpoint'],
      ['PostToolUse', 'mcp__validated-book-reader__discover_book_pages|mcp__validated-book-reader__search_open_books|Bash|PowerShell',
        'search-hit', 'Add-SearchHitReminder.ps1'],
      ['UserPromptSubmit', undefined, 'checkpoint'],
      ['UserPromptSubmit', undefined, 'desk-context', 'Get-VirtualDeskContext.ps1'],
      ['Stop', undefined, 'checkpoint'],
      ['PostCompact', undefined, 'compact-clear', 'Restore-CompactedGuidance.ps1'],
      ['SessionStart', undefined, 'compact-clear', 'Restore-CompactedGuidance.ps1'],
      ['SessionStart', undefined, 'seat-start', 'Get-SeatStartContext.ps1'],
      ['ConfigChange', 'project_settings|local_settings', 'settings-integrity', 'Guard-SettingsIntegrity.ps1'],
    ] as const;
    const identities = (entries: typeof trackedRoster) => entries.filter(entry => entry.file === settings)
      .map(({ name, matcher, action }) => JSON.stringify([name, matcher, action])).sort();
    same(identities(trackedRoster), roster.map(row => JSON.stringify(row.slice(0, 3))).sort(), '1975 tracked Claude roster');
    const cli = '${CLAUDE_PROJECT_DIR}/kernel/src/cli.ts';
    const rows = roster.map(([event, matcher, action, script]) => ({
      event, matcher, action, launch: script
        ? { command: 'powershell.exe', args: ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File',
          '${CLAUDE_PROJECT_DIR}/.claude/hooks/' + script] }
        : { command: 'node', args: [cli, 'hook', action] },
    }));
    const document = (entries: typeof rows, launch: (row: typeof rows[number]) => object) => {
      const hooks: Record<string, object[]> = {};
      for (const row of entries) {
        (hooks[row.event] ??= []).push({ matcher: row.matcher, hooks: [{ type: 'command', ...launch(row) }] });
      }
      return JSON.stringify({ hooks });
    };
    const decode = (content: string) => registrationSources(file => file === '.claude/settings.json' ? content : tracked(file));
    const legacy = decode(document(rows, row => row.launch));
    const previous = { version: '1.7.2', sources: legacy };
    const nextVersion = '9.0.0-w62-fixture';
    const current = { version: nextVersion, sources: trackedRoster };
    compareRegistrationSources(previous, { ...current, sources: [...trackedRoster].reverse() });
    const withoutIntegrity = decode(document(rows.filter(row => row.event !== 'ConfigChange'), row => row.launch));
    reject(() => compareRegistrationSources({ ...previous, sources: withoutIntegrity },
      { version: nextVersion, sources: withoutIntegrity }), /predecessor 1\.7\.2 is not the shipped 1\.7\.2 Claude roster/);

    const withBuild = { ...previous, version: '1.7.2+build.1' };
    reject(() => compareRegistrationSources(withBuild, { version: nextVersion, sources: legacy }),
      /archive roster 1\.7\.2\+build\.1 → .*: .*command/);
    compareRegistrationSources(withBuild, current);

    const changedMatcher = (sources: typeof legacy) => sources.map(entry =>
      entry.file === settings && entry.action === 'shelf-read' ? { ...entry, matcher: 'Read' } : entry);
    reject(() => compareRegistrationSources({ ...previous, sources: changedMatcher(legacy) },
      { ...current, sources: changedMatcher(trackedRoster) }),
      /predecessor 1\.7\.2 is not the shipped 1\.7\.2 Claude roster: .*matcher expected/);

    const first = rows[0]!;
    const program = '/fixture path/current/bin/library';
    const nodeLaunch = { command: 'node', args: [cli, 'hook', first.action] };
    for (const launch of [first.launch, nodeLaunch, { command: program, args: ['hook', first.action] },
      { command: `"${program}" hook ${first.action}` }]) {
      same(identities(decode(document([first], () => launch))), identities(legacy).filter(entry => entry.includes(first.action)),
        '1975 supported archive launch form');
    }
    for (const [launch, field] of [
      [{ ...nodeLaunch, command: 'other' }, 'command'],
      [{ ...nodeLaunch, args: ['/other/cli.ts', 'hook', first.action] }, 'args'],
      [{ ...nodeLaunch, args: [cli, 'hook'] }, 'args'],
      [{ ...nodeLaunch, args: [...nodeLaunch.args, 'extra'] }, 'args'],
      [{ ...nodeLaunch, args: [cli, 'hook', 'unknown-verb'] }, 'args'],
      [{ command: '"/fixture path/current/bin/other" hook basic-memory-read' }, 'command'],
    ] as const) {
      reject(() => decode(document([first], () => launch)), new RegExp('PreToolUse matcher .*: .*' + field));
    }
    const target = trackedRoster.find(entry => entry.file === settings && entry.action === first.action)!;
    for (const plant of [
      { name: 'Stop' }, { matcher: 'Other' },
      { timeout: 42 },
    ]) {
      reject(() => compareRegistrationSources(previous, { ...current,
        sources: trackedRoster.map(entry => entry === target ? { ...entry, ...plant } : entry) }),
      /PreToolUse matcher "mcp__basic-memory__\.\*" hook basic-memory-read:/);
    }
    reject(() => compareRegistrationSources(previous, { ...current, sources: decode(document(rows, row => ({
      command: 'node', args: [cli, 'hook', row === first ? 'shelf-read' : row.action],
    }))) }), /basic-memory-read: action/);
    for (const [entries, diagnostic] of [
      [trackedRoster.filter(entry => entry !== target), /basic-memory-read: missing registration entry/],
      [[...trackedRoster, target], /basic-memory-read: unexpected registration entry/],
      [trackedRoster.map(entry => entry === target ? legacy.find(old => old.action === target.action)! : entry),
        /basic-memory-read: command/],
    ] as const) {
      reject(() => compareRegistrationSources(previous, { ...current, sources: [...entries] }), diagnostic);
    }
    const convertible = trackedRoster.filter(entry => entry.file === settings && entry.action !== 'checkpoint');
    for (let count = 0; count < convertible.length; count++) {
      const converted = new Set(convertible.slice(0, count));
      const sources = legacy.map(entry => [...converted].find(candidate =>
        candidate.name === entry.name && candidate.matcher === entry.matcher && candidate.action === entry.action &&
        candidate.file === entry.file) ?? entry);
      reject(() => compareRegistrationSources(previous, { ...current, sources }), /archive roster .*: .*command/);
    }
    for (const version of ['1.6.99', '1.7.2', '1.7.2-preview']) {
      reject(() => compareRegistrationSources(previous, { version, sources: legacy }),
        /archive roster 1\.7\.2 → 1\.(?:6\.99|7\.2(?:-preview)?): candidate version core must be greater/);
    }
    const beforeCheckpoints = rows.filter(row => row.action !== 'checkpoint');
    for (const version of ['1.6.1', '1.7.0']) {
      const historical = { version, sources: decode(document(beforeCheckpoints, row => row.launch)) };
      for (const after of ['1.7.1', '1.7.2']) {
        compareRegistrationSources(historical, { version: after, sources: legacy });
        reject(() => compareRegistrationSources(historical, { version: after,
          sources: legacy.filter(entry => !(entry.file === settings && entry.name === 'Stop' && entry.action === 'checkpoint')) }),
        /Stop hook checkpoint: missing registration entry/);
      }
      reject(() => compareRegistrationSources(historical, { ...current,
        sources: trackedRoster.filter(entry => !(entry.file === settings && entry.action === 'checkpoint')) }),
      /basic-memory-read: command/);
    }
    reject(() => compareRegistrationSources({ ...previous, version: '1.7.1' }, { ...current, version: '1.7.2' }),
      /basic-memory-read: command/);

    const releaseWorkspace = path.join(root, 'release fixture');
    render(releaseWorkspace);
    fs.writeFileSync(path.join(releaseWorkspace, settings), document(rows, row => group(`"${live}" hook ${row.action}`)));
    const expectedClaude = expectedRegistrations(trackedRoster.filter(entry => entry.file === settings), releaseWorkspace, install);
    const expectedOthers = expectedRegistrations(sourceRoster.filter(entry => entry.file !== settings), releaseWorkspace, install);
    readReferences(releaseWorkspace, install, [...expectedClaude, ...expectedOthers], '1975 release R installed render');
    fs.writeFileSync(path.join(releaseWorkspace, settings), document(rows, row =>
      group(`"${row === first ? alternate : live}" hook ${row.action}`)));
    reject(() => readReferences(releaseWorkspace, install, [...expectedClaude, ...expectedOthers], '1975 changed installed launch'),
      /basic-memory-read: command/);
    console.log('1975 accepted the tracked Claude roster, supported launches, forward conversions and installed render');

    const releaseA = { version: '1.7.1', sources: sourceRoster };
    compareRegistrationSources(releaseA, { version: '1.7.2', sources: archiveRoster(sources) });
    render(workspace);
    render(freshB);
    collect(workspace, '1975 clean upgraded Library');
    collect(freshB, '1975 clean B with a quoted work path');

    writeCodexHooks(workspace, [compact, compact]);
    reject(() => collect(workspace, '1975 swapped action'), /\.codex\/hooks\.json SessionStart hook seat-start: action/);
    writeCodexHooks(workspace);

    const candidateLibraries = [workspace, freshB];
    for (const directory of candidateLibraries) writeConfig(directory, alternate);
    for (const directory of candidateLibraries) {
      reject(() => collect(directory, '1975 shared target changed'), /\.codex\/config\.toml validated-book-reader: command/);
    }
    for (const directory of candidateLibraries) fs.unlinkSync(path.join(directory, codexConfig));
    for (const directory of candidateLibraries) {
      reject(() => collect(directory, '1975 both B configs missing'),
        /\.codex\/config\.toml validated-book-reader: missing registration file/);
      writeConfig(directory, live);
    }

    writeReader(workspace, live, []);
    reject(() => collect(workspace, '1975 rollback before A init'), /\.mcp\.json validated-book-reader: args/);
    writeReader(workspace, live);

    fs.writeFileSync(path.join(workspace, codexHooks), JSON.stringify({ hooks: {
      Stop: [{ hooks: [{ commandWindows: checkpoint.commandWindows, command: checkpoint.command, type: checkpoint.type }] }],
      SessionStart: [{ hooks: [seat, compact] }],
    } }));
    fs.writeFileSync(path.join(workspace, codexConfig), table +
      `args = ${JSON.stringify(readerArguments(workspace))}\ncommand = ${JSON.stringify(live)}\n`);
    collect(workspace, '1975 reordered JSON keys, hook arrays and TOML assignments');

    const { Stop: _dropped, ...withoutStop } = claudeSource.hooks;
    const dropped = archiveRoster({ ...sources, '.claude/settings.json': JSON.stringify({ hooks: withoutStop }) });
    reject(() => compareRegistrationSources(releaseA, { version: '1.7.2', sources: dropped }),
      /archive roster 1\.7\.1 → 1\.7\.2: \.claude\/settings\.local\.json Stop hook checkpoint: missing registration entry/);

    writeReader(workspace, process.execPath);
    reject(() => collect(workspace, '1975 outside current'), /\.mcp\.json validated-book-reader: command target outside current/);
    writeReader(workspace, bound);
    reject(() => collect(workspace, '1975 version-bound'), /\.mcp\.json validated-book-reader: command version-bound program reference/);
    writeReader(workspace, live);

    const marker = path.join(workspace, 'marker.json');
    const markerB = Buffer.from('{"program_version":"B"}\n');
    fs.writeFileSync(marker, markerB);
    let doctorCalls = 0;
    const doctor = () => {
      doctorCalls += 1;
      return { status: 0, stdout: '{"failed":0}', stderr: '' };
    };
    requireRollbackDoctor(marker, markerB, doctor);
    equal(doctorCalls, 1);
    fs.writeFileSync(marker, '{"program_version":"A"}\n');
    collect(workspace, '1975 changed marker leaves registrations intact');
    reject(() => requireRollbackDoctor(marker, markerB, doctor), /rollback changed the B workspace marker before A doctor/);
    equal(doctorCalls, 1);
    console.log('1975: doctor was never called for the changed marker');

    const upgradedHooks = path.join(workspace, settings);
    const freshBytes = fs.readFileSync(path.join(freshB, settings));
    requireHookRender(fs.readFileSync(upgradedHooks), freshBytes, '1975 upgraded Library versus fresh B');
    fs.appendFileSync(upgradedHooks, '\n');
    reject(() => requireHookRender(fs.readFileSync(upgradedHooks), freshBytes, '1975 altered upgrade'),
      /hook bytes differ from fresh render/);

    if (process.platform === 'linux') {
      const alias = path.join(root, 'alias');
      const colon = path.join(root, 'has:colon');
      fs.mkdirSync(colon);
      fs.symlinkSync(colon, alias, 'dir');
      equal(resolveWork(path.join(root, 'work')).bin, path.join(root, 'work', 'bin'));
      console.log('1975 resolved bin accepted without a colon');
      reject(() => resolveWork(path.join(alias, 'work')), /resolved fixture bin contains a colon: .*has:colon/);
      equal(fs.existsSync(path.join(colon, 'work')), false);
    }
    const nested = path.join(root, 'work');
    const volume = path.parse(root).root;
    equal(overlaps(volume, nested), true);
    equal(overlaps(nested, volume), true);
    equal(overlaps(nested, path.join(root, 'work-sibling')), false);
    console.log(`1975 overlap rejected in both directions: ${volume} and ${nested}; disjoint siblings accepted`);

    const options = { 'previous-release': 'A', release: 'B', work: 'fresh' };
    const args = Object.entries(options).flatMap(([key, value]) => [`--${key}`, value]);
    same(proofOptions(args), { previousRelease: 'A', release: 'B', work: 'fresh' }, '1975: one of each option passes');
    console.log('1975 accepted one value per required option');
    for (const [key, value] of Object.entries(options)) {
      const rest = Object.entries(options).filter(([option]) => option !== key).flatMap(([option, v]) => [`--${option}`, v]);
      const diagnostic = new RegExp('expected exactly one nonempty --' + key);
      for (const [label, input] of [['missing', rest], ['repeated', [...args, `--${key}`, value]],
        ['empty', [...rest, `--${key}=`]]] as const) {
        console.log(`1975 ${label} --${key}`);
        reject(() => proofOptions([...input]), diagnostic);
      }
    }

    requireOlderDoctor({ status: 0, stdout: '{"failed":0}', stderr: '' });
    throws(() => requireOlderDoctor({ status: 0, stdout: '{"failed":1}', stderr: '' }), /older doctor before re-init reported failures/);
    console.log('1975: bad older-doctor result rejected; zero failures passed');

    const refusal = { status: 1, stdout: '', stderr: 'version is already installed from a different archive' };
    requireStampRefusal(refusal);
    throws(() => requireStampRefusal({ ...refusal, status: 0 }), /must refuse the conflicting archive stamp/);
    console.log('1975: installer accepting the conflicting stamp rejected; specific refusal passed');

    const complete = ['isolated-install', 'discovered-upgrade', 'older-doctor', 'references-after-removal', 'conflicting-stamp'];
    requireComplete(complete);
    throws(() => requireComplete(complete.slice(0, -1)), /incomplete Linux proof/);
    console.log('1975: incomplete case roster rejected; complete roster passed');
    check(true, '1975: offline controls reached their intended assertions');
  } catch (error) {
    failures.push('section 1975: ' + (error as Error).message);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

// --- 1992. Collection ownership refusals tell the reader what to run (kickoffs/s231). Each fixture is a disposable workspace
// on its own registry, run through the real command. Every result names its reason and a `deskpost` command or setting, exits
// as status (zero) or a refused acquire or release (nonzero) should, and names no retired PowerShell helper. Following the advice
// clears the reason; a refusal leaves the ownership record, the collection and the workspace as they were.
async function section1992(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), crypto = await import('node:crypto');
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1992-')));
  const registry = path.join(root, 'reg');
  const env: Record<string, string> = { LIBRARY_WORKSPACE: '', LIBRARY_WORKSPACES: registry, LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '', AI_LIBRARY_MCP_URL: '', AI_LIBRARY_PROJECT_ID: '', LIBRARY_SHARED_COLLECTION_ROOT: '' };
  const URL = 'http://127.0.0.1:1/mcp';
  const ID = '19921992-1992-4992-8992-199219921992';
  const STATUS = 'deskpost collection owner --status';
  const SETUP = 'deskpost basic-memory setup --url <url> --collection <name>';
  const RETIRED = /\.ps1|(?:^|[\s(])-[A-Z][A-Za-z]+/;
  try {
    const view = path.join(root, 'view');
    for (const catalog of ['books', 'projects']) {
      fs.mkdirSync(path.join(view, catalog), { recursive: true });
      fs.writeFileSync(path.join(view, catalog, 'README.md'), '# Catalog\n');
    }
    let made = 0;
    const markerFile = (workspace: string) => path.join(workspace, '.library', 'workspace.json');
    const editMarker = (workspace: string, change: (marker: Record<string, unknown>) => void) => {
      const marker = JSON.parse(fs.readFileSync(markerFile(workspace), 'utf8').replace(/^﻿/, '')) as Record<string, unknown>;
      change(marker);
      fs.writeFileSync(markerFile(workspace), JSON.stringify(marker, null, 2) + '\n');
    };
    const init = (label: string): string => {
      made += 1;
      const workspace = path.join(root, `w${made}`);
      const ran = runCli(['init', workspace, '--registry-root', registry], { cwd: root, env });
      equal(ran.exit, 0, `1992: init ${label}: ${ran.stderr.trim()}`);
      return workspace;
    };
    // A local Library, optionally connected to the collection as `basic-memory setup` records it.
    const localLibrary = (label: string, connected = false): string => {
      const workspace = init(label);
      if (connected) editMarker(workspace, (marker) => { marker['connections'] = { basic_memory: { url: URL, collection_id: ID, collection_name: 'c1992', storage: '' } }; });
      return workspace;
    };
    // A Basic Memory backend with only the settings named.
    const backend = (label: string, settings: { url?: boolean; id?: boolean; shared?: boolean }): string => {
      const workspace = init(label);
      editMarker(workspace, (marker) => { marker['backend'] = 'basic-memory'; });
      fs.rmSync(path.join(workspace, 'collection'), { recursive: true, force: true });
      fs.mkdirSync(path.join(workspace, '.claude'), { recursive: true });
      if (settings.url) fs.writeFileSync(path.join(workspace, '.claude', '.library-mcp-url'), URL);
      if (settings.id) fs.writeFileSync(path.join(workspace, '.claude', '.library-project'), ID);
      if (settings.shared) fs.writeFileSync(path.join(workspace, '.claude', '.library-shared-root'), view);
      return workspace;
    };
    const exposeServer = (workspace: string) => fs.writeFileSync(path.join(workspace, '.mcp.json'), JSON.stringify({ mcpServers: { 'basic-memory': { command: 'uvx', args: ['basic-memory', 'mcp'] } } }));
    const owner = (workspace: string, args: string[], extra: Record<string, string> = {}) => runCli(['collection', 'owner', ...args, '--workspace', workspace], { cwd: root, env: { ...env, ...extra } });
    const status = (label: string, workspace: string, extra: Record<string, string> = {}): Record<string, unknown> => {
      const ran = owner(workspace, ['--status', '--json'], extra);
      equal(ran.exit, 0, `1992: ${label}: status exits zero: ${ran.stderr.trim()}`);
      try {
        return JSON.parse(ran.stdout) as Record<string, unknown>;
      } catch {
        check(false, `1992: ${label}: status printed no JSON: ${ran.stdout.slice(0, 200)}`);
        return {};
      }
    };
    const advises = (label: string, text: string, reason: string, steps: string[], absent: string[] = []) => {
      check(text.includes(reason), `1992: ${label}: the reason "${reason}" is missing: ${text.slice(0, 400)}`);
      for (const step of steps) check(text.includes(step), `1992: ${label}: the next step "${step}" is missing: ${text.slice(0, 600)}`);
      for (const step of absent) check(!text.includes(step), `1992: ${label}: "${step}" does not apply here: ${text.slice(0, 600)}`);
      check(!RETIRED.test(text), `1992: ${label}: names a retired helper: ${String(RETIRED.exec(text)?.[0])} in ${text.slice(0, 400)}`);
    };
    // Status reports backend, role and reason; a refused acquire and release exit nonzero with the same advice.
    const judge = (label: string, workspace: string, backendState: string, reason: string, steps: string[], absent: string[] = []) => {
      const value = status(label, workspace);
      equal(value['backend'], backendState, `1992: ${label}: backend`);
      equal(value['role'], 'unavailable', `1992: ${label}: role`);
      advises(`${label} status`, String(value['refusal'] ?? ''), reason, steps, absent);
      for (const flag of ['--acquire', '--release']) {
        const refused = owner(workspace, [flag]);
        check(refused.exit !== 0, `1992: ${label}: ${flag} was not refused (exit ${refused.exit})`);
        advises(`${label} ${flag}`, refused.stderr, reason, steps, absent);
      }
      check(!fs.existsSync(path.join(view, '.owner')), `1992: ${label}: a refused command wrote an ownership record`);
    };
    const snapshot = (folder: string): string => {
      const rows: string[] = [];
      const walk = (directory: string) => {
        for (const entry of fs.readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
          const full = path.join(directory, entry.name);
          if (entry.isDirectory()) walk(full);
          else rows.push(`${path.relative(folder, full)} ${crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex')}`);
        }
      };
      walk(folder);
      return rows.join('\n');
    };

    // ENDPOINT ONLY: the id is the missing setting, and supplying it as advised clears the reason.
    const endpointOnly = backend('endpoint only', { url: true, shared: true });
    judge('endpoint only', endpointOnly, 'misconfigured', 'no collection id', ['AI_LIBRARY_PROJECT_ID', '.claude/.library-project', STATUS]);
    const withId = status('endpoint only, id supplied', endpointOnly, { AI_LIBRARY_PROJECT_ID: ID });
    check(withId['backend'] === 'attached' && withId['role'] === 'unowned', `1992: endpoint only: supplying the id did not clear the reason: ${JSON.stringify(withId).slice(0, 400)}`);

    // ID ONLY: the endpoint is the missing setting; the file route clears it.
    const idOnly = backend('id only', { id: true, shared: true });
    judge('id only', idOnly, 'misconfigured', 'no Basic Memory endpoint', ['AI_LIBRARY_MCP_URL', '.claude/.library-mcp-url', STATUS]);
    fs.writeFileSync(path.join(idOnly, '.claude', '.library-mcp-url'), URL);
    const withUrl = status('id only, endpoint supplied', idOnly);
    check(withUrl['backend'] === 'attached' && withUrl['role'] === 'unowned', `1992: id only: supplying the endpoint did not clear the reason: ${JSON.stringify(withUrl).slice(0, 400)}`);

    // A LOCAL LIBRARY, alone, beside a harness-exposed server and connected: setup connects it, and ownership stays unavailable.
    const lonely = localLibrary('local Library');
    judge('local Library', lonely, 'local', 'in local mode', [SETUP, 'unavailable'], ['AI_LIBRARY_MCP_URL']);
    const exposedLocal = localLibrary('local Library, harness server');
    exposeServer(exposedLocal);
    judge('local Library, harness server', exposedLocal, 'harness-exposed', 'exposes 1 Basic Memory server(s): basic-memory', [SETUP, 'unavailable'], ['AI_LIBRARY_MCP_URL']);
    const connected = localLibrary('connected local Library', true);
    judge('connected local Library', connected, 'local', 'in local mode', [SETUP, 'unavailable'], ['AI_LIBRARY_MCP_URL']);

    // A BASIC MEMORY BACKEND MISSING BOTH SETTINGS, alone and beside a harness server: the two settings, then status. Setup needs
    // a local marker, so it is not offered here.
    const bare = backend('backend missing both', {});
    judge('backend missing both', bare, 'local', 'in local mode', ['AI_LIBRARY_MCP_URL', '.claude/.library-mcp-url', 'AI_LIBRARY_PROJECT_ID', '.claude/.library-project', STATUS], ['basic-memory setup']);
    const supplied = status('backend missing both, settings supplied', bare, { AI_LIBRARY_MCP_URL: URL, AI_LIBRARY_PROJECT_ID: ID, LIBRARY_SHARED_COLLECTION_ROOT: view });
    check(supplied['backend'] === 'attached' && supplied['role'] === 'unowned', `1992: backend missing both: the advised settings did not clear the reason: ${JSON.stringify(supplied).slice(0, 400)}`);
    const exposedBare = backend('backend missing both, harness server', {});
    exposeServer(exposedBare);
    judge('backend missing both, harness server', exposedBare, 'harness-exposed', 'exposes 1 Basic Memory server(s): basic-memory', ['AI_LIBRARY_MCP_URL', 'AI_LIBRARY_PROJECT_ID', STATUS], ['basic-memory setup']);

    // A PLAIN .owner FILE: its path, the directory format, a manual move, then status. Nothing overwrites it.
    const attached = backend('attached', { url: true, id: true, shared: true });
    const ownerFile = path.join(view, '.owner');
    const legacy = Buffer.from('legacy owner record\r\n');
    fs.writeFileSync(ownerFile, legacy);
    const fileStatus = owner(attached, ['--status']);
    check(fileStatus.exit !== 0, `1992: plain .owner file: status did not refuse (exit ${fileStatus.exit})`);
    advises('plain .owner file', fileStatus.stderr, ownerFile, ['directory of per-incarnation claim and release records', 'by hand', STATUS]);
    const fileAcquire = owner(attached, ['--acquire']);
    check(fileAcquire.exit !== 0, `1992: plain .owner file: acquire did not refuse (exit ${fileAcquire.exit})`);
    check(fs.statSync(ownerFile).isFile() && fs.readFileSync(ownerFile).equals(legacy), '1992: plain .owner file: a refusal changed the file');
    fs.renameSync(ownerFile, path.join(root, 'owner-moved-aside'));
    const moved = status('plain .owner file, moved aside', attached);
    equal(moved['role'], 'unowned', '1992: plain .owner file: status after the manual move');

    // AN ATTACHED REBUILD changes nothing and says where to run it; the connected local Library builds its own manifests.
    const before = { workspace: snapshot(attached), view: snapshot(view) };
    const attachedRebuild = runCli(['collection', 'rebuild', '--workspace', attached], { cwd: root, env });
    check(attachedRebuild.exit !== 0, `1992: attached rebuild was not refused (exit ${attachedRebuild.exit})`);
    advises('attached rebuild', attachedRebuild.stderr, 'cannot rebuild', ['deskpost collection rebuild', 'local Library connected to the same collection', 'Nothing was changed']);
    equal(snapshot(attached), before.workspace, '1992: attached rebuild changed the workspace');
    const book = path.join(connected, 'collection', 'books', 'own', 'wiki');
    fs.mkdirSync(book, { recursive: true });
    fs.writeFileSync(path.join(book, '_book.md'), '# Own\n');
    const rebuilt = runCli(['collection', 'rebuild', '--json', '--workspace', connected], { cwd: root, env });
    equal(rebuilt.exit, 0, `1992: connected rebuild: ${rebuilt.stderr.trim()}`);
    let result: Record<string, unknown> = {};
    try {
      result = JSON.parse(rebuilt.stdout) as Record<string, unknown>;
    } catch {
      // judged below
    }
    equal(result['committed'], 1, `1992: connected rebuild built its own Book's manifest: ${rebuilt.stdout.slice(0, 300)}`);
    check(fs.existsSync(path.join(connected, 'internal', 'book-manifests')), "1992: the connected rebuild's manifests are not in that Library");
    equal(snapshot(view), before.view, '1992: a rebuild wrote into the collection view');
    equal(snapshot(attached), before.workspace, '1992: the connected rebuild wrote into the attached workspace');

    // ROW 2: A BARE CALL names `deskpost collection` and its four actions; CONFLICTING FLAGS offer the three owner choices as
    // owner help spells them, exit nonzero and leave the claim record as it was.
    const bareCall = runCli(['collection', '--workspace', attached], { cwd: root, env });
    check(bareCall.exit !== 0, `1992: a bare collection call was not refused (exit ${bareCall.exit})`);
    advises('bare collection call', bareCall.stderr, 'deskpost collection', ['add-page', 'owner', 'rebuild', 'replace-page'], ['library collection']);
    const claimed = owner(attached, ['--acquire']);
    equal(claimed.exit, 0, `1992: acquire before the conflicting flags: ${claimed.stderr.trim()}`);
    const record = snapshot(path.join(view, '.owner'));
    const help = runCli(['collection', 'owner', '--help'], { cwd: root, env });
    const choices = ['deskpost collection owner --acquire', 'deskpost collection owner --release', 'deskpost collection owner --status'];
    for (const flags of [['--acquire', '--release'], ['--release', '--acquire', '--status']]) {
      const conflict = owner(attached, flags);
      check(conflict.exit !== 0, `1992: ${flags.join(' ')} was not refused (exit ${conflict.exit})`);
      advises(`conflicting flags ${flags.join(' ')}`, conflict.stderr, 'two decisions in one command', choices);
      equal(snapshot(path.join(view, '.owner')), record, `1992: ${flags.join(' ')} changed the claim record`);
    }
    for (const choice of choices) check(help.stdout.includes(choice.slice('deskpost collection owner '.length)) && help.stdout.includes('deskpost collection owner'), `1992: owner help does not offer ${choice}: ${help.stdout.slice(0, 300)}`);
  } catch (error) {
    failures.push('section 1992 stopped early: ' + (error as Error).message);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

// --- 1977. Release preparation refuses the wrong source before writing, refuses an archive naming another commit, and
// never reports a release ready while a required proof is missing (kickoffs/s230 row 1). Fixture checkout, previous
// release, built release and identity terms; a stand-in gitleaks reports no leaks. ---
async function section1977(): Promise<void> {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const { createHash } = await import('node:crypto');
  const { spawnSync } = await import('node:child_process');
  const { pathToFileURL } = await import('node:url');
  const { repositoryNeutralEnv } = await import('../../src/gitenv.ts');
  const { writeReleaseZip } = await import('../../../tools/build-release.ts');
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'release-prepare-')));
  const version = '9.9.9';
  const source = path.join(root, 'source'), previous = path.join(root, 'previous'), home = path.join(root, 'home');
  const exe = process.platform === 'win32' ? '.exe' : '';
  const scanner = path.join(root, 'bin', 'gitleaks' + exe);
  const stub = path.join(root, 'stub.mjs');
  const env = {
    ...repositoryNeutralEnv(), HOME: home, USERPROFILE: home, LIBRARY_WORKSPACE: '', LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '',
    LIBRARY_IDENTITY_SCAN: '', DESKPOST_GITLEAKS: scanner, NODE_OPTIONS: '--import=' + pathToFileURL(stub).href,
    GIT_AUTHOR_NAME: 'Fixture Author', GIT_AUTHOR_EMAIL: 'author@example.invalid',
    GIT_COMMITTER_NAME: 'Fixture Author', GIT_COMMITTER_EMAIL: 'author@example.invalid',
  } as NodeJS.ProcessEnv;
  const git = (cwd: string, ...args: string[]) => {
    const got = spawnSync('git', args, { cwd, env, encoding: 'utf8' });
    equal(got.status, 0, '1977: fixture git ' + args.join(' ') + ': ' + got.stderr);
    return got.stdout.trim();
  };
  const put = (base: string, file: string, contents: string) => {
    fs.mkdirSync(path.dirname(path.join(base, file)), { recursive: true });
    fs.writeFileSync(path.join(base, file), contents);
  };
  // Every file under an input, with its bytes' hash: the inputs are unchanged after every run.
  const snapshot = (dir: string): string[] => fs.readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => path.relative(dir, path.join(entry.parentPath, entry.name)).split(path.sep).join('/') + ' ' +
      createHash('sha256').update(fs.readFileSync(path.join(entry.parentPath, entry.name))).digest('hex'))
    .sort();
  // A release as the builder makes it (s230-r2 row 2): the public tree's release files, the tuple, the inventory and the
  // binary. `shape` makes the incomplete ones: only some members, one left out, or one added.
  const makeRelease = (dir: string, commit: string,
    shape: { only?: readonly string[]; omit?: string; extra?: string | readonly string[]; tuple?: Record<string, string>; binary?: string; content?: Record<string, string> } = {}) => {
    const stage = path.join(root, 'stage');
    fs.rmSync(stage, { recursive: true, force: true });
    const sums: string[] = [];
    fs.mkdirSync(dir, { recursive: true });
    for (const platform of ['win-x64', 'linux-x64', 'linux-arm64']) {
      const name = 'deskpost-' + version + '-' + platform;
      const executable = platform.startsWith('win-') ? 'bin/library.exe' : 'bin/library';
      const omit = shape.omit === 'executable' ? executable : shape.omit;
      const members = (shape.only ?? [...releaseList, executable, 'release.json', '.inventory.json'])
        .concat(shape.extra ?? []).filter(file => file !== omit).sort();
      for (const file of members) {
        put(path.join(stage, name), file, shape.content?.[file] !== undefined ? shape.content[file]!
          : file === executable ? 'fixture binary for ' + platform + (shape.binary ?? '')
          : file === '.inventory.json' ? '{"schema": 1, "files": []}\n'
          : file === 'release.json' ? JSON.stringify({ schema: 1, name: 'deskpost', platform, plugin_version: version,
            binary_version: version, workspace_schema: 1, source_commit: commit, ...shape.tuple }) + '\n'
          : git(source, 'show', commit + ':' + file) + '\n');
      }
      const archive = path.join(dir, name + '.zip');
      writeReleaseZip(archive, name, path.join(stage, name), members, executable);
      fs.copyFileSync(archive, path.join(dir, 'deskpost-' + platform + '.zip'));
      const sum = createHash('sha256').update(fs.readFileSync(archive)).digest('hex');
      sums.push(sum + '  ' + name + '.zip', sum + '  deskpost-' + platform + '.zip');
    }
    for (const loose of ['install.ps1', 'install.sh', 'llms-install.md']) {
      fs.writeFileSync(path.join(dir, loose), git(source, 'show', commit + ':' + loose) + '\n');
    }
    fs.writeFileSync(path.join(dir, 'SHA256SUMS'), sums.join('\n') + '\n');
    fs.rmSync(stage, { recursive: true, force: true });
  };
  let works = 0;
  const newWork = () => {
    const work = path.join(root, 'work' + ++works);
    put(work, 'pub-commit.txt', 'Deskpost ' + version + '\n\nFixture release notes\n');
    put(work, 'pub-tag.txt', 'Deskpost ' + version + '\n');
    return work;
  };
  // The Library whose settings name the deployment values (s230-r2 row 3); `null` leaves it to the checkout.
  const library = path.join(root, 'library'), emptyLibrary = path.join(root, 'library-empty');
  const run = (work: string, commit: string, built: string, settings: string | null = library, prior = previous, checkout = source,
    extraEnv: NodeJS.ProcessEnv = {}) => spawnSync(process.execPath, [
    path.join(PROGRAM_ROOT, 'tools/release-prepare.ts'), '--dry-run', '--version', version, '--previous', prior,
    '--checkout', checkout, '--commit', commit, '--work', work, '--built-release', built, ...(settings ? ['--library', settings] : []),
  ], { cwd: root, env: { ...env, ...extraEnv }, encoding: 'utf8', timeout: 300_000 });
  const wrote = (work: string) => fs.readdirSync(work).filter(name => !['pub-commit.txt', 'pub-tag.txt'].includes(name));
  // The fixture's public tree under its own tools/public-tree.json, written out rather than computed by the code under test.
  const publicFiles = ['.claude-plugin/marketplace.json', '.claude-plugin/plugin.json', '.codex-plugin/plugin.json', '.githooks/pre-commit',
    'README.md', 'docs/guide.md', 'install.ps1', 'install.sh', 'kernel/package-lock.json', 'kernel/package.json', 'library',
    'llms-install.md', 'tools/README.md', 'tools/public-tree.json'].sort();
  // The release drops the root launcher `library` (kernel/src/releasefiles.ts DROPPED_LAUNCHERS).
  const releaseList = publicFiles.filter(file => file !== 'library');
  const executables = ['.githooks/pre-commit', 'install.sh', 'library'];
  try {
    fs.mkdirSync(path.dirname(scanner), { recursive: true });
    fs.copyFileSync(process.execPath, scanner);
    fs.chmodSync(scanner, 0o755);
    // The stand-in gitleaks finds one planted marker: in a folder's files, or in the staged change.
    fs.writeFileSync(stub, [
      "import { basename, join } from 'node:path';",
      "import fs from 'node:fs';",
      "import { execFileSync } from 'node:child_process';",
      "if (/^gitleaks(\\.exe)?$/.test(basename(process.execPath))) {",
      // Node takes the copy's first argument as its script path, so the verb is that path's last part.
      "  const marker = 'FIXTURE-GITLEAKS-' + 'MARKER', args = process.argv, verb = basename(args[1] || '');",
      "  let found = false;",
      "  const walk = dir => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = join(dir, e.name);",
      "    if (e.isDirectory()) walk(p); else if (fs.readFileSync(p, 'latin1').includes(marker)) found = true; } };",
      "  if (verb === 'detect') walk(args[args.indexOf('--source') + 1]);",
      "  else if (verb === 'git') found = execFileSync('git', ['diff', '--cached'], { encoding: 'latin1' }).includes(marker);",
      "  console.log(verb === 'version' ? '8.30.2' : found ? 'leaks found: 1' : 'no leaks found');",
      "  process.exit(found ? 1 : 0);",
      "}",
    ].join('\n'));
    put(home, '.library/identity-denylist.txt', '# fixture terms only\nfixture-private-term\nZoë-fixture-term\n');
    // Row 3: the Library's settings, and a Library whose settings are empty.
    put(library, '.claude/.library-project', 'fixture-collection-id\n');
    put(library, '.claude/.library-mcp-url', 'http://fixture-library-host.invalid:8000/mcp\n');
    for (const name of ['.library-project', '.library-mcp-url', '.library-shared-root']) put(emptyLibrary, '.claude/' + name, '');
    // The previous release: a public clone on main, with settings of its own, and its release folder.
    fs.mkdirSync(path.join(previous, 'pub'), { recursive: true });
    git(path.join(previous, 'pub'), 'init', '-q', '-b', 'main');
    put(path.join(previous, 'pub'), 'README.md', 'Deskpost 9.9.8\n');
    put(path.join(previous, 'pub'), '.claude/.library-project', 'clone-collection-id\n');
    put(path.join(previous, 'pub'), '.githooks/pre-commit', '#!/bin/sh\nexit 0\n');
    put(path.join(previous, 'pub'), 'library', '#!/bin/sh\nexit 0\n');
    put(path.join(previous, 'pub'), 'install.sh', 'fixture installer\n');
    git(path.join(previous, 'pub'), 'add', '.');
    git(path.join(previous, 'pub'), 'commit', '-qm', 'Deskpost 9.9.8');
    put(previous, 'rel/SHA256SUMS', '0'.repeat(64) + '  deskpost-9.9.8-win-x64.zip\n');
    put(previous, 'rel/install.sh', 'previous fixture installer\n');
    fs.writeFileSync(path.join(previous, 'rel', 'deskpost-linux-x64.zip'), Buffer.from([0, 255, 13, 10]));
    // The source checkout: manifests at the release version, installers and a document, committed.
    fs.mkdirSync(source);
    git(source, 'init', '-q', '-b', 'main');
    git(source, 'config', 'core.autocrlf', 'false');
    for (const file of ['.codex-plugin/plugin.json', '.claude-plugin/plugin.json']) put(source, file, '{"version": "' + version + '"}\n');
    put(source, '.claude-plugin/marketplace.json', '{"metadata": {"version": "' + version + '"}, "plugins": [{"version": "' + version + '"}]}\n');
    put(source, 'kernel/package.json', '{"name": "fixture", "version": "' + version + '"}\n');
    put(source, 'kernel/package-lock.json', '{"version": "' + version + '", "packages": {"": {"version": "' + version + '"}}}\n');
    put(source, 'install.ps1', 'fixture installer\n');
    put(source, 'install.sh', 'fixture installer\n');
    put(source, 'llms-install.md', '**Deskpost ' + version + '.** releases/download/v' + version + '\n');
    put(source, 'README.md', 'Deskpost ' + version + '\n');
    put(source, 'docs/guide.md', 'A fixture guide.\n');
    // The commit's own allowlist (s230-r2 row 1): it excludes docs/README.md, which this tool's own allowlist would admit,
    // and tools/README.md is committed but hidden by skip-worktree below.
    put(source, 'tools/public-tree.json', JSON.stringify({
      directories: ['docs', 'tools', '.claude-plugin', '.codex-plugin', 'kernel', '.githooks'],
      files: ['README.md', 'install.ps1', 'install.sh', 'llms-install.md', 'library'], deny: ['^docs/README\\.md$'],
    }) + '\n');
    put(source, 'docs/README.md', 'An excluded fixture readme.\n');
    put(source, 'tools/README.md', 'A hidden fixture readme.\n');
    // Row 7: three executables, committed 100755; the previous public main holds the same bytes as 100644.
    put(source, '.githooks/pre-commit', '#!/bin/sh\nexit 0\n');
    put(source, 'library', '#!/bin/sh\nexit 0\n');
    // An attribute outside the public tree checks README.md out with CRLF; its blob stays LF, and the stage must follow the blob.
    put(source, '.gitattributes', 'README.md text eol=crlf\n');
    git(source, 'add', '.');
    git(source, 'update-index', '--chmod=+x', ...executables);
    git(source, 'commit', '-qm', 'fixture release');
    const reviewed = git(source, 'rev-parse', 'HEAD');
    put(source, 'docs/guide.md', 'A later fixture guide.\n');
    git(source, 'commit', '-qam', 'later commit');
    const later = git(source, 'rev-parse', 'HEAD');
    git(source, 'update-index', '--skip-worktree', 'tools/README.md');
    fs.rmSync(path.join(source, 'tools/README.md'));
    fs.rmSync(path.join(source, 'README.md'));
    git(source, 'checkout', '--', 'README.md');
    check(fs.readFileSync(path.join(source, 'README.md'), 'utf8').includes('\r\n'), '1977: the fixture README.md is checked out with CRLF');
    // Row 1: a symbolic link committed into the public tree is refused from the commit as from the walk.
    const { publicTreeEntries } = await import('../../../tools/build-release.ts') as { publicTreeEntries?: (root: string, commit: string) => { path: string }[] };
    const linked = path.join(root, 'linked');
    fs.mkdirSync(linked);
    git(linked, 'init', '-q', '-b', 'main');
    put(linked, 'tools/public-tree.json', '{"directories": ["tools"], "files": [], "deny": []}\n');
    git(linked, 'add', '.');
    const target = git(linked, 'hash-object', '-w', 'tools/public-tree.json');
    git(linked, 'update-index', '--add', '--cacheinfo', '120000,' + target + ',tools/link');
    git(linked, 'commit', '-qm', 'a link');
    let threw = '', direct: string[] = [];
    try { direct = publicTreeEntries!(source, reviewed).map(entry => entry.path).sort(); publicTreeEntries!(linked, git(linked, 'rev-parse', 'HEAD')); }
    catch (error) { threw = String(error); }
    check(/symbolic link: tools\/link/.test(threw), '1977: a committed symbolic link is refused: ' + threw);
    same(direct, publicFiles, '1977: the reviewed public tree, directly');
    const built = path.join(root, 'built'), wrongBuilt = path.join(root, 'built-later');
    makeRelease(built, reviewed);
    makeRelease(wrongBuilt, later);
    const before = [snapshot(previous), snapshot(built), snapshot(wrongBuilt)];

    // A clean checkout at the wrong commit is refused before anything is written.
    let work = newWork();
    let got = run(work, reviewed, built);
    check(got.status === 1 && /HEAD is [0-9a-f]{40}, not the reviewed commit/.test(got.stderr) && !/READY/.test(got.stdout),
      '1977: a checkout at the wrong commit is refused: ' + got.status + ' ' + got.stderr);
    same(wrote(work), [], '1977: the wrong-commit refusal wrote nothing');
    git(source, 'checkout', '-q', '--detach', reviewed);

    // A dirty checkout (an untracked file) is refused before anything is written.
    put(source, 'notes.txt', 'unreviewed\n');
    work = newWork();
    got = run(work, reviewed, built);
    check(got.status === 1 && /checkout has 1 uncommitted or untracked file/.test(got.stderr) && !/READY/.test(got.stdout),
      '1977: a dirty checkout is refused: ' + got.status + ' ' + got.stderr);
    same(wrote(work), [], '1977: the dirty refusal wrote nothing');
    fs.rmSync(path.join(source, 'notes.txt'));

    // An output inside an input is refused before it is made.
    got = run(path.join(source, 'work'), reviewed, built);
    check(got.status === 1 && /overlaps the checkout/.test(got.stderr), '1977: an output inside the checkout is refused: ' + got.stderr);
    check(!fs.existsSync(path.join(source, 'work')), '1977: the overlapping work folder was not made');

    // A built release whose archives name another commit is refused after staging.
    work = newWork();
    got = run(work, reviewed, wrongBuilt);
    check(got.status === 1 && got.stderr.includes('names ' + later + ', not ' + reviewed) && !/READY/.test(got.stdout),
      '1977: an archive naming the wrong commit is refused: ' + got.status + ' ' + got.stderr);

    // Row 2: archives with valid sums, twins and loose files are refused unless they hold exactly the release's members.
    for (const [label, shape] of [
      ['a two-entry archive', { only: ['release.json', '.gitattributes'] }],
      ['an archive without its executable', { omit: 'executable' }],
      ['an archive without its inventory', { omit: '.inventory.json' }],
      ['an archive without README.md', { omit: 'README.md' }],
      ['an archive with an extra .gitattributes', { extra: '.gitattributes' }],
    ] as const) {
      const shaped = path.join(root, 'built-' + label.replace(/\W+/g, '-'));
      makeRelease(shaped, reviewed, shape);
      work = newWork();
      got = run(work, reviewed, shaped);
      check(got.status === 1 && /archive members differ from the reviewed release/.test(got.stderr) &&
        !/archive bytes: clean/.test(got.stdout) && !/READY/.test(got.stdout),
        '1977: ' + label + ' is refused before the byte audit: ' + got.status + ' ' + got.stderr);
    }

    // s230-r4 row 1: an archive holding ZIP data the release writer never writes refuses by a fixed label, whatever that data
    // holds. The win-x64 archive and its twin are rewritten from the writer's entries with one change each; the sums follow.
    {
      const zlib = await import('node:zlib');
      const { readZipEntries } = await import('../../src/releaseaudit.ts');
      // s230-r5 row 2: `attrs` overrides one member's fixed fields, named by its path below the top folder.
      type ZipAttrs = { member: string; mode?: number; internal?: number; madeBy?: number; needed?: number };
      type ZipShape = { dir?: string; comment?: string; extra?: string; entryComment?: string; localName?: string; trailing?: string; span?: string;
        attrs?: ZipAttrs };
      const rezip = (file: string, shape: ZipShape) => {
        const entries = readZipEntries(file).map(entry => ({ name: entry.path, bytes: entry.bytes }));
        if (shape.dir) entries.push({ name: entries[0]!.name.split('/')[0] + '/' + shape.dir + '/', bytes: Buffer.alloc(0) });
        const locals: Buffer[] = [], central: Buffer[] = [];
        let offset = 0;
        entries.forEach((entry, index) => {
          const first = index === 0, name = Buffer.from(entry.name);
          const localName = first && shape.localName ? Buffer.from(entry.name.split('/')[0] + '/' + shape.localName) : name;
          const data = Buffer.concat([zlib.deflateRawSync(entry.bytes), Buffer.from(first && shape.span ? shape.span : '')]);
          const extra = first && shape.extra ? Buffer.concat([Buffer.from([0xfe, 0xca]), Buffer.from([shape.extra.length, 0]), Buffer.from(shape.extra)]) : Buffer.alloc(0);
          const comment = Buffer.from(first && shape.entryComment ? shape.entryComment : '');
          // The writer's fixed fields: the rewritten win-x64 archive's executable is 0o100755, every other member 0o100644.
          const below = entry.name.slice(entry.name.indexOf('/') + 1);
          const own = shape.attrs?.member === below ? shape.attrs : undefined;
          const head = Buffer.alloc(30);
          head.writeUInt32LE(0x04034b50);
          head.writeUInt16LE(own?.needed ?? 20, 4);
          head.writeUInt16LE(0x0800, 6);
          head.writeUInt16LE(8, 8);
          head.writeUInt32LE(zlib.crc32(entry.bytes), 14);
          head.writeUInt32LE(data.length, 18);
          head.writeUInt32LE(entry.bytes.length, 22);
          head.writeUInt16LE(localName.length, 26);
          const record = Buffer.alloc(46);
          record.writeUInt32LE(0x02014b50);
          record.writeUInt16LE(own?.madeBy ?? 0x0314, 4);
          head.copy(record, 6, 4, 30);
          record.writeUInt16LE(name.length, 28);
          record.writeUInt16LE(extra.length, 30);
          record.writeUInt16LE(comment.length, 32);
          record.writeUInt16LE(own?.internal ?? 0, 36);
          record.writeUInt32LE(((own?.mode ?? (below === 'bin/library.exe' ? 0o100755 : 0o100644)) << 16) >>> 0, 38);
          record.writeUInt32LE(offset, 42);
          locals.push(head, localName, data);
          offset += head.length + localName.length + data.length;
          central.push(record, name, extra, comment);
        });
        const directory = Buffer.concat(central), archiveComment = Buffer.from(shape.comment ?? '');
        const end = Buffer.alloc(22);
        end.writeUInt32LE(0x06054b50);
        end.writeUInt16LE(entries.length, 8);
        end.writeUInt16LE(entries.length, 10);
        end.writeUInt32LE(directory.length, 12);
        end.writeUInt32LE(offset, 16);
        end.writeUInt16LE(archiveComment.length, 20);
        return Buffer.concat([...locals, directory, end, archiveComment, Buffer.from(shape.trailing ?? '')]);
      };
      const reshaped = (label: string, shape: ZipShape) => {
        const dir = path.join(root, 'built-zip-' + label.replace(/\W+/g, '-'));
        makeRelease(dir, reviewed);
        const versioned = 'deskpost-' + version + '-win-x64.zip', twin = 'deskpost-win-x64.zip';
        const bytes = rezip(path.join(dir, versioned), shape);
        for (const name of [versioned, twin]) fs.writeFileSync(path.join(dir, name), bytes);
        const sum = createHash('sha256').update(bytes).digest('hex');
        const sums = fs.readFileSync(path.join(dir, 'SHA256SUMS'), 'utf8').split('\n')
          .map(line => line.endsWith('  ' + versioned) || line.endsWith('  ' + twin) ? sum + line.slice(64) : line);
        fs.writeFileSync(path.join(dir, 'SHA256SUMS'), sums.join('\n'));
        return dir;
      };
      // The rewrite itself is faithful: with no change, the archive reaches the byte audit.
      work = newWork();
      got = run(work, reviewed, reshaped('a faithful rewrite', {}));
      check(/archive bytes: clean/.test(got.stdout), '1977: a faithful rewrite of the writer archive reaches the byte audit: ' + got.stdout + got.stderr);
      const top = 'deskpost-' + version + '-win-x64/';
      for (const [label, shape, marker] of [
        ['a directory entry', { dir: 'zip-dir-marker' }, 'zip-dir-marker'],
        ['an archive comment', { comment: 'zip-comment-marker' }, 'zip-comment-marker'],
        ['an extra field', { extra: 'zip-extra-marker' }, 'zip-extra-marker'],
        ['an entry comment', { entryComment: 'zip-entry-comment-marker' }, 'zip-entry-comment-marker'],
        ['a local name that differs', { localName: 'zip-local-marker.md' }, 'zip-local-marker'],
        ['bytes after the end record', { trailing: 'zip-trailing-marker' }, 'zip-trailing-marker'],
        ['bytes after a Deflate stream in its span', { span: 'zip-span-marker' }, 'zip-span-marker'],
        // s230-r5 row 2: the writer's fixed version, "made by" and attribute fields, the name and payload unchanged.
        ['a symbolic link mode on an ordinary member', { attrs: { member: 'README.md', mode: 0o120777 } }, top + 'README.md'],
        ['an executable mode on an ordinary member', { attrs: { member: 'README.md', mode: 0o100755 } }, top + 'README.md'],
        ['a regular mode on the executable', { attrs: { member: 'bin/library.exe', mode: 0o100644 } }, top + 'bin/library.exe'],
        ['nonzero internal attributes', { attrs: { member: 'README.md', internal: 1 } }, top + 'README.md'],
        ['"made by" 0x0014', { attrs: { member: 'README.md', madeBy: 0x0014 } }, top + 'README.md'],
        ['version needed 45', { attrs: { member: 'README.md', needed: 45 } }, top + 'README.md'],
      ] as const) {
        work = newWork();
        got = run(work, reviewed, reshaped(label, shape));
        check(got.status === 1 && got.stderr.includes('deskpost-' + version + '-win-x64.zip: holds ZIP data a release never writes') &&
          !(got.stdout + got.stderr).includes(marker) && !/archive bytes: clean/.test(got.stdout) && !/READY/.test(got.stdout),
          '1977: ' + label + ' refuses by the fixed label: ' + got.status + ' ' + got.stdout + got.stderr);
      }
    }

    // Row 4: a previous-release folder that is a junction is resolved itself, so work inside its target refuses before
    // writing, and work elsewhere goes on.
    for (const folder of ['rel', 'pub']) {
      const other = folder === 'rel' ? 'pub' : 'rel';
      const aliased = path.join(root, 'previous-' + folder + '-alias'), target = path.join(root, 'old-' + folder);
      fs.cpSync(path.join(previous, folder), target, { recursive: true });
      fs.cpSync(path.join(previous, other), path.join(aliased, other), { recursive: true });
      fs.symlinkSync(target, path.join(aliased, folder), 'junction');
      const trial = path.join(target, 'trial');
      put(trial, 'pub-commit.txt', 'Deskpost ' + version + '\n\nFixture release notes\n');
      put(trial, 'pub-tag.txt', 'Deskpost ' + version + '\n');
      const inputs = snapshot(target);
      got = run(trial, reviewed, built, library, aliased);
      check(got.status === 1 && got.stderr.includes("--work overlaps the previous release's " + folder + ' folder'),
        '1977: work inside a junctioned previous ' + folder + ' is refused: ' + got.status + ' ' + got.stderr);
      same(snapshot(target), inputs, '1977: the junctioned previous ' + folder + ' and the work notes are unchanged');
      work = newWork();
      got = run(work, reviewed, built, library, aliased);
      check(/archive bytes: clean/.test(got.stdout), '1977: disjoint work beside a junctioned previous ' + folder + ' advances: ' + got.stderr);
    }

    // Row 7: every required manifest version field, one by one; a present field never stands in for a missing one.
    const marketplace = git(source, 'show', reviewed + ':.claude-plugin/marketplace.json') + '\n';
    for (const [label, file, text] of [
      ['plugins[0].version', '.claude-plugin/marketplace.json', '{"metadata": {"version": "' + version + '"}, "plugins": [{"name": "deskpost"}]}\n'],
      ['metadata.version', '.claude-plugin/marketplace.json', '{"metadata": {}, "plugins": [{"version": "' + version + '"}]}\n'],
      ['packages[""].version', 'kernel/package-lock.json', '{"version": "' + version + '", "packages": {"": {}}}\n'],
    ] as const) {
      const before = git(source, 'show', reviewed + ':' + file) + '\n';
      put(source, file, text);
      git(source, 'commit', '-qam', 'a missing version field');
      work = newWork();
      got = run(work, git(source, 'rev-parse', 'HEAD'), built);
      check(got.status === 1 && got.stderr.includes('manifest fields without a version: ' + file + ' ' + label) && wrote(work).length === 0,
        '1977: a missing ' + label + ' is refused before writing: ' + got.status + ' ' + got.stderr);
      git(source, 'checkout', '-q', '--detach', reviewed);
      equal(fs.readFileSync(path.join(source, file), 'utf8'), file.endsWith('marketplace.json') ? marketplace : before, '1977: the fixture manifest is restored');
    }

    const { formatProofReceipt } = await import('../../../tools/test-built-release.ts');

    // Row 7: the guide's Build and judge step is the proved command, and the rerun table names the same tool.
    const guide = fs.readFileSync(path.join(PROGRAM_ROOT, 'docs/releasing.md'), 'utf8');
    check(guide.includes('`node tools/build-release.ts --source-root <clone> --destination <scratch>/rel --target win-x64,linux-x64,linux-arm64 --json`'),
      '1977: the guide builds with tools/build-release.ts');
    const rerun = guide.split(/\r?\n/).find(line => line.startsWith('| Build and judge, and the release fixtures |')) ?? '';
    check(rerun.includes('`tools/build-release.ts`') && !rerun.includes('Build-KernelRelease.ps1'), '1977: the rerun table names tools/build-release.ts: ' + rerun);
    const buildStep = guide.slice(guide.indexOf('**Build and judge, before `release-prepare.ts`**'), guide.indexOf('3. The compiled self-test'));
    check(buildStep.includes('node tools/test-built-release.ts --release <scratch>/rel --previous-release <pf>/v<prev>/rel --work <scratch>/fx-win') &&
      buildStep.includes('deskpost-clean'), '1977: the guide gives the Windows proof command and the Linux route');

    // Row 5: a private value seeded into each early or untrusted input reaches no output and no saved log; the refusal
    // names the step and the field or row instead.
    // Outside the tool's working copies of its inputs (pub/, src/, snap/, x/, fx/), which hold the inputs themselves
    // (s230-r3 row 6 added snap/).
    const shows = (got: { stdout: string; stderr: string }, work: string, marker: string) => {
      if ((got.stdout + got.stderr).includes(marker)) return true;
      const files = fs.existsSync(work) ? fs.readdirSync(work, { recursive: true, withFileTypes: true }).filter(entry => entry.isFile()) : [];
      return files.filter(entry => !/^(pub|src|snap|x|fx|audit-\w+|proof-\w+)$/.test(path.relative(work, path.join(entry.parentPath, entry.name)).split(path.sep)[0]!))
        .some(entry => fs.readFileSync(path.join(entry.parentPath, entry.name), 'latin1').includes(marker));
    };
    const privateCheckout = path.join(root, 'private-path-marker');
    fs.mkdirSync(privateCheckout);
    work = newWork();
    got = run(work, reviewed, built, library, previous, privateCheckout);
    check(got.status === 1 && /--checkout is not a Git checkout/.test(got.stderr) && !shows(got, work, 'private-path-marker'),
      '1977: an early checkout path is not printed: ' + got.stderr);
    const malformed = path.join(root, 'built-malformed');
    makeRelease(malformed, reviewed);
    fs.appendFileSync(path.join(malformed, 'SHA256SUMS'), 'zz private-sum-marker\n');
    work = newWork();
    got = run(work, reviewed, malformed);
    check(got.status === 1 && /SHA256SUMS line 7 is malformed or repeated/.test(got.stderr) && !shows(got, work, 'private-sum-marker'),
      '1977: a malformed checksum line is named by its row: ' + got.stderr);
    const retupled = path.join(root, 'built-retupled');
    makeRelease(retupled, reviewed, { tuple: { plugin_version: 'private-version-marker', platform: 'private-platform-marker' } });
    work = newWork();
    got = run(work, reviewed, retupled);
    check(got.status === 1 && /release\.json plugin_version or platform is not 9\.9\.9 for win-x64/.test(got.stderr) &&
      !shows(got, work, 'private-version-marker') && !shows(got, work, 'private-platform-marker'),
      '1977: an unexpected release.json version and platform are named by field: ' + got.stderr);
    const tokened = path.join(root, 'previous-tokened');
    fs.cpSync(previous, tokened, { recursive: true });
    git(path.join(tokened, 'pub'), 'remote', 'add', 'origin', path.join(root, 'missing-remote') + '?access_token=private-token-marker');
    work = newWork();
    got = spawnSync(process.execPath, [path.join(PROGRAM_ROOT, 'tools/release-prepare.ts'), '--version', version, '--previous', tokened,
      '--checkout', source, '--commit', reviewed, '--work', work, '--library', library], { cwd: root, env, encoding: 'utf8', timeout: 300_000 });
    check(got.status === 1 && /git clone failed \(exit \d+\)/.test(got.stderr) && !shows(got, work, 'private-token-marker'),
      '1977: a failed clone echoing an access_token query is not printed: ' + got.status + ' ' + got.stderr);

    // Row 3: each scanner's marker alone, in either note, refuses before anything is staged, and is not printed.
    for (const note of ['pub-commit.txt', 'pub-tag.txt']) {
      for (const [scan, marker] of [['identity', 'fixture-private-term'], ['deployment', 'fixture-collection-id'],
        ['structural', 'https://private-fixture-host.test' + '/mcp'], ['gitleaks', 'FIXTURE-GITLEAKS-' + 'MARKER']] as const) {
        work = newWork();
        fs.appendFileSync(path.join(work, note), 'Planted: ' + marker + '\n');
        got = run(work, reviewed, built);
        check(got.status === 1 && got.stderr.includes(scan === 'gitleaks' ? 'gitleaks over the release notes' : note + ': ') &&
          !fs.existsSync(path.join(work, 'pub')) && !(got.stdout + got.stderr).includes(marker) && !/READY/.test(got.stdout),
          '1977: a ' + scan + ' marker in ' + note + ' refuses before staging: ' + got.status + ' ' + got.stderr);
      }
    }

    // Row 3: the Library's settings, not the clone's, name the deployment values; empty or unresolved ones refuse.
    for (const [label, settings, reason] of [
      ['empty Library settings', emptyLibrary, /give no deployment values/],
      ['no Library settings for the checkout', null, /give no deployment values/],
      ['a Library that does not exist', path.join(root, 'no-library'), /--library does not exist/],
    ] as const) {
      work = newWork();
      got = run(work, reviewed, built, settings);
      check(got.status === 1 && reason.test(got.stderr) && !fs.existsSync(path.join(work, 'pub')),
        '1977: ' + label + ' refuses before staging: ' + got.status + ' ' + got.stderr);
    }
    put(source, 'docs/collection.md', 'Collection fixture-collection-id\n');
    git(source, 'add', '.');
    git(source, 'commit', '-qm', 'a configured value');
    work = newWork();
    got = run(work, git(source, 'rev-parse', 'HEAD'), built);
    check(got.status === 1 && /deployment scan: 1 staged file\(s\) hold deployment values or private endpoints, first staged file \d+ of \d+$/m.test(got.stderr) &&
      !got.stderr.includes('fixture-collection-id'), '1977: a configured-only collection identifier in a staged blob is caught: ' + got.stderr);
    git(source, 'checkout', '-q', '--detach', reviewed);

    // s230-r3 row 1: every staged pathname is scanned as well as its bytes, with the loaded values and the identity terms.
    for (const [label, file, reason] of [
      ['a configured-only value', 'docs/fixture-collection-id.md', /deployment scan: 1 staged file\(s\) hold/],
      ['an identity term', 'docs/fixture-private-term.md', /identity scan: 1 staged file\(s\) hold/],
    ] as const) {
      put(source, file, 'A clean fixture page.\n');
      git(source, 'add', '.');
      git(source, 'commit', '-qm', 'a private path');
      work = newWork();
      got = run(work, git(source, 'rev-parse', 'HEAD'), built);
      check(got.status === 1 && reason.test(got.stderr) && !/READY/.test(got.stdout),
        '1977: a staged path holding ' + label + ' refuses: ' + got.status + ' ' + got.stderr);
      git(source, 'checkout', '-q', '--detach', reviewed);
    }
    // s230-r3 row 1: the public author is scanned with the --library values, never the running folder's Library or the
    // clone's own settings (the clone names clone-collection-id).
    const authored = path.join(root, 'previous-authored');
    fs.cpSync(previous, authored, { recursive: true });
    put(path.join(authored, 'pub'), 'README.md', 'Deskpost 9.9.8, authored\n');
    {
      const authorEnv = { ...env, GIT_AUTHOR_NAME: 'Fixture fixture-collection-id', GIT_COMMITTER_NAME: 'Fixture fixture-collection-id' };
      for (const args of [['add', '.'], ['commit', '-qm', 'Deskpost 9.9.8, authored']]) {
        equal(spawnSync('git', args, { cwd: path.join(authored, 'pub'), env: authorEnv, encoding: 'utf8' }).status, 0, '1977: fixture git ' + args[0]);
      }
    }
    work = newWork();
    got = run(work, reviewed, built, library, authored);
    check(got.status === 1 && /public commit identity/.test(got.stderr) && !got.stderr.includes('fixture-collection-id') && !/READY/.test(got.stdout),
      '1977: a public author holding a configured-only value refuses with --library set: ' + got.status + ' ' + got.stderr);

    // s230-r3 row 2: the public commit is made without commit-time machinery. A template's commit-msg hook in the clone
    // appends a line; the published message is still exactly pub-commit.txt's bytes, and the commit reads back whole.
    const template = path.join(root, 'template');
    put(template, 'hooks/commit-msg', "#!/bin/sh\nprintf 'Appended-by-a-hook\\n' >> \"$1\"\n");
    fs.chmodSync(path.join(template, 'hooks/commit-msg'), 0o755);
    work = newWork();
    got = run(work, reviewed, built, library, previous, source, { GIT_TEMPLATE_DIR: template });
    {
      const pub = path.join(work, 'pub');
      const raw = fs.existsSync(pub) ? spawnSync('git', ['cat-file', 'commit', 'HEAD'], { cwd: pub, env }).stdout as Buffer : Buffer.alloc(0);
      const headers = raw.subarray(0, raw.indexOf('\n\n')).toString('utf8').split('\n');
      check(fs.existsSync(path.join(pub, '.git/hooks/commit-msg')), '1977: the clone holds the template commit-msg hook');
      check(raw.subarray(raw.indexOf('\n\n') + 2).equals(fs.readFileSync(path.join(work, 'pub-commit.txt'))),
        '1977: a commit-msg hook leaves the public message exactly pub-commit.txt: ' + JSON.stringify(raw.toString('utf8')));
      check(/archive bytes: clean/.test(got.stdout), '1977: the hooked clone still reaches the byte audit: ' + got.stderr);
      // s230-r4 row 2: the committed tree is the reviewed public tree, written out from the source rather than from the clone.
      same(fs.existsSync(pub) ? git(pub, 'ls-tree', '-r', '--full-tree', 'HEAD').split('\n') : [],
        git(source, 'ls-tree', '-r', '--full-tree', reviewed, '--', ...publicFiles).split('\n'), '1977: the public commit holds the reviewed tree');
      same(headers.filter(line => line.startsWith('parent ')), ['parent ' + git(path.join(previous, 'pub'), 'rev-parse', 'HEAD')],
        '1977: the public commit has prior main as its one parent');
      check(headers.some(line => line.startsWith('author Fixture Author <author@example.invalid> ')) &&
        headers.some(line => line.startsWith('committer Fixture Author <author@example.invalid> ')), '1977: the public author and committer: ' + headers.join(' | '));
      equal(git(pub, 'rev-parse', 'refs/heads/main'), git(pub, 'rev-parse', 'HEAD'), '1977: main names the public commit');
    }
    // s230-r3 row 2: the read-back itself refuses a commit whose message, author, parent or tree is not what was scanned.
    const { verifyPublicCommit } = await import('../../../tools/release-prepare.ts') as { verifyPublicCommit?: (pub: string, commit: string,
      want: { tree: string; parent: string; name: string; email: string; message: Buffer }) => void };
    {
      const repo = path.join(root, 'readback');
      fs.mkdirSync(repo);
      git(repo, 'init', '-q', '-b', 'main');
      put(repo, 'README.md', 'first\n');
      git(repo, 'add', '.');
      git(repo, 'commit', '-qm', 'first');
      const parent = git(repo, 'rev-parse', 'HEAD');
      put(repo, 'README.md', 'second\n');
      git(repo, 'add', '.');
      git(repo, 'commit', '-q', '--cleanup=verbatim', '-m', 'The scanned note.\nAppended-by-a-hook\n');
      const made = git(repo, 'rev-parse', 'HEAD'), tree = git(repo, 'rev-parse', 'HEAD^{tree}');
      const want = { tree, parent, name: 'Fixture Author', email: 'author@example.invalid', message: Buffer.from('The scanned note.\nAppended-by-a-hook\n') };
      const verdict = (change: Partial<typeof want>) => {
        try { verifyPublicCommit!(repo, made, { ...want, ...change }); return 'kept'; } catch (error) { return String(error); }
      };
      equal(verdict({}), 'kept', '1977: the read-back keeps a commit that matches');
      for (const [label, change, field] of [
        ['a changed message', { message: Buffer.from('The scanned note.\n') }, 'message'],
        ['another author', { name: 'Another Author' }, 'author'],
        ['another parent', { parent: made }, 'parent'],
        ['another tree', { tree: git(repo, 'rev-parse', parent + '^{tree}') }, 'tree'],
      ] as const) {
        const said = verdict(change);
        check(said.includes('read back differently') && said.includes(field), '1977: the read-back refuses ' + label + ': ' + said);
      }
    }

    // s230-r3 row 4: a marker seeded into each unscanned name reaches no line and no file the tool writes under --work,
    // outside its working copies of the inputs; each refusal still names its step.
    const writtenOutside = (work: string) => fs.existsSync(work) ? fs.readdirSync(work, { recursive: true, withFileTypes: true })
      .filter(entry => entry.isFile())
      .map(entry => path.relative(work, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
      .filter(file => !/^(pub|src|snap|x|fx|audit-\w+|proof-\w+)\//.test(file)) : [];
    const leaked = (got: { stdout: string; stderr: string }, work: string, marker: string) =>
      (got.stdout + got.stderr).includes(marker) || writtenOutside(work).some(file => fs.readFileSync(path.join(work, file), 'latin1').includes(marker));
    // The prior public subject.
    const subjected = path.join(root, 'previous-subject');
    fs.cpSync(previous, subjected, { recursive: true });
    put(path.join(subjected, 'pub'), 'README.md', 'Deskpost 9.9.8, subject\n');
    git(path.join(subjected, 'pub'), 'commit', '-qam', 'Deskpost 9.9.8 prior-subject-marker');
    work = newWork();
    got = run(work, reviewed, built, library, subjected);
    check(/archive bytes: clean/.test(got.stdout) && /public main: [0-9a-f]{12} /.test(got.stdout) && !leaked(got, work, 'prior-subject-marker'),
      '1977: the prior public subject is not printed: ' + got.stdout + got.stderr);
    // Stand in for WSL while using the same binary stdin receiver as the real launch.
    const wslParent = "/tmp/deskpost-proof.reader's files";
    const wslDisk = path.join(root, 'wsl-disk'), wslObserved = path.join(root, 'wsl-observed.json');
    const wslLauncher = path.join(root, 'wsl-launcher.mjs');
    fs.writeFileSync(wslLauncher, [
      "import assert from 'node:assert/strict';",
      "import fs from 'node:fs';",
      "import path from 'node:path';",
      "import { createHash } from 'node:crypto';",
      "import { spawnSync } from 'node:child_process';",
      'const parent = ' + JSON.stringify(wslParent) + ', disk = ' + JSON.stringify(wslDisk) + ';',
      'const argv = process.argv.slice(2);',
      'const [d, distro, cd, cwd, exec, command, ...args] = argv;',
      "assert.deepEqual([d, distro, cd, exec], ['-d', 'fixture-distro', '--cd', '--exec']);",
      "const mode = process.env.SEAM_WSL_CASE;",
      "if (command === 'true') {",
      "  assert.ok(cwd === '/' || cwd === parent);",
      "  process.exit((cwd === '/' && mode === 'missing-distro') || (cwd === parent && mode === 'bad-path') ? 1 : 0);",
      "}",
      "if (command === 'mktemp') { assert.equal(cwd, '/'); fs.mkdirSync(disk); console.log(parent); process.exit(0); }",
      "if (command === 'rm') {",
      "  assert.equal(cwd, '/'); assert.deepEqual(args, ['-rf', '--', parent]);",
      "  fs.rmSync(disk, { recursive: true }); process.exit(0);",
      "}",
      "assert.equal(cwd, parent); assert.equal(command, 'node');",
      "if (args[0] === '--version' && mode === 'missing-node') process.exit(127);",
      "let input;",
      "if (args[0] === '-e') {",
      "  input = fs.readFileSync(0);",
      "  if (mode === 'corrupt-transfer') input[input.length - 1] ^= 1;",
      "} else if (args[0] !== '--version') {",
      "  const files = fs.readdirSync(disk, { recursive: true, withFileTypes: true }).filter(entry => entry.isFile()).map(entry => {",
      "    const file = path.join(entry.parentPath, entry.name);",
      "    return path.relative(disk, file).split(path.sep).join('/') + ' ' + createHash('sha256').update(fs.readFileSync(file)).digest('hex');",
      "  }).sort();",
      "  fs.writeFileSync(" + JSON.stringify(wslObserved) + ", JSON.stringify({ argv, files }));",
      "  assert.equal(args[0], parent + '/tools/test-built-release.ts');",
      "  args[0] = path.join(disk, 'tools/test-built-release.ts');",
      "}",
      "const child = spawnSync(process.execPath, args, { cwd: disk, input, stdio: ['pipe', 'inherit', 'inherit'] });",
      "process.exitCode = child.status ?? 1;",
    ].join('\n'));
    // A staged path that differs, through a test seam that restages one path with another blob.
    const seamRunner = path.join(root, 'seam-runner.mjs');
    fs.writeFileSync(seamRunner, [
      "import { execFileSync, spawnSync } from 'node:child_process';",
      'import { main } from ' + JSON.stringify(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/release-prepare.ts')).href) + ';',
      'const [mode, ...args] = process.argv.slice(2);',
      'const seams = {};',
      "if (process.env.SEAM_WSL_CASE) {",
      "  seams.wslDistro = 'fixture-distro';",
      "  seams.windowsLaunch = (argv, options) => {",
      "    if (process.env.SEAM_WSL_CASE === 'partial') return;",
      "    if (process.env.SEAM_SWAP_PREVIOUS) {",
      "      const sums = join(args[args.indexOf('--previous') + 1], 'rel', 'SHA256SUMS');",
      "      const held = readFileSync(sums, 'utf8');",
      "      writeFileSync(sums, held.replace('deskpost-9.9.8-', 'deskpost-9.9.7-'));",
      "      const copy = join(argv[argv.indexOf('--previous-release') + 1], 'SHA256SUMS');",
      "      if (readFileSync(copy, 'utf8') !== held) throw Error('Windows did not get the held previous checksum roster');",
      "    }",
      "    return spawnSync(process.execPath, argv, { ...options, env: { ...options.env, SEAM_WINDOWS: '1' } });",
      "  };",
      "  seams.wslLaunch = (argv, options) => spawnSync(process.execPath, [" + JSON.stringify(wslLauncher) + ", ...argv], options);",
      "}",
      "if (mode === 'differ') seams.afterStage = pub => {",
      "  const blob = execFileSync('git', ['hash-object', '-w', '--stdin'], { cwd: pub, input: 'another blob\\n', encoding: 'utf8' }).trim();",
      "  execFileSync('git', ['update-index', '--cacheinfo', '100644,' + blob + ',docs/differ-path-marker.md'], { cwd: pub });",
      '};',
      // s230-r3 row 6: a release file swapped after the audit and restored after the scans, or changed while it is copied.
      "import { appendFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';",
      "import { join } from 'node:path';",
      'let saved, swappedFile;',
      "if (mode === 'swap') {",
      "  seams.afterAudit = rel => { saved = readFileSync(join(rel, 'install.sh'));",
      "    writeFileSync(join(rel, 'install.sh'), 'Planted: fixture-collection-id FIXTURE-GITLEAKS-' + 'MARKER\\n');", // gitleaks:allow (a value this test plants)
      "    writeFileSync(join(rel, '..', 'swap-ran.txt'), readFileSync(join(rel, 'install.sh'))); };",
      "  seams.afterScans = rel => {",
      "    swappedFile = join(rel, 'install.sh');",
      "    writeFileSync(swappedFile, process.env.SEAM_WSL_CASE ? 'changed after scans\\n' : saved);",
      "  };",
      '}',
      "if (mode === 'copy') seams.duringCopy = (name, rel) => { if (name === 'install.sh') appendFileSync(join(rel, name), '# changed\\n'); };",
      // s230-r4 row 2: one index entry added or changed after the staged scans, before the tree is written.
      // s230-r4 row 3: clean archives put in snap/ after the checksum checks, the kept ones restored after the audit or the scans.
      "if (mode === 'snap-scan' || mode === 'snap-audit') {",
      "  const kept = new Map();",
      "  seams.afterChecksums = snap => { writeFileSync(join(snap, '..', '..', mode + '-ran.txt'), 'ran');",
      "    for (const name of readdirSync(snap)) if (name.endsWith('.zip')) { kept.set(name, readFileSync(join(snap, name)));",
      "      writeFileSync(join(snap, name), readFileSync(join(process.env.SEAM_CLEAN, name))); } };",
      "  const restore = (source, snap) => { for (const [name, bytes] of kept) writeFileSync(join(snap, name), bytes); };",
      "  if (mode === 'snap-scan') seams.afterScans = restore; else seams.afterAudit = restore;",
      "}",
      "if (mode === 'index-add' || mode === 'index-change') seams.beforeWriteTree = pub => {",
      "  const blob = execFileSync('git', ['hash-object', '-w', '--stdin'], { cwd: pub, input: 'an unscanned blob\\n', encoding: 'utf8' }).trim();",
      "  execFileSync('git', ['update-index', '--add', '--cacheinfo', '100644,' + blob + ',' + (mode === 'index-add' ? 'docs/unscanned.md' : 'docs/guide.md')], { cwd: pub });",
      "};",
      'try { process.exitCode = main(args, seams); }',
      'finally { if (swappedFile) writeFileSync(swappedFile, saved); }',
    ].join('\n'));
    const seamRun = (mode: string, work: string, commit: string, built: string, extraEnv: NodeJS.ProcessEnv = {}) => spawnSync(process.execPath, [seamRunner, mode,
      '--dry-run', '--version', version, '--previous', previous, '--checkout', source, '--commit', commit, '--work', work,
      '--built-release', built, '--library', library], { cwd: root, env: { ...env, ...extraEnv }, encoding: 'utf8', timeout: 300_000 });
    put(source, 'docs/differ-path-marker.md', 'A clean fixture page.\n');
    git(source, 'add', '.');
    git(source, 'commit', '-qm', 'a path that will differ');
    work = newWork();
    got = seamRun('differ', work, git(source, 'rev-parse', 'HEAD'), built);
    check(got.status === 1 && /1 staged blob\(s\) differ from [0-9a-f]{40}, first: staged file \d+ of \d+$/m.test(got.stderr) &&
      !leaked(got, work, 'differ-path-marker'), '1977: a differing staged path is named by its place: ' + got.status + ' ' + got.stderr);
    git(source, 'checkout', '-q', '--detach', reviewed);
    // A staged path whose bytes hold a hit.
    put(source, 'docs/hit-path-marker.md', 'Planted: fixture-private-term\n');
    git(source, 'add', '.');
    git(source, 'commit', '-qm', 'a path holding a hit');
    work = newWork();
    got = run(work, git(source, 'rev-parse', 'HEAD'), built);
    check(got.status === 1 && /identity scan: 1 staged file\(s\) hold identity terms, first staged file \d+ of \d+$/m.test(got.stderr) &&
      !leaked(got, work, 'hit-path-marker'), '1977: a staged path holding a hit is named by its place: ' + got.status + ' ' + got.stderr);
    git(source, 'checkout', '-q', '--detach', reviewed);
    // The runner's import closure as release preparation derives it from the files, here from this checkout's runner.
    const proofSources = (await import(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/release-prepare.ts')).href) as
      { runnerSources: (checkout: string) => string[] }).runnerSources(PROGRAM_ROOT);
    check(proofSources[0] === 'tools/test-built-release.ts' && proofSources.includes('kernel/src/releaseaudit.ts'),
      '1977: the runner import closure starts at the runner and reaches its kernel imports: ' + proofSources.join(', '));
    for (const file of proofSources.slice(1)) {
      put(source, file, fs.readFileSync(path.join(PROGRAM_ROOT, file), 'utf8').replace(/\r\n/g, '\n').trim() + '\n');
    }
    // The fixture runner's output: scanned before it is saved, and never saved when it holds a private value.
    // Split in the source: the committed runner is staged under --work, so only its output may join the marker.
    put(source, 'tools/test-built-release.ts', "console.log('runner-output-' + 'marker ' + 'fixture-private-' + 'term');\nconsole.log('1 PROOFS PASSED');\n");
    git(source, 'add', '.');
    git(source, 'commit', '-qm', 'a fixture runner');
    const runnerCommit = git(source, 'rev-parse', 'HEAD'), runnerBuilt = path.join(root, 'built-runner');
    makeRelease(runnerBuilt, runnerCommit, { extra: proofSources });
    work = newWork();
    got = seamRun('wsl', work, runnerCommit, runnerBuilt, { SEAM_WSL_CASE: 'pass' });
    check(got.status === 1 && /proof built-release: failed \(the fixture runner's output held private values, so no log was saved\)/.test(got.stdout) &&
      !fs.existsSync(path.join(work, 'built-release-linux.log')) && !fs.existsSync(path.join(work, 'built-release-windows.log')) &&
      !leaked(got, work, 'runner-output-marker') && !leaked(got, work, 'fixture-private-term'),
      "1977: the fixture runner's private output is neither printed nor saved: " + got.status + ' ' + got.stdout + got.stderr);

    // Swap the source during the scans and again just before WSL dispatch. The receiver must get the held bytes.
    const linuxReceipt = formatProofReceipt('Linux', '9.9.8', version);
    const windowsReceipt = formatProofReceipt('Windows', '9.9.8', version);
    put(source, 'tools/test-built-release.ts', [
      "import assert from 'node:assert/strict';",
      "import { readZipEntries } from '../kernel/src/releaseaudit.ts';",
      "assert.equal(typeof readZipEntries, 'function');",
      "console.log('release folder ' + process.argv[process.argv.indexOf('--release') + 1]);",
      "console.log(process.env.SEAM_WINDOWS ? " + JSON.stringify(windowsReceipt) + " : " + JSON.stringify(linuxReceipt) + ");",
    ].join('\n') + '\n');
    git(source, 'add', '.');
    git(source, 'commit', '-qm', 'a fixture runner that names its release');
    const namingCommit = git(source, 'rev-parse', 'HEAD'), namingBuilt = path.join(root, 'built-naming');
    makeRelease(namingBuilt, namingCommit, { extra: proofSources });
    const namingBefore = snapshot(namingBuilt);
    const runnerFile = 'tools/test-built-release.ts';
    const runnerPath = path.join(source, runnerFile);
    const committedRunner = fs.readFileSync(runnerPath);
    const sourceHashes = proofSources.map(file =>
      file + ' ' + createHash('sha256').update(fs.readFileSync(path.join(source, file))).digest('hex'));
    const previousRel = path.join(previous, 'rel'), previousBefore = snapshot(previousRel);
    const previousSums = path.join(previousRel, 'SHA256SUMS'), savedSums = fs.readFileSync(previousSums);
    work = newWork();
    git(source, 'update-index', '--skip-worktree', runnerFile);
    try {
      fs.writeFileSync(runnerPath, "console.log(process.env.SEAM_WINDOWS ? " +
        JSON.stringify(windowsReceipt) + " : " + JSON.stringify(linuxReceipt) + ");\n");
      equal(git(source, 'status', '--porcelain', '--untracked-files=all'), '', '1977: the passing checkout runner edit is hidden');
      got = seamRun('swap', work, namingCommit, namingBuilt, { SEAM_WSL_CASE: 'pass', SEAM_SWAP_PREVIOUS: '1' });
      check(fs.readFileSync(previousSums, 'utf8').includes('deskpost-9.9.7-win-x64.zip'),
        '1977: Windows changed the previous release on disk before the Linux transfer and version check');
    } finally {
      fs.writeFileSync(runnerPath, committedRunner);
      git(source, 'update-index', '--no-skip-worktree', runnerFile);
      fs.writeFileSync(previousSums, savedSums);
    }
    const proofLog = fs.existsSync(path.join(work, 'built-release-linux.log')) ? fs.readFileSync(path.join(work, 'built-release-linux.log'), 'utf8') : '';
    check(/identity and deployment \(archives\): clean/.test(got.stdout) && /gitleaks \(archives and loose files\): clean/.test(got.stdout) &&
      /proof built-release: passed/.test(got.stdout), '1977: a file swapped after the audit reaches no scan and the proofs pass: ' + got.stdout + got.stderr);
    check(proofLog.includes('release folder ' + wslParent + '/proof\n'), '1977: Linux runs the committed runner with a fresh proof copy');
    const windowsLog = fs.readFileSync(path.join(work, 'built-release-windows.log'), 'utf8');
    check(windowsLog.includes('release folder ' + path.join(work, 'proof-')),
      '1977: Windows runs the committed runner with a fresh proof copy');
    const observed = fs.existsSync(wslObserved) ? JSON.parse(fs.readFileSync(wslObserved, 'utf8')) : { argv: [], files: [] };
    same(observed.argv, ['-d', 'fixture-distro', '--cd', wslParent, '--exec', 'node', wslParent + '/tools/test-built-release.ts',
      '--release', wslParent + '/proof', '--previous-release', wslParent + '/previous', '--work', wslParent + '/fx'],
    '1977: the WSL command and all five Linux paths survive as separate arguments');
    same(observed.files, [
      ...sourceHashes,
      ...namingBefore.map(file => 'proof/' + file),
      ...previousBefore.map(file => 'previous/' + file),
    ].sort(), '1977: the runner, dependencies and both releases arrive with their original hashes');
    check(!fs.existsSync(wslDisk), '1977: the disposable Linux directory is removed after the proof');
    check(fs.existsSync(path.join(root, 'swap-ran.txt')) && fs.readFileSync(path.join(root, 'swap-ran.txt'), 'utf8').includes('fixture-collection-id'),
      '1977: the swap seam replaced install.sh between the audit and the scans');
    same(fs.existsSync(path.join(work, 'snap')) ? snapshot(path.join(work, 'snap')) : [], namingBefore, '1977: the audited copy holds the audited bytes');
    same(snapshot(namingBuilt), namingBefore, '1977: the swapped release file was restored');
    if (process.platform === 'linux') {
      work = newWork();
      got = seamRun('swap', work, namingCommit, namingBuilt);
      const log = path.join(work, 'built-release-linux.log');
      check(/proof built-release: partial \(the Windows proof is still needed/.test(got.stdout) && fs.existsSync(log) &&
        /^release folder .*[\\/]work\d+[\\/]proof-\w+$/m.test(fs.readFileSync(log, 'utf8')),
      '1977: native Linux runs the runner directly with a fresh local proof copy');
    }

    work = newWork();
    got = seamRun('wsl', work, namingCommit, namingBuilt, { SEAM_WSL_CASE: 'partial' });
    const partialLog = path.join(work, 'built-release-linux.log');
    check(got.status === 1 && /proof built-release: partial/.test(got.stdout) && !/READY/.test(got.stdout) &&
      fs.existsSync(partialLog) && fs.readFileSync(partialLog, 'utf8').endsWith(linuxReceipt + '\n'),
    '1977: the Linux receipt alone stays partial: ' + got.stdout + got.stderr);

    const remedy = 'prepare R on Linux in deskpost-clean on the Windows release PC with Linux-native paths';
    for (const [mode, reason] of [
      ['missing-distro', 'the deskpost-clean distro is missing or could not start'],
      ['bad-path', 'the disposable Linux proof directory could not be entered'],
      ['missing-node', 'Linux node is missing from PATH or could not run'],
      ['corrupt-transfer', 'the Linux proof transfer failed its byte or SHA-256 checks'],
    ]) {
      work = newWork();
      fs.rmSync(wslObserved, { force: true });
      got = seamRun('wsl', work, namingCommit, namingBuilt, { SEAM_WSL_CASE: mode });
      check(got.status === 1 && got.stdout.includes('proof built-release: missing (' + reason + '; ' + remedy + ')') &&
        got.stderr.includes('release-prepare: not ready:') && !/READY/.test(got.stdout) &&
        !fs.existsSync(wslObserved) && !fs.existsSync(wslDisk) && !fs.existsSync(path.join(work, 'built-release-linux.log')),
      '1977: ' + mode + ' prevents dispatch and READY: ' + got.stdout + got.stderr);
    }
    git(source, 'checkout', '-q', '--detach', reviewed);
    // A source file changed while it is copied refuses.
    const copied = path.join(root, 'built-copied');
    fs.cpSync(built, copied, { recursive: true });
    work = newWork();
    got = seamRun('copy', work, reviewed, copied);
    check(got.status === 1 && /install\.sh changed while it was copied for its audit/.test(got.stderr) && !/archive bytes: clean/.test(got.stdout),
      '1977: a release file changed during its copy refuses: ' + got.status + ' ' + got.stderr);

    // s230-r4 row 3: every check reads the kept bytes, never snap/. Kept bytes holding a configured value in a build-written
    // member are refused by the scans even when snap/ holds a clean copy from the checksum checks to the end of the scans.
    {
      const marked = path.join(root, 'built-marked-binary');
      makeRelease(marked, reviewed, { binary: ' fixture-collection-id' });
      work = newWork();
      got = seamRun('snap-scan', work, reviewed, marked, { SEAM_CLEAN: built });
      check(fs.existsSync(path.join(root, 'snap-scan-ran.txt')), '1977: the snap-scan seam ran');
      check(got.status === 1 && /identity terms or deployment values in \d+ archive member/.test(got.stderr) &&
        !/identity and deployment \(archives\): clean/.test(got.stdout) && !/READY/.test(got.stdout),
        '1977: the scans read the kept bytes, not a clean snap/: ' + got.status + ' ' + got.stdout + got.stderr);
      // Kept bytes holding a foreign README.md are refused by the byte audit even when snap/ holds a clean copy through it.
      const foreign = path.join(root, 'built-foreign-readme');
      makeRelease(foreign, reviewed, { content: { 'README.md': 'foreign bytes\n' } });
      work = newWork();
      got = seamRun('snap-audit', work, reviewed, foreign, { SEAM_CLEAN: built });
      check(fs.existsSync(path.join(root, 'snap-audit-ran.txt')), '1977: the snap-audit seam ran');
      check(got.status === 1 && /the archive bytes differ from/.test(got.stderr) && !/archive bytes: clean/.test(got.stdout) && !/READY/.test(got.stdout),
        '1977: the byte audit reads the kept bytes, not a clean snap/: ' + got.status + ' ' + got.stdout + got.stderr);
    }

    // s230-r4 row 4: no raw input in any diagnostic. A missing member's path, a symbolic link's path in the reviewed commit
    // and an invalid DESKPOST_GITLEAKS path each reach no output, and each refusal still names its step.
    put(source, 'docs/missing-member-marker.md', 'A clean fixture page.\n');
    git(source, 'add', '.');
    git(source, 'commit', '-qm', 'a public file the release leaves out');
    const leftOut = git(source, 'rev-parse', 'HEAD'), leftOutBuilt = path.join(root, 'built-left-out');
    makeRelease(leftOutBuilt, leftOut);
    work = newWork();
    got = run(work, leftOut, leftOutBuilt);
    check(got.status === 1 && /archive members differ from the reviewed release: 1 missing, /.test(got.stderr) &&
      !leaked(got, work, 'missing-member-marker') && !/READY/.test(got.stdout),
      "1977: a missing member's path is not printed: " + got.status + ' ' + got.stderr);
    git(source, 'checkout', '-q', '--detach', reviewed);
    {
      const link = 'docs/link-path-marker';
      put(source, link, 'guide.md');
      const target = git(source, 'hash-object', '-w', link);
      git(source, 'update-index', '--add', '--cacheinfo', '120000,' + target + ',' + link);
      git(source, 'commit', '-qm', 'a symbolic link in the public tree');
      fs.rmSync(path.join(source, link));
      git(source, 'checkout', '--', link);
      equal(git(source, 'status', '--porcelain', '--untracked-files=all'), '', '1977: the linked fixture checkout is clean');
      work = newWork();
      got = run(work, git(source, 'rev-parse', 'HEAD'), built);
      check(got.status === 1 && got.stderr.includes("the reviewed commit's public tree holds a symbolic link, a submodule or an invalid allowlist entry") &&
        !leaked(got, work, 'link-path-marker'), "1977: a symbolic link's path is not printed: " + got.status + ' ' + got.stderr);
      git(source, 'checkout', '-q', '--detach', reviewed);
    }
    {
      // No scanner on PATH, so the run stops at the gitleaks step after the warning.
      const noPath = path.join(root, 'no-path');
      fs.mkdirSync(noPath, { recursive: true });
      const bare = Object.fromEntries(Object.entries(env).filter(([key]) => key.toUpperCase() !== 'PATH'));
      work = newWork();
      got = spawnSync(process.execPath, [path.join(PROGRAM_ROOT, 'tools/release-prepare.ts'), '--dry-run', '--version', version,
        '--previous', previous, '--checkout', source, '--commit', reviewed, '--work', work, '--built-release', built, '--library', library], {
        cwd: root, encoding: 'utf8', timeout: 300_000,
        env: { ...bare, PATH: noPath, DESKPOST_GITLEAKS: path.join(root, 'scanner-path-marker', 'not-gitleaks' + exe) } });
      check(got.status === 1 && got.stderr.includes('ignored DESKPOST_GITLEAKS: expected an existing file named gitleaks or gitleaks.exe') &&
        /gitleaks is not installed/.test(got.stderr) && !leaked(got, work, 'scanner-path-marker'),
        '1977: an invalid DESKPOST_GITLEAKS path is not printed: ' + got.status + ' ' + got.stdout + got.stderr);
    }

    // s230-r4 row 2: an index entry added or changed after the staged scans refuses before any commit, and public main stays
    // at prior main.
    for (const mode of ['index-add', 'index-change']) {
      work = newWork();
      got = seamRun(mode, work, reviewed, built);
      const main = fs.existsSync(path.join(work, 'pub')) ? git(path.join(work, 'pub'), 'rev-parse', 'refs/heads/main') : '';
      check(got.status === 1 && got.stderr.includes('the public tree differs from the reviewed tree') && !/public commit [0-9a-f]{40}/.test(got.stdout) &&
        !/READY/.test(got.stdout), '1977: ' + mode + ' after the staged scans refuses: ' + got.status + ' ' + got.stdout + got.stderr);
      equal(main, git(path.join(previous, 'pub'), 'rev-parse', 'HEAD'), '1977: after ' + mode + ' public main is still prior main');
    }

    // Row 3: a staged-only PowerShell file carrying a term, in each encoding and at each byte alignment.
    const text = 'Write-Output "Zoë-fixture-term"\n';
    const utf16be = (bytes: Buffer) => Buffer.from(bytes).swap16();
    for (const [encoding, bytes] of [
      ['UTF-8', Buffer.from(text, 'utf8')], ['UTF-8 with a BOM', Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(text, 'utf8')])],
      ['Latin-1', Buffer.from(text, 'latin1')],
      ['UTF-16LE', Buffer.from(text, 'utf16le')], ['UTF-16LE with a BOM', Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, 'utf16le')])],
      ['UTF-16BE', utf16be(Buffer.from(text, 'utf16le'))], ['UTF-16BE with a BOM', Buffer.concat([Buffer.from([0xfe, 0xff]), utf16be(Buffer.from(text, 'utf16le'))])],
    ] as const) {
      for (const offset of [0, 1]) {
        fs.mkdirSync(path.join(source, 'tools'), { recursive: true });
        fs.writeFileSync(path.join(source, 'tools/fixture.ps1'), offset ? Buffer.concat([Buffer.from(' '), bytes]) : bytes);
        git(source, 'add', 'tools/fixture.ps1');
        git(source, 'commit', '-qm', 'a staged-only script');
        work = newWork();
        got = run(work, git(source, 'rev-parse', 'HEAD'), built);
        check(got.status === 1 && /identity scan: 1 staged file\(s\) hold identity terms, first staged file \d+ of \d+$/m.test(got.stderr) && !got.stderr.includes('fixture.ps1'),
          '1977: tools/fixture.ps1 in ' + encoding + ' at offset ' + offset + ' is caught: ' + got.status + ' ' + got.stderr);
        git(source, 'checkout', '-q', '--detach', reviewed);
      }
    }

    // Row 3 (s230-r2), widened by s230-r3 row 3: the release matcher over UTF-8 Café and a configured-only value, in
    // build-written bytes, in a member name alone, in a loose installer and in SHA256SUMS; a clean archive and a clean
    // loose file hold nothing.
    type Terms = { deny: string[]; allow: string[]; values: string[] };
    const { releaseHits, scanRelease } = await import('../../../tools/release-prepare.ts') as {
      releaseHits?: (rel: string, archives: string[], loose: string[], terms: Terms) => string[];
      scanRelease?: (files: Map<string, Buffer>, archives: string[], loose: string[], x: string, terms: Terms, scanner: string) => number };
    const assets = path.join(root, 'assets'), assetStage = path.join(root, 'asset-stage');
    fs.mkdirSync(assets);
    const zips = [['generated', 'release.json', '{"name": "Café-fixture"}\n'], ['named', 'docs/Café-fixture.md', 'clean\n'],
      ['valued', 'release.json', '{"collection": "fixture-collection-id"}\n'], ['valuenamed', 'docs/fixture-collection-id.md', 'clean\n'],
      ['clean', 'docs/guide.md', 'clean\n']] as const;
    for (const [zip, member, contents] of zips) {
      put(path.join(assetStage, zip), member, contents);
      // s230-r5 row 2: no target in the name, so the executable is bin/library, not a member here: each member is 0o100644.
      writeReleaseZip(path.join(assets, zip + '.zip'), zip, path.join(assetStage, zip), [member], 'bin/library');
    }
    fs.writeFileSync(path.join(assets, 'install.sh'), 'echo Café-fixture\n');
    fs.writeFileSync(path.join(assets, 'install.ps1'), 'Write-Output fixture-collection-id\n');
    fs.writeFileSync(path.join(assets, 'SHA256SUMS'), '0'.repeat(64) + '  fixture-collection-id.zip\n');
    fs.writeFileSync(path.join(assets, 'llms-install.md'), 'clean\n');
    const terms: Terms = { deny: ['Café-fixture'], allow: [], values: ['fixture-collection-id'] };
    let matched: string[] = [];
    try { matched = releaseHits!(assets, zips.map(([zip]) => zip + '.zip'), ['install.sh', 'install.ps1', 'SHA256SUMS', 'llms-install.md'], terms); }
    catch (error) { matched = ['threw: ' + String(error)]; }
    // s230-r3 row 4: a member is named by its archive and place, never by its name.
    same(matched, ['generated.zip member 1', 'named.zip member 1', 'valued.zip member 1', 'valuenamed.zip member 1',
      'install.sh', 'install.ps1', 'SHA256SUMS'],
      '1977: the release matcher finds each term and value in generated bytes, a member name, a loose installer and SHA256SUMS, and nothing else');
    // s230-r3 row 3: the scans refuse before anything is extracted, and gitleaks reads the loose files beside the members.
    const scanned = (rel: string, archives: string[], loose: string[], x: string) => {
      const saved = process.env['NODE_OPTIONS'];
      process.env['NODE_OPTIONS'] = env['NODE_OPTIONS'];
      // s230-r4 row 3: the scans take the release's bytes, read here once, never a folder.
      const files = new Map(fs.readdirSync(rel).map(name => [name, fs.readFileSync(path.join(rel, name))] as const));
      try { return String(scanRelease!(files, archives, loose, x, terms, scanner)); } catch (error) { return String(error); }
      finally { if (saved === undefined) delete process.env['NODE_OPTIONS']; else process.env['NODE_OPTIONS'] = saved; }
    };
    let said = scanned(assets, ['valued.zip'], ['llms-install.md'], path.join(root, 'x-valued'));
    check(/identity terms or deployment values in 1 archive member/.test(said) && !fs.existsSync(path.join(root, 'x-valued')),
      '1977: a configured value in a generated member refuses before extraction: ' + said);
    const looseAssets = path.join(root, 'loose-assets');
    fs.mkdirSync(looseAssets);
    fs.copyFileSync(path.join(assets, 'clean.zip'), path.join(looseAssets, 'clean.zip'));
    fs.writeFileSync(path.join(looseAssets, 'SHA256SUMS'), '0'.repeat(64) + '  clean.zip\n');
    fs.writeFileSync(path.join(looseAssets, 'llms-install.md'), 'clean\n');
    said = scanned(looseAssets, ['clean.zip'], ['llms-install.md', 'SHA256SUMS'], path.join(root, 'x-clean'));
    equal(said, '1', '1977: a clean release passes every scan, its one member extracted');
    fs.writeFileSync(path.join(looseAssets, 'llms-install.md'), 'Planted: FIXTURE-GITLEAKS-' + 'MARKER\n');
    said = scanned(looseAssets, ['clean.zip'], ['llms-install.md', 'SHA256SUMS'], path.join(root, 'x-leak'));
    check(/gitleaks over the extracted archives and the loose files/.test(said), '1977: a gitleaks marker in llms-install.md refuses: ' + said);

    // Row 6: the production finalizer, in a disposable repository, binds both refs to the audited files and the scanned
    // note, and makes neither ref unless every check passes.
    type Finalize = (o: { pub: string; rel: string; tag: string; audited: Map<string, string>; publicCommit: string;
      tagNote: Buffer; identity: NodeJS.ProcessEnv; afterTransaction?: (pub: string) => void }) => string;
    const { finalizeRelease } = await import('../../../tools/release-prepare.ts') as { finalizeRelease?: Finalize };
    const finalize: Finalize = o => {
      if (typeof finalizeRelease !== 'function') throw new Error('release-prepare.ts exports no finalizeRelease');
      return finalizeRelease(o);
    };
    const tagName = 'v' + version, tagNote = Buffer.from('Deskpost ' + version + '\n\nThe scanned tag note.\n');
    const audited = new Map(fs.readdirSync(built).sort()
      .map(name => [name, createHash('sha256').update(fs.readFileSync(path.join(built, name))).digest('hex')] as const));
    equal(audited.size, 10, '1977: the audited release holds ten files');
    let finals = 0;
    const finalCase = (change: (rel: string) => void) => {
      const base = path.join(root, 'final' + ++finals), pub = path.join(base, 'pub'), rel = path.join(base, 'rel');
      fs.mkdirSync(pub, { recursive: true });
      git(pub, 'init', '-q', '-b', 'main');
      put(pub, 'README.md', 'Deskpost ' + version + '\n');
      git(pub, 'add', '.');
      git(pub, 'commit', '-qm', 'Deskpost ' + version);
      fs.cpSync(built, rel, { recursive: true });
      change(rel);
      return { pub, rel, head: git(pub, 'rev-parse', 'HEAD') };
    };
    const refs = (pub: string) => git(pub, 'for-each-ref', '--format=%(refname) %(objectname)', 'refs/tags', 'refs/releases');
    for (const [label, change, reason, wrongCommit] of [
      ['the one-file case', (rel: string) => { for (const name of fs.readdirSync(rel)) if (name !== 'SHA256SUMS') fs.rmSync(path.join(rel, name)); },
        /the release folder changed after its audit/, false],
      ['a byte change', (rel: string) => fs.appendFileSync(path.join(rel, 'install.sh'), '# changed\n'), /install\.sh changed after its audit/, false],
      ['an addition', (rel: string) => fs.writeFileSync(path.join(rel, 'extra.txt'), 'extra\n'), /the release folder changed after its audit/, false],
      ['a removal', (rel: string) => fs.rmSync(path.join(rel, 'llms-install.md')), /the release folder changed after its audit/, false],
      ['a failed validation', () => {}, /public main is not the public commit/, true],
    ] as const) {
      const { pub, rel, head } = finalCase(change);
      let threw = '';
      try { finalize({ pub, rel, tag: tagName, audited, publicCommit: wrongCommit ? '1'.repeat(40) : head, tagNote, identity: env }); }
      catch (error) { threw = String(error); }
      check(reason.test(threw), '1977: the finalizer refuses ' + label + ': ' + threw);
      equal(refs(pub), '', '1977: ' + label + ' leaves neither a tag nor a release ref');
    }
    // s230-r3 row 5: an existing ref of either kind refuses before the transaction, by name, and leaves only itself.
    for (const existing of ['refs/releases/' + tagName, 'refs/tags/' + tagName]) {
      const { pub, rel, head } = finalCase(() => {});
      git(pub, 'update-ref', existing, head);
      let threw = '';
      try { finalize({ pub, rel, tag: tagName, audited, publicCommit: head, tagNote, identity: env }); } catch (error) { threw = String(error); }
      check(threw.includes(existing + ' already exist(s); nothing was made'), '1977: an existing ' + existing + ' refuses before the transaction: ' + threw);
      equal(refs(pub), existing + ' ' + head, '1977: on a conflict at ' + existing + ' the existing ref survives and nothing else is made');
    }
    // s230-r3 row 5: a failure after the transaction is the named state, never a plain refusal: both refs, and the commands
    // that remove them.
    const { failureLine } = await import('../../../tools/release-prepare.ts') as { failureLine?: (error: unknown) => string };
    for (const [label, seam] of [
      ['a read-back that throws', () => { throw new Error('a fixture failure after the transaction'); }],
      ['a ref gone before the read-back', (pub: string) => { git(pub, 'update-ref', '-d', 'refs/releases/' + tagName); }],
    ] as const) {
      const { pub, rel, head } = finalCase(() => {});
      let line = '', made = '';
      try { made = finalize({ pub, rel, tag: tagName, audited, publicCommit: head, tagNote, identity: env, afterTransaction: seam }); }
      catch (error) { line = typeof failureLine === 'function' ? failureLine(error) : 'no failureLine: ' + String(error); }
      check(made === '' && line.startsWith('release-prepare: refs made, read-back failed: refs/tags/' + tagName + ' and refs/releases/' + tagName) &&
        line.includes('git update-ref -d refs/tags/' + tagName) && line.includes('git update-ref -d refs/releases/' + tagName) &&
        !line.includes('refused') && !line.includes('READY'), '1977: ' + label + ' prints the refs-made line: ' + (line || 'returned ' + made));
      check(refs(pub).includes('refs/tags/' + tagName), '1977: after ' + label + ' the tag the line names exists');
    }
    {
      const { pub, rel, head } = finalCase(() => {});
      let made = '', threw = '';
      try { made = finalize({ pub, rel, tag: tagName, audited, publicCommit: head, tagNote, identity: env }); } catch (error) { threw = String(error); }
      equal(threw, '', '1977: clean input finalizes');
      equal(git(pub, 'rev-parse', 'refs/releases/' + tagName), made, '1977: refs/releases names the made release commit');
      equal(git(pub, 'rev-parse', tagName + '^{commit}'), head, '1977: the tag names the public commit');
      equal(git(pub, 'cat-file', '-t', 'refs/tags/' + tagName), 'tag', '1977: the tag is annotated');
      const tagBytes = spawnSync('git', ['cat-file', 'tag', 'refs/tags/' + tagName], { cwd: pub, env }).stdout as Buffer;
      check(tagBytes.subarray(tagBytes.indexOf('\n\n') + 2).equals(tagNote), '1977: the tag carries exactly the scanned note');
      equal(git(pub, 'rev-list', '--parents', '-n', '1', 'refs/releases/' + tagName), made, '1977: the release commit has no parent');
      const tree = git(pub, 'ls-tree', '-r', 'refs/releases/' + tagName).split('\n').filter(Boolean);
      same(tree.map(line => line.slice(line.indexOf('\t') + 1)).sort(), [...audited.keys()], '1977: the release ref holds the ten audited files');
      for (const name of audited.keys()) {
        const blob = spawnSync('git', ['cat-file', 'blob', 'refs/releases/' + tagName + ':' + name], { cwd: pub, env }).stdout as Buffer;
        equal(createHash('sha256').update(blob).digest('hex'), audited.get(name), '1977: the release ref holds the audited ' + name);
      }
    }

    // The clean fixture reaches the byte audit, then names the missing proofs and is not ready.
    work = newWork();
    got = run(work, reviewed, built);
    const out = got.stdout;
    const at = (text: RegExp) => out.search(text);
    check(got.status === 1, '1977: a missing proof exits nonzero: ' + got.status + ' ' + got.stderr);
    check(at(/staged \d+ public file\(s\), every blob and mode equal to/) >= 0 && at(/identity scan: /) > at(/staged \d+ public/) &&
      at(/gitleaks \(staged\): clean/) > at(/identity scan: /) && at(/archive bytes: clean/) > at(/gitleaks \(staged\)/),
      '1977: the clean fixture stages, scans and reaches the byte audit in order: ' + out + got.stderr);
    check(/deployment values: 3 configured value\(s\) from the Library settings/.test(out) &&
      /release notes: pub-commit\.txt and pub-tag\.txt clean/.test(out), '1977: clean configured input scans both notes: ' + out);
    check(out.includes('proof archive-identity: missing (pass --build-receipt with --built-release)') && /proof built-release: missing/.test(out),
      '1977: the missing proofs are named: ' + out);
    check(/not ready: 2 required proof\(s\) missing or partial: archive-identity, built-release/.test(got.stderr),
      '1977: the refusal names the proofs: ' + got.stderr);
    check(!/READY/.test(out) && !out.includes('fixture-private-term') && !got.stderr.includes('fixture-private-term'),
      '1977: no READY line and no denylisted term printed');
    const pub = path.join(work, 'pub');
    // Row 1: the reviewed commit's tree under its own allowlist, whatever the working files show.
    const index = new Map((fs.existsSync(pub) ? git(pub, 'ls-files', '-s') : '').split('\n').filter(Boolean)
      .map(line => [line.slice(line.indexOf('\t') + 1), line.split(' ')[1]!]));
    check(!index.has('docs/README.md'), '1977: the index omits the README the commit excludes: ' + [...index.keys()].join(', '));
    equal(index.get('tools/README.md'), git(source, 'rev-parse', reviewed + ':tools/README.md'),
      "1977: the index holds the hidden README's reviewed blob");
    same([...index.keys()].sort(), publicFiles, '1977: the index holds exactly the public tree of the reviewed commit');
    const modes = fs.existsSync(pub) ? git(pub, 'ls-tree', 'HEAD', '--', ...executables) : '';
    same(modes.split('\n').filter(Boolean).map(line => line.split(' ')[0] + ' ' + line.slice(line.indexOf('\t') + 1)),
      executables.map(file => '100755 ' + file), '1977: the public commit keeps 100755 over identical 100644 blobs in the prior tree');
    equal(spawnSync('git', ['-C', pub, 'tag', '-l'], { env, encoding: 'utf8' }).stdout.trim(), '', '1977: the dry run made no tag');
    equal(spawnSync('git', ['-C', pub, 'for-each-ref', 'refs/releases'], { env, encoding: 'utf8' }).stdout.trim(), '',
      '1977: the dry run made no release ref');

    same([snapshot(previous), snapshot(built), snapshot(wrongBuilt)], before, '1977: the inputs are unchanged');
    equal(git(source, 'status', '--porcelain', '--untracked-files=all'), '', '1977: the checkout is still clean');
    equal(git(source, 'rev-parse', 'HEAD'), reviewed, '1977: the checkout is still at the reviewed commit');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

// --- 1978. Both built-release receipts are required, and private runner output stays out of the logs. ---
async function section1978(): Promise<void> {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const { throws } = await import('node:assert/strict');
  const { repositoryNeutralEnv } = await import('../../src/gitenv.ts');
  const { parseBuiltReleaseReceipt, runBuiltReleaseProof } = await import('../../../tools/release-prepare.ts');
  const { formatProofReceipt, requireComplete } = await import('../../../tools/test-built-release.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'release-receipts-'));
  try {
    const previous = '9.9.8', candidate = '9.9.9';
    const roster = ['isolated-install', 'discovered-upgrade', 'older-doctor', 'references-after-removal', 'conflicting-stamp'];
    requireComplete(roster, 'Windows');
    throws(() => requireComplete(roster.slice(0, -1), 'Windows'), /incomplete Windows proof/);
    const windowsReceipt = formatProofReceipt('Windows', previous, candidate);
    const linuxReceipt = formatProofReceipt('Linux', previous, candidate);
    same(parseBuiltReleaseReceipt('Windows', windowsReceipt + '\r\n \r\n'), [previous, candidate], '1978: Windows printer and parser agree');
    same(parseBuiltReleaseReceipt('Linux', linuxReceipt + '\n'), [previous, candidate], '1978: Linux printer and parser agree');
    equal(parseBuiltReleaseReceipt('Windows', linuxReceipt), null, '1978: parser rejects the other platform');

    fs.mkdirSync(path.join(root, 'tools'));
    fs.writeFileSync(path.join(root, 'tools/test-built-release.ts'), '// Stand-in launches are supplied by the seams.\n');
    const git = (...args: string[]) => {
      const got = spawnSync('git', args, { cwd: root, env: repositoryNeutralEnv(), encoding: 'utf8' });
      equal(got.status, 0, '1978: fixture git ' + args[0] + ': ' + got.stderr);
      return got.stdout.trim();
    };
    git('init', '-q');
    git('add', 'tools/test-built-release.ts');
    git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgSign=false', 'commit', '-qm', 'Fixture runner');
    const commit = git('rev-parse', 'HEAD');
    const previousRel = path.join(root, 'previous');
    fs.mkdirSync(previousRel);
    fs.writeFileSync(path.join(previousRel, 'SHA256SUMS'), '0'.repeat(64) + '  deskpost-' + previous + '-win-x64.zip\n');
    const marker = 'fixture-proof-private-value'; // gitleaks:allow (a value this test plants)
    const privatePath = 'C:\\fixture-private\\proof-home'; // gitleaks:allow (a value this test plants)
    const quotedTerm = 'fixture "quoted" private'; // gitleaks:allow (a value this test plants)
    const tabbedTerm = 'fixture\ttabbed private'; // gitleaks:allow (a value this test plants)
    type StandIn = { output: string; status?: number; launchError?: boolean; warning?: string };
    const win = { output: windowsReceipt }, lin = { output: linuxReceipt };
    type Options = import('node:child_process').SpawnSyncOptionsWithStringEncoding;
    const launch = (run: StandIn, options: Options) => spawnSync(
      run.launchError ? path.join(root, 'missing-node') : process.execPath,
      ['-e', 'console.log(process.argv[1]); if (process.argv[3]) console.error(process.argv[3]); process.exitCode = Number(process.argv[2]);',
        run.output, String(run.status ?? 0), run.warning ?? ''],
      options);
    const judge = (windows: StandIn | undefined, linux: StandIn | undefined) => {
      const work = fs.mkdtempSync(path.join(root, 'work-'));
      const proof = runBuiltReleaseProof(root, commit, new Map([['install.ps1', Buffer.from('fixture')]]), previousRel, work,
        { deny: [marker, privatePath, quotedTerm, tabbedTerm], allow: [], values: [] }, candidate, {
          windowsLaunch: (_args, options) => windows && launch(windows, options),
          wslLaunch: (args, options) => {
            const command = args[5];
            if (command === 'node' && args[6]?.endsWith('/tools/test-built-release.ts') && linux) return launch(linux, options);
            const stdout = command === 'mktemp' ? '/tmp/deskpost-proof.fixture\n' : '';
            return { pid: 0, status: linux ? 0 : 1, signal: null, output: [null, stdout, ''], stdout, stderr: '' };
          },
        });
      return { ...proof, logs: fs.readdirSync(work).filter(name => name.endsWith('.log')).sort() };
    };
    const passed = judge(win, lin);
    equal(passed.status, 'passed', '1978: both complete receipts pass');
    same(passed.logs, ['built-release-linux.log', 'built-release-windows.log'], '1978: output is recorded by platform');
    // An ordinary Node warning on standard error does not invalidate the receipt.
    const warned = judge({ ...win, warning: '(node:1) ExperimentalWarning: a fixture warning' }, lin);
    equal(warned.status, 'passed', '1978: a warning on standard error does not hide a complete receipt');
    equal(judge({ ...win, warning: 'Windows execution: NOT RUN' }, lin).status, 'partial', '1978: stderr says Windows was not run');
    equal(judge(win, { ...lin, warning: linuxReceipt }).status, 'partial', '1978: stderr repeats a receipt');
    const linuxOnly = judge(undefined, lin);
    equal(linuxOnly.status, 'partial', '1978: Windows is absent');
    check(linuxOnly.detail.includes('Windows proof is still needed') && linuxOnly.detail.includes('Windows with deskpost-clean'),
      '1978: the Linux-only detail names the complete route');
    equal(judge(win, undefined).status, 'missing', '1978: Linux is absent');
    equal(judge({ ...win, status: 1 }, lin).status, 'failed', '1978: Windows exited nonzero');
    equal(judge(win, { ...lin, status: 1 }).status, 'failed', '1978: Linux exited nonzero');
    equal(judge({ ...win, launchError: true }, lin).status, 'failed', '1978: Windows launch failed');
    equal(judge(win, { ...lin, launchError: true }).status, 'failed', '1978: Linux launch failed');

    for (const [label, output] of [
      ['truncated', windowsReceipt.slice(0, -3)],
      ['generic success', '5 PROOFS PASSED'],
      ['explicit skip before receipt', 'Windows execution: NOT RUN\n' + windowsReceipt],
      ['failed verdict before receipt', 'Windows execution: FAILED\n' + windowsReceipt],
      ['skipped verdict before receipt', 'Windows execution: SKIPPED\n' + windowsReceipt],
      ['repeated receipt', windowsReceipt + '\n' + windowsReceipt],
      ['generic success before receipt', '5 PROOFS PASSED\n' + windowsReceipt],
      ['wrong platform', linuxReceipt],
      ['missing case', windowsReceipt.replace('older-doctor, ', '')],
      ['trailing text', windowsReceipt + '\nmore output'],
      ['wrong count', windowsReceipt.replace('(5)', '(4)')],
    ] as const) {
      equal(parseBuiltReleaseReceipt('Windows', output), null, '1978: parser rejects ' + label);
      equal(judge({ output }, lin).status, 'partial', '1978: preparation rejects ' + label);
    }
    equal(judge(win, { output: formatProofReceipt('Linux', '9.9.7', candidate) }).status, 'partial',
      '1978: the platforms disagree about the previous release');
    equal(judge(win, { output: formatProofReceipt('Linux', previous, '9.9.10') }).status, 'partial',
      '1978: the platforms disagree about the candidate');
    equal(judge({ output: formatProofReceipt('Windows', previous, '9.9.10') },
      { output: formatProofReceipt('Linux', previous, '9.9.10') }).status, 'partial',
    '1978: both receipts must name the supplied candidate');

    for (const [windows, linux] of [[{ output: marker + '\n' + windowsReceipt }, lin],
      [win, { output: marker + '\n' + linuxReceipt }],
      [{ ...win, warning: JSON.stringify({ cwd: privatePath }) }, lin],
      [win, { ...lin, warning: JSON.stringify({ note: quotedTerm }) }],
      [{ ...win, warning: JSON.stringify({ note: tabbedTerm }) }, lin],
      // Plain text with a single `\f` separator and a doubled later one: the JSON reading turns `\f` into a form feed
      // and misses it, so only the collapsed reading catches it.
      [{ output: privatePath.replace('\\proof-home', '\\\\proof-home') + '\n' + windowsReceipt }, lin]] as const) {
      const result = judge(windows, linux);
      equal(result.status, 'failed', '1978: private output fails the proof');
      same(result.logs, [], '1978: private output in either child leaves no logs');
      equal(result.detail, "the fixture runner's output held private values, so no log was saved",
        '1978: the detail is the fixed text and repeats no private output');
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

// --- 1979. Archive identity rebuilds the reviewed commit and compares the held executables. ---
async function section1979(phaseCase?: number): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const { execFileSync, spawnSync } = await import('node:child_process');
  const { repositoryNeutralEnv } = await import('../../src/gitenv.ts');
  const { writeReleaseZip } = await import('../../../tools/build-release.ts');
  const { formatProofReceipt } = await import('../../../tools/test-built-release.ts');
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'archive-identity-')));
  const source = path.join(root, 'source'), previous = path.join(root, 'previous'), built = path.join(root, 'built');
  const fixtureHome = path.join(root, 'home'), scanner = path.join(root, 'gitleaks');
  const scannerName = process.platform === 'win32' ? 'gitleaks.exe' : 'gitleaks';
  const scannerPathFolder = path.join(root, 'path-bin');
  const pathScanner = path.join(scannerPathFolder, scannerName);
  const preload = path.join(root, 'preload.mjs'), compiler = path.join(root, 'compiler.mjs'), runner = path.join(root, 'prepare.mjs');
  const version = '9.9.9', targets = ['win-x64', 'linux-x64', 'linux-arm64'];
  const archive = 'deskpost-' + version + '-win-x64.zip';
  const receiptFile = path.join(root, 'receipt.json');
  const marker = 'fixture-hidden-rebuild-output'; // gitleaks:allow (a value this test plants)
  const env = { ...repositoryNeutralEnv(), HOME: fixtureHome, USERPROFILE: fixtureHome, DESKPOST_GITLEAKS: scanner,
    GIT_AUTHOR_NAME: 'Fixture', GIT_AUTHOR_EMAIL: 'fixture@example.invalid',
    GIT_COMMITTER_NAME: 'Fixture', GIT_COMMITTER_EMAIL: 'fixture@example.invalid',
    NODE_OPTIONS: '--import=' + pathToFileURL(preload).href, ARCHIVE_FIXTURE_MODE: '' };
  const git = (cwd: string, ...args: string[]) => {
    const config = ['-c', 'core.autocrlf=false', '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgSign=false'];
    return execFileSync('git', [...config, ...args], { cwd, env: repositoryNeutralEnv(env), encoding: 'utf8' }).trim();
  };
  const put = (base: string, name: string, contents: string) => {
    const file = path.join(base, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, contents);
  };
  try {
    put(root, 'gitleaks', '');
    if (phaseCase === 1981) put(scannerPathFolder, scannerName, 'fixture scanner bytes');
    put(fixtureHome, '.library/identity-denylist.txt', marker + '\n');
    put(root, 'settings/.claude/.library-project', 'fixture-deployment-value\n'); // gitleaks:allow (a value this test plants)
    put(root, 'compiler.mjs', [
      "import fs from 'node:fs';",
      "const args = process.argv.slice(2), mode = process.env.ARCHIVE_FIXTURE_MODE;",
      "if (args[0] === '--print') { console.log(process.execPath); process.exit(0); }",
      "if (args[0] === '--version') { console.log('1.4.4'); process.exit(0); }",
      "if (args[0] !== 'build' || !args.includes('--compile')) process.exit(2);",
      "const target = args.find(arg => arg.startsWith('--target='));",
      "const out = args[args.indexOf('--outfile') + 1];",
      "if (mode === 'omit' && target.endsWith('linux-arm64')) process.exit(0);",
      "fs.writeFileSync(out, 'bin' + (mode === 'differ' && target.endsWith('linux-arm64') ? 'B' : 'A') + target);",
      "const time = new Date(mode === 'match' ? '2001-01-01T12:00:00Z' : '2000-01-01T12:00:00Z');",
      "fs.utimesSync(out, time, time);",
    ].join('\n'));
    // Route Bun to the compiler script and stand in for executing the host fixture binary on Windows or Linux.
    put(root, 'preload.mjs', [
      "import child from 'node:child_process';",
      "import { syncBuiltinESMExports } from 'node:module';",
      "import { realpathSync } from 'node:fs';",
      "import { basename } from 'node:path';",
      "const spawn = child.spawnSync, node = realpathSync.native(process.execPath);",
      "const done = stdout => ({ pid: 0, status: 0, signal: null, output: [null, stdout, ''], stdout, stderr: '' });",
      "child.spawnSync = (command, args, options) => {",
      ...(phaseCase === 1981 ? [
        "  if (process.env.ARCHIVE_FIXTURE_MODE === 'phase-path-scanner' &&",
        "      (command === " + JSON.stringify(pathScanner) + " || command === 'gitleaks')) {",
        "    console.log('fixture scanner spawn ' + JSON.stringify([args[0], command]));",
        "    return done(args[0] === 'version' ? '8.30.2' : 'no leaks found');",
        "  }",
      ] : []),
      "  if (command === process.env.DESKPOST_GITLEAKS) return done(args[0] === 'version' ? '8.30.2' : 'no leaks found');",
      "  if (command === 'bun' || (command === node && ['--version', 'build'].includes(args[0])))",
      "    return spawn(node, [" + JSON.stringify(compiler) + ", ...args], options);",
      "  if (/^library(\\.exe)?$/.test(basename(command)) && args[0] === '--version')",
      "    return done(JSON.stringify({ compiled: true, binary_version: '9.9.9', plugin_version: '9.9.9', program_root: options.cwd }));",
      "  return spawn(command, args, options);",
      "};",
      "syncBuiltinESMExports();",
    ].join('\n'));
    for (const file of ['.codex-plugin/plugin.json', '.claude-plugin/plugin.json', 'kernel/package.json']) {
      put(source, file, JSON.stringify({ version }) + '\n');
    }
    put(source, 'kernel/package-lock.json', JSON.stringify({ version, packages: { '': { version } } }) + '\n');
    put(source, '.claude-plugin/marketplace.json', JSON.stringify({ metadata: { version }, plugins: [{ version }] }) + '\n');
    for (const file of ['.codex-plugin/hooks.json', '.claude-plugin/hooks/hooks.json']) put(source, file, '{"hooks":{}}\n');
    put(source, '.claude/adapters/Validated-BookReader.ps1', '# Fixture adapter contents\n');
    put(source, 'tools/test-built-release.ts', '// Platform launch seams return the receipts.\n');
    put(source, 'tools/public-tree.json', JSON.stringify({
      directories: ['.claude/adapters', '.claude-plugin', '.codex-plugin', 'kernel', 'tools'],
      files: ['install.ps1', 'install.sh', 'llms-install.md'], deny: [],
    }) + '\n');
    for (const file of ['install.ps1', 'install.sh']) put(source, file, 'fixture installer\n');
    put(source, 'llms-install.md', '**Deskpost ' + version + '.** releases/download/v' + version + '\n');
    put(previous, 'pub/README.md', 'Previous fixture\n');
    put(previous, 'rel/SHA256SUMS', '0'.repeat(64) + '  deskpost-9.9.8-win-x64.zip\n');
    for (const repo of [source, path.join(previous, 'pub')]) {
      git(repo, 'init', '-q', '-b', 'main');
      git(repo, 'add', '.');
      git(repo, 'commit', '-qm', 'Fixture release');
    }
    const commit = git(source, 'rev-parse', 'HEAD');
    const launch = (script: string, args: string[], mode = '') =>
      spawnSync(process.execPath, [script, ...args], { cwd: root, env: { ...env, ARCHIVE_FIXTURE_MODE: mode }, encoding: 'utf8' });
    const empty = path.join(root, 'empty.zip');
    writeReleaseZip(empty, archive.slice(0, -4), root, [], 'bin/library.exe');
    put(root, 'prepare.mjs', [
      "import fs from 'node:fs';",
      "import path from 'node:path';",
      "import { spawnSync } from 'node:child_process';",
      "import { createHash } from 'node:crypto';",
      "import { main, runArchiveIdentityProof } from " +
        JSON.stringify(pathToFileURL(path.join(PROGRAM_ROOT, 'tools/release-prepare.ts')).href) + ";",
      "const [mode, ...args] = process.argv.slice(2);",
      "const arg = name => args[args.indexOf(name) + 1];",
      "const done = stdout => ({ pid: 0, status: 0, signal: null, output: [null, stdout, ''], stdout, stderr: '' });",
      "const archive = " + JSON.stringify(archive) + ", empty = " + JSON.stringify(empty) + ";",
      "const seams = {",
      "  build: (argv, options) => {",
      "    console.log('fixture first build');",
      "    if (process.env.PHASE_FIXTURE_BUILD) {",
      "      const proved = process.env.PHASE_FIXTURE_BUILD;",
      "      fs.cpSync(path.join(proved, 'rel'), argv[argv.indexOf('--destination') + 1], { recursive: true });",
      "      const { result } = JSON.parse(fs.readFileSync(path.join(proved, 'build-record.json'), 'utf8'));",
      "      return done(JSON.stringify(result));",
      "    }",
      "    return spawnSync(process.execPath, argv, options);",
      "  },",
      "  beforeTransaction: pub => {",
      "    if (mode === 'interrupt-before-ref') process.exit(42);",
      "    if (mode === 'move-main') {",
      "      const changed = spawnSync('git', ['-c', 'core.hooksPath=/dev/null', 'update-ref', 'refs/heads/main', 'HEAD^'], { cwd: pub });",
      "      if (changed.status !== 0) throw Error('fixture could not move main');",
      "    }",
      "  },",
      "  afterTransaction: () => { if (mode === 'readback-fails') throw Error('fixture readback'); },",
      "  rebuild: (argv, options) => {",
      "    if (mode.startsWith('phase-')) console.log('fixture rebuild ' + options.cwd);",
      "    const ran = spawnSync(process.execPath, argv, options);",
      "    if (mode === 'missing-rebuilt' && ran.status === 0)",
      "      fs.copyFileSync(empty, path.join(argv[argv.indexOf('--destination') + 1], archive));",
      "    if (mode === 'private') ran.stderr += " + JSON.stringify(marker) + ";",
      "    return ran;",
      "  },",
      "  windowsLaunch: (argv, options) => {",
      "    if (mode.startsWith('phase-')) console.log('fixture Windows proof ' + options.cwd);",
      "    if (mode === 'phase-fail') return { ...done(''), status: 1 };",
      "    if (mode === 'phase-previous-change') fs.appendFileSync(path.join(arg('--previous'), 'rel/SHA256SUMS'), 'changed');",
      "    return done(" + JSON.stringify(formatProofReceipt('Windows', '9.9.8', version)) + ");",
      "  },",
      "  wslLaunch: argv => done(argv[5] === 'mktemp' ? '/tmp/deskpost-proof.fixture\\n' :",
      "    argv[6]?.endsWith('/tools/test-built-release.ts') ? (mode.startsWith('phase-') && console.log('fixture Linux proof'), " +
        JSON.stringify(formatProofReceipt('Linux', '9.9.8', version)) + ") : ''),",
      "};",
      "if (mode === 'record-rename-fails') {",
      "  const rename = fs.renameSync;",
      "  fs.renameSync = (from, to) => {",
      "    if (path.basename(to) === 'ready-record.json') throw Error('fixture READY rename');",
      "    return rename(from, to);",
      "  };",
      "}",
      "if (mode === 'phase-observe-ready') {",
      "  const log = console.log;",
      "  console.log = (...messages) => {",
      "    if (String(messages[0]).startsWith('READY:'))",
      "      log('fixture record before READY ' + JSON.stringify(JSON.parse(fs.readFileSync(path.join(arg('--work'), 'ready-record.json'), 'utf8'))));",
      "    log(...messages);",
      "  };",
      "}",
      "if (mode === 'missing-judged' || mode === 'missing-rebuilt') {",
      "  const release = arg('--built-release'), receiptFile = arg('--build-receipt');",
      "  const files = new Map(fs.readdirSync(release).map(name => [name, fs.readFileSync(path.join(release, name))]));",
      "  if (mode === 'missing-judged') {",
      "    const bytes = fs.readFileSync(empty), receipt = JSON.parse(fs.readFileSync(receiptFile, 'utf8'));",
      "    files.set(archive, bytes);",
      "    receipt.archives.find(row => row.archive === archive).sha256 = createHash('sha256').update(bytes).digest('hex');",
      "    fs.writeFileSync(receiptFile, JSON.stringify(receipt));",
      "  }",
      "  console.log(JSON.stringify(runArchiveIdentityProof({ repo: arg('--checkout'), commit: arg('--commit'),",
      "    work: arg('--work'), version: arg('--version'), receipt: { file: arg('--build-receipt') } },",
      "    files, { deny: [], allow: [], values: [] }, seams.rebuild)));",
      "} else {",
      "  if (mode === 'match') seams.afterScans = (rel, snap) => {",
      "    fs.copyFileSync(empty, path.join(rel, archive));",
      "    fs.copyFileSync(empty, path.join(snap, archive));",
      "  };",
      "  process.exitCode = main(args, seams);",
      "}",
    ].join('\n'));
    if (phaseCase !== undefined) {
      const { createHash } = await import('node:crypto');
      const hash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
      const previousPub = path.join(previous, 'pub');
      git(previousPub, 'remote', 'add', 'origin', previousPub);
      const tag = 'v' + version, mainRef = 'refs/heads/main', releaseRef = 'refs/releases/' + tag;
      const settings = path.join(root, 'settings'), deployment = path.join(settings, '.claude/.library-project');
      const prior = git(previousPub, 'rev-parse', 'HEAD');
      const workFolder = () => {
        const work = fs.mkdtempSync(path.join(root, 'phase-'));
        put(work, 'pub-commit.txt', 'Fixture release notes\n');
        put(work, 'pub-tag.txt', 'Fixture tag notes\n');
        return work;
      };
      const run = (work: string, flags: string[], mode = 'phase-pass', overrides: Record<string, string> = {}, sameBuild = '') => {
        const args = { '--version': version, '--previous': previous, '--checkout': source, '--commit': commit,
          '--work': work, '--library': settings, ...overrides };
        const date = mode === 'phase-different-identity' ? '2004-02-01T00:00:00Z' : '2003-01-01T00:00:00Z';
        const phaseEnv: NodeJS.ProcessEnv = { ...env };
        if (mode === 'phase-path-scanner') {
          delete phaseEnv.DESKPOST_GITLEAKS;
          const pathKey = Object.keys(phaseEnv).find(key => key.toUpperCase() === 'PATH') ?? 'PATH';
          phaseEnv[pathKey] = [scannerPathFolder, phaseEnv[pathKey] ?? ''].join(path.delimiter);
          phaseEnv.ARCHIVE_FIXTURE_MODE = mode;
        }
        return spawnSync(process.execPath, [runner, mode, ...Object.entries(args).flat(), ...flags], {
          cwd: root, env: { ...phaseEnv, PHASE_FIXTURE_BUILD: sameBuild, GIT_AUTHOR_NAME: 'Another', GIT_COMMITTER_NAME: 'Another', GIT_AUTHOR_EMAIL: 'another@example.invalid',
            GIT_COMMITTER_EMAIL: 'another@example.invalid', GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date }, encoding: 'utf8',
        });
      };
      const keep = ['--phase', 'build-and-prove'];
      const proofFile = (work: string) => path.join(work, 'proof-receipt.json');
      const buildFile = (work: string) => path.join(work, 'build-record.json');
      const pubOf = (work: string) => path.join(work, 'pub');
      const refs = (work: string) => git(pubOf(work), 'for-each-ref', '--format=%(refname)', 'refs/tags', 'refs/releases');
      const digest = (work: string) => hash(fs.readFileSync(proofFile(work)));
      const finalize = (anchor: string) => ['--phase', 'finalize', '--receipt-sha256', anchor];
      const noRef = (work: string, got: ReturnType<typeof run>, reason: RegExp) => {
        check(got.status === 1 && reason.test(got.stderr) && !got.stdout.includes('READY:'),
          'release phase refusal: ' + reason + ' ' + got.stdout + got.stderr);
        equal(refs(work), '', 'the refusal leaves neither ref');
      };
      const provedWork = (mode = 'phase-pass') => {
        const work = workFolder(), got = run(work, keep, mode);
        if (got.status !== 0) throw Error(got.stdout + got.stderr);
        return work;
      };
      const roster = (work: string) => fs.readdirSync(work, { recursive: true, withFileTypes: true })
        .filter(entry => entry.isFile()).map(entry => {
          const file = path.join(entry.parentPath, entry.name);
          return [path.relative(work, file), hash(fs.readFileSync(file))];
        }).sort();

      if (phaseCase === 1901 || phaseCase === 1902) {
        const work = workFolder(), pub = pubOf(work), readyFile = path.join(work, 'ready-record.json');
        const prepared = run(work, keep);
        check(prepared.status === 0 && !prepared.stdout.includes('READY:') && !fs.existsSync(readyFile),
          'build-and-prove alone leaves no READY record: ' + prepared.stderr);
        check(['first build', 'rebuild', 'Windows proof', 'Linux proof'].every(step => prepared.stdout.includes('fixture ' + step)),
          'the fixture observes the build, rebuild and both proofs before exercising finalize');
        const anchor = digest(work), flags = finalize(anchor);
        const requireReady = (got: ReturnType<typeof run>) => {
          check(got.status === 0 && got.stdout.includes('READY:'), 'finalize reaches READY: ' + got.stderr);
          check(!/fixture (first build|rebuild|Windows proof|Linux proof)/.test(got.stdout),
            'finalize reuses the proofs without rebuilding or proving again');
          equal(digest(work), anchor, 'the original proof receipt remains anchored');
          const expected = { version, candidate: commit, public_commit: git(pub, 'rev-parse', tag + '^{commit}'),
            release_ref_commit: git(pub, 'rev-parse', releaseRef) };
          same(JSON.parse(fs.readFileSync(readyFile, 'utf8')), expected, 'READY records exactly the verified values');
          return expected;
        };
        const removeRefs = () => {
          git(pub, 'update-ref', '-d', 'refs/tags/' + tag);
          git(pub, 'update-ref', '-d', releaseRef);
        };

        if (phaseCase === 1901) {
          const wrongAnchor = (anchor.startsWith('0') ? '1' : '0') + anchor.slice(1);
          noRef(work, run(work, finalize(wrongAnchor)), /proof receipt.*sha256/i);
          check(!fs.existsSync(readyFile), 'a fresh refusal leaves no READY record');
          const refusedRecovery = run(work, flags);
          requireReady(refusedRecovery);
          fs.unlinkSync(readyFile);
          removeRefs();

          const interrupted = run(work, flags, 'interrupt-before-ref');
          equal(interrupted.status, 42, 'the process stops before the ref transaction');
          equal(refs(work), '', 'the interruption creates neither ref');
          check(!fs.existsSync(readyFile), 'the interruption leaves no READY record');
          requireReady(run(work, flags));
          fs.unlinkSync(readyFile);
          removeRefs();

          for (const [mode, diagnostic] of [['readback-fails', 'read-back failed'], ['record-rename-fails', 'READY record write failed']]) {
            const got = run(work, flags, mode);
            check(got.status === 1 && got.stderr.includes('refs made, ' + diagnostic) && !got.stdout.includes('READY:'),
              mode + ' reports failure after refs were made: ' + got.stderr);
            same(refs(work).split('\n').sort(), [releaseRef, 'refs/tags/' + tag], mode + ' leaves both refs');
            check(!fs.existsSync(readyFile) && !fs.readdirSync(work).some(name => name.startsWith('.ready-record.json-')),
              mode + ' leaves neither a READY record nor a temporary record');
            const commands = 'git update-ref -d refs/tags/' + tag + ' && git update-ref -d ' + releaseRef;
            check(got.stderr.includes(commands), mode + ' prints the two ref-removal commands');
            removeRefs();
            requireReady(run(work, flags));
            fs.unlinkSync(readyFile);
            removeRefs();
          }
        } else {
          const completed = run(work, flags, 'phase-observe-ready');
          const expected = requireReady(completed);
          const observation = 'fixture record before READY ' + JSON.stringify(expected);
          const seen = completed.stdout.indexOf(observation);
          check(seen >= 0 && seen < completed.stdout.indexOf('READY:'), 'the complete record is visible before the READY line');
          const original = fs.readFileSync(readyFile), finalizedRefs = refs(work);
          const refused = run(work, flags);
          check(refused.status === 1 && /already exist/.test(refused.stderr), 'a completed preparation refuses a retry');
          check(fs.readFileSync(readyFile).equals(original), 'the refused retry preserves the record byte for byte');
          equal(refs(work), finalizedRefs, 'the refused retry preserves the release refs');

          fs.unlinkSync(readyFile);
          removeRefs();
          const note = path.join(work, 'pub-tag.txt'), originalNote = fs.readFileSync(note);
          fs.appendFileSync(note, 'changed');
          noRef(work, run(work, flags), /pub-tag\.txt differs/);
          check(!fs.existsSync(readyFile), 'a refused replacement leaves no READY record');
          fs.writeFileSync(note, originalNote);
          same(requireReady(run(work, flags)), expected, 'a successful replacement records the same verified values');
          for (const ref of [tag, releaseRef]) {
            check(!git(pub, 'ls-tree', '-r', '--name-only', ref).split('\n').some(name => path.basename(name) === 'ready-record.json'),
              'READY is absent from the tree at ' + ref);
          }
          check(!fs.readdirSync(pub, { recursive: true, encoding: 'utf8' }).some(name => path.basename(name) === 'ready-record.json'),
            'READY is absent from the public clone');
          for (const folder of ['rel', 'snap']) {
            check(!fs.readdirSync(path.join(work, folder)).includes('ready-record.json'), 'READY is absent from ' + folder);
          }
        }
      }

      if (phaseCase === 1981) {
        const traced = workFolder(), scanRun = run(traced, keep, 'phase-path-scanner');
        check(scanRun.status === 0, '1981: preparation with the PATH scanner fixture succeeds: ' + scanRun.stderr);
        const spawnPrefix = 'fixture scanner spawn ';
        const scannerCalls = scanRun.stdout.split(/\r?\n/).filter(line => line.startsWith(spawnPrefix))
          .map(line => JSON.parse(line.slice(spawnPrefix.length)));
        same(scannerCalls, ['version', 'detect', 'git', 'detect'].map(operation => [operation, pathScanner]),
          '1981: each scanner launch receives the PATH scanner absolute path');
        const scanTerms = { deny: [marker], allow: [], values: [fs.readFileSync(deployment, 'utf8').trim()] };
        const fingerprint = hash(Buffer.from(JSON.stringify([
          scanTerms, fs.realpathSync.native(pathScanner), hash(fs.readFileSync(pathScanner)), '8.30.2',
        ])));
        const scanReceipt = JSON.parse(fs.readFileSync(proofFile(traced), 'utf8'));
        equal(scanReceipt.scanInputs, fingerprint, '1981: the receipt fingerprint binds the scanner used at spawn');

        const work = workFolder(), prepared = run(work, keep);
        check(prepared.status === 0 && prepared.stdout.includes('proof receipt sha256 ' + digest(work)) &&
          !prepared.stdout.includes('READY:') && refs(work) === '', '1981: build-and-prove stops with an anchored receipt before refs');
        const history = JSON.parse(fs.readFileSync(proofFile(work), 'utf8'));
        const original = JSON.parse(fs.readFileSync(buildFile(work), 'utf8'));
        same(history.toolchain, original.result.toolchain, '1981: the receipt binds the recorded toolchain');
        equal(history.proofs.length, 2, '1981: both proof verdicts are recorded');
        check(prepared.stdout.includes('fixture first build') && prepared.stdout.includes('fixture rebuild') &&
          prepared.stdout.includes('fixture Windows proof') && prepared.stdout.includes('fixture Linux proof'), '1981: every build and proof ran');
        const anchor = digest(work), retry = [...keep, '--receipt-sha256', anchor];
        const provedFiles = roster(work);
        const alreadyProved = run(work, retry);
        check(alreadyProved.status === 0 && alreadyProved.stdout.includes('already proved'), '1981: the anchored proved-only retry succeeds');
        same(roster(work), provedFiles, '1981: the proved-only retry leaves all files unchanged');
        const finished = run(work, finalize(digest(work)), 'phase-different-identity');
        check(finished.status === 0 && finished.stdout.includes('READY:') && !finished.stdout.includes('fixture '),
          '1981: finalize reaches READY without building or proving: ' + finished.stderr);
        const finalizedFiles = roster(work), tagRef = 'refs/tags/' + tag;
        const releaseRefs = () => git(pubOf(work), 'for-each-ref', '--format=%(refname) %(objectname)', tagRef, releaseRef);
        const finalizedRefs = releaseRefs();
        for (const flags of [retry, finalize(anchor)]) {
          const refused = run(work, flags);
          check(refused.status === 1 && refused.stderr.includes(tagRef) && refused.stderr.includes(releaseRef) &&
            refused.stderr.includes('already exist(s)') && !refused.stdout.includes('already proved'),
            '1981: ' + flags[1] + ' names the existing release refs: ' + refused.stdout + refused.stderr);
          same(roster(work), finalizedFiles, '1981: the refusal leaves all files unchanged');
          equal(releaseRefs(), finalizedRefs, '1981: the refusal preserves both release refs');
        }
        const combined = workFolder(), implicit = run(combined, [], 'phase-pass', {}, work);
        check(implicit.status === 0 && implicit.stdout.includes('READY:'), '1981: the existing command still reaches READY: ' + implicit.stderr);
        for (const ref of [releaseRef, 'refs/tags/' + tag]) {
          equal(git(pubOf(work), 'rev-parse', ref), git(pubOf(combined), 'rev-parse', ref), '1981: both routes produce the same ref object ' + ref);
        }
        const identity = (ref: string) => git(pubOf(work), 'show', '-s', '--format=%an <%ae> %aI%n%cn <%ce> %cI', ref);
        equal(identity(releaseRef), identity(mainRef), '1981: the release commit copies the public commit identity and dates');
        const tagObject = git(pubOf(work), 'cat-file', 'tag', tag).replaceAll('\r\n', '\n');
        const { name, email, date } = history.publicCommit.committer;
        check(tagObject.includes('\ntagger ' + name + ' <' + email + '> ' + date + '\n') &&
          tagObject.endsWith('\n\nFixture tag notes') && !tagObject.includes('another@example.invalid'),
          '1981: the tag keeps the proved identity, date and note');
        for (const option of [['--dry-run'], ['--built-release', root], ['--build-receipt', proofFile(work)]]) {
          const refused = run(workFolder(), [...keep, ...option]);
          check(refused.status === 1 && /--phase cannot be used/.test(refused.stderr), '1981: phase refuses ' + option[0]);
        }
      }

      if (phaseCase === 1982) {
        const work = provedWork(), anchor = digest(work), pub = pubOf(work);
        const replace = (file: string, changed: Buffer) => {
          const original = fs.readFileSync(file);
          fs.writeFileSync(file, changed);
          return () => fs.writeFileSync(file, original);
        };
        const snap = path.join(work, 'snap'), priorSums = path.join(previous, 'rel/SHA256SUMS');
        for (const [file, reason] of [[proofFile(work), /receipt does not match/], [path.join(work, 'pub-commit.txt'), /pub-commit.txt differs/],
          [path.join(work, 'pub-tag.txt'), /pub-tag.txt differs/], [path.join(snap, 'install.sh'), /install.sh changed/],
          [priorSums, /previous release changed/]] as const) {
          const restore = replace(file, Buffer.from('fixture alternate bytes'));
          noRef(work, run(work, finalize(anchor)), reason);
          restore();
        }
        const denylist = path.join(fixtureHome, '.library/identity-denylist.txt');
        for (const file of [deployment, denylist, scanner]) {
          const change = 'alternate-fixture-scan-input';
          const restore = replace(file, Buffer.from(change + '\n'));
          const got = run(work, finalize(anchor));
          noRef(work, got, /scan inputs changed/);
          check(!got.stderr.includes(change), '1982: changed scan inputs stay private');
          restore();
        }
        const extra = path.join(snap, 'extra.txt');
        fs.writeFileSync(extra, 'extra');
        noRef(work, run(work, finalize(anchor)), /snapshot changed/);
        fs.unlinkSync(extra);
        const removed = path.join(snap, 'install.sh'), held = fs.readFileSync(removed);
        fs.unlinkSync(removed);
        noRef(work, run(work, finalize(anchor)), /snapshot changed/);
        fs.writeFileSync(removed, held);
        noRef(work, run(work, finalize('0'.repeat(64))), /receipt does not match/);
        noRef(work, run(work, finalize(anchor), 'phase-pass', { '--commit': '0'.repeat(40) }), /--commit differs/);
        noRef(work, run(work, finalize(anchor), 'phase-pass', { '--version': '9.9.8' }), /--version differs/);
        const publicHead = git(pub, 'rev-parse', 'HEAD');
        git(pub, 'update-ref', '--no-deref', 'HEAD', publicHead);
        git(pub, 'update-ref', mainRef, prior);
        noRef(work, run(work, finalize(anchor)), /public main/);
        git(pub, 'update-ref', mainRef, publicHead);
        git(pub, 'update-ref', '--no-deref', 'HEAD', prior);
        noRef(work, run(work, finalize(anchor)), /public HEAD/);
        git(pub, 'symbolic-ref', 'HEAD', mainRef);
        git(pub, 'replace', publicHead, prior);
        noRef(work, run(work, finalize(anchor)), /replacement ref/);
        git(pub, 'replace', '-d', publicHead);
        git(source, 'commit', '--allow-empty', '-qm', 'Another candidate');
        noRef(work, run(work, finalize(anchor)), /candidate checkout HEAD/);
        git(source, 'reset', '--hard', commit);
        const copy = path.join(root, 'copy');
        fs.cpSync(work, copy, { recursive: true });
        noRef(copy, run(copy, finalize(anchor)), /recorded destination/);
        const hidden = path.join(work, 'held-pub');
        fs.renameSync(pub, hidden);
        put(pub, '.git', 'gitdir: ../held-pub/.git\n');
        const redirect = run(work, finalize(anchor));
        check(redirect.status === 1 && /redirected/.test(redirect.stderr), '1982: a redirected Git directory refuses');
        fs.unlinkSync(path.join(pub, '.git'));
        fs.rmdirSync(pub);
        fs.renameSync(hidden, pub);
        const nested = run(work, finalize(anchor), 'phase-pass', { '--work': path.join(source, 'work') });
        check(nested.status === 1 && /overlaps the checkout/.test(nested.stderr), '1982: overlap with the candidate refuses');
        const nearPrior = run(work, finalize(anchor), 'phase-pass', { '--work': path.join(previous, 'work') });
        check(nearPrior.status === 1 && /overlaps the previous release/.test(nearPrior.stderr), '1982: overlap with the previous release refuses');
        const changeProof = replace(proofFile(work), Buffer.from('{}'));
        const changeArtifact = replace(removed, Buffer.from('alternate artifact'));
        noRef(work, run(work, finalize(anchor)), /receipt does not match/);
        changeArtifact();
        changeProof();
      }

      if (phaseCase === 1983) {
        const work = provedWork(), pub = pubOf(work), anchor = digest(work);
        const hook = path.join(pub, '.git/hooks/reference-transaction');
        const hookMarker = path.join(pub, '.git/hook-marker');
        put(pub, '.git/hooks/reference-transaction', '#!/bin/sh\nprintf invoked > "' +
          hookMarker.split(path.sep).join('/') + '"\nexit 1\n');
        fs.chmodSync(hook, 0o755);
        const racing = run(work, finalize(anchor), 'move-main');
        noRef(work, racing, /git update-ref failed/);
        const original = JSON.parse(fs.readFileSync(proofFile(work), 'utf8'));
        git(pub, '-c', 'core.hooksPath=/dev/null', 'update-ref', mainRef, original.publicCommit.id, prior);
        const lookupProbe = path.join(pub, 'git.exe');
        if (process.platform === 'win32') fs.writeFileSync(lookupProbe, '');
        const withDefaultHook = run(work, finalize(anchor));
        if (process.platform === 'win32') fs.unlinkSync(lookupProbe);
        check(withDefaultHook.status === 0 && withDefaultHook.stdout.includes('READY:') && !fs.existsSync(hookMarker),
          '1983: the default hook does not run during a successful transaction: ' + withDefaultHook.stderr);
        for (const ref of ['refs/tags/' + tag, releaseRef]) git(pub, '-c', 'core.hooksPath=/dev/null', 'update-ref', '-d', ref);
        fs.unlinkSync(hook);
        const inertHook = path.join(pub, 'configured-hooks/reference-transaction');
        put(pub, 'configured-hooks/reference-transaction', '#!/bin/sh\nexit 1\n');
        fs.chmodSync(inertHook, 0o755);
        git(pub, 'config', 'core.hooksPath', path.dirname(inertHook));
        git(pub, 'config', 'user.name', 'Different Configured Author');
        git(pub, 'config', 'commit.gpgSign', 'true');
        const got = run(work, finalize(anchor));
        check(got.status === 0 && got.stdout.includes('READY:'), '1983: local hook and configuration cannot change finalize: ' + got.stderr);
        check(!git(pub, 'cat-file', 'commit', releaseRef).includes('Different Configured Author'), '1983: local identity was ignored');
      }

      if (phaseCase === 1984) {
        const work = workFolder(), failed = run(work, keep, 'phase-fail');
        check(failed.status === 1 && fs.existsSync(buildFile(work)) && !fs.existsSync(proofFile(work)),
          '1984: a failed proof leaves the build record and no proof receipt');
        const history = JSON.parse(fs.readFileSync(buildFile(work), 'utf8'));
        history.result.byte_audit = marker;
        fs.writeFileSync(buildFile(work), JSON.stringify(history));
        const retry = run(work, keep);
        check(retry.status === 0 && /build reused/.test(retry.stdout) && !/fixture first build/.test(retry.stdout) &&
          ["fixture rebuild", "fixture Windows proof", "fixture Linux proof"].every(line => retry.stdout.includes(line)) &&
          retry.stdout.includes('attempt-'), '1984: resume reuses the build and runs the proofs in fresh folders: ' + retry.stdout + retry.stderr);
        check(!(retry.stdout + retry.stderr).includes(marker), '1984: resumed build history cannot print private text');
        const before = roster(work), anchor = digest(work);
        const already = run(work, [...keep, '--receipt-sha256', anchor]);
        check(already.status === 0 && /already proved/.test(already.stdout), '1984: the external anchor verifies a completed folder');
        same(roster(work), before, '1984: already proved changes no bytes');
        noRef(work, run(work, keep), /external --receipt-sha256/);
        noRef(work, run(work, [...keep, '--receipt-sha256', '1'.repeat(64)]), /receipt does not match/);
        put(work, 'pub-tag.txt', 'changed\n');
        noRef(work, run(work, [...keep, '--receipt-sha256', anchor]), /pub-tag.txt differs/);

        const unfinished = workFolder();
        equal(run(unfinished, keep, 'phase-fail').status, 1, '1984: a second unfinished fixture reaches the proof');
        const original = fs.readFileSync(buildFile(unfinished));
        fs.writeFileSync(buildFile(unfinished), '{}');
        let unchanged = roster(unfinished);
        noRef(unfinished, run(unfinished, keep), /build record.*start a fresh preparation/);
        same(roster(unfinished), unchanged, '1984: an invalid build record leaves the folder untouched');
        fs.writeFileSync(buildFile(unfinished), original);
        const wrongToolchain = JSON.parse(original.toString('utf8'));
        wrongToolchain.result.toolchain.node = 'fixture alternate Node version';
        fs.writeFileSync(buildFile(unfinished), JSON.stringify(wrongToolchain));
        unchanged = roster(unfinished);
        noRef(unfinished, run(unfinished, keep), /toolchain.*start a fresh preparation/);
        same(roster(unfinished), unchanged, '1984: an unverifiable toolchain leaves the folder untouched');
        fs.writeFileSync(buildFile(unfinished), original);
        const pub = pubOf(unfinished), head = git(pub, 'rev-parse', 'HEAD'), tree = git(pub, 'rev-parse', 'HEAD^{tree}');
        const wrongParent = git(pub, 'commit-tree', tree, '-p', head, '-F', path.join(unfinished, 'pub-commit.txt'));
        git(pub, 'update-ref', mainRef, wrongParent, head);
        unchanged = roster(unfinished);
        noRef(unfinished, run(unfinished, keep), /parent.*start a fresh preparation/);
        same(roster(unfinished), unchanged, '1984: a parent mismatch leaves the folder untouched');
      }

      if (phaseCase === 1985) {
        const dry = workFolder(), rehearsal = run(dry, ['--dry-run']);
        check(rehearsal.status === 0 && rehearsal.stdout.trimEnd().endsWith('dry run complete: every check passed; no tag or release ref was made'),
          '1985: dry run keeps its completion line: ' + rehearsal.stderr);
        check(!fs.existsSync(proofFile(dry)) && !fs.existsSync(buildFile(dry)), '1985: dry run writes neither record');
        noRef(dry, run(dry, finalize('0'.repeat(64))), /no proof receipt/);
        const sums = path.join(previous, 'rel/SHA256SUMS'), original = fs.readFileSync(sums);
        const work = provedWork('phase-previous-change'), anchor = digest(work);
        const saved = JSON.parse(fs.readFileSync(proofFile(work), 'utf8'));
        equal(saved.previousFiles.SHA256SUMS, hash(original), '1985: the manifest comes from the buffers the runners were given');
        noRef(work, run(work, finalize(anchor)), /previous release changed/);
        fs.writeFileSync(sums, original);
        const got = run(work, finalize(anchor), 'readback-fails');
        check(got.status === 1 && /refs made, read-back failed/.test(got.stderr) && refs(work).includes(releaseRef),
          '1985: a read-back failure preserves the distinct outcome');
        const unchanged = roster(work), again = run(work, finalize(anchor));
        check(again.status === 1 && /already exist/.test(again.stderr), '1985: a second finalization refuses to replace refs');
        same(roster(work), unchanged, '1985: a repeated finalization changes no bytes');
      }
      return;
    }
    const build = launch(path.join(PROGRAM_ROOT, 'tools/build-release.ts'),
      ['--source-root', source, '--destination', built, '--bun', fs.realpathSync.native(process.execPath), '--target', targets.join(','), '--json']);
    if (build.status !== 0) throw Error('1979: fixture build failed: ' + build.stderr);
    const receipt = JSON.parse(build.stdout);
    equal(receipt.source_commit, commit, '1979: the build receipt names the source commit');
    same(receipt.targets, targets, '1979: the build receipt lists all targets');
    same(receipt.toolchain, { node: process.version, bun: '1.4.4' }, '1979: the build records the toolchain');
    equal(fs.readdirSync(built).length, 10, '1979: the receipt is separate from the ten release files');
    const run = (mode: string, saved: unknown) => {
      const work = fs.mkdtempSync(path.join(root, 'work-'));
      put(work, 'pub-commit.txt', 'Fixture release notes\n');
      if (saved !== undefined) fs.writeFileSync(receiptFile, JSON.stringify(saved));
      const got = launch(runner, [mode, '--dry-run', '--version', version, '--previous', previous, '--checkout', source, '--commit',
        commit, '--work', work, '--built-release', built, '--library', path.join(root, 'settings'),
        ...(saved === undefined ? [] : ['--build-receipt', receiptFile])], mode);
      return { ...got, work };
    };
    for (const [mode, detail] of [
      ['missing-judged', 'win-x64 executable is missing from the judged archive'],
      ['missing-rebuilt', 'win-x64 executable is missing from the rebuilt archive'],
    ] as const) {
      const got = run(mode, receipt);
      if (got.status !== 0) throw Error('1979: direct proof failed to run: ' + got.stderr);
      same(JSON.parse(got.stdout), { name: 'archive-identity', status: 'failed', detail }, '1979: ' + mode);
    }
    for (const [mode, saved, status, detail] of [
      ['missing', undefined, 'missing', 'pass --build-receipt with --built-release'],
      ['legacy', { ...receipt, toolchain: undefined }, 'missing', 'the build receipt has no complete Node and Bun toolchain'],
      ['node', { ...receipt, toolchain: { ...receipt.toolchain, node: 'v24.0.0-fixture' } }, 'missing',
        'the current Node version differs from the build receipt'],
      ['bun', { ...receipt, toolchain: { ...receipt.toolchain, bun: '1.4.5' } }, 'missing',
        'the current Bun version differs from the build receipt'],
      ['other-build', { ...receipt, archives: [{ ...receipt.archives[0], sha256: '0'.repeat(64) }, ...receipt.archives.slice(1)] },
        'missing', 'the build receipt does not describe the judged archives'],
      ['missing-archive-row', { ...receipt, archives: receipt.archives.slice(1) },
        'missing', 'the build receipt does not describe the judged archives'],
      ['differ', receipt, 'failed', 'linux-arm64 executable, first difference at byte 3'],
      ['omit', receipt, 'failed', 'the rebuild did not complete with a usable build receipt'],
      ['private', receipt, 'failed', 'the rebuild did not complete with a usable build receipt'],
    ] as const) {
      const got = run(mode, saved);
      check(got.status === 1 && got.stdout.includes('proof archive-identity: ' + status + ' (' + detail + ')') &&
        got.stdout.includes('proof built-release: passed') && !/READY|dry run complete/.test(got.stdout) &&
        got.stderr.includes('not ready: 1 required proof(s) missing or partial: archive-identity'),
      '1979: ' + mode + ' vetoes preparation: ' + got.stdout + got.stderr);
      if (status === 'missing') check(!fs.existsSync(path.join(got.work, 'rebuild')), '1979: ' + mode + ' leaves no rebuild');
      check(!(got.stdout + got.stderr).includes(marker), '1979: rebuild output stays private');
    }
    const match = run('match', receipt);
    check(match.status === 0 && match.stdout.includes('proof archive-identity: passed (matched the judged executables for ' +
      targets.join(', ') + ')') && match.stdout.includes('proof built-release: passed'), '1979: both proofs pass: ' + match.stdout + match.stderr);
    equal(match.stdout.trimEnd().split(/\r?\n/).at(-1), 'dry run complete: every check passed; no tag or release ref was made',
      '1979: exact completion line');
    equal(git(path.join(match.work, 'pub'), 'for-each-ref', 'refs/tags', 'refs/releases'), '', '1979: dry run creates no release refs');
    equal(git(path.join(match.work, 'rebuild/src'), 'rev-parse', 'HEAD'), commit, '1979: rebuild uses the reviewed commit');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

// --- 1981. One command or two phases produce the same verified refs. ---
async function section1981(): Promise<void> {
  await section1979(1981);
}

// --- 1982. Finalize refuses changed inputs and destinations. ---
async function section1982(): Promise<void> {
  await section1979(1982);
}

// --- 1983. Finalize ignores local hooks and fixes main in the ref transaction. ---
async function section1983(): Promise<void> {
  await section1979(1983);
}

// --- 1984. Preparation reuses only supported builds and anchored proofs. ---
async function section1984(): Promise<void> {
  await section1979(1984);
}

// --- 1985. The receipt binds the previous proof bytes, and finalization has a distinct read-back outcome. ---
async function section1985(): Promise<void> {
  await section1979(1985);
}

async function withKickoffSearchFixture(test: (fixture: {
  put(file: string, content: string | Buffer): void;
  git(...args: string[]): string;
  run(text: string, u2Tip?: string, useRepoEnv?: boolean, subfolder?: string): { status: number | null; stdout: string; stderr: string };
}) => void): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const { repositoryNeutralEnv } = await import('../../src/gitenv.ts');
  const { childEnv } = await import('../gate-env.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'c226-kickoff-'));
  try {
    const repo = path.join(root, 'repo');
    const page = path.join(root, 'fixture.md');
    const gate = path.join(root, 'gate');
    fs.mkdirSync(repo);
    fs.mkdirSync(gate);
    const env = repositoryNeutralEnv({ ...childEnv(), DESKPOST_GATE_DIR: gate, GIT_CONFIG_NOSYSTEM: '1',
      GIT_CONFIG_GLOBAL: path.join(root, 'no-global-config') });
    const git = (...args: string[]) => {
      const result = spawnSync('git', ['-C', repo, ...args], { env, encoding: 'utf8', timeout: 30_000 });
      if (result.status !== 0) throw Error('git ' + args.join(' ') + ': ' + (result.error?.message || result.stderr));
      return result.stdout.trim();
    };
    git('init', '-q');
    git('config', 'user.name', 'Fixture');
    git('config', 'user.email', 'fixture@example.invalid');
    git('config', 'core.autocrlf', 'false');
    const put = (file: string, content: string | Buffer) => {
      const target = path.join(repo, file);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, content);
    };
    const run = (text: string, u2Tip?: string, useRepoEnv = false, subfolder = '') => {
      const gateDir = u2Tip ? gate : path.join(root, 'slots-off');
      const selectedRepo = path.join(repo, subfolder);
      if (u2Tip) fs.writeFileSync(path.join(gate, 'slots'), JSON.stringify({ slots: 1, u2Tip }));
      fs.writeFileSync(page, text);
      const result = spawnSync(process.execPath, [path.join(PROGRAM_ROOT, 'tools/kickoff-check.mts'), page,
        ...(useRepoEnv ? [] : ['--repo', selectedRepo])], {
        env: { ...env, DESKPOST_GATE_DIR: gateDir, DESKPOST_KICKOFF_TEST_REPOSITORY: useRepoEnv ? selectedRepo : undefined },
        encoding: 'utf8', timeout: 30_000,
      });
      if (result.error) throw result.error;
      return result;
    };
    test({ put, git, run });
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

function kickoffSearchPage(base: string, owns: string[], fields: string): string {
  return '# c226 kickoff: fixture\n' +
    'Base as committed at \x60' + base + '\x60. Branch \x60int/c226\x60.\n' +
    'TRAIN: fixture\nWHY NOW: fixture\nOWNS PATHS:\n' + owns.map(file => '- \x60' + file + '\x60').join('\n') +
    '\nSTAY OUT OF: none\nROWS:\n1. Retire a file.\n' + fields +
    '   Done when: settled.\nCHARTER: fixture\nCLOSE: finish.\n**Stop.**\n';
}

// --- 1993. Tracked mentions at the base require Files or a History reason. ---
async function section1993(): Promise<void> {
  await withKickoffSearchFixture(({ put, git, run }) => {
    const old = 'tools/section-times.mts';
    const adr = 'docs/adr/0092-bounded-commit-hooks-share-three-gate-slots.md';
    const archive = 'docs/past use.md';
    const live = 'docs/work/live.md';
    put(old, '// command: ' + old + '\n');
    put(adr, '\n'.repeat(25) + 'node ' + old + ' write result.json\n');
    put(archive, 'Previous release ran ' + old + '\n');
    put(live, ('Run ' + old + '\n').repeat(1_000));
    git('add', '.');
    git('commit', '-qm', 'Fixture base');
    const base = git('rev-parse', 'HEAD');
    const deleted = '   Deletes: \x60' + old + '\x60\n';
    const history = '   History: \x60' + archive + '\x60: Records a previous release.\n';
    const owns = [old, 'docs/work/**', 'tools/INVENTORY.md'];
    const draft = (owned: string[], files: string[], extra = '') => kickoffSearchPage(base, owned,
      deleted + '   Files: ' + files.map(file => '\x60' + file + '\x60').join(', ') + '\n' + extra);
    const unsettledAdr = run(draft(owns, [old, live], history));
    equal(unsettledAdr.status, 1, '1993: a live ADR reference refuses the deletion');
    check(unsettledAdr.stdout.includes('still appears at ' + adr + ':26'), '1993: prints the ADR and line 26: ' + unsettledAdr.stdout);
    const ownAdr = [...owns, adr];
    const settled = run(draft(ownAdr, [old, adr, live], history));
    equal(settled.status, 0, '1993: an owned ADR in Files and an archive with a History reason pass: ' + settled.stdout + settled.stderr);
    const noHistory = run(draft(ownAdr, [old, adr, live]));
    equal(noHistory.status, 1, '1993: the historical reference refuses without a History reason');
    check(noHistory.stdout.includes('still appears at ' + archive + ':1'), '1993: prints the historical file with a space and its line');
    const broadOwns = run(draft(ownAdr, [old, adr], history));
    equal(broadOwns.status, 1, '1993: broad OWNS alone cannot settle a tracked mention');
    check(broadOwns.stdout.includes('still appears at ' + live + ':1'), '1993: names the owned file omitted from Files');
    check(broadOwns.stdout.includes('still appears at ' + live + ':1000;'), '1993: prints the reference at the end of a long piped verdict');
    const self = run(draft(ownAdr, [adr, live], history));
    equal(self.status, 1, '1993: the retiring file has no automatic exemption');
    check(self.stdout.includes('still appears at ' + old + ':1'), '1993: the retiring file must also be settled');
    git('config', 'color.grep', 'always');
    const subfolder = run(draft(owns, [old, live], history), undefined, false, 'tools');
    equal(subfolder.status, 1, '1993: a nested repo argument still checks the entire checkout');
    check(subfolder.stdout.includes('still appears at ' + adr + ':26') && !subfolder.stdout.includes('\x1b'),
      '1993: names the reference outside the selected directory without configured Git colors');
  });
}

// --- 1994. Search uses the pinned tree, skips binary blobs, and refuses Git failures. ---
async function section1994(): Promise<void> {
  await withKickoffSearchFixture(({ put, git, run }) => {
    const old = 'tools/section-times.mts';
    const empty = 'tools/superseded.mts';
    const inventory = 'tools/INVENTORY.md';
    const laterTool = 'tools/c265-later.mts';
    const workingTool = 'tools/c265-worktree.mts';
    const mappedTool = 'tools/c265-base-mapped.mts';
    const mainRunner = 'kernel/test/selftest.ts';
    const laneRunner = 'kernel/test/lanes/hubs-and-letters.ts';
    const runnerSection = (n: number) => 'async function section' + n + '() {\n}\nif (selected(' + n + ')) await section' + n + '();\n';
    put(old, '// ' + old + '\n');
    put(empty, 'export {};\n');
    put('attachment.bin', Buffer.from('\0' + old + '\n'));
    put(mainRunner, runnerSection(555));
    put(laneRunner, runnerSection(1481));
    put('tools/check-map.json', JSON.stringify({ schema: 1, paths: [
      { pattern: '^tools/c265-base-mapped[.]mts$', sections: [555], checks: [] },
    ] }));
    git('add', '.');
    git('commit', '-qm', 'Fixture base');
    const base = git('rev-parse', 'HEAD');
    put('after-base.md', old + '\n');
    put(laterTool, 'export {};\n');
    put('tools/check-map.json', JSON.stringify({ schema: 1, paths: [] }));
    put(laneRunner, runnerSection(1481) + runnerSection(1482));
    git('add', '.');
    git('commit', '-qm', 'Later commit');
    put('worktree-only.md', old + '\n');
    put(workingTool, 'export {};\n');
    const owns = [old, empty, inventory];
    const files = '   Files: \x60' + old + '\x60, \x60' + empty + '\x60\n';
    const deletes = '   Deletes: \x60' + old + '\x60, \x60' + empty + '\x60\n';
    const page = kickoffSearchPage(base, owns, files + deletes);
    const result = run(page, undefined, true);
    equal(result.status, 0, '1994: slots off still searches the base, skips binary, later commit and worktree-only mentions: ' + result.stdout + result.stderr);
    check(!result.stdout.includes('tracked mentions were not searched'), '1994: Git exit 1 for the second file means a completed search');
    const later = run(page.replace(base, git('rev-parse', 'HEAD')));
    equal(later.status, 1, '1994: the later commit refuses if it is the page base');
    check(later.stdout.includes('still appears at after-base.md:1'), '1994: reports the later reference only at that base');
    const noDeletes = run(kickoffSearchPage('0'.repeat(40), owns, files));
    equal(noDeletes.status, 0, '1994: pages without Deletes still pass without Git base validation when slots are off');
    check(noDeletes.stdout.endsWith('is complete (7 sections, TRAIN, WHY NOW, OWNS PATHS, STAY OUT OF, ROWS, CHARTER, CLOSE; every row has "Done when:").\n'),
      '1994: the existing no-deletion verdict is preserved: ' + noDeletes.stdout + noDeletes.stderr);
    const badBase = run(page.replace(base, '0'.repeat(40)));
    equal(badBase.status, 1, '1994: a missing base refuses');
    check(badBase.stderr.includes('git -C ') && badBase.stderr.includes('cat-file -e ' + '0'.repeat(40) + ':' + old),
      '1994: identifies the failing Git command: ' + badBase.stderr);
    const missing = 'tools/missing.mts';
    const missingFile = run(kickoffSearchPage(base, [missing], '   Deletes: \x60' + missing + '\x60\n'));
    equal(missingFile.status, 1, '1994: a path missing at the base refuses');
    check(missingFile.stderr.includes('cannot verify ' + missing + ' at base ' + base) &&
      missingFile.stderr.includes('cat-file -e ' + base + ':' + missing), '1994: prints the missing path, base and Git command');
    const invalid = run(kickoffSearchPage(base, owns,
      files + deletes.replace('\x60tools/superseded.mts', '\x60tools/superseded\0.mts')));
    equal(invalid.status, 1, '1994: a NUL in one of several paths refuses the page');
    check(invalid.stderr.includes('invalid Git path') && invalid.stderr.includes('superseded\\u0000.mts'),
      '1994: reports the invalid character without writing a NUL to the terminal');
    const sections = '   Run \x60LIBRARY_SELFTEST_SECTIONS=555,1481,1482,1483 node kernel/test/selftest.ts\x60.\n';
    for (const [revision, missingSections] of [[base, [1482, 1483]], [git('rev-parse', 'HEAD'), [1483]]] as const) {
      const selected = run(kickoffSearchPage(revision, [empty], sections), undefined, false, 'tools');
      equal(selected.status, 0, '1994: section warnings alone exit zero: ' + selected.stdout + selected.stderr);
      same([...selected.stdout.matchAll(/Self-test selection names section (\d+), which is missing at the base/g)]
        .map(match => Number(match[1])), missingSections, '1994: real wrapper checks all requested sections in the stated tree');
    }
    const skipped = run(kickoffSearchPage('0'.repeat(40), [empty], sections));
    equal(skipped.status, 0, '1994: unavailable section facts keep the form verdict');
    check(skipped.stderr.includes('self-test section existence check skipped'), '1994: unavailable section facts are reported');
    for (const file of [laterTool, workingTool]) {
      const added = run(kickoffSearchPage(base, [file], '   Files: \x60' + file + '\x60\n'), undefined, true);
      equal(added.status, 1, '1994: file absent at base is an addition: ' + added.stdout + added.stderr);
      check(added.stdout.includes('tool addition ' + file + ' requires ' + inventory)
        && added.stdout.includes('unmapped tool addition ' + file + ' requires tools/check-map.json'),
        '1994: new tool names the inventory and mapping ownership');
    }
    const mappedFiles = '   Files: \x60' + mappedTool + '\x60\n';
    const mapped = run(kickoffSearchPage(base, [mappedTool, inventory], mappedFiles));
    equal(mapped.status, 0, '1994: a new tool mapped at the selected base passes: ' + mapped.stdout + mapped.stderr);
    const unmapped = run(kickoffSearchPage(git('rev-parse', 'HEAD'), [mappedTool, inventory], mappedFiles));
    equal(unmapped.status, 1, '1994: a new tool unmapped at the selected base refuses');
    check(unmapped.stdout.includes('unmapped tool addition ' + mappedTool + ' requires tools/check-map.json'),
      '1994: refusal names the missing map ownership: ' + unmapped.stdout + unmapped.stderr);
    const remove = run(kickoffSearchPage(base, [old, empty], files + deletes));
    equal(remove.status, 1, '1994: tracked deletion without inventory ownership refuses');
    check(remove.stdout.includes('tool deletion ' + old + ' requires ' + inventory), '1994: deletion names inventory ownership');
    const edit = run(kickoffSearchPage(base, [old, empty], files));
    equal(edit.status, 0, '1994: a tracked tool edit needs no inventory ownership: ' + edit.stdout + edit.stderr);
  });
}

// --- 1995. The source checker uses the first real TRAIN heading to delimit the header. ---
async function section1995(): Promise<void> {
  await withKickoffSearchFixture(({ put, git, run }) => {
    const old = 'tools/section-times.mts';
    put(old, 'export {};\n');
    git('add', '.');
    git('commit', '-qm', 'Fixture base');
    const base = git('rev-parse', 'HEAD');
    const page = kickoffSearchPage(base, [old, 'tools/INVENTORY.md'], '   Deletes: \x60' + old + '\x60\n');
    const fence = '\x60\x60\x60text\nTRAIN: quoted example\n\x60\x60\x60\n';
    const withExample = (text: string) => text.replace('Base as committed at ', fence + 'Base as committed at ');
    for (const u2Tip of [undefined, base]) {
      const label = u2Tip ? 'slots on' : 'slots off';
      const plain = run(page, u2Tip);
      const quoted = run(withExample(page), u2Tip);
      equal(plain.status, 0, '1995: plain header passes with ' + label);
      same([quoted.status, quoted.stdout, quoted.stderr], [plain.status, plain.stdout, plain.stderr],
        '1995: fenced TRAIN example preserves the base and branch verdict with ' + label);
      const wrongBranch = page.replace('int/c226', 'int/c225');
      const wrongPlain = run(wrongBranch, u2Tip);
      const wrongQuoted = run(withExample(wrongBranch), u2Tip);
      check(wrongPlain.status === 1 && wrongPlain.stdout.includes('BRANCH: header names int/c225'),
        '1995: plain header reports a branch owned by a different Kickoff with ' + label);
      same([wrongQuoted.status, wrongQuoted.stdout, wrongQuoted.stderr], [wrongPlain.status, wrongPlain.stdout, wrongPlain.stderr],
        '1995: fenced TRAIN example preserves the wrong-branch refusal with ' + label);
      const onlyQuoted = run(withExample(page).replace('TRAIN: fixture\n', '').replace(/^   Deletes:.*\n/m, ''), u2Tip);
      check(onlyQuoted.status === 1 && onlyQuoted.stdout.includes('missing sections: TRAIN'),
        '1995: TRAIN in a fence alone is still refused with ' + label + ': ' + onlyQuoted.stdout + onlyQuoted.stderr);
    }
    put('after-base.md', old + '\n');
    git('add', '.');
    git('commit', '-qm', 'Later commit');
    const later = git('rev-parse', 'HEAD');
    const oldBase = run(withExample(page), later);
    check(oldBase.status === 1 && oldBase.stdout.includes('is before recorded U2'),
      '1995: the on fixture enforces slot ancestry in a page with the fenced example');
    const withQuotedBase = (realBase: string, quotedBase: string) =>
      withExample(page.replace(base, realBase)).replace('TRAIN: quoted example\n',
        'TRAIN: quoted example\nBase as committed at \x60' + quotedBase + '\x60.\n');
    const laterReal = run(withQuotedBase(later, base));
    equal(laterReal.status, 1, '1995: an older quoted base cannot hide a live reference at the real base');
    check(laterReal.stdout.includes('still appears at after-base.md:1'),
      '1995: reports the file and line at the real base: ' + laterReal.stdout + laterReal.stderr);
    const olderReal = run(withQuotedBase(base, later));
    equal(olderReal.status, 0, '1995: a newer quoted base cannot add a reference at the older real base: ' +
      olderReal.stdout + olderReal.stderr);
    const laterWithSlots = run(withQuotedBase(later, base), later);
    check(laterWithSlots.status === 1 && laterWithSlots.stdout.includes('still appears at after-base.md:1') &&
      !laterWithSlots.stdout.includes('is before recorded U2'),
      '1995: the real newer base also passes the slot ancestry check');
    const branchInFence = run(withExample(page).replace('TRAIN: quoted example\n', 'TRAIN: quoted example\nint/c225\n'));
    equal(branchInFence.status, 0, '1995: a branch inside the fence is ignored: ' + branchInFence.stdout);
    const branchOnMarker = run(withExample(page).replace('\x60\x60\x60\nBase', '\x60\x60\x60 int/c225\nBase'));
    equal(branchOnMarker.status, 0, '1995: a branch on the closing fence line is ignored: ' + branchOnMarker.stdout);
  });
}

// --- 1903. The runner records each section's V8 coverage only when asked (kickoffs/s259 row 1). ---
async function section1903(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const runner = await import('../run-parallel.ts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1903-'));
  const request = runner.COVERAGE_REQUEST;
  const saved = process.env[request];
  try {
    equal(request, 'DESKPOST_RECORD_COVERAGE', '1903: the request is DESKPOST_RECORD_COVERAGE');
    // In process: the request adds NODE_V8_COVERAGE in the section's own folder and nothing else.
    const folder = (name: string) => { const made = path.join(root, name); fs.mkdirSync(made); return made; };
    const environments: Record<string, NodeJS.ProcessEnv> = {};
    const folders: Record<string, string> = {};
    for (const [name, value, section] of [['absent', undefined, 7], ['empty', '', 7], ['asked', '1', 7], ['whole', '1', 'whole']] as const) {
      if (value === undefined) delete process.env[request]; else process.env[request] = value;
      folders[name] = folder(name);
      environments[name] = runner.sectionEnvironment(section, folders[name]!);
    }
    if (saved === undefined) delete process.env[request]; else process.env[request] = saved;
    const inherited = process.env['NODE_V8_COVERAGE'];
    const plain = (name: string) => {
      const env = { ...environments[name] };
      delete env['NODE_V8_COVERAGE'];
      return JSON.stringify(Object.entries(env).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => [key, String(value).split(folders[name]!).join('<folder>')]));
    };
    check(Object.values(environments).every(env => !(request in env)), '1903: the request never reaches a section');
    equal(environments['absent']!['NODE_V8_COVERAGE'], inherited, '1903: without the request NODE_V8_COVERAGE is what the runner inherited');
    equal(environments['empty']!['NODE_V8_COVERAGE'], inherited, '1903: an empty request is no request');
    equal(environments['asked']!['NODE_V8_COVERAGE'], path.join(folders['asked']!, runner.COVERAGE_FOLDER), '1903: the request points NODE_V8_COVERAGE into the section folder');
    equal(environments['whole']!['NODE_V8_COVERAGE'], inherited, '1903: a whole run records nothing of its own');
    equal(plain('empty'), plain('absent'), '1903: an empty request leaves the section environment as it was');
    equal(plain('asked'), plain('absent'), '1903: the request changes nothing but NODE_V8_COVERAGE');

    // A two-section run: with the request each section folder holds coverage for the section and its child; without, none.
    const suite = path.join(root, 'suite.mjs');
    fs.writeFileSync(suite, [
      "import fs from 'node:fs'; import { spawnSync } from 'node:child_process';",
      'const selected = n => Number(process.env.LIBRARY_SELFTEST_SECTIONS) === n;',
      'const run = n => {',
      `  fs.writeFileSync(${JSON.stringify(root)} + '/env-' + process.env.RUN_NAME + '-' + n + '.json', JSON.stringify({ coverage: process.env.NODE_V8_COVERAGE ?? null, request: process.env.${request} ?? null }));`,
      "  const child = spawnSync(process.execPath, ['-e', '1'], { stdio: 'ignore' });",
      "  console.log(child.status === 0 ? 'kernel self-test passed (1 checks).' : 'kernel self-test FAILED (1 of 1): child');",
      '};',
      'if (selected(1)) run(1);',
      'if (selected(2)) run(2);',
      '',
    ].join('\n'));
    for (const asked of [true, false]) {
      const name = asked ? 'on' : 'off';
      const env: NodeJS.ProcessEnv = { ...process.env, LIBRARY_SELFTEST_SECTIONS: '1,2', RUN_NAME: name };
      if (asked) env[request] = '1'; else delete env[request];
      const ran = spawnSync(process.execPath, [path.join(HERE, 'run-parallel.ts'), '--suite', suite, '--workers', '2', '--keep-logs'], { env, encoding: 'utf8', timeout: 120_000, windowsHide: true });
      equal(ran.status, 0, `1903: the ${name} run passes: ${ran.stdout}${ran.stderr}`);
      const runFolder = /^runner log: (.+)$/m.exec(ran.stdout)?.[1]?.trim() ?? '';
      for (const section of [1, 2]) {
        const coverage = path.join(runFolder, String(section), runner.COVERAGE_FOLDER);
        const seen = JSON.parse(fs.readFileSync(path.join(root, `env-${name}-${section}.json`), 'utf8')) as { coverage: string | null; request: string | null };
        equal(seen.request, null, `1903: the ${name} run's section ${section} does not see the request`);
        if (asked) {
          equal(seen.coverage, coverage, `1903: section ${section} writes coverage into its own folder`);
          const reports = fs.existsSync(coverage) ? fs.readdirSync(coverage).filter(file => /^coverage-.*\.json$/.test(file)) : [];
          check(reports.length >= 2, `1903: section ${section}'s folder holds coverage for the section and its child: ${reports.join(', ')}`);
        } else {
          equal(seen.coverage, inherited ?? null, `1903: without the request section ${section} gets no coverage folder of its own`);
          check(!fs.existsSync(coverage), `1903: without the request section ${section}'s folder holds no coverage`);
        }
      }
      if (runFolder) fs.rmSync(runFolder, { recursive: true, force: true });
    }
  } catch (error) { failures.push(`section 1903 stopped early: ${(error as Error).message}`); }
  finally {
    if (saved === undefined) delete process.env[request]; else process.env[request] = saved;
    fs.rmSync(root, { recursive: true, force: true });
  }
}

// --- 1904. The coverage map from a kept run folder, its unrecorded sections, and the log block (kickoffs/s259 row 1). ---
async function section1904(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const { pathToFileURL } = await import('node:url');
  const { repositoryNeutralEnv } = await import('../../src/gitenv.ts');
  const tool = path.join(PROGRAM_ROOT, 'tools', 'coverage-map.mts');
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1904-')));
  const repo = path.join(root, 'repo');
  try {
    const put = (file: string, text: string) => { fs.mkdirSync(path.dirname(path.join(repo, file)), { recursive: true }); fs.writeFileSync(path.join(repo, file), text); };
    const git = (...args: string[]) => {
      const ran = spawnSync('git', args, { cwd: repo, env: repositoryNeutralEnv(), encoding: 'utf8', windowsHide: true, timeout: 60_000 });
      if (ran.status !== 0) throw Error(`git ${args.join(' ')}: ${ran.stderr}`);
      return ran.stdout.trim();
    };
    const map = (args: string[]) => spawnSync(process.execPath, [tool, ...args], { env: repositoryNeutralEnv(), encoding: 'utf8', windowsHide: true, timeout: 120_000 });
    put('src/a.mjs', "import { b } from './b.mjs';\nexport function a() { return b() + 1; }\n");
    put('src/b.mjs', 'export function b() { return 1; }\n');
    put('src/child.mjs', "import './untracked.mjs';\nprocess.stdout.write('child ran');\n");
    // The negative control: a launch with a timeout and a kill in a function that never runs, in a file that does.
    put('src/risky.mjs', "import { spawn } from 'node:child_process';\nexport function safe() { return 2; }\n"
      + "export function never() {\n  const child = spawn(process.execPath, ['-e', '1'], { timeout: 5 });\n  child.kill('SIGKILL');\n}\n");
    put('kernel/test/section-covers.json', JSON.stringify({ schema: 1, about: 'fixture', sections: { 2: ['kernel/src/child.ts'] }, wholeTreeSections: [5] }));
    put('suite.mjs', [
      "import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { spawn, spawnSync } from 'node:child_process';",
      "import { a } from './src/a.mjs'; import { safe, never } from './src/risky.mjs'; import './src/untracked.mjs';",
      'const selected = n => Number(process.env.LIBRARY_SELFTEST_SECTIONS) === n;',
      "const pass = () => console.log('kernel self-test passed (1 checks).');",
      "const child = path.join(path.dirname(fileURLToPath(import.meta.url)), 'src', 'child.mjs');",
      'if (selected(1)) { if (a() === 2 && safe() === 2) pass(); }',
      "if (selected(2)) { if (spawnSync(process.execPath, [child], { stdio: 'ignore' }).status === 0) pass(); }",
      "if (selected(3)) { if (spawnSync(process.execPath, [child], { stdio: 'ignore', env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot } }).status === 0) pass(); }",
      "if (selected(4)) { const c = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { stdio: 'ignore' }); c.on('exit', () => pass()); c.kill('SIGKILL'); }",
      // Section 1016's shape: a child keeping the environment reports a fault, and is then killed with SIGKILL under a passing parent.
      "if (selected(5)) { const c = spawn(process.execPath, ['-e', \"process.stdout.write('fault'); setTimeout(() => {}, 60000)\"], { stdio: ['ignore', 'pipe', 'ignore'] }); c.on('exit', () => pass()); c.stdout.once('data', () => process.kill(c.pid, 'SIGKILL')); }",
      'if (selected(6)) pass();',
      'if (selected(7)) { never(); pass(); }',
      // A differing copy of a tracked file run from outside the checkout (beside it, in the fixture's own folder).
      "if (selected(8)) { const copy = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'outside', 'src', 'b.mjs'); fs.mkdirSync(path.dirname(copy), { recursive: true });"
        + " fs.writeFileSync(copy, 'export function b() { return 1 + 0; }\\n'); const m = await import(pathToFileURL(copy).href); if (m.b() === 1) pass(); }",
      '',
    ].join('\n'));
    git('init', '-q');
    git('config', 'user.name', 'Fixture'); git('config', 'user.email', 'fixture@example.invalid'); git('config', 'core.hooksPath', 'absent-hooks');
    git('config', 'core.autocrlf', 'false');
    git('add', '.'); git('commit', '-qm', 'fixture');
    const sha = git('rev-parse', 'HEAD');
    // A script every section loads that the SHA does not track: kept out of the map, counted once per section.
    put('src/untracked.mjs', 'export const untracked = 1;\n');
    const env = { ...process.env, LIBRARY_SELFTEST_SECTIONS: '1,2,3,4,5,6,7,8', DESKPOST_RECORD_COVERAGE: '1' };
    const ran = spawnSync(process.execPath, [path.join(HERE, 'run-parallel.ts'), '--suite', path.join(repo, 'suite.mjs'), '--workers', '3', '--keep-logs'], { env, encoding: 'utf8', timeout: 180_000, windowsHide: true });
    equal(ran.status, 0, `1904: the fixture run passes: ${ran.stdout}${ran.stderr}`);
    const run = /^runner log: (.+)$/m.exec(ran.stdout)?.[1]?.trim() ?? '';
    // A section whose process wrote no coverage.
    fs.rmSync(path.join(run, '6', 'coverage'), { recursive: true, force: true });
    // Section 8's folder also holds a report that is not JSON (its parser message quotes it) and one that is not V8's shape.
    const unreadable = 'SECRET1904 is not a coverage report';
    let parserMessage = '';
    try { JSON.parse(unreadable); } catch (error) { parserMessage = (error as Error).message; }
    check(parserMessage.includes('SECRET1904'), '1904: the fixture\'s parser message quotes its input: ' + parserMessage);
    fs.writeFileSync(path.join(run, '8', 'coverage', 'coverage-unreadable.json'), unreadable);
    fs.writeFileSync(path.join(run, '8', 'coverage', 'coverage-shape.json'), JSON.stringify({ result: 5 }));
    fs.writeFileSync(path.join(run, '8', 'coverage', 'coverage-functions.json'), JSON.stringify({ result: [{ scriptId: '1', url: pathToFileURL(path.join(repo, 'src', 'a.mjs')).href, functions: [{}] }] }));
    const out = path.join(root, 'map.json');
    const made = map(['--run', run, '--source', repo, '--sha', sha, '--run-id', '77', '--out', out]);
    equal(made.status, 0, `1904: the generator writes the map: ${made.stdout}${made.stderr}`);
    const result = JSON.parse(fs.readFileSync(out, 'utf8')) as { schema: number; sha: string; runId: string; sections: number[]; files: Record<string, { called: number[]; loaded: number[] }>;
      unrecorded: Record<string, string>; unattributed: Record<string, number>; claims: Record<string, string[]>; wholeTreeSections: number[] };
    const ranBy = (file: string) => [...(result.files[file]?.called ?? []), ...(result.files[file]?.loaded ?? [])].sort((x, y) => x - y);
    same([result.schema, result.sha, result.runId, result.sections], [1, sha, '77', [1, 2, 3, 4, 5, 6, 7, 8]], '1904: the map names its candidate, run and sections');
    check(result.files['src/b.mjs']?.called.includes(1) === true, '1904: a module imported through another module is mapped to its section: ' + JSON.stringify(result.files['src/b.mjs']));
    check(result.files['src/a.mjs']?.called.includes(1) === true, '1904: the importing module is mapped too');
    check(ranBy('src/child.mjs').includes(2), '1904: a module reached only through a launched child that keeps the environment is mapped: ' + JSON.stringify(result.files['src/child.mjs']));
    check(ranBy('src/child.mjs').includes(3), '1904: Node keeps NODE_V8_COVERAGE for a child whose env leaves it out, so section 3 still recorded it (the env rule is kept from the plan)');
    check(!('1' in result.unrecorded), '1904: an unexecuted risky function in an executed file does not mark its section: ' + result.unrecorded['1']);
    check(!('2' in result.unrecorded), '1904: a child that keeps the environment leaves its section recorded: ' + result.unrecorded['2']);
    check(/suite\.mjs:8 launches spawnSync with an env not built from the inherited environment/.test(result.unrecorded['3'] ?? ''), '1904: a child launched with an env that drops NODE_V8_COVERAGE is unrecorded: ' + result.unrecorded['3']);
    check(/suite\.mjs:9 sends a signal/.test(result.unrecorded['4'] ?? ''), '1904: a child killed with SIGKILL under a passing parent is unrecorded: ' + result.unrecorded['4']);
    check(/suite\.mjs:10 sends a signal/.test(result.unrecorded['5'] ?? ''), "1904: section 1016's shape is unrecorded: " + result.unrecorded['5']);
    equal(result.unrecorded['6'], 'its folder holds no coverage', '1904: a section with no coverage is unrecorded');
    check(/src\/risky\.mjs:4 launches spawn with the timeout option/.test(result.unrecorded['7'] ?? '') && /src\/risky\.mjs:5 sends a signal/.test(result.unrecorded['7'] ?? ''),
      '1904: the same risky function, run, marks its section (the negative control\'s pair): ' + result.unrecorded['7']);
    equal(result.unrecorded['8'], "a coverage report cannot be read; ran a copy of src/b.mjs that differs from the repository's",
      '1904: an unreadable report and a differing copy outside the checkout are fixed reasons naming only the tracked path');
    same(result.claims, { 2: ['kernel/src/child.ts'] }, '1904: the map holds the claim snapshot at the SHA');
    same(result.wholeTreeSections, [5], '1904: the map holds the whole-source-tree readers at the SHA');
    // Section 2's process and its child both run the untracked script: counted once, so sections 1 and 2 count alike
    // (on Windows the runner's own job host adds the same scripts from outside the fixture to every section).
    check((result.unattributed['1'] ?? 0) >= 1 && result.unattributed['2'] === result.unattributed['1'] && !('src/untracked.mjs' in result.files),
      '1904: an executed untracked script is counted once per section and kept out of the map: ' + JSON.stringify(result.unattributed));
    check(/2 recorded sections also ran scripts the map cannot attribute/.test(made.stdout),
      '1904: the summary counts only recorded sections with unattributed scripts (1 and 2): ' + made.stdout);

    // Refusals: a run that did not pass, a tree that is not the SHA, a SHA that is not checked out.
    const failed = path.join(root, 'failed'); fs.mkdirSync(failed);
    fs.writeFileSync(path.join(failed, 'result.json'), JSON.stringify({ cancelled: false, results: [{ section: 1, verdict: 'PASS' }, { section: 2, verdict: 'FAIL' }] }));
    const refused = map(['--run', failed, '--source', repo, '--sha', sha, '--out', path.join(root, 'x.json')]);
    check(refused.status === 1 && refused.stderr.includes('did not pass'), '1904: a run that did not pass is refused: ' + refused.stderr);
    const other = map(['--run', run, '--source', repo, '--sha', 'f'.repeat(40), '--out', path.join(root, 'x.json')]);
    check(other.status === 1 && other.stderr.includes('checked out'), '1904: a SHA that is not checked out is refused: ' + other.stderr);
    put('src/b.mjs', 'export function b() { return 2; }\n');
    const dirty = map(['--run', run, '--source', repo, '--sha', sha, '--out', path.join(root, 'x.json')]);
    check(dirty.status === 1 && dirty.stderr.includes('tracked changes'), '1904: a checkout with tracked changes is refused: ' + dirty.stderr);
    check(!fs.existsSync(path.join(root, 'x.json')), '1904: no refused run writes a map');

    // The log block: printed, recovered from a job log whose lines carry time stamps, its hash checked.
    const block = map(['--encode', out]);
    equal(block.status, 0, '1904: --encode prints the block');
    const lines = block.stdout.trimEnd().split('\n');
    check(/^BEGIN coverage-map sha256=[0-9a-f]{64}$/.test(lines[0]!) && lines.at(-1) === 'END coverage-map', '1904: the block is framed by its BEGIN and END lines');
    const stamp = (text: string) => text.split('\n').map(line => '2026-12-07T23:00:00.0000000Z ' + line).join('\n');
    const log = path.join(root, 'job.log');
    fs.writeFileSync(log, stamp(`kernel self-test passed (6 checks).\n${lines.join('\n')}\nafter the block`));
    const back = path.join(root, 'back.json');
    const decoded = map(['--decode', log, '--out', back]);
    equal(decoded.status, 0, `1904: --decode recovers the map: ${decoded.stdout}${decoded.stderr}`);
    check(fs.readFileSync(back).equals(fs.readFileSync(out)), '1904: the recovered map is byte for byte the generated one');
    // The whole decoded map, every key and value, holds no path outside the checkout and no parser text (s259-r2).
    const decodedText = fs.readFileSync(back, 'utf8');
    const strings: string[] = [decodedText];
    const walk = (value: unknown): void => {
      if (typeof value === 'string') strings.push(value);
      else if (value && typeof value === 'object') for (const [key, inner] of Object.entries(value)) { strings.push(key); walk(inner); }
    };
    walk(JSON.parse(decodedText));
    const holds = (needle: string) => strings.some(text => text.toLowerCase().includes(needle.toLowerCase()));
    const forms = (folder: string) => [folder, folder.replace(/\\/g, '/'), JSON.stringify(folder).slice(1, -1), path.basename(folder)];
    const leaks = [...forms(root), ...forms(run)].filter(holds).map(form => `the fixture folder (${form})`);
    if (holds(parserMessage)) leaks.push('the parser message');
    if (holds('SECRET1904')) leaks.push('the unreadable report\'s text');
    if (holds('coverage-unreadable') || holds('coverage-shape') || holds('coverage-functions')) leaks.push('a report\'s name');
    same(leaks, [], '1904: the decoded map holds no absolute fixture path, no parser message and no report text');
    const middle = Math.floor(lines.length / 2);
    const tampered = [...lines]; tampered[middle] = tampered[middle]!.replace(/^(.)/, character => character === 'A' ? 'B' : 'A');
    fs.writeFileSync(log, stamp(tampered.join('\n')));
    const bad = map(['--decode', log, '--out', path.join(root, 'bad.json')]);
    check(bad.status === 1 && !fs.existsSync(path.join(root, 'bad.json')), '1904: a block that does not match its hash is refused: ' + bad.stderr);
    fs.writeFileSync(log, stamp(lines.join('\n') + '\n' + lines.join('\n')));
    const twice = map(['--decode', log, '--out', path.join(root, 'bad.json')]);
    check(twice.status === 1 && twice.stderr.includes('2 coverage-map blocks'), '1904: a log with two blocks is refused: ' + twice.stderr);
    if (run) fs.rmSync(run, { recursive: true, force: true });
  } catch (error) { failures.push(`section 1904 stopped early: ${(error as Error).message}`); }
  finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// --- 1905. The workflow records coverage only on a hand dispatch with record_coverage (kickoffs/s259 row 1). ---
async function section1905(): Promise<void> {
  const fs = await import('node:fs'), path = await import('node:path');
  const { COVERAGE_REQUEST } = await import('../run-parallel.ts');
  const file = path.join(PROGRAM_ROOT, '.forgejo/workflows/ci.yml');
  if (!fs.existsSync(file)) { check(true, '1905: no workflow in this export'); return; }
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const problems = (workflow: string): string[] => {
    const found: string[] = [];
    const on = workflow.slice(workflow.indexOf('\non:\n'), workflow.indexOf('\nenv:\n'));
    const dispatch = on.slice(on.indexOf('  workflow_dispatch:\n'));
    const pull = on.slice(on.indexOf('  pull_request:\n'), on.indexOf('  workflow_dispatch:\n'));
    if (!/\n      record_coverage:\n(?:        .*\n)*        type: boolean\n/.test(dispatch + '\n') || !/default: false/.test(dispatch)) found.push('record_coverage is not a dispatch input defaulting to false');
    const uses = workflow.split('\n').filter(line => line.includes('record_coverage') && !/^\s*#/.test(line) && !/^\s*- name:/.test(line));
    if (pull.includes('record_coverage') || uses.length !== 3) found.push('record_coverage appears outside the dispatch input and its two conditions');
    const asked = "github.event_name == 'workflow_dispatch' && format('{0}', github.event.inputs.record_coverage) == 'true'";
    if (!workflow.includes(`${COVERAGE_REQUEST}: \${{ ${asked} && '1' || '' }}`)) found.push(`the self-test step does not ask for coverage through ${COVERAGE_REQUEST} on a dispatch only`);
    const steps = workflow.split('\n      - name: ').slice(1).map(step => ({ name: step.slice(0, step.indexOf('\n')), body: step }));
    const conditional = steps.filter(step => /\n        if: /.test(step.body));
    if (conditional.length !== 1 || !conditional[0]!.name.startsWith('Coverage map') || !conditional[0]!.body.includes(`        if: "success() && ${asked}"\n`)) found.push('the coverage step is not the one conditional step, run only after a passing dispatch with record_coverage');
    const always = steps.filter(step => !/\n        if: /.test(step.body)).map(step => step.name);
    if (JSON.stringify(always) !== JSON.stringify(['Install what the stand-in image lacks (until deskpost-ci exists)', 'Fetch the head under test', 'npm ci (kernel)',
      'Areas file matches the tree', 'Tools inventory matches the tree', 'Reaper and its worker count', "Self-test, the Linux runner's sections"])) found.push(`a label run's steps changed: ${always.join(' | ')}`);
    const coverage = conditional[0]?.body ?? '';
    for (const needle of ['set -euo pipefail', 'RUN_NUMBER: ${{ github.run_number }}', 'sha=$(runuser -u node -- git -C .. rev-parse HEAD)',
      'runuser -u node -- node ../tools/coverage-map.mts --run "$folder" --source .. --sha "$sha" --run-id "$RUN_NUMBER" --out "$folder/coverage-map.json"',
      'runuser -u node -- node ../tools/coverage-map.mts --encode "$folder/coverage-map.json"']) if (!coverage.includes(needle)) found.push(`the coverage step lacks ${needle}`);
    // The checkout is the ordinary user's after the test run, so the whole step is exactly this text (no other env entry,
    // shell or key, no other command): only the run folder's name is read as the step's own user, and every command
    // touching the checkout runs as node (s259-r2).
    const expected = ['Coverage map (a dispatch with record_coverage)', `        if: "success() && ${asked}"`, '        working-directory: src/kernel', '        env:',
      '          RUN_NUMBER: ${{ github.run_number }}', '        run: |', '          set -euo pipefail', "          folder=$(sed -n 's/^runner log: //p' ../../run.log | head -1)",
      '          sha=$(runuser -u node -- git -C .. rev-parse HEAD)',
      '          runuser -u node -- node ../tools/coverage-map.mts --run "$folder" --source .. --sha "$sha" --run-id "$RUN_NUMBER" --out "$folder/coverage-map.json"',
      '          runuser -u node -- node ../tools/coverage-map.mts --encode "$folder/coverage-map.json"'].join('\n');
    if (coverage.trimEnd() !== expected) found.push(`the coverage step is not exactly its pinned text: ${JSON.stringify(coverage.trimEnd())}`);
    if (/uses:/.test(coverage)) found.push('the coverage step uses an action');
    return found;
  };
  same(problems(text), [], '1905: the workflow records coverage only on a hand dispatch with record_coverage, after a passing run');
  // Negative controls: each of these breaks one rule, and the same reading refuses it.
  const variants: [string, string][] = [
    ['an input on pull_request', text.replace('    types: [labeled]\n', '    types: [labeled]\n    record_coverage: true\n')],
    ['the step run on every event', text.replace(`        if: "success() && github.event_name == 'workflow_dispatch' && `, '        if: "success() && ')],
    ['the request asked on a label run', text.replace(`${COVERAGE_REQUEST}: \${{ github.event_name == 'workflow_dispatch' && `, `${COVERAGE_REQUEST}: \${{ `)],
    ['a dropped run number', text.replace(' --run-id "$RUN_NUMBER"', '')],
    // The base's encoder line (5b8d70fe): the step's own user ran the checkout's TypeScript.
    ['the encoder run as the step\'s own user', text.replace('          runuser -u node -- node ../tools/coverage-map.mts --encode', '          node ../tools/coverage-map.mts --encode')],
    ['the generator run as the step\'s own user', text.replace('          runuser -u node -- node ../tools/coverage-map.mts --run', '          node ../tools/coverage-map.mts --run')],
    ['an extra command after the encoder', text.replace('--encode "$folder/coverage-map.json"\n', '--encode "$folder/coverage-map.json"\n          npm run cover\n')],
    ['a command hidden behind runuser', text.replace('          runuser -u node -- node ../tools/coverage-map.mts --encode', '          runuser -u node -- true; node ../tools/coverage-map.mts --encode')],
    ['a script the step\'s shell sources first', text.replace('          RUN_NUMBER: ${{ github.run_number }}\n', '          RUN_NUMBER: ${{ github.run_number }}\n          BASH_ENV: ../tools/x.sh\n')],
    ['a shell of its own', text.replace('        working-directory: src/kernel\n        env:\n          RUN_NUMBER', '        working-directory: src/kernel\n        shell: bash ../tools/x.sh {0}\n        env:\n          RUN_NUMBER')],
    ['a label run with a new step', text.replace('      - name: Areas file matches the tree\n', '      - name: Extra\n        run: true\n\n      - name: Areas file matches the tree\n')],
  ];
  for (const [name, variant] of variants) check(variant !== text && problems(variant).length > 0, `1905: negative control refused: ${name}`);
}

// --- 1906. The selection replay's rules, in order, on fixture merges (kickoffs/s259 row 2). ---
async function section1906(): Promise<void> {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const { repositoryNeutralEnv } = await import('../../src/gitenv.ts');
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'lane-1906-')));
  const repo = path.join(root, 'repo');
  try {
    const put = (file: string, text: string) => { fs.mkdirSync(path.dirname(path.join(repo, file)), { recursive: true }); fs.writeFileSync(path.join(repo, file), text); };
    const read = (file: string) => fs.readFileSync(path.join(repo, file), 'utf8');
    const git = (...args: string[]) => {
      const ran = spawnSync('git', args, { cwd: repo, env: repositoryNeutralEnv(), encoding: 'utf8', windowsHide: true, timeout: 60_000 });
      if (ran.status !== 0) throw Error(`git ${args.join(' ')}: ${ran.stderr}`);
      return ran.stdout.trim();
    };
    const covers = (sections: Record<string, string[]>, wholeTreeSections?: number[]) => JSON.stringify({ schema: 1, about: 'fixture', sections, ...(wholeTreeSections ? { wholeTreeSections } : {}) }, null, 2) + '\n';
    // The bump files, in the shape of the real 1.7.6 bump (3a4fcaba^1..3a4fcaba): both lockfile root fields, two marketplace lines.
    const versioned = (version: string, released: string[]) => {
      put('kernel/package.json', `{\n  "name": "fixture",\n  "version": "${version}",\n  "type": "module"\n}\n`);
      put('kernel/package-lock.json', `{\n  "name": "fixture",\n  "version": "${version}",\n  "lockfileVersion": 3,\n  "packages": {\n    "": {\n      "name": "fixture",\n      "version": "${version}"\n    },\n    "node_modules/dependency": {\n      "version": "1.7.5"\n    }\n  }\n}\n`);
      put('.claude-plugin/plugin.json', `{\n    "name":  "fixture",\n    "version":  "${version}"\n}\n`);
      put('.claude-plugin/marketplace.json', `{\n    "metadata":  {\n                     "version":  "${version}"\n                 },\n    "plugins":  [\n                    {\n                        "name":  "fixture",\n                        "version":  "${version}"\n                    }\n                ]\n}\n`);
      put('.codex-plugin/plugin.json', `{\n  "name": "fixture",\n  "version": "${version}"\n}\n`);
      put('llms-install.md', `**Fixture ${version}.** This page belongs to the release at\n\`https://example.invalid/releases/download/v${version}\`.\n`);
      put('.claude/skills/library-help/SKILL.md', `Rules are in [Seats](https://example.invalid/blob/v${version}/docs/seats.md).\n`);
      // The release text changes with its title, as the real bump's does (the README release-text rule, not a substitution).
      const title = ({ '1.7.5': 'Fixture keeps notes', '1.7.6': 'Fixture checks rows', '1.7.7': 'Fixture names gaps' } as Record<string, string>)[version];
      put('README.md', `# Fixture\n\nThe current release is **${version}**, "${title}". Its text.\n`);
      put('docs/roadmap.md', `# Roadmap\n\n**${version} is released.** Release ${version}.\n\n## Released\n\n${released.map(entry => `### ${entry}: Release ${entry} (released 2026-12-06)\n\n- Release ${entry}.\n\n`).join('')}`);
    };
    const selftest = [
      'async function section1(): Promise<void> {', "  const one = 'kernel/src/one.ts';", '}', '',
      'async function section2(): Promise<void> {', "  const name = 'llms-install.md';", '}', '',
      'function sharedHelper(): number {', '  return 1;', '}', '',
      ...[1, 2, 3, 4, 9, 155, 1847].map(n => n <= 2 ? `if (selected(${n})) await section${n}();` : `if (selected(${n})) checks += 1;`), '',
    ].join('\n');
    put('kernel/test/selftest.ts', selftest);
    put('kernel/test/helper.ts', 'export const helper = 1;\n');
    put('kernel/test/section-covers.json', covers({ 1: ['kernel/src/one.ts'] }));
    put('kernel/test/smoke-sections.json', JSON.stringify({ schema: 1, sections: { 4: 'smoke' } }) + '\n');
    put('kernel/test/linux-skip.json', JSON.stringify({ 9: 'judges a Windows path' }) + '\n');
    put('kernel/src/one.ts', 'export const one = 1;\n');
    put('kernel/src/two.ts', 'export const two = 2;\n');
    put('kernel/src/cli.ts', 'export const cli = 1;\n');
    put('kernel/src/loaded.ts', 'export const loaded = 1;\n');
    put('docs/notes.md', 'Notes.\n');
    put('tools/check-map.json', JSON.stringify({ schema: 1, wholeSuite: {}, paths: [{ pattern: '^kernel/src/two\\.ts$', sections: [3], checks: [] }] }) + '\n');
    versioned('1.7.5', ['1.7.5']);
    git('init', '-q', '-b', 'master');
    git('config', 'user.name', 'Fixture'); git('config', 'user.email', 'fixture@example.invalid'); git('config', 'core.hooksPath', 'absent-hooks');
    git('config', 'core.autocrlf', 'false');
    git('add', '.'); git('commit', '-qm', 'base');
    const merge = (name: string, change: () => void) => {
      git('checkout', '-q', '-b', `case-${name}`);
      change();
      git('add', '-A'); git('commit', '-qm', `change ${name}`);
      git('checkout', '-q', 'master');
      git('merge', '-q', '--no-ff', '-m', `case ${name}`, `case-${name}`);
    };
    const edit = (file: string, from: string, to: string) => { const text = read(file); if (!text.includes(from)) throw Error(`${file} lacks ${from}`); put(file, text.replace(from, to)); };
    merge('helper', () => put('kernel/test/helper.ts', 'export const helper = 2;\n'));
    merge('claim-add', () => put('kernel/test/section-covers.json', covers({ 1: ['kernel/src/one.ts'], 2: ['kernel/src/one.ts'] })));
    merge('one', () => put('kernel/src/one.ts', 'export const one = 11;\n'));
    merge('two-row', () => put('kernel/src/two.ts', 'export const two = 22;\n'));
    merge('cli', () => put('kernel/src/cli.ts', 'export const cli = 2;\n'));
    merge('docs', () => put('docs/notes.md', 'More notes.\n'));
    merge('hunk-inside', () => edit('kernel/test/selftest.ts', "  const one = 'kernel/src/one.ts';", "  const one = 'kernel/src/one.ts'; // edited"));
    merge('hunk-outside', () => edit('kernel/test/selftest.ts', '  return 1;', '  return 2;'));
    merge('bump', () => versioned('1.7.6', ['1.7.6', '1.7.5']));
    merge('bump-plus', () => { versioned('1.7.7', ['1.7.7', '1.7.6', '1.7.5']); put('README.md', read('README.md') + 'An unrelated line.\n'); });
    merge('dropped', () => put('kernel/test/section-covers.json', covers({ 1: ['kernel/src/one.ts', 'kernel/src/two.ts'], 2: ['kernel/src/one.ts'], 9: ['kernel/src/one.ts'] })));
    merge('claim-remove', () => put('kernel/test/section-covers.json', covers({ 1: ['kernel/src/one.ts'], 2: ['kernel/src/one.ts'], 9: ['kernel/src/one.ts'] })));
    merge('history', () => put('kernel/src/two.ts', 'export const two = 222;\n'));
    const claimsNow = { 1: ['kernel/src/one.ts'], 2: ['kernel/src/one.ts'], 9: ['kernel/src/one.ts'] };
    merge('whole-add', () => put('kernel/test/section-covers.json', covers(claimsNow, [1])));
    merge('loaded', () => put('kernel/src/loaded.ts', 'export const loaded = 2;\n'));
    merge('whole-remove', () => put('kernel/test/section-covers.json', covers(claimsNow)));
    const cases = 16;
    const mapFile = path.join(root, 'map.json');
    fs.writeFileSync(mapFile, JSON.stringify({ schema: 1, sha: 'a'.repeat(40), runId: 'fixture', sections: [1, 2, 3, 4, 155, 1847],
      files: { 'kernel/src/one.ts': { called: [1], loaded: [2] }, 'kernel/src/two.ts': { called: [2], loaded: [] }, 'kernel/test/helper.ts': { called: [1, 2], loaded: [] }, 'kernel/src/cli.ts': { called: [1], loaded: [] }, 'kernel/src/loaded.ts': { called: [], loaded: [2] } },
      unrecorded: { 3: 'fixture' }, claims: { 1: ['kernel/src/one.ts'] }, wholeTreeSections: [9] }));
    const replay = (...args: string[]) => spawnSync(process.execPath, [path.join(PROGRAM_ROOT, 'tools', 'selection-replay.mts'), '--map', mapFile, '--repo', repo, '--tip', 'master', ...args],
      { env: repositoryNeutralEnv(), encoding: 'utf8', windowsHide: true, timeout: 180_000 });
    const ran = replay('--merges', String(cases), '--json');
    equal(ran.status, 0, `1906: the replay runs: ${ran.stderr}`);
    type Decision = { narrowed: boolean; rule: string; file: string; selected: number[]; dropped: number[] };
    const data = JSON.parse(ran.stdout) as { merges: { subject: string; A: Decision; B: Decision; commandTablesAlone: { A: boolean } }[] };
    equal(data.merges.length, cases, '1906: every fixture merge is replayed');
    const of = (name: string) => data.merges.find(entry => entry.subject === `case ${name}`)!;
    const fullBy = (name: string, rule: RegExp, file: string) => {
      const entry = of(name);
      check(!entry.A.narrowed && !entry.B.narrowed && rule.test(entry.A.rule) && entry.A.file === file, `1906: ${name} forces full by rule ${rule} and ${file}: ${JSON.stringify(entry.A)}`);
    };
    const narrowed = (name: string, reading: 'A' | 'B', sections: number[]) => {
      const entry = of(name)[reading];
      check(entry.narrowed && JSON.stringify(entry.selected) === JSON.stringify(sections), `1906: ${name} narrows to ${sections.join(',')} under reading ${reading}: ${JSON.stringify(entry)}`);
    };
    fullBy('helper', /^1 \(shared test helper\)$/, 'kernel/test/helper.ts');
    narrowed('claim-add', 'A', [2, 3, 4, 155, 1847]);
    narrowed('one', 'A', [1, 2, 3, 4, 155, 1847]);
    narrowed('one', 'B', [1, 2, 3, 4, 155, 1847]);
    narrowed('two-row', 'B', [2, 3, 4, 155, 1847]);
    same(of('two-row').B.dropped, [9], '1906: the map\'s whole-source-tree reader (9, not in the claim history yet) is selected for a kernel/src change');
    fullBy('cli', /^1 \(policy path\)$/, 'kernel/src/cli.ts');
    check(of('cli').commandTablesAlone.A, '1906: a merge forced full by kernel/src/cli.ts alone is counted');
    fullBy('docs', /^5 \(not in the map\)$/, 'docs/notes.md');
    narrowed('hunk-inside', 'A', [1, 3, 4, 155, 1847]);
    fullBy('hunk-outside', /^4 \(line 10 is outside every section\)$/, 'kernel/test/selftest.ts');
    narrowed('bump', 'A', [2, 3, 4, 155, 1847]);
    check(of('bump').A.rule === '2 (version-only bump)', '1906: the 1.7.6 bump narrows by rule 2: ' + of('bump').A.rule);
    fullBy('bump-plus', /^5 \(not in the map\)$/, 'README.md');
    narrowed('dropped', 'A', [1, 3, 4, 155, 1847]);
    same(of('dropped').A.dropped, [9], '1906: a selected section outside the Linux inventory is listed as dropped');
    fullBy('claim-remove', /^1 \(claim removed\)$/, '1 claims kernel/src/two.ts');
    narrowed('history', 'B', [1, 2, 3, 4, 155, 1847]);
    check(of('history').B.selected.includes(1), '1906: a claim added and removed before the base still selects its section from the claim history');
    narrowed('whole-add', 'A', [1, 3, 4, 155, 1847]);
    narrowed('loaded', 'A', [1, 2, 3, 4, 155, 1847]);
    check(!of('loaded').B.narrowed && of('loaded').B.rule === '5 (not in the map)' && of('loaded').B.file === 'kernel/src/loaded.ts',
      '1906: under reading B a file only loaded is not in the map: ' + JSON.stringify(of('loaded').B));
    check(!of('whole-remove').A.narrowed && of('whole-remove').A.rule === '1 (claim removed)' && of('whole-remove').A.file === '1 claims kernel/src/*',
      '1906: removing a whole-source-tree reader forces full: ' + JSON.stringify(of('whole-remove').A));
    const text = replay('--merges', String(cases));
    equal(text.status, 0, '1906: the table prints');
    for (const needle of ['reading A: ', 'reading B: ', 'merges narrowed', 'median selected', 'forced full by kernel/src/cli.ts or kernel/src/verbs.ts alone',
      'candidate ' + 'a'.repeat(40) + ', run fixture', 'merges, oldest first: ', 'Rollout held constant', 'Claim history (replay only)', 'narrowing estimate']) check(text.stdout.includes(needle), `1906: the table states ${needle}`);
    same((JSON.parse(ran.stdout) as { claimHistory: unknown }).claimHistory, { complete: true, unreadable: [] }, '1906: every claim map read, so the history is complete');
    check(text.stdout.includes('- Claim history complete:') && !text.stdout.includes('INCOMPLETE'), '1906: the table says the claim history is complete');
    // A claim map that does not read (s259-r2): the history is marked incomplete and names the commit, in the data and the table.
    git('checkout', '-q', '-b', 'broken-history');
    const mergeOnto = (name: string, change: () => void) => {
      git('checkout', '-q', '-b', `case-${name}`);
      change();
      git('add', '-A'); git('commit', '-qm', `change ${name}`);
      git('checkout', '-q', 'broken-history');
      git('merge', '-q', '--no-ff', '-m', `case ${name}`, `case-${name}`);
    };
    mergeOnto('covers-broken', () => put('kernel/test/section-covers.json', '{ not json\n'));
    const broken = git('rev-parse', 'HEAD');
    mergeOnto('covers-mended', () => put('kernel/test/section-covers.json', covers(claimsNow)));
    git('checkout', '-q', 'master');
    const gap = spawnSync(process.execPath, [path.join(PROGRAM_ROOT, 'tools', 'selection-replay.mts'), '--map', mapFile, '--repo', repo, '--tip', 'broken-history', '--merges', '2', '--json'],
      { env: repositoryNeutralEnv(), encoding: 'utf8', windowsHide: true, timeout: 180_000 });
    equal(gap.status, 0, `1906: the replay runs over an unreadable claim map: ${gap.stderr}`);
    same((JSON.parse(gap.stdout) as { claimHistory: unknown }).claimHistory, { complete: false, unreadable: [broken] }, '1906: the history is incomplete and names the commit whose claim map did not read');
    const gapText = spawnSync(process.execPath, [path.join(PROGRAM_ROOT, 'tools', 'selection-replay.mts'), '--map', mapFile, '--repo', repo, '--tip', 'broken-history', '--merges', '2'],
      { env: repositoryNeutralEnv(), encoding: 'utf8', windowsHide: true, timeout: 180_000 });
    check(gapText.status === 0 && gapText.stdout.includes('claim history INCOMPLETE: the claim maps at 1 first-parent commit did not read')
      && gapText.stdout.includes(`- Claim history INCOMPLETE: `) && gapText.stdout.includes(broken) && !gapText.stdout.includes('- Claim history complete:'),
      '1906: the table says the claim history is incomplete and names the commit: ' + gapText.stdout);
    check(git('status', '--porcelain') === '' && git('rev-parse', '--abbrev-ref', 'HEAD') === 'master', '1906: the replay checked nothing out and changed nothing');
  } catch (error) { failures.push(`section 1906 stopped early: ${(error as Error).message}`); }
  finally { fs.rmSync(root, { recursive: true, force: true }); }
}
