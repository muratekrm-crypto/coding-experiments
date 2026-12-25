/** Whether something is so. A condition is data; this is all that is ever done with one. */
import type { Cond, Facts, On, StoryEvent } from '../content/story/types.ts';
import type { PersonId } from '../sim/index.ts';
import type { Story } from './state.ts';

export interface Cast {
  owner: PersonId | null;
  comer: PersonId | null;
}

export interface Now extends Cast {
  facts: Facts;
  story: Story;
  /** Seconds since whatever asks has begun to wait, and since when anything counts. */
  time: number;
  since: number;
  /** `on` conditions that have come true meanwhile. */
  heard: readonly string[];
}

const ROLES: ReadonlySet<unknown> = new Set(['owner', 'comer']);
export const whoIs = (who: string, cast: Cast): PersonId | null => (ROLES.has(who) ? cast[who as 'owner' | 'comer'] : who);

export function meets(value: unknown, wanted: unknown): boolean {
  if (Array.isArray(value)) return Array.isArray(wanted) ? wanted.some((one) => value.includes(one)) : value.includes(wanted);
  if (Array.isArray(wanted)) return wanted.includes(value);
  if (typeof wanted === 'object' && wanted !== null) {
    const { min = -Infinity, max = Infinity } = wanted as { min?: number; max?: number };
    return typeof value === 'number' && value >= min && value <= max;
  }
  return value === wanted;
}

const shaped = (is: object | undefined, of: Readonly<Record<string, unknown>>, cast: Cast): boolean =>
  Object.entries(is ?? {}).every(([key, wanted]) => meets(of[key], key === 'who' && typeof wanted === 'string' ? whoIs(wanted, cast) : wanted));

export const happened = ({ on, is }: On, event: StoryEvent, cast: Cast): boolean =>
  event.type === on && shaped(is, event as unknown as Record<string, unknown>, cast);

/** Something that is a yes or a no, a number above nothing, or a word that isn't empty. */
const so = (value: unknown): boolean => (Array.isArray(value) ? value.length > 0 : value !== false && value !== 0 && value !== '' && value !== 'none');

/** `path`: where in a step this stands, so that `on` finds what it has been waiting for. Without one nobody waits, and nothing has happened. */
export function holds(cond: Cond, now: Now, path: string | null = null): boolean {
  if ('any' in cond) return cond.any.some((one, i) => holds(one, now, path === null ? null : `${path}/${i}`));
  if ('all' in cond) return cond.all.every((one, i) => holds(one, now, path === null ? null : `${path}/${i}`));
  if ('not' in cond) return !holds(cond.not, now, path === null ? null : `${path}/!`);
  if ('on' in cond) return path !== null && now.heard.includes(path);
  if ('is' in cond) return cond.of === undefined ? so(now.facts[cond.is]) : meets(now.facts[cond.is], typeof cond.of === 'string' ? whoIs(cond.of, now) : cond.of);
  if ('after' in cond) return now.time >= cond.after;
  if ('still' in cond) return now.time >= cond.still && now.facts.silent >= cond.still && now.facts.idle >= cond.still;
  if ('role' in cond) return meets(now[cond.role], cond.of);
  if ('here' in cond) return now.facts.here.includes(whoIs(cond.here, now) ?? '');
  const { story } = now;
  if ('played' in cond) {
    if (cond.day === 'before') return story.before.includes(cond.played);
    const at = story.played[cond.played]?.at ?? story.acts[cond.played as keyof Story['acts']];
    return at !== undefined && story.now - at <= (cond.within ?? Infinity) && (cond.day !== 'today' || at >= story.dawn);
  }
  return story.lately.some(({ type, at, of }) => type === cond.lately && story.now - at <= cond.within && shaped(cond.where, of, now));
}

/** The places in a condition where somebody waits for just this to happen. */
export function hits(cond: Cond, event: StoryEvent, cast: Cast, path = ''): string[] {
  if ('any' in cond) return cond.any.flatMap((one, i) => hits(one, event, cast, `${path}/${i}`));
  if ('all' in cond) return cond.all.flatMap((one, i) => hits(one, event, cast, `${path}/${i}`));
  if ('not' in cond) return hits(cond.not, event, cast, `${path}/!`);
  return 'on' in cond && happened(cond, event, cast) ? [path] : [];
}
