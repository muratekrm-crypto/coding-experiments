import type { Activity } from '@/lib/api/projects';

/**
 * Project activity feed entries → message keys and variables (pure). The project feed mixes the
 * project's own history with its milestones', issues' and documents'.
 */
export const KNOWN_ACTIONS = [
  'created',
  'updated',
  'archived',
  'unarchived',
  'restored',
  'deleted',
  'commented',
  'update_posted',
  'milestone_created',
  'milestone_updated',
  'milestone_deleted',
  'dependency_added',
  'dependency_removed',
  'team_added',
  'team_removed',
  'member_added',
  'member_removed',
] as const;
export type KnownAction = (typeof KNOWN_ACTIONS)[number];

export type ActivityEntityKind = 'project' | 'milestone' | 'issue' | 'document' | 'item';

export function entityKind(a: Pick<Activity, 'entityType'>): ActivityEntityKind {
  return a.entityType === 'project' ||
    a.entityType === 'milestone' ||
    a.entityType === 'issue' ||
    a.entityType === 'document'
    ? a.entityType
    : 'item';
}

export function actionKey(a: Pick<Activity, 'action'>): KnownAction | 'changed' {
  return (KNOWN_ACTIONS as readonly string[]).includes(a.action)
    ? (a.action as KnownAction)
    : 'changed';
}

/** Display name of the entity: identifier + title for issues, else the title / changed name. */
export function entityLabel(a: Pick<Activity, 'entity' | 'changes'>): string | null {
  if (a.entity) {
    return a.entity.identifier ? `${a.entity.identifier} ${a.entity.title}` : a.entity.title;
  }
  for (const field of ['name', 'title']) {
    const c = a.changes[field];
    const v = c ? (c.to ?? c.from) : null;
    if (typeof v === 'string' && v.trim()) return v;
  }
  return null;
}

/** Changed field names of an update (description changes are listed but never their text). */
export function changedFields(a: Pick<Activity, 'action' | 'changes'>): string[] {
  if (a.action !== 'updated' && a.action !== 'milestone_updated') return [];
  return Object.keys(a.changes);
}

/** Day bucket (YYYY-MM-DD in the viewer's time zone) for grouping the feed by day. */
export function dayOf(instant: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(instant));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** Group entries (newest first) by local day, keeping order. */
export function groupByDay<T extends Pick<Activity, 'createdAt'>>(
  items: readonly T[],
  timeZone: string,
): Array<[string, T[]]> {
  const groups: Array<[string, T[]]> = [];
  for (const item of items) {
    const day = dayOf(item.createdAt, timeZone);
    const last = groups[groups.length - 1];
    if (last && last[0] === day) last[1].push(item);
    else groups.push([day, [item]]);
  }
  return groups;
}
