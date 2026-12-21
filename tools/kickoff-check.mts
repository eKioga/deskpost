/**
 * IS THIS KICKOFF COMPLETE? (docs/kickoff-template.md; Eric, 2026-10-13: "proceed with your recommendations" to the
 * dev loop review's option A.) The orchestrator runs `node tools/kickoff-check.mts <file>` on a Kickoff's content file before
 * `hub edit --mode new-page`; since kickoffs/s174 row 1 the rules live in `kernel/src/kickoffcheck.ts`, which `hub edit` and
 * `deskpost kickoff check` call too, and this file is a thin wrapper that keeps the tool's usage, exits and lines.
 *
 * A COPY OUTSIDE A CHECKOUT REFUSES IN ONE LINE (c73-r2, section 556): `docs/adr` beside this copy is checked before the
 * kernel module is imported, so a copy with no checkout around it says so instead of failing on the import.
 * It reads the machine slot setting and checks BASE ancestry in slot mode; it never writes.
 */

const USAGE = 'node tools/kickoff-check.mts <kickoff file>: checks the sections docs/kickoff-template.md requires; --repo <dir> selects the BASE checkout; --train <register file> (internal/train/register.json) also checks its TRAIN id';

type KickoffCheck = typeof import('../kernel/src/kickoffcheck.ts');

