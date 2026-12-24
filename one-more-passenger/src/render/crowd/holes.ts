/**
 * Places that are taken: pockets of air, and real beans in front of the crowd. The people there step apart as a curtain does: first a
 * gap opens between them, a line along the way the hole is going, and then it becomes round. So they part before a moving bubble and
 * close behind it; nobody is covered, nobody is lost, and nobody has to stretch far, as they would if the hole grew out of a point.
 * Beyond `reach` nobody notices. Close to a wall the middle `o` of all this moves to the wall: then all lines lead away from it.
 * Where they stand closer together than elsewhere fewer people live (`stepAside` says how many, `Net.weigh` sees to it), so in the end
 * everybody has as much room beside a bubble as far away from it.
 * The shader has the same functions. Pure: no DOM, no Pixi.
 */
export const MAX_HOLES = 20;
/** Numbers per hole: x, y, radius, reach; ox, oy, r² − |o−h|², way to the wall; wall normal (inwards) x, y, kind, seed; way of the gap x, y, half its length, 1 = it leads away from the wall. */
export const HOLE = 16;
/** Reach in radii: as a rule, and at least. */
export const REACH = 2.6;
export const LEAST = 1.2;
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
  /** Which way the gap runs, and half its length as part of the reach. Default: from left to right, `GAP`. */
  ux?: number;
  uy?: number;
  gap?: number;
}

/**
 * Fill the numbers of one hole. `wall` = distance of its middle from the nearest wall, `nx, ny` = away from that wall, `room` = distance of
 * the next wall after that one: the reach goes no further, so that only one wall matters at a time. Near a wall the gap has to run along
 * it or straight away from it; it is turned to whichever is nearer.
 */
export function digHole(h: HoleSpec, wall: number, nx: number, ny: number, out: Float32Array, at: number, room = Infinity): void {
  const { x, y, r } = h;
  let reach = Math.max(r * LEAST, Math.min(r * REACH, room));
  const near = Math.max(0, Math.min(1, 1 - (wall - r) / (reach - r)));
  // Not quite to the edge of the disc, or there would be no way out of it.
  let back = near * Math.min(r * 0.985, wall < r ? Math.max(wall, 0) : r);
  // And the reach has to go round all of the hole. In a corner o has to stay further in; only if the hole cuts the wall it may not.
  back = Math.min(back, Math.max(reach - r * 1.1, back * Math.min(1, Math.max(0, 1 - wall / r) * 6)));
  reach = Math.max(reach, back + r * 1.1);
  out[at] = x;
  out[at + 1] = y;
  out[at + 2] = r;
  out[at + 3] = reach;
  out[at + 4] = x - nx * back;
  out[at + 5] = y - ny * back;
  out[at + 6] = r * r - back * back;
  out[at + 7] = Math.max(1e-3, wall - back);
  out[at + 8] = nx;
  out[at + 9] = ny;
  out[at + 10] = h.kind;
  out[at + 11] = h.seed;
  let [ux, uy] = [h.ux ?? 1, h.uy ?? 0];
  // 1 = straight away from the wall.
  const off = Math.abs(ux * nx + uy * ny) > Math.SQRT1_2 ? 1 : 0;
  if (wall < reach) [ux, uy] = off ? [nx, ny] : [-ny, nx];
  out[at + 12] = ux;
  out[at + 13] = uy;
  out[at + 14] = h.gap ?? GAP;
  out[at + 15] = off;
}

const edge = { rho: 0, far: 0 };
/** In direction (ux, uy) from o: where the hole ends, and where nobody notices it any more: at the reach, or at the wall. */
function along(h: Float32Array, a: number, ux: number, uy: number): typeof edge {
  const b = ux * (h[a]! - h[a + 4]!) + uy * (h[a + 1]! - h[a + 5]!);
  edge.rho = b + Math.sqrt(b * b + h[a + 6]!);
  const w = -(ux * h[a + 8]! + uy * h[a + 9]!);
  const far = w * h[a + 3]! > h[a + 7]! ? h[a + 7]! / w : h[a + 3]!;
  edge.far = Math.max(edge.rho * 1.0005, far);
  return edge;
}

