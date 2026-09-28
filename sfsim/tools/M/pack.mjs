#!/usr/bin/env node
// Agent M: glTF post-pass — seam-aware simplification + vertex-cache order + EXT_meshopt_compression.
//   node tools/M/pack.mjs models/a320/cockpit.glb [--out file.glb] [--error 0.0015] [--no-compress]
// Meshes whose extras.simplify = ratio (0..1, set by tools/M/build.py from config `simplify`) are
// simplified with meshoptimizer (collapses onto existing vertices, keeps UV/normal seams, error-bounded).
// Needs the npm package `meshoptimizer` (resolved from node_modules or MESHOPT_DIR, default
// /home/user/work/M/node/node_modules/meshoptimizer). Runtime decoding: GLTFLoader.setMeshoptDecoder.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

async function loadMeshopt() {
  const cands = [process.env.MESHOPT_DIR, '/home/user/work/M/node/node_modules/meshoptimizer'].filter(Boolean);
  try { return await import('meshoptimizer'); } catch { /* fall through */ }
  for (const c of cands) { try { return await import(pathToFileURL(path.join(c, 'index.js')).href); } catch { /* next */ } }
  throw new Error('meshoptimizer not found (npm i meshoptimizer, or set MESHOPT_DIR)');
}

const args = process.argv.slice(2);
const inFile = args[0];
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const outFile = opt('out', inFile);
const errorTarget = Number(opt('error', 0.0015));
const compress = !args.includes('--no-compress');
const { MeshoptEncoder, MeshoptSimplifier } = await loadMeshopt();
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;

const buf = fs.readFileSync(inFile);
const jlen = buf.readUInt32LE(12);
const J = JSON.parse(buf.subarray(20, 20 + jlen).toString('utf8'));
const binStart = 20 + jlen + 8;
const BIN = buf.subarray(binStart, binStart + buf.readUInt32LE(20 + jlen));
const CT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

function readAcc(i) {
  const a = J.accessors[i], bv = J.bufferViews[a.bufferView], T = CT[a.componentType], n = NC[a.type];
  const es = T.BYTES_PER_ELEMENT * n, stride = bv.byteStride || es;
  const out = new T(a.count * n);
  const src = BIN.subarray(bv.byteOffset + (a.byteOffset || 0));
  const dv = new DataView(src.buffer, src.byteOffset, src.byteLength);
  const get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
  for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = dv[get](k * stride + c * T.BYTES_PER_ELEMENT, true);
  return { a, data: out, n };
}

// ---- rebuild: new accessors / bufferViews / binary ----------------------------------------
const outViews = [], outAcc = [], chunks = [];
let binLen = 0;
const push = (bytes) => { while (binLen % 4) { chunks.push(new Uint8Array(1)); binLen++; } const off = binLen; chunks.push(bytes); binLen += bytes.length; return off; };
const EXT = 'EXT_meshopt_compression';
function addView(raw, { stride, count, mode, filter, target }) {
  const view = { buffer: 1, byteOffset: 0, byteLength: raw.length };
  if (stride && mode === 'ATTRIBUTES') view.byteStride = stride;
  if (target) view.target = target;
  if (compress && mode) {
    const enc = MeshoptEncoder.encodeGltfBuffer(raw, count, stride, mode);
    const off = push(enc);
    view.extensions = { [EXT]: { buffer: 0, byteOffset: off, byteLength: enc.length, byteStride: stride, count, mode, ...(filter ? { filter } : {}) } };
    view.byteOffset = fallbackLen; fallbackLen += raw.length; while (fallbackLen % 4) fallbackLen++;
  } else {
    view.buffer = 0; view.byteOffset = push(raw);
  }
  outViews.push(view);
  return outViews.length - 1;
}
let fallbackLen = 0;
function addAcc(view, a) { outAcc.push({ ...a, bufferView: view }); return outAcc.length - 1; }
function bytes(ta) { return new Uint8Array(ta.buffer, ta.byteOffset, ta.byteLength); }
function padStride(ta, n, T) {       // pack elements to a 4-byte multiple stride
  const es = T.BYTES_PER_ELEMENT * n, stride = Math.ceil(es / 4) * 4;
  if (stride === es) return { raw: bytes(ta), stride };
  const count = ta.length / n, out = new Uint8Array(count * stride), src = bytes(ta);
  for (let k = 0; k < count; k++) out.set(src.subarray(k * es, (k + 1) * es), k * stride);
  return { raw: out, stride };
}

