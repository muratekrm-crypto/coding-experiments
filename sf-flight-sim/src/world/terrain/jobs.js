// Heavy terrain preparation jobs. They run in the decode Web Worker (worker.js) in the browser and
// directly (same code) on the main thread as a fallback, and in Node for tests. Pure JS, no three.js.
import { decodeTerrain, decodeTerrainAsync } from './codec.js';
import { bakeFlattenZones, buildWaterMasks, conformCoast } from './heightfield.js';
import { computeShadingMap, buildBoundsPyramids } from './prep.js';
import { LOD_DEFAULTS } from './cdlod.js';
import { CANOPY_TILE_M, CANOPY_RELIEF_M, CANOPY_SHADOW_TAPS, DETAIL_LAYERS } from './shaders.js';
import { atlasLayout, blitWithGutter, buildHeightAtlas, ATLAS_GUTTER } from './atlas.js';
import { jobUrbanTexture } from './urban.js';
import { compressImageBC1 } from './bc1.js';
import { compressShadingRGTC } from './rgtc.js';

export { CANOPY_TILE_M, GRASS_TILE_M, CANOPY_RELIEF_M, CANOPY_SHADOW_TAPS, DETAIL_LAYERS } from './shaders.js';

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
 * Stage 2: the GPU atlases + LOD node-bounds pyramids. Every grid is a tile of ONE half-float height
 * atlas (texelFetch, rounded toward -Infinity) and ONE RGBA8 shading atlas (normals + cavities,
 * edge-replicated gutters) with the same layout (atlas.js) — one texture unit each, whatever the grid
 * count.
 * @param {ReturnType<typeof jobDecode>} grids finest first
 * @param {object[]} [masks] land-cover water masks: conform this copy of the grids first (idempotent;
 *   the main thread applies the same conformCoast() to its own copy)
 * @param {{maxSize?:number, rgtc?:boolean}} [opts] maxSize: the GPU's MAX_TEXTURE_SIZE (atlas layout
 *   limit); rgtc: return the shading atlas RGTC2-compressed (rgtc.js: `shadingRG`, a 2-layer array with
 *   its mip chain) instead of RGBA8 (`shading`)
 * @returns {{layout:object, heights:Uint16Array, shading?:Uint8Array, shadingRG?:object, pyramids:object}}
 */
export function jobPrepare(grids, masks, { maxSize = 4096, rgtc = false } = {}) {
  if (masks?.length) conformCoast(grids, masks);
  const layout = atlasLayout(
    grids.map((g) => [g.width, g.height]),
    ATLAS_GUTTER,
    maxSize,
  );
  const shading = new Uint8Array(layout.width * layout.height * 4);
  grids.forEach((g, k) => {
    const t = layout.tiles[k];
    blitWithGutter(shading, layout.width, computeShadingMap(g), g.width, g.height, 4, t.x, t.y, layout.gutter);
  });
  const heights = buildHeightAtlas(grids, layout);
  const pyramids = buildBoundsPyramids(grids, {
    rootX: LOD_DEFAULTS.rootX,
    rootZ: LOD_DEFAULTS.rootZ,
    rootSize: LOD_DEFAULTS.rootSize,
    ...PYRAMID,
  });
  if (rgtc) return { layout, heights, shadingRG: compressShadingRGTC(shading, layout.width, layout.height), pyramids };
  return { layout, heights, shading, pyramids };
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
  // the GPU coastline (R channel) must agree with isWater(): write the zone-cleared mask back, then
  // pack the raster for the GPU (the 8-bit masks above serve the CPU queries)
  rasters.forEach((r, k) => {
    const m = masks[k].mask;
    for (let i = 0, o = 0; i < m.length; i++, o += 4) r.data[o] = m[i];
    r.data = packRGBA4(r.data);
  });
  return { rasters, masks };
}

