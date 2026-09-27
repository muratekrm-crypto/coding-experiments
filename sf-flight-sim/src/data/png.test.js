import { describe, it, expect } from 'vitest';
import { deflateSync } from 'node:zlib';
import { decodePNG } from './png.js';

// Minimal PNG encoder used only to exercise every scanline filter of the decoder.
function crc32(buf) {
  let c;
  const table = [];
  for (let n = 0; n < 256; n++) {
    c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  let crc = 0xffffffff;
  for (const b of buf) crc = table[(crc ^ b) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'latin1');
  Buffer.from(data).copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}
function encodePNG(width, height, channels, px, filterOf) {
  const colorType = { 1: 0, 2: 4, 3: 2, 4: 6 }[channels];
  const stride = width * channels;
  const raw = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++) {
    const f = filterOf(y);
    raw[y * (stride + 1)] = f;
    for (let i = 0; i < stride; i++) {
      const x = px[y * stride + i];
      const a = i >= channels ? px[y * stride + i - channels] : 0;
      const b = y > 0 ? px[(y - 1) * stride + i] : 0;
      const c = i >= channels && y > 0 ? px[(y - 1) * stride + i - channels] : 0;
      const pred = [0, a, b, (a + b) >> 1, paeth(a, b, c)][f];
      raw[y * (stride + 1) + 1 + i] = (x - pred) & 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = colorType;
  const z = deflateSync(raw);
  // split IDAT in two chunks to exercise concatenation
  const half = z.length >> 1;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', z.subarray(0, half)),
    chunk('IDAT', z.subarray(half)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

describe('decodePNG', () => {
  for (const channels of [1, 2, 3, 4]) {
    it(`decodes ${channels}-channel images with all five filters, alpha untouched`, () => {
      const W = 37;
      const H = 23;
      const px = new Uint8Array(W * H * channels);
      for (let i = 0; i < px.length; i++) px[i] = (i * 31 + ((i / 7) | 0) * 13) & 255;
      if (channels === 4) for (let i = 3; i < px.length; i += 8) px[i] = 0; // alpha 0 with RGB data
      const png = encodePNG(W, H, channels, px, (y) => y % 5);
      const img = decodePNG(new Uint8Array(png));
      expect(img.width).toBe(W);
      expect(img.height).toBe(H);
      for (let p = 0; p < W * H; p++) {
        const s = px.subarray(p * channels, p * channels + channels);
        const d = img.data.subarray(p * 4, p * 4 + 4);
        const expected =
          channels === 1 ? [s[0], s[0], s[0], 255]
          : channels === 2 ? [s[0], s[0], s[0], s[1]]
          : channels === 3 ? [s[0], s[1], s[2], 255]
          : [s[0], s[1], s[2], s[3]];
        expect(Array.from(d)).toEqual(expected);
      }
    });
  }
});
