/** Turns as nine numbers, row by row, and places: what the skeleton of the cat is worked out with. Angles in degrees. */
export type V3 = readonly [number, number, number];
export type M3 = readonly [number, number, number, number, number, number, number, number, number];

const DEGREE = Math.PI / 180;
export const NONE: M3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const times = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const length = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: V3): V3 => times(a, 1 / Math.max(length(a), 1e-12));

export const apply = (m: M3, v: V3): V3 => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
/** The way back. */
export const unapply = (m: M3, v: V3): V3 => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
export const turned = (m: M3): M3 => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
export const mul = (a: M3, b: M3): M3 => [
  a[0] * b[0] + a[1] * b[3] + a[2] * b[6], a[0] * b[1] + a[1] * b[4] + a[2] * b[7], a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
  a[3] * b[0] + a[4] * b[3] + a[5] * b[6], a[3] * b[1] + a[4] * b[4] + a[5] * b[7], a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
  a[6] * b[0] + a[7] * b[3] + a[8] * b[6], a[6] * b[1] + a[7] * b[4] + a[8] * b[7], a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
];
export const columns = (x: V3, y: V3, z: V3): M3 => [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];

/** Nods, then leans over, then looks aside, all about fixed axes: as in art/people/rot.py. */
export function euler(nod: number, aside: number, lean: number): M3 {
  const [cx, sx] = [Math.cos(nod * DEGREE), Math.sin(nod * DEGREE)];
  const [cy, sy] = [Math.cos(aside * DEGREE), Math.sin(aside * DEGREE)];
  const [cz, sz] = [Math.cos(lean * DEGREE), Math.sin(lean * DEGREE)];
  return [cy * cz, -cy * sz * cx + sy * sx, cy * sz * sx + sy * cx, sz, cz * cx, -cz * sx, -sy * cz, sy * sz * cx + cy * sx, -sy * sz * sx + cy * cx];
}

/** The share t of the way from one turn to another, by the shortest way. */
export function between(a: M3, b: M3, t: number): M3 {
  // What is left to do after a, as an axis and an angle.
  const d = mul(turned(a), b);
  const angle = Math.acos(Math.min(1, Math.max(-1, (d[0] + d[4] + d[8] - 1) / 2)));
  if (angle < 1e-6) return a;
  const axis = unit([d[7] - d[5], d[2] - d[6], d[3] - d[1]]);
  return mul(a, about(axis, angle * t));
}

/** About an axis of length 1, in radians. */
export function about([x, y, z]: V3, angle: number): M3 {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const k = 1 - c;
  return [c + x * x * k, x * y * k - z * s, x * z * k + y * s, y * x * k + z * s, c + y * y * k, y * z * k - x * s, z * x * k - y * s, z * y * k + x * s, c + z * z * k];
}
