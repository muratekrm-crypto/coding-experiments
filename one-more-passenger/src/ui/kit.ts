import type { InkBatch, Pic, Place } from '../render/ink.ts';
import { INK, PAPER } from '../render/palette.ts';
import { NUMBER, type UiArt } from './art.ts';
import type { Prints } from './prints.ts';

/** What each element draws with. `back` and `front` take pictures of the atlas, `backPrint` and `frontPrint` those of the prints; `words` lie over all, the hand too. */
export interface Desk {
  art: UiArt;
  prints: Prints;
  back: InkBatch;
  backPrint: InkBatch;
  front: InkBatch;
  frontPrint: InkBatch;
  words: InkBatch;
  /** Seconds since the start. */
  time: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (t: number): number => {
  const k = clamp01(t);
  return k * k * (3 - 2 * k);
};
/** 0 below a, 1 above b. */
export const ramp = (x: number, a: number, b: number): number => smooth((x - a) / (b - a));
export const outBack = (t: number, over = 1.7): number => 1 + (over + 1) * (clamp01(t) - 1) ** 3 + over * (clamp01(t) - 1) ** 2;
export const hash = (n: number): number => {
  const x = Math.sin(n * 127.1 + 3.7) * 43758.5453;
  return x - Math.floor(x);
};
export const inRect = (r: Rect, x: number, y: number, grow = 0): boolean => x >= r.x - grow && x <= r.x + r.width + grow && y >= r.y - grow && y <= r.y + r.height + grow;

/** The part of a picture between two heights, 0 = its top … 1 = its foot. It stays where it is. */
export function slice(p: Pic, from: number, to: number): Pic {
  const [x0, y0, x1, y1] = p.box;
  const [u0, v0, u1, v1] = p.uv;
  return { box: [x0, lerp(y0, y1, from), x1, lerp(y0, y1, to)], uv: [u0, lerp(v0, v1, from), u1, lerp(v0, v1, to)] };
}
/** The same from left to right. */
export function sliceX(p: Pic, from: number, to: number): Pic {
  const [x0, y0, x1, y1] = p.box;
  const [u0, v0, u1, v1] = p.uv;
  return { box: [lerp(x0, x1, from), y0, lerp(x0, x1, to), y1], uv: [lerp(u0, u1, from), v0, lerp(u0, u1, to), v1] };
}

export function numberWidth(art: UiArt, text: string, size: number): number {
  let w = 0;
  for (const c of text) w += art.advance.get(c) ?? 0;
  return (w * size) / NUMBER;
}

/** A running number out of glyphs: `set` n = paper with an ink edge, i = ink. (x, y) is the left end of its base line. Turns about it. */
export function drawNumber(b: InkBatch, art: UiArt, set: 'n' | 'i', text: string, x: number, y: number, size: number, o: { rot?: number; sy?: number; hop?: (i: number) => number } = {}): void {
  const k = size / NUMBER;
  const { rot = 0, sy = 1 } = o;
  const at: Place = { x, y, rot, sx: k, sy: k * sy };
  let w = 0;
  let i = 0;
  for (const c of text) {
    const up = o.hop?.(i++) ?? 0;
    at.x = x + Math.cos(rot) * w + Math.sin(rot) * up;
    at.y = y + Math.sin(rot) * w - Math.cos(rot) * up;
    const pic = art.pic[set + c];
    if (pic) b.pic(pic, at);
    w += (art.advance.get(c) ?? 0) * k;
  }
}

/** The same, over all pictures of the batch and as sharp as any other print: for numbers that somebody has to read. `s` = scale of the thing they stand on. */
export function printNumber(desk: Desk, set: 'n' | 'i', text: string, x: number, y: number, size: number, s: number, o: { rot?: number; sy?: number; hop?: (i: number) => number; front?: boolean; color?: number } = {}): void {
  const k = size / NUMBER;
  const { rot = 0, sy = 1, color = set === 'n' ? PAPER : INK } = o;
  const zoom = Math.max(0.5, Math.ceil((k / s) * 4) / 4);
  const at: Place = { x, y, rot, sx: k, sy: k * sy };
  let w = 0;
  let i = 0;
  for (const c of text) {
    const up = o.hop?.(i++) ?? 0;
    at.x = x + Math.cos(rot) * w + Math.sin(rot) * up;
    at.y = y + Math.sin(rot) * w - Math.cos(rot) * up;
    const a = desk.art.advance.get(c) ?? 0;
    const pic = set === 'n'
      ? desk.prints.get(`n${c}:${zoom}:${color}`, [-10, -58, a + 13, 20], (p) => void p.text(c, 0, 0, NUMBER, color, { align: 'left', outline: 6.5, shadow: 4.5 }), zoom)
      : desk.prints.get(`i${c}:${zoom}:${color}`, [-3, -56, a + 3, 14], (p) => void p.text(c, 0, 0, NUMBER, color, { align: 'left' }), zoom);
    (o.front ? desk.frontPrint : desk.backPrint).pic(pic, at);
    w += a * k;
  }
}
