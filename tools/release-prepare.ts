/**
 * Prepare a reviewed Deskpost release candidate locally, through READY, without pushing anything (kickoffs/s230; plan step
 * U3.4). It replaces the copied `prepare.ps1` and `audit-archives.ps1` of each publish folder:
 *
 *   node tools/release-prepare.ts --version <version> --previous <release-folder> --checkout <source>
 *     --commit <reviewed-full-sha> --work <folder> [--library <folder>]
 *     [--dry-run [--built-release <folder> [--build-receipt <file>]]]
 *
 * Before writing it requires the checkout at exactly the reviewed commit with a clean tree (untracked files included),
 * every manifest at the version, and output that overlaps no input. It stages the full public allowlist in a clone of
 * public main (the origin of `<previous>/pub`) and matches every path and blob to the reviewed commit; scans the staged
 * change (deployment, identity with the commit message, the commit identity, gitleaks); commits with
 * `<work>/pub-commit.txt`; builds win-x64, linux-x64 and linux-arm64 from that commit; checks every archive's commit,
 * the checksums and the twins, audits the archive bytes against the blobs, and scans the safely extracted files, all from
 * the bytes read once from a write-once copy of the release files under `<work>/snap`, which the refs bind to. Then it
 * requires the archive identity and previous-to-candidate fixture proofs. Only when every proof passes does it tag
 * `v<version>` with `<work>/pub-tag.txt`, write the parentless `refs/releases/v<version>` and print READY.
 *
 * `--dry-run` clones `<previous>/pub` itself instead of the network, makes no tag or release ref and never prints READY;
 * with `--built-release <folder>` it checks the supplied artifacts and rebuilds the reviewed commit using the saved receipt.
 * Exit 0: READY (or a dry run with every proof passed). Exit 1: refused or not ready, with the reason on stderr.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { publicTreeEntries } from './build-release.ts';
import { deploymentDenylist, gitleaks, gitleaksCommand, identityHits, structuralHits } from './scan.ts';
import { occurrences } from '../kernel/src/identityterms.ts';
import { resolveWorkspace } from '../kernel/src/workspace.ts';
import { auditReleaseBytes, MissingReleaseArtifactError } from '../kernel/src/releaseaudit.ts';
import { repositoryNeutralEnv } from '../kernel/src/gitenv.ts';
import { releaseFiles } from '../kernel/src/releasefiles.ts';
import { formatProofReceipt, type ProofPlatform } from './test-built-release.ts';

const tools = path.dirname(fileURLToPath(import.meta.url));
const TARGETS = ['win-x64', 'linux-x64', 'linux-arm64'];
const LOOSE = ['install.ps1', 'install.sh', 'llms-install.md'];
const NOTES = ['pub-commit.txt', 'pub-tag.txt'];

class Refusal extends Error {}
/** A failure after both refs were made (kickoffs/s230-r3 row 5): its message is the whole line, naming the refs. */
class RefsMade extends Error {}
const refuse = (message: string): never => { throw new Refusal(message); };
const say = (line: string) => console.log(line);
const sha256 = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');

function git(cwd: string, args: string[], options: { env?: NodeJS.ProcessEnv; input?: string | Buffer } = {}): string {
  const ran = spawnSync('git', args, {
    cwd, env: options.env ?? repositoryNeutralEnv(), input: options.input, encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024, windowsHide: true,
  });
  if (ran.error || ran.status !== 0) {
    // The step and its status only (s230-r2 row 5): arguments, paths and Git's own output can carry a private value, a
    // remote URL a credential in its user part or its query.
    refuse('git ' + (args.find(arg => !arg.startsWith('-')) ?? 'command') + ' failed (' + (ran.error ? 'did not start' : 'exit ' + ran.status) + ')');
  }
  return ran.stdout;
}

function options(args: string[]) {
  const values = new Map<string, string>();
  let dryRun = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg === '--dry-run') { dryRun = true; continue; }
    if (!['--version', '--previous', '--checkout', '--commit', '--work', '--built-release', '--build-receipt', '--library'].includes(arg)) refuse('unknown argument at position ' + (i + 1));
    const value = args[++i];
    if (!value || value.startsWith('--')) refuse(arg + ' needs a value');
    if (values.has(arg)) refuse(arg + ' given twice');
    values.set(arg, value!);
  }
  const need = (name: string) => values.get(name) ?? refuse('pass ' + name);
  const version = need('--version');
  if (!/^\d+\.\d+\.\d+$/.test(version)) refuse('--version must look like 1.7.3');
  const commit = need('--commit');
  if (!/^[0-9a-f]{40}$/.test(commit)) refuse('--commit must be the reviewed commit as 40 lowercase hex characters');
  const built = values.get('--built-release');
  if (built && !dryRun) refuse('--built-release is a dry-run input only; a real preparation builds its own release');
  const receipt = values.get('--build-receipt');
  if (receipt && !built) refuse('--build-receipt requires --built-release');
  return {
    version, commit, dryRun,
    previous: path.resolve(need('--previous')), checkout: path.resolve(need('--checkout')),
    work: path.resolve(need('--work')), built: built ? path.resolve(built) : null,
    receipt: receipt ? path.resolve(receipt) : null,
    library: values.has('--library') ? path.resolve(values.get('--library')!) : null,
  };
}

/** A path with every existing part resolved through links and junctions, so two spellings of one folder compare equal. */
function canonical(file: string): string {
  if (fs.existsSync(file)) return fs.realpathSync.native(file);
  const parent = path.dirname(file);
  return parent === file ? file : path.join(canonical(parent), path.basename(file));
}
function overlaps(a: string, b: string): boolean {
  const fold = (file: string) => process.platform === 'win32' ? file.toLowerCase() : file;
  const inside = (outer: string, inner: string) => {
    const relative = path.relative(fold(outer), fold(inner));
    return relative === '' || (relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative));
  };
  return inside(a, b) || inside(b, a);
}

/** Each blob's raw bytes, in order, from one `git cat-file --batch`. */
function readBlobs(gitDir: string, oids: string[]): Buffer[] {
  const ran = spawnSync('git', ['cat-file', '--batch'], {
    cwd: gitDir, env: repositoryNeutralEnv(), input: oids.join('\n') + '\n', maxBuffer: 2 ** 31 - 1, windowsHide: true,
  });
  if (ran.error || ran.status !== 0) refuse('git cat-file --batch failed (' + (ran.error ? 'did not start' : 'exit ' + ran.status) + ')');
  const out = ran.stdout, blobs: Buffer[] = [];
  let at = 0;
  for (const oid of oids) {
    const end = out.indexOf(10, at);
    const [name, type, size] = out.toString('utf8', at, end).split(' ');
    if (name !== oid || type !== 'blob' || !/^\d+$/.test(size ?? '')) refuse('git cat-file --batch did not return blob ' + oid);
    blobs.push(out.subarray(end + 1, end + 1 + Number(size)));
    at = end + 2 + Number(size);
  }
  return blobs;
}

function readTerms(file: string): string[] {
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').replace(/^﻿/, '').split(/\r?\n/).map(line => line.split('#')[0]!.trim()).filter(Boolean);
}

/** The identity matcher's case folding, applied once to a large text rather than once per term. */
function fold(text: string): string {
  const upper = text.toUpperCase();
  if (upper.length === text.length) return upper;
  return text.replace(/[\s\S]/g, ch => { const u = ch.toUpperCase(); return u.length === 1 ? u : ch; });
}

/**
 * Every text one byte string can carry (kickoffs/s230-r2 row 3): UTF-8, Latin-1, and UTF-16 little- and big-endian read
 * from offsets 0 and 1. A byte-order mark, present or not, decodes as one more character and hides no term.
 */
export function decodings(bytes: Buffer): string[] {
  const bigEndian = (from: Buffer) => {
    const even = Buffer.from(from.subarray(0, from.length - (from.length % 2)));
    return even.swap16().toString('utf16le');
  };
  const odd = bytes.subarray(1);
  return [bytes.toString('utf8'), bytes.toString('latin1'), bytes.toString('utf16le'), odd.toString('utf16le'),
    bigEndian(bytes), bigEndian(odd)];
}

/**
 * The shared identity matcher (`identityHits`, with the approved attribution) over every decoding of `bytes`; the number
 * of hits, never the terms. A decoding holding no denied term at all is passed over first, so a large binary is folded
 * once per decoding rather than once per term.
 */
export function identityHitsInBytes(source: string, bytes: Buffer, deny: string[], allow: string[]): number {
  const needles = deny.filter(term => term.trim()).map(fold);
  let hits = 0;
  for (const text of decodings(bytes)) {
    const folded = fold(text);
    if (needles.some(needle => folded.includes(needle))) hits += identityHits([{ source, text }], deny, allow).length;
  }
  return hits;
}

/** The configured deployment values and the structural detectors over every decoding of `bytes`; the number of hits. */
export function deploymentHitsInBytes(source: string, bytes: Buffer, values: string[]): number {
  let hits = 0;
  for (const text of decodings(bytes)) {
    hits += values.filter(value => occurrences(text, value).length).length + structuralHits(text, source).length;
  }
  return hits;
}

/** One archive member as a release reads it: its name as text and as the bytes the archive holds, and its inflated bytes. */
export type ZipEntry = { path: string; name: Buffer; bytes: Buffer };
const zipEntries = new WeakMap<Buffer, ZipEntry[]>();

