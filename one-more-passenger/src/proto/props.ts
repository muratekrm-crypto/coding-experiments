import { InkBatch } from '../render/ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../render/palette.ts';

interface Bit {
  kind: 'coin' | 'puff' | 'ray' | 'rivet' | 'drop';
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  life: number;
  size: number;
  /** Coins fly here. */
  to: { x: number; y: number } | null;
  sx: number;
  sy: number;
  done?: () => void;
}

/** Little things that fly, and the cord. Screen units. A stand-in for T16. */
export class Props {
  private readonly batch = new InkBatch(null, 'props');
  readonly view = this.batch.view;
  private bits: Bit[] = [];
  private time = 0;
  /** How far the cord is pulled, 0..1. */
  cord = 0;
  private cordV = 0;
  cordHeld = false;
  hot = false;
  readonly cordAt = { x: 1790, y: 250 };

  add(kind: Bit['kind'], x: number, y: number, o: Partial<Bit> = {}): void {
    this.bits.push({ kind, x, y, vx: 0, vy: 0, t: 0, life: 0.5, size: 1, to: null, sx: x, sy: y, ...o });
  }

  /** Strokes that jump away from a point: a cork leaves the bottle. */
  pop(x: number, y: number, strength: number, from = Math.PI * 0.6, to = Math.PI * 1.4): void {
    const n = 5 + Math.round(strength * 4);
    for (let i = 0; i < n; i++) {
      const a = from + ((to - from) * i) / (n - 1);
      const v = 520 + 260 * strength;
      this.add('ray', x + Math.cos(a) * 88, y + Math.sin(a) * 88, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.2 + 0.08 * strength, size: 0.8 + 0.6 * strength });
    }
  }

  puffs(x: number, y: number, n: number, vx: number, vy: number, seed = 1): void {
    for (let i = 0; i < n; i++) {
      const r = hash(seed * 7.3 + i * 3.1);
      this.add('puff', x, y, { vx: vx * (0.5 + r) + 60 * (r - 0.5), vy: vy * (0.5 + hash(i + seed)) - 30, life: 0.45 + 0.35 * r, size: 0.7 + 0.7 * r });
    }
  }

  clear(): void {
    this.bits = this.bits.filter((b) => b.kind === 'coin');
  }

  update(dt: number): void {
    this.time += dt;
    const goal = this.cordHeld ? 1 : 0;
    for (let i = 0; i < 4; i++) {
      this.cordV += ((goal - this.cord) * 900 - this.cordV * 17) * (dt / 4);
      this.cord += this.cordV * (dt / 4);
    }
    const b = this.batch;
    b.begin(0, 0);
    this.drawCord(b);
    for (const p of this.bits) {
      p.t += dt;
      const u = Math.min(1, p.t / p.life);
      if (p.kind === 'coin' && p.to) {
        if (p.t < 0) continue;
        const k = u * u * (3 - 2 * u);
        p.x = p.sx + (p.to.x - p.sx) * k;
        p.y = p.sy + (p.to.y - p.sy) * k - Math.sin(u * Math.PI) * 150;
        const w = Math.abs(Math.cos(p.t * 11)) * 0.75 + 0.25;
        const r = 17 * p.size;
        b.ribbon([p.x - r * w, p.y, p.x + r * w, p.y], [r * 0.7, r * 0.7], INK);
        b.disc(p.x, p.y, r + 5, INK);
        b.disc(p.x, p.y, r, SUNFLOWER, 0, 0.2);
        b.ribbon([p.x, p.y - r * 0.5, p.x, p.y + r * 0.5], 3 * w, mix(SUNFLOWER, TOMATO, 0.6));
        b.disc(p.x - 5 * w, p.y - 6, 3, PAPER);
        if (u >= 1) p.done?.();
        continue;
      }
      if (p.kind === 'rivet' || p.kind === 'drop') p.vy += 1900 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'puff') {
        const drag = Math.pow(2, -dt / 0.12);
        p.vx *= drag;
        p.vy *= drag;
        const r = (7 + 20 * u) * p.size * Math.min(1, (1 - u) * 3);
        b.disc(p.x, p.y, r + 4.5 * Math.min(1, r / 6), INK);
        b.disc(p.x + r * 0.8, p.y + r * 0.3, r * 0.7 + 4.5 * Math.min(1, r / 6), INK);
        b.disc(p.x, p.y, r, PAPER, 0, 0.12, 0.4);
        b.disc(p.x + r * 0.8, p.y + r * 0.3, r * 0.7, PAPER, 0, 0.12, 0.4);
      } else if (p.kind === 'ray') {
        const l = 34 * p.size * (1 - u) + 6;
        const v = Math.hypot(p.vx, p.vy) || 1;
        b.ribbon([p.x, p.y, p.x + (p.vx / v) * l, p.y + (p.vy / v) * l], [2 * p.size, 7 * p.size * (1 - u * 0.6)], INK);
      } else if (p.kind === 'rivet') {
        b.disc(p.x, p.y, 8, INK);
        b.disc(p.x, p.y, 4.5, PAPER);
      } else {
        b.disc(p.x, p.y, 8 * p.size, INK);
        b.disc(p.x, p.y, 5 * p.size, mix(TURQUOISE, PAPER, 0.6));
      }
    }
    this.bits = this.bits.filter((p) => p.t < p.life);
    b.end(this.time);
  }

  /** The horn cord: hangs from above, with a tomato pear at the end. */
  private drawCord(b: InkBatch): void {
    const { x, y } = this.cordAt;
    const sway = Math.sin(this.time * 1.6) * 5;
    const y1 = y + this.cord * 70;
    const pts: number[] = [];
    for (let i = 0; i <= 8; i++) pts.push(x + sway * (i / 8) ** 2, -60 + ((y1 + 20) * i) / 8 + 40);
    const [ex, ey] = [pts[16]!, pts[17]!];
    b.ribbon(pts, 8, INK);
    b.ribbon(pts, 3.6, SUNFLOWER);
    const s = this.hot ? 1.14 : 1;
    b.ribbon([ex, ey - 6, ex, ey + 20, ex, ey + 54], [15 * s, 25 * s, 31 * s], INK);
    b.disc(ex, ey + 52, 31 * s, INK);
    b.disc(ex, ey - 4, 15 * s, INK);
    b.ribbon([ex, ey - 6, ex, ey + 20, ex, ey + 54], [8 * s, 18 * s, 24 * s], TOMATO, 0, 0.1, 0.4);
    b.disc(ex, ey + 52, 24 * s, TOMATO, 0, 0.1, 0.4);
    b.ribbon([ex - 13 * s, ey + 12, ex - 19 * s, ey + 34], 3, PINK);
  }

  /** Is the pointer on the cord? */
  onCord(x: number, y: number): boolean {
    return Math.abs(x - this.cordAt.x) < 62 && y < this.cordAt.y + 120;
  }
}

export function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 3.7) * 43758.5453;
  return x - Math.floor(x);
}
