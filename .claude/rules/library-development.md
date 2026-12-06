---
paths:
  - "tools/**"
  - "kernel/test/**"
  - ".claude/**"
  - "docs/**"
  - ".githooks/**"
---

# Working on the Library itself

This is development guidance, not reader guidance. It is scoped to the files it applies to, so it
costs nothing in an ordinary session where the reader is using the Library rather than changing it.

## The standing rules

- The Library is in active development. Fix an observed defect promptly and keep the regression
  check that proves it stays fixed. A fix without a check is a fix that comes back.
- Before changing the reader experience, write down its **reader benefit** and the **safety
  boundary** it must not cross, then test the change against ordinary reader requests — not only
  against fixtures. A boundary that only fixtures have ever crossed has not been tested.
- For a chartered builder run, the Kickoff's hook and pull-request proof govern, and ordinary builder Kickoffs
  never run a tier that takes every slot. The next rule is for ordinary repository work.
- Run `node tools/gate.ts --tier commit` from the checkout after any change to a tool, a hook, or the
  reader: the checks and self-test sections the staged paths select, which is what the pre-commit hook
  runs for a code commit (a commit that stages only documents runs `node tools/docs-gate.ts` instead).
  For a larger change outside a chartered builder run, the full suite is `node tools/gate.ts --tier cut`:
  a phase gate, to be backgrounded, never an interactive wait.
- For an audit or lint, report the inconsistencies, broken links, and gaps first. Make no
  non-mechanical change until that report has been read.

## Standing facts about the build recipe

Conditions of the next change rather than records of a past one. Moved here from the `library-dev`
Hub's `Now` section on 2026-09-03: a Hub holds orientation and open items, and this is neither.

- **No new PowerShell.** Every `.ps1` but `install.ps1` is retired (c214), and a new tool is TypeScript run by Node.
  Self-test section 1996 fails on any other tracked `.ps1` and on a recognisable command that runs a retired script;
  it does not catch every prose mention, so never cite a retired script as if it still runs.
- A new **MCP tool** on the validated reader needs an allowlist line in `.claude/settings.json`. Record:
  `docs/mcp-tool-allowlist-check.md`.
- A `bash`-tagged fence carries a Run button in this client, so a snippet written for the reader is
  tagged `powershell` or nothing.

## The repository root is a shared namespace

More than one project is developed inside this checkout. The Library is one of them, not the only
one, and **the root's generic filenames belong to whoever writes them last.**

Every plan file at the root declares the Project Hub that owns it, on its own line under the
heading, and `workspace.plans-declare-their-owner` fails the gate without it:

```markdown
# Plan: <title>

> **Owner:** library-dev
```

**A plan whose subject is not the Library must be namespaced** — `PLAN-<slug>.md`,
`PLAN-REVIEW-LOG-<slug>.md`. The unqualified `PLAN.md` and `PLAN-REVIEW-LOG.md` are reserved for
this workspace, because sources cite `PLAN.md` **by item number** — "PLAN.md 2.2", "item 0.1",
"3.1" — across `docs/discovery-manifests.md`, `docs/hit-is-a-location.md`, `docs/scoped-raw-search.md`
and `docs/book-root-state-schema.md`.

**Why this is enforced rather than trusted.** On 2026-08-31 a second product's plan was found in the
working tree on top of the Library's own 922-line plan, reduced to 113 lines and uncommitted. The
repository was clean; one `git add -A` would have destroyed it and left every one of those citations
pointing at a different product. Two earlier sessions had already namespaced their plans by hand, so
the convention existed — it simply had nothing behind it.

**`docs.links-resolve` cannot catch this.** It passes whenever the file exists. A link resolves
perfectly while the content it names has been replaced; ownership is what a citation actually
depends on, so ownership is what is checked.

**The plan-authoring skills default to `PLAN.md`.** `claudex-loop`, `codex-review` and
`grill-with-docs-codex` all write there unless told otherwise. In this repository that default is
wrong for anything but the Library's own plan — pass a namespaced `PLAN_FILE`, and read the file
before writing it.

Note the asymmetry worth remembering: the **shared collection is not the vector.** Books and Project
Hubs are namespaced by slug and cannot collide. Only the local root is a free-for-all.

## Defect families this codebase keeps producing

