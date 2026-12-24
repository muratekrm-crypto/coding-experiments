import { curve, ell, noise1, type Painter, pathOf, poly, type Pts, toned } from '../ink.ts';
import { css, INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../palette.ts';
import { Hand, plate, quad } from '../street/kit.ts';
import type { MouthShape, Shape } from './types.ts';

export { arc, away, curve, ell, flipX, poly, put, rrect, toned } from '../ink.ts';
export { lumps, plate, quad } from '../street/kit.ts';

/** Line weights: outlines, details, fine. */
export const W = 9;
export const D = 5.6;
export const F = 3.6;

// Mixes of the six inks, as buildings wear them.
export const DEEP = mix(TURQUOISE, INK, 0.52);
export const NIGHT = mix(INK, TOMATO, 0.16);
export const MINT = mix(TURQUOISE, PAPER, 0.55);
export const SAND = mix(PAPER, SUNFLOWER, 0.34);
export const BLUSH = mix(PAPER, PINK, 0.5);
export const ORANGE = mix(SUNFLOWER, TOMATO, 0.5);
export const BRICK = mix(TOMATO, INK, 0.3);
export const WOOD = mix(ORANGE, INK, 0.24);
export const BRASS = mix(SUNFLOWER, TOMATO, 0.16);
export const STONE = mix(mix(PAPER, TOMATO, 0.14), SUNFLOWER, 0.16);
export const PLUM = mix(INK, PINK, 0.32);

/**
 * The `Hand` of the street with a few more parts. `bold` is for the small pictures on the horizon: every line `bold` times as thick, and
 * none that would be too thin to see.
 */
export class Kit extends Hand {
  constructor(p: Painter, readonly bold = 1) {
    super(p, INK, W, 1);
    if (bold === 1) return;
    const q = this.p;
    const line = q.line.bind(q);
    const tone = q.tone.bind(q);
    q.line = (pts, w, o) => (w < 5 ? q : line(pts, w * bold, o));
    q.tone = (shape, color, amount, o = {}) => tone(shape, color, amount, { ...o, pitch: (o.pitch ?? 7.5) * bold * 0.8 });
  }

  /** Halftone over a shape. */
  tone(s: Pts, color: number, amount: number | ((x: number, y: number) => number), pitch?: number): this {
    this.p.tone(s, toned(color), typeof amount === 'number' ? () => amount : amount, { slip: 0, pitch });
    return this;
  }
  /** Dark dots, for shadows under things. */
  dusk(s: Pts, amount: number | ((x: number, y: number) => number), pitch?: number): this {
    this.p.tone(s, INK, typeof amount === 'number' ? () => amount : amount, { slip: 0, pitch });
    return this;
  }
  /** Colour and outline, no shade. */
  piece(s: Pts, color: number, w = D, slip = 0.5): this {
    this.p.fill(s, color, { slip });
    return this.edge(s, w);
  }
  dot(x: number, y: number, r: number, color = INK): this {
    return this.flat(ell(x, y, r, r, 0, 10), color);
  }
  /** An outline drawn around whatever is painted in `draw`, clipped to a shape. */
  cut(s: Pts, w = D): this {
    return this.hole(s).edge(s, w);
  }
  /** Rivets, bulbs, studs in a row. */
  studs(x0: number, y0: number, x1: number, y1: number, n: number, r: number, color: number, w = 0): this {
    for (let i = 0; i < n; i++) {
      const t = n > 1 ? i / (n - 1) : 0.5;
      const [x, y] = [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
      if (w) this.dot(x, y, r + w);
      this.dot(x, y, r, color);
    }
    return this;
  }
  /** Lights on a wire between two nails. */
  lights(x0: number, y0: number, x1: number, y1: number, sag: number, n: number, colors: readonly number[], r = 7): this {
    const at = (t: number): [number, number] => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + sag * 4 * t * (1 - t)];
    const wire: number[] = [];
    for (let i = 0; i <= 10; i++) wire.push(...at(i / 10));
    this.line(wire, F, [1, 1]);
    for (let i = 0; i < n; i++) {
      const [x, y] = at((i + 0.5) / n);
      this.dot(x, y + r * 0.8, r + 2.6).dot(x, y + r * 0.8, r, colors[i % colors.length]!).dot(x - r * 0.3, y + r * 0.5, r * 0.28, PAPER);
    }
    return this;
  }
  /** Little flags on a string. */
  bunting(x0: number, y0: number, x1: number, y1: number, sag: number, n: number, colors: readonly number[], size = 22): this {
    const at = (t: number): [number, number] => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + sag * 4 * t * (1 - t)];
    for (let i = 0; i < n; i++) {
      const [ax, ay] = at((i + 0.12) / n);
      const [bx, by] = at((i + 0.88) / n);
      this.piece(poly(ax, ay, bx, by, (ax + bx) / 2, (ay + by) / 2 + size), colors[i % colors.length]!, F, 0.3);
    }
    const wire: number[] = [];
    for (let i = 0; i <= 10; i++) wire.push(...at(i / 10));
    return this.line(wire, F * 1.2, [1, 1]);
  }
  /** A railing of posts and two bars. */
  rail(x0: number, y0: number, x1: number, y1: number, h: number, n: number, color = PAPER, w = D): this {
    const bar = (k: number, t: number): void => {
      this.line([x0, y0 - h * k, x1, y1 - h * k], w + t, [1, 1]);
    };
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const [x, y] = [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
      this.line([x, y, x, y - h], w * 1.5, [1, 1]).line([x, y, x, y - h], w * 0.6, [1, 1], color);
    }
    for (const k of [0.5, 1]) {
      bar(k, w * 0.75);
      this.line([x0, y0 - h * k, x1, y1 - h * k], w * 0.75, [1, 1], color);
    }
    return this;
  }
  /** Bricks here and there. */
  bricks(x: number, y: number, w: number, h: number, n: number, seed: number, color: number): this {
    for (let i = 0; i < n; i++) {
      const bx = x + (noise1(i * 1.7 + 0.3, seed) * 0.5 + 0.5) * (w - 34);
      const by = y + (noise1(i * 2.1 + 0.6, seed + 3) * 0.5 + 0.5) * (h - 16);
      this.line([bx, by, bx + 24, by], F, [0.8, 0.5], color).line([bx + 10, by + 9, bx + 36, by + 9], F, [0.8, 0.5], color);
    }
    return this;
  }
  /** A light patch on something round and shiny. */
  shine(p: Pts, w: number, color = PAPER): this {
    return this.line(p, w, [0.35, 0.25], color);
  }
  /** Letters round a shape. */
  sign(s: string, x: number, y: number, size: number, max: number, color: number, ink = 0): this {
    return this.text(s, x, y, size, max, color, ink ? { shadow: ink, outline: ink * 0.8 } : {});
  }
}

