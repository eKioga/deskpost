/**
 * What `library` answers to, as data: the WHOLE surface the supported-operation matrix names, not
 * only the part that is ported.
 *
 * THE TABLE IS THE DISPATCH AND THE DISPATCH IS THE TABLE. A second list of verbs -- in a usage
 * string, in a check, or in the matrix -- is a second chance to be wrong, and this program has paid
 * for that shape more than once. `cli.ts` dispatches from here, `library verbs` prints it, and
 * `acceptance.kernel-verbs-exist` reads that output.
 *
 * WHY THAT CHECK NEEDED THIS FILE. `docs/supported-operation-matrix.md` says a row's kernel command
 * is a SPECIFICATION, and `acceptance.matrix-shape` deliberately resolved nothing on the kernel side
 * because there was nothing there to resolve. S12's kickoff named the asymmetry and its cost: "a row
 * naming `library shelf render` when the verb is `library shelf rerender` would sit green-adjacent
 * and pending forever, and no check would say so." A kernel exists now, so the asymmetry closes --
 * by ASKING THE CLI what it answers to, which is the rule `docs/mcp-tool-allowlist-check.md` already
 * settled for the reader's tool list.
 *
 * SO EVERY VERB THE MATRIX NAMES IS DECLARED HERE, PORTED OR NOT, and `ported: false` is the honest
 * state for most of them today. This is what makes the check a check rather than a countdown: it
 * asks whether a row names something the dispatcher will ever see, not whether S13 got round to it.
 * An unported verb REFUSES BY NAME and its row mismatches honestly; a misspelled one fails the gate.
 *
 * `positional` MARKS THE VERBS WHOSE SECOND WORD IS DATA RATHER THAN A NAME -- `capture <book>`,
 * `compile <batch>`, `init <folder>`, `publish <slug>`. The check cannot resolve a value, and
 * pretending to would be the same mistake the kernel side was avoiding in the first place.
 */

import type { ArgumentTable } from './argv.ts';
import { CONTENT_PATH_RULE } from './contentpath.ts';

export interface VerbDeclaration {
  summary: string;
  usage: string;
  /** The closed set of sub-actions this verb dispatches on, or empty when it takes none. */
  actions: string[];
  /** True when the slot after the verb may instead carry a positional argument. */
  positional: boolean;
  /** True when this verb answers today. False means it refuses by name, and its rows mismatch. */
  ported: boolean;
  /** The ledger row of PLAN-public-release.md that carries it. */
  row: string;
  /** Lines `<verb> <action> --help` adds under the action's usage, one per mode or rule (S85 row 1). */
  details?: Record<string, string[]>;
  /** Argument-check exit codes by action; other usage refusals exit 1. */
  usageExitCode?: Record<string, number>;
  /**
   * WHAT EACH ACTION TAKES, keyed by action, with `''` for the verb without one (PLAN-correct-and-find.md D7,
   * kickoffs/s106). The parser reads its value names from here, the front door refuses whatever is not here, and the
   * self-test checks every usage line the documents teach against it. The global flags (`GLOBAL_ARGUMENTS`) are added
   * by `argumentTable`, never written here.
   */
  arguments: Record<string, ArgumentTable>;
  /** False for a verb that runs against no workspace, so `--workspace` is not one of its global flags. */
  workspace?: false;
}

/**
 * THE GLOBAL FLAGS, DECLARED ONCE: every verb takes `--json` (a no-op where the verb always prints JSON) and `--help`,
 * and every verb that runs against a workspace takes `--workspace <path>`. `--seat` is a verb's own, where it reads one.
 */
export const GLOBAL_ARGUMENTS = { valued: ['workspace'], boolean: ['json', 'help'] };

/** One action's table with the global flags added: what the parser, the front door and the docs check all read. */
export function argumentTable(verb: string, action = ''): ArgumentTable {
  const declaration = VERBS[verb];
  const own = declaration?.arguments[action];
  if (!declaration || !own) throw new Error(`verbs.ts declares no argument table for '${verb}${action ? ` ${action}` : ''}'; that is a defect in verbs.ts.`);
  const valued = [...(own.valued ?? [])];
  if (declaration.workspace !== false && !valued.includes('workspace')) valued.push(GLOBAL_ARGUMENTS.valued[0]!);
  const boolean = [...(own.boolean ?? [])];
  for (const name of GLOBAL_ARGUMENTS.boolean) if (!boolean.includes(name)) boolean.push(name);
  return { ...own, valued, boolean };
}

/**
 * THE GLOBAL FLAGS ALONE, for a command line whose action the verb does not have: the front door still finds
 * `--workspace`, and the verb refuses the action in its own words.
 */
export function globalTable(verb: string): ArgumentTable {
  return { valued: VERBS[verb]?.workspace === false ? [] : [...GLOBAL_ARGUMENTS.valued], boolean: [...GLOBAL_ARGUMENTS.boolean], positionals: 0 };
}

/** The action's table when the verb declares that action, else the global flags alone (the verb refuses the action). */
export function tableFor(verb: string, action: string): ArgumentTable {
  return VERBS[verb]?.arguments[action] ? argumentTable(verb, action) : globalTable(verb);
}

/**
 * EVERY ACTION'S VALUE NAMES TOGETHER, for a parser whose job is to find the action itself (`process`, `collection
 * owner|rebuild`): a value is never read as the action word. The front door has already checked the line against the
 * action's own table.
 */
export function verbTable(verb: string): ArgumentTable {
  const tables = Object.keys(VERBS[verb]?.arguments ?? {}).map((action) => argumentTable(verb, action));
  const union = (pick: (table: ArgumentTable) => string[] | undefined): string[] => [...new Set(tables.flatMap((table) => pick(table) ?? []))];
  return { valued: union((table) => table.valued), repeatable: union((table) => table.repeatable), boolean: union((table) => table.boolean), positionals: Math.max(0, ...tables.map((table) => table.positionals)) };
}

/** The action a command line names, and the words after it: the first word, or the first action word after flags. */
export function commandAction(verb: string, rest: string[]): { action: string; argv: string[] } {
  const declaration = VERBS[verb];
  if (!declaration || !declaration.actions.length) return { action: '', argv: rest };
  if (declaration.actions.includes(rest[0] ?? '')) return { action: rest[0]!, argv: rest.slice(1) };
  // A FLAG MAY COME BEFORE THE ACTION (`raw --workspace w search ...`): skip each option and its value.
  const valued = new Set([...GLOBAL_ARGUMENTS.valued, ...Object.values(declaration.arguments).flatMap((table) => [...(table.valued ?? []), ...(table.repeatable ?? [])])]);
  for (let index = 0; index < rest.length; index += 1) {
    const item = rest[index]!;
    if (item.startsWith('--')) {
      if (valued.has(item.substring(2))) index += 1;
      continue;
    }
    if (declaration.actions.includes(item)) return { action: item, argv: [...rest.slice(0, index), ...rest.slice(index + 1)] };
    break;
  }
  return { action: '', argv: rest };
}

