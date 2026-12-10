/**
 * THE KICKOFF ENVELOPE (kickoffs/s159 row 1; PLAN-cross-office-build-loop.md step 2.1): the one byte form `kickoff send`
 * writes into a letter and `kickoff receive` reads out of it, so a Kickoff reaches another office byte for byte.
 *
 *   # Kickoff: <id>
 *   kickoff-envelope: 1
 *   sha256 <hex>
 *   bytes <n>
 *
 *   <payload>
 *
 * ONE CANONICAL FORM, MADE THE SAME WAY ON BOTH SIDES. Every CRLF and lone CR becomes LF first (the page renderer keeps
 * an interior CRLF, and is not changed for this transport), then the renderer's own rule runs (`renderPageBody`:
 * trailing whitespace becomes one LF, the payload's own leading H1 is kept). The hash and the byte count are over those
 * canonical bytes, and receive writes exactly them. The Postbox folds CRLF and drops trailing whitespace (`keptBody`),
 * which the canonical form already did, so the hash survives transit by construction; anything else that changes on
 * the way (a filled `{now}`, a dropped line) fails it.
 *
 * A FOLLOW-UP NAMES THE KICKOFF IT REPLACES (kickoffs/s272 row 1, kickoff-send-supersedes): `kickoff send --supersedes
 * <old id>` writes version 2, the same header with one more line, `supersedes <old id>`, before the blank line. Version 1
 * is unchanged, so every envelope without it reads as before; a receiver that knows only version 1 refuses version 2 by
 * its number, before it writes anything, rather than taking a follow-up without the pointer it retires.
 */

import { renderPageBody } from './pagepath.ts';
import { sha256OfText } from './sha.ts';

export class KickoffEnvelopeRefusal extends Error {}

function refuse(message: string): never {
  throw new KickoffEnvelopeRefusal(message);
}

/** A Kickoff's id is one new-page segment: `s159`, `c57`, `s158-r2`, `w1`. */
export const KICKOFF_ID = /^[a-z0-9][a-z0-9-]*$/;

export interface Envelope {
  id: string;
  sha256: string;
  bytes: number;
  /** The payload's canonical bytes, as text. */
  payload: string;
  /** The id of the earlier Kickoff this one replaces (version 2 only), or undefined. */
  supersedes?: string;
}

/** The payload's canonical bytes. The title is used only by a payload with no H1 of its own, the same on both sides. */
export function canonicalPayload(text: string, id: string): string {
  return renderPageBody(text.replace(/^﻿/, '').replace(/\r\n?/g, '\n'), `Kickoff ${id}`).body;
}

function measured(id: string, payload: string): Envelope {
  return { id, sha256: sha256OfText(payload), bytes: Buffer.byteLength(payload, 'utf8'), payload };
}

/** The envelope around a Kickoff page's text, and what it says; with `supersedes`, the version 2 form naming it. */
export function buildEnvelope(id: string, pageText: string, supersedes?: string): Envelope & { text: string } {
  if (!KICKOFF_ID.test(id)) refuse(`A Kickoff id is lowercase letters, digits and hyphens, such as s159 or s158-r2; '${id}' is not one.`);
  if (supersedes !== undefined) {
    if (!KICKOFF_ID.test(supersedes)) refuse(`--supersedes names the earlier Kickoff by its id, lowercase letters, digits and hyphens, such as s158 or s158-r2; '${supersedes}' is not one.`);
    if (supersedes === id) refuse(`A Kickoff cannot supersede itself: --supersedes names the earlier Kickoff, not ${id}.`);
  }
  const envelope = measured(id, canonicalPayload(pageText, id));
  const header = supersedes === undefined
    ? `# Kickoff: ${id}\nkickoff-envelope: 1\nsha256 ${envelope.sha256}\nbytes ${envelope.bytes}\n`
    : `# Kickoff: ${id}\nkickoff-envelope: 2\nsha256 ${envelope.sha256}\nbytes ${envelope.bytes}\nsupersedes ${supersedes}\n`;
  return { ...envelope, ...(supersedes === undefined ? {} : { supersedes }), text: `${header}\n${envelope.payload}` };
}

/**
 * A letter body read back as an envelope. Refused when it is not one, and when its payload's canonical bytes are not
 * the ones its header names: the refusal gives both hashes and both byte counts.
 */
export function parseEnvelope(body: string): Envelope {
  const text = body.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const header = /^# Kickoff: (\S+)\nkickoff-envelope: (\S+)\nsha256 ([0-9a-f]{64})\nbytes (\d+)\n(?:supersedes (\S+)\n)?\n/.exec(text);
  if (header === null) {
    refuse('The letter is not a Kickoff envelope: it must open with "# Kickoff: <id>", "kickoff-envelope: 1", "sha256 <hex>", "bytes <n>" and a blank line.');
  }
  const [, id, version, sha256, bytes, supersedes] = header;
  if (version !== '1' && version !== '2') refuse(`The letter's envelope is version ${version}; this Deskpost reads versions 1 and 2 only.`);
  // ONE FORM EACH: version 1 never names a Kickoff it replaces, and version 2 always does.
  if ((version === '2') !== (supersedes !== undefined)) {
    refuse(version === '2'
      ? 'The letter\'s envelope is version 2 but names no "supersedes <id>" line after its bytes line, so it is not a Kickoff envelope.'
      : 'The letter\'s envelope is version 1 but carries a "supersedes" line, which only version 2 has, so it is not a Kickoff envelope.');
  }
  if (!KICKOFF_ID.test(id!)) refuse(`The envelope names the Kickoff '${id}', which is not a Kickoff id (lowercase letters, digits and hyphens).`);
  if (supersedes !== undefined && (!KICKOFF_ID.test(supersedes) || supersedes === id)) {
    refuse(`The envelope of the Kickoff ${id} says it supersedes '${supersedes}', which is not the id of another Kickoff.`);
  }
  const received = { ...measured(id!, canonicalPayload(text.substring(header[0].length), id!)), ...(supersedes === undefined ? {} : { supersedes }) };
  if (received.sha256 !== sha256 || received.bytes !== Number(bytes)) {
    refuse(
      `The Kickoff ${id} did not arrive as it was sent: the envelope says sha256 ${sha256}, ${bytes} bytes; the payload received is ` +
        `sha256 ${received.sha256}, ${received.bytes} bytes. Nothing was written.`,
    );
  }
  return received;
}