/**
 * Where somebody goes who stood at p. Changes p. With `ask` it also tells how much more room there is where they go than where they come
 * from: 0.5 = they stand twice as close; without it, or outside of the reach, 1.
 */
export function stepAside(h: Float32Array, a: number, p: { x: number; y: number }, ask = false): number {
  const dx = p.x - h[a + 4]!;
  const dy = p.y - h[a + 5]!;
  const reach = h[a + 3]!;
  if (dx * dx + dy * dy >= reach * reach) return 1;
  // Seen along the gap.
  const c = h[a + 12]!;
  const s = h[a + 13]!;
  const gg = h[a + 14]! * h[a + 14]!;
  const g1 = 1 - gg;
  const sx = dx * c + dy * s;
  const sy = dy * c - dx * s;
  // Where the lines that lead round the gap pass through p.
  const x = sx / reach;
  const y = sy / reach;
  const b = x * x + y * y * g1 - gg;
  let u = Math.max(0, Math.min(1, (b + Math.sqrt(b * b + 4 * g1 * gg * y * y)) / (2 * g1)));
  let way = Math.sqrt(u);
  let ex = Math.max(-1, Math.min(1, x / Math.sqrt(gg + g1 * u + 1e-12)));
  let ey = Math.sqrt(1 - ex * ex) * (sy < 0 ? -1 : 1);
  const gap = h[a + 7]!;
  if (-reach * ((ex * c - ey * s) * h[a + 8]! + (ex * s + ey * c) * h[a + 9]!) > gap) {
    // Between the hole and the wall, where the lines end at the wall: that says at once how far out p is, and then which way.
    if (h[a + 15]! > 0.5) {
      const v = Math.min(1, Math.abs(sx) / gap);
      u = Math.max(0, (v * v - gg) / g1);
      way = Math.sqrt(u);
      ex = sx < 0 ? -gap : gap;
      ey = sy / Math.max(way, 1e-6);
    } else {
      way = Math.min(1, Math.abs(sy) / gap);
      u = way * way;
      ex = sx / Math.sqrt(gg + g1 * u);
      ey = sy < 0 ? -gap : gap;
    }
    const l = Math.sqrt(ex * ex + ey * ey);
    ex /= l;
    ey /= l;
  }
  const { rho, far } = along(h, a, ex * c - ey * s, ex * s + ey * c);
  const k = rho + way * (far - rho);
  p.x = h[a + 4]! + (ex * c - ey * s) * k;
  p.y = h[a + 5]! + (ex * s + ey * c) * k;
  if (!ask) return 1;
  // How the reach changes with the direction.
  const q = 1e-3;
  const turn = (along(h, a, (ex - ey * q) * c - (ey + ex * q) * s, (ex - ey * q) * s + (ey + ex * q) * c).far - along(h, a, (ex + ey * q) * c - (ey - ex * q) * s, (ex + ey * q) * s + (ey - ex * q) * c).far) / (2 * q);
  const r = Math.sqrt(gg + g1 * way * way) + 1e-9;
  const was = (turn * ex - far * ey) * r * far * ey - (turn * ey + far * ex) * way * ((far * ex * g1 * way) / r);
  return (k * (far - rho)) / Math.max(1e-9, Math.abs(was));
}

/** The way back: whoever is at p now stood there before. Returns the distance to the edge of the hole, below 0 inside (p is then in the gap). */
export function stepBack(h: Float32Array, a: number, p: { x: number; y: number }): number {
  const dx = p.x - h[a + 4]!;
  const dy = p.y - h[a + 5]!;
  const d = Math.sqrt(dx * dx + dy * dy) + 1e-6;
  const { rho, far } = along(h, a, dx / d, dy / d);
  if (d < far) {
    const c = h[a + 12]!;
    const s = h[a + 13]!;
    const gg = h[a + 14]! * h[a + 14]!;
    const way = Math.max(0, d - rho) / (far - rho);
    const ex = ((dx * c + dy * s) / d) * far * Math.sqrt(gg + (1 - gg) * way * way);
    const ey = ((dy * c - dx * s) / d) * far * way;
    p.x = h[a + 4]! + ex * c - ey * s;
    p.y = h[a + 5]! + ex * s + ey * c;
  }
  return d - rho;
}