export const VERBS: Record<string, VerbDeclaration> = {
  'basic-memory': {
    summary: "A local Library's connection to a Basic Memory server: set it up, see how the two differ, import from it, open a shared Book.",
    usage:
      'library basic-memory setup --url <mcp-url> --collection <name> [--storage <folder>] [--shared-writes on|off] [--preflight]; library basic-memory disconnect [--preflight]; ' +
      'library basic-memory status; library basic-memory import (--preflight | --dry-run | --user-confirmed --plan-id <id> [--lock-timeout <s>]); ' +
      'library basic-memory open [<slug> [--shelf archive] [--seat <s>]]; library basic-memory rollback-check [--registry-root <d>]',
    actions: ['disconnect', 'import', 'open', 'rollback-check', 'setup', 'status'],
    positional: false,
    arguments: {
      setup: { valued: ['url', 'collection', 'storage', 'shared-writes'], boolean: ['preflight'], positionals: 0 },
      disconnect: { boolean: ['preflight'], positionals: 0 },
      status: { positionals: 0 },
      import: { valued: ['plan-id', 'lock-timeout'], boolean: ['preflight', 'dry-run', 'user-confirmed'], positionals: 0 },
      open: { valued: ['shelf', 'seat', 'claim-token'], internal: ['claim-token'], positionals: 1 },
      'rollback-check': { valued: ['registry-root'], positionals: 0 },
    },
    // PLAN-basic-memory.md (S52): a connection, never a backend, and nothing written to Basic Memory in 1.1.
    ported: true,
    row: 'S52',
  },
  book: {
    summary: 'Add a page to an open curated Book (or a raw/ batch as its sources/ pages), correct one of its pages in place, keep its source list, rebuild its reader map, or graduate a Notebook topic into one. Create a Shelf Book with deskpost shelf new.',
    // ONE CLAUSE PER ACTION (S71 row 10), each listing its own parser's flags, so `book <action> --help` shows it.
    usage:
      'library book add-page <slug> <page> (--content-path <f> | --body <text>) [--title <t>] [--seat <s>] [--preflight]; ' +
      'library book add-page <slug> --from-folder raw/<batch> [--seat <s>] [--preflight]; ' +
      'library book get-page <slug> <page> --out <f> [--seat <s>]; ' +
      'library book graduate <slug> [--topic <t> | --source-path <p>] [--page-prefix <p>] [--recurse] [--seat <s>] [--preflight]; ' +
      'library book replace-page <slug> <page> --content-path <f> [--sources-compiled <f>] [--as-given] (--preflight [--expect-sha256 <h>] | --base-sha256 <h>) [--seat <s>]; ' +
      'library book reader-map <slug> [--seat <s>]; ' +
      'library book sources <slug> [(--set | --mark-compiled) --content-path <f> (--preflight | --base-sha256 <h>)] [--seat <s>]',
    actions: ['add-page', 'get-page', 'graduate', 'reader-map', 'replace-page', 'sources'],
    positional: false,
    details: {
      '*': [CONTENT_PATH_RULE],
      'add-page': [CONTENT_PATH_RULE],
      'replace-page': [CONTENT_PATH_RULE],
      sources: [
        CONTENT_PATH_RULE,
        '--set JSON example: {"schema":1,"pin":null,"sources":[{"id":"manual","address":"https://example.invalid/manual","kind":"web","feeds":[]}]}',
        '--mark-compiled JSON example: {"manual":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}',
      ],
    },
    // `--seat` IS ACCEPTED WHERE THE USAGE NAMES IT, and changes nothing there: the seat comes from the session.
    arguments: {
      // Two forms: `<slug> <page>`, or `<slug> --from-folder raw/<batch>`, which refuses a second word itself.
      'add-page': { valued: ['title', 'body', 'content-path', 'from-folder', 'seat'], boolean: ['preflight'], positionals: 2 },
      'get-page': { valued: ['out', 'seat'], positionals: 2 },
      graduate: { valued: ['topic', 'source-path', 'page-prefix', 'seat'], boolean: ['recurse', 'preflight'], positionals: 1 },
      // `--body` and `--title` are read only to be refused by name: a correction takes a file and keeps its own H1.
      'replace-page': { valued: ['expect-sha256', 'content-path', 'base-sha256', 'sources-compiled', 'body', 'title', 'seat'], internal: ['body', 'title'], boolean: ['preflight', 'as-given'], positionals: 2 },
      // These two refuse a second word in their own sentences.
      'reader-map': { valued: ['seat'], positionals: 1, ownWords: true },
      sources: { valued: ['content-path', 'base-sha256', 'seat'], boolean: ['set', 'mark-compiled', 'preflight'], positionals: 1, ownWords: true },
    },
    // `add-page` is ported whole; `graduate` answers --preflight and refuses the apply half by
    // name, because its per-page progress journal is what makes an interrupted run resumable.
    ported: true,
    row: 'S15',
  },
  capture: {
    summary: 'Capture a note into a capture-enabled Book. Saving is ungated and needs no open Book; reading the note back needs its Book open.',
    // --content-path beside --body (S66): on Windows the shim keeps only an inline body's first line.
    // --why (S73 row 3): one closed category, recorded and never required.
    // --supersedes (S73 row 4): closes the named older note in the same Book, and needs the Book open and a seat.
    // --answers, --routes and --for-department (S98) were accepted and named in no usage (kickoffs/s106 row 6a).
    usage:
      'library capture <book> [--title <t>] (--body <b> | --content-path <file>) [--why no-seat|no-home|needs-yes|reset-imminent|for-seat] ' +
      '[--supersedes notes/<page>] [--for <seat> | --for-department <department>] [--library <id-or-card>] [--answers notes/<page>] [--routes notes/<page>] [--go <words>] [--local] [--preflight] [--workspace <path>]',
    details: {
      '*': [
        "--title defaults to the body's H1 and is required when the body has none. The heading must start the body.",
        '--for names one seat a letter is for; --for-department names a department, and any seat in it may answer.',
        "--answers notes/<page> closes an open letter and links a follow-up to a closed one; --routes notes/<page> hands it on to the seat --for names and closes it. --answers writes to the letter's first asker, so leave out --for and --for-department.",
        'A partial answer, or an answer to a reopened letter, is a new letter --for the asker, not --answers.',
        "--library <id-or-card> with --for <seat> writes to a seat of another Library, through this Library's Postbox: sent once, right away, or later by deskpost postbox send. The address is resolved from the Postbox when the letter is written, so with no answer from it nothing is captured. With --answers, the reply routes back through the asker's Library automatically. Leave out --library when using --answers.",
        "--go <words> records the reader's go, found in a typed human message of this seat's Claude Code conversation within 24 hours. One Library only; a go removes a wait, never a gate. Codex may receive but cannot send one.",
        'On Windows, capture letters refuses a final one-line --body value unless you pass --preflight. The same guard accepts --plan-id on commands that support it. For one line, put another accepted flag such as --json after it. For more lines, use --content-path <file>.',
        CONTENT_PATH_RULE,
        'A typed time in the first five input lines, dated today and over five minutes off the write clock, produces time_warning; use {now}.',
      ],
    },
    actions: [],
    positional: true,
    arguments: {
      '': {
        valued: [
          'title', 'body', 'content-path', 'why', 'supersedes', 'for', 'for-department', 'answers', 'routes',
          'go', 'tags', 'source-paths', 'source-project', 'capture-date', 'require-note-file', 'seat', 'library',
        ],
        // `--seat` is read only to be refused: a capture's seat is the session's. The other two are triage batch's plumbing.
        internal: ['capture-date', 'require-note-file', 'seat'],
        boolean: ['preflight', 'local'],
        positionals: 1,
      },
    },
    ported: true,
    row: 'S15',
  },
  collection: {
    summary: "The shared collection's ownership claim, Discovery manifests rebuilt locally (including shared Books over a connection), and a page added to or corrected in a collection Book.",
    usage:
      'library collection owner [--status | --acquire [--force [--user-confirmed]] | --release] [--json]; library collection rebuild [--json]; ' +
      'library collection add-page <slug> <page> (--content-path <f> | --body <b>) [--title <t>] (--preflight | --user-confirmed --plan-id <id>) [--lock-timeout <s>]; ' +
      'library collection replace-page <slug> <page> --content-path <f> (--preflight | --user-confirmed --plan-id <id>) [--lock-timeout <s>]',
    actions: ['add-page', 'owner', 'rebuild', 'replace-page'],
    positional: false,
    details: {
      '*': [CONTENT_PATH_RULE],
      'add-page': [CONTENT_PATH_RULE],
      'replace-page': [CONTENT_PATH_RULE],
      owner: ['--status is the default: with neither --acquire nor --release, owner reports the claim, and --status changes nothing.'],
      rebuild: ["On a local Library, rebuild its own collection's Discovery manifests and, when connected, read the Basic Memory connection to rebuild shared Books' manifests locally. An unreachable connection leaves the local result successful."],
    },
    arguments: {
      // `--status` IS ACCEPTED AND CHANGES NOTHING (kickoffs/s106 ruling 3): it is the default, and the kernel's own
      // remedy sentences and a matrix row name it.
      owner: { boolean: ['status', 'acquire', 'release', 'force', 'user-confirmed'], positionals: 0 },
      rebuild: { positionals: 0 },
      'add-page': { valued: ['title', 'body', 'content-path', 'plan-id', 'lock-timeout', 'seat'], boolean: ['preflight', 'user-confirmed'], positionals: 2 },
      // `--body` and `--title` are read only to be refused by name.
      'replace-page': { valued: ['content-path', 'plan-id', 'lock-timeout', 'seat', 'body', 'title'], internal: ['body', 'title'], boolean: ['preflight', 'user-confirmed'], positionals: 2 },
    },
    // Set-CollectionOwner.ps1 whole (S43), judged by kernel self-test section 28.
    ported: true,
    row: 'S16',
  },
  compile: {
    summary: 'Compile one source batch into Notebook articles. Never the whole raw tree.',
    usage:
      'library compile <batch> --topic <t> --topic-title <title> --topic-overview <line> --article-slug <s> ' +
      '--content-path <file> --source-file <a[,b]> [--replace-existing] [--require-pin] [--preflight | --plan-id <id>] [--json]',
    details: { '*': [CONTENT_PATH_RULE] },
    actions: [],
    positional: true,
    arguments: {
      '': {
        valued: ['topic', 'topic-title', 'topic-overview', 'article-slug', 'content-path', 'source-file', 'allow-host', 'plan-id', 'seat'],
        boolean: ['replace-existing', 'require-pin', 'preflight'],
        positionals: 1,
      },
    },
    // A batch with no git repository compiles whole. A source file INSIDE one refuses by name: the
    // upstream pin -- HEAD, the tracked remote ref and a bounded fetch proving the commit is on the
    // remote -- is not ported, and withholding a pin the oracle would capture is a thinner answer.
    ported: true,
    row: 'S17',
  },
  desk: {
    summary: "What is on this seat's Desk, and one line per other seat, always as JSON.",
    usage: 'library desk [open|close|clear] [book|project <slug>] [--location collection|shelf|shared] [--shelf archive] [--seat <name>]',
    actions: ['clear', 'close', 'open'],
    positional: false,
    arguments: {
      // THE OVERVIEW: any word is read as an action, and the verb refuses one it does not have.
      '': { valued: ['seat'], positionals: 1 },
      open: { valued: ['location', 'shelf', 'seat', 'claim-token'], internal: ['claim-token'], positionals: 2 },
      close: { valued: ['location', 'shelf', 'seat', 'claim-token'], internal: ['claim-token'], positionals: 2 },
      clear: { valued: ['location', 'shelf', 'seat', 'claim-token'], internal: ['claim-token'], positionals: 2 },
    },
    ported: true,
    row: 'S14',
  },
  dashboard: {
    summary: 'A read-only Desk pane with inbox ages and open Books and Hubs.',
    usage: 'library dashboard [--seat <name>] [--width <n>] [--json] [--conversation <id>] [--columns <n>] [--reserve <n>]; library dashboard --watch --seat <name> [--interval-seconds <n>] [--width <n>]',
    actions: [],
    positional: false,
    arguments: { '': { valued: ['seat', 'width', 'interval-seconds', 'iterations', 'conversation', 'columns', 'reserve'], boolean: ['watch'], internal: ['iterations'], positionals: 0 } },
    ported: true,
    row: 'c38',
  },
  checkpoint: {
    summary: 'Request, observe and check a save or closeout for this seat and conversation.',
    usage: 'library checkpoint prepare closeout --conversation <id> [--seat <name>]; library checkpoint request <save|closeout> --conversation <id> [--seat <name>] [--turn <id>] [--harness <codex|claude>] [--decided <tidied|declined|tidy-refused>]; library checkpoint observe --conversation <id> [--seat <name>]; library checkpoint check <save|closeout> --conversation <id> [--seat <name>] [--request-id <id>] [--turn <id>]; library checkpoint status --conversation <id> [--seat <name>]; library checkpoint cancel --conversation <id> [--seat <name>]',
    actions: ['prepare', 'request', 'observe', 'check', 'status', 'cancel'],
    positional: false,
    arguments: {
      prepare: { valued: ['conversation', 'seat'], positionals: 1 },
      request: { valued: ['conversation', 'seat', 'turn', 'harness', 'decided'], positionals: 1 },
      observe: { valued: ['conversation', 'seat'], positionals: 0 },
      check: { valued: ['conversation', 'seat', 'turn', 'request-id'], positionals: 1 },
      status: { valued: ['conversation', 'seat'], positionals: 0 },
      cancel: { valued: ['conversation', 'seat'], positionals: 0 },
    },
    details: {
      '*': ['observe reads one tool-result JSON object on standard input; check reads the answer on standard input.', 'request returns the request text in prompt and its request_id; check and status return verdict state and gaps as JSON.', 'No hooks are installed by this verb.'],
    },
    ported: true,
    row: 'c21',
  },
  doctor: {
    summary: 'Every registered check, with one result each. A check that did not run reports skipped. --report files each FAIL (and each WARN with --warnings) once into the Report Inbox.',
    usage: 'library doctor [--workspace <path>] [--report [--warnings]] [--json]',
    actions: [],
    positional: false,
    arguments: {
      // `--served-by`, `--kept` and `--registry-root` are the installer's: `install` runs them in its child doctor.
      '': { valued: ['served-by', 'registry-root'], repeatable: ['kept'], internal: ['served-by', 'registry-root', 'kept'], boolean: ['report', 'warnings'], positionals: 0 },
    },
    // The nine checks that read the reader's material -- what `Invoke-LibraryChecks.ps1 -WorkspaceOnly`
    // runs. The program's own development gate is not a doctor's, and is not ported.
    ported: true,
    row: 'S17',
  },
  'finish-uninstall': {
    summary: "Finish an uninstall: the copy of this program `uninstall` starts in %TEMP%. Internal, never run by hand.",
    usage: 'library finish-uninstall --parent-pid <n> --root <dir> --handshake <file> --transaction <id> --result <file>',
    actions: [],
    positional: false,
    arguments: { '': { valued: ['parent-pid', 'root', 'handshake', 'transaction', 'result'], positionals: 0 } },
    workspace: false,
    // PLAN-no-powershell-runtime.md D8 (S83): the port of tools/Finish-Uninstall.ps1, started outside the uninstall's
    // job by CreateProcessW. Not in the menu; self-test section 116 judges it through a fixture install.
    ported: true,
    row: 'S83',
  },
  install: {
    summary: 'Install, upgrade or repair Deskpost from a release, or finish or undo an interrupted install, with no PowerShell: what install.ps1 did.',
    usage:
      'library install [--release <folder|url>] [--install-root <dir>] [--library <dir|none>] [--platform win-x64|win-arm64] [--yes] [--dry-run] [--json] [--plan-id <id>] ' +
      '[--allow-overlap] [--repair] [--keep-libraries] [--path-change|--no-path-change] [--wait <seconds>] [--plugin|--skip-plugin] [--resume finish|undo] [--librarian claude|codex]',
    actions: [],
    positional: false,
    // INSTALL REFUSES AN UNKNOWN FLAG AND A WORD ITSELF, in its own sentences (S89), from this table.
    arguments: {
      '': {
        valued: [
          'release', 'install-root', 'library', 'platform', 'plan-id', 'resume', 'librarian', 'wait',
          'script-sha', 'script-path', 'refusal-file', 'extracted', 'archive-sha256', 'bootstrap-folder',
        ],
        boolean: [
          'yes', 'dry-run', 'allow-overlap', 'repair', 'keep-libraries', 'no-path-change', 'path-change', 'plugin', 'skip-plugin',
          'run-as-file', 'forwarded',
        ],
        internal: ['script-sha', 'script-path', 'refusal-file', 'extracted', 'archive-sha256', 'bootstrap-folder', 'run-as-file', 'forwarded'],
        positionals: 0,
        ownRefusals: true,
      },
    },
    workspace: false,
    // PLAN-install-without-powershell.md D1-D8 (S89, ADR-0066). Run by a reader it is the bootstrap: it reads and checks
    // the release, then runs that release's own binary with --extracted <folder> --archive-sha256 <hex>, which installs.
    // install.ps1 is a forwarder onto the same, passing --forwarded, --refusal-file, --script-sha, --script-path and
    // --run-as-file. Windows only; install.sh installs on macOS and Linux.
    ported: true,
    row: 'S89',
  },
  upgrade: {
    summary: 'Upgrade the install this program runs from to the latest release, or say whether one is ready (--check).',
    usage:
      'library upgrade [--check] [--dry-run] [--json] [--plan-id <id>] [--yes] [--wait <seconds>] [--path-change|--no-path-change] [--release <url|folder>]',
    details: {
      '*': [
        'It upgrades the install it runs from; it takes no --install-root. --check reads the release\'s SHA256SUMS only.',
        'It waits for open sessions to close; --wait <seconds> waits that long when nobody is there to ask. The install.ps1',
        'line cannot wait: run `deskpost upgrade` from a terminal or the main menu instead.',
      ],
    },
    actions: [],
    positional: false,
    // UPGRADE REFUSES AN UNKNOWN FLAG AND A WORD ITSELF, in its own sentences (S92), from this table.
    arguments: {
      '': { valued: ['release', 'plan-id', 'wait'], boolean: ['check', 'dry-run', 'yes', 'path-change', 'no-path-change'], positionals: 0, ownRefusals: true },
    },
    workspace: false,
    // PLAN-one-step-upgrade.md D1 (S92, ADR-0068): the check reads SHA256SUMS; an upgrade runs `install` as the
    // bootstrap with --install-root <this install>, so the new release does its own install.
    ported: true,
    row: 'S92',
  },
  hook: {
    summary: "The Library's hooks: a harness payload on stdin, a decision or context on stdout.",
    usage: 'library hook <shelf-read|shell-shelf-read|basic-memory-read|settings-integrity|desk-context|compact-clear|search-hit|seat-start|checkpoint|computer-use> [--workspace <path>] [--seat <s>] [--state-directory <d>] [--agent-pid <n>] [--reader-tool-prefix <p>]',
    actions: ['shelf-read', 'shell-shelf-read', 'basic-memory-read', 'settings-integrity', 'desk-context', 'compact-clear', 'search-hit', 'seat-start', 'checkpoint', 'computer-use'],
    positional: false,
    // ONE TABLE FOR EVERY HOOK, as the usage is one clause: a refused hook would fail a harness event, and a
    // registration written by an older release passes the same few names to each.
    arguments: Object.fromEntries(
      ['shelf-read', 'shell-shelf-read', 'basic-memory-read', 'settings-integrity', 'desk-context', 'compact-clear', 'search-hit', 'seat-start', 'checkpoint', 'computer-use'].map((action) => [
        action,
        {
          valued: ['seat', 'state-directory', 'agent-pid', 'deadline-seconds', 'reader-tool-prefix'],
          boolean: ['advisory'],
          internal: ['deadline-seconds', 'advisory'],
          positionals: 0,
        },
      ]),
    ),
    // The two Shelf guards (S31, the first half of S20's port), the Basic Memory guard (S32) and the
    // ConfigChange settings guard and the UserPromptSubmit Desk context hook (S36). The PostCompact and
    // SessionStart serve-ledger clear, the PostToolUse search reminder and the SessionStart seat roster
    // (S82, ADR-0064). A verb this binary lacks fails safe (S82, D3).
    ported: true,
    row: 'S20',
  },
  hub: {
    summary: 'Project Hubs, local and shared, and the bounded Hub edit.',
    usage:
      'library hub new <slug> --title <t> [--purpose <p>] [--next-action <a>] [--dev] [--preflight] [--json]; ' +
      'library hub edit <slug> --mode <add-section|append-section|remove-section|remove-page|replace-section|replace-body|check-item|close-item|replace-item|remove-item|replace-cell|insert-item|new-page> [--title <t>] ' +
      '[--section <s>] [--subsection <t>] [--match-text <t>] [--occurrence <n>] [--supersedes <t>] [--after <t>] [--before <heading>] [--column <header>] [--content <c> | --content-path <f>] [--page <p>] [--preflight-receipt <file>] [--uncheck] [--preflight [--show-sections] | [--user-confirmed] --plan-id <id>]; ' +
      'library hub history <slug> <page> [--json]; ' +
      'library hub status <slug> [--json]; ' +
      'library hub notes <slug> [--prefix <text>] [--match <text>] [--json]; ' +
      'library hub archive <slug> --preflight; ' +
      'library hub copy-pages <slug> --source <path> --title <t> --purpose <p> [--next-action <a>]... [--include-page <p>]... ' +
      '[--at-project-root | --destination-directory <d>] --preflight; ' +
      'library hub rename <old-slug> <new-slug> --title <t> [--preflight | --user-confirmed --plan-id <id>] [--lock-timeout <s>]; ' +
      'library hub tidy <slug> [--page <p>] [--section <s>]... [--item <text>]... [--note-path <f>] [--preflight | --user-confirmed --plan-id <id>] [--lock-timeout <s>]',
    actions: ['archive', 'copy-pages', 'edit', 'new', 'rename', 'tidy', 'history', 'status', 'notes'],
    // ONE LINE PER MODE (S85 rows 1 and 3): the usage names eight modes and said nothing of what each takes, so a
    // seat put the section's own `## ` heading into its content and was told the page held the section twice.
    details: {
      new: ['Basic Memory attached route: retired on 1.0 servers.'],
      'copy-pages': ['Basic Memory attached route: retired on 1.0 servers.'],
      archive: ['Basic Memory attached route: retired on 1.0 servers.'],
      status: [
        "A Hub's live state, read now from the program's own records: what Now and Next name (train items, Kickoffs,",
        "letters) with each one's state, the Run queue, the Library train, letters, needs-you and page sizes. Read only;",
        "it reads only what this seat's Desk allows, and --json names each line's source.",
      ],
      notes: [
        "Lists a Hub's notes/ pages, newest first: each name, its size in bytes and when it last changed. Read only; the Hub",
        "must be open on this seat's Desk. --prefix keeps names starting with the text (after notes/), --match names containing",
        "it, both ignoring case.",
      ],
      history: [
        "Lists this page's publication journals oldest first: time, operation, mode, state and written hash.",
        "A read-only action; the Hub must exist and be open on this seat's Desk. Plain text by default, --json for records.",
      ],
      edit: [
        'Every column-zero list entry in ## Now starts with - [ ] or - [x].',
        'On Windows, hub edit refuses a final one-line --content value unless you pass --preflight or --plan-id. For one line, put another accepted flag such as --json after it. For more lines, use --content-path <file>.',
        'Modes:',
        "  add-section      --section <s> [--before <heading>] --content-path <f>: a new level-two section at the end or before the named section.",
        '  append-section   --section <s> --content-path <f>: lines added at the end of an existing section.',
        '                   With --subsection <t>, at the end of that ### subsection of the section instead.',
        '  remove-page      --page notes/<p>: removes a local Hub note. Gated and undoable.',
        '  remove-section   --section <s>: removes a section other than Purpose, Now or Next. Gated.',
        "  replace-section  --section <s> --content-path <f>: the section's body replaced. Gated.",
        '  replace-body     --content-path <f>: the whole page replaced. Gated.',
        '                   With --section Next, --supersedes "Run <old id>:" ticks the old pointer and adds the new one.',
        '  check-item       --match-text <t> [--occurrence <n>] [--section <s>] [--uncheck]: ticks or unticks one checkbox item.',
        '  close-item       --match-text <t> [--section Now|Next]: moves one top-level item of the root, ticked, to the newest',
        "                   tidy-history page and leaves a Closed items pointer there; ungated, local Hubs only.",
        '  insert-item      --after <t> [--section <s>] --content-path <f>: adds a list item after one unique match; additive, with an optional preflight plan id.',
        '  remove-item      --match-text <t> [--occurrence <n>] [--section <s>]: removes one list item or table data row. Gated.',
        '  replace-cell     --match-text <t> --column <header> --content <line> [--section <s>]: changes one table cell. Gated if it drops existing text.',
        '                   Give literal cell text. The command escapes any pipe characters you supply.',
        '  replace-item     --match-text <t> [--occurrence <n>] [--section <s>] --content-path <f>: one item replaced. Gated if it drops existing text.',
        "  new-page         --page <p> --content-path <f>: a new page in a local Library's Hub; never overwrites.",
        '                   Its --preflight issues a plan_id: the apply takes it with --plan-id <id>, or runs without one.',
        '',
        'Every mode but new-page acts on --page <p> when given (a notes/ page included), _project otherwise.',
        "For the section modes, --content and --content-path are the section's body only: leave out the '## <section>' line, and use ### for a heading inside it (a '## ' line is refused).",
        'For check-item, replace-item or remove-item, --occurrence <n> selects the nth match in page order, starting at 1.',
        'Repeat --match-text for check-item and replace-item to edit several distinct matches in one plan without --occurrence.',
        'A single-target replace-item refuses a replacement identical to a sibling in the same section.',
        'replace-item on a paragraph line replaces that line only; on a list item it replaces the item with its nested sub-items.',
        "replace-item keeps the replaced item's own marker (its bullet and any checkbox) when the content starts without one.",
        "Gated means --preflight first, then --user-confirmed --plan-id <id> after reading the preflight; deskpost undo <journal-id> restores it.",
        '--preflight gives a section text over 8 KiB as its line count, size and sha256; add --show-sections to see it in full.',
        'remove-item, remove-section, replace-section and replace-body need --user-confirmed and the exact plan id. replace-item and replace-cell need both when they drop an existing line.',
        'add-section, append-section, check-item and close-item given a --plan-id apply only when it is the one their --preflight gives now.',
        'Basic Memory attached route: retired on 1.0 servers.',
        CONTENT_PATH_RULE,
      ],
      // ONE VERB FOR DECIDED HUB ITEMS (kickoffs/s125 row 3; ADR-0082): it moves, never ticks, rewrites or deletes.
      tidy: [
        'Moves decided items off a Hub page to a new history page, notes/<date>-<word>-history-tidy-<n>, word for word.',
        '  (default)        every ticked top-level item of every section but Purpose and Decisions, each whole with its nested lines.',
        '  --section <s>    also a whole named section, heading and all; repeatable. Refused for Purpose, Now, Next,',
        '                   Decisions, and any section still holding an unticked item.',
        '  --item <text>    also a top-level item or line that uniquely matches shown text, ticked or unticked. Repeatable.',
        '                   Refused in Purpose, Decisions or a section named by --section. For a pending Run pointer',
        '                   in Next, use hub edit --mode append-section --supersedes "Run <id>:".',
        '  --page <p>       the page to tidy (default _project).',
        "  --note-path <f>  a file whose text goes under '## Still open from them' on the history page.",
        'Each shortened section keeps one pointer paragraph to the newest history page; each history page links the one before.',
        "--preflight shows what moves, the history page, sizes after, lines that still name what moved, and the kernel's",
        "proof; apply with --user-confirmed --plan-id <id> after reading the preflight. A local Library's collection only.",
      ],
    },
    positional: false,
    arguments: {
      history: { valued: ['seat'], positionals: 2 },
      status: { valued: ['seat'], positionals: 1 },
      notes: { valued: ['seat', 'prefix', 'match'], positionals: 1 },
      new: { valued: ['title', 'purpose', 'next-action'], boolean: ['dev', 'preflight'], positionals: 1 },
      // EVERY MODE'S NAMES IN ONE TABLE; `--title` given to a mode but new-page is refused in hubedit.ts, and
      // `--user-confirmed` is accepted on every mode.
      edit: {
        valued: ['mode', 'section', 'subsection', 'supersedes', 'after', 'before', 'column', 'occurrence', 'content', 'content-path', 'page', 'title', 'plan-id', 'seat', 'lock-timeout', 'preflight-receipt'],
        repeatable: ['match-text'],
        boolean: ['uncheck', 'preflight', 'user-confirmed', 'show-sections'],
        positionals: 1,
        // S97's own sentence refuses a second word, naming it.
        ownWords: true,
      },
      archive: { boolean: ['preflight', 'user-confirmed'], positionals: 1 },
      'copy-pages': {
        valued: ['source', 'title', 'purpose', 'destination-directory', 'plan-id', 'journal-path'],
        repeatable: ['next-action', 'include-page'],
        boolean: ['at-project-root', 'preflight', 'user-confirmed', 'replace-existing'],
        internal: ['journal-path'],
        positionals: 1,
      },
      rename: { valued: ['title', 'plan-id', 'lock-timeout'], boolean: ['preflight', 'user-confirmed'], positionals: 2 },
      tidy: {
        valued: ['page', 'note-path', 'plan-id', 'seat', 'lock-timeout'],
        repeatable: ['section', 'item'],
        boolean: ['preflight', 'user-confirmed'],
        positionals: 1,
        // hubtidy.ts refuses a second word in its own sentence, as hub edit does.
        ownWords: true,
      },
    },
    // `new` against both backends (S30 local, S33 Basic Memory); `edit` against both (S34); `archive`
    // (S34) and `copy-pages` (S35) against Basic Memory, their preflights, with the confirmed halves
    // refusing by name.
    ported: true,
    row: 'S16',
  },
  init: {
    summary: 'Make a folder a Library workspace, and tell this machine about it.',
    usage: 'library init [<folder>] [--workspace <folder>] [--mcp-url <url>] [--collection-id <id>] [--registry-root <folder>] [--writable] [--json]',
    actions: [],
    positional: true,
    // INIT REFUSES AN UNKNOWN FLAG AND A SECOND FOLDER ITSELF, in its own sentences (S61), from this table; `--force`
    // is read only to be refused by name.
    arguments: {
      '': {
        valued: ['registry-root', 'collection-id', 'mcp-url'],
        boolean: ['writable', 'force'],
        internal: ['registry-root', 'collection-id', 'mcp-url', 'force'],
        positionals: 1,
        ownRefusals: true,
      },
    },
    ported: true,
    row: 'S13',
  },
  audit: {
    summary: 'Check revisions, record audits, list targets due for audit, or forget a missing repository.',
    usage:
      'library audit revision <target> [--json]; library audit record <target> --revision <r> --findings <n> [--report <page>] [--json]; ' +
      'library audit due [--days <n>] [--json]; library audit forget <target> [--json]; ' +
      'library audit balance <base> <tip> [--repo <path>] [--json]; library audit balance --since <date> [--tip <ref>] [--repo <path>] [--json]',
    details: {
      balance: ['Reads a repository code balance setting and counts product, tests, tools and docs in a Git range; no Library needed.'],
      revision: [
        'A target is shelf/<slug>, collection/<slug>, shared/<slug>, projects/<slug> or repo:<absolute path>.',
        'A local Book revision comes from its manifest when its pages match. A shared Book revision comes from the last shared collection rebuild.',
        'A Project Hub revision comes from its files, and a clean repository revision comes from its current commit.',
        'Take the revision before you start reading.',
      ],
      record: ['Records who audited, when, the revision read, the number of findings and the report page.'],
      forget: ['Removes a repository whose folder is gone from the list of audit targets and preserves its audit history.'],
      due: [
        'Due: never audited and open on a Desk; or the last audit read a revision that had already moved on; or changed since',
        'the last audit and that audit is older than --days (default 30). A target whose revision is unknown is due: unknown.',
      ],
    },
    actions: ['due', 'forget', 'record', 'revision', 'balance'],
    positional: false,
    arguments: {
      revision: { positionals: 1 },
      record: { valued: ['revision', 'findings', 'report'], positionals: 1 },
      due: { valued: ['days'], positionals: 0 },
      forget: { positionals: 1 },
      balance: { valued: ['repo', 'since', 'tip'], positionals: 2 },
    },
    ported: true,
    row: 'S112',
  },
  kickoff: {
    summary: "Check a Kickoff file or which queued Kickoff opens first, send a Kickoff on this seat's Hub to a seat in another Library, byte for byte, receive one onto this seat's Hub, or show every builder's run state.",
    // kickoffs/s159 rows 2 and 3 (PLAN-cross-office-build-loop.md steps 2.1 and 2.2); `check`, kickoffs/s174 row 2.
    usage: 'library kickoff check <file> [--json] [--posted]; library kickoff check --open <id> [--json]; library kickoff next; library kickoff send kickoffs/<id> --library <id-or-card> --for <seat> [--supersedes <old id>] [--preflight-receipt <file>] [--json]; library kickoff receive notes/<letter page> [--json]; library kickoff status [--seat <name>] [--json]',
    details: {
      check: [
        "--posted checks a page already posted to a Hub: single-brace time placeholders are literal; without it, draft files need doubled braces.",
        "Judges a Kickoff file by docs/kickoff-template.md's rules, as hub edit does when it posts a kickoffs/ page, with the TRAIN id read from this Library's internal/train/register.json; it writes nothing. Exits 0 when complete, 1 naming each problem, 2 when the file cannot be read or a wrong word or flag is given.",
        "--open <id> takes no file: it reads this seat's own Hub and exits 0 only when Run <id> is the first pending Run pointer in ## Next, the one a builder's OPEN starts; otherwise 1, naming the first. A dev Hub queues up to three, run in page order.",
      ],
      next: ["Each Kickoff ends at its handback. Eric starts the next with Run <id>. The command always answers stop."],
      send: [
        "Sends the page kickoffs/<id> of this seat's own Hub as a letter titled 'Kickoff: <id>' to one seat of another Library, in an",
        'envelope that carries its SHA-256 and byte count; nothing in it is filled or trimmed. A page over the proven size is refused.',
        'Run again after an interruption, it resumes the same letter and never writes a second one.',
        '--supersedes <old id> names the earlier Kickoff this one replaces: the receiving seat\'s kickoff receive ticks its Run <old id>:',
        'pointer in the same write that adds the new one, and refuses when its ## Next holds no such pointer.',
      ],
      receive: [
        "Writes the Kickoff a letter carries as kickoffs/<id> on this seat's own Hub, adds its one Run pointer to ## Next, then closes",
        'the letter. A payload whose hash or size differs from its envelope is refused with nothing written. Run again after an',
        'interruption, it finishes what is left and never makes a second page or pointer.',
        'A Kickoff sent with --supersedes ticks the earlier one\'s Run pointer once, in the write that adds its own.',
      ],
      status: [
        "Shows every builder's run state as a seat's Desk sees it, from each dev Hub's ## Next pointers and notes/ attempt pages,",
        'as the dashboard report reads them: posted, running with its minutes, handed back or reviewed, or a problem such as a',
        "Hub closed on this Desk. --seat names the seat whose Desk is read; without it, this session's seat. It writes nothing.",
      ],
    },
    actions: ['check', 'next', 'receive', 'send', 'status'],
    usageExitCode: { check: 2 },
    positional: false,
    arguments: {
      check: { boolean: ['posted'], valued: ['open'], positionals: 1 },
      next: { boolean: ['compacted'], valued: ['context'], positionals: 0 },
      send: { valued: ['library', 'for', 'supersedes', 'preflight-receipt'], positionals: 1 },
      receive: { positionals: 1 },
      status: { valued: ['seat'], positionals: 0 },
    },
    ported: true,
    row: 'S159',
  },
  letters: {
    summary: "List this seat's open letters, or close one in one step and with no new note once it has been dealt with.",
    // kickoffs/s108 ruling 2 (the messaging plan r4, D3; ADR-0071): `--seat` is read only to be refused by name.
    // kickoffs/s159 row 4: the last line says how to send a letter or answer one, which this verb does not do.
    usage:
      'library letters list [--sent | --closed [--since <time>]] [--json]; library letters close notes/<page> [--note "<one line>"]; ' +
      'library capture letters [--title <t>] (--body <b> | --content-path <f>) [--why for-seat] ' +
      '(--for <seat> [--routes notes/<page>] | --for-department <department> | --answers notes/<page>) [--library <id-or-card>] ' +
      '[--supersedes notes/<page>] [--tags <tags>] [--source-paths <paths>] [--source-project <project>] [--go <words>] [--preflight]',
    details: {
      '*': ["--title defaults to the body's H1 and is required when the body has none. The heading must start the body.", 'capture letters --answers closes the letter it answers. An answer to a closed letter is a linked follow-up that leaves it closed.', 'For the letter doorbell and its Ring, use the library-help skill.'],
      list: [
        'Use --sent to list pending letters this seat sent, with recipients, any remote Library identifier and the known delivery state (unsent, held, sent, refused or unknown).',
        'Use --closed to list closed letters newest first, optionally since a date or timestamp.',
        "Lists this seat's open letters in the letters Book (open on its Desk), oldest first: page, sender, capture time",
        'and title. Reopened letters are listed after them: answer with a new letter --for the asker, or close it with triage. It writes nothing.',
        "A checked reader's go is marked in the list; JSON includes go and its typed time. It removes a wait for this seat's work, never a gate.",
        'capture letters --answers closes the letter it answers. An answer to a closed letter is a linked follow-up that leaves it closed.',
      ],
      close: [
        'Closes a letter addressed to this seat or its own sent copy in the letters Book (open on its Desk): review: done, the reviewed: stamp, and',
        '--note as closed_note, one line saying what became of it. It needs no reader\'s yes and writes no note.',
        'Closing a sent copy only updates this Library. An unchanged letter this seat already closed, directly or by answering, succeeds without writing. Reopened letters carrying answered_by or routed_to refuse.',
        'capture letters --answers closes the letter it answers. An answer to a closed letter is a linked follow-up that leaves it closed.',
      ],
    },
    actions: ['close', 'list'],
    positional: false,
    arguments: {
      close: { valued: ['note', 'seat'], internal: ['seat'], positionals: 1 },
      list: { valued: ['since'], boolean: ['sent', 'closed'], positionals: 0 },
    },
    ported: true,
    row: 'S108',
  },
  reports: {
    summary: 'List or send pending Reports; amend or withdraw those this seat filed; name the seat that triages Reports.',
    // kickoffs/s130 row 2 (the amend-and-withdraw plan r3; ADR-0083): `--seat` is read only to be refused by name.
    // kickoffs/s143 row 3 (reports-across-Libraries step 2): `triager`, gated by a preflight and its plan_id.
    // kickoffs/s149 row 2: `list`, this seat's own pending Reports, as `letters list` lists its letters.
    usage:
      'library reports send-pending (--preflight | --user-confirmed --plan-id <id>) [--json]; ' +
      'library reports list [--json]; ' +
      'library reports amend notes/<page> --content-path <file>; library reports withdraw notes/<page> --note "<reason>"; ' +
      'library reports triager (<seat> | --clear | --follow <library-id-or-card>) (--preflight | --user-confirmed --plan-id <id>)',
    details: {
      'send-pending': ["Previews this Library's pending local Reports with no delivery id, then sends that bound list once.",
        'A seatless Report keeps no author; the sending seat is its return address. The reports Book must be open.'],
      list: [
        "Lists this seat's pending Reports in the reports Book (open on its Desk), oldest first: page, capture time and",
        'title. They are exactly the Reports reports amend and reports withdraw would take. It writes nothing.',
      ],
      amend: [
        'Adds one "## Update <time>" section to a pending Report this seat filed, in the reports Book (open on its Desk),',
        "from the file, and sets updated: and update_count:. The Report's text and earlier updates stay as they were.",
        "The file holds at most 16 KB, with no # or ## heading outside a fenced block. It needs no reader's yes.",
      ],
      withdraw: [
        'Closes a pending Report this seat filed as withdrawn: review: done, the reviewed: stamp, and --note as',
        "closed_note, one line saying why. The reader map marks it (withdrawn). It needs no reader's yes.",
      ],
      triager: [
        "Names a seat here in this Library's Postbox entry as the one that triages Reports, or --clear removes it;",
        '--follow sends Reports to the Library that names one. It writes to the server, so it takes the reader\'s yes.',
      ],
    },
    actions: ['amend', 'list', 'send-pending', 'triager', 'withdraw'],
    positional: false,
    arguments: {
      'send-pending': {valued:['plan-id'], boolean:['preflight','user-confirmed'], positionals:0},
      amend: { valued: ['content-path', 'seat'], internal: ['seat'], positionals: 1 },
      list: { positionals: 0 },
      triager: { valued: ['follow', 'plan-id'], boolean: ['clear', 'preflight', 'user-confirmed'], positionals: 1 },
      withdraw: { valued: ['note', 'seat'], internal: ['seat'], positionals: 1 },
    },
    ported: true,
    row: 's130',
  },
  library: {
    summary: "The Libraries registered on this machine, which one bare `deskpost` opens from anywhere, and a Library's card. Move previews exit 0 when ready and 3 when not ready; refusals exit 1; pre-write cancellation exits 130.",
    usage: 'library library [list] [--json]; library library default <folder> [--json]; library library card [--set <name> (--preflight | --user-confirmed --plan-id <id>)] [--workspace <path>] [--json]; library library forget <folder-or-id> (--preflight | --user-confirmed --plan-id <id>) [--json]; library library move <destination> [--plain] [--details]; library library move <destination> --preflight [--workspace <path>] [--plain] [--details] [--json]; library library move <destination> --user-confirmed --plan-id <id> [--workspace <path>] [--json]; library library move --resume <run-id> --user-confirmed [--json]; library library move --rollback <run-id> (--preflight | --user-confirmed --plan-id <id>) [--json]; library library move --clean-up [--plain] [--details] [--preflight | --user-confirmed --plan-id <id>] [--json]',
    actions: ['card', 'default', 'forget', 'list', 'move'],
    positional: false,
    arguments: {
      '': { valued: ['registry-root'], internal: ['registry-root'], positionals: 0 },
      list: { valued: ['registry-root'], internal: ['registry-root'], positionals: 0 },
      default: { valued: ['registry-root'], internal: ['registry-root'], positionals: 1 },
      // FORGET ONE ROW (kickoffs/s146 row 1): the registry's row goes on its plan id's yes; the folder is never touched.
      forget: { valued: ['registry-root', 'plan-id'], boolean: ['preflight', 'user-confirmed'], internal: ['registry-root'], positionals: 1 },
      move: { valued: ['registry-root', 'workspace', 'plan-id', 'resume', 'rollback'], boolean: ['preflight', 'user-confirmed', 'plain', 'details', 'clean-up'], internal: ['registry-root'], positionals: 1 },
      // THE LIBRARY CARD (kickoffs/s121 row 8; PLAN-many-libraries.md Stage 1 item 1). The verb is machine-wide, so the
      // card action names its own --workspace: argumentTable adds one only to a verb that runs against a workspace.
      card: { valued: ['registry-root', 'set', 'plan-id', 'workspace'], boolean: ['preflight', 'user-confirmed'], internal: ['registry-root'], positionals: 0 },
    },
    workspace: false,
    // PLAN-install-onboarding.md step 5a (S55, ADR-0059): the default Library is one registry entry's `default: true`.
    ported: true,
    row: 'S55',
  },
  // A LIBRARY'S PLACE IN THE POSTBOX (kickoffs/s121 row 9; PLAN-many-libraries.md Stage 1 item 2; ADR-0080).
  postbox: {
    summary: "This Library's place in the Postbox, the Basic Memory project Libraries pass letters through: set it up, read what was cached, resolve an address, send what waits and file what came.",
    usage:
      'library postbox setup [--url <mcp-url>] [--project <name>] (--preflight | --user-confirmed --plan-id <id>); library postbox status; ' +
      'library postbox resolve <library-id-or-card>; library postbox send [--only <delivery-id>]; library postbox check [--send-first]; ' +
      'library postbox conflict <delivery-id> --keep-filed|--file-as-new|--reopen [--preflight | --user-confirmed --plan-id <id>] [--resume <op_id>]',
    // SEND AND CHECK (kickoffs/s123 rows 2 and 3): every letter waiting in the outbox sent exactly once by its path, and
    // every letter in this Library's inbox filed exactly once by its delivery id, then moved to delivered/.
    details: {
      send: ['Sends each letter waiting in the outbox. A letter already at its path, or already delivered, with the same digest counts as sent; a different note there is a refusal, and nothing is overwritten.'],
      check: ["Files each letter in this Library's inbox into the letters Book, once by its delivery id, then moves it to delivered/. Nothing is deleted.",
        "Reports outbox_unsent and its held subset outbox_held, with outbox_unsent_delivery_ids and outbox_held_delivery_ids, even offline. Use --send-first to try sending before checking."],
      status: ['Prints the cache from the last setup or check, with reports_triager (the Library Reports go to) and reports_triager_conflict.'],
    },
    actions: ['check', 'conflict', 'resolve', 'send', 'setup', 'status'],
    positional: false,
    arguments: {
      setup: { valued: ['url', 'project', 'plan-id'], boolean: ['preflight', 'user-confirmed'], positionals: 0 },
      conflict: { valued: ['plan-id', 'resume'], boolean: ['keep-filed', 'file-as-new', 'reopen', 'preflight', 'user-confirmed'], positionals: 1 },
      status: { positionals: 0 },
      resolve: { positionals: 1 },
      send: { valued: ['only'], positionals: 0 },
      check: { boolean: ['send-first'], positionals: 0 },
    },
    ported: true,
    row: 'S121',
  },
  browse: {
    summary: 'What the Library holds: Shelf Books, collection Books and Projects, by title, slug, summary and topics. Seatless, offline, metadata only; the menu shows it on l.',
    usage: 'library browse [--archived] [--json] [--workspace <path>]',
    actions: [],
    positional: false,
    arguments: { '': { boolean: ['archived'], positionals: 0, ownWords: true } },
    // PLAN-correct-and-find.md D5 (S102 row 4).
    ported: true,
    row: 'S102',
  },
  menu: {
    summary: 'The main menu: arrows move, Enter chooses, Esc goes back, and typing searches seats and actions. --plain uses numbered choices; --script keeps old answers such as n7.',
    usage: 'library menu [--workspace <path>] [--width <n>] [--plain] [--assistant claude|codex] [--script <answers-file>]',
    actions: [],
    positional: false,
    arguments: {
      '': {
        valued: ['width', 'assistant', 'script', 'registry-root', 'transcript-root', 'cwd'],
        boolean: ['plain'],
        internal: ['registry-root', 'transcript-root', 'cwd'],
        positionals: 0,
      },
    },
    // PLAN-install-onboarding.md step 5a (S55, ADR-0059): tools/SeatPicker.ps1 ported, launching through `seat start`.
    ported: true,
    row: 'S55',
  },
  mcp: {
    summary: 'The validated reader: one tool call the way a harness makes it, or the stdio MCP server a harness launches.',
    usage:
      'library mcp call <tool> [--slug <s>] [--page <p>] [--place shelf|collection|shared] [--section <heading>] [--query <q>] [--location <l>]; ' +
      'library mcp serve [--workspace <path>] [--state-directory <d>] [--seat <s>]',
    actions: ['call', 'serve'],
    positional: false,
    arguments: {
      // One option per tool argument, `max_results` spelled `--max-results`; `--location` also answers for `--place`.
      call: {
        valued: ['slug', 'page', 'place', 'location', 'shelf', 'section', 'query', 'max-results', 'seat', 'id'],
        internal: ['id'],
        positionals: 1,
      },
      serve: { valued: ['state-directory', 'seat'], positionals: 0 },
    },
    ported: true,
    row: 'S13',
  },
  migrate: {
    summary: 'The data-model migration, which refuses activation until every legacy state is accounted for.',
    usage:
      'library migrate [--assign <item>=<seat>[,...]] [--set-aside <item>[,...]] (--preflight | --plan-id <id>) | --resume | --rollback [--seat <s>] [--json]',
    actions: [],
    positional: false,
    arguments: {
      '': { valued: ['assign', 'set-aside', 'plan-id', 'seat', 'fault-after'], internal: ['fault-after'], boolean: ['preflight', 'resume', 'rollback'], positionals: 0 },
    },
    // ADR-0029's migration (S18). It exists only here: the PowerShell implementation never carries the
    // seat-owned Notebook, so its row is independent and tools/Test-NotebookMigration.ps1 judges it.
    ported: true,
    row: 'S18',
  },
  notebook: {
    summary: "The Notebook: this seat's derived index. Topic ownership is retired by ADR-0029 and refuses by name.",
    usage: 'library notebook <render [--seat <s>] | own> [--workspace <path>] [--json]',
    actions: ['own', 'render'],
    positional: false,
    arguments: {
      render: { valued: ['seat'], positionals: 0 },
      // RETIRED: it refuses by name before any table is read (kickoffs/s106 ruling 3).
      own: { positionals: 0, retired: true },
    },
    ported: true,
    row: 'S17',
  },
  process: {
    summary: 'What the kernel reads about a process: its start time, its parents, its exit and the process list. Internal: the self-test drives these through it.',
    usage: 'library process <start|ancestry|wait> <pid> [--start-utc <s>] [--poll-ms <n>]; library process list [--name <image>]',
    actions: ['ancestry', 'list', 'start', 'wait'],
    positional: false,
    arguments: {
      start: { positionals: 1 },
      ancestry: { positionals: 1 },
      wait: { valued: ['start-utc', 'poll-ms'], positionals: 1 },
      list: { valued: ['name'], positionals: 0 },
    },
    workspace: false,
    // PLAN-no-powershell-runtime.md D7 (S83): the calls a seat and a lifecycle switch make, on `bun:ffi` in a compiled
    // kernel. Not in the menu; self-test section 115 judges a compiled kernel through it with no PowerShell on PATH.
    ported: true,
    row: 'S83',
  },
  publish: {
    summary: "Publish, batch-publish or refresh a Shelf Book into the Library's collection: collection/ on a local Library, Basic Memory on one attached to it.",
    usage:
      'library publish <shelf-slug> --title <t> --summary <s> [--book-slug <s>] [--collection <c>] [--book-version <v>] [--replace-existing] [--accept-drift] ' +
      '(--preflight | --user-confirmed --plan-id <plan_id>); library publish batch --plan <path> (--preflight | --user-confirmed --plan-id <plan_id>); ' +
      'library publish refresh <slug> --title <t> --summary <s> [--collection <c>] [--accept-drift] (--preflight | --user-confirmed --plan-id <refresh_plan_id>)',
    // THE PROSE THAT ENDED THE USAGE (S106 row 3): a usage clause is grammar the docs check reads, so sentences live here.
    details: {
      '*': [
        'Each runs --preflight first, then --user-confirmed --plan-id <id> with the id the preflight issued.',
        "A recalled Book's --title and --summary default to its Shelf entry. On a local Library a refresh is approved by its",
        'refresh_plan_id, never its candidate_plan_id.',
        "--accept-drift returns a recalled Book whose collection copy changed after its recall: each drifted page is kept",
        'under internal/shelf-recalls first, and the approval binds each one.',
        'Basic Memory attached route: retired on 1.0 servers.',
      ],
    },
    actions: ['batch', 'refresh'],
    positional: true,
    arguments: {
      '': {
        valued: [
          'title', 'summary', 'book-slug', 'collection', 'topics', 'book-version', 'reason', 'lock-timeout', 'plan-id',
          'publication-journal-path', 'workflow-journal-path',
        ],
        boolean: ['replace-existing', 'accept-drift', 'preflight', 'user-confirmed'],
        internal: ['publication-journal-path', 'workflow-journal-path'],
        positionals: 1,
      },
      batch: { valued: ['plan', 'plan-id'], boolean: ['preflight', 'user-confirmed'], positionals: 0 },
      refresh: {
        valued: ['title', 'summary', 'book-slug', 'collection', 'lock-timeout', 'plan-id', 'journal-path'],
        boolean: ['accept-drift', 'preflight', 'user-confirmed'],
        internal: ['journal-path'],
        positionals: 1,
      },
    },
    // The fence (S34), then the three preflights (S35, src/publish.ts): Publish-ShelfBookToShared,
    // Publish-ShelfBookBatchToShared and Publish-BookCopy -ReplaceExisting. The confirmed publish and refresh
    // since S39, and the batch's since S40.
    ported: true,
    row: 'S16',
  },
  raw: {
    summary: 'Scoped search over one source batch, and which Project owns each batch.',
    usage: 'library raw search <batch> <query> [--max-results <n>]; library raw owners [--offline]',
    actions: ['owners', 'search'],
    positional: false,
    details: {
      owners: ['--offline is the default: owners reads only this Library and never the network, so --offline changes nothing.'],
    },
    arguments: {
      search: { valued: ['max-results'], positionals: 2 },
      // `--offline` IS ACCEPTED AND CHANGES NOTHING (kickoffs/s106 ruling 3): the verb is always offline, and a matrix
      // row passes it.
      owners: { boolean: ['offline'], positionals: 0 },
    },
    ported: true,
    row: 'S15',
  },
  reset: {
    summary: 'The Library Reset: seat-scoped, quarantining, recoverable.',
    usage:
      'library reset [--seat <s>] [--clear-desk] [--preflight | --plan-id <id>] [--json]; ' +
      'library reset restore (--list | --quarantine <name> [--show | --topic <t,...>] [--adopt] [--preflight | --plan-id <id>]) [--json]',
    // kickoffs/s193 spare S1 (`reset-keep-docs`).
    details: {
      '*': [
        "No topic can be protected from a Notebook reset: the plan's topics_protected is a kept field name, always empty.",
        'To keep a topic, take the reset, then bring that topic back with deskpost reset restore --quarantine <name> --topic <t>.',
      ],
    },
    actions: ['restore'],
    positional: false,
    arguments: {
      // `--whole-tree` and `--all-idle-seats` are read only to be refused by name.
      '': { valued: ['seat', 'plan-id'], boolean: ['clear-desk', 'preflight', 'whole-tree', 'all-idle-seats'], internal: ['whole-tree', 'all-idle-seats'], positionals: 0 },
      restore: { valued: ['quarantine', 'topic', 'plan-id', 'seat'], boolean: ['list', 'show', 'adopt', 'preflight'], positionals: 0 },
    },
    ported: true,
    row: 'S17',
  },
  seat: {
    summary: 'Seat creation, the claim by verified process identity, and binding.',
    usage:
      'library seat <cards|context|defaults|describe|dirs|enter|rename|sessions|settings|start|status|retire> [<name>] [arguments]; library seat start <name> [--project <slug>] [--command claude|codex] ' +
      '[--session-id <id> | --resume <id>] [--plan-id <id>] [--no-launch] [--preflight] [-- <agent arguments>]; ' +
      'library seat start <name> --project <slug> [--template performer|orchestrator] [--department <slug>] [--role performer|orchestrator] ' +
      '[--card "<one line>"] [--open-book <shelf-slug-or-root>]... [--no-default-books] [--open-project <slug>]... [--inbound accept|hold|refuse|unset] [--preflight | --plan-id <id>]; ' +
      'library seat start --batch <seat>=<project> --batch <seat>=<project> [--batch <seat>=<project>]... (--preflight | --plan-id <id>); ' +
      'library seat dirs <name> [--list | --add <folder> | --remove <folder>] [--workspace <path>] [--json]; ' +
      'library seat settings <name> [--inbound accept|hold|refuse|unset] [--preflight | --plan-id <id>] [--workspace <path>] [--json]; ' +
      'library seat settings <name> --assistant claude|codex|none; ' +
      'library seat settings <name> --pane on|off|unset; ' +
      'library seat settings <name> --flags claude|codex [--preflight | --plan-id <id>] -- <flags...>; ' +
      'library seat settings <name> (--clear-flags claude|codex | --reset-launch) [--preflight | --plan-id <id>]; ' +
      'library seat describe <name> [--department <slug>] [--role performer|orchestrator] [--card "<one line>"] [--nickname "<n>"] [--clear-department] [--clear-role] [--clear-card] [--clear-nickname] [--from <seat>] [--preflight | --plan-id <id>] [--workspace <path>]; ' +
      'library seat defaults [--json]; ' +
      'library seat defaults add (--role <role> | --department <slug>) --book <root> [--book <root>] [--keep] (--preflight | --user-confirmed --plan-id <id>); ' +
      'library seat defaults remove <rule-id> (--preflight | --user-confirmed --plan-id <id>); ' +
      'library seat defaults grants (--preflight | --user-confirmed --plan-id <id>); ' +
      'library seat cards [--all] [--seat <name>] [--json] [--workspace <path>]; ' +
      'library seat rename <old> <new> [--preflight | --user-confirmed --plan-id <id>] [--workspace <path>] [--json]; ' +
      'library seat rename (--resume <seat> | --rollback <seat>) [--workspace <path>] [--json]; ' +
      'library seat retire <name> (--preflight | --plan-id <id>); ' +
      'library seat release <name> (--preflight | --plan-id <id>) [--workspace <path>]; ' +
      'library seat hold; ' +
      'library seat context [--json]; ' +
      'library seat sessions <name> [--json] [--workspace <path>]; ' +
      'library seat status [<name>] [--seat <name>] [--text] [--workspace <path>]',
    // Every one answers; `start` is the one launcher the main menu uses (S55, ADR-0059), and `hold` is the claim holder
    // `enter` spawns, never run by hand. `dirs` is the seat's own added folders (1.2.5, ADR-0061), and `settings` its
    // inbound policy (1.3.1, ADR-0062), both applied by `start`. `describe` sets a seat's department, role and card under
    // the reader's gate (1.3.8, ADR-0069), and `cards` lists them as the directory, computed and read only.
    actions: ['cards', 'context', 'defaults', 'describe', 'dirs', 'enter', 'hold', 'release', 'rename', 'retire', 'sessions', 'settings', 'start', 'status'],
    positional: false,
    details: {
      context: ['Read token usage for this Claude Code or Codex session.'],
      sessions: ['List the recorded launcher sessions for a seat, newest first, with transcript paths where available.'],
      cards: [
        "--seat <name> shows the view that seat sees (its department and role decide it); without it, this seat's view.",
        '--all lists every seat and department, whatever --seat names.',
      ],
      retire: [
        'Retiring takes <seat> off the list. Its notes and desk are kept in an archive, but the menu cannot bring it back.',
      ],
      release: [
        "Frees a seat stuck as orphaned on a stale record: its agent's start time cannot be read and no process list contains it.",
        "A seat whose agent may still be running is refused. The binding is kept in internal/seat-bindings-released; the seat's Desk is untouched.",
      ],
      hold: ['internal: started by seat enter'],
      '*': ['hold is internal: started by seat enter.'],
      rename: [
        'One seat per run, by its id: its folder, its Notebook root, four files\' seat key and its registry row; the Project and Hub never change.',
        'A stopped rename stands as a barrier at the seat: --resume <seat> finishes it, --rollback <seat> puts it back (either name finds it).',
        'Undo a finished rename by renaming back to the seat\'s previous name.',
      ],
      start: [
        'Create an active Project Hub before creating a seat. Use --project to name that Hub.',
        'To create several seats in one operation, repeat --batch <seat>=<project> with --preflight. Apply the same list with its --plan-id after approval. No sessions are started.',
        'A new seat: --template, --department, --role, --card, --open-book, --open-project and --inbound each need the plan_id its --preflight issued.',
        '--inbound accept lets other seats\' rings reach a new Claude Code seat at once; an existing seat takes it from seat settings.',
      ],
      dirs: ['--list is the default: with neither --add nor --remove, dirs lists the seat\'s folders, and --list changes nothing.'],
      settings: [
        'With no mutation mode, lists inbound, the saved assistant, flags and approvals. --assistant is instant and takes no preflight.',
        'Flag set, clear and reset each require --preflight, then that preview\'s exact --plan-id after approval; mutation modes cannot be combined.',
        'In the main menu s<number> opens these settings; c copies flags from a named live seat with a valid record. Every Codex launch includes --no-daemon.',
      ],
    },
    arguments: {
      context: { positionals: 0 },
      cards: { valued: ['seat'], boolean: ['all'], positionals: 0 },
      defaults: { valued: ['role', 'department', 'plan-id', 'seat'], internal: ['seat'], repeatable: ['book'], boolean: ['keep', 'preflight', 'user-confirmed'], positionals: 2 },
      describe: {
        valued: ['department', 'role', 'card', 'nickname', 'from', 'plan-id'],
        boolean: ['clear-department', 'clear-role', 'clear-card', 'clear-nickname', 'preflight'],
        positionals: 1,
      },
      dirs: { valued: ['add', 'remove'], boolean: ['list'], positionals: 1 },
      sessions: { positionals: 1 },
      // THE SESSION-START HOOK'S ROUTE: the five `seat start` options are read only to be refused by name here.
      enter: {
        valued: ['agent-pid', 'session-id', 'deadline-seconds', 'project', 'plan-id', 'department', 'role', 'card', 'template', 'open-book', 'open-project'],
        boolean: ['create', 'preflight'],
        internal: ['agent-pid', 'deadline-seconds'],
        positionals: 1,
      },
      // The claim holder `seat enter` spawns; never run by hand.
      hold: {
        valued: ['seat', 'attempt-id', 'agent-pid', 'agent-start-utc', 'poll-ms'],
        internal: ['seat', 'attempt-id', 'agent-pid', 'agent-start-utc', 'poll-ms'],
        positionals: 0,
      },
      rename: { valued: ['plan-id', 'resume', 'rollback'], boolean: ['preflight', 'user-confirmed'], positionals: 2 },
      retire: { valued: ['plan-id'], boolean: ['preflight'], positionals: 1 },
      release: { valued: ['plan-id'], boolean: ['preflight'], positionals: 1 },
      settings: { valued: ['inbound', 'assistant', 'flags', 'clear-flags', 'pane', 'computer-use', 'plan-id'], boolean: ['preflight', 'reset-launch'], positionals: 1, passthrough: true },
      // EVERYTHING AFTER A BARE `--` IS THE AGENT'S, never checked. The two legacy names are read only to be refused.
      start: {
        valued: [
          'project', 'command', 'plan-id', 'assistant', 'resume', 'session-id', 'department', 'role', 'card', 'template', 'inbound',
          'deadline-seconds', 'restore-desk-from-archive', 'intent', 'fallback-assistant', 'record-assistant', 'transcript-root',
        ],
        repeatable: ['open-book', 'open-project', 'decline-default-book', 'batch'],
        boolean: ['no-launch', 'preflight', 'no-default-books', 'retire-legacy-desk'],
        internal: ['deadline-seconds', 'restore-desk-from-archive', 'retire-legacy-desk', 'decline-default-book'],
        positionals: 1,
        passthrough: true,
      },
      status: { valued: ['seat'], boolean: ['text'], positionals: 1 },
    },
    ported: true,
    row: 'S14',
  },
  selftest: {
    summary: "This command is not ported yet. Run the automated kernel tests with `node test/run-parallel.ts` from the checkout's `kernel/` directory.",
    usage: 'library selftest <name> [--workspace <path>]',
    // The three the harness rows still name, each judged by a verdict a real session records. The four
    // concurrency and recovery actions were removed (S43): their rows are judged by kernel self-test sections
    // 29-32, which drive the kernel's real verbs, because a kernel judging itself is not a judge.
    actions: ['codex-hooks', 'hooks', 'session-start'],
    positional: false,
    // NOT PORTED: it refuses by name before any table is read.
    arguments: { '': { positionals: 0, retired: true }, 'codex-hooks': { positionals: 0, retired: true }, hooks: { positionals: 0, retired: true }, 'session-start': { positionals: 0, retired: true } },
    ported: false,
    row: 'S18',
  },
  rollback: {
    summary: 'Switch this install back to the version before it, once every session is closed; a shared Book open on a Desk blocks it.',
    usage: 'library rollback [--yes] [--json]',
    actions: [],
    positional: false,
    arguments: { '': { boolean: ['yes'], positionals: 0 } },
    workspace: false,
    // PLAN-install-onboarding.md step 8 (S54, ADR-0058), keeping ADR-0054's shared-Desk preflight. Windows in 1.1.
    ported: true,
    row: 'S54',
  },
  setup: {
    summary: 'Set up Deskpost: the installer\'s one question and screen, its read-only plan and its apply; or a Library made later, shown first and made on one yes.',
    usage:
      'library setup [<folder>] [--repair] [--yes] [--json]; library setup --ask --answers <file> [--library <dir|none>] [--install-root <dir>] [--yes] [--allow-overlap] [--repair] [--no-path-change]; ' +
      'library setup --plan --answers <file> --resources <tree> [--register-as <root>/current] --out <file>; library setup --apply --plan-file <file>; ' +
      'library setup --welcome --workspace <Library> [--assistant claude|codex]',
    actions: [],
    positional: true,
    // EVERY MODE'S NAMES IN ONE TABLE, as the usage is one verb; `--welcome` is answered by the menu's module.
    arguments: {
      '': {
        valued: [
          'answers', 'install-root', 'library', 'resources', 'register-as', 'out', 'plan-file', 'assistant', 'script',
          'cwd', 'checksum-note', 'registry-root', 'release-sha', 'script-sha', 'user-path', 'refresh-served',
        ],
        boolean: ['ask', 'plan', 'apply', 'welcome', 'sessions', 'yes', 'repair', 'allow-overlap', 'no-path-change', 'run-as-file', 'keep-libraries'],
        internal: ['script', 'cwd', 'checksum-note', 'registry-root', 'release-sha', 'script-sha', 'user-path', 'refresh-served', 'sessions', 'run-as-file', 'keep-libraries'],
        positionals: 1,
      },
    },
    // PLAN-install-onboarding.md steps 2-4 (S54, ADR-0057). The installer runs --ask, --plan and --apply; a reader runs the bare verb.
    ported: true,
    row: 'S54',
  },
  shared: {
    summary: "The collection's Catalog: `collection/` on a local Library, Basic Memory on one attached to it. List an entry, archive a Book.",
    usage:
      'library shared <archive|list-entry> <slug> [--title <t>] [--summary <s>] [--kind book|project] [--collection <c>] --preflight; ' +
      'library shared archive <slug> [--kind book] --user-confirmed --plan-id <id>; ' +
      'library shared restore <slug> (--preflight | --user-confirmed --plan-id <id>); ' +
      'library shared list-entry <slug> [--title <t>] [--summary <s>] [--collection <c>] --user-confirmed --plan-id <id>; ' +
      'library shared init (--preflight | --user-confirmed --plan-id <id>) [--seat <s>]; ' +
      'library shared add-page <slug> <page> --content-path <file> (--preflight | [--user-confirmed] --plan-id <id>) [--seat <s>]; ' +
      'library shared refresh <slug> [--from-change <record-id> --base] (--preflight | --user-confirmed --plan-id <id>) [--seat <s>]; ' +
      'library shared replace-page <slug> <page> [--base-sha256 <exported-sha256>] (--content-path <file> [--append-section <heading> | --add-section <heading>] | --from-change <record-id> (--base | --body)) (--preflight | [--user-confirmed] --plan-id <id>) [--seat <s>]; ' +
      'library shared remove-page <slug> <page> [--from-change <record-id>] (--preflight | --user-confirmed --plan-id <id>) [--seat <s>]; ' +
      'library shared catalog-line <slug> (--title <t> --summary <s> [--collection <c>] | --from-change <record-id> --base) (--preflight | [--user-confirmed] --plan-id <id>) [--seat <s>]; ' +
      'library shared sources <slug> (--content-path <file> | --from-change <record-id> (--base | --remove)) (--preflight | [--user-confirmed] --plan-id <id>) [--seat <s>]; ' +
      'library shared new-book <slug> --title <t> --summary <s> [--collection <c>] (--preflight | --user-confirmed --plan-id <id>) [--seat <s>]; ' +
      'library shared promote <slug> (--preflight | --user-confirmed --plan-id <id>) [--seat <s>]; ' +
      'library shared upkeep <slug> (--seats <seat>[,...] | --any-seat) (--preflight | --user-confirmed --plan-id <id>) [--seat <s>]; ' +
      'library shared upkeep <slug> --off (--preflight | --plan-id <id>) [--seat <s>]; ' +
      'library shared reconcile <slug>; ' +
      'library shared changes [<slug>] [--since <date>]; ' +
      'library shared get-page <slug> <page> --out <file> [--seat <s>]',
    details: {
      init: [
        "Creates the missing Book and Project Catalogs in this Library's connected shared collection, after a preview and the reader's yes.",
        'Existing Catalogs are kept as they are; nothing is overwritten.',
      ],
      'add-page': [
        "A local Library with shared writes on (deskpost basic-memory setup --shared-writes on) adds a page to a shared Book over its Basic Memory connection.",
        'The change is recorded first under _deskpost/changes/<slug>/, the page is created only if it is still absent, and the new page is confirmed by listing.',
        'Without --user-confirmed, --plan-id applies only for a seat that maintains the Book under an upkeep grant (deskpost shared upkeep); the preview says confirmation_required: false and names it.',
      ],
      refresh: [
        "Recomputes the connected Book's page count and manifest digest from its live pages.",
        'Preview with --preflight, then apply with --user-confirmed and its exact --plan-id. Use --from-change <record-id> --base to preview restoring a refresh.',
      ],
      'replace-page': [
        "A local Library with shared writes on replaces one page of a shared Book over its Basic Memory connection.",
        'The change is recorded first, and the page is replaced only while it is still the text the preview showed. Supply the page body without frontmatter, or the reader\'s file with its frontmatter unchanged.',
        "--append-section <heading> adds the file's lines to the end of that ## section or to the content under the page title, and --add-section <heading> adds a new ## section at the end of the page: the file holds the section's lines only, and nothing else on the page changes.",
        "--from-change <record-id> --base (or --body) writes that change record's base (or body) back as a new recorded change, and creates the page when it is absent.",
        'Without --user-confirmed, --plan-id applies only for a seat that maintains the Book under an upkeep grant (deskpost shared upkeep); the preview says confirmation_required: false and names it.',
      ],
      'remove-page': [
        'A local Library with shared writes on removes one page of a shared Book, recording its text first so the removal can be restored.',
        'The page is removed only while it is still the text the preview showed. --from-change <record-id> removes a page that change added.',
      ],
      'catalog-line': [
        "A local Library with shared writes on sets the Book's one line in the shared Catalog, books/README.md, where a publication puts it.",
        'Recorded first; on a conflict it re-reads the Catalog and tries once more with a fresh record. --from-change <record-id> --base puts back the line that change replaced, or removes the line it added.',
        'Without --user-confirmed, --plan-id applies only for a seat that maintains the Book under an upkeep grant (deskpost shared upkeep); the preview says confirmation_required: false and names it.',
      ],
      sources: [
        "A local Library with shared writes on sets a shared Book's sources, books/<slug>/_sources.md, checked as a source list before anything is sent.",
        '--from-change <record-id> --base puts back the list that change replaced; --remove removes a list that change created.',
        "Without --user-confirmed, --plan-id applies only for a seat that maintains the Book under an upkeep grant (deskpost shared upkeep); --remove always needs the reader's yes.",
      ],
      'new-book': [
        'A local Library with shared writes on makes a new shared Book: its _book.md, its reader map _index.md, then its Catalog line last, each a recorded change. Always the reader\'s yes.',
        'An interrupted run is finished by running it again; a slug that is archived, or taken by a Book this command did not make, is refused.',
      ],
      promote: [
        "Moves one Book of this Library's own collection to the shared collection: its pages are copied as recorded changes, then the local Book is archived with _moved.md, and this seat's Desk entry is swapped to shared/<slug>.",
        'One preview and one yes cover all of it; an interrupted promote is finished by running it again.',
      ],
      upkeep: [
        "Grants upkeep of a shared Book this Library can name as made by deskpost shared new-book or promote: the seats named (or any seat of this Library) then add, replace and restore its pages, its Catalog line and its sources without the reader's yes for each write. Granting takes the reader's yes.",
        "--seats replaces this Library's keeper list. The grant is this Library's block in _deskpost/upkeep/<slug>.md; other Libraries' blocks are kept. --off removes only this Library's block with --plan-id alone. Removing a page or the sources, and making or promoting a Book, always need the reader's yes.",
      ],
      reconcile: [
        "Reads a shared Book's change records and says which is current, superseded, not current (its text kept) or damaged, and which pages were changed outside Deskpost.",
        'It prints the restore line for every record that is not current, and writes nothing.',
      ],
      changes: [
        'Lists the change records of one shared Book, or of every Book, newest first, each with its restore line.',
        '--since <date> only filters what is shown. It writes nothing.',
      ],
      'get-page': [
        "Writes one page of a shared Book open on this seat's Desk to a new file, exactly as read_open_book_page returns it (frontmatter and body), and prints the reader's sha256 and the replace-page line that takes it back.",
        "It writes nothing to the shared Book, and never overwrites --out. replace-page's preview gives reader_sha256, the same value, so a seat can see it is changing the page it read.",
      ],
      archive: ['On a local Library, --plan-id is the plan_id the preflight issued.', 'Basic Memory attached route: retired on 1.0 servers.'],
      restore: ["Restores an archived Book of this Library's collection, after a preview and the reader's yes; local only.", 'Never overwrites a Book.'],
      'list-entry': ["On a local Library, it sets the Book's one line in collection/books/README.md, and --plan-id is the plan_id the preflight issued.", 'Basic Memory attached route: retired on 1.0 servers.'],
    },
    actions: ['add-page', 'archive', 'catalog-line', 'changes', 'get-page', 'init', 'list-entry', 'new-book', 'promote', 'reconcile', 'refresh', 'remove-page', 'replace-page', 'restore', 'sources', 'upkeep'],
    positional: false,
    arguments: {
      // Both backends' names: a local Library reads `--kind` and `--plan-id`; Basic Memory's preflight reads neither.
      init: { valued: ['plan-id', 'seat', 'claim-token'], internal: ['claim-token'], boolean: ['preflight', 'user-confirmed'], positionals: 0 },
      archive: { valued: ['kind', 'plan-id'], boolean: ['preflight', 'user-confirmed'], positionals: 1 },
      restore: { valued: ['plan-id'], boolean: ['preflight', 'user-confirmed'], positionals: 1 },
      'list-entry': { valued: ['title', 'summary', 'kind', 'collection', 'plan-id'], boolean: ['preflight', 'user-confirmed'], positionals: 1 },
      // The connection route's writers (kickoffs/s191 row 1; PLAN-many-libraries.md Stage 2 item 2), seated as basic-memory open is.
      'add-page': { valued: ['content-path', 'plan-id', 'seat', 'claim-token'], internal: ['claim-token'], boolean: ['preflight', 'user-confirmed'], positionals: 2 },
      refresh: { valued: ['from-change', 'plan-id', 'seat', 'claim-token'], internal: ['claim-token'], boolean: ['base', 'preflight', 'user-confirmed'], positionals: 1 },
      'replace-page': { valued: ['base-sha256', 'content-path', 'append-section', 'add-section', 'from-change', 'plan-id', 'seat', 'claim-token'], internal: ['claim-token'], boolean: ['base', 'body', 'preflight', 'user-confirmed'], positionals: 2 },
      // The rest of 1.6.0's writers and its two readers (kickoffs/s192 row 1; PLAN-many-libraries.md r12 points 3 and 5).
      'remove-page': { valued: ['from-change', 'plan-id', 'seat', 'claim-token'], internal: ['claim-token'], boolean: ['preflight', 'user-confirmed'], positionals: 2 },
      'catalog-line': { valued: ['title', 'summary', 'collection', 'from-change', 'plan-id', 'seat', 'claim-token'], internal: ['claim-token'], boolean: ['base', 'preflight', 'user-confirmed'], positionals: 1 },
      sources: { valued: ['content-path', 'from-change', 'plan-id', 'seat', 'claim-token'], internal: ['claim-token'], boolean: ['base', 'remove', 'preflight', 'user-confirmed'], positionals: 1 },
      // A shared Book made and promoted (kickoffs/s193 rows 2 and 3; PLAN-many-libraries.md items 8 and 9): always gated.
      'new-book': { valued: ['title', 'summary', 'collection', 'plan-id', 'seat', 'claim-token'], internal: ['claim-token'], boolean: ['preflight', 'user-confirmed'], positionals: 1 },
      promote: { valued: ['plan-id', 'seat', 'claim-token'], internal: ['claim-token'], boolean: ['preflight', 'user-confirmed'], positionals: 1 },
      // Upkeep grants (kickoffs/s195 row 1; PLAN-many-libraries.md item 16): the grant gated, --off with --plan-id alone.
      upkeep: { valued: ['seats', 'plan-id', 'seat', 'claim-token'], internal: ['claim-token'], boolean: ['any-seat', 'off', 'preflight', 'user-confirmed'], positionals: 1 },
      reconcile: { positionals: 1 },
      changes: { valued: ['since'], positionals: 1 },
      // A shared page taken out to a file, read-only (kickoffs/s211 row 2).
      'get-page': { valued: ['out', 'seat'], positionals: 2 },
    },
    // Both preflights, against Basic Memory (S34); a confirmed run names the PowerShell helper.
    ported: true,
    row: 'S16',
  },
  shelf: {
    summary:
      "The local Shelf: render, new, describe, rename, remove, archive, restore, stub, carry another workspace's capture notes in, recall a collection Book to the Shelf, tidy a capture Book's closed notes, and rebuild a Book's Discovery manifest from disk.",
    usage:
      // ONE CLAUSE PER ACTION (S71 row 10), each listing its own parser's flags, so `shelf <action> --help` shows it.
      'library shelf <action> [arguments] [--workspace <path>] [--json]; ' +
      'library shelf render; ' +
      'library shelf new <slug> --title <t> --summary <s> [--topics <t>] [--origin <o>] [--capture [--closed-by writer|any] [--letters]] [--preflight]; ' +
      'library shelf describe <slug> --summary <s> (--preflight | --plan-id <id>); ' +
      'library shelf rename <slug> <new-slug> [--new-title <t>] (--preflight | --plan-id <id>); ' +
      'library shelf remove <slug> [--reason <r>] [--seat <s>] (--preflight | --plan-id <id>); ' +
      'library shelf archive <slug> [--reason <r>] (--preflight | --plan-id <id>); ' +
      'library shelf restore <slug> (--preflight | --plan-id <id>); ' +
      'library shelf stub <slug> <page> --canonical <book>/<page> [--reason <r>] [--superseded-on <yyyy-MM-dd>] (--preflight | --plan-id <id>); ' +
      'library shelf duplicates [--embedding-url <u>] [--embedding-model <m>] [--api-key <k>] [--similarity-threshold <n>] [--batch-size <n>]; ' +
      'library shelf carry <old-workspace> --book <capture-book> (--preflight | --user-confirmed --plan-id <id>); ' +
      'library shelf recall <book-slug> [--shelf-slug <s>] (--preflight | --user-confirmed --plan-id <id>) [--lock-timeout <s>]; ' +
      'library shelf tidy <capture-book> [--archive] [--days <n>] [--restore reviewed/<yyyy-mm>/<name>] (--preflight | --user-confirmed --plan-id <id>); ' +
      'library shelf rebuild [<slug>]',
    actions: ['archive', 'carry', 'describe', 'duplicates', 'new', 'rebuild', 'recall', 'remove', 'rename', 'render', 'restore', 'stub', 'tidy'],
    positional: false,
    arguments: {
      '': { positionals: 0 },
      render: { positionals: 0 },
      new: { valued: ['title', 'summary', 'topics', 'origin', 'closed-by'], boolean: ['capture', 'letters', 'preflight'], positionals: 1 },
      describe: { valued: ['summary', 'plan-id'], boolean: ['preflight'], positionals: 1 },
      rename: { valued: ['new-title', 'plan-id'], boolean: ['preflight'], positionals: 2 },
      remove: { valued: ['reason', 'seat', 'plan-id'], boolean: ['preflight'], positionals: 1 },
      archive: { valued: ['reason', 'plan-id'], boolean: ['preflight'], positionals: 1 },
      restore: { valued: ['plan-id'], boolean: ['preflight'], positionals: 1 },
      stub: { valued: ['canonical', 'reason', 'superseded-on', 'plan-id'], boolean: ['preflight'], positionals: 2 },
      duplicates: { valued: ['embedding-url', 'embedding-model', 'api-key', 'similarity-threshold', 'batch-size'], positionals: 0 },
      carry: { valued: ['book', 'plan-id'], boolean: ['preflight', 'user-confirmed'], positionals: 1 },
      recall: { valued: ['shelf-slug', 'lock-timeout', 'plan-id', 'seat'], boolean: ['preflight', 'user-confirmed'], positionals: 1 },
      tidy: { valued: ['days', 'restore', 'plan-id'], boolean: ['archive', 'preflight', 'user-confirmed'], positionals: 1 },
      rebuild: { positionals: 1 },
    },
    details: {
      '*': ["A gated Shelf verb applies with --plan-id alone: its preview's next is the command."],
      render: [
        "render rebuilds shelf/_catalog.md from each Book's shelf/<slug>/_catalog-entry.md. It takes no Book name: it",
        'renders the whole catalog. Run it after any _catalog-entry.md edit. It is safe to rerun: the same entries give the same catalog.',
      ],
    },
    // The five writers landed in S14; `duplicates` in S41 (src/duplicates.ts), judged against the
    // harness's embedding stand-in.
    ported: true,
    row: 'S13',
  },
  triage: {
    summary: 'The triage inventory, plan validation, and the resumable batch.',
    usage: 'library triage <inventory [--pending [--for-seat <seat>] [--book <slug>]]|prepare|validate|batch> [--actions <json> | --actions-path <file>] [--preflight | [--user-confirmed] --plan-id <id>] [arguments]',
    // THE SOURCES, AND HOW A LETTER IS CLOSED (S85 row 5, backlog Row C): `source_slug` was nowhere in the help.
    details: {
      '*': [
        'A review close of a Report received from another Library requires outcome (confirmed, confirmed-by-design, not-reproduced, already-fixed, declined) and outcome_note (text, at most 2 KB). A local Report\'s close takes neither; its verdict goes on the triaging seat\'s Hub record, which triage prepare names. Hold sends nothing; close with an outcome before filing or discarding.',
        'Sources:',
        "  holding    a note in a capture Book: the Holding Shelf, or the Book source_slug names (reports, letters).",
        '  notebook   a Notebook article.',
        '',
        'inventory names each note\'s from_seat and for_seat; --pending lists only the notes still waiting, and no Notebook page.',
        '--for-seat <seat>, with --pending, lists only the notes addressed to that seat, as the Desk counts its letters.',
        '--book <slug>, with --pending, lists only notes in reports, letters or holding; counts remain whole.',
        "prepare lists, from this Library's own records, what a triage needs: the seat that triages Reports, each pending Report with its hold and the train items that name it, the version to check against, and where verdicts are recorded. It writes nothing.",
        'A batch of only review actions, none with other_seat, needs no yes; every other batch requires --user-confirmed.',
        'validate is always a preview: it writes nothing, and --preflight changes nothing there.',
        '--actions-path <file> reads the actions as UTF-8 JSON from a file, in place of --actions: Windows PowerShell strips the',
        'quotes inside an inline JSON value. ' + CONTENT_PATH_RULE.replace('--content-path', '--actions-path'),
        '',
        'A seat closes a letter for itself with deskpost letters close notes/<page> --note "<what became of it>", not with triage.',
        'The reader closes any letter with a review that names its Book:',
        `  --actions '[{"kind":"review","source":"holding","source_slug":"letters","source_page":"notes/<page>"}]'`,
      ],
    },
    actions: ['batch', 'inventory', 'prepare', 'validate'],
    positional: false,
    arguments: {
      inventory: { valued: ['for-seat', 'book'], boolean: ['pending'], positionals: 0 },
      prepare: { valued: [], boolean: [], positionals: 0 },
      // `--preflight` IS ACCEPTED AND CHANGES NOTHING (kickoffs/s106 ruling 3): validation is always a preview, and a
      // matrix row passes it.
      validate: { valued: ['actions', 'actions-path', 'capture-date', 'seat'], boolean: ['preflight'], internal: ['capture-date'], positionals: 0 },
      // `--plan-path` is read only to be refused by name.
      batch: {
        valued: ['actions', 'actions-path', 'capture-date', 'seat', 'plan-id', 'lock-timeout', 'plan-path'],
        boolean: ['preflight', 'user-confirmed'],
        internal: ['capture-date', 'plan-path'],
        positionals: 0,
      },
    },
    // `batch` (S43) runs and resumes a plan for the local kinds and refuses a project or
    // book action by name; the old `resume` action is gone, because a resume IS the same batch run again.
    ported: true,
    row: 'S15',
  },
  uninstall: {
    summary: 'Remove what this install put on the machine, shown first: its entries in your Libraries, its PATH entry and its program files. Your Libraries stay.',
    usage: 'library uninstall [--dry-run] [--yes] [--json]',
    actions: [],
    positional: false,
    arguments: { '': { boolean: ['dry-run', 'yes'], positionals: 0 } },
    workspace: false,
    // PLAN-install-onboarding.md step 8 (S54, ADR-0058): a frozen list, the Libraries edited first, then a finisher. Windows in 1.1.
    ported: true,
    row: 'S54',
  },
  'needs-you': {
    summary: 'What waits on Eric across every seat: Kickoffs ready to start, letters, Hub items for him, stopped saves and Reports.',
    // kickoffs/s161 row 4 (plan vault-agent-contract acceptance criterion 5; the needs-you page contract).
    usage: 'library needs-you [--write] [--json]',
    details: {
      '*': [
        "Lists, from this Library's own files, the contract's five sections: Kickoffs ready to start, letters waiting, items on a",
        "Hub starting 'Eric:', saves that stopped on him, and Reports to triage. It opens nothing, holds no seat and writes nothing.",
        '--write puts the same as the page Librarian/needs-you.md in the connected vault, through the kernel writer, when the',
        "vault connection has the 'needs-you' feature on; a page that would say the same is left as it is (unchanged).",
      ],
    },
    actions: [],
    positional: false,
    arguments: { '': { boolean: ['write'], positionals: 0 } },
    ported: true,
    row: 'S161',
  },
  meanwhile: {
    summary: "Prepare a side-work request from a seat's Desk and the builders' run states.",
    usage: 'library meanwhile prepare [--seat <name>] [--json]',
    details: {
      prepare: [
        "Reads the builders' Kickoffs, attempts and waiting work, and this seat's Desk, Hub and closeout.",
        'Prints the request, or with --json returns the same text with its facts and any read problems. It writes nothing.',
      ],
    },
    actions: ['prepare'],
    positional: false,
    arguments: { prepare: { valued: ['seat'], positionals: 0 } },
    ported: true,
    row: 'w46',
  },
  vault: {
    summary: "This Library's connection to the Obsidian vault it writes its own pages into: make it, remove it, or see it.",
    // kickoffs/s161 row 1 (plan vault-agent-contract step 1a, D19a, K9): off by default, previewed, kept in the marker.
    usage:
      'library vault connect <folder> (--preflight | --user-confirmed --plan-id <id>); library vault disconnect (--preflight | --user-confirmed --plan-id <id>); ' +
      'library vault status [--json]',
    details: {
      connect: [
        'Checks, and names each check: the Library is local; the folder exists; it holds .obsidian/ and Librarian/; no part of its',
        'path is a symbolic link or junction; neither folder holds the other. Then records it in the marker as connections.vault,',
        'keeping every other field. Deskpost writes only inside Librarian/. Nothing in the vault is written by connecting.',
      ],
      disconnect: ["Removes only the marker's record of the connection; no file in the vault is touched."],
    },
    actions: ['connect', 'disconnect', 'status'],
    positional: false,
    arguments: {
      connect: { valued: ['plan-id'], boolean: ['preflight', 'user-confirmed'], positionals: 1 },
      disconnect: { valued: ['plan-id'], boolean: ['preflight', 'user-confirmed'], positionals: 0 },
      status: { positionals: 0 },
    },
    ported: true,
    row: 'S161',
  },
  // kickoffs/s166 row 2: s165's undo module on the command line (PLAN-fewer-yeses.md Approach 2, "the undo contract").
  undo: {
    summary: 'Put back a journaled write from the last day, or list the writes that can be put back.',
    usage: 'library undo <journal-id> [--json]; library undo --list [--json]',
    details: {
      '*': [
        'Restores every file the journal names to its bytes before the write, if each still holds what the write left;',
        'one changed since refuses, naming the file and the later journal. A stopped undo resumes when run again.',
        '--list shows the last day of writes that keep an undo block, each restorable, stale, undone or incomplete.',
        'The undo keeps its own record, internal/undo/<id>.json; deskpost redo <id> puts the write back.',
      ],
    },
    actions: [],
    positional: false,
    arguments: { '': { boolean: ['list'], positionals: 1 } },
    ported: true,
    row: 's166',
  },
  redo: {
    summary: 'Put back a write that deskpost undo reversed, by the undo record it names.',
    usage: 'library redo <undo-id> [--json]',
    details: {
      '*': [
        'Rewrites every file the undo restored to its bytes as the write left them, if each still holds what the undo left;',
        'one changed since refuses, naming the file. A stopped redo resumes when run again; deskpost undo <id> reverses it.',
      ],
    },
    actions: [],
    positional: false,
    arguments: { '': { positionals: 1 } },
    ported: true,
    row: 's166',
  },
  // kickoffs/s166 row 3: the plan's measure (PLAN-fewer-yeses.md Approach 6, Goal criterion 1).
  train: {
    summary: "The planner's ordered train: read the register, generate its page, change an item, or date a car's opening and arrival.",
    usage: 'deskpost train [--json] | train show <id> [--json] | train page [--by lane] | train check [--json] | train set <id> [--lane <slug>] [--group <slug>] [--note <one line> | --note-path <file>] | train add <id> (--title <t> | --title-path <file>) [--note <one line> | --note-path <file>] --place <p> [--lane <slug>] [--group <slug>] [--first | --before <id> | --after <id>] [--first-asked <date>] [--source <page>] [--not-duplicate] | train move <id> --place <p> [--first | --before <id> | --after <id>] (a cross-place anchor orders the whole place) | train close <id> --done|--dropped (--note <one line> | --note-path <file>) | train reopen <id> --note <one line> | train retitle <id> (--title <t> | --title-path <file>) | train car <car:name> ((--opened | --arrived) [--on <YYYY-MM-DD>] | --finish-line <text> [--plan <path>])',
    actions: ['add', 'move', 'close', 'retitle', 'page', 'car', 'set', 'check', 'reopen', 'show'],
    positional: false,
    arguments: {
      '': { positionals: 0 },
      page: { valued: ['by'], positionals: 0 },
      check: { positionals: 0 },
      show: { positionals: 1 },
      set: { valued: ['lane', 'group', 'note', 'note-path'], positionals: 1 },
      add: { valued: ['title', 'title-path', 'note', 'note-path', 'place', 'before', 'after', 'first-asked', 'source', 'lane', 'group'], boolean: ['first', 'not-duplicate'], positionals: 1 },
      move: { valued: ['place', 'before', 'after'], boolean: ['first'], positionals: 1 },
      close: { valued: ['note', 'note-path'], boolean: ['done', 'dropped'], positionals: 1 },
      reopen: { valued: ['note'], positionals: 1 },
      retitle: { valued: ['title', 'title-path'], positionals: 1 },
      car: { valued: ['on', 'finish-line', 'plan'], boolean: ['opened', 'arrived'], positionals: 1 },
    },
    ported: true,
    row: 'c69',
  },
  asks: {
    summary: "How often the reader was asked: typed yeses by kind and refusals, from this Library's Claude Code transcripts.",
    usage: 'library asks [--since <date>] [--until <date>] [--write] [--json]',
    details: {
      '*': [
        "Reads this Library's own Claude Code transcript folder, main threads only, and counts in the window (local dates,",
        'YYYY-MM-DD, both whole days; the last 7 days by default): typed messages, typed yeses by kind, auto-mode refusals,',
        "Deskpost's own refusals and permission prompts answered. A transcript line of a shape it does not know refuses the",
        'count, naming the file and line. --write keeps it as internal/asks/measure-<week>.json, which the Desk shows as one line.',
        'Each ask is tagged with the last Kickoff its session named in assistant text or tool input.',
        'A session that names no Kickoff is counted under none.',
      ],
    },
    actions: [],
    positional: false,
    arguments: { '': { valued: ['since', 'until'], boolean: ['write'], positionals: 0 } },
    ported: true,
    row: 's166',
  },
  verbs: {
    summary: 'This table, as JSON, for the gate check that resolves a matrix row against it.',
    usage: 'library verbs',
    actions: [],
    positional: false,
    arguments: { '': { positionals: 0 } },
    workspace: false,
    ported: true,
    row: 'S13',
  },
};

