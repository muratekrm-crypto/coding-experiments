/**
 * The floor as it is now: the walk grid and the cartons that stand on it. Cartons come and go all day, so the grid,
 * which is dear, is kept when only they are moved.
 */
import * as exact from '../../shared/exact';
import type { Point, Rect } from '../../shared/grid';
import { hashText } from '../../shared/hash';
import { boxOfCarton, isLying } from '../systems/placing';
import type { Derived, WorldState } from '../types';
import { COLUMNS, GROUND, POINTS, ROWS, STEP, TOWN, columnOf, distanceTo, forTiles, nodeAt, pointOf, rowOf, tileAt, type WalkGrid } from './grid';

declare module '../types' {
  interface Derived {
    /** Rooms, streets and furniture as points to walk on. */
    readonly walkGrid: WalkGrid;
    /** The same with the cartons that lie about. */
    readonly walkFloor: Floor;
  }
}

/** A carton is lower than a hip: people pass it closer than a shelf, by this many metres. */
const LOW = 0.1;
/** How wide somebody has to be, as half a width, to need the whole of a narrow aisle. */
const WIDE = 0.35;
/** Room on each side that a person on foot needs at least. Between furniture that means a metre, beside a carton less. */
const SLIM_NEEDS = 0.24;
/** Metres of room beyond that which people like to have. */
const COMFORT = 0.34;
/** What wide ones give away: wheels are narrower than the circle around them. */
const GIVE = 0.03;

/** A carton on the floor, turned by any angle. */
interface Box extends Point {
  halfW: number;
  halfD: number;
  sin: number;
  cos: number;
  /** Half of its diagonal. */
  reach: number;
}

/**
 * What one kind of walker finds: where it fits through, and what it likes. All of it hangs together with the street: a
 * place that is wide enough but shut in is no floor, because whoever got there would never get out again.
 */
export interface Ways {
  need: number;
  /** For every point 0 if it does not get there from the street, otherwise COST for good ground and more for worse. */
  cost: Uint8Array;
  /** Points with the same number are connected; 0 cannot be walked on. */
  part: Uint16Array;
}

export interface Floor {
  grid: WalkGrid;
  /** The same for two floors that are the same, cartons included. */
  key: string;
  /** Like that of the grid, cartons included. */
  clear: Float32Array;
  boxes: Box[];
  near: Map<number, Box[]>;
}

/** Who walks, as far as the ground is concerned. */
export interface Walker {
  /** Half the width it needs. */
  radius: number;
  role: 'shopper' | 'staff' | 'pedestrian';
}

export function isWide(radius: number): boolean {
  return radius > WIDE;
}

/** Free room on both sides without which it does not go into a gap. */
export function needOf(radius: number): number {
  return isWide(radius) ? radius - GIVE : SLIM_NEEDS;
}

const kept = new WeakMap<object, Map<string, unknown>>();

/** Works something out that follows from the floor or the grid alone, once. */
export function keep<T>(from: Floor | WalkGrid, name: string, make: () => T): T {
  const known = kept.get(from) ?? new Map<string, unknown>();
  kept.set(from, known);
  if (!known.has(name)) known.set(name, make());
  return known.get(name) as T;
}

/** The grid with the cartons on it, for `derived`. */
export function layFloor({ shop }: WorldState, { walkGrid: grid }: Pick<Derived, 'walkGrid'>): Floor {
  const boxes: Box[] = [];
  const near = new Map<number, Box[]>();
  const clear = grid.clear.slice();
  for (const carton of Object.values(shop.cartons)) {
    // Only the lowest of a stack.
    if (!isLying(carton) || carton.at.y > 0.05) continue;
    const { x, z, w, d, heading } = boxOfCarton(carton);
    const box: Box = { x, z, halfW: w / 2, halfD: d / 2, sin: exact.sin(heading), cos: exact.cos(heading), reach: Math.sqrt(w * w + d * d) / 2 };
    boxes.push(box);
    stamp(clear, box);
    forTiles({ x: [x, x], z: [z, z] }, 1, (tile) => near.set(tile, [...(near.get(tile) ?? []), box]));
  }
  const cartons = boxes.map(({ x, z, halfW, halfD, sin }) => [x, z, halfW, halfD, sin].map((part) => part.toFixed(3)).join()).join(' ');
  return { grid, key: `${grid.key}.${hashText(cartons).map((part) => part.toString(36)).join('')}`, clear, boxes, near };
}

