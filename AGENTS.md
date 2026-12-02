# AGENTS.md — the Library

Working instructions for a CLI agent implementing in this repository. Claude Code reads
[CLAUDE.md](CLAUDE.md); this file is the equivalent for Codex and any other agent driven from
outside that harness. If the two ever disagree about a boundary, the stricter reading wins.

The Deskpost Standard governs its contracts, and Eric's signed `orchestrator-handbook/the-loop` governs the manifest loop wherever these repository instructions still describe an earlier procedure.

[CONTEXT.md](CONTEXT.md) is the glossary and the only authority on what this vocabulary means.
Read it before using *Book*, *Shelf*, *Notebook*, *Project*, *Desk*, or *Holding Shelf* in code,
comments, or prose — these are defined terms here, not loose description.

**Read `.claude/rules/library-development.md` before changing any tool, hook, or adapter.** It is
the authoritative development guidance: the standing rules, the six defect families this codebase
keeps producing, the Book write-lock and journalling contract, and the context budget. This file
summarises the boundaries; that file governs the code.

## Start here

Development runs in sessions from a **Kickoff**, by [The Dev Session Loop](docs/dev-session-loop.md).
A builder runs one Kickoff at a time: its rows as hooked commits, one push of its unit branch to open the pull
request, and one handback, then stops; Eric starts each Kickoff with `Run <id>` in a fresh session. Read that page before any work; it
holds the roles (orchestrator, builder, integrator), what each may do, and the differences between Claude
Code and Codex; the orchestrator's steps are on [its own page](docs/dev-loop-orchestrator.md). A unit reaches a build seat only as a Kickoff, never by letter or a list on a Hub.

The build seats' Project Hubs are the durable source of current development state:
`deskpost-dev` (Claude Code) and `deskpost-codex-dev` (Codex), each a builder; the queued lander updates, checks
and merges their pull requests. `deskpost-lead` (orchestrator) writes their Kickoffs and keeps the backlog; the order of work is
[docs/roadmap.md](docs/roadmap.md). Read a Hub through the validated reader while it is open on the
Desk; when it is closed, ask the reader to open it, and never bypass the Desk with a direct content
reader.

Read [The Shelf is a staging area, not storage](docs/shelf-lifecycle.md) before planning any Shelf or
archive work: it records design intent stated by the reader that is **not derivable from the code**.

## Where things live

`notebook/` volatile working knowledge · `raw/` ingestion staging · `output/` requested
reader-facing files · `docs/` durable guidance · `internal/` application-managed records ·
`tools/` PowerShell helpers · `.claude/` hooks, adapters, rules, and workspace settings.

## Hard boundaries

1. **Shared access is Desk-scoped, not globally disabled.** Trusted interactive Codex sessions load
   `basic-memory` and `validated-book-reader` from `.codex/config.toml`; Claude loads the equivalent
   servers from `.mcp.json`. Both use `.claude/hooks/Guard-BasicMemoryRead.ps1` as a `PreToolUse`
   guard. On a fresh session, confirm both servers appear in the tool catalog and that the Codex
   project hooks are trusted. A missing server or hook is a development-environment fault, not a
   reason to work from pasted Hub state. That holds for sessions launched in this checkout: a seated
   session runs in the Library workspace, which registers only the validated reader, and that is
   expected.

   Read Book and Project content only through the validated reader. Direct Basic Memory
   `write_note` and `edit_note` are allowed only for exact paths inside an **open active Project
   Hub**; read the exact path back through the validated reader. Direct shared-Book writes and all
   direct `move_note`, `delete_note`, `create_memory_project`, and `delete_project` calls remain off
   limits. Shared publication, refresh, archive, and Project creation use their bounded helpers and
   playbooks.

   Other harnesses that cannot load the guard do not inherit this authority. Disable their shared
   MCP servers or keep them to repository-only implementation work.
