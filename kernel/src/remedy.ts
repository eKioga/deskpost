/**
 * ON macOS AND LINUX A REMEDY NAMES A COMMAND THE MACHINE CAN RUN (S42).
 *
 * Kernel advice originally named the PowerShell oracle's helpers. Producers now name kernel commands directly
 * where their advice has been updated. At the POSIX output boundary, remaining helpers in the rewrite table
 * are translated to their kernel verbs. Other helpers receive the PowerShell-only suffix. Kernel self-test section 23.
 *
 * A COMPILED KERNEL ON WINDOWS REWRITES TOO (S47, the reader's ruling). Measured in S7's Windows Sandbox: the
 * plugin's Read guard told a reader who installed the kernel to run `tools/Set-VirtualDesk.ps1`, a path relative
 * to a workspace that has no `tools/`. A compiled kernel applies the same table. A helper missing from the
 * table was named by its full path in the installed program until 1.3.2; a release ships no `tools/*.ps1` since
 * (D9), so it is now named as a source-checkout helper the install does not ship, with no PowerShell (D4). A
 * kernel run from source on Windows leaves remedy text unchanged. ADR-0045 describes the former matrix
 * comparison, which retired in ADR-0096 (c174-r2).
 *
 * NEVER APPLIED TO CONTENT: a page read through the reader is the reader's to return byte for byte, and a
 * note that quotes a helper is a note.
 */

import { isCompiled } from './programroot.ts';
import { COMMAND_NAME } from './machine.ts';
import { VERBS } from './verbs.ts';

/** How remedies are said: `win32` is the oracle's own words; `win32-compiled` is an installed kernel on Windows. */
export type RemedyHost = 'posix' | 'win32' | 'win32-compiled';

export const REMEDY_HOST: RemedyHost = process.platform !== 'win32' ? 'posix' : isCompiled() ? 'win32-compiled' : 'win32';
const HOST = REMEDY_HOST;

/** A parameter value as the sentences spell one: a slug, a name, or a `<placeholder>`; never trailing punctuation. */
const VALUE = String.raw`(?:<[^>\s]+>|[A-Za-z0-9_][A-Za-z0-9_.-]*[A-Za-z0-9_]|[A-Za-z0-9_]|\.(?=[\s)]|$))`;
const PARAMETERS = String.raw`(?:\s+-[A-Za-z]+(?:\s+${VALUE})?)*`;

function parameters(text: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const match of text.matchAll(new RegExp(String.raw`-([A-Za-z]+)(?:\s+(${VALUE}))?`, 'g'))) found.set(match[1]!.toLowerCase(), match[2] ?? '');
  return found;
}

const REWRITES: { helper: string; to: (parameterText: string) => string | null }[] = [
  {
    helper: 'Enter-LibrarySeat',
    to: (text) => {
      const given = parameters(text);
      const project = given.get('project');
      return `library seat enter ${given.get('seat') ?? '<name>'}` + (project ? ` --create --project ${project}` : '');
    },
  },
  {
    helper: 'Start-LibrarySeat',
    to: (text) => {
      const given = parameters(text);
      const project = given.get('project');
      return `library seat start ${given.get('seat') ?? '<name>'}` + (project ? ` --project ${project}` : '');
    },
  },
  { helper: 'Retire-Seat', to: (text) => `library seat retire ${parameters(text).get('seat') ?? '<name>'}` },
  { helper: 'Get-DeskOverview', to: () => 'library desk' },
  { helper: 'NotebookIndex', to: (text) => (parameters(text).has('render') ? 'library notebook render' : null) },
  { helper: 'Edit-ProjectHub', to: (text) => `library hub edit ${parameters(text).get('projectslug') ?? '<slug>'} --mode ${parameters(text).get('mode') ?? '<mode>'}` },
  { helper: 'New-ProjectHub', to: (text) => `library hub new ${parameters(text).get('projectslug') ?? '<slug>'} --title <title>` },
  // Remaining S83 advice translations (PLAN-no-powershell-runtime.md D4).
  { helper: 'Copy-LocalPagesToProject', to: (text) => `library hub copy-pages ${parameters(text).get('projectslug') ?? '<slug>'}` },
  // Only bare: `-PlanPath` names a route the kernel's `triage batch` refuses by name.
  { helper: 'Invoke-LibraryTriage', to: (text) => (text.trim() ? null : 'library triage') },
  {
    helper: 'Restore-NotebookQuarantine',
    to: (text) => {
      const given = parameters(text);
      if (given.has('list')) return 'library reset restore --list';
      if (!given.has('quarantine')) return 'library reset restore';
      const parts = ['library reset restore --quarantine', given.get('quarantine')!];
      if (given.has('show')) parts.push('--show');
      if (given.get('topic')) parts.push(`--topic ${given.get('topic')}`);
      if (given.has('adopt')) parts.push('--adopt');
      if (given.has('preflight')) parts.push('--preflight');
      if (given.get('planid')) parts.push(`--plan-id ${given.get('planid')}`);
      return parts.join(' ');
    },
  },
];