/**
 * Every member of one release archive, read only when the archive holds exactly what the release writer writes
 * (`writeReleaseZip`, kickoffs/s230-r4 row 1): local headers from byte 0, each Deflate stream ending at its declared size and
 * inflating to its declared size and CRC, then the central directory, then the end record ending the file. No directory
 * entry, extra field, entry or archive comment, other method or flag, local name unlike its central one, or byte outside
 * those records. The writer's fixed fields too (kickoffs/s230-r5 row 2): version needed 20, "made by" 0x0314, internal
 * attributes 0, and external attributes 0o100755 for the executable (`<top>/bin/library.exe` in a win- archive, by its
 * name's target, `<top>/bin/library` otherwise) and 0o100644 for every other member. Anything else refuses by a fixed
 * label, because such data is never scanned and could carry any value.
 */
export function readReleaseZip(archive: string, zip: Buffer): ZipEntry[] {
  const known = zipEntries.get(zip);
  if (known) return known;
  const never = (): never => refuse(archive + ': holds ZIP data a release never writes');
  // As `tools/build-release.ts` names it; whether the archive holds it stays the membership check's job.
  const executable = TARGETS.find(target => path.basename(archive).endsWith('-' + target + '.zip'))?.startsWith('win-')
    ? 'bin/library.exe' : 'bin/library';
  const u16 = (at: number) => at >= 0 && at + 2 <= zip.length ? zip.readUInt16LE(at) : never();
  const u32 = (at: number) => at >= 0 && at + 4 <= zip.length ? zip.readUInt32LE(at) : never();
  const end = zip.length - 22;
  // The end record: last in the file, one disk, no comment, its counts and offsets naming the central directory exactly.
  if (u32(end) !== 0x06054b50 || u16(end + 4) !== 0 || u16(end + 6) !== 0 || u16(end + 20) !== 0) never();
  const count = u16(end + 8), start = u32(end + 16);
  if (u16(end + 10) !== count || start + u32(end + 12) !== end) never();
  const entries: ZipEntry[] = [];
  let local = 0, at = start;
  for (let index = 0; index < count; index++) {
    if (at + 46 > end || u32(at) !== 0x02014b50) never();
    const nameLength = u16(at + 28);
    // No extra field, comment or other disk, and each local header where the last entry's data ended.
    if (u16(at + 30) !== 0 || u16(at + 32) !== 0 || u16(at + 34) !== 0 || u32(at + 42) !== local || at + 46 + nameLength > end) never();
    // The writer copies the local header's fields into the central record, the local extra length (0) among them.
    if (local + 30 > start || u32(local) !== 0x04034b50 || !zip.subarray(local + 4, local + 30).equals(zip.subarray(at + 6, at + 32))) never();
    if (u16(local + 6) !== 0x0800 || u16(local + 8) !== 8) never();
    if (u16(local + 4) !== 20 || u16(at + 4) !== 0x0314 || u16(at + 36) !== 0) never();
    const name = zip.subarray(at + 46, at + 46 + nameLength), dataStart = local + 30 + nameLength;
    const text = name.toString('utf8');
    if (!zip.subarray(local + 30, dataStart).equals(name) || !Buffer.from(text, 'utf8').equals(name) || text.endsWith('/')) never();
    // `mode << 16` alone is negative for these modes; `>>> 0` makes it the unsigned value readUInt32LE returns.
    const mode = text.indexOf('/') > 0 && text.slice(text.indexOf('/') + 1) === executable ? 0o100755 : 0o100644;
    if (u32(at + 38) !== (mode << 16) >>> 0) never();
    const compressed = u32(local + 18), dataEnd = dataStart + compressed;
    if (dataEnd > start) never();
    let inflated: { buffer: Buffer; engine: { bytesWritten: number } } | null = null;
    try { inflated = zlib.inflateRawSync(zip.subarray(dataStart, dataEnd), { info: true }) as unknown as typeof inflated; } catch { never(); }
    // Inflate stops at the stream's end and ignores what follows, so the bytes it consumed must be the whole declared span.
    if (inflated!.engine.bytesWritten !== compressed || inflated!.buffer.length !== u32(local + 22) || zlib.crc32(inflated!.buffer) !== u32(local + 14)) never();
    entries.push({ path: text, name: Buffer.from(name), bytes: inflated!.buffer });
    local = dataEnd;
    at += 46 + nameLength;
  }
  if (local !== start || at !== end) never();
  zipEntries.set(zip, entries);
  return entries;
}

/** The terms every release scan applies: the identity denylist and its approved attributions, and the configured values. */
export type ScanTerms = { deny: string[]; allow: string[]; values: string[] };

/**
 * Every scan over a release's complete artifact set (kickoffs/s230-r3 row 3): each archive member's name and bytes, the
 * build-written ones included, and each loose file, `SHA256SUMS` among them, through the identity terms and the configured
 * deployment values with the structural detectors. Read from the archives themselves, before anything is extracted.
 * Returns the labels that hold a hit, never the value: a member as `<archive> member <n>` in archive order, never by its
 * name (kickoffs/s230-r3 row 4), and a loose file by its fixed name. `release` is the kept bytes by file name, as release
 * preparation passes them (kickoffs/s230-r4 row 3), or a folder whose named files are read once here.
 */
export function releaseHits(release: string | Map<string, Buffer>, archives: string[], loose: string[], terms: ScanTerms): string[] {
  const files = typeof release === 'string'
    ? new Map([...archives, ...loose].map(name => [name, fs.readFileSync(path.join(release, name))] as const)) : release;
  const found: string[] = [];
  for (const name of archives) {
    readReleaseZip(name, kept(files, name)).forEach((entry, index) => {
      if (privateHits(entry.name, terms) || privateHits(entry.bytes, terms)) found.push(name + ' member ' + (index + 1));
    });
  }
  for (const name of loose) {
    if (privateHits(kept(files, name), terms)) found.push(name);
  }
  return found;
}

/** One release file's kept bytes, by its fixed name. */
function kept(files: Map<string, Buffer>, name: string): Buffer {
  return files.get(name) ?? refuse('the release holds no ' + name);
}

/**
 * A new folder under `work` holding the kept bytes, each file written new (kickoffs/s230-r4 row 3), for the one reader that
 * needs a folder. Made just before that reader runs; nothing later reads it.
 */
function freshCopy(work: string, prefix: string, files: Map<string, Buffer>): string {
  const folder = fs.mkdtempSync(path.join(work, prefix));
  for (const [name, bytes] of files) {
    const file = path.join(folder, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, bytes, { flag: 'wx' });
  }
  return folder;
}

/** True when `bytes` hold an identity term or a deployment value, in any decoding. */
function privateHits(bytes: Buffer, terms: ScanTerms): boolean {
  return identityHitsInBytes('bytes', bytes, terms.deny, terms.allow) > 0 || deploymentHitsInBytes('bytes', bytes, terms.values) > 0;
}

