# Building software with seats

You can use seats to develop a project with one assistant or several. Keep its source in a
working tree outside the Library. Its Project Hub holds the current state and links to the
work you approved. The `builder` and `orchestrator` templates give new seats a starting purpose;
they do not grant Git or release authority.

## Four rules to start with

For Deskpost seats, the signed loop governs hash-matched standing starts, builder handbacks and the queued
lander.

**Give each unit one Kickoff.** Write a page with the outcome, what it OWNS, what it must STAY
OUT OF, its CHARTER, its stop rule and the handback it owes. Post a start pointer that carries the
page's content hash: a pointer whose hash matches the page is your standing approval for that page.
You start each Kickoff yourself (Deskpost: type `Run <id>` in a fresh builder session), and the builder
starts without asking again (with no matching pointer, it asks you once). When the unit ends, the
builder hands back once and stops. A letter or a list of ideas never starts a unit.

**Assign three roles.** Your orchestrator keeps the backlog, writes Kickoffs and reviews each
handback. Your builder implements one unit at a time on its own branch: it commits its rows through
the hooks, has a fresh reader review the whole diff, pushes its unit branch once to open the pull
request, and never merges. Your lander (Deskpost's queued lander) updates each pull request against
the main branch, runs its check and merges it. With one seat you can assign these roles at
different times.

**Decide within the approval.** An open question inside the CHARTER is
for the builder to decide. Anything outside it parks with a
reason. The builder neither waits for routine choices nor widens the work.

**Have a second reader inspect sensitive changes before they land.** Someone else reads the
sensitive diff before its pull request merges. Include guards, hooks, launch permissions, secrets,
release tooling and the prose that controls them. For Deskpost, that reader is library-auditor, by
letter; in another project with one harness, you can be that reader. Opening
the pull request pushes a private branch but lands nothing. Until a pull request can be opened
already held, the builder asks the orchestrator to hold it the moment the opener prints its number
(Deskpost: a message to `deskpost-lead` with the number and a hold request), and the orchestrator
holds it with its own credential before any merge. It stays held until the read is in and every
required finding is resolved. Record the base, candidate revision, paths covered, findings and what
became of each. A change to a covered path needs another read of that range.

The menu suggests a usual permission level, and nothing is chosen without you: you choose each
seat's sandbox and approval flags for your environment.

## When you use two builders

Give each builder its own working tree and unit branch. Put the files and newly allocated
identifiers in OWNS before work starts. Shared files wait their turn unless the orchestrator
explicitly gives each unit separate additions. A builder parks a row that needs a file it
does not own.

Each builder's pull request goes through the lander on its own. Combining finished branches
yourself is separately authorized integration: build it on its own branch from a pinned remote
base, merge the finished tips in the recorded order, check the combined tree and verify the remote
base again before a fast-forward push. Resolve only independent additions with distinct identifiers allocated by the
orchestrator, kept whole in ascending order. Abort any other conflict and charter a
reconciliation. `git merge-tree --write-tree` diagnoses current tips; it writes Git objects
but no refs or index, and cannot predict edits still to come.

## When you use fixtures

Ordinary tests use fake homes and their own workspace and registry. Never copy real login
files. Only a named live proof that needs a signed-in assistant uses your real home and
login, with the fewest tools it needs. It changes no home configuration unless separately
approved, restored and verified by path and hash or a sanitized comparison.

The program that makes a fixture removes it in `finally` under its temp folder. After an
abnormal end, name any leftover path and the kind of material in it. You or a later run of
that same program remove it; do not plan a separate shell delete or retry a refused cleanup
another way. The bounded Codex delete-rule proof is unverified; this fixture recipe is its
fallback.

## When you use Codex seats

Deskpost 1.4.4 adds `--no-daemon` on every Codex launch so separate seats do not borrow a
shared daemon's identity. Its tested simultaneous-seat resume used `exec resume` only;
interactive (TUI) resume is unproved. `codex queue` waking is also unverified: paste the
handback line into the orchestrator's session yourself.

Choose an assistant with `deskpost seat settings <seat> --assistant codex`. Preview flags
with `deskpost seat settings <seat> --flags codex --preflight -- <flags>`, then approve that
preview and apply the same flags with its exact `--plan-id`. For example, `-a never -s
danger-full-access` is one choice: it removes approval prompts and filesystem confinement,
so the assistant can act broadly without asking. Choose it only for an environment where
you want those consequences. A refused command still parks; it does not authorize a bypass.

Signed-in skill discovery without copied logins is unverified in K1b. Use the release's
upgrade rehearsal as the fallback; a source-fixture observation does not certify a release.

## When you use an assistant as the second reader

Every sensitive second read goes to library-auditor by letter, whichever harness wrote the
change. Library-auditor audits every commit before a release (Decision, 2026-10-27). The
request letter names the base and candidate head and gives the auditor the Kickoff the change
answers to, one of two ways: name the Hub to open and the exact Kickoff page the auditor can
read there (for example `projects/deskpost-dev`, page `kickoffs/s292`), or, when the auditor
cannot reach that Hub, carry the approved Kickoff text whole in the letter with its SHA-256
(the hash the Run pointer names: UTF-8, LF line endings, no byte-order mark). See the
[second-reader rule](https://github.com/eKioga/deskpost/blob/v1.7.12/docs/dev-loop-orchestrator.md#the-second-reader).
The following Claude Code reviewer profile is an optional proven profile: a fresh Claude
session can read Codex-authored work from a staging folder containing clean review files. As orchestrator, write
`claude-settings.json` with `{"permissions":{"allow":["Read","Grep","Glob"]}}` and
`empty-mcp.json` with `{"mcpServers":{}}` in your fixture folder. Run this profile in the
staging directory through subprocess argv, keeping the empty setting-source argument:

```text
<claude-executable> -p --safe-mode --restricted --disable-slash-commands --setting-sources "" --tools Read,Grep,Glob --strict-mcp-config --mcp-config <fixture>/empty-mcp.json --settings <fixture>/claude-settings.json --permission-mode dontAsk --output-format stream-json --verbose --include-hook-events --no-session-persistence
```

Replace only the executable and fixture paths with yours. The tools exposed in the proof
were Read, Grep and Glob; no user skills, plugins, hooks or MCP servers loaded. Its limits:
Grep/Glob outside the folder, links and aliases untested; the child inherits its environment,
but no tool can read it; built-in telemetry on. Stage no secrets.

Codex failed k1e-r2 (Eric, 2026-10-12), so this profile is proven for a Claude reader only.
Deskpost's sensitive second reads go to library-auditor by the rule above. The read covers the sensitive diff at the
candidate revision and each finding's disposition. Pushing the unit branch to open the pull request
lands nothing; the pull request stays held until the read is in and its required findings are
resolved, and a later change to a covered path needs a fresh read of that range.

## When you use attempt pages and gates

An attempt page keeps the approved Kickoff hash, yes time, branch, base and session identity.
Numbered standing answers let you give routine choices in advance.

Choose gates that catch the unit's defects. Deskpost uses targeted test sections while
working, the pre-commit hook on each clean staged commit, a fresh reader's review of the whole
diff before the pull request opens, and the pull request's own check before the lander merges.
Record each commit and its hook result together. Its
[development loop](https://github.com/eKioga/deskpost/blob/v1.7.12/docs/dev-session-loop.md)
shows the full procedure; you need only the extras your project uses, but an adopted extra
brings its safeguards with it.

## Starter Kickoff

```markdown
# Build <unit>: <outcome>

author_seat: <orchestrator>; revision: r1; roles: builder <seat>, lander <seat or queue>

WHY NOW: <why now>
OWNS: <files and new identifiers, or "none other open">
STAY OUT OF: <other work, real homes, credentials, release unless separately chartered>
WHERE THINGS STAND: <working tree, unit branch, pinned base, current state>
MERGE: <only for separately authorized integration: finished tips and order, branch and base; otherwise none>
ROWS: <numbered rows, in order; each ends "Done when: <the check that proves it>">
COMMANDS: <command families>
CHARTER: <row commits through the hooks, fixtures, and one push of the unit branch that opens its pull request>
NOT CHARTERED: <what the yes does not cover>
RULES: <written out in full, never "as the last Kickoff's">: decide inside the charter; park
anything outside it
STANDING ANSWERS: <numbered choices the builder may decide>
OPEN: a fresh session, started by the reader's `Run <id>`; read the page and verify the base; a
start pointer whose hash matches is the standing yes, otherwise show title/author/revision/hash/charter and ask once
CLOSE: open the pull request (for sensitive work, ask the orchestrator to hold it at once); handback with each
row against its "Done when", the review's head, checks and a "Needs you" list; write its
letter to the orchestrator; complete closeout; then **Stop.**
```

Deskpost's own Kickoffs start from `docs/kickoff-template.md`, and `tools/kickoff-check.mts` checks a filled one
for every section in this order, a `Done when:` on every row, and no pointer to an earlier Kickoff.
