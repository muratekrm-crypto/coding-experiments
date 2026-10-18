// Heavy terrain preparation jobs. They run in the decode Web Worker (worker.js) in the browser and
// directly (same code) on the main thread as a fallback, and in Node for tests. Pure JS, no three.js.
import { decodeTerrain, decodeTerrainAsync } from './codec.js';
import { bakeFlattenZones, buildWaterMasks, conformCoast } from './heightfield.js';
import { computeShadingMap, buildBoundsPyramids } from './prep.js';
import { LOD_DEFAULTS } from './cdlod.js';
import { CANOPY_TILE_M } from './shaders.js';

export { CANOPY_TILE_M, GRASS_TILE_M } from './shaders.js';

/** Node-bounds pyramid cell sizes (m). */
export const PYRAMID = Object.freeze({ fineCell: 128, coarseCell: 1024 });

/**
 * Stage 1: decode terrain.bin and bake the flatten zones.
 * @returns {{name:string,minX:number,minZ:number,spacing:number,width:number,height:number,data:Float32Array}[]}
 */
export function jobDecode(buffer, meta, zones) {
  const grids = decodeTerrain(buffer, meta);
  for (const g of grids) bakeFlattenZones(g, zones);
  return grids.sort((a, b) => a.spacing - b.spacing); // finest first
}

/** Stage 1 with the platform's native inflate (worker / browser). */
export async function jobDecodeAsync(buffer, meta, zones) {
  const grids = await decodeTerrainAsync(buffer, meta);
  for (const g of grids) bakeFlattenZones(g, zones);
  return grids.sort((a, b) => a.spacing - b.spacing);
}

/**
 * Stage 2: per-grid shading maps + LOD node-bounds pyramids.
 * @param {ReturnType<typeof jobDecode>} grids finest first
 * @param {object[]} [masks] land-cover water masks: conform this copy of the grids first (idempotent;
 *   the main thread applies the same conformCoast() to its own copy)
 */
export function jobPrepare(grids, masks) {
  if (masks?.length) conformCoast(grids, masks);
  const shading = grids.map((g) => computeShadingMap(g));
  const pyramids = buildBoundsPyramids(grids, {
    rootX: LOD_DEFAULTS.rootX,
    rootZ: LOD_DEFAULTS.rootZ,
    rootSize: LOD_DEFAULTS.rootSize,
    ...PYRAMID,
  });
  return { shading, pyramids };
}

/**
 * Decodes land-cover PNGs (alpha carries data, so never via a canvas) and builds the water masks.
 * @param {{bytes:Uint8Array|ArrayBuffer, meta?:object}[]} pngs
 * @param {object[]} zones flatten zones (forced dry)
 * @returns {Promise<{rasters:{width:number,height:number,data:Uint8Array,bounds:object}[], masks:object[]}>}
 */
export async function jobLandcover(pngs, zones) {
  const { decodePNG } = await import('../../data/png.js');
  const rasters = [];
  for (const p of pngs) {
    if (!p?.bytes) continue;
    try {
      const img = await decodePNG(p.bytes);
      let meta = p.meta ?? null;
      if (!meta?.bounds && img.text?.sfsim) {
        try {
          meta = JSON.parse(img.text.sfsim);
        } catch {
          meta = null;
        }
      }
      if (!meta?.bounds) continue;
      rasters.push({ name: p.name, width: img.width, height: img.height, data: img.data, bounds: meta.bounds });
    } catch (err) {
      console.warn('[terrain] land cover decode failed', p.name, err);
    }
  }
  const masks = buildWaterMasks(rasters, zones);
  // the GPU coastline (R channel) must agree with isWater(): write the zone-cleared mask back
  rasters.forEach((r, k) => {
    const m = masks[k].mask;
    for (let i = 0, o = 0; i < m.length; i++, o += 4) r.data[o] = m[i];
  });
  return { rasters, masks };
}

