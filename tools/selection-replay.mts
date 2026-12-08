#!/usr/bin/env node
/**
 * THE SELECTION REPLAY (PLAN-selected-checks.md U0; kickoffs/s259 row 2). A read-only estimate of what the deferred
 * selection rules (U2 to U5) would have run for each of the last N first-parent merges of `master`, given one coverage
 * map (tools/coverage-map.mts). It reads each merge's parent and merge trees with `git show`, checks nothing out, runs
 * none of their code, and changes nothing in pull request CI.
 *
 *   node tools/selection-replay.mts --map <coverage map> [--merges 50] [--tip <sha>] [--repo <repository>] [--json]
 *
 * Each merge is decided by these rules, in this order (kickoffs/s259 row 2):
 *   1. Policy forces full: a changed policy path (POLICY_PATHS), a path the parent's check-map lists under `wholeSuite`
 *      other than a section-bearing self-test file, a shared test helper (a `kernel/test/` file that holds no numbered
 *      section and is not a claim-map file, even one the map holds), or a claim pair present in the parent and absent in
 *      the merge.
 *   2. A version-only bump narrows: every changed line of a bump file is one of `docs/releasing.md`'s bump edits; it
 *      selects the sections whose text names the file (the picker's filename search). Any other line falls through.
 *   3. Claim-map files changed only by additions select the added pairs' sections.
 *   4. Self-test files: a hunk inside one section's range selects that section; a hunk outside every section forces full.
 *   5. Every other path: in the map, the sections that executed it plus its claims (the parent's, the merge's added ones,
 *      the claim history of the anchor, the map's snapshot) and any explicit check-map row; not in the map, full.
 *   6. A narrowed merge also selects the map's unrecorded sections and the always-run set (the smoke sections, 1847, 155),
 *      kept to the merge's runnable Linux inventory (tools/ci-manifest.mts's plan, read from the merge's tree as data).
 *
 * The map is read two ways, and both are printed: A counts a file a section only loaded (its module's top level ran),
 * B only a file in which the section ran a function (a file only loaded is, for B, not in the map). The claims include
 * the whole-source-tree readers (`wholeTreeSections`), which claim every kernel/src file. The result is a narrowing
 * estimate, not a count of misses.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSkipList, plan, sectionsFor } from './ci-manifest.mts';
import { parseMap, type CoverageMap } from './coverage-map.mts';
import {
  COVERS_PATH, LANES, SELFTEST_PATH, coversFiles, joinedText, laneTestPath, mergeCovers, parseHunks, sectionRanges,
  type Hunk, type SectionSource,
} from './section-select.mts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Rule 1's policy paths: the picker and its map, the coverage map and its generator, the manifest checker, the Linux
 * skip list, the runner and its imports, the workflow, and the two command tables (U1 is not in the plan). */
export const POLICY_PATHS: readonly string[] = [
  'tools/section-select.mts', 'tools/check-map.json', 'tools/coverage-map.json', 'tools/coverage-map.mts', 'tools/ci-manifest.mts',
  'kernel/test/linux-skip.json', 'kernel/test/run-parallel.ts', 'kernel/test/gate-env.ts', 'kernel/test/gate-lock.ts',
  'kernel/src/procstart.ts', 'kernel/src/win32proc.ts', '.forgejo/workflows/ci.yml', 'kernel/src/cli.ts', 'kernel/src/verbs.ts',
];
export const COMMAND_TABLES: readonly string[] = ['kernel/src/cli.ts', 'kernel/src/verbs.ts'];
export const ALWAYS_RUN: readonly number[] = [1847, 155];
const SMOKE_PATH = 'kernel/test/smoke-sections.json';
const SKIP_PATH = 'kernel/test/linux-skip.json';
const CHECK_MAP = 'tools/check-map.json';

export const isClaimMapFile = (file: string): boolean => file === COVERS_PATH || /^kernel\/test\/.*\.covers\.json$/.test(file);

/** One tree, read by repository-relative path (null: the tree does not hold it). */
export type Reader = (file: string) => string | null;