function stamp(clear: Float32Array, box: Box): void {
  const reach = box.reach + 0.8;
  const [i0, i1] = [Math.ceil((box.x - reach - TOWN.x[0]) / STEP), Math.floor((box.x + reach - TOWN.x[0]) / STEP)];
  const [j0, j1] = [Math.ceil((box.z - reach - TOWN.z[0]) / STEP), Math.floor((box.z + reach - TOWN.z[0]) / STEP)];
  for (let j = Math.max(0, j0); j <= Math.min(ROWS - 1, j1); j++) {
    for (let i = Math.max(0, i0); i <= Math.min(COLUMNS - 1, i1); i++) {
      const node = j * COLUMNS + i;
      const distance = Math.max(0, distanceToBox(box, TOWN.x[0] + i * STEP, TOWN.z[0] + j * STEP) + LOW);
      if (distance < (clear[node] as number)) clear[node] = distance;
    }
  }
}

function distanceToBox(box: Box, px: number, pz: number): number {
  const x = px - box.x;
  const z = pz - box.z;
  // Into the frame of the box: its width lies along x, its depth along z.
  const dx = Math.abs(x * box.cos - z * box.sin) - box.halfW;
  const dz = Math.abs(x * box.sin + z * box.cos) - box.halfD;
  if (dx <= 0 && dz <= 0) return Math.max(dx, dz);
  return exact.length(Math.max(dx, 0), Math.max(dz, 0));
}

/** Room around any place, from the four points around it. Good enough to look ahead, and fast. */
export function roomNear({ clear }: Floor, x: number, z: number): number {
  const u = (x - TOWN.x[0]) / STEP;
  const v = (z - TOWN.z[0]) / STEP;
  const i = Math.floor(u);
  const j = Math.floor(v);
  if (i < 0 || j < 0 || i >= COLUMNS - 1 || j >= ROWS - 1) return 0;
  const a = u - i;
  const b = v - j;
  const node = j * COLUMNS + i;
  const top = (clear[node] as number) * (1 - a) + (clear[node + 1] as number) * a;
  const bottom = (clear[node + COLUMNS] as number) * (1 - a) + (clear[node + COLUMNS + 1] as number) * a;
  return top * (1 - b) + bottom * b;
}

/** The exact distance to the nearest solid thing or carton, up to a metre. Negative inside one. */
export function roomAt(floor: Floor, x: number, z: number): number {
  const tile = tileAt(x, z);
  if (tile < 0) return -1;
  let room = 1;
  const solids = floor.grid.near[tile] as Rect[];
  for (let i = 0; i < solids.length; i++) room = Math.min(room, distanceTo(solids[i] as Rect, x, z));
  const boxes = floor.near.get(tile);
  if (boxes) for (const box of boxes) room = Math.min(room, distanceToBox(box, x, z) + LOW);
  return room;
}

/** The direction in which the room around a place grows, as a step of length 1, or none in the open. */
export function awayFromWalls(floor: Floor, x: number, z: number): Point {
  const d = 0.03;
  const dx = roomAt(floor, x + d, z) - roomAt(floor, x - d, z);
  const dz = roomAt(floor, x, z + d) - roomAt(floor, x, z - d);
  const length = Math.sqrt(dx * dx + dz * dz);
  return length < 1e-6 ? { x: 0, z: 0 } : { x: dx / length, z: dz / length };
}

/* ------------------------------------------------------------------ where each kind of walker fits */

/** Price of good ground. The others are multiples of it. */
export const COST = 8;
const MOST = 250;

/** Asked for everybody in every tick, so the names are not put together each time. */
const names = new Map<number, Record<Walker['role'], string>>();

function nameOf(need: number, role: Walker['role']): string {
  let known = names.get(need);
  if (!known) {
    const name = `ways ${need.toFixed(2)}`;
    known = { shopper: `${name} shopper`, staff: `${name} staff`, pedestrian: `${name} pedestrian` };
    names.set(need, known);
  }
  return known[role];
}

export function waysFor(floor: Floor, { radius, role }: Walker): Ways {
  const need = needOf(radius);
  return keep(floor, nameOf(need, role), () => {
    const cost = priceGround(floor, need, role);
    return { need, cost, part: leaveOutIslands(cost) };
  });
}

/**
 * The floor for the way from one of its points to another. Between two places in the shop it has no street: nobody walks
 * out by one door with a basket on the arm and in again by the other one, only because it is too narrow or too full inside.
 */
export function waysBetween(floor: Floor, { radius, role }: Walker, ways: Ways, from: number, to: number): Ways {
  const { ground } = floor.grid;
  if (role !== 'shopper' || ground[from] !== GROUND.sales || ground[to] !== GROUND.sales) return ways;
  return keep(floor, `${nameOf(needOf(radius), role)} inside`, () => {
    const cost = ways.cost.map((price, node) => (ground[node] === GROUND.sales ? price : 0));
    return { need: ways.need, cost, part: partsOf(cost).part };
  });
}