/** The opening of an eye. */
export function opening(shape: Shape, rx: number, ry: number): number[] {
  if (shape === 'round') return ell(0, 0, rx, ry, 0, 14);
  if (shape === 'rect') return plate(-rx, -ry, rx * 2, ry * 2, Math.min(rx, ry) * 0.2);
  return [-rx, ry, -rx, ry, -rx, -ry * 0.2, -rx * 0.86, -ry * 0.66, -rx * 0.46, -ry * 0.95, 0, -ry * 1.04, rx * 0.46, -ry * 0.95, rx * 0.86, -ry * 0.66, rx, -ry * 0.2, rx, ry, rx, ry];
}

/** Half the width of an opening at the height y (-1 = top … 1 = bottom), in parts of rx. */
export function openAt(shape: Shape, y: number): number {
  if (shape === 'rect') return 1;
  if (shape === 'round' || y < -0.1) return Math.sqrt(Math.max(0, 1 - y * y));
  return 1;
}

/** Glass of a lit window: paper, a little warm at the top. */
export function glass(shape: Shape, rx: number, ry: number, color = PAPER) {
  return (k: Kit): void => {
    const s = opening(shape, rx * 1.05, ry * 1.05);
    k.flat(s, color);
    k.tone(s, mix(color, SUNFLOWER, 0.6), (_x, y) => 0.55 * Math.max(0, -(y + ry * 0.2) / ry));
  };
}

/** The frame round it: metal, wood or stone, `w` wide. */
export function rim(shape: Shape, rx: number, ry: number, w: number, color: number, more?: (k: Kit) => void) {
  return (k: Kit): void => {
    const out = opening(shape, rx + w, ry + w);
    const inn = opening(shape, rx, ry);
    k.p.fill(out, color, { slip: 0.6 });
    k.tone(out, color, (x, y) => Math.max(0, (x * 0.5 + y * 0.866) / (ry + w)) * 0.7);
    more?.(k);
    k.shine([-rx - w * 0.5, -ry * 0.2, -rx * 0.8 - w * 0.35, -ry * 0.72 - w * 0.3], Math.max(3, w * 0.22));
    k.hole(inn);
    k.edge(out, W * 0.9).edge(inn, D);
  };
}

