// Procedural, tiling noise for the env shaders (fog billows, cloud puffs, water). Generated once in
// JS (deterministic, no assets) so the CPU can sample EXACTLY what the GPU sees (marineDensityAt).
// Pure JS: the three.js texture wrappers live in index.js / water.js.

/** Small deterministic PRNG (mulberry32). */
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

/** Integer hash -> [0, 1). */
export function hash2(i, j, seed = 0) {
  let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/**
 * Tiling fBm (value noise, `octaves` octaves starting at `base` cells per tile), normalised to 0..1.
 * Lattice values are hashed once per octave, then interpolated (fast: ~10 ms for 256²x5).
 * @returns {Float32Array} size*size values, row-major
 */
export function fbmTile(size, { base = 4, octaves = 5, gain = 0.5, seed = 1 } = {}) {
  const out = new Float32Array(size * size);
  const wx = new Float32Array(size);
  const ix = new Int32Array(size);
  let amp = 1;
  let f = base;
  for (let o = 0; o < octaves; o++, amp *= gain, f *= 2) {
    const lat = new Float32Array(f * f);
    for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) lat[j * f + i] = hash2(i, j, seed + o * 17);
    for (let i = 0; i < size; i++) {
      const x = (i / size) * f;
      ix[i] = Math.floor(x);
      wx[i] = fade(x - ix[i]);
    }
    for (let j = 0; j < size; j++) {
      const y = (j / size) * f;
      const y0 = Math.floor(y);
      const ty = fade(y - y0);
      const r0 = (y0 % f) * f;
      const r1 = ((y0 + 1) % f) * f;
      const row = j * size;
      for (let i = 0; i < size; i++) {
        const x0 = ix[i];
        const x1 = (x0 + 1) % f;
        const tx = wx[i];
        const a = lat[r0 + x0];
        const b = lat[r0 + x1];
        const c = lat[r1 + x0];
        const d = lat[r1 + x1];
        out[row + i] += amp * ((a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty);
      }
    }
  }
  // stretch the (roughly gaussian) distribution to fill 0..1
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of out) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  for (let k = 0; k < out.length; k++) out[k] = (out[k] - lo) / (hi - lo || 1);
  return out;
}

/**
 * The shared env noise tile: RGBA8, `size`², tiling.
 *   R: fog billows (5 octaves, coarse)   G: cloud puff detail (6 octaves, fine)
 *   B: water foam / streaks (4 octaves)  A: second billow field (decorrelated)
 * @returns {{size:number, data:Uint8Array}}
 */
export function createEnvNoise(size = 256) {
  const r = fbmTile(size, { base: 4, octaves: 5, gain: 0.5, seed: 11 });
  const g = fbmTile(size, { base: 8, octaves: 5, gain: 0.55, seed: 23 });
  const b = fbmTile(size, { base: 16, octaves: 4, gain: 0.5, seed: 37 });
  const a = fbmTile(size, { base: 4, octaves: 4, gain: 0.5, seed: 51 });
  const data = new Uint8Array(size * size * 4);
  for (let k = 0; k < size * size; k++) {
    data[4 * k] = Math.round(r[k] * 255);
    data[4 * k + 1] = Math.round(g[k] * 255);
    data[4 * k + 2] = Math.round(b[k] * 255);
    data[4 * k + 3] = Math.round(a[k] * 255);
  }
  return { size, data };
}

/**
 * Fog billow tile: RGBA8, `size`², tiling. R = billow height (fBm 0..1 — the SAME field as the env
 * noise R channel, so CPU queries match), G/B = its gradient d/du, d/dv (per tile, encoded
 * 0.5 + g / (2 * gradScale)), A = fine detail fBm. The gradient lets the shader light the fog top's
 * relief without extra texture fetches.
 * @returns {{size:number, data:Uint8Array, gradScale:number}}
 */
export function createBillowTile(size = 256, base = null) {
  const h = base ?? fbmTile(size, { base: 4, octaves: 5, gain: 0.5, seed: 11 });
  const fine = fbmTile(size, { base: 16, octaves: 3, gain: 0.5, seed: 61 });
  const gx = new Float32Array(size * size);
  const gy = new Float32Array(size * size);
  let gmax = 0;
  const w = (i) => ((i % size) + size) % size;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      // central differences, in "height units per tile"
      const dx = (h[j * size + w(i + 1)] - h[j * size + w(i - 1)]) * (size / 2);
      const dy = (h[w(j + 1) * size + i] - h[w(j - 1) * size + i]) * (size / 2);
      gx[j * size + i] = dx;
      gy[j * size + i] = dy;
      gmax = Math.max(gmax, Math.abs(dx), Math.abs(dy));
    }
  }
  const gradScale = gmax || 1;
  const data = new Uint8Array(size * size * 4);
  for (let k = 0; k < size * size; k++) {
    data[4 * k] = Math.round(h[k] * 255);
    data[4 * k + 1] = Math.round((0.5 + gx[k] / (2 * gradScale)) * 255);
    data[4 * k + 2] = Math.round((0.5 + gy[k] / (2 * gradScale)) * 255);
    data[4 * k + 3] = Math.round(fine[k] * 255);
  }
  return { size, data, gradScale };
}

