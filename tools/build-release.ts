/** Build the release artifacts without PowerShell, preserving the release folder's public format. */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateRawSync } from 'node:zlib';
import { auditRelease, auditTree, readZipEntries, resolveCommit } from '../kernel/src/releaseaudit.ts';
import { adapterClosure, releaseFiles } from '../kernel/src/releasefiles.ts';
import { psConvertToJson } from '../kernel/src/psjson.ts';
import { psSortCompare } from '../kernel/src/pssort.ts';
import { repositoryNeutralEnv } from '../kernel/src/gitenv.ts';

const tools = path.dirname(fileURLToPath(import.meta.url));
const platforms = {
  'win-x64': 'bun-windows-x64',
  'win-arm64': 'bun-windows-arm64',
  'macos-arm64': 'bun-darwin-arm64',
  'macos-x64': 'bun-darwin-x64',
  'linux-x64': 'bun-linux-x64',
  'linux-arm64': 'bun-linux-arm64',
} as const;
type Platform = keyof typeof platforms;
const looseFiles = ['install.ps1', 'install.sh', 'llms-install.md'];
const hookFiles = {
  codex: '.codex-plugin/hooks.json',
  claude: '.claude-plugin/hooks/hooks.json',
} as const;

function run(command: string, args: string[], cwd: string, env = process.env): string {
  const result = spawnSync(command, args, { cwd, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true });
  if (result.error || result.status !== 0) {
    throw new Error([command, ...args].join(' ') + ' failed: ' +
      (result.error?.message ?? [result.stdout, result.stderr].join('\n').trim()));
  }
  return result.stdout;
}

function canonicalPath(file: string): string {
  if (fs.existsSync(file)) return fs.realpathSync(file);
  const parent = canonicalPath(path.dirname(file));
  return path.join(parent, path.basename(file));
}

function options(args: string[]) {
  const values = new Map<string, string>();
  let json = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg === '--json') {
      json = true;
      continue;
    }
    if (!['--source-root', '--destination', '--target', '--bun'].includes(arg)) {
      throw new Error('unknown argument ' + arg);
    }
    const value = args[++i];
    if (!value || value.startsWith('--')) throw new Error(arg + ' needs a value');
    values.set(arg, value);
  }
  const destination = values.get('--destination');
  if (!destination) throw new Error('pass --destination <empty folder>');
  const requested = (values.get('--target') ?? 'win-x64').split(',').map(name => name.trim().toLowerCase());
  const targets = requested.includes('all') ? Object.keys(platforms) : requested;
  for (const name of targets) {
    if (!Object.hasOwn(platforms, name)) {
      throw new Error('unknown target ' + JSON.stringify(name) + '. The targets are: ' + Object.keys(platforms).join(', ') + ', or all.');
    }
  }
  if (new Set(targets).size !== targets.length) throw new Error('duplicate target would write the same archive twice');
  const sourceSpelling = path.resolve(values.get('--source-root') ?? path.join(tools, '..'));
  return {
    sourceSpelling,
    source: fs.realpathSync(sourceSpelling),
    destination: canonicalPath(path.resolve(destination)),
    bun: values.has('--bun') ? path.resolve(values.get('--bun')!) : 'bun',
    targets: targets as Platform[],
    json,
  };
}

function version(root: string, manifest: string): string {
  const raw = JSON.parse(fs.readFileSync(path.join(root, manifest), 'utf8')).version;
  if (typeof raw !== 'string' || !/^[0-9A-Za-z.+-]+$/.test(raw.trim())) {
    throw new Error(manifest + ' has no usable release version');
  }
  return raw.trim();
}

/** One committed file of the public tree: its path, its Git mode and its blob. */
export type PublicTreeEntry = { path: string; mode: string; oid: string };

/**
 * The public tree of a reviewed commit (kickoffs/s230-r2 row 1): the commit's own `git ls-tree -r -z` entries, filtered by
 * the commit's own `tools/public-tree.json` with the walk's rules, so a hidden `skip-worktree` file or a later allowlist
 * cannot change the list. A symbolic link or a submodule in the public tree is refused, as the walk refuses a link.
 */
