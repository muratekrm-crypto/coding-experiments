// Minimal synchronous PNG decoder for DATA rasters (8-bit, non-interlaced; grey, grey+alpha, RGB, RGBA).
//
// Why not the browser's image decoder? Canvas 2D stores premultiplied alpha, so getImageData() loses
// the RGB of any texel whose alpha is 0 — fatal for rasters whose alpha channel carries data
// (landcover.png). Decoding the file bytes ourselves is exact and also works in Node/Vitest.
import { inflateZlib } from './inflate.js';

const SIG = [137, 80, 78, 71, 13, 10, 26, 10];

/**
 * Decodes PNG bytes to RGBA8.
 * @param {ArrayBuffer|Uint8Array} buf
 * @returns {{width:number, height:number, data:Uint8Array}} data is RGBA, row 0 = top of the image
 */
export function decodePNG(buf) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  for (let i = 0; i < 8; i++) if (b[i] !== SIG[i]) throw new Error('decodePNG: not a PNG file');
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let pos = 8;
  let width = 0;
  let height = 0;
  let colorType = -1;
  const idat = [];
  let idatLen = 0;
  while (pos + 8 <= b.length) {
    const len = dv.getUint32(pos);
    const type = String.fromCharCode(b[pos + 4], b[pos + 5], b[pos + 6], b[pos + 7]);
    const data = b.subarray(pos + 8, pos + 8 + len);
    pos += 12 + len;
    if (type === 'IHDR') {
      width = dv.getUint32(data.byteOffset - b.byteOffset);
      height = dv.getUint32(data.byteOffset - b.byteOffset + 4);
      const depth = data[8];
      colorType = data[9];
      if (depth !== 8) throw new Error(`decodePNG: bit depth ${depth} not supported`);
      if (data[12] !== 0) throw new Error('decodePNG: interlaced PNG not supported');
      if (![0, 2, 4, 6].includes(colorType)) throw new Error(`decodePNG: colour type ${colorType} not supported`);
    } else if (type === 'IDAT') {
      idat.push(data);
      idatLen += data.length;
    } else if (type === 'IEND') {
      break;
    }
  }
  if (!width || !idat.length) throw new Error('decodePNG: missing IHDR/IDAT');
  let z;
  if (idat.length === 1) z = idat[0];
  else {
    z = new Uint8Array(idatLen);
    let o = 0;
    for (const d of idat) {
      z.set(d, o);
      o += d.length;
    }
  }
  const channels = { 0: 1, 2: 3, 4: 2, 6: 4 }[colorType];
  const stride = width * channels;
  const raw = inflateZlib(z, height * (stride + 1));
  if (raw.length < height * (stride + 1)) throw new Error('decodePNG: truncated image data');

  // Undo the per-scanline filters in place into `px` (channels per pixel, bpp = channels).
  const px = channels === 4 ? new Uint8Array(width * height * 4) : new Uint8Array(stride * height);
  const bpp = channels;
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)];
    const s = y * (stride + 1) + 1;
    const o = y * stride;
    const p = o - stride; // previous row in px
    switch (f) {
      case 0:
        px.set(raw.subarray(s, s + stride), o);
        break;
      case 1: // Sub
        for (let i = 0; i < stride; i++) px[o + i] = (raw[s + i] + (i >= bpp ? px[o + i - bpp] : 0)) & 255;
        break;
      case 2: // Up
        if (y === 0) px.set(raw.subarray(s, s + stride), o);
        else for (let i = 0; i < stride; i++) px[o + i] = (raw[s + i] + px[p + i]) & 255;
        break;
      case 3: // Average
        for (let i = 0; i < stride; i++) {
          const a = i >= bpp ? px[o + i - bpp] : 0;
          const u = y > 0 ? px[p + i] : 0;
          px[o + i] = (raw[s + i] + ((a + u) >> 1)) & 255;
        }
        break;
      case 4: // Paeth
        for (let i = 0; i < stride; i++) {
          const a = i >= bpp ? px[o + i - bpp] : 0;
          const u = y > 0 ? px[p + i] : 0;
          const c = i >= bpp && y > 0 ? px[p + i - bpp] : 0;
          const pa = Math.abs(u - c);
          const pb = Math.abs(a - c);
          const pc = Math.abs(a + u - 2 * c);
          const pr = pa <= pb && pa <= pc ? a : pb <= pc ? u : c;
          px[o + i] = (raw[s + i] + pr) & 255;
        }
        break;
      default:
        throw new Error(`decodePNG: bad filter ${f} on row ${y}`);
    }
  }
  if (channels === 4) return { width, height, data: px };
  const out = new Uint8Array(width * height * 4);
  for (let i = 0, j = 0; i < width * height; i++, j += channels) {
    const k = i * 4;
    if (channels === 1) {
      out[k] = out[k + 1] = out[k + 2] = px[j];
      out[k + 3] = 255;
    } else if (channels === 2) {
      out[k] = out[k + 1] = out[k + 2] = px[j];
      out[k + 3] = px[j + 1];
    } else {
      out[k] = px[j];
      out[k + 1] = px[j + 1];
      out[k + 2] = px[j + 2];
      out[k + 3] = 255;
    }
  }
  return { width, height, data: out };
}
