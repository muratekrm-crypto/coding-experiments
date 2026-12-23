/** What stands in the way of a look: the heights of walls, furniture and cartons on a raster of a quarter of a metre. */
import { furniture } from '../../data/index';
import { footprint, type Rect } from '../../shared/grid';
import { keep } from '../nav/floor';
import { COLUMNS, POINTS, ROWS, STEP, TOWN } from '../nav/grid';
import { insideOf } from '../state/shop';
import { boxOfCarton, hangs, isLying } from '../systems/placing';
import type { Derived, WorldState } from '../types';

/** The state and what follows from it: a SimContext or a Sim. */
export interface World {
  readonly state: WorldState;
  readonly derived: Derived;
}

/** For every cell the height below which one cannot look across it. */
export type Heights = Float32Array;

/** The cell a place lies in. Places outside the town count to its edge. */
export function cellAt(x: number, z: number): number {
  const i = Math.min(COLUMNS - 1, Math.max(0, Math.floor((x - TOWN.x[0]) / STEP)));
  const j = Math.min(ROWS - 1, Math.max(0, Math.floor((z - TOWN.z[0]) / STEP)));
  return j * COLUMNS + i;
}

/** The middle of a cell. */
export function middleOf(cell: number): { x: number; z: number } {
  return { x: TOWN.x[0] + ((cell % COLUMNS) + 0.5) * STEP, z: TOWN.z[0] + (Math.floor(cell / COLUMNS) + 0.5) * STEP };
}

/** Rooms and furniture alone. Kept while only cartons move. */
export function fixedHeights({ state, derived }: World): Heights {
  return keep(derived.walkGrid, 'heights', () => {
    const heights = new Float32Array(POINTS);
    // Above doors and windows nobody has to look.
    for (const { y, ...block } of derived.walls) if (y[0] === 0) raise(heights, block, y[1]);
    for (const piece of Object.values(state.shop.furniture)) {
      const spec = furniture.get(piece.kind);
      if (!hangs(piece)) raise(heights, footprint(spec, piece), spec.sight);
    }
    return heights;
  });
}

/** With the stacks of cartons that stand about: they hide what is behind them as a shelf does. */
export function heightsNow(world: World): Heights {
  const { state, derived } = world;
  return keep(derived.walkFloor, 'heights', () => {
    const fixed = fixedHeights(world);
    const lying = Object.values(state.shop.cartons).filter(isLying);
    if (lying.length === 0) return fixed;
    const heights = fixed.slice();
    for (const carton of lying) {
      const { x, z, w, d } = boxOfCarton(carton);
      const half = Math.min(w, d) / 2;
      const top = carton.at.y + insideOf(carton).h;
      raise(heights, { x: [x - half, x + half], z: [z - half, z + half] }, top);
      // A small one lies between the middles of the cells and would hide nothing.
      const cell = cellAt(x, z);
      heights[cell] = Math.max(heights[cell] as number, top);
    }
    return heights;
  });
}

/** Every cell whose middle the area covers. */
function raise(heights: Heights, { x, z }: Rect, height: number): void {
  const first = (from: number, start: number) => Math.max(0, Math.ceil((from - start) / STEP - 0.5 - 1e-6));
  const last = (to: number, start: number, most: number) => Math.min(most - 1, Math.floor((to - start) / STEP - 0.5 + 1e-6));
  for (let j = first(z[0], TOWN.z[0]); j <= last(z[1], TOWN.z[0], ROWS); j++) {
    for (let i = first(x[0], TOWN.x[0]); i <= last(x[1], TOWN.x[0], COLUMNS); i++) {
      const cell = j * COLUMNS + i;
      heights[cell] = Math.max(heights[cell] as number, height);
    }
  }
}

/** Whether furniture on this ground was drawn into this cell. */
function covers({ x, z }: Rect, column: number, row: number): boolean {
  const [middleX, middleZ] = [TOWN.x[0] + (column + 0.5) * STEP, TOWN.z[0] + (row + 0.5) * STEP];
  return middleX > x[0] - 1e-6 && middleX < x[1] + 1e-6 && middleZ > z[0] - 1e-6 && middleZ < z[1] + 1e-6;
}

/** True if one can look from one point to the other over everything between them. */
export function isInSight(heights: Heights, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean {
  return lowestInSight(heights, x0, y0, z0, x1, z1) <= y1;
}

/** How low one can see at a place, over everything on the way there but `except`. Infinity behind a wall or outside the town. */
export function lowestInSight(heights: Heights, x0: number, y0: number, z0: number, x1: number, z1: number, except?: Rect): number {
  const [dx, dz] = [x1 - x0, z1 - z0];
  const parts = Math.ceil(Math.sqrt(dx * dx + dz * dz) / (STEP / 2));
  let lowest = 0;
  for (let i = 1; i < parts; i++) {
    const part = i / parts;
    const column = Math.floor((x0 + dx * part - TOWN.x[0]) / STEP);
    const row = Math.floor((z0 + dz * part - TOWN.z[0]) / STEP);
    if (column < 0 || column >= COLUMNS || row < 0 || row >= ROWS) return Infinity;
    // The look goes over it if it ends high enough behind it.
    const height = heights[row * COLUMNS + column] as number;
    if (height > 0 && !(except && covers(except, column, row))) lowest = Math.max(lowest, y0 + (height - y0) / part);
  }
  return lowest;
}