Six of the seven families recorded here, and the byte-order-mark hazard beside them, were PowerShell's own and
went with its sources (c214; their text is in this file's history before the cleanup). `install.ps1`, the one
PowerShell source left, is a short forwarder: read that history before changing it. What they taught that holds
in any language:

- **A list parsed one line at a time.** No lint covers this one and it has bitten three times: a wrapped bullet
  loses its continuation, and a CRLF file leaves a `\r` inside the line so a `[ \t]*$` tail matches nothing where
  `\s*$` would. Parse the item, not the line.
- **An empty file is a first-class input.** A seat's Desk files can be empty, and the reader reads them
  (`kernel/src/reader.ts`): code that reads one must answer "nothing" for it, never fail.
- **A trim that keeps "the newest N" depends on order.** The serve ledger keeps the newest twenty sessions by entry
  order (`kernel/src/hookledger.ts`); a container that does not keep insertion order once evicted the entry just
  written. Keep the order explicit wherever a trim relies on it.

## Adding a check or a self-test

Moved here from the `library-dev` Hub's `connections` page on 2026-09-08: these are conditions of
the next change, not records of a past one, so they belong beside the code they govern.

- **Check *where* it runs, not only that it passes.** A suite can be green and unreached. Two
  instances, both found by accident rather than by a failure: `Get-MeterStatus.ps1` carried a
  `-SelfTest` from 2026-08-18 that **nothing ever ran**, found only when a check was registered for
  it two days later; and a Phase 2 check sat inside the `-Fast` conditional's `else` branch, so it
  ran in the full gate and never in the pre-commit hook. Register the suite, then confirm it appears
  in the run you expect it to appear in.
- **A new self-test section is selected for the paths it reads.** The commit tier runs only the
  sections `tools/check-map.json` and the kernel claim map select from the staged paths, so map those
  paths and confirm with a focused run from `kernel/`
  (`env -u LIBRARY_SELFTEST_KERNEL LIBRARY_SELFTEST_SECTIONS=<n> node test/run-parallel.ts
  --require-sections <n>` in Git Bash) that the section runs rather than being skipped.
- **A list that stands for a table is checked BOTH WAYS, or the copy falls behind.** Twice now the
  same shape has shipped. The retired PowerShell runner held the spawned-suite names as calls *and*
  as a `-Fast` roster string, and a name in one and not the other went quiet until a check
  compared the sets. Then on 2026-09-08
  `Test-LibraryHooks.ps1` was found asserting its `$routes` list against
  `Get-PlaybookContext.ps1` and the playbook, but never the hook's table against the list -- so a
  route added to the hook and not to the test was asserted by nothing, and
  `Copy-LocalPagesToProject.ps1`, a **gated shared write**, had no playbook served for it at all.
  (That hook and its route check were retired in 1.3.2, ADR-0064; the lesson stands.)
  Whenever a check enumerates a hardcoded list to stand for a table defined elsewhere, derive the
  other side and compare in both directions; a missing entry and a stale entry are different
  faults, and only one of them is loud. **Never a hardcoded count** -- derive both sets.
- **A fixture that SUPPLIES the input proves the code works when given it, never that it arrives.**
  Two hooks have now spent weeks dead on a payload field that was not there, while a suite asserted
  their behaviour correctly the whole time: `Restore-CompactedGuidance.ps1` read `startup_reason`,
  and `Guard-SettingsIntegrity.ps1` — a guard that *refuses* — read `config_source` where the
  payload carries `source`, so it judged no real settings edit between 2026-09-06 and 2026-09-19.
  In both cases the fixture wrote the field itself, so the assertion and the hook agreed with each
  other and both disagreed with the client. Anything crossing a boundary this tree does not control
  is pinned by a CAPTURED sample: `.claude/hooks/payload-contract.json` holds the captures (one
  event, `PostCompact`, is recorded as uncaptured). Its gate check, `hooks.payload-fields-are-captured`,
  retired with the PowerShell hooks (`docs/powershell-inventory.md`) and nothing reads that file
  today, so a hook that reads a new payload field is checked against a real capture by hand before
  it is trusted.
- **A fixture must reach the threshold, or the branch that threshold guards is never executed.** The
  serve ledger caps at twenty sessions and every case in `Test-LibraryHooks.ps1` ran under ten, so
  the trim branch — which was wrong — was reached by nothing for as long as it existed. A fixture's
  CARDINALITY is part of its coverage, not an incidental of how it was written: two items hide a
  truncation where three reveal it, and a cap of N needs N+1.
- **A new Shelf writer must route its manifest.** Its dedicated check, `shelf.writers-route-manifests`,
  retired with the PowerShell writers (`docs/powershell-inventory.md`). A search (`kernel/src/discovery.ts`)
  and the audit (`kernel/src/audit.ts`) still notice a stale manifest on an active local Shelf Book by comparing page digests, but only
  when one of them runs: prove each new writer with its own test against a fixture Shelf, which shows
  the manifest updated. **No Claude-side hook runs in a delegate process**, so that test is what stands
  between a delegated writer and a stale manifest.
- **A check must be run against a FIXTURE as well as against the real tree, and its fixture cases are
  what stop it going vacuous.** Both halves cost a session on 2026-09-09. A new detector was given a
  guard that threw when it matched nothing — right against this repository, and wrong against the
  one-file scratch workspaces `Test-LibraryHelpers` builds, where zero is the correct answer. It
  failed two of that suite's **negative controls**, which is the guard reporting on the fixture's
  shape rather than on the detector; scope a whole-tree assertion to the whole tree
  (`$workspace -ceq (Split-Path -Parent $PSScriptRoot)`). The deeper half: a **count** cannot prove a
  detector still matches anything, because zero is legitimate somewhere. Fixture cases can — plant
  the fault, expect `fail`, and emptying the detector's own match set then turns every positive
  green. Verify that by doing it, not by reasoning about it. And pin **both directions**: the
  positives, and the safe forms that must NOT be flagged, which are what stop the check firing on
  correct code.
- **A value a test plants to look like a secret says so, on its own line:** end that line with
  `// gitleaks:allow (a value this test plants)` (Decision, 2026-11-03). Release preparation scans every changed
  line with gitleaks, and two unmarked values s176 planted stopped release 1.5.4 at `prepare.ps1`, after its proofs.
  Before committing such a test, the commit hook's `tools/staged-secrets.mts` names the rule, file and line.
- **Every line that spawns git names repositoryNeutralEnv( itself.** Self-test section 92 matches each line holding
  `spawnSync('git'` for the literal `repositoryNeutralEnv(`, so an environment built on the line before is refused
  (c106, 2026-11-03).
- **A cut that adds a self-test section adds its claim in the same cut:** a lane section in its lane's
  `kernel/test/lanes/<lane>.covers.json`, and `kernel/test/section-covers.json` only for a section that stays in
  `kernel/test/selftest.ts` (`tools/section-select.mts` refuses a lane section claimed anywhere else). Section 215
  refuses a `selftest.ts` section without its claim and section 1805 a lane section without one (c106 lost a cut
  tier to a Kickoff that split them, 2026-11-03).

## Before you write to durable storage

Every writer for a Book takes **that Book's** lock from `kernel/src/locks.ts` before it reads
or journals prior state, and holds it through commit or through a completed rollback. The lock is
the Book's, not any one helper's — a lock applied to a single writer is not a lock. Journal the
prior body of every page the operation will change and the prior **absence** of every page it will
create, so a rollback deletes rather than resurrects, and verify the rollback by readback.

Anything consequential or destructive takes a preflight, an exact `plan_id`, and one approval. One
exception (ADR-0070): a Shelf page replace is bound to the page it previewed, and the previous text kept.
Check the destination for a collision **before** issuing that `plan_id`: an approval for an
operation already certain to fail is worse than no approval.

A write that provably cannot lose text applies directly. If you find yourself filtering the damage
an "additive" write can do, it is not additive.

## The always-on context surface

`context.always-on-budget` counts every instruction surface that loads in each session: `CLAUDE.md`,
each Skill's frontmatter description, and any rule here without `paths:` frontmatter. It warns at 90%
of either ceiling.

When it binds, move words into a **path-scoped rule** like this one, or into a Skill body. Never into
an `@path` import: imports load at launch, so they move the words out of the count without moving any
of the cost, passing the check while changing nothing.

Note the tradeoff this file accepts: a project-root `CLAUDE.md` is re-injected after a `/compact`,
and a path-scoped rule is not — it reloads the next time a matching file is read. So process guidance
belongs here, and anything that must survive a long session unbroken — the Desk gate, the closed-Book
rule, the approval rule — stays in `CLAUDE.md`.
