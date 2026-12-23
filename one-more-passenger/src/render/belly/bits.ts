import type { InkBatch } from '../ink.ts';
import { PAPER, SUNFLOWER } from '../palette.ts';
import type { BellyArt } from './art.ts';
import { hash } from './shape.ts';

/** Small things that fly off: a buckle, a button, an end of lace, a rivet. */
export type BitKind = 'buckle' | 'ratchet' | 'curl' | 'button' | 'rivet' | 'scrap' | 'tin';

interface Bit {
  kind: BitKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  size: number;
  age: number;
  hops: number;
}

const GRAVITY = 2600;
const MOST = 28;

/** Pure sums, except for `draw`. Deterministic: what looks like chance comes from a counter. */
export class Bits {
  private readonly list: Bit[] = [];
  private count = 0;

  /** `angle` = the way it flies, `speed` in units/s. */
  fly(kind: BitKind, x: number, y: number, angle: number, speed: number, size = 1): void {
    const k = this.count++;
    if (this.list.length >= MOST) this.list.shift();
    const a = angle + (hash(k * 2.3) - 0.5) * 0.5;
    const v = speed * (0.8 + 0.4 * hash(k * 5.1));
    this.list.push({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: hash(k) * 6, spin: (hash(k * 3.7) - 0.5) * 26, size, age: 0, hops: 0 });
  }

  clear(): void {
    this.list.length = 0;
  }
  get size(): number {
    return this.list.length;
  }

  step(dt: number, scale: number): void {
    const { list } = this;
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i]!;
      b.age += dt;
      b.vy += GRAVITY * Math.sqrt(scale) * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.spin * dt;
      const floor = -14 * b.size;
      if (b.y > floor && b.vy > 0) {
        b.y = floor;
        b.hops++;
        b.vy *= -0.42;
        b.vx *= 0.6;
        b.spin *= -0.5;
        if (b.hops > 3) b.vx = b.vy = b.spin = 0;
      }
      if (b.age > 3.4) list.splice(i, 1);
    }
  }

  draw(b: InkBatch, art: BellyArt): void {
    for (const p of this.list) {
      const s = p.size * Math.min(1, (3.4 - p.age) * 3);
      if (p.kind === 'button') b.disc(p.x, p.y, 13 * s, SUNFLOWER, 4 * s, 0.2);
      else if (p.kind === 'rivet') b.disc(p.x, p.y, 8 * s, PAPER, 3 * s, 0.2);
      else b.pic(art.pics[p.kind], { x: p.x, y: p.y, rot: p.rot, sx: s });
    }
  }
}