/** The output as printed and with JSON string escapes undone, since the runner prints JSON-serialized paths and fields. */
function privateOutput(output: string, terms: ScanTerms): boolean {
  const controls: Record<string, string> = { b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' };
  const unescaped = output.replace(/\\(?:(["\\/])|([bfnrt])|u([0-9a-fA-F]{4}))/g, (_, plain: string | undefined, control: string | undefined,
    code: string | undefined) => plain ?? (control ? controls[control]! : String.fromCharCode(parseInt(code!, 16))));
  // Three readings, so no form one of them catches is lost to another: as printed, doubled separators collapsed, and
  // every JSON escape undone. A false hit only fails closed.
  return [output, output.replaceAll('\\\\', '\\'), unescaped].some(text => privateHits(Buffer.from(text), terms));
}

/**
 * The release's scans in order (kickoffs/s230-r3 row 3): `releaseHits` over the archives and loose files first, then the
 * archives safely extracted under `x` beside copies of the loose files in `x/loose`, and gitleaks over all of it.
 * Returns the number of members extracted. Every step reads the kept bytes (kickoffs/s230-r4 row 3), never a folder.
 */
export function scanRelease(files: Map<string, Buffer>, archives: string[], loose: string[], x: string, terms: ScanTerms, scanner: string): number {
  const hits = releaseHits(files, archives, loose, terms);
  if (hits.length) {
    refuse('identity terms or deployment values in ' + hits.length + ' archive member(s) or loose file(s): ' + hits.slice(0, 5).join(', '));
  }
  const extracted = extract(files, archives, x);
  const copies = path.join(x, 'loose');
  fs.mkdirSync(copies, { recursive: true });
  for (const name of loose) fs.writeFileSync(path.join(copies, name), kept(files, name), { flag: 'wx' });
  gitleaksFolder(scanner, x, 'the extracted archives and the loose files');
  return extracted.length;
}

/** gitleaks over one folder's files, with its own verdict: exit 0 and "no leaks found", or a refusal naming `what`. */
function gitleaksFolder(scanner: string, folder: string, what: string) {
  const ran = spawnSync(scanner, ['detect', '--no-git', '--no-banner', '--no-color', '--redact', '--source', folder],
    { cwd: folder, encoding: 'utf8', windowsHide: true, maxBuffer: 1 << 24 });
  const text = (ran.stdout ?? '') + (ran.stderr ?? '');
  if (ran.error || ran.status !== 0 || !/no leaks found/i.test(text)) {
    refuse('gitleaks over ' + what + ' exited ' + String(ran.status) + ' without "no leaks found"');
  }
}

/** The Library whose settings name this machine's deployment values: `--library`, else the checkout's own Library. */
function deploymentValues(explicit: string | null, checkout: string): string[] {
  let root = explicit;
  if (!root) {
    const resolved = resolveWorkspace({ startDirectory: checkout, environmentWorkspace: '', anchor: '' });
    if (resolved.kind === 'conflict') refuse('the Library settings for the checkout are ambiguous; pass --library');
    root = resolved.kind === 'resolved' ? resolved.workspace! : checkout;
  }
  if (!fs.existsSync(root)) refuse('the Library named by --library does not exist');
  const values = deploymentDenylist(fs.realpathSync(root));
  if (!values.length) {
    refuse('the Library settings (.claude/.library-mcp-url, .library-project, .library-shared-root) give no deployment ' +
      'values, so the deployment scan would pass everything; pass --library <the Library whose settings apply>');
  }
  return values;
}

function checkManifests(checkout: string, commit: string, version: string) {
  const read = (file: string) => {
    const text = git(checkout, ['show', commit + ':' + file]);
    try { return JSON.parse(text.replace(/^\uFEFF/, '')); } catch { return refuse(file + ' is not JSON'); }
  };
  // Each field a release carries, required by name (s230-r2 row 7): one present version never stands in for a missing one.
  const pkg = read('kernel/package.json'), lockfile = read('kernel/package-lock.json'), market = read('.claude-plugin/marketplace.json');
  const required: [string, unknown][] = [
    ['kernel/package.json version', pkg?.version],
    ['kernel/package-lock.json version', lockfile?.version],
    ['kernel/package-lock.json packages[""].version', lockfile?.packages?.['']?.version],
    ['.codex-plugin/plugin.json version', read('.codex-plugin/plugin.json')?.version],
    ['.claude-plugin/plugin.json version', read('.claude-plugin/plugin.json')?.version],
    ['.claude-plugin/marketplace.json metadata.version', market?.metadata?.version],
  ];
  const plugins: unknown[] = Array.isArray(market?.plugins) ? market.plugins : [];
  if (!plugins.length) refuse('.claude-plugin/marketplace.json lists no plugins');
  plugins.forEach((plugin, index) => required.push(['.claude-plugin/marketplace.json plugins[' + index + '].version',
    (plugin as { version?: unknown } | null)?.version]));
  const absent = required.filter(([, value]) => value === undefined);
  if (absent.length) refuse('manifest fields without a version: ' + absent.map(([field]) => field).join(', '));
  // Every other `version` key in the four manifests must agree too.
  const found: [string, unknown][] = [...required];
  const collect = (file: string, value: unknown) => {
    if (Array.isArray(value)) value.forEach(item => collect(file, item));
    else if (value && typeof value === 'object') {
      for (const [key, item] of Object.entries(value)) {
        if (key === 'version') found.push([file, item]);
        else collect(file, item);
      }
    }
  };
  for (const file of ['kernel/package.json', '.codex-plugin/plugin.json', '.claude-plugin/plugin.json', '.claude-plugin/marketplace.json']) {
    collect(file, read(file));
  }
  const wrong = found.filter(([, value]) => value !== version);
  if (wrong.length) refuse('manifest versions differ from ' + version + ': ' + [...new Set(wrong.map(([field]) => field))].join(', '));
  say('manifests: ' + required.length + ' required version field(s) and every other version key at ' + version);
}

/**
 * The release's files, each copied once into `snap` (kickoffs/s230-r3 row 6): the source read, written new (`wx`), the copy
 * read once and the source read again in the same pass, so a file changed while it was copied refuses. Returns the bytes
 * read from each copy (kickoffs/s230-r4 row 3): every later check and scan takes these, never a path under `snap`; the refs
 * read the copy again and bind to its hash.
 */
function snapshotRelease(source: string, names: string[], snap: string, seams: Seams): Map<string, Buffer> {
  fs.mkdirSync(snap);
  const files = new Map<string, Buffer>();
  for (const name of names) {
    fs.writeFileSync(path.join(snap, name), fs.readFileSync(path.join(source, name)), { flag: 'wx' });
    seams.duringCopy?.(name, source);
    const copied = fs.readFileSync(path.join(snap, name));
    if (sha256(fs.readFileSync(path.join(source, name))) !== sha256(copied)) refuse(name + ' changed while it was copied for its audit');
    files.set(name, copied);
  }
  return files;
}

function checkRelease(source: string, version: string, expected: string, gitDir: string, members: string[], snap: string, seams: Seams) {
  const versioned = TARGETS.map(target => 'deskpost-' + version + '-' + target + '.zip');
  const twins = TARGETS.map(target => 'deskpost-' + target + '.zip');
  const names = [...versioned, ...twins, 'SHA256SUMS', ...LOOSE].sort();
  const present = fs.readdirSync(source).sort();
  if (present.join('\n') !== names.join('\n')) {
    refuse('the release folder must hold exactly the ' + names.length + ' release files; missing: ' +
      (names.filter(name => !present.includes(name)).join(', ') || 'none') + '; ' +
      present.filter(name => !names.includes(name)).length + ' other entr(ies)');
  }
  // Each file read once from its one copy (s230-r3 row 6) and kept (s230-r4 row 3): every check, scan and proof below reads
  // exactly these bytes, whatever happens to the source folder or to snap/; the refs bind to their hashes.
  const files = snapshotRelease(source, names, snap, seams);
  const audited = new Map([...files].map(([name, bytes]) => [name, sha256(bytes)] as const));
  const sums = new Map<string, string>();
  for (const [row, line] of kept(files, 'SHA256SUMS').toString('utf8').split(/\r?\n/).entries()) {
    if (!line) continue;
    const fields = line.trim().split(/\s+/);
    const [sum, name] = fields;
    if (fields.length !== 2 || !/^[0-9a-f]{64}$/.test(sum ?? '') || sums.has(name!)) refuse('SHA256SUMS line ' + (row + 1) + ' is malformed or repeated');
    sums.set(name!, sum!);
  }
  if ([...sums.keys()].sort().join('\n') !== [...versioned, ...twins].sort().join('\n')) refuse('SHA256SUMS must name exactly the six archives');
  for (const [name, sum] of sums) {
    if (audited.get(name) !== sum) refuse('SHA256SUMS does not match ' + name);
  }
  TARGETS.forEach((target, index) => {
    if (sums.get(versioned[index]!) !== sums.get(twins[index]!)) refuse(twins[index] + ' is not byte-identical to ' + versioned[index]);
  });
  say('checksums: ' + sums.size + ' archive(s) match SHA256SUMS; each twin equals its versioned archive');
  seams.afterChecksums?.(snap);
  TARGETS.forEach((target, index) => {
    const name = versioned[index]!;
    const tuple = readReleaseZip(name, kept(files, name)).find(entry => entry.path === 'deskpost-' + version + '-' + target + '/release.json');
    if (!tuple) refuse(name + ' holds no release.json');
    const parsed = JSON.parse(tuple!.bytes.toString('utf8').replace(/^﻿/, '')) as Record<string, unknown>;
    if (parsed.source_commit !== expected) {
      const named = typeof parsed.source_commit === 'string' && /^[0-9a-f]{40}$/.test(parsed.source_commit) ? parsed.source_commit : 'no commit';
      refuse(name + ' names ' + named + ', not ' + expected);
    }
    if (parsed.plugin_version !== version || parsed.platform !== target) {
      refuse(name + ': release.json plugin_version or platform is not ' + version + ' for ' + target);
    }
  });
  say('archive commits: all ' + TARGETS.length + ' archives name ' + expected);
  // Membership before bytes (s230-r2 row 2): the byte audit judges only the entries an archive holds, so an archive
  // missing its executable or holding a file outside the release would otherwise pass it.
  TARGETS.forEach((target, index) => {
    const root = 'deskpost-' + version + '-' + target + '/';
    const want = new Set([...members, 'release.json', '.inventory.json', target.startsWith('win-') ? 'bin/library.exe' : 'bin/library']);
    const seen = new Set<string>();
    let extra = 0, repeated = 0;
    for (const entry of readReleaseZip(versioned[index]!, kept(files, versioned[index]!))) {
      const member = entry.path.startsWith(root) ? entry.path.slice(root.length) : null;
      if (member === null || !want.has(member)) extra++;
      else if (seen.has(member)) repeated++;
      else seen.add(member);
    }
    const missing = [...want].filter(member => !seen.has(member)).sort();
    if (missing.length || extra || repeated) {
      // Counts only (kickoffs/s230-r4 row 4): a member's path is input and can carry a private value.
      refuse(versioned[index] + ': archive members differ from the reviewed release: ' + missing.length + ' missing, ' + extra +
        " extra or outside the archive's top folder, " + repeated + ' repeated');
    }
  });
  say('archive members: each archive holds exactly the ' + members.length + ' release file(s), release.json, .inventory.json and its executable');
  let audit: ReturnType<typeof auditReleaseBytes>;
  try {
    audit = auditReleaseBytes(files, gitDir);
  } catch (error) {
    if (error instanceof MissingReleaseArtifactError) refuse('the release audit is missing a required artifact');
    throw error;
  }
  if (!audit.clean) {
    refuse('the archive bytes differ from ' + expected + ': ' + [...audit.archives, { archive: 'loose files', ...audit.loose }]
      .map(part => part.archive + ' ' + part.differs.length + ' differ, ' + part.not_in_commit.length + ' not in the commit').join('; '));
  }
  say('archive bytes: clean, every entry of ' + audit.archives.length + ' archive(s) and ' + audit.loose.checked +
    ' loose file(s) equals ' + audit.source_commit);
  return { archives: versioned, audited, files };
}

/** Each archive extracted under `x`, refusing any entry whose name would leave its folder. */
function extract(files: Map<string, Buffer>, archives: string[], x: string): string[] {
  const written: string[] = [];
  for (const name of archives) {
    const base = path.join(x, name.replace(/\.zip$/, ''));
    for (const entry of readReleaseZip(name, kept(files, name))) {
      const parts = entry.path.split('/');
      if (entry.path.includes('\\') || entry.path.includes(':') || parts.some(part => part === '' || part === '.' || part === '..')) {
        refuse(name + ' holds an unsafe entry name');
      }
      const target = path.join(base, ...parts);
      if (!target.startsWith(base + path.sep)) refuse(name + ' holds an entry outside its folder');
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, entry.bytes, { flag: 'wx' });
      written.push(target);
    }
  }
  return written;
}

type Proof = { name: string; status: 'passed' | 'missing' | 'partial' | 'failed'; detail: string };

/**
 * A receipt is one exact final line, with the runner's complete ordered case roster. Any uppercase NOT RUN, FAILED or
 * SKIPPED on either stream is a contradicting verdict and refuses the receipt: fail closed, since the runner prints
 * none of them on a complete run.
 */
export function parseBuiltReleaseReceipt(platform: ProofPlatform, output: string, stderr = ''): [string, string] | null {
  if (/NOT RUN|\bFAILED\b|\bSKIPPED\b/.test(output + '\n' + stderr) || /PROOFS PASSED/.test(stderr)) return null;
  const lines = output.split(/\r?\n/).filter(line => line.trim());
  const last = lines.pop() ?? '';
  if (lines.some(line => /PROOFS PASSED/.test(line))) return null;
  const match = /: (\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.+-]+)?) → (\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.+-]+)?): /.exec(last);
  if (!match) return null;
  const previous = match[1]!, candidate = match[2]!;
  return last === formatProofReceipt(platform, previous, candidate) ? [previous, candidate] : null;
}

