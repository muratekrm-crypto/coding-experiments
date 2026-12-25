/** A first day with other people in it, for whoever wants to see somebody in particular. */
import { slice } from '../../src/content/days.ts';
import type { Look, Plan, PlannedVisit } from '../../src/sim/day/types.ts';

const visit = (id: string, more: Partial<PlannedVisit>): PlannedVisit => ({ id, who: 'hayri', car: 'cream', at: 'morning', causes: ['belt_slack'], since: 3, sure: true, how: 'wheels', ...more });

/** The first one is always Hayri Bey: he has been standing out there since eight. */
export function day(first: Partial<PlannedVisit>, second?: Partial<PlannedVisit>, look: Look = 'sun'): Plan {
  const visits = [visit('first', first), ...(second === undefined ? [] : [visit('second', { at: 'noon', ...second })])];
  return { ...slice, sky: slice.sky.map((one) => ({ ...one, rain: look === 'rain' ? 1 : 0, look })), days: [{ on: 1, room: visits.length, scenes: [], visits }] };
}

/** The same with another day right after it. In the slice there is a week in between, and nobody leaves a car here for so long. */
export function tomorrow(plan: Plan): Plan {
  const [today] = plan.days;
  return { ...plan, days: [today!, { on: today!.on + 1, room: 1, scenes: [], visits: [visit('tomorrow', { who: null, car: null, at: 'noon' })] }] };
}

/** A day with nobody in it, and then the second one of the slice with nobody in it but her. */
export const wedding = (look: Look): Plan => ({
  ...slice, sky: slice.sky.map((one) => ({ ...one, rain: look === 'rain' ? 1 : 0, look })),
  days: [{ on: 1, room: 0, scenes: [], visits: [] }, { ...slice.days[1]!, room: 1 }],
});

export const OPENS = ['pull the chain', 'pull the chain', 'pull the chain', 'wait'] as const;