/**
 * The reader tools `library mcp call` dispatches on. Named here rather than inside the reader so the
 * inventory a check reads and the switch that serves the call cannot disagree.
 */
export const READER_TOOLS = [
  'discover_book_pages',
  'read_book_catalog',
  'read_open_book_page',
  'read_open_project_briefing',
  'read_open_project_page',
  'read_project_catalog',
  'search_open_books',
  'suggest_active_projects',
];

export function verbInventory(): Record<string, unknown> {
  const verbs: Record<string, unknown> = {};
  for (const name of Object.keys(VERBS).sort()) {
    const declaration = VERBS[name]!;
    verbs[name] = {
      summary: declaration.summary,
      usage: declaration.usage,
      actions: declaration.actions,
      positional: declaration.positional,
      ported: declaration.ported,
      row: declaration.row,
    };
  }
  return { schema: 1, verbs, reader_tools: [...READER_TOOLS].sort() };
}

/**
 * The usage text, composed from the table so the help and the dispatch cannot drift apart. It says `deskpost`, the
 * command a reader types (ADR-0055); the table's own usage lines keep `library`, the alias, which is what the
 * acceptance matrix's rows name.
 */
/**
 * ONE VERB'S USAGE, for `deskpost <verb> [<action>] --help` and `deskpost help <verb>` (S67, three Reports: `hub edit
 * --help` failed, `book add-page --help` was read as a slug, and `init --help` once made a Library). An action that
 * names its own clauses shows only those; anything else shows the verb's whole usage.
 */
