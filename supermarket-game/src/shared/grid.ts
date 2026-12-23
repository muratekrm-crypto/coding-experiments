/**
 * The floor plan: half-metre cells, quarter turns and rectangles.
 * Metres, y up, x to the right and z towards the viewer when one looks at the shop from the street.
 */

/** Edge of a furniture cell. Cell i covers i × 0.5 to (i + 1) × 0.5. */
export const CELL = 0.5;

/** Quarter turns, counter-clockwise seen from above. They also name directions: 0 +z, 1 +x, 2 −z, 3 −x. */
export type Turn = 0 | 1 | 2 | 3;

export interface Point {
  x: number;
  z: number;
}

/** From and to, in this order. */
export type Span = [number, number];

export interface Rect {
  x: Span;
  z: Span;
}

/** Where a thing stands and which way its front looks. */
export interface Placed extends Point {
  rot: Turn;
}

/** Any whole number of quarter turns as 0 to 3. */
export function toTurn(quarters: number): Turn {
  return (((quarters % 4) + 4) % 4) as Turn;
}

/** A direction or offset, turned around the origin. */
export function rotate({ x, z }: Point, rot: Turn): Point {
  if (rot === 1) return { x: z, z: 0 - x };
  if (rot === 2) return { x: 0 - x, z: 0 - z };
  if (rot === 3) return { x: 0 - z, z: x };
  return { x, z };
}

/** From the frame of a placed thing (front towards +z, origin in its middle) into the world. */
export function toWorld(local: Point, at: Placed): Point {
  const turned = rotate(local, at.rot);
  return { x: at.x + turned.x, z: at.z + turned.z };
}

/** The way back. */
export function toLocal(world: Point, at: Placed): Point {
  return rotate({ x: world.x - at.x, z: world.z - at.z }, toTurn(-at.rot));
}

/** The floor a thing of this width (x) and depth (z) covers where it stands. */
export function footprint(size: { w: number; d: number }, at: Placed): Rect {
  const sideways = at.rot % 2 === 1;
  const x = (sideways ? size.d : size.w) / 2;
  const z = (sideways ? size.w : size.d) / 2;
  return { x: [at.x - x, at.x + x], z: [at.z - z, at.z + z] };
}

/** The nearest position at which the edges of the thing lie on the grid. */
export function snap(size: { w: number; d: number }, at: Placed): Placed {
  const { x, z } = footprint(size, at);
  return {
    x: at.x + Math.round(x[0] / CELL) * CELL - x[0],
    z: at.z + Math.round(z[0] / CELL) * CELL - z[0],
    rot: at.rot,
  };
}

export function isOnGrid(rect: Rect): boolean {
  return [...rect.x, ...rect.z].every((edge) => Math.abs(edge / CELL - Math.round(edge / CELL)) < 1e-6);
}

/** Every cell the rectangle covers, also partly, as [i, j] with i along x and j along z. */
export function cellsOf(rect: Rect): [number, number][] {
  const cells: [number, number][] = [];
  const last = ([, to]: Span) => Math.ceil(to / CELL - 1e-6);
  const first = ([from]: Span) => Math.floor(from / CELL + 1e-6);
  for (let j = first(rect.z); j < last(rect.z); j++) {
    for (let i = first(rect.x); i < last(rect.x); i++) cells.push([i, j]);
  }
  return cells;
}

/** True if the two share floor; touching edges do not count. */
export function overlaps(a: Rect, b: Rect): boolean {
  const cut = (p: Span, q: Span) => Math.min(p[1], q[1]) - Math.max(p[0], q[0]) > 1e-6;
  return cut(a.x, b.x) && cut(a.z, b.z);
}

/** True if `inner` lies completely inside `outer`; shared edges are fine. */
export function contains(outer: Rect, inner: Rect): boolean {
  const holds = (o: Span, i: Span) => i[0] >= o[0] - 1e-6 && i[1] <= o[1] + 1e-6;
  return holds(outer.x, inner.x) && holds(outer.z, inner.z);
}

/** True for walls and shelves that are longer in x than in z. */
export function runsAlongX(rect: Rect): boolean {
  return rect.x[1] - rect.x[0] > rect.z[1] - rect.z[0];
}

export function isInside(rect: Rect, { x, z }: Point): boolean {
  return x >= rect.x[0] && x <= rect.x[1] && z >= rect.z[0] && z <= rect.z[1];
}
