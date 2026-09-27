// Decoder for the baked binary container written by tools/data/codec.py.
//
//   'SFD1' | u32 headerLen | header JSON (utf-8) | payload (zlib chunks, see header.chunks)
//
// Raster codec 'med16': int16 values, LOCO-I median-edge predictor, zigzag, low/high byte planes,
// zlib per horizontal band. 'u8': raw bytes, zlib per band. Table columns: 'raw' | 'varint' |
// 'uvarint' | 'dvarint' (delta + zigzag LEB128), zlib per column.
import { inflate, nextFrame } from '../core/net.js';

const MAGIC = 0x31444653; // 'SFD1' little endian

/** Parse the container. Returns { header, chunk(i) -> Promise<Uint8Array> (inflated) }. */
export function openContainer(buffer) {
  const dv = new DataView(buffer);
  if (dv.getUint32(0, true) !== MAGIC) throw new Error('bad data file magic');
  const hl = dv.getUint32(4, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, hl)));
  const base = 8 + hl;
  const chunk = async (i) => {
    const [o, n] = header.chunks[i];
    return new Uint8Array(await inflate(new Uint8Array(buffer, base + o, n), 'deflate'));
  };
  return { header, chunk };
}

function decodeMed16Band(bytes, rows, cols, out, offset, scale) {
  const n = rows * cols;
  let prev = new Int32Array(cols);
  let cur = new Int32Array(cols);
  let i = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++, i++) {
      const zz = bytes[i] | (bytes[n + i] << 8);
      const res = (zz >>> 1) ^ -(zz & 1);
      let p;
      if (r === 0) p = c ? cur[c - 1] : 0;
      else if (c === 0) p = prev[0];
      else {
        const a = cur[c - 1], b = prev[c], d = prev[c - 1];
        const mx = a > b ? a : b, mn = a > b ? b : a;
        p = d >= mx ? mn : d <= mn ? mx : a + b - d;
      }
      const v = p + res;
      cur[c] = v;
      out[offset + i] = v * scale;
    }
    const t = prev; prev = cur; cur = t;
  }
}

/**
 * Decode a raster container -> { cols, rows, minX, minZ, maxX, maxZ, data, header }.
 * data: Float32Array (med16, scaled) or Uint8Array (u8).
 */
export async function decodeRaster(buffer) {
  const { header: h, chunk } = openContainer(buffer);
  const { cols, rows } = h;
  const data = h.codec === 'u8' ? new Uint8Array(cols * rows) : new Float32Array(cols * rows);
  // inflate all bands concurrently, decode sequentially (yielding between bands)
  const bands = await Promise.all(h.bands.map((b) => chunk(b.chunk)));
  for (let k = 0; k < h.bands.length; k++) {
    const b = h.bands[k];
    if (h.codec === 'u8') data.set(bands[k].subarray(0, b.rows * cols), b.row0 * cols);
    else decodeMed16Band(bands[k], b.rows, cols, data, b.row0 * cols, h.scale);
    await nextFrameSafe();
  }
  return { cols, rows, minX: h.minX, minZ: h.minZ, maxX: h.maxX, maxZ: h.maxZ, data, header: h };
}

const DTYPES = { f32: Float32Array, u8: Uint8Array, i8: Int8Array, u16: Uint16Array, i16: Int16Array, u32: Uint32Array, i32: Int32Array };

function decodeVarints(bytes, count, mode) {
  // mode: 'uvarint' | 'varint' (zigzag) | 'dvarint' (zigzag + running sum). Returns Float64Array.
  const out = new Float64Array(count);
  let p = 0, acc = 0;
  for (let i = 0; i < count; i++) {
    let v = 0, mul = 1, b;
    do { b = bytes[p++]; v += (b & 0x7f) * mul; mul *= 128; } while (b & 0x80);
    if (mode !== 'uvarint') v = v % 2 === 1 ? -(v + 1) / 2 : v / 2;
    if (mode === 'dvarint') { acc += v; out[i] = acc; } else out[i] = v;
  }
  return out;
}

/**
 * Decode a table container -> { header, columns: { name: TypedArray } }.
 * Varint columns decode to Float32Array when `scale` is set, else Int32Array (or `as` type hint).
 */
export async function decodeTable(buffer) {
  const { header: h, chunk } = openContainer(buffer);
  const raw = await Promise.all(h.columns.map((c) => chunk(c.chunk)));
  const columns = {};
  h.columns.forEach((c, k) => {
    const bytes = raw[k];
    if (c.codec === 'raw') {
      const T = DTYPES[c.dtype];
      const copy = bytes.slice().buffer; // aligned copy
      columns[c.name] = new T(copy, 0, (bytes.byteLength / T.BYTES_PER_ELEMENT) | 0);
    } else {
      const v = decodeVarints(bytes, c.count, c.codec);
      if (c.scale) { const f = new Float32Array(c.count); for (let i = 0; i < c.count; i++) f[i] = v[i] * c.scale; columns[c.name] = f; }
      else { const T = DTYPES[c.as || 'i32']; const a = new T(c.count); for (let i = 0; i < c.count; i++) a[i] = v[i]; columns[c.name] = a; }
    }
  });
  return { header: h, columns };
}

async function nextFrameSafe() {
  if (typeof requestAnimationFrame === 'function' && typeof document !== 'undefined' && !document.hidden) {
    await Promise.race([nextFrame(), new Promise((r) => setTimeout(r, 50))]);
  }
}
