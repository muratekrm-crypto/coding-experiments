/**
 * The line people form in front of a till. It begins at the customer's place, goes on at the place where the queue
 * begins, and from there along whatever leaves the aisles free, round furniture and away from doors.
 */
import { furniture } from '../../data/index';
import * as exact from '../../shared/exact';
import type { Point } from '../../shared/grid';
import { forward, headingTo, turnBetween } from '../../shared/heading';
import type { Post } from '../state/walking';
import type { WorldState } from '../types';
import { keep, roomAt, waysFor, type Floor } from './floor';
import { GROUND, nodeAt } from './grid';
import { pointOfPiece, settle } from './places';
import { freeTowards } from './route';

/** Metres from one point of a line to the next. */
const PART = 0.3;
/** Metres after which a line ends. Who comes later waits near its end. */
const LONGEST = 10;
/** Lines that are followed at the same time while looking for the best one. */
const TRIED = 28;
/** So many metres further ahead than the first customer a line is no longer in front of the counter. */
const PAST = 0.3;
const TURNS = [0, 0.26, -0.26, 0.6, -0.6, 1.1, -1.1, Math.PI / 2, -Math.PI / 2];

export interface Line {
  points: Point[];
  /** Metres from the front to each point. */
  far: number[];
  /** How somebody stands who has the counter before them. */
  facing: number;
}

/** The line at this piece of furniture, or null if it has no place for customers. Kept as long as nothing moves. */
export function lineAt(state: WorldState, floor: Floor, piece: number): Line | null {
  return keep(floor, `line ${piece}`, () => draw(state, floor, piece));
}

/** So many from the front stand at the counter itself: who is served, and who lays their goods down behind them. */
const AT_COUNTER = 2;

/**
 * The place this many metres behind the front, for the one who is `place`th in line, from 0. The first two have the
 * counter before them, all the others look forwards along the line.
 */
export function onLine({ points, far, facing }: Line, metres: number, place: number): Post {
  let i = 1;
  while (i < points.length - 1 && (far[i] as number) < metres) i++;
  const [a, b] = [points[i - 1] as Point, points[i] as Point];
  const [from, to] = [far[i - 1] as number, far[i] as number];
  const part = Math.min(1, Math.max(0, (metres - from) / Math.max(1e-6, to - from)));
  return { x: a.x + (b.x - a.x) * part, z: a.z + (b.z - a.z) * part, heading: place < AT_COUNTER ? facing : headingTo(b, a) };
}

export function lengthOf({ far }: Line): number {
  return far[far.length - 1] as number;
}

interface Growing {
  points: Point[];
  heading: number;
  price: number;
}

