/** A first day with other people in it, for whoever wants to see somebody in particular. */
import { slice } from '../../src/content/days.ts';
import type { Look, Plan, PlannedVisit } from '../../src/sim/day/types.ts';

const visit = (id: string, more: Partial<PlannedVisit>): PlannedVisit => ({ id, who: 'hayri', car: 'cream', at: 'morning', causes: ['belt_slack'], since: 3, sure: true, how: 'wheels', ...more });

/** The first one is always Hayri Bey: he has been standing out there since eight. */
export function day(first: Partial<PlannedVisit>, second?: Partial<PlannedVisit>, look: Look = 'sun'): Plan {
  const visits = [visit('first', first), ...(second === undefined ? [] : [visit('second', { at: 'noon', ...second })])];
  return { ...slice, sky: slice.sky.map((one) => ({ ...one, rain: look === 'rain' ? 1 : 0, look })), days: [{ on: 1, room: visits.length, scenes: [], visits }] };
}

export const OPENS = ['pull the chain', 'pull the chain', 'pull the chain', 'wait'] as const;
