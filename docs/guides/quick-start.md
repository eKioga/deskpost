# Quick Start

> Your first session, from a fresh install to your first answer. It takes about ten minutes.
>
> Not installed yet? The [README](../../README.md#install) has the one line for Windows and the one
> line for Linux. Come back when the installer's `deskpost doctor` has passed.

## The one sentence

Your assistant, the **Librarian**, reads only what you have deliberately **opened** on your **Desk**,
so "what does it know right now?" always has an answer you can point at.

Everything else follows from that. A Desk belongs to a **seat**, which is a named place to work.
Nothing sits you at one by default, so the first thing any session needs is a seat.

## 1. Sit down at your first seat

The main menu is the way in, and the one you will use every day:

```
deskpost
```

Type it in any terminal. Inside a Library it opens that Library; anywhere else it opens your
**default Library**, the first one you made. With no seats yet, choose **Make your first seat**,
**Show me around**, or **Quit**. Use arrows to move and Enter to choose. Esc goes back; on a search
screen it clears your search first. A single click highlights a choice; a double-click chooses it.

**Show me around** starts the Librarian in a seat called `deskpost-help`, as your guide. From
1.7.9, when the tour ends it offers to retire that seat, archiving its Desk and conversation
record: Enter retires it, so the next tour starts fresh, and `k` keeps it as an ordinary seat you
can come back to. Once seats exist, find it under **Help and more**.

**Make your first seat** asks for three things: a name such as `home-lab`, an installed assistant
(Claude Code or Codex), and how much access it should have. The access choices use plain names,
with their exact settings shown underneath. Codex's usual choice is **Work in its own folders**;
Claude Code's is **Auto mode**. Full access requires typing `full` to confirm.

The ready screen lets you make and start the seat, make it for later, or choose **More choices**
for a department, template and card. It makes:

- a **Project Hub**, `home-lab`: the durable record of one piece of work, what it is for, what is
  open, what was decided. An existing Hub of that name is reused.
- a **seat** of the same name, bound to that Project, with the Hub open on its Desk, and its
  `letters` Book too when the Shelf has one.

Your assistant and access are saved before the seat starts. Every Codex launch gets `--no-daemon`
automatically. Codex controls its own startup update prompt.

**Next time, `deskpost` shows your seats**, with the most recently used free seats first and seats
open in another window grouped below. Type to search seats and actions immediately. Choose a seat,
then **Continue last conversation**, **Start a new conversation**, **Settings**, or **Back**.
A seat with no conversation offers **Start its first conversation**. The most recent free seat can
also have a **Continue** choice at the top of the main screen.

Choose **New seat** to make another. **Help and more** offers the guided seat, **Browse what the
Library holds**, **Basic Memory**, and plain text menus for this visit. **Quit** leaves the menu.
A seat open elsewhere tells you to switch to its other window; a live claim cannot be taken over.

**Set Codex once for an existing seat.** Choose the seat, **Settings**, **Assistant**, then **Codex**.
**Access** saves a named choice or **Type my own settings** after a preview. Settings also offers
**Folders**, **Exact command**, and **Retire**. Changes apply at the next start. If the last
conversation belongs to Claude Code, starting Codex leaves it resumable in Claude Code.

For a small terminal, or `deskpost menu --plain`, the same choices use numbered sentences: type
a listed number or part of a seat's name. Plain text can also be selected under **Help and more**
for this visit. Scripts using `--script` retain the older typed commands and creation protocol.

Made the program without a Library (`-Library none`)? `deskpost setup <folder>` makes one, shown
first and made on one Enter.

## 2. Ask where you are

In the session that just opened, say:

> **"What's on my desk?"**

You get your seat, what is open on it, your Notebook, anything waiting on the Holding Shelf, and
the letters other seats have left for you.
Whenever something surprises you, ask this again. It answers most questions about why something
happened.

## 3. Open a Book and read from it

> **"What Books are there?"** … then … **"Open the *X* Book."** … then ask it something the Book
> covers.

Browsing lists what the Library holds. The first ordinary command that resolves a Library can run recovery for the current boot. Opening a Book needs your seat. Once a Book
is open, the Librarian reads real pages through the Library's validated reader and cites them. It
never assembles an answer from a search.

A new Library has no Books yet. You make your first one on the Shelf by asking, for example "make a
Shelf Book for my recipes".

## 4. Meet a guard

Ask the Librarian to read a page of a Book that is **closed**. It will refuse, name the Book, and
offer to open it. Ask it to "just peek at the file" and it will refuse again. The guard covers
shell commands too, not only the proper read.

**That refusal is the product working.** A closed Book is unavailable, even though its files are
sitting on your disk.

## 5. Save something for later

> **"Save this for later: *…whatever you just worked out.*"**

The Librarian first looks for its home: your Project Hub, a Book, or the Notebook. On a fresh
Library nothing fits yet, so it lands on the **Holding Shelf**, the last-resort shelf for notes with
no other home. Saving there needs no open Book and no approval, because it can only add a page, and
it survives a reset. **Reading the note back does need the Book open**, as it
does for any Shelf Book: say "open the Holding Shelf" first. The note's name carries today's date
as your own clock reads it.

If something in the Library itself misbehaves, say **"report this to the Report Inbox"** instead. It
is the same kind of note, filed where a defect belongs, with the command that failed and what it
printed. And a note meant for **another seat** is a letter: say "leave a letter for *that seat*", and
it waits in the `letters` Book until that seat reads it.

Old closed letters file themselves; see [Archiving closed letters](README.md#archiving-closed-letters) for opening one by its old name.

Closed notes do not pile up: "tidy the Holding Shelf" moves notes closed more than two weeks ago out
of the way, after a preview, and deletes none of them.

From 1.7.13, a save or closeout accepts `updated <page>` for another seat's Hub when a successful
write to that page was recorded since the last clean save. It gives no permission to write there.

## 6. See a preview, and stop there

> **"Show me what a reset would do. Don't do it."**

Anything that could lose something **shows you exactly what it would do first**, and waits for one
clear yes. Your yes covers that one previewed action and nothing else. A reset is the example
because it is the one people worry about, and it is gentler than the word suggests:

- it takes **your seat's** Notebook and nothing else;
- it **sets the material aside** in a dated quarantine rather than deleting it;
- it **leaves your Desk open** unless you ask for it to be cleared.

"What survived the reset?" lists the quarantines, and "put that back" restores one.

## An optional vault connection and what needs you

If you use Obsidian, you can connect an existing vault so the Library can put its own pages there.
Ask the Librarian to connect it. The Library must be local, and the vault must already contain
`.obsidian/` and `Librarian/`. The preview checks the folders and names anything that needs fixing:

```text
deskpost vault connect <folder> --preflight
deskpost vault connect <folder> --user-confirmed --plan-id <id>
deskpost vault status [--json]
```

Approve the preview before the second command, using the id it returns. Connecting writes no vault
file. Deskpost writes only inside `Librarian/`; the vault's own files outside it stay yours.

Ask "what needs me?" for the work waiting across the seats: ready Kickoffs, letters, Hub items
addressed to you, stopped saves and Reports to triage. `deskpost needs-you [--json]` reads local
records. An ordinary run that resolves a Library can also run the first restart check of the current boot. Its text form lists a seat whose save or close-out
stopped on a gap of its own apart, under "Stopped on a gap the seat fixes (nothing for you to
do)": the seat fixes it, and it is not counted as yours. From 1.7.9, a Kickoff sent to a seat
in another office names that office and says its run state there is unknown here. An interrupted or unreadable attempt is named separately. A held seat means the work may be running. A later revision, verified stop or matching handback applies to the destination it names. With the
connection's `needs-you` feature on, `deskpost needs-you --write` puts that view in
`Librarian/needs-you.md`, leaving an unchanged page alone.

From 1.7.12, a dated Decision can clear a tagged ask from this view. Write the ask with
`(ask YYYY-MM-DD-a)` and include `answers ask YYYY-MM-DD-a` in the Decision, dated the same day
or later. The original Hub item stays on the page.

To remove the connection, preview `deskpost vault disconnect --preflight`, then approve it with
`deskpost vault disconnect --user-confirmed --plan-id <id>`. This removes the connection record
only; it touches no vault file. The connection and its page are optional.

## An optional Desk dashboard

For a compact view beside your conversation, ask for the Desk dashboard. It shows the seat's open
Books and Hubs and how long inbox items have waited. The dashboard reads those records. Its first ordinary run that resolves a Library can also check the current boot.
From 1.7.7 it shows only that seat's own Desk; an orchestrator's view adds one line for what needs
you, one per builder and one for the train's front car. From 1.7.8 that view also adds one
`Gap for <seat> to fix:` line when a seat's save or close-out stopped on a gap of its own.
A builder line can name an interrupted attempt, an unknown state or the office a Kickoff was sent to. A seat claim or a remote send alone does not prove the Kickoff has started. Certain refusals before writing and verified repairs can settle new closeout gaps. Older gaps still need matching evidence.

```text
deskpost dashboard [--seat <name>] [--width <n>] [--json]
deskpost dashboard --watch --seat <name> [--interval-seconds <n>] [--width <n>]
```

The first command shows one view. The second keeps a terminal pane up to date for the named seat;
stop watching when you are done. The dashboard is optional: you can still ask "what's on my desk?"
in the conversation.

## Returning to your project

Ask "brief me on this project" to see its orientation and live Hub state. Ask the Librarian to close a completed Hub item into history. See [Hubs that show their state](README.md#hubs-that-show-their-state-in-170) for status and builder queues.

Before moving, save your files and use an independent terminal outside the Library folder. Run `deskpost library move <destination>` there. It finds `--workspace`, the nearest marker, or a registered Library, in that order; several registrations require a choice. The checklist updates as blockers close. Leave Orca and Obsidian closed until it finishes. `--plain` and `--preflight` give numbered text; `--details` adds the full inventory. Preview exits are 0 ready, 3 not ready and 1 refusal. Esc or Ctrl+C before promotion restores the old folder and keeps a partial copy, with exit 130; after promotion it finishes. Use the printed `--rollback` or `--resume` recovery preview before applying its command.

Detection and kept copies protect bytes; rename does not exclude all writers. Retained handles can write into the kept old folder, so compare any late changes the receipt names. Once all is well, `--clean-up` deletes only the unchanged copies you tick and confirm by typing `delete`; plain use needs its exact preview command. The move counts old-path matches in `.db` contents and never rewrites those files. Reopen the workspace in Orca afterwards. Uncertain matches stay for hand edits, and unreadable old-path forms refuse the move. Comparing TOML keys across tables can block a safe move. A relative folder shaped like an option or ending in a space or quote can be rewritten when it directly precedes the path in the same value. See [the move guide](README.md#department-groups-and-library-moves-in-171) for recovery and clean-up details.

## When something refuses you

Three questions answer almost everything, and "what's on my desk?" answers all three:

1. **Is this session at a seat?** A session with no seat can read the Library's own files and
   nothing else. It will say so and ask which seat you want.
2. **Does it hold the seat?** Only one session at a time works at a seat. A second session at the
   same seat is refused, so start another seat. Seats cost nothing.
3. **Is the Book open at *this* seat?** Desks do not share. What is open at another seat is not
   open at yours.

`deskpost doctor` in your Library checks the installation itself: the guards, the reader, and each
assistant's settings. As an ordinary command it can also run a restart check when it resolves a Library, and it can repeat a notice from the current boot. Every check result names its remedy when one is needed.

## Where to go next

- [Library Learning Path](learning-path.md): eight things to try in order, each proving one piece
  of the design, with what to look at afterwards.
- [Starting a New Project](starting-a-new-project.md): a real long-running subject, from Hub to seat
  to first compile.
- [Library Workflow Guide](workflow-guide.md): the same behaviour, drawn as pictures.

For shared Books on another computer, 1.6.0 adds previewed, recorded changes, new Books, promotion from this Library's collection and upkeep grants for named seats. Removals keep your yes. See [Writing shared Books](basic-memory.md#writing-shared-books).
