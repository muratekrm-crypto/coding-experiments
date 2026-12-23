/**
 * Can everything in the shop still be reached from the street? A coarse answer on cells of half a metre, asked before
 * something is placed. How people really walk is worked out in src/sim/nav.
 */
import { furniture, rooms, street, walls } from '../../data/index';
import { isThere, openingArea } from '../../data/plot';
import type { FurnitureKind } from '../../data/types';
import { CELL, cellsOf, footprint, isInside, toTurn, toWorld, type Placed, type Point, type Rect, type Turn } from '../../shared/grid';
import type { WorldState } from '../types';

/** Which cells have a floor one may walk on, before anything stands on it. */
export interface FreeFloor {
  /** The first cell is `x` × CELL to the right and `z` × CELL towards the viewer. */
  x: number;
  z: number;
  columns: number;
  rows: number;
  /** 1 where one can walk: our rooms, the openings between them, the pavement. */
  cells: Uint8Array;
}

declare module '../types' {
  interface Derived {
    readonly freeFloor: FreeFloor;
  }
}

export interface Standing extends Placed {
  kind: FurnitureKind;
}

const DOOR_STEP: Point = { x: 6.5, z: 1 };

export function freeFloorOf({ shop }: WorldState): FreeFloor {
  const owned = (id: string) => id in shop.rooms;
  const areas: Rect[] = [
    { x: walls.get('front').x, z: street.pavement },
    ...rooms.all.filter(({ id }) => owned(id)),
    ...walls.all.flatMap((wall) =>
      wall.openings
        .filter((opening) => opening.sill === 0 && isThere(opening, owned) && opening.joins.every((side) => owned(side) || side === 'street'))
        .map((opening) => openingArea(wall, opening)),
    ),
  ];
  const [x, z] = [Math.min(...areas.map((area) => area.x[0])) / CELL, Math.min(...areas.map((area) => area.z[0])) / CELL];
  const columns = Math.max(...areas.map((area) => area.x[1])) / CELL - x;
  const rows = Math.max(...areas.map((area) => area.z[1])) / CELL - z;
  const cells = new Uint8Array(columns * rows);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const middle = { x: (x + i + 0.5) * CELL, z: (z + j + 0.5) * CELL };
      if (areas.some((area) => isInside(area, middle))) cells[j * columns + i] = 1;
    }
  }
  return { x, z, columns, rows, cells };
}

/**
 * True if there is a way, half a metre wide, from the shop door to every side with boards, to every place to stand at
 * (the till above all), to at least one side of everything else, and to all people. What hangs is not to be among
 * the pieces.
 */
export function isAllInReach(floor: FreeFloor, pieces: Iterable<Standing>, people: Iterable<Point>): boolean {
  const { columns, rows } = floor;
  const cellAt = (i: number, j: number) => (i < floor.x || i >= floor.x + columns || j < floor.z || j >= floor.z + rows ? -1 : (j - floor.z) * columns + i - floor.x);
  const cellOf = ({ x, z }: Point) => cellAt(Math.floor(x / CELL), Math.floor(z / CELL));

  // 1 free, 2 reached.
  const cells = floor.cells.slice();
  const standing = [...pieces].map((piece) => ({ piece, spec: furniture.get(piece.kind), area: footprint(furniture.get(piece.kind), piece) }));
  for (const { area } of standing) {
    for (const [i, j] of cellsOf(area)) {
      const cell = cellAt(i, j);
      if (cell >= 0) cells[cell] = 0;
    }
  }

  const open = [cellOf(DOOR_STEP)];
  while (open.length > 0) {
    const cell = open.pop() as number;
    if (cells[cell] !== 1) continue;
    cells[cell] = 2;
    const column = cell % columns;
    if (column > 0) open.push(cell - 1);
    if (column < columns - 1) open.push(cell + 1);
    if (cell >= columns) open.push(cell - columns);
    if (cell + columns < cells.length) open.push(cell + columns);
  }

  const isReached = (cell: number) => cell >= 0 && cells[cell] === 2;
  for (const { piece, spec, area } of standing) {
    const isSideReached = (side: Turn) => cellsOf(besides(area, toTurn(piece.rot + side))).some(([i, j]) => isReached(cellAt(i, j)));
    const withBoards = [...new Set((spec.levels ?? []).map(({ side }) => side))];
    if (!withBoards.every(isSideReached)) return false;
    if (withBoards.length === 0 && spec.access.length > 0 && !spec.access.some(isSideReached)) return false;
    if (Object.values(spec.points ?? {}).some((point) => !isReached(cellOf(toWorld(point, piece))))) return false;
  }
  for (const person of people) {
    const cell = cellOf(person);
    if (cell >= 0 && cells[cell] === 1) return false;
  }
  return true;
}

/** The row of cells along one side of a rectangle. */
function besides({ x, z }: Rect, side: Turn): Rect {
  if (side === 0) return { x, z: [z[1], z[1] + CELL] };
  if (side === 1) return { x: [x[1], x[1] + CELL], z };
  if (side === 2) return { x, z: [z[0] - CELL, z[0]] };
  return { x: [x[0] - CELL, x[0]], z };
}
