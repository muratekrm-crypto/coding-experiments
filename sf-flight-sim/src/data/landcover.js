// Loader for public/data/landcover.png (+ landcover-hi.png), written by tools/data/landcover.py.
//
//   import { loadLandcover } from '../../data/landcover.js';
//   const lc = loadLandcover(await ctx.data.binary('landcover.png'));            // exact (recommended)
//   lc.sample(x, z, out);  lc.isWater(x, z);
//
// The PNG's ALPHA channel carries data (grass fraction), so decode the file bytes (ArrayBuffer from
// ctx.data.binary) — the browser's canvas path (ctx.data.pixels) premultiplies alpha and destroys
// R/G/B wherever grass = 0. {width, height, data} objects are still accepted for convenience.
// For GPU use: new THREE.DataTexture(lc.data, lc.width, lc.height, THREE.RGBAFormat) with
// NoColorSpace, flipY = false (row 0 = north), LinearFilter.
import { WORLD_BOUNDS, HI_BOUNDS } from '../core/geo.js';
import { decodePNG } from './png.js';

/**
 * @typedef {object} Landcover
 * @property {number} width
 * @property {number} height
 * @property {Uint8Array} data  RGBA8, row 0 = NORTH edge (minZ), column 0 = WEST edge (minX)
 * @property {{minX:number,maxX:number,minZ:number,maxZ:number}} bounds  local meters
 * @property {(x:number, z:number, out?:object) => {water:number, tree:number, built:number, grass:number}} sample
 *   bilinear coverage fractions 0..1 at local (x, z); texel centres at +0.5; clamps at the edges.
 *   Zero-allocation when `out` is passed.
 * @property {(x:number, z:number) => boolean} isWater  water fraction ≥ 0.5 (bilinear): follows the
 *   real shoreline to ~1–2 m. Outside the bounds the edge texels are used (Pacific to the west).
 */

/**
 * @param {ArrayBuffer|Uint8Array|{width:number,height:number,data:ArrayLike<number>}} src
 *   PNG bytes (preferred) or already-decoded RGBA pixels.
 * @param {{bounds?:{minX:number,maxX:number,minZ:number,maxZ:number}}} [opts] bounds of the raster;
 *   defaults to WORLD_BOUNDS, or HI_BOUNDS when the raster is the 10 m landcover-hi.png (auto-detected
 *   from its size 1677 x 2886).
 * @returns {Landcover}
 */
export function loadLandcover(src, opts = {}) {
  let img;
  if (src instanceof ArrayBuffer || ArrayBuffer.isView(src)) {
    img = decodePNG(src instanceof ArrayBuffer ? new Uint8Array(src) : new Uint8Array(src.buffer, src.byteOffset, src.byteLength));
  } else if (src && src.width && src.data) {
    img = { width: src.width, height: src.height, data: src.data instanceof Uint8Array ? src.data : new Uint8Array(src.data) };
  } else {
    throw new Error('loadLandcover: expected PNG bytes or {width, height, data}');
  }
  const { width: W, height: H, data } = img;
  const bounds = opts.bounds ?? (W === 1677 && H === 2886 ? HI_BOUNDS : WORLD_BOUNDS);
  const sx = W / (bounds.maxX - bounds.minX);
  const sz = H / (bounds.maxZ - bounds.minZ);
  const inv = 1 / 255;
  const tmp = { water: 0, tree: 0, built: 0, grass: 0 };

  function sample(x, z, out = { water: 0, tree: 0, built: 0, grass: 0 }) {
    let fx = (x - bounds.minX) * sx - 0.5;
    let fz = (z - bounds.minZ) * sz - 0.5;
    if (fx < 0) fx = 0;
    else if (fx > W - 1) fx = W - 1;
    if (fz < 0) fz = 0;
    else if (fz > H - 1) fz = H - 1;
    const x0 = Math.min(fx | 0, W - 2);
    const z0 = Math.min(fz | 0, H - 2);
    const tx = fx - x0;
    const tz = fz - z0;
    const i00 = (z0 * W + x0) * 4;
    const i10 = i00 + 4;
    const i01 = i00 + W * 4;
    const i11 = i01 + 4;
    const w00 = (1 - tx) * (1 - tz);
    const w10 = tx * (1 - tz);
    const w01 = (1 - tx) * tz;
    const w11 = tx * tz;
    out.water = (data[i00] * w00 + data[i10] * w10 + data[i01] * w01 + data[i11] * w11) * inv;
    out.tree = (data[i00 + 1] * w00 + data[i10 + 1] * w10 + data[i01 + 1] * w01 + data[i11 + 1] * w11) * inv;
    out.built = (data[i00 + 2] * w00 + data[i10 + 2] * w10 + data[i01 + 2] * w01 + data[i11 + 2] * w11) * inv;
    out.grass = (data[i00 + 3] * w00 + data[i10 + 3] * w10 + data[i01 + 3] * w01 + data[i11 + 3] * w11) * inv;
    return out;
  }

  function isWater(x, z) {
    return sample(x, z, tmp).water >= 0.5;
  }

  return { width: W, height: H, data, bounds, sample, isWater };
}
