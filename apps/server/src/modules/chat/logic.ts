import { chatContract } from '@nexus/shared/contracts';

const { DM_MAX_PARTICIPANTS } = chatContract;

/**
 * Pure chat rules (no I/O) — unit/property tested in logic.test.ts.
 */

/**
 * Canonical key of a direct conversation: the sorted, de-duplicated, lower-cased participant
 * ids (including the caller). The unique index on (organization_id, dm_key) makes "open a DM"
 * idempotent and race-safe.
 */
export function dmKeyOf(participantIds: readonly string[]): string {
  return [...new Set(participantIds.map((id) => id.toLowerCase()))].sort().join(',');
}

export function participantsOfDmKey(dmKey: string): string[] {
  return dmKey.split(',').filter(Boolean);
}

/** 2 participants → 1:1 DM, 3..9 → group DM, anything else is not a valid conversation. */
export function directTypeFor(participantCount: number): 'dm' | 'group_dm' | null {
  if (participantCount === 2) return 'dm';
  if (participantCount >= 3 && participantCount <= DM_MAX_PARTICIPANTS) return 'group_dm';
  return null;
}

/** Short plain-text preview for events/notifications (mention tokens kept for the renderer). */
export function excerptOf(body: string, max = 200): string {
  const flat = body.replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  // Do not cut a surrogate pair in half.
  let cut = max - 1;
  const code = flat.charCodeAt(cut - 1);
  if (code >= 0xd800 && code <= 0xdbff) cut -= 1;
  return `${flat.slice(0, cut)}…`;
}

/** Ids in `next` that were not in `previous` (order of `next`). */
export function newlyAdded(previous: readonly string[], next: readonly string[]): string[] {
  const before = new Set(previous);
  return next.filter((id) => !before.has(id));
}

export type HistoryWindow =
  | { mode: 'latest'; limit: number }
  | { mode: 'before'; seq: number; limit: number }
  | { mode: 'after'; seq: number; limit: number }
  | { mode: 'around'; seq: number; olderLimit: number; newerLimit: number };

/** Resolve the history query parameters into one window description. */
export function historyWindow(q: {
  before?: number;
  after?: number;
  around?: number;
  limit: number;
}): HistoryWindow {
  if (q.before !== undefined) return { mode: 'before', seq: q.before, limit: q.limit };
  if (q.after !== undefined) return { mode: 'after', seq: q.after, limit: q.limit };
  if (q.around !== undefined) {
    // The anchor itself belongs to the newer half, so an odd limit favours context before it.
    const newerLimit = Math.max(1, Math.ceil(q.limit / 2));
    return { mode: 'around', seq: q.around, olderLimit: q.limit - newerLimit, newerLimit };
  }
  return { mode: 'latest', limit: q.limit };
}

/**
 * Prefix-matching tsquery from free text. Only letters, marks and digits survive, so user input can
 * never inject tsquery operators; null when nothing searchable remains.
 */
export function prefixTsQuery(text: string, maxTerms = 10): string | null {
  const terms = text
    .normalize('NFC')
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean)
    .slice(0, maxTerms);
  return terms.length > 0 ? terms.map((t) => `${t}:*`).join(' & ') : null;
}
