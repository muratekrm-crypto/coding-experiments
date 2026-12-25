// Deflate in one go. The browser's CompressionStream answers later, and a page that is being closed has no later
// (app/closing.ts). Only runs of one byte are packed, with the format's fixed codes (RFC 1951, 3.2.6): a region of the
// mask is mostly runs, of cells nobody has touched and of cells with nothing left. What comes out is ordinary deflate,
// which inflate() in storage.ts reads like any other.

/** The first of a code's bits goes out first, and the writer below sends the lowest first. */
function turned(code: number, bits: number): number {
  let out = 0;
  for (let i = 0; i < bits; i++) out |= ((code >>> i) & 1) << (bits - 1 - i);
  return out;
}

/** The fixed code of every symbol: a byte, 256 for the end, 257 to 285 for the length of a run. */
const CODE = new Uint16Array(286);
const BITS = new Uint8Array(286);
for (let s = 0; s < 286; s++) {
  const [first, bits, base] = s < 144 ? [0, 8, 0x30] : s < 256 ? [144, 9, 0x190] : s < 280 ? [256, 7, 0] : [280, 8, 0xc0];
  CODE[s] = turned(base + s - first, bits);
  BITS[s] = bits;
}
const END = 256;

const SHORTEST = 3;
const LONGEST = 258;
/** A run of n more of the byte before it, ready to send: the length's code, what its extra bits say, and the distance (1: five bits, all 0). */
const RUN = new Uint32Array(LONGEST + 1);
const RUN_BITS = new Uint8Array(LONGEST + 1);
{
  // four lengths' codes share a number of extra bits, from none (3 to 10) to five; the longest has a code of its own
  let n = SHORTEST;
  for (let s = 257; s < 285; s++) {
    const extra = s < 265 ? 0 : (s - 261) >> 2;
    for (let k = 0; k < 1 << extra; k++, n++) {
      RUN[n] = CODE[s] | (k << BITS[s]);
      RUN_BITS[n] = BITS[s] + extra + 5;
    }
  }
  RUN[LONGEST] = CODE[285];
  RUN_BITS[LONGEST] = BITS[285] + 5;
}

/** The bytes as one block of raw deflate. */
export function deflateNow(bytes: Uint8Array): Uint8Array {
  const n = bytes.length;
  // no byte takes more than nine bits
  const out = new Uint8Array(Math.ceil((n * 9 + 3 + 7) / 8) + 1);
  let o = 0;
  let held = 3; // the last block, with the fixed codes
  let bits = 3;
  const put = (v: number, k: number): void => {
    held |= v << bits;
    bits += k;
    for (; bits >= 8; bits -= 8) {
      out[o++] = held & 0xff;
      held >>>= 8;
    }
  };
  for (let i = 0; i < n; ) {
    const b = bytes[i++];
    put(CODE[b], BITS[b]);
    let end = i;
    while (end < n && bytes[end] === b) end++;
    while (end - i >= SHORTEST) {
      const run = Math.min(end - i, LONGEST);
      put(RUN[run], RUN_BITS[run]);
      i += run;
    }
  }
  put(CODE[END], BITS[END]);
  if (bits > 0) out[o++] = held & 0xff;
  return out.slice(0, o);
}
