---
name: closeout
description: Save this Library session’s work and finish with a kernel-checked closeout.
---

Use the conversation id, turn id and harness from the UserPromptSubmit checkpoint hook. If the conversation id or harness is absent, preserve the work and say the checkpoint hook context is unavailable and Safe to stop: no. Ask for a new prompt after the Library hooks are enabled. Use the id supplied by this conversation's hook.

1. Before requesting closeout, run `deskpost checkpoint prepare closeout --conversation <hook conversation id> --json`. If it returns `tidy: null`, request closeout without `--decided`. When `tidy` is present, run its commands immediately in order under standing approval to tidy this seat's own Hub. Close the ticked items first. If a size tidy entry is present, run its preflight next. Apply it only if the preflight selected items, using its exact plan id. A `nothing_selected` result means the preflight found nothing it can move, so skip the apply. It does not mean the Hub is under its limit: the result gives the page's size and its limit. Use `--decided tidied` when the commands succeed. If any command refuses, stop the tidy, put the refusal in Needs you and finish closeout in the same turn with `--decided tidy-refused`. Proceed without asking anyone, waiting for a reply, or retrying a refused command.
2. Run `deskpost checkpoint request closeout --harness <hook harness: claude or codex> --conversation <hook conversation id> --turn <hook turn id>` with the `--decided` option from step 1, if any. Omit `--turn` only when the hook supplied none. If another request waits, read `deskpost checkpoint status --conversation <id>` and finish it, or cancel an abandoned request before requesting another.
3. Follow the returned prompt: Reports first, then each open Book and Project Hub, then this seat's Hub. Use the Library writers and their successful receipts. A checkpoint grants no approval for a writer.
4. End with the prompt's fenced `closeout` block and any Needs you list. Name the actual page for each `updated` verdict. Unfinished work and work needing approval get their accurate verdicts.
5. The Stop hook checks this actual final answer on either harness. Its result is the verification: gaps, waits, an unchecked result or a pending request mean Safe to stop: no. If the hook fails, preserve its diagnostic and read checkpoint status on the next prompt. Report the unresolved check.

Stop after the closeout answer. An Interrupt, or a new Claude prompt after an unanswered request, cancels that request and never completes it.
