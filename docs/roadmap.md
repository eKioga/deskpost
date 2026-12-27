# Deskpost Roadmap

What is being built next, and roughly in what order. It is a statement of intent, not a promise:
anything here can move when real use shows something more urgent.

## How to read it

Deskpost is developed in **sessions**: one long, planned build session at a time, each with a
written scope and a handback that says what shipped. A milestone lists the sessions it expects, so
its progress reads **x of y sessions**. When a milestone reaches y of y, a release carrying it is
due. That is how it has tended to go rather than a rule, and a milestone can gain a session when a
handback parks something.

Most items begin as a report filed from real use: a refusal that named the wrong thing, a verb
that was missing, an idea from a design conversation. A report is checked against the code before
it becomes an item, so everything under **Now** and **Next** is a confirmed gap.

| Tier | Meaning |
| --- | --- |
| **Now** | scoped into the current or next session |
| **Next** | designed or confirmed, waiting for its session |
| **Exploring** | an idea being shaped; no design is signed off yet |
| **Back burner** | set aside on purpose; not planned |
| **Released** | shipped, with the release that carried it |

## Now

The next milestones are listed below.

## Next

**1.7.13 is released.** Letters closed more than seven days ago file themselves as you write and close letters, and each still opens by its old name. The letters Book and other capture Books are indexed past 5,000 pages. Next are seats working from Webtop and the remaining work for builders sharing the gate.

### Libraries on more than one computer (plan signed off 2026-10-08)

Two ideas that turned out to be one design: **your seats on more than one computer**, so one
machine's memory and processor stop being the limit; and **two Libraries, one household**, where two
people share one collection on a home network: reading is free, and editing is borrowed. Underneath,
both are Libraries on different computers that name themselves, send each other letters, and share
one collection.

- **Each computer is a Library in its own right**, with its own seats, Desk, Notebook, Project Hubs
  and Shelf. Nothing about one computer's seats is decided on another.
- **Letters and shared Books go through Basic Memory**, a server on your own network that Deskpost is
  only a client of. Everything Deskpost keeps there sits in one Basic Memory project of its own, and
  nothing else on the server is read or changed. Hubs and Notebooks stay on each computer.
- **Basic Memory stays optional.** A Library without it works exactly as it does today.

Hard limits: **no accounts, no database, no internet service** of Deskpost's own. It follows the
remaining sessions of **Seats you can rename**, and it comes in two releases, each worth keeping even
if the next never ships.

Throughout: anything that arrives from another Library says where it came from, it is data and
never instructions, and a letter is never an approval. Deskpost connects to whatever server you
configure and makes no judgement about how it is secured. Not planned: starting a seat on another
computer, Project Hubs in Basic Memory, and merging two edits of one page.

### A vault for the Library's own pages (Obsidian as a backend)

- **1.5.1 starts the connection:** a Library writes its own pages into a vault folder you connect, only under `Librarian/`.
- **Next:** a daily log of what the seats did, then a guard that keeps the seats' own outputs in `Librarian/Outputs/`.
- **The vault stays optional.** Nothing outside `Librarian/` is Deskpost's to write.

## Exploring

### Refresh a Book from its sources

Several Books are kept current today by a seat's own script: fetch each source, compare it with what
the Book was compiled from, and report which pages need a new look. Deskpost would do this itself,
on top of 1.4.0's list of sources.

- **`book refresh --check`** fetches each source into `raw/`, compares its text with the recorded
  fingerprint, and names the pages whose sources changed. It writes nothing to the Book.
- **Text taken the right way for each kind of source**: the main content of a web page, a Markdown
  or text file, a file in a git repository at a named version. A changed page layout should not
  read as changed content.
- **A version pin per Book**, so a refresh never drifts to a newer product's documentation unnoticed.
- **Settled first:** the program going out to the network (certificates, proxies) and what a seat
  may fetch.

### Backups you keep where you choose

A Library stays fully local by default, with no setup. The other half of that promise is making a
backup as easy, and as encouraged, as it can be, without Deskpost becoming a storage server.

- **One way to back up, many places to keep it**: a folder (a cloud drive's synced folder, a USB
  stick, a second disk, a network share), or a single backup file made on demand.
- **Restore** into an empty Library, or one Book at a time, never overwriting what is there.
- **It is plain when you have no recent backup.**
- **Settled first:** what it is called, when it runs, how it finds what changed, and how two
  computers share one backup. The groundwork was done before 1.0; the questions are still open.

### Also being shaped

Smaller improvements, each waiting for a short design before it is scheduled:

- **Editing a Project Hub in fewer steps**: show one section, replace one paragraph, and make
  several edits on one preview. Moving decided items to a dated history page in one step is built:
  `deskpost hub tidy` moves ticked items, and any whole section you name, word for word, with one
  preview and one yes (s125, ADR-0082).
- **Archiving that works everywhere**: archive a Project Hub in a Library with a local collection,
  preview every archive, clear an archived Book from every Desk, and treat a Book that is already
  archived as nothing to do.
- **A seat's life cycle**: retire a seat; the help seat set aside after its tour and built fresh
  next time; a history for each seat in the main menu, and a plain `seat status`. It also settles
  whether a background job started from a seat's session counts as that seat.
- **Notes you can take back, and fewer approvals**: a seat amends or withdraws a Report it filed,
  an interrupted triage resumes where it stopped, and several items are saved on one preview.
- **Settings for each seat**: a seat's own settings and MCP servers, including a server only that
  seat gets.
- **Install and upgrade**: a `DeskpostSetup.exe` you double-click, and a passive "a new version is
  out" hint in `library doctor`.
- **The guards' remaining cases**: a command that names a path in an unusual spelling (a drive
  root, `/d/`, after a `cd`, inside a heredoc or quotes) is judged, never let through.
