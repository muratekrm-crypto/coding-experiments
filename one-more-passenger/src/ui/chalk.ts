import { ell, InkBatch, noise1, poly, type Painter } from '../render/ink.ts';
import { css, INK, mix, PAPER } from '../render/palette.ts';
import { clamp01, outBack, sliceX, type Rect } from './kit.ts';
import type { Prints } from './prints.ts';
import { widthOf } from './prints.ts';

/** Small drawings between the words of a prompt: write them as '[hold]'. */
export const SIGNS = ['hold', 'let-go', 'space', 'enter', 'arrow', 'full', 'blow'] as const;
type Sign = (typeof SIGNS)[number];

export interface ChalkOpts {
  /** Height of the letters. Default 44; not under 26. */
  size?: number;
  /** Default PAPER, with an ink edge, so that it can be read on every ground. */
  color?: number;
  /** Bare chalk without the edge: only for the road and other dark places. */
  bare?: boolean;
  rot?: number;
  align?: 'left' | 'center';
  /** An arrow is drawn from the writing to here, with a bow (default 0.2; < 0 bends the other way). */
  to?: { x: number; y: number };
  bow?: number;
  /** Now is its moment, 0..1: it is full white (or its plate has its colour) and a little larger. At 0 it steps back. Without this a line is as it is. */
  lit?: number;
  /** Not on the bare picture, but in ink on a strip of paper of this colour: to be read before a street full of windows, too. */
  plate?: number;
  /** It is stuck on in one go instead of being written. */
  pop?: boolean;
}

interface Line {
  text: string;
  x: number;
  y: number;
  o: ChalkOpts;
  /** Seconds since it was begun, and since somebody began to wipe it off. */
  age: number;
  wiped: number;
  n: number;
  /** Where the arrow pointed as it was painted, seen from its tail. */
  arrow?: { x: number; y: number; side: number };
}

const WRITE = 0.5;
const WIPE = 0.3;

/**
 * The prompts of the first minutes, written in chalk (or painted) in the scene itself. The caller says what, where and when it is
 * done; there is one line for each id.
 *
 *   hud.chalk.write('shove', '[hold] press', 300, 1046, { to: { x: 520, y: 700 } });
 *   hud.chalk.wipe('shove');
 *
 * ATTACH: `view` hangs in the hud. It has design units, so it may as well go to `street.actors`, behind people and bus.
 */
export class Chalk {
  readonly view: InkBatch['view'];
  /** The window: kept up to date by the Hud. */
  visible: Rect = { x: 0, y: 0, width: 1920, height: 1080 };
  private readonly batch: InkBatch;
  private readonly lines = new Map<string, Line>();
  private readonly old: Line[] = [];
  private n = 0;

  constructor(private readonly prints: Prints) {
    this.batch = new InkBatch(prints.source, 'chalk');
    this.batch.boil = 0;
    this.view = this.batch.view;
  }

  write(id: string, text: string, x: number, y: number, o: ChalkOpts = {}): void {
    const have = this.lines.get(id);
    if (have && have.text === text) {
      have.x = x;
      have.y = y;
      // What it points at may have moved, too.
      if (o.to || o.lit !== undefined || o.plate !== undefined) have.o = o;
      return;
    }
    this.wipe(id);
    this.lines.set(id, { text, x, y, o, age: 0, wiped: -1, n: ++this.n });
  }
  wipe(id: string): void {
    const l = this.lines.get(id);
    if (!l) return;
    l.wiped = 0;
    this.old.push(l);
    this.lines.delete(id);
  }
  wipeAll(): void {
    for (const id of [...this.lines.keys()]) this.wipe(id);
  }
  /** What is written there now, without the arrows: nobody else puts anything on it. */
  boxes(): Rect[] {
    return [...this.lines.values()].map((l) => {
      const { wide, size, px, py } = this.lay(l);
      return { x: px + (l.o.align === 'left' ? 0 : -wide / 2) - 8, y: py - size, width: wide + 16, height: size * 1.4 };
    });
  }
  /** How wide this will be. */
  static width(text: string, size: number): number {
    return parse(text).reduce((w, c) => w + width(c, size), 0);
  }
  has(id: string): boolean {
    return this.lines.has(id);
  }

  update(dt: number): void {
    for (const l of this.lines.values()) l.age += dt;
    for (const l of this.old) l.wiped += dt;
    let j = 0;
    for (const l of this.old) if (l.wiped < WIPE) this.old[j++] = l;
    this.old.length = j;
  }

  draw(time: number): void {
    const b = this.batch;
    b.begin();
    for (const l of [...this.old, ...this.lines.values()]) this.line(l);
    b.end(time);
  }
  destroy(): void {
    this.batch.destroy();
  }