/** Everybody likes room on both sides and the pavement. Shoppers never enter a storage room. */
function priceGround({ clear, grid: { ground } }: Floor, need: number, role: Walker['role']): Uint8Array {
  const cost = new Uint8Array(POINTS);
  const comfortable = need + COMFORT;
  for (let node = 0; node < POINTS; node++) {
    const room = clear[node] as number;
    const kind = ground[node];
    if (room < need || kind === GROUND.none || (kind === GROUND.storage && role !== 'staff')) continue;
    let price = 1;
    if (room < comfortable) price += 2.2 * exact.square((comfortable - room) / (comfortable - need));
    if (kind === GROUND.road) price *= 1.8;
    // Who only passes by does not take the short cut through the shop.
    if (role === 'pedestrian' && kind === GROUND.sales) price *= 4;
    cost[node] = Math.min(MOST, Math.round(price * COST));
  }
  return cost;
}

/** Keeps only the largest part of the floor that hangs together: that is the street, with everything one gets to from there. */
function leaveOutIslands(cost: Uint8Array): Uint16Array {
  const { part, sizes } = partsOf(cost);
  const street = sizes.indexOf(Math.max(...sizes));
  for (let node = 0; node < POINTS; node++) {
    if (part[node] === street) part[node] = 1;
    else [part[node], cost[node]] = [0, 0];
  }
  return part;
}

/** Numbers the parts that hang together, from 1 on, and counts their points. */
function partsOf(cost: Uint8Array): { part: Uint16Array; sizes: number[] } {
  const part = new Uint16Array(POINTS);
  const open = new Int32Array(POINTS);
  const sizes = [0];
  let number = 0;
  for (let first = 0; first < POINTS; first++) {
    if (cost[first] === 0 || part[first] !== 0) continue;
    number++;
    let size = 0;
    let count = 1;
    open[0] = first;
    part[first] = number;
    while (count > 0) {
      const node = open[--count] as number;
      size++;
      const i = node % COLUMNS;
      const spread = (next: number) => {
        if (next < 0 || next >= POINTS || cost[next] === 0 || part[next] !== 0) return;
        part[next] = number;
        open[count++] = next;
      };
      if (i > 0) spread(node - 1);
      if (i < COLUMNS - 1) spread(node + 1);
      spread(node - COLUMNS);
      spread(node + COLUMNS);
    }
    sizes.push(size);
  }
  return { part, sizes };
}

/* ------------------------------------------------------------------ where somebody stands */

/** Metres from somebody to the point of the grid their feet are on, at most. */
const FOOT = 0.6;

/**
 * The point of the grid somebody at this place has their feet on: the nearest one to which nothing is in between, or −1
 * if there is none. Every way begins and ends at such a point. `wall` is the room their legs keep to walls.
 */
export function footOf(floor: Floor, { cost }: Ways, at: Point, wall: number): number {
  const nearest = nodeAt(at.x, at.z);
  // It has more room around it than it is away.
  if (nearest >= 0 && cost[nearest] !== 0) return nearest;
  const room = roomAt(floor, at.x, at.z);
  if (room <= 0) return -1;
  const least = Math.min(wall, room) - 0.02;
  const [i0, i1] = [Math.max(0, columnOf(at.x - FOOT)), Math.min(COLUMNS - 1, columnOf(at.x + FOOT))];
  const [j0, j1] = [Math.max(0, rowOf(at.z - FOOT)), Math.min(ROWS - 1, rowOf(at.z + FOOT))];
  // One after the other, from the nearest one on. Mostly the first will do.
  for (let [last, tried] = [-1, -1]; ;) {
    let [nextFar, next] = [FOOT * FOOT, -1];
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const node = j * COLUMNS + i;
        if (cost[node] === 0) continue;
        const far = exact.square(TOWN.x[0] + i * STEP - at.x) + exact.square(TOWN.z[0] + j * STEP - at.z);
        if (far < nextFar && (far > last || (far === last && node > tried))) [nextFar, next] = [far, node];
      }
    }
    if (next < 0 || isOpenBetween(floor, at, pointOf(next), least)) return next;
    [last, tried] = [nextFar, next];
  }
}

/** Whether there is so much room all along the straight line between two places. */
export function isOpenBetween(floor: Floor, from: Point, to: Point, least: number): boolean {
  const parts = Math.ceil(exact.length(to.x - from.x, to.z - from.z) / 0.08);
  for (let i = 1; i <= parts; i++) if (roomAt(floor, from.x + ((to.x - from.x) * i) / parts, from.z + ((to.z - from.z) * i) / parts) < least) return false;
  return true;
}
