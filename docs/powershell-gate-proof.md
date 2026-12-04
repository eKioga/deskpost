# Windows proof for gates without PowerShell

Section 1980 audits the gate and release tools for shell launch sites. Sections 1988 and 1989
check the recorder and its parser with isolated fixtures. Installed PowerShell is never used
as a fallback. The recorder fails unexpected launches by name or by absolute path.

A builder can verify selected sections with
`node tools/gate-no-powershell-proof.ts --sections 1980,1988,1989 --evidence <new-folder>`.
A release or cut unit may use the named tier for its full Windows receipt. Evidence lives in
the requested folder, including the launch log, tier summary and exit status.

The optional Windows bootstrap is verified as shipped text. The built-release proof uses
Command Prompt and the native installer on Windows, and the shell installer on Linux.

## Earlier procedure

# Windows gate proof without PowerShell

The commit and cut tiers run through Node. The s224 classification of the original 44 commit-tier checks and the later s224-r2 ledger are prior evidence. Sections 1960–1971 keep the ported checks and their broken-input controls.

The launch audit reads executable sites in `kernel/test` and the TypeScript tools. Section 39 executes the kernel guard and checks registration. Section 625 calls the ported Codex configuration check. Section 754 keeps the parse, conflict and warning assertions against the TypeScript renderer and check. Sections 754, 1962 and 1970 cover the retired `Initialize-CodexLibrary.ps1` comparison. Section 1612 keeps the five escaping and injection vectors and the kernel hook registration assertions after retiring the parser oracle and `CodexBindings.ps1` comparison. The remaining launch sites belong to the two `install.ps1` sections, 132 and 137.

## Run the proof

Run from an isolated Windows checkout with the candidate tree staged against its pinned base. Give each invocation a new evidence folder. A focused run uses the unreachable profile. Each tier runs both profiles. The Windows cut belongs to a separate cut unit. The driver refuses a compiled cut before launch and identifies the release unit as the owner of installer proof for sections 132 and 137.

```text
node tools/gate-no-powershell-proof.ts --self-test
node tools/gate-no-powershell-proof.ts --sections 218,270,1807,1808,1813,1814,1865,1986,1987 --evidence <new-folder>
node tools/gate-no-powershell-proof.ts --tier commit --evidence <new-folder>
node tools/gate-no-powershell-proof.ts --tier cut --evidence <new-folder>
```

The driver saves the installed process reader before filtering the search path. It gives each profile its own homes, Library registry and temporary directory. It inherits an allowlist of tool paths and Windows settings. The launch probes use Windows shell lookup and direct Node spawn. The second profile supplies failing native recorders for all four command spellings, and stores the deliberate validation events separately.

The runtime recorder grants the absolute shell only to section 132 or 137 with the expected installer arguments. It records the script and arguments and rejects other PowerShell launches. The section 132 dot-source case checks the command and its four fixture path variables. Section 137 requires the configured previous installer exactly. A source gate reports section 132's compiled-tree prerequisite and the existing section 137 skip when applicable.

## Read a receipt

Each profile contains the candidate index tree and executable versions in `inputs.json`, the tier output in `gate.log`, the section verdicts in `sections.log`, and the exit status, timing, shell events and installer dispositions in `receipt.json`. The static launch list is in `static-audit.json`. A successful tier shows its real summary with zero failed and zero unexpected PowerShell launches. The static list reports zero absolute launches outside the installer sites.

Windows ownership confirmation reads the candidate processes' start times before and after the list that supplies the parent links. The runner checks the start time again before each individual termination and verifies that the recorded instances exited. When the root has exited, a direct child must also have started before the recorded exit time. If the exit time is unavailable, cleanup leaves unconfirmed processes running and names them in its output. The timestamp can be affected by a wall-clock step during the run or a delay between the process handle closing and the runner receiving the exit event. The final read and `taskkill.exe` still open the process separately. Closing that interval requires a kill-by-handle operation in the kernel.

The required pull request check supplies the Linux evidence. Sections 430, 431 and 434 are Linux-checked by that check.

## c182-r5 Windows evidence

The source candidate was `a956a504d1b8fe43fd69a526e269aaadb6a915e7`. The detached evidence checkout stayed on base `71ac848a74db1ebddc37fdd95938b1dcd678a151` with the entire candidate diff staged and no unstaged changes. The index matched candidate tree `4dada047cb95bb8ad53a321c62c8097f0e90ba50`. The checkout used Node v24.13.0, Git 2.54.0.windows.1, and the installed compiled Deskpost 1.7.2 reader at `D:/dev/Deskpost/current/bin/library.exe` (SHA-256 `e843b62699fd5d44092442036e22332a26d69c8095a390cb46b4b92fde80aa87`). The reader's process list, start and ancestry commands each exited 0.

From the isolated checkout:

```text
node tools/gate-no-powershell-proof.ts --sections 218,270,1807,1808,1813,1814,1865,1986,1987 --evidence D:/dev/scratch/deskpost/c182-r5/windows-cleanup
node tools/gate-no-powershell-proof.ts --sections 1960,1961,1962,1963,1964,1965,1966,1967,1968,1969,1970,1971 --evidence D:/dev/scratch/deskpost/c182-r5/windows-ported-checks
node tools/gate-no-powershell-proof.ts --tier commit --evidence D:/dev/scratch/deskpost/c182-r5/windows-commit
```

The cleanup proof passed nine sections and 196 checks. The ported controls passed 12 sections and 106 checks. Both focused runs exited 0 with zero unexpected PowerShell launches and zero installer invocations.

| Run | Gate exit | Proof exit | Seconds | Summary |
| --- | ---: | ---: | ---: | --- |
| Cleanup, unreachable | 0 | 0 | 112.06 | 9 sections, 196 checks |
| Ported controls, unreachable | 0 | 0 | 5.09 | 12 sections, 106 checks |
| Commit, unreachable | 0 | 0 | 84.90 | commit tier: 1m 25s of 2m 00s. 9 passed, 0 warned, 0 failed, 0 skipped. |
| Commit, recording | 0 | 0 | 72.37 | commit tier: 1m 12s of 2m 00s. 9 passed, 0 warned, 0 failed, 0 skipped. |