  /** It never runs out of the window. */
  private lay(l: Line): { size: number; wide: number; px: number; py: number } {
    const size = Math.max(26, l.o.size ?? 44);
    const wide = Chalk.width(l.text, size);
    const v = this.visible;
    const left = l.o.align === 'left' ? 0 : -wide / 2;
    return {
      size, wide, px: Math.max(v.x + 24 - left, Math.min(v.x + v.width - 24 - wide - left, l.x)), py: Math.max(v.y + size + 20, Math.min(v.y + v.height - size * 0.4, l.y)),
    };
  }

  private line(l: Line): void {
    const { size, wide, px, py } = this.lay(l);
    if (l.o.plate !== undefined) return this.strip(l, l.o.plate);
    const color = l.o.color ?? PAPER;
    const bits = parse(l.text);
    const x0 = l.o.align === 'left' ? 0 : -wide / 2;
    const edge = color === PAPER && !l.o.bare ? size * 0.2 : 0;
    const paint = (color: number) => this.prints.get(`chalk:${l.text}:${size}:${color}:${edge}`, [x0 - 8, -size - 6, x0 + wide + 10, size * 0.42], (p) => {
      for (const under of edge ? [true, false] : [false]) {
        let x = x0;
        for (const c of bits) {
          if (c.sign === 'full' || c.sign === 'blow') under || paintFace(p, c.sign, x, size, color);
          else if (c.sign) paintSign(p, c.sign, x, size, under ? INK : color, under ? edge : 0);
          else if (!under) p.text(c.text, x, 0, size, color, { align: 'left', outline: edge / 2 });
          x += width(c, size);
        }
      }
      rough(p, x0 - 8, -size - 6, wide + 18, size * 1.6, l.n, edge ? 0.3 : color === PAPER ? 1 : 0.35);
    });
    const from = l.wiped >= 0 ? clamp01(l.wiped / WIPE) : 0;
    const till = clamp01(l.age / WRITE);
    if (till <= from) return;
    const rot = l.o.rot ?? -0.02;
    const { lit } = l.o;
    if (lit === undefined) this.batch.pic(sliceX(paint(color), from, till), { x: px, y: py, rot }, edge ? 1 : 0.94);
    else {
      const sx = 1 + 0.07 * lit;
      this.batch.pic(sliceX(paint(color), from, till), { x: px, y: py, rot, sx }, 0.42 + 0.58 * lit);
    }
    this.point(l, from, color, edge);
  }

  /** Ink on a strip of paper. */
  private strip(l: Line, plate: number): void {
    const { size, wide, px, py } = this.lay(l);
    const x0 = l.o.align === 'left' ? 0 : -wide / 2;
    const pad = size * 0.3;
    const lean = 1.5 + 2 * noise1(l.n * 1.7, 5);
    const paint = (plate: number) => this.prints.get(`strip:${l.text}:${size}:${plate}`, [x0 - pad - 7, -size * 1.02 - 8, x0 + wide + pad + 11, size * 0.4 + 11], (p) => {
      const [a, b, c, d] = [x0 - pad, x0 + wide + pad, -size * 0.98, size * 0.36];
      p.solid(poly(a, c + lean, b, c - lean * 0.4, b + 2, d, a - 1, d + 1), plate, Math.max(3.4, size * 0.1), { shade: 0 });
      let x = x0;
      for (const c of parse(l.text)) {
        if (c.sign === 'full' || c.sign === 'blow') paintFace(p, c.sign, x, size, PAPER);
        else if (c.sign) paintSign(p, c.sign, x, size, INK, 0);
        else p.text(c.text, x, 0, size, INK, { align: 'left' });
        x += width(c, size);
      }
    });
    const from = l.wiped >= 0 ? clamp01(l.wiped / WIPE) : 0;
    const till = l.o.pop ? 1 : clamp01(l.age / WRITE);
    if (till <= from) return;
    const rot = l.o.rot ?? -0.02;
    const { lit } = l.o;
    const k = (l.o.pop ? 0.6 + 0.4 * outBack(clamp01(l.age / 0.16), 2.2) : 1) * (lit === undefined ? 1 : 0.97 + 0.08 * lit);
    const at = { x: px, y: py, rot, sx: k };
    if (lit === undefined || lit > 0.98) this.batch.pic(sliceX(paint(plate), from, till), at);
    else {
      this.batch.pic(sliceX(paint(mix(PAPER, plate, 0.16)), from, till), at, 0.9);
      if (lit > 0.02) this.batch.pic(sliceX(paint(plate), from, till), at, lit);
    }
    this.point(l, from, plate, size * 0.2);
  }

