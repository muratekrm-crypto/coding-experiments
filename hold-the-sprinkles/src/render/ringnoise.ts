// Noise round the ring (job M7-19): the glaze's swell, its drip line, the dough's grain and pores. All of it runs
// on the cell number round the donut, and the ring closes at the Pass: cell GU is cell 0 again (D12 put that line
// under the player's first steps on purpose). Noise whose lattice does not come round there jumps, and the
// reflections in the glaze broke along a straight line through the middle of the Pass.
//
// So every such noise takes a whole number of lattice steps round the ring, and its lattice wraps after them: the
// value and the slope at cell GU are those at cell 0. The steps are the whole number nearest to what the look asks
// (`scale`, lattice steps a cell), which moves no scale by more than 0.3%. New noise on the glaze or the dough goes in this
// table; plain vnoise(cx ...) in donut.ts fails tests/rules/ringnoise.test.ts. (The zones' warp has a periodic
// noise of its own, zoneblend.ts, two values from one hash.)
//
// ringNoise() and ringNoiseD() here are the GLSL's mirror, for that test. No three.js here.

import { GU } from '../sim/geom.ts';

/** Each noise's scale round the ring as the look asks for it, lattice steps a cell. */
export const RING_NOISE = {
  /** The slow swell of the glaze, in which reflections move, and the dimples of covered glaze on it. */
  swell: 0.31,
  dimple: 1.7,
  /** The drip line under the last row of sprinkles: its waves, its ripples, its long tongues. */
  drip: 0.085,
  ripple: 0.29,
  tongue: 0.047,
  /** The bare dough: its grain, coarse and fine, and its open pores. */
  grain: 1.9,
  crumb: 6.3,
  pore: 14,
} as const;
export type RingNoise = keyof typeof RING_NOISE;

/** Lattice steps round the whole ring: a whole number, so that the noise closes. */
export function ringSteps(id: RingNoise): number {
  return Math.round(RING_NOISE[id] * GU);
}

const upper = (id: string): string => `RN_${id.toUpperCase()}`;

/**
 * GLSL (ES 3.00), after TORUS and HASH: `ringNoise(cx, RN_DRIP, y)` is vnoise and `ringNoiseD(cx, RN_SWELL, y, at)`
 * the same with quintic easing and its exact gradient (value, d/dx, d/dy), both at cx cells round the ring and y
 * lattice steps across it (at: whole lattice steps to a patch of its own). Slopes taken from the gradient are
 * continuous, so a glossy surface bent by them shows no lattice.
 */
export const RING_NOISE_GLSL = /* glsl */ `
${(Object.keys(RING_NOISE) as RingNoise[]).map((id) => `const int ${upper(id)} = ${ringSteps(id)};`).join('\n')}
// a lattice column's number round the ring, n of them (x from a step before the seam to a step past it)
float ringCol(float x, float n) { return x < 0.0 ? x + n : x >= n ? x - n : x; }
float ringNoise(float cx, int steps, float y) {
  float n = float(steps);
  vec2 p = vec2(cx * (n / GU), y);
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float x0 = ringCol(i.x, n);
  float x1 = ringCol(i.x + 1.0, n);
  float a = hash1(vec2(x0, i.y));
  float b = hash1(vec2(x1, i.y));
  float c = hash1(vec2(x0, i.y + 1.0));
  float d = hash1(vec2(x1, i.y + 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
vec3 ringNoiseD(float cx, int steps, float y, vec2 at) {
  float n = float(steps);
  vec2 p = vec2(cx * (n / GU), y);
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 dw = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  float x0 = ringCol(i.x, n);
  float x1 = ringCol(i.x + 1.0, n);
  float a = hash1(vec2(x0, i.y) + at);
  float b = hash1(vec2(x1, i.y) + at);
  float c = hash1(vec2(x0, i.y + 1.0) + at);
  float d = hash1(vec2(x1, i.y + 1.0) + at);
  float k1 = b - a;
  float k2 = c - a;
  float k4 = a - b - c + d;
  return vec3(a + k1 * w.x + k2 * w.y + k4 * w.x * w.y, dw * vec2(k1 + k4 * w.y, k2 + k4 * w.x));
}
`;

// --- the same in TypeScript ------------------------------------------------------------------------------------

function hash32(x: number): number {
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
}

function hash1(x: number, y: number): number {
  return (hash32(Math.imul(x, 0x9e3779b1) ^ ((y + 0x7f4a7c15) | 0)) >>> 8) / 16777216;
}

const ringCol = (x: number, n: number): number => (x < 0 ? x + n : x >= n ? x - n : x);

/** ringNoiseD in TypeScript, cx in cells: [value, d/dx, d/dy], per lattice step. */
export function ringNoiseD(cx: number, steps: number, y: number, at: readonly [number, number] = [0, 0]): [number, number, number] {
  const px = (cx * steps) / GU;
  const [ix, iy] = [Math.floor(px), Math.floor(y)];
  const [fx, fy] = [px - ix, y - iy];
  const ease = (f: number): number => f * f * f * (f * (f * 6 - 15) + 10);
  const slope = (f: number): number => 30 * f * f * (f * (f - 2) + 1);
  const x0 = ringCol(ix, steps) + at[0];
  const x1 = ringCol(ix + 1, steps) + at[0];
  const a = hash1(x0, iy + at[1]);
  const b = hash1(x1, iy + at[1]);
  const c = hash1(x0, iy + 1 + at[1]);
  const d = hash1(x1, iy + 1 + at[1]);
  const k1 = b - a;
  const k2 = c - a;
  const k4 = a - b - c + d;
  const [wx, wy] = [ease(fx), ease(fy)];
  return [a + k1 * wx + k2 * wy + k4 * wx * wy, slope(fx) * (k1 + k4 * wy), slope(fy) * (k2 + k4 * wx)];
}

/** ringNoise in TypeScript, cx in cells. */
export function ringNoise(cx: number, steps: number, y: number): number {
  const px = (cx * steps) / GU;
  const [ix, iy] = [Math.floor(px), Math.floor(y)];
  const ease = (f: number): number => f * f * (3 - 2 * f);
  const [wx, wy] = [ease(px - ix), ease(y - iy)];
  const x0 = ringCol(ix, steps);
  const x1 = ringCol(ix + 1, steps);
  const lo = hash1(x0, iy) * (1 - wx) + hash1(x1, iy) * wx;
  const hi = hash1(x0, iy + 1) * (1 - wx) + hash1(x1, iy + 1) * wx;
  return lo * (1 - wy) + hi * wy;
}
