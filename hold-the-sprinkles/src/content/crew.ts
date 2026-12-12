// The four crew types (docs/SPEC.md, "Crew"). Crew are simulated as rates over
// tiles; what is drawn is decoration driven by those rates. The catalog rows
// (content/catalog.ts, branch 'crew') carry the numbers; this table says what
// each crew type is, how the player directs it, how many there can be and when
// the reference player is meant to get it.
//
// Rows whose system is not built yet are marked planned, like catalog rows.

import type { StatKey } from './stats.ts';

export type CrewId = 'ants' | 'bots' | 'posts' | 'flies';

/**
 * How the player directs a crew type:
 *  - placed: put down on the donut (and moved for free with a full refund);
 *  - assigned: given a block of tiles on the map;
 *  - follows: goes with the player, or sits on a flag.
 */
export type CrewControl = 'placed' | 'assigned' | 'follows';

export interface CrewDef {
  id: CrewId;
  /** The catalog item that unlocks the crew type; buying it brings the first unit. */
  unlock: string;
  /** The catalog item that adds units after the first, and the stat it raises (none for the single swarm). */
  countItem?: string;
  countStat?: StatKey;
  /** Most units at once. Growth after the cap comes from rate and range (docs/SPEC.md, "Rules for crew"). */
  cap: number;
  control: CrewControl;
  /** When the reference player is meant to get it, minutes of play [earliest, latest]. */
  arrives: readonly [number, number];
  planned?: boolean;
}

export const CREW: readonly CrewDef[] = [
  { id: 'ants', unlock: 'crew.ants', countItem: 'crew.colonies', countStat: 'antColonies', cap: 8, control: 'placed', arrives: [18, 30] },
  { id: 'bots', unlock: 'crew.bots', countItem: 'crew.fleet', countStat: 'botFleet', cap: 8, control: 'assigned', arrives: [70, 90] },
  { id: 'posts', unlock: 'crew.posts', countItem: 'crew.postCount', countStat: 'postCount', cap: 8, control: 'placed', arrives: [100, 120] },
  { id: 'flies', unlock: 'crew.flies', cap: 1, control: 'follows', arrives: [170, 190] },
];

/**
 * Trained flies (sim/swarm.ts). Following the player, the swarm takes flySwarm
 * times what the tool in hand takes, from the open tiles whose middles lie
 * within `reach` of the player, keeping out of the path the tool sweeps next
 * (straight ahead from pathBack metres behind the player, as wide as the
 * tool's swath plus pathMargin on either side). Parked on a flag, it takes
 * parkRate sprinkles a second per unit of swarm size from the open tiles
 * within flagRange of the flag: a swarm of 1 parked takes 1,000 a second, a
 * little over half of what it adds to the reference player's Glazier (about
 * 1,750 a second while it drives, D185), so the swarm earns most with the
 * player and parking is for working somewhere else.
 */
export const FLY_TUNING = {
  /** How far from the player the following swarm works, metres. */
  reach: 8,
  /** The path ahead the swarm keeps out of is the tool's swath plus this much on either side, metres. */
  pathMargin: 0.5,
  /** ...and starts this far behind the player, metres. */
  pathBack: 1,
  /** Sprinkles a second the parked swarm takes per unit of swarm size. */
  parkRate: 1000,
  /** Radius the parked swarm works around its flag, metres. */
  flagRange: 30,
} as const;

/** Tube inlets are not crew, but they share the cap rule: at most this many placed (legs.permits). */
export const INLET_CAP = 8;

/**
 * Busbots work a block of tiles in lanes, then drive to the nearest tube inlet
 * to unload and come back. Their rate is a closed form of that cycle: sweeping
 * (width x speed x density) for hopperSecs, then the round trip to the nearest
 * inlet at travelMult times their sweeping speed, then unloadSecs. So keeping
 * an inlet near the work pays: the base bot spends 81% of its time sweeping
 * with an inlet 5 m away, 61% at 20 m and 37% at 60 m.
 */
export const BOT_TUNING = {
  /**
   * A block is this many tiles on a side: 8 x 8 tiles, about 22 m by 14 m on the
   * crest (11 m by 14 m on the inner equator), several minutes of a bot's work.
   */
  blockTiles: 8,
  /** Cell rows in one lane of the order a bot sweeps its block in (about 0.85 m; the rate comes from botWidth, not from this). */
  laneRows: 4,
  /** A bot's hopper holds this many seconds of sweeping. */
  hopperSecs: 20,
  /** Driving to and from the inlet, a bot goes this many times its sweeping speed (it sweeps slowly). */
  travelMult: 6,
  /** Unloading at the inlet takes this long, seconds. */
  unloadSecs: 2,
} as const;
