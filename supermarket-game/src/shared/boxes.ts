/** Rectangles on the floor that may be turned by any angle, such as cartons somebody has put down. */
import * as exact from './exact';
import type { Point, Rect } from './grid';

export interface Box extends Point {
  /** Size along its own x and z. */
  w: number;
  d: number;
  /** Radians, as in heading.ts. */
  heading: number;
}

/** Edges that touch do not overlap; metres. */
const EPSILON = 1e-6;

export function boxOf({ x, z }: Rect): Box {
  return { x: (x[0] + x[1]) / 2, z: (z[0] + z[1]) / 2, w: x[1] - x[0], d: z[1] - z[0], heading: 0 };
}

export function cornersOf(box: Box): Point[] {
  const [sin, cos] = [exact.sin(box.heading), exact.cos(box.heading)];
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i = 0, j = 0]) => {
    const [x, z] = [(i * box.w) / 2, (j * box.d) / 2];
    return { x: box.x + x * cos + z * sin, z: box.z - x * sin + z * cos };
  });
}

/** A point of the world in the frame of the box. */
function inFrameOf(box: Box, { x, z }: Point): Point {
  const [sin, cos] = [exact.sin(box.heading), exact.cos(box.heading)];
  const [dx, dz] = [x - box.x, z - box.z];
  return { x: dx * cos - dz * sin, z: dx * sin + dz * cos };
}

export function boxHolds(box: Box, point: Point): boolean {
  const { x, z } = inFrameOf(box, point);
  return Math.abs(x) <= box.w / 2 + EPSILON && Math.abs(z) <= box.d / 2 + EPSILON;
}

/** Two rectangles are apart if a side of one of them has all corners of the other on its far side. */
export function boxesOverlap(a: Box, b: Box): boolean {
  // Most are far from each other.
  const reach = (a.w + a.d + b.w + b.d) / 2;
  if (Math.abs(a.x - b.x) > reach || Math.abs(a.z - b.z) > reach) return false;
  return !isApart(a, b) && !isApart(b, a);
}

function isApart(box: Box, other: Box): boolean {
  const corners = cornersOf(other).map((corner) => inFrameOf(box, corner));
  const beyond = (axis: 'x' | 'z', half: number) =>
    corners.every((corner) => corner[axis] >= half - EPSILON) || corners.every((corner) => corner[axis] <= EPSILON - half);
  return beyond('x', box.w / 2) || beyond('z', box.d / 2);
}

export function boxTouchesCircle(box: Box, middle: Point, radius: number): boolean {
  const { x, z } = inFrameOf(box, middle);
  return exact.length(Math.max(0, Math.abs(x) - box.w / 2), Math.max(0, Math.abs(z) - box.d / 2)) < radius - EPSILON;
}
