// Shared math, seeded randomness and noise.
export const TAU = Math.PI * 2, DEG = Math.PI / 180;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const sat = v => clamp(v, 0, 1);

/** Deterministic PRNG (mulberry32). */
export function mulberry32(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export class Rng {
  constructor(seed) { this.next = mulberry32(seed); }
  f() { return this.next(); }
  range(a, b) { return a + this.next() * (b - a); }
  int(a, b) { return a + Math.floor(this.next() * (b - a + 1)); }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  chance(p) { return this.next() < p; }
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  /** weighted pick: [[item, weight], ...] */
  weighted(list) { let t = 0; for (const [, w] of list) t += w; let r = this.next() * t; for (const [v, w] of list) { if ((r -= w) <= 0) return v; } return list[list.length - 1][0]; }
}

// 2D value noise with smooth interpolation + fractal sum
const PERM = new Uint8Array(512);
{ const r = mulberry32(1337), p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) PERM[i] = p[i & 255]; }
const hash2 = (x, y) => PERM[PERM[x & 255] + (y & 255)] / 255;
export function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, oct = 5, lac = 2.03, gain = 0.5) {
  let a = 0, f = 1, w = 0.5, t = 0;
  for (let i = 0; i < oct; i++) { a += w * vnoise(x * f + i * 17.3, y * f - i * 9.1); t += w; f *= lac; w *= gain; }
  return a / t;
}
/** ridged multifractal, 0..1, for mountain ridges */
export function ridged(x, y, oct = 5) {
  let a = 0, f = 1, w = 0.5, t = 0, prev = 1;
  for (let i = 0; i < oct; i++) { let n = 1 - Math.abs(vnoise(x * f + i * 31.7, y * f + i * 7.7) * 2 - 1); n *= n; a += n * w * prev; prev = n; t += w; f *= 2.05; w *= 0.5; }
  return a / t;
}
/** integer hash → 0..1 */
/** integer hash → [0, 1) (lowbias32) */
export function hash1(n) { n |= 0; n = Math.imul(n ^ (n >>> 16), 0x7feb352d); n = Math.imul(n ^ (n >>> 15), 0x846ca68b); n ^= n >>> 16; return (n >>> 0) / 4294967296; }

export function el(id) { return document.getElementById(id); }