/** Heads at the window: somebody stands in each eye, and is its pupil. `r` = radius. */
export function pupil(r: number, hat: 'cap' | 'bun' | 'grad' | 'towel' | 'hard' | 'bald' | 'pilot' | 'curlers' | 'beanie' | 'none') {
  return (k: Kit): void => {
    const s = (...v: number[]): number[] => v.map((e) => e * r);
    k.flat(ell(0, 0, r * 0.94, r, 0, 14), INK);
    if (hat === 'cap') k.flat(s(-1, -0.62, -0.92, -1.12, 0, -1.34, 0.92, -1.12, 1, -0.62), INK).line(s(-0.9, -0.74, 0, -0.92, 0.9, -0.74), r * 0.13, [0.6, 0.6], PAPER);
    if (hat === 'bun') k.dot(0, -r * 1.14, r * 0.36);
    if (hat === 'grad') k.flat(poly(...s(-1.25, -0.86, 0, -1.3, 1.25, -0.86, 0, -0.5)), INK);
    if (hat === 'towel') k.flat(s(-0.8, -0.6, -0.9, -1.1, 0, -1.4, 0.8, -1.2, 1.05, -0.7), INK).line(s(-0.6, -0.86, 0.3, -1.12), r * 0.12, [0.4, 0.4], PAPER);
    if (hat === 'hard') k.flat(s(-1.2, -0.55, -0.9, -0.8, -0.7, -1.24, 0, -1.36, 0.7, -1.24, 0.9, -0.8, 1.2, -0.55), mix(SUNFLOWER, INK, 0.2)).line(s(-1.2, -0.55, 0, -0.68, 1.2, -0.55), r * 0.2, [1, 1]);
    if (hat === 'pilot') k.flat(s(-0.95, -0.62, -1.1, -1.12, 0, -1.38, 1.1, -1.12, 0.95, -0.62), INK).line(s(-0.7, -0.74, 0, -0.86, 0.7, -0.74), r * 0.13, [1, 1], SUNFLOWER);
    if (hat === 'curlers') for (const x of [-0.6, 0, 0.6]) k.dot(x * r, -r * (1.12 - 0.3 * Math.abs(x)), r * 0.32).dot(x * r, -r * (1.12 - 0.3 * Math.abs(x)), r * 0.16, PINK);
    if (hat === 'beanie') k.dot(0, -r * 1.12, r * 0.26);
    // The eyes of whoever stands there are the gleam in the eye.
    k.flat(ell(-0.36 * r, -0.3 * r, 0.25 * r, 0.31 * r, 0, 10), PAPER).flat(ell(0.3 * r, -0.3 * r, 0.21 * r, 0.27 * r, 0, 10), PAPER);
    k.dot(-0.3 * r, -0.24 * r, 0.09 * r).dot(0.34 * r, -0.24 * r, 0.08 * r);
  };
}

/** Slats of a blind or a roller shutter, to come down over a window. */
export function slats(shape: Shape, rx: number, ry: number, color: number, n = 7, more?: (k: Kit) => void) {
  return (k: Kit): void => {
    const s = opening(shape, rx * 1.05, ry * 1.05);
    k.flat(s, color);
    k.within(s, () => {
      for (let i = 0; i < n; i++) {
        const y = -ry + ((i + 1) * ry * 2) / n;
        k.line([-rx * 1.1, y, 0, y + 2, rx * 1.1, y], F, [1, 1]);
        k.line([-rx * 0.9, y - (ry * 1.3) / n, rx * 0.4, y - (ry * 1.3) / n], F * 0.7, [0.5, 0.3], mix(color, PAPER, 0.5));
      }
      more?.(k);
    });
    k.tone(s, color, (x) => 0.45 * Math.max(0, x / rx));
  };
}

export interface MouthStyle {
  frame: number;
  teeth: number;
  /** 'blocks' (default), 'keys' of a piano, 'columns', 'tyres' (round fenders), 'cloth' (scallops). */
  kind?: 'blocks' | 'keys' | 'columns' | 'tyres' | 'cloth';
  n?: number;
  tongue?: number;
  /** Width of the frame. */
  w?: number;
  inside?: number;
  more?: (k: Kit, m: MouthShape, shape: Pts) => void;
}

