# Deskpost

**Status: 1.7, for Windows and Linux.** See [Prerequisites](#prerequisites) before you install.

Deskpost is a reading room for working with an AI assistant. You keep source material on one shelf
and your own distilled understanding on another, and nothing crosses between them by accident. The
assistant — the Librarian — reads only what you have deliberately **opened** on the Desk, so "what
does the model know right now" has an answer you can point at. A closed Book is unavailable, and
saying so is the product rather than a limitation of it. The result is a workspace where context is
something you arrange, not something that accumulates.

A Deskpost workspace is called a **Library**. Inside it: **Books** and **Project Hubs** hold durable
material, a **Shelf** stages what is not ready to be shared, a **Notebook** holds your own working
knowledge, and a **Seat** is the station you work from — one Desk, one set of open Books.
[`CONTEXT.md`](CONTEXT.md) is the glossary and the only authority on what those words mean.

## New here?

**[`docs/guides/`](docs/guides/README.md)** is written for the person *using* Deskpost: a quick
start from a fresh install, a learning path, how to begin a project, and the workflow as diagrams.
Install first, then start with the [Quick Start](docs/guides/quick-start.md). The rest
of `docs/` is design records, written for whoever is changing the code.

## Prerequisites

- **Windows 10 or 11**, or **Linux on x64 or arm64** with `curl` and either `unzip` or `python3`. macOS is
  not supported yet.
- **Claude Code or Codex**, installed and signed in. Both are supported, and both read through the
  same validated reader.

That is all. Your Library keeps its Books and Project Hubs in a folder inside the workspace, on
your own disk, with no server and no account beyond your assistant's.

## Install

### Install with your assistant

Ask Claude Code or Codex, in a folder that is not a Library:

```text
Install Deskpost for me, following https://github.com/eKioga/deskpost/releases/latest/download/llms-install.md
```

It asks where your Library should live, shows you the plan as a short table, and installs only when you say
yes. It then tells you the one thing to type in a new terminal, `deskpost`, and which prompts to expect when the
Librarian starts. [`llms-install.md`](llms-install.md) is the page it follows, written for the assistant.

### Install from a terminal

On Windows, open **Command Prompt**: press Start, type `cmd`, and press Enter. It is Command Prompt, not
PowerShell. Go to the folder you want your Library in (`cd /d D:\Notes`, for example), then paste this one line
and press Enter:

```bat
(if not exist "%TEMP%\deskpost-setup\release" mkdir "%TEMP%\deskpost-setup\release") && (if not exist "%TEMP%\deskpost-setup\program" mkdir "%TEMP%\deskpost-setup\program") && curl.exe -fLo "%TEMP%\deskpost-setup\release\SHA256SUMS" https://github.com/eKioga/deskpost/releases/latest/download/SHA256SUMS && curl.exe -fLo "%TEMP%\deskpost-setup\release\deskpost-win-x64.zip" https://github.com/eKioga/deskpost/releases/latest/download/deskpost-win-x64.zip && tar -xf "%TEMP%\deskpost-setup\release\deskpost-win-x64.zip" -C "%TEMP%\deskpost-setup\program" --strip-components=1 && "%TEMP%\deskpost-setup\program\bin\library.exe" install --release "%TEMP%\deskpost-setup\release"
```

It downloads the release and its checksums with the `curl.exe` and `tar.exe` Windows already has, checks the
download against the checksums, and installs. Nothing in it needs PowerShell.

You can paste it again at any time: if an install was interrupted, running the line again is how it finishes.
Afterwards the folder `%TEMP%\deskpost-setup` is no longer needed, and you can delete it. `deskpost` works in a
**new** terminal; the window you ran the line in keeps its old PATH. On Windows, `deskpost` and `library` run from
Git Bash as well as from the Command Prompt and PowerShell.

Or, in PowerShell, from the folder you want your Library in:

```powershell
irm https://github.com/eKioga/deskpost/releases/latest/download/install.ps1 | iex
```

To add an option (see [Install options](#install-options)), use this form of the same line, with the option at its
end:

```powershell
& ([scriptblock]::Create((irm https://github.com/eKioga/deskpost/releases/latest/download/install.ps1)))
```

Either line asks one question, **where your Library should live**, with the answer already filled in: the
folder you ran it from, or a `Library` folder inside it when that folder already holds other files.
Type another folder, or `none` to install only the program. Then it shows one screen with everything
it will do, and does it when you press Enter:

```
Deskpost 1.1.0  (checksum matches the release's SHA256SUMS)
  Library     D:\dev\Deskpost            your Books, Notebook and seats (new folder)
  Program     %LOCALAPPDATA%\deskpost    a new folder; updates and undo touch only this
  Command     deskpost                   ready in this window; other open terminals after a restart
  Librarian   Claude Code
  Undo        deskpost uninstall         shows what it removes first
```

`[p]` picks another program folder (it must be new or empty), and `[a]` switches between Claude Code
and Codex when both are installed. The Library and the program folder are kept apart, so deleting
one never deletes the other. The installer runs `deskpost doctor`, and that result is the install's
result. Other terminals that are already open keep their old PATH: restart them.

It ends with a choice: **Show me around**, which starts the Librarian in a `deskpost-help` seat as
your guide, or **the main menu**. Type `deskpost` any time to come back to it.

On Linux:

```sh
curl -fsSL https://github.com/eKioga/deskpost/releases/latest/download/install.sh | sh
```

It installs into `~/.local/share/deskpost` and links `deskpost` (and `library`, the same command)
into `~/.local/bin`. Make your Library with `deskpost init ~/Library`, then run `deskpost` inside it.

### Install options

Each option has two spellings. On the Command Prompt line, add it to the end of the line:
`... install --release "%TEMP%\deskpost-setup\release" --library D:\Notes`. In PowerShell, options go after the
scriptblock form, not the `| iex` line: `& ([scriptblock]::Create((irm …/install.ps1))) -Library D:\Notes`.

| Command Prompt | PowerShell | What it does |
| --- | --- | --- |
| `--install-root <folder>` | `-InstallRoot <folder>` | Where the program goes (or `DESKPOST_INSTALL_ROOT`); `%LOCALAPPDATA%\deskpost` by default. It must be new, empty, or an existing Deskpost install. |
| `--library <folder>` or `--library none` | `-Library <folder>` or `-Library none` | Answers the question (or `DESKPOST_LIBRARY`); `none` installs the program only, and `deskpost setup <folder>` makes a Library later. |
| `--yes` | `-Yes` | No prompts (or `DESKPOST_YES=1`): the defaults, and the plan screen is still printed. It never launches an assistant; it ends with `Next: deskpost`. |
| `--dry-run` | `-DryRun` | Shows the plan and changes nothing. |
| `--allow-overlap` | `-AllowOverlap` | Lets the Library and the program folder contain each other, which is otherwise refused without a prompt. |
| `--repair` | `-Repair` | Reinstalls the same version over itself, and brings an existing Library's managed files up to date. |
| `--keep-libraries` | `-KeepLibraries` | On an upgrade, keeps the Libraries the install serves as they are, rather than bringing them up to date; each lags the program until `deskpost init <folder>`. |
| `--resume finish` / `--resume undo` | `-Resume finish` / `-Resume undo` | Finishes or undoes an interrupted install, upgrade or uninstall. If `deskpost` is unavailable on Windows, rerun the Command Prompt install line above with `--resume finish` or `--resume undo` at the end. For a custom install folder, also pass `--install-root "<folder>"`. |
| `--no-path-change` | `-NoPathChange` | Leaves PATH alone; run `<program>\bin\deskpost.cmd` instead. |
| `--path-change` | (not available) | On an upgrade of an install made with `--no-path-change`, puts its `bin` folder on PATH after all. |
| `--wait <seconds>` | (not available) | When nobody can be asked, how long an upgrade waits for open sessions to close. Also taken by `deskpost upgrade`. |
| `--plugin` | `-Plugin` | Also installs the Claude Code plugin. Opt-in, because each Library registers its own guards. |
| `deskpost rollback` | `-Rollback` | Switches back to the version installed before this one. |
| `--json` | `-Json` | Prints one JSON result on stdout; everything else goes to stderr. |

**Upgrading.** From 1.3.6 on, type `deskpost upgrade` in a terminal, or choose **Upgrade to <version>** in the main menu when a newer release is ready.

To reach 1.3.6, and at any time after, the line you installed with also upgrades, either one, with **no options**,
even when Deskpost is installed somewhere other than the default folder: the line finds the install and upgrades it
in place. If it finds two installs, it names both and changes nothing; add `--install-root` (`-InstallRoot`) with
the one you mean. On Linux, the same `install.sh` line upgrades, and finds an install outside the default folder
through its `deskpost` link.

While a session is open at a seat of a Library the install serves, the upgrade lists what to close and waits,
looking again by itself every 2 seconds; press `q` to stop with nothing changed. An upgrade keeps the PATH answer
the install was made with. It keeps the version it replaced, so `deskpost rollback` switches back, and removes
versions older than that.

**Windows rollback.** From Deskpost 1.7.4, `deskpost rollback` can switch to the retained Deskpost 1.7.3
install. After the switch, the install's `deskpost` runs 1.7.3, whose rollback skips the registration check.
To return with that check, run the retained newer program from Command Prompt:
`"<install root>\versions\<newer version>\bin\library.exe" rollback`. Use the actual install folder and
retained version. This checks registrations before either pointer changes. If it names a Library that still
uses a retired registration, run `deskpost init "<folder>"` under 1.7.3 to refresh the Library, then retry
the same return command. A registered Library that the program cannot reach also blocks the switch.
Make the Library reachable again or, if it is gone, preview its removal from the registry with
`deskpost library forget "<folder>" --preflight`. To apply the removal, rerun the forget command with
`--user-confirmed --plan-id <id>` using the plan ID from the preview.

An upgrade asks no Library question: the same run brings the Libraries the install serves up to date, so no second
command is needed (`[k]` on the screen, or `--keep-libraries` / `-KeepLibraries`, keeps them as they are). A Library
that cannot be brought up to date, such as one holding hooks Deskpost did not write, is kept, named, and given the
`deskpost init <folder>` line that finishes it.

**Updates.** The main menu checks GitHub for a newer release at most once a day, by downloading the release's public
`SHA256SUMS` file. When a newer release is ready, the interactive and plain menus show an update line and an
**Upgrade to <version>** item. Set `DESKPOST_UPDATE_CHECK=0` to turn the menu's background check off.

The same version is not reinstalled unless you add `--repair` (`-Repair`). **`deskpost uninstall`** shows what it will remove, removes only what Deskpost put there
-- its entries in your Libraries, its PATH entry and its program files -- and never your Libraries.

The checkout of this repository is the program, not a Library: cloning it gives you the source, and
`deskpost setup <folder>` (or `deskpost init`) is what makes a Library.

## Basic Memory (optional)

Your Library always keeps its own Books and Project Hubs, in its own `collection/` folder. A
[Basic Memory](https://github.com/basicmachines-co/basic-memory) server is an optional **connection**: a
second place the Library can read from, to open a Book shared from another machine or to import an older
Basic Memory workspace. Nothing is ever written to Basic Memory. Connect with
`deskpost basic-memory setup --url <mcp-url> --collection <name>`, or choose **Help and more**, then
**Basic Memory** in the main menu; the
[Basic Memory guide](docs/guides/basic-memory.md) has the rest.

## Using it

Describe the work you want to do in a sentence or two, and the Librarian will ask what it needs.
Before anything consequential — publishing, triage, archive, or a reset — it reads
[`docs/librarian-operation-playbooks.md`](docs/librarian-operation-playbooks.md) and shows you a
preflight with a `plan_id` you approve. Nothing consequential happens without that.

Run the checks yourself any time with `deskpost doctor` in your Library. In a clone of this
repository, the pre-commit hook runs the document checks for a commit that stages only documents,
and otherwise the commit tier, the checks the staged paths select:

```powershell
node tools/gate.ts --tier commit
```

The full suite is `node tools/gate.ts --tier cut` — a phase gate, not something to sit and wait for.

## How this is built

Two models and one human, and the division is deliberate. **Claude plans and reviews; Codex builds
or reviews; every diff is approved by a person; every commit runs the gate.** Plans are hardened
adversarially before any code is written — one model drafts, the other attacks it, and a human signs
off on the result.

`AGENTS.md` and `CLAUDE.md` are the working instructions the models actually receive. They are
tracked, so what the assistants are told is part of the repository and reviewable like anything
else. `docs/adr/` records the decisions and why they were made, including the ones that were
reversed.

The design records that drove this release — the plan files and their adversarial review logs — are
private and are not in this repository. [`docs/history.md`](docs/history.md) says where they live and
what is in them.

## Roadmap

The current release is **1.7.9**, "Deskpost names the office a Kickoff went to and lets a tour start fresh". `deskpost needs-you`, `deskpost kickoff status` and the dashboard's builder details name the office a Kickoff was sent to and say its run state there is unknown here, a "Show me around" tour ends by offering to retire its help seat so the next tour starts fresh, and `deskpost kickoff send --supersedes` names the Kickoff a new one replaces. The full roadmap is [`docs/roadmap.md`](docs/roadmap.md).
In short:

- **Next: builders working from Webtop**, reading and writing the shared collection, alongside the remaining work for builders to share the gate.
- **Exploring:** refreshing a Book from its sources; backups kept in a folder or file you choose;
  and smaller improvements, listed in the roadmap.

What each earlier release carried is under **Released** in the roadmap.

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md). Pull requests are opened and reviewed on GitHub; they are
merged at the private origin and the mirror carries the result back, so nothing is ever merged on
GitHub itself.

## Licence

MIT — see [`LICENSE`](LICENSE). Copyright 2026 Eric Post.
