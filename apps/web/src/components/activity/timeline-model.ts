import type { ThreadView } from '@/components/comments/model';
import type { Activity } from './format';

/**
 * Issue timeline = activity history + comment threads, oldest first. Activity pages arrive
 * newest first, comments oldest first; while older activity is not loaded, items older than
 * the oldest loaded activity are held back so the merged order never has holes ("Show older
 * activity" reveals them).
 *
 * Feeds can also be grouped by the viewer's local day (`groupByDay`, project activity).
 */

export type TimelineFilter = 'all' | 'comments' | 'history';
export const TIMELINE_FILTERS: readonly TimelineFilter[] = ['all', 'comments', 'history'];

export type TimelineItem =
  | { kind: 'activity'; key: string; at: number; activity: Activity }
  | { kind: 'thread'; key: string; at: number; thread: ThreadView };

const time = (iso: string): number => {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? 0 : t;
};

/** Activity that the timeline does not show separately (the comment itself is shown). */
const HIDDEN_ACTIONS = new Set(['commented']);

const KIND_RANK = { activity: 0, thread: 1 } as const;

function compare(a: TimelineItem, b: TimelineItem): number {
  // Unsent comments always last (their time is the local clock).
  const pa = a.kind === 'thread' && a.thread.sendStatus ? 1 : 0;
  const pb = b.kind === 'thread' && b.thread.sendStatus ? 1 : 0;
  if (pa !== pb) return pa - pb;
  if (a.at !== b.at) return a.at - b.at;
  if (a.kind !== b.kind) return KIND_RANK[a.kind] - KIND_RANK[b.kind];
  return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
}

export interface MergeInput {
  activities: readonly Activity[];
  threads: readonly ThreadView[];
  filter: TimelineFilter;
  /** All activity pages are loaded (no older history). */
  activityComplete: boolean;
  /** A thread to show even if it is older than the loaded history (deep link target). */
  include?: string | null;
}

export function mergeTimeline({
  activities,
  threads,
  filter,
  activityComplete,
  include = null,
}: MergeInput): TimelineItem[] {
  const items: TimelineItem[] = [];
  const seen = new Set<string>();
  if (filter !== 'comments') {
    for (const a of activities) {
      if (HIDDEN_ACTIONS.has(a.action) || seen.has(`a:${a.id}`)) continue;
      seen.add(`a:${a.id}`);
      items.push({ kind: 'activity', key: `a:${a.id}`, at: time(a.createdAt), activity: a });
    }
  }
  if (filter !== 'history') {
    for (const th of threads) {
      const key = `c:${th.clientId && th.sendStatus ? `local-${th.clientId}` : th.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({ kind: 'thread', key, at: time(th.createdAt), thread: th });
    }
  }
  // Hold back items older than the loaded history (only when both kinds are interleaved).
  let cutoff = -Infinity;
  if (filter === 'all' && !activityComplete && activities.length > 0) {
    cutoff = Math.min(...activities.map((a) => time(a.createdAt)));
  }
  return items
    .filter(
      (i) =>
        i.at >= cutoff ||
        (i.kind === 'thread' && (i.thread.sendStatus !== undefined || i.thread.id === include)),
    )
    .sort(compare);
}

// ------------------------------------------------------------------------- feeds by day

/** Day bucket (YYYY-MM-DD in `timeZone`) of an instant; '' for unparsable input. */
export function dayOf(instant: string, timeZone: string): string {
  const date = new Date(instant);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** Consecutive entries (already sorted) grouped by local day, keeping their order. */
export function groupByDay<T extends { createdAt: string }>(
  items: readonly T[],
  timeZone: string,
): Array<[day: string, items: T[]]> {
  const groups: Array<[string, T[]]> = [];
  for (const item of items) {
    const day = dayOf(item.createdAt, timeZone);
    const last = groups[groups.length - 1];
    if (last && last[0] === day) last[1].push(item);
    else groups.push([day, [item]]);
  }
  return groups;
}
