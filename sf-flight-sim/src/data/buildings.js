// Loader for public/data/buildings.bin (written by tools/data/buildings.py).
//
//   import { loadBuildings } from '../../data/buildings.js';
//   const B = loadBuildings(await ctx.data.binary('buildings.bin'));
//
// Synchronous (≈100–200 ms for the full file: zlib inflate + unpacking); safe to call in a worker.
import { inflateZlib } from './inflate.js';

const Q = 0.1; // coordinate / height quantum in the file (m)

/** Building kind codes (`kind[i]`). */
export const BUILDING_KIND = Object.freeze({
  generic: 0,
  residential: 1,
  commercial: 2, // commercial / office / retail / hotel
  industrial: 3,
  civic: 4, // civic / education / religious / medical
  transport: 5, // transport / airport
  other: 6, // garages, sheds, canopies, …
});

/**
 * @typedef {object} Buildings
 * @property {number} count         number of footprints
 * @property {Float32Array} height  roof height above local ground (m)
 * @property {Float32Array} minHeight  bottom of the extrusion above ground (m; > 0 for building parts
 *                                  such as tower tops / domes, and for skybridges); usually 0
 * @property {Uint32Array} start    first vertex of footprint i in xs/zs
 * @property {Uint16Array} length   vertex count of footprint i (outer ring only, NO closing duplicate)
 * @property {Float32Array} xs      vertex x (local m, east)
 * @property {Float32Array} zs      vertex z (local m, south)
 * @property {Float32Array} cx      footprint centroid x (vertex mean, m)
 * @property {Float32Array} cz      footprint centroid z (m)
 * @property {Uint8Array} kind      see BUILDING_KIND
 * @property {Uint8Array} roof      roof colour, sRGB, 3 bytes per building (r, g, b)
 * @property {Uint32Array} id       stable id (FNV-1a hash of the Overture GERS id)
 * @property {Map<number,string>} names  building index -> name (all parts of a named building carry it)
 * @property {{minX:number,maxX:number,minZ:number,maxZ:number}} bounds  of all vertices
 *
 * WINDING: every ring is COUNTER-CLOCKWISE seen from above (x east, z south, looking down −Y), i.e.
 * the signed area ½·Σ(x_i·z_{i+1} − x_{i+1}·z_i) is NEGATIVE, and the interior lies to the LEFT of
 * each edge when walking the ring. Outward wall normal of edge i → i+1 (i+1 wraps to 0):
 *     n = normalize( −(z_{i+1} − z_i), 0, x_{i+1} − x_i )
 * so the wall quad triangles (v_i@bottom, v_{i+1}@bottom, v_{i+1}@top) and
 * (v_i@bottom, v_{i+1}@top, v_i@top) are front-facing (counter-clockwise) seen from outside.
 * For roofs, THREE.ShapeUtils.triangulateShape([Vector2(x, −z)…], []) sees a CCW contour.
 */

/**
 * Parses buildings.bin.
 * @param {ArrayBuffer|Uint8Array} buffer
 * @returns {Buildings}
 */
export function loadBuildings(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const hv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  if (magic !== 'SFBL') throw new Error(`buildings.bin: bad magic "${magic}"`);
  const version = hv.getUint32(4, true);
  if (version !== 1) throw new Error(`buildings.bin: unsupported version ${version}`);
  const N = hv.getUint32(8, true);
  const V = hv.getUint32(12, true);
  const K = hv.getUint32(16, true);
  const rawBytes = hv.getUint32(20, true);
  const zBytes = hv.getUint32(24, true);
  const raw = inflateZlib(bytes.subarray(32, 32 + zBytes), rawBytes);
  if (raw.length !== rawBytes) throw new Error('buildings.bin: payload size mismatch');
  const dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  let o = 0;

  // Byte-plane un-shuffle: element j's byte b lives at planeStart + b * n + j.
  const u16 = (n) => {
    const out = new Uint16Array(n);
    for (let j = 0; j < n; j++) out[j] = raw[o + j] | (raw[o + n + j] << 8);
    o += 2 * n;
    return out;
  };
  const i16 = (n) => {
    const out = new Int16Array(n);
    for (let j = 0; j < n; j++) out[j] = (raw[o + j] | (raw[o + n + j] << 8)) << 16 >> 16;
    o += 2 * n;
    return out;
  };
  const u32 = (n) => {
    const out = new Uint32Array(n);
    for (let j = 0; j < n; j++) {
      out[j] = (raw[o + j] | (raw[o + n + j] << 8) | (raw[o + 2 * n + j] << 16) | (raw[o + 3 * n + j] << 24)) >>> 0;
    }
    o += 4 * n;
    return out;
  };
  const i32 = (n) => {
    const out = new Int32Array(n);
    for (let j = 0; j < n; j++) {
      out[j] = raw[o + j] | (raw[o + n + j] << 8) | (raw[o + 2 * n + j] << 16) | (raw[o + 3 * n + j] << 24);
    }
    o += 4 * n;
    return out;
  };
  const u8 = (n) => {
    const out = raw.slice(o, o + n);
    o += n;
    return out;
  };

  const bounds = {
    minX: dv.getFloat32(0, true),
    maxX: dv.getFloat32(4, true),
    minZ: dv.getFloat32(8, true),
    maxZ: dv.getFloat32(12, true),
  };
  o = 16;
  const dcx = i32(N);
  const dcz = i32(N);
  const length = u16(N);
  const hq = u16(N);
  const mq = u16(N);
  const kind = u8(N);
  const roof = u8(3 * N);
  const id = u32(N);
  const dx = i16(V);
  const dz = i16(V);
  const nameIdx = u32(K);
  const nameLen = dv.getUint32(o, true);
  o += 4;
  const nameList = JSON.parse(new TextDecoder().decode(raw.subarray(o, o + nameLen)));

  const cx = new Float32Array(N);
  const cz = new Float32Array(N);
  const height = new Float32Array(N);
  const minHeight = new Float32Array(N);
  const start = new Uint32Array(N);
  const xs = new Float32Array(V);
  const zs = new Float32Array(V);
  let qx = 0;
  let qz = 0;
  let v = 0;
  for (let i = 0; i < N; i++) {
    qx += dcx[i];
    qz += dcz[i];
    cx[i] = qx * Q;
    cz[i] = qz * Q;
    height[i] = hq[i] * Q;
    minHeight[i] = mq[i] * Q;
    start[i] = v;
    for (let k = length[i]; k > 0; k--, v++) {
      xs[v] = (qx + dx[v]) * Q;
      zs[v] = (qz + dz[v]) * Q;
    }
  }
  if (v !== V) throw new Error('buildings.bin: vertex count mismatch');
  const names = new Map();
  for (let k = 0; k < K; k++) names.set(nameIdx[k], nameList[k]);
  return { count: N, height, minHeight, start, length, xs, zs, cx, cz, kind, roof, id, names, bounds };
}