const linuxProofRemedy = 'prepare R on Linux in deskpost-clean on the Windows release PC with Linux-native paths';

/**
 * The runner and every source file it reaches through relative imports, as checkout-relative paths with forward
 * slashes, read from the files themselves so a new import travels with the runner (kickoffs/s238-r2 row 1).
 */
export function runnerSources(source: string | ((file: string) => string), runner = 'tools/test-built-release.ts'): string[] {
  const read = typeof source === 'string' ? (file: string) => fs.readFileSync(path.join(source, file), 'utf8') : source;
  const found: string[] = [];
  const visit = (file: string) => {
    if (found.includes(file)) return;
    found.push(file);
    const text = read(file);
    for (const match of text.matchAll(/^\s*(?:import|export)\b[^;'"]*?\bfrom\s+['"](\.\.?\/[^'"]+)['"]/gm)) {
      const next = path.posix.normalize(path.posix.join(path.posix.dirname(file), match[1]!));
      if (next.startsWith('../')) throw new Error('import outside the checkout');
      visit(next);
    }
  };
  visit(runner);
  return found;
}

type Launcher = (args: string[], options: import('node:child_process').SpawnSyncOptionsWithStringEncoding) =>
  import('node:child_process').SpawnSyncReturns<string>;

// Stdin is one JSON manifest line ([name, byte count, SHA-256] per file), then the raw file bytes in order.
const receiveLinuxProof = [
  "const fs = require('node:fs'), path = require('node:path');",
  "const { createHash } = require('node:crypto'), { spawnSync } = require('node:child_process');",
  "const input = fs.readFileSync(0);",
  "let at = input.indexOf(10) + 1;",
  "if (!at) process.exit(4);",
  "for (const [name, size, hash] of JSON.parse(input.subarray(0, at - 1).toString('utf8'))) {",
  "  if (/[\\\\:\\x00-\\x1f\\x7f]/.test(name) || name.split('/').some(part => !part || part === '.' || part === '..') ||",
  "      !Number.isSafeInteger(size) || size < 0 || size > input.length - at) process.exit(4);",
  "  fs.mkdirSync(path.dirname(name), { recursive: true });",
  "  fs.writeFileSync(name, input.subarray(at, at + size), { flag: 'wx' });",
  "  if (createHash('sha256').update(fs.readFileSync(name)).digest('hex') !== hash) process.exit(4);",
  "  at += size;",
  "}",
  "if (at !== input.length) process.exit(4);",
  "try {",
  "  fs.mkdirSync('fx', { mode: 0o700 });",
  "  if (process.platform === 'linux') {",
  "    fs.writeFileSync('fx/check', '#!/bin/sh\\nexit 0\\n', { mode: 0o700 });",
  "    fs.renameSync('fx/check', 'fx/executable');",
  "    fs.symlinkSync('executable', 'fx/link');",
  "    if (spawnSync('./fx/link').status !== 0) process.exit(3);",
  "  }",
  "  fs.rmSync('fx', { recursive: true });",
  "} catch { process.exit(3); }",
].join('\n');

function runLinuxProofInWsl(sources: Map<string, Buffer>, files: Map<string, Buffer>, previousFiles: Map<string, Buffer>,
  work: string, seams: Seams): ReturnType<Launcher> | Proof {
  const unavailable = (reason: string): Proof =>
    ({ name: 'built-release', status: 'missing', detail: reason + '; ' + linuxProofRemedy });
  const launch: Launcher = seams.wslLaunch ?? ((args, options) => spawnSync('wsl.exe', args, options));
  const distro = seams.wslDistro ?? 'deskpost-clean';
  const env = childEnv();
  const wsl = (cwd: string, args: string[], input?: Buffer, timeout = 180_000) =>
    launch(['-d', distro, '--cd', cwd, '--exec', ...args],
      { cwd: work, env, input, timeout, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true });
  const entries: [string, Buffer][] = [...sources];
  for (const [name, bytes] of previousFiles) entries.push(['previous/' + name, bytes]);
  for (const [name, bytes] of files) entries.push(['proof/' + name, bytes]);

  const started = wsl('/', ['true']);
  if (started.error) return unavailable('the WSL launcher could not start or answer');
  if (started.status !== 0) return unavailable('the deskpost-clean distro is missing or could not start');
  const made = wsl('/', ['mktemp', '-d', '/tmp/deskpost-proof.XXXXXXXXXX']);
  const parent = (made.stdout ?? '').trim();
  if (made.error || made.status !== 0 || !/^\/tmp\/deskpost-proof\.[^/\\:\x00-\x1f\x7f]+$/.test(parent)) {
    return unavailable('a disposable Linux proof directory could not be created');
  }
  try {
    const entered = wsl(parent, ['true']);
    if (entered.error || entered.status !== 0) return unavailable('the disposable Linux proof directory could not be entered');
    const node = wsl(parent, ['node', '--version']);
    if (node.error || node.status !== 0) return unavailable('Linux node is missing from PATH or could not run');
    let input: Buffer;
    try {
      const manifest = entries.map(([name, bytes]) => [name, bytes.length, sha256(bytes)]);
      input = Buffer.concat([Buffer.from(JSON.stringify(manifest) + '\n'), ...entries.map(([, bytes]) => bytes)]);
    } catch { return unavailable('the Linux proof transfer could not be assembled'); }
    const received = wsl(parent, ['node', '-e', receiveLinuxProof], input);
    if (received.status === 3) return unavailable('the Linux fixture path does not support the required filesystem operations');
    if (received.status === 4) return unavailable('the Linux proof transfer failed its byte or SHA-256 checks');
    if (received.error || received.status !== 0) return unavailable('the Linux proof transfer failed');
    return wsl(parent, ['node', parent + '/tools/test-built-release.ts', '--release', parent + '/proof',
      '--previous-release', parent + '/previous', '--work', parent + '/fx'], undefined, 0);
  } finally {
    wsl('/', ['rm', '-rf', '--', parent]);
  }
}

/** Run and judge the two routes before writing either platform's output. */
export function runBuiltReleaseProof(checkout: string, commit: string, files: Map<string, Buffer>, previousRel: string,
  work: string, terms: ScanTerms, candidate: string, seams: Seams = {}): Proof {
  const proof = (status: Proof['status'], detail: string): Proof => ({ name: 'built-release', status, detail });
  const useWsl = process.platform === 'win32' || !!seams.wslLaunch;
  const missing = (reason: string) => proof('missing', reason + (useWsl ? '; ' + linuxProofRemedy : ''));
  const sources = new Map<string, Buffer>();
  try {
    runnerSources(file => {
      const bytes = gitBytes(checkout, ['show', commit + ':' + file]);
      sources.set(file, bytes);
      return bytes.toString('utf8');
    });
  } catch { return missing('the reviewed commit has no readable tools/test-built-release.ts or one of its source dependencies'); }

  const previousFiles = new Map<string, Buffer>();
  try {
    for (const entry of fs.readdirSync(previousRel, { recursive: true, withFileTypes: true })) {
      if (entry.isDirectory()) continue;
      if (!entry.isFile()) return missing('the previous release contains an entry that is not a regular file');
      const file = path.join(entry.parentPath, entry.name);
      previousFiles.set(path.relative(previousRel, file).split(path.sep).join('/'), fs.readFileSync(file));
    }
  } catch { return missing('the previous release files could not be read'); }

  const runner = path.join(freshCopy(work, 'runner-', sources), 'tools/test-built-release.ts');
  const launchNode: NodeLauncher = (args, options) => spawnSync(process.execPath, args, options);
  const native = (platform: ProofPlatform, launch: NodeLauncher) => launch(
    [runner, '--release', freshCopy(work, 'proof-', files), '--previous-release', freshCopy(work, 'previous-', previousFiles),
      '--work', path.join(work, 'fx-' + platform.toLowerCase())],
    { cwd: work, env: childEnv(), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true });
  const windows = process.platform === 'win32' || seams.windowsLaunch
    ? native('Windows', seams.windowsLaunch ?? launchNode) : undefined;
  const linux = useWsl ? runLinuxProofInWsl(sources, files, previousFiles, work, seams)
    : process.platform === 'linux' ? native('Linux', launchNode) : undefined;
  const outputs = [];
  for (const [platform, run] of [['Windows', windows], ['Linux', linux]] as const) {
    if (!run || 'detail' in run) continue;
    const output = [run.stdout, run.stderr].filter(Boolean).join('\n');
    if (privateOutput(output, terms)) {
      return proof('failed', "the fixture runner's output held private values, so no log was saved");
    }
    outputs.push({ platform, run, output });
  }
  for (const { platform, output } of outputs) {
    fs.writeFileSync(path.join(work, 'built-release-' + platform.toLowerCase() + '.log'), output);
  }
  const logHint = 'see the platform logs under --work';
  for (const { platform, run } of outputs) {
    if (run.error || run.status !== 0) {
      return proof('failed', platform + (run.error ? ' runner did not complete' : ' runner exited ' + String(run.status)) +
        '; ' + logHint);
    }
  }
  if (linux && 'detail' in linux) return linux;
  if (!windows) return proof('partial', 'the Windows proof is still needed; run preparation on Windows with deskpost-clean');
  if (!linux) return proof('missing', 'the Linux proof is still needed; ' + linuxProofRemedy);
  const windowsReceipt = parseBuiltReleaseReceipt('Windows', windows.stdout ?? '', windows.stderr ?? '');
  const linuxReceipt = parseBuiltReleaseReceipt('Linux', linux.stdout ?? '', linux.stderr ?? '');
  if (!windowsReceipt || !linuxReceipt) return proof('partial', 'a platform gave no complete final receipt; ' + logHint);

  const sums = previousFiles.get('SHA256SUMS')?.toString('utf8') ?? '';
  const previous = [...sums.matchAll(/^[a-f0-9]{64}[ \t]+\*?deskpost-([0-9A-Za-z.+-]+)-win-x64\.zip[ \t]*\r?$/gm)];
  if (previous.length !== 1 || windowsReceipt[0] !== previous[0]![1] || linuxReceipt[0] !== windowsReceipt[0] ||
      windowsReceipt[1] !== candidate || linuxReceipt[1] !== candidate) {
    return proof('partial', 'the platform receipts do not name the same supplied releases; ' + logHint);
  }
  return proof('passed', 'previous-to-candidate fixtures passed on Windows and Linux; ' + logHint);
}

type BuildReceipt = {
  source_commit: string;
  targets: string[];
  toolchain: { node: string; bun: string };
  byte_audit: string;
  archives: { archive: string; sha256: string; smoke: string }[];
};

function receiptProblem(receipt: BuildReceipt | null, commit: string): string | undefined {
  if (receipt?.source_commit !== commit) return 'the build receipt does not name the expected commit';
  if (!Array.isArray(receipt.targets) || receipt.targets.length !== TARGETS.length ||
      !TARGETS.every(target => receipt.targets.includes(target))) {
    return 'the build receipt does not name exactly the three release targets';
  }
  if (typeof receipt.toolchain?.node !== 'string' || !receipt.toolchain.node.trim() ||
      typeof receipt.toolchain?.bun !== 'string' || !receipt.toolchain.bun.trim()) {
    return 'the build receipt has no complete Node and Bun toolchain';
  }
}

function resolveBun(work: string): string | undefined {
  const ran = spawnSync('bun', ['--print', 'process.execPath'],
    { cwd: work, env: childEnv(), encoding: 'utf8', windowsHide: true });
  const executable = ran.stdout?.trim();
  if (ran.error || ran.status !== 0 || !executable || !path.isAbsolute(executable)) return;
  try { return fs.realpathSync.native(executable); } catch { return; }
}

function buildRelease(source: string, destination: string, work: string, bun: string, targets: string[], terms: ScanTerms,
  launch: Launcher = (args, options) => spawnSync(process.execPath, args, options)): BuildReceipt {
  const ran = launch([path.join(tools, 'build-release.ts'), '--source-root', source, '--destination', destination,
    '--bun', bun, '--target', targets.join(','), '--json'],
  { cwd: work, env: childEnv(), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true });
  if (privateOutput([ran.stdout, ran.stderr].filter(Boolean).join('\n'), terms)) {
    refuse('the build output held private values');
  }
  if (ran.error || ran.status !== 0) refuse('the build did not complete');
  try { return JSON.parse(ran.stdout) as BuildReceipt; } catch { return refuse('the build printed no JSON result'); }
}

function cloneForBuild(repo: string, commit: string, work: string): string {
  const source = path.join(work, 'src');
  git(work, ['clone', '-q', '--no-hardlinks', '--no-checkout', '-c', 'core.autocrlf=false', repo, source]);
  git(source, ['checkout', '-q', '--detach', commit]);
  return source;
}

type ArchiveIdentity = {
  repo: string; commit: string; work: string; version: string;
  receipt: { file: string | null } | { result: BuildReceipt; bun: string };
};

export function runArchiveIdentityProof(input: ArchiveIdentity, files: Map<string, Buffer>, terms: ScanTerms,
  rebuild?: Seams['rebuild']): Proof {
  const proof = (status: Proof['status'], detail: string): Proof => ({ name: 'archive-identity', status, detail });
  const { repo, commit, work, version, receipt } = input;
  let original: BuildReceipt;
  if ('file' in receipt) {
    if (!receipt.file) return proof('missing', 'pass --build-receipt with --built-release');
    try { original = JSON.parse(fs.readFileSync(receipt.file, 'utf8').replace(/^\uFEFF/, '')); }
    catch { return proof('missing', '--build-receipt could not be read as JSON'); }
  } else {
    original = receipt.result;
  }
  const originalProblem = receiptProblem(original, commit);
  if (originalProblem) return proof('file' in receipt ? 'missing' : 'failed', originalProblem);
  const archives = original.archives;
  if (!Array.isArray(archives) || archives.length !== TARGETS.length || !TARGETS.every(target => {
    const name = 'deskpost-' + version + '-' + target + '.zip';
    const rows = archives.filter(row => row?.archive === name);
    const bytes = files.get(name);
    return rows.length === 1 && bytes && rows[0]!.sha256 === sha256(bytes);
  })) return proof('missing', 'the build receipt does not describe the judged archives');

  let bun: string;
  if ('file' in receipt) {
    if (original.toolchain.node !== process.version) return proof('missing', 'the current Node version differs from the build receipt');
    const executable = resolveBun(work);
    if (!executable) return proof('missing', 'the current Bun executable could not be resolved');
    bun = executable;
    const current = spawnSync(bun, ['--version'], { cwd: work, env: childEnv(), encoding: 'utf8', windowsHide: true });
    if (current.error || current.status !== 0) return proof('missing', 'the current Bun version could not be read');
    if (current.stdout.trim() !== original.toolchain.bun) return proof('missing', 'the current Bun version differs from the build receipt');
  } else {
    bun = receipt.bun;
  }

  const rebuildWork = path.join(work, 'rebuild');
  const destination = path.join(rebuildWork, 'rel');
  let rebuilt: BuildReceipt;
  try {
    fs.mkdirSync(rebuildWork);
    const source = cloneForBuild(repo, commit, rebuildWork);
    rebuilt = buildRelease(source, destination, rebuildWork, bun, original.targets, terms, rebuild);
  } catch {
    return proof('failed', 'the rebuild did not complete with a usable build receipt');
  }
  const problem = receiptProblem(rebuilt, commit);
  if (problem) return proof('failed', 'rebuilt release: ' + problem);
  if (rebuilt.targets.join(',') !== original.targets.join(',') ||
      rebuilt.toolchain.node !== original.toolchain.node || rebuilt.toolchain.bun !== original.toolchain.bun) {
    return proof('failed', 'the rebuild receipt differs in targets or toolchain');
  }

  for (const target of TARGETS) {
    const top = 'deskpost-' + version + '-' + target;
    const archive = top + '.zip';
    const member = top + (target === 'win-x64' ? '/bin/library.exe' : '/bin/library');
    const label = target + ' executable';
    let judged: Buffer | undefined, actual: Buffer | undefined;
    try {
      judged = readReleaseZip(archive, kept(files, archive)).find(entry => entry.path === member)?.bytes;
    } catch { return proof('failed', label + ' could not be read from the judged archive'); }
    if (!judged) return proof('failed', label + ' is missing from the judged archive');
    try {
      actual = readReleaseZip(archive, fs.readFileSync(path.join(destination, archive))).find(entry => entry.path === member)?.bytes;
    } catch { return proof('failed', label + ' could not be read from the rebuilt archive'); }
    if (!actual) return proof('failed', label + ' is missing from the rebuilt archive');
    if (judged.length !== actual.length) return proof('failed', label + ', size differs (' + judged.length + ' versus ' + actual.length + ' bytes)');
    if (!judged.equals(actual)) {
      let offset = 0;
      while (judged[offset] === actual[offset]) offset++;
      return proof('failed', label + ', first difference at byte ' + offset);
    }
  }
  return proof('passed', 'matched the judged executables for ' + TARGETS.join(', '));
}

function proofs(checkout: string, commit: string, files: Map<string, Buffer>, previousRel: string,
  identity: ArchiveIdentity, terms: ScanTerms, seams: Seams): Proof[] {
  return [runArchiveIdentityProof(identity, files, terms, seams.rebuild),
    runBuiltReleaseProof(checkout, commit, files, previousRel, identity.work, terms, identity.version, seams)];
}

/** The child environment of a release step: no seat, and no installed Deskpost on PATH to answer for the candidate. */
function childEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...repositoryNeutralEnv(), LIBRARY_WORKSPACE: '', LIBRARY_SEAT: '', LIBRARY_SEAT_CLAIM: '' };
  const key = Object.keys(env).find(name => name.toUpperCase() === 'PATH') ?? 'PATH';
  env[key] = (env[key] ?? '').split(path.delimiter)
    .filter(entry => entry && !fs.existsSync(path.join(entry, 'deskpost.cmd')) && !fs.existsSync(path.join(entry, 'deskpost')))
    .join(path.delimiter);
  return env;
}

