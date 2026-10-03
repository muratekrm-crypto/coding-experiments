// Minimal PNG decoder for DATA rasters (landcover): 8-bit gray / gray+alpha / RGB / RGBA, non-interlaced.
//
// Why not createImageBitmap + canvas? Browsers premultiply alpha inside 2D canvases, which destroys
// the colour channels wherever alpha is small (our alpha channel carries data, not opacity).
// Inflate uses the native DecompressionStream('deflate') (zlib format) — browsers and Node ≥ 18.

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

function u32(b, o) {
  return ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
}

async function inflateZlib(bytes) {
  const ds = new DecompressionStream('deflate');
  const stream = new Blob([bytes]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * Parses PNG chunks (no inflate).
 * @param {Uint8Array} bytes
 * @returns {{width:number, height:number, bitDepth:number, colorType:number, interlace:number, idat:Uint8Array, text:Record<string,string>}}
 */
export function parsePNG(bytes) {
  for (let i = 0; i < 8; i++) if (bytes[i] !== SIGNATURE[i]) throw new Error('Not a PNG file');
  let o = 8;
  const idats = [];
  let idatLen = 0;
  const text = {};
  let width = 0, height = 0, bitDepth = 0, colorType = 0, interlace = 0;
  while (o + 8 <= bytes.length) {
    const len = u32(bytes, o);
    const type = String.fromCharCode(bytes[o + 4], bytes[o + 5], bytes[o + 6], bytes[o + 7]);
    const data = bytes.subarray(o + 8, o + 8 + len);
    if (type === 'IHDR') {
      width = u32(data, 0);
      height = u32(data, 4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
    } else if (type === 'IDAT') {
      idats.push(data);
      idatLen += len;
    } else if (type === 'tEXt') {
      const z = data.indexOf(0);
      const dec = (a) => Array.from(a, (c) => String.fromCharCode(c)).join('');
      text[dec(data.subarray(0, z))] = dec(data.subarray(z + 1));
    } else if (type === 'IEND') break;
    o += 12 + len;
  }
  const idat = new Uint8Array(idatLen);
  let p = 0;
  for (const d of idats) {
    idat.set(d, p);
    p += d.length;
  }
  return { width, height, bitDepth, colorType, interlace, idat, text };
}

const CHANNELS = { 0: 1, 2: 3, 4: 2, 6: 4 };

/**
 * Decodes a PNG to straight (non-premultiplied) RGBA bytes.
 * @param {ArrayBuffer|Uint8Array} src PNG file bytes
 * @returns {Promise<{width:number, height:number, data:Uint8Array, text:Record<string,string>}>}
 */
export async function decodePNG(src) {
  const bytes = src instanceof Uint8Array ? src : new Uint8Array(src);
  const png = parsePNG(bytes);
  const ch = CHANNELS[png.colorType];
  if (png.bitDepth !== 8 || !ch || png.interlace !== 0) {
    throw new Error(`Unsupported PNG (bitDepth ${png.bitDepth}, colorType ${png.colorType}, interlace ${png.interlace})`);
  }
  const raw = await inflateZlib(png.idat);
  const { width: w, height: h } = png;
  const stride = w * ch;
  if (raw.length < h * (stride + 1)) throw new Error('Truncated PNG data');
  const px = new Uint8Array(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    const src0 = y * (stride + 1) + 1;
    const dst = y * stride;
    const prev = dst - stride;
    switch (f) {
      case 0:
        px.set(raw.subarray(src0, src0 + stride), dst);
        break;
      case 1: // Sub
        for (let i = 0; i < stride; i++) px[dst + i] = (raw[src0 + i] + (i >= ch ? px[dst + i - ch] : 0)) & 255;
        break;
      case 2: // Up
        if (y === 0) px.set(raw.subarray(src0, src0 + stride), dst);
        else for (let i = 0; i < stride; i++) px[dst + i] = (raw[src0 + i] + px[prev + i]) & 255;
        break;
      case 3: // Average
        for (let i = 0; i < stride; i++) {
          const a = i >= ch ? px[dst + i - ch] : 0;
          const b = y > 0 ? px[prev + i] : 0;
          px[dst + i] = (raw[src0 + i] + ((a + b) >> 1)) & 255;
        }
        break;
      case 4: // Paeth
        for (let i = 0; i < stride; i++) {
          const a = i >= ch ? px[dst + i - ch] : 0;
          const b = y > 0 ? px[prev + i] : 0;
          const c = i >= ch && y > 0 ? px[prev + i - ch] : 0;
          const p = a + b - c;
          const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
          px[dst + i] = (raw[src0 + i] + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255;
        }
        break;
      default:
        throw new Error(`Bad PNG filter ${f} on row ${y}`);
    }
  }
  if (ch === 4) return { width: w, height: h, data: px, text: png.text };
  const out = new Uint8Array(w * h * 4);
  for (let i = 0, j = 0; i < w * h; i++, j += ch) {
    const o4 = i * 4;
    if (ch === 3) {
      out[o4] = px[j]; out[o4 + 1] = px[j + 1]; out[o4 + 2] = px[j + 2]; out[o4 + 3] = 255;
    } else if (ch === 1) {
      out[o4] = out[o4 + 1] = out[o4 + 2] = px[j]; out[o4 + 3] = 255;
    } else {
      out[o4] = out[o4 + 1] = out[o4 + 2] = px[j]; out[o4 + 3] = px[j + 1];
    }
  }
  return { width: w, height: h, data: out, text: png.text };
}
