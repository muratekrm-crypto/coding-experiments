/**
 * The side door: `?visit=<cause>&seed=<n>&who=<owner>&at=<part of the day>&up`. A working day like any
 * other, on which exactly one car comes, with exactly this. It stands in the bay already when one
 * gets there. For scripts, for testers, and for everybody who builds something that is about a car.
 */
import type { CauseId, Content, PartOfDay } from '../../../sim/index.ts';

const PARTS: readonly PartOfDay[] = ['morning', 'noon', 'afternoon', 'evening'];

export interface Visit {
  readonly cause: CauseId;
  readonly who: string;
  readonly at: PartOfDay;
  /** The bonnet is up already. */
  readonly up: boolean;
}

/** What an address asks for, or null. Nobody is asked for: then it is Hayri. */
export function visitOf(asked: URLSearchParams): Visit | null {
  const cause = asked.get('visit');
  if (cause === null) return null;
  const at = asked.get('at') as PartOfDay | null;
  return { cause, who: asked.get('who') ?? 'hayri', at: at !== null && PARTS.includes(at) ? at : 'morning', up: asked.has('up') };
}

/** The same town with a plan that knows only this. `none` is a car that has nothing. */
export function onlyThis<C extends Content>(content: C, { cause, who, at }: Omit<Visit, 'up'>): C {
  const { town, plan, causes } = content;
  const [car] = Object.entries(town!.cars).find(([, { owner, driver }]) => (driver ?? owner) === who) ?? [];
  if (car === undefined) throw new Error(`"${who}" has no car. There are ${Object.values(town!.cars).map(({ owner, driver }) => driver ?? owner).join(', ')}`);
  if (cause !== 'none' && causes[cause] === undefined) throw new Error(`Nobody knows the cause "${cause}", only ${Object.keys(causes).join(', ')}`);
  const visit = { id: 'the side door', who, car, at, causes: cause === 'none' ? [] : [cause], since: 2, sure: true } as const;
  return { ...content, plan: { ...plan!, days: [{ on: 1, room: 1, scenes: [], visits: [visit] }, { on: 2, room: 1, scenes: [], visits: [] }] } };
}
