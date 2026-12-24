/**
 * Once round the estate, in numbers: 1.1 km that begin and end at our kerb. Every place on it teaches
 * one thing about a car, and lies far enough from the next for the ear to rest. Metres, Y up, in the
 * same space as `shop.ts`: out through the arch towards −X, then left-handed all the way round, and
 * back into the street from its far end.
 *
 * The road is told the way somebody would tell it, stretch by stretch: so far straight on, so far
 * round to the left, uphill, over cobbles. The dense line, for the car and for the landscape, is
 * worked out from that.
 */
import type { Lane, Loop, RoadPoint, Surface } from '../../sim/car/types.ts';
import { STREET } from './shop.ts';

export type LoopPlace = 'home' | 'grating' | 'cobbles' | 'hill_up' | 'hill_down' | 'quince' | 'straight' | 'light';

interface Stretch {
  long: number;
  /** Degrees to the left over its whole length. */
  turn?: number;
  /** Metres up over its whole length. */
  up?: number;
  /** Metres from edge to edge. */
  wide?: number;
  surface?: Surface;
  /** km/h at which people here take it. */
  pace: number;
  place?: LoopPlace;
}

const KERB = -1.2;
const LANES = STREET.lanes;
/** The middle of our street, and how far beside it one keeps. */
const MIDDLE = (LANES.from + LANES.to) / 2;
const BESIDE = (LANES.theirs - LANES.ours) / 2;

const STRETCHES: readonly Stretch[] = [
  // Our street, the arch, and a drain across the road that was never level.
  { long: 46, pace: 32, surface: 'concrete', place: 'home' },
  { long: 36, pace: 34, place: 'grating' },
  { long: 46, turn: 80, pace: 36 },
  { long: 16, pace: 36 },
  // Older than the estate. The one piece everybody turns back for.
  { long: 66, turn: -8, wide: 6.4, pace: 34, surface: 'cobbles', place: 'cobbles' },
  { long: 24, pace: 38 },
  { long: 90, turn: 12, up: 7.2, pace: 42, place: 'hill_up' },
  // The top, with the whole town below.
  { long: 56, turn: 84, pace: 40 },
  { long: 21.9, pace: 42 },
  { long: 36, turn: -28, up: -2.4, pace: 44, place: 'hill_down' },
  { long: 34, up: -2.6, pace: 46, place: 'hill_down' },
  { long: 36, turn: 30, up: -2.2, pace: 42, place: 'hill_down' },
  { long: 26, pace: 36 },
  { long: 46, pace: 23, place: 'quince' },
  { long: 22, pace: 38 },
  { long: 48, turn: 92, pace: 37 },
  // Long enough to get to fourth, take the foot off and listen.
  { long: 268.6, pace: 60, place: 'straight' },
  { long: 16, pace: 40, place: 'light' },
  { long: 38, turn: 98, pace: 28 },
  { long: 127.5, pace: 38, surface: 'concrete', place: 'home' },
];

/** The quince stands in the middle of the road, and everybody goes round it with it on their left. */
const ISLAND = 7.5;
/** Of the way round it, and of the way in and out. Metres, in the middle of the lane. */
const ROUND = 11;
const FLARE = 14;
/** Edge to edge of the ring. */
const RING = 6.4;

/** Metres between two points of a line. */
const STEP = 1;
/** Nobody lays a road with a kink in it: bends and slopes come and go over so many metres. */
const EASES = 9;
const SWELLS = 24;

const sum = (all: readonly number[]): number => all.reduce((a, b) => a + b, 0);
const LONG = Math.round(sum(STRETCHES.map(({ long }) => long)) / STEP);

/** A closed row of numbers, each the average of those around it. */
function soften(row: readonly number[], over: number): number[] {
  const half = Math.round(over / 2 / STEP);
  return row.map((_, i) => {
    let all = 0;
    for (let k = -half; k <= half; k++) all += row[(i + k + row.length) % row.length]!;
    return all / (2 * half + 1);
  });
}

/** Which stretch each metre belongs to, and where each begins. */
const starts: number[] = [];
STRETCHES.forEach((_, i) => starts.push(i === 0 ? 0 : starts[i - 1]! + STRETCHES[i - 1]!.long));
const stretchAt = (along: number): Stretch => STRETCHES[starts.findLastIndex((from) => from <= along)]!;
const metres = Array.from({ length: LONG }, (_, i) => stretchAt((i + 0.5) * STEP));

const places = Object.fromEntries((['home', 'grating', 'cobbles', 'hill_up', 'hill_down', 'quince', 'straight', 'light'] as const)
  .map((place) => {
    const own = STRETCHES.flatMap((one, i) => (one.place === place ? [[starts[i]!, starts[i]! + one.long] as const] : []));
    // Home lies on both sides of where the line begins.
    return [place, place === 'home' ? { from: own[1]![0], to: own[0]![1] } : { from: own[0]![0], to: own.at(-1)![1] }];
  })) as Record<LoopPlace, { from: number; to: number }>;

const quince = (places.quince.from + places.quince.to) / 2;

