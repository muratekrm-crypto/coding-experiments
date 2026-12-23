// The donut: a torus the player walks on, and the grid laid over its frosting.
//
//   P(u, v) = ((R + r sin v) cos u,  r cos v,  (R + r sin v) sin u)
//   N(u, v) = (sin v cos u,  cos v,  sin v sin u)
//   ds^2    = (R + r sin v)^2 du^2 + r^2 dv^2
//
// u runs around the ring, v around the tube (0 at the crest, positive toward the
// outside). The frosting covers |v| <= V_MAX. Headings are measured in the
// tangent plane: 0 is +u, pi/2 is +v.

import { DEG, TAU, clamp, datan2, dcos, dsin, wrapPi, wrapTau } from './dmath.ts';
import { hash32 } from './hash.ts';

export const R_MAJOR = 170;
export const R_TUBE = 57;
export const V_MAX = 110 * DEG;

export const GU = 4096;
export const GV = 1024;
export const CELLS = GU * GV;
export const GU_SHIFT = 12;
export const GU_MASK = GU - 1;

export const TILE_SHIFT = 3;
export const TU = GU >> TILE_SHIFT; // 512
export const TV = GV >> TILE_SHIFT; // 128
export const TILES = TU * TV; // 65,536
export const TU_SHIFT = 9;

export const DU = TAU / GU;
export const DV = (2 * V_MAX) / GV;
/** Cell height in metres (the same in every row). */
export const CELL_H = R_TUBE * DV;

export const TOTAL_SPRINKLES = 31_415_926;
export const EYE_HEIGHT = 1.7;

/** v at the centre of row j, and trig of it. */
export const ROW_V = new Float64Array(GV);
export const ROW_SIN = new Float64Array(GV);
export const ROW_COS = new Float64Array(GV);
/** Metres per radian of u in row j: R + r sin v. */
export const ROW_RING = new Float64Array(GV);
/** Cell width in metres in row j. */
export const ROW_W = new Float64Array(GV);
/** Cell area in square metres in row j. */
export const ROW_AREA = new Float64Array(GV);

let area = 0;
for (let j = 0; j < GV; j++) {
  const v = -V_MAX + (j + 0.5) * DV;
  ROW_V[j] = v;
  ROW_SIN[j] = dsin(v);
  ROW_COS[j] = dcos(v);
  ROW_RING[j] = R_MAJOR + R_TUBE * ROW_SIN[j];
  ROW_W[j] = ROW_RING[j] * DU;
  ROW_AREA[j] = ROW_W[j] * CELL_H;
  area += ROW_AREA[j] * GU;
}
/** Frosting area in square metres (about 233,766). */
export const FROSTING_AREA = area;
/** Sprinkles per square metre (about 134.4). */
export const DENSITY = TOTAL_SPRINKLES / FROSTING_AREA;

export function ringAt(v: number): number {
  return R_MAJOR + R_TUBE * dsin(v);
}

export function colOf(u: number): number {
  const i = Math.floor(wrapTau(u) / DU);
  return i >= GU ? GU - 1 : i;
}

export function rowOf(v: number): number {
  return clamp(Math.floor((v + V_MAX) / DV), 0, GV - 1);
}

export function cellAt(u: number, v: number): number {
  return (rowOf(v) << GU_SHIFT) | colOf(u);
}

export function tileOfCell(cell: number): number {
  return (((cell >>> GU_SHIFT) >> TILE_SHIFT) << TU_SHIFT) | ((cell & GU_MASK) >> TILE_SHIFT);
}

export function tileAt(u: number, v: number): number {
  return tileOfCell(cellAt(u, v));
}

/** u at the centre of a tile, v at the centre of a tile. */
export function tileCenterU(tile: number): number {
  return ((tile & (TU - 1)) * 8 + 4) * DU;
}
export function tileCenterV(tile: number): number {
  return -V_MAX + ((tile >>> TU_SHIFT) * 8 + 4) * DV;
}

/**
 * Surface distance in metres between two points, measured along the straight
 * line in (u, v). Exact enough for reach, range and placement checks.
 */
