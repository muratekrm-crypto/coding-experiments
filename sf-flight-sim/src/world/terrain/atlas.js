// Texture packing for the terrain shader. A fragment shader may only use 16 samplers on D3D11 (Windows
// browsers) and Metal (every macOS browser) — fog, IBL, the BRDF LUT and the sun's shadow map take 7 —
// so the terrain packs its rasters instead of binding one texture per grid:
//   - ONE height atlas (R16F, texelFetch only) and ONE shading atlas (RGBA8, mip-mapped) holding every
//     DEM grid as a tile (same layout for both),
//   - land cover hi + base as the two layers of one 2D array texture (composeLayers),
//   - the tiled detail / canopy / grass / urban textures as the layers of another (jobs.js).
// Pure JS (no three.js): runs in the decode worker, on the main thread and in Node tests.

/**
 * Texels of edge-replicated border around every atlas tile. The shader clamps its texture gradients
 * so a filtered (mip / anisotropic) lookup never reaches past a tile's own border (shaders.js tgShade).
 */
export const ATLAS_GUTTER = 16;

// ------------------------------------------------------------------------------------ half floats
const f32 = new Float32Array(1);
const u32 = new Uint32Array(f32.buffer);
let HALF_TABLE = null; // half bits -> float value (65536 entries, built on first use)

/** Float value of IEEE 754 half-precision bits. */
export function halfToFloat(h) {
  if (!HALF_TABLE) {
    HALF_TABLE = new Float32Array(65536);
    for (let i = 0; i < 65536; i++) {
      const s = i & 0x8000 ? -1 : 1;
      const e = (i >> 10) & 0x1f;
      const m = i & 0x3ff;
      HALF_TABLE[i] = e === 0 ? s * m * 2 ** -24 : e === 31 ? (m ? NaN : s * Infinity) : s * (1 + m / 1024) * 2 ** (e - 15);
    }
  }
  return HALF_TABLE[h & 0xffff];
}

/** Nearest IEEE half bits of a float (ties away from zero; overflow -> ±Infinity). */
function halfNearest(v) {
  f32[0] = v;
  const x = u32[0];
  const sign = (x >>> 16) & 0x8000;
  const e = ((x >>> 23) & 0xff) - 112; // rebias 127 -> 15
  const m = x & 0x7fffff;
  if (((x >>> 23) & 0xff) === 0xff) return sign | 0x7c00 | (m ? 0x200 : 0);
  if (e >= 31) return sign | 0x7c00;
  if (e <= 0) {
    if (e < -10) return sign; // below half the smallest subnormal: ±0
    const mm = (m | 0x800000) >> (1 - e);
    return sign | ((mm + 0x1000) >> 13);
  }
  return (sign | (e << 10) | (m >> 13)) + ((m >> 12) & 1); // a carry rounds into the exponent: correct
}

/**
 * Half-precision bits of v rounded toward -Infinity: the GPU copy of the terrain never lies ABOVE the
 * CPU height field (getHeight), so draped and flush geometry (runways, roads, the aircraft on its
 * wheels) can never sink into it. Error < 1 half ulp: <= 2 mm below 8 m, 0.25 m at Mt Tam.
 */
export function halfFloor(v) {
  let h = halfNearest(v);
  if (halfToFloat(h) > v) {
    if (h === 0) h = 0x8001; // +0 above a tiny negative: smallest negative subnormal
    else if (h & 0x8000) h += 1; // negative: one step more negative
    else h -= 1; // positive: one step down
  }
  return h;
}

// ------------------------------------------------------------------------------------ layout
/**
 * Places rasters (finest grid first) in one atlas, each surrounded by `gutter` texels: the first
 * raster in column 0, the others stacked in column 1 (the three nested DEM grids fit in ~3400 x 3000);
 * a single row of tiles when that stack would exceed maxSize.
 * @param {[number, number][]} dims [width, height] per raster
 * @returns {{width:number, height:number, gutter:number, tiles:{x:number, y:number, w:number, h:number}[]}}
 *   tile x, y: atlas texel of the raster's first sample (inside its gutter)
 */
export function atlasLayout(dims, gutter = ATLAS_GUTTER, maxSize = 4096) {
  const g = gutter;
  const tiles = [];
  const stack = (list, x0) => {
    let y = 0;
    let w = 0;
    for (const [i, W, H] of list) {
      tiles[i] = { x: x0 + g, y: y + g, w: W, h: H };
      y += H + 2 * g;
      w = Math.max(w, W + 2 * g);
    }
    return { w, h: y };
  };
  const all = dims.map(([W, H], i) => [i, W, H]);
  const c0 = stack(all.slice(0, 1), 0);
  const c1 = all.length > 1 ? stack(all.slice(1), c0.w) : { w: 0, h: 0 };
  let width = c0.w + c1.w;
  let height = Math.max(c0.h, c1.h);
  if (height > maxSize && all.length > 2) {
    // fallback: one row
    let x = 0;
    height = 0;
    for (const [i, W, H] of all) {
      tiles[i] = { x: x + g, y: g, w: W, h: H };
      x += W + 2 * g;
      height = Math.max(height, H + 2 * g);
    }
    width = x;
  }
  return { width, height, gutter: g, tiles };
}

