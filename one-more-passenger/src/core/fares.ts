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
  /** Who comes along to the next stop. */
  people: number;
  /** What reaches the purse of the fares, as a share. */
  share: number;
}

export interface Receipt {
  people: number;
  /** 1 = comfortably full … 3 = at the edge. */
  cram: number;
  /** What the longest row of perfect shoves has added to that: `cram + flair` is what everybody pays, in plain fares, and what the star shows. */
  flair: number;
  /** 0 = nothing to shout about, 1..3 = the painted words. */
  grade: 0 | 1 | 2 | 3;
  /** Pulled away in the middle of the scream. Those who fell out are not in here. */
  saved: boolean;
  tips: number;
  /** The part of the tips that what was going on at the stop has brought. */
  mood: number;
  /** The part of the tips that was thrown for perfect shoves, how many there were, and the longest streak. */
  applause: number;
  perfect: number;
  streak: number;
  /** What the same people would pay on a comfortable ride. The rest of the fares is the squeeze. */
  plain: number;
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

/**
 * Perfect shoves in a row raise the fare of everybody aboard: each one that makes the longest row of this trip longer. It is never taken away again.
 * Only as long as the player's own hand fills the bus; from Act III on the neatness of a parcel says the same.
 */
export function flairOf(w: World, bus: Bus, row = bus.trip.longest): number {
  const { each, most } = FEEL.flair;
  return (each[w.acts.length - 1] ?? 0) * Math.min(most, Math.max(0, row - 1));
}

/** Everybody who rides along if the bus leaves now: also whoever is in a bus inside it. */
export const ridersOf = (w: World, bus: Bus): readonly Party[] =>
  w.acts.reduce<readonly Party[]>((list, act) => act.within?.(w, w.layer(act), bus) ?? list, bus.riders);

/** In the scream the last ones in fall out at the back as the bus lurches away, this share of them. Otherwise nobody does. */
export function hangingOut(bus: Bus, spill: number, riders: readonly Party[] = bus.riders): readonly Party[] {
  if (bus.scream === null) return [];
  const share = spill * room(riders);
  let i = riders.length;
  for (let load = 0; i > 1 && load < share; i--) load += riders[i - 1]!.load;
  return riders.slice(i);
}

/** What these riders pay with the bus as full as it is now, but for those who fall out. */
export function receiptOf(w: World, bus: Bus, riders: readonly Party[] = bus.riders, fallen: readonly Party[] = []): Receipt {
  const { sheet, packed, effects } = w.live(bus);
  // Whoever fell out at the back does not squeeze anybody: a trip saved in the scream is a relief, not a feat.
  // And nobody pays for air.
  const cram = cramOf(packed - room(fallen) / sheet.room, bus.trip.comfort);
  const flair = flairOf(w, bus);
  const bill: Bill = { tips: 0, people: heads(riders), share: 1 };
  let mood = 0;
  for (const x of effects) {
    const before = bill.tips;
    x.rule.pay?.(x.effect, x, w, bus, bill);
    if (x.from === bus.trip.mood) mood += bill.tips - before;
  }
  // Rounded as a running sum, so that the coins of all fares together are the sum of the fares to the coin.
  const fare = sheet.fare * bill.share;
  let sum = 0;
  let given = 0;
  let plain = 0;
  const fares: Receipt['fares'] = [];
  for (const p of riders) {
    // Season tickets are for the comfortable ride. If they paid like the others, the best trip would be one without a shove.
    sum += p.fare * fare * (p.season ? cram - 1 + flair : cram + flair);
    if (!p.season) plain += p.fare * fare;
    const coins = Math.round(sum) - given;
    given += coins;
    if (coins > 0) fares.push({ id: p.id, kind: p.kind, people: p.people, coins });
  }
  const { applause, perfect, longest } = bus.trip;
  const tips = Math.round(bill.tips * sheet.fare) + applause;
  const grade = FEEL.fare.grades.filter((g) => cram >= g).length as Receipt['grade'];
  return {
    people: bill.people, cram, flair, grade, saved: bus.scream !== null, tips, mood: Math.round(mood * sheet.fare), applause, perfect, streak: longest, plain: Math.round(plain), total: given + tips, fares,
  };
}

/** Coins for a perfect shove that has just made the streak longer. At least one: it must be seen. */
export function applauseFor(w: World, bus: Bus, parties: readonly Party[]): number {
  const { sheet } = w.live(bus);
  const fares = parties.reduce((sum, p) => sum + p.fare, 0) * sheet.fare;
  const share = FEEL.applause[w.acts.length - 1] ?? 0;
  return Math.max(1, Math.round(fares * share * Math.min(sheet.cheer, bus.trip.streak)));
}

/**
 * What is left of the fares in the street after a burst: a share of the plain ones, since nobody pays for a squeeze that let go.
 * Whoever bursts again and again finds more of them, and gets on that way: slowly, for a trip that ends well brings several times the plain fares.
 */
export function coinsLeft(w: World, bus: Bus, receipt: Receipt): number {
  const { more, most } = FEEL.neighbours;
  const helped = 1 + more * Math.min(most, w.state.stats.unlucky);
  return Math.max(1, Math.floor(receipt.plain * w.live(bus).sheet.salvage * helped));
}

export function earn(w: World, coins: number): void {
  const { state } = w;
  state.money = Math.min(MOST_MONEY, state.money + coins);
  state.stats.earned = Math.min(MOST_MONEY, state.stats.earned + coins);
}