const POWERSHELL_ONLY = ' (a PowerShell helper; this machine has no PowerShell to run it)';

/**
 * AN UNPORTED HELPER ON AN INSTALLED WINDOWS KERNEL (S83, D4): named, with no PowerShell and no path. Until 1.3.2 this
 * was the helper's full path under the program, runnable with `powershell -File`; a release no longer ships
 * `tools/*.ps1` (D9), so that path would be a dead end.
 */
export const NOT_SHIPPED = ' (a helper in the Deskpost source checkout; this installed program does not ship it)';

function installedHelper(helper: string, rest: string): string {
  return `${helper}${rest}${NOT_SHIPPED}`;
}

/** Mark reader words until the plain-text output applies its host wording. */
export function readerText(value: string): string {
  return '\uE000' + value.replace(/[\uE000\uE001]/g, '') + '\uE001';
}

/**
 * One sentence as this host should say it. Pure, and the identity for the oracle's own host. `_root` is kept for the
 * callers that pass the program root: since S83 an unported helper is named without a path, so it is not read.
 */
export function hostRemedies(text: string, flavor: RemedyHost = HOST, _root: string | null = null): string {
  const rewrite = (plain: string): string => {
    const helpers = plain.replace(new RegExp(String.raw`tools/([A-Za-z-]+)\.ps1(${PARAMETERS})`, 'g'),
      (whole: string, helper: string, rest: string) => {
        const entry = REWRITES.find((item) => item.helper === helper);
        const replaced = entry ? entry.to(rest) : null;
        if (replaced !== null) return replaced;
        return flavor === 'win32-compiled' ? installedHelper(helper, rest) : whole + POWERSHELL_ONLY;
      });
    return helpers.replace(/\bpass -WorkspacePath\b/g, 'pass --workspace').replace(/\bpass -Seat\b/g, 'pass --seat')
      .replace(LIBRARY_COMMAND, `$1${COMMAND_NAME}`);
  };
  const rewriteUnmarked = (plain: string): string => {
    if (flavor === 'win32') return plain;
    const jsonContent = /(?:[^"\\\x00-\x1f]|\\(?:["\\/bfnrt]|u[\da-fA-F]{4}))*/y;
    let out = '', end = 0;
    for (let start = plain.indexOf('"'); start !== -1; start = plain.indexOf('"', start + 1)) {
      jsonContent.lastIndex = start + 1;
      jsonContent.exec(plain);
      const close = jsonContent.lastIndex;
      if (plain[close] !== '"') continue;
      // An empty prior value in a quoted transition has its own opener, even after a stray quote.
      if (close > start + 1 && plain.startsWith('"" -> "', close)) continue;
      out += rewrite(plain.slice(end, start)) + plain.slice(start, close + 1);
      end = close + 1;
      start = close;
    }
    return out + rewrite(plain.slice(end));
  };
  let out = '', end = 0;
  for (const mark of text.matchAll(/\uE000([^\uE001]*)(?:\uE001|$)|\uE001/g)) {
    out += rewriteUnmarked(text.slice(end, mark.index));
    if (mark[1] !== undefined) out += mark[1].replace(/\uE000/g, '');
    end = mark.index + mark[0].length;
  }
  return out + rewriteUnmarked(text.slice(end));
}

/** `library` as a command: not inside a path or a word, and followed by one of the kernel's verbs. */
const LIBRARY_COMMAND = new RegExp(String.raw`(^|[^\w./\\-])library(?= (?:${[...Object.keys(VERBS), 'help'].map((verb) => verb.replace(/-/g, '\\-')).join('|')})\b)`, 'g');

/** The fields of a result that carry a remedy, and only those: a result's content is never rewritten. */
const REMEDY_KEYS = new Set(['next', 'remedy', 'detail', 'message', 'reason', 'refusal', 'hint', 'repair', 'guidance', 'permissionDecisionReason', 'additionalContext']);

/**
 * A FIELD NAMED `*_route` IS A COMMAND TO RUN, SO IT IS A REMEDY (S49, the reader's ruling). `library desk`'s
 * `quarantine.list_route` and the restore's `show_route` and `restore_route` named a PowerShell helper on POSIX and
 * from a compiled Windows kernel. Every such key rather than a list, so a route added later is covered.
 */
function isRemedyKey(key: string): boolean {
  return REMEDY_KEYS.has(key) || key.endsWith('_route');
}

/** A result with its remedy fields said as this host should say them. Identity for the oracle's own host. */
export function hostRemedyFields<T>(value: T, flavor: RemedyHost = HOST): T {
  if (flavor === 'win32') return value;
  const walk = (node: unknown, key: string | null): unknown => {
    if (typeof node === 'string') return key !== null && isRemedyKey(key) ? hostRemedies(node, flavor) : node;
    if (Array.isArray(node)) return node.map((item) => walk(item, key));
    if (node !== null && typeof node === 'object') {
      const copy: Record<string, unknown> = {};
      for (const [name, item] of Object.entries(node as Record<string, unknown>)) copy[name] = walk(item, name);
      return copy;
    }
    return node;
  };
  return walk(value, null) as T;
}