Each commit profile selected 26 sections, with 25 passes, 1 section skip, 569 assertions and 1152 sections deferred by the commit budget. The isolated deployment scan ran its structural checks and skipped the configured-value comparison because the checkout had no deployment configuration.

The static census scanned 13 test files and 28 tool files. Its complete list comprises `kernel/test/selftest.ts` lines 11950 and 11976 (section 132) and line 12416 (section 137), all `powershell.exe` installer sites. Each runtime launch list was empty. The recording profile logged eight deliberate probe events, one direct and one shell lookup for each of `powershell`, `powershell.exe`, `pwsh` and `pwsh.exe`. Installer invocations and unexpected PowerShell launches were zero in both commit profiles. Section 132 passed its 14 source assertions and skipped the installer block, which requires a compiled release tree. Section 137 skipped because it requires a compiled release tree and a previous installer.

From `kernel` in the builder checkout, run `node test/run-parallel.ts --require-sections <list> --keep-logs` with `LIBRARY_SELFTEST_SECTIONS` set to the same list. Both temporary-directory variables pointed to the evidence folder. The Windows pins were:

```text
218,240,270,304,309,377,378,433,437,453,460,463,577,579,587,592,648,649,655,656,713,722,751,760,763,769,774,781,787,795,797,808,820,825,1404,1405,1408,1421,1422,1430,1431,1437,1441,1443,1462,1802,1803,1804,1807,1808,1809,1813,1814,1816,1817,1849,1852,1854,1856,1861,1865,1876,1952,1980,1986,1989
```

The first pin run exited 1 after about 111 seconds and 1161 checks. Section 1852 took 2590.4 milliseconds against its 2000-millisecond limit while the cleanup proof ran beside it. The other 65 sections passed. A separate plain runner invocation with `LIBRARY_SELFTEST_SECTIONS=1852` and `--require-sections 1852 --keep-logs` exited 0 with five checks at 425.7 milliseconds for the measured operation.

The Kickoff records that Windows sections 501 and 531 fail at the pinned base and the rebased candidate in the gate's runnable-list fixtures. Sections 1068 and 1069 fail in fixture cleanup with a permission error, and section 1823 fails its duplicate-source diagnostic check. Those five baseline failures belong to `windows-selftest-red-sections`. The required Linux pull request check covers sections 430, 431, 434, 788 and 1875. The separate Windows cut unit owns the cut verdict.

## Windows cut evidence

The detached Windows source checkout used master commit `32ffb3e36c43340ba9fdd9b76eba407eb6f89185` with index tree `7bcc651dd5fd4bbd0dbe8543473fd24cdd1b49a6` and no staged changes. The run used Node v24.13.0, Git 2.54.0.windows.1, and the installed compiled Deskpost 1.7.2 reader at `D:/dev/Deskpost/current/bin/library.exe` (SHA-256 `e843b62699fd5d44092442036e22332a26d69c8095a390cb46b4b92fde80aa87`, checked before and after).

```text
node tools/gate-no-powershell-proof.ts --tier cut --evidence D:/dev/scratch/deskpost/c186/windows-cut
```

### PowerShell unreachable

| Gate exit | Proof exit | Seconds | Summary |
| ---: | ---: | ---: | --- |
| 1 | 1 | 2431.45 | cut tier: 40m 31s of 17m 00s. 11 passed, 1 warned, 1 failed, 2 skipped. |

The kernel self-test recorded 1,139 passing sections, 31 skips, 8 failures and 33,912 checks. Section 132 passed 14 source checks and skipped installer execution because it requires a compiled release tree. Section 137 skipped because it requires a compiled release tree and a previous installer. Both installer invocations and unexpected PowerShell launches were zero.

### PowerShell launch recording

| Gate exit | Proof exit | Seconds | Summary |
| ---: | ---: | ---: | --- |
| 1 | 1 | 2117.92 | cut tier: 35m 16s of 17m 00s. 11 passed, 1 warned, 1 failed, 2 skipped. |

The kernel self-test recorded 1,138 passing sections, 31 skips, 9 failures and 33,909 checks. Section 132 passed 14 source checks and skipped installer execution because it requires a compiled release tree. Section 137 skipped because it requires a compiled release tree and a previous installer. Both installer invocations and unexpected PowerShell launches were zero. The eight deliberate recorder probe events were logged separately.

The static audit scanned 13 test files and 28 tool files. It found zero absolute PowerShell launches and three installer sites in `kernel/test/selftest.ts`, at lines 11950 and 11976 for section 132 and line 12416 for section 137. Both profiles wrote a gate record and warned that they exceeded 17 minutes. The failures came from the kernel self-test.

The pre-cut census found no other gate, self-test or build. A separate self-test overlapped the unreachable profile and was absent by a later sample after the recording profile started. The overlap prevents treating the unreachable timing as a quiet-machine result. Its effect on timing and failures is unknown. The recording profile also exceeded budget. No gate-lock wait appeared in either profile or the individual runs.

### Failed sections run individually

Each failed section ran once from `kernel` with `LIBRARY_SELFTEST_SECTIONS` set to its number and `node test/run-parallel.ts --keep-logs`. Both temporary-directory variables pointed to the run's C: scratch directory. The cut profiles kept their temporary directories on D:.

