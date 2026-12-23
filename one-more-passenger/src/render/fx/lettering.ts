import type { InkBatch, Place } from '../ink.ts';
import { NUMBER_SIZE, type FxArt } from './art.ts';
import { clamp01, outBack } from './ease.ts';

interface Shown {
  kind: 'stamp' | 'pop' | 'number';
  text: string;
  sub: string;
  x: number;
  y: number;
  size: number;
  tilt: number;
  age: number;
  hold: number;
  hit: boolean;
  coin: boolean;
  onHit: (() => void) | null;
}

/** Seconds from the start of a stamp until it hits. */
export const SLAM = 0.1;
const LEAVE = 0.2;

/** Painted words and numbers that arrive with a bang and leave again. */
export class Lettering {
  private readonly list: Shown[] = [];
  private readonly place: Required<Place> = { x: 0, y: 0, rot: 0, sx: 1, sy: 1 };

  constructor(private readonly art: FxArt) {}

  get busy(): boolean {
    return this.list.length > 0;
  }

  has(text: string): boolean {
    return this.art.words.has(text);
  }

  size(text: string): { w: number; h: number } {
    const w = this.art.words.get(text);
    if (!w) throw new Error(`No painted word '${text}'. Give it to FxLayer in \`words\`. There are: ${[...this.art.words.keys()].join(', ')}`);
    return w;
  }

  add(kind: Shown['kind'], text: string, x: number, y: number, o: { size?: number; tilt?: number; hold?: number; sub?: string; coin?: boolean; onHit?: () => void } = {}): void {
    if (kind !== 'number') this.size(text);
    // Only one big word at a time: the new one pushes the old one out.
    if (kind === 'stamp') for (const s of this.list) if (s.kind === 'stamp') s.age = Math.max(s.age, SLAM + s.hold);
    this.list.push({ kind, text, sub: o.sub ?? '', x, y, size: o.size ?? 1, tilt: o.tilt ?? 0, age: 0, hold: o.hold ?? 1, hit: false, coin: o.coin ?? false, onHit: o.onHit ?? null });
  }

  clear(): void {
    this.list.length = 0;
  }

  update(dt: number): void {
    for (const s of this.list) {
      s.age += dt;
      if (!s.hit && s.age >= SLAM) {
        s.hit = true;
        s.onHit?.();
      }
    }
    let j = 0;
    for (const s of this.list) if (s.age < SLAM + s.hold + LEAVE) this.list[j++] = s;
    this.list.length = j;
  }

  draw(b: InkBatch): void {
    for (const s of this.list) {
      if (s.kind === 'stamp') this.stamp(b, s);
      else if (s.kind === 'pop') this.pop(b, s);
      else this.number(b, s);
    }
  }

  private stamp(b: InkBatch, s: Shown): void {
    const w = this.art.words.get(s.text)!;
    const p = this.place;
    const t = s.age;
    const out = clamp01((t - SLAM - s.hold) / LEAVE);
    let k = 1;
    let wide = 1;
    let rot = s.tilt;
    p.x = s.x;
    p.y = s.y;
    if (t < SLAM) {
      // Down on to the paper: large, then hard.
      const u = t / SLAM;
      const from = Math.min(2.5, 1900 / (w.w * s.size));
      k = from - (from - 1) * u * u;
      rot += 0.24 * (1 - u);
    } else {
      const u = t - SLAM;
      const ring = Math.exp(-u * 15);
      k = 1 - 0.13 * ring * Math.cos(u * 48);
      wide = 1 + 0.1 * ring * Math.cos(u * 40);
      rot += 0.035 * ring * Math.sin(u * 52);
      k *= 1 + 0.03 * clamp01(u / Math.max(0.01, s.hold));
    }
    if (out > 0) {
      // Gathers itself, then drops off the picture like a loose sticker.
      k *= 1 + 0.08 * Math.sin(Math.min(1, out * 2.5) * Math.PI) - 0.9 * out * out * out;
      rot -= 0.5 * out * out * out;
      p.y += 240 * out * out * out;
    }
    p.rot = rot;
    p.sx = k * wide * s.size;
    p.sy = (k / wide) * s.size;
    b.pic(w.pic, p);
    if (s.sub && t > SLAM + 0.12) {
      const u = t - SLAM - 0.12;
      const z = (u < 0.07 ? 2 - u / 0.07 : 1 - 0.14 * Math.exp(-(u - 0.07) * 18) * Math.cos((u - 0.07) * 50)) * k * s.size * 1.5;
      const c = Math.cos(rot);
      const n = Math.sin(rot);
      const dx = (w.w * 0.5 + 30) * k * s.size;
      const dy = (w.h * 0.5 + 84) * k * s.size;
      this.glyphs(b, s.sub, p.x + dx * c - dy * n, p.y + dx * n + dy * c, z, rot - 0.06, 0.62);
    }
  }

  private pop(b: InkBatch, s: Shown): void {
    const w = this.art.words.get(s.text)!;
    const p = this.place;
    const t = s.age;
    const up = 1 - Math.exp(-t * 9);
    const out = clamp01((t - SLAM - s.hold) / LEAVE);
    const k = (t < SLAM ? Math.max(0.1, outBack(t / SLAM, 3)) : 1) * (1 - out * out);
    p.x = s.x;
    p.y = s.y - 46 * up * s.size + 0.04 * out;
    p.rot = s.tilt + 0.09 * Math.exp(-t * 8) * Math.sin(t * 40);
    p.sx = k * s.size * (1 + 0.2 * Math.exp(-t * 16));
    p.sy = k * s.size;
    b.pic(w.pic, p);
  }

  private number(b: InkBatch, s: Shown): void {
    const t = s.age;
    const out = clamp01((t - SLAM - s.hold) / LEAVE);
    const up = 1 - Math.exp(-t * 5);
    this.glyphs(b, s.text, s.x, s.y - 70 * up * s.size, s.size * (1 - out * out), s.tilt, 0.5, s.coin, t);
  }

  /** A line of figures around x (align 0 = starts there, 0.5 = middle), its foot at y. `t` lets the figures jump up one after another. */
  private glyphs(b: InkBatch, text: string, x: number, y: number, size: number, rot: number, align: number, coin = false, t = 9): void {
    if (size <= 0.01) return;
    let w = coin ? 62 : 0;
    for (const c of text) w += (this.art.advance.get(c) ?? 0) + 2;
    let d = -w * align;
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const p = this.place;
    let i = 0;
    const put = (name: string, dx: number, dy: number, k: number): void => {
      const pic = this.art.pic[name];
      const u = clamp01((t - i * 0.028) / 0.13);
      i++;
      if (!pic || u <= 0) return;
      const jump = outBack(u, 2.6);
      if (jump < 0.3) return;
      const px = dx * size;
      const py = (dy + 34 * (1 - jump)) * size;
      p.x = x + px * c - py * s;
      p.y = y + px * s + py * c;
      p.rot = rot;
      p.sx = size * k * (0.7 + 0.3 * u);
      p.sy = size * k * jump;
      b.pic(pic, p);
    };
    if (coin) {
      put('coin0', d + 24, -NUMBER_SIZE * 0.375, 1);
      d += 62;
    }
    for (const g of text) {
      put(`n${g}`, d, 0, 1);
      d += (this.art.advance.get(g) ?? 0) + 2;
    }
  }
}
