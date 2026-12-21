# Kickoff template

Fill the block, then run `node tools/kickoff-check.mts <file> --train <register file>` before posting it.
The Deskpost Standard governs its contracts, and Eric's signed `orchestrator-handbook/the-loop` governs the manifest loop wherever these repository instructions still describe an earlier procedure.
Authoring rules, including Audit and Second read lines, are in [The Kickoff](dev-loop-orchestrator.md#the-kickoff).
The builder follows [the session loop](dev-session-loop.md) for OPEN, the yes, default limits and CLOSE.

Replace the example artifact and probe with the ones this Kickoff uses. Omit them when they do not apply.
Only the posting tool writes the receipt line before TRAIN.
The deletion declaration covers the old paths named by a row. Comparing it with the commit's actual deletions
belongs to the commit ownership check, a separate change.

```markdown
# <P><NN> kickoff: <outcome>

<p><NN>, AT <build seat> (builder). author_seat: <orchestrator seat>.
Revision: **r1**. Base and docs/dev-session-loop.md as committed at `<SHA>`; branch `<unit branch>`.
PREFLIGHT: receipt sha256 <receipt SHA-256>, base <base SHA>, destinations <destinations>
INPUT: `D:/proofs/example.zip` windows sha256 0000000000000000000000000000000000000000000000000000000000000000
TOOLS:
- read-version

TRAIN: <primary item id> (lane:fixes; this unit also carries <carried item id>, <carried item id>)
DELIVERABLE: <slug>

WHY NOW:
- <goal, evidence at the base, and what already does it>
- <when citing a push command as evidence, quote the exact form and name the run or record it came from. Put the evidence here. Put actual work in ROWS or OPEN and its authorization in CHARTER.>
- **How this could cost time later:** <likeliest wasted run and what prevents it>
- **Lane:** <the lane from docs/areas.json that holds most of the rows>
- **Cross-lane:** <each OWNS PATHS file in another lane's area, in backticks, with its reason; one line per crossing, or leave the line out>
- **Second read:** <when OWNS or OWNS PATHS holds a sensitive path: `library-auditor`, by letter. The request names the base and candidate head, and either the Hub to open and the exact Kickoff page the auditor can read (the build Hub's `projects/` path and its `kickoffs/` page for this unit) or, when that Hub route is unavailable, carries the approved Kickoff text with its SHA-256>

OWNS PATHS:
- `<path or pattern>`

STAY OUT OF: <other worktrees, branches, stashes and anything outside this unit>

ROWS:
1. **<outcome for a carried item>**: <smallest change, where and why>.
   Files: `<path>`, `<path>`
   Done when: <check and expected result>.

CHARTER (effective on the posted Run pointer's hash, Eric's standing yes, or on Eric's yes at OPEN): <rows as hooked commits; one push of the unit branch to open its pull request, or for a correction to update the one already open>.

STANDING ANSWERS: the stop list in dev-session-loop.md applies.
CLOSE:
- <open only when a fresh whole-diff read (for a correction, the whole unit diff with the correction's range read first) reaches the outgoing head and every confirmed Must is fixed inside the charter with its proofs rerun. A Must that needs work outside the charter stops the opener, for a correction as for a new unit. A stopped opener makes no new pull request and no update to an open one, and the builder hands back with the finding>.
- <`node tools/land.mts --open int/<unit> --token-item "<item>"` (the unit ends at "pull request open")>.
- <sensitive Kickoff, kept whenever OWNS PATHS holds a sensitive path: at the printed number, before anything else, ask deskpost-lead to hold it (Claude: `SendMessage`, first line `From <seat>: pull request <n> open for <unit>, sensitive: hold it`; Codex: a letter titled `<unit>: pull request <n> open, sensitive: hold it`); deskpost-lead holds with its own credential until library-auditor's read covers the current head and its required findings are resolved or Eric accepts them in writing>.
- <handback with the pull request's number, the reviewed range, head and receipt, row outcomes, proofs, timings, Needs you and letter to the orchestrator; complete closeout>.
**Stop.**
```

For a row that retires a tracked file, own the old path and add these fields after its file list.

```text
   Deletes: `tools/example-retired.mts`
   History: `docs/example-history.md`: It records how the retired tool used to run.
```

A row whose proof needs Claude Code's or Codex's own decision (what the harness does with a hook, a prompt or a
permission) names a fixture model of that decision plus one recorded live check, because a self-test cannot run
either harness (s238-r2).

`lane:fixes` in TRAIN is an example: write the item's actual placement. A Kickoff may carry items from several
lanes: name its main lane, and put each file it owns in another lane's area on a `Cross-lane` line with the reason
([the authoring guide](dev-loop-orchestrator.md)). Its files still stay out of every other posted Kickoff's.

Optional headings: SIZE, OWNS, WHERE THINGS STAND, MERGE, COMMANDS, NOT CHARTERED, RULES, STANDING ANSWERS, OPEN.
Use them for unit-specific detail; keep their order from the authoring guide. The sensitive hold is not optional
detail: a Kickoff whose OWNS PATHS holds a sensitive path ([the second reader](dev-loop-orchestrator.md#the-second-reader))
keeps CLOSE's hold step as written.

A builder's charter covers its row commits and one push of its unit branch to open the pull request; the queued lander
updates, checks and merges it. A correction on an open pull request runs the same opener, which updates it. A builder
unit ends at "pull request open" with `node tools/land.mts --open int/<unit>`; the push tier is for release and cut
units only. MERGE and its identity-scan line belong to separately authorized integration (the authoring guide): a
clean non-fast-forward merge runs `commit-msg` without pre-commit; only a hand-finished merge's commit runs pre-commit.
