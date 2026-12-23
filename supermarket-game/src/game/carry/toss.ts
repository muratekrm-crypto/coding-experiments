/** A short clean throw from the hands: nothing tumbles, it lands on its bottom where the ring was. */
import type { Point } from '../../shared/grid';
import type { Floor } from '../../sim/nav/floor';
import type { Carton } from '../../sim/state/shop';
import type { ReasonCode, WorldState } from '../../sim/types';
import type { Spot3 } from '../interact/things';
import { roomAround } from '../move/solids';
import { findSpot, neat, type Spot } from './spot';

/** Metres before the feet for the shortest throw and for the longest one: as far as the rules let hands reach. */
const SHORTEST = 0.95;
const LONGEST = 2.15;
/** Half a carton, which has to stay clear of what it flies past. */
const HALF = 0.2;

/** `share` is how far one has wound up, 0 to 1. */
export function tossTo(state: WorldState, floor: Floor, carton: Carton, eye: Spot3, heading: number, share: number): Spot | ReasonCode {
  const wanted = SHORTEST + (LONGEST - SHORTEST) * share;
  const ahead: Point = { x: Math.sin(heading), z: Math.cos(heading) };
  // It stops where something stands in its way, and lands before it.
  let far = 0.5;
  for (let next = far; next <= wanted; next += 0.06) {
    const [x, z] = [eye.x + ahead.x * next, eye.z + ahead.z * next];
    // Cartons do not count: one can throw onto them.
    if (roomAround(floor, x, z, false) < HALF) break;
    far = next;
  }
  return findSpot(state, carton, { x: eye.x + ahead.x * far, z: eye.z + ahead.z * far, heading: neat(heading + Math.PI) }, eye);
}

/** Seconds in the air. */
export function airTime(from: Spot3, to: Spot3): number {
  return 0.24 + 0.1 * Math.hypot(to.x - from.x, to.z - from.z);
}

/** Highest point above the line between hands and landing, in metres. */
export const RISE = 0.22;
