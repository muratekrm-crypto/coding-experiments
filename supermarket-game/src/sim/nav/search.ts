/**
 * Finds the cheapest way over the walk grid. One search for everything: a way to a place, the way lengths from one
 * place to all others, the nearest place that suits. Prices are whole numbers, so the queue is a ring of lists and
 * a search is the same on every machine.
 */
import * as exact from '../../shared/exact';
import type { Point } from '../../shared/grid';
import { COST, type Ways } from './floor';
import { COLUMNS, POINTS, ROWS, STEP, TOWN, columnOf, rowOf } from './grid';

/** Units for one step straight on and one across, on ground of price 1. Their ratio is close to √2. */
const STRAIGHT = 5;
const ACROSS = 7;
/** Price of a metre on good ground. */
export const METRE = (STRAIGHT * COST) / STEP;

/** The ring has to be longer than the dearest single step. */
const RING = 1 << 14;
const MOST_EXTRA = 1 << 13;
const NOWHERE = -1;

// Working memory. Nothing in it means anything after a search.
const price = new Int32Array(POINTS);
const from = new Int32Array(POINTS);
/** Number of the search in which a point was reached, and in which it was settled. */
const reached = new Uint32Array(POINTS);
const settled = new Uint32Array(POINTS);
const first = new Int32Array(RING).fill(NOWHERE);
const waiting = new Int32Array(POINTS * 9);
const after = new Int32Array(POINTS * 9);
const extra = new Int32Array(POINTS);
const extraFor = new Uint32Array(POINTS);
let search = 0;

const DI = [1, -1, 0, 0, 1, 1, -1, -1];
const DJ = [0, 0, 1, -1, 1, -1, 1, -1];

/** What a point costs in addition, for one search: people who stand there. */
export interface Crowd {
  nodes: number[];
  prices: number[];
}

/** Grid points one after the other, and what it costs to get to each of them. */
export interface Way {
  nodes: number[];
  paid: number[];
}

/** The cheapest way from one grid point to another, both included, or null if there is none. */
export function findWay(ways: Ways, start: number, goal: number, crowd?: Crowd): Way | null {
  if (ways.part[start] === 0 || ways.part[start] !== ways.part[goal]) return null;
  return wayTo(run(ways, start, goal, Infinity, crowd, null));
}

/** The way to the nearest point that suits, up to a limit in price; null if there is none. */
export function findNearest(ways: Ways, start: number, limit: number, suits: (node: number) => boolean, crowd?: Crowd): Way | null {
  return ways.cost[start] === 0 ? null : wayTo(run(ways, start, NOWHERE, limit, crowd, suits));
}

function wayTo(goal: number): Way | null {
  if (goal === NOWHERE) return null;
  const nodes = [goal];
  for (let node = goal; from[node] !== node; ) {
    node = from[node] as number;
    nodes.push(node);
  }
  nodes.reverse();
  return { nodes, paid: nodes.map((node) => price[node] as number) };
}

/**
 * What the straight line between two places costs, with the people of the last search in the way; Infinity if it
 * leads where this walker does not fit.
 */
export function priceOfLine({ cost }: Ways, a: Point, b: Point): number {
  const length = exact.length(b.x - a.x, b.z - a.z);
  const parts = Math.max(1, Math.ceil(length / (STEP / 2)));
  let sum = 0;
  let last = NOWHERE;
  for (let i = 0; i <= parts; i++) {
    const node = rowOf(a.z + ((b.z - a.z) * i) / parts) * COLUMNS + columnOf(a.x + ((b.x - a.x) * i) / parts);
    const here = cost[node] as number;
    if (here === 0) return Infinity;
    sum += here;
    if (node !== last && extraFor[node] === search) sum += ((extra[node] as number) * (parts + 1) * STEP) / (length * STRAIGHT);
    last = node;
  }
  return ((sum / (parts + 1)) * length * STRAIGHT) / STEP;
}

/** What the people of the last search cost at this place. */
export function priceOfPeople(x: number, z: number): number {
  const node = rowOf(z) * COLUMNS + columnOf(x);
  return extraFor[node] === search ? (extra[node] as number) : 0;
}

