/**
 * Pictures of sounds as PNG, without any library: a waveform above a spectrogram, and curves.
 * Low frequencies get as much room as high ones, as in the ear.
 */
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { dB, fft } from './analyse.ts';

type Colour = readonly [number, number, number];

const PAPER: Colour = [22, 19, 17];
const INK: Colour = [226, 216, 196];
const FAINT: Colour = [74, 67, 60];

/** Columns of 5 × 7 dots from ' ' to 'Z', lowest bit on top. */
const FONT = `0000000000 00005F0000 0007000700 147F147F14 242A7F2A12 2313086462 3649552250 0005030000
001C224100 0041221C00 082A1C2A08 08083E0808 0050300000 0808080808 0060600000 2010080402
3E5149453E 00427F4000 4261514946 2141454B31 1814127F10 2745454539 3C4A494930 0171090503
3649494936 064949291E 0036360000 0056360000 0008142241 1414141414 4122140800 0201510906
324979413E 7E1111117E 7F49494936 3E41414122 7F4141221C 7F49494941 7F09090101 3E41415132
7F0808087F 00417F4100 2040413F01 7F08142241 7F40404040 7F0204027F 7F0408107F 3E4141413E
7F09090906 3E4151215E 7F09192946 4649494931 01017F0101 3F4040403F 1F2040201F 7F2018207F
6314081463 0304780403 6151494543`.split(/\s+/).map((hex) => hex.match(/../g)!.map((h) => parseInt(h, 16)));

export class Picture {
  readonly width: number;
  readonly height: number;
  readonly #pixels: Buffer;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.#pixels = Buffer.alloc(width * height * 3);
    for (let i = 0; i < width * height; i++) this.#pixels.set(PAPER, i * 3);
  }

  dot(x: number, y: number, colour: Colour, cover = 1): void {
    const px = Math.round(x);
    const py = Math.round(y);
    if (px < 0 || py < 0 || px >= this.width || py >= this.height) return;
    const at = (py * this.width + px) * 3;
    for (let k = 0; k < 3; k++) {
      this.#pixels[at + k] = Math.round(this.#pixels[at + k]! * (1 - cover) + colour[k]! * cover);
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, colour: Colour, cover = 1): void {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= steps; i++) this.dot(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, colour, cover);
  }

  text(x: number, y: number, words: string, colour: Colour = INK): void {
    let at = x;
    for (const letter of words.toUpperCase()) {
      const columns = FONT[letter.charCodeAt(0) - 32] ?? FONT[31]!;
      columns.forEach((bits, cx) => {
        for (let cy = 0; cy < 7; cy++) if (bits & (1 << cy)) this.dot(at + cx, y + cy, colour);
      });
      at += 6;
    }
  }

  save(path: string): void {
    const rows = Buffer.alloc((this.width * 3 + 1) * this.height);
    for (let y = 0; y < this.height; y++) {
      this.#pixels.copy(rows, y * (this.width * 3 + 1) + 1, y * this.width * 3, (y + 1) * this.width * 3);
    }
    const chunk = (type: string, data: Buffer) => {
      const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
      const all = Buffer.alloc(body.length + 8);
      all.writeUInt32BE(data.length, 0);
      body.copy(all, 4);
      all.writeUInt32BE(crc32(body), body.length + 4);
      return all;
    };
    const head = Buffer.alloc(13);
    head.writeUInt32BE(this.width, 0);
    head.writeUInt32BE(this.height, 4);
    head.set([8, 2, 0, 0, 0], 8);
    writeFileSync(path, Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', head), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0)),
    ]));
  }
}

/** Dark to light by way of violet and orange, evenly spaced to the eye. */
const HEAT: readonly Colour[] = [
  [12, 10, 14], [38, 18, 58], [82, 24, 94], [130, 38, 98], [178, 56, 84], [220, 88, 58], [246, 138, 38], [252, 196, 78], [252, 250, 200],
];

