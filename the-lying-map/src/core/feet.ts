// Where feet can go. What matters of the cell you leave is only its height: the ground under your feet is always safe.

import { lineTo } from './world.ts';
import { HEDGE, type Dir, type Reason, type Sheet, type State, type Step, type World } from './types.ts';

const DIRS: readonly Dir[] = [0, 1, 2, 3];

export function step(_sheet: Sheet, state: State, world: World, from: number, d: Dir): Step {
  const { near, between, runs, level, ground } = world;
  const to = near[from * 4 + d];
  const stop = (why: Reason['why'], edge?: number): Step => ({ to: -1, why: edge === undefined ? { why, cell: to } : { why, edge, cell: to } });
  if (to < 0) return { to, why: { why: 'frame', cell: from } };
  const first = between[from * 8 + d * 2];
  const last = between[from * 8 + d * 2 + 1];
  if (state.edge[first] === HEDGE) return stop('hedge', first);
  if (state.edge[last] === HEDGE) return stop('hedge', last);
  if (runs[first] === 1) return stop('river', first);
  if (runs[last] === 1) return stop('river', last);
  if (level[to] !== level[from]) return stop(level[to] ? 'too high' : 'too deep', lineTo(world, state.edge, from, d));
  if (ground[to] === 1) return stop('water');
  return { to, why: null };
}

/** By cell: 1 where the postie can walk, the spot they stand on included. */
export function reach(sheet: Sheet, state: State, world: World): Uint8Array {
  const seen = new Uint8Array(sheet.W * sheet.H);
  seen[state.spot] = 1;
  const todo = [state.spot];
  while (todo.length) {
    const c = todo.pop()!;
    for (const d of DIRS) {
      const { to } = step(sheet, state, world, c, d);
      if (to < 0 || seen[to]) continue;
      seen[to] = 1;
      todo.push(to);
    }
  }
  return seen;
}

/** A shortest walk, both ends included; empty if there is none. */
export function path(sheet: Sheet, state: State, world: World, from: number, to: number): number[] {
  const back = new Int16Array(sheet.W * sheet.H).fill(-1);
  back[from] = from;
  const queue = [from];
  for (const c of queue) {
    if (c === to) break;
    for (const d of DIRS) {
      const next = step(sheet, state, world, c, d).to;
      if (next < 0 || back[next] >= 0) continue;
      back[next] = c;
      queue.push(next);
    }
  }
  if (to < 0 || !(back[to] >= 0)) return [];
  const cells = [to];
  while (cells[0] !== from) cells.unshift(back[cells[0]]);
  return cells;
}

/** How many cells it is from one cell to every other, whatever lies between; -1 for hidden cells. */
export function distances({ near, hidden }: World, from: number): Int16Array {
  const far = new Int16Array(hidden.length).fill(-1);
  far[from] = 0;
  const queue = [from];
  for (const c of queue) {
    for (const d of DIRS) {
      const n = near[c * 4 + d];
      if (n < 0 || far[n] >= 0) continue;
      far[n] = far[c] + 1;
      queue.push(n);
    }
  }
  return far;
}

/** Of the cells marked in `can`, the one nearest to `to` (of several, the one nearest to `from`), and the directions that lead on from there. */
export function nearest(world: World, can: Uint8Array, from: number, to: number): { cell: number; on: Dir[] } {
  const far = distances(world, to);
  const walked = distances(world, from);
  let cell = from;
  can.forEach((yes, c) => {
    if (yes && (far[c] < far[cell] || (far[c] === far[cell] && walked[c] < walked[cell]))) cell = c;
  });
  return { cell, on: DIRS.filter((d) => far[world.near[cell * 4 + d]] === far[cell] - 1) };
}

/** The walk to a cell, or as near to it as feet can get, and then what stops them there. */
export function approach(sheet: Sheet, state: State, world: World, to: number): { path: number[]; why: Reason | null } {
  const { cell, on } = nearest(world, reach(sheet, state, world), state.spot, to);
  return {
    path: path(sheet, state, world, state.spot, cell),
    why: cell === to ? null : step(sheet, state, world, cell, on[0]).why,
  };
}