| Section | Cut profile and failure | Individual result and classification |
| --- | --- | --- |
| 25 | Recording: `EPERM: operation not permitted, rename` while replacing `holder-attempt.json`. | Passed, 20 checks. Cause unverified. |
| 501 | Both: `gate lost the Linux-skipped refusal`. The fixture reader rejected sections 825 and 830 as outside the frozen legacy numbers. | Known failure. `gate lost the Linux-skipped refusal`. |
| 510 | Both: `the fixture disk made no 8.3 short name for longhubname-510`. | Passed, 30 checks. The fixture created a short name on C:. |
| 531 | Both: `gate did not print the runnable list 8,155`. The fixture reader rejected sections 825 and 830 as outside the frozen legacy numbers. | Known failure. `gate did not print the runnable list 8,155`. |
| 591 | Recording: `existing waiter did not reprint a changed queue`. | Passed, 37 checks. Cause unverified. |
| 1068 | Both: `EPERM, Permission denied` in `w51-default-grants` fixture cleanup. | Known failure. `EPERM, Permission denied` in the same fixture cleanup. |
| 1069 | Both: `EPERM, Permission denied` in `w51-default-grants` fixture cleanup. | Known failure. `EPERM, Permission denied` in the same fixture cleanup. |
| 1823 | Both: `duplicate source refused naming number and both files`. | Known failure. `duplicate source refused naming number and both files`. |
| 1852 | Unreachable: `ten staged files checked under two seconds: 2433.7740999999996`. | Passed, 5 checks. Cause unverified. |
| 1867 | Both: `reader 1 reports and ignores the unrelated executable`; the same assertion failed for readers 2 and 3. | New individual failure at this master baseline. The same three reader assertions failed. |

The required Linux pull request check and the compiled installer proof are handled by the queued lander and release unit, respectively.

## c195 Windows cut evidence

The detached Windows source checkout used master commit `34177beed9f9da32b9dddf02f5476f5f4551a901` with index tree `28ca15a966164eb9f9384a0191af20a6c2aac4ce` and no staged changes. It used Node v24.13.0, Git 2.54.0.windows.1, and the installed compiled Deskpost 1.7.2 reader at `D:/dev/Deskpost/current/bin/library.exe` (SHA-256 `e843b62699fd5d44092442036e22332a26d69c8095a390cb46b4b92fde80aa87`, matched before and after).

```text
node tools/gate-no-powershell-proof.ts --tier cut --evidence C:/dev/scratch/deskpost/c195/windows-cut
```

### PowerShell unreachable

| Gate exit | Proof exit | Seconds | Summary |
| ---: | ---: | ---: | --- |
| 1 | 1 | 2716.07 | cut tier: 45m 15s of 17m 00s. 11 passed, 1 warned, 1 failed, 2 skipped. |

The gate reported `exceeded its limit of 2700s` for the kernel self-test. The retained section log contains 1,154 passes, 31 skips, 2 failures and 34,843 checks, including the timings below. The gate summary matches its receipt.

### PowerShell launch recording

| Gate exit | Proof exit | Seconds | Summary |
| ---: | ---: | ---: | --- |
| 1 | 1 | 2312.97 | cut tier: 38m 32s of 17m 00s. 11 passed, 1 warned, 1 failed, 2 skipped. |

The kernel self-test logged 1,155 passes, 31 skips, 1 failure and 34,868 checks. The gate summary matches its receipt. The recorder logged eight deliberate probe events separately from the cut.

Both profiles exceeded the 17-minute tier budget. Neither gate log recorded a lock wait. Both profiles recorded zero unexpected PowerShell launches and zero installer invocations. Section 132 passed 14 source checks and skipped installer execution because it requires a compiled release tree. Section 137 skipped because it requires a compiled release tree and a previous installer. Section 510 passed all 30 checks in both profiles with the temporary directories on C:.

The static audit scanned 13 test files and 30 tool files. It found zero absolute PowerShell launches and three installer launch sites in `kernel/test/selftest.ts`, at lines 12143 and 12169 for section 132 and line 12609 for section 137.

### Process census

The pre-cut census found no other gate, self-test or build running. An unrelated workload overlapped the unreachable profile. The samples found no competing gate, self-test or build during the recording profile. The effect of the overlap on cut timing and failures is unknown.

### Failed sections run individually

Each failed section ran once from `kernel` with `LIBRARY_SELFTEST_SECTIONS` set to its number and `node test/run-parallel.ts --keep-logs`. The temporary directory was on C:. The plain runner used normal executable lookup and ran without the launch recorder.

| Section | Cut profile and failing line | Individual result and classification |
| --- | --- | --- |
| 113 | Unreachable: `section 113: FAIL 0 checks 2.340s exit 1: no verdict`. The child output file was empty. | Passed alone, 24 checks. Cause unverified. |
| 591 | Both: `existing waiter did not reprint a changed queue` and `holder change not reprinted while the other waiter stayed blocked`. The cut recorded 119.152 seconds unreachable and 101.471 seconds recording. | Passed alone, 37 checks. Cause unverified. |

## U4: Windows runtime matrix

Run c210, 2026-11-30 Pacific. Tested commit `7ee3d4ec8bfb675dff0342d22d9cc67dcde0fc99`. Tools were Node 24.13.0, Bun 1.4.4, npm 11.18.0 and Git 2.54.0.windows.1. The checkout failed the release byte audit on line endings. A detached scratch clone at the same commit with `core.autocrlf=false` and clone-local `* -text` passed the byte audit. The extracted release metadata names the tested commit. Its version output reports Deskpost 1.7.2, `compiled: true` and the extracted program root. The archive SHA-256 is `13100d08ce3faec3c82d32be777a2688c43d905733558e1b222c829b21903a14`. The executable SHA-256 is `0138f8164cd702a8037a1453a7a1424af555a596e05cfea20427faf05760cb0b`. See `build-checkout.log`, `build-scratch.log`, `release-hashes.txt`, `version.txt` and `byte-audit.json` under `D:/dev/scratch/deskpost/c210/`.

The matrix used four disposable Windows Sandbox workspaces with isolated homes and a fixture registry. Each Basic Memory workspace had an initial local init, then a marker converted to Basic Memory, a loopback fixture endpoint and the four registration files removed before the measured init. The same measured init supplies both harness cells for a given workspace. Commands below omit the workspace and fixture registry arguments. All six invocations also used `--json` and exited zero. Receipts are relative to `D:/dev/scratch/deskpost/c210/`.