function deletionPaths(text: string, kc: KickoffCheck, starts: ReturnType<KickoffCheck['sectionStarts']>): Set<string> {
  const rows = starts.findIndex(section => section.name === 'ROWS');
  const paths = new Set<string>();
  if (rows < 0) return paths;
  const { inside } = kc.fencedLines(text);
  const lines = text.split(/\r?\n/);
  let inRow = false;
  for (let index = starts[rows]!.line + 1; index < (starts[rows + 1]?.line ?? lines.length); index++) {
    if (inside[index]) continue;
    const line = lines[index]!;
    if (/^(\d+|S\d+)\. /.test(line)) inRow = true;
    const value = inRow ? /^\s*Deletes:\s*(.*)$/.exec(line)?.[1]?.trim() : undefined;
    // The shared verdict reports malformed declarations. Only send literal paths to Git.
    if (!value || !/^`[^`]+`(?:\s*,\s*`[^`]+`)*$/.test(value)) continue;
    for (const match of value.matchAll(/`([^`]+)`/g)) {
      const file = match[1]!;
      if (!/^[A-Za-z]:/.test(file) && !/[\\*?<>]/.test(file) &&
          file.split('/').every(part => part && part !== '.' && part !== '..')) paths.add(file);
    }
  }
  return paths;
}

async function searchDeletionMentions(root: string, base: string, paths: Set<string>) {
  const { spawnSync } = await import('node:child_process');
  const { repositoryNeutralEnv } = await import('../kernel/src/gitenv.ts');
  const env = repositoryNeutralEnv();
  const run = (directory: string, args: string[], noMatchAllowed = false, missing?: string) => {
    const argv = ['-C', directory, ...args];
    const git = spawnSync('git', argv, { encoding: 'utf8', windowsHide: true, env, maxBuffer: 64 * 1024 * 1024 });
    if (!git.error && (git.status === 0 || (noMatchAllowed && git.status === 1))) return git.stdout;
    const error = (git.error?.message || git.stderr || git.stdout || '').trim().split(/\r?\n/, 1)[0] || `git exited ${git.status}`;
    const command = argv.map(arg => /\s/.test(arg) ? JSON.stringify(arg) : arg).join(' ');
    throw new Error(`${missing ? `${missing} at base ${base}: ` : ''}git ${command}: ${error}`);
  };

  // Git grep scopes a tree search to the current directory by default.
  const top = run(root, ['rev-parse', '--show-toplevel']).replace(/\r?\n$/, '');
  const mentions: Record<string, { file: string; line: number }[]> = Object.create(null);
  for (const file of paths) {
    if (file.includes('\0')) throw new Error('invalid Git path ' + JSON.stringify(file) + ' at base ' + base);
    run(top, ['cat-file', '-e', `${base}:${file}`], false, `cannot verify ${file}`);
    const hits = run(top, ['grep', '--no-color', '-I', '-n', '-z', '-F', '-e', file, base, '--'], true);
    // With -z, Git delimits both the filename and the line number with NUL.
    const hit = /([^\0]+)\0([1-9]\d*)\0[^\n]*\n/gy;
    const references = [];
    for (let offset = 0; offset < hits.length;) {
      const fields = hit.exec(hits);
      if (!fields || !fields[1]!.startsWith(`${base}:`)) throw new Error(`cannot read git grep results for ${file} at base ${base}`);
      references.push({ file: fields[1]!.slice(base.length + 1), line: Number(fields[2]) });
      offset = hit.lastIndex;
    }
    mentions[file] = references;
  }
  return mentions;
}

async function main(argv: string[]): Promise<number> {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { fileURLToPath, pathToFileURL } = await import('node:url');
  if (argv[0] === '--help' || argv[0] === '-h') {
    process.stdout.write(`${USAGE}\n`);
    return 2;
  }
  let file: string | undefined, trainFile: string | undefined, repository: string | undefined;
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index]!;
    if (arg === '--train' && !trainFile && argv[index + 1] && !argv[index + 1]!.startsWith('-')) trainFile = argv[++index];
    else if (arg === '--repo' && !repository && argv[index + 1] && !argv[index + 1]!.startsWith('-')) repository = argv[++index];
    else if (!arg.startsWith('-') && !file) file = arg;
    else {
      process.stderr.write(`kickoff-check: cannot read argument '${arg}'; usage: ${USAGE}\n`);
      return 2;
    }
  }
  if (!file) {
    process.stderr.write(`usage: ${USAGE}\n`);
    return 2;
  }
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
    process.stderr.write(`kickoff-check: no such file: ${file}\n`);
    return 2;
  }
  const text = fs.readFileSync(file, 'utf8');
  const adrFolder = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'adr');
  if (!fs.existsSync(adrFolder)) {
    process.stderr.write(`kickoff-check: no docs/adr beside this copy of the tool (${adrFolder}): run it from inside a checkout\n`);
    return 2;
  }
  const adrFiles = fs.readdirSync(adrFolder);
  const kc = await import(pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'kernel', 'src', 'kickoffcheck.ts')).href) as typeof import('../kernel/src/kickoffcheck.ts');
  let train: { record: unknown } | undefined;
  let unreadable: string | null = null;
  if (trainFile) {
    try { train = { record: JSON.parse(fs.readFileSync(trainFile, 'utf8')) }; }
    catch (error) { unreadable = `cannot read train register '${trainFile}': ${(error as Error).message}`; }
  }
  // The source checker supplies checkout facts. The installed check can still check the form without them.
  let covers: Record<string, string[]> | undefined;
  let newPathMapped: ((file: string) => boolean) | undefined;
  let select: typeof import('./section-select.mts') | undefined;
  // With each lane's claim file (kickoffs/s210 row 3), merged as the commit check merges them.
  try {
    const selector = select = await import(pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), 'section-select.mts')).href) as typeof import('./section-select.mts');
    const repo = path.join(adrFolder, '..', '..');
    const {spawnSync} = await import('node:child_process');
    const mergeBase = spawnSync('git', ['-C', repo, 'merge-base', 'HEAD', 'origin/master'], {encoding: 'utf8', windowsHide: true});
    const head = spawnSync('git', ['-C', repo, 'rev-parse', 'HEAD'], {encoding: 'utf8', windowsHide: true});
    const base = mergeBase.status === 0 && head.status === 0 && mergeBase.stdout.trim() !== head.stdout.trim() ? mergeBase.stdout.trim() : null;
    covers = selector.mergeCovers(selector.coversFiles(name => {
      if (base !== null) {
        const shown = spawnSync('git', ['-C', repo, 'show', `${base}:${name}`], {encoding: 'utf8', windowsHide: true});
        return shown.status === 0 ? shown.stdout : null;
      }
      return fs.existsSync(path.join(repo, name)) ? fs.readFileSync(path.join(repo, name), 'utf8') : null;
    })).sections;
    newPathMapped = file => {
      if (fs.existsSync(path.join(repo, file)) || selector.pathChecks([file]).length) return true;
      // Mapped documents and section-only rules can have no named checks. The selector distinguishes them from absence.
      try { selector.selectSections({ changed: [file], selftestHunks: [], selftestText: '', covers: { schema: 1, about: '', sections: covers ?? {} } }); return true; }
      catch (error) { if ((error as Error).message.startsWith('unmapped changed path ')) return false; throw error; }
    };
  } catch (error) {
    const message = (error instanceof Error ? error.message : String(error)).replace(/\s*\r?\n\s*/g, ' ');
    process.stderr.write(`kickoff-check: warning: section claims unreadable (${message}); the pinned-section rule is off for this check\n`);
    covers = undefined;
  }
  // The lane rule requires readable, well-formed docs/areas.json (c155-r2 spare S2).
  let areas: import('../kernel/src/kickoffcheck.ts').KickoffAreas | undefined;
  // The new-section rule reads its numbers from the same file, and refuses a Kickoff adding sections when it cannot (s210 row 3).
  let areasText: string | null = null;
  let numbering: ReturnType<typeof kc.parseKickoffNumbering>;
  try { areasText = fs.readFileSync(path.join(adrFolder, '..', 'areas.json'), 'utf8'); numbering = kc.parseKickoffNumbering(areasText); }
  catch (error) { process.stderr.write(`kickoff-check: docs/areas.json cannot be read: ${(error as Error).message}\n`); return 1; }
  let shared: string[];
  try {
    const record = JSON.parse(areasText ?? '') as Partial<import('../kernel/src/kickoffcheck.ts').KickoffAreas> & { shared?: unknown };
    const listMap = (value: unknown) => !!value && typeof value === 'object' && Object.values(value).every(list => Array.isArray(list) && list.every(item => typeof item === 'string'));
    if (!record || !listMap(record.lanes) || !listMap(record.areas)) throw new Error('lanes and areas must map names to string lists');
    areas = { lanes: record.lanes!, areas: record.areas! };
    if (record.shared !== undefined && (!Array.isArray(record.shared) || record.shared.some(item => typeof item !== 'string'))) {
      throw new Error('shared must list paths');
    }
    shared = (record.shared ?? []) as string[];
  } catch (error) {
    process.stderr.write(`kickoff-check: docs/areas.json is malformed: ${(error as Error).message}\n`);
    return 1;
  }
  const checkout = path.resolve(adrFolder, '..', '..');
  const listed = new Set([...Object.values(areas.areas).flat(), ...shared]);
  for (const file of new Set(kc.ownsPaths(text).patterns)) {
    if (!/^(?:kernel\/(?:src|test)|tools)\//.test(file) || listed.has(file)) continue;
    if (fs.statSync(path.join(checkout, file), {throwIfNoEntry: false})?.isFile()) {
      process.stderr.write(`kickoff-check: warning: ${file} is absent from docs/areas.json; run node tools/areas.mts --check\n`);
    }
  }
  const { buildEnvelope, KICKOFF_ID } = await import('../kernel/src/kickoffenvelope.ts');
  const { KICKOFF_SIZE_LIMIT } = await import('../kernel/src/kickoff.ts');
  const name = path.basename(file, path.extname(file));
  const envelope = buildEnvelope(KICKOFF_ID.test(name) ? name : 'check', text);
  if (envelope.bytes > KICKOFF_SIZE_LIMIT) {
    process.stderr.write(`kickoff-check: warning: ${envelope.bytes} bytes exceeds the ${KICKOFF_SIZE_LIMIT} bytes limit; kickoff send to another office will refuse it.\n`);
  }
  const lines = text.split(/\r?\n/);
  const { sectionStarts } = kc;
  const starts = sectionStarts(text);
  const trainLine = starts.find(section => section.name === 'TRAIN')?.line ?? 0;
  const { inside, markers } = kc.fencedLines(text);
  const head = lines.slice(0, trainLine).filter((_, index) => !inside[index] && !markers[index]).join('\n');
  // Only the unfenced header supplies the base for both Git checks.
  const at = head.indexOf('as committed at');
  const base = at < 0 ? undefined : /^as committed at\s*`([a-f0-9]{40})`/.exec(head.slice(at))?.[1];
  const root = repository || process.env['DESKPOST_KICKOFF_TEST_REPOSITORY'] || checkout;
  const paths = deletionPaths(text, kc, starts);
  let trackedDeletionMentions: import('../kernel/src/kickoffcheck.ts').TrackedDeletionMentions | undefined;
  if (paths.size) {
    if (!base) {
      process.stderr.write('kickoff-check: Deletes: name the base in the header as a full 40-character lowercase SHA after "as committed at".\n');
      return 1;
    }
    try { trackedDeletionMentions = await searchDeletionMentions(root, base, paths); }
    catch (error) {
      process.stderr.write(`kickoff-check: Deletes: ${(error as Error).message}\n`);
      return 1;
    }
  }
  const { spawnSync } = await import('node:child_process');
  const { repositoryNeutralEnv } = await import('../kernel/src/gitenv.ts');
  const env = repositoryNeutralEnv();
  const readAtBase = (...args: string[]): string => {
    const result = spawnSync('git', ['-C', root, ...args], { encoding: 'utf8', windowsHide: true, env, maxBuffer: 64 * 1024 * 1024 });
    if (result.error || result.status !== 0) throw new Error(result.error?.message || result.stderr.trim() || `git exited ${result.status}`);
    return result.stdout;
  };
  let trackedPaths: Set<string> | undefined;
  let treeProblem = 'the header has no full base SHA';
  if (base) {
    try { trackedPaths = new Set(readAtBase('ls-tree', '--full-tree', '-r', '-z', '--name-only', base).split('\0').filter(Boolean)); }
    catch (error) { treeProblem = (error as Error).message; }
  }
  const selector = select;
  let mappedAtBase: ((file: string) => boolean) | undefined;
  if (selector && trackedPaths) {
    try {
      const baseMapping: Parameters<typeof selector.unmappedPaths>[2] = trackedPaths.has(selector.CHECK_MAP_PATH)
        ? JSON.parse(readAtBase('show', `${base}:${selector.CHECK_MAP_PATH}`))
        : { schema: 1, paths: [] };
      if (baseMapping?.schema !== 1 || !Array.isArray(baseMapping.paths)) throw new Error('invalid mapping');
      mappedAtBase = file => selector.unmappedPaths([file], { schema: 1, about: '', sections: {} }, baseMapping).length === 0;
    } catch (error) {
      process.stderr.write(`kickoff-check: cannot read ${selector.CHECK_MAP_PATH} at base ${base}: ${(error as Error).message}\n`);
      return 1;
    }
  }
  const toolBase = trackedPaths && {
    trackedPaths,
    mapped: mappedAtBase,
  };
  let existingSections: Set<number> | undefined;
  if (kc.explicitSectionNumbers(text).size) {
    try {
      if (!trackedPaths) throw new Error(treeProblem);
      if (!selector) throw new Error('the section selector could not be loaded');
      const sources = selector.sectionSources(name => trackedPaths.has(name) ? readAtBase('show', `${base}:${name}`) : null);
      existingSections = new Set(sources.flatMap(source => selector.sectionRanges(source.text).map(range => range.section)));
    } catch (error) {
      const message = (error as Error).message.replace(/\s*\r?\n\s*/g, ' ');
      process.stderr.write(`kickoff-check: warning: self-test section existence check skipped (${message})\n`);
    }
  }
  const verdict = kc.kickoffVerdict(text, { adrFiles, train, covers, areas, numbering, newPathMapped, trackedDeletionMentions, toolBase, existingSections });
  const { kickoffTitleUnit, branchUnit } = await import('./owns.mts');
  const unit = kickoffTitleUnit(text);
  const branches = [...new Set(Array.from(head.matchAll(/\bint\/[\w/-]+(?:\.[\w/-]+)*/g), match => match[0]))];
  if (unit) {
    if (branches.length > 1) {
      verdict.problems.push(`BRANCH: header names ${branches.join(' and ')}; a Kickoff continues one branch; keep only the branch for ${unit}.`);
    }
    for (const branch of branches) {
      const owner = branchUnit(branch);
      if (owner !== unit) verdict.problems.push(`BRANCH: header names ${branch}, which belongs to ${owner}, but the title names ${unit}; name a branch for ${unit}.`);
    }
  }
  const { textIdentityHits } = await import('./scan.ts');
  for (const { line, kind } of textIdentityHits(text).hits) {
    const label = kind === 'identity' ? 'identity term' : 'deployment value';
    process.stderr.write(`kickoff-check: warning: line ${line} names a private ${label}; name where the value comes from instead (a token item, a setting, a file the builder reads)\n`);
  }
  const smokeFile = path.join(checkout, 'kernel', 'test', 'smoke-sections.json');
  if (fs.existsSync(smokeFile)) {
    const smoke = new Set(Object.keys(JSON.parse(fs.readFileSync(smokeFile, 'utf8')).sections));
    for (const [index, line] of lines.entries()) {
      const catches = /\bCatches here:\s*(.*)/i.exec(line)?.[1];
      if (!catches || /\b(?:runners?|push tier|Linux check)\b/i.test(catches)) continue;
      const selection = /\bcommit tier runs\s+(?:(?:the\s+)?(?:(?:new|changed|smoke)\s+)?sections?\s+)?(`?\d+`?(?:\s*(?:,\s*(?:and\s+)?|and\s+|to\s+)\s*`?\d+`?)*)/i.exec(catches)?.[1];
      if (!selection) continue;
      const deferred = new Set<number | string>();
      for (const match of selection.matchAll(/(\d+)`?(?:\s+to\s+`?(\d+))?/gi)) {
        const first = Number(match[1]), last = Number(match[2] ?? match[1]);
        if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last)) continue;
        if (last - first > 10_000) {
          deferred.add(`${first} to ${last}`);
          continue;
        }
        for (let section = first; section <= last; section++) {
          if (!smoke.has(String(section))) deferred.add(section);
        }
      }
      if (deferred.size) {
        process.stderr.write(`kickoff-check: warning: line ${index + 1}: the bounded commit tier may leave section(s) ${[...deferred].join(', ')} to the runners (tools/gate.ts boundedCommitSelection); say "the commit tier or, when it defers them, the runners"\n`);
      }
    }
  }
  if (unreadable !== null) verdict.problems.push(unreadable);
  const { readSlots } = await import(pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'kernel', 'test', 'gate-lock.ts')).href) as typeof import('../kernel/test/gate-lock.ts');
  const slots = readSlots(line => process.stderr.write(line + '\n'));
  if (slots) {
    if (!base) {
      const held = at < 0 ? '' : (/^as committed at[ \t]*`([^`]*)`/.exec(head.slice(at))?.[1] ?? /^as committed at[ \t]+([^\s`]+)/.exec(head.slice(at))?.[1]?.replace(/[.,;:!?]+$/, '') ?? '');
      verdict.problems.push(`BASE: header holds ${held ? JSON.stringify(held) : 'nothing'} after "as committed at"; name the base in full: a full 40-character lowercase SHA is needed.`);
    }
    else {
      const git = spawnSync('git', ['-C', root, 'merge-base', '--is-ancestor', slots.u2Tip, base], { encoding: 'utf8', windowsHide: true });
      if (git.status === 1) verdict.problems.push(`BASE: ${base} is before recorded U2 ${slots.u2Tip}; a Kickoff on code before U2 would not see the gate slots; rebase the unit's base, or --set-slots off first.`);
      else if (git.status !== 0) {
        const error = git.error?.message || `${git.stderr}${git.stdout}`.trim().split(/\r?\n/)[0] || `git exited ${git.status}`;
        verdict.problems.push(`BASE: cannot compare ${base} with recorded U2 ${slots.u2Tip}: ${error}`);
      }
    }
  }
  process.stdout.write(kc.verdictText(file, verdict));
  return verdict.problems.length === 0 ? 0 : 1;
}

const invoked = process.argv[1] ?? '';
if (/kickoff-check\.mts$/.test(invoked.replace(/\\/g, '/'))) {
  // Let piped output drain, including long lists of unsettled references.
  main(process.argv.slice(2)).then(code => { process.exitCode = code; });
}
