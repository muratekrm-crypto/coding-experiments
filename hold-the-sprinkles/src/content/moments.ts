// Small moments (docs/SPEC.md, "Small moments"; D134): ambient events,
// positive only, on a cadence of several minutes. They give the world a pulse
// and never take anything away or start a countdown. What they remove counts
// for nobody in the player-share band. The rules are in src/sim/moments.ts.
//
// `every` is the spacing in minutes of play, drawn between the two numbers from
// the run's seed; `from` is the progress (sprinkles removed) before which the
// moment does not happen; `rate`, a stat that runs its clock faster (a perk
// sets it). `note` is a designer's note, never shown.

import type { StatKey } from './stats.ts';

export interface MomentDef {
  id: 'mugDrip' | 'housefly' | 'lunchRush';
  every: readonly [number, number];
  from: number;
  rate?: StatKey;
  params: Readonly<Record<string, number>>;
  note: string;
  planned?: boolean;
}

/**
 * How the drip is shown and heard, in seconds from the mug being lifted (it
 * lands at the drip's landSecs): the giant hand brings the mug in over the spot
 * (`mugIn`), a drop swells at its rim from `swell` and lets go at `detach`;
 * after it lands the mug is taken away (`mugOut` seconds), and the coffee on the
 * glaze dries (`puddle` seconds) leaving a ring that fades a little later
 * (`ring`). Presentation only: the rules read none of it.
 */
export const DRIP_SHOW = { mugIn: 1.2, swell: 0.85, detach: 1.4, mugOut: 2.4, puddle: 4, ring: 7 } as const;

export const MOMENTS: readonly MomentDef[] = [
  {
    id: 'mugDrip',
    every: [6, 10],
    from: 5_000,
    rate: 'dripRate',
    // the mug is lifted and a drip falls on one of the open tiles within nearMetres of the player;
    // landSecs later it lands and takes that tile and the nearest open tiles around it (within
    // clusterMetres of it), `tiles` in all
    params: { tiles: 4, nearMetres: 30, clusterMetres: 4, landSecs: 2.5 },
    note: 'The giant hand lifts the mug; a drip lands in a certified zone near the player and dissolves a cluster of up to four tiles, paid at that zone rate.',
  },
  {
    id: 'housefly',
    every: [5, 9],
    from: 1_000,
    // lands landMin to landMetres from the player; shooed by walking within shooMetres of it; follows a
    // player who goes beyond followMetres; the tip is tipSecs of the last ten minutes' income
    params: { tipSecs: 20, landMin: 3, landMetres: 6, shooMetres: 1.5, followMetres: 20 },
    note: 'A housefly lands within a few steps. Walk up to it and it takes off, leaving a tip worth 20 s of income. It waits as long as it takes, and follows a player who walks off.',
  },
  {
    id: 'lunchRush',
    every: [15, 25],
    from: 20_000,
    params: { tipMult: 2 },
    note: 'The lunch rush: the next order ticket to print pays a double tip. Shown on the rail until that ticket prints. It comes only when a ticket is to come, and goes if none can follow any more.',
  },
];
