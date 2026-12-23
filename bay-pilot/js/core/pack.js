// Numeric data ships as 8-bit greyscale PNG images whose pixels are raw bytes.
// They are unpacked here by hand: going through a canvas would let colour
// management or anti-fingerprinting noise change the numbers.
export async function unpackPNG(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf);
  let p = 8, w = 0, h = 0; const idat = [];
  while (p < u8.length) {
    const len = dv.getUint32(p), type = String.fromCharCode(u8[p + 4], u8[p + 5], u8[p + 6], u8[p + 7]);
    if (type === 'IHDR') { w = dv.getUint32(p + 8); h = dv.getUint32(p + 12); }
    else if (type === 'IDAT') idat.push(u8.subarray(p + 8, p + 8 + len));
    else if (type === 'IEND') break;
    p += 12 + len;
  }
  const raw = new Uint8Array(await new Response(new Blob(idat).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) out.set(raw.subarray(y * (w + 1) + 1, (y + 1) * (w + 1)), y * w);
  return out;
}

// Undo the Paeth-style prediction used for height grids. Returns Uint16Array.
export function decodeHeights(bytes, w, h) {
  const n = w * h, q = new Uint16Array(n);
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i++) {
      const z = bytes[i] | bytes[i + n] << 8, r = z & 1 ? -((z + 1) >> 1) : z >> 1;
      let p = 0;
      if (y && x) {
        const a = q[i - 1], b = q[i - w], c = q[i - w - 1], e = a + b - c;
        const pa = e > a ? e - a : a - e, pb = e > b ? e - b : b - e, pc = e > c ? e - c : c - e;
        p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      } else if (x) p = q[i - 1]; else if (y) p = q[i - w];
      q[i] = p + r;
    }
  }
  return q;
}