// ------------------------------------------------------------------------------------ detail
function hash2(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const GRAD = new Float32Array(512 * 2); // unit gradients indexed by a hash
for (let i = 0; i < 512; i++) {
  const a = (i / 512) * 6.283185307 + 0.37;
  GRAD[i * 2] = Math.cos(a);
  GRAD[i * 2 + 1] = Math.sin(a);
}
function grad(cx, cy, p, s, dx, dy) {
  const k = (hash2(((cx % p) + p) % p, ((cy % p) + p) % p, s) * 512) | 0;
  return GRAD[k * 2] * dx + GRAD[k * 2 + 1] * dy;
}

/** Tileable gradient-noise (Perlin) fBm in ~0..1 at texel (x, y) of a size×size tile. */
function fbm(x, y, size, period, octaves, seed) {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let p = period;
  for (let o = 0; o < octaves; o++) {
    const fx = (x / size) * p;
    const fy = (y / size) * p;
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const tx = fx - ix;
    const ty = fy - iy;
    const ux = tx * tx * tx * (tx * (tx * 6 - 15) + 10);
    const uy = ty * ty * ty * (ty * (ty * 6 - 15) + 10);
    const s = seed + o * 101;
    const n00 = grad(ix, iy, p, s, tx, ty);
    const n10 = grad(ix + 1, iy, p, s, tx - 1, ty);
    const n01 = grad(ix, iy + 1, p, s, tx, ty - 1);
    const n11 = grad(ix + 1, iy + 1, p, s, tx - 1, ty - 1);
    const nx0 = n00 + (n10 - n00) * ux;
    const nx1 = n01 + (n11 - n01) * ux;
    sum += amp * (nx0 + (nx1 - nx0) * uy);
    norm += amp;
    amp *= 0.5;
    p *= 2;
  }
  return 0.5 + (0.75 * sum) / norm; // gradient noise is ~[-0.7, 0.7]
}

/**
 * Tileable canopy height field: `count` random crown domes (max-combined, wrapped), radius
 * r0 * (0.7 .. 1.5) texels. Gaps between crowns stay 0 — irregular, never a cell network.
 */
function canopy(size, count, r0, seed) {
  const f = new Float32Array(size * size);
  for (let k = 0; k < count; k++) {
    const cx = hash2(k, 1, seed) * size;
    const cy = hash2(k, 2, seed) * size;
    // clumping: fewer crowns where a low-frequency noise is low (small clearings)
    const clump = fbm(cx, cy, size, 6, 2, seed + 7);
    if (hash2(k, 5, seed) > 0.25 + 1.5 * (clump - 0.3)) continue;
    const r = r0 * (0.7 + 0.8 * hash2(k, 3, seed) ** 1.5);
    const h = 0.75 + 0.25 * hash2(k, 4, seed);
    const R = Math.ceil(r);
    for (let dy = -R; dy <= R; dy++) {
      for (let dx = -R; dx <= R; dx++) {
        const px = Math.floor(cx) + dx;
        const py = Math.floor(cy) + dy;
        const ddx = px + 0.5 - cx;
        const ddy = py + 0.5 - cy;
        const d2 = (ddx * ddx + ddy * ddy) / (r * r);
        if (d2 >= 1) continue;
        const v = h * (1 - d2) ** 0.7; // rounded crown, no vertical rim (no ring in the shading)
        const i = (((py % size) + size) % size) * size + (((px % size) + size) % size);
        if (v > f[i]) f[i] = v;
      }
    }
  }
  return f;
}

/**
 * Tileable RGBA8 detail texture (size×size):
 *   R general fBm (period 4, 5 octaves) · G canopy: random crown domes (~1/50 tile) ·
 *   B fine grass fBm (period 24, 3 octaves) · A low-frequency fBm (period 2) for macro patches.
 */
export function jobDetailTexture(size = 256) {
  const out = new Uint8Array(size * size * 4);
  const st = (v, k) => Math.max(0, Math.min(1, 0.5 + (v - 0.5) * k));
  const crowns = canopy(size, Math.round(size * size * 0.03), size / 46, 61);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const o = (y * size + x) * 4;
      out[o] = st(fbm(x, y, size, 4, 5, 11), 1.6) * 255;
      out[o + 1] = crowns[y * size + x] * 255;
      out[o + 2] = st(fbm(x, y, size, 24, 3, 23), 1.6) * 255;
      out[o + 3] = st(fbm(x, y, size, 2, 4, 37), 1.6) * 255;
    }
  }
  return out;
}


