// Minimal PNG decoder for our own data rasters (8-bit grey / RGB / RGBA, non-interlaced).
//
// Why not <img>/canvas: canvas decoding may premultiply alpha or colour-manage the pixels,
// which corrupts data channels. This decoder returns the exact stored bytes and also works
// in Node (vitest). It relies on DecompressionStream('deflate') (all modern browsers, Node 18+).

import { inflate } from './io.js';

const SIG = [137, 80, 78, 71, 13, 10, 26, 10];

/**
 * Decode a PNG to RGBA8.
 * @param {ArrayBuffer} buffer PNG file bytes
 * @returns {Promise<{ width: number, height: number, data: Uint8ClampedArray }>} RGBA, row 0 = top
 */
export async function decodePNG(buffer) {
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < 8; i++) {
    if (bytes[i] !== SIG[i]) throw new Error('decodePNG: not a PNG file');
  }
  const dv = new DataView(buffer);
  let pos = 8;
  let width = 0, height = 0, bitDepth = 0, colorType = 0, interlace = 0;
  const idat = [];
  let idatLen = 0;
  while (pos + 8 <= bytes.length) {
    const len = dv.getUint32(pos);
    const type = String.fromCharCode(bytes[pos + 4], bytes[pos + 5], bytes[pos + 6], bytes[pos + 7]);
    const data = bytes.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') {
      width = dv.getUint32(pos + 8);
      height = dv.getUint32(pos + 12);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
    } else if (type === 'IDAT') {
      idat.push(data);
      idatLen += len;
    } else if (type === 'IEND') {
      break;
    }
    pos += 12 + len;
  }
  const channels = { 0: 1, 2: 3, 4: 2, 6: 4 }[colorType];
  if (bitDepth !== 8 || !channels || interlace !== 0) {
    throw new Error(`decodePNG: unsupported PNG (bitDepth ${bitDepth}, colorType ${colorType}, interlace ${interlace})`);
  }
  const z = new Uint8Array(idatLen);
  let o = 0;
  for (const d of idat) {
    z.set(d, o);
    o += d.length;
  }
  const raw = new Uint8Array(await inflate(z));
  const stride = width * channels;
  if (raw.length < (stride + 1) * height) throw new Error('decodePNG: truncated image data');

  // Un-filter in place into `px` (bpp = channels for 8-bit).
  const px = new Uint8Array(stride * height);
  const bpp = channels;
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)];
    const src = y * (stride + 1) + 1;
    const dst = y * stride;
    const up = dst - stride;
    for (let x = 0; x < stride; x++) {
      const r = raw[src + x];
      const a = x >= bpp ? px[dst + x - bpp] : 0;
      const b = y > 0 ? px[up + x] : 0;
      let v;
      switch (f) {
        case 0: v = r; break;
        case 1: v = r + a; break;
        case 2: v = r + b; break;
        case 3: v = r + ((a + b) >> 1); break;
        case 4: {
          const c = x >= bpp && y > 0 ? px[up + x - bpp] : 0;
          const p = a + b - c;
          const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
          v = r + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
          break;
        }
        default:
          throw new Error('decodePNG: bad filter type ' + f);
      }
      px[dst + x] = v & 255;
    }
  }

  if (channels === 4) return { width, height, data: new Uint8ClampedArray(px.buffer) };
  const out = new Uint8ClampedArray(width * height * 4);
  for (let i = 0, j = 0; i < width * height; i++, j += channels) {
    const k = i * 4;
    if (channels === 3) {
      out[k] = px[j]; out[k + 1] = px[j + 1]; out[k + 2] = px[j + 2]; out[k + 3] = 255;
    } else if (channels === 1) {
      out[k] = out[k + 1] = out[k + 2] = px[j]; out[k + 3] = 255;
    } else {
      out[k] = out[k + 1] = out[k + 2] = px[j]; out[k + 3] = px[j + 1];
    }
  }
  return { width, height, data: out };
}
