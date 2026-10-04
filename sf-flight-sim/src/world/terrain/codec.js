// Terrain data codec: a small, dependency-free zlib inflater plus the SFTR1 height-grid decoder.
//
// Pure JS and synchronous so the very same code runs in the decode Web Worker, on the main thread
// (fallback) and in Node (Vitest, other agents' tools). See tools/terrain/build_terrain.py for the
// encoder: int16 decimetres -> MED-predictor residuals -> zig-zag uint16 -> lo/hi byte planes -> zlib.

const LEN_BASE = new Uint16Array([3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258]);
const LEN_EXTRA = new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0]);
const DIST_BASE = new Uint16Array([1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577]);
const DIST_EXTRA = new Uint8Array([0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13]);
const CLEN_ORDER = new Uint8Array([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);

/**
 * Canonical Huffman decode table indexed by the next `bits` input bits (LSB first).
 * Entry = (symbol << 4) | codeLength; 0 = invalid code.
 */
function buildTable(lengths, n) {
  let maxLen = 0;
  const count = new Uint16Array(16);
  for (let i = 0; i < n; i++) {
    const l = lengths[i];
    count[l]++;
    if (l > maxLen) maxLen = l;
  }
  count[0] = 0;
  if (maxLen === 0) return { table: new Int32Array(2), bits: 1 };
  const next = new Uint16Array(16);
  let code = 0;
  for (let b = 1; b <= 15; b++) {
    code = (code + count[b - 1]) << 1;
    next[b] = code;
  }
  const size = 1 << maxLen;
  const table = new Int32Array(size);
  for (let sym = 0; sym < n; sym++) {
    const len = lengths[sym];
    if (!len) continue;
    let c = next[len]++;
    let r = 0;
    for (let k = 0; k < len; k++) {
      r = (r << 1) | (c & 1);
      c >>>= 1;
    }
    const entry = (sym << 4) | len;
    for (let j = r; j < size; j += 1 << len) table[j] = entry;
  }
  return { table, bits: maxLen };
}

let FIXED_LIT = null;
let FIXED_DIST = null;
function fixedTables() {
  if (!FIXED_LIT) {
    const l = new Uint8Array(288);
    for (let i = 0; i < 144; i++) l[i] = 8;
    for (let i = 144; i < 256; i++) l[i] = 9;
    for (let i = 256; i < 280; i++) l[i] = 7;
    for (let i = 280; i < 288; i++) l[i] = 8;
    FIXED_LIT = buildTable(l, 288);
    const d = new Uint8Array(30).fill(5);
    FIXED_DIST = buildTable(d, 30);
  }
}

/**
 * Inflates a zlib stream (RFC 1950/1951).
 * @param {Uint8Array} src
 * @param {number} [expectedSize] exact output size when known (avoids re-allocation)
 * @returns {Uint8Array}
 */
export function inflate(src, expectedSize = 0) {
  if (src.length < 2 || (src[0] & 0x0f) !== 8 || ((src[0] << 8) | src[1]) % 31 !== 0) throw new Error('inflate: not a zlib stream');
  if (src[1] & 0x20) throw new Error('inflate: preset dictionaries are not supported');
  let pos = 2;
  const srcLen = src.length;
  let out = new Uint8Array(expectedSize > 0 ? expectedSize : Math.max(1024, src.length * 4));
  let op = 0;
  let bitBuf = 0;
  let bitCnt = 0;

  const grow = (need) => {
    if (op + need <= out.length) return;
    let n = out.length * 2;
    while (n < op + need) n *= 2;
    const o = new Uint8Array(n);
    o.set(out.subarray(0, op));
    out = o;
  };
  // NOTE: the hot loop below inlines bit refills; this helper is for the (rare) header fields.
  const bits = (n) => {
    while (bitCnt < n) {
      bitBuf |= (pos < srcLen ? src[pos] : 0) << bitCnt;
      pos++;
      bitCnt += 8;
    }
    const v = bitBuf & ((1 << n) - 1);
    bitBuf >>>= n;
    bitCnt -= n;
    return v;
  };

  const lengths = new Uint8Array(320);
  let final = 0;
  while (!final) {
    final = bits(1);
    const type = bits(2);
    if (type === 0) {
      // stored block: drop to a byte boundary, give back whole buffered bytes
      bitBuf = 0;
      pos -= bitCnt >> 3;
      bitCnt = 0;
      const len = src[pos] | (src[pos + 1] << 8);
      pos += 4;
      grow(len);
      out.set(src.subarray(pos, pos + len), op);
      op += len;
      pos += len;
      continue;
    }
    let lit;
    let dist;
    if (type === 1) {
      fixedTables();
      lit = FIXED_LIT;
      dist = FIXED_DIST;
    } else if (type === 2) {
      const hlit = bits(5) + 257;
      const hdist = bits(5) + 1;
      const hclen = bits(4) + 4;
      const cl = new Uint8Array(19);
      for (let i = 0; i < hclen; i++) cl[CLEN_ORDER[i]] = bits(3);
      const clt = buildTable(cl, 19);
      const n = hlit + hdist;
      lengths.fill(0);
      for (let i = 0; i < n; ) {
        while (bitCnt < clt.bits) {
          bitBuf |= (pos < srcLen ? src[pos] : 0) << bitCnt;
          pos++;
          bitCnt += 8;
        }
        const e = clt.table[bitBuf & ((1 << clt.bits) - 1)];
        const l = e & 15;
        bitBuf >>>= l;
        bitCnt -= l;
        const sym = e >> 4;
        if (sym < 16) lengths[i++] = sym;
        else {
          let rep;
          let val = 0;
          if (sym === 16) {
            if (i === 0) throw new Error('inflate: bad repeat');
            val = lengths[i - 1];
            rep = 3 + bits(2);
          } else if (sym === 17) rep = 3 + bits(3);
          else rep = 11 + bits(7);
          if (i + rep > n) throw new Error('inflate: bad code lengths');
          while (rep--) lengths[i++] = val;
        }
      }
      lit = buildTable(lengths.subarray(0, hlit), hlit);
      dist = buildTable(lengths.subarray(hlit, n), hdist);
    } else throw new Error('inflate: bad block type');

    const lt = lit.table;
    const lb = lit.bits;
    const lm = (1 << lb) - 1;
    const dt = dist.table;
    const db = dist.bits;
    const dm = (1 << db) - 1;
    for (;;) {
      while (bitCnt < 24) {
        bitBuf |= (pos < srcLen ? src[pos] : 0) << bitCnt;
        pos++;
        bitCnt += 8;
      }
      const e = lt[bitBuf & lm];
      if (e === 0) throw new Error('inflate: invalid literal/length code');
      const l = e & 15;
      bitBuf >>>= l;
      bitCnt -= l;
      const sym = e >> 4;
      if (sym < 256) {
        if (op >= out.length) grow(1);
        out[op++] = sym;
        continue;
      }
      if (sym === 256) break;
      const li = sym - 257;
      if (li >= 29) throw new Error('inflate: bad length symbol');
      let len = LEN_BASE[li];
      const le = LEN_EXTRA[li];
      if (le) {
        len += bitBuf & ((1 << le) - 1);
        bitBuf >>>= le;
        bitCnt -= le;
      }
      while (bitCnt < 24) {
        bitBuf |= (pos < srcLen ? src[pos] : 0) << bitCnt;
        pos++;
        bitCnt += 8;
      }
      const de = dt[bitBuf & dm];
      if (de === 0) throw new Error('inflate: invalid distance code');
      const dl = de & 15;
      bitBuf >>>= dl;
      bitCnt -= dl;
      const ds = de >> 4;
      let d = DIST_BASE[ds];
      const dx = DIST_EXTRA[ds];
      if (dx) {
        while (bitCnt < dx) {
          bitBuf |= (pos < srcLen ? src[pos] : 0) << bitCnt;
          pos++;
          bitCnt += 8;
        }
        d += bitBuf & ((1 << dx) - 1);
        bitBuf >>>= dx;
        bitCnt -= dx;
      }
      if (d > op) throw new Error('inflate: distance too far back');
      if (op + len > out.length) grow(len);
      let from = op - d;
      if (d >= len) {
        out.copyWithin(op, from, from + len);
        op += len;
      } else {
        const end = op + len;
        while (op < end) out[op++] = out[from++];
      }
    }
  }
  if (pos > srcLen + 4) throw new Error('inflate: truncated stream');
  return op === out.length ? out : out.subarray(0, op);
}

/**
 * Decodes one SFTR1 height block into metres (`planes`: already-inflated bytes, optional).
 * @param {Uint8Array} bytes the zlib block
 * @param {number} width
 * @param {number} height
 * @param {number} [scale=0.1] metres per int16 step
 * @param {Float32Array} [out]
 * @returns {Float32Array} row-major heights, row 0 = north
 */
export function decodeHeightGrid(bytes, width, height, scale = 0.1, out = new Float32Array(width * height), planes = null) {
  const n = width * height;
  planes ??= inflate(bytes, n * 2);
  if (planes.length !== n * 2) throw new Error(`terrain: block size ${planes.length} != ${n * 2}`);
  const prev = new Int32Array(width);
  const cur = new Int32Array(width);
  let i = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i++) {
      const z = planes[i] | (planes[n + i] << 8);
      const r = (z >>> 1) ^ -(z & 1);
      let p;
      if (y === 0) p = x === 0 ? 0 : cur[x - 1];
      else if (x === 0) p = prev[0];
      else {
        const a = cur[x - 1];
        const b = prev[x];
        const c = prev[x - 1];
        const mx = a > b ? a : b;
        const mn = a > b ? b : a;
        p = c >= mx ? mn : c <= mn ? mx : a + b - c;
      }
      const v = ((p + r + 32768) & 0xffff) - 32768;
      cur[x] = v;
      out[i] = v * scale;
    }
    prev.set(cur);
  }
  return out;
}