2. **Git changes require the reader's explicit request.** By default, leave the working tree dirty
   and report what changed. When the reader explicitly asks Codex to manage the repository, commit,
   or push, first review the complete diff and run the required gate, then make the requested commit
   and push normally. A Kickoff's CHARTER is the reader's explicit request for its row commits and the one push
   of its unit branch that opens the pull request ([dev session loop](docs/dev-session-loop.md)). A posted Run
   pointer whose sha256 matches the Kickoff page is Eric's standing yes for that charter (Decision 2026-11-08):
   when Eric types `Run <id>`, start without asking again. Without a matching pointer, the builder asks once at OPEN. **Codex Desktop must run `git push` outside its sandbox**; when a requested
   commit includes a push, use the escalated route by default rather than waiting for a reminder.
   **Every commit Codex writes ends with the line `Co-authored-by: Codex <noreply@openai.com>`**,
   after a blank line, so the forge credits Codex as it credits Claude's own trailer (the address is
   GitHub's `codex` account; Codex CLI 0.163.0 lists its own `codex_git_commit` trailer as removed).
   Never force-push, rewrite published history, create a tag, or discard unrelated
   work unless the reader separately and explicitly requests that exact operation.

   **"Reset" is never a Git request.** In this workspace a reset means the **Library Reset** —
   `tools/Reset-LocalNotebook.ps1`, which rebuilds `notebook/` and clears the Desk and touches no
   repository file. A session rooted here has already read "reset my workspace" as a working-tree
   cleanup and reported the branch clean while the Desk still held two Books and a Project Hub. A
   clean `git status` is never evidence that a Reset occurred — the Desk state and `notebook/` are.
   Route "reset", "start fresh", and "clear my workspace" to the reset playbook, and where the
   reader could genuinely mean repository cleanup, ask them to distinguish **Library Reset** from
   **Git cleanup** rather than taking the destructive reading.
3. **Never put journals, plans, or test evidence in `output/`.** That directory is reader-facing
   deliverables only.
4. **Do not edit `shelf/`, `notebook/`, `raw/`, or `internal/`.** Reader material and
   application-managed records. All four are gitignored — edits there are invisible to review and
   unrecoverable from a checkout.
5. **Anything consequential or destructive takes a preflight, an exact `plan_id`, and one
   approval.** Two standing grants are that approval within their scope, and no second question is due: a
   matching Run pointer covers its Kickoff's charter, and a seat's bounded writes to its own Hub (its attempt
   page, `## Progress`, its handback and ticking its Run pointer, and any other own-Hub write named in the Standard's
   standing grant) proceed with
   their preflight and exact `plan_id` (Eric, 2026-11-11). Anything outside those grants needs a fresh approval
   that you have not been given: stop and report instead. The Git boundaries in rule 2 still need their own
   explicit request.

## The gate

**In a Kickoff, a commit's pass mark is the pre-commit hook's own run, made from a clean tree** (the
working tree equal to the index), with the commit SHA it ran for reported in the handback: see "The
gates" in [The Dev Session Loop](docs/dev-session-loop.md). A builder unit ends at "pull request open" with
`node tools/land.mts --open int/<unit> --token-item "<item>"`; the queued lander checks and merges it. The push tier,
`node tools/gate.ts --tier push` (about 13 minutes since S119; the same checks and verdicts as the serial run), is for
release and cut units only.
Outside a Kickoff, the acceptance test is the cut tier, run from the checkout:

```
node tools/gate.ts --tier cut
```

**From a seated session too, run the gate as `node tools/gate.ts --tier commit` or `--tier cut`.** It blanks
`LIBRARY_WORKSPACE`, `LIBRARY_SEAT` and `LIBRARY_SEAT_CLAIM` and drops the installed shim from PATH for each child
itself (`childEnv`, `kernel/test/gate-env.ts`). Preserve the live seat environment and machine settings.
Commit and cut can start PowerShell only in the two `install.ps1` self-test sections, 132 and 137.
The [Windows PowerShell launch proof](docs/powershell-gate-proof.md) sets its own children's environment.

Outside a Kickoff, run the commit tier after any change to a tool, a hook, or the reader, and the cut tier before
reporting done; inside one, the pass mark above replaces both runs. Paste the final summary line. `WARN` is
acceptable; `FAIL` is not. This gate is the acceptance test — it is more authoritative than your own reading of
the diff, and it is why your report can be short. A fix without a regression check that proves it stays fixed is
a fix that comes back.

**The commit tier while you work; the cut tier is a phase gate, and NEVER an interactive wait.** The commit tier
is exactly what the pre-commit hook runs: the checks the staged paths select. The cut tier runs every section
(about 8 minutes on eight workers since S118; `docs/dev-session-loop.md`, "Measured times", keeps the figures) and
takes the whole PC, so finish a change before committing it rather than committing to test it. When the cut tier
is genuinely warranted, background it and keep working; do not make the reader sit through it, and never start
it merely to orient.

**Codex Desktop runs the cut tier outside the sandbox by default.** Several sections launch child processes or
loopback listeners, and a sandboxed run can produce environmental failures that are not defects in the Library.
Small, explicitly known-pure self-test sections may run inside the sandbox. If the outside-sandbox route is
unavailable, report the run as partial rather than treating sandbox failures or skips as product evidence.

