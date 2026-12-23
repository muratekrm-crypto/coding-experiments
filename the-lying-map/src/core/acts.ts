// What the player can do, what happens then, and what is in the way when it does not.

import { approach, nearest, reach } from './feet.ts';
import { grid } from './grid.ts';
import { lie } from './lie.ts';
import { misfit, slots, stuck } from './slips.ts';
import { FRESH, NOTHING, type Action, type Dir, type Reason, type Sheet, type State, type World } from './types.ts';
import { derive, lineTo } from './world.ts';

/** How a sheet lies before anything is done to it. */
export function begin(sheet: Sheet): State {
  return { edge: sheet.edge.slice(), pen: sheet.pen, slips: Int8Array.from(sheet.slips, (s) => s.cell), spot: sheet.start, turn: 0, shut: 0 };
}

export const done = (sheet: Sheet, state: State): boolean => state.spot === sheet.box;

/** Has the Angler got water? */
export function fish(sheet: Sheet, state: State): boolean {
  const { angler } = sheet;
  const { hidden, ground, runs } = look(sheet, state);
  if (angler < 0 || hidden[angler]) return false;
  const { twin } = lie(sheet, state.shut);
  return ground[angler] > 0 || [0, 1, 2, 3].some((d) => {
    const e = grid(sheet).side[angler * 4 + d];
    return runs[e] > 0 || runs[twin[e]] > 0;
  });
}

/** Two states of a sheet are the same if and only if their keys are. */
export const key = ({ edge, pen, slips, spot, turn, shut }: State): string => `${edge.join('')} ${pen} ${slips.join()} ${spot} ${turn} ${shut}`;

// The same state is asked about many times in a row.
let last: { sheet: Sheet; state: State; world: World } | null = null;
function look(sheet: Sheet, state: State): World {
  if (last?.sheet !== sheet || last.state !== state) last = { sheet, state, world: derive(sheet, state) };
  return last.world;
}

/**
 * The first thing in the way of an action; null if nothing is. Nothing is in the way either when an action would
 * change nothing, such as walking to where you stand.
 */
export function why(sheet: Sheet, state: State, action: Action): Reason | null {
  const result = attempt(sheet, state, action);
  return 'why' in result ? result : null;
}

/** The state after an action; the same state object if it is not legal. */
export function act(sheet: Sheet, state: State, action: Action): State {
  const result = attempt(sheet, state, action);
  return 'why' in result ? state : result;
}

/** Everything that would change something now. At a closed pleat both creases are named, though they are one edge. */
export function legal(sheet: Sheet, state: State): Action[] {
  const world = look(sheet, state);
  const list: Action[] = [];
  const add = (action: Action) => {
    if (attempt(sheet, state, action) !== state && !why(sheet, state, action)) list.push(action);
  };
  for (let edge = 0; edge < state.edge.length; edge++) {
    add({ do: 'rub', edge });
    add({ do: 'draw', edge });
  }
  state.slips.forEach((home, slip) => {
    slots(sheet, state, world, slip).forEach((can, cell) => {
      if (can && cell !== home) list.push({ do: 'push', slip, cell });
    });
  });
  add({ do: 'turn', way: 1 });
  add({ do: 'turn', way: -1 });
  sheet.pleats.forEach((_, pleat) => add({ do: 'fold', pleat }));
  reach(sheet, state, world).forEach((can, cell) => {
    if (can && cell !== state.spot) list.push({ do: 'walk', cell });
  });
  world.place.forEach((place, cell) => {
    if (!sheet.sealed && place === world.place[state.spot] && cell !== state.spot) list.push({ do: 'slide', cell });
  });
  return list;
}

/** The new state, or what is in the way. */
function attempt(sheet: Sheet, state: State, action: Action): State | Reason {
  switch (action.do) {
    case 'rub': return rub(sheet, state, action.edge);
    case 'draw': return draw(sheet, state, action.edge);
    case 'push': return push(sheet, state, action.slip, action.cell);
    case 'turn': return turn(sheet, state, action.way);
    case 'fold': return fold(sheet, state, action.pleat);
    case 'walk': return walk(sheet, state, action.cell);
    case 'slide': return slide(sheet, state, action.cell);
  }
}

function rub(sheet: Sheet, state: State, e: number): State | Reason {
  const { gone, twin } = lie(sheet, state.shut);
  if (!(e in gone)) return { why: 'frame' };
  if (gone[e]) return away(sheet, state, grid(sheet).edges[e].a, { edge: e });
  const at = [e, twin[e]].find((i) => state.edge[i] === FRESH);
  if (at !== undefined) return ink(state, at, NOTHING);
  const other = [e, twin[e]].find((i) => state.edge[i]);
  return other === undefined ? { why: 'no ink', edge: e } : { why: 'printed', edge: other };
}

