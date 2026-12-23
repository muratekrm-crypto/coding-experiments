/** Reads and writes PNG pictures without help. A picture is { w, h, data } with four bytes per pixel. */
import fs from 'node:fs';
import zlib from 'node:zlib';
import { Problem } from './args.mjs';

const SIGN = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

export function decode(buf) {
  if (!buf.subarray(0, 8).equals(SIGN)) throw new Problem('That is not a PNG picture.');
  let at = 8, w, h, type, plte, trns; const parts = [];
  while (at < buf.length) {
    const n = buf.readUInt32BE(at), kind = buf.toString('latin1', at + 4, at + 8), body = buf.subarray(at + 8, at + 8 + n); at += 12 + n;
    if (kind === 'IHDR') { w = body.readUInt32BE(0); h = body.readUInt32BE(4); type = body[9]; if (body[8] !== 8 || body[12]) throw new Problem('Only PNG pictures with 8 bits per channel and without interlacing can be read.'); }
    else if (kind === 'PLTE') plte = body; else if (kind === 'tRNS') trns = body; else if (kind === 'IDAT') parts.push(body); else if (kind === 'IEND') break;
  }
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type], line = w * ch, raw = zlib.inflateSync(Buffer.concat(parts)), px = Buffer.alloc(line * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (line + 1)], from = y * (line + 1) + 1, to = y * line;
    for (let i = 0; i < line; i++) {
      const a = i >= ch ? px[to + i - ch] : 0, b = y ? px[to + i - line] : 0, c = i >= ch && y ? px[to + i - line - ch] : 0; let p = 0;
      if (f === 1) p = a; else if (f === 2) p = b; else if (f === 3) p = (a + b) >> 1;
      else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[to + i] = raw[from + i] + p;
    }
  }
  const data = new Uint8Array(w * h * 4);
  for (let i = 0, o = 0; i < w * h; i++, o += 4) {
    const s = i * ch;
    if (type === 3) { const k = px[s]; data[o] = plte[k * 3]; data[o + 1] = plte[k * 3 + 1]; data[o + 2] = plte[k * 3 + 2]; data[o + 3] = trns?.[k] ?? 255; }
    else { const grey = ch < 3; data[o] = px[s]; data[o + 1] = px[grey ? s : s + 1]; data[o + 2] = px[grey ? s : s + 2]; data[o + 3] = ch === 2 ? px[s + 1] : ch === 4 ? px[s + 3] : 255; }
  }
  return { w, h, data };
}

const chunk = (kind, body) => { const b = Buffer.alloc(12 + body.length); b.writeUInt32BE(body.length, 0); b.write(kind, 4, 'latin1'); body.copy(b, 8); b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + body.length)), 8 + body.length); return b; };

export function encode({ w, h, data }) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0, o = 0; y < h; y++) {
    raw[o++] = 1;
    for (let x = 0; x < w; x++) { const s = (y * w + x) * 4; for (let c = 0; c < 3; c++) raw[o++] = data[s + c] - (x ? data[s + c - 4] : 0); }
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([SIGN, chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 3 })), chunk('IEND', Buffer.alloc(0))]);
}

export function read(file) {
  if (!fs.existsSync(file)) throw new Problem(`There is no picture ${file}`);
  return decode(fs.readFileSync(file));
}
export const write = (file, pic) => fs.writeFileSync(file, encode(pic));

/** Cuts out a rectangle; whatever lies outside the picture is left away. */
export function crop(pic, x, y, w, h) {
  const x0 = Math.max(0, Math.round(x)), y0 = Math.max(0, Math.round(y)), x1 = Math.min(pic.w, Math.round(x + w)), y1 = Math.min(pic.h, Math.round(y + h));
  if (x1 <= x0 || y1 <= y0) throw new Problem('That area lies outside the picture.');
  const out = { w: x1 - x0, h: y1 - y0, data: new Uint8Array((x1 - x0) * (y1 - y0) * 4) };
  for (let r = 0; r < out.h; r++) out.data.set(pic.data.subarray(((y0 + r) * pic.w + x0) * 4, ((y0 + r) * pic.w + x1) * 4), r * out.w * 4);
  return out;
}

/** Makes a picture n times larger with soft steps, as an eye that leans closer: nothing new appears. */
export function enlarge(pic, n = 2) {
  const w = Math.round(pic.w * n), h = Math.round(pic.h * n), data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const v = Math.min(pic.h - 1, Math.max(0, (y + .5) / n - .5)), y0 = Math.floor(v), y1 = Math.min(pic.h - 1, y0 + 1), fy = v - y0;
    for (let x = 0; x < w; x++) {
      const u = Math.min(pic.w - 1, Math.max(0, (x + .5) / n - .5)), x0 = Math.floor(u), x1 = Math.min(pic.w - 1, x0 + 1), fx = u - x0, o = (y * w + x) * 4;
      const a = (y0 * pic.w + x0) * 4, b = (y0 * pic.w + x1) * 4, c = (y1 * pic.w + x0) * 4, d = (y1 * pic.w + x1) * 4;
      for (let k = 0; k < 4; k++) data[o + k] = (pic.data[a + k] * (1 - fx) + pic.data[b + k] * fx) * (1 - fy) + (pic.data[c + k] * (1 - fx) + pic.data[d + k] * fx) * fy + .5;
    }
  }
  return { w, h, data };
}