/** One Git step's raw output bytes, for objects whose bytes are compared rather than read as text. */
function gitBytes(cwd: string, args: string[]): Buffer {
  const ran = spawnSync('git', args, { cwd, env: repositoryNeutralEnv(), maxBuffer: 1 << 30, windowsHide: true });
  if (ran.error || ran.status !== 0) refuse('git ' + args[0] + ' failed (' + (ran.error ? 'did not start' : 'exit ' + ran.status) + ')');
  return ran.stdout;
}

/**
 * The public commit read back whole (kickoffs/s230-r3 row 2): its tree, its one parent, its author and committer, and its
 * message bytes must be exactly what was scanned, or it is refused before anything is built from it.
 */
export function verifyPublicCommit(pub: string, commit: string,
  want: { tree: string; parent: string; name: string; email: string; message: Buffer }): void {
  const raw = gitBytes(pub, ['cat-file', 'commit', commit]);
  const split = raw.indexOf('\n\n');
  const headers = (split < 0 ? raw : raw.subarray(0, split)).toString('utf8').split('\n');
  const field = (key: string) => headers.filter(line => line.startsWith(key + ' ')).map(line => line.slice(key.length + 1));
  const person = (key: string) => {
    const found = field(key);
    const match = /^(.*) <([^<>]*)> \d+ [+-]\d{4}$/.exec(found[0] ?? '');
    return found.length === 1 && match?.[1] === want.name && match[2] === want.email;
  };
  const wrong = [
    field('tree').join(' ') === want.tree ? '' : 'tree',
    field('parent').join(' ') === want.parent ? '' : 'parent',
    person('author') ? '' : 'author',
    person('committer') ? '' : 'committer',
    split >= 0 && raw.subarray(split + 2).equals(want.message) ? '' : 'message',
  ].filter(Boolean);
  if (wrong.length) refuse('the public commit read back differently from what was scanned: ' + wrong.join(', '));
}