/** A mouth `w` × `h` round about (0, 0), built like a door: frame, dark inside, teeth of whatever is at hand. */
export function mouth(w: number, h: number, o: MouthStyle): (k: Kit, m: MouthShape) => void {
  const [a, b] = [w / 2, h / 2];
  const shapes: Record<MouthShape, number[]> = {
    smile: [-1, -0.42, -1, -0.42, -0.5, -0.2, 0, -0.14, 0.5, -0.2, 1, -0.42, 1, -0.42, 0.84, 0.2, 0.44, 0.62, 0, 0.74, -0.44, 0.62, -0.84, 0.2],
    smirk: [-0.8, 0.02, -0.66, -0.12, -0.3, 0.06, 0.2, -0.04, 0.78, -0.5, 0.78, -0.5, 0.98, -0.36, 0.84, 0.22, 0.4, 0.62, -0.1, 0.62, -0.56, 0.38],
    roar: [-0.94, -0.72, -0.94, -0.72, 0, -0.84, 0.94, -0.72, 0.94, -0.72, 0.9, 0.1, 0.62, 0.84, 0, 1.08, -0.62, 0.84, -0.9, 0.1],
    flat: [-0.96, 0.44, -0.82, 0, -0.42, -0.38, 0, -0.46, 0.42, -0.38, 0.82, 0, 0.96, 0.44, 0.84, 0.56, 0.42, 0.22, 0, 0.14, -0.42, 0.22, -0.84, 0.56],
    wavy: [-0.94, 0.1, -0.8, -0.26, -0.46, -0.08, -0.12, -0.3, 0.2, -0.1, 0.52, -0.32, 0.9, -0.12, 0.98, 0.14, 0.8, 0.42, 0.46, 0.2, 0.14, 0.44, -0.2, 0.22, -0.52, 0.46, -0.84, 0.36],
    grit: [-1, 0, -0.92, -0.52, -0.5, -0.66, 0, -0.6, 0.5, -0.68, 0.92, -0.56, 1.02, 0, 0.94, 0.52, 0.5, 0.62, 0, 0.56, -0.5, 0.64, -0.92, 0.5],
    scream: [-0.62, -0.7, 0, -0.96, 0.62, -0.72, 0.8, -0.1, 0.7, 0.66, 0.3, 1.02, -0.3, 1.02, -0.7, 0.66, -0.8, -0.1],
    sleep: [-0.42, -0.1, -0.2, -0.36, 0.16, -0.34, 0.44, -0.06, 0.4, 0.4, 0.06, 0.62, -0.32, 0.44],
  };
  return (k, m) => {
    const s = shapes[m].map((v, i) => v * (i % 2 ? b : a));
    const w0 = o.w ?? 12;
    k.p.line(s, w0 * 2 + W * 1.7, { closed: true, press: 0, uneven: 0.06 });
    k.p.line(s, w0 * 2 - 2, { closed: true, press: 0, uneven: 0.06, color: o.frame });
    k.flat(s, o.inside ?? mix(INK, TOMATO, 0.22));
    k.within(s, () => {
      if (o.tongue !== undefined && (m === 'scream' || m === 'smile' || m === 'sleep' || m === 'roar')) {
        const t = ell(a * 0.06, b * (m === 'scream' || m === 'roar' ? 0.86 : 0.72), a * (m === 'sleep' ? 0.32 : 0.5), b * 0.44, 0, 12);
        k.piece(t, o.tongue, F).line([a * 0.06, b * 0.5, a * 0.06, b], F, [0.4, 1]);
      }
      const n = o.n ?? 7;
      const teeth = (y0: number, y1: number, up: boolean): void => {
        for (let i = 0; i < n; i++) {
          const x0 = -a * 1.04 + (i * a * 2.08) / n;
          const x1 = x0 + (a * 2.08) / n;
          const c = (x0 + x1) / 2;
          if (o.kind === 'tyres') {
            const r = (x1 - x0) * 0.54;
            const y = up ? y1 - r * 0.7 : y0 + r * 0.7;
            k.piece(ell(c, y, r, r * 1.05, 0, 12), o.teeth, F).piece(ell(c, y, r * 0.42, r * 0.42, 0, 10), mix(INK, TOMATO, 0.22), F * 0.8);
          } else if (o.kind === 'columns') {
            const q = (x1 - x0) * 0.32;
            k.piece(poly(c - q, y0, c + q, y0, c + q * 0.86, y1, c - q * 0.86, y1), o.teeth, F, 0.3);
            k.line([c - q * 0.3, y0 + 6, c - q * 0.3, y1 - 6], F * 0.6, [1, 1]).line([c + q * 0.34, y0 + 6, c + q * 0.34, y1 - 6], F * 0.6, [1, 1]);
            const e = up ? y1 : y0;
            k.piece(plate(c - q * 1.5, e - 5, q * 3, 10, 3), o.teeth, F, 0);
          } else if (o.kind === 'cloth') {
            const c2 = i % 2 ? PAPER : o.teeth;
            k.piece(up ? [x0, y0, x0, y0, x1, y0, x1, y0, x1, y1 - 8, x1, y1 - 8, c, y1 + 6, x0, y1 - 8, x0, y1 - 8] : [x0, y1, x0, y1, x0, y0 + 8, x0, y0 + 8, c, y0 - 6, x1, y0 + 8, x1, y0 + 8, x1, y1, x1, y1], c2, F, 0.2);
          } else {
            k.piece(plate(x0, y0, x1 - x0, y1 - y0, 6), o.teeth, F, 0.2);
            if (o.kind === 'keys' && up && i % 7 !== 2 && i % 7 !== 6) k.flat(plate(x1 - (x1 - x0) * 0.26, y0 - 4, (x1 - x0) * 0.52, (y1 - y0) * 0.62, 3), INK);
          }
        }
        k.tone(quad(-a * 1.1, up ? y0 : y1 - (y1 - y0) * 0.4, a * 2.2, (y1 - y0) * 0.4), o.teeth, 0.5);
      };
      if (m === 'grit') {
        teeth(-b * 0.74, -b * 0.02, true);
        teeth(-b * 0.02, b * 0.7, false);
      } else if (m === 'wavy') {
        teeth(-b * 0.5, b * 0.06, true);
        teeth(b * 0.06, b * 0.6, false);
      } else if (m === 'flat') teeth(-b * 0.5, b * 0.3, true);
      else if (m === 'smile') teeth(-b * 0.6, b * 0.12, true);
      else if (m === 'smirk') teeth(-b * 0.6, b * 0.3, true);
      else if (m === 'roar') teeth(-b * 0.95, -b * 0.28, true);
      else if (m === 'scream') teeth(-b * 1.05, -b * 0.46, true);
    });
    k.edge(s, D);
    o.more?.(k, m, s);
    if (m === 'grit' || m === 'wavy' || m === 'flat') for (const e of [-1, 1]) k.line([e * (a + w0 + 7), -b * 0.5, e * (a + w0 + 15), 0, e * (a + w0 + 7), b * 0.45], D, [0.3, 0.3]);
  };
}

