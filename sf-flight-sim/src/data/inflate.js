// Synchronous DEFLATE / zlib decoder (RFC 1950/1951), table driven, zero dependencies.
//
// Used by the data loaders (PNG rasters with meaningful alpha, compressed building/road payloads).
// Synchronous on purpose: the loaders work identically on the main thread, in workers and in Vitest,
// and callers may `await` them or not. The hot loop keeps all decoder state in locals (no closures),
// ~150–250 MB/s of output in V8.

// Length / distance base values and extra bits (RFC 1951 §3.2.5).
const LEN_BASE = new Uint16Array([
  3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258,
]);
const LEN_EXTRA = new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0]);
const DIST_BASE = new Uint16Array([
  1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145,
  8193, 12289, 16385, 24577,
]);
const DIST_EXTRA = new Uint8Array([
  0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13,
]);
const CL_ORDER = new Uint8Array([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);

/**
 * Builds a direct lookup table for a canonical Huffman code.
 * Entry = (symbol << 4) | codeLength, indexed by the next `bits` input bits (LSB first).
 * @returns {{table: Uint32Array, bits: number}}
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
  if (maxLen === 0) return { table: new Uint32Array(2), bits: 1 }; // empty code (e.g. no distances)
  const next = new Uint16Array(16);
  let code = 0;
  for (let l = 1; l <= 15; l++) {
    code = (code + count[l - 1]) << 1;
    next[l] = code;
  }
  const size = 1 << maxLen;
  const table = new Uint32Array(size);
  for (let s = 0; s < n; s++) {
    const l = lengths[s];
    if (!l) continue;
    let c = next[l]++;
    // reverse the l-bit code (deflate stores Huffman codes MSB-first inside an LSB-first stream)
    let r = 0;
    for (let i = 0; i < l; i++) {
      r = (r << 1) | (c & 1);
      c >>= 1;
    }
    const entry = (s << 4) | l;
    for (let k = r; k < size; k += 1 << l) table[k] = entry;
  }
  return { table, bits: maxLen };
}

let FIXED = null;
function fixedTables() {
  if (!FIXED) {
    const l = new Uint8Array(288);
    l.fill(8, 0, 144);
    l.fill(9, 144, 256);
    l.fill(7, 256, 280);
    l.fill(8, 280, 288);
    FIXED = [buildTable(l, 288), buildTable(new Uint8Array(30).fill(5), 30)];
  }
  return FIXED;
}

function grown(out, used, need) {
  let n = out.length * 2;
  while (n < used + need) n *= 2;
  const o = new Uint8Array(n);
  o.set(out.subarray(0, used));
  return o;
}

/**
 * Inflates a raw DEFLATE stream.
 * @param {Uint8Array} src
 * @param {number} [offset=0] start of the deflate data in src
 * @param {number} [sizeHint] expected output size (the exact size avoids any reallocation)
 * @returns {Uint8Array}
 */
export function inflateRaw(src, offset = 0, sizeHint = 0) {
  let out = new Uint8Array(sizeHint > 0 ? sizeHint : Math.max(1024, src.length * 4));
  let op = 0;
  let pos = offset;
  let bitbuf = 0; // never holds more than 22 bits (refills only while < 15 bits are buffered)
  let bitcnt = 0;
  const srcLen = src.length;

  // Slow-path helpers (block headers only). Past the end of `src` zeros are fed; the final length
  // check reports truncated streams.
  const bits = (n) => {
    while (bitcnt < n) {
      bitbuf |= (pos < srcLen ? src[pos] : 0) << bitcnt;
      pos++;
      bitcnt += 8;
    }
    const v = bitbuf & ((1 << n) - 1);
    bitbuf >>>= n;
    bitcnt -= n;
    return v;
  };
  const decodeSlow = (t) => {
    while (bitcnt < t.bits) {
      bitbuf |= (pos < srcLen ? src[pos] : 0) << bitcnt;
      pos++;
      bitcnt += 8;
    }
    const e = t.table[bitbuf & ((1 << t.bits) - 1)];
    const l = e & 15;
    if (l === 0) throw new Error('inflate: invalid Huffman code');
    bitbuf >>>= l;
    bitcnt -= l;
    return e >>> 4;
  };

  const lens = new Uint8Array(320);
  let final = 0;
  do {
    final = bits(1);
    const type = bits(2);
    if (type === 0) {
      // stored block: drop the rest of the current byte and give back whole bytes read ahead
      pos -= bitcnt >> 3;
      bitbuf = 0;
      bitcnt = 0;
      if (pos + 4 > srcLen) throw new Error('inflate: truncated stored block');
      const len = src[pos] | (src[pos + 1] << 8);
      pos += 4;
      if (pos + len > srcLen) throw new Error('inflate: truncated stored block');
      if (op + len > out.length) out = grown(out, op, len);
      out.set(src.subarray(pos, pos + len), op);
      op += len;
      pos += len;
      continue;
    }
    let lit;
    let dist;
    if (type === 1) {
      [lit, dist] = fixedTables();
    } else if (type === 2) {
      const hlit = bits(5) + 257;
      const hdist = bits(5) + 1;
      const hclen = bits(4) + 4;
      const cl = new Uint8Array(19);
      for (let i = 0; i < hclen; i++) cl[CL_ORDER[i]] = bits(3);
      const clt = buildTable(cl, 19);
      lens.fill(0);
      let i = 0;
      while (i < hlit + hdist) {
        const sym = decodeSlow(clt);
        if (sym < 16) lens[i++] = sym;
        else if (sym === 16) {
          if (i === 0) throw new Error('inflate: repeat with no previous length');
          const prev = lens[i - 1];
          for (let r = 3 + bits(2); r > 0; r--) lens[i++] = prev;
        } else if (sym === 17) {
          for (let r = 3 + bits(3); r > 0; r--) lens[i++] = 0;
        } else {
          for (let r = 11 + bits(7); r > 0; r--) lens[i++] = 0;
        }
      }
      lit = buildTable(lens.subarray(0, hlit), hlit);
      dist = buildTable(lens.subarray(hlit, hlit + hdist), hdist);
    } else {
      throw new Error('inflate: invalid block type');
    }

    // ---- hot loop: literal/length + distance decoding with everything in locals ----
    const lt = lit.table;
    const lbits = lit.bits;
    const lmask = (1 << lbits) - 1;
    const dt = dist.table;
    const dbits = dist.bits;
    const dmask = (1 << dbits) - 1;
    for (;;) {
      while (bitcnt < lbits) {
        bitbuf |= (pos < srcLen ? src[pos] : 0) << bitcnt;
        pos++;
        bitcnt += 8;
      }
      let e = lt[bitbuf & lmask];
      let l = e & 15;
      if (l === 0) throw new Error('inflate: invalid Huffman code');
      bitbuf >>>= l;
      bitcnt -= l;
      let sym = e >>> 4;
      if (sym < 256) {
        if (op >= out.length) out = grown(out, op, 1);
        out[op++] = sym;
        continue;
      }
      if (sym === 256) break;
      sym -= 257;
      if (sym >= 29) throw new Error('inflate: invalid length symbol');
      let len = LEN_BASE[sym];
      let eb = LEN_EXTRA[sym];
      if (eb) {
        while (bitcnt < eb) {
          bitbuf |= (pos < srcLen ? src[pos] : 0) << bitcnt;
          pos++;
          bitcnt += 8;
        }
        len += bitbuf & ((1 << eb) - 1);
        bitbuf >>>= eb;
        bitcnt -= eb;
      }
      while (bitcnt < dbits) {
        bitbuf |= (pos < srcLen ? src[pos] : 0) << bitcnt;
        pos++;
        bitcnt += 8;
      }
      e = dt[bitbuf & dmask];
      l = e & 15;
      if (l === 0) throw new Error('inflate: invalid Huffman code');
      bitbuf >>>= l;
      bitcnt -= l;
      const di = e >>> 4;
      if (di >= 30) throw new Error('inflate: invalid distance symbol');
      let d = DIST_BASE[di];
      eb = DIST_EXTRA[di];
      if (eb) {
        while (bitcnt < eb) {
          bitbuf |= (pos < srcLen ? src[pos] : 0) << bitcnt;
          pos++;
          bitcnt += 8;
        }
        d += bitbuf & ((1 << eb) - 1);
        bitbuf >>>= eb;
        bitcnt -= eb;
      }
      if (d > op) throw new Error('inflate: distance too far back');
      if (op + len > out.length) out = grown(out, op, len);
      let from = op - d;
      if (len >= 32 && d >= len) {
        out.copyWithin(op, from, from + len);
        op += len;
      } else {
        const end = op + len;
        while (op < end) out[op++] = out[from++];
      }
    }
  } while (!final);
  if (pos - (bitcnt >> 3) > srcLen) throw new Error('inflate: unexpected end of data');
  return op === out.length ? out : out.subarray(0, op);
}

/**
 * Inflates a zlib stream (2-byte header + deflate + adler32; the checksum is not verified).
 * @param {Uint8Array} src
 * @param {number} [sizeHint] expected output size
 */
export function inflateZlib(src, sizeHint = 0) {
  if (src.length < 2 || (src[0] & 15) !== 8 || ((src[0] << 8) | src[1]) % 31 !== 0) {
    throw new Error('inflate: not a zlib stream');
  }
  if (src[1] & 32) throw new Error('inflate: preset dictionary not supported');
  return inflateRaw(src, 2, sizeHint);
}
