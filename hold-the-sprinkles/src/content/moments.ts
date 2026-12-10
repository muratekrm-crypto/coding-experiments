// Small moments (docs/SPEC.md, "Small moments"): ambient events, positive
// only, on a cadence of several minutes. They give the world a pulse and never
// take anything away or start a countdown. What they remove counts for nobody
// in the player-share band.
//
// `every` is the spacing in minutes of play, drawn between the two numbers from
// the run's seed; `from` is the progress (sprinkles removed) before which the
// moment does not happen. Planned (M4); `note` is a designer's note.

export interface MomentDef {
  id: 'mugDrip' | 'housefly' | 'lunchRush';
  every: readonly [number, number];
  from: number;
  params: Readonly<Record<string, number>>;
  note: string;
  planned?: boolean;
}

export const MOMENTS: readonly MomentDef[] = [
  {
    id: 'mugDrip',
    every: [6, 10],
    from: 5_000,
    params: { tiles: 4, nearMetres: 30 },
    note: 'The giant hand lifts the mug; a drip lands in a certified zone near the player and dissolves a cluster of up to four tiles, paid at that zone rate.',
    planned: true,
  },
  {
    id: 'housefly',
    every: [5, 9],
    from: 1_000,
    params: { tipSecs: 20, landMetres: 6 },
    note: 'A housefly lands within a few steps. Shoo it (any tool use nearby) and it drops a tip worth 20 s of income. It waits as long as it takes, and leaves quietly if the player walks away.',
    planned: true,
  },
  {
    id: 'lunchRush',
    every: [15, 25],
    from: 20_000,
    params: { tipMult: 2 },
    note: 'The lunch rush: the next order ticket to print pays a double tip. Shown on the rail until that ticket prints.',
    planned: true,
  },
];
