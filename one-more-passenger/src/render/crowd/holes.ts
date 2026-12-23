/**
 * Places that are taken: pockets of air, and real beans in front of the crowd. The people there step apart as a curtain does: first a
 * gap opens between them, a line from left to right, and then it becomes round. Nobody is covered, nobody is lost, and nobody has to
 * stretch far, as they would if the hole grew out of a point. Beyond `reach` nobody notices.
 * Close to a wall the middle `o` of all this moves to the wall: then all lines lead away from it.
 * The shader has the same functions. Pure: no DOM, no Pixi.
 */
export const MAX_HOLES = 20;
/** Numbers per hole: x, y, radius, reach; ox, oy, r² − |o−h|², way to the wall; wall normal (inwards) x, y, kind, seed. */
export const HOLE = 12;
/** Reach in radii. */
export const REACH = 2.6;
/** Half the length of the gap, as part of the reach. */
export const GAP = 0.5;

export const BUBBLE = 1;
export const BEAN = 2;

export interface HoleSpec {
  x: number;
  y: number;
  r: number;
  kind: number;
  seed: number;
}

/** Fill the numbers of one hole. `wall` = distance of its middle from the nearest wall, `nx, ny` = away from that wall. */
export function digHole(h: HoleSpec, wall: number, nx: number, ny: number, out: Float32Array, at: number): void {
  const { x, y, r } = h;
  const reach = r * REACH;
  const near = Math.max(0, Math.min(1, 1 - (wall - r) / (reach - r)));
  // Not quite to the edge of the disc, or there would be no way out of it.
  const back = near * Math.min(r * 0.985, Math.max(wall, 0) + (wall < r ? 0 : 1e9));
  const ox = x - nx * back;
  const oy = y - ny * back;
  out[at] = x;
  out[at + 1] = y;
  out[at + 2] = r;
  out[at + 3] = reach;
  out[at + 4] = ox;
  out[at + 5] = oy;
  out[at + 6] = r * r - back * back;
  out[at + 7] = Math.max(1e-3, wall - back);
  out[at + 8] = nx;
  out[at + 9] = ny;
  out[at + 10] = h.kind;
  out[at + 11] = h.seed;
}

const edge = { rho: 0, far: 0 };
/** In direction (ux, uy) from o: where the hole ends, and where nobody notices it any more. */
function along(h: Float32Array, a: number, ux: number, uy: number): typeof edge {
  const b = ux * (h[a]! - h[a + 4]!) + uy * (h[a + 1]! - h[a + 5]!);
  edge.rho = b + Math.sqrt(b * b + h[a + 6]!);
  const w = -(ux * h[a + 8]! + uy * h[a + 9]!);
  edge.far = Math.max(edge.rho * 1.05, w > 0 ? Math.min(h[a + 3]!, h[a + 7]! / w) : h[a + 3]!);
  return edge;
}

/** Where somebody goes who stood at p. Changes p. */
export function stepAside(h: Float32Array, a: number, p: { x: number; y: number }): void {
  const dx = p.x - h[a + 4]!;
  const dy = p.y - h[a + 5]!;
  const d = Math.hypot(dx, dy) + 1e-6;
  let ex = dx / d;
  let ey = dy / d;
  let e = along(h, a, ex, ey);
  if (d >= e.far) return;
  // Where the lines that lead round the gap pass through p. The reach is not the same in every direction: look twice.
  let way = 0;
  for (let i = 0; i < 2; i++) {
    const x = dx / e.far;
    const y = dy / e.far;
    const b = x * x + y * y * (1 - GAP * GAP) - GAP * GAP;
    const u = Math.min(1, (b + Math.sqrt(b * b + 4 * (1 - GAP * GAP) * GAP * GAP * y * y)) / (2 * (1 - GAP * GAP)));
    way = Math.sqrt(Math.max(0, u));
    ex = Math.max(-1, Math.min(1, x / Math.sqrt(GAP * GAP + (1 - GAP * GAP) * u)));
    ey = Math.sqrt(1 - ex * ex) * (dy < 0 ? -1 : 1);
    e = along(h, a, ex, ey);
  }
  const k = e.rho + way * (e.far - e.rho);
  p.x = h[a + 4]! + ex * k;
  p.y = h[a + 5]! + ey * k;
}

/** The way back: whoever is at p now stood there before. Returns the distance to the edge of the hole, below 0 inside (p is then in the gap). */
export function stepBack(h: Float32Array, a: number, p: { x: number; y: number }): number {
  const dx = p.x - h[a + 4]!;
  const dy = p.y - h[a + 5]!;
  const d = Math.hypot(dx, dy) + 1e-6;
  const ex = dx / d;
  const ey = dy / d;
  const e = along(h, a, ex, ey);
  if (d < e.far) {
    const way = Math.max(0, d - e.rho) / (e.far - e.rho);
    p.x = h[a + 4]! + e.far * ex * Math.sqrt(GAP * GAP + (1 - GAP * GAP) * way * way);
    p.y = h[a + 5]! + e.far * ey * way;
  }
  return d - e.rho;
}
