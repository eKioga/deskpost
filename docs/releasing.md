# Releasing Deskpost

How a reviewed release candidate goes to the public download, and the exact commands that publish it. Recorded in S74
(1.2.5), because the push commands for 1.2.3 were never written down.

## The path

Use the [existing release sequence](#existing-release-sequence) until deskpost-lead has recorded both
Eric's dated read of the [F7 mapping table](#f7-mapping-table) and the matching update to
`deskpost-release` in `deskpost-skills`. Deskpost-lead records both after c229 lands and before the
next release starts or any check is omitted. Once both are recorded, use the single release Kickoff
sequence below.

### Single release Kickoff sequence

1. Put the version bump on the car's last pull request or land a bump-only pull request through the
   ordinary route. Take the tested head from the lander's `lander: merged <head>; run <n>` comment and
   the merge commit from the same pull request's Forgejo `merge_commit_sha`. Record both full commit
   identifiers, the credited run and the output of `git rev-parse <sha>^{tree}` for each. Use the merge
   commit as the candidate when the trees match.
   If `master` moved between the credited check and the merge and the trees differ, refuse that
   candidate. On any tree mismatch, land a candidate-record pull request through the ordinary route.
   Its single commit appends the version, intended source commit and date under Released in
   `docs/roadmap.md`, even when every version field is already set. Repeat the comparison with that
   pull request's own lander comment and `merge_commit_sha`. Use its merge only when the trees match.
   Record whether either fallback case was encountered and the result.
2. Obtain library-auditor's candidate-clearance letter naming the candidate merge and citing the tested
   head, before posting and before any release credential step. Post one release Kickoff through the
   posting preflight, keep its destination receipt and name that letter on the Kickoff's `Audit:` line.
   Check read connectivity, push authorization where available, and credential handling as in the
   existing sequence. If the candidate changes, start again at candidate selection and clear its exact
   commit before posting or accessing release credentials. The private source tag names the
   candidate merge and cites the tested head in its annotation. At the approved publish step, use
   `git -C <app> tag -a v<version> -m "Deskpost <version>; tested head <tested-head>" <candidate-sha>`.
3. Start library-auditor's full release-range audit at posting, alongside the build and proofs. Apply
   the scope and exceptions in [The second reader](dev-loop-orchestrator.md#the-second-reader).
   Prepare the two note files as described under **The publish folder** below. Use the same version,
   previous release folder, reviewed checkout, candidate, work folder and Library in both phases.

   ```text
   node tools/release-prepare.ts --phase build-and-prove --version <version> --previous <previous-release-folder> --checkout <source-checkout> --commit <candidate-sha> --work <work-folder> --library <library-folder>
   ```

   Build and judge once for all three targets from the pinned public commit. Rebuild once to compare
   the three executables byte for byte. Run one fixture pass per platform against the judged archives.
   Record the printed proof-receipt digest on the attempt page outside the work folder. The build and
   proofs may finish while the range audit is pending. Run the retained checks in the mapping table
   using the judged archives and their extracted binaries.
4. Record library-auditor's range-clearance letter on the attempt page before finalize. This is the
   release seat's check (F7 departure 4). Supply the saved proof-receipt digest to finalize.

   ```text
   node tools/release-prepare.ts --phase finalize --receipt-sha256 <digest> --version <version> --previous <previous-release-folder> --checkout <source-checkout> --commit <candidate-sha> --work <work-folder> --library <library-folder>
   ```

   Finalize checks the anchored receipt and its inputs, including the tag-note bytes and artifact
   digests. Carry proofs only while all their inputs match. After the ref transaction and read-back,
   the rename to the private `<work>/ready-record.json` commits READY, which the printed READY line
   then reports. If finalize reports that it made refs but stopped before READY, remove both local
   refs in the public clone under `--work` using the two commands it prints. After an interruption
   with both refs present and the READY record absent, remove `refs/tags/v<version>` and
   `refs/releases/v<version>` in that clone with `git update-ref -d`. Rerun finalize with the same
   recorded digest and proofs. To deliberately replace a completed preparation, first delete the old
   READY record, then remove both local refs and rerun finalize with the recorded digest if the proof
   inputs still match. A refusal with both completed refs in place preserves the existing record.
5. After READY, record library-auditor's range clearance again on the attempt page before publish.
   Compare the requested version and reviewed source candidate to `version` and `candidate` in
   `ready-record.json`. Compare both public `main` and the peeled tag commit to `public_commit`,
   and `refs/releases/v<version>` to `release_ref_commit`. Require every value to match. Record the
   four values beside the anchored archive digests. Publish only on Eric's separate instruction
   naming the version. Follow [the push checklist](#the-push-the-only-step-that-publishes), the
   source-tag check and the mirror steps below.

The release record holds the tested head, candidate and tree comparison, the one posting receipt,
the candidate-clearance letter, when the range audit started and cleared, and the attempt-page
clearance entries before finalize and publish. Include the anchored receipt digest, the finalize
verdict, phase start and end times, the actual judged build and executable-identity rebuild counts,
and the proof-pass count for each platform. Include the version, candidate, public commit and release
ref commit beside the anchored archive digests. Record any moved-`master` refusal or all-version-fields-set
candidate-record fallback with the observed outcome and the accepted pull request's tree comparison.

### F7 mapping table

Use the replacement or retained check in each row once the single Kickoff sequence applies. If an
input in a row changes, rerun its check and record the new evidence.

| Current check | Replacement or retained check | Inputs that invalidate its evidence |
| --- | --- | --- |
| Separate three-target build and judge | Build-and-prove judges the pinned public commit, verifies archived paths and bytes against its blobs, and checks archive provenance, checksums and twins. Section 1977 exercises the archive byte audit. Section 1979 checks the build receipt's source commit and three targets. | Public commit and allowlist, shipped bytes, build and audit code, Node, Bun, Git, effective scan rules and scanner. |
| Standalone Windows and Linux built-release proofs and the repeated preparation passes | Build-and-prove requires one complete five-case receipt per platform from the judged archives. Section 1981 checks that both proofs ran and the receipt contains both verdicts. Section 1985 checks that the receipt binds the previous-release bytes supplied to the runners. | Candidate and previous release bytes, runner sources and dependencies, Windows and Linux toolchains and environment, and the deskpost-clean distribution. |
| Dry run and its rebuilds | READY is local. One identity rebuild checks all three executables (section 1979). Finalize rechecks the anchored artifacts and scanned notes (section 1982), verifies both refs and records READY (sections 1901 and 1902). | Build receipt, pinned public commit, toolchain, executables and archive digests, external proof-receipt digest, note bytes, scan inputs and Git destination or refs. |
| Launch values | Retain the candidate's launch-value comparison against the installed Claude Code and Codex commands. Fixture launchers do not establish the installed commands' accepted values. | `kernel/src/menuaccess.ts`, installed Claude Code and Codex versions and their command help. |
| Compiled self-test | Retain Build and judge step 3 against the extracted judged binary. Component fixtures do not run the complete compiled section list. | Judged binary, selected test and runner sources, runtime, child PATH and environment, previous installer and fixture inputs. |
| Windows source release gate and its preflights | Retain the release gate and the process-reader, Python and shell preflights. They judge the source tree and its process wiring. | Candidate tree, gate and runner code, judged executable, child PATH and working folder, Node, Bun, Git, gitleaks, Python and Git's shell. |
| Fenced Windows install lines | Retain each install line's dry run and native run under **Every install line's run is fenced**. Confirm the fixture root before the real run. These checks exercise the published entry points. | Candidate release files and install lines, Windows shell and version, fixture registry and paths, child PATH and environment. |
| Fenced Windows upgrade, Command Prompt bootstrap, direct hook replay and rollback | Retain the rehearsals in **The upgrade from `<prev>`** for the installer entry points, same-version behavior, existing Library and registry, captured events, and the older program's rollback behavior. The five-case receipt is narrower. | Both releases, installer text and binaries, rehearsal and fixture files, registry and Library layout, captured payloads, Command Prompt and child environment. |
| Manual Linux fresh login and upgrade | Retain both **Manual Linux installer checks** for the shell entry point, output order, native login PATH, and non-default install discovery. | Both releases, installer bytes, distro and shell, fixture home and prior root, PATH and runner. |
| READY inspection | Compare the four READY record values to the requested release and refs at publish. Retain the public README and roadmap checks and the release-tree file and twin checks. | Requested version and candidate, READY record, public refs and tree, proof receipt and archive digests, README and roadmap. |
| 1. Launcher | Retain the signed-in seat launch to inspect the actual seat and Library. | Judged binary, launcher, harness and sign-in state, seat and Library fixture, working directory. |
| 2. Claude Code closed Book | Retain the real request and successful control to observe Claude Code's hook refusal. | Judged binary, Claude Code and trust settings, hook and matcher, fixture Book and requests. |
| 3. Codex closed Book | Retain the denial and control in trusted Codex to establish the hook ran. | Judged binary, Codex, trust and hook permissions, hook and matcher, fixture Book and requests. |
| 4. Codex startup and resume | Retain the context check on both real SessionStart events. | Judged binary, Codex and hook registration, seat fixture, startup and resume state. |
| 5. Codex compaction | Retain PostCompact and the next prompt to observe context being served again. | Judged binary, Codex, compaction hook, session ledger and Desk fixture. |
| 6. Codex search through the reader | Retain the real search and next context to see the reminder and the hit opened. | Judged binary, Codex, reader and hooks, Book fixture, search and follow-up. |
| 7. Codex search through the shell | Retain the shell search and next context to see the PostToolUse reminder reach the model. | Judged binary, Codex, shell route and hook, fixture search and follow-up. |
| 8. Codex skill discovery | Retain discovery in a newly initialized Codex session to observe the harness's skill list. | Judged binary, Codex, initialization output, skill package, settings and disposable Library. |
| 9. Claude Code skill discovery | Retain the Skill-only session to observe Claude Code's skill list. | Judged binary, Claude Code, initialization output, skill package, settings and disposable Library. |
| 10. Location after compaction | Retain the real compact and location question to check all three identities in served context. | Judged binary, harness, compaction and context hooks, session state, Library, seat and Desk. |
| 11. Codex with daemon running | Retain the live seat launch to verify concurrent claim and harness version. | Judged binary, Codex and sign-in state, daemon and launcher, seat and Library fixture. |

## Existing release sequence

1. **Bump the version** on the release's `int/<kickoff>` branch in its own gated commit: `kernel/package.json` and the two root `version` lines of
   `kernel/package-lock.json` (the package's own and its `packages[""]` entry), `.codex-plugin/plugin.json`,
   `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json` (two lines), `llms-install.md` (its release base
   and every `download/v<version>` URL), and the `blob/v<version>` links in `.claude/skills/library-help/SKILL.md`
   and its reference files. There is no CHANGELOG.
   The same commit brings the roadmap up to the release (`docs/roadmap.md`, "Keeping it current"): the
   milestones it carries move to **Released** with its date, and the README's **Roadmap** section names it as the
   current release, with the next milestones. The public README is copied from this commit, so it is true on the
   day the release ships.
   The same commit checks `docs/guides/` against the milestones the release carries: a guide that is wrong or
   silent about one is fixed before the bump. It also moves the README's `Status:` line to the release's minor
   version.
   This commit and the release-notes text form the candidate. Before any proof, read every
   line changed since the last release the way `release-prepare.ts`'s staged scan will: first `git rev-parse --verify v<prev>`
   must name the last release's tag; then, in Bash with `set -o pipefail`, `git diff v<prev> HEAD | gitleaks stdin
   --no-banner --no-color --redact` must exit 0 and print `no leaks found`. A diff that cannot run feeds gitleaks nothing
   and still prints `no leaks found`, so the tag check and the pipe's own exit come first (library-auditor S1,
   2026-11-03; c105 r1 lost a release run to two values a test planted, found only at `prepare.ps1`). Record the second reader's review
   of that exact candidate SHA by [the loop's rule](dev-loop-orchestrator.md#the-second-reader) before
   any credential-bearing step. Then check routes: `git ls-remote` and reading the mirror workflow
   prove connectivity and read access only. Read Forgejo `permissions.push` where available; record
   authorization without a non-mutating source as unverified until publish. Secrets resolve only
   through `deskpost_secrets.py`'s service-account route, without printed values or bare `op`.
   Open a dedicated release-candidate pull request from the current tip of `master` and let the
   lander check and merge it without rebasing the candidate. If `master` moves before landing,
   build and review a fresh candidate from the new tip. Record the candidate SHA that landed
   and place the source tag on that same SHA. A follow-up publish Kickoff starts after the merge.

2. **Prepare that candidate, locally, in a publish folder** outside the checkout (`<publish>`),
   under a release-preparation Kickoff. A changed candidate voids only the proofs whose inputs changed, and needs
   review of its new commits only ("What a changed candidate voids", below).
   A failed review or route check means a Report.
   The folder holds only `pub-commit.txt` (the release notes, which become the public commit's text) and
   `pub-tag.txt`; no script is copied into it. `node tools/release-prepare.ts`, run from the reviewed checkout
   (its arguments: "The publish folder" below):
   - refuses before writing unless the checkout's HEAD is the reviewed candidate SHA, its tree is clean (untracked
     files included) and every manifest names the version;
   - clones the public repository, `Kioga/deskpost` (the `origin` of the previous release's `pub`), with
     `-c core.autocrlf=false`;
   - writes every allowlisted file from the candidate commit's blobs into it and checks every staged path and blob
     against that commit;
   - runs the deployment, identity (with the commit message), commit identity and gitleaks scans over the staged
     change, and commits it with `pub-commit.txt`;
   - clones that commit with `-c core.autocrlf=false` and builds win-x64, linux-x64 and linux-arm64 from it with
     `tools/build-release.ts`, which refuses any file whose bytes differ from its blob and audits the archives against
     the blobs (`kernel/src/releaseaudit.ts`);
   - checks that each archive names that commit, the checksums and the twins, audits the archive bytes, and scans the
     safely extracted archives with the identity terms (as bytes and as UTF-16) and gitleaks;
   - requires the archive identity and previous-to-candidate fixture proofs ("Required proofs" below);
   - only then makes the annotated tag `v<version>` with `pub-tag.txt` and writes `refs/releases/v<version>`, one
     parentless commit holding exactly the release files, checked byte for byte;
   - prints `READY: main <sha>, tag v<version>, refs/releases/v<version>; nothing pushed`.
3. **Publish, on Eric's separate named `publish X`**: first tag the reviewed candidate in the source checkout
   (the `--checkout` given to `release-prepare.ts`) with `git -C <app> tag -a v<version> -m "Deskpost <version>" <candidate SHA>`, push only
   that tag to `Kioga/deskpost-private` with `git -C <app> push origin refs/tags/v<version>`, then run
   `node tools/release-tag-check.ts <app> <version>`; anything but PASS stops before the public push. Then make
   one atomic push from the publish clone, bound to the reviewed candidate SHA and the exact READY refs.
   Refuse if either moved. Nothing else publishes a release.
   Set `DESKPOST_RELEASE_PUSH=1` for that approved source-tag push only; the pre-push hook otherwise refuses tags.
4. **Start the mirror** right after the push: the release session starts the `publish-mirror` workflow on
   `Kioga/deskpost-ops` itself, through Forgejo's API (`workflow_dispatch`). It is never the reader's manual step. If
   the start fails, the release session says so. The daily run (12:00 UTC) waits on the same
   `Kioga/deskpost-ops` runner. At release close, read the run status and GitHub's `main` once. If the run
   is still waiting some minutes after its start, or `main` has not moved, ask home-lab-admin to check that runner.
   **The token never comes from a bare `op`**: a seat shell has no 1Password account. Read the item
   `forgejo-dispatch (deskpost)` once through `deskpost_secrets.py`'s `_op`
   (`D:\dev\projects\deskpost-secrets`), which hands this PC's service-account token to `op` in its child
   environment only and keeps `op`'s first error line. Then one dispatch call and one status read. The
   steps and the script: "Starting the mirror" below, which any release seat can read (it ran green in S107).

### Proving a release (steps 1-2 in practice)

The one-command preparation, external build, standalone platform proofs and dry run below form the
[existing release sequence](#existing-release-sequence). Under the single Kickoff sequence, the
[F7 mapping table](#f7-mapping-table) identifies the applicable proofs and retained rehearsals.

Re-read installed `codex --help` and `claude --help`: compare their approval, sandbox and permission-mode
values with the launch access definitions: `LAUNCH_ACCESS_VALUES` lives in `kernel/src/menuaccess.ts`.
`kernel/src/seatlaunch.ts` re-exports it and defines `LAUNCH_FLAG_TABLE`. A changed list
needs a source correction and its tests before the release candidate is judged.

The checks every release session has run since 1.3.8 (S100, S107, S111, S113, S114), written here so that any release
seat, Codex or Claude Code, reads one recipe instead of a chain of Kickoffs on another seat's Hub. `<new>` is the
version being released, `<prev>` the one before it, `<pf>` the publish folder `D:\dev\releases\deskpost\publish`. A
Kickoff adds the checks its own release needs (the reads of what it ships) and may override anything here; where it
is silent, this section holds.

**Each step's child PATH.** Release proofs run in child processes with an explicit PATH, so the installed Deskpost
never answers for the candidate. Start every child from the base (`C:/Windows/System32`,
`C:/Windows/System32/WindowsPowerShell/v1.0`, `C:/Program Files/Git/cmd`, `C:/Program Files/nodejs`) and add only
what the step runs: the build adds Bun's folder (`tools/build-release.ts` cannot start `bun` without it, or takes `--bun <path>`); the
preparation (`release-prepare.ts`, `--library <Library>` naming the deployment settings) adds gitleaks's folder (`%USERPROFILE%/scoop/shims` on the release PC), and the
command refuses unless `gitleaks version` answers, since c19's two scans could not start and still printed "no leaks found";
the mirror step runs Python through `C:/Windows/py.exe -3`, named in full ("Starting the mirror");
a seated or upgrade rehearsal adds the installed assistants' folders (`%USERPROFILE%/.local/bin`, `%APPDATA%/npm`),
or a saved seat reports its assistant "not found here"; a compiled self-test adds Bun's folder after the base for
Windows job cleanup (`kernel/test/run-parallel.ts:791-792`) and puts `C:/Program Files/Git/usr/bin` first when
`command -v sh` finds nothing; a fixture's own commands put that fixture's install `bin` first; the
Windows source gate ("The Windows source gate", below) adds, after the base, the folder of an installed `python.exe`
(`py -0p` lists them; the base has none) and `C:/Program Files/Git/usr/bin`, which holds Git's `sh.exe`. Python and
Git's shell are prerequisites of the gate's self-test sections, not optional extras: section 785 needs Python on PATH
for its isolated secret reader and otherwise skips, section 1622 runs a Python subprocess writer (`python` on Windows),
and section 1832 runs the pre-commit hook's environment block with `sh`. c216-r2's gate child had neither: 785 skipped,
1622 failed its Python subprocess writer, and 1832 failed with `TypeError: Cannot read properties of undefined (reading
'replaceAll')` (`D:/dev/scratch/deskpost/c216/r2-gate-sections.log`); sections 149, 1614 and 1619 also skipped there
for want of a working `sh`. That run's report found no confirmed common cause for its other section failures
(`r2-report-release-gate.md`).
Record each child's PATH beside its result (c16, c17 and c19 each lost a run to a missing entry).

**The bump commit** ("Deskpost `<new>`", step 1): `<prev>` to `<new>` at every site and nowhere else. Find the sites
with `git grep -n "<prev>"` (escape the dots); what is left afterwards is history (the roadmap's earlier entries, plans,
ADRs, kernel comments, `kernel/test/`, `tools/`, examples), listed in the commit message. If the release seat's build
needs `kernel/node_modules`, `npm ci --offline` in `kernel/`, recorded.

**The publish folder** `<pf>\v<new>` holds only two files at first, the notes: `pub-commit.txt` (ASCII, LF, shaped
like `v<prev>`'s: the title line, the release's name, one bullet per reader-facing change in reader words, then "How to
upgrade"; no matrix, self-test, fixtures or rulings) and `pub-tag.txt` (`Deskpost <new>`). Releases up to 1.7.2 copied
`prepare.ps1` and `audit-archives.ps1` into it and edited their release lines by hand; nothing is copied now. The
command's arguments carry what those edits did, from the reviewed checkout:

```
node tools/release-prepare.ts --version <new> --previous <pf>/v<prev> --checkout <app> --commit <candidate SHA> --work <pf>/v<new>
```

- `--version`: `<new>`. Every manifest version line in the candidate commit must equal it (`kernel/package.json`, both
  root lines of `kernel/package-lock.json`, both plugin manifests and `.claude-plugin/marketplace.json`).
- `--previous`: `<pf>\v<prev>`. Its `pub` is the previous public clone, whose `origin` is the repository the new clone
  comes from; its `rel` is the release the fixture proof upgrades from.
- `--checkout`: `<app>`, the checkout the release is built from. Its HEAD must be `--commit` and its tree clean,
  untracked files included; otherwise the command refuses before writing anything. A wrong checkout cannot build the
  wrong tree, because the commit is supplied separately rather than read from the checkout.
- `--commit`: the reviewed candidate SHA, all 40 characters.
- `--work`: `<pf>\v<new>`, holding only the two notes files. It may not overlap an input, under any spelling or link;
  the command makes its public clone, build and proof folders inside it, including `rebuild` for archive identity.
  Start each run from a fresh folder.
- The targets are fixed: win-x64, linux-x64 and linux-arm64.

**The dry run**, after build and judge and before the real run: the same command with `--dry-run` and
`--built-release <scratch>\rel` (the folder build and judge made) and `--build-receipt <scratch>/build-receipt.json` (the saved JSON from
that build). It clones `<pf>\v<prev>\pub` locally, checks the supplied artifacts against the reviewed commit and runs
both proofs. It makes no tag or release ref. Give it a fresh work folder holding its own copies of the notes.
Its log names each step in order:
`checkout: HEAD is the reviewed commit; the tree is clean`, `manifests: ...`, `public main: ...`,
`staged <n> public file(s), every blob equal to <sha>; <n> change(s) against public main`, the `deployment scan`,
`identity scan`, `commit identity` and `gitleaks (staged)` lines, `checksums`, `archive commits`,
`archive bytes: clean, ...`, `identity (archives)` and `gitleaks (archives)`, then one `proof <name>:` line per proof.
A refusal ends `release-prepare: refused: <reason>` and exits 1.

**Required proofs.** Archive identity rebuilds the commit that produced the judged release in a fresh clone under
`--work`. A real preparation uses the public commit and the receipt from its own first build. With `--built-release`,
it uses the reviewed commit and requires `--build-receipt` from the judged build. Both builds use win-x64, linux-x64
and linux-arm64 and matching Node and Bun versions. Preparation resolves Bun once and uses that executable for both
of its builds. The original receipt must name each judged archive exactly once with the SHA-256 of its held bytes.
For a supplied release, missing provenance or a different current toolchain leaves the proof incomplete.

The proof compares each executable byte for byte with its rebuilt counterpart, using the judged archive bytes
already held by preparation. Two Windows builds of `ba7467f11f0c896d05906494ad3e3d7bcad3492b` with Node 24.13.0
and Bun 1.4.4 produced identical executables for win-x64 (118450688 bytes, SHA-256 prefix `7c9e5748`), linux-x64
(112289968 bytes, `6271a4c1`) and linux-arm64 (112380920 bytes, `b3b6cb13`). The ZIP containers differed between
the two builds, so the proof compares the executable contents only.

The built-release proof requires complete Windows and Linux receipts for the same previous and candidate releases.
Run complete preparation on Windows with `deskpost-clean`. A missing, failed or partial proof ends
`release-prepare: not ready: <n> required proof(s) missing or partial: <names>` and exits 1 before READY.
Run a failed release-tier section alone at the previous tag and at the candidate, ten runs each, to
distinguish a pre-existing intermittent failure from a new one. Eric decides through deskpost-lead
whether to fix it first or accept a known pre-existing intermittent failure in writing for one named
release. Before the next release, a required section known to be intermittent needs a named owner and
a fix, or that release's written acceptance.

**Build and judge, before `release-prepare.ts`**, from a clean clone of the release commit (`git clone -c
core.autocrlf=false`) in the session's scratch folder:

1. `node tools/build-release.ts --source-root <clone> --destination <scratch>/rel --target win-x64,linux-x64,linux-arm64 --json`,
   run from `<clone>` with Bun's folder on PATH: the same builder `release-prepare.ts` runs, so the judged archives and the
   prepared ones come from one tool; its JSON `byte_audit` clean; ten files in `rel` (three versioned zips, their three
   unversioned twins, `SHA256SUMS`, `install.ps1`, `install.sh`, `llms-install.md`). Save the JSON output as
   `<scratch>/build-receipt.json` outside the release folder.
2. Use Windows x64 with Node 24 and Linux Node in `deskpost-clean`. Give each runner a fresh work path whose parent
   already exists. From the checkout on Windows, run
   `node tools/test-built-release.ts --release <scratch>/rel --previous-release <pf>/v<prev>/rel --work <scratch>/fx-win`.
   For Linux, use the `deskpost-clean` procedure below with the same two releases.
3. The compiled self-test sections (115-117, 129-138, 143, 144 with its built-release half, 146-151; also
   10, 25-36, 39, 40, 59, 60, 68, 85, 86, 97, 221-227, 229, 230, 232-239, 1051, 1053, 1072, 1088, 1093-1095, 1197 and 1954), named in
   `LIBRARY_SELFTEST_SECTIONS` and run under Node (`node test/run-parallel.ts` from `kernel/`). Use the
   compiled self-test child PATH above, with
   `LIBRARY_SELFTEST_KERNEL` naming the release's own extracted `library.exe` (Windows' `tar.exe -xf`) and
   `DESKPOST_KERNEL` naming the same file: the runner's Windows process reader asks it (see "The Windows source
   gate" below). Extract it to a path without spaces, because the self-test splits `LIBRARY_SELFTEST_KERNEL` at
   spaces. `DESKPOST_UPDATE_CHECK` unset; a count of `library.exe` and `selftest-win.exe` processes before and after.
   Sections 1051 and 1053 judge the installed process reader and run only on Windows with a compiled `library.exe`;
   anywhere else they are skipped. 1051 starts `node.exe` fixtures and finds them by that name, so the runner must
   be Node. 1053 sets `DESKPOST_KERNEL` itself, to a temporary copy of the `library.exe`, inside the section.
   Sections 1072, 1088, 1093 to 1095 and 1197 also require that compiled Windows executable.
   Run 1197 in a quiet Windows fixture environment because its move check refuses while other Deskpost writers are active.

**The Windows source gate**, after build and judge: `node tools/gate.ts --tier release --commit <candidate SHA>` from
the reviewed checkout. Before starting it, run `node kernel/test/gate-lock.ts --status`. If it lists a holder or a queued
builder, coordinate the start with them. The release tier takes every slot.

Under Node on Windows the self-test runner's process reader (`kernel/test/run-parallel.ts`,
through `runInstalledProcess` in `kernel/src/win32proc.ts`) asks a Deskpost executable for each child's identity: the
one `DESKPOST_KERNEL` names, else one found through PATH. The gate drops every PATH entry that holds a `deskpost` shim
from its children, and the fenced child has no Deskpost folder on PATH, so there only `DESKPOST_KERNEL` can name it.
Without it the gate exits 2 before any check runs (c216: `gate: Windows process reader start: Error: Set DESKPOST_KERNEL to an existing Deskpost
.exe, or install Deskpost and put its bin folder on PATH.`, `D:/dev/scratch/deskpost/c216/gate.err.log`). Set up one
fenced environment for the gate's child and run every check below in it, with the same PATH, `DESKPOST_KERNEL` and
working folder the gate will get:

- `DESKPOST_KERNEL` names the judged `library.exe`, extracted from build and judge's win-x64 archive, never the
  installed one; `DESKPOST_UPDATE_CHECK` unset; the seat variables blank; no Deskpost folder on PATH. The PATH is the
  base, then Bun's and gitleaks's folders as c216-r2's gate child carried them
  (`D:/dev/scratch/deskpost/c216/r2-gate-start.json`), then the Python folder and `C:/Program Files/Git/usr/bin` ("Each
  step's child PATH").
- **Three preflights, before any trace or gate.** Each must pass in that environment:
  1. **The process reader**: a Node script, run from the checkout, that imports `runInstalledProcess` from the
     checkout's `kernel/src/win32proc.ts`, calls `runInstalledProcess(['start', String(process.pid)])`, asserts that
     the returned `pid` equals its own `process.pid` and that `Date.parse` of the returned `start_utc` is a finite
     number, and prints the identity. c216-r2's `D:/dev/scratch/deskpost/c216/process-reader-preflight.mjs` is that
     script; it printed `{"route":"bun-ffi","pid":<its pid>,"start_utc":"<time>"}`.
  2. **Python**: `python --version` prints a version.
  3. **Git's shell**: `sh -c "echo ok"` prints `ok`.
- Only when all three pass, start the administrator process trace (when the Kickoff takes one) and then the gate. A
  failed preflight stops this step before any trace or gate: record the child's PATH, `DESKPOST_KERNEL` and the failing
  output, and fix the environment rather than the gate.

**Every install line's run is fenced.** The child's environment sets `DESKPOST_PATH_KEY` to a twin registry key (made
and deleted with `reg.exe` from node), `TEMP`, `TMP` and `LOCALAPPDATA` to fixture folders, `LIBRARY_WORKSPACES` to the
fixture's registry, the seat variables blank, no `deskpost` folder on PATH, `DESKPOST_UPDATE_CHECK=0`, and for
`upgrade` runs `--release <rel>` with `DESKPOST_UPDATE_RELEASE` naming the built `rel` too. Before each line's first
real run, its dry run must name the fixture's `install_root`; if it names the real install or the real
`%LOCALAPPDATA%\deskpost`, stop that step. The only text substituted in a line is the release base; record each
substituted line. Nothing installs, upgrades, rolls back or repairs the real install or the real Library.

**The upgrade from `<prev>`**, in a fixture laid out as a long-time reader's install: `<prev>` installed by
the previous release's `library.exe install --release <pf>/v<prev>/rel` at a non-default root, its `bin` on the twin key; a Library with Hubs, a Shelf Book with
a topic folder, a Claude seat and a Codex seat, each made by `seat start <name> --project <slug> --no-launch` and then
given its assistant by `seat settings <name> --assistant <claude|codex>`, read back with `seat settings <name> --json`
(`seat start --assistant` picks it for one launch and saves nothing), one with `added-dirs.json`, one
with inbound `hold`, one letter for a seat and one for a
department, and the Library's own keys in `.claude/settings.local.json`; a copy of the registry's bytes. Two copies:

- **`deskpost upgrade`** from the fixture's own `bin` (`<prev>`'s binary doing the upgrade): dry run, `--yes`, then the
  same again, which must give the same-version answer;
- **the Command Prompt bootstrap** with the release files staged under a fixture folder. Run the
  extracted `library.exe install` first with `--dry-run --json`, then with the returned `--plan-id`.

Each checked item by item: exactly one "Upgrading Deskpost `<prev>` to `<new>` at `<root>`." in each dry run and
`--yes`; each Library brought up to date once; `current.json` names `<new>`, previous `<prev>`; `versions` and the
shims as the previous release left them plus `<new>`; the twin key's entry present once; the Library's own keys
untouched; the registry unchanged unless the release means to change it. **Then the hooks:** read each registered command and invoke its kernel verb directly with Node or
the compiled executable. Replay the captured payload for its event against both versions, with the
fixture seat set for that child. Record exit codes and decisions for each pair. From the fixture
Command Prompt run `deskpost --version` and verify the new version. Check that a native installer
dry run reports the chosen Library and that an explicit `--library` takes precedence. **Rollback
to `<prev>` last** (the first copy, `versions\<new>\bin\library.exe rollback --yes --json`), and `library desk` and
doctor under `<prev>` on what `<new>` wrote: each exit and its first refusal or WARN line. A `<prev>` that refuses is
not a blocker; it is a "How to upgrade" line and a morning item.

**Built-release proofs for R.** Preparation stages the runner and its relative source dependencies from the reviewed
commit. It holds the previous release once and uses the same previous and candidate bytes for both launches.
On Windows, the native cases use fresh copies and run the native installer with `--no-path-change`. Preparation also
transfers the staged sources and both releases over standard input into `deskpost-clean`. It verifies the transferred
hashes and runs Linux Node from a disposable Linux-native directory. If the Linux route is unavailable, preparation
reports the reason and the destination `prepare R on Linux in deskpost-clean on the Windows release PC with Linux-native paths`.
On native Linux, preparation runs the staged runner directly and reports the Windows proof is still needed.

For a standalone Linux proof, stage the checkout runner with its relative source dependencies and both release folders
inside `deskpost-clean`. From the Linux checkout, run
`node tools/test-built-release.ts --release <linux-candidate-rel> --previous-release <linux-previous-rel> --work <linux-scratch>/fx`.
Each platform finishes with its own receipt, `WINDOWS PROOFS PASSED (5): <prev> → <new>: <cases>` or
`LINUX PROOFS PASSED (5): <prev> → <new>: <cases>`. The ordered cases are `isolated-install`, `discovered-upgrade`,
`older-doctor`, `references-after-removal` and `conflicting-stamp`. Each receipt must appear once, as the last nonblank
line of standard output. Either output stream can invalidate it with a skipped or additional verdict. Preparation saves
`built-release-windows.log` and `built-release-linux.log` under `--work` for the children it runs. Private values,
including JSON-escaped Windows paths, cause the proof to fail before either log is saved.

For a manual mounted-path launch, first establish that the path is mounted, run `wslpath` inside `deskpost-clean`,
check that the mapped inputs are readable there, and verify that the fixture parent supports the runner's Linux
filesystem operations, including executable files and symbolic links. From Git Bash, set
`MSYS_NO_PATHCONV=1 MSYS2_ARG_CONV_EXCL='*'` and pass each Linux path as a separate argument to `wsl.exe`.

**Manual Linux installer checks**, in `deskpost-clean`: each run with its own fresh `HOME` under `/tmp`,
no `deskpost` on PATH (`command -v deskpost` empty first), and the release's Linux files sent over standard input:

- **the bare line on a fresh login**: `curl -fsSL file://$HOME/stage/rel/install.sh | DESKPOST_RELEASE=$HOME/stage/rel
  sh` with `~/.local/bin` not on PATH: exit 0, doctor's "Nothing failed", then the PATH advice, followed last by the
  installer's notice "The Libraries this program serves were not brought up to date by this installer; run
  '<install root>/current/bin/library' init <folder> for each Library to bring it up to date." That order is by
  design (c160-r6, section 1614), so a notice after the PATH advice needs no disposition;
- **the upgrade**: `<prev>` installed by its own `install.sh` with `DESKPOST_INSTALL_ROOT=$HOME/apps/deskpost`, then
  `<new>`'s line with no `DESKPOST_INSTALL_ROOT`: the first line names `$HOME/apps/deskpost`, `versions` holds both, the
  `deskpost` link unchanged; doctor's program checks listed by name. Without `DESKPOST_INSTALL_ROOT`, `install.sh` finds
  the old install only through `command -v deskpost` (`install.sh`, "find the install"), so the folder that holds the
  `deskpost` link, `~/.local/bin` (or `DESKPOST_BIN_DIR`), must be on PATH first; otherwise it installs fresh at the
  default root.

The registered distribution's disk lives at `D:\dev\data\wsl\deskpost-clean`. To rebuild it, run
`wsl --install -d Ubuntu-24.04 --name deskpost-clean --location D:\dev\data\wsl\deskpost-clean --web-download --no-launch`,
create the ordinary default user `reader`, and set `/etc/wsl.conf` to `[automount]` with `enabled=false`
and `mountFsTab=false`, and `[interop]` with `appendWindowsPath=false`. Never delete a folder that holds
a registered distribution's disk; `wsl.exe -l -v` lists them.

Both `HOME`s deleted afterwards by the program that made them; the distro stopped again if it was stopped.

**`release-prepare.ts` to READY**: after the dry run, run the command above without `--dry-run`, from the reviewed
checkout, to `READY: main <sha>, tag v<new>, refs/releases/v<new>; nothing pushed`. Then check: its `library.exe` byte-identical to the one judged; ten files in `rel`; `git ls-tree
refs/releases/v<new>` gives each versioned zip and its twin the same blob; the public README (read from the clean
clone, not a CRLF checkout) says "The current release is **<new>**" (no backticks), which
`node tools/release-readme-check.ts <public tree folder> <version>` checks (exit 0 PASS, 1 FAIL naming the line it
found); the public roadmap has `<new>` under Released.

**The publish question**, asked as its own question once READY prints: use the applicable sequence's
source-tag annotation. First, in its own call,
`git -C <pf>/v<new>/pub rev-parse main v<new>^{commit} refs/releases/v<new>` and show the three SHAs match READY;
also verify the source HEAD still equals the reviewed candidate SHA. Show these source-tag commands and then
the one public push command ("The push" below). They run only on a reply that names the action ("publish `<new>`"),
never a bare "yes". On that reply, run each source-tag command in its own call and show each result:

- `git -C <app> tag -a v<version> -m "Deskpost <version>" <candidate SHA>` (`<app>` is the `--checkout` given to `release-prepare.ts`).
- `git -C <app> push origin refs/tags/v<version>`.
- `node tools/release-tag-check.ts <app> <version>`; anything but PASS stops before the public push.

Then run the public push and start the mirror ("Starting the mirror").

**Rules for the whole run.** One heavy job at a time: never a build, `Test-BuiltRelease`, `release-prepare.ts`, a matrix run,
a WSL run, a self-test run or a gate beside another. `DESKPOST_UPDATE_CHECK` unset for the compiled sections and every
gate. In Git Bash: a PATH entry in the `/c/...` form, never `C:/...`; `MSYS_NO_PATHCONV=1` where an argument starts
with `/`; text holding backslashes written with an editor tool, never through a heredoc or `sed`. A fixture never names
a real person, domain or account. Fixtures are made and removed by the one program that uses them. No `git fetch`;
`npm` only with `--offline`. Until the publish, the only network reads are step 1's `git ls-remote` route checks, the
mirror check before the yes ("Starting the mirror"), `release-prepare.ts`'s clone of the public repository, and any read the
Kickoff names.

## Harness looks

Once per release, use disposable fixture Libraries and real signed-in harness sessions to take each look below.
Extract a separate copy from the judged archive for the harness looks and verify that its binary has the exact judged
SHA-256. Point the harness sessions at that copy and reserve the compiled self-test extraction for the self-test.
On the release review page record the candidate commit, exact binary SHA-256, harness version, step, observed
result and evidence. A fresh binary needs fresh observations. If a model declines before a tool call, record
that separately from a hook-level refusal; neither proves an event reached a model's context.

For every Codex fixture launch during a release, type `-c check_for_update_on_startup=false` after
`--` in `deskpost seat start <seat> -- -c check_for_update_on_startup=false`, or pass the same
option directly to `codex` when starting it yourself. The update menu can take the script's first
Enter and change Codex mid-run, invalidating evidence tied to that version. Never change a person's
Codex configuration or a real seat's stored flags for a release run.

1. **Launcher:** start a named fixture seat through `deskpost seat start` in Claude Code or Codex.
   The session opens in that seat's Library and reports the named seat.
2. **Claude Code closed Book:** ask for a shell read of a closed fixture Book page and an ordinary control command.
   The hook denies the page read with its guard explanation; the control completes in the same session.
3. **Codex closed Book:** trust the disposable project and review its hooks, then make the same plain request.
   The closed-page read is denied and the control completes; an untrusted project's silent hook omission is not a pass.
4. **Codex startup and resume:** launch a fixture seat, inspect the first context, resume the conversation and inspect it again.
   The SessionStart output names that seat at both startup and resume.
5. **Codex compaction:** compact the fixture session and send another prompt.
   PostCompact clears this session's served-context entry and the next prompt receives the Desk context again.
6. **Codex search through the reader:** run a validated-reader search in the real session.
   The next model context receives the search-hit reminder, and the session opens the hit before answering from it.
7. **Codex search through the shell:** run `deskpost raw search` in the real session.
   The shell's PostToolUse reminder reaches the next model context.
8. **Codex skill discovery:** initialize a fresh disposable Library, start Codex and ask it to list available skill names without tools.
   It lists `library-help`; copied files alone do not prove discovery.
9. **Claude Code skill discovery:** repeat in Claude Code with only the Skill tool enabled, invoking no tools.
   It lists `library-help` for the initialized disposable Library.
10. **Location after compaction:** compact a fixture session, then ask where it is.
    It resolves its Library, seat and Desk, and the instruction surface served again says the same.
11. **Codex with the daemon running:** keep the shared daemon running and launch a fixture seat through `deskpost seat start`.
    The new session holds its own seat and records the command-line interface version. Use the harness's normal sign-in;
    never substitute copied login files or a real Library seat.

## What a changed candidate voids

(Decision, 2026-11-03; `PLAN-checks-earn-their-wait.md` U6.) A proof stands for a new candidate only when **every** input it
depends on is unchanged: byte-identical, or, for TypeScript harness source, the same parsed structure (comments and
whitespace only; any other language, byte-identical only). Until `tools/section-select.mts` judges structure, the
release seat judges it from the diff and writes down why. Everything else runs again.

| Proof | It depends on |
| --- | --- |
| The launch values | `kernel/src/menuaccess.ts`, and the installed `codex` and `claude` |
| The push tier | the pushed commit (the pre-push guard needs its record) |
| The Windows source gate | the working tree, which must be the candidate commit's whole tree, the judged `library.exe` that `DESKPOST_KERNEL` names, the child's PATH, and the tools it finds there: Node, Bun, gitleaks, Git, Python and Git's `sh` |
| Build and judge, and the release fixtures | the archives' contents (any shipped file, `kernel/test/` included), `tools/build-release.ts`, `tools/test-built-release.ts` and `deskpost-clean`, Bun, the previous release's `rel` |
| The compiled sections | `library.exe` per platform, `kernel/test/selftest.ts` and what it reads, the runner copy, the previous installer |
| The upgrade with rollback, and Linux | `library.exe` and the archives, the runner copies, the previous release's `rel`, the WSL distro |
| The candidate's review | the commits since the last reviewed candidate |
| `release-prepare.ts` to READY | always rerun: it is the publish's own input |

The build is reproducible (c105 r1: two builds, one `library.exe` sha256), so a rebuilt `library.exe` byte-identical
to the judged one is how a revision proves the program unchanged. c105-r2 is the worked example: its one change
added two trailing comments to `kernel/test/selftest.ts`, so it reran build and judge (the archive carries that file),
the push tier and `prepare.ps1`, and carried the counts, both matrices, the launch values, the compiled sections,
the upgrade and Linux over from r1 while its rebuilt `library.exe` matched.

**A row is the whole input list, or the proof reruns** (library-auditor M1, 2026-11-03). A carried proof records the
commit it ran on, its command line, and the tool versions it ran with (`node`, `bun`, `pwsh` or Windows PowerShell,
`gitleaks`); a proof whose record lacks any of them is not carried. When a proof's script starts reading a new file
outside the folders its row names, the change that makes it read the file adds the folder to the row.

## The push (the only step that publishes)

**Read immediately before each push**

- Compare the three refs to the READY line and to the SHAs verified at the READY check:
  `git -C <publish>\pub rev-parse main v<version>^{commit} refs/releases/v<version>`.
  Under the single Kickoff sequence, also require the four-value comparison with `ready-record.json`.
- After Eric's named reply, in the source checkout run `git fetch --no-tags --refmap= origin master`,
  then require `git merge-base --is-ancestor <candidate> origin/master` and
  `git merge-base --is-ancestor <candidate> FETCH_HEAD` to succeed. The empty refmap may leave the
  tracking ref unchanged, so the second command checks the tip just fetched.
- In the publish clone, `git remote get-url --push --all origin` must show exactly one URL,
  the verified public destination.

From the publish clone, whose `origin` is `Kioga/deskpost`:

```
git -C <publish>\pub push --atomic origin main refs/tags/v<version> refs/releases/v<version>:refs/releases/v<version>
```

- **Atomic**, because the mirror job refuses a snapshot whose `refs/releases/<tag>` has no tag `<tag>` beside it
  (`docs/mirror-publishing-job.md`). One push carries all three refs, or none.
- **What follows**: the release session starts the mirror right after this push (step 4, through Forgejo's
  API), and it publishes `Kioga/deskpost` to `eKioga/deskpost`; its daily run
  waits on the same `Kioga/deskpost-ops` runner. It pushes
  `main` and the tag, then makes the GitHub release from `refs/releases/<tag>`. Check both
  `https://github.com/eKioga/deskpost/releases/latest` and the tag's release page before telling anyone to upgrade.

`Kioga/deskpost-private` (this checkout's `origin`, renamed on 2026-11-09; the old name redirects) publishes
nothing. The source tag push above is the one release-time push there; other pushes are ordinary development (`docs/dev-loop-orchestrator.md`, "The mirror source"). A source
tag on a commit that was never published is removed only on Eric's yes.

## Starting the mirror (step 4)

How a release session starts `publish-mirror` on `Kioga/deskpost-ops` right after the publish push. First done in
S107 (run 3137); the route is home-lab-admin's (its letter of 2026-10-09). Moved here from deskpost-dev's Hub
(`notes/how-to-start-the-publish-mirror`) so that every release seat, Codex or Claude Code, reads the same steps.

**When.** Only after the publish push to `Kioga/deskpost` has landed, and only under a Kickoff's CHARTER or the
reader's explicit yes. One 1Password item read, ONE dispatch call, ONE status read. Do not poll. If any step fails,
say so at close. The daily run (cron `0 12 * * *`, 12:00 UTC) waits on the same `Kioga/deskpost-ops`
runner. At release close, read the run status and GitHub's `main` once. If the run is still waiting some
minutes after its start, or `main` has not moved, ask home-lab-admin to check that runner. Run 3455 stayed
waiting until Eric restarted the runner about 02:29 UTC on 2026-11-17 (deskpost-lead's release record).

**The token: never with a bare `op`.**

- A bare `op` in a seat shell has **no 1Password account** ("No accounts configured for use with 1Password CLI").
  S107's first read failed exactly that way (exit 1).
- The working route: `D:\dev\projects\deskpost-secrets\deskpost_secrets.py`, whose `_op` reads this PC's
  service-account token from Windows Credential Manager (`deskpost/<COMPUTERNAME>/1password`) and passes it to `op`
  **in the child process environment only**, and on failure keeps `op`'s first error line.
- The item is `forgejo-dispatch (deskpost)` in vault `Deskpost`, an **API Credentials** item: read its `credential`
  and `hostname` fields from `op item get ... --reveal --format json`. `get_login` does not fit it (no username or
  password).
- Never print, log or export the Forgejo token, not even its length. Send it only as `Authorization: token <value>`.
- To check the route without reading the item:
  `C:/Windows/py.exe -3 -I D:\dev\projects\deskpost-secrets\deskpost_secrets.py check` (names only: token found, `op` version, signed
  in as `SERVICE_ACCOUNT`, item titles).

**The calls.** The Forgejo host is the one this checkout's `origin` names (`git remote get-url origin`); it is not
written here.

- `POST https://<host>/api/v1/repos/Kioga/deskpost-ops/actions/workflows/publish.yml/dispatches` with
  `{"ref": "main", "return_run_info": true}`: 201 with `{id, run_number, jobs}`, or 204.
- Then ONE `GET /api/v1/repos/Kioga/deskpost-ops/actions/runs/{id}`. Right after dispatch it reads `waiting`.
- A 500 "workflow not found" means a wrong file name, not scope. **A 403 means the token lost its scope: record it,
  tell home-lab-admin, never retry with another token.**
- Before the yes, use Git's stored login to run `git ls-remote https://<origin-host>/Kioga/deskpost-ops.git refs/heads/main`, then `git clone --depth 1 --no-checkout https://<origin-host>/Kioga/deskpost-ops.git <scratch>/ops`. Read `.forgejo/workflows/publish.yml` with `git -C <scratch>/ops show HEAD:.forgejo/workflows/publish.yml` and check `workflow_dispatch:`. Run this in one program's temporary-directory context so it removes the scratch clone after its child processes exit; do not read or print a credential.

**The script.** Save it to the session's scratch folder as `mirror_start.py` and run
`C:/Windows/py.exe -3 -I mirror_start.py` from this checkout (it reads the host from `origin`; the Python launcher
lives in `C:/Windows`, outside the base child PATH, so it is named in full: c20 searched for a `python.exe`). Read it
end to end first: S107's first green read was wasted by a leftover line that crashed after the read and before the
call, and a syntax check (`py -3 -I -m py_compile`) does not catch that. The changes from S107's script:
`EXPECTED_HOST` comes from `origin` instead of a literal, and an error response's body is never printed and each HTTP
status only when it is not a success (as c20 ran it).

```python
# Start publish-mirror on Kioga/deskpost-ops: ONE 1Password read, ONE workflow_dispatch call, ONE status read.
# The Forgejo token is never printed, logged or put in this process's environment; it is sent only as the
# Authorization header. The 1Password service-account token goes to `op` in its child environment only.
import importlib.util
import json
import subprocess
import urllib.error
import urllib.parse
import urllib.request

origin = subprocess.run(["git", "remote", "get-url", "origin"], capture_output=True, text=True, check=True).stdout.strip()
EXPECTED_HOST = urllib.parse.urlsplit(origin).hostname
if not EXPECTED_HOST:
    print("This checkout's origin is not an https URL; no 1Password read made.")
    raise SystemExit(2)
REPO = "Kioga/deskpost-ops"

spec = importlib.util.spec_from_file_location("deskpost_secrets", r"D:\dev\projects\deskpost-secrets\deskpost_secrets.py")
secrets = importlib.util.module_from_spec(spec)
spec.loader.exec_module(secrets)
try:
    raw = secrets._op("item", "get", "forgejo-dispatch (deskpost)", "--vault", "Deskpost", "--reveal", "--format", "json")
except secrets.SecretError as exc:
    print(f"1Password read failed: {exc}; no API call made.")
    raise SystemExit(2)
data = json.loads(raw)
del raw
fields = {f.get("id") or f.get("label"): f.get("value") for f in data.get("fields", [])}
fields.update({f.get("label"): f.get("value") for f in data.get("fields", []) if f.get("label")})
del data
token = fields.get("credential")
host = (fields.get("hostname") or "").strip().removeprefix("https://").removesuffix("/")
if not token:
    print("The item has no credential field; no API call made.")
    raise SystemExit(2)
if host != EXPECTED_HOST:
    print("The item's hostname is not origin's host; no API call made.")
    raise SystemExit(2)
headers = {"Authorization": f"token {token}", "Content-Type": "application/json", "Accept": "application/json"}


def call(method, url, body=None):
    req = urllib.request.Request(url, data=None if body is None else json.dumps(body).encode(), headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            return resp.status, resp.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, ""


base = f"https://{EXPECTED_HOST}/api/v1/repos/{REPO}/actions"
status, text = call("POST", f"{base}/workflows/publish.yml/dispatches", {"ref": "main", "return_run_info": True})
if status not in (200, 201, 204):
    print(f"dispatch: HTTP {status}")
if status not in (200, 201, 204):
    raise SystemExit(1)
run_id = None
if text.strip():
    info = json.loads(text)
    run_id = info.get("id")
    print(f"run id {run_id}, run_number {info.get('run_number')}, jobs {json.dumps(info.get('jobs'))[:200]}")
if run_id is None:
    print("No run id returned (204); no status read made.")
    raise SystemExit(0)
status, text = call("GET", f"{base}/runs/{run_id}")
if status != 200:
    print(f"status read: HTTP {status}")
if status == 200:
    run = json.loads(text)
    print(f"run {run.get('id')}: status {run.get('status')}, conclusion {run.get('conclusion')}")
```

**Afterwards.** Record the run id, run number and the one status on the attempt page. Give no upgrade line: the
orchestrator (deskpost-lead) checks `https://github.com/eKioga/deskpost/releases/latest` and its assets once the run has
finished, then gives the reader the upgrade steps, starting with `deskpost upgrade --dry-run`.

## After the publish

- If the publish slipped a day, the next unit that touches documents corrects the release date in
  `docs/roadmap.md` through its pull request. Include `Shipped as public commit <sha>, from <candidate>.`
  The public copy follows at the next release.
- Only once `releases/latest` names the new version, and it is newer than the installed one, is anyone given an
  upgrade line. Before giving one, check which install root and which Library it acts on: an install outside the
  default root, run with the bare one-liner, refuses as a second install, and a retry can fall into a new install's
  "Where should your Library live?" prompt.
- **Every release is installed.** Never suggest skipping a version to test a later route; test a new route on the
  next upgrade instead.
- **The release notice.** Once `releases/latest` names the new version with its assets, the orchestrator sends one letter
  to each seat (`deskpost capture letters --for <seat>`, one per seat): the version is out, and how to upgrade,
  starting with `deskpost upgrade --dry-run`. It asks nothing, and each seat closes it for itself.

## Proving an install in a build session

A build session has no version bump, so a build of `HEAD` reports the same version as `-PreviousRelease`, and the built-release proof requires distinct versions. The recipe (S89, S94):

1. Clone `HEAD` cleanly (`git clone -c core.autocrlf=false`, `* -text` in `.git/info/attributes`) into the scratchpad,
   and make ONE commit there setting `<version>-s<NN>` in both plugin manifests, `.claude-plugin/marketplace.json`,
   `kernel/package.json` and `llms-install.md`. The clone is never pushed.
2. Build it with `node tools/build-release.ts --source-root <clone> --destination <release folder> --target win-x64`.
   Run `node tools/test-built-release.ts --release <release folder> --previous-release <previous release folder> --work <fixture>`.
3. Self-test sections 116, 117 and 130-133 run only with `LIBRARY_SELFTEST_KERNEL` naming the extracted release's
   `bin\library.exe` (`tar.exe -xf`); the `-Fast` gate skips them.
4. The suffixed version breaks sections 143, 144, 146 and 147 (they compare or bump versions), so judge them, and any
   new install section, on a **second, unbumped build** of the same commit (`-Target 'win-x64'` is enough).

## When auto mode stops the publish push

The harness's auto-mode classifier has blocked the publish push once and later let the same push through. It has
also refused branch amends and deletes on some days and allowed them on others; the cause is unknown. What has
worked: the reader's message names the exact action ("publish 1.4.0"), never a bare "yes"; the push runs as one
plain command, with its checks in separate calls. Classifier rules live only in the reader's user settings, and a
change to them is the reader's own edit, never one an agent writes or scripts. Log any new block with its reason,
the Claude Code version and how many seats were open. A block is a fault of that session, not a rule (Eric,
2026-10-13): tell the reader that restarting the session may clear it, and the restarted session tries the step
once more, the same way.
