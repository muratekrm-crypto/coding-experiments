/**
 * What the fingers do, as 22 angles in degrees. For each finger: to the side, and the bends of its three joints, 0 for
 * straight. For the thumb: bend, side and roll of its root and the bends of its two joints, 0 for the pose in which the
 * hand was modelled. Last, how hollow the hand is.
 */
export type Shape = Float64Array;

/** Where each of them begins in the list. */
export const AT = { index: 0, middle: 4, ring: 8, little: 12, thumb: 16, cup: 21 } as const;
export const SHAPE_SIZE = 22;

type Four = readonly [side: number, a: number, b: number, c: number];

export interface ShapeOf {
  index: Four;
  middle: Four;
  ring: Four;
  little: Four;
  thumb: readonly [bend: number, side: number, roll: number, b: number, c: number];
  cup?: number;
}

export function shapeOf({ index, middle, ring, little, thumb, cup = 0 }: ShapeOf): Shape {
  return Float64Array.of(...index, ...middle, ...ring, ...little, ...thumb, cup);
}

export function mixShapes(a: Shape, b: Shape, share: number, into: Shape): Shape {
  for (let i = 0; i < SHAPE_SIZE; i++) into[i] = (a[i] as number) + ((b[i] as number) - (a[i] as number)) * share;
  return into;
}

/** The same with other angles for some fingers. */
export function but(shape: Shape, change: Partial<ShapeOf>): Shape {
  const next = shape.slice();
  for (const [name, angles] of Object.entries(change)) {
    if (typeof angles === 'number') next[AT.cup] = angles;
    else next.set(angles, AT[name as keyof ShapeOf]);
  }
  return next;
}

/** What hands do again and again. The rest is worked out from these and from the thing: grip.ts. */
export const SHAPES = {
  /** Nothing to do. */
  loose: shapeOf({ index: [-5, 16, 22, 12], middle: [-1, 20, 26, 14], ring: [3, 24, 28, 15], little: [9, 27, 28, 15], thumb: [6, 4, 6, 8, 12], cup: 3 }),
  /** About to take something. */
  open: shapeOf({ index: [-7, 6, 12, 8], middle: [-1.5, 8, 13, 8], ring: [4, 10, 14, 8], little: [11, 12, 14, 8], thumb: [-6, -8, 0, 0, 0] }),
  flat: shapeOf({ index: [-3, 2, 4, 3], middle: [0, 2, 4, 3], ring: [2, 3, 5, 3], little: [6, 4, 5, 3], thumb: [2, 6, 4, 4, 6] }),
  fist: shapeOf({ index: [-2, 74, 92, 48], middle: [0, 78, 94, 50], ring: [2, 80, 94, 50], little: [5, 82, 90, 48], thumb: [24, 22, 34, 26, 36], cup: 8 }),
  point: shapeOf({ index: [-3, 6, 9, 6], middle: [0, 62, 86, 42], ring: [2, 70, 90, 44], little: [5, 74, 86, 44], thumb: [20, 14, 26, 24, 26], cup: 6 }),
  /** Thumb against forefinger and middle finger. */
pinch: shapeOf({ index: [6, 48, 40, 4], middle: [2, 42, 42, 12], ring: [4, 34, 38, 16], little: [10, 28, 34, 16], thumb: [30, -20, 46, 2, 2], cup: 6 }),
} as const;
