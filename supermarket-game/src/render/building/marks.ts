/** What the years have left on the walls. It belongs to the paint that was there when we came, and goes with it. */
import type { RoomId, SurfaceSpec } from '../../data/types';
import type { Span } from '../../shared/grid';
import type { Side } from './house';
import { PICTURE_RAIL } from './measures';

type WallName = 'left' | 'right' | 'back' | 'front';

export interface Mark {
  wall: WallName;
  /** From and to along the wall, and in height. */
  along: Span;
  up: Span;
  /** What it is: the place of a picture, or old paper. */
  is: 'ghost' | 'paper';
  /** What the picture hung on is still in the wall. */
  left?: 'nail' | 'hook';
}

/** The finish of the first day. */
const AS_FOUND = 'paint_oat';
/** Pictures hung from something this far below their upper edge. */
const DROP = 0.075;

const MARKS: Partial<Record<RoomId, readonly Mark[]>> = {
  shop: [
    // A cupboard as high as the picture rail stood here, and nobody ever painted behind it: the paper is from the year in
    // which the shop was opened. It was sold in a bad winter.
    { wall: 'left', along: [-2.97, -1.99], up: [1.076, PICTURE_RAIL + 0.004], is: 'paper' },
    { wall: 'left', along: [-1.5, -1.06], up: [1.4, 1.98], is: 'ghost', left: 'hook' },
    { wall: 'left', along: [-0.8, -0.52], up: [1.78, 2.14], is: 'ghost', left: 'nail' },
    { wall: 'right', along: [-5.18, -4.78], up: [1.56, 1.86], is: 'ghost', left: 'nail' },
  ],
};

export function marksOf(room: RoomId, wall: SurfaceSpec | null): readonly Mark[] {
  return wall?.id === AS_FOUND ? (MARKS[room] ?? []) : [];
}

const nameOf = ({ axis, sign }: Side): WallName => (axis === 0 ? (sign === 1 ? 'left' : 'right') : sign === 1 ? 'back' : 'front');

/** Those on this side that no opening has cut into. */
export function marksOn(side: Side, marks: readonly Mark[]): Mark[] {
  const name = nameOf(side);
  return marks.filter(({ wall, along, up }) => wall === name && !side.gaps.some(({ span, opening: { sill, top } }) =>
    span[0] - 0.12 < along[1] && span[1] + 0.12 > along[0] && sill < up[1] && top + 0.12 > up[0]));
}

/** Where something stood for so long that nothing should stand there now, on this side of a room. */
export const paperOn = (room: RoomId, side: Side): Span[] => marksOn(side, MARKS[room] ?? []).filter(({ is }) => is === 'paper').map(({ along }) => along);

export const nailOf = ({ up }: Pick<Mark, 'up'>): number => up[1] - DROP;

/** Where something can be hung up again, whatever the wall is painted with: hooks first, they carry more than nails. */
export function nailsOf(room: RoomId, sides: readonly Side[]): { side: Side; along: number; y: number }[] {
  const marks = (MARKS[room] ?? []).filter(({ left }) => left).toSorted((a, b) => Number(b.left === 'hook') - Number(a.left === 'hook'));
  return marks.flatMap((mark) => sides.filter((side) => marksOn(side, [mark]).length > 0).map((side) => ({ side, along: (mark.along[0] + mark.along[1]) / 2, y: nailOf(mark) })));
}
