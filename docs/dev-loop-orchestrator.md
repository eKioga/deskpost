# The Dev Loop: the orchestrator's page

The Deskpost Standard governs its contracts, and Eric's signed `orchestrator-handbook/the-loop` governs the manifest loop wherever these repository instructions still describe an earlier procedure.

The orchestrator seat reads this page to write and review a Kickoff, carry out separately authorized integration
and set up a seat. A build seat runs its Kickoff from [the builder's page](dev-session-loop.md),
which also holds what both roles share (the roles, the session shape, messages, the CHARTER and the gates). What
the loop has not proved, its limits and the records behind its rules are on [history and limits](dev-loop-history.md).

## The Kickoff

Each Kickoff names its open train item with `TRAIN:`; the orchestrator runs `kickoff-check` with `--train <register file>` on the real train record before posting it (Decision, 2026-10-27).

The orchestrator dates each car: `deskpost train car car:<name> --opened` when its first unit is posted, and `--arrived` when Eric can use it. One car is open at a time, so the next car opens only after the front car arrives. The Desk and its pane show the front car's days open and the cars arrived in the last 7 days.

The orchestrator writes `kickoffs/sNN` on the build seat's Hub with `hub edit --mode new-page` (Decision, 2026-09-29). Segments are
lowercase. It then appends one pointer to that Hub's `## Next`:

```
- [ ] Run sNN: [[projects/<hub>/kickoffs/sNN]] (r<n>, sha256 `<64 hex>`, base `<short>`, posted {now}; <one line>)
```

The sha256 is the page's, computed as [the builder's page](dev-session-loop.md) says at OPEN step 2 (UTF-8 without a
BOM, CRLF turned to LF): the `sha256` the validated reader reports for it. A pointer whose hash matches is Eric's
standing yes (Decision 2026-11-08); a pointer without one makes the builder ask.

Anything more the pointer says (a condition, `(supersedes ...)`) goes after the link, so the line still holds
`Run sNN:` with its colon and the builder's `--match-text "Run <p><NN>:"` finds it (s128's pointer put a condition
before the colon, and the Kickoff's match text found nothing) (Report, 2026-10-17).

`deskpost-dev`'s Kickoffs are `sNN`; `deskpost-codex-dev`'s are `cNN` on its own Hub, by the same rules. A unit reaches a
builder **only** as a Kickoff (Eric, 2026-10-11): not by letter, message or a list on its Hub.

**A builder Hub queues up to three Kickoffs** (`PLAN-hub-redesign.md` amendment A1, 2026-11-17). On a dev Hub (one
with `## Repo`), `## Next` holds up to three pending Run pointers; `hub edit` refuses a fourth, and every other Hub
keeps one. Aim for two independent pending manifests per builder. Page order is run order: the builder opens only the
first (`deskpost kickoff check --open <id>`), and needs-you shows the first and counts the rest.

**A Kickoff is write-once by rule, not by construction.** (Decision, 2026-09-29) `new-page` refuses to overwrite, but other
modes can still edit a page, so no seat edits a `kickoffs/` page after creating it. A revision is a
new page, `kickoffs/sNN-r2`. When the orchestrator writes one, it replaces the old pointer where it stands
(`hub edit --mode replace-item --match-text "Run sNN:"`), so the revision keeps its place in the queue, and the new
pointer's text says `(supersedes kickoffs/sNN)`; a second pending pointer for one unit is refused. A revision names its own evidence
folder, `D:/dev/scratch/deskpost/<id>-r<n>/`; its OPEN accepts a unit branch at `<base>` with no commit of its own.
Before posting a revision, the orchestrator reads the builder's checkout (branch, commits past base and evidence
folder) and puts what it found in the dry-run line.
The orchestrator revises only a Kickoff no builder has started: first it reads the builder's Hub for an attempt page
naming that Kickoff (Eric, 2026-10-29). Once an attempt exists, keep the approved page as it is. In c13 on
2026-10-13, r2 replaced the pointer one minute after the builder's yes for r1. For a Must found after handback
while the pull request is open, post a correction on the existing branch from the exact candidate tip. For a builder
in this office, confirm the finding's exact paths and proof independently of the letter. Use the Kickoff skill's
`scripts/correction.py` to render and check the draft with `correction.py --finding <confirmed finding.json> --out <draft.md>`.
If the finding adds a path, run the printed `--read` command and require a Codex “no Must” verdict naming both
the draft's and the finding's SHA-256 digests before posting. Use the printed `--post` command to post the correction.
See [step 2 of the Deskpost Kickoff skill][correction-step] for the script and its checks. The builder runs the same
`node tools/land.mts --open int/<unit>`, which pushes that branch and updates the open pull request instead of opening
another. Its self-review reads the whole unit diff, the correction's range first. Each confirmed Must is fixed inside
the charter with its proofs rerun; a Must that needs work outside the charter stops the opener,
for a correction as for a new unit, and the builder hands back with the finding.

