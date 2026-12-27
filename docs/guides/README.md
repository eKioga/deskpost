# Library Guides

**Everything in this folder is written for you, the person using the Library.** You work by talking
to the Librarian, so that is how these guides are written: what to ask for, what you will be shown,
and what you are agreeing to when you say yes. Getting into a session takes one command in a
terminal. After that, everything in these guides is a sentence you say.

The rest of `docs/` is design records: dated snapshots of why something was built the way it was,
written for whoever is changing the code. They are not wrong. They are just not addressed to you.

That split is the point of this folder. A guide has to stay **current**, while a design record is
supposed to **freeze**.

## Which one do I want?

| If you… | Read |
| --- | --- |
| have **just installed** and want your first session | [Quick Start](quick-start.md) |
| want to **learn by doing**, safely, in a sensible order | [Learning Path](learning-path.md) |
| are **beginning a new subject** you expect to work on for months | [Starting a New Project](starting-a-new-project.md) |
| want the whole shape **as a picture** | [Workflow Guide](workflow-guide.md) |
| have a **Basic Memory server**, or are **moving from a Basic Memory workspace** | [Basic Memory](basic-memory.md) |

**None of the above, and something just refused you?** Ask the Librarian: "why can't I read that?",
"what happens if I reset?", "where should this go?". Every refusal names what stopped you and what
fixes it.

## In two minutes

A Library is one workspace folder. It holds your **Books** and **Project Hubs**, a **Shelf** of
local Books, and a **Notebook** of working knowledge. The collection is on your own disk unless you
choose to share it. A **seat** is a named place to work, bound to one Project, and it carries its
own **Desk** and its own **Notebook**. There is no default seat, so work starts by sitting down:

```
deskpost seat start <seat> --project <project-slug>
```

That line makes the seat the first time. After that, `deskpost seat start <seat>` is enough. Add
`--command codex` to work in Codex instead of Claude Code for that launch; a new seat also saves that assistant for later visits. Or type just `deskpost`:
the main menu uses arrows to move, Enter to choose, Esc to go back, and typing to search. Choose
a seat, then continue its last conversation, start a new one, or open Settings. New seat asks for
a name, installed assistant and access, then shows a ready screen; More choices offers department,
template and card, and a new seat starts with its `letters` Book open. Settings saves an Assistant and named Access after its preview, and offers Folders,
Exact command and Retire. Every Codex launch gets `--no-daemon`. Codex controls its startup update prompt. Choosing a different assistant
starts a new conversation and keeps the older one resumable in its owner. Small terminals and
`deskpost menu --plain` use numbered sentences for the same choices.

> Then ask **"What's on my desk?"** to see your seat, what is open on it, and what is waiting for
> you.

A session that has no seat **tells you so and asks** which one you want. In Claude Code you can
answer in the conversation, and it lists the seats your Library has.

Seats can reach each other. One seat can leave another a **letter**, which waits in the `letters`
Book even while that seat is closed, and the Desk counts the letters waiting for you. In Claude Code,
one seat's session can also message another's by its seat's name. A letter can also go to a
department, whose orchestrator answers it or passes it on to the right seat, and `deskpost seat
cards` lists who does what. A letter or a message is
information, never an approval: anything that needs your yes still comes to you. Ask the Librarian
"how do seats message each other?" for the details.

