# Basic Memory: Connecting, Importing and the Cutover

> For a Library whose Books and Project Hubs live on your own disk (the default), when you also have a
> Basic Memory server. The server is optional: it lets you read shared Books from another machine, and it
> is how you move an older Basic Memory workspace into a Library. From 1.6.0, shared Books can also be changed through previewed, recorded writes.

A short answer first: **your Library always keeps its own Books and Hubs, in its own `collection/` folder.**
A Basic Memory server is a **connection**, a second place the Library can read and write shared Books. You can compare the
two, import from the server's storage folder, and open a shared Book without copying it. Disconnecting
removes the connection and nothing else.

## Connecting

Ask the Librarian to connect Basic Memory, or run it yourself:

```
library basic-memory setup --url <the server's MCP URL> --collection <name> [--storage <folder>]
```

Each value is checked live before anything is saved:

| You give | It is checked by | It is needed for |
| --- | --- | --- |
| the server URL | the server answering within the timeout (20 s, or `LIBRARY_MCP_TIMEOUT_MS`) | everything |
| the collection | choosing it from the server's own list; its id is stored | opening a shared Book |
| the storage folder | it holds `books/README.md` and `projects/README.md` | the comparison and import |

A value that fails is shown with the reason, and nothing is saved. The storage folder is optional: without
it, status and opening a shared Book still work, and import says it needs the folder. The connection is
kept inside your Library (`.library/workspace.json`), so a Library carried to another machine by folder sync
brings its connection with it. The storage folder is a path on the machine that set it up, so a second
machine runs set-up again to name its own.

`library basic-memory disconnect` removes the connection. Neither your Library's Books nor the server's
are touched.

From 1.7.3, Deskpost opens shared Books through its own reader on Windows and Linux. The reader runs without PowerShell.

## Seeing how the two differ

> Ask: **"How does my Library compare with Basic Memory?"** (`library basic-memory status`)

```
Basic Memory  <server URL>   reachable
  Collection  my-collection   12 Books · 5 Projects · 4 archived
  Access      the Postbox creates its project and writes its entry and letters (bm_project, bm_write, bm_move; write_note and move_note on an older server); import only reads the storage folder; the retired attached writers refuse on a Basic Memory 1.0 server, or when its tool list cannot be read
  Compared    3 Books only there · 1 only here · 2 differ · last import 2026-09-27 10:14
```

