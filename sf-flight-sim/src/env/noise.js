// Small deterministic noise toolkit for procedural textures (no image files).

/** Mulberry32 PRNG -> function returning floats in [0, 1). */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Tileable 2-D value-noise lattice of `period` cells, smooth (quintic) interpolation.
 * Returns f(x, y) with x, y in lattice units (wraps every `period`).
 */
export function tileableValueNoise(period, seed = 1) {
  const r = rng(seed);
  const grid = new Float32Array(period * period);
  for (let i = 0; i < grid.length; i++) grid[i] = r();
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = fade(x - xi);
    const fy = fade(y - yi);
    const x0 = ((xi % period) + period) % period;
    const y0 = ((yi % period) + period) % period;
    const x1 = (x0 + 1) % period;
    const y1 = (y0 + 1) % period;
    const a = grid[y0 * period + x0];
    const b = grid[y0 * period + x1];
    const c = grid[y1 * period + x0];
    const d = grid[y1 * period + x1];
    return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
  };
}

/**
 * Tileable fBm over a `size` x `size` texture: returns Float32Array in ~[0, 1].
 * baseCells: lattice cells across the tile for the first octave (doubles per octave).
 */
export function tileableFbm(size, { baseCells = 4, octaves = 5, gain = 0.5, seed = 1, warp = 0 } = {}) {
  const out = new Float32Array(size * size);
  const layers = [];
  for (let o = 0; o < octaves; o++) layers.push(tileableValueNoise(baseCells << o, seed * 131 + o * 17));
  const warpN = warp > 0 ? tileableValueNoise(baseCells, seed * 7 + 3) : null;
  const warpN2 = warp > 0 ? tileableValueNoise(baseCells, seed * 11 + 5) : null;
  let norm = 0;
  for (let o = 0, a = 1; o < octaves; o++, a *= gain) norm += a;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let u = x / size;
      let v = y / size;
      if (warpN) {
        u += (warpN(u * baseCells, v * baseCells) - 0.5) * warp;
        v += (warpN2(u * baseCells, v * baseCells) - 0.5) * warp;
      }
      let s = 0;
      for (let o = 0, a = 1; o < octaves; o++, a *= gain) {
        const cells = baseCells << o;
        s += layers[o](u * cells, v * cells) * a;
      }
      out[y * size + x] = s / norm;
    }
  }
  return out;
}

/** Remap an array to [0, 1] using its min/max (in place). */
export function normalize01(arr) {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] < lo) lo = arr[i];
    if (arr[i] > hi) hi = arr[i];
  }
  const k = hi > lo ? 1 / (hi - lo) : 0;
  for (let i = 0; i < arr.length; i++) arr[i] = (arr[i] - lo) * k;
  return arr;
}
