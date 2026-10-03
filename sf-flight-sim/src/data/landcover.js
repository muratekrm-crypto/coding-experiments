// Land-cover raster loader (public/data/landcover.png = WORLD @ ~20 m, landcover-hi.png = HI @ ~10 m).
//
// RGBA, each channel a coverage FRACTION 0..255 of the texel:
//   R = open water (sea from the real coastline + lakes/ponds/salt ponds; SFO and Bay fill are land)
//   G = tree cover (ESA WorldCover 2021 class 10)
//   B = built-up (WorldCover 50 + Overture developed land use)
//   A = grass / shrub / park / golf
// with G + B + A <= 1 - R. Raster convention: row 0 = north edge (minZ), column 0 = west edge
// (minX), texel centres at +0.5. Alpha carries data, so the PNG is decoded by ./png.js (never via a
// 2D canvas, which premultiplies). Bounds come from the PNG's 'sfsim' tEXt chunk (fallback: the
// .json sidecar / WORLD_BOUNDS).

import { WORLD_BOUNDS } from '../core/geo.js';
import { loadBinary, loadJSON } from '../core/data.js';
import { decodePNG } from './png.js';

/**
 * @typedef {{water:number, tree:number, built:number, grass:number}} LandcoverSample
 * @typedef {object} Landcover
 * @property {number} width
 * @property {number} height
 * @property {Uint8Array} data RGBA bytes, row 0 = north
 * @property {{minX:number,maxX:number,minZ:number,maxZ:number}} bounds local meters
 * @property {object} meta  JSON metadata (latlon, pixel sizes, sources)
 * @property {(x:number, z:number, out?:LandcoverSample) => LandcoverSample} sample bilinear fractions 0..1
 *   (pass `out` to avoid allocating; outside the raster the nearest edge texel is used)
 * @property {(x:number, z:number, threshold?:number) => boolean} isWater water fraction >= threshold (0.5)
 * @property {(x:number, z:number, channel:0|1|2|3) => number} channel bilinear single channel 0..1
 */

/**
 * Loads a land-cover raster.
 * @param {string|ArrayBuffer|Uint8Array|{width:number,height:number,data:ArrayLike<number>}} [src]
 *   a public/data file name (default 'landcover.png'), the PNG bytes, or already-decoded RGBA pixels
 * @param {{bounds?:object, meta?:object}} [opts] override bounds/metadata
 * @returns {Promise<Landcover>}
 */
export async function loadLandcover(src = 'landcover.png', opts = {}) {
  let width, height, data, meta = opts.meta ?? null;
  if (typeof src === 'string') {
    const buf = await loadBinary(src);
    ({ width, height, data, meta } = await fromPNG(buf, meta));
    if (!meta) meta = await loadJSON(src.replace(/\.png$/, '.json')).catch(() => null);
  } else if (src instanceof ArrayBuffer || ArrayBuffer.isView(src)) {
    const bytes = src instanceof ArrayBuffer ? new Uint8Array(src) : new Uint8Array(src.buffer, src.byteOffset, src.byteLength);
    ({ width, height, data, meta } = await fromPNG(bytes, meta));
  } else if (src && src.data && src.width) {
    ({ width, height } = src);
    data = src.data instanceof Uint8Array ? src.data : new Uint8Array(src.data);
  } else {
    throw new Error('loadLandcover: unsupported source');
  }
  const bounds = { ...(opts.bounds ?? meta?.bounds ?? WORLD_BOUNDS) };
  return createLandcover({ width, height, data, bounds, meta: meta ?? { bounds } });
}

async function fromPNG(bytes, meta) {
  const png = await decodePNG(bytes);
  let m = meta;
  if (!m && png.text.sfsim) {
    try {
      m = JSON.parse(png.text.sfsim);
    } catch {
      m = null;
    }
  }
  return { width: png.width, height: png.height, data: png.data, meta: m };
}

/**
 * Wraps raw RGBA landcover pixels with samplers (exported for tests / custom rasters).
 * @returns {Landcover}
 */
export function createLandcover({ width, height, data, bounds, meta = null }) {
  const { minX, maxX, minZ, maxZ } = bounds;
  const sx = width / (maxX - minX);
  const sz = height / (maxZ - minZ);
  const inv = 1 / 255;

  // bilinear weights of the last lookup (shared scratch: samplers are synchronous)
  let i00 = 0, i10 = 0, i01 = 0, i11 = 0, w00 = 0, w10 = 0, w01 = 0, w11 = 0;
  function locate(x, z) {
    let fx = (x - minX) * sx - 0.5;
    let fz = (z - minZ) * sz - 0.5;
    if (!(fx > 0)) fx = 0; // also catches NaN
    else if (fx > width - 1) fx = width - 1;
    if (!(fz > 0)) fz = 0;
    else if (fz > height - 1) fz = height - 1;
    const x0 = Math.min(fx | 0, width - 2 < 0 ? 0 : width - 2);
    const z0 = Math.min(fz | 0, height - 2 < 0 ? 0 : height - 2);
    const tx = fx - x0;
    const tz = fz - z0;
    const x1 = Math.min(x0 + 1, width - 1);
    const z1 = Math.min(z0 + 1, height - 1);
    i00 = (z0 * width + x0) * 4;
    i10 = (z0 * width + x1) * 4;
    i01 = (z1 * width + x0) * 4;
    i11 = (z1 * width + x1) * 4;
    w00 = (1 - tx) * (1 - tz) * inv;
    w10 = tx * (1 - tz) * inv;
    w01 = (1 - tx) * tz * inv;
    w11 = tx * tz * inv;
  }
  const ch = (c) => data[i00 + c] * w00 + data[i10 + c] * w10 + data[i01 + c] * w01 + data[i11 + c] * w11;

  return {
    width,
    height,
    data,
    bounds: Object.freeze({ minX, maxX, minZ, maxZ }),
    meta,
    sample(x, z, out = { water: 0, tree: 0, built: 0, grass: 0 }) {
      locate(x, z);
      out.water = ch(0);
      out.tree = ch(1);
      out.built = ch(2);
      out.grass = ch(3);
      return out;
    },
    channel(x, z, c) {
      locate(x, z);
      return ch(c);
    },
    isWater(x, z, threshold = 0.5) {
      locate(x, z);
      return ch(0) >= threshold;
    },
  };
}