| Cell | Command | Registrations seen | PowerShell launches | Result | Receipt file |
| --- | --- | --- | --- | --- | --- |
| Source local, Claude | `node kernel/src/cli.ts init` | 12 hooks and reader | 0 | Pass | `sandbox-output/native/source-local-claude-receipt.json` |
| Source local, Codex | `node kernel/src/cli.ts init` | 13 hooks in both command fields and reader | 0 | Pass | `sandbox-output/native/source-local-codex-receipt.json` |
| Source Basic Memory, Claude | `node kernel/src/cli.ts init` | 12 hooks and reader | 0 setup, 0 measured | Pass | `sandbox-output/native/source-basic-memory-claude-receipt.json` |
| Source Basic Memory, Codex | `node kernel/src/cli.ts init` | 13 hooks in both command fields and reader | 0 setup, 0 measured | Pass | `sandbox-output/native/source-basic-memory-codex-receipt.json` |
| Compiled local, Claude | `bin/library.exe init` | 12 hooks and reader | 0 | Pass | `sandbox-output/native/compiled-local-claude-receipt.json` |
| Compiled local, Codex | `bin/library.exe init` | 13 hooks in both command fields and reader | 0 | Pass | `sandbox-output/native/compiled-local-codex-receipt.json` |
| Compiled Basic Memory, Claude | `bin/library.exe init` | 12 hooks and reader | 0 setup, 0 measured | Pass | `sandbox-output/native/compiled-basic-memory-claude-receipt.json` |
| Compiled Basic Memory, Codex | `bin/library.exe init` | 13 hooks in both command fields and reader | 0 setup, 0 measured | Pass | `sandbox-output/native/compiled-basic-memory-codex-receipt.json` |

The registration check compared the marker backend and every hook's event, matcher and verb against the pinned settings and template. It checked both Codex command fields, the source entry point or extracted kernel path, and each reader's exact `mcp serve --state-directory <workspace>/.claude` arguments. The command and argument check found zero PowerShell executable names, `.ps1` paths and retired reader adapter names. The raw registration files are saved beside the receipts.

Process Monitor was unavailable, and host Windows Event Tracing refused access. In Windows Sandbox, `logman.exe` enabled the `Microsoft-Windows-Kernel-Process` process provider before each init. The trace counted process starts by parent process identifier and sequence number, including launches by absolute path. The launcher's recorded command and process identifier were matched to the process identifier and absolute image path in each trace. Each of the six traces lost zero events, and the only descendant in each was `conhost.exe`. A separate trace of `powershell.exe -NoProfile -Command '$PSVersionTable.PSVersion'` recorded the expected PowerShell start. See `sandbox-output/native/trace-summary.json` for the command and tree receipts and the adjacent event trace files. This measures processes started during init. Codex's later `commandWindows` hook execution belongs to the harness. The host unreachable and recording profiles also found zero launches through their filtered search path and source Node interception. The Windows Sandbox traces cover native descendants that these host profiles can miss. See `manual-unreachable/node-or-path-launch-events.json` and `manual-recording/node-or-path-launch-events.json` for the host results. Section 1645 passed 27 checks with zero skips in both forms. See `sandbox-output/sections/section-1645-source.json` and `sandbox-output/sections/section-1645-compiled.json`. Both ran in the same Windows Sandbox and fixture environment as the traced inits. The isolated host runs also passed, including the focused driver at `gate-focused-1645/unreachable/receipt.json`.

Section 1640 passed nine checks in both forms. The registered reader returned the exact fixture page body and its SHA-256, returned the page and phrase through search, and exited cleanly. The source receipt is `sandbox-output/sections/section-1640-source.json`, with the registered reader command in `sandbox-output/sections/section-1640-source-worker.log`. The compiled receipt and registered reader command are in `sandbox-output/sections/section-1640-compiled.json`. Both ran in the same Windows Sandbox and fixture environment as the traced inits.

The compiled move passed seven checks with exit zero and zero skips. Section 1197 ran in Windows Sandbox with PowerShell and PowerShell Core unreachable on the search path. It applied the move and read back the destination Desk, seat, Library identifier and fixture bytes. `sandbox-output/section1197.log` records the command, pinned source commit, source archive hash and guest executable hash. See `sandbox-output/section1197.exit.txt` for the exit status.

## U3: release parity

**Verdict: matched.** Run c202 on 2026-11-29T15:14-08:00. Both builders at `ba7467f11f0c896d05906494ad3e3d7bcad3492b` built the same detached, line-ending-preserving source at `v1.7.0` (`dec2c2fbb70f8f14326365b8e3b2fd6f83c5b2e6`). Targets were `win-x64`, `linux-x64` and `linux-arm64`. Both builds used Bun 1.4.4 on Windows. The old driver used Windows PowerShell 5.1.26100.9818 and the new driver used Node.js 24.13.0.

Evidence is under `D:/dev/scratch/deskpost/c202/`. The old and new builders wrote to empty `old/` and `new/` destinations. Their complete output is in `tag-old.log` and `tag-new.log`, respectively. The PowerShell command binds the three targets as one array.

```powershell
powershell.exe -NoProfile -Command "& 'tools/Build-KernelRelease.ps1' -SourceRoot 'D:/dev/scratch/deskpost/c202/src' -Destination 'D:/dev/scratch/deskpost/c202/old' -Target @('win-x64','linux-x64','linux-arm64') -Json"
node tools/build-release.ts --source-root D:/dev/scratch/deskpost/c202/src --destination D:/dev/scratch/deskpost/c202/new --target win-x64,linux-x64,linux-arm64 --json
```

Both commands exited 0. The comparison used each archive's extracted tree and central directory, with executable bits taken from the entry's external attributes. A direct byte-by-byte check confirmed all 504 extracted files in each of the six archive pairs (tree-bytes.txt). The comparison included both metadata files whole. Neither carries a build timestamp. Each build's checksums were verified against its own archives. The archive bytes themselves were outside the comparison.

