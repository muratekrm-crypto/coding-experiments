import { type Painter, type PicAtlas, toned } from '../../ink.ts';
import { ell, Hand, poly, quad, rrect } from '../kit.ts';
import { DARK, LINE, LIT, mix, PAPER, SUNFLOWER, TOMATO } from './colors.ts';

export type Box = readonly [number, number, number, number];
/** A window that can be lit: upper left corner and size, in the units of its picture. A fifth number says how: 1 = a round one. */
export type Light = readonly [x: number, y: number, w: number, h: number, round?: 1];
export type Paint = (o: Pen) => void;

/** Everything in this street is seen from far away: bold lines and coarse dots, on a small sheet. */
export const WEIGHT = 9;
const PITCH = 13;

export class Pen extends Hand {
  constructor(p: Painter, ink = LINE, w = WEIGHT, slip = 1.7) {
    super(p, ink, w, slip);
    const tone = this.p.tone.bind(this.p);
    this.p.tone = (s, c, a, o) => (tone(s, c, a, { pitch: PITCH, ...o }), this.p);
  }

  /** Windows that are dark until somebody lights them. */
  panes(lights: readonly Light[], frame: number): this {
    for (const [x, y, w, h, round] of lights) {
      const s = round ? ell(x + w / 2, y + h / 2, w / 2, h / 2) : quad(x, y, w, h);
      this.flat(s, DARK).p.line(s, this.w * 1.25, { closed: true, press: 0, color: this.ink }).line(s, this.w * 0.42, { closed: true, press: 0, color: frame });
    }
    return this;
  }
  /** A wall, darker towards the street. */
  wall(x: number, y: number, w: number, h: number, color: number, o: { shade?: number; w?: number } = {}): this {
    return this.block(quad(x, y, w, h), color, { w: o.w, tone: (xx, yy) => (o.shade ?? 0.5) * Math.max(0, (yy - y) / h - 0.35) + 0.3 * Math.max(0, (xx - x - w * 0.8) / (w * 0.2)) });
  }
  sign(x: number, y: number, w: number, h: number, words: string, bg: number, fg: number, o: { font?: string; size?: number } = {}): this {
    this.board(x - w / 2, y - h / 2, w, h, bg, { r: 10, w: this.w * 0.9, shade: 0.25 });
    const size = h * (o.size ?? 0.66);
    return this.text(words, x, y + size * 0.36, size, w - h * 0.6, fg, { shadow: o.font ? undefined : size * 0.07, ink: DARK, font: o.font });
  }
  /** A row of columns with their feet and heads. */
  columns(x0: number, x1: number, n: number, y0: number, y1: number, r: number, color: number): this {
    for (let i = 0; i < n; i++) {
      const x = x0 + ((x1 - x0) * i) / (n - 1);
      this.block(quad(x - r, y0, r * 2, y1 - y0), color, { w: this.w * 0.8, tone: (xx) => 0.7 * Math.max(0, (xx - x) / r) });
      this.line([x - r * 0.35, y0 + 20, x - r * 0.35, y1 - 20], this.w * 0.35, [1, 1]);
      for (const y of [y0, y1]) this.box(x - r * 1.45, y - (y === y1 ? 16 : 0), r * 2.9, 16, color, { w: this.w * 0.7, shade: 0 });
    }
    return this;
  }
  /** Half a ball on a wall, with a spike on top. */
  dome(x: number, y: number, rx: number, ry: number, color: number, spike = 30): this {
    const s = [x - rx, y, x - rx, y, x - rx * 0.96, y - ry * 0.42, x - rx * 0.62, y - ry * 0.84, x, y - ry, x + rx * 0.62, y - ry * 0.84, x + rx * 0.96, y - ry * 0.42, x + rx, y, x + rx, y];
    this.block(s, color, { shade: 0.7 });
    if (spike) this.line([x, y - ry, x, y - ry - spike], this.w * 0.8, [1, 0.5]).flat(ell(x, y - ry - spike * 0.55, this.w * 0.95), SUNFLOWER).p.line(ell(x, y - ry - spike * 0.55, this.w * 0.95), this.w * 0.5, { closed: true, color: this.ink });
    return this;
  }
  /** What anything round in a lattice would be: a mast of iron. */
  lattice(x: number, y0: number, y1: number, r: number, w = this.w * 0.55): this {
    for (const k of [-1, 1]) this.line([x + k * r, y1, x + k * r, y0], w * 1.4, [1, 1]);
    const n = Math.max(2, Math.round((y1 - y0) / (r * 2.4)));
    for (let i = 0; i < n; i++) {
      const [a, b] = [y0 + ((y1 - y0) * i) / n, y0 + ((y1 - y0) * (i + 1)) / n];
      this.line([x - r, a, x + r, b], w, [1, 1]).line([x + r, a, x - r, b], w, [1, 1]);
    }
    return this;
  }
}