[correction-step]: /Kioga/deskpost-skills/src/commit/bae4daffa047993787153f29ff7f17a1f9aae5f0/skills/deskpost-kickoff/SKILL.md#steps

**Every Kickoff starts from [the one-page template](kickoff-template.md).** Fill the block in a file and run
`node tools/kickoff-check.mts <file> --train <register file>` before `hub edit --mode new-page --content-path <file>`.

1. A row's `Files:` backticked repository path must match OWNS PATHS. The checker ignores a suffix from the first
   `#` onward, template placeholders, prose and names without a slash.
2. Each `INPUT:` line names one artifact path, its platform and `sha256 <64 hex>`. Backtick paths with spaces.
3. A `TOOLS:` block holds one probe name and plain arguments per line. End it with a blank line. The checker
   refuses shell syntax. The posting tool's registry decides which probes exist.
4. A row's `Deletes:` line lists comma-separated backticked old paths covered by OWNS PATHS. For a rename, put
   the new path in the row's file list. A tracked mention is settled by naming its owned file in a row's file list
   or by giving a `History:` entry on the deleting row, with one backticked file, a colon and a reason.
   When the caller supplies no search results, the checker warns that it did not search for mentions.
5. The posting tool writes the `PREFLIGHT:` line before TRAIN. For a release Kickoff, the Hub writer and
   `deskpost kickoff send` both require `--preflight-receipt <file>`. They check the receipt file's digest, the
   fixed page bytes with the receipt line removed, the base, the ordered destinations, the actual destination,
   and successful inputs and probes. Use the bare Project slug for a Hub destination and the Library identifier
   and seat name for a send destination.

Run that check in a clean detached checkout at the Kickoff's pinned base: `git worktree add --detach <path> <base-sha>`.
Then give its `kernel/node_modules` a junction to an existing checkout's dependencies with
`New-Item -ItemType Junction -Path <path>/kernel/node_modules -Target <existing-checkout>/kernel/node_modules`.
At handback, check the recorded row proofs against the Kickoff. Rerun a particular proof in a clean detached checkout
at the relevant commit when needed to settle a finding. For a named self-test, set `LIBRARY_SELFTEST_SECTIONS`
to its section and run `node test/run-parallel.ts` from that checkout's `kernel/`. Never run either proof in the
orchestrator's own worktree.

Seven headings are required, in order: `TRAIN`, `WHY NOW`, `OWNS PATHS`, `STAY OUT OF`, `ROWS`, `CHARTER`, `CLOSE`.
The checker also recognizes `SIZE`, `OWNS`, `WHERE THINGS STAND`, `MERGE`, `COMMANDS`, `NOT CHARTERED`, `RULES`,
`STANDING ANSWERS` and `OPEN`; write one only when the unit needs its detail, in its existing relative order
(see `KNOWN_SECTIONS` in `kernel/src/kickoffcheck.ts`). Older sixteen-heading Kickoffs remain valid.
Until a release carries the seven-heading checker, posting with the installed program still needs all sixteen.

The header pins the base and loop-doc SHA in full (40 characters), branch, builder and integrator. While the slot
file exists, the source checker refuses a base older than its recorded U2 tip. `WHY NOW` gives the goal and facts
the rows depend on, with `file:line` at the base. A release TRAIN id needs an `- **Audit:**` line naming
library-auditor and its answering `[[letters/notes/<page>]]`; sensitive paths in OWNS or OWNS PATHS need a
`- **Second read:**` line naming library-auditor. Those checks apply to both Kickoff forms (Decision, 2026-10-27).

