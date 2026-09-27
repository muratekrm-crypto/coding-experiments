// Fallback reader for buildings.bin v1 — used ONLY while the data agent's src/data/buildings.js is
// not available (it is the source of truth; see tools/data/buildings.py write_bin()). Returns the
// same shape as loadBuildings(): { count, height, minHeight, start, length, xs, zs, cx, cz, kind,
// roof, id, names (Map index -> name), bounds }. Returns null for any other magic/version.
import { inflateZlib } from '../../data/inflate.js';

function unshuffle(raw, o, n, size) {
  // byte planes: all byte 0s, then all byte 1s, … → little-endian elements
  const out = new Uint8Array(n * size);
  for (let b = 0; b < size; b++) {
    const plane = o + b * n;
    for (let i = 0; i < n; i++) out[i * size + b] = raw[plane + i];
  }
  return out.buffer;
}

export function parseBuildingsV1(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (String.fromCharCode(...bytes.subarray(0, 4)) !== 'SFBL') return null;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = dv.getUint32(4, true);
  if (version !== 1) return null;
  const N = dv.getUint32(8, true);
  const V = dv.getUint32(12, true);
  const K = dv.getUint32(16, true);
  const rawN = dv.getUint32(20, true);
  const compN = dv.getUint32(24, true);
  const flags = dv.getUint32(28, true);
  const raw = flags & 1 ? inflateZlib(bytes.subarray(32, 32 + compN), rawN) : bytes.subarray(32, 32 + rawN);
  let o = 0;
  const f32 = new Float32Array(raw.buffer.slice(raw.byteOffset + o, raw.byteOffset + o + 16));
  o += 16;
  const take = (Ctor, n) => {
    const a = new Ctor(unshuffle(raw, o, n, Ctor.BYTES_PER_ELEMENT));
    o += n * Ctor.BYTES_PER_ELEMENT;
    return a;
  };
  const dcx = take(Int32Array, N);
  const dcz = take(Int32Array, N);
  const length = take(Uint16Array, N);
  const hq = take(Uint16Array, N);
  const mq = take(Uint16Array, N);
  const kind = raw.slice(o, o + N);
  o += N;
  const roof = raw.slice(o, o + 3 * N);
  o += 3 * N;
  const id = take(Uint32Array, N);
  const dx = take(Int16Array, V);
  const dz = take(Int16Array, V);
  const nameIdx = take(Uint32Array, K);
  const L = raw[o] | (raw[o + 1] << 8) | (raw[o + 2] << 16) | (raw[o + 3] << 24);
  o += 4;
  const nameList = JSON.parse(new TextDecoder().decode(raw.subarray(o, o + L)));

  const Q = 0.1;
  const cx = new Float32Array(N);
  const cz = new Float32Array(N);
  const start = new Uint32Array(N);
  const height = new Float32Array(N);
  const minHeight = new Float32Array(N);
  const xs = new Float32Array(V);
  const zs = new Float32Array(V);
  let ax = 0;
  let az = 0;
  let v = 0;
  for (let i = 0; i < N; i++) {
    ax += dcx[i];
    az += dcz[i];
    cx[i] = ax * Q;
    cz[i] = az * Q;
    height[i] = hq[i] * Q;
    minHeight[i] = mq[i] * Q;
    start[i] = v;
    for (let k = 0; k < length[i]; k++, v++) {
      xs[v] = (ax + dx[v]) * Q;
      zs[v] = (az + dz[v]) * Q;
    }
  }
  const names = new Map();
  for (let k = 0; k < K; k++) names.set(nameIdx[k], nameList[k]);
  return {
    count: N,
    height,
    minHeight,
    start,
    length,
    xs,
    zs,
    cx,
    cz,
    kind,
    roof,
    id,
    names,
    bounds: { minX: f32[0], maxX: f32[1], minZ: f32[2], maxZ: f32[3] },
    kindNames: ['generic', 'residential', 'commercial', 'industrial', 'civic', 'transport', 'other'],
  };
}

/**
 * Fallback reader for roads.bin v1 (tools/data/roads.py write_bin()) — used ONLY while
 * src/data/roads.js is not available. Same shape as loadRoads(): { count, cls, isBridge, isTunnel,
 * isLink, level, lanes, start, length, xs, zs, names (per-road string, '' = unnamed), bounds }.
 */
export function parseRoadsV1(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (String.fromCharCode(...bytes.subarray(0, 4)) !== 'SFRD') return null;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (dv.getUint32(4, true) !== 1) return null;
  const N = dv.getUint32(8, true);
  const V = dv.getUint32(12, true);
  const rawN = dv.getUint32(20, true);
  const compN = dv.getUint32(24, true);
  const flags = dv.getUint32(28, true);
  const raw = flags & 1 ? inflateZlib(bytes.subarray(32, 32 + compN), rawN) : bytes.subarray(32, 32 + rawN);
  const f32 = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + 16));
  let o = 16;
  const bytesOf = (n) => {
    const a = raw.slice(o, o + n);
    o += n;
    return a;
  };
  const take = (Ctor, n) => {
    const a = new Ctor(unshuffle(raw, o, n, Ctor.BYTES_PER_ELEMENT));
    o += n * Ctor.BYTES_PER_ELEMENT;
    return a;
  };
  const cls = bytesOf(N);
  const fl = bytesOf(N);
  const level = new Int8Array(bytesOf(N).buffer);
  const lanes = bytesOf(N);
  const length = take(Uint16Array, N);
  const nameIdx = take(Uint32Array, N);
  const fx = take(Int32Array, N);
  const fz = take(Int32Array, N);
  const sx = take(Int16Array, V - N);
  const sz = take(Int16Array, V - N);
  const L = raw[o] | (raw[o + 1] << 8) | (raw[o + 2] << 16) | (raw[o + 3] << 24);
  o += 4;
  const dict = JSON.parse(new TextDecoder().decode(raw.subarray(o, o + L)));
  const Q = 0.1;
  const start = new Uint32Array(N);
  const xs = new Float32Array(V);
  const zs = new Float32Array(V);
  let ax = 0;
  let az = 0;
  let v = 0;
  let s = 0;
  for (let i = 0; i < N; i++) {
    ax += fx[i];
    az += fz[i];
    start[i] = v;
    let qx = ax;
    let qz = az;
    xs[v] = qx * Q;
    zs[v] = qz * Q;
    v++;
    for (let k = 1; k < length[i]; k++, v++, s++) {
      qx += sx[s];
      qz += sz[s];
      xs[v] = qx * Q;
      zs[v] = qz * Q;
    }
  }
  const isBridge = new Uint8Array(N);
  const isTunnel = new Uint8Array(N);
  const isLink = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    isBridge[i] = fl[i] & 1;
    isTunnel[i] = (fl[i] >> 1) & 1;
    isLink[i] = (fl[i] >> 2) & 1;
  }
  const names = Array.from(nameIdx, (k) => (k === 0xffffffff ? '' : dict[k] ?? ''));
  return { count: N, cls, isBridge, isTunnel, isLink, level, lanes, start, length, xs, zs, names, bounds: { minX: f32[0], maxX: f32[1], minZ: f32[2], maxZ: f32[3] } };
}
