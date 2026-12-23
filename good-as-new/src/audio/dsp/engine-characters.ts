/**
 * Every engine in the game is the same machine with other numbers. Lengths in metres, areas in
 * cm², volumes in litres, angles in degrees after the cylinder's own firing top dead centre.
 */

export interface Character {
  /** For people who choose from a list. */
  readonly label: string;

  // Cylinders
  /** Swept volume of one cylinder. */
  readonly swept: number;
  readonly squeeze: number;
  /** Exhaust valve opens, closes; intake valve opens, closes. */
  readonly cam: readonly [number, number, number, number];
  readonly exhaustValve: number;
  readonly intakeValve: number;
  /** Crankshaft, flywheel and all, in kg m². Light ones shiver more. */
  readonly inertia: number;
  /** How unevenly it burns from one turn to the next. 1 = a carburettor in fair shape. */
  readonly ragged: number;
  /** What years have done to each cylinder: how well it fills and seals. */
  readonly wear: readonly [number, number, number, number];

  // Air in
  /** Carburettor throat, wide open. */
  readonly throat: number;
  readonly plenum: number;
  readonly airbox: number;
  readonly snorkel: readonly [length: number, area: number];

  // Gas out
  /** From each valve to where the four meet. Unequal lengths make the beat limp a little. */
  readonly runners: readonly [number, number, number, number];
  readonly runnerArea: number;
  readonly pipe: readonly [length: number, area: number];
  /** Two chambers with a short pipe between. `pack` is how much the stuffing swallows, 0 to 1. */
  readonly chamberA: readonly [length: number, area: number];
  readonly bridge: readonly [length: number, area: number];
  readonly chamberB: readonly [length: number, area: number];
  readonly pack: number;
  readonly tail: readonly [length: number, area: number];
  /** How readily it burps when the throttle shuts, 0 to 1. */
  readonly pops: number;

  // Metal
  /** Pitch of the castings: 1 for 1.3 litres, lower for bigger lumps. */
  readonly pitch: number;
  readonly valves: number;
  readonly slap: number;
  readonly chain: number;
  readonly whine: number;
  readonly fan: readonly [loud: number, blades: number, ratio: number];
  /** Bonnet and wings: how boxy the sound under them is. */
  readonly box: number;

  // Loudness of the four outputs against each other
  readonly level: { readonly exhaust: number; readonly intake: number; readonly block: number; readonly starter: number };
}

const saloon: Character = {
  label: 'Tired saloon, 1.3',
  swept: 0.324,
  squeeze: 8.8,
  cam: [130, 371, 349, 590],
  exhaustValve: 4.4,
  intakeValve: 5.4,
  inertia: 0.13,
  ragged: 1,
  wear: [0.99, 0.985, 1, 0.985],
  throat: 3.4,
  plenum: 1.3,
  airbox: 3.2,
  snorkel: [0.16, 11],
  runners: [0.4, 0.33, 0.34, 0.42],
  runnerArea: 7.5,
  pipe: [2.1, 11.5],
  chamberA: [0.32, 105],
  bridge: [0.2, 11],
  chamberB: [0.2, 105],
  pack: 0.45,
  tail: [0.62, 9.5],
  pops: 0.35,
  pitch: 1,
  valves: 1,
  slap: 1,
  chain: 1,
  whine: 1,
  fan: [1, 4, 1.08],
  box: 0.6,
  level: { exhaust: 1, intake: 1, block: 1, starter: 1 },
};