function heat(t: number): Colour {
  const x = Math.max(0, Math.min(0.9999, t)) * (HEAT.length - 1);
  const i = Math.floor(x);
  const f = x - i;
  const a = HEAT[i]!;
  const b = HEAT[i + 1]!;
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

const LEFT = 44;
const LOW = 20;
const HIGH = 18000;

export interface View {
  from?: number;
  seconds?: number;
  width?: number;
  height?: number;
  /** dB of the darkest colour. */
  floor?: number;
}

/** Draws one sound: name, waveform, spectrogram. `from` and `seconds` pick a part of it. */
export function spectrogram(
  path: string, x: Float32Array, rate: number, title: string,
  { from = 0, seconds = x.length / rate - from, width = 1000, height = 420, floor = -78 }: View = {},
): void {
  const picture = new Picture(width + LEFT + 8, height + 130);
  picture.text(LEFT, 4, title);
  const start = Math.round(from * rate);
  const count = Math.max(1, Math.round(seconds * rate));

  // Waveform, highest and lowest value under each pixel
  const middle = 58;
  let top = 1e-6;
  for (let i = start; i < start + count; i++) top = Math.max(top, Math.abs(x[i] ?? 0));
  picture.line(LEFT, middle, LEFT + width, middle, FAINT);
  for (let px = 0; px < width; px++) {
    let high = -1;
    let low = 1;
    const a = start + Math.floor((px * count) / width);
    const b = Math.max(a + 1, start + Math.floor(((px + 1) * count) / width));
    for (let i = a; i < b; i++) {
      high = Math.max(high, x[i] ?? 0);
      low = Math.min(low, x[i] ?? 0);
    }
    picture.line(LEFT + px, middle - (high / top) * 40, LEFT + px, middle - (low / top) * 40, INK, 0.85);
  }
  picture.text(4, 16, `${(20 * Math.log10(top)).toFixed(0)}dB`);

  // Two window lengths: a long one tells low lines apart, a short one keeps knocks sharp.
  const y0 = 106;
  const hzAt = (py: number) => LOW * (HIGH / LOW) ** (1 - py / height);
  const layers = [16384, 1024].map((size) => {
    const re = new Float64Array(size);
    const im = new Float64Array(size);
    const window = Float64Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
    return { size, re, im, window, power: new Float64Array(size / 2) };
  });
  for (let px = 0; px < width; px++) {
    const mid = start + Math.floor(((px + 0.5) * count) / width);
    for (const { size, re, im, window, power } of layers) {
      im.fill(0);
      for (let i = 0; i < size; i++) re[i] = (x[mid - size / 2 + i] ?? 0) * window[i]!;
      fft(re, im);
      for (let i = 0; i < size / 2; i++) power[i] = (2 * (re[i]! ** 2 + im[i]! ** 2)) / (size * size * 0.375);
    }
    for (let py = 0; py < height; py++) {
      const hz = hzAt(py + 0.5);
      const wide = hzAt(py) - hzAt(py + 1);
      // Energy in an equal part of an octave, whichever window it comes from.
      const read = ({ size, power }: (typeof layers)[number]) => {
        const bin = hz / (rate / size);
        const i = Math.floor(bin);
        const p = power[i]! + ((power[i + 1] ?? 0) - power[i]!) * (bin - i);
        return (p * Math.max(wide, 1)) / (rate / size);
      };
      const share = Math.max(0, Math.min(1, Math.log2(hz / 220)));
      const level = dB(read(layers[0]!)) * (1 - share) + dB(read(layers[1]!)) * share;
      picture.dot(LEFT + px, y0 + py, heat((level - floor) / 60));
    }
  }
  for (const hz of [25, 50, 100, 200, 400, 800, 1600, 3200, 6400, 12800]) {
    const py = y0 + height * (1 - Math.log(hz / LOW) / Math.log(HIGH / LOW));
    picture.text(4, py - 3, hz >= 1000 ? `${hz / 1000}k` : String(hz));
    picture.line(LEFT - 4, py, LEFT - 1, py, INK);
  }
  const tick = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10].find((t) => seconds / t <= 12) ?? 20;
  for (let t = 0; t <= seconds + 1e-6; t += tick) {
    const px = LEFT + (t / seconds) * width;
    picture.line(px, y0 + height, px, y0 + height + 3, INK);
    picture.text(px - 6, y0 + height + 7, (from + t).toFixed(tick < 0.1 ? 2 : tick < 1 ? 1 : 0));
  }
  picture.save(path);
}

export interface Curve {
  name: string;
  colour: Colour;
  points: readonly { hz: number; db: number }[];
}

/** Several spectra over one frequency axis. */
export function curves(path: string, title: string, list: readonly Curve[], { width = 900, height = 420, floor = -90, top = 0 } = {}): void {
  const picture = new Picture(width + LEFT + 8, height + 50 + 12 * Math.ceil(list.length / 4));
  picture.text(LEFT, 4, title);
  const y0 = 24;
  const px = (hz: number) => LEFT + (Math.log(hz / LOW) / Math.log(HIGH / LOW)) * width;
  const py = (db: number) => y0 + ((top - Math.max(floor, Math.min(top, db))) / (top - floor)) * height;
  for (const hz of [25, 50, 100, 200, 400, 800, 1600, 3200, 6400, 12800]) {
    picture.line(px(hz), y0, px(hz), y0 + height, FAINT, 0.6);
    picture.text(px(hz) - 8, y0 + height + 6, hz >= 1000 ? `${hz / 1000}k` : String(hz));
  }
  for (let db = top; db >= floor; db -= 10) {
    picture.line(LEFT, py(db), LEFT + width, py(db), FAINT, 0.6);
    picture.text(4, py(db) - 3, String(db));
  }
  list.forEach(({ name, colour, points }, i) => {
    for (let k = 1; k < points.length; k++) {
      const a = points[k - 1]!;
      const b = points[k]!;
      picture.line(px(a.hz), py(a.db), px(b.hz), py(b.db), colour);
      picture.line(px(a.hz), py(a.db) + 1, px(b.hz), py(b.db) + 1, colour);
    }
    picture.text(LEFT + 8 + (i % 4) * 210, y0 + height + 20 + Math.floor(i / 4) * 11, name, colour);
  });
  picture.save(path);
}

export const PENS: readonly Colour[] = [
  [240, 190, 90], [120, 190, 220], [230, 110, 90], [150, 210, 130], [200, 150, 220], [230, 230, 220], [240, 150, 170], [140, 150, 240],
];
