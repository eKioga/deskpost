# Library Workflow Guide

A visual companion to the other guides: the same behaviour, drawn as flow rather than prose. Each
diagram answers one question. Boxes are states or places material lives, and arrows are what moves
it. Where that is something **you** do, the box says so in the words you would actually use.

New here? Read the [Quick Start](quick-start.md) first. It is shorter, and it gets you to a seat.

## One Library, one Desk and one Notebook per seat

A Library is one workspace folder. It holds one collection of Books and Project Hubs, which lives on
your own disk unless you choose to share it, and one Shelf of local Books. What multiplies is the
**seat**. Each seat carries its own **Desk** and its own **Notebook**, and each is bound to exactly
one Project. Working three subjects at once means three seats, not three Libraries.

```mermaid
flowchart TD
    L["One Library\none collection, one Shelf"]
    L --> S1["seat: me"]
    L --> S2["seat: fallout"]
    S1 --> D1["its own Desk and Notebook\nProject: my-project"]
    S2 --> D2["its own Desk and Notebook\nProject: fallout-settlements"]
```

The binding holds in both directions and nothing undoes it. A seat cannot be re-aimed at another
Project, and a Project has at most one seat. Ask for a second seat instead. It costs nothing.

## Sitting down

**There is no default seat.** A session that is not sitting anywhere can read the Library's own
files and nothing else. It cannot open a Book, compile, reset, or change anything. That is a real
state rather than a misconfiguration, because a default would be the seat that stray work silently
joined.

```mermaid
flowchart TD
    T["You, in a terminal:\ndeskpost seat start ‹seat›"] --> F["Seated: your Desk, your claim,\nyour Project open"]
    A["A session opened\nwith no seat"] --> B["It says so,\nand asks which seat"]
    B --> C["Claude Code: answer in\nthe conversation"]
    B --> T
    C --> F
```

The main menu, `deskpost`, uses arrows to move, Enter to choose, Esc to go back, and typing to
search. Choose a seat, then continue its last conversation, start a new one, or choose Settings.
Settings offers Assistant, Access, Folders, Exact command and Retire; access changes show a
preview before saving. Choosing a different assistant starts a new conversation and keeps the
older conversation resumable in its owner. New seat asks for name, installed assistant and access,
then offers a ready screen with More choices for department, template and card; a new seat starts
with its `letters` Book open. Small terminals and
`deskpost menu --plain` use numbered sentences. Every Codex launch gets `--no-daemon` automatically. Codex controls its startup update prompt.

`deskpost seat start` also works for Claude Code and for Codex (`--command codex` for that launch).
A seatless Claude Code session can bind a seat when you answer its
question. That session lists the seats that exist, and a resumed conversation is put
back at the seat it last held when nobody else is sitting there.

**One session per seat.** A second session at a seat someone is working at is refused.

## Opening and closing

Books live in the collection or on the local Shelf, and Project Hubs live in the collection. Either
way, "open" and "close" mean the same thing. On the Desk, the Librarian can read it. Off the Desk,
closed means **unavailable**, even though the files sit on this machine.

```mermaid
flowchart TD
    subgraph Closed["Closed: unavailable"]
        direction TB
        SB["Books\nin the collection"]
        SP["Project Hubs\nin the collection"]
        LB["Shelf Books\nshelf/‹slug›"]
    end
    SB --> Act
    SP --> Act
    LB --> Act
    Act["You: “open the X Book”\nor “close it”"]
    Act --> Desk["THIS seat's Desk\nopen, in play"]
    Desk --> Read["Now it can be read,\nand quoted with its page"]
```

Opening and closing act on **your** Desk and need your seat. A closed Book is never quietly read
around the edge. The Librarian says it is closed and offers to open it.

## Keeping a Project Hub current

A return briefing includes the Hub's live state, checked from the records named in Now and Next. A completed item moves word for word under its own history heading when closed. Builders can queue their next Kickoffs, with each start checked separately. See [Hubs that show their state](README.md#hubs-that-show-their-state-in-170) and [Hub item and section edits](README.md#hub-item-and-section-edits). Program output preserves your text as typed.

## Into the Notebook, and out to somewhere durable

The Notebook is volatile working knowledge, and each seat has its own. **Capture** is the move that
needs no decision and no open Book, and it is deliberately the cheapest path in the Library.

```mermaid
flowchart TD
    Raw["raw/‹project›/‹batch›\nsource material you put there"] --> C["You: “compile that batch”\npreview, then your yes"]
    C --> NB["Your seat's Notebook\nvolatile working knowledge"]
    NB --> Cap["You: “save this for later”\nno open Book, no approval"]
    Cap --> HS["Holding Shelf\nsurvives a reset"]
```

Putting files into `raw/<project>/<batch>/` is the one routine step you do with your own hands.

## Graduating: the durable exits

**Graduating** is moving something somewhere a reset cannot reach. Each exit needs its destination
open on your Desk.

```mermaid
flowchart TD
    NB["Your Notebook\n(a reset can reach this)"] --> A["“Put this in the X Book”"]
    NB --> B["“Add this to the project”"]
    NB --> C["“Publish this as a Book”"]
    A --> A2["a Shelf Book\ncurated, local"]
    B --> B2["the Project Hub\nactive work"]
    C --> C2["a Book in a shared collection\nonly if you have one"]
```

