// Tileable detail textures for close-up terrain shading (generated at init, ~30 ms each).
//
// canopy (A):  R per-crown tint (0.5 in gaps) -> colour variation between trees
//              G crown height (mean 0.5)    -> canopy brightness: sunlit tops vs dark gaps
//              B/A d(crown)/du, d(crown)/dv -> canopy relief for the lighting (encoded 0.5 + g/2)
// ground (B):  R fine fBm (mean 0.5)        -> grass / soil / roof grain
//              G streak noise (mean 0.5)    -> rock strata, erosion rills
//              B/A d(fBm)/du, d(fBm)/dv     -> small-scale relief
// Gradients are in "height units per texel" times GRADIENT_GAIN; mip-mapping filters them correctly.

export const DETAIL_GRADIENT_GAIN = 2.2;

function hash2(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Tileable value noise (quintic interpolation); period = lattice cells per tile. */
function valueNoise(u, v, period, seed) {
  const x = u * period;
  const y = v * period;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const sx = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const sy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const x0 = ((xi % period) + period) % period;
  const y0 = ((yi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;
  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function fbm(u, v, basePeriod, octaves, seed, gain = 0.55) {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let p = basePeriod;
  for (let o = 0; o < octaves; o++) {
    sum += valueNoise(u, v, p, seed + o * 17) * amp;
    norm += amp;
    amp *= gain;
    p *= 2;
  }
  return sum / norm;
}

/** Normalises a field to mean 0.5 and the given standard deviation (in place). */
function normalise(f, std = 0.17) {
  let mean = 0;
  for (let k = 0; k < f.length; k++) mean += f[k];
  mean /= f.length;
  let v = 0;
  for (let k = 0; k < f.length; k++) v += (f[k] - mean) ** 2;
  const s = Math.sqrt(v / f.length) || 1;
  for (let k = 0; k < f.length; k++) f[k] = 0.5 + ((f[k] - mean) / s) * std;
  return f;
}

const clamp255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));

/** Packs value field R, G and the gradient of `bump` into RGBA8. */
function pack(size, r, g, bump, bumpScale = 1) {
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ym = ((y - 1 + size) % size) * size;
    const yp = ((y + 1) % size) * size;
    for (let x = 0; x < size; x++) {
      const k = y * size + x;
      const gu = (bump[y * size + ((x + 1) % size)] - bump[y * size + ((x - 1 + size) % size)]) * 0.5 * bumpScale;
      const gv = (bump[yp + x] - bump[ym + x]) * 0.5 * bumpScale;
      const o = k * 4;
      out[o] = clamp255(r[k] * 255);
      out[o + 1] = clamp255(g[k] * 255);
      out[o + 2] = clamp255((0.5 + 0.5 * Math.max(-1, Math.min(1, gu * DETAIL_GRADIENT_GAIN))) * 255);
      out[o + 3] = clamp255((0.5 + 0.5 * Math.max(-1, Math.min(1, gv * DETAIL_GRADIENT_GAIN))) * 255);
    }
  }
  return out;
}

/**
 * Canopy texture: irregular tree crowns (jittered points, variable radii, spherical caps).
 * @param {number} size texels per side (power of two)
 * @param {number} cells crown cells per side
 */
export function generateCanopyTexture(size = 512, cells = 46) {
  const n = size * size;
  const crown = new Float32Array(n);
  const tint = new Float32Array(n).fill(0.5);
  const cellPx = size / cells;
  // crown centres: one per cell (12 % left empty: natural gaps), fully jittered, radius 0.4..1.05 cell
  const pts = [];
  for (let cy = 0; cy < cells; cy++) {
    for (let cx = 0; cx < cells; cx++) {
      if (hash2(cx, cy, 31) < 0.12) continue;
      const r = (0.4 + 0.65 * hash2(cx, cy, 9)) * cellPx;
      pts.push([(cx + hash2(cx, cy, 3)) * cellPx, (cy + hash2(cx, cy, 5)) * cellPx, r, 0.7 + 0.6 * hash2(cx, cy, 13), hash2(cx, cy, 17)]);
      // occasional small understorey crown in between
      if (hash2(cx, cy, 21) < 0.3) pts.push([(cx + hash2(cx, cy, 23)) * cellPx, (cy + hash2(cx, cy, 25)) * cellPx, r * 0.5, 0.55, hash2(cx, cy, 27)]);
    }
  }
  // splat smooth domes (no hard rims) into a grid (with wrap); the tallest crown wins
  for (const [px, py, r, hgt, tn] of pts) {
    const x0 = Math.floor(px - r);
    const x1 = Math.ceil(px + r);
    const y0 = Math.floor(py - r);
    const y1 = Math.ceil(py + r);
    for (let y = y0; y <= y1; y++) {
      const wy = ((y % size) + size) % size;
      for (let x = x0; x <= x1; x++) {
        const d2 = ((x + 0.5 - px) ** 2 + (y + 0.5 - py) ** 2) / (r * r);
        if (d2 >= 1) continue;
        const q = 1 - d2;
        const h = hgt * r * q * Math.sqrt(q);
        const k = wy * size + (((x % size) + size) % size);
        if (h > crown[k]) {
          crown[k] = h;
          tint[k] = tn;
        }
      }
    }
  }
  // leafy texture on the crowns
  const leaf = new Float32Array(n);
  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size;
    for (let x = 0; x < size; x++) leaf[y * size + x] = fbm((x + 0.5) / size, v, 64, 3, 41);
  }
  const hmax = cellPx; // normalise heights to ~[0, 1]
  const bump = new Float32Array(n);
  const bright = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const c = crown[k] / hmax;
    bump[k] = c * (0.8 + 0.4 * leaf[k]) * hmax * 0.22; // relief in texel units
    bright[k] = Math.sqrt(c) * (0.8 + 0.4 * leaf[k]);
  }
  normalise(bright, 0.2);
  return pack(size, tint, bright, bump);
}

/** Ground texture: fine fBm grain, anisotropic streaks, fBm relief. */
export function generateGroundTexture(size = 512) {
  const n = size * size;
  const grain = new Float32Array(n);
  const streak = new Float32Array(n);
  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size;
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const k = y * size + x;
      grain[k] = fbm(u, v, 8, 6, 57, 0.6);
      // streaks: stretched along u (periods differ per axis, still tileable)
      let s = 0;
      let a = 1;
      let norm = 0;
      for (let o = 0; o < 4; o++) {
        // long along u, short along v -> streaks
        s += a * anisoNoise(u, v, 2 << o, 16 << o, 71 + o);
        norm += a;
        a *= 0.55;
      }
      streak[k] = s / norm;
    }
  }
  normalise(grain, 0.17);
  normalise(streak, 0.17);
  // relief: grain in "texel" units, moderate
  const relief = new Float32Array(n);
  for (let k = 0; k < n; k++) relief[k] = (grain[k] - 0.5) * 6 + (streak[k] - 0.5) * 2;
  return pack(size, grain, streak, relief);
}

/** Tileable value noise with different lattice periods along u and v. */
function anisoNoise(u, v, pu, pv, seed) {
  const x = u * pu;
  const y = v * pv;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const x0 = ((xi % pu) + pu) % pu;
  const y0 = ((yi % pv) + pv) % pv;
  const x1 = (x0 + 1) % pu;
  const y1 = (y0 + 1) % pv;
  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