/**
 * Copies a W x H raster of `c`-element texels into `dst` (row length dstW texels) at (x, y) and fills
 * `g` texels around it with copies of the raster's edge texels (clamp-to-edge inside the atlas).
 * @param {ArrayLike<number> & {set:Function, subarray:Function}} dst
 * @param {ArrayLike<number> & {subarray:Function}} src
 */
export function blitWithGutter(dst, dstW, src, W, H, c, x, y, g = 0) {
  for (let j = -g; j < H + g; j++) {
    const sj = j < 0 ? 0 : j >= H ? H - 1 : j;
    const srow = sj * W * c;
    const drow = ((y + j) * dstW + x) * c;
    dst.set(src.subarray(srow, srow + W * c), drow);
    for (let i = 1; i <= g; i++) {
      for (let k = 0; k < c; k++) {
        dst[drow - i * c + k] = src[srow + k];
        dst[drow + (W - 1 + i) * c + k] = src[srow + (W - 1) * c + k];
      }
    }
  }
}

/**
 * R16F height atlas (Uint16 half bits, rounded toward -Infinity) of the decoded grids.
 * @param {{width:number,height:number,data:Float32Array}[]} grids finest first (layout order)
 * @param {ReturnType<typeof atlasLayout>} layout
 * @param {Uint16Array} [out] reuse
 */
export function buildHeightAtlas(grids, layout, out = new Uint16Array(layout.width * layout.height)) {
  grids.forEach((gr, k) => {
    const t = layout.tiles[k];
    const tile = new Uint16Array(gr.width * gr.height);
    const d = gr.data;
    for (let i = 0; i < tile.length; i++) tile[i] = halfFloor(d[i]);
    blitWithGutter(out, layout.width, tile, gr.width, gr.height, 1, t.x, t.y, layout.gutter);
  });
  return out;
}

/** Copies tile k of a height atlas out as its own W x H half-float raster. */
export function extractTile(atlas, layout, k) {
  const t = layout.tiles[k];
  const out = new Uint16Array(t.w * t.h);
  for (let j = 0; j < t.h; j++) out.set(atlas.subarray((t.y + j) * layout.width + t.x, (t.y + j) * layout.width + t.x + t.w), j * t.w);
  return out;
}

/**
 * Stacks rasters as the layers of a 2D array texture (layer = the largest raster's size); each layer
 * is padded with copies of its raster's edge texels, so filtering at the data's edge behaves like
 * clamp-to-edge. Missing rasters (null) leave zeroed layers.
 * @param {({width:number,height:number,data:ArrayLike<number>}|null)[]} rasters
 * @param {number} c elements per texel (1 for packed RGBA4 Uint16, 4 for RGBA8 bytes)
 * @param {{width?:number, height?:number}} [size] layer size (default: the largest raster)
 * @returns {{width:number, height:number, depth:number, data:Uint8Array|Uint16Array, scale:[number, number][]}}
 *   scale: per layer, the raster's share of the layer (uv multiplier)
 */
export function composeLayers(rasters, c, size = {}) {
  const present = rasters.filter(Boolean);
  const W = size.width ?? Math.max(...present.map((r) => r.width));
  const H = size.height ?? Math.max(...present.map((r) => r.height));
  const Ctor = present[0]?.data?.constructor ?? Uint8Array;
  const data = new Ctor(W * H * c * rasters.length);
  const scale = [];
  rasters.forEach((r, k) => {
    if (!r) {
      scale.push([1, 1]);
      return;
    }
    const layer = data.subarray(k * W * H * c, (k + 1) * W * H * c);
    for (let j = 0; j < H; j++) {
      const sj = Math.min(j, r.height - 1);
      const s = sj * r.width * c;
      const o = j * W * c;
      layer.set(r.data.subarray(s, s + r.width * c), o);
      for (let i = r.width; i < W; i++) for (let e = 0; e < c; e++) layer[o + i * c + e] = r.data[s + (r.width - 1) * c + e];
    }
    scale.push([r.width / W, r.height / H]);
  });
  return { width: W, height: H, depth: rasters.length, data, scale };
}
