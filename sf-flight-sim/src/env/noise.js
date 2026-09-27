// Procedural, tileable noise (CPU) — no image files. Used for fog billows (GPU texture + identical
// CPU sampling for marineDensityAt), cloud puff sprites and water normals.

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

function hash2(ix, iy, seed) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/**
 * Periodic 2D gradient noise in [-1, 1] (period `period` lattice cells). x, y in lattice units.
 */
export function periodicGradient(x, y, period, seed) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const g = (ix, iy, dx, dy) => {
    const a = hash2(((ix % period) + period) % period, ((iy % period) + period) % period, seed) * Math.PI * 2;
    return Math.cos(a) * dx + Math.sin(a) * dy;
  };
  const u = fade(fx);
  const v = fade(fy);
  const n00 = g(x0, y0, fx, fy);
  const n10 = g(x0 + 1, y0, fx - 1, fy);
  const n01 = g(x0, y0 + 1, fx, fy - 1);
  const n11 = g(x0 + 1, y0 + 1, fx - 1, fy - 1);
  const a = n00 + (n10 - n00) * u;
  const b = n01 + (n11 - n01) * u;
  return (a + (b - a) * v) * 1.41;
}

/**
 * Tileable fBm over a size×size grid. baseCells = lattice cells across the tile for octave 0.
 * Returns Float32Array in roughly [-1, 1].
 */
export function tileableFbm(size, { baseCells = 4, octaves = 5, gain = 0.5, lacunarity = 2, seed = 1, ridged = false } = {}) {
  const out = new Float32Array(size * size);
  let norm = 0;
  let amp = 1;
  for (let o = 0; o < octaves; o++) {
    norm += amp;
    amp *= gain;
  }
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      let sum = 0;
      let a = 1;
      let cells = baseCells;
      for (let o = 0; o < octaves; o++) {
        let n = periodicGradient((i / size) * cells, (j / size) * cells, cells, seed + o * 101);
        if (ridged) n = 1 - Math.abs(n) * 2;
        sum += n * a;
        a *= gain;
        cells = Math.round(cells * lacunarity);
      }
      out[j * size + i] = sum / norm;
    }
  }
  return out;
}

/** Bilinear, wrapping sample of a size×size single-channel array (u, v in texture units: 1 = one tile). */
export function sampleWrap(data, size, u, v, stride = 1, channel = 0) {
  const x = u * size - 0.5;
  const y = v * size - 0.5;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const m = size - 1;
  const xa = x0 & m;
  const xb = (x0 + 1) & m;
  const ya = y0 & m;
  const yb = (y0 + 1) & m;
  const a = data[(ya * size + xa) * stride + channel];
  const b = data[(ya * size + xb) * stride + channel];
  const c = data[(yb * size + xa) * stride + channel];
  const d = data[(yb * size + xb) * stride + channel];
  const top = a + (b - a) * fx;
  const bot = c + (d - c) * fx;
  return top + (bot - top) * fy;
}
