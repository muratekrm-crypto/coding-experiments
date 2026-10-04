// Road network loader (public/data/roads.bin, built by tools/data/roads.py from Overture Maps).
//
// Usage:  const roads = loadRoads(await ctx.data.binary('roads.bin'));   // synchronous decode, ~40 ms idle (up to ~0.1 s on a busy core)
//
// Content: motorway … tertiary everywhere in WORLD_BOUNDS; residential and main service roads
// (no driveways / parking aisles) inside San Francisco. Each polyline has uniform attributes
// (Overture segments are split where bridge / tunnel / level / one-way change). Vertices lie on a
// global 0.25 m grid, so connected polylines share bit-identical end points (build a graph by
// matching endpoint coordinates). Polylines are sorted along a Morton curve (spatially coherent).

/**
 * @typedef {object} Roads
 * @property {number} count
 * @property {Uint8Array} cls       0 motorway, 1 trunk, 2 primary, 3 secondary, 4 tertiary, 5 residential, 6 service
 * @property {Uint8Array} isBridge  1 if the polyline is on a bridge / viaduct
 * @property {Uint8Array} isTunnel  1 if in a tunnel
 * @property {Uint8Array} isLink    1 for ramps / slip roads
 * @property {Int8Array} level      Overture z-order level (0 ground, 1 above, -1 below)
 * @property {Uint8Array} lanes     lanes of this carriageway: one-way -> lanes in the travel direction (Bay Bridge
 *                                   decks 5, Golden Gate 3, ...); two-way -> both directions together (even)
 * @property {Uint8Array} oneway    0 two-way, 1 one-way along the polyline (start -> end), 2 one-way against it
 * @property {Uint32Array} start    first vertex index of polyline i in xs/zs
 * @property {Uint32Array} length   vertex count of polyline i (>= 2)
 * @property {Float32Array} xs      vertex x (east, m)
 * @property {Float32Array} zs      vertex z (south, m)
 * @property {Uint32Array} nameId   index into nameTable + 1 (0 = unnamed)
 * @property {string[]} nameTable   unique street names
 * @property {Array<string|null> & {get(i:number):string|undefined, has(i:number):boolean}} names
 *   per-polyline name (null if unnamed); also usable like a Map via get()/has()
 * @property {{minX:number,maxX:number,minZ:number,maxZ:number}} bounds
 * @property {number} vertexCount
 */

export const ROAD_CLASSES = Object.freeze(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'service']);

const MAGIC = 0x44524653; // 'SFRD'

/**
 * Decodes roads.bin.
 * @param {ArrayBuffer|Uint8Array} buffer
 * @returns {Roads}
 */
export function loadRoads(buffer) {
  // plain Uint8Array view (a Node Buffer's slice() would share memory instead of copying)
  const bytes = ArrayBuffer.isView(buffer) ? new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength) : new Uint8Array(buffer);
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (dv.getUint32(0, true) !== MAGIC) throw new Error('roads.bin: bad magic');
  const version = dv.getUint32(4, true);
  if (version !== 1) throw new Error(`roads.bin: unsupported version ${version}`);
  const count = dv.getUint32(8, true);
  const vertexCount = dv.getUint32(12, true);
  const quantum = dv.getFloat32(16, true);
  const [offCls, offFl, offLv, offLn, offLen, offC, offNid, offNt] = Array.from({ length: 8 }, (_, i) => dv.getUint32(20 + i * 4, true));

  const cls = bytes.slice(offCls, offCls + count);
  const fl = bytes.subarray(offFl, offFl + count);
  const level = new Int8Array(bytes.slice(offLv, offLv + count).buffer);
  const lanes = bytes.slice(offLn, offLn + count);
  const isBridge = new Uint8Array(count);
  const isTunnel = new Uint8Array(count);
  const isLink = new Uint8Array(count);
  const oneway = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const f = fl[i];
    isBridge[i] = f & 1;
    isTunnel[i] = (f >> 1) & 1;
    isLink[i] = (f >> 2) & 1;
    oneway[i] = (f >> 3) & 3;
  }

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

  const start = new Uint32Array(count);
  const length = new Uint32Array(count);
  p = offLen;
  for (let i = 0, s = 0; i < count; i++) {
    const n = vu();
    length[i] = n;
    start[i] = s;
    s += n;
  }
  const xs = new Float32Array(vertexCount);
  const zs = new Float32Array(vertexCount);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  p = offC;
  let fx = 0, fz = 0;
  for (let i = 0; i < count; i++) {
    fx += vs();
    fz += vs();
    let qx = fx, qz = fz;
    const s0 = start[i];
    for (let k = 0; k < length[i]; k++) {
      if (k > 0) {
        qx += vs();
        qz += vs();
      }
      const x = qx * quantum, z = qz * quantum;
      xs[s0 + k] = x;
      zs[s0 + k] = z;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
  }

  const nameId = new Uint32Array(count);
  p = offNid;
  for (let i = 0; i < count; i++) nameId[i] = vu();
  p = offNt;
  const nNames = vu();
  const nameTable = new Array(nNames);
  const dec = new TextDecoder();
  for (let k = 0, idx = 0; k < nNames; k++) {
    idx += vu();
    const len = vu();
    nameTable[idx] = dec.decode(bytes.subarray(p, p + len));
    p += len;
  }
  const names = new Array(count);
  for (let i = 0; i < count; i++) names[i] = nameId[i] ? nameTable[nameId[i] - 1] : null;
  Object.defineProperties(names, {
    get: { value: (i) => names[i] ?? undefined },
    has: { value: (i) => names[i] != null },
  });

  return {
    count,
    vertexCount,
    cls,
    isBridge,
    isTunnel,
    isLink,
    level,
    lanes,
    oneway,
    start,
    length,
    xs,
    zs,
    nameId,
    nameTable,
    names,
    bounds: Object.freeze({ minX, maxX, minZ, maxZ }),
  };
}

/** Typical paved width in meters of polyline i (lanes x 3.4 m, plus shoulders on freeways). */
export function roadWidth(roads, i) {
  const lanes = roads.lanes[i] || 2;
  const c = roads.cls[i];
  return lanes * (c <= 1 ? 3.6 : 3.3) + (c === 0 ? 3 : 0);
}
