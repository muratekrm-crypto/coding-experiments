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
  { id: 'bots', unlock: 'crew.bots', countItem: 'crew.fleet', countStat: 'botFleet', cap: 8, control: 'assigned', arrives: [70, 90], planned: true },
  { id: 'posts', unlock: 'crew.posts', countItem: 'crew.postCount', countStat: 'postCount', cap: 8, control: 'placed', arrives: [100, 120], planned: true },
  { id: 'flies', unlock: 'crew.flies', cap: 1, control: 'follows', arrives: [170, 190], planned: true },
];

/** Tube inlets are not crew, but they share the cap rule: at most this many placed (legs.permits). */
export const INLET_CAP = 8;