export function publicTreeEntries(root: string, commit: string): PublicTreeEntry[] {
  const read = (args: string[], what: string): Buffer => {
    const ran = spawnSync('git', args, { cwd: root, env: repositoryNeutralEnv(), maxBuffer: 1 << 30, windowsHide: true });
    if (ran.error || ran.status !== 0) throw new Error('the reviewed commit has no readable ' + what);
    return ran.stdout;
  };
  let data: { directories: string[]; files: string[]; deny: string[] };
  try {
    data = JSON.parse(read(['show', commit + ':tools/public-tree.json'], 'tools/public-tree.json').toString('utf8'));
  } catch (error) {
    throw error instanceof SyntaxError ? new Error("the reviewed commit's tools/public-tree.json is not JSON") : error;
  }
  if (!Array.isArray(data.directories) || !Array.isArray(data.files) || !Array.isArray(data.deny)) {
    throw new Error("the reviewed commit's tools/public-tree.json lacks directories, files or deny");
  }
  const deny = data.deny.map(pattern => new RegExp(pattern, 'i'));
  // The walk tests every path from the listed entry down to the file; so does this.
  const denied = (start: string, file: string) => {
    const parts = file.split('/');
    for (let depth = start.split('/').length; depth <= parts.length; depth++) {
      if (deny.some(pattern => pattern.test(parts.slice(0, depth).join('/')))) return true;
    }
    return false;
  };
  const selected: PublicTreeEntry[] = [];
  for (const record of read(['ls-tree', '-r', '-z', '--full-tree', commit], 'tree').toString('utf8').split('\0')) {
    if (!record) continue;
    const tab = record.indexOf('\t');
    const [mode, type, oid] = record.slice(0, tab).split(' ');
    const file = record.slice(tab + 1);
    const start = data.files.includes(file) ? file : data.directories.find(directory => file.startsWith(directory + '/'));
    if (start === undefined || denied(start, file)) continue;
    if (mode === '120000') throw new Error('the public tree contains a symbolic link: ' + file);
    if (type !== 'blob') throw new Error('the public tree contains a submodule: ' + file);
    selected.push({ path: file, mode: mode!, oid: oid! });
  }
  return selected;
}

/**
 * Every file the public allowlist admits under `root`, before `releaseFiles` narrows the archive list. With `commit`, the
 * reviewed commit's own public tree (`publicTreeEntries`); without, the working files under this tool's allowlist.
 */
export function publicTreeFiles(root: string, commit?: string): string[] {
  if (commit) return publicTreeEntries(root, commit).map(entry => entry.path);
  const data = JSON.parse(fs.readFileSync(path.join(tools, 'public-tree.json'), 'utf8')) as {
    directories: string[]; files: string[]; deny: string[];
  };
  const deny = data.deny.map(pattern => new RegExp(pattern, 'i'));
  const selected = new Set<string>();
  const walk = (relative: string, type?: 'directory' | 'file') => {
    if (deny.some(pattern => pattern.test(relative))) return;
    const full = path.join(root, relative);
    const stat = fs.lstatSync(full, { throwIfNoEntry: false });
    if (!stat) return;
    if (stat.isSymbolicLink()) throw new Error('the public tree contains a symbolic link: ' + relative);
    if (type !== 'file' && stat.isDirectory()) {
      for (const entry of fs.readdirSync(full)) walk(relative + '/' + entry);
    } else if (type !== 'directory' && stat.isFile()) {
      selected.add(relative);
    }
  };
  for (const directory of data.directories) walk(directory, 'directory');
  for (const file of data.files) walk(file, 'file');
  return [...selected];
}

function selectedFiles(root: string): string[] {
  const selected = new Set(publicTreeFiles(root));
  const read = (file: string) => {
    const full = path.join(root, file);
    return fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : null;
  };
  const missing = adapterClosure(read).filter(file => !selected.has(file));
  if (missing.length) throw new Error('the reader adapter needs files outside the public tree: ' + missing.join(', '));
  return releaseFiles([...selected], read);
}