```text
old SHA256SUMS/deskpost-1.7.0-win-x64.zip: equal
old SHA256SUMS/deskpost-1.7.0-linux-x64.zip: equal
old SHA256SUMS/deskpost-1.7.0-linux-arm64.zip: equal
old SHA256SUMS/deskpost-win-x64.zip: equal
old SHA256SUMS/deskpost-linux-x64.zip: equal
old SHA256SUMS/deskpost-linux-arm64.zip: equal
old SHA256SUMS coverage: equal
new SHA256SUMS/deskpost-1.7.0-win-x64.zip: equal
new SHA256SUMS/deskpost-1.7.0-linux-x64.zip: equal
new SHA256SUMS/deskpost-1.7.0-linux-arm64.zip: equal
new SHA256SUMS/deskpost-win-x64.zip: equal
new SHA256SUMS/deskpost-linux-x64.zip: equal
new SHA256SUMS/deskpost-linux-arm64.zip: equal
new SHA256SUMS coverage: equal
deskpost-1.7.0-win-x64.zip central directory names and order: equal
deskpost-1.7.0-win-x64.zip uncompressed sizes: equal
deskpost-1.7.0-win-x64.zip executable attributes: equal
deskpost-1.7.0-win-x64.zip uncompressed content SHA-256: equal
deskpost-1.7.0-win-x64.zip staged tree paths: equal
deskpost-1.7.0-win-x64.zip staged tree file bytes: equal
deskpost-1.7.0-win-x64.zip release.json: equal
deskpost-1.7.0-win-x64.zip .inventory.json: equal
deskpost-win-x64.zip central directory names and order: equal
deskpost-win-x64.zip uncompressed sizes: equal
deskpost-win-x64.zip executable attributes: equal
deskpost-win-x64.zip uncompressed content SHA-256: equal
deskpost-win-x64.zip staged tree paths: equal
deskpost-win-x64.zip staged tree file bytes: equal
deskpost-win-x64.zip release.json: equal
deskpost-win-x64.zip .inventory.json: equal
deskpost-1.7.0-linux-x64.zip central directory names and order: equal
deskpost-1.7.0-linux-x64.zip uncompressed sizes: equal
deskpost-1.7.0-linux-x64.zip executable attributes: equal
deskpost-1.7.0-linux-x64.zip uncompressed content SHA-256: equal
deskpost-1.7.0-linux-x64.zip staged tree paths: equal
deskpost-1.7.0-linux-x64.zip staged tree file bytes: equal
deskpost-1.7.0-linux-x64.zip release.json: equal
deskpost-1.7.0-linux-x64.zip .inventory.json: equal
deskpost-linux-x64.zip central directory names and order: equal
deskpost-linux-x64.zip uncompressed sizes: equal
deskpost-linux-x64.zip executable attributes: equal
deskpost-linux-x64.zip uncompressed content SHA-256: equal
deskpost-linux-x64.zip staged tree paths: equal
deskpost-linux-x64.zip staged tree file bytes: equal
deskpost-linux-x64.zip release.json: equal
deskpost-linux-x64.zip .inventory.json: equal
deskpost-1.7.0-linux-arm64.zip central directory names and order: equal
deskpost-1.7.0-linux-arm64.zip uncompressed sizes: equal
deskpost-1.7.0-linux-arm64.zip executable attributes: equal
deskpost-1.7.0-linux-arm64.zip uncompressed content SHA-256: equal
deskpost-1.7.0-linux-arm64.zip staged tree paths: equal
deskpost-1.7.0-linux-arm64.zip staged tree file bytes: equal
deskpost-1.7.0-linux-arm64.zip release.json: equal
deskpost-1.7.0-linux-arm64.zip .inventory.json: equal
deskpost-linux-arm64.zip central directory names and order: equal
deskpost-linux-arm64.zip uncompressed sizes: equal
deskpost-linux-arm64.zip executable attributes: equal
deskpost-linux-arm64.zip uncompressed content SHA-256: equal
deskpost-linux-arm64.zip staged tree paths: equal
deskpost-linux-arm64.zip staged tree file bytes: equal
deskpost-linux-arm64.zip release.json: equal
deskpost-linux-arm64.zip .inventory.json: equal
```

**Windows: 0 cases.** The built-release test driver requires a Linux host. The Linux cases and their negative controls are deferred.

| Built-release case | Disposition |
| --- | --- |
| `isolated-install` | Deferred to Linux |
| `discovered-upgrade` | Deferred to Linux |
| `older-doctor` | Deferred to Linux |
| `references-after-removal` | Deferred to Linux |
| `conflicting-stamp` | Deferred to Linux |

## U3: Linux built-release proof

**2026-11-30 UTC, Workshop Linux x64. Verdict: partial.** The tooling was pinned to
`2810d5d13fa3a512b92b7cccd3d3ec84575743e8`. Both builds used target
`linux-x64` with Git 2.53.0, Node v24.22.3 and Bun 1.4.4. The Node
`import.meta.main` check passed. The runner's system PATH had `sha256sum`,
`unzip` and `python3`, with no system `deskpost` or `library`.
Bun was installed under the evidence directory and placed on PATH for the builds.

| Input | Source commit | Host archive | SHA-256 for host archive and unversioned twin |
| --- | --- | --- | --- |
| `v1.7.0` | `dec2c2fbb70f8f14326365b8e3b2fd6f83c5b2e6` | `deskpost-1.7.0-linux-x64.zip` | `ca723135c7b9c34adc2c17e5d7948cf59573ef6cca577ca0fd2c7c6fed2ee8f4` |
| `v1.7.2` | `eea84f7090a8f95483abc047580d38e0b3092b5e` | `deskpost-1.7.2-linux-x64.zip` | `b168344dd5e06e37b63850d23b475c285389a48ddc6958f918ec316af95170f4` |