OWNS PATHS lists whole files, one backticked path or pattern per bullet; sensitive files appear by their exact names.
Use optional OWNS for parts of files, section allocations and pins, and MERGE for each branch's base, tip and gate
digest, in merge order. A clean non-fast-forward merge runs `commit-msg` (the identity scan), without pre-commit;
only a hand-finished merge's commit runs pre-commit. MERGE records the identity line, and the push
tier judges the outgoing range. A gate digest is the summary at that tip,
never a hash or a digest from before a rebase. Put unit-specific setup in OPEN, exceptional decisions in STANDING ANSWERS and command families
in COMMANDS when needed. The builder's OPEN, yes, rules, default limits and CLOSE live in
[the session loop](dev-session-loop.md); copying them into each Kickoff adds no authority. A section must carry its
own unit-specific text, never point to another Kickoff instead. Every numbered row ends with `Done when:` and CLOSE
ends with **Stop.** The handback answers every row against its criterion.

Read your Hub's `## Next` pointer and the `## Now` resume item by `section`, never the whole `_project`.
A Kickoff may add a `REVIEW OF <unit>:` after the header. Cross-office units name the receiving office, seat, clone path and token item under WHERE THINGS STAND.

A row that runs a step against a published release names a route the orchestrator has run against that release, with the
line it printed (Report, 2026-10-14). c17's row 3 piped input into 1.4.4's `menu --plain`, which answers only a terminal, and the release
attempt parked on it; c18's answers file was the route that worked.

A revision carries over every proof whose inputs did not change
(`docs/releasing.md`, "What a changed candidate voids"). WHY NOW carries one bullet,
`**How this could cost time later:**`, naming the likeliest way this unit wastes a run and what stops it.

For a hand-written Kickoff, the orchestrator traces pins before posting and names them in OWNS so OPEN covers them
(Eric, 2026-10-15). For a drafted manifest, the builder traces pins while planning. Search the base with `git grep`
for the names and counts the rows change, including tests, fixtures and generated files. In earlier runs, c21 stopped
for section 8's probe table and c22 for sections 21, 39, 109, 216 and 219. Each had a pin its own change moved.
When a row adds a step to `.githooks/pre-commit`, each self-test that copies the hook needs a stand-in for the new step.
In c106 on 2026-11-03, the search to use was `git grep -n "githooks/pre-commit" kernel/test/selftest.ts`.
At s180's base it found sections 270, 577, 579 and 595 to 597.


