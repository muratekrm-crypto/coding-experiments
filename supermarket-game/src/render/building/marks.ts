/** What the years have left on the walls. It belongs to the paint that was there when we came, and goes with it. */
import type { RoomId, SurfaceSpec } from '../../data/types';
import type { Span } from '../../shared/grid';
import type { Side } from './house';
import type { Paint } from './mesh';

export interface Mark {
  wall: 'left' | 'right' | 'back' | 'front';
  /** From and to along the wall, and in height. */
  along: Span;
  up: Span;
  /** A place where the paint is another one … */
  paint?: (wall: Paint) => Paint;
  /** … or where the old paper is still there. */
  isPaper?: boolean;
  /** What the picture hung on is still in the wall. */
  left?: 'nail' | 'hook';
}

/** The finish of the first day. */
const AS_FOUND = 'paint_oat';

/** Where a picture hung, the paint is as light as it once was everywhere. */
const pale = (): Paint => ({ material: 'wall_paint', ink: 'milk', second: 'butter', mix: 0.12 });

const MARKS: Partial<Record<RoomId, readonly Mark[]>> = {
  shop: [
    // Three high shelves stood here, side by side. Behind them nobody ever painted: the paper is from the year in which
    // the shop was opened. One was sold in a bad winter.
    { wall: 'left', along: [-2.97, -1.99], up: [1.076, 2.13], isPaper: true },
    { wall: 'left', along: [-1.5, -1.06], up: [1.4, 1.98], paint: pale, left: 'hook' },
    { wall: 'left', along: [-0.8, -0.52], up: [1.78, 2.14], paint: pale, left: 'nail' },
    { wall: 'right', along: [-5.18, -4.78], up: [1.56, 1.86], paint: pale, left: 'nail' },
  ],
};

export function marksOf(room: RoomId, wall: SurfaceSpec | null): readonly Mark[] {
  return wall?.id === AS_FOUND ? (MARKS[room] ?? []) : [];
}

/** Those on this side that no opening has cut into. */
export function marksOn({ axis, sign, gaps }: Side, marks: readonly Mark[]): Mark[] {
  const name = axis === 0 ? (sign === 1 ? 'left' : 'right') : sign === 1 ? 'back' : 'front';
  return marks.filter(({ wall, along, up }) => wall === name && !gaps.some(({ span, opening: { sill, top } }) =>
    span[0] - 0.12 < along[1] && span[1] + 0.12 > along[0] && sill < up[1] && top + 0.12 > up[0]));
}
