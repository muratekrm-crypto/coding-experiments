// Small math / DSP helpers shared by the audio system. Pure functions only (no WebAudio), so
// everything here runs in Node (Vitest) as well as in the browser.

export const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a, b, t) => a + (b - a) * t;

/** Hermite smoothstep: 0 at/below e0, 1 at/above e1. */
export function smoothstep(e0, e1, x) {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

/** `v` when it is a finite number, otherwise `fallback` (state fields may be missing or NaN). */
export const finite = (v, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

export const dbToGain = (db) => 10 ** (db / 20);
export const gainToDb = (g) => 20 * Math.log10(Math.max(Math.abs(g), 1e-12));

/** Deterministic PRNG (mulberry32) → () => float in [0, 1). */
export function mulberry32(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * In-place iterative radix-2 complex FFT (forward, no scaling). `re`/`im` must have the same
 * power-of-two length. Twiddles are computed per stage (accurate for long transforms).
 */
export function fft(re, im) {
  const n = re.length;
  if (n !== im.length || (n & (n - 1)) !== 0) throw new Error('fft: length must be a power of two');
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let t = re[i];
      re[i] = re[j];
      re[j] = t;
      t = im[i];
      im[i] = im[j];
      im[j] = t;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const step = (-2 * Math.PI) / len;
    for (let k = 0; k < half; k++) {
      const wr = Math.cos(step * k);
      const wi = Math.sin(step * k);
      for (let i = k; i < n; i += len) {
        const b = i + half;
        const xr = re[b] * wr - im[b] * wi;
        const xi = re[b] * wi + im[b] * wr;
        re[b] = re[i] - xr;
        im[b] = im[i] - xi;
        re[i] += xr;
        im[i] += xi;
      }
    }
  }
}

/**
 * Smooth 1-D value noise in [-1, 1] (cosine-interpolated lattice), deterministic per seed.
 * Used for slow parameter drift computed on the main thread (e.g. twin-engine N1 mismatch).
 */
export function valueNoise1D(t, seed = 0) {
  const i = Math.floor(t);
  const f = t - i;
  const h = (n) => {
    let x = (n * 374761393 + seed * 668265263) | 0;
    x = Math.imul(x ^ (x >>> 13), 1274126177);
    return (((x ^ (x >>> 16)) >>> 0) / 4294967296) * 2 - 1;
  };
  const u = (1 - Math.cos(f * Math.PI)) / 2;
  return h(i) * (1 - u) + h(i + 1) * u;
}
