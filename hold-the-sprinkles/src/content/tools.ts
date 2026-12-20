// The six tools (each one a verb) and the dowsing fork. Numbers that upgrades
// change live in content/stats.ts; the fixed characteristics of each tool live
// here.

import type { StatKey } from './stats.ts';

export const TOOL_TWEEZERS = 0;
export const TOOL_BRUSH = 1;
export const TOOL_SCRAPER = 2;
export const TOOL_VAC = 3;
export const TOOL_RIDE = 4;
export const TOOL_FAN = 5;
export const TOOL_COUNT = 6;

export interface ToolDef {
  id: string;
  /** Stat that must be 1 for the tool to be usable; null for the starting tool. */
  unlock: StatKey | null;
  /** Accent colour of the tool's model and interface chip. */
  accent: string;
}

export const TOOLS: ToolDef[] = [
  { id: 'tweezers', unlock: null, accent: '#C9CED6' },
  { id: 'brush', unlock: 'brushUnlocked', accent: '#FFD25A' },
  { id: 'scraper', unlock: 'scraperUnlocked', accent: '#3FE0D0' },
  { id: 'vac', unlock: 'vacUnlocked', accent: '#D7263D' },
  { id: 'rideon', unlock: 'rideUnlocked', accent: '#1F7A78' },
  { id: 'fan', unlock: 'fanUnlocked', accent: '#FF4FA3' },
];

/**
 * The dowsing fork's accent: counter mint, the handle of a diner's fork. Not a
 * tool of its own (it is held, not chosen), but in the hand it needs its own
 * colour as each tool does; the brief's palette gives the six tools theirs.
 */
export const FORK_ACCENT = '#BFE3D0';

/** Fixed tool characteristics. Distances in metres, times in seconds. */
export const TOOL_TUNING = {
  /** How far from the player's feet a hand tool can reach along the surface. */
  tweezersReach: 2.5,
  brushReach: 2.6,
  /** Longest aim ray considered for hand tools. */
  aimMaxDist: 6,
  /** Extra radius, beyond the snap radius, in which multi-pluck looks for more sprinkles. */
  multiPluckExtra: 0.09,
  /** The scraper's blade sits this far in front of the feet. */
  bladeAhead: 0.75,
  /** After the blade last took something, it counts as loaded (and slows the walk) for this many ticks. */
  bladeLoadTicks: 12,
  /** The vac nozzle is held this far in front of the feet. */
  vacNozzle: 0.4,
  /**
   * Ride-on: the deck sits this far in front of the seat and is this deep; it
   * clears whatever lies under it. Deep enough that no point of the deck moves
   * further than that in one tick, even at top speed while turning (0.26 m), so
   * it leaves no gaps. Steering rate in radians per second; acceleration in m/s
   * a second; reverse is capped at this share of top speed.
   */
  deckAhead: 1.6,
  deckDepth: 0.5,
  rideTurnRate: 2.4,
  rideAccel: 7,
  rideReverse: 0.4,
  /**
   * Lane tools (the scraper and the Glazier) lose about this share of their
   * width to overlap between lanes; tools are compared at the width they really
   * clear (the brush's raw rate already counts its discs' overlap, and the vac
   * and the tweezers do not work in lanes).
   */
  laneOverlap: 0.15,
  /** Within this distance of an inlet the Glazier unloads itself. */
  rideUnloadRange: 9,
  rideUnloadRate: 4000,
  /**
   * Fan: a gust touches down where the reticle meets the glaze, no further
   * than this from the player's feet along the surface, and runs on away from
   * the player (fan.ts): far enough to start it clear of the strip the Glazier
   * and its swarm are clearing (about 8 m to each side) with room to spare,
   * near enough that the point is plainly on the glaze (at 20 m it is 5
   * degrees under the eye; across the outside of the tube the glaze drops
   * under the eye's horizon at about 14 m anyway).
   */
  gustReach: 20,
  /** ... and its front runs the swath's length in this many seconds. */
  gustTravel: 1.4,
  /**
   * The fan's aim from the Glazier's seat starts this high over the glaze at
   * the driver (the point the third-person camera orbits, render/renderer.ts),
   * so that the reticle, the footprint and the gust agree; on foot it starts at
   * the eye.
   */
  seatEye: 1.45,
  /** Share of a gust's swath that lands on sprinkled frosting in the late game, for judging the fan's levels (econ.ts; measured in docs/BALANCE.md). */
  gustFresh: 0.7,
  /** Walking: acceleration and hop. */
  walkAccel: 60,
  hopSpeed: 3.2,
  gravity: 12,
  /** The frosting edge: soft stop this many metres before the drip line. */
  edgeMargin: 1.2,
} as const;

/**
 * The dowsing fork (docs/SPEC.md, "Finds"). While it is held it feels for the
 * nearest find not yet picked up or marked, in a certified zone, within its
 * range (the forkRange stat), and ticks faster the nearer it is. Within
 * `pinRange` it pins that find: a marker on the map (never for the Hair). While
 * it is held with nothing in range, every `widenEvery` seconds its range
 * quietly grows by `widenStep` of itself, up to `widenMax` times, until it next
 * pins a find or one is picked up. Only the fully upgraded fork feels the Hair:
 * the needle, the readout, and a range of at least `hairRange` (the top level
 * of fork.range; a content test keeps the two equal).
 */
export const FORK_TUNING = {
  pinRange: 6,
  widenEvery: 30,
  widenStep: 0.25,
  widenMax: 3,
  hairRange: 50,
} as const;