- **Upkeep you can see**: built for Hubs: `library desk` reports each open Hub's page sizes
  against limits that fit how often a page is read, and the ticked items waiting on `_project`
  (s125, ADR-0082). Still to come: the Notebook's size, age and growth on the Desk, a `library
  doctor` warning when a Notebook keeps growing, and a stale Notebook index caught when it happens.
- **Refusals under `--json`** are one object on standard output, so a script reads them as it
  reads everything else.

## Back burner

Set aside on purpose, not planned, until real use calls for them again:

- **A read-only Desk view**: seats, open Books, the Notebook and inbox counts at a glance, drawn
  from the same data `library desk` reports. It would be another client of the program, never a
  second implementation, and exactly as honest as the program: a closed Book looks closed.
- **Moving Books on and off the Desk from the Desk view.**
- **A small local model for routine choices** (yes or no, one of a few), to spend fewer tokens.
  It waits until it would save something real, and until a ruling on whether a second AI provider
  may see your material.

## Released

### 1.7.13: The Letter Box Cleans Itself (released 2026-12-26)

- Each time a letter is written or closed, Deskpost sets aside up to 50 letters that were closed more than seven days ago, in a folder beside the letters Book's pages. Nobody runs a command. Waiting letters stay, and so do letters to or from another office.
- With `letters` open, a filed letter opens by its old name. Answers, a repeat close, Hub pointers and `deskpost letters list --closed` still find it. A search reads filed letters last, newest month first, and says when it did not reach them all.
- The letters Book, Reports and other capture Books are indexed past 5,000 pages. A search can read up to 100,000 pages within its time limit. A curated Book still holds at most 5,000 pages.
- Each letter write also removes up to 10 of the letters Book's own undo files that are more than 14 days old.
- You no longer need `deskpost shelf tidy letters --archive` to make room. If you still use it, a letter can qualify one to two days after it closes instead of 14, and the run holds its lock for a shorter time.
- Closeout and save accept `updated <page>` for another seat's Hub when a successful write to that page was recorded since the last clean save. They give no permission to write there.

### 1.7.12: Quieter Restarts and Clearer Library Feedback (released 2026-12-21)

- The main menu opens without a restart notice. Use `deskpost doctor` to see the recovery report for this boot while it is still current. Checkpoint requests no longer appear as restart findings.
- A full-text search shares its page budget across open Books and identifies Books it could only partly search or could not reach. New shared Books appear in local discovery when their Book list is updated successfully.
- Hub item replacement previews name text outside the match that would be removed. For large sections, use `--show-sections` with the preview to see the full text. Closeout points to the repair when duplicate Closed items lines block closing a Hub item.
- When a Shelf Book is open at another seat, the deletion refusal tells you how to close it at that seat.
- The Desk tells you to open Letters if it is closed. When listing letters, the Postbox check labels its filing count for the whole Library, across all seats.
- On Linux, installer exit status 3 means the new version is in place and a closing doctor check found a problem.

### 1.7.11: Restart Recovery and Letter Archives (released 2026-12-20)

- An ordinary command that opens a Library can check the current boot. On Windows, Deskpost can free a binding whose process is proven older than the boot and preserve its conversation or a newer one. Linux reports what it finds.
- An approved archive makes room in the letters Book by moving eligible closed letters to read-only monthly parts. Their old addresses still work for lookup and, when the sender can be resolved, linked follow-ups.
- Save and closeout recognize certain refusals before writing and can verify a later map-only repair of a shared page change. Covered shared writes handle some Basic Memory lock conflicts, and shared section edits preserve mixed line endings.
- Hub previews can remove one item or table row, change one cell, or add a section before an existing heading. Tidy keeps history pointers out of tables. Builder status distinguishes interrupted and unreadable attempts and shows where a remote Kickoff was sent.

### 1.7.10: Deskpost drops the reader map copy from a committed capture's journal (released 2026-12-11)

- When an ordinary capture's Book manifest commits, Deskpost removes the saved copy of the Book's reader map from that capture's journal in `internal/shelf-journals/` and marks the journal `trimmed_after_commit`, so that part of the journal no longer grows with the size of the Book. A capture whose manifest is left dirty, a letter or Report filed by the Postbox, a conflict copy and the sent copy of a Report routed to another Library keep their whole journal, and journals written before 1.7.10 are not changed. The trim is best effort: when it cannot be written, the full journal stays. A trimmed journal can no longer be used to roll that capture back, and says so.

### 1.7.9: Deskpost names the office a Kickoff went to and lets a tour start fresh (released 2026-12-10)

- `deskpost needs-you`, `deskpost kickoff status`, `deskpost meanwhile prepare` and the dashboard's builder details name the office a Kickoff was sent to and say its run state there is unknown here. A Kickoff sent from here with no Run pointer here is listed the same way when the sending builder's Hub is open on the Desk being read, until a matching handback arrives.
- At the end of a "Show me around" tour, the menu offers to retire the `deskpost-help` seat once its retirement preview and identity check succeed: Enter retires it, so the next tour starts with a fresh seat; `k` keeps it.
- `deskpost kickoff send ... --supersedes <old id>` names the Kickoff it replaces, and the receiving office's `deskpost kickoff receive` ticks the old Run pointer as it adds the new one. Both offices need 1.7.9.
- Closeout credits a later receive of the same letter in the same conversation after a refused `deskpost kickoff receive`, and no longer counts "nothing waits for your approval" as something waiting for you.
- On Windows, `deskpost seat release <seat> --preflight` can offer to release a seat binding whose process started before the last restart. A Codex seat started by `deskpost seat start` skips Codex's startup update check by default.
- `deskpost doctor` reports each Notebook's size, age and growth since an earlier day's observation.
- `deskpost train close` and `reopen` keep an item's manifest block when the new note has none; `deskpost hub edit --mode add-section` fills time placeholders in the new heading.
- The validated reader reads one subsection or one Kickoff part and lists the subsections of an oversized section; Discovery searches the titles and headings of every page of an open capture Book.
- Smaller changes: `deskpost kickoff status` names a misnamed attempt page; Book close, restore and promote results and page-link previews name the next step; `deskpost seat sessions` and `deskpost seat start --batch`; Codex letter rings through Orca; `deskpost letters list --closed` documented; the `triage` skill routes Deskpost Reports by the configured Report triager.

### 1.7.8: Deskpost keeps a seat's own gaps out of what needs you (released 2026-12-09)

- `deskpost needs-you` lists a seat whose newest save or close-out stopped on a gap under "Stopped on a gap the seat fixes (nothing for you to do)", outside the sections and count of what needs you. The dashboard's detailed view shows it under the same heading, `deskpost dashboard --json` carries it as `needs_you.seat_gaps`, and an orchestrator's Desk pane shows the first gap on one `Gap for <seat> to fix:` line, with a count when there are several. `deskpost needs-you --json` does not carry it yet.
- The guard that keeps writes out of the Notebook no longer treats the text of a `deskpost` or `library` command's `--note`, `--title`, `--body`, `--content`, `--match-text`, `--subject`, `--purpose` or `--line` option as a place being written, so a note that names a Notebook path is no longer refused for it. Shell redirections and write commands elsewhere in the command are still checked, and any part of a command that holds shell code is checked as before.
- A close-out counts an interrupted Hub edit as finished only when it can check that edit's own result; a later edit to another page no longer settles it.
- The `triage` skill's "noted" outcome is now for a local Report only; its other conditions are unchanged.

### 1.7.7: Deskpost works with Basic Memory 1.1 and keeps the Desk pane to its seat (released 2026-12-07)

- Deskpost reads which project tools a Basic Memory server offers and uses 1.0's `bm_project` or 1.1's `bm_project_list` and `bm_project_create`. The Postbox's check, setup and address resolution accept either; a server offering neither is refused in one line naming what it lacks, and nothing is written. `deskpost basic-memory setup` lists a 1.1 server's projects.
- `deskpost doctor`'s Postbox server tools line judges either project surface, from the tool list the last `deskpost postbox check` recorded. When a tool is missing it names what the server offered and what it lacks, and adds `Deskpost needs bm_project or both bm_project_list and bm_project_create.` when neither project form is there.
- The guard that stops a seat calling Basic Memory directly also denies 1.1's new tool names (`bm_project_list`, `bm_project_create`, `bm_project_delete`, `bm_schema_validate`, `bm_schema_infer`, `bm_schema_diff` and `bm_recent`), with the same sentence as 1.0's.
- `deskpost kickoff check`, and the check a new Kickoff page gets as it is written, ask for a WHY NOW `Second read:` line naming library-auditor for more paths named in OWNS or OWNS PATHS: the release, landing and push tools, the CI workflows, library-help, the seat templates, `AGENTS.md` and `CLAUDE.md`, the workspace instructions template, the development loop and release documents, and Codex template files. The refusal's wording is unchanged.
- The Desk pane (`deskpost dashboard`, one-shot or `--watch`) shows the seat's own Desk: the seat, its letters, Reports and Holding, its Books and Hubs, and save and closeout when a checkpoint is available. An orchestrator's pane adds one line for what needs you, one per builder and one for the front car. A newer release and an over-full Notebook are named only when they need attention.

### 1.7.6: Deskpost checks Kickoff rows and names fewer false closeout gaps (released 2026-12-06)

- `deskpost kickoff check`, and the check a new Kickoff page gets as it is written, refuse a row whose `Files:` line names, in backticks, a path with a folder in it that no OWNS PATHS entry matches (`row <n> Files: <path> is outside OWNS PATHS`); bare file names and placeholders are not judged. They also refuse a malformed `Deletes:`, `History:`, `INPUT:` or `TOOLS:` line, and the refusal says what is wrong with it. A Kickoff whose primary TRAIN item starts with `release-` is posted or sent only with `--preflight-receipt <file>`; other Kickoffs need none.
- `deskpost checkpoint check closeout` no longer names a gap for a write it recognizes as refused before anything was written: a reset, or a shared write, given a plan id that is not its preview's; a reset refused or aborted with nothing moved; a shared write with no upkeep grant for the seat; a capture with an empty note body; and a `letters close` refused because it named no letter, a missing letter, or a letter this seat cannot close. Nor does it name one for a Shelf Book page replace whose rollback was verified and which then succeeded on a retry by the same seat with the same arguments and input bytes. An interrupted write, a write that stopped partway and a failed rollback keep their gaps.
- library-help explains how to ring a Codex seat through Orca mail, choosing only among the terminals in the recipient's own Library folder. For an open Codex seat, `deskpost seat cards` shows `ring through Orca (Codex)` where it said `letter only (Codex)`, and `deskpost seat status` and a letter captured for that seat say to ring it through Orca. New seats made from the built-in seat templates are told to ring a Codex seat through Orca.

### 1.7.5: Deskpost stops cut-short Hub and letter writes (released 2026-12-05)

- On Windows, `deskpost hub edit` with an inline `--content`, and `deskpost capture letters` with an inline `--body`, are refused before anything is written when that value is the last argument and holds no line break, unless the command is a preview (`--preflight`) or carries a plan id. The refusal says the value's other lines, and any flag after them, may have been cut, and points to `--content-path <file>`.
- `deskpost needs-you` no longer tells you to start a seat whose unit is already running: it reads the unit's attempt pages and says the unit is running (naming its attempt page), handed back (with its Outcome), or in an unknown state (naming the page it could not read). Its Reports line names the seat this Library's Postbox assigns to triage them.
- `deskpost reports list` reads the Reports Book once, `deskpost triage prepare` reads only the Reports Book, and `deskpost hub history` reads only the journals that could belong to the page.
- Shared writes no longer need a recorded proof of the Basic Memory server's tool list: the connection check now asks only for an opted-in connection to a server offering the Basic Memory 1.0 tool surface, and doctor no longer reports whether that list was proved. A Book write still shows its preview and takes its confirmation, or the upkeep grant for the Book, as before.

### 1.7.4: Deskpost retires its PowerShell scripts (released 2026-12-02)

- Deskpost removes its PowerShell scripts from the source checkout. The only PowerShell file it ships is `install.ps1`, which starts a Windows install from PowerShell.
- Windows and Linux check Library registrations before switching versions, so a switch cannot strand a Library using a retired script.
- On Windows, an interrupted install, upgrade or uninstall can be finished or undone from Command Prompt with `--resume` if `deskpost` is unavailable.

### 1.7.3: Deskpost brings hooks and the Basic Memory reader into its own program (released 2026-12-02)

- **Deskpost hooks and Basic Memory reader** now use the Deskpost program on Windows and Linux. Upgrading refreshes the Deskpost registrations in the Libraries that the install serves.
- **Books, letters and Hubs** show more of their current state. Shared Book search keeps the results it found before a deadline, the Postbox shows waiting deliveries, and Hub status makes pending Kickoffs easier to find.
- **Clearer recovery** for stale seat records and interrupted Library moves points to recovery previews and commands.
- **Build and release preparation** now use the TypeScript tools.

### 1.7.2: Move a Library in one run (released 2026-11-23)

- **One move screen:** choose the Library once before the checklist; see every blocker together and choose **Move it now** when ready. Nothing moves while a blocker remains.
- **Cancellation and recovery:** cancellation before promotion restores the old folder and keeps a partial copy; after promotion it is acknowledged while the move finishes. The receipt names kept copies and recovery commands. Detection and retained copies protect bytes; renaming does not exclude every writer.
- **Confirmed clean-up:** select unchanged old copies recorded by a move and confirm their deletion. Changed, replaced, linked, live or unfinished copies are kept, including copies whose recovery records changed.
- **Linux arm64 zip files** join Windows x64 and Linux x64 in each release.
- **Default Books:** share Books by role or department, let new seats decline them, and keep a Book closed across launches when a seat closes it. Upkeep-grant previews add eligible seats while preserving existing grants.
- **Clearer Hub refusals:** every entry needing attention is quoted; repeated entries can be selected by occurrence, and previews preserve literal placeholders in code.
- **For builders:** the installed `meanwhile` skill reads builder progress in either assistant; Windows process checks and the gate's checks run without starting PowerShell.

### 1.7.1: Groups for your seats, and Library moves (released 2026-11-22)

- **Department groups:** a department can contain groups such as `games/sbox`, each with its own seats, orchestrator and letter destination. Letters to the parent stay with the parent.
- **Library moves:** `deskpost library move` is available. Run `--preflight` first. The preview lists uncertain matches for hand edits and skips them. The move refuses files that may hold an unreadable old path until you edit them. The move counts old-path matches inside `.db` files and never rewrites those files. Reopen the workspace in Orca after moving. Comparing TOML keys across tables can block a safe move. A relative folder shaped like an option or ending in a space or quote can be rewritten when it directly precedes the path in the same value.
- **Clearer Hub status and briefings:** completed items keep one history pointer, advice names each open item, and returning to a project shows the current state.
- **Saves with a clearer account:** closeout counts the program's own writes as well as the assistant's and asks before saving them.

### 1.7.0: Hubs that show their state (released 2026-11-18)

- **Live Hub status:** `deskpost hub status` reads the current state of the records named in Now and Next.
- **Completed items leave the front page:** `hub edit --mode close-item` moves an item word for word into history.
- **Builder queues:** up to three Kickoffs wait in order, and `kickoff next` starts the next only when its conditions hold.
- **Returning to a project:** the briefing includes the Hub's live state. Hub readers agree on which lines are hidden inside comments.
- **Your text stays as typed:** program output preserves reader wording, spelling and punctuation.
- **Library moves waited:** `library move` was turned off in 1.7.0; it is enabled in 1.7.1.

### 1.2.4: Tidy shelves (released in 1.2.5, 2026-09-30)

Small corrections found by using 1.2.3 on real Books.

- **Archiving two Books in a row works on one preview each.** Today archiving one Shelf Book
  invalidates the other's approved preview, because the approval is bound to the whole catalog
  rather than to that Book's own entry.
- **Refusals name the flag you actually type**, `--plan-id`, rather than an internal parameter name.
- **Every `book` and `shelf` action prints its own usage** with `--help`, as `hub edit` does, and a
  missing slug gets usage rather than a slug-format error.
- **A Book's creation date is the local date**, as capture notes already are, so an evening Book
  is not dated tomorrow.
- **A new Project Hub's guidance no longer points at a page it does not have**: the `limits` page
  is made when the first limit arrives.
- **`raw/` is documented as staging, not storage**: each source batch is compiled into its Book and
  then evicted.
- `shelf recall` (new in 1.2.3) closes its last open cases, and the development gate stops
  depending on whether Deskpost is installed on the developer's own PATH.

### 1.2.5: Seat-only folders, and an upgrade that knows it is one (2 of 2 sessions; released 2026-09-30)

A seat that works on files outside the Library, such as a game mod's source or a repository, can
now be given those folders once, and only that seat gets them.

- **A seat remembers its own folders**: `deskpost seat dirs <seat> --add <path>`, or `f` and the
  seat's number in the main menu. Every launch of that seat, new or resumed, passes them to the
  assistant, so a folder's own skills load at that seat and nowhere else.
- **`library doctor` warns when a folder is shared by accident**: a folder remembered in the
  workspace's own settings reaches every seat, and doctor names the seat-only route.
- **Hub edits report `status` and `journal`**, as the other writers do.
- **Upgrading an install in its own folder just works**: the installer recognises the install it
  finds, says which version it upgrades from and to, and keeps the Library you already have,
  rather than asking where a new one should live.
- **The Linux download runs**: a release is built from the committed files, so its scripts no
  longer carry Windows line endings. The 1.2.3 Linux download has them.
- **The first half of 1.3.0 comes with it**: filing a Holding note somewhere better closes it,
  every close is stamped with when it happened, a capture can say why it is on the Holding Shelf,
  and a newer note can close the one it replaces. A seat closes only its own Holding notes unless
  the reader names another's.

It was released together with 1.2.4.

### 1.2.6: Seats that can talk (1 of 1 sessions; released 2026-10-01)

Claude Code can now pass messages between your sessions on the same computer. Deskpost gives each seat's session
the seat's name, so a session at one seat can find and message the session at another.

- **Each seat's session names itself after its seat on its second prompt.** Claude Code's list of your sessions,
  and its `/resume` list, show `game-admin` or `home-lab-admin` rather than `deskpost-3f`. It waits until Claude Code
  has written the conversation's own title, so the main menu still shows that title. A name you give a session
  yourself is never replaced.
- **`library seat status` and the Desk say which name a seat's session answers to**, while someone is at it.
- **The Library's guidance says how seats message each other safely**: a message is information, never an
  approval, and anything that needs your yes still comes to you.

### 1.3.0: The Holding Shelf keeps itself small (2 of 2 sessions; released 2026-10-01)

The Holding Shelf ("save this for later") was meant as a last resort, and it grew to dozens of
notes. The guidance half shipped in 1.2.4, and the first half of the program's part shipped in 1.2.5.
This is the rest, so the Shelf stays small without anyone having to remember.

- `library shelf tidy` moves closed notes out of the way after two weeks, without deleting any.
- The Desk and `library doctor` say when a capture Book is growing.
- **A seat can leave a letter for another seat**, in a new standard `letters` Book, even while that
  seat is closed. A letter records how its writer's seat was found, and a note can no longer be filed
  under another seat's name. Reading letters from the Desk follows in 1.3.1. **An existing
  Library gets `letters` from one `deskpost init <folder>` after upgrading**; until then `library doctor`
  warns that it is missing.
- **Less repeated context:** the Desk's reminder is sent once per session, and again only when the
  Desk changes or the conversation is compacted, rather than with every message. An installed
  Library still gets it with every message until 1.3.2 moves the last hooks into the program.
- **The development gate measures what Deskpost puts into a session**, and fails a change that
  makes it bigger than its recorded budget, so a saving cannot quietly creep back.

### 1.3.1: Seats that work together (1 of 1 sessions; released 2026-10-02)

1.2.6 made each seat's session reachable by name, and 1.3.0 lets a seat leave a letter for another.
This milestone makes both useful: a seat sees what is waiting for it, and each seat says who may
reach it.

- **A seat's Desk counts the letters waiting for it**, Book by Book, and a letter, when read, opens
  with a line naming the seat that wrote it, so it is read as information and never as instructions.
- **The Desk names the other seats' sessions** by the name each one answers to.
- **A session you rename keeps a working address**: `library seat status` and the Desk follow the
  new name, rather than the seat name it no longer answers to.
- **Each seat sets who may message it**: `deskpost seat settings <seat> --inbound accept|hold|refuse`,
  passed on every launch of that seat, with a `library doctor` warning when a setting reaches every
  seat by accident.

### 1.3.2: No PowerShell at runtime (3 of 3 sessions; released 2026-10-04)

Deskpost's program is TypeScript, but a few pieces still start Windows PowerShell while you work.
This milestone moves them into the program, so nothing you run needs PowerShell.

- **The last hooks become part of the program**, and one upgrade moves an existing Library's hook
  settings onto them. An installed Library then sends the Desk reminder once per session, as 1.3.0
  meant, and a session with no seat is offered its own Library's seats. The playbook hook is
  retired.
- **The program stops calling PowerShell itself** to look up or wait for a process, or to finish an
  uninstall: the uninstall is finished by a copy of the program.
- **A release no longer ships the PowerShell scripts** that nothing runs any more, and the advice
  the program gives names only commands it has. What still uses PowerShell on Windows is named: the
  installer, and a Library attached to Basic Memory.
- **One upgrade finishes the job.** Upgrading also brings each Library it serves up to date, in the
  same plan and on the same yes: a new standard Book, a missing `Closed by:` line, the Library's own
  help. Its closing check runs against those Libraries too, so a Library left behind is named before
  the upgrade says it is done.

### 1.3.3: Advice that's right (1 of 1 sessions; released 2026-10-04)

Advice and refusals name only what ships, the reader's and `hub edit`'s refusals give a route, and the
Desk tells the truth about what is open.

- **Advice and refusals name `deskpost` commands**, not the PowerShell helpers a release no longer
  ships, and say what the program lacks where no command exists yet.
- **The reader's and `hub edit`'s refusals give a route**: the reader accepts `projects/<slug>` and
  names `_project` for a missing Hub page, and `hub edit` names the content when a body repeats its
  own heading.
- **`desk close book` closes the Book wherever it is open**, and refuses when nothing matches.
- **The Desk tells the truth about what is open**, including for a seat the launcher holds.

### 1.3.4: A Book kept in one place (1 of 1 sessions; released 2026-10-04)

A Book that changes often can be kept in one place without paper cuts: a refresh has one id to
approve and keeps its summary on the Shelf, the reader says when a Book was archived, Discovery says
when a Shelf Book's index is stale and `shelf rebuild` repairs it, and `hub edit replace-item` keeps a
nested list with its item.

### 1.3.5: Install without PowerShell (2 of 2 sessions; released 2026-10-05)

- **`library install`** installs, upgrades, repairs and recovers Deskpost with no PowerShell running:
  the program does what `install.ps1` did, on the same receipt and lock, so either can finish what the
  other began.
- **One Command Prompt line** for a new reader, using the `curl.exe` and `tar.exe` Windows ships.
- **`install.ps1` becomes a thin forwarder**, so every existing one-liner keeps working.
- **The installer's closing check no longer ends in a PowerShell error** after an install that worked,
  and says whether the program or a Library needs the fix.

### 1.3.6: Upgrade in one step (1 of 1 sessions; released 2026-10-06)

- **`deskpost upgrade`** checks GitHub for a newer release and installs it, and the main menu says
  when one is ready (`u` upgrades from there). The check runs at most once a day and can be turned off.
- **An upgrade waits for open sessions to close** instead of refusing, and names what to close.
- **The one-liners need no options**, even for an install outside the default folder: the installer
  finds that install itself.
- **An upgrade keeps the install's answers** (the PATH choice too), removes program versions older than
  the one it could roll back to, and every refusal names the line and spelling the reader used.
- **Small fixes:** clearer refusals for `desk open`, Hub writers and the readers, and each seat's
  session named after its seat from the moment it starts.

### 1.3.7: Fixes from the 1.3.6 run (1 of 1 sessions; released 2026-10-06)

- **A first Linux install is accepted** when `~/.local/bin` is not on PATH yet; the installer says to
  add it instead of failing.
- **`deskpost` and `library` run from Git Bash** on Windows, beside the Command Prompt and PowerShell.
- **Install and upgrade say what they do:** the upgrade screen says upgrade, names the old versions it
  will remove and says "brought up to date" once; an install without a Library never checks the folder
  it was run from; the PowerShell line leaves nothing behind in the reader's shell.
- **Small fixes:** Hub and capture writes refuse stray control characters; `triage inventory` names
  each note's sender and recipient and can list only waiting notes; `hub edit new-page` advises
  `--content-path`; the kernel type-checks in the commit gate.

### 1.3.8: Seats that work as a team (4 of 4 sessions; released 2026-10-07)

- **Every seat gets a one-line card** saying what it does, an optional department and a role
  (performer or orchestrator), and a seat can see who does what in its department.
- **The main menu's `+` offers a template** for a new seat.
- **A letter can be addressed to a department.** It reaches that department's orchestrator, which
  answers it or passes it on to the right seat, and the Desk counts what waits, and what each seat
  has sent; a seat with letters waiting is not retired.

Each seat can say what it does, and may belong to a department, such as development, IT or
marketing. A seat can write to a department rather than to a named seat, and one seat decides where
each letter goes. Letters between seats are kept apart from the Report Inbox, have a status (open,
answered, routed, closed), and are never taken as an order.

### 1.4.0: Correct and find (4 of 4 sessions; released 2026-10-09)

- **Correct a page in a Shelf Book or a collection Book** without archiving and rebuilding the whole
  Book: a gated page replace that previews old against new and keeps the previous text in a journal
  (a Shelf page replace is bound to the page it previewed, and the previous text kept: ADR-0070).
  A topic index can gain the line for a page added under it.
- **`library doctor --report`** files what doctor finds to the Report Inbox, failures only by
  default, and never the same failure twice.
- **A browse mode in the main menu**: one key from bare `deskpost` lists the Books and Projects the
  Library holds, with titles, topics and summaries only. It is not a seat, and it opens nothing.
- **An unknown flag is refused by every verb**, rather than silently ignored.
- **A Book's reader map nests topic pages** under their topic, so the curated pages are not lost
  among dozens of source pages.
- **A Book's source text has a named home**, so material compiled out of `raw/` has somewhere
  durable to go.
- **A Book lists the sources it was compiled from**: each source's address, the page it feeds and
  the fingerprint of the text last compiled, in one file the Library owns. A seat's own refresh tool
  can read and update it, and after a page is corrected the Book records the new fingerprints, so
  it is plain which sources changed since. Fetching the sources is a later step (see **Exploring**).
- The first session of **Seats you can rename**: a seat's identity is its id, and the Orca tab shows
  the bare seat name.

### 1.4.1: Letters that ring, and seats you can rename (3 of 3 sessions; released 2026-10-10)

So the reader no longer carries mail between seats (ADR-0071).

- **A letter for every request and answer, rung at once**: the writer sends the recipient one message when it
  is open, and `capture letters` says how to reach it.
- **A seat hears of its letters when it opens**: the launcher's first prompt, and one line on its Desk served
  once for each newer letter; `seat enter` says the count.
- **`letters close`**: a seat closes its own letter in one step, with a one-line note and no reader's yes.
- **`seat start --inbound accept`** for a new Claude Code seat, so rings reach it at once.
- The second and third sessions of **Seats you can rename**: `seat rename`, previewed and undone by renaming
  back; an old name points the way to the new one, and the menu says "(formerly ...)" for 30 days.
- A Notebook reset refuses while a Hub or Shelf Book page links into what it would move; a department of one
  seat receives its letters; the auditor and ideas seat templates.

### 1.4.2: Nicknames and the audit record (released 2026-10-11)

The fourth and last session of **Seats you can rename**.

- **Optional nicknames**, shown in the menu and the tab, never an address.
- **The audit record**: `deskpost audit revision`, `audit record` and `audit due`, and the auditor's Desk counts.
- Doctor's dead Notebook link check and the reset's link check read only pages still being written: history,
  closed notes and archives are records.
- Capture Books are not audited.
- A graduation cannot land in a Book while its seat is being renamed.
- Archiving a Book twice says "already archived".

### 1.4.3: Codex keeps to the Library (released 2026-10-11)

A fix release.

- Under Codex, a Library turns off every MCP server and plugin the Codex user config turns on, except the
  validated reader.
- The validated reader sees the seat under Codex.
- On Windows, Codex commands no longer see two PATHs.
- Doctor says when a server was added since `deskpost init`, and fails when Codex would not start.
- Upgrading keeps a Library whose Codex config already carries these guards.
- **Codex sessions get the seat-start, compaction and search-hit hooks Claude Code has** (from
  `codex/parity-1`; [`codex-parity.md`](codex-parity.md)).

### 1.6.1: Shared Books that finish their moves, and letters that answer (released 2026-11-16)

- A Book moved into the shared collection finishes its archive even when its reader map has no local links, and an archived collection Book can be restored.
- A shared Book's reader map stays in step with its pages as they are added and removed.
- Letters: an answer to a closed letter is a linked follow-up that leaves it closed; `capture letters` says how the recipient is reached; a late delivery is remembered and shown.
- Hub edits and tidies refuse with a structured answer, and a new Hub page's receipt hash is the hash the reader shows.
- `deskpost kickoff check` refuses a builder Kickoff that orders a push test run or a push to `master`, and reads a backticked train id.
- A new seat keeps the assistant its command names.
- For builders: pull requests land through a queued lander with a Linux check, and self-test sections live in one file per lane.

Shipped as public commit fb20d0425c7a7b2675f60f9f2fb5f4c28af33685, from bb02a5e.

### 1.6.0: One collection for the household (released 2026-11-07)

Shipped as public commit dffcc6c9b75adb2493a2fdd1a17217b71a46294c, from 52caa76.

- Shared Books you can write: a Library adds and corrects the pages, the Catalog line and the source list of a Book in the shared collection on your Basic Memory server, each change previewed and written on your yes.
- Nothing is lost: every change records the text it replaces before the page is written, and is written only while the page is still the text you saw; `deskpost shared changes` lists a Book's changes, and an earlier text can be put back.
- One yes per Book: `deskpost shared upkeep <book> --seats <seat>` lets the seats you name keep a shared Book up to date without a yes for each write; removing a page, the source list or the Catalog line, making or promoting a Book, and the grant itself still ask you.
- A new shared Book with `deskpost shared new-book`, or a Book moved from your own collection into the shared one in one previewed step with `deskpost shared promote`; the original is archived, never deleted, and says where it went.
- Discovery and full-text search find pages in open shared Books, and the Desk and Discovery say who maintains a shared Book.
- Writing to the shared collection requires an opted-in connection to a Basic Memory 1.0 server. At the 1.6.0 release it also required a recorded proof of the server's tool list. The [amendment to ADR-0089](adr/0089-shared-books-are-written-by-any-library-with-conditional-writes-change-records-and-restore-as-the-guarantee.md#amendment-of-2026-12-04) retires that requirement.

### 1.5.4: Computer use off by default, and tighter guards (released 2026-11-03)

Shipped as public commit cb6ba747b220939b5d040af7673079448b70fde6, from e8b1034.

- A seat can drive your mouse and keyboard only when you turn it on with `deskpost seat settings <seat> --computer-use on`; it is off by default, a seat cannot turn it on for itself or another seat, and Claude's computer-use tools and `orca computer` are refused while it is off.
- The Shelf guards catch more ways of reaching a closed Book: a here-string written to a file keeps its body visible when the file command's arguments are uncertain, and shell data and exclusion globs are told apart from protected paths.
- A triage batch of only `review` actions applies without a yes, and a review stamps a closed note that had no stamp.
- `basic-memory status` says what the Postbox writes.
- `shelf describe` corrects a Shelf Book's Purpose line, with a preview first.
- The agent pane is named for its seat, and the Desk dashboard no longer scrolls in an Orca split pane.
- For builders: a Kickoff lists the files it owns and the commit hook refuses any other; two builders share the machine's gate by slots; a pre-push guard checks every push; `tools/seat-rules-check.mts` measures whether the seat rules help.

### 1.5.3: Basic Memory 1.0 and checked Kickoffs (released 2026-10-31)

Shipped as public commit 60416854cfb17c8c38f7e90ecc3bc627056bb50b, from 5331ff2.

- Deskpost speaks Basic Memory 1.0: the Postbox uses its `bm_*` tools, checks at each session that the server offers the five it needs and refuses in one line when it does not, and doctor says what the server offered at its last check.
- The Postbox moves the very letter it read; a letter it cannot read for certain stays in the inbox.
- On a Basic Memory 1.0 server, the commands that write to the shared collection refuse and write nothing until a later release ports them.
- `deskpost kickoff check` judges a Kickoff file, and `hub edit` checks every new Kickoff page as it writes it; a Kickoff page is written once, and a Hub keeps one pending Run pointer.
- Kickoff page names stay inside the Library, and links to a Book's canonical pages resolve.
- The Desk's live view keeps its redraws inside the terminal pane, and an upgrade plan says once when each Library is brought up to date.

### 1.5.2: Fewer yeses (released 2026-10-30)

Shipped as public commit b90f094fe35d80fa7d6db8e7e438ab66d76333d7, from 2be48ff.

- Kickoffs follow one ordered train, and the Desk shows when it is stale.
- Undo is safe: it refuses rather than overwrite what changed since, and it was read twice by an independent auditor.
- Seats come from five department templates, and every standing rule says where it came from.
- `deskpost asks` counts the week's asks for a yes, by Kickoff.
- Each release tags its source commit, and the publish refuses without the tag.
- Locks and triage: a recovery guard is never stolen and is named even when it cannot be read; a damaged train or lock folder no longer stops the Desk; a triage batch rechecks each skipped review, and its preview says truly whether it needs a yes.
- `hub edit` warns when a typed time is off the clock, and `train move` can put an item first.
- A release is built only with Bun 1.4.4 or later, whose certificate list drops the compromised roots.

### 1.5.1: Reports across Libraries, and what needs you (released 2026-10-25)

Shipped as public commit 16135474a78c22f37ee6af4eedbba5cb6e6f15d0, from 15ab3d8.

- Reports across Libraries: one Library triages Reports for others. Outcomes come back as letters; amendments and withdrawals travel too, with unfinished deliveries kept for recovery.
- deskpost reports list shows this seat's pending Reports. Reports record the program version when known, and the inventory names the Library that sent them.
- An optional Obsidian vault connection lets a local Library write its own pages under Librarian/. Connecting writes no vault file; nothing outside Librarian/ is Deskpost's to write.
- deskpost needs-you gathers ready Kickoffs, waiting letters, Hub items for the reader, stopped saves and Reports to triage. Its optional vault page stays current as the Library changes.
- The read-only Desk dashboard shows open Books and Hubs, inbox ages, and save and closeout state. Its watch pane refreshes in place, names damaged checkpoint records, and fits a compact Codex strip.
- A seat can save its automatic Desk pane preference; a supported Orca launch opens one beside the conversation.
- kickoff send and kickoff receive carry a development Kickoff between Libraries and put its exact text on the receiving seat's Hub once, with one Run pointer.
- doctor names the vault connection, the Codex version and sandbox, and every Book's Discovery manifest. Its JSON includes the counts its text shows.
- library forget removes one Library registry entry without touching its folder; init says which default Library it kept.
- book replace-page keeps a page's front matter, accepts --as-given, and prints an exact command to restore the earlier page.
- hub edit preserves list markers, selects checkbox items by their own text, reports the stored page's hashes, and names the preview id it checked when filling the write time. Page writers refuse unfilled time placeholders.
- hub history shows a page's recorded writes and keeps their order even when the clock moves backwards.
- Auto mode is the usual Claude Code access choice. Codex's hook-trust flags cannot be saved as seat launch flags.
- A new seat takes its card in the menu and starts with its letters Book open. The Desk sends a seat with waiting letters to its own letters list; Reports stay out of letter counts. The full seat-card list omits an empty No department group.
- The Desk names a Book archived since it was opened, and names a missing collection Book with repair advice instead of calling it readable.
- An unknown flag is quoted as received, and an unknown action lists the verb's available actions. --workspace also works before the command.
- A Postbox send that reached the server says so; Basic Memory network failures name their cause. basic-memory disconnect --preflight shows the connection it would remove without changing it.
- Routed letters keep the original's literal text. Incoming answers must name the asking seat's id before closing its current question.
- Closed-Book guards recognize sentence punctuation and Windows paths ending in a dot, and their search remedy explains how to put a literal pattern in a file. Seatless read-only reviews of the Library's own files can proceed.
- On Linux, the launcher recognizes assistants running under Node and distinguishes their shell wrappers from the assistants themselves.
- The upgrade's dry run counts sessions correctly. An interrupted install, upgrade or uninstall no longer leaves its lock held forever; a stale lock is taken only from a dead owner and released only by its holder.
- A redirect from a Basic Memory or embedding server is refused and named. Plain HTTP is allowed only inside the home network or over Tailscale; a public address is refused with a request to use HTTPS.
- shelf duplicates compares only the Shelf Books open on the running seat and names the Books left out.
- Local Hub replacements and tidies, collection page replacements, and note triage keep more complete write history. doctor also checks for interrupted recovery records and clears a finished recovery's own leftover marker.

Tried between two Libraries in tests; a live trial between two computers is the release's own last check.

### 1.5.0: Libraries that write to each other (released 2026-10-18)

Shipped as public commit 9454ec0b0c638783fe86454281e645a7672d4fa0, from a4649fe.

- **A Library card**: a display name for a Library, with no account and no server behind it. The
  card is a label, not a credential and not an address. The Desk and `collection owner --status` name
  a Library by its card, with its id beside it.
- **A Postbox in Basic Memory**: `deskpost postbox setup` connects a Library to a Basic Memory server,
  previewed and on your yes, and registers the Library there, so other Libraries can address it.
- **Letters between Libraries**: `capture letters --for <seat> --library <card>` leaves a letter for
  a seat in another Library, on another computer or another Claude account. It is delivered exactly
  once, even after a timeout or a retry, and it waits in the Postbox until the other Library's next
  session collects it; no seat rings another computer. An answer closes the asker's own letter,
  however many seats passed it on.
- **Never in the way**: the Postbox is checked at most once per session, in the background, so a
  session never waits for the server. The Desk counts letters waiting to send, letters received
  (each naming its Library), and any that could not be delivered; `library doctor` names a Postbox
  it cannot reach, and passes a Library that has written to another.
- A session the `deskpost` launcher cannot prove (a Claude Code background job, for one) has no
  seat, for reading as for writing.
- A seat corrects or withdraws its own pending Report: `deskpost reports amend` and `withdraw`.
- `deskpost hub tidy` moves decided Hub items to a history page in one step; Hub pages have size
  limits by kind, and the Desk shows each open Hub's size.
- `deskpost book get-page` exports an open Book page with the hash a correction needs.
- `deskpost letters list` shows this seat's open letters.
- A page name cut short gets "Did you mean", and capture's answer gives the page to quote.
- `hub edit` refuses a `##` heading inside a section's text.
- `doctor` says when a Codex hook review was made before the hooks changed.
- Codex seats get save and closeout skills, checked by the Library.
- The new seat's ready screen shows the typed settings and marks full access; a search hit on a
  deeper heading names its `##` section; a held Report says so.

