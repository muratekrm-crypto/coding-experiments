// Slips of paper: where they fit, and where they can be pushed.

import { lineTo } from './world.ts';
import { nearest } from './feet.ts';
import type { Lie } from './lie.ts';
import type { Dir, Reason, Sheet, State, World } from './types.ts';

type Paper = Pick<Lie, 'near' | 'between' | 'hidden'>;

/** Why this slip cannot lie with its pin on `cell`. Slips that are folded away are in nobody's way. */
export function misfit({ near, between, hidden }: Paper, { edge, slips }: State, turn: Dir, slip: number, cell: number): Reason | null {
  const half = near[cell * 4 + turn];
  if (half < 0) return { why: 'frame', slip, mover: slip, cell };
  const line = lineTo({ near, between }, edge, cell, turn);
  if (line >= 0) return { why: 'line', edge: line, slip, mover: slip, cell };
  for (let i = 0; i < slips.length; i++) {
    const pin = slips[i];
    if (i === slip || hidden[pin]) continue;
    const end = near[pin * 4 + turn];
    if (pin === cell || pin === half) return { why: 'slip', slip: i, mover: slip, cell: pin };
    if (end === cell || end === half) return { why: 'slip', slip: i, mover: slip, cell: end };
  }
  return null;
}

/** Why this slip cannot be pushed one cell from where its pin lies on `cell`. */
function jam(world: World, state: State, slip: number, cell: number, d: Dir): Reason | null {
  const { near } = world;
  const half = near[cell * 4 + state.turn];
  for (const c of [cell, half]) {
    if (near[c * 4 + d] < 0) return { why: 'frame', slip, mover: slip, cell: c };
    const line = lineTo(world, state.edge, c, d);
    if (line >= 0) return { why: 'line', edge: line, slip, mover: slip, cell: c };
  }
  return misfit(world, state, state.turn, slip, near[cell * 4 + d]);
}

/** By cell: 1 where the pin of this slip can be pushed to, the cell it lies on included. */
export function slots(sheet: Sheet, state: State, world: World, slip: number): Uint8Array {
  const { near, hidden, patch, place } = world;
  const can = new Uint8Array(sheet.W * sheet.H);
  const home = state.slips[slip];
  if (hidden[home]) return can;
  can[home] = 1;
  const todo = [home];
  while (todo.length) {
    const c = todo.pop()!;
    for (let d = 0 as Dir; d < 4; d++) {
      const n = near[c * 4 + d];
      if (n < 0 || can[n] || jam(world, state, slip, c, d)) continue;
      can[n] = 1;
      todo.push(n);
    }
  }
  // The other patches of its place need no way there: they are the same place.
  for (let c = 0; c < can.length; c++) {
    if (place[c] === place[home] && patch[c] !== patch[home] && !misfit(world, state, state.turn, slip, c)) can[c] = 1;
  }
  return can;
}

/** What stops a slip on its way to a cell it cannot be pushed to. */
export function stuck(sheet: Sheet, state: State, world: World, slip: number, cell: number): Reason | null {
  const { patch, place } = world;
  const home = state.slips[slip];
  if (place[cell] === place[home] && patch[cell] !== patch[home]) return misfit(world, state, state.turn, slip, cell);
  const { cell: last, on } = nearest(world, slots(sheet, state, world, slip), home, cell);
  return jam(world, state, slip, last, on[0]);
}