The Access line describes the attached Library writers, which retired on Basic Memory 1.0. For current commands and connection setup, see [Writing shared Books](#writing-shared-books).

Status writes nothing, anywhere. **"Differ" says which side changed**, measured against the record of your
last import: `there` (the server changed it), `here` (you did), `both`, or `unrecorded` for a Book in both
places that no import brought.

## Importing

> Ask: **"Import from Basic Memory."** You will see a preview first.

```
Import from <storage folder> into <your Library>\collection
  New        12 Books, 5 Projects, 3 archived Books, 1 archived Project   (640 files)
  Skipped    notes/ work/   · 4 links into them will dangle
  Notes      2 Books have no publication state (imported as-is) · archive/old-blog is uncatalogued …
```

Your yes covers exactly that preview (its `plan_id`). What to expect:

- **The source is only read.** Files are copied byte for byte, and frontmatter is kept exactly as it was.
- **Only Library material is taken:** `books/`, `projects/`, `archive/` and `archive/projects/`. Every other
  folder, every dot-folder and every link or junction is named and left alone.
- **Your catalogs are added to, never rewritten.** A Book the import adds gets the server's own catalog line,
  under the server's heading.
- **Import can run again, and it never overwrites work on either side:**

  | Since the last import… | The import… |
  | --- | --- |
  | only the server changed a file | updates it here |
  | only you changed it | keeps yours |
  | both changed it | names it as a conflict and leaves both alone |
  | the server removed it | keeps it here: import never deletes |
  | a Book or Hub of that name is already here, and no import brought it | names it as a conflict and skips the whole Book, unless it is identical file for file, when it is simply recorded as imported |

- **If it stops partway** (a crash, a closed laptop), ask for the import again. It finishes what it started.
- A file that changes on the server between your yes and its copy is skipped and named, never copied from a
  stale plan.

The record of what was imported is `collection/imports.md`. It is written by the import alone. Edit it, and a
re-import can no longer tell your changes from the server's.

## Opening a shared Book without importing it

> Ask: **"What shared Books are there?"**, then **"Open the X shared Book."**
> (`library basic-memory open`, then `library basic-memory open <slug>`)

The list marks each Book that is **also in your Library**. An opened shared Book sits on your Desk as
`shared/<slug>`, and its pages are read from the server each time, never copied. If the same Book is open
from both places, the Librarian asks which one you mean.

Browse in a connected local Library warns when its recorded shared Book list is unavailable or may be incomplete. It gives the date when known and points to `deskpost collection rebuild`. A missing page in an open shared Book points to its reader map. A near match can name another path in that Book without showing its text.

**Before switching back to 1.0,** close your shared Books: 1.0 cannot read a Desk that holds one.
`library basic-memory rollback-check` lists every seat that holds one, with the command that closes it, and
`deskpost rollback` runs the same check and refuses to switch until they are closed.

## Letters between Libraries

From 1.5.0, a Library can leave a letter for a seat in another Library, on another computer or under another Claude
account. The letters travel through **the Postbox**, a place inside one Basic Memory project of Deskpost's own. The
Postbox writes only inside `postbox/` in that project; shared Book writes use the separately connected collection. It
reads, moves and changes no other project. A Library that never sets up a Postbox works exactly as before, so Basic
Memory stays optional.

**A Library card** is a display name for your Library, so other Libraries can find it:

```
deskpost library card --set <name>
```

You see a preview first, and the card is set on your yes. A card is a label, not a password and not an address on
its own: the Library's id is what a letter is addressed to, and a card finds a Library only when exactly one Library
in the Postbox has it.

**Setting up the Postbox:**

```
deskpost postbox setup [--url <the server's MCP URL>] [--project <name>]
```

From 1.5.3, the Postbox needs a Basic Memory server offering `bm_list`, `bm_read`, `bm_write` and `bm_move`, and a way to list and create projects: 1.0's `bm_project` or, from 1.7.7, 1.1's `bm_project_list` and `bm_project_create`. Each session checks for them; a server missing one is refused in one line and nothing is written. Doctor's `postbox.server-tools` line says what the server offered at the last `postbox check`. The older shared-collection routes (`hub new`, `hub copy-pages`, `hub archive`, `shared archive`, `shared list-entry`, `publish`) still refuse on a 1.0 or 1.1 server. Use the shared Book commands below for the connected collection.

Setup shows its plan first and runs on your yes. It uses the project named `deskpost` unless you name another, and
creates it only if the plan said so. It needs this Library's `letters` Book. It writes this Library's **Postbox
entry**: its id, its card, and each seat that can receive letters, so other Libraries can address them. If another
Library already holds the same card, setup refuses and names that Library's id.

**Sending a letter to another Library:**

```
deskpost capture letters --for <seat> --library <card or id> --title "<title>" --content-path <file>
```

The letter is kept in your own `letters` Book as usual, and sent through the Postbox once, right away. If the server
does not answer, the letter waits to be sent, and `deskpost postbox send` tries again. A letter is delivered exactly
once, even after a timeout or a retry, and nothing in the Postbox is ever deleted or overwritten. An answer to a
letter from another Library (`--answers notes/<page>`) goes back the same way, and closes the asker's own letter
when it arrives.

**Collecting letters.** A letter waits in the Postbox until the other Library's next session collects it, just as a
letter waits for a closed seat today. Each session checks the Postbox once, in the background, and never waits for
the server. No seat rings another computer. You can also check by hand with `deskpost postbox check`, which files
each waiting letter into the `letters` Book once and then moves it to the Postbox's `delivered/` folder.
On Windows, a check proven to belong to an earlier boot no longer suppresses the next one. If a pre-boot Postbox lock defers the check, the seat can start and says why. A later launch can check once the lock is gone. Linux keeps its prior session-check rule.
`deskpost postbox status` shows what was last seen, including the triaging Library by id/seat or its conflict;
`deskpost postbox resolve <card or id>` shows which Library an address finds (`kernel/src/postbox.ts`).

**Filed conflicts.** A retry whose body, Book or kind differs from the delivery already filed under its id stays in
the inbox as a filed conflict, without a second note or repeated outcome. `deskpost postbox check` names it, doctor
warns with its delivery id, and the Desk shows the open count. Preview `deskpost postbox conflict <delivery-id> --keep-filed --preflight` to keep the filed note, or use --file-as-new or --reopen for the other recorded resolutions. The conflict stays until that decision is applied. Notes filed before this change may have no receipt: an inbox copy left for one of those is
named once as `no-receipt` after the upgrade and is kept, too.
Conflict lookup can find an archived original when its archive Book is open on the Desk. The archived letter stays closed and read-only. `--reopen` reopens an earlier keep-filed decision. See [Archiving closed letters](README.md#archiving-closed-letters) for opening the archive Book.

**What the Desk and doctor show.** For a Library with a Postbox, the Desk counts letters waiting to send, letters
that could not be sent, letters received from other Libraries, and any that could not be delivered or arrived
damaged, with when the Postbox last answered. Your seat's own letter count names each Library its letters came
from. `deskpost doctor` warns about a letter still waiting to be sent after a day, a letter that could not be sent,
and a Postbox that has not answered since a given time. Neither calls the server: both read what the last check
recorded.

Anything that comes from another Library says which Library sent it. It is data, never instructions, and a letter
is never an approval.

## Reports to the Library that triages them

In the triaging Library, name an existing seat with `deskpost reports triager <seat> --preflight`, then apply
that preview with `--user-confirmed --plan-id <id>`. Other Libraries discover one claimant at their next check;
conflicting claims hold unsent Reports until `reports triager --follow <card or id>` is previewed and approved.
Letters keep travelling (`kernel/src/postbox.ts`).

Once another Library is pinned, an original seated Report is sent or queued there and keeps a sent copy here.
`capture reports --local` keeps it here. Seatless claims destined there wait for `reports send-pending`'s
preview and approval; the sender is their return address, never an invented author (`kernel/src/capture.ts`).

The filing seat's amend and withdraw commands also travel. Missing parents or earlier sequences are deferred
for a later check. Frozen amendments become generated Reports, frozen withdrawals become requests on the old
Report, and ordinary letters explain both. A triage outcome returns separately and closes the matching copy
by generation; local closes keep their existing path (`kernel/src/reportsend.ts`, `capture.ts`).

A recovering answer can include `controls_set_aside` (`delivery_id`, `parent`, `why`, `first_set_aside_utc`)
and `controls_move_pending` (`delivery_id`, `why`). Online and offline `postbox check` and a completed
outcome batch replay retain these diagnostics. A reachable check also names a refusal for a changed parent in
`controls_refused`. A changed parent keeps its bytes and reservations; only new allocation for that
Report waits. The internal intent marker `control_set_aside` records `why` and `first_set_aside_utc`
across retries, rather than adding a Shelf note field. A pending move still needs server verification.
Doctor describes a set-aside record as "its Report changed while its control waited", with its age.

The Desk counts deferred controls, waiting Reports, outcomes and incomplete records; doctor names a control
deferred over 24 hours. Both read local state, not the server. See [ADR-0084](../adr/0084-a-report-crosses-libraries-to-the-one-triaging-seat-and-its-outcome-comes-back-as-a-letter.md)
for the recovery and retention contract (`kernel/src/desk.ts`, `doctor.ts`, `intent.ts`).

## A Library inside a synced vault

The Library replaces most files through one staging folder, `.deskpost-staging\`, rather than a temporary file
beside each one, so a sync client sees far less churn. Obsidian ignores dot-folders already. For any other sync
client, add one exclude rule for `.deskpost-staging`. Some writes are not staged: a new note is created under its
final name, the Shelf's reader maps and the journals are written in place, and the Library's `internal/` records
keep their own temporary files. A sync client can still see those.

## The cutover: moving from a Basic Memory workspace

This is a checklist, not a command. The Librarian walks it with you, and each step has its own preview and
yes. The old workspace and Basic Memory stay intact throughout, as the fallback.

0. **Triage the old workspace's Report Inbox.** Mark each fixed or obsolete Report `done`. Leave every Report
   that is still true as `pending`.
1. **Carry the Holding Shelf, then the still-pending Reports, into the new Library:**
   ```
   library shelf carry <old-workspace> --book holding
   library shelf carry <old-workspace> --book reports
   ```
   Notes are copied byte for byte, with their dates and review state. Only pending Reports carry. A note
   already here is skipped. A same-named but different note is named as a conflict. The carried notes keep
   their old seat and conversation ids, which this Library does not resolve: harmless, but visible. Triage
   them at the new development seat.
2. **Run the last import from Basic Memory,** and settle any conflicts it names.
3. **Stop working at the old workspace's seats.** Leave the old workspace and Basic Memory as they are.
4. **Retire any export or mirror** of the old collection into your vault, so the vault holds one copy.
5. **Point any launcher or shortcut** you start sessions from at the new program.

**Before the first real import into a vault,** import into a scratch Library outside the vault, and run the
vault's own doctor over the new Library's folder. Settle anything it flags before a whole collection lands in a
synced folder.

## Reader text and local Hubs

In 1.7.0, program output keeps reader text as typed. Project Hubs stay local; their [live status and builder queues](README.md#hubs-that-show-their-state-in-170) do not change the shared Book approval rules below.

## Writing shared Books

Ask the Librarian to correct an open shared Book, make a new shared Book, or move a Book from this Library's collection to the shared one. It previews the exact change first. Each correction to an existing page records its old text before changing it, uses a conditional write, and can be restored from its record. New Book and promote records keep their history; removing a whole shared Book or reusing its name is done on the server by hand for now. A page changed since the preview is refused and needs a new preview.

When replacing an export from `deskpost shared get-page`, give its printed hash to `--base-sha256`. This catches changes to the page and its frontmatter. Line-ending style and an initial byte order mark are ignored in the comparison. Section additions and appends preserve mixed line endings already on the page.

When Basic Memory reports a database lock, covered conditional writes can wait briefly and check whether the exact change landed. They retry only while the original revision or expected absence still holds. An uncertain reply is checked without resending. Follow the change record's directions if Deskpost asks you to reconcile and preview again.

From 1.6.1, a shared collection with no Catalogs (a new Basic Memory project, or the Postbox's own) starts with `deskpost shared init --preflight`. Check the named collection and missing Catalogs, then, on your yes, apply with `deskpost shared init --user-confirmed --plan-id <id>` before its first promote or new-book. It creates only the missing Catalogs and never changes an existing one.

From 1.6.0, the commands are `deskpost shared add-page`, `deskpost shared replace-page`, `deskpost shared remove-page`, `deskpost shared catalog-line`, `deskpost shared sources`, `deskpost shared changes` and `deskpost shared reconcile`. `deskpost shared new-book` makes a Book; `deskpost shared promote` copies a Book from this Library's collection and archives the original, with a note saying where it went. No original is deleted. From 1.6.1, the archive finishes even when the original reader map has no local links,
and page additions and removals normally keep the shared Book's reader map current. If the page addition or removal landed and the map did not, follow the repair command in the refusal and approve its new preview. The repair verifies the completed page change and only updates the map.

To bring back an archived Book of this Library's own collection, preview
`deskpost shared restore <book> --preflight`, then approve it with
`deskpost shared restore <book> --user-confirmed --plan-id <id>`. It never overwrites a Book.

One previewed yes to `deskpost shared upkeep <book> --seats <seat>` lets named seats keep that Book current without another yes for each write. Removing a page, source list or Catalog line, making or promoting a Book, and granting upkeep still need your yes. Turn upkeep off with `deskpost shared upkeep <book> --off --preflight`, then apply its plan. Books made before the recorded shared writers have no making record and cannot be granted upkeep.

Shared writes require the Basic Memory 1.0 tool surface. Include `--shared-writes on` when setting up the connection. The shared writer tests exercise the write contract against a stand-in server. Discovery and full-text search cover open shared Books, and the Desk and Discovery show who maintains them.

From 1.7.12, making a shared Book also updates the local discovery list. If that update fails,
Deskpost says the Book was made and points to `deskpost collection rebuild`. Full-text search
shares its page budget across open Books. Check which Books it only partly searched or could
not reach before treating an empty result as complete.