function draw(sheet: Sheet, state: State, e: number): State | Reason {
  const { gone, twin, hidden, between } = lie(sheet, state.shut);
  if (!(e in gone)) return { why: 'frame' };
  if (gone[e]) return away(sheet, state, grid(sheet).edges[e].a, { edge: e });
  const there = [e, twin[e]].find((i) => state.edge[i]);
  if (there !== undefined) return { why: 'taken', edge: there };
  const slip = state.slips.findIndex((pin) => {
    const middle = pin * 8 + state.turn * 2;
    return !hidden[pin] && (between[middle] === e || between[middle + 1] === e);
  });
  if (slip >= 0) return { why: 'under a slip', edge: e, slip };
  if (!state.pen) return { why: 'no ink', edge: e };
  return ink(state, twin[e] < 0 ? e : Math.min(e, twin[e]), FRESH); // the first crease has the lower number
}

function ink(state: State, e: number, what: typeof FRESH | typeof NOTHING): State {
  const edge = state.edge.slice();
  edge[e] = what;
  return { ...state, edge, pen: state.pen + (what === FRESH ? -1 : 1) };
}

function push(sheet: Sheet, state: State, slip: number, cell: number): State | Reason {
  const world = look(sheet, state);
  const { hidden } = world;
  const home = state.slips[slip];
  if (!(cell in hidden)) return { why: 'frame', slip, mover: slip };
  if (hidden[home] ?? 1) return away(sheet, state, home, { slip });
  if (hidden[cell]) return away(sheet, state, cell);
  if (cell === home) return state;
  if (!slots(sheet, state, world, slip)[cell]) return stuck(sheet, state, world, slip, cell)!;
  const slips = state.slips.slice();
  slips[slip] = cell;
  return { ...state, slips };
}

function turn(sheet: Sheet, state: State, way: 1 | -1): State | Reason {
  if (!sheet.turns) return { why: 'pinned' };
  const to = ((state.turn + way + 4) % 4) as Dir;
  const paper = lie(sheet, state.shut);
  for (let i = 0; i < state.slips.length; i++) {
    const no = !paper.hidden[state.slips[i]] && misfit(paper, state, to, i, state.slips[i]);
    if (no) return no;
  }
  return { ...state, turn: to };
}

function fold(sheet: Sheet, state: State, pleat: number): State | Reason {
  const strip = sheet.pleats[pleat];
  if (!strip) return { why: 'hidden' };
  const { near, hidden } = lie(sheet, state.shut);
  const shut = state.shut ^ (1 << pleat);
  const open = lie(sheet, shut);
  /** Before, in or after the strip. */
  const side = (c: number) => {
    const i = strip.columns ? c % sheet.W : Math.floor(c / sheet.W);
    return i < strip.from ? -1 : i < strip.to ? 0 : 1;
  };
  for (let slip = 0; slip < state.slips.length; slip++) {
    const cell = state.slips[slip];
    if (!hidden[cell] && side(cell) !== side(near[cell * 4 + state.turn])) return { why: 'crease', slip, cell, pleat };
  }
  if (shut > state.shut && !side(state.spot)) return { why: 'you', cell: state.spot, pleat };
  for (let i = 0; i < state.slips.length; i++) {
    const cell = state.slips[i];
    const no = hidden[cell] && !open.hidden[cell] && misfit(open, state, state.turn, i, cell);
    if (no) return { ...no, pleat };
  }
  return { ...state, shut };
}

function walk(sheet: Sheet, state: State, cell: number): State | Reason {
  const world = look(sheet, state);
  if (!(cell in world.hidden)) return { why: 'frame' };
  if (world.hidden[cell]) return away(sheet, state, cell);
  if (cell === state.spot) return state;
  if (reach(sheet, state, world)[cell]) return { ...state, spot: cell };
  return approach(sheet, state, world, cell).why!;
}

function slide(sheet: Sheet, state: State, cell: number): State | Reason {
  const world = look(sheet, state);
  if (sheet.sealed) return { why: 'sealed', cell: state.spot };
  if (!(cell in world.hidden)) return { why: 'frame' };
  if (world.hidden[cell]) return away(sheet, state, cell);
  if (cell === state.spot) return state;
  const mine = world.place.map((p) => (p === world.place[state.spot] ? 1 : 0));
  if (mine[cell]) return { ...state, spot: cell };
  const { cell: last, on } = nearest(world, Uint8Array.from(mine), state.spot, cell);
  return { why: 'another place', edge: lineTo(world, state.edge, last, on[0]), cell };
}

/** Folded away, and in which pleat. */
function away(sheet: Sheet, state: State, cell: number, more: Partial<Reason> = {}): Reason {
  const pleat = sheet.pleats.findIndex(({ columns, from, to }, n) => {
    const i = columns ? cell % sheet.W : Math.floor(cell / sheet.W);
    return state.shut & (1 << n) && i >= from && i < to;
  });
  return { why: 'hidden', cell, pleat, ...more };
}