/** A pattern for carpets and towels in a box: a frame, diamonds and stripes. */
export function rug(k: Kit, x: number, y: number, w: number, h: number, colors: readonly [number, number, number], n = 3): void {
  const [a, b, c] = colors;
  k.piece(plate(x, y, w, h, 4), a, D, 0.4);
  const e = Math.min(w, h) * 0.12;
  k.p.line(quad(x + e, y + e, w - e * 2, h - e * 2), D * 0.9, { closed: true, press: 0, color: b });
  const wide = w > h;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const [cx, cy] = wide ? [x + w * t, y + h / 2] : [x + w / 2, y + h * t];
    const r = Math.min(wide ? w / n : w, wide ? h : h / n) * 0.33;
    k.flat(poly(cx, cy - r, cx + r, cy, cx, cy + r, cx - r, cy), b).flat(poly(cx, cy - r * 0.55, cx + r * 0.55, cy, cx, cy + r * 0.55, cx - r * 0.55, cy), c);
  }
}

/** Fill of a long closed shape without the paper sliver of `Painter.fill`: for insides. */
export function pour(k: Kit, s: Pts, color: number): void {
  k.p.g.fillStyle = css(color);
  k.p.g.fill(pathOf(s));
}

/** Points of a closed line at even distances of about `gap`. */
export function resample(s: Pts, gap: number): number[] {
  const c = curve(s, true, 14);
  c.push(c[0]!, c[1]!);
  let total = 0;
  for (let i = 2; i < c.length; i += 2) total += Math.hypot(c[i]! - c[i - 2]!, c[i + 1]! - c[i - 1]!);
  const n = Math.max(12, Math.round(total / gap));
  const step = total / n;
  const out: number[] = [];
  let [need, run] = [0, 0];
  for (let i = 2; i < c.length && out.length < n * 2; i += 2) {
    const [x0, y0, x1, y1] = [c[i - 2]!, c[i - 1]!, c[i]!, c[i + 1]!];
    const d = Math.hypot(x1 - x0, y1 - y0);
    while (need <= run + d && out.length < n * 2) {
      const t = d > 0 ? (need - run) / d : 0;
      out.push(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
      need += step;
    }
    run += d;
  }
  return out;
}
