// Loader for public/data/roads.bin (written by tools/data/roads.py).
//
//   import { loadRoads, ROAD_CLASS } from '../../data/roads.js';
//   const R = loadRoads(await ctx.data.binary('roads.bin'));
//   for (let i = 0; i < R.count; i++) { const s = R.start[i], n = R.length[i]; … R.xs[s + k], R.zs[s + k] … }
//
// Synchronous (a few ms). Polylines are long merged chains of Overture segments whose attributes
// (class, bridge/tunnel/link flags, level, lanes, name) are uniform along the whole polyline — a
// road that becomes a bridge is split exactly where the bridge starts.
import { inflateZlib } from './inflate.js';

const Q = 0.1;

/** Road class codes (`cls[i]`). */
export const ROAD_CLASS = Object.freeze({
  motorway: 0,
  trunk: 1,
  primary: 2,
  secondary: 3,
  tertiary: 4,
  residential: 5, // residential / living_street / unclassified (San Francisco only)
  service: 6, // San Francisco service roads (no driveways / parking aisles)
});

/**
 * @typedef {object} Roads
 * @property {number} count
 * @property {Uint8Array} cls        see ROAD_CLASS
 * @property {Uint8Array} isBridge   1 = on a bridge / viaduct
 * @property {Uint8Array} isTunnel   1 = in a tunnel
 * @property {Uint8Array} isLink     1 = ramp / slip road (motorway_link …)
 * @property {Uint8Array} oneway     car directionality: 0 = two-way, 1 = one-way in the polyline's
 *                                   vertex order, 2 = one-way against it. The pipeline stores one-way
 *                                   polylines along the traffic direction, so the current file only
 *                                   contains 0 and 1 (2 stays valid for consumers). Motorway / trunk
 *                                   carriageways are one-way polylines, one per direction. Files written
 *                                   before this field existed decode as all 0.
 * @property {Int8Array} level       vertical layer: 0 ground, 1 first overpass level, 2 …, −1 underground
 * @property {Uint8Array} lanes      estimated lanes of THIS polyline's carriageway (dual carriageways —
 *                                   most motorways/trunks — are two one-way polylines)
 * @property {Uint32Array} start     first vertex of polyline i
 * @property {Uint16Array} length    vertex count of polyline i (≥ 2)
 * @property {Float32Array} xs       vertex x (local m, east)
 * @property {Float32Array} zs       vertex z (local m, south)
 * @property {string[]} names        name (or route ref) of polyline i, '' when unnamed
 * @property {{minX:number,maxX:number,minZ:number,maxZ:number}} bounds
 */

/**
 * Parses roads.bin.
 * @param {ArrayBuffer|Uint8Array} buffer
 * @returns {Roads}
 */
export function loadRoads(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const hv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  if (magic !== 'SFRD') throw new Error(`roads.bin: bad magic "${magic}"`);
  const version = hv.getUint32(4, true);
  if (version !== 1) throw new Error(`roads.bin: unsupported version ${version}`);
  const N = hv.getUint32(8, true);
  const V = hv.getUint32(12, true);
  const rawBytes = hv.getUint32(20, true);
  const zBytes = hv.getUint32(24, true);
  const raw = inflateZlib(bytes.subarray(32, 32 + zBytes), rawBytes);
  if (raw.length !== rawBytes) throw new Error('roads.bin: payload size mismatch');
  const dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  const bounds = {
    minX: dv.getFloat32(0, true),
    maxX: dv.getFloat32(4, true),
    minZ: dv.getFloat32(8, true),
    maxZ: dv.getFloat32(12, true),
  };
  let o = 16;
  const bytesN = () => {
    const out = raw.slice(o, o + N);
    o += N;
    return out;
  };
  const cls = bytesN();
  const flags = bytesN();
  const level = new Int8Array(bytesN().buffer);
  const lanes = bytesN();
  const length = new Uint16Array(N);
  for (let j = 0; j < N; j++) length[j] = raw[o + j] | (raw[o + N + j] << 8);
  o += 2 * N;
  const u32 = (n, signed) => {
    const out = signed ? new Int32Array(n) : new Uint32Array(n);
    for (let j = 0; j < n; j++) {
      const v = raw[o + j] | (raw[o + n + j] << 8) | (raw[o + 2 * n + j] << 16) | (raw[o + 3 * n + j] << 24);
      out[j] = signed ? v : v >>> 0;
    }
    o += 4 * n;
    return out;
  };
  const nameIdx = u32(N, false);
  const fx = u32(N, true);
  const fz = u32(N, true);
  const S = V - N;
  const sx = new Int16Array(S);
  for (let j = 0; j < S; j++) sx[j] = raw[o + j] | (raw[o + S + j] << 8);
  o += 2 * S;
  const sz = new Int16Array(S);
  for (let j = 0; j < S; j++) sz[j] = raw[o + j] | (raw[o + S + j] << 8);
  o += 2 * S;
  const nlen = dv.getUint32(o, true);
  o += 4;
  const dict = JSON.parse(new TextDecoder().decode(raw.subarray(o, o + nlen)));

  const isBridge = new Uint8Array(N);
  const isTunnel = new Uint8Array(N);
  const isLink = new Uint8Array(N);
  const oneway = new Uint8Array(N);
  const start = new Uint32Array(N);
  const names = new Array(N);
  const xs = new Float32Array(V);
  const zs = new Float32Array(V);
  let v = 0;
  let k = 0;
  let qx = 0;
  let qz = 0;
  for (let i = 0; i < N; i++) {
    isBridge[i] = flags[i] & 1;
    isTunnel[i] = (flags[i] >> 1) & 1;
    isLink[i] = (flags[i] >> 2) & 1;
    oneway[i] = (flags[i] >> 3) & 3; // bits 3-4 (older files: 0)
    names[i] = nameIdx[i] === 0xffffffff ? '' : dict[nameIdx[i]];
    start[i] = v;
    qx += fx[i];
    qz += fz[i];
    let x = qx;
    let z = qz;
    xs[v] = x * Q;
    zs[v] = z * Q;
    v++;
    for (let n = length[i] - 1; n > 0; n--, v++, k++) {
      x += sx[k];
      z += sz[k];
      xs[v] = x * Q;
      zs[v] = z * Q;
    }
  }
  if (v !== V) throw new Error('roads.bin: vertex count mismatch');
  return { count: N, cls, isBridge, isTunnel, isLink, oneway, level, lanes, start, length, xs, zs, names, bounds };
}
