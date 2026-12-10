/** Shared identity matching and deployment terms for the kernel and source tooling. */
import fs from 'node:fs';
import path from 'node:path';

export interface IdentityHit { source: string; line: number; kind: 'identity'; match: string }

export const lineAt = (text: string, at: number) => 1 + (text.slice(0, at).match(/\n/g) ?? []).length;
export function foldIdentity(text: string): string {
  // Fold each UTF-16 code unit on its own, preserving offsets even when uppercase expands.
  // The ASCII code units outside a-z already have their final form.
  return text.replace(/[a-z\u0080-\uFFFF]/g, ch => {
    const upper = ch.toUpperCase();
    return upper.length === 1 ? upper : ch;
  });
}

function* foldedOccurrences(source: string, needle: string): Generator<number> {
  if (!needle) return;
  for (let at = source.indexOf(needle); at >= 0; at = source.indexOf(needle, at + 1)) {
    yield at;
  }
}

export function occurrences(text: string, term: string): number[] {
  return [...foldedOccurrences(foldIdentity(text), foldIdentity(term))];
}

/** Find unapproved matches in text already folded by foldIdentity, within the given start range. */
export function* unapprovedOccurrences(source: string, deny: string[], allow: string[],
  start = 0, end = source.length): Generator<{ at: number; term: string }> {
  const spans = allow.filter(term => term.trim()).flatMap(term =>
    [...foldedOccurrences(source, foldIdentity(term))].map(at => ({ start: at, end: at + term.length })));
  for (const term of deny.filter(term => term.trim())) {
    for (const at of foldedOccurrences(source, foldIdentity(term))) {
      if (at >= start && at < end && !spans.some(span => span.start <= at && span.end >= at + term.length)) {
        yield { at, term };
      }
    }
  }
}

export function identityHits(sources: { source: string; text: string }[], deny: string[], allow: string[]): IdentityHit[] {
  const hits: IdentityHit[] = [];
  for (const entry of sources) {
    for (const { at, term } of unapprovedOccurrences(foldIdentity(entry.text), deny, allow)) {
      hits.push({ source: entry.source, line: lineAt(entry.text, at), kind: 'identity', match: term });
    }
  }
  return hits;
}

export function deploymentDenylist(root: string): string[] {
  const values: string[] = [];
  for (const name of ['.library-mcp-url', '.library-project', '.library-shared-root']) {
    let value = ''; try { value = fs.readFileSync(path.join(root, '.claude', name), 'utf8').replace(/^\uFEFF/, '').trim(); } catch { continue; }
    if (!value) continue;
    values.push(value); const host = /^https?:\/\/([^/:\s]+)/.exec(value)?.[1]; if (host) values.push(host);
  } return [...new Set(values)].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
}
