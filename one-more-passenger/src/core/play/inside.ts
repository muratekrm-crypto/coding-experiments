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

/** Is it time to go in? While there is room one is better off out here; and with nobody to pack one drives, and does not dive. */
export function goesIn(see: Sight, { tight, rich, calm }: Compass = COMPASS, sky = here(see)?.sky ?? 0): boolean {
  const small = below(see);
  if (!small || see.bus.phase !== 'board' || see.bus.scream !== null) return false;
  // In the city the apprentices do it, and call when they cannot.
  if (see.city) return see.city.jam && see.inside!.depth === 0;
  if (see.inside!.guide === 'dive') return true;
  const { crowd, fill } = see.live();
  if (see.inside!.depth === 0) return crowd >= tight && small.dense >= rich;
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
