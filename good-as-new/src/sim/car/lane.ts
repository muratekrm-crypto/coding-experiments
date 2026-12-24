/**
 * The line a car keeps to on the loop: how it bends and climbs at each metre, and what lies on it. All
 * of it follows from the points of the loop and is worked out once.
 */
import { clamp, mix } from '../num.ts';
import type { Lane, LanePoint, Loop, OnTheRoad, PlaceId, Surface } from './types.ts';

interface Line {
  /** Metres once round. */
  long: number;
  /** Radians the line turns to the left in a metre, and metres it climbs in one. */
  bends: Float64Array;
  climbs: Float64Array;
  /** How far the road goes up and down there, from stone to stone and over a few metres. */
  short: Float64Array;
  wide: Float64Array;
  /** (m/s)² one can have there, and still get round every bend that comes: as people like it, and at the very most. */
  easy: Float64Array;
  most: Float64Array;
}

/** m/s² people brake with, and turn with, when nothing hurries them and when they have to. */
const EASY = 1.3;
const HARD = { slows: 4, turns: 5 };
/** Metres over which people see, and drive, a bend as one bend. */
const SEES = 6;
/** Metres from stone to stone, and from hollow to hollow. */
const STONES = 0.45;
const HOLLOWS = 2.4;

const lines = new WeakMap<Lane, Line>();

const wrap = (i: number, n: number): number => ((i % n) + n) % n;

export function lineOf(loop: Loop, lane: Lane): Line {
  let line = lines.get(lane);
  if (line === undefined) lines.set(lane, (line = survey(loop, lane)));
  return line;
}

function survey({ surfaces }: Loop, { points, step }: Lane): Line {
  const n = points.length;
  const at = (i: number) => points[wrap(i, n)]!.at;
  const headings = points.map((_, i) => Math.atan2(at(i + 1)[2] - at(i)[2], at(i + 1)[0] - at(i)[0]));
  const turns = headings.map((heading, i) => {
    const by = headings[wrap(i - 1, n)]! - heading;
    return Math.atan2(Math.sin(by), Math.cos(by)) / step;
  });
  const half = Math.max(1, Math.round(SEES / 2 / step));
  const bends = Float64Array.from(turns, (_, i) => {
    let sum = 0;
    for (let k = -half; k <= half; k++) sum += turns[wrap(i + k, n)]!;
    return sum / (2 * half + 1);
  });
  // Whatever is slow further on has to be braked for here. Twice round, because the line has no beginning.
  const early = (squares: Float64Array, slows: number): Float64Array => {
    for (let i = 2 * n - 1; i >= 0; i--) squares[i % n] = Math.min(squares[i % n]!, squares[(i + 1) % n]! + 2 * slows * step);
    return squares;
  };
  return {
    long: n * step,
    bends,
    easy: early(Float64Array.from(points, ({ pace }) => (pace / 3.6) ** 2), EASY),
    most: early(bends.map((bend) => HARD.turns / Math.max(1e-3, Math.abs(bend))), HARD.slows),
    climbs: Float64Array.from(points, (_, i) => (at(i + 1)[1] - at(i - 1)[1]) / (2 * step)),
    short: Float64Array.from(points, ({ surface }) => surfaces[surface].short),
    wide: Float64Array.from(points, ({ surface }) => surfaces[surface].long),
  };
}

/** A number of the line between two of its points. */
export function along(row: Float64Array, step: number, metres: number): number {
  const x = metres / step;
  const i = Math.floor(x);
  const n = row.length;
  return mix(row[wrap(i, n)]!, row[wrap(i + 1, n)]!, x - i);
}

/** -1 to 1, always the same for the same stone. */
function stone(i: number): number {
  let h = Math.imul(i ^ 0x5bd1e995, 0x27d4eb2d);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 13)) >> 0) / 2147483648;
}

function between(x: number): number {
  const i = Math.floor(x);
  return mix(stone(i), stone(i + 1), x - i);
}