let before = 0, after = 0;
for (const mesh of J.meshes) {
  for (const prim of mesh.primitives) {
    const attrs = {};
    for (const [k, i] of Object.entries(prim.attributes)) attrs[k] = readAcc(i);
    let idx = Uint32Array.from(readAcc(prim.indices).data);
    const P = attrs.POSITION.data;
    const nv = P.length / 3;
    before += idx.length / 3;
    const ratio = mesh.extras?.simplify;
    if (ratio && ratio < 1 && idx.length > 3000) {
      const target = Math.max(3, Math.floor(idx.length * ratio / 3) * 3);
      const [res] = MeshoptSimplifier.simplify(idx, P, 3, target, errorTarget, []);
      if (res.length >= 3) idx = res;
    }
    // vertex cache + fetch order, drop unused vertices
    const [remap, unique] = MeshoptEncoder.reorderMesh(idx, true, true);
    after += idx.length / 3;
    const newAttrs = {};
    for (const [k, { a, data, n }] of Object.entries(attrs)) {
      const T = data.constructor, out = new T(unique * n);
      for (let v = 0; v < nv; v++) { const r = remap[v]; if (r !== 0xffffffff) for (let c = 0; c < n; c++) out[r * n + c] = data[v * n + c]; }
      const acc = { componentType: a.componentType, count: unique, type: a.type };
      if (a.normalized) acc.normalized = true;
      let view;
      if (k === 'POSITION') {
        const f = compress ? MeshoptEncoder.encodeFilterExp(out, unique, 12, 16) : bytes(out);
        const dec = out; const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
        for (let v = 0; v < unique; v++) for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], dec[v * 3 + c]); mx[c] = Math.max(mx[c], dec[v * 3 + c]); }
        acc.min = mn.map((x) => x - 1e-3); acc.max = mx.map((x) => x + 1e-3);
        view = addView(f, { stride: 12, count: unique, mode: 'ATTRIBUTES', filter: compress ? 'EXPONENTIAL' : undefined, target: 34962 });
      } else if (k === 'NORMAL' && compress) {
        const n4 = new Float32Array(unique * 4);
        for (let v = 0; v < unique; v++) { n4[v * 4] = out[v * 3]; n4[v * 4 + 1] = out[v * 3 + 1]; n4[v * 4 + 2] = out[v * 3 + 2]; }
        const f = MeshoptEncoder.encodeFilterOct(n4, unique, 4, 8);
        acc.componentType = 5120; acc.normalized = true;
        view = addView(f, { stride: 4, count: unique, mode: 'ATTRIBUTES', filter: 'OCTAHEDRAL', target: 34962 });
      } else if (k === 'TEXCOORD_0' && compress) {
        const f = MeshoptEncoder.encodeFilterExp(out, unique, 8, 15);
        view = addView(f, { stride: 8, count: unique, mode: 'ATTRIBUTES', filter: 'EXPONENTIAL', target: 34962 });
      } else {
        const { raw, stride } = padStride(out, n, T);
        view = addView(raw, { stride, count: unique, mode: 'ATTRIBUTES', target: 34962 });
      }
      newAttrs[k] = addAcc(view, acc);
    }
    prim.attributes = newAttrs;
    const it = unique < 65536 ? Uint16Array.from(idx) : idx;
    const iv = addView(bytes(it), { stride: it.BYTES_PER_ELEMENT, count: it.length, mode: 'TRIANGLES', target: 34963 });
    prim.indices = addAcc(iv, { componentType: it.BYTES_PER_ELEMENT === 2 ? 5123 : 5125, count: it.length, type: 'SCALAR' });
    if (mesh.extras) { mesh.extras.tris = idx.length / 3; delete mesh.extras.simplify; }
  }
}
// images: copy raw
for (const img of J.images || []) {
  const bv = J.bufferViews[img.bufferView];
  const off = push(BIN.subarray(bv.byteOffset, bv.byteOffset + bv.byteLength));
  outViews.push({ buffer: 0, byteOffset: off, byteLength: bv.byteLength });
  img.bufferView = outViews.length - 1;
}
while (binLen % 4) { chunks.push(new Uint8Array(1)); binLen++; }
J.accessors = outAcc; J.bufferViews = outViews;
J.buffers = [{ byteLength: binLen }];
if (compress) {
  J.buffers.push({ byteLength: Math.max(4, fallbackLen), extensions: { [EXT]: { fallback: true } } });
  J.extensionsUsed = [...new Set([...(J.extensionsUsed || []), EXT, 'KHR_mesh_quantization'])];
  J.extensionsRequired = [...new Set([...(J.extensionsRequired || []), EXT, 'KHR_mesh_quantization'])];
} else {
  for (const v of outViews) if (v.buffer === 1) v.buffer = 0;
}
const js = Buffer.from(JSON.stringify(J));
const jpad = Buffer.alloc((4 - (js.length % 4)) % 4, 0x20);
const bin = Buffer.concat(chunks.map((c) => Buffer.from(c.buffer, c.byteOffset, c.byteLength)));
const total = 12 + 8 + js.length + jpad.length + 8 + bin.length;
const hdr = Buffer.alloc(12); hdr.writeUInt32LE(0x46546c67, 0); hdr.writeUInt32LE(2, 4); hdr.writeUInt32LE(total, 8);
const jh = Buffer.alloc(8); jh.writeUInt32LE(js.length + jpad.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
const bh = Buffer.alloc(8); bh.writeUInt32LE(bin.length, 0); bh.writeUInt32LE(0x004e4942, 4);
fs.writeFileSync(outFile, Buffer.concat([hdr, jh, js, jpad, bh, bin]));
console.log(`[pack] ${path.basename(inFile)}: ${before} -> ${after} tris, ${(buf.length / 1e6).toFixed(2)} -> ${(total / 1e6).toFixed(2)} MB`);