export function verbUsageText(verb: string, action?: string): string {
  const declaration = VERBS[verb]!;
  const clauses = declaration.usage.split(/;\s+(?=library )/).map((clause) => clause.replace(/^library /, 'deskpost '));
  const picked = action && declaration.actions.includes(action) ? clauses.filter((clause) => clause.startsWith(`deskpost ${verb} ${action}`)) : [];
  const shown = picked.length ? picked : clauses;
  const lines = [`deskpost ${verb} -- ${declaration.summary}`, '', 'Usage:', ...shown.map((clause) => `  ${clause}`)];
  if (declaration.actions.length && !picked.length) lines.push('', `Actions: ${declaration.actions.join(', ')}`);
  // `*` is the verb's own lines, shown when no one action is picked.
  const details = picked.length && action ? declaration.details?.[action] : declaration.details?.['*'];
  if (details?.length) lines.push('', ...details);
  return lines.join('\n') + '\n';
}

export function usageText(): string {
  const lines = [
    'deskpost -- the Library, from the command line. (`library` is the same command, kept as an alias through 1.x.)',
    '',
    'Usage: deskpost [--workspace <path>] <command> [arguments]',
    '',
    'Commands:',
  ];
  for (const name of Object.keys(VERBS).sort()) {
    const declaration = VERBS[name]!;
    const mark = declaration.ported ? '' : `   (not ported yet -- ${declaration.row})`;
    lines.push(`  ${name.padEnd(10)} ${declaration.summary}${mark}`);
    lines.push(`             ${declaration.usage.replace(/(^|; )library /g, '$1deskpost ')}`);
  }
  lines.push('');
  lines.push('Every command but `init` runs against one workspace, chosen in this order:');
  lines.push('  --workspace <path>, then $env:LIBRARY_WORKSPACE, then a walk up from the current directory.');
  return lines.join('\n');
}

/**
 * The selftest refusal names its ledger row and points developers to the automated kernel tests.
 * Live hook observations are recorded separately.
 */
export function notPortedRefusal(verb: string): string {
  const declaration = VERBS[verb]!;
  return (
    `library ${verb} is not ported yet (ledger row ${declaration.row}). ` +
    'Run the automated kernel tests with `node test/run-parallel.ts` ' +
    "from the checkout's `kernel/` directory."
  );
}