/**
 * The public commit with no commit-time machinery (kickoffs/s230-r3 row 2): the scanned index written as a tree, a commit
 * of it on prior main carrying exactly the scanned note, read back, and only then `main` moved from prior main to it.
 * `git commit` would run hooks and message cleanup that could change what was scanned.
 */
function commitPublic(pub: string, prior: string, note: Buffer, identity: NodeJS.ProcessEnv, name: string, email: string,
  entries: { path: string; mode: string; oid: string }[]): string {
  // The written tree must be exactly the reviewed entries (kickoffs/s230-r4 row 2): every path, mode and object id, nothing
  // more, so an index changed after the staged checks never reaches a commit.
  const tree = git(pub, ['write-tree']).trim();
  const written = git(pub, ['ls-tree', '-r', '-z', '--full-tree', tree]).split('\0').filter(Boolean).map(record => {
    const tab = record.indexOf('\t');
    const [mode, , oid] = record.slice(0, tab).split(' ');
    return mode + ' ' + oid + '\t' + record.slice(tab + 1);
  }).sort();
  const reviewed = entries.map(entry => entry.mode + ' ' + entry.oid + '\t' + entry.path).sort();
  if (written.join('\0') !== reviewed.join('\0')) refuse('the public tree differs from the reviewed tree');
  // gitleaks over that staged tree, then the index written again: the same tree id, or it changed during the scan.
  const leaks = gitleaks(pub);
  if (!leaks.ran || !leaks.clean) refuse('gitleaks over the staged change ' + (leaks.ran ? 'reported a finding' : 'did not run'));
  say('gitleaks (staged): clean');
  if (git(pub, ['write-tree']).trim() !== tree) refuse('the public index changed during its gitleaks scan');
  const made = git(pub, ['commit-tree', tree, '-p', prior, '-F', '-'], { env: identity, input: note }).trim();
  verifyPublicCommit(pub, made, { tree, parent: prior, name, email, message: note });
  git(pub, ['update-ref', 'refs/heads/main', made, prior]);
  if (git(pub, ['rev-parse', 'HEAD']).trim() !== made) refuse('public main does not name the public commit after it was made');
  return made;
}

/**
 * The tag and the release ref, made from what was audited and scanned (kickoffs/s230-r2 row 6). The release folder must
 * still hold exactly the audited files with their audited hashes; their blobs, the parentless tree and commit, and the
 * annotated tag carrying exactly the scanned note are made and verified first, unnamed; then both refs are created in one
 * `git update-ref --stdin` transaction, so a refusal anywhere leaves neither, and an existing ref is never moved. Every
 * check runs before that transaction; a read-back after it that fails throws the named state, never a plain refusal
 * (kickoffs/s230-r3 row 5). `afterTransaction` is section 1977's failure seam. Returns the release commit.
 */
export function finalizeRelease(o: { pub: string; rel: string; tag: string; audited: Map<string, string>; publicCommit: string;
  tagNote: Buffer; identity: NodeJS.ProcessEnv; afterTransaction?: (pub: string) => void }): string {
  const names = [...o.audited.keys()].sort();
  const present = fs.readdirSync(o.rel).sort();
  if (present.join('\n') !== names.join('\n')) {
    refuse('the release folder changed after its audit: ' + names.filter(name => !present.includes(name)).length + ' missing, ' +
      present.filter(name => !o.audited.has(name)).length + ' added');
  }
  const bytes = new Map<string, Buffer>();
  for (const name of names) {
    const read = fs.readFileSync(path.join(o.rel, name));
    if (sha256(read) !== o.audited.get(name)) refuse(name + ' changed after its audit');
    bytes.set(name, read);
  }
  if (git(o.pub, ['rev-parse', 'HEAD']).trim() !== o.publicCommit) refuse('public main is not the public commit that was scanned');

  // The objects, unnamed: blobs from the audited bytes, the tree, the parentless commit.
  const lines = names.map(name =>
    '100644 blob ' + git(o.pub, ['hash-object', '-w', '--no-filters', '--stdin'], { input: bytes.get(name)! }).trim() + '\t' + name);
  const tree = git(o.pub, ['mktree'], { input: lines.join('\n') + '\n' }).trim();
  const listed = git(o.pub, ['ls-tree', '-z', '--name-only', tree]).split('\0').filter(Boolean).sort();
  if (listed.join('\n') !== names.join('\n')) refuse('the release tree does not hold exactly the audited files');
  for (const name of names) {
    if (sha256(gitBytes(o.pub, ['cat-file', 'blob', tree + ':' + name])) !== o.audited.get(name)) refuse('the release tree holds another ' + name);
  }
  const releaseCommit = git(o.pub, ['commit-tree', tree, '-m', 'release ' + o.tag], { env: o.identity }).trim();
  if (git(o.pub, ['rev-list', '--parents', '-n', '1', releaseCommit]).trim() !== releaseCommit) refuse('the release commit has a parent');

  // The annotated tag object, unnamed, carrying exactly the scanned note.
  const tagger = git(o.pub, ['var', 'GIT_COMMITTER_IDENT'], { env: o.identity }).trim();
  const header = 'object ' + o.publicCommit + '\ntype commit\ntag ' + o.tag + '\ntagger ' + tagger + '\n\n';
  const tagObject = git(o.pub, ['mktag'], { input: Buffer.concat([Buffer.from(header), o.tagNote]) }).trim();
  const madeTag = gitBytes(o.pub, ['cat-file', 'tag', tagObject]);
  if (!madeTag.equals(Buffer.concat([Buffer.from(header), o.tagNote]))) refuse('the tag object differs from the scanned note');
  if (git(o.pub, ['rev-parse', tagObject + '^{commit}']).trim() !== o.publicCommit) refuse('the tag object does not name the public commit');

  // Every check before the transaction (kickoffs/s230-r3 row 5): neither ref may exist yet.
  const refNames = ['refs/tags/' + o.tag, 'refs/releases/' + o.tag];
  const existing = git(o.pub, ['for-each-ref', '--format=%(refname)', ...refNames]).split('\n').filter(Boolean);
  if (existing.length) refuse(existing.join(' and ') + ' already exist(s); nothing was made');

  // Both refs at once: `create` refuses an existing ref, and the transaction makes all or nothing.
  git(o.pub, ['update-ref', '--stdin'], {
    input: 'create ' + refNames[0] + ' ' + tagObject + '\ncreate ' + refNames[1] + ' ' + releaseCommit + '\n',
  });
  // After it, a failure is never a plain refusal: both refs now exist, and the line says so and how to remove them.
  let readBack: string;
  try {
    o.afterTransaction?.(o.pub);
    readBack = git(o.pub, ['for-each-ref', '--format=%(refname) %(objectname)', ...refNames]);
  } catch { readBack = ''; }
  if (readBack.split('\n').filter(Boolean).sort().join('\n') !==
      [refNames[1] + ' ' + releaseCommit, refNames[0] + ' ' + tagObject].join('\n')) {
    throw new RefsMade('release-prepare: refs made, read-back failed: ' + refNames.join(' and ') +
      '; remove both in the public clone under --work with: ' + refNames.map(ref => 'git update-ref -d ' + ref).join(' && '));
  }
  return releaseCommit;
}