  /** The arrow, if it has one. */
  private point(l: Line, from: number, color: number, edge: number): void {
    const { to } = l.o;
    if (!to) return;
    const { size, wide, px, py } = this.lay(l);
    const drawn = clamp01((l.age - WRITE) / 0.3);
    if (drawn <= 0) return;
    // The arrow leaves the writing on the side it is needed.
    const side = Math.sign(to.x - px) || 1;
    const near = Math.abs(to.x - px) < wide / 2 + 20;
    const sx = l.o.align === 'left' ? (side > 0 ? wide + 16 : -16) : near ? 0 : side * (wide / 2 + 18);
    const sy = near ? (to.y < py ? -size - 10 : size * 0.5) : -size * 0.34;
    // It is painted once. Where it points to may breathe or sway: then the same arrow turns and stretches with it, and only for a
    // large move there is a new one.
    const [wx, wy] = [to.x - px - sx, to.y - py - sy];
    const long = Math.hypot(wx, wy) || 1;
    let was = l.arrow;
    let [turn, stretch] = [0, 1];
    if (was) {
      turn = Math.atan2(wy, wx) - Math.atan2(was.y, was.x);
      turn -= Math.PI * 2 * Math.round(turn / (Math.PI * 2));
      stretch = long / (Math.hypot(was.x, was.y) || 1);
    }
    if (!was || was.side !== side || Math.abs(turn) > 0.45 || stretch < 0.65 || stretch > 1.5) {
      was = l.arrow = { x: Math.round(wx), y: Math.round(wy), side };
      [turn, stretch] = [0, 1];
    }
    const [dx, dy] = [was.x, was.y];
    const bow = l.o.bow ?? 0.2;
    const [mx, my] = [dx / 2 - dy * bow, dy / 2 + dx * bow];
    const [ex, ey] = [dx, dy];
    const a = Math.atan2(ey - my, ex - mx);
    const head = 24;
    const box = [Math.min(0, mx, ex) - 34, Math.min(0, my, ey) - 34, Math.max(0, mx, ex) + 34, Math.max(0, my, ey) + 34] as const;
    const arrow = this.prints.get(`arrow:${dx}:${dy}:${bow}:${color}`, box, (p) => {
      const draw = (w: number, c: number): void => {
        p.line([0, 0, mx, my, ex, ey], w, { color: c, ends: [0.6, 1], uneven: 0.4 });
        p.line([ex + Math.cos(a + 2.5) * head, ey + Math.sin(a + 2.5) * head, ex, ey, ex, ey, ex + Math.cos(a - 2.5) * head, ey + Math.sin(a - 2.5) * head], w, { color: c, ends: [0.7, 0.7], uneven: 0.3 });
      };
      if (edge) draw(8 + edge, INK);
      draw(8, color);
      rough(p, box[0], box[1], box[2] - box[0], box[3] - box[1], l.n + 7, edge ? 0.3 : color === PAPER ? 1 : 0.35);
    });
    const [f, t] = side > 0 ? [from, drawn] : [1 - drawn, 1 - from];
    if (t > f) this.batch.pic(sliceX(arrow, f, t), { x: px + sx, y: py + sy, rot: turn, sx: stretch }, edge ? 1 : 0.94);
  }
}

interface Bit {
  text: string;
  sign: Sign | null;
}
function parse(text: string): Bit[] {
  return text.split(/(\[[a-z-]+\])/).filter(Boolean).map((s) => {
    const name = s.slice(1, -1) as Sign;
    return s.startsWith('[') && SIGNS.includes(name) ? { text: '', sign: name } : { text: s, sign: null };
  });
}
const width = (b: Bit, size: number): number => (b.sign ? { hold: 0.95, 'let-go': 0.95, space: 2.9, enter: 2.3, arrow: 1.4, full: 1.35, blow: 1.7 }[b.sign] * size : widthOf(b.text, size, 'Tabela Display'));

