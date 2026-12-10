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

export const MOMENTS: readonly MomentDef[] = [
  {
    id: 'mugDrip',
    every: [6, 10],
    from: 5_000,
    rate: 'dripRate',
    // a drip lands on one of the open tiles within nearMetres of the player, and takes the nearest
    // open tiles around it (within clusterMetres of it), `tiles` in all
    params: { tiles: 4, nearMetres: 30, clusterMetres: 4 },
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
    note: 'The lunch rush: the next order ticket to print pays a double tip. Shown on the rail until that ticket prints.',
  },
];
