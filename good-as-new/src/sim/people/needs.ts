/**
 * What somebody needs their car for, and what that makes of your work: tape they know about that gets
 * them to the wedding is worth nearly a repair, and a new engine for somebody who sells on Monday isn't.
 */
import type { Claim } from '../job/types.ts';
import type { Sentence } from './lines.ts';
import { TUNE } from './tune.ts';
import type { Character, Need, PeopleContent, PeopleState, PersonId } from './types.ts';

export interface Needed {
  what: Need;
  /** Nights from now until it has done what they need it for. Null: there is no such day. */
  until: number | null;
}

const WEEK = 7;
/** People marry on Saturdays and sell on Mondays. */
const ON = { wedding: 5, sale: 0 } as const;

/** Whoever comes twice in a week needs it for the same thing. `day` counts nights from a Monday, the first. */
export function needOf({ needs = ['daily'] }: Pick<Character, 'needs'>, day: number): Needed {
  const what = needs[Math.floor((day - 1) / WEEK) % needs.length]!;
  if (what === 'daily') return { what, until: null };
  if (what === 'trip') return { what, until: TUNE.needs.trip };
  const until = (ON[what] - ((day - 1) % WEEK) + WEEK) % WEEK;
  // Nobody brings a car on a Monday that is sold by then.
  return { what, until: what === 'sale' && until === 0 ? WEEK : until };
}

/** The same for somebody in particular, on some day. Whoever marries needs it for that, once, and then for the shopping. */
export function needFor({ people }: PeopleState, content: Partial<PeopleContent>, id: PersonId, day: number): Needed {
  const who = content.people?.[id] ?? people[id]?.character;
  if (who?.marries === undefined) return needOf(who ?? {}, day);
  const { feast = -1 } = people[id] ?? {};
  return day <= feast ? { what: 'wedding', until: feast - day } : { what: 'daily', until: null };
}

/** Days they may expect of it. `told`: they know that it is a patch. */
export function lasts({ what, until }: Needed, told: boolean): number {
  const { patch, repair } = TUNE.promise;
  if (until === null || (!told && what !== 'sale')) return told ? patch : repair;
  return Math.max(1, until);
}

/** How much of what a job does to their trust reaches them when it has held. */
export function serves({ what, until }: Needed, claim: Pick<Claim, 'action' | 'price'>, say: Sentence): number {
  const { past, dear, wasted } = TUNE.needs;
  if (until !== null && (claim.action === 'mend' || say === 'holds')) return past;
  return what === 'sale' && claim.action === 'replace' && claim.price >= dear ? wasted : 1;
}