**A required read is one the builder can open.** (Report, 2026-10-12) Its own Hub, a letter addressed to it, or a file at a named
SHA in the checkout. Another seat's Hub is closed on the builder's Desk and the reader refuses it, so a
Kickoff names the copy the builder can read (that seat's handback letter) instead (S118, 2026-10-12).

**A hand-written Kickoff stays lean** (Decision, 2026-10-21). The decision responded to growth in `kernel/src` from 38,581 lines on 2026-10-01 to 61,671 by 2026-10-21,
much of it specified on the orchestrator's pages. When writing a Kickoff by hand, give each row its reason from a
Report, ruling or plan step. Name what already does it by `file:line` or give the search that came up empty.
Choose its smallest form, preferring a deletion, a fixture change or reuse to a new helper, verb, option or section.
For that route, add `NOT BUILDING:` with what was left out and why, and `NET LINES:` with the expected net change
in `kernel/src` lines. At review, compare the measured `--shortstat` in the Handback with that expectation.
Keep validation at trust boundaries, data-loss handling, security and the section's negative control.

**Pins find tests by name, not only by the claim map.** `section-covers.json` claims only `kernel/src` files.
When tracing pins for a row that changes a `kernel/test/*.ts` or `tools/*.mts` file, use
`git grep -n <file name> kernel/test/selftest.ts` to find sections that run or import it. In s156, the pins missed
section 378, which runs `run-parallel.ts` and required the opposite of its row (Report, 2026-10-23).

**Code audit findings go through intake.** library-auditor audits one area of the code per round, read-only,
when the area's last audit is 30 days old or five units have pushed since (Decisions, 2026-10-21 and 2026-10-23).
The orchestrator verifies each finding as a claim. A confirmed defect or cleanup is a candidate. Record each
candidate's disposition on its record that turn. Use intake to decide admission; an admitted candidate either widens
the existing item that covers the same work or becomes a new item. Place admitted work on the map that turn. Each
review names the audit findings its unit carried.

**A request letter names the yes it needs.** (Decision, 2026-10-21) A letter asking another seat to act says which of Eric's standing yeses
covers the work, or that it needs his fresh yes, so that seat asks him instead of parking the letter (library-auditor
parked the first code-audit request by the letters rule, 2026-10-21).

The template is the reference, not the most recent real Kickoff: a change to what every Kickoff carries is a change
to docs/kickoff-template.md and its check, landed through a pull request like any other unit (Eric, 2026-11-28).

**A pre-run answers only a question no row answers.** A scripted correction within the original Kickoff's OWNS
PATHS can post without a draft cold read. If it adds a path, use `correction.py --read` as described in
[The Kickoff](#the-kickoff). Give every other hand-written Kickoff a draft cold read before posting.
Run a pre-post premise proof only to settle
a fact the Kickoff depends on and no row answers (Decision, 2026-11-03, `PLAN-checks-earn-their-wait.md` U7).
That could be a section already red at the base or a count a row must pin. The full source matrix at c105's base
repeated its row 4 proof on the candidate. For a drafted manifest, premise checks belong to the builder's rows.

**Standing rules retained from the former template.** These apply without a RULES heading:

- Read Library command output whole before disposing it; never filter away a refusal or warning.
- A hook failure in an owned file is fixed in that row. A failure elsewhere gets a Report; continue only with
  independent work. A proof that fails then passes needs a Report and three consecutive agreeing runs.
- Before each heavy job and at CLOSE, list this session's running or waiting processes and other seats' gates,
  tests, builds and matrices by command line. Stop only your own unneeded processes by their own identifiers;
  confirm they are gone with another process list. Record each gate-lock wait's start and end; let its holder finish.
- The Orca card is attention only. If available, at each row start run
  `orca worktree set --worktree "path:<Library folder>" --comment "<seat>: <unit> row <n>, <work>" --json`;
  after the handback letter use `--comment "<seat>: <unit> handback ready (<outcome>)" --unread`.
  Always name the seat on the shared card; an unavailable or failing call is recorded once, without stopping work.
- Eric's reserved decisions: credentials and secrets; money; publishing and public pushes; his notes and vaults;
  Claude Code's and Codex's settings; anything outside Deskpost; product goals, scope and name; and one priority
  call after each release. These always go to Eric; a Kickoff's standing answers cannot decide them for him.

### The manifest

Every builder builds: the Claude Builder, the Codex Builder and a builder in another office. Each manifest carries
ready items of one car, from one lane or several (Two Builders rule 9, the one-lane rule, was removed on Eric's
"yes, remove all six", 2026-12-20).

A Kickoff carries ready items of one car, including fixes, from as many lanes as the work needs. Keep ownership disjoint from other posted
Kickoffs. Carry the ready work together even when it changes several commands or screens. The 2026-11-20
`PLAN-features-ship` rule tied size to one visible outcome. Keep naming the outcome of each row and the deliverable
that a blocker removal unblocks.

A third parked or red handback on the same car lane goes to Eric. The orchestrator reads the failure, reproduces it
where it failed, and asks Eric: "re-cut, ship what works with the limit listed, or continue".

Each Kickoff names its main lane in WHY NOW as `- **Lane:** <lane>`, from `docs/areas.json`. Each OWNS PATHS file in
another lane's area is named on a `- **Cross-lane:**` line, in backticks, with the reason; `kickoff-check` asks for
one per crossing. One unit per builder, in its own files (Two Builders rule 4), still holds.

## The second reader

A sensitive change touches guards or shell guards; hooks or their registration; seat launch flags,
sandbox or approval settings; secrets or the 1Password route; release, publish or mirror tooling;
or policy-bearing prose (`AGENTS.md`, `CLAUDE.md`, workspace instructions, seat-template purposes,
library-help, or this loop's rules). The orchestrator may name another sensitive path in a Kickoff.

Before every release, library-auditor audits every commit since its last audit (Decision, 2026-10-27), except a
commit whose every change is test code with the same parsed structure (comments and whitespace only; judged by the
orchestrator from the diff until `tools/section-select.mts` does it) or a document that is neither sensitive (above)
nor shipped or read at runtime (`tools/docs-gate.ts`'s contract documents, `docs/templates/`, anything the release
archive's program reads). The orchestrator's review record names each such commit and why (Decision, 2026-11-03;
`PLAN-checks-earn-their-wait.md` U7).
The builder's opener requires a fresh whole-diff read reaching the head it opens: confirmed Musts are fixed inside
the charter with their proofs rerun. For a correction that read is the whole unit diff, the correction's range first.
A Must that needs work outside the charter stops the opener, for a correction as for a new unit. A stopped opener
neither opens a pull request nor updates an open one, and the builder hands back with the finding
([Close step 1](dev-session-loop.md#close)). The orchestrator's own read
is a catch-up, never a replacement: it checks that the builder's receipt reaches the head sent, and runs a fresh
Codex reader only for an uncovered range, or over the whole diff if the receipt is missing. Give that reader the
Kickoff, the diff for that read and the handback.

Until a pull request can be opened already held, a branch push can open it. For sensitive work, the builder's CLOSE
asks the hold at the moment the opener prints the number, before anything else (a Claude seat by message, a Codex
seat by letter; Close step 1). `deskpost-lead` applies the hold with its own credential before merge. Send the
second read to `library-auditor` by letter (Decision, 2026-10-27). The request names the base and candidate head and
gives the auditor the Kickoff that defines what the change promises, by one of two routes: the Hub to open and the
exact Kickoff page the auditor can read there (for example `projects/deskpost-dev`, page `kickoffs/s292`), or, when
that Hub route is unavailable to the auditor, the approved Kickoff text carried whole in the letter with its SHA-256
(the hash the Run pointer names: UTF-8, LF line endings, no byte-order mark). Release the hold only when the read
covers the current head and its required findings are resolved or Eric has accepted them in writing.

The orchestrator's Hub review record names base and candidate SHA, reviewer and harness, commits and
paths covered, and each finding's disposition (Decision, 2026-10-12). A change to a covered path requires a fresh
read of the affected range. An unresolved finding needs Eric's written acceptance.

**The fresh Claude reader's profile (2026-10-12, k1e-r2).** (Eric, 2026-10-12) A fresh Claude Code reader, when one is run,
is given only a staging folder of clean review files (Decision, 2026-10-27). The orchestrator writes the two
fixture files and launches this exact tested profile with the staging folder as working directory,
using subprocess argv without a command shell (installation and fixture paths are generalized
for publication; the flags and empty setting-source value are verbatim):

```text
<claude-executable> -p --safe-mode --restricted --disable-slash-commands --setting-sources "" --tools Read,Grep,Glob --strict-mcp-config --mcp-config <fixture>/empty-mcp.json --settings <fixture>/claude-settings.json --permission-mode dontAsk --output-format stream-json --verbose --include-hook-events --no-session-persistence
```

This is the tested `claude-1` profile; its original fixture paths were removed after the proof.
For a real review, the orchestrator supplies equivalent newly created fixture paths and the installed
Claude executable, preserving every flag and the empty `--setting-sources` argv value. The settings
file is `{"permissions":{"allow":["Read","Grep","Glob"]}}`; the MCP file is `{"mcpServers":{}}`.
Only Read, Grep and Glob were exposed; no user skills, plugins, hooks or MCP servers loaded.
Tested limits: Grep/Glob outside the folder, links and aliases untested; the environment reaches
the child, but no tool can read it; built-in telemetry on.

Codex failed k1e-r2 (Eric, 2026-10-12), so this profile is proven for a Claude reader only. Sensitive
second reads do not depend on it: they go to library-auditor by letter, whichever harness wrote the
change, and the separate release audit above covers every commit before a release (Decision, 2026-10-27).

**The mirror source.** (Decision, 2026-09-29) The chartered push is safe only because `Kioga/deskpost-private` is not the mirror
job's `SOURCE_REPO`. The private repository was renamed on 2026-11-09; the old name redirects.
The secret is on the `Kioga/deskpost-ops` repository and cannot be read back. The workflow's files name only `${{ secrets.SOURCE_REPO }}`.

**Confirmed 2026-09-29 (S68): `SOURCE_REPO` is `Kioga/deskpost`, not the private source repository
now named `Kioga/deskpost-private`.** The private
record of the S9 deployment (2026-09-20) holds the one API call that ever set it, with that value.
Releases reach `Kioga/deskpost` as their own pushes from a release checkout, and the mirror publishes
those: after the v1.2.3 release, the public side carried `Kioga/deskpost`'s `main`, not
`Kioga/deskpost-private`'s `master`. A push to `origin` therefore publishes nothing, and a push to
`Kioga/deskpost` publishes when the mirror job next runs: the release session starts it right after
the publish push, and its daily run catches a missed start. If the secret's timestamp on
`Kioga/deskpost-ops` (Settings, Actions, Secrets) ever reads later than 2026-09-20, it was changed
after S9, and this must be checked again before a chartered push.

How a release is prepared, and the one push to `Kioga/deskpost` that publishes it, is in
`docs/releasing.md`. That push is never chartered (Decision, 2026-09-29): it is its own question at a session's close.

## Separately authorized integration

Builders commit their rows and push the unit branch once to open its pull request (a correction's one push updates
the pull request already open). The queued lander updates, checks on Linux and merges it. The steps below apply only to separately authorized `desk/*` integration work.

The orchestrator works in its own worktree, `git worktree add -b desk/scratch <repo>-desk master`, and commits only
on `desk/*` branches, never on `master` or in a builder's tree (Decision, 2026-09-29). The worktree shares `core.hooksPath`, so
every commit there passes the same pre-commit gate. A new worktree needs its gitignored machine-local
bindings once: run `node kernel/src/init.ts --checkout-codex` in it, or the gate fails on
`codex.project-access-config` (`.codex/config.toml is missing`) (Report, 2026-10-11). The command needs `--mcp-url` and
`--collection-id`, or the three gitignored state files `.claude/.library-mcp-url`,
`.claude/.library-project` and `.claude/.library-shared-root` copied from an existing worktree; it has
no default. A merge that changes the required Codex hooks (`CODEX_REQUIRED_HOOKS`,
`kernel/src/hookregistry.ts`) needs the command rerun in **every** checkout before its next gate (Report, 2026-10-11):
`.codex/hooks.json` is gitignored, so no merge carries it.

When that work is authorized, the orchestrator assembles `desk/sNN`, rebased onto current `master`, and records
its base and tip SHAs and the gate digest in MERGE (Decision, 2026-09-29). Keep the recorded tip fixed.
Resolve only independent additions with distinct identifiers the orchestrator allocated, kept whole in ascending
order. Other conflicts return to a chartered reconciliation. The orchestrator deletes its merged branch only once the integrator's handback
confirms the merge (Eric, 2026-10-08). Delete it without force with
`git branch -u origin/master <branch> && git branch -d <branch>`, which still refuses a branch not merged.

## Setting up an orchestrator seat

What S68 learned setting up `deskpost-desk` (stalls 1, 2, 4 and 5), in the order it has to happen:

1. **`seat start --preflight` issues a plan_id for a new seat; `hub new` issues none.** (Report, 2026-10-07) The seat's
   plan_id is required with `--department`, `--role`, `--card`, `--template` or `--open-book`, and
   accepted without them (since 1.3.8). A gate that covers both shows the commands it will run and
   the seat's plan_id, and the reader's yes covers those commands.
2. **A new worktree needs `node kernel/src/init.ts --checkout-codex`** (Decision, 2026-09-29), run once in it, or its first commit
   fails the gate on `codex.project-access-config` (see above).


## Kickoffs for another office

Write the Kickoff under `kickoffs/<id>` on your own Hub. The receiving builder gets a local copy
through a letter; it does not read your Hub. A builder in any office follows the same loop.

1. Under WHERE THINGS STAND, name the receiving office and seat, the builder's clone path and
   its own token item. Give out files and section numbers that do not overlap another open unit,
   except for explicitly allocated, disjoint parts. Give a new unit its exact pinned base for the new `int/<id>`
   branch. For a Must found after handback while its pull request is open, give the correction the existing
   branch and the exact candidate tip as its base.
2. Send the complete Kickoff with:

   `deskpost kickoff send kickoffs/<id> --library <card> --for <seat>`

   Record the envelope hash and letter receipt. The builder runs
   `deskpost kickoff receive notes/<letter-page>` to write the page and Run pointer on its own Hub,
   then takes its OPEN yes.
3. The builder ends at "pull request open" and sends the full Handback home by letter, naming
   the pull request, branch, base, commits, rows, local hook verdicts and named platform skips.
4. Review the returned Handback and pull request like any other unit. The Linux check on the
   pull request is the pass mark; local runs are evidence. The queued lander checks and merges it.
   Arrange the second read where required and keep sensitive work held as [the second reader](#the-second-reader)
   says: until the read covers the current head and its required findings are resolved or Eric has accepted them
   in writing. Send a Must found after handback while the pull request is open back as a
   hand-written correction on that branch from its exact candidate tip. Send it with `deskpost kickoff send`.
   Its self-review follows [The Kickoff](#the-kickoff): it reads the whole unit diff, the correction's range first;
   each confirmed Must is fixed inside the charter with its
   proofs rerun; a Must that needs work outside the charter stops the opener, for a correction as for a new unit, and
   the builder hands back with the finding.

The clone setup, attempt page, swap or restart and return-letter procedure are on
[the builder's page](dev-session-loop.md#a-builder-in-another-office).
