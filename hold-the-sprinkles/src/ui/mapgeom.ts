// The map's projection (docs/SPEC.md, "The map"): the frosting unrolled into a
// ring on a placemat. Angle round the ring is u, turned so that the Pass is at
// six o'clock and u runs clockwise, as the donut is seen from above. Distance
// across the ring's width is proportional to v: the inner rim is the frosting's
// edge under the inner equator, the outer rim its edge under the outer equator,
// and the crest runs round the middle. So the frosting below each equator, and
// every tile, has real area on it. Pure arithmetic on a square of `size` pixels:
// no DOM, so the tests and the browser tests can use it too.

import { SPAWN } from '../content/pass.ts';
import { BLOCKS_U } from '../sim/crew.ts';
import { DU, DV, R_MAJOR, R_TUBE, V_MAX, ringAt, tileAt } from '../sim/geom.ts';

const TAU = Math.PI * 2;
const HALF_PI = Math.PI / 2;
/** Pixels a point may lie outside a rim and still be on it. */
const RIM_EPS = 1e-6;

/** Cells on a busbot block's side (8 tiles of 8 cells). */
const BLOCK_SIDE = 64;

export interface MapProj {
  /** Side of the square, pixels. */
  size: number;
  /** Centre, pixels. */
  c: number;
  /** Inner and outer rim of the ring, pixels. */
  rIn: number;
  rOut: number;
  /** The u drawn at six o'clock (the Pass's). */
  u0: number;
}

/** Inner and outer rim as shares of the square's side. */
export const MAP_RIM_IN = 0.15;
export const MAP_RIM_OUT = 0.485;

/** The projection for a square of `size` pixels, with the Pass at the bottom. */
export function mapProj(size: number): MapProj {
  return { size, c: size / 2, rIn: size * MAP_RIM_IN, rOut: size * MAP_RIM_OUT, u0: SPAWN.x / R_MAJOR };
}

/** Distance from the centre of the row at v, pixels. */
export function mapRadius(p: MapProj, v: number): number {
  return p.rIn + ((v + V_MAX) / (2 * V_MAX)) * (p.rOut - p.rIn);
}

/** Canvas angle of the column at u (radians, clockwise from three o'clock). */
export function mapAngle(p: MapProj, u: number): number {
  return HALF_PI + (u - p.u0);
}

/** Where (u, v) is drawn: out[0] = x, out[1] = y in pixels. */
export function toMap(p: MapProj, u: number, v: number, out: number[] | Float64Array): void {
  const a = mapAngle(p, u);
  const r = mapRadius(p, v);
  out[0] = p.c + r * Math.cos(a);
  out[1] = p.c + r * Math.sin(a);
}

/** The (u, v) drawn at pixel (x, y), into out; false off the ring. */
export function fromMap(p: MapProj, x: number, y: number, out: number[] | Float64Array): boolean {
  const dx = x - p.c;
  const dy = y - p.c;
  const r = Math.hypot(dx, dy);
  // a rim drawn exactly is on the frosting (rounding can put it a hair outside)
  if (r < p.rIn - RIM_EPS || r > p.rOut + RIM_EPS) return false;
  let u = Math.atan2(dy, dx) - HALF_PI + p.u0;
  u -= TAU * Math.floor(u / TAU);
  out[0] = u;
  const v = -V_MAX + ((r - p.rIn) / (p.rOut - p.rIn)) * 2 * V_MAX;
  out[1] = v < -V_MAX ? -V_MAX : v > V_MAX ? V_MAX : v;
  return true;
}

/** Pixels per metre along u and along v at row v (they differ a little: the map is not a true top view). */
export function mapScale(p: MapProj, v: number): { su: number; sv: number } {
  return { su: mapRadius(p, v) / ringAt(v), sv: (p.rOut - p.rIn) / (2 * V_MAX * R_TUBE) };
}

/** The canvas direction (radians) of a heading on the glaze at (u, v): yaw 0 is +u, yaw pi/2 is +v. */
export function mapHeading(p: MapProj, u: number, v: number, yaw: number): number {
  const a = mapAngle(p, u);
  const { su, sv } = mapScale(p, v);
  const cu = Math.cos(yaw) * su;
  const cv = Math.sin(yaw) * sv;
  // +u runs clockwise (the tangent), +v runs outward (the radius)
  return Math.atan2(cu * Math.cos(a) + cv * Math.sin(a), -cu * Math.sin(a) + cv * Math.cos(a));
}

/** A circle of `metres` round (u, v) on the glaze, as `n` points on the map (x, y pairs). */
export function mapCircle(p: MapProj, u: number, v: number, metres: number, n: number, out: number[]): number[] {
  out.length = 0;
  const ring = ringAt(v);
  const q = [0, 0];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    const vv = Math.max(-V_MAX, Math.min(V_MAX, v + (metres * Math.sin(a)) / R_TUBE));
    toMap(p, u + (metres * Math.cos(a)) / ring, vv, q);
    out.push(q[0], q[1]);
  }
  return out;
}

/** A busbot block's corners in (u, v): its first and last column's u, its first and last row's v. */
export function blockBounds(block: number): { u0: number; u1: number; v0: number; v1: number } {
  const bi = block % BLOCKS_U;
  const bj = Math.floor(block / BLOCKS_U);
  return {
    u0: bi * BLOCK_SIDE * DU,
    u1: (bi + 1) * BLOCK_SIDE * DU,
    v0: -V_MAX + bj * BLOCK_SIDE * DV,
    v1: -V_MAX + (bj + 1) * BLOCK_SIDE * DV,
  };
}

/** The tile under each pixel's centre, or -1 off the ring; row-major, size x size. */
export function pixelTiles(p: MapProj): Int32Array {
  const n = p.size;
  const out = new Int32Array(n * n).fill(-1);
  const uv = [0, 0];
  const top = V_MAX - 1e-9;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!fromMap(p, x + 0.5, y + 0.5, uv)) continue;
      out[y * n + x] = tileAt(uv[0], uv[1] > top ? top : uv[1]);
    }
  }
  return out;
}

/**
 * The zoom a key asks for on the map: 2 to zoom in, 0.5 to zoom out, 0 for
 * none. Read from the character typed, not the key's position, so + and − work
 * wherever the layout puts them (on Turkish Q and German keyboards they are
 * not where a US keyboard has them); the number pad's keys work on any layout.
 */
export function zoomKey(key: string, code: string): number {
  if (key === '+' || key === '=' || code === 'NumpadAdd') return 2;
  if (key === '-' || key === '_' || code === 'NumpadSubtract') return 0.5;
  return 0;
}