/** Metres of the best way from here to every point, dear ground counted as longer; Infinity where none leads. */
export function measureFrom(ways: Ways, start: number): Float32Array {
  run(ways, start, NOWHERE, Infinity, undefined, null);
  const metres = new Float32Array(POINTS).fill(Infinity);
  for (let node = 0; node < POINTS; node++) if (settled[node] === search) metres[node] = (price[node] as number) / METRE;
  return metres;
}

function run({ cost }: Ways, start: number, goal: number, limit: number, crowd: Crowd | undefined, suits: ((node: number) => boolean) | null): number {
  search++;
  if (crowd) {
    for (let i = 0; i < crowd.nodes.length; i++) {
      const node = crowd.nodes[i] as number;
      extra[node] = Math.min(MOST_EXTRA, (extraFor[node] === search ? (extra[node] as number) : 0) + (crowd.prices[i] as number));
      extraFor[node] = search;
    }
  }
  const goalColumn = goal % COLUMNS;
  const goalRow = Math.floor(goal / COLUMNS);
  /** What it costs at least from here to the goal. */
  const rest = (i: number, j: number): number => {
    if (goal === NOWHERE) return 0;
    const di = Math.abs(i - goalColumn);
    const dj = Math.abs(j - goalRow);
    return COST * (di > dj ? STRAIGHT * (di - dj) + ACROSS * dj : STRAIGHT * (dj - di) + ACROSS * di);
  };

  let used = 0;
  let open = 0;
  let lowest = rest(start % COLUMNS, Math.floor(start / COLUMNS));
  const add = (node: number, total: number) => {
    const list = total & (RING - 1);
    waiting[used] = node;
    after[used] = first[list] as number;
    first[list] = used++;
    open++;
  };
  price[start] = 0;
  reached[start] = search;
  from[start] = start;
  add(start, lowest);
  let found = NOWHERE;

  while (open > 0) {
    let entry = first[lowest & (RING - 1)] as number;
    while (entry === NOWHERE) entry = first[++lowest & (RING - 1)] as number;
    first[lowest & (RING - 1)] = after[entry] as number;
    open--;
    const node = waiting[entry] as number;
    if (settled[node] === search) continue;
    settled[node] = search;
    const paid = price[node] as number;
    if (paid > limit) break;
    if (node === goal || suits?.(node)) {
      found = node;
      break;
    }
    const i = node % COLUMNS;
    const j = (node - i) / COLUMNS;
    const here = cost[node] as number;
    for (let k = 0; k < 8; k++) {
      const di = DI[k] as number;
      const dj = DJ[k] as number;
      const ni = i + di;
      const nj = j + dj;
      if (ni < 0 || ni >= COLUMNS || nj < 0 || nj >= ROWS) continue;
      const next = nj * COLUMNS + ni;
      const there = cost[next] as number;
      if (there === 0 || settled[next] === search) continue;
      // Across a corner only if both ways around it are free.
      if (k >= 4 && (cost[node + di] === 0 || cost[node + dj * COLUMNS] === 0)) continue;
      const total = paid + (((k < 4 ? STRAIGHT : ACROSS) * (here + there)) >> 1) + (extraFor[next] === search ? (extra[next] as number) : 0);
      if (reached[next] === search && total >= (price[next] as number)) continue;
      price[next] = total;
      reached[next] = search;
      from[next] = node;
      add(next, total + rest(ni, nj));
    }
  }
  // Leaves the ring empty for the next search.
  for (; open > 0; lowest++) {
    const list = lowest & (RING - 1);
    for (let entry = first[list] as number; entry !== NOWHERE; entry = after[entry] as number) open--;
    first[list] = NOWHERE;
  }
  return found;
}

/** The point next to a place that somebody there can step on, at most `reach` metres away, or −1. */
export function stepOn(ways: Ways, { x, z }: Point, reach = 0.6): number {
  const [i0, i1] = [Math.max(0, columnOf(x - reach)), Math.min(COLUMNS - 1, columnOf(x + reach))];
  const [j0, j1] = [Math.max(0, rowOf(z - reach)), Math.min(ROWS - 1, rowOf(z + reach))];
  let best = NOWHERE;
  let nearest = Infinity;
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const node = j * COLUMNS + i;
      if (ways.cost[node] === 0) continue;
      const distance = exact.square(TOWN.x[0] + i * STEP - x) + exact.square(TOWN.z[0] + j * STEP - z);
      if (distance < nearest) [best, nearest] = [node, distance];
    }
  }
  return best;
}