/**
 * Bilinear, wrapping sample of one channel of an RGBA8 tile at texture coords (u, v) — matches the
 * GPU's LinearFilter + RepeatWrapping (texel centres at +0.5). Returns 0..1.
 */
export function sampleTile(tile, u, v, channel = 0) {
  const { size, data } = tile;
  const fx = u * size - 0.5;
  const fy = v * size - 0.5;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const w = (i) => ((i % size) + size) % size;
  const at = (i, j) => data[4 * (w(j) * size + w(i)) + channel];
  const a = at(x0, y0);
  const b = at(x0 + 1, y0);
  const c = at(x0, y0 + 1);
  const d = at(x0 + 1, y0 + 1);
  return ((a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty) / 255;
}

/**
 * Tiling water normal/height map from a sum of periodic waves (integer wave vectors so it tiles),
 * with a wind-sea spectrum (amplitude ~ k^-1.6, directional spread around +X). RGBA8:
 * RG = normal xz * 0.5 + 0.5 (slope scaled by `slope`), B = height 0..1, A = crest/foam hint.
 * @returns {{size:number, data:Uint8Array}}
 */
export function createWaterNormals(size = 256, { waves = 72, seed = 7, slope = 2.2 } = {}) {
  const rand = rng(seed);
  const list = [];
  for (let n = 0; n < waves; n++) {
    // wavelengths from 1/2 to 1/48 of the tile; directions spread around +X (wind) with a
    // cross-sea component, random amplitudes so no single train dominates
    const k = 2 + Math.floor(Math.pow(rand(), 1.4) * 46);
    const spread = rand() < 0.2 ? Math.PI * 1.6 : Math.PI * 0.75;
    const ang = (rand() - 0.5) * spread;
    const kx = Math.round(Math.cos(ang) * k);
    const ky = Math.round(Math.sin(ang) * k);
    if (kx === 0 && ky === 0) continue;
    const kk = Math.hypot(kx, ky);
    list.push({ kx, ky, amp: Math.pow(kk, -1.5) * (0.35 + 0.9 * rand()), phase: rand() * Math.PI * 2 });
  }
  const h = new Float32Array(size * size);
  const dx = new Float32Array(size * size);
  const dy = new Float32Array(size * size);
  // separable evaluation: sin(a + b) = sin a cos b + cos a sin b with a = kx*u, b = ky*v + phase
  const su = new Float32Array(size);
  const cu = new Float32Array(size);
  for (const w of list) {
    for (let i = 0; i < size; i++) {
      const a = w.kx * (i / size) * Math.PI * 2;
      su[i] = Math.sin(a);
      cu[i] = Math.cos(a);
    }
    for (let j = 0; j < size; j++) {
      const b = w.ky * (j / size) * Math.PI * 2 + w.phase;
      const sb = Math.sin(b);
      const cb = Math.cos(b);
      const row = j * size;
      for (let i = 0; i < size; i++) {
        const sn = su[i] * cb + cu[i] * sb;
        const cs = (cu[i] * cb - su[i] * sb) * w.amp;
        const k = row + i;
        h[k] += w.amp * sn;
        dx[k] += cs * w.kx;
        dy[k] += cs * w.ky;
      }
    }
  }
  // irregular (non-periodic-looking) component: an fBm height field, mixed in with its gradient
  {
    const f = fbmTile(size, { base: 8, octaves: 4, gain: 0.55, seed: seed + 100 });
    let wmax = 0;
    for (let k = 0; k < h.length; k++) wmax = Math.max(wmax, Math.abs(h[k]));
    const w = wmax * 0.9;
    const m = (i) => ((i % size) + size) % size;
    for (let j = 0; j < size; j++) {
      for (let i = 0; i < size; i++) {
        const k = j * size + i;
        const gx = (f[j * size + m(i + 1)] - f[j * size + m(i - 1)]) * (size / (4 * Math.PI));
        const gy = (f[m(j + 1) * size + i] - f[m(j - 1) * size + i]) * (size / (4 * Math.PI));
        h[k] += (f[k] - 0.5) * w;
        dx[k] += gx * w;
        dy[k] += gy * w;
      }
    }
  }
  let hmin = Infinity;
  let hmax = -Infinity;
  let gmax = 0;
  for (let k = 0; k < h.length; k++) {
    hmin = Math.min(hmin, h[k]);
    hmax = Math.max(hmax, h[k]);
    gmax = Math.max(gmax, Math.abs(dx[k]), Math.abs(dy[k]));
  }
  const data = new Uint8Array(size * size * 4);
  for (let k = 0; k < h.length; k++) {
    const sx = (dx[k] / gmax) * 0.5 * slope;
    const sy = (dy[k] / gmax) * 0.5 * slope;
    const hn = (h[k] - hmin) / (hmax - hmin || 1);
    data[4 * k] = Math.round(Math.min(1, Math.max(0, sx * 0.5 + 0.5)) * 255);
    data[4 * k + 1] = Math.round(Math.min(1, Math.max(0, sy * 0.5 + 0.5)) * 255);
    data[4 * k + 2] = Math.round(hn * 255);
    data[4 * k + 3] = Math.round(Math.min(1, Math.max(0, (hn - 0.62) / 0.3)) * 255);
  }
  return { size, data };
}