export function surfDist(u1: number, v1: number, u2: number, v2: number): number {
  const du = wrapPi(u2 - u1);
  const dx = ringAt(0.5 * (v1 + v2)) * du;
  const dy = R_TUBE * (v2 - v1);
  return Math.sqrt(dx * dx + dy * dy);
}

/** Squared version with a precomputed ring radius, for hot loops. */
export function surfDist2Ring(du: number, dv: number, ring: number): number {
  const dx = ring * du;
  const dy = R_TUBE * dv;
  return dx * dx + dy * dy;
}

/** Position on the surface, lifted h metres along the normal. Writes x, y, z into out[o..o+2]. */
export function surfacePoint(u: number, v: number, h: number, out: Float64Array | number[], o = 0): void {
  const su = dsin(u);
  const cu = dcos(u);
  const sv = dsin(v);
  const cv = dcos(v);
  const ring = R_MAJOR + (R_TUBE + h) * sv;
  out[o] = ring * cu;
  out[o + 1] = (R_TUBE + h) * cv;
  out[o + 2] = ring * su;
}

/**
 * Local frame at (u, v): tangent along +u, tangent along +v, normal.
 * Writes nine numbers: Tu, Tv, N.
 */
export function surfaceFrame(u: number, v: number, out: Float64Array | number[]): void {
  const su = dsin(u);
  const cu = dcos(u);
  const sv = dsin(v);
  const cv = dcos(v);
  out[0] = -su;
  out[1] = 0;
  out[2] = cu;
  out[3] = cv * cu;
  out[4] = -sv;
  out[5] = cv * su;
  out[6] = sv * cu;
  out[7] = cv;
  out[8] = sv * su;
}

/**
 * Both at once, for what stands at (u, v): surfacePoint into p[0..2] and surfaceFrame into f[0..8], to the bit, from one
 * set of sines and cosines instead of the same four worked out twice.
 */
export function surfaceStand(u: number, v: number, h: number, p: Float64Array | number[], f: Float64Array | number[]): void {
  const su = dsin(u);
  const cu = dcos(u);
  const sv = dsin(v);
  const cv = dcos(v);
  const ring = R_MAJOR + (R_TUBE + h) * sv;
  p[0] = ring * cu;
  p[1] = (R_TUBE + h) * cv;
  p[2] = ring * su;
  f[0] = -su;
  f[1] = 0;
  f[2] = cu;
  f[3] = cv * cu;
  f[4] = -sv;
  f[5] = cv * su;
  f[6] = sv * cu;
  f[7] = cv;
  f[8] = sv * su;
}

/** (u, v) of the surface point nearest to a point in space. Writes into out[0..1]. */
export function uvOfPoint(x: number, y: number, z: number, out: Float64Array | number[]): void {
  const rho = Math.sqrt(x * x + z * z);
  out[0] = wrapTau(datan2(z, x));
  out[1] = datan2(rho - R_MAJOR, y);
}

const _frame = new Float64Array(9);
const _eye = new Float64Array(3);
const _uv = new Float64Array(2);

/**
 * Cast the aim ray from an eye standing at (u, v) with eye height h, looking
 * along heading `yaw` and elevation `pitch` (negative is down), and find where
 * it meets the donut. Returns the distance along the ray, or -1 when the ray
 * leaves into the diner. The hit's (u, v) is written into out[0..1].
 */