// These launcher seams are supplied only by source self-tests.
type NodeLauncher = (...args: Parameters<Launcher>) => ReturnType<Launcher> | undefined;

export type Seams = {
  windowsLaunch?: NodeLauncher;
  wslLaunch?: Launcher;
  wslDistro?: string;
  rebuild?: Launcher;
  afterStage?: (pub: string) => void;
  /** After the staged scans, before the public tree is written (kickoffs/s230-r4 row 2). */
  beforeWriteTree?: (pub: string) => void;
  /** Between a release file's copy and the second read of its source (row 6). */
  duringCopy?: (name: string, source: string) => void;
  /** After the audit and before the scans, then after the scans, with the source release folder (row 6). */
  afterAudit?: (source: string, snap: string) => void;
  afterScans?: (source: string, snap: string) => void;
  /** After the checksum checks, with the snap folder (kickoffs/s230-r4 row 3). */
  afterChecksums?: (snap: string) => void;
};

/** One staged file by its place in the sorted allowlist, never by its path (kickoffs/s230-r3 row 4). */
const stagedLabel = (files: string[], file: string) => 'staged file ' + (files.indexOf(file) + 1) + ' of ' + files.length;

function prepare(settings: ReturnType<typeof options>, seams: Seams = {}): number {
  const { version, commit, dryRun } = settings;
  const tag = 'v' + version;
  const checkout = canonical(settings.checkout), previous = canonical(settings.previous), work = canonical(settings.work);
  const built = settings.built ? canonical(settings.built) : null;
  for (const [label, folder] of [['checkout', checkout], ['previous release', previous], ['built release', built]] as const) {
    if (folder && overlaps(work, folder)) refuse('--work overlaps the ' + label);
  }
  if (!fs.existsSync(path.join(checkout, '.git'))) refuse('--checkout is not a Git checkout');
  const previousPub = path.join(previous, 'pub'), previousRel = path.join(previous, 'rel');
  // Each previous-release folder resolved itself (s230-r2 row 4): a junction at `rel` or `pub` can lead anywhere.
  for (const [label, folder] of [['pub', previousPub], ['rel', previousRel]] as const) {
    if (overlaps(work, canonical(folder))) refuse("--work overlaps the previous release's " + label + ' folder');
  }
  if (!fs.existsSync(path.join(previousPub, '.git'))) refuse('--previous has no public clone at pub');
  if (!fs.existsSync(path.join(previousRel, 'SHA256SUMS'))) refuse('--previous has no rel/SHA256SUMS');
  if (built && !fs.existsSync(path.join(built, 'SHA256SUMS'))) refuse('--built-release has no SHA256SUMS');
  if (fs.existsSync(work)) {
    const extra = fs.readdirSync(work).filter(name => !NOTES.includes(name));
    if (extra.length) refuse('--work already holds ' + extra.length + ' other entr(ies); start from a folder holding only ' + NOTES.join(' and '));
  }
  const notes = path.join(work, 'pub-commit.txt'), tagNotes = path.join(work, 'pub-tag.txt');
  if (!fs.existsSync(notes)) refuse('--work has no pub-commit.txt');
  if (!dryRun && !fs.existsSync(tagNotes)) refuse('--work has no pub-tag.txt');
  say((dryRun ? 'dry run: ' : '') + 'preparing Deskpost ' + version + ' from --checkout at ' + commit);

  // Gitleaks and the identity denylist first: without either, every scan below would pass everything.
  const scanner = gitleaksCommand();
  const leaksVersion = spawnSync(scanner, ['version'], { encoding: 'utf8', windowsHide: true });
  if (leaksVersion.error || leaksVersion.status !== 0) refuse('gitleaks is not installed or does not answer `gitleaks version`; nothing was scanned');
  say('gitleaks ' + (/\d+\.\d+\.\d+/.exec(leaksVersion.stdout)?.[0] ?? '(version not shown)'));
  const termRoot = path.join(process.env['USERPROFILE'] || os.homedir(), '.library');
  const deny = readTerms(path.join(termRoot, 'identity-denylist.txt')), allow = readTerms(path.join(termRoot, 'identity-allowlist.txt'));
  if (!deny.length) refuse('no identity denylist terms in .library/identity-denylist.txt under the home folder, so the identity scans would pass everything');
  say('identity denylist: ' + deny.length + ' term(s); allowlist ' + allow.length);

  // The reviewed source, before anything is written.
  const head = git(checkout, ['rev-parse', 'HEAD']).trim();
  if (head !== commit) refuse('the checkout HEAD is ' + head + ', not the reviewed commit ' + commit);
  if (git(checkout, ['config', '--bool', '--default', 'false', 'core.sparseCheckout']).trim() === 'true') {
    refuse('the checkout is sparse, so its working tree may leave out committed public files');
  }
  // Read-only: no optional index refresh written into the source checkout.
  const dirty = git(checkout, ['--no-optional-locks', 'status', '--porcelain', '--untracked-files=all']).split(/\r?\n/).filter(Boolean);
  if (dirty.length) refuse('the checkout has ' + dirty.length + ' uncommitted or untracked file(s); prepare from a clean checkout');
  say('checkout: HEAD is the reviewed commit; the tree is clean');
  checkManifests(checkout, commit, version);

  // The deployment values this machine's Library configures (s230-r2 row 3): never the disposable clone's own settings.
  const values = deploymentValues(settings.library, checkout);
  say('deployment values: ' + values.length + ' configured value(s) from the Library settings');
  // Both notes as the exact bytes the commit and the tag will carry, scanned before anything is staged (row 3).
  const noteBytes = new Map<string, Buffer>();
  for (const [name, file] of [['pub-commit.txt', notes], ['pub-tag.txt', tagNotes]] as const) {
    if (!fs.existsSync(file)) continue;
    const bytes = fs.readFileSync(file);
    if (identityHitsInBytes(name, bytes, deny, allow)) refuse(name + ': identity terms found; nothing was staged');
    if (deploymentHitsInBytes(name, bytes, values)) refuse(name + ': deployment values or private endpoints found; nothing was staged');
    noteBytes.set(name, bytes);
  }
  gitleaksFolder(scanner, work, 'the release notes');
  for (const [name, bytes] of noteBytes) {
    if (!fs.readFileSync(path.join(work, name)).equals(bytes)) refuse(name + ' changed while it was scanned');
  }
  say('release notes: ' + [...noteBytes.keys()].join(' and ') + ' clean of identity terms, deployment values and gitleaks findings');

  // 1. Public main, in a clone made here.
  fs.mkdirSync(work, { recursive: true });
  const pub = path.join(work, 'pub');
  const origin = dryRun ? previousPub : git(previousPub, ['remote', 'get-url', 'origin']).trim();
  git(work, ['clone', '-q', '--no-hardlinks', '--branch', 'main', '-c', 'core.autocrlf=false', origin, pub]);
  if (git(pub, ['tag', '-l', tag]).trim()) refuse('the public repository already has ' + tag);
  const prior = git(pub, ['rev-parse', 'HEAD']).trim();
  const [authorName = '', authorEmail = ''] = git(pub, ['log', '-1', '--format=%an%x00%ae', prior]).trim().split('\0');
  const author = authorName + ' <' + authorEmail + '>';
  const identity = { ...repositoryNeutralEnv(), GIT_AUTHOR_NAME: authorName, GIT_AUTHOR_EMAIL: authorEmail,
    GIT_COMMITTER_NAME: authorName, GIT_COMMITTER_EMAIL: authorEmail };
  // Its short hash only (kickoffs/s230-r3 row 4): the prior subject was never scanned.
  say('public main: ' + prior.slice(0, 12) + (dryRun ? ' (a disposable copy of the previous clone)' : ''));

  // 2. The full public allowlist, every staged path and blob equal to the reviewed commit.
  // The reviewed commit's own tree and its own allowlist: never the working files, which a skip-worktree entry can hide.
  let entries: ReturnType<typeof publicTreeEntries> = [];
  // A fixed line (kickoffs/s230-r4 row 4): its errors name the link's or submodule's path, which is input.
  try { entries = publicTreeEntries(checkout, commit); } catch {
    refuse("the reviewed commit's public tree holds a symbolic link, a submodule or an invalid allowlist entry");
  }
  const files = entries.map(entry => entry.path).sort();
  const blobs = new Map(entries.map(entry => [entry.path, entry.oid]));
  git(pub, ['rm', '-rq', '--ignore-unmatch', '.']);
  // The commit's blobs, not the working files: a checkout's attributes can rewrite line endings on the way out.
  const contents = readBlobs(checkout, files.map(file => blobs.get(file)!));
  files.forEach((file, index) => {
    fs.mkdirSync(path.dirname(path.join(pub, file)), { recursive: true });
    fs.writeFileSync(path.join(pub, file), contents[index]!);
  });
  // What each archive must hold besides its build-written files: the release's narrowing of this public tree.
  const committed = new Map(files.map((file, index) => [file, contents[index]!]));
  const members = releaseFiles(files, file => committed.get(file)?.toString('utf8') ?? null);
  git(pub, ['add', '-A']);
  // The committed modes, not the clone's (row 7): with core.fileMode off, `add` keeps the prior tree's 100644 for an
  // executable whose bytes did not change. Each entry is set from the reviewed commit, then read back.
  git(pub, ['update-index', '--index-info'], { input: entries.map(entry => entry.mode + ' ' + entry.oid + '\t' + entry.path).join('\n') + '\n' });
  seams.afterStage?.(pub);
  const staged = new Map(git(pub, ['ls-files', '-s', '-z']).split('\0').filter(Boolean)
    .map(record => [record.slice(record.indexOf('\t') + 1), record.slice(0, record.indexOf('\t')).split(' ')]));
  if (staged.size !== files.length) refuse('the clone stages ' + staged.size + ' file(s) and the allowlist names ' + files.length);
  const differ = files.filter(file => staged.get(file)?.[1] !== blobs.get(file));
  if (differ.length) refuse(differ.length + ' staged blob(s) differ from ' + commit + ', first: ' + stagedLabel(files, differ[0]!));
  const modes = new Map(entries.map(entry => [entry.path, entry.mode]));
  const remoded = files.filter(file => staged.get(file)?.[0] !== modes.get(file));
  if (remoded.length) refuse(remoded.length + ' staged mode(s) differ from ' + commit + ', first: ' + stagedLabel(files, remoded[0]!));
  const changes = git(pub, ['diff', '--cached', '--name-only', '-z']).split('\0').filter(Boolean).length;
  say('staged ' + files.length + ' public file(s), every blob and mode equal to ' + commit + '; ' + changes + ' change(s) against public main');

  // 3. The scans over the exact staged blobs, every one read whole in every decoding (row 3): a term added to the denylist
  // since the last release still finds a file that release published, and a UTF-16 file is read as text. Each staged path
  // is scanned as well as its bytes (s230-r3 row 1), since a name is published too.
  const nameBytes = (file: string) => Buffer.from(file, 'utf8');
  const deployed = files.filter((file, index) =>
    deploymentHitsInBytes(file, nameBytes(file), values) || deploymentHitsInBytes(file, contents[index]!, values));
  if (deployed.length) {
    refuse('deployment scan: ' + deployed.length + ' staged file(s) hold deployment values or private endpoints, first ' + stagedLabel(files, deployed[0]!));
  }
  say('deployment scan: ' + files.length + ' staged file(s) clean against ' + values.length + ' configured value(s) and the structural detectors');
  const named = files.filter((file, index) =>
    identityHitsInBytes(file, nameBytes(file), deny, allow) || identityHitsInBytes(file, contents[index]!, deny, allow));
  if (named.length) refuse('identity scan: ' + named.length + ' staged file(s) hold identity terms, first ' + stagedLabel(files, named[0]!));
  say('identity scan: ' + files.length + ' staged file(s) clean against ' + deny.length + ' term(s) and ' + allow.length + ' approved attribution(s)');
  // The public author with the same loaded terms and --library values (s230-r3 row 1), never the running folder's Library.
  const authorBytes = Buffer.from(author, 'utf8');
  if (identityHitsInBytes('the public author', authorBytes, deny, allow) || deploymentHitsInBytes('the public author', authorBytes, values)) {
    refuse('the public commit identity holds identity terms or deployment values');
  }
  say('commit identity: clean');
  seams.beforeWriteTree?.(pub);

  // 4. The public commit (gitleaks over its staged tree first), then the release built from it (or, in a dry run, the
  // supplied one).
  const publicCommit = commitPublic(pub, prior, noteBytes.get('pub-commit.txt')!, identity, authorName, authorEmail, entries);
  say('public commit ' + publicCommit + (dryRun ? ' (disposable)' : ''));
  const terms = { deny, allow, values };
  const expected = built ? commit : publicCommit, gitDir = built ? checkout : pub;
  const rel = built ?? path.join(work, 'rel');
  let receipt: ArchiveIdentity['receipt'] = { file: settings.receipt };
  if (built) {
    say('built release: checking --built-release against the reviewed commit');
  } else {
    const bun = resolveBun(work) ?? refuse('the Bun executable could not be resolved');
    const result = buildRelease(cloneForBuild(pub, publicCommit, work), rel, work, bun, TARGETS, terms);
    if (!result || !Array.isArray(result.archives)) refuse('the build printed no usable JSON result');
    say('build: ' + result.byte_audit + '; ' + result.archives.map(row => row.archive + ' smoke ' + row.smoke).join(', '));
    receipt = { result, bun };
  }
  // From here on only the bytes read once from the copy under <work>/snap are checked (s230-r3 row 6, s230-r4 row 3).
  const snap = path.join(work, 'snap');
  const { archives, audited, files: released } = checkRelease(rel, version, expected, gitDir, members, snap, seams);
  seams.afterAudit?.(rel, snap);

  // 5. The archives and loose files: the identity terms and the deployment values over every member's name and bytes and
  // every loose file, in every decoding, before extraction; then gitleaks over the extracted members and the loose files.
  const extracted = scanRelease(released, archives, [...LOOSE, 'SHA256SUMS'], path.join(work, 'x'), terms, scanner);
  say('identity and deployment (archives): clean over ' + extracted + ' member(s), their names and ' + (LOOSE.length + 1) +
    ' loose file(s), in every decoding');
  say('gitleaks (archives and loose files): clean');
  seams.afterScans?.(rel, snap);

  // 6. The proofs a release needs beyond its bytes. A missing or partial one is never READY.
  const results = proofs(checkout, commit, released, previousRel, { repo: gitDir, commit: expected, work, version, receipt }, terms, seams);
  for (const proof of results) say('proof ' + proof.name + ': ' + proof.status + ' (' + proof.detail + ')');
  const open = results.filter(proof => proof.status !== 'passed');
  if (open.length) {
    console.error('release-prepare: not ready: ' + open.length + ' required proof(s) missing or partial: ' + open.map(proof => proof.name).join(', '));
    return 1;
  }
  if (dryRun) {
    say('dry run complete: every check passed; no tag or release ref was made');
    return 0;
  }

  // 7. The tag and the release ref, only now, from the audited files and the scanned tag note.
  const releaseCommit = finalizeRelease({ pub, rel: snap, tag, audited, publicCommit, tagNote: noteBytes.get('pub-tag.txt')!, identity });
  say('refs/releases/' + tag + ' = ' + releaseCommit + ', ' + audited.size + ' audited files; tag ' + tag + ' carries pub-tag.txt');
  say('READY: main ' + publicCommit + ', tag ' + tag + ', refs/releases/' + tag + '; nothing pushed');
  return 0;
}

/**
 * The line a failure prints. A refusal's own text is written to carry no private value; refs made and not read back print
 * their own line (kickoffs/s230-r3 row 5); anything else is named by its kind alone, since a system error's message holds
 * the path it failed on (s230-r2 row 5).
 */
export function failureLine(error: unknown): string {
  if (error instanceof RefsMade) return error.message;
  const code = (error as NodeJS.ErrnoException | null)?.code;
  return 'release-prepare: refused: ' + (error instanceof Refusal ? error.message
    : 'an unexpected ' + (code ?? (error instanceof Error ? error.name : 'error')) + ' error');
}

/** The command: the exit code, with a failure printed. `seams` is for source self-tests. */
export function main(args: string[], seams: Seams = {}): number {
  try {
    return prepare(options(args), seams);
  } catch (error) {
    console.error(failureLine(error));
    return 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
