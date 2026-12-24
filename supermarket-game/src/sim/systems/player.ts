/** Where the player stands and looks. The game says so once per tick, and rules about distance are checked against it. */
import * as exact from '../../shared/exact';
import type { Point } from '../../shared/grid';
import type { Hands } from '../state/people';
import { DONE, refuse, type SimSystem, type WorldState } from '../types';

export interface PlayerState extends Point {
  /** Radians, like the heading of a body: 0 looks towards the street, growing counter-clockwise seen from above. */
  heading: number;
  /** Radians above the horizon; negative looks down. */
  pitch: number;
  crouched: boolean;
  hands: Hands;
  /** For scripts that play without walking: nothing is out of reach for them. */
  bot: boolean;
}

declare module '../types' {
  interface WorldState {
    player: PlayerState;
  }
  interface NewGame {
    /** True for scripts that play without walking. */
    bot?: boolean;
  }
  interface CommandMap {
    'player.pose': { x: number; z: number; heading: number; pitch: number; crouched: boolean };
  }
  interface ReasonMap {
    /** Too far from whoever acts. */
    out_of_reach: true;
  }
}

/** Metres between the eye and what it can touch. */
export const REACH = 2.6;
export const EYE_STANDING = 1.62;
export const EYE_CROUCHED = 1.05;
/** The pose is one tick old when a command arrives; this is how far one gets in that time. */
const TOLERANCE = 0.3;

/** True if whoever acts (`by` of the command) can touch this point from where they stand. */
export function canReach(state: WorldState, by: number | undefined, point: Point & { y: number }): boolean {
  const { player } = state;
  if (!by && player.bot) return true;
  const body = by ? state.bodies[by] : { ...player, eye: player.crouched ? EYE_CROUCHED : EYE_STANDING };
  if (!body) return false;
  return exact.length3(point.x - body.x, point.y - body.eye, point.z - body.z) <= REACH + TOLERANCE;
}

/** The hands of whoever acts, or null if there is no such body. */
export function handsOf(state: WorldState, by: number | undefined): Hands | null {
  return by ? (state.bodies[by]?.hands ?? null) : state.player.hands;
}

export const player: SimSystem = {
  id: 'player',
  part: 'movement',

  init(c, { bot = false }) {
    // Just inside the door, looking into the shop.
    c.state.player = { x: 6.5, z: -1, heading: Math.PI, pitch: 0, crouched: false, hands: { left: null, right: null }, bot };
  },

  commands: {
    'player.pose'(c, { x, z, heading, pitch, crouched }) {
      if (![x, z, heading, pitch].every(Number.isFinite)) return refuse('bad_value');
      Object.assign(c.state.player, { x, z, heading, pitch, crouched: Boolean(crouched) });
      return DONE;
    },
  },
};