/**
 * Splits terrain.bin into decoded grids using terrain.json.
 * @param {ArrayBuffer|Uint8Array} buffer
 * @param {object} meta parsed terrain.json
 * @returns {{name:string, minX:number, minZ:number, spacing:number, width:number, height:number, data:Float32Array}[]}
 */
export function decodeTerrain(buffer, meta) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  if (magic !== 'SFTR') throw new Error(`terrain.bin: bad magic "${magic}"`);
  return meta.grids.map((g) => ({
    name: g.name,
    minX: g.minX,
    minZ: g.minZ,
    spacing: g.spacing,
    width: g.width,
    height: g.height,
    data: decodeHeightGrid(bytes.subarray(g.offset, g.offset + g.byteLength), g.width, g.height, g.scale ?? 0.1),
  }));
}

/** Native zlib inflate (DecompressionStream, browsers + Node >= 18) or null when unavailable. */
async function inflateNative(bytes) {
  if (typeof DecompressionStream === 'undefined') return null;
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch {
    return null;
  }
}

/**
 * Same as decodeTerrain() but inflates with the platform's native zlib when available (several
 * times faster than the JS inflater in browsers); falls back to inflate().
 */
export async function decodeTerrainAsync(buffer, meta) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  if (magic !== 'SFTR') throw new Error(`terrain.bin: bad magic "${magic}"`);
  const blocks = meta.grids.map((g) => bytes.subarray(g.offset, g.offset + g.byteLength));
  const planes = await Promise.all(blocks.map((b) => inflateNative(b)));
  return meta.grids.map((g, k) => {
    const n = g.width * g.height * 2;
    const pl = planes[k] && planes[k].length === n ? planes[k] : null;
    return {
      name: g.name,
      minX: g.minX,
      minZ: g.minZ,
      spacing: g.spacing,
      width: g.width,
      height: g.height,
      data: decodeHeightGrid(blocks[k], g.width, g.height, g.scale ?? 0.1, undefined, pl),
    };
  });
}
