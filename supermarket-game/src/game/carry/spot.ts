/** Where a carton would come to stand: where one looks, or the nearest place beside it where it can. */
import type { Point } from '../../shared/grid';
import { turnBetween } from '../../shared/heading';
import type { Carton } from '../../sim/state/shop';
import { landingOf } from '../../sim/systems/cartons';
import { REACH } from '../../sim/systems/player';
import type { ReasonCode, WorldState } from '../../sim/types';
import type { Spot3 } from '../interact/things';

export interface Spot extends Spot3 {
  /** Radians. */
  heading: number;
  /** The carton below, or null for floor, pavement or rack. */
  on: number | null;
}

export type Wish = Point & { heading: number };

/** How far from the wish one looks for a better place, and how much further than to things the hands get when they put down. */
const RINGS = [0.05, 0.11, 0.18, 0.26, 0.35, 0.45];
const STRETCH = 0.15;
const QUARTER = Math.PI / 2;
/** Radians by which one may miss a right angle and still gets it; people who stack like it neat. */
const NEAT = 0.3;
const FINE = Math.PI / 12;

/** The front looks at whoever puts it down, square to the walls if that is nearly so. */
export function neat(heading: number): number {
  const square = Math.round(heading / QUARTER) * QUARTER;
  return Math.abs(turnBetween(heading, square)) < NEAT ? square : Math.round(heading / FINE) * FINE;
}

export function findSpot(state: WorldState, carton: Carton, wish: Wish, eye: Spot3): Spot | ReasonCode {
  let why: ReasonCode | null = null;
  const at = (x: number, z: number): Spot | null => {
    const landing = landingOf(state, carton, { x, z, heading: wish.heading });
    if (typeof landing === 'string') {
      why ??= landing;
      return null;
    }
    if (Math.hypot(x - eye.x, landing.y - eye.y, z - eye.z) <= REACH + STRETCH) return { x, z, heading: wish.heading, ...landing };
    why ??= 'out_of_reach';
    return null;
  };
  const best = at(wish.x, wish.z);
  if (best) return best;
  // Outside the plot nothing gets better a hand's breadth further on.
  for (const ring of RINGS) {
    for (let i = 0; i < 12; i++) {
      // First towards the player: what is in the way is mostly further on.
      const turn = wish.heading + (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 6);
      const found = at(wish.x + Math.sin(turn) * ring, wish.z + Math.cos(turn) * ring);
      if (found) return found;
    }
  }
  return why ?? 'no_support';
}

/** 0 to 1: how heavy a carton is, a full one of tins being 1. */
export function weightOf({ count, kind }: Carton, room: number): number {
  return (kind === 'tray' ? 0.1 : 0.15) + 0.85 * Math.min(1, count / Math.max(1, room));
}

