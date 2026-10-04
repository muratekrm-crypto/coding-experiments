import { DOMAIN_EVENT_TYPES } from '@nexus/shared';

/**
 * Event-type selection for webhooks and outbound integrations. A selection is either the
 * wildcard (`['*']`: every current and future event type) or an explicit list of event types.
 */
export const WILDCARD = '*';

export interface EventGroup {
  /** The part before the dot: "issue", "comment", "member", … */
  group: string;
  events: string[];
}

/** Group event types by their resource prefix, keeping the catalog order. */
export function groupEventTypes(types: readonly string[] = DOMAIN_EVENT_TYPES): EventGroup[] {
  const groups: EventGroup[] = [];
  for (const type of types) {
    const group = type.split('.')[0]!;
    const existing = groups.find((g) => g.group === group);
    if (existing) existing.events.push(type);
    else groups.push({ group, events: [type] });
  }
  return groups;
}

export function isWildcard(selected: readonly string[]): boolean {
  return selected.length === 1 && selected[0] === WILDCARD;
}

/** Toggle one event type (leaving wildcard mode starts from an empty explicit list). */
export function toggleEvent(selected: readonly string[], type: string, on: boolean): string[] {
  const base = isWildcard(selected) ? [] : selected.filter((e) => e !== type);
  return on ? orderLike([...base, type]) : base;
}

/** Select or clear every event type of a group. */
export function toggleGroup(
  selected: readonly string[],
  groupEvents: readonly string[],
  on: boolean,
): string[] {
  const base = (isWildcard(selected) ? [] : selected).filter((e) => !groupEvents.includes(e));
  return on ? orderLike([...base, ...groupEvents]) : base;
}

/** Checkbox state of a group header: true, false or 'indeterminate'. */
export function groupState(
  selected: readonly string[],
  groupEvents: readonly string[],
): boolean | 'indeterminate' {
  if (isWildcard(selected)) return true;
  const n = groupEvents.filter((e) => selected.includes(e)).length;
  if (n === 0) return false;
  return n === groupEvents.length ? true : 'indeterminate';
}

/** Every explicit event type (not the wildcard: future event types are not included). */
export function selectAllExplicit(types: readonly string[] = DOMAIN_EVENT_TYPES): string[] {
  return [...types];
}

/** Keep the catalog order so payloads and diffs are stable. */
function orderLike(events: string[]): string[] {
  const unique = [...new Set(events)];
  const index = (e: string) => {
    const i = (DOMAIN_EVENT_TYPES as readonly string[]).indexOf(e);
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  return unique.sort((a, b) => index(a) - index(b));
}

/** Short summary for lists: "All events" / "issue.created, issue.updated +3". */
export function summarizeEvents(
  events: readonly string[],
  max = 2,
): { shown: string[]; more: number } {
  if (isWildcard(events)) return { shown: [], more: 0 };
  return { shown: events.slice(0, max), more: Math.max(0, events.length - max) };
}