The tags were peeled and verified before checkout. Each scratch clone set
`core.autocrlf=false` and used `* -text` in its clone-local attributes before
checking out its tag detached. Both builds exited 0, reported clean byte audits against their source commits, and emitted `install.sh`, `SHA256SUMS`, the host archive and the unversioned twin. `sha256sum -c SHA256SUMS` exited 0 in each release folder.

Commands ran at the repository root except for the offline command, which
ran from `kernel/` after `npm ci` (exit 0). The initial builds under the default home emitted checksum-valid archives, but their
post-build identity audits exceeded 30 minutes and were stopped (exit 143
each). The repeat builds used a disposable home without identity term files.
Their clean byte audits establish commit parity for these proof fixtures.
The identity scan in `kernel/src/releaseaudit.ts` was skipped on the repeat
builds. The compiled binary’s build-path check used the disposable home as
its home-path input.

The path abbreviation below stands
for the evidence directory used in every command.

```sh
proof=/config/dev/deskpost/w74-notes
env -u USERPROFILE HOME="$proof/audit-home" node tools/build-release.ts --source-root "$proof/src-a" --destination "$proof/byte-rel-a" --target linux-x64 --json
env -u USERPROFILE HOME="$proof/audit-home" node tools/build-release.ts --source-root "$proof/src-b" --destination "$proof/byte-rel-b" --target linux-x64 --json
node tools/test-built-release.ts --previous-release "$proof/byte-rel-a" --release "$proof/byte-rel-b" --work "$proof/byte-linux-proof"
env -u LIBRARY_SELFTEST_KERNEL TMPDIR="$proof/tmp" LIBRARY_SELFTEST_SECTIONS=1975 node test/run-parallel.ts --split-serial --keep-logs --require-sections 1975
```

Historical runner exit 0. The historical run printed `LINUX PROOFS PASSED (5): 1.7.0 → 1.7.2`. Section 1975 exited 0.

| Case | Historical release result | Broken candidate copy result |
| --- | --- | --- |
| `isolated-install` | PASS | Unrun. The installer wrapper first executes during discovery, where its forced nonzero exit stopped the runner. The first case passed. Runner exit 1. |
| `discovered-upgrade` | PASS | Controlled. The wrapper altered the discovery message after a successful install. The runner reported `installer did not discover the fixture root`. Runner exit 1. |
| `older-doctor` | PASS | Controlled. The wrapper changed the B marker after rollback. The runner reported `rollback changed the B workspace marker before A doctor`. Runner exit 1. |
| `references-after-removal` | PASS | Controlled. The wrapper changed the inactive A stamp on the second upgrade. The runner reported `wrong inactive archive stamp` before removing A. Runner exit 1. |
| `conflicting-stamp` | PASS | Controlled. On the last call, the wrapper exited nonzero without the expected diagnostic. The runner reported `installer must refuse the conflicting archive stamp`. Runner exit 1. Section 1975 covers the separate zero-exit control. |

The five candidate-copy commands used the same runner and `byte-rel-a`, with
`--release "$proof/byte-control-$case_name" --work "$proof/byte-work-$case_name"`.
The scratch-only `run-byte-controls.sh` records the commands and installer
mutations. Each candidate archive and its checksum stayed intact. All five
copies replaced only the candidate installer with a wrapper around the
original, with mutations confined to its disposable fixture.

Section 1975 passed seven checks offline. It rejected simulated registration
and reference defects, altered hook bytes and rollback marker, doctor failures,
a stamp refusal paired with a zero exit, and an incomplete case list.
The historical installer’s conflicting-stamp call refused the modified stamp, preserved the active record, and left the active installation valid.
The offline tests and the real installer's stamp refusal are separate evidence
from the five broken candidate copies above.

### New findings

- The pinned checkout declares `1.7.2` but uses Node for nine Claude hook
  launches that used PowerShell in the shipped `v1.7.2` tag. The historical
  exception in `tools/test-built-release.ts` permits the intervening checkpoint
  registrations for the two tags. The launch conversion requires the shipped
  `1.7.2` predecessor and a candidate with a greater version core. Comparing
  `v1.7.0` with a build of the pinned checkout would fail roster comparison
  before the first case. Calling the pinned comparison on the source rosters
  confirmed that the two tags compare successfully and that the pinned checkout
  is rejected at the Claude PreToolUse command (expected `powershell.exe`,
  found `node`). See `pinned-roster.{log,exit}`.
- A candidate-only copy cannot break `isolated-install` at its own case. The runner reads candidate metadata before starting any case, then completes the isolated install and initial Library creation using release A alone. This control remains unrun and U3 item 5 remains open.

Evidence is under `/config/dev/deskpost/w74-notes/`, with
`host.log`, `system-path.log`, `sources.log`, `byte-build-{a,b}.{log,exit}`,
`byte-checksums-{a,b}.log`, `byte-linux-proof.{log,exit}`,
`section-1975.{log,exit}`, and `byte-control-<case>.{log,exit}`.

The initial build logs and exit statuses are `build-{a,b}.{log,exit}`.

### 2026-11-30 update: isolated candidate install

Tooling head `f3bb24b324c3b689e1b4235fc0356cb440a6633c`; target `linux-x64` (Node 24.22.3).
The real pair reused the byte-audited w74 builds of
`dec2c2fbb70f8f14326365b8e3b2fd6f83c5b2e6` (1.7.0) and
`eea84f7090a8f95483abc047580d38e0b3092b5e` (1.7.2). Both passed
`sha256sum -c SHA256SUMS` and their loose installers matched the pinned
`install.sh` bytes. See `checksums-{a,b}.log` and `inputs.log` under
`/config/dev/deskpost/w75-notes/`.

From the repository root, the real pair ran with a fresh work folder and
exited 0. From `kernel/`, the focused self-test exited 0 with seven checks.

