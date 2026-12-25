/**
 * A brush for the processor: lays the drawings of `PlateAtlas` over each other as the shaders do, one pixel at a time.
 * Pure: no DOM, no Pixi.
 */
import { INK, rgb } from '../palette.ts';

export type Color = readonly [number, number, number];

/** The drawings of people as `PlateAtlas` prints them. */
export interface Drawings {
  px: Uint8Array;
  width: number;
  height: number;
  cell(name: string): { box: readonly [number, number, number, number]; uv: readonly [number, number, number, number] };
}

/** One of them: its box in its own plane, and how to get from there to the pixels. */
export interface Plate {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Pixels per unit, and the pixel at 0. */
  kx: number;
  ky: number;
  ox: number;
  oy: number;
}

export const clamp = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smooth = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const [DR, DG, DB] = rgb(INK);
/** Half the width of the edge of a plate, in coverage. */
const EDGE = 0.2;
const cover = (v: number): number => {
  const t = (v / 255 - 0.5 + EDGE) / (EDGE * 2);
  return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
};

/** The drawings at half their size, and how many rows are done: the same for all brushes, however many wait for it. 6 MB. */
const halves = new WeakMap<Uint8Array, { px: Uint8Array<ArrayBuffer>; rows: number }>();

export class Brush {
  /** The pixel under the brush. */
  r = 0;
  g = 0;
  b = 0;
  /** How far ink spreads, 0..0.3: lines get thicker. */
  spread = 0;
  private drawings: Drawings | null = null;
  private px = new Uint8Array(0);
  private w = 0;
  private h = 0;

  /** Takes the drawings half as large as they are, or fine lines would be lost between two pixels. */
  *load(d: Drawings): Generator<void, void> {
    const [w, h] = [d.width >> 1, d.height >> 1];
    let half = halves.get(d.px);
    if (!half) halves.set(d.px, (half = { px: new Uint8Array(w * h * 4), rows: 0 }));
    const { px } = half;
    const s = d.width * 4;
    const src = d.px;
    while (half.rows < h) {
      const y = half.rows++;
      for (let x = 0, o = y * w * 4, q = y * 2 * s; x < w; x++, q += 8) for (let c = 0; c < 4; c++, o++) {
        px[o] = (src[q + c]! + src[q + c + 4]! + src[q + c + s]! + src[q + c + s + 4]! + 2) >> 2;
      }
      if (y % 32 === 31) yield;
    }
    [this.drawings, this.px, this.w, this.h] = [d, px, w, h];
  }

  /** null: there are no drawings. */
  plate(name: string): Plate | null {
    if (!this.drawings) return null;
    const { box: [x0, y0, x1, y1], uv } = this.drawings.cell(name);
    const kx = ((uv[2] - uv[0]) / (x1 - x0)) * this.w;
    const ky = ((uv[3] - uv[1]) / (y1 - y0)) * this.h;
    return { x0, y0, x1, y1, kx, ky, ox: uv[0] * this.w - x0 * kx - 0.5, oy: uv[1] * this.h - y0 * ky - 0.5 };
  }

  set(c: Color): void {
    this.r = c[0];
    this.g = c[1];
    this.b = c[2];
  }

  over(c: Color, k: number): void {
    if (k <= 0) return;
    this.r += (c[0] - this.r) * k;
    this.g += (c[1] - this.g) * k;
    this.b += (c[2] - this.b) * k;
  }

  /** What the drawing has at (x, y) of its plane, in the colours `a` and `b` and in ink. */
  lay(p: Plate | null, x: number, y: number, a: Color, b: Color, ink: number): void {
    if (!p || x <= p.x0 || y <= p.y0 || x >= p.x1 || y >= p.y1) return;
    const { px } = this;
    const u = x * p.kx + p.ox;
    const v = y * p.ky + p.oy;
    const i = Math.floor(u);
    const j = Math.floor(v);
    const o = (j * this.w + i) * 4;
    const q = o + this.w * 4;
    const w11 = (u - i) * (v - j);
    const w10 = u - i - w11;
    const w01 = v - j - w11;
    const w00 = 1 - w10 - w01 - w11;
    const here = cover(px[o + 1]! * w00 + px[o + 5]! * w10 + px[q + 1]! * w01 + px[q + 5]! * w11);
    if (here > 0) {
      const second = cover(px[o + 2]! * w00 + px[o + 6]! * w10 + px[q + 2]! * w01 + px[q + 6]! * w11);
      this.r += (a[0] + (b[0] - a[0]) * second - this.r) * here;
      this.g += (a[1] + (b[1] - a[1]) * second - this.g) * here;
      this.b += (a[2] + (b[2] - a[2]) * second - this.b) * here;
    }
    const line = cover(px[o]! * w00 + px[o + 4]! * w10 + px[q]! * w01 + px[q + 4]! * w11 + this.spread * 255) * ink;
    if (line > 0) {
      this.r += (DR - this.r) * line;
      this.g += (DG - this.g) * line;
      this.b += (DB - this.b) * line;
    }
  }
}