export function castAim(u: number, v: number, h: number, yaw: number, pitch: number, maxDist: number, out: Float64Array | number[]): number {
  surfaceStand(u, v, h, _eye, _frame);
  const cp = dcos(pitch);
  const sp = dsin(pitch);
  const cy = dcos(yaw) * cp;
  const sy = dsin(yaw) * cp;
  const dx = cy * _frame[0] + sy * _frame[3] + sp * _frame[6];
  const dy = cy * _frame[1] + sy * _frame[4] + sp * _frame[7];
  const dz = cy * _frame[2] + sy * _frame[5] + sp * _frame[8];
  // First guess: flat ground under the eye. Then Newton on the torus equation.
  let t = sp < -0.02 ? h / -sp : maxDist * 0.5;
  if (t > maxDist) t = maxDist;
  let ok = false;
  for (let it = 0; it < 12; it++) {
    const x = _eye[0] + t * dx;
    const y = _eye[1] + t * dy;
    const z = _eye[2] + t * dz;
    const rho = Math.sqrt(x * x + z * z);
    const q = rho - R_MAJOR;
    const f = q * q + y * y - R_TUBE * R_TUBE;
    const k = rho > 1e-9 ? (2 * q) / rho : 0;
    const df = k * x * dx + 2 * y * dy + k * z * dz;
    if (df > -1e-9) break; // the ray is not heading into the surface here
    const step = f / df;
    t -= step;
    if (t < 0 || t > maxDist * 4) break;
    if (step < 1e-7 && step > -1e-7) {
      ok = true;
      break;
    }
  }
  if (!ok || t > maxDist) return -1;
  uvOfPoint(_eye[0] + t * dx, _eye[1] + t * dy, _eye[2] + t * dz, _uv);
  out[0] = _uv[0];
  out[1] = _uv[1];
  return t;
}

/**
 * The inverse of castAim for callers that know where they want to point (bots,
 * tests, the Steady Hands reticle): yaw and pitch from an eye at (u, v, h) to
 * the surface point (tu, tv). Writes yaw, pitch into out[0..1].
 */
export function aimAngles(u: number, v: number, h: number, tu: number, tv: number, out: Float64Array | number[]): void {
  surfaceStand(u, v, h, _eye, _frame);
  const p = _tmp3;
  surfacePoint(tu, tv, 0, p);
  const x = p[0] - _eye[0];
  const y = p[1] - _eye[1];
  const z = p[2] - _eye[2];
  const a = x * _frame[0] + y * _frame[1] + z * _frame[2];
  const b = x * _frame[3] + y * _frame[4] + z * _frame[5];
  const n = x * _frame[6] + y * _frame[7] + z * _frame[8];
  out[0] = datan2(b, a);
  out[1] = datan2(n, Math.sqrt(a * a + b * b));
}
const _tmp3 = new Float64Array(3);

// ---------------------------------------------------------------------------
// Sprinkle slots. Each cell has 16 slots on a jittered 4 x 4 lattice. Position,
// rotation and variant come from a hash of (cell, slot), so they need no
// storage. The same hash is evaluated in the frosting shader for the far field.

export const SLOT_SALT = 0x5bd1e995;

export function slotHash(cell: number, slot: number): number {
  return hash32(((cell << 4) | slot) ^ SLOT_SALT);
}

/** Jitter amplitude as a fraction of a sub-cell (plus or minus). */
export const SLOT_JITTER = 0.36;

/** Fractional position of a slot inside its cell along u, in [0, 1). */
export function slotFx(slot: number, h: number): number {
  return ((slot & 3) + 0.5 + ((h & 0xff) / 255 - 0.5) * 2 * SLOT_JITTER) * 0.25;
}
/** Fractional position of a slot inside its cell along v, in [0, 1). */
export function slotFy(slot: number, h: number): number {
  return ((slot >> 2) + 0.5 + (((h >>> 8) & 0xff) / 255 - 0.5) * 2 * SLOT_JITTER) * 0.25;
}
/** Rotation of the sprinkle about the surface normal, radians. */
export function slotRot(h: number): number {
  return ((h >>> 16) & 0xff) * (TAU / 256);
}
/** 0..255 roll that picks the variant (colour) of the sprinkle. */
export function slotRoll(h: number): number {
  return h >>> 24;
}
export function variantOfRoll(roll: number, variants: number): number {
  return (roll * variants) >> 8;
}

export function slotU(cell: number, slot: number, h: number): number {
  return ((cell & GU_MASK) + slotFx(slot, h)) * DU;
}
export function slotV(cell: number, slot: number, h: number): number {
  return -V_MAX + ((cell >>> GU_SHIFT) + slotFy(slot, h)) * DV;
}