**Say which suites you could not execute.** Two suites stand up a loopback HTTP stub and need
`[Net.HttpListener]`, which some sandboxes report as unsupported: `mcp-helpers.boundary-suite` and
`shared.manifest-backfill`. If they cannot start in your environment, your run is not a green gate —
it is a partial one. Name them in your report, and never treat a suite you skipped as evidence for
code you changed. Verified 2026-08-20: a delegated change added assertions to
`tools/Test-McpHelpers.ps1`, reported success without running it, and the host run then failed 1 of
101 on an unrelated ordering fault the delegate could not have seen. Changing a test you cannot run
is allowed; claiming it passes is not.

**The gate is a Windows command, and your shell may not be Windows.** Some harnesses route their
`bash` tool through WSL — a delegated session in this repository reported `pwd` as `/mnt/c/...`,
where this workspace is `/mnt/d/Library` rather than `D:\Library`. If that is your situation,
invoke `powershell.exe` explicitly with a path its own shell understands, and check that the drive
is mounted before assuming the run failed for a more interesting reason. Do not translate the
command into a POSIX equivalent: there is one gate, and a substitute for it is not evidence.
On Linux the builder's commit and cut tiers are evidence for the Handback, and for a builder unit the
Linux check on its pull request is the pass mark.

In Windows PowerShell 5.1, judge a native command by `$LASTEXITCODE` read immediately after it: stderr under `*>` can set the shell status to failure even when the command succeeds.

## No new PowerShell

Deskpost is going PowerShell-free (the reader's goal, 2026-09-30; `docs/roadmap.md`, 1.3.2 and
after). [ADR-0028](docs/adr/0028-the-kernel-is-typescript-shipped-as-one-binary.md) already froze
the PowerShell. Since then, **no new PowerShell file, tool, check or test is written**. New work is
TypeScript. An existing `.ps1` changes only when:

- it fixes a defect, or
- it keeps a PowerShell oracle or a still-live PowerShell writer at parity with the kernel, so that
  a differential row holds or a guard cannot be bypassed.

That change is the smallest edit that does the job. Its commit says which of the two it is.

## PowerShell defect families

Named and explained in `.claude/rules/library-development.md`. The first two are linted by
`powershell.defect-families`, which parses the AST — do not sweep for them by hand, fix what it
reports. The last two have no lint and have each bitten this codebase in production.

1. **Case-insensitive operator on a lowercase-only rule.** `-match`, `-notmatch`, `-like` accept
   `Odysseus` against `[a-z0-9]` and write state nothing else matches. Use the `-c` variants.
2. **A pipeline result counted or indexed without `@()`.** A one-item pipeline unrolls to a
   scalar, so `.Count` and `[0]` throw under `Set-StrictMode`.
3. **A list parsed one line at a time.** A wrapped bullet loses its continuation, and on a CRLF
   file a `[ \t]*$` tail matches nothing where `\s*$` would. Parse the item, not the line.
4. **A member collection's aggregate property read without enumerating.**
   `$o.PSObject.Properties.Name` throws on an empty collection under `Set-StrictMode`. Enumerate:
   `@($o.PSObject.Properties | ForEach-Object { $_.Name })`.

Separately, a file-handling convention rather than a defect family: sources are UTF-8 **without
BOM**. Do not round-trip through `Get-Content`/`Set-Content`. Use
`[System.IO.File]::ReadAllText()` and
`[System.IO.File]::WriteAllText($path, $text, [System.Text.UTF8Encoding]::new($false))`.

## Always-on context budget

`CLAUDE.md` is capped at 900 words and the whole always-on surface at 1100, enforced by
`context.always-on-budget`, which warns at 90% of either ceiling. Run the check for the live
figures rather than trusting a number written here. `CLAUDE.md` sits deliberately close to its warn
line, and that margin is accepted rather than relieved:
[ADR-0017](docs/adr/0017-the-always-on-margin-is-accepted-disciplines-do-not-move.md) records why,
and what to do when it is crossed. A `warn` blocks no commit — only a `fail`, at the ceiling itself,
does.

Do **not** add words to `CLAUDE.md`, to any `description:` in `.claude/skills/*/SKILL.md`, or to a
`.claude/rules/*.md` without `paths:` frontmatter. Durable guidance belongs in `docs/`, and
development guidance in a path-scoped rule — both load on demand and cost nothing at launch.
Never use `@path` imports; they move words out of the count without moving any of the cost.

## Reporting back

Keep the return value small — it is read by a model with a metered context window.

- Files changed: one line each, path plus what and why.
- The check suite's final summary line, verbatim.
- Any deviation from the spec, with the reason.

Do not paste full diffs, full test logs, or file contents. If something genuinely needs a close
read, name the path and line range and say why.