export const CHARACTERS = {
  saloon,
  // The same car as taxis order it, with 1.6 litres, after 600,000 km: looser everywhere.
  taxi: {
    ...saloon,
    label: 'Taxi, 600,000 km',
    swept: 0.4,
    inertia: 0.16,
    ragged: 1.35,
    wear: [0.92, 0.97, 0.88, 0.95],
    pipe: [2.4, 13],
    chamberA: [0.42, 120],
    pack: 0.28,
    tail: [0.5, 11],
    pitch: 0.91,
    pops: 0.45,
    valves: 1.5,
    slap: 1.7,
    chain: 1.8,
    whine: 1.6,
    level: { exhaust: 1.15, intake: 1, block: 1.05, starter: 1 },
  },
  // Longer stroke, short exhaust that ends in front of the rear wheel.
  pickup: {
    ...saloon,
    label: 'Pickup, 1.6',
    swept: 0.396,
    squeeze: 8.2,
    inertia: 0.17,
    ragged: 1.25,
    wear: [0.97, 0.94, 1, 0.95],
    throat: 3.6,
    plenum: 1.5,
    airbox: 2.6,
    snorkel: [0.1, 13],
    runners: [0.47, 0.37, 0.39, 0.5],
    runnerArea: 8.5,
    pipe: [1.45, 13],
    chamberA: [0.26, 90],
    bridge: [0.12, 13],
    chamberB: [0.16, 90],
    pack: 0.2,
    tail: [0.34, 12.5],
    pitch: 0.88,
    valves: 1.2,
    slap: 1.3,
    fan: [1.5, 5, 1.15],
    box: 0.75,
    level: { exhaust: 1.1, intake: 1.1, block: 1.05, starter: 1 },
  },
  // Four into two into one, a straight-through box and a hot cam.
  sport: {
    ...saloon,
    label: 'GT with a sports exhaust',
    swept: 0.396,
    squeeze: 9.8,
    cam: [118, 390, 330, 606],
    exhaustValve: 5.6,
    intakeValve: 6.8,
    inertia: 0.095,
    ragged: 1.3,
    wear: [1, 0.98, 1, 0.98],
    throat: 6.4,
    plenum: 0.7,
    airbox: 1.4,
    snorkel: [0.05, 26],
    runners: [0.68, 0.66, 0.66, 0.69],
    runnerArea: 9.5,
    pipe: [1.7, 16],
    chamberA: [0.4, 42],
    bridge: [0.15, 16],
    chamberB: [0.3, 40],
    pack: 0.5,
    tail: [0.45, 17],
    pops: 1,
    pitch: 1.04,
    valves: 0.9,
    slap: 0.7,
    chain: 0.8,
    fan: [0.5, 6, 1],
    box: 0.45,
    level: { exhaust: 0.9, intake: 1, block: 0.9, starter: 1 },
  },
  // Under a litre, sideways, everything short, thin and close to your knees.
  hatch: {
    ...saloon,
    label: 'Small sideways engine, 0.9',
    swept: 0.226,
    squeeze: 9,
    exhaustValve: 3.3,
    intakeValve: 4.1,
    inertia: 0.075,
    ragged: 1.1,
    wear: [0.98, 1, 0.95, 0.97],
    throat: 2.6,
    plenum: 0.8,
    airbox: 2,
    snorkel: [0.2, 7],
    runners: [0.25, 0.2, 0.21, 0.26],
    runnerArea: 5.5,
    pipe: [2.5, 8],
    chamberA: [0.26, 80],
    bridge: [0.15, 7.5],
    chamberB: [0.14, 80],
    pack: 0.4,
    tail: [0.42, 6.5],
    pitch: 1.24,
    valves: 1.1,
    slap: 0.8,
    chain: 1.2,
    whine: 1.8,
    // Its fan is electric and belongs to another voice.
    fan: [0, 4, 1],
    box: 0.4,
    level: { exhaust: 1.1, intake: 1, block: 1, starter: 1 },
  },
  // Two litres between the front seats, under a tin lid.
  minibus: {
    ...saloon,
    label: 'Minibus, 2.0',
    swept: 0.498,
    squeeze: 8,
    exhaustValve: 5.2,
    intakeValve: 6.4,
    inertia: 0.26,
    ragged: 1.1,
    wear: [0.95, 0.99, 0.94, 0.97],
    throat: 4.3,
    plenum: 2,
    airbox: 5,
    snorkel: [0.3, 14],
    runners: [0.52, 0.41, 0.42, 0.55],
    runnerArea: 10,
    pipe: [1.9, 15],
    chamberA: [0.5, 170],
    bridge: [0.25, 14],
    chamberB: [0.3, 170],
    pack: 0.3,
    tail: [1.4, 13],
    pops: 0.25,
    pitch: 0.76,
    valves: 1.3,
    slap: 1.5,
    chain: 1.1,
    whine: 1.3,
    fan: [2, 6, 1.1],
    box: 1,
    level: { exhaust: 1, intake: 1, block: 1.15, starter: 1.1 },
  },
  // The minibus engine in seven tons of wedding cake: a pipe as long as a boat and two oil drums.
  american: {
    ...saloon,
    label: 'Big old American body',
    swept: 0.498,
    squeeze: 7.6,
    exhaustValve: 5.2,
    intakeValve: 6.4,
    inertia: 0.34,
    ragged: 1.2,
    wear: [0.96, 0.92, 0.97, 0.95],
    throat: 4.3,
    plenum: 2.2,
    airbox: 8,
    snorkel: [0.12, 24],
    runners: [0.58, 0.44, 0.46, 0.61],
    runnerArea: 11,
    pipe: [3.6, 20],
    chamberA: [0.62, 260],
    bridge: [0.3, 20],
    chamberB: [0.45, 260],
    pack: 0.35,
    tail: [1.7, 21],
    pops: 0.4,
    pitch: 0.7,
    valves: 1.1,
    slap: 1.3,
    chain: 1,
    whine: 1.1,
    fan: [1.7, 6, 0.95],
    box: 0.9,
    level: { exhaust: 1.1, intake: 0.9, block: 0.85, starter: 1.1 },
  },
  // Sabri's coupé, 1967: everything set by a man who could hear.
  coupe: {
    ...saloon,
    label: 'The wedding coupé, 1967',
    swept: 0.396,
    squeeze: 9.4,
    cam: [126, 378, 342, 596],
    exhaustValve: 5.2,
    intakeValve: 6.3,
    inertia: 0.15,
    ragged: 0.6,
    wear: [1, 0.995, 1, 0.99],
    throat: 5.2,
    plenum: 1,
    airbox: 2.6,
    snorkel: [0.1, 18],
    runners: [0.52, 0.5, 0.5, 0.53],
    runnerArea: 9,
    pipe: [2.2, 14],
    chamberA: [0.42, 120],
    bridge: [0.2, 14],
    chamberB: [0.3, 110],
    pack: 0.5,
    tail: [0.6, 13],
    pops: 0.2,
    pitch: 0.95,
    valves: 0.6,
    slap: 0.45,
    chain: 0.6,
    whine: 0.7,
    fan: [0.8, 4, 1],
    box: 0.5,
    level: { exhaust: 1, intake: 1.1, block: 0.8, starter: 0.9 },
  },
} as const satisfies Record<string, Character>;

export type CharacterId = keyof typeof CHARACTERS;