```sh
proof=/config/dev/deskpost/w75-notes
prior=/config/dev/deskpost/w74-notes
node tools/test-built-release.ts --previous-release "$prior/byte-rel-a" --release "$prior/byte-rel-b" --work "$proof/work-committed-real"
bash "$proof/run-committed-controls.sh"
# From kernel/
env -u LIBRARY_SELFTEST_KERNEL TMPDIR="$proof/tmp" LIBRARY_SELFTEST_SECTIONS=1975 node test/run-parallel.ts --split-serial --keep-logs --require-sections 1975
```

```text
LINUX PROOFS PASSED (5): 1.7.0 → 1.7.2: isolated-install, discovered-upgrade, older-doctor, references-after-removal, conflicting-stamp
```

| Case | Real pair | Broken candidate copy |
| --- | --- | --- |
| `isolated-install` | PASS | Exit 1 after 0 earlier PASS lines. `isolated-install: candidate 1.7.2: candidate install failed`. |
| `discovered-upgrade` | PASS | Exit 1 after 1 earlier PASS lines. `installer did not discover the fixture root`. |
| `older-doctor` | PASS | Exit 1 after 2 earlier PASS lines. `rollback changed the B workspace marker before A doctor`. |
| `references-after-removal` | PASS | Exit 1 after 3 earlier PASS lines. `wrong inactive archive stamp`. |
| `conflicting-stamp` | PASS | Exit 1 after 4 earlier PASS lines. `installer must refuse the conflicting archive stamp`. |

Each control used its own candidate copy and fresh work folder. The first
wrapper rejects an explicit fresh-install root. The other four wrappers let
that call through without incrementing their counters. Calls 1 through 4 in
the shared fixture still target discovery, rollback, the second upgrade and
the stamp refusal respectively.

Evidence under the same folder includes `committed-real.{log,exit}`,
`committed-control-<case>.{log,exit}`, and `section-1975.{log,exit}`.
**U3 item 5 Linux verdict: complete.** All five cases passed on the real pair
and each control stopped at its own case.

### 2026-11-30 Windows update: native first installs and five controls

Runner commit `12ca2bdc76420eae8a1aedf2d508fe21695b76ee`. The release pair
used the TypeScript builder at `aa3a39b6e4a4587524ee3e77ca8a1ba772428b2d`.
Windows x64 (10.0.26300), Node 24.13.0, Bun 1.4.4, Windows PowerShell
5.1.26100.9818. The historical sources match the Linux receipt above.
Both builds exited 0 with no uncommitted paths and a clean byte audit.

| Release | Pinned source | SHA-256 of versioned Windows ZIP and its unversioned twin | Loose `install.ps1` SHA-256 |
| --- | --- | --- | --- |
| 1.7.0 | `dec2c2fbb70f8f14326365b8e3b2fd6f83c5b2e6` | `b5c4357bd913fbfd1cbe1871174a86b4579c06b2a0191f04da4a0fc7ad85ac62` | `5cf815820e703a2a54765540d97744cde6626e92943fa579314995795cc1d1c3` |
| 1.7.2 | `eea84f7090a8f95483abc047580d38e0b3092b5e` | `6eacce02ebbcf02e3dd105ae593cdabd0ec2320e99f171c15a7c2f4fbe5a4281` | `5cf815820e703a2a54765540d97744cde6626e92943fa579314995795cc1d1c3` |

Both ZIPs per release matched `SHA256SUMS` and each loose installer
matched the pinned source bytes. The installer is identical at both source
commits. The base runner exited 0 on this
pair. Its first checkpoint covered only the 1.7.0 install.

From the tooling checkout, the new runner exited 0. Before the first
`PASS`, it validated and initialized 1.7.0 at `fx-real/program` and
1.7.2 at `fx-real/isolated-candidate/program`.

```text
node tools/test-built-release.ts --previous-release D:/dev/scratch/deskpost/c206/rel-a --release D:/dev/scratch/deskpost/c206/rel-b --work D:/dev/scratch/deskpost/c206/fx-real
WINDOWS PROOFS PASSED (5): 1.7.0 → 1.7.2: isolated-install, discovered-upgrade, older-doctor, references-after-removal, conflicting-stamp
```

| Case | Real pair | Broken candidate copy |
| --- | --- | --- |
| `isolated-install` | PASS | Exit 1 before any PASS. `isolated-install: candidate 1.7.2: candidate install failed`. |
| `discovered-upgrade` | PASS | Exit 1 after `isolated-install`. `installer did not plan the expected fixture root and release`. |
| `older-doctor` | PASS | Exit 1 after `discovered-upgrade`. `rollback changed the B workspace marker before A doctor`. |
| `references-after-removal` | PASS | Exit 1 after `older-doctor`. `wrong inactive archive stamp`. |
| `conflicting-stamp` | PASS | Exit 1 after `references-after-removal`. `installer must refuse the conflicting archive stamp`. |

Each control used an unchanged A release and its own B installer copy,
archives, checksums and work folder. The discovery control changed the plan
for the rootless dry run. The inactive-stamp control counted successful
rootless applies only, corrupting A's stamp after the second one. Each
control stopped before a complete receipt.

The first isolated-install and references-after-removal controls also
exited 1, after zero and three earlier PASS lines respectively, at the same
assertions shown above. Node printed assertion detail after those lines.
The evidence verifier was updated to recognize the assertion line before
its detail and both controls were repeated with the same installer copies
and fresh work folders. The original logs and registry readbacks are
in the corresponding first-control-*.log and first-control-*.receipt.

Evidence in `D:/dev/scratch/deskpost/c206/` includes `build-{a,b}.json`,
`build-{a,b}.receipt`, `checksums-{a,b}.log`, `base.{log,receipt}`,
`real.{log,receipt}`, `control-<case>.{diff,log,receipt}` and
`run-verification.log`. Independent registry readback confirmed the
one base key and both keys from each real or control run were absent.

**U3 item 5 Windows verdict: complete.** All five cases passed on the
real pair and each broken candidate stopped at its own case.

## U4: Linux runtime matrix