/** The middle of the road, a point every metre. */
function middle(): RoadPoint[] {
  const bends = soften(metres.map(({ turn = 0, long }) => (turn / long) * (Math.PI / 180) * STEP), EASES);
  const climbs = soften(metres.map(({ up = 0, long }) => (up / long) * STEP), SWELLS);
  // What rounding has added would leave a gap where the line closes.
  const astray = { turn: sum(bends) - 2 * Math.PI, up: sum(climbs) };
  const line: { x: number; y: number; z: number }[] = [];
  let [x, y, z, heading] = [0, 0, 0, Math.PI];
  for (let i = 0; i < LONG; i++) {
    line.push({ x, y, z });
    // Left of −X is +Z: seen from above, left-handed bends run against the angle in X and Z.
    heading -= (bends[i]! - astray.turn / LONG) / 2;
    x += Math.cos(heading) * STEP;
    z += Math.sin(heading) * STEP;
    y += climbs[i]! - astray.up / LONG;
    heading -= (bends[i]! - astray.turn / LONG) / 2;
  }
  return line.map((at, i) => {
    const { wide = LANES.to - LANES.from, surface = 'asphalt', pace } = metres[i]!;
    const share = i / LONG;
    return { at: [KERB + at.x - x * share, at.y, MIDDLE + at.z - z * share] as const, wide, surface, pace };
  });
}

const points = middle();

/** Metres right of the middle of the road at which one goes, so many metres before or after the quince. */
function beside(from: number): number {
  const reach = Math.sqrt((ROUND + FLARE) ** 2 - (BESIDE + FLARE) ** 2);
  const away = Math.abs(from);
  if (away >= reach) return BESIDE;
  const touches = (reach * ROUND) / (ROUND + FLARE);
  return away <= touches ? Math.sqrt(ROUND ** 2 - away ** 2) : BESIDE + FLARE - Math.sqrt(FLARE ** 2 - (reach - away) ** 2);
}

/** The line a car keeps to, one way round or the other, with even steps like the road itself. */
function lane(way: 1 | -1): Lane {
  const rough = points.map(({ at: [x, y, z], wide, surface, pace }, i) => {
    const [ahead, behind] = [points[(i + 1) % LONG]!.at, points[(i - 1 + LONG) % LONG]!.at];
    const [dx, dz] = [ahead[0] - behind[0], ahead[2] - behind[2]];
    const off = beside(i * STEP - quince) * way;
    const long = Math.hypot(dx, dz);
    const round = Math.abs(i * STEP - quince) < ROUND;
    return {
      // Right of whoever looks along the line.
      at: [x - (dz / long) * off, y, z + (dx / long) * off] as const, surface, pace, along: i * STEP,
      left: round ? RING / 2 : wide / 2 + BESIDE, right: round ? RING / 2 : wide / 2 - BESIDE,
    };
  });
  if (way === -1) rough.reverse();
  const far: number[] = [0];
  rough.forEach(({ at }, i) => {
    const next = rough[(i + 1) % LONG]!.at;
    far.push(far[i]! + Math.hypot(next[0] - at[0], next[1] - at[1], next[2] - at[2]));
  });
  const long = far.at(-1)!;
  const count = Math.round(long / STEP);
  let i = 0;
  const even = Array.from({ length: count }, (_, k) => {
    const goal = (k * long) / count;
    while (far[i + 1]! < goal) i++;
    const share = (goal - far[i]!) / (far[i + 1]! - far[i]!);
    const [a, b] = [rough[i]!, rough[(i + 1) % LONG]!];
    const between = (axis: 0 | 1 | 2) => a.at[axis] + (b.at[axis] - a.at[axis]) * share;
    return { ...a, at: [between(0), between(1), between(2)] as const };
  });
  const where = (along: number) => even.reduce((best, one, k) => (Math.abs(one.along - along) < Math.abs(even[best]!.along - along) ? k : best), 0) * (long / count);
  return {
    step: long / count,
    points: even.map(({ along: _, ...point }) => point),
    places: Object.fromEntries(Object.entries(places).map(([place, { from, to }]) =>
      [place, way === 1 ? { from: where(from), to: where(to) } : { from: where(to), to: where(from) }])),
    // The bars of the drain lie a little lower than the road, and their frame a little higher.
    bumps: [{ at: where(places.grating.from + 22), long: 0.7, high: 0.045 }],
    light: where(way === 1 ? places.light.to - 2 : places.light.to + 34),
  };
}

export const loop: Loop = {
  points,
  step: STEP,
  island: { at: points[Math.round(quince / STEP)]!.at, radius: ISLAND },
  lanes: [lane(1), lane(-1)],
  places: {
    home: 'in our street', grating: 'over the grating', cobbles: 'on the cobbles', hill_up: 'uphill', hill_down: 'downhill',
    quince: 'round the quince', straight: 'on the straight', light: 'at the light',
    bends: 'in the bends',
  } satisfies Record<LoopPlace | 'bends', string>,
  surfaces: {
    concrete: { short: 0.0012, long: 0.0045, rolls: 0.014, grips: 0.75, shakes: 1 },
    asphalt: { short: 0.0008, long: 0.0035, rolls: 0.014, grips: 0.75, shakes: 1 },
    cobbles: { short: 0.006, long: 0.008, rolls: 0.022, grips: 0.6, shakes: 3 },
    grass: { short: 0.018, long: 0.035, rolls: 0.13, grips: 0.35, shakes: 4 },
  },
};