/** A claim pair, as `<section>\t<path>`; a whole-source-tree reader (`wholeTreeSections`) claims WHOLE_TREE. */
const pair = (section: string | number, file: string) => `${section}\t${file}`;
export const WHOLE_TREE = 'kernel/src/*';
export function claimPairs(read: Reader): Set<string> {
  const covers = mergeCovers(coversFiles(read));
  return new Set([...Object.entries(covers.sections).flatMap(([section, files]) => files.map(file => pair(section, file))),
    ...(covers.wholeTreeSections ?? []).map(section => pair(section, WHOLE_TREE))]);
}
/** Whether a claimed path covers a changed file: the same path, or any kernel/src file for a whole-tree reader. */
const claimCovers = (claimed: string, file: string) => claimed === file || (claimed === WHOLE_TREE && /^kernel\/src\//.test(file));

/** The lanes a tree names in docs/areas.json `section_ranges`, else the picker's own. */
function treeLanes(read: Reader): string[] {
  const text = read('docs/areas.json');
  if (text !== null) {
    try {
      const ranges = JSON.parse(text.replace(/^﻿/, '')).section_ranges;
      // As the picker's own reader does: the tree's lanes, then the picker's fallback lanes.
      if (ranges && typeof ranges === 'object' && !Array.isArray(ranges)) return [...new Set([...Object.keys(ranges), ...LANES])];
    } catch { /* fall back to the picker's lanes */ }
  }
  return [...LANES];
}
/** The section-bearing files a tree holds: the legacy file, then each lane file. */
export function treeSources(read: Reader): SectionSource[] {
  const legacy = read(SELFTEST_PATH);
  if (legacy === null) throw new Error(`${SELFTEST_PATH} is missing`);
  return [{ file: SELFTEST_PATH, text: legacy }, ...treeLanes(read).flatMap(lane => {
    const text = read(laneTestPath(lane));
    return text === null ? [] : [{ file: laneTestPath(lane), text }];
  })];
}

type CheckRow = { match: RegExp; sections: number[] | 'named'; kept?: number[] };
function checkMapOf(read: Reader): { rows: CheckRow[]; wholeSuite: Set<string> } {
  const text = read(CHECK_MAP);
  if (text === null) return { rows: [], wholeSuite: new Set() };
  const parsed = JSON.parse(text.replace(/^﻿/, '')) as { paths?: { pattern: string; sections: number[] | 'named'; kept?: number[] }[]; wholeSuite?: Record<string, string> };
  return {
    rows: (parsed.paths ?? []).map(row => ({ match: new RegExp(row.pattern), sections: row.sections, kept: row.kept })),
    wholeSuite: new Set(Object.keys(parsed.wholeSuite ?? {})),
  };
}

// ---- Rule 2: the version-only bump (docs/releasing.md, "Existing release sequence" step 1) ----

const JSON_VERSION_FILES = ['kernel/package.json', '.codex-plugin/plugin.json', '.claude-plugin/plugin.json', '.claude-plugin/marketplace.json'];
const LOCKFILE = 'kernel/package-lock.json';
const LINK_FILES = (file: string) => file === 'llms-install.md' || file === '.claude/skills/library-help/SKILL.md' || /^\.claude\/skills\/library-help\/references\/[^/]+\.md$/.test(file);

function packageVersion(read: Reader): string | null {
  const text = read('kernel/package.json');
  if (text === null) return null;
  try { const version = JSON.parse(text.replace(/^﻿/, '')).version; return typeof version === 'string' ? version : null; } catch { return null; }
}
function restoreVersions(value: unknown, from: string, to: string): unknown {
  if (Array.isArray(value)) return value.map(item => restoreVersions(item, from, to));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) =>
    [key, key === 'version' && item === from ? to : restoreVersions(item, from, to)]));
  return value;
}
const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** Whether one file's whole change is bump edits only (`before` and `after` are its texts; both versions are known). */
export function versionOnly(file: string, before: string | null, after: string | null, old: string, next: string): boolean {
  if (before === null || after === null || before === after) return false;
  const json = (text: string) => { try { return JSON.parse(text.replace(/^﻿/, '')); } catch { return undefined; } };
  if (JSON_VERSION_FILES.includes(file)) {
    const a = json(before), b = json(after);
    return a !== undefined && b !== undefined && sameJson(restoreVersions(b, next, old), a);
  }
  if (file === LOCKFILE) {
    const a = json(before), b = json(after);
    if (a === undefined || b === undefined || b.version !== next || b.packages?.['']?.version !== next) return false;
    const restored = { ...b, version: old, packages: { ...b.packages, '': { ...b.packages[''], version: old } } };
    return sameJson(restored, a);
  }
  const was = before.split(/\r?\n/), now = after.split(/\r?\n/);
  const substituted = (a: string, b: string) => a !== b && a.split(old).join(next) === b;
  if (LINK_FILES(file)) return was.length === now.length && was.every((line, i) => line === now[i] || substituted(line, now[i]!));
  if (file === 'README.md') {
    const release = (line: string, version: string) => line.startsWith(`The current release is **${version}**`);
    return was.length === now.length && was.every((line, i) => line === now[i] || substituted(line, now[i]!)
      || (release(line, old) && release(now[i]!, next)) || (/^Status:/.test(line) && /^Status:/.test(now[i]!)));
  }
  if (file === 'docs/roadmap.md') {
    // The announcement line moves to the new version, and a new `### <next>:` Released entry is added; nothing else.
    const announce = (line: string, version: string) => line.startsWith(`**${version} is released.**`);
    let rest = now;
    const start = now.findIndex(line => line.startsWith(`### ${next}:`));
    if (start >= 0) {
      let end = start + 1;
      while (end < now.length && !/^#{1,3} /.test(now[end]!)) end += 1;
      rest = [...now.slice(0, start), ...now.slice(end)];
    }
    return rest.length === was.length && was.every((line, i) => line === rest[i] || (announce(line, old) && announce(rest[i]!, next)));
  }
  return false;
}

/** The picker's filename search (tools/section-select.mts rule (b) fallback): sections whose text names the file. */
export function sectionsNaming(file: string, sources: readonly SectionSource[]): number[] {
  const name = file.slice(file.lastIndexOf('/') + 1);
  const named = new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
  return [...new Set(sources.flatMap(source => {
    const lines = source.text.split(/\r?\n/);
    return sectionRanges(source.text).filter(range => named.test(lines.slice(range.start - 1, range.end).join('\n'))).map(range => range.section);
  }))].sort((a, b) => a - b);
}

// ---- Rule 4: self-test hunks (as the picker's rule (d) reads them) ----

/** The sections one self-test file's hunks select, or the line that forces full. */
export function hunkSections(text: string, hunks: readonly Hunk[]): { sections: number[] } | { full: string } {
  const ranges = sectionRanges(text);
  const lines = text.split(/\r?\n/);
  const blank = (line: number) => (lines[line - 1] ?? '').trim() === '';
  const inside = (line: number) => ranges.find(range => line >= range.start && line <= range.end);
  const chosen = new Set<number>();
  for (const hunk of hunks) {
    if (hunk.count === 0 && hunk.removedNonblank === false) continue;
    let first = Math.max(hunk.start, 1);
    let last = hunk.count === 0 ? (hunk.removedNonblank ? first - 1 : first) : hunk.start + hunk.count - 1;
    if (hunk.count > 0) {
      while (first <= last && blank(first)) first += 1;
      while (last >= first && blank(last)) last -= 1;
      if (first > last && !hunk.removedNonblank) continue;
    }
    const after = hunk.count === 0 ? hunk.start + 1 : hunk.start + hunk.count;
    const before = hunk.count === 0 ? hunk.start : hunk.start - 1;
    const removalHome = hunk.removedNonblank ? inside(before) : undefined;
    const removalIsLocal = removalHome !== undefined && removalHome === inside(after);
    const touched = new Set<number>();
    if (removalIsLocal) touched.add(removalHome.section);
    // A pure addition git split another way: one line outside every section equal to the line just after the hunk.
    const swappable = hunk.count > 0 && (hunk.oldCount ?? 0) === 0 && inside(after) !== undefined ? lines[after - 1] : undefined;
    let swapped = false, stray: number | undefined;
    for (let line = first; line <= last; line += 1) {
      if (hunk.count > 0 && blank(line)) continue;
      const home = inside(line);
      if (home) touched.add(home.section);
      else if (!swapped && swappable !== undefined && lines[line - 1] === swappable) { swapped = true; touched.add(inside(after)!.section); }
      else stray ??= line;
    }
    if (stray !== undefined) return { full: `line ${stray} is outside every section` };
    if (hunk.removedNonblank && !removalIsLocal) return { full: `the hunk at line ${hunk.start} may have removed text outside a section` };
    if (touched.size > 1 && (hunk.oldCount ?? 0) > 0) return { full: `the hunk at line ${hunk.start} replaces lines across sections ${[...touched].join(', ')}` };
    touched.forEach(section => chosen.add(section));
  }
  return { sections: [...chosen].sort((a, b) => a - b) };
}

// ---- One merge ----

/** What a merge's two trees say, independent of how the map is read. */
export interface MergeFacts {
  merge: string;
  parent: string;
  subject: string;
  changed: string[];
  /** Hunks of each changed section-bearing file, from `git diff -U0`. */
  hunks: Record<string, Hunk[]>;
  before: Reader;
  after: Reader;
  /** Claim pairs unioned over the anchor's first-parent commits up to this merge's parent. */
  history: Set<string>;
}

export interface Decision {
  narrowed: boolean;
  /** For a full merge: the rule and the file that forced it. */
  rule: string;
  file: string;
  selected: number[];
  /** Selected IDs the merge's runnable Linux inventory does not hold (diagnostics). */
  dropped: number[];
}

export interface Reading { name: 'A' | 'B'; files: (file: string) => number[] | undefined }
/** The map read two ways (see the header): A counts loaded files, B only files in which a function ran. */
export function readings(map: CoverageMap): Reading[] {
  return [
    { name: 'A', files: file => { const entry = map.files[file]; return entry ? [...entry.called, ...entry.loaded] : undefined; } },
    // B: a file no section ran a function in is not in the map, so a change to it forces full.
    { name: 'B', files: file => map.files[file]?.called.length ? map.files[file]!.called : undefined },
  ];
}

export function decide(facts: MergeFacts, map: CoverageMap, reading: Reading, options: { commandTablesExempt?: boolean; explicitRowsNarrow?: boolean } = {}): Decision {
  const full = (rule: string, file: string): Decision => ({ narrowed: false, rule, file, selected: [], dropped: [] });
  let beforeSources: SectionSource[], afterSources: SectionSource[], beforeClaims: Set<string>, afterClaims: Set<string>;
  try {
    beforeSources = treeSources(facts.before); afterSources = treeSources(facts.after);
    beforeClaims = claimPairs(facts.before); afterClaims = claimPairs(facts.after);
  } catch (error) { return full('unreadable', String((error as Error).message)); }
  const bearing = new Set([...beforeSources, ...afterSources].map(source => source.file));
  const checkMap = checkMapOf(facts.before);
  const changed = [...facts.changed].sort();

  // Rule 1.
  for (const file of changed) {
    if (POLICY_PATHS.includes(file) && !(options.commandTablesExempt && COMMAND_TABLES.includes(file))) return full('1 (policy path)', file);
    if (checkMap.wholeSuite.has(file) && !bearing.has(file)) return full('1 (whole-suite list)', file);
    if (file.startsWith('kernel/test/') && !bearing.has(file) && !isClaimMapFile(file)) return full('1 (shared test helper)', file);
  }
  const removed = [...beforeClaims].filter(claim => !afterClaims.has(claim)).sort();
  if (removed.length) return full('1 (claim removed)', removed[0]!.replace('\t', ' claims '));

  const chosen = new Set<number>();
  // Rule 2.
  const old = packageVersion(facts.before), next = packageVersion(facts.after);
  const bumped = new Set<string>();
  if (old !== null && next !== null && old !== next) {
    for (const file of changed) if (versionOnly(file, facts.before(file), facts.after(file), old, next)) bumped.add(file);
  }
  for (const file of bumped) sectionsNaming(file, afterSources).forEach(section => chosen.add(section));

  for (const file of changed) {
    if (bumped.has(file)) continue;
    // Rule 3.
    if (isClaimMapFile(file)) {
      for (const claim of afterClaims) if (!beforeClaims.has(claim)) chosen.add(Number(claim.split('\t')[0]));
      continue;
    }
    // Rule 4.
    if (bearing.has(file)) {
      const text = facts.after(file);
      if (text === null) return full('4 (self-test file removed)', file);
      const result = hunkSections(text, facts.hunks[file] ?? []);
      if ('full' in result) return full(`4 (${result.full})`, file);
      result.sections.forEach(section => chosen.add(section));
      continue;
    }
    // Rule 5.
    const executed = reading.files(file);
    const rows = checkMap.rows.filter(row => row.match.test(file) && Array.isArray(row.sections));
    // Diagnostics only (the plan's U4a keeps today's explicit rows; the Kickoff's rule 5 does not): an explicit row narrows.
    if (executed === undefined && options.explicitRowsNarrow && rows.length) {
      for (const row of rows) { (row.sections as number[]).forEach(section => chosen.add(section)); row.kept?.forEach(section => chosen.add(section)); }
      continue;
    }
    if (executed === undefined) return full('5 (not in the map)', file);
    executed.forEach(section => chosen.add(section));
    const snapshot = new Set([...Object.entries(map.claims).flatMap(([s, files]) => files.map(f => pair(s, f))), ...(map.wholeTreeSections ?? []).map(n => pair(n, WHOLE_TREE))]);
    for (const claims of [beforeClaims, afterClaims, facts.history, snapshot]) {
      for (const claim of claims) { const [section, claimed] = claim.split('\t'); if (claimCovers(claimed!, file)) chosen.add(Number(section)); }
    }
    for (const row of checkMap.rows) if (row.match.test(file)) {
      if (Array.isArray(row.sections)) row.sections.forEach(section => chosen.add(section));
      row.kept?.forEach(section => chosen.add(section));
    }
  }

  // Rule 6.
  Object.keys(map.unrecorded).forEach(section => chosen.add(Number(section)));
  ALWAYS_RUN.forEach(section => chosen.add(section));
  const smoke = facts.after(SMOKE_PATH);
  if (smoke !== null) {
    try { Object.keys(JSON.parse(smoke.replace(/^﻿/, '')).sections ?? {}).forEach(section => chosen.add(Number(section))); }
    catch { return full('6 (smoke sections unreadable)', SMOKE_PATH); }
  }
  const skips = facts.after(SKIP_PATH);
  const inventory = new Set(sectionsFor(plan(joinedText(afterSources), skips === null ? new Map() : parseSkipList(skips)), 'linux'));
  const all = [...chosen].sort((a, b) => a - b);
  return { narrowed: true, rule: bumped.size && bumped.size === changed.length ? '2 (version-only bump)' : '', file: '',
    selected: all.filter(section => inventory.has(section)), dropped: all.filter(section => !inventory.has(section)) };
}

/** The merge's full Linux inventory size, for the median over every merge. */
export function inventorySize(facts: MergeFacts): number {
  const skips = facts.after(SKIP_PATH);
  return sectionsFor(plan(joinedText(treeSources(facts.after)), skips === null ? new Map() : parseSkipList(skips)), 'linux').length;
}

// ---- Git ----

function gitIn(repo: string) {
  const cache = new Map<string, string | null>();
  const run = (args: string[]) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
  const show = (rev: string): Reader => (file: string) => {
    const key = `${rev}:${file}`;
    if (!cache.has(key)) { try { cache.set(key, run(['show', key])); } catch { cache.set(key, null); } }
    return cache.get(key)!;
  };
  return { run, show };
}

const median = (values: readonly number[]) => {
  if (!values.length) return NaN;
  const sorted = [...values].sort((a, b) => a - b), middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
};

export interface ReplayResult {
  tip: string;
  map: { sha: string; runId: string | null };
  anchor: string;
  /** The claim history's gaps: the first-parent commits whose claim maps did not read (complete when none). */
  claimHistory: { complete: boolean; unreadable: string[] };
  merges: { merge: string; subject: string; inventory: number | null; A: Decision; B: Decision; commandTablesAlone: { A: boolean; B: boolean }; explicitRows: { A: boolean; B: boolean } }[];
}

export function replay(options: { repo: string; map: CoverageMap; mapFile: string; merges: number; tip: string }): { text: string; data: ReplayResult } {
  const git = gitIn(options.repo);
  const tip = git.run(['rev-parse', '--verify', `${options.tip}^{commit}`]).trim();
  const merges = git.run(['rev-list', '--first-parent', '--merges', '-n', String(options.merges), tip]).split(/\r?\n/).filter(Boolean).reverse();
  if (!merges.length) throw new Error(`no first-parent merges below ${tip}`);
  // The claim-history anchor: every first-parent commit from the oldest sampled merge's parent up to each base.
  const anchor = git.run(['rev-parse', `${merges[0]}^1`]).trim();
  const chain = [anchor, ...git.run(['rev-list', '--first-parent', '--reverse', `${anchor}..${tip}`]).split(/\r?\n/).filter(Boolean)];
  const claimFiles = new Set(git.run(['log', '--first-parent', '--format=%H', `${anchor}..${tip}`, '--', COVERS_PATH, 'kernel/test/*.covers.json', 'kernel/test/**/*.covers.json']).split(/\r?\n/).filter(Boolean));
  const historyAt = new Map<string, Set<string>>();
  let union = new Set<string>(), current = new Set<string>();
  const unreadable: string[] = [];
  for (const commit of chain) {
    // An unreadable claim map adds nothing, and the table says the history is incomplete, naming the commit.
    if (commit === anchor || claimFiles.has(commit)) { try { current = claimPairs(git.show(commit)); } catch { unreadable.push(commit); } }
    union = new Set([...union, ...current]);
    historyAt.set(commit, union);
  }
  const rows: string[] = [];
  const results: { merge: string; subject: string; inventory: number; decisions: Record<'A' | 'B', Decision>; exempt: Record<'A' | 'B', Decision>; rowsNarrow: Record<'A' | 'B', Decision> }[] = [];
  for (const merge of merges) {
    const parent = git.run(['rev-parse', `${merge}^1`]).trim();
    const subject = git.run(['log', '-1', '--format=%s', merge]).trim();
    const changed = git.run(['diff', '--name-only', '--no-renames', parent, merge]).split(/\r?\n/).filter(Boolean);
    const facts: MergeFacts = { merge, parent, subject, changed, hunks: {}, before: git.show(parent), after: git.show(merge), history: historyAt.get(parent) ?? new Set() };
    let bearing: Set<string>;
    try { bearing = new Set([...treeSources(facts.before), ...treeSources(facts.after)].map(source => source.file)); } catch { bearing = new Set(); }
    for (const file of changed) if (bearing.has(file)) facts.hunks[file] = parseHunks(git.run(['diff', '-U0', '--no-renames', parent, merge, '--', file]));
    const decisions = {} as Record<'A' | 'B', Decision>, exempt = {} as Record<'A' | 'B', Decision>, rowsNarrow = {} as Record<'A' | 'B', Decision>;
    for (const reading of readings(options.map)) {
      decisions[reading.name] = decide(facts, options.map, reading);
      exempt[reading.name] = decide(facts, options.map, reading, { commandTablesExempt: true });
      rowsNarrow[reading.name] = decide(facts, options.map, reading, { explicitRowsNarrow: true });
    }
    let inventory = NaN;
    try { inventory = inventorySize(facts); } catch { /* left out of the median over every merge */ }
    results.push({ merge, subject, inventory, decisions, exempt, rowsNarrow });
    const cell = (d: Decision) => d.narrowed ? `narrowed ${String(d.selected.length).padStart(4)}` : 'full         ';
    const why = (name: 'A' | 'B') => {
      const d = decisions[name];
      return d.narrowed ? `${d.rule ? `rule ${d.rule}` : 'narrowed'}${d.dropped.length ? `, dropped ${d.dropped.join(',')}` : ''}` : `rule ${d.rule}, ${d.file}`;
    };
    const reason = why('A') === why('B') ? why('A') : `A: ${why('A')}; B: ${why('B')}`;
    rows.push(`${merge.slice(0, 8)}  A ${cell(decisions.A)}  B ${cell(decisions.B)}  ${reason}  | ${subject.slice(0, 70)}`);
  }
  const summary = (name: 'A' | 'B') => {
    const narrowed = results.filter(r => r.decisions[name].narrowed);
    const counts = narrowed.map(r => r.decisions[name].selected.length);
    const everyMerge = results.map(r => r.decisions[name].narrowed ? r.decisions[name].selected.length : r.inventory).filter(n => !Number.isNaN(n));
    const tables = results.filter(r => !r.decisions[name].narrowed && r.exempt[name].narrowed).length;
    const rows = results.filter(r => !r.decisions[name].narrowed && r.rowsNarrow[name].narrowed).length;
    return `reading ${name}: ${narrowed.length} of ${results.length} merges narrowed (${(100 * narrowed.length / results.length).toFixed(0)}%); `
      + `median selected ${median(counts)} sections over the narrowed merges, ${median(everyMerge)} over every merge (a full merge counted as its Linux inventory); `
      + `${tables} merges forced full by kernel/src/cli.ts or kernel/src/verbs.ts alone; `
      + `${rows} more would narrow if an explicit check-map row narrowed a path the map does not hold (the plan's U4a; not this replay's rule 5)`;
  };
  const data: ReplayResult = { tip, map: { sha: options.map.sha, runId: options.map.runId }, anchor, claimHistory: { complete: !unreadable.length, unreadable }, merges: results.map(r => ({
    merge: r.merge, subject: r.subject, inventory: Number.isNaN(r.inventory) ? null : r.inventory, A: r.decisions.A, B: r.decisions.B,
    commandTablesAlone: { A: !r.decisions.A.narrowed && r.exempt.A.narrowed, B: !r.decisions.B.narrowed && r.exempt.B.narrowed },
    explicitRows: { A: !r.decisions.A.narrowed && r.rowsNarrow.A.narrowed, B: !r.decisions.B.narrowed && r.rowsNarrow.B.narrowed },
  })) };
  const text = [
    `selection replay: the last ${results.length} first-parent merges of ${options.tip} at ${tip}`,
    `coverage map: ${options.mapFile}, candidate ${options.map.sha}, run ${options.map.runId ?? 'not given'}; ${Object.keys(options.map.files).length} files, `
      + `${options.map.sections.length} sections, ${Object.keys(options.map.unrecorded).length} unrecorded`,
    ...(unreadable.length ? [`claim history INCOMPLETE: the claim maps at ${unreadable.length} first-parent commit${unreadable.length === 1 ? '' : 's'} did not read (named under Assumptions)`] : []),
    '',
    'merge     reading A        reading B        rule and file (full), or narrowed  | subject',
    ...rows,
    '',
    summary('A'),
    summary('B'),
    '',
    'merges, oldest first: ' + merges.join(' '),
    '',
    'Assumptions:',
    '- Rollout held constant: every merge is judged as if the planner had been in place, from its own parent and merge trees.',
    `- Claim history (replay only): the claim pairs of every first-parent commit from the oldest sampled merge's parent (${anchor}) up to each merge's parent, plus the map's snapshot.`,
    unreadable.length
      ? `- Claim history INCOMPLETE: the claim maps at ${unreadable.length} first-parent commit${unreadable.length === 1 ? '' : 's'} did not read and add nothing to it (a claim only they held is missing, so later merges may narrow too far): ${unreadable.join(' ')}.`
      : '- Claim history complete: the claim maps at the anchor and at every first-parent commit that changed them read.',
    '- Reading A counts a file a section only loaded (its top level ran); reading B counts only a file in which the section ran a function, and a file no section ran a function in forces full under B. The plan\'s "functions with a nonzero count" reads either way.',
    '- Claims include the whole-source-tree readers (wholeTreeSections), which claim every kernel/src file; removing one forces full.',
    '- The version-only rule selects the sections whose text names a bump file (the picker\'s filename search), standing in for U2\'s versionBump row; static checks are not modelled.',
    '- Every narrowed merge adds the map\'s unrecorded sections and the always-run set (smoke sections, 1847, 155), kept to its runnable Linux inventory.',
    '- This is a narrowing estimate: what today\'s coverage would select for each historical change. It is not a count of misses; past misses are unknown.',
    '',
  ].join('\n');
  return { text, data };
}

function main(argv: string[]): number {
  const usage = 'usage: node tools/selection-replay.mts --map <coverage map> [--merges 50] [--tip <sha>] [--repo <repository>] [--json]';
  const values: Record<string, string> = {};
  const json = argv.includes('--json');
  argv = argv.filter(arg => arg !== '--json');
  for (let i = 0; i < argv.length; i += 2) {
    if (!['--map', '--merges', '--tip', '--repo'].includes(argv[i]!) || argv[i + 1] === undefined || values[argv[i]!] !== undefined) { process.stderr.write(`${usage}\n`); return 2; }
    values[argv[i]!] = argv[i + 1]!;
  }
  if (!values['--map']) { process.stderr.write(`${usage}\n`); return 2; }
  const merges = Number(values['--merges'] ?? 50);
  if (!Number.isInteger(merges) || merges < 1 || merges > 500) { process.stderr.write(`--merges takes a whole number from 1 to 500\n`); return 2; }
  const map = parseMap(fs.readFileSync(values['--map'], 'utf8'), values['--map']);
  const result = replay({ repo: path.resolve(values['--repo'] ?? ROOT), map, mapFile: values['--map'], merges, tip: values['--tip'] ?? 'master' });
  process.stdout.write(json ? JSON.stringify(result.data, null, 2) + '\n' : result.text);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.exitCode = main(process.argv.slice(2)); }
  catch (error) { process.stderr.write(`selection-replay: ${(error as Error).message}\n`); process.exitCode = 1; }
}