function draw(state: WorldState, floor: Floor, number: number): Line | null {
  const customer = pointOfPiece(state, number, 'customer');
  const front = customer && settle(floor, 0.28, customer);
  if (!customer || !front) return null;
  const asked = pointOfPiece(state, number, 'queue');
  const back = forward((customer.heading ?? 0) + Math.PI);
  const begin = asked && roomAt(floor, asked.x, asked.z) >= 0.27 ? asked : { x: front.x + back.x * 0.7, z: front.z + back.z * 0.7 };
  const others = Object.values(state.shop.furniture).flatMap((piece) => {
    const has = piece.id !== number && furniture.get(piece.kind).points?.customer;
    const point = has ? pointOfPiece(state, piece.id, 'customer') : null;
    return point ? [point] : [];
  });
  const ways = waysFor(floor, { radius: 0.28, role: 'shopper' });
  const facing = customer.heading ?? headingTo(begin, front);
  const ahead = forward(facing);

  const away = asked?.heading === undefined || asked.heading === null ? headingTo(front, begin) : asked.heading + Math.PI;
  let growing: Growing[] = [{ points: [front, begin], heading: away, price: 0 }];
  let longest = growing[0] as Growing;
  const parts = Math.ceil((LONGEST - exact.length(begin.x - front.x, begin.z - front.z)) / PART);
  for (let part = 0; part < parts; part++) {
    const next: Growing[] = [];
    for (const line of growing) {
      const end = line.points[line.points.length - 1] as Point;
      for (const turn of TURNS) {
        const heading = line.heading + turn;
        const step = forward(heading);
        const point = { x: end.x + step.x * PART, z: end.z + step.z * PART };
        const node = nodeAt(point.x, point.z);
        const kind = floor.grid.ground[node];
        if ((kind !== GROUND.sales && kind !== GROUND.pavement) || ways.cost[node] === 0) continue;
        if (kind !== floor.grid.ground[nodeAt(front.x, front.z)]) continue;
        // Beside and behind the counter is where the clerk comes and goes.
        const past = (point.x - front.x) * ahead.x + (point.z - front.z) * ahead.z > PAST ? 1 : 0;
        const price = line.price + past + priceOf(floor, line, point, step, turn, others);
        if (price < Infinity) next.push({ points: [...line.points, point], heading, price });
      }
    }
    if (next.length === 0) break;
    growing = keepBest(next);
    longest = growing[0] as Growing;
  }

  const points = round(floor, longest.points);
  const far = [0];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1] as Point, points[i] as Point];
    far.push((far[i - 1] as number) + exact.length(b.x - a.x, b.z - a.z));
  }
  return { points, far, facing };
}

/** The cheapest ones, but not several that end at the same place in the same direction. */
function keepBest(lines: Growing[]): Growing[] {
  const kept: Growing[] = [];
  for (const line of lines.toSorted((a, b) => a.price - b.price)) {
    if (kept.length >= TRIED) break;
    const end = line.points[line.points.length - 1] as Point;
    const isNew = kept.every(({ points, heading }) => {
      const other = points[points.length - 1] as Point;
      return exact.length(other.x - end.x, other.z - end.z) > 0.15 || Math.abs(turnBetween(heading, line.heading)) > 0.5;
    });
    if (isNew) kept.push(line);
  }
  return kept;
}

function priceOf(floor: Floor, { points }: Growing, point: Point, step: Point, turn: number, others: Point[]): number {
  const room = roomAt(floor, point.x, point.z);
  if (room < 0.3) return Infinity;
  let price = Math.abs(turn) * 0.45;
  // Close to a wall or shelf it is less in the way. A gap that is too small to pass through is no use to anybody.
  price += 0.3 * Math.max(0, room - 0.45);
  if (room > 0.47 && room < 0.85) price += 0.4;
  const side = { x: step.z, z: -step.x };
  const width = freeTowards(floor, point, side, 1) + freeTowards(floor, point, side, -1);
  if (width < 1.7) price += width < 1.3 ? 0.9 : 0.35;
  for (const door of floor.grid.doors) {
    const distance = exact.length(door.x - point.x, door.z - point.z);
    if (distance < 2.2) price += distance < 1.4 ? 3 : 0.6;
  }
  for (const other of others) if (exact.length(other.x - point.x, other.z - point.z) < 1.2) price += 2;
  for (let i = 0; i < points.length - 2; i++) {
    const earlier = points[i] as Point;
    const distance = exact.length(earlier.x - point.x, earlier.z - point.z);
    if (distance < 0.7) return Infinity;
    if (distance < 0.95) price += 0.3;
  }
  return price;
}

function round(floor: Floor, points: Point[]): Point[] {
  let line = points;
  for (let i = 0; i < 2; i++) {
    line = line.map((point, k) => {
      const [before, next] = [line[k - 1], line[k + 1]];
      if (!before || !next || k === 1) return point;
      const moved = { x: (before.x + 2 * point.x + next.x) / 4, z: (before.z + 2 * point.z + next.z) / 4 };
      return roomAt(floor, moved.x, moved.z) >= 0.29 ? moved : point;
    });
  }
  return line;
}