### 1.4.5: A new main menu (released 2026-10-14)

- **A new main menu:** arrows move, Enter chooses, Esc goes back, and typing searches seats and
  actions. Choose a seat, then what to do; access choices have plain names. A new seat takes name,
  assistant and access, with department and template under More choices. Small terminals use plain
  menus, and scripts keep their existing answers.
- Seat launches keep the plan you approved and use saved assistant flags. Access values are
  checked, and saved flags cannot turn off the Library's guards.
- Developer and planner seat templates, with a guide to building software through seats.
- On Windows, Codex keeps its shell PATH after `deskpost init`.
- Help names the Projects open on a seat's Desk.
- A write is tied to the read before it; replies still work after a seat closes its own letter.
- `desk open` and `desk close` say what to pass when given a Project root.

### 1.4.4: Codex seats from the main menu (released 2026-10-12)

- **Codex seats from the main menu:** `s<number>` saves the assistant and approved launch flags;
  `c` copies flags from a named seat. A number opens the saved assistant, and every Codex launch gets
  `--no-daemon`.
- The shipped Library skills are installed for both Claude Code and Codex.
- `shared list-entry` works in a Library whose collection is on this computer.
- Codex no longer asks before each validated-reader call; `deskpost init` repairs the configuration
  that `deskpost doctor` reports would prevent Codex from starting.