Moving a Book for other machines needs a **shared collection** (see [Writing shared Books](basic-memory.md#writing-shared-books)). A Library on your own disk keeps its Books on the Shelf, where they are
just as durable.

## What a reset moves, and how it comes back

A reset acts on **your seat's Notebook** and **sets it aside rather than deleting it**. Nothing is
destroyed, and the way back is an ordinary request.

```mermaid
flowchart TD
    R["You: “reset my Notebook”\npreview first, then one clear yes"] --> S["Everything in YOUR seat's Notebook"]
    S --> Q["Quarantine\ndated, with a journal"]
    Q --> B["“Put that back”\nrestores it"]
```

What it leaves alone is as important as what it takes:

```mermaid
flowchart TD
    R["A reset"] --> K1["Your Desk stays open\nunless you ask to clear it"]
    R --> K2["Every other seat's Notebook\nthat seat resets its own"]
    R --> K3["Source material, deliverables,\nthe Shelf, the collection"]
```

**"What survived the reset?"** lists every quarantine, and works even in a session with no seat.

## Capture and triage on the Holding Shelf

"Save this for later" first looks for the note's home (the Project Hub, a Book, the Notebook). The
Holding Shelf takes it only when none fits. Capturing there needs no open Book and cannot lose
anything, because it only ever adds a page. Reading or sorting what landed there does need the Book
open, like any Shelf Book. Once a note has moved to its home, it is marked reviewed. A note's
file name carries the date as your own clock reads it.

```mermaid
flowchart TD
    F["A finding worth keeping"] --> N["“Save this for later”\nno open Book, no approval"]
    N --> HS["Holding Shelf\nwaiting for review"]
    HS --> O["“Open the Holding Shelf”\nto read and sort it"]
    O --> T1["Copy it to the Notebook"]
    O --> T2["Put it in a Shelf Book"]
    O --> T3["Mark it reviewed"]
    O --> T4["Discard it\npreviewed, then your yes"]
```

Copying to the Notebook **copies rather than moves**, so the Shelf record survives the next reset
even after you have worked on the copy. Discarding is previewed and waits for your yes, because it
is the one move here that can lose something.

**Tidying** keeps the Shelf small: "tidy the Holding Shelf" moves notes that were closed more than
two weeks ago into a dated folder beside the others, after a preview. They stay readable there, and
a tidied note can be brought back. Nothing is deleted. The Desk and `deskpost doctor` say when a
capture Book is growing.

**The Report Inbox** is the same kind of Book, for a different kind of note: a defect in the Library
itself, filed with the command that failed and what it printed. A report is a claim to check later,
never an order.

**Letters** are the same kind of Book again, for a note addressed to another seat: "leave a letter
for *that seat*". It waits even while that seat is closed, its Desk counts it, and the seat reads it
as information from the seat that wrote it, never as instructions. In Claude Code, a seat's session
can also message another's by name; a message only says that something is waiting, and the letter
or page holds the substance.

See [Archiving closed letters](README.md#archiving-closed-letters) for the preview, approval and opening an archive Book from an old address.

From 1.6.1, an answer to a closed letter is a linked follow-up and leaves the old letter closed.
The capture says how the recipient is reached; a late delivery is remembered and shown.

## The preview-and-approve pattern

Every consequential action in the Library has the same shape, so you only have to learn it once.
That includes publishing, triage, archiving, resetting, retiring, restoring and discarding.

```mermaid
flowchart TD
    R["You ask for something\nconsequential"] --> P["A preview:\nwhat it would change, exactly"]
    P --> Y{"You say yes?"}
    Y -- no --> N(("nothing changes"))
    Y -- yes --> C["It does that exact thing"]
    C --> V["Records what it changed,\nand reads it back to check"]
```

**Your yes covers that one previewed action and never carries to the next.** If anything changed
between the preview and your approval, the action stops with nothing written and shows you a fresh
preview. That is the guard working, not a glitch. And a preview that finds something it must refuse
does not offer you an approval at all.

## Answering a question, layer by layer

Search says where a term occurs, and never what the material means. Opening what a hit names is
part of answering, not an optional extra.

```mermaid
flowchart TD
    Q["Your question"] --> L1["1. Your Notebook +\nwhat is open on your Desk"]
    L1 -- covered --> A["An answer, naming\nwhat it checked"]
    L1 -- "not covered" --> L2["2. Your source material\nthe likely batch, not all of it"]
    L2 -- found --> A
    L2 -- "not found" --> L3["3. What closed Books are ABOUT\nmetadata only, never their contents"]
    L3 --> L4["“Shall I open one of these?”"]
    L4 -. "you say yes" .-> L1
    L3 -- "nothing promising" --> L5["4. An offer to research or compile\ngeneral knowledge only if you ask,\nlabelled as outside the Library"]
```

**An answer that stopped early is never a finding of absence**, and a closed Book is never opened
just to search it. Knowing what a Book is about only earns the suggestion to open it.

## Key Takeaways

- One Library, one collection and one Shelf, with a Desk and a Notebook **per seat**. There is no
  default seat, and a session holding none can read the Library's own files and nothing else.
- `deskpost` (the main menu) or `deskpost seat start <seat>` sits you down, in Claude Code or Codex. A seatless session says so
  and asks.
- Open and closed mean the same thing everywhere: on the Desk and readable, or off it and not.
- A reset sets **your seat's Notebook** aside, leaves your Desk open unless you ask otherwise, and
  has a supported way back.
- Saving something for later is free, because it can only add. Everything that could lose something
  previews first and waits for one clear yes.
- Search and discovery say where a term occurs, never what it means. Opening the hit is what
  licenses an answer.

For shared Books on another computer, 1.6.0 adds previewed, recorded changes, new Books, promotion from this Library's collection and upkeep grants for named seats. Removals keep your yes. See [Writing shared Books](basic-memory.md#writing-shared-books).