Tested `7ee3d4ec8bfb675dff0342d22d9cc67dcde0fc99` on Workshop Linux x86-64
with Node v24.22.3, Bun 1.4.5, strace 6.19, Zip 3.0 and UnZip 6.00. The
release build passed its commit byte audit in a disposable home, both archive
checksums matched, and `release.json` named the pinned commit. Each
extraction contained exactly one `bin/library`. The tested executable
reported `compiled: true` at its extracted program root. Its SHA-256 was
`a0074e8d6d26bae9aafbfbff881250cfa110e4dca9817e9fa51340d880286af4`. Build evidence is in
`build-isolated.log`, `build-isolated.exit`, `archive-isolated-checksums.log`,
`release.json`, `tested-binary-version.log` and `tested-binary.sha256`. The
initial build was still running its host-configured identity scan after
14 minutes. The repeat used a disposable home for the runtime byte proof.
The initial scan was stopped after the repeat passed that proof. Both extracted trees, including the executable used
below, matched byte for byte. The ZIP entry timestamps differed. See
`build.exit`, `build-original-stop.log` and `binary-match.log`.

Each run form used one disposable workspace per backend for both harnesses.
For Basic Memory, a local seed init was followed by conversion of the fixture
marker, addition of a dummy loopback MCP URL and collection ID, and removal
of the four generated registration files before the measured re-init. The
seeds and all four measured inits exited zero. Each command below ran with the
shared disposable fixture registry and `--json`. The table abbreviates
the fixture path to its final directory name and uses `<binary>` for the extracted
`bin/library`.

The registration receipts show each backend marker, hook inventory by event,
matcher and verb, the source or compiled executable path, and both reader
commands. Both harnesses used literal `mcp serve --state-directory
<fixture>/.claude` arguments, preceded by `kernel/src/cli.ts` in the Node
invocation. The invocation checks found zero references to a
PowerShell executable, `.ps1` invocation or the retired adapter. The Claude
tool-name matchers include `PowerShell` as expected.
`registration-verification.log` records the checks.

`strace -f -s 4096 -e trace=execve,execveat` followed each init and
its descendants, including absolute-path launches. Every trace contains its
init executable. Across the six traces there were zero successful PowerShell
starts and zero failed PowerShell launch attempts. All four executable
spellings were absent on the traced shell search path, recorded in
`shell-lookup.log`. Claude and Codex registrations for each workspace share
the same init trace.

| Cell | Command | Registrations seen | PowerShell launches | Result | Receipt file |
| --- | --- | --- | --- | --- | --- |
| source / local / Claude | `node kernel/src/cli.ts init source-local` | 12 hooks, Claude MCP JSON reader | 0 | PASS | `source-local.registrations`, `source-local.trace` |
| source / local / Codex | `node kernel/src/cli.ts init source-local` | 13 hooks in both command fields, Codex TOML reader | 0 | PASS | `source-local.registrations`, `source-local.trace` |
| source / basic-memory / Claude | `node kernel/src/cli.ts init source-basic-memory` (seed, convert, init) | 12 hooks, Claude MCP JSON reader | 0 | PASS | `source-basic-memory.registrations`, `source-basic-memory.trace`, `source-basic-memory-seed.trace` |
| source / basic-memory / Codex | `node kernel/src/cli.ts init source-basic-memory` (seed, convert, init) | 13 hooks in both command fields, Codex TOML reader | 0 | PASS | `source-basic-memory.registrations`, `source-basic-memory.trace`, `source-basic-memory-seed.trace` |
| compiled / local / Claude | `<binary> init compiled-local` | 12 hooks, Claude MCP JSON reader | 0 | PASS | `compiled-local.registrations`, `compiled-local.trace` |
| compiled / local / Codex | `<binary> init compiled-local` | 13 hooks in both command fields, Codex TOML reader | 0 | PASS | `compiled-local.registrations`, `compiled-local.trace` |
| compiled / basic-memory / Claude | `<binary> init compiled-basic-memory` (seed, convert, init) | 12 hooks, Claude MCP JSON reader | 0 | PASS | `compiled-basic-memory.registrations`, `compiled-basic-memory.trace`, `compiled-basic-memory-seed.trace` |
| compiled / basic-memory / Codex | `<binary> init compiled-basic-memory` (seed, convert, init) | 13 hooks in both command fields, Codex TOML reader | 0 | PASS | `compiled-basic-memory.registrations`, `compiled-basic-memory.trace`, `compiled-basic-memory-seed.trace` |

Section 21 passed 34 checks in each run form, including the stale PowerShell
hook control, on the same search path. Section 1645 passed 27 checks in each
run form. Source runs used the split-serial runner with required sections.
Compiled runs used the direct suite and the extracted kernel override. In
section 1645, the override runs the real kernel for the front-door init
cases. The installed-tree rendering cases use a placeholder executable.

- Section 21 source: `section-21-source.log`,
  `section-21-source-detail.log`, `section-21-source.exit`.
- Section 21 compiled: `section-21-compiled.log`,
  `section-21-compiled.exit`.
- Section 1645 source: `section-1645-source.log`,
  `section-1645-source-detail.log`, `section-1645-source.exit`.
- Section 1645 compiled: `section-1645-compiled.log`,
  `section-1645-compiled.exit`.

Both section 1640 runs passed nine checks. The test started the registered
Basic Memory reader against the fixture service, matched exact shared page
text and SHA-256, matched a full-text hit with the fixture page and phrase,
and verified clean reader exit.

- Source, split-serial with required section 1640. The log names Node
  with the checkout's `kernel/src/cli.ts`:
  `section-1640-source.log`, `section-1640-source-detail.log`,
  `section-1640-source.exit`.
- Compiled, direct suite with the extracted kernel override. The log
  names the tested tree's `bin/library`:
  `section-1640-compiled.log`, `section-1640-compiled.exit`.

All six invocations of sections 21, 1645 and 1640 ran and exited zero.
The receipt paths are relative to the Workshop w80 evidence folder.