const encSlope = (v) => Math.max(0, Math.min(255, Math.round((0.5 + 0.5 * Math.max(-1, Math.min(1, v))) * 255)));

/**
 * Tileable canopy texture (size×size RGBA8, one tile = CANOPY_TILE_M metres):
 *   R crown height 0..1 · G per-crown tone 0..1 (0.5 in gaps) · B, A = dR/dx, dR/dy per texel
 *   (encoded 0.5 + 0.5 * slope / 0.35) so the shader bumps the normal without extra fetches and
 *   mip levels average to a flat canopy (mean-preserving).
 * A mostly closed canopy: crowns of 4–14 m on a jittered grid plus understorey, with ragged
 * (noise-perturbed) outlines and foliage clumps (~1.5 m) on top, so lit by the sun each crown
 * breaks into bright and shaded clusters — a forest, not a field of identical smooth domes.
 */
export function jobCanopyTexture(size = 512) {
  const T = CANOPY_TILE_M;
  const tpm = size / T; // texels per metre
  const N = size * size;
  const H = new Float32Array(N);
  const tone = new Float32Array(N).fill(0.5);
  const rag = new Float32Array(N); // outline raggedness (~4 m)
  const leaf = new Float32Array(N); // foliage clumps (~1.5 m)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      rag[y * size + x] = fbm(x, y, size, 40, 2, 91);
      leaf[y * size + x] = fbm(x, y, size, 108, 3, 97);
    }
  }
  const cells = 24; // ~6.7 m cells
  const cell = size / cells;
  const crowns = [];
  for (let cj = 0; cj < cells; cj++) {
    for (let ci = 0; ci < cells; ci++) {
      const k = cj * cells + ci;
      const cx = (ci + 0.5 + 0.9 * (hash2(k, 1, 7) - 0.5)) * cell;
      const cy = (cj + 0.5 + 0.9 * (hash2(k, 2, 7) - 0.5)) * cell;
      const clump = fbm(cx, cy, size, 5, 2, 13); // small clearings where low
      if (hash2(k, 3, 7) > 0.6 + 1.8 * (clump - 0.3)) continue;
      const s = hash2(k, 4, 7) ** 1.4;
      crowns.push([cx, cy, (2.2 + 4.8 * s) * tpm, 0.55 + 0.3 * s + 0.15 * hash2(k, 6, 7), hash2(k, 5, 7), k]);
    }
  }
  // understorey / small crowns in the gaps
  for (let k = 0; k < cells * cells * 0.35; k++) {
    const cx = hash2(k, 11, 7) * size;
    const cy = hash2(k, 12, 7) * size;
    if (fbm(cx, cy, size, 5, 2, 13) < 0.36) continue;
    crowns.push([cx, cy, (1.5 + 1.5 * hash2(k, 13, 7)) * tpm, 0.35 + 0.2 * hash2(k, 15, 7), hash2(k, 14, 7) * 0.8, 10000 + k]);
  }
  for (const [cx, cy, r, hc, tn] of crowns) {
    const R = Math.ceil(r * 1.25);
    for (let dy = -R; dy <= R; dy++) {
      for (let dx = -R; dx <= R; dx++) {
        const px = Math.floor(cx) + dx;
        const py = Math.floor(cy) + dy;
        const ddx = px + 0.5 - cx;
        const ddy = py + 0.5 - cy;
        const i = (((py % size) + size) % size) * size + (((px % size) + size) % size);
        // ragged outline: the noise moves the crown edge in and out by ~±25 %
        const d2 = ((ddx * ddx + ddy * ddy) / (r * r)) * (0.7 + 0.6 * rag[i]);
        if (d2 >= 1) continue;
        const v = hc * (1 - d2) ** 0.8 * (0.78 + 0.44 * leaf[i]);
        if (v > H[i]) {
          H[i] = v;
          tone[i] = tn;
        }
      }
    }
  }
  blurWrap(H, size, 1); // anti-alias the crown edges
  const out = new Uint8Array(N * 4);
  let mean = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const o = i * 4;
      const xl = y * size + ((x + size - 1) % size);
      const xr = y * size + ((x + 1) % size);
      const yu = ((y + size - 1) % size) * size + x;
      const yd = ((y + 1) % size) * size + x;
      out[o] = Math.round(Math.min(1, H[i]) * 255);
      out[o + 1] = Math.round(tone[i] * 255);
      out[o + 2] = encSlope((H[xr] - H[xl]) / 2 / 0.35);
      out[o + 3] = encSlope((H[yd] - H[yu]) / 2 / 0.35);
      mean += out[o] / 255;
    }
  }
  return { data: out, size, meanHeight: mean / N, slopeScale: 0.35 };
}

