import type { Glimpse } from '../acts/inside.ts';
import type { Sight } from './player.ts';

/** What makes somebody go in, or come out again. Strain and shares, as in `Glimpse`. */
export interface Compass {
  /** Goes in at this strain of the crowd, if at least such a share of the room is people who stand about. */
  tight: number;
  rich: number;
  /** Comes out if there is less than that, or if it is easier than this out there. */
  thin: number;
  easy: number;
  /** Goes one deeper only while all is as calm as this around the bus that he is at. */
  calm: number;
}
export const COMPASS: Compass = { tight: 0.55, rich: 0.55, thin: 0.45, easy: 0.45, calm: 0.5 };

/** The bus inside the one where the hand is, and the one where it is, if that is inside another. */
export const below = (see: Sight): Glimpse | undefined => see.inside?.buses[see.inside.depth];
export const here = (see: Sight): Glimpse | undefined => see.inside?.buses[see.inside.depth - 1];

/** What somebody who has understood the tricks of Act III does with them now. Everything that is left out: play as always. */
export interface Knack {
  /** This parcel goes up on the roof. */
  lift?: number;
  /** Something ticks: there is no time to go in, or for another load; or it is high time for the cord. */
  short?: boolean;
  late?: boolean;
  /** Down there it is full enough: leave it so, and go up to the other cord. */
  up?: boolean;
  /** There is a rope, and time to fill the bus at the other end of it. */
  pack?: boolean;
  /** The other bus goes along if this cord is pulled on the breath out; and this one is full enough for that. */
  taut?: boolean;
  both?: boolean;
}

/** The simple answer to each, not the best one. */
export function knack(see: Sight): Knack {
  const { inside, bus } = see;
  if (!inside || see.city) return {};
  const { roof, rope, clock, depth } = inside;
  const all: Knack = {};
  if (clock && !clock.roof) [all.short, all.late] = [clock.left < 7, clock.left < (depth > 0 ? 4 : 2.5)];
  if (roof && roof.gives && !bus.hand && roof.pile.length > 0 && see.live().crowd > 0.5) {
    // The heaviest. What ticks only if it cannot get away in time any more.
    const loads = bus.riders.filter((p) => roof.pile.includes(p.id) && p.id !== clock?.parcel);
    if (loads.length > 0) all.lift = loads.reduce((a, b) => (b.load > a.load ? b : a)).id;
  }
  if (rope && bus.phase === 'board' && bus.scream === null) {
    [all.up, all.taut, all.both] = [depth === 2 && rope.full >= 1, rope.taut, rope.taut && see.live().fill > 0.8];
    // It is a matter of ten seconds: while it is easy out there, and with enough people in here to be packed.
    all.pack = depth === 1 && !rope.taut && !all.short && !bus.hand && here(see)!.sky < 0.62 && see.live().fill > 0.55 && below(see)!.dense >= 0.45;
  }
  return all;
}

/** Is it time to go in? While there is room one is better off out here; and with nobody to pack one drives, and does not dive. */
export function goesIn(see: Sight, { tight, rich, calm }: Compass = COMPASS, sky = here(see)?.sky ?? 0): boolean {
  const small = below(see);
  if (!small || see.bus.phase !== 'board' || see.bus.scream !== null) return false;
  // In the city the apprentices do it, and call when they cannot.
  if (see.city) return see.city.jam && see.inside!.depth === 0;
  if (see.inside!.guide === 'dive') return true;
  const { crowd, fill } = see.live();
  if (see.inside!.depth === 0) return crowd >= tight && small.dense >= rich;
  // Whoever waits for the cord down there waits.
  if (see.inside!.rope?.taut) return false;
  // One more level down it is a matter of seconds: once for each load, in good time, or not at all.
  return sky < calm && fill > 0.5 && small.parcels === 0 && small.dense >= 0.75 * rich;
}

/** As this load drives off: is there another one to be had, and is it needed? */
export function comesOut(see: Sight, { thin, easy }: Compass = COMPASS, sky = here(see)?.sky ?? 0): boolean {
  const { inside, bus } = see;
  const me = here(see);
  if (!inside || !me) return false;
  if (inside.guide === 'surface') return true;
  if (see.city && !see.city.jam) return true;
  if (bus.phase === 'board') return bus.trip.last === null && bus.queue.length === 0 && !bus.hand;
  return (bus.phase === 'pull' || bus.phase === 'ride') && inside.guide === null && (inside.depth > 1 || me.dense < thin || sky < easy);
}
