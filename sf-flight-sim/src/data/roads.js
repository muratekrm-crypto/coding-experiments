// Loader for public/data/roads.bin — major road polylines (Overture Maps transportation segments).
//
//   const r = await loadRoads(ctx.dataUrl('roads.bin'));
//   for (let i = 0; i < r.count; i++) {
//     if (r.isTunnel[i]) continue;              // underground: don't draw
//     const s = r.start[i], n = r.length[i];   // polyline vertices xs/zs[s .. s+n-1] (local metres)
//     const width = ROAD_WIDTH[r.cls[i]];
//   }
//
// Coverage: motorway, trunk, primary, secondary, tertiary (+ ramps) over all of WORLD_BOUNDS;
// residential streets inside the City of San Francisco only. Segments were merged into long polylines
// per (class, bridge, tunnel, link, level, name) and simplified (~1 m). Polylines are open (not closed),
// have ≥ 2 vertices, and are sorted by class (motorways first), then spatially (Morton order).
// Bridge-flagged pieces include the landmark bridges (Golden Gate, Bay Bridge, San Mateo, Richmond–San
// Rafael) — those decks are modelled by the landmarks system, so skip or drape them as you see fit.

import { readBinary, inflate } from './io.js';

/** Road class codes (Uint8Array `cls`). */
export const ROAD_CLASS = Object.freeze({
  MOTORWAY: 0,
  TRUNK: 1,
  PRIMARY: 2,
  SECONDARY: 3,
  TERTIARY: 4,
  RESIDENTIAL: 5,
});

/** Suggested carriageway width in metres per class (one polyline = one carriageway for divided roads). */
export const ROAD_WIDTH = Object.freeze([14, 12, 11, 9, 8, 7]);

/**
 * @typedef {Object} Roads
 * @property {number} count
 * @property {Uint8Array} cls        see ROAD_CLASS (0 motorway … 5 residential)
 * @property {Uint8Array} isBridge   1 = on a bridge / viaduct / elevated
 * @property {Uint8Array} isTunnel   1 = in a tunnel
 * @property {Uint8Array} isLink     1 = ramp / slip road
 * @property {Int8Array} level       Overture level (0 ground, 1+ elevated, <0 below ground)
 * @property {Uint32Array} start     index of the first vertex in xs/zs
 * @property {Uint32Array} length    vertex count (≥ 2)
 * @property {Float32Array} xs       vertex x (local metres, east)
 * @property {Float32Array} zs       vertex z (local metres, south)
 * @property {string[]} names        per-polyline name ('' when unnamed), e.g. "Bayshore Freeway", "Market Street"
 * @property {Int32Array} nameIndex  per-polyline index into `nameTable` (-1 when unnamed)
 * @property {string[]} nameTable    unique names
 */

/**
 * Load and decode roads.bin (format documented in tools/data/build_roads.py).
 * @param {import('./io.js').DataSource} src URL (e.g. `ctx.dataUrl('roads.bin')`), ArrayBuffer, Response, Blob…
 * @returns {Promise<Roads>}
 */
export async function loadRoads(src) {
  const buf = await readBinary(src);
  const dv = new DataView(buf);
  const magic = String.fromCharCode(...new Uint8Array(buf, 0, 4));
  if (magic !== 'SFRD') throw new Error('loadRoads: bad magic ' + magic);
  const version = dv.getUint16(4, true);
  if (version !== 1) throw new Error('loadRoads: unsupported version ' + version);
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

  let p = 0;
  const cls = payload.slice(p, p + count);
  p += count;
  const fl = payload.subarray(p, p + count);
  p += count;
  const level = new Int8Array(payload.slice(p, p + count).buffer);
  p += count;
  const isBridge = new Uint8Array(count);
  const isTunnel = new Uint8Array(count);
  const isLink = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    isBridge[i] = fl[i] & 1;
    isTunnel[i] = (fl[i] >> 1) & 1;
    isLink[i] = (fl[i] >> 2) & 1;
  }

  const uvar = () => {
    let v = 0, shift = 0, byte;
    do {
      byte = payload[p++];
      v += (byte & 0x7f) * 2 ** shift;
      shift += 7;
    } while (byte & 0x80);
    return v;
  };
  const svar = () => {
    const v = uvar();
    return v % 2 === 1 ? -(v + 1) / 2 : v / 2;
  };

  const nameIndex = new Int32Array(count);
  for (let i = 0; i < count; i++) nameIndex[i] = uvar() - 1;
  const start = new Uint32Array(count);
  const length = new Uint32Array(count);
  let s = 0;
  for (let i = 0; i < count; i++) {
    length[i] = uvar();
    start[i] = s;
    s += length[i];
  }
  if (s !== total) throw new Error(`loadRoads: vertex count mismatch ${s} != ${total}`);

  const xs = new Float32Array(total);
  const zs = new Float32Array(total);
  let fx = 0, fz = 0;
  for (let i = 0; i < count; i++) {
    const st = start[i], n = length[i];
    let qx = fx + svar();
    let qz = fz + svar();
    fx = qx;
    fz = qz;
    xs[st] = ox + qx * quant;
    zs[st] = oz + qz * quant;
    for (let k = 1; k < n; k++) {
      qx += svar();
      qz += svar();
      xs[st + k] = ox + qx * quant;
      zs[st + k] = oz + qz * quant;
    }
  }

  const nameTable = namesLen
    ? JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 40 + payloadLen, namesLen)))
    : [];
  const names = new Array(count);
  for (let i = 0; i < count; i++) names[i] = nameIndex[i] >= 0 ? nameTable[nameIndex[i]] : '';

  return { count, cls, isBridge, isTunnel, isLink, level, start, length, xs, zs, names, nameIndex, nameTable };
}
