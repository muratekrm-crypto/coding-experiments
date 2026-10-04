// Building footprints loader (public/data/buildings.bin, built by tools/data/buildings.py from Overture Maps).
//
// Usage:  const b = loadBuildings(await ctx.data.binary('buildings.bin'));
//   synchronous decode: ~0.2 s on an idle desktop core, up to ~1 s on a busy/slow one -> call it in a
//   Web Worker (the city system does) rather than on the main thread during init.
//
// Coverage: every building in the City & County of San Francisco and at SFO / OAK; elsewhere in
// WORLD_BOUNDS every building >= 15 m tall or >= 800 m2 plus a distance-graded sample of the ordinary
// houses (about half of them next to SF / SFO / OAK, easing to ~10 % in the far suburbs). Bridges,
// towers, cranes, Sutro Tower, underground structures and duplicate footprints are excluded. Buildings are sorted along a Morton (Z-order) curve, so
// index ranges are spatially coherent.
//
// WINDING (consistent for every building): the outer ring (holes dropped, no closing duplicate) is
// COUNTER-CLOCKWISE in a north-up map view (x east = right, north = -z = up). In the x/z frame
// that means the signed shoelace area   A = ½ Σ (x[i]·z[i+1] − x[i+1]·z[i])   is NEGATIVE (the loader
// reports `area` = −A > 0). For the edge i → i+1 with d = (dx, dz):
//   outward wall normal  n = (−dz, 0, dx) / |d|        (world space, y up)
// so a wall quad (p[i], p[i+1], p[i+1]+up, p[i]+up) is front-facing outward with three's default
// CCW front faces, and roof triangles taken in ring order face +Y.

/**
 * @typedef {object} Buildings
 * @property {number} count
 * @property {Float32Array} height     top of the building above local ground, meters
 * @property {Float32Array} minHeight  bottom of the building above ground (0 for most; > 0 for skybridges etc.)
 * @property {Uint32Array} start       first vertex index of building i in xs/zs
 * @property {Uint16Array} length      outer-ring vertex count (>= 3, no closing duplicate)
 * @property {Float32Array} xs         vertex x (east, m, local frame)
 * @property {Float32Array} zs         vertex z (south, m)
 * @property {Float32Array} cx         area centroid x
 * @property {Float32Array} cz         area centroid z
 * @property {Float32Array} area       footprint area m² (> 0)
 * @property {Uint8Array} kind         0 generic, 1 residential, 2 commercial/office, 3 industrial, 4 civic,
 *                                     5 transport/airport, 6 other (sheds, garages, canopies)
 * @property {Uint8Array} roof         sRGB roof colour, 3 bytes per building (sampled from the imagery)
 * @property {Uint32Array} id          stable 32-bit hash of the Overture GERS id
 * @property {Map<number,string>} names building index -> name ("Salesforce Tower")
 * @property {{minX:number,maxX:number,minZ:number,maxZ:number}} bounds
 * @property {number} vertexCount
 */

export const BUILDING_KINDS = Object.freeze(['generic', 'residential', 'commercial', 'industrial', 'civic', 'transport', 'other']);

const MAGIC = 0x4c424653; // 'SFBL' little-endian

/**
 * Decodes buildings.bin.
 * @param {ArrayBuffer|Uint8Array} buffer
 * @returns {Buildings}
 */