export const grid = (x: number, y: number, cols: number, rows: number, w: number, h: number, dx: number, dy: number, skip: readonly number[] = []): Light[] =>
  Array.from({ length: cols * rows }, (_, i): Light => [x + (i % cols) * dx, y + Math.floor(i / cols) * dy, w, h]).filter((_, i) => !skip.includes(i));

/** Lit windows, one unit = one unit, to be stretched over any pane; the origin is the middle. */
export const PANE = { w: 60, h: 76 } as const;
export function paintPanes(at: PicAtlas<string>): void {
  const box: Box = [-PANE.w / 2, -PANE.h / 2, PANE.w / 2, PANE.h / 2];
  const [w, h] = [PANE.w, PANE.h];
  for (let i = 0; i < 4; i++) at.add(`lit${i}`, box, (p) => {
    const o = new Pen(p, LINE, 7, 0);
    const s = quad(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8);
    o.flat(s, LIT).p.tone(s, mix(SUNFLOWER, TOMATO, 0.42), (_x, y) => 0.55 * Math.max(0, (y + 6) / 44), { slip: 0, pitch: 9 });
    o.flat(poly(-24, 40, 2, -40, 14, -40, -12, 40), mix(LIT, PAPER, 0.6));
    const dark = mix(TOMATO, LINE, 0.45);
    // Somebody is at home: a head, a plant, a curtain, a cat.
    if (i === 1) o.flat(ell(8, 6, 13, 15), dark).flat([-14, 44, -10, 26, 8, 18, 26, 26, 30, 44], dark);
    if (i === 2) for (const k of [-1, 1]) o.flat([k * 34, -44, k * 34, -44, k * 3, -44, k * 3, -44, k * 10, -8, k * 24, 12, k * 34, 14, k * 34, 14], mix(TOMATO, SUNFLOWER, 0.24));
    if (i === 3) o.flat([-20, 40, -18, 18, -8, 8, 6, 14, 10, 40], dark).flat([-20, 10, -20, 10, -18, -6, -18, -6, -8, 0, 2, -6, 2, -6, 4, 10, -8, 18], dark);
    if (i !== 1) o.line([0, -h / 2, 0, h / 2], 5.5, [1, 1]).line([-w / 2, -8, w / 2, -8], 5.5, [1, 1]);
  }, 0.8);
  at.add('litround', [-30, -30, 30, 30], (p) => {
    const o = new Pen(p, LINE, 7, 0);
    o.flat(ell(0, 0, 28), LIT).p.tone(ell(0, 0, 28), mix(SUNFLOWER, TOMATO, 0.42), (_x, y) => 0.5 * Math.max(0, y / 28), { slip: 0, pitch: 9 });
    o.flat(ell(-7, -8, 9, 7, -0.5), mix(LIT, PAPER, 0.75));
  }, 0.8);
}
export { ell, poly, quad, rrect, toned };
