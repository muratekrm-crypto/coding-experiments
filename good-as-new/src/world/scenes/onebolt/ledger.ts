/**
 * What a day has brought: which cars left, how they went, and what somebody has pushed under the
 * shutter for it. Nobody pays for a noise, and whoever had to come twice takes the petrol off.
 */
import { FAREWELL } from '../../../content/ui.ts';
import type { Hour } from './car.ts';
import type { Farewell } from './leaving.ts';

/** One time a car left. */
export interface Entry extends Hour {
  readonly plate: string;
  readonly how: Farewell;
  readonly paid: number;
}

/** What people here pay for half an hour of somebody who knows what he does. */
const WORTH: Partial<Record<Farewell, number>> = { quiet: 50, chirps: 40 };
const PETROL = 10;
/** Somebody else will have to cut a new thread. */
const THREAD = 20;

/** `again`: how often that car has been back already. `spoilt`: one of its nuts turns and turns. */
export const worth = (how: Farewell, again: number, spoilt: boolean): number => {
  const sum = WORTH[how];
  return sum === undefined ? 0 : Math.max(PETROL, sum - PETROL * again - (spoilt ? THREAD : 0));
};

/** What stands on the scrap of paper the money is folded into. The first few each know what was wrong with theirs. */
export function thanked(how: Farewell, nth: number, again: number, spoilt: boolean): string {
  const { first, later, chirps, spoilt: thread, again: back, often } = FAREWELL.thanks;
  if (spoilt) return thread;
  if (how === 'chirps') return chirps[(nth + again) % chirps.length]!;
  if (again > 0) return again === 1 ? back : often;
  return first[nth] ?? later[nth % later.length]!;
}

const FAREWELLS: ReadonlySet<unknown> = new Set<Farewell>(['quiet', 'chirps', 'squeals', 'whines', 'belt', 'bolt', 'still']);

/** The ones of these that can be read. A save may be old, or somebody may have written into it. */
export function readBook(kept: unknown): Entry[] {
  if (!Array.isArray(kept)) return [];
  return kept.filter((one: Partial<Entry> | null) => typeof one?.plate === 'string' && FAREWELLS.has(one.how) && [one.day, one.minute, one.paid].every(Number.isFinite)) as Entry[];
}

export const inTheTin = (book: readonly Entry[]): number => book.reduce((sum, { paid }) => sum + paid, 0);