export function loadBuildings(buffer) {
  // plain Uint8Array view (a Node Buffer's slice() would share memory instead of copying)
  const bytes = ArrayBuffer.isView(buffer) ? new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength) : new Uint8Array(buffer);
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (dv.getUint32(0, true) !== MAGIC) throw new Error('buildings.bin: bad magic');
  const version = dv.getUint32(4, true);
  if (version !== 1) throw new Error(`buildings.bin: unsupported version ${version}`);
  const count = dv.getUint32(8, true);
  const vertexCount = dv.getUint32(12, true);
  const quantum = dv.getFloat32(16, true);
  const heightScale = dv.getFloat32(20, true);
  const [offH, offK, offR, offId, offMinH, offLen, offC, offN] = Array.from({ length: 8 }, (_, i) => dv.getUint32(28 + i * 4, true));

  const u16 = (off, n) => {
    const out = new Uint16Array(n);
    for (let i = 0; i < n; i++) out[i] = dv.getUint16(off + i * 2, true);
    return out;
  };
  const height = new Float32Array(count);
  const hRaw = u16(offH, count);
  for (let i = 0; i < count; i++) height[i] = hRaw[i] * heightScale;
  const kind = bytes.slice(offK, offK + count);
  const roof = bytes.slice(offR, offR + count * 3);
  const id = new Uint32Array(count);
  for (let i = 0; i < count; i++) id[i] = dv.getUint32(offId + i * 4, true);

  // varint reader
  let p = 0;
  const vu = () => {
    let v = 0, s = 0, b;
    do {
      b = bytes[p++];
      v += (b & 0x7f) * 2 ** s;
      s += 7;
    } while (b & 0x80);
    return v;
  };
  const vs = () => {
    const u = vu();
    return u % 2 ? -(u + 1) / 2 : u / 2;
  };

  const minHeight = new Float32Array(count);
  p = offMinH;
  const nMin = vu();
  for (let k = 0, idx = 0; k < nMin; k++) {
    idx += vu();
    minHeight[idx] = vu() * heightScale;
  }

  const length = new Uint16Array(count);
  const start = new Uint32Array(count);
  p = offLen;
  for (let i = 0, s = 0; i < count; i++) {
    const n = vu();
    length[i] = n;
    start[i] = s;
    s += n;
  }

  const xs = new Float32Array(vertexCount);
  const zs = new Float32Array(vertexCount);
  const cx = new Float32Array(count);
  const cz = new Float32Array(count);
  const area = new Float32Array(count);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  p = offC;
  let fx = 0, fz = 0; // previous building's first vertex (quantised)
  for (let i = 0; i < count; i++) {
    const n = length[i];
    const s0 = start[i];
    fx += vs();
    fz += vs();
    let qx = fx, qz = fz;
    xs[s0] = qx * quantum;
    zs[s0] = qz * quantum;
    for (let k = 1; k < n; k++) {
      qx += vs();
      qz += vs();
      xs[s0 + k] = qx * quantum;
      zs[s0 + k] = qz * quantum;
    }
    // area centroid relative to the first vertex (precision)
    const ox = xs[s0], oz = zs[s0];
    let a2 = 0, sx = 0, sz = 0;
    for (let k = 0; k < n; k++) {
      const x0 = xs[s0 + k] - ox, z0 = zs[s0 + k] - oz;
      const k1 = k + 1 === n ? s0 : s0 + k + 1;
      const x1 = xs[k1] - ox, z1 = zs[k1] - oz;
      const c = x0 * z1 - x1 * z0;
      a2 += c;
      sx += (x0 + x1) * c;
      sz += (z0 + z1) * c;
      const X = xs[s0 + k], Z = zs[s0 + k];
      if (X < minX) minX = X;
      if (X > maxX) maxX = X;
      if (Z < minZ) minZ = Z;
      if (Z > maxZ) maxZ = Z;
    }
    if (Math.abs(a2) > 1e-6) {
      cx[i] = ox + sx / (3 * a2);
      cz[i] = oz + sz / (3 * a2);
    } else {
      let mx = 0, mz = 0;
      for (let k = 0; k < n; k++) {
        mx += xs[s0 + k];
        mz += zs[s0 + k];
      }
      cx[i] = mx / n;
      cz[i] = mz / n;
    }
    area[i] = Math.abs(a2) / 2;
  }

  const names = new Map();
  p = offN;
  const nNames = vu();
  const dec = new TextDecoder();
  for (let k = 0, idx = 0; k < nNames; k++) {
    idx += vu();
    const len = vu();
    names.set(idx, dec.decode(bytes.subarray(p, p + len)));
    p += len;
  }

  return {
    count,
    vertexCount,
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
    roof,
    id,
    names,
    bounds: Object.freeze({ minX, maxX, minZ, maxZ }),
  };
}

/**
 * Index of the named building whose name matches (case-insensitive substring), or -1.
 * @param {Buildings} b
 * @param {string} name
 */
export function findBuilding(b, name) {
  const q = name.toLowerCase();
  for (const [i, n] of b.names) if (n.toLowerCase().includes(q)) return i;
  return -1;
}
