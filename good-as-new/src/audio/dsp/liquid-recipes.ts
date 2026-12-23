/** How liquids move, and what they run into. Pure numbers; `liquid.ts` makes them sound. */
import { clamp, mix, step } from './core.ts';
import type { Body } from './hit-bodies.ts';

/** What the voice is doing right now. Recipes write into it, nothing is made anew. */
export interface Stream {
  /** Bubbles per second, their radii in millimetres, their loudness, how much their notes rise. */
  rate: number;
  small: number;
  large: number;
  bubbles: number;
  rise: number;
  /** The jet itself: a band of noise. */
  hiss: number;
  hissHz: number;
  hissWidth: number;
  /** Weight of moving water, further down. */
  roar: number;
  roarHz: number;
  /** Drops that fly off and land. */
  spatter: number;
  spatterOften: number;
  spatterMillis: number;
  spatterHz: number;
  /** Air fighting its way back in: how often per second, and how much the stream swells with it. */
  glug: number;
  glugDepth: number;
  /** How much the air in the vessel and its walls answer. */
  column: number;
  walls: number;
  /** How wildly the whole of it swells and sinks by itself. */
  unrest: number;
}

export function stream(): Stream {
  return {
    rate: 0, small: 0.5, large: 3, bubbles: 0, rise: 0.2, hiss: 0, hissHz: 3000, hissWidth: 1.2, roar: 0, roarHz: 300,
    spatter: 0, spatterOften: 100, spatterMillis: 2, spatterHz: 3000, glug: 0, glugDepth: 0, column: 0, walls: 0, unrest: 0.2,
  };
}

export interface Vessel {
  /** Metres from the rim to the bottom, and across half of it. */
  readonly deep: number;
  readonly wide: number;
  readonly wall: Body;
  /** How well the air in it can sing, and how much its walls do. */
  readonly column: number;
  readonly ring: number;
}

export const VESSELS = {
  /** The tulip glass. */
  glass: { deep: 0.085, wide: 0.024, wall: { material: 'glass', shape: 'cup', size: 0.055, thick: 0.0024, grip: 0.25, which: 51 }, column: 1, ring: 1 },
  /** An oil tin or a coffee tin, for whatever drips. */
  tin: { deep: 0.17, wide: 0.055, wall: { material: 'sheet', shape: 'cup', size: 0.13, thick: 0.0006, grip: 0.12, which: 61 }, column: 0.9, ring: 1.2 },
  bucket: { deep: 0.29, wide: 0.13, wall: { material: 'plastic', shape: 'cup', size: 0.27, thick: 0.004, grip: 0.1, which: 62 }, column: 0.8, ring: 0.8 },
  /** Through a narrow neck into something tall and thin. */
  radiator: { deep: 0.42, wide: 0.02, wall: { material: 'sheet', shape: 'plate', size: 0.42, thick: 0.001, grip: 0.45, which: 63 }, column: 1.2, ring: 0.7 },
  /** The oil filler: down past the rockers into a warm iron belly. */
  engine: { deep: 0.36, wide: 0.024, wall: { material: 'iron', shape: 'block', size: 0.42, grip: 0.4, which: 64 }, column: 1, ring: 0.6 },
  sink: { deep: 0.2, wide: 0.2, wall: { material: 'enamel', shape: 'plate', size: 0.45, thick: 0.0016, grip: 0.22, which: 65 }, column: 0.25, ring: 1.4 },
  kettle: { deep: 0.15, wide: 0.075, wall: { material: 'sheet', shape: 'cup', size: 0.17, thick: 0.0011, grip: 0.18, which: 66 }, column: 0.6, ring: 0.8 },
  floor: { deep: 0.01, wide: 0.6, wall: { material: 'concrete', shape: 'block', size: 1.2, grip: 0.5, which: 67 }, column: 0, ring: 0.25 },
} as const satisfies Record<string, Vessel>;

export type VesselId = keyof typeof VESSELS;

/** Hz of the air left in a vessel: a pipe closed by the liquid. That is why a filling glass climbs. */
export function columnHz({ deep, wide }: Vessel, fill: number): number {
  return 343 / (4 * (deep * (1 - 0.94 * clamp(fill, 0, 1)) + 0.61 * wide));
}

/** `flow` 0 to 1, `fill` 0 to 1 is how full the vessel is, `thick` 0 is water and 1 is cold oil. */
export type Recipe = (s: Stream, flow: number, fill: number, thick: number) => void;