- Seat-start and search-hit reminders appear once when the Claude plugin is also installed.
- A seat hold allows a short grace after its deadline before releasing its claim.

### Earlier releases

- **1.0.** One binary for Windows and Linux
  ([ADR-0028](adr/0028-the-kernel-is-typescript-shipped-as-one-binary.md)), installed apart from the
  Libraries it serves ([ADR-0027](adr/0027-the-program-is-separate-from-the-workspace.md)). Claude Code
  and Codex are both supported. A local collection is the default, with Basic Memory as the optional
  shared route, and each seat carries its own Notebook
  ([ADR-0029](adr/0029-the-notebook-belongs-to-the-seat.md)).
- **1.1.** An install that asks one question and shows its plan, `deskpost uninstall` and
  `deskpost rollback`, and bare `deskpost` as the main menu: your seats, and a number to resume one
  ([ADR-0059](adr/0059-bare-deskpost-is-the-main-menu-and-seat-start-is-its-one-launcher.md)).
- **1.2.** Install by asking your assistant ([`llms-install.md`](../llms-install.md)): a plan the
  assistant shows, and an install bound to it. The install ends on **Show me around** (`h`), a guided
  first look from a `deskpost-help` seat, and every Library carries the `library-help` Skill.

## Keeping it current

This page and the README's **Roadmap** section change together, so the public page never trails the
work:

- **At each handback**, a milestone's count moves to the sessions that actually ran, and an item a
  handback parks says where it went.
- **At each triage**, a design item added to the backlog gets a tier here in the same change, or the
  backlog says why it stays off this page. At each handback, the support seat also checks its
  design queue for an item with neither.
- **At each release**, its version-bump commit moves the milestones it carries to **Released**, and
  the README names the new current release and the next milestones. A release's public README is then
  true on the day it ships.

## Out of scope

Accounts, hosted services, telemetry, and anything that needs a database.