function releaseJson(value: Parameters<typeof psConvertToJson>[0]): string {
  return psConvertToJson(value).replace(/[\u0085\u2028\u2029]/g,
    character => '\\u' + character.charCodeAt(0).toString(16).padStart(4, '0')) + '\n';
}

function compareReleasePaths(a: string, b: string): number {
  return psSortCompare(a.replaceAll('/', '\\'), b.replaceAll('/', '\\'));
}

export function renderWindowsHooks(text: string, kind: keyof typeof hookFiles): string {
  const document = JSON.parse(text) as {
    hooks: Record<string, { hooks: { command?: string; args?: string[] }[] }[]>;
  };
  for (const blocks of Object.values(document.hooks)) {
    for (const block of blocks) {
      for (const hook of block.hooks) {
        if (kind === 'codex') {
          if (hook.command?.startsWith('"')) hook.command = '& ' + hook.command;
          continue;
        }
        if (Object.hasOwn(hook, 'args')) continue;
        const tail = /^"\$\{CLAUDE_PLUGIN_ROOT\}\/bin\/library" (\S.*)$/.exec(hook.command ?? '')?.[1];
        if (!tail || /["'\x60]/.test(tail)) {
          throw new Error('cannot render Claude hook command in Windows exec form: ' + hook.command);
        }
        hook.command = '$' + '{CLAUDE_PLUGIN_ROOT}/bin/library.exe';
        hook.args = tail.split(/\s+/);
      }
    }
  }
  return releaseJson(document);
}

function sha256(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Write a single-disk ZIP32 with explicit archive order and POSIX permissions. */
export function writeReleaseZip(
  archive: string, rootName: string, stage: string, files: string[], executable: string,
): void {
  if (files.length >= 0xffff) throw new Error('too many files for a ZIP32 release');
  const central: Buffer[] = [];
  const fd = fs.openSync(archive, 'wx');
  let offset = 0;
  const write = (bytes: Buffer) => {
    if (offset + bytes.length >= 0xffffffff) throw new Error('release is too large for ZIP32');
    for (let written = 0; written < bytes.length;) {
      written += fs.writeSync(fd, bytes, written, bytes.length - written);
    }
    offset += bytes.length;
  };
  try {
    for (const file of files) {
      const name = Buffer.from(rootName + '/' + file);
      const full = path.join(stage, file);
      const content = fs.readFileSync(full);
      const compressed = deflateRawSync(content);
      const date = fs.statSync(full).mtime;
      const dosDate = ((Math.max(1980, Math.min(2107, date.getFullYear())) - 1980) << 9) |
        ((date.getMonth() + 1) << 5) | date.getDate();
      const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
      const local = Buffer.alloc(30);
      local.writeUInt32LE(0x04034b50);
      local.writeUInt16LE(20, 4);
      local.writeUInt16LE(0x0800, 6); // UTF-8 file name
      local.writeUInt16LE(8, 8); // Deflate
      local.writeUInt16LE(dosTime, 10);
      local.writeUInt16LE(dosDate, 12);
      local.writeUInt32LE(crc32(content), 14);
      local.writeUInt32LE(compressed.length, 18);
      local.writeUInt32LE(content.length, 22);
      local.writeUInt16LE(name.length, 26);
      const directory = Buffer.alloc(46);
      directory.writeUInt32LE(0x02014b50);
      directory.writeUInt16LE(0x0314, 4); // ZIP 2.0, Unix mode attributes
      local.copy(directory, 6, 4, 30);
      directory.writeUInt32LE(((file === executable ? 0o100755 : 0o100644) << 16) >>> 0, 38);
      directory.writeUInt32LE(offset, 42);
      central.push(directory, name);
      write(local);
      write(name);
      write(compressed);
    }
    const start = offset;
    for (const record of central) write(record);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50);
    end.writeUInt16LE(files.length, 8);
    end.writeUInt16LE(files.length, 10);
    end.writeUInt32LE(offset - start, 12);
    end.writeUInt32LE(start, 16);
    write(end);
  } finally {
    fs.closeSync(fd);
  }
}

type ZipDifference = {
  kind: 'order' | 'missing' | 'added' | 'mode' | 'size' | 'sha256';
  path: string;
  published?: number | string;
  rebuilt?: number | string;
};

/** The audit reader checks ZIP structure and inflates the bytes. Read the central directory modes it does not expose. */
function describeZip(archive: string) {
  const zip = fs.readFileSync(archive);
  const entries = readZipEntries(archive);
  let end = zip.length - 22;
  while (end >= Math.max(0, zip.length - 22 - 0xffff)) {
    if (zip.readUInt32LE(end) === 0x06054b50 && end + 22 + zip.readUInt16LE(end + 20) === zip.length) break;
    end--;
  }
  if (end < Math.max(0, zip.length - 22 - 0xffff) || zip.readUInt16LE(end + 10) !== entries.length) {
    throw new Error(archive + ': expected a release ZIP with only file entries');
  }
  let at = zip.readUInt32LE(end + 16);
  const records = new Map<string, { mode: number; size: number; sha256: string }>();
  for (const entry of entries) {
    const nameLength = zip.readUInt16LE(at + 28);
    const name = zip.toString('utf8', at + 46, at + 46 + nameLength);
    if (name !== entry.path || records.has(name)) throw new Error(archive + ': unexpected or duplicate entry ' + name);
    records.set(name, {
      mode: zip.readUInt32LE(at + 38) >>> 16, size: entry.bytes.length, sha256: sha256(entry.bytes),
    });
    at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return records;
}

export function compareReleaseZips(published: string, rebuilt: string) {
  const original = describeZip(published);
  const actual = describeZip(rebuilt);
  const differences: ZipDifference[] = [];
  const names = [...original.keys()].filter(name => actual.has(name));
  const actualNames = [...actual.keys()].filter(name => original.has(name));
  for (const [index, name] of names.entries()) {
    if (name !== actualNames[index]) {
      differences.push({ kind: 'order', path: name, published: name, rebuilt: actualNames[index] });
    }
  }
  for (const [name, before] of original) {
    const after = actual.get(name);
    if (!after) {
      differences.push({ kind: 'missing', path: name });
      continue;
    }
    for (const key of ['mode', 'size', 'sha256'] as const) {
      if (before[key] !== after[key]) {
        differences.push({ kind: key, path: name, published: before[key], rebuilt: after[key] });
      }
    }
  }
  for (const name of actual.keys()) {
    if (!original.has(name)) differences.push({ kind: 'added', path: name });
  }
  return { publishedEntries: original.size, rebuiltEntries: actual.size, differences };
}

function build({ source, sourceSpelling, destination, bun, targets }: ReturnType<typeof options>) {
  const host = ({ win32: 'win', darwin: 'macos', linux: 'linux' } as Record<string, string>)[process.platform] + '-' + process.arch;
  const bunVersion = run(bun, ['--version'], source).trim();
  const parts = /^\d+\.\d+\.\d+(?:\.\d+)?$/.test(bunVersion) ? bunVersion.split('.').map(Number) : [];
  const [major = 0, minor = 0, patch = 0] = parts;
  if (major < 1 || (major === 1 && (minor < 4 || (minor === 4 && patch < 4)))) {
    throw new Error('Bun ' + bunVersion + ' is unsupported; a release requires Bun 1.4.4 or later');
  }
  const absolute = (file: string) => process.platform === 'win32' ? file.toLowerCase() : file;
  const relative = path.relative(absolute(source), absolute(destination));
  if (!relative || (relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative))) {
    throw new Error('destination is inside the program tree: ' + destination);
  }
  if (fs.existsSync(destination) && (!fs.statSync(destination).isDirectory() || fs.readdirSync(destination).length)) {
    throw new Error('destination already holds files or is not a directory: ' + destination);
  }
  const plugin = version(source, '.codex-plugin/plugin.json');
  const binary = version(source, 'kernel/package.json');
  const files = selectedFiles(source);
  if (!files.length) throw new Error('the public allowlist admits no file under ' + source);
  const folded = files.map(file => file.toLowerCase());
  if (new Set(folded).size !== folded.length || folded.some(file =>
    file === 'release.json' || file === '.inventory.json' || file === 'bin' || file.startsWith('bin/'))) {
    throw new Error('the public tree contains colliding release paths');
  }
  const loose = looseFiles.filter(file => fs.existsSync(path.join(source, file)));
  let commit: string | null = null;
  let dirty: number | null = null;
  if (fs.existsSync(path.join(source, '.git'))) {
    const git = (args: string[]) => run('git', args, source, repositoryNeutralEnv());
    const index = new Set(git(['ls-files', '-z']).split('\0'));
    const untracked = files.filter(file => !index.has(file));
    if (untracked.length) throw new Error('the public allowlist admits files git does not track: ' + untracked.slice(0, 10).join(', '));
    commit = resolveCommit(source, 'HEAD');
    const status = git(['status', '--porcelain', '-z', '--', ...files]).split('\0').filter(Boolean);
    dirty = 0;
    for (let i = 0; i < status.length; i++) {
      dirty++;
      if (/^[RC]|^.[RC]/.test(status[i]!)) i++;
    }
    const input = auditTree(source, [...new Set([...files, ...loose])], source, commit);
    if (input.differs.length || input.not_in_commit.length) {
      throw new Error("the build's input does not equal the commit's blobs: " + [...input.differs, ...input.not_in_commit].join(', '));
    }
  }
  for (const installer of looseFiles.slice(0, 2)) {
    if (!loose.includes(installer)) throw new Error('missing loose installer ' + installer);
  }
  if (loose.includes('llms-install.md')) {
    const page = fs.readFileSync(path.join(source, 'llms-install.md'), 'utf8');
    const base = 'releases/download/v' + plugin;
    if (!page.toLowerCase().includes('**deskpost ' + plugin.toLowerCase() + '.**') || !page.includes(base) ||
        /releases\/download\/v\d/i.test(page.replaceAll(base, ''))) {
      throw new Error('llms-install.md must name this release only: ' + base);
    }
  }

  const home = os.homedir();
  const accountHome = home.replace(/^[a-z]:/i, '').split(/[/\\]+/).filter(Boolean).length >= 2;
  const bunExecutable = path.isAbsolute(bun) ? bun : run(bun, ['--print', 'process.execPath'], source).trim();
  const buildPaths = new Set([
    sourceSpelling, source, process.cwd(), path.dirname(bunExecutable),
    path.dirname(fs.realpathSync(bunExecutable)), process.env.USERPROFILE,
    accountHome ? home : undefined,
  ].filter((item): item is string => Boolean(item))
    .map(item => item.replace(/[/\\]+$/, '')).filter(Boolean));

  fs.mkdirSync(destination, { recursive: true });
  const stageParent = fs.mkdtempSync(path.join(destination, '.stage-'));
  const archives = [];
  try {
    for (const platform of targets) {
      const rootName = 'deskpost-' + plugin + '-' + platform;
      const stage = path.join(stageParent, rootName);
      for (const file of files) {
        const target = path.join(stage, file);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.copyFileSync(path.join(source, file), target);
      }
      const rendered = [];
      if (platform.startsWith('win-')) {
        for (const kind of ['codex', 'claude'] as const) {
          const target = path.join(stage, hookFiles[kind]);
          fs.writeFileSync(target, renderWindowsHooks(fs.readFileSync(target, 'utf8'), kind));
          rendered.push(hookFiles[kind]);
        }
      }
      const executable = platform.startsWith('win-') ? 'bin/library.exe' : 'bin/library';
      const stagedBinary = path.join(stage, executable);
      fs.mkdirSync(path.dirname(stagedBinary), { recursive: true });
      run(bun, ['build', '--compile', '--target=' + platforms[platform], '--define',
        'LIBRARY_KERNEL_VERSION=' + JSON.stringify(binary), 'kernel/src/cli.ts', '--outfile', stagedBinary], source);
      const built = fs.readFileSync(stagedBinary);
      const binaryText = [
        built.toString('latin1').toLowerCase(),
        built.toString('utf16le').toLowerCase(),
        built.subarray(1).toString('utf16le').toLowerCase(),
      ];
      for (const buildPath of buildPaths) {
        const lower = buildPath.toLowerCase();
        const forms = [lower.replaceAll('\\', '/'), lower.replaceAll('/', '\\')];
        if (forms.some(form => binaryText.some(text => text.includes(form)))) {
          throw new Error('the built ' + platform + ' binary carries a path of the build machine: ' + buildPath);
        }
      }
      const tuple = {
        schema: 1, name: 'deskpost', platform, plugin_version: plugin, binary_version: binary,
        workspace_schema: 1, source_commit: commit,
      };
      fs.writeFileSync(path.join(stage, 'release.json'), releaseJson(tuple));
      const withTuple = [...files, executable, 'release.json'].sort(compareReleasePaths);
      const inventory = withTuple.map(file => ({ path: file, sha256: sha256(fs.readFileSync(path.join(stage, file))) }));
      fs.writeFileSync(path.join(stage, '.inventory.json'), releaseJson({ schema: 1, files: inventory }));
      let smoke = 'not run: built for another platform';
      if (platform === host) {
        const report = JSON.parse(run(stagedBinary, ['--version'], stage));
        if (report.compiled !== true || report.binary_version !== binary || report.plugin_version !== plugin ||
            absolute(path.resolve(report.program_root)) !== absolute(stage)) {
          throw new Error('built ' + platform + ' binary reported unexpected --version: ' + JSON.stringify(report));
        }
        smoke = 'passed';
      }
      const archive = rootName + '.zip';
      const archivePath = path.join(destination, archive);
      writeReleaseZip(archivePath, rootName, stage, [...withTuple, '.inventory.json'].sort(compareReleasePaths), executable);
      fs.copyFileSync(archivePath, path.join(destination, 'deskpost-' + platform + '.zip'), fs.constants.COPYFILE_EXCL);
      const bytes = fs.readFileSync(archivePath);
      archives.push({
        platform, archive, sha256: sha256(bytes), bytes: bytes.length,
        binary_bytes: built.length, smoke, plugin: rendered.join('\n'),
      });
      fs.rmSync(stage, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(stageParent, { recursive: true, force: true });
  }
  for (const file of loose) fs.copyFileSync(path.join(source, file), path.join(destination, file), fs.constants.COPYFILE_EXCL);
  const lines = archives.map(row => row.sha256 + '  ' + row.archive)
    .concat(archives.map(row => row.sha256 + '  deskpost-' + row.platform + '.zip'));
  fs.writeFileSync(path.join(destination, 'SHA256SUMS'), lines.join('\n') + '\n', { flag: 'wx' });
  if (commit) {
    const result = auditRelease(destination, source);
    if (!result.clean) throw new Error('release bytes do not equal the commit: ' + JSON.stringify(result));
  }
  return {
    destination, plugin_version: plugin, binary_version: binary, workspace_schema: 1, source_commit: commit,
    targets, toolchain: { node: process.version, bun: bunVersion },
    uncommitted: dirty, byte_audit: commit ? 'every archive entry and installer equals ' + commit : 'not run: the source is not a git checkout',
    file_count: files.length, archives,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const settings = options(process.argv.slice(2));
    const result = build(settings);
    console.log(settings.json ? JSON.stringify(result, null, 2) :
      'Built ' + result.archives.map(archive => archive.archive).join(', ') + ' in ' + result.destination);
  } catch (error) {
    console.error('build-release: ' + (error instanceof Error ? error.message : String(error)));
    process.exitCode = 1;
  }
}
