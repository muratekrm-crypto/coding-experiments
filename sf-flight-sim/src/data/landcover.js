// Loader for public/data/landcover.png — land-cover raster over WORLD_BOUNDS.
//
//   const lc = await loadLandcover(ctx.dataUrl('landcover.png'));
//   lc.sample(x, z)        -> { water, vegetation, urban } in 0..1 (bilinear)
//   new THREE.DataTexture(lc.data, lc.width, lc.height, THREE.RGBAFormat)  // row 0 = NORTH:
//       with flipY = false, texture v = 0 is the north edge (minZ): v = (z - minZ) / depth.
//
// Channels: R = water (1 = open water: ocean, Bay, lakes, reservoirs, rivers, salt ponds),
// G = vegetation/park intensity, B = urban/developed intensity, A = 255.
// Layout: row 0 = north edge (minZ), column 0 = west edge (minX). Pixel (i, j) covers
// x ∈ [minX + i·dx, minX + (i+1)·dx], z ∈ [minZ + j·dz, minZ + (j+1)·dz]; texel centres at +0.5
// (the same convention as a GPU texture stretched over the bounds).

import { WORLD_BOUNDS } from '../core/geo.js';
import { readBinary } from './io.js';
import { decodePNG } from './png.js';

/**
 * @typedef {Object} LandcoverSample
 * @property {number} water       0..1
 * @property {number} vegetation  0..1
 * @property {number} urban       0..1
 */

/**
 * @typedef {Object} Landcover
 * @property {number} width   pixels (2048)
 * @property {number} height  pixels
 * @property {Uint8ClampedArray} data  RGBA8, row 0 = north edge
 * @property {{minX:number,maxX:number,minZ:number,maxZ:number}} bounds  local metres (= WORLD_BOUNDS)
 * @property {(x:number, z:number, out?:LandcoverSample) => LandcoverSample} sample
 *   Bilinear sample at local (x, z); outside the bounds the edge texels are clamped. Pass `out` to avoid allocation.
 * @property {(x:number, z:number, channel:0|1|2) => number} sampleChannel  one channel, 0..1 (0 = R water, 1 = G, 2 = B)
 * @property {(x:number, z:number) => boolean} isWater  water > 0.5
 */

/**
 * Load and decode landcover.png.
 * @param {import('./io.js').DataSource} src URL (e.g. `ctx.dataUrl('landcover.png')`), ArrayBuffer, Response, Blob…
 * @param {{ bounds?: {minX:number,maxX:number,minZ:number,maxZ:number} }} [opts]
 * @returns {Promise<Landcover>}
 */
export async function loadLandcover(src, opts = {}) {
  const buf = await readBinary(src);
  const img = await decodePNG(buf);
  return createLandcover(img.width, img.height, img.data, opts.bounds ?? WORLD_BOUNDS);
}

/**
 * Wrap an RGBA landcover raster with sampling helpers.
 * @param {number} width
 * @param {number} height
 * @param {Uint8ClampedArray} data RGBA8, row 0 = north
 * @param {{minX:number,maxX:number,minZ:number,maxZ:number}} [bounds]
 * @returns {Landcover}
 */
export function createLandcover(width, height, data, bounds = WORLD_BOUNDS) {
  const b = { minX: bounds.minX, maxX: bounds.maxX, minZ: bounds.minZ, maxZ: bounds.maxZ };
  const sx = width / (b.maxX - b.minX);
  const sz = height / (b.maxZ - b.minZ);
  const inv = 1 / 255;

  // Bilinear setup shared by the samplers (module-level scratch, single-threaded JS).
  let i00 = 0, i10 = 0, i01 = 0, i11 = 0, tx = 0, tz = 0;
  function setup(x, z) {
    let fx = (x - b.minX) * sx - 0.5;
    let fz = (z - b.minZ) * sz - 0.5;
    if (fx < 0) fx = 0; else if (fx > width - 1) fx = width - 1;
    if (fz < 0) fz = 0; else if (fz > height - 1) fz = height - 1;
    const x0 = Math.floor(fx), z0 = Math.floor(fz);
    const x1 = x0 < width - 1 ? x0 + 1 : x0;
    const z1 = z0 < height - 1 ? z0 + 1 : z0;
    tx = fx - x0;
    tz = fz - z0;
    i00 = (z0 * width + x0) * 4;
    i10 = (z0 * width + x1) * 4;
    i01 = (z1 * width + x0) * 4;
    i11 = (z1 * width + x1) * 4;
  }
  function ch(c) {
    const a = data[i00 + c] + (data[i10 + c] - data[i00 + c]) * tx;
    const d = data[i01 + c] + (data[i11 + c] - data[i01 + c]) * tx;
    return (a + (d - a) * tz) * inv;
  }

  return {
    width,
    height,
    data,
    bounds: b,
    sample(x, z, out = { water: 0, vegetation: 0, urban: 0 }) {
      setup(x, z);
      out.water = ch(0);
      out.vegetation = ch(1);
      out.urban = ch(2);
      return out;
    },
    sampleChannel(x, z, channel) {
      setup(x, z);
      return ch(channel);
    },
    isWater(x, z) {
      setup(x, z);
      return ch(0) > 0.5;
    },
  };
}
