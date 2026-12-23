import { heads, room } from './crowd.ts';
import { FEEL } from './data/feel.ts';
import type { Bus, Party } from './state.ts';
import type { World } from './world.ts';

/** Whole coins stay exact up to nine times this. */
export const MOST_MONEY = 1e15;

/** What effects may add to when a trip is paid. */
export interface Bill {
  /** In regular fares, on top of what the riders pay. */
  tips: number;
}

export interface Receipt {
  people: number;
  /** 1 = comfortably full … 3 = at the edge. */
  cram: number;
  /** 0 = nothing to shout about, 1..3 = the painted words. */
  grade: 0 | 1 | 2 | 3;
  /** Pulled away in the middle of the scream. Those who fell out are not in here. */
  saved: boolean;
  tips: number;
  /** All coins: the fares below and the tips. */
  total: number;
  /** Who pays what, those at the front of the bus first. */
  fares: { id: number; kind: string; people: number; coins: number }[];
}

export function cramOf(fill: number, comfort: number): number {
  const F = FEEL.fare;
  const from = Math.max(F.from, comfort);
  const x = Math.min(1, Math.max(0, (fill - from) / Math.max(0.05, F.edge - from)));
  return 1 + (F.cram - 1) * Math.pow(x, F.power);
}

/** In the scream the last ones in fall out at the back as the bus lurches away. Otherwise nobody does. */
export function hangingOut(bus: Bus): Party[] {
  if (bus.scream === null) return [];
  const { riders } = bus;
  const share = FEEL.trip.spill * room(riders);
  let i = riders.length;
  for (let load = 0; i > 1 && load < share; i--) load += riders[i - 1]!.load;
  return riders.slice(i);
}

/** What these riders pay with the bus as full as it is now. */
export function receiptOf(w: World, bus: Bus, riders: readonly Party[] = bus.riders): Receipt {
  const { sheet, fill, effects } = w.live(bus);
  const cram = cramOf(fill, bus.trip.comfort);
  const bill: Bill = { tips: 0 };
  for (const x of effects) x.rule.pay?.(x.effect, x, w, bus, bill);
  // Rounded as a running sum, so that the coins of all fares together are the sum of the fares to the coin.
  let sum = 0;
  let given = 0;
  const fares: Receipt['fares'] = [];
  for (const p of riders) {
    // Season tickets are for the comfortable ride. If they paid like the others, the best trip would be one without a shove.
    sum += p.fare * sheet.fare * (p.season ? cram - 1 : cram);
    const coins = Math.round(sum) - given;
    given += coins;
    if (coins > 0) fares.push({ id: p.id, kind: p.kind, people: p.people, coins });
  }
  const tips = Math.round(bill.tips * sheet.fare);
  const grade = FEEL.fare.grades.filter((g) => cram >= g).length as Receipt['grade'];
  return { people: heads(riders), cram, grade, saved: bus.scream !== null, tips, total: given + tips, fares };
}

export function earn(w: World, coins: number): void {
  const { state } = w;
  state.money = Math.min(MOST_MONEY, state.money + coins);
  state.stats.earned = Math.min(MOST_MONEY, state.stats.earned + coins);
}