/**
 * Tileable near-ground grass texture (size×size RGBA8):
 *   R fine grain "height" (tufts, ~3 cm at the finest scale) · G clumps (~20 cm) ·
 *   B, A = dR/dx, dR/dy per texel (encoded like the canopy) for a micro-normal.
 * All channels are mean-centred, so mip levels converge to a neutral value with distance.
 */
export function jobGrassTexture(size = 512) {
  const st = (v, k) => Math.max(0, Math.min(1, 0.5 + (v - 0.5) * k));
  const g = new Float32Array(size * size);
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tuft = fbm(x, y, size, 44, 3, 211);
      const blade = hash2(x, y, 223); // per-texel sparkle (blade tips / gaps)
      g[y * size + x] = st(0.78 * tuft + 0.22 * blade, 1.9);
    }
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const o = i * 4;
      out[o] = Math.round(g[i] * 255);
      out[o + 1] = Math.round(st(fbm(x, y, size, 7, 4, 227), 1.7) * 255);
      out[o + 2] = encSlope((g[y * size + ((x + 1) % size)] - g[y * size + ((x + size - 1) % size)]) / 2 / 0.35);
      out[o + 3] = encSlope((g[((y + 1) % size) * size + x] - g[((y + size - 1) % size) * size + x]) / 2 / 0.35);
    }
  }
  return { data: out, size, slopeScale: 0.35 };
}

/** In-place separable [1 2 1]/4 blur of a wrapped size×size field, `passes` times. */
function blurWrap(f, size, passes) {
  const t = new Float32Array(f.length);
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < size; y++) {
      const r = y * size;
      for (let x = 0; x < size; x++) t[r + x] = 0.25 * f[r + ((x + size - 1) % size)] + 0.5 * f[r + x] + 0.25 * f[r + ((x + 1) % size)];
    }
    for (let y = 0; y < size; y++) {
      const u = ((y + size - 1) % size) * size;
      const d = ((y + 1) % size) * size;
      const r = y * size;
      for (let x = 0; x < size; x++) f[r + x] = 0.25 * t[u + x] + 0.5 * t[r + x] + 0.25 * t[d + x];
    }
  }
}

/** All tiling detail textures in one job (worker). */
export function jobDetailTextures(size = 256) {
  return { detail: jobDetailTexture(size), canopy: jobCanopyTexture(512), grass: jobGrassTexture(512) };
}

/** Transferable buffers of a job result (for postMessage). */
export function transferables(obj, list = [], seen = new Set()) {
  if (!obj || typeof obj !== 'object') return list;
  if (ArrayBuffer.isView(obj)) {
    if (!seen.has(obj.buffer) && obj.buffer.byteLength === obj.byteLength) {
      seen.add(obj.buffer);
      list.push(obj.buffer);
    }
    return list;
  }
  if (obj instanceof ArrayBuffer) {
    if (!seen.has(obj)) {
      seen.add(obj);
      list.push(obj);
    }
    return list;
  }
  for (const v of Array.isArray(obj) ? obj : Object.values(obj)) transferables(v, list, seen);
  return list;
}