export const FLOWS = {
  /** A stream from above. Thin it tinkles, thick it folds in and hardly hisses. */
  pour(s, flow, fill, thick) {
    s.rate = (90 + 850 * flow) * (1 - 0.86 * thick);
    s.small = mix(0.45, 1.6, thick);
    s.large = mix(1.6 + 3.6 * flow, 7 + 5 * flow, thick);
    s.bubbles = (0.25 + 0.5 * Math.sqrt(flow)) * (1 - 0.1 * thick);
    s.rise = mix(0.22, 0.06, thick);
    s.hiss = 0.16 * flow * (1 - 0.88 * thick);
    s.hissHz = mix(4200, 1100, thick);
    s.hissWidth = 1.1;
    s.roar = 0.1 * flow ** 1.5;
    s.roarHz = mix(480, 260, thick);
    s.spatter = 0.24 * Math.sqrt(flow) * (1 - fill) * (1 - 0.8 * thick);
    s.spatterOften = 60 + 260 * flow;
    s.spatterMillis = 1.3;
    s.spatterHz = 3600;
    s.glug = 1.6 + 2.4 * flow;
    // A tin that empties through a small hole has to breathe.
    s.glugDepth = 0.55 * step(0.35, 0.95, flow) + 0.35 * thick;
    s.column = 1;
    s.walls = 0.5 * (1 - 0.7 * thick);
    s.unrest = 0.22;
  },

  /** Something runs out of a hole while air climbs in past it: a sump, a radiator, a drain. */
  gurgle(s, flow, _fill, thick) {
    s.rate = 24 + 90 * flow;
    s.small = mix(2.4, 4, thick);
    s.large = 9 + 9 * flow;
    s.bubbles = 1;
    s.rise = 0.12;
    s.hiss = 0.045 * flow;
    s.hissHz = 1500;
    s.hissWidth = 1.4;
    s.roar = 0.16 * flow;
    s.roarHz = 220;
    s.spatter = 0.04;
    s.spatterOften = 40;
    s.spatterMillis = 3;
    s.spatterHz = 1800;
    s.glug = 1.7 + 4.2 * flow;
    s.glugDepth = 0.96;
    s.column = 0.8;
    s.walls = 0.35;
    s.unrest = 0.5;
  },

  /** A hose lets go: a fist of water, and then all the rest of it slapping on concrete. */
  gush(s, flow) {
    s.rate = 60 + 520 * flow;
    s.small = 0.9;
    s.large = 4 + 13 * flow;
    s.bubbles = 0.42 + 0.3 * flow;
    s.rise = 0.16;
    s.hiss = 0.5 * flow ** 1.4;
    s.hissHz = 1500 + 2600 * flow;
    s.hissWidth = 1.7;
    s.roar = 0.75 * flow ** 1.3;
    s.roarHz = 210 + 190 * flow;
    s.spatter = 0.3 + 0.45 * flow;
    s.spatterOften = 50 + 330 * flow;
    s.spatterMillis = 3.4;
    s.spatterHz = 2300;
    s.glug = 6;
    s.glugDepth = 0.25;
    s.column = 0;
    s.walls = 0.5;
    s.unrest = 0.45;
  },

  /**
   * Water on a flame. First it sings: bubbles are born at the bottom and die before they get
   * anywhere. Then it falls quiet for a moment, and then it rolls.
   */
  boil(s, heat) {
    const sings = step(0.12, 0.45, heat) * (1 - 0.72 * step(0.5, 0.72, heat));
    const rolls = step(0.6, 1, heat);
    s.rate = 500 * sings + 150 * rolls;
    s.small = mix(0.7, 2.2, rolls);
    s.large = mix(2.2, 15, rolls);
    s.bubbles = 0.2 * sings + 0.45 * rolls;
    s.rise = 0.1;
    s.hiss = 0.55 * sings + 0.1 * rolls;
    s.hissHz = mix(2400, 900, step(0.3, 0.7, heat));
    s.hissWidth = 0.8;
    s.roar = 0.12 * sings + 0.3 * rolls;
    s.roarHz = 170;
    s.spatter = 0.3 * sings + 0.12 * rolls;
    s.spatterOften = 900 * sings + 60;
    s.spatterMillis = 0.7;
    s.spatterHz = 3300;
    s.glug = 7.5;
    s.glugDepth = 0.4 * rolls;
    s.column = 0.4;
    s.walls = 0.7;
    s.unrest = 0.35;
  },

  /** A tap runs into something. */
  tap(s, flow, fill) {
    s.rate = (140 + 700 * flow) * (0.3 + 0.7 * step(0, 0.15, fill));
    s.small = 0.6;
    s.large = 2.2 + 4 * flow;
    s.bubbles = 0.42;
    s.rise = 0.2;
    s.hiss = 0.12 + 0.38 * flow;
    s.hissHz = 2600 + 2200 * flow;
    s.hissWidth = 1.6;
    s.roar = 0.26 * flow;
    s.roarHz = 420;
    s.spatter = 0.36 * (1 - 0.6 * fill);
    s.spatterOften = 150 + 500 * flow;
    s.spatterMillis = 1.5;
    s.spatterHz = 3000;
    s.glug = 0.7;
    s.glugDepth = 0.12;
    s.column = 0.7;
    s.walls = 1;
    s.unrest = 0.15;
  },

  /** A spoon drives tea around in a glass. The spoon itself is a matter for `hit`. */
  stir(s, flow) {
    s.rate = 16 + 120 * flow;
    s.small = 0.8;
    s.large = 3;
    s.bubbles = 0.4;
    s.rise = 0.15;
    s.hiss = 0.1 + 0.16 * flow;
    s.hissHz = 1700;
    s.hissWidth = 1.2;
    s.roar = 0.1;
    s.roarHz = 500;
    s.spatter = 0;
    s.spatterOften = 10;
    s.spatterMillis = 1;
    s.spatterHz = 3000;
    s.glug = 2.2 + 1.9 * flow;
    s.glugDepth = 0.7;
    s.column = 1;
    s.walls = 0.1;
    s.unrest = 0.2;
  },
} as const satisfies Record<string, Recipe>;

export type FlowId = keyof typeof FLOWS;