function paintSign(p: Painter, sign: Sign, x: number, size: number, color: number, fat: number): void {
  const k = size / 44;
  const w = 3.6 * k + fat;
  const o = { color, uneven: 0.35 } as const;
  const X = (v: readonly number[]): number[] => v.map((n, i) => (i % 2 ? n * k : x + n * k));
  if (sign === 'hold' || sign === 'let-go') {
    // A mouse with its left button down, or springing up.
    p.line(X([6, -20, 8, -33, 18, -36, 28, -33, 30, -20, 30, -4, 25, 6, 18, 8, 11, 6, 6, -4]), w, { ...o, closed: true, press: 0 });
    p.line(X([6, -18, 18, -17, 30, -18]), w, o).line(X([18, -35, 18, -18]), w, o);
    if (sign === 'hold') {
      p.g.save();
      p.g.beginPath();
      p.g.fillStyle = css(color);
      const s = X([8, -20, 9, -31, 17, -34, 17, -19]);
      s.forEach((v, i) => i % 2 === 0 && (i ? p.g.lineTo(v, s[i + 1]!) : p.g.moveTo(v, s[i + 1]!)));
      p.g.fill();
      p.g.restore();
    } else for (const q of [[2, -38, -4, -45], [12, -42, 11, -50], [-1, -28, -8, -30]]) p.line(X(q), w, o);
  } else if (sign === 'arrow') {
    p.line(X([4, -15, 28, -17, 50, -15]), w + 1.8 * k, o).line(X([36, -28, 52, -15, 52, -15, 37, -3]), w + 1.8 * k, o);
  } else {
    const [long, word] = sign === 'space' ? [118, 'Space'] : [92, 'Enter'];
    p.line(X([5, -34, 5, -34, long, -36, long, -36, long + 1, 6, long + 1, 6, 6, 8, 6, 8]), w, { ...o, closed: true, press: 0 });
    p.text(word, x + ((long + 6) / 2) * k, -6 * k, 30 * k, color, { font: 'Tabela Text', outline: fat / 2 });
  }
}

/** Somebody with their cheeks full of air, or blowing it all out: what the words beside it say, for whoever does not read them. */
function paintFace(p: Painter, sign: 'full' | 'blow', x: number, size: number, color: number): void {
  const k = size / 44;
  const X = (v: readonly number[]): number[] => v.map((n, i) => (i % 2 ? n * k : x + n * k));
  const o = { shade: 0, slip: 0 } as const;
  const [cx, cy] = [27, -16];
  if (sign === 'full') {
    // Wide as a balloon, lips shut.
    p.solid(X([cx, cy - 25, cx + 17, cy - 20, cx + 27, cy + 2, cx + 22, cy + 20, cx, cy + 25, cx - 22, cy + 20, cx - 27, cy + 2, cx - 17, cy - 20]), color, 5 * k, o);
    for (const s of [-1, 1]) {
      p.blot(X(ell(cx + s * 8, cy - 7, 3, 4.4)));
      p.line(X([cx + s * 10, cy + 3, cx + s * 19, cy + 6, cx + s * 19, cy + 15, cx + s * 11, cy + 18]), 3 * k, { ends: [0.4, 0.4] });
    }
    p.line(X([cx - 4, cy + 11, cx, cy + 9, cx + 4, cy + 11]), 3.6 * k);
    return;
  }
  // Thin, eyes shut, and a long breath out to the right.
  p.solid(X([cx - 5, cy - 25, cx + 9, cy - 21, cx + 13, cy - 4, cx + 15, cy + 12, cx + 6, cy + 25, cx - 9, cy + 24, cx - 18, cy + 8, cx - 17, cy - 14]), color, 5 * k, o);
  p.line(X([cx - 11, cy - 6, cx - 7, cy - 4, cx - 3, cy - 7]), 3 * k).line(X([cx + 2, cy - 7, cx + 6, cy - 4, cx + 10, cy - 7]), 3 * k);
  p.blot(X(ell(cx + 10, cy + 9, 4.6, 5.4)));
  for (const [y, from, to] of [[-3, 24, 38], [8, 22, 44], [19, 24, 36]] as const) {
    const s = X([cx + from, cy + y, cx + (from + to) / 2, cy + y + (y - 8) * 0.18 - 1, cx + to, cy + y + (y - 8) * 0.35]);
    p.line(s, 9 * k, { ends: [0.7, 0.4] }).line(s, 4.4 * k, { color, ends: [0.6, 0.2] });
  }
}

/** Chalk does not reach the pits of the road. */
function rough(p: Painter, x: number, y: number, w: number, h: number, seed: number, much: number): void {
  const { g } = p;
  g.save();
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = css(INK);
  g.beginPath();
  const n = Math.min(1800, Math.round((w * h * much) / 34));
  for (let i = 0; i < n; i++) {
    const a = noise1(i * 1.71 + 0.3, seed + 3) * 0.5 + 0.5;
    const b = noise1(i * 2.37 + 0.7, seed + 17) * 0.5 + 0.5;
    const r = 0.5 + 1.2 * (noise1(i * 3.1 + 0.5, seed) * 0.5 + 0.5) ** 3;
    const px = x + a * w;
    const py = y + b * h;
    g.moveTo(px + r * 1.8, py);
    g.ellipse(px, py, r * 1.8, r * 0.8, -0.5, 0, Math.PI * 2);
  }
  g.fill();
  g.restore();
}