/**
 * RGBA8 -> RGBA4 (Uint16, UNSIGNED_SHORT_4_4_4_4: R in the top nibble). Land-cover fractions need far
 * fewer than 8 bits: the bilinear 0.5 shoreline contour moves by at most ~1/30 of a texel, and the
 * texture (with mipmaps) takes half the GPU memory (~30 MB saved for the two rasters).
 * @param {Uint8Array} data RGBA8
 * @returns {Uint16Array}
 */
export function packRGBA4(data) {
  const n = data.length >> 2;
  const out = new Uint16Array(n);
  const q = (v) => (v * 15 + 127) / 255 | 0; // round(v * 15 / 255)
  for (let i = 0, o = 0; i < n; i++, o += 4) out[i] = (q(data[o]) << 12) | (q(data[o + 1]) << 8) | (q(data[o + 2]) << 4) | q(data[o + 3]);
  return out;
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
 * Tileable RGBA8 detail texture (size×size; the same pattern at every size):
 *   R general fBm (period 4, 5 octaves) · G canopy: random crown domes (~1/50 tile) ·
 *   B fine grass fBm (period 24, 3 octaves) · A low-frequency fBm (period 2) for macro patches.
 */
export function jobDetailTexture(size = 512) {
  const out = new Uint8Array(size * size * 4);
  const st = (v, k) => Math.max(0, Math.min(1, 0.5 + (v - 0.5) * k));
  const crowns = canopy(size, DETAIL_DOMES, size / 46, 61);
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


/** Crown domes per tile of the detail texture's G channel (fixed: the pattern does not depend on the size). */
const DETAIL_DOMES = Math.round(256 * 256 * 0.03);

const encSlope = (v) => Math.max(0, Math.min(255, Math.round((0.5 + 0.5 * Math.max(-1, Math.min(1, v))) * 255)));

/** Sun elevations (deg) of jobCanopyTexture().shadowMean. */
export const CANOPY_SHADOW_ELEVATIONS = Object.freeze([2, 5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 90]);

/**
 * Tileable canopy texture (size×size RGBA8, one tile = CANOPY_TILE_M metres):
 *   R canopy height 0..1 (× CANOPY_RELIEF_M) · G per-crown tone 0..1 (0.5 in gaps) ·
 *   B, A = dR/dx, dR/dy per texel (encoded 0.5 + 0.5 * slope / 0.35) so the shader bumps the normal
 *   without extra fetches and mip levels average to a flat canopy (mean-preserving).
 * A mostly closed, irregular canopy: crowns of ~5–17 m (a few emergent giants) on a jittered lattice
 * with clumps and small clearings; every crown is a union of 3–5 offset foliage masses with a ragged
 * outline and leafy (~1–2 m) surface texture, so it is lumpy, never a smooth disc. The shader lights it
 * with the sun (normal relief + cast shadows toward the anti-sun side), which gives the directional
 * crown/shadow texture of real aerial forest instead of an outlined cell network.
 * `shadowMean[i]`: mean cast-shadow fraction of the pattern at CANOPY_SHADOW_ELEVATIONS[i] (the shader
 * divides it out, so the canopy keeps the imagery's mean brightness at every sun elevation).
 */
export function jobCanopyTexture(size = 512) {
  const T = CANOPY_TILE_M;
  const tpm = size / T; // texels per metre
  const N = size * size;
  const H = new Float32Array(N);
  const tone = new Float32Array(N).fill(0.5);
  const rag = new Float32Array(N); // outline raggedness (~3 m)
  const leaf = new Float32Array(N); // foliage clumps (~2.5 m .. 0.6 m)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      rag[i] = fbm(x, y, size, 52, 2, 91);
      leaf[i] = fbm(x, y, size, 64, 3, 97);
    }
  }
  const cells = 26; // ~6.2 m lattice
  const cell = size / cells;
  const crowns = [];
  for (let cj = 0; cj < cells; cj++) {
    for (let ci = 0; ci < cells; ci++) {
      const k = cj * cells + ci;
      const cx = (ci + 0.5 + 0.9 * (hash2(k, 1, 7) - 0.5)) * cell;
      const cy = (cj + 0.5 + 0.9 * (hash2(k, 2, 7) - 0.5)) * cell;
      const clump = fbm(cx, cy, size, 6, 2, 13); // small clearings where low
      if (hash2(k, 3, 7) > 0.45 + 2.2 * (clump - 0.25)) continue;
      const s = hash2(k, 4, 7) ** 1.3;
      const giant = hash2(k, 8, 7) < 0.05 ? 1.45 : 1;
      crowns.push({ cx, cy, r: (2.8 + 4.2 * s) * giant * tpm, hc: Math.min(1, (0.55 + 0.3 * s + 0.12 * hash2(k, 6, 7)) * (giant > 1 ? 1.15 : 1)), tn: hash2(k, 5, 7), k });
    }
  }
  // small trees / tall shrubs filling some gaps
  for (let k = 0; k < cells * cells * 0.4; k++) {
    const cx = hash2(k, 11, 7) * size;
    const cy = hash2(k, 12, 7) * size;
    if (fbm(cx, cy, size, 6, 2, 13) < 0.3) continue;
    crowns.push({ cx, cy, r: (1.4 + 1.4 * hash2(k, 13, 7)) * tpm, hc: 0.32 + 0.18 * hash2(k, 15, 7), tn: hash2(k, 14, 7) * 0.8, k: 10000 + k });
  }
  for (const { cx, cy, r, hc, tn, k } of crowns) {
    // 3-5 foliage masses: one near the centre, the others offset -> lumpy, irregular crowns
    const nb = 3 + Math.floor(hash2(k, 21, 7) * 3);
    for (let b = 0; b < nb; b++) {
      const a = hash2(k, 30 + b, 7) * 6.2832;
      const off = b === 0 ? 0.12 * r : r * 0.42 * Math.sqrt(hash2(k, 40 + b, 7));
      const bx = cx + Math.cos(a) * off;
      const by = cy + Math.sin(a) * off;
      const br = r * (b === 0 ? 0.78 : 0.5 + 0.25 * hash2(k, 50 + b, 7));
      const bh = hc * (b === 0 ? 1 : 0.84 + 0.14 * hash2(k, 60 + b, 7));
      const R = Math.ceil(br * 1.3);
      for (let dy = -R; dy <= R; dy++) {
        for (let dx = -R; dx <= R; dx++) {
          const px = Math.floor(bx) + dx;
          const py = Math.floor(by) + dy;
          const ddx = px + 0.5 - bx;
          const ddy = py + 0.5 - by;
          const i = (((py % size) + size) % size) * size + (((px % size) + size) % size);
          // ragged outline: the noise moves the edge in and out by ~±30 %
          const d2 = ((ddx * ddx + ddy * ddy) / (br * br)) * (0.65 + 0.7 * rag[i]);
          if (d2 >= 1) continue;
          const v = bh * (1 - d2) ** 0.6 * (0.8 + 0.4 * leaf[i]);
          if (v > H[i]) {
            H[i] = v;
            tone[i] = tn;
          }
        }
      }
    }
  }
  // understorey: low, bumpy ground cover where no crown stands (the outline noise, shifted)
  for (let i = 0; i < N; i++) {
    const u = 0.06 + 0.12 * rag[(i + size * 211 + 97) % N];
    if (u > H[i]) H[i] = u;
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
  return { data: out, size, meanHeight: mean / N, slopeScale: 0.35, shadowMean: canopyShadowMean(out, size) };
}

/**
 * Mean fraction of the canopy pattern in cast shadow per sun elevation, with exactly the shader's
 * test (two sun-ward taps, smoothstep(0, 0.8 m) on the height excess), averaged over sun azimuths
 * and the shader's two layer scales (1 and 0.71 tiles).
 */
function canopyShadowMean(data, size) {
  const m = size - 1; // size is a power of two: wrap with a mask
  const H = new Float32Array(size * size);
  for (let i = 0; i < H.length; i++) H[i] = (data[i * 4] / 255) * CANOPY_RELIEF_M;
  const h = (x, y) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const tx = x - ix;
    const ty = y - iy;
    const r0 = (iy & m) * size;
    const r1 = ((iy + 1) & m) * size;
    const x0 = ix & m;
    const x1 = (ix + 1) & m;
    const a = H[r0 + x0] + (H[r0 + x1] - H[r0 + x0]) * tx;
    const b = H[r1 + x0] + (H[r1 + x1] - H[r1 + x0]) * tx;
    return a + (b - a) * ty;
  };
  const [s1, s2] = CANOPY_SHADOW_TAPS;
  const out = new Float32Array(CANOPY_SHADOW_ELEVATIONS.length);
  CANOPY_SHADOW_ELEVATIONS.forEach((el, e) => {
    const tanE = Math.tan((el * Math.PI) / 180);
    let sum = 0;
    let n = 0;
    for (const scale of [1, 0.71]) {
      const tpm = size / (CANOPY_TILE_M * scale);
      for (let az = 0; az < 6; az++) {
        const dx = Math.cos((az * Math.PI) / 3 + 0.3) * tpm;
        const dy = Math.sin((az * Math.PI) / 3 + 0.3) * tpm;
        for (let y = 1.5; y < size; y += 6) {
          for (let x = 2.5; x < size; x += 6) {
            const h0 = h(x, y);
            const ex = Math.max(h(x + dx * s1, y + dy * s1) - s1 * tanE, h(x + dx * s2, y + dy * s2) - s2 * tanE) - h0;
            const t = ex <= 0 ? 0 : ex >= 0.8 ? 1 : ex / 0.8;
            sum += t * t * (3 - 2 * t);
            n++;
          }
        }
      }
    }
    out[e] = sum / n;
  });
  return out;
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

/**
 * All tiling detail textures in one job (worker), as the layers of ONE 2D array texture (one texture
 * unit): DETAIL_LAYERS.detail / canopy / grass / urban, size×size RGBA8 each.
 * @returns {{size:number, depth:number, data:Uint8Array, canopyShadowMean:Float32Array, canopyMeanHeight:number}}
 */
export function jobDetailTextures(size = 512) {
  const canopy = jobCanopyTexture(size);
  const layers = [];
  layers[DETAIL_LAYERS.detail] = jobDetailTexture(size);
  layers[DETAIL_LAYERS.canopy] = canopy.data;
  layers[DETAIL_LAYERS.grass] = jobGrassTexture(size).data;
  layers[DETAIL_LAYERS.urban] = jobUrbanTexture(size).data;
  const n = size * size * 4;
  const data = new Uint8Array(n * layers.length);
  layers.forEach((l, k) => data.set(l, k * n));
  return { size, depth: layers.length, data, canopyShadowMean: canopy.shadowMean, canopyMeanHeight: canopy.meanHeight };
}

/**
 * Decodes an image file (JPEG / PNG bytes) and BC1-compresses it with its mip chain (bc1.js). Needs
 * createImageBitmap + OffscreenCanvas in the worker; throws otherwise (the caller keeps the RGBA8
 * texture). Pixels are read without colour-space conversion, like ctx.data.bitmap().
 * @param {ArrayBuffer|Uint8Array} bytes
 * @param {string} [type] MIME type
 * @returns {Promise<ReturnType<typeof compressImageBC1>>}
 */
export async function jobCompressImage(bytes, type = 'image/jpeg') {
  if (typeof createImageBitmap !== 'function' || typeof OffscreenCanvas === 'undefined') throw new Error('no image decoding here');
  const bmp = await createImageBitmap(new Blob([bytes], { type }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const canvas = new OffscreenCanvas(bmp.width, bmp.height);
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.drawImage(bmp, 0, 0);
  const img = g.getImageData(0, 0, bmp.width, bmp.height);
  bmp.close?.();
  return compressImageBC1(img.data, img.width, img.height);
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