/** Metres the road lies higher there than one would think from further off. `track` tells left from right. */
export function rough(lane: Lane, line: Line, metres: number, track: number, grass: Loop['surfaces']['grass'] | null): number {
  const short = grass === null ? along(line.short, lane.step, metres) : grass.short;
  const long = grass === null ? along(line.wide, lane.step, metres) : grass.long;
  let high = short * between(metres / STONES + track) + long * between(metres / HOLLOWS + track);
  for (const bump of lane.bumps) {
    const into = wrap(metres - bump.at, line.long) / bump.long;
    if (into < 1) high += bump.high * Math.sin(Math.PI * into) ** 2;
  }
  return high;
}

/** Metres from one place to another the way one is going, never more than once round. */
export const ahead = ({ long }: Line, from: number, to: number): number => wrap(to - from, long);

/** The named place somebody is at, or null. */
export function placeAt(lane: Lane, metres: number): PlaceId | null {
  for (const place in lane.places) {
    const { from, to } = lane.places[place]!;
    if (from <= to ? metres >= from && metres < to : metres >= from || metres < to) return place;
  }
  return null;
}

export const pointAt = ({ points, step }: Lane, metres: number): LanePoint => points[wrap(Math.round(metres / step), points.length)]!;

/** Metres of road that are left on this side, below zero when one is off it. */
export function room(lane: Lane, { along: metres, aside }: OnTheRoad): number {
  const { left, right } = pointAt(lane, metres);
  return Math.min(right - aside, left + aside);
}

export function surfaceAt(lane: Lane, road: OnTheRoad): Surface {
  return room(lane, road) < 0 ? 'grass' : pointAt(lane, road.along).surface;
}

export interface Pose {
  /** Metres, the middle of the rear axle on the road. */
  at: [x: number, y: number, z: number];
  /** Radians seen from above, anticlockwise, 0 looks towards −Z: how `turn` counts in `shop.ts`. */
  turn: number;
  /** Metres up per metre forward. */
  slope: number;
}

/** Where a car on the loop is in the world. */
export function poseOf(loop: Loop, road: OnTheRoad): Pose {
  const lane = loop.lanes[road.way === 1 ? 0 : 1];
  const n = lane.points.length;
  const x = road.along / lane.step;
  const i = Math.floor(x);
  const [a, b, c] = [lane.points[wrap(i, n)]!.at, lane.points[wrap(i + 1, n)]!.at, lane.points[wrap(i + 2, n)]!.at];
  const share = x - i;
  const [dx, dz] = [mix(b[0] - a[0], c[0] - b[0], share), mix(b[2] - a[2], c[2] - b[2], share)];
  const long = Math.hypot(dx, dz);
  const slope = clamp(along(lineOf(loop, lane).climbs, lane.step, road.along), -1, 1);
  return {
    at: [mix(a[0], b[0], share) - (dz / long) * road.aside, mix(a[1], b[1], share), mix(a[2], b[2], share) + (dx / long) * road.aside],
    turn: Math.atan2(-dx, -dz) + road.nose, slope,
  };
}

/** The same place, for somebody who is going the other way. */
export function turned(loop: Loop, road: OnTheRoad): Pick<OnTheRoad, 'way' | 'along' | 'aside' | 'nose'> {
  const { at: [x, , z], turn } = poseOf(loop, road);
  const lane = loop.lanes[road.way === 1 ? 1 : 0];
  let best = 0;
  let least = Infinity;
  lane.points.forEach(({ at }, i) => {
    const away = Math.hypot(at[0] - x, at[2] - z);
    if (away < least) [least, best] = [away, i];
  });
  const there = { ...road, way: road.way === 1 ? -1 : 1, along: best * lane.step, aside: 0, nose: 0 } as const;
  const line = poseOf(loop, there);
  const [right, back] = [Math.cos(line.turn), -Math.sin(line.turn)];
  const by = turn - line.turn;
  return {
    way: there.way, along: there.along, aside: (x - line.at[0]) * right + (z - line.at[2]) * back,
    nose: Math.atan2(Math.sin(by), Math.cos(by)),
  };
}