A seat closes its own letter once it has read it, with `deskpost letters close` and a one-line note.
For letters kept as history, see [Archiving closed letters](#archiving-closed-letters).
A seat corrects its own Report with `deskpost reports amend`, or recalls it with `deskpost reports withdraw`, until triage has read it.
An auditor seat records what it audited with `deskpost audit record`, and `deskpost audit due` says what
is due again.
To rename a seat, run `deskpost seat rename <seat> <new>`: the seat keeps its letters, Notebook and
history, and its old name points the way to the new one.
To give a seat a nickname, run `deskpost seat describe <seat> --nickname "<nickname>"`: the menu and the
tab show it, but letters still go to the seat's name, never to the nickname.

To see what the Library holds without sitting at a seat, choose **Help and more**, then
**Browse what the Library holds**, or run
`deskpost browse`. To correct one page of a Shelf Book, ask the Librarian: it uses `deskpost book
replace-page`, shows the change first, and keeps the old text so the page can be put back.

Anything that could lose something **shows you exactly what it would do first**, and waits for one
clear yes. Your yes covers that one previewed action and nothing else.

Nothing here will destroy your work by accident. A reset **sets material aside** rather than
deleting it, and asking **"what survived the reset?"** works even in a session with no seat at all.

## Fewer yeses, and a way back

If a Library change needs putting back, ask the Librarian to show the available undo records.
The list says which writes can be restored. Undo refuses to overwrite a file that has changed
since; an older record without the evidence it needs is refused too. It reverses only the
supported recorded writes, rather than promising to undo every action.

For software projects, ask how to build with seats: five department templates give each seat a
starting role, and the orchestrator keeps Kickoffs on one ordered train. The Desk warns when that
train is stale or cannot be read. `deskpost asks` counts asks for a yes from Claude Code transcripts
by Kickoff; it does not read Codex transcripts. The [development loop](../dev-session-loop.md)
records the full workflow.

## One collection for the household

From 1.6.0, shared Books support previewed, recorded writes, new Books, promotion from a local collection and upkeep grants for named seats. Removals keep your yes. See [Writing shared Books](basic-memory.md#writing-shared-books) for the commands and the way back.

## Department groups and Library moves in 1.7.1

A department can have groups such as `games/sbox`, each with its own seats, orchestrator and letter destination. Ask the Librarian to preview moving a seat into a group. `deskpost seat cards` lists the groups and who receives their letters. A letter to `games/sbox` reaches that group; a letter to `games` stays with the parent department. Older Deskpost versions cannot read group-addressed letters. See [Groups inside a department](../seats.md#groups-inside-a-department).

Library moves began in 1.7.1. In 1.7.2, choose the Library once before the checklist for moving in one run described below. Releases also include Linux arm64 zip files, alongside Windows x64 and Linux x64.

Seats can now share default Books by role or department. Ask the Librarian to preview a rule. New seats can decline a default, and closing a default Book keeps it closed across later launches; opening it again restores that choice. See [Default Books](../seats.md#default-books).

## Hubs that show their state in 1.7.0

Ask "what is open on this project?" for the Hub's live state: `deskpost hub status <slug>` checks the records named in Now and Next and says when a source is unavailable. A return briefing includes that view. Hub readers agree on comments, so text hidden in a comment is not treated as current work.

When an item is finished, ask the Librarian to close it. `deskpost hub edit <slug> --mode close-item --match-text "<unique text>"` moves the whole item word for word into history and leaves a pointer; it does not discard the record. Builder Hubs can queue up to three Kickoffs in order. Each one starts only when you type `Run <id>` in a fresh builder session; a queue never approves a new action by itself.

Every close has its own heading in history. Tidy keeps history pointers outside tables and names the history headings. See [Hub item and section edits](#hub-item-and-section-edits).

Program output keeps your wording and punctuation as typed.

Before moving: save your files and use an independent terminal outside the Library folder, rather than a terminal that closes with Orca. Leave Orca and Obsidian closed while the move runs.

```
deskpost library move <destination>
```

The move finds an explicit `--workspace` first, then the nearest Library marker, then the registered Libraries. One registration works from any folder; several require a choice. The checklist names blockers together and updates as they close. Choose **Move it now** when ready. `--plain`, a nonterminal, and `--preflight` use numbered text; `--details` adds the complete rewrite and History inventory. Agents prepare a preview and give you its command. A ready preview exits 0, a not-ready preview exits 3, and a refusal exits 1.

Esc or Ctrl+C before promotion cancels with exit 130, restores the old folder and retains any partial copy. After promotion, the move acknowledges cancellation and finishes. If another program prevents restoration, close it and use the printed recovery command. Preview `--rollback <run-id>` to restore a move, or `--resume <run-id>` to finish one past promotion; apply only the command that preview gives you.

Detection and kept copies protect bytes; rename does not exclude all writers. A retained handle can write into the old folder. Changes detected before promotion stop the move; later changes are named in the receipt and kept for comparison. Once all is well, `deskpost library move --clean-up` offers only unchanged copies recorded by a move. Tick the copies and type `delete`; plain use takes `--preflight` followed by its exact `--user-confirmed --plan-id` command. Changed, replaced, linked, live or unfinished copies are kept.

The move counts old-path matches in `.db` contents and never rewrites those files. Reopen the workspace in Orca afterwards. Uncertain matches are listed for hand edits; unreadable path forms refuse the move. Comparing TOML keys across tables can block a safe move. A relative folder shaped like an option or ending in a space or quote can be rewritten when it directly precedes the path in the same value.

### Hub item and section edits

- `deskpost hub edit <slug> --mode remove-item --match-text "<unique text>" --preflight` previews removing one list item with its nested lines or one table data row. Apply with `--user-confirmed --plan-id <id>` after approval.
- `deskpost hub edit <slug> --mode replace-cell --match-text "<unique row>" --column "<unique header>" --content "<one line>" --preflight` shows the old and new row. It escapes literal pipes. Apply with approval and the plan identifier when an existing line would be dropped.
- `deskpost hub edit <slug> --mode add-section --section "<new>" --before "<existing heading>" --content-path <file>` inserts a level-two section. Close code fences and comments in the file so subsequent headings stay visible.

A new Kickoff that is too large to send can warn when you write it to a local Hub. It can still be used there if it passes the other checks. `deskpost kickoff send` refuses an oversized page.

## Shared moves and letters in 1.6.1

A move into the shared collection finishes even when the original Book's reader map has no local links.
Archived collection Books can be restored. A shared Book normally updates its reader map with page additions and removals. If the page change lands and the map update fails, see [Writing shared Books](basic-memory.md#writing-shared-books) for the separate repair.

Answering a closed letter leaves it closed and adds a linked follow-up. Capturing a letter says how its
recipient is reached, and a late delivery is remembered and shown. Hub edits and tidies give structured
refusals; a new Hub page's receipt hash matches the reader's hash.

For builders, Kickoff checks refuse push test runs and pushes to master, and read a train id in backticks.
Pull requests go through a queued lander with a Linux check, and self-test sections live in one file per lane.

### Archiving closed letters

From 1.7.13, old closed letters file themselves. Each time a letter is written or closed, up to 50 letters closed more than seven days ago move to a folder beside the letters Book's pages. Waiting letters stay, and so do letters to or from another office. You run nothing and approve nothing, because a filed letter is unchanged.

With `letters` open, a filed letter opens by its old name, such as `notes/2026-12-01-a-question`. `deskpost letters list --closed` lists it, and its recipient can still answer it. A search of the open Books reads filed letters last, newest month first, and says when it did not reach them all.

You no longer need to archive letters by hand to make room. The command is still there: `deskpost shelf tidy letters --archive --preflight` shows which closed letters would move into read-only monthly Books. It selects eligible letters closed before yesterday began in UTC, so a closed letter waits one to two days. Kickoffs and handbacks stay. After approval, apply `deskpost shelf tidy letters --archive --user-confirmed --plan-id <id>`. Deskpost can refuse if too few letters qualify. Preview again if a planned letter was reopened, edited or filed by itself meanwhile, or if more letters qualify after midnight UTC. An interrupted archive has its own recovery preview and approval, and letters cannot be written until it is recovered.

If a letter is in a monthly archive Book, the lookup or `deskpost letters list --closed` names that Book and the command that opens it. Open it alongside `letters` to read the old address or, if you are the recipient and the sender can still be resolved, answer with a linked follow-up. The archived letter remains read-only.

## Basic Memory 1.0 and checked Kickoffs

The Postbox now needs Basic Memory 1.0 or, from 1.7.7, 1.1; see [Basic Memory](basic-memory.md) for the server change.
For builders, `deskpost kickoff check` checks a Kickoff file, and each new Kickoff page is checked as it is written.

## Computer use off by default, and tighter guards

Only you turn on a seat's mouse and keyboard access with `deskpost seat settings <seat> --computer-use on`; see [Seats](../seats.md).
A `triage batch` containing only review actions applies without a yes.

## Upgrading

On Windows, run `deskpost upgrade` from a terminal outside the sessions the install serves, or choose **Upgrade to <version>** when the main menu offers it. The Command Prompt installer and PowerShell forwarder can also upgrade an existing install. Close any sessions the installer names.
On Linux, rerun the [install.sh line](../../README.md#install-from-a-terminal) to apply the upgrade. `deskpost upgrade --check` checks availability.
After upgrading, an ordinary command that opens a Library can run restart recovery on the current boot.
From 1.7.12, the main menu opens without the recovery notice. Run `deskpost doctor` to see the
report while it is current. Pending checkpoint requests are no longer listed as recovery findings.
If the Linux installer exits with status 3, the new version is in place and one of the closing
doctor checks found a problem. Read the doctor's output before deciding whether to roll back.
On Windows the upgrade normally brings the Libraries it serves up to date in the same plan and
names any it left behind. A Library the install does not serve still needs
`deskpost init <folder>` afterwards. `deskpost rollback` switches the program back and names the
lines to restore in each Library by hand; it does not rewrite a Library.

From 1.7.3, Deskpost uses its own program for its hooks and Basic Memory reader on Windows and Linux. The Windows PowerShell installer forwarder is still available.

## A Library still on the PowerShell tools

These guides describe the Library that the `deskpost` program installs. A Library that is still run
by the repository's PowerShell tools has **one shared Notebook** whose topics seats own. That is the
layout before ADR-0029. Its reset and ownership rules are the ones in
[`docs/seats.md`](../seats.md). Installed releases stopped shipping those tools in 1.3.2.
Deskpost 1.7.4 also removes them from the source checkout.

## Where everything else lives

- [`docs/_index.md`](../_index.md): the map to all documentation, guides and design records alike.
- [`CONTEXT.md`](../../CONTEXT.md): the glossary, and the only authority on what these words mean.

Two more are **not** written for you, in case a guide sends you there for the fine print.
[`docs/seats.md`](../seats.md) is the full seat contract, and
[`docs/librarian-operation-playbooks.md`](../librarian-operation-playbooks.md) is the exact procedure
the Librarian follows for every consequential operation. Both are maintenance documents: useful if
you want to know precisely what a refusal means, never required to do the work.
