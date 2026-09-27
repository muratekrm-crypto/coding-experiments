// Loader for public/data/buildings.bin — building footprints + heights (Overture Maps).
//
//   const b = await loadBuildings(ctx.dataUrl('buildings.bin'));
//   for (let i = 0; i < b.count; i++) {
//     const s = b.start[i], n = b.length[i];
//     for (let k = 0; k < n; k++) { const x = b.xs[s + k], z = b.zs[s + k]; ... }
//     // walls from minHeight[i] to height[i] (metres above local ground)
//   }
//
// Winding: each footprint is ONLY its outer ring (holes dropped), with NO closing duplicate vertex,
// ordered COUNTER-CLOCKWISE SEEN FROM ABOVE with north up (same as GeoJSON/RFC 7946 exterior rings in
// lon/lat). In world (x, z) coordinates that means a NEGATIVE signed area
// Σ (x_i·z_{i+1} − x_{i+1}·z_i) < 0, and the outward horizontal wall normal of edge i → i+1 is
// normalize(−(z_{i+1} − z_i), x_{i+1} − x_i).
// (For THREE.Shape in (x, −z) the ring is CCW, i.e. THREE.ShapeUtils.isClockWise() === false.)
//
// Buildings are sorted by 1 km tiles (row-major from the NW corner of WORLD_BOUNDS) and Morton order
// inside a tile, so consecutive indices are spatially coherent (easy chunking into merged meshes).
// Bridge structures and Sutro Tower are NOT included (modelled as landmarks).

import { readBinary, inflate } from './io.js';

/** Building kind codes (Uint8Array `kind`). */
export const BUILDING_KIND = Object.freeze({
  GENERIC: 0,
  RESIDENTIAL: 1,
  COMMERCIAL: 2, // commercial / office / retail / hotel
  INDUSTRIAL: 3,
  CIVIC: 4, // civic / education / religious / medical
  TRANSPORT: 5, // transport / airport (terminals, hangars, parking)
  OTHER: 6, // sheds, garages, agricultural, ...
});

/**
 * @typedef {Object} Buildings
 * @property {number} count
 * @property {Float32Array} height     metres above ground (top of the building, roof included)
 * @property {Float32Array} minHeight  metres above ground where the walls start (usually 0)
 * @property {Uint32Array} start       index of the first vertex in xs/zs
 * @property {Uint16Array} length      outer-ring vertex count (≥ 3, no closing duplicate)
 * @property {Float32Array} xs         vertex x (local metres, east)
 * @property {Float32Array} zs         vertex z (local metres, south)
 * @property {Float32Array} cx         footprint area centroid x
 * @property {Float32Array} cz         footprint area centroid z
 * @property {Float32Array} area       footprint area (m²)
 * @property {Uint8Array} kind         see BUILDING_KIND
 * @property {Map<number, string>} names  index → name, for the buildings that have one
 * @property {{minX:number,maxX:number,minZ:number,maxZ:number}} bounds  of all vertices
 */

/**
 * Load and decode buildings.bin (format documented in tools/data/build_buildings.py).
 * @param {import('./io.js').DataSource} src URL (e.g. `ctx.dataUrl('buildings.bin')`), ArrayBuffer, Response, Blob…
 * @returns {Promise<Buildings>}
 */
export async function loadBuildings(src) {
  const buf = await readBinary(src);
  const dv = new DataView(buf);
  const magic = String.fromCharCode(...new Uint8Array(buf, 0, 4));
  if (magic !== 'SFBL') throw new Error('loadBuildings: bad magic ' + magic);
  const version = dv.getUint16(4, true);
  if (version !== 1) throw new Error('loadBuildings: unsupported version ' + version);
  const flags = dv.getUint16(6, true);
  const count = dv.getUint32(8, true);
  const total = dv.getUint32(12, true);
  const quant = dv.getFloat32(16, true);
  const ox = dv.getFloat32(20, true);
  const oz = dv.getFloat32(24, true);
  const payloadLen = dv.getUint32(28, true);
  const namesLen = dv.getUint32(32, true);

  let payload = new Uint8Array(buf, 40, payloadLen);
  if (flags & 1) payload = new Uint8Array(await inflate(payload));
  const pv = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);

  let p = 0;
  const height = new Float32Array(count);
  const minHeight = new Float32Array(count);
  for (let i = 0; i < count; i++, p += 2) height[i] = pv.getUint16(p, true) * 0.1;
  for (let i = 0; i < count; i++, p += 2) minHeight[i] = pv.getUint16(p, true) * 0.1;
  const kind = payload.slice(p, p + count);
  p += count;

  const length = new Uint16Array(count);
  const start = new Uint32Array(count);
  let s = 0;
  for (let i = 0; i < count; i++) {
    let v = 0, shift = 0, byte;
    do {
      byte = payload[p++];
      v += (byte & 0x7f) * 2 ** shift;
      shift += 7;
    } while (byte & 0x80);
    length[i] = v;
    start[i] = s;
    s += v;
  }
  if (s !== total) throw new Error(`loadBuildings: vertex count mismatch ${s} != ${total}`);

  const xs = new Float32Array(total);
  const zs = new Float32Array(total);
  const cx = new Float32Array(count);
  const cz = new Float32Array(count);
  const area = new Float32Array(count);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;

  // zigzag varint reader
  const next = () => {
    let v = 0, shift = 0, byte;
    do {
      byte = payload[p++];
      v += (byte & 0x7f) * 2 ** shift;
      shift += 7;
    } while (byte & 0x80);
    return v % 2 === 1 ? -(v + 1) / 2 : v / 2;
  };

  let fx = 0, fz = 0; // previous building's first vertex (quantised)
  for (let i = 0; i < count; i++) {
    const st = start[i], n = length[i];
    let qx = fx + next();
    let qz = fz + next();
    fx = qx;
    fz = qz;
    xs[st] = ox + qx * quant;
    zs[st] = oz + qz * quant;
    for (let k = 1; k < n; k++) {
      qx += next();
      qz += next();
      xs[st + k] = ox + qx * quant;
      zs[st + k] = oz + qz * quant;
    }
    // area centroid (relative to first vertex for precision)
    const x0 = xs[st], z0 = zs[st];
    let a2 = 0, sx = 0, sz = 0;
    for (let k = 0; k < n; k++) {
      const ax = xs[st + k] - x0, az = zs[st + k] - z0;
      const k1 = k + 1 < n ? k + 1 : 0;
      const bx = xs[st + k1] - x0, bz = zs[st + k1] - z0;
      const c = ax * bz - bx * az;
      a2 += c;
      sx += (ax + bx) * c;
      sz += (az + bz) * c;
      const X = xs[st + k], Z = zs[st + k];
      if (X < minX) minX = X;
      if (X > maxX) maxX = X;
      if (Z < minZ) minZ = Z;
      if (Z > maxZ) maxZ = Z;
    }
    if (a2 !== 0) {
      cx[i] = x0 + sx / (3 * a2);
      cz[i] = z0 + sz / (3 * a2);
    } else {
      cx[i] = x0;
      cz[i] = z0;
    }
    area[i] = Math.abs(a2) * 0.5;
  }

  const names = new Map();
  if (namesLen > 0) {
    const txt = new TextDecoder().decode(new Uint8Array(buf, 40 + payloadLen, namesLen));
    for (const [i, name] of JSON.parse(txt)) names.set(i, name);
  }

  return {
    count,
    height,
    minHeight,
    start,
    length,
    xs,
    zs,
    cx,
    cz,
    area,
    kind,
    names,
    bounds: { minX, maxX, minZ, maxZ },
  };
}
