import type { Rng } from '../../engine/rng.ts';
import type { InkBatch, Pic, Place } from '../ink.ts';
import { INK, PAPER } from '../palette.ts';
import { clamp01, outBack, outCubic } from './ease.ts';

/** One small thing: a drawing that flies and changes stage, or a brush stroke that shoots out. All fields may be set. */
export interface Bit {
  on: boolean;
  /** 0 = at the back .. 3 = in front. */
  z: number;
  /** Drawings in order; they change over the life of the bit. None = a stroke. */
  pics: readonly Pic[] | null;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  /** Speed lost per second (exponential). */
  drag: number;
  rot: number;
  vr: number;
  /** Turn with the flight. */
  point: boolean;
  size: number;
  /** Size at the end, as a part of `size`. */
  swell: number;
  stretch: number;
  delay: number;
  age: number;
  life: number;
  /** Seconds of growing at the start and of shrinking at the end. */
  grow: number;
  fade: number;
  /** Turning over like paper: turns per second, 0 = not. */
  flutter: number;
  sway: number;
  phase: number;
  floor: number;
  onFloor: 'pass' | 'bounce' | 'lie' | 'splat';
  /** Strokes: `rot` is the way they run, from `r0` to `r1` away from the place. */
  r0: number;
  r1: number;
  width: number;
  color: number;
  /** Width of the ink around a stroke. */
  edge: number;
  /** Bend of a stroke. */
  bow: number;
  /** Strokes that follow a flying bit: seconds of flight behind it. */
  trail: number;
  onHit: ((x: number, y: number) => void) | null;
  born: number;
}

const blank = (): Bit => ({
  on: false, z: 1, pics: null, x: 0, y: 0, vx: 0, vy: 0, gravity: 0, drag: 0, rot: 0, vr: 0, point: false, size: 1, swell: 1, stretch: 1, delay: 0,
  age: 0, life: 1, grow: 0, fade: 0, flutter: 0, sway: 0, phase: 0, floor: Infinity, onFloor: 'pass', r0: 0, r1: 0, width: 0, color: PAPER, edge: 0,
  bow: 0, trail: 0, onHit: null, born: 0,
});
const CLEAN = blank();

/** Points of a stroke. */
const LEN = 7;

/** A fixed number of bits. When all are in use, the oldest one makes room. */
export class Bits {
  live = 0;
  private readonly pool: Bit[];
  private next = 0;
  private count = 0;
  private readonly place: Required<Place> = { x: 0, y: 0, rot: 0, sx: 1, sy: 1 };
  private readonly line = new Float32Array(LEN * 2);
  private readonly wide = new Float32Array(LEN);
  private readonly fat = new Float32Array(LEN);

  constructor(private readonly rng: Rng, size: number, private readonly splat: Pic) {
    this.pool = Array.from({ length: size }, blank);
  }

  add(): Bit {
    const n = this.pool.length;
    let spot = -1;
    if (this.live < n) {
      for (let i = 0; i < n && spot < 0; i++) {
        const k = (this.next + i) % n;
        if (!this.pool[k]!.on) spot = k;
      }
    }
    if (spot < 0) {
      spot = 0;
      for (let i = 1; i < n; i++) if (this.pool[i]!.born < this.pool[spot]!.born) spot = i;
      this.live--;
    }
    this.next = (spot + 1) % n;
    const b = this.pool[spot]!;
    Object.assign(b, CLEAN);
    b.on = true;
    b.born = this.count++;
    b.phase = this.rng.next();
    this.live++;
    return b;
  }

  /** A stroke from r0 to r1 around a place. */
  stroke(x: number, y: number, rot: number, r0: number, r1: number, width: number, life: number, color = PAPER, edge = 4): Bit {
    const b = this.add();
    b.x = x;
    b.y = y;
    b.rot = rot;
    b.r0 = r0;
    b.r1 = r1;
    b.width = width;
    b.life = life;
    b.color = color;
    b.edge = edge;
    return b;
  }

  clear(): void {
    for (const b of this.pool) b.on = false;
    this.live = 0;
  }

  scroll(dx: number): void {
    if (this.live > 0) for (const b of this.pool) if (b.on) b.x += dx;
  }

  update(dt: number): void {
    if (this.live === 0) return;
    for (const b of this.pool) {
      if (!b.on) continue;
      let t = dt;
      if (b.delay > 0) {
        b.delay -= dt;
        if (b.delay > 0) continue;
        t = -b.delay;
        b.delay = 0;
      }
      b.age += t;
      if (b.age >= b.life) {
        b.on = false;
        this.live--;
        continue;
      }
      const slow = b.drag > 0 ? Math.exp(-b.drag * t) : 1;
      b.vx *= slow;
      b.vy = b.vy * slow + b.gravity * t;
      b.x += b.vx * t;
      b.y += b.vy * t;
      b.rot += b.vr * t;
      if (b.y > b.floor && b.vy > 0) this.hit(b);
    }
  }

  private hit(b: Bit): void {
    b.y = b.floor;
    if (b.onFloor === 'pass') return;
    b.onHit?.(b.x, b.y);
    if (b.onFloor === 'bounce') {
      b.vy *= -0.5;
      b.vx *= 0.7;
      b.vr *= -0.6;
    } else {
      b.vx = b.vy = b.gravity = b.vr = b.sway = 0;
      b.floor = Infinity;
      if (b.onFloor === 'splat') {
        b.pics = [this.splat];
        b.point = false;
        b.rot = 0;
        b.age = 0;
        b.life = 0.2;
        b.grow = 0.05;
        b.fade = 0.1;
      }
    }
  }

  draw(batch: InkBatch): void {
    if (this.live === 0) return;
    for (let z = 0; z < 4; z++) for (const b of this.pool) if (b.on && b.z === z && b.delay <= 0) this.one(batch, b);
  }

  private one(batch: InkBatch, b: Bit): void {
    const t = b.age / b.life;
    if (!b.pics) return this.drawStroke(batch, b.x, b.y, b.rot, b, t);
    let s = b.size * (1 + (b.swell - 1) * outCubic(t));
    if (b.grow > 0 && b.age < b.grow) s *= Math.max(0.05, outBack(b.age / b.grow));
    if (b.fade > 0 && b.life - b.age < b.fade) s *= clamp01((b.life - b.age) / b.fade);
    const x = b.x + (b.sway ? Math.sin((b.age * 0.9 + b.phase) * Math.PI * 2) * b.sway : 0);
    const p = this.place;
    p.x = x;
    p.y = b.y;
    p.rot = b.point ? Math.atan2(b.vy, b.vx) : b.rot;
    p.sx = s * b.stretch;
    p.sy = s / b.stretch;
    if (b.flutter > 0) p.sy *= Math.cos((b.age * b.flutter + b.phase) * Math.PI * 2);
    if (b.trail > 0) {
      const v = Math.hypot(b.vx, b.vy);
      const l = Math.min(b.trail, b.age) * v;
      if (l > 12) this.drawLine(batch, x, b.y, Math.atan2(-b.vy, -b.vx), 6, l, b.width, 0, b.color, b.edge, 0);
    }
    batch.pic(b.pics[Math.min(b.pics.length - 1, Math.floor(t * b.pics.length))]!, p);
  }

  private drawStroke(batch: InkBatch, x: number, y: number, rot: number, b: Bit, t: number): void {
    // The head shoots out, the tail follows: it is longest at about a third of its life.
    const head = b.r0 + (b.r1 - b.r0) * outCubic(Math.min(1, t * 1.5));
    const tail = b.r0 + (b.r1 - b.r0) * outCubic(clamp01((t - 0.3) / 0.7));
    const w = b.width * (1 - 0.55 * t);
    // Shorter than this it would be a bean, not a stroke.
    if (Math.abs(head - tail) < 10 + 3 * w) return;
    this.drawLine(batch, x, y, rot, tail, head, 0, w, b.color, b.edge, b.bow);
  }

  /** A stroke of the brush from distance a to b along `rot`: pointed at both ends, thickest near b. With w1 = 0: thick and round at a, pointed at b. */
  private drawLine(batch: InkBatch, x: number, y: number, rot: number, a: number, b: number, w0: number, w1: number, color: number, edge: number, bow: number): void {
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const spindle = w1 >= w0;
    for (let i = 0; i < LEN; i++) {
      const u = i / (LEN - 1);
      const d = a + (b - a) * u;
      const o = bow * 4 * u * (1 - u);
      this.line[i * 2] = x + c * d - s * o;
      this.line[i * 2 + 1] = y + s * d + c * o;
      const k = spindle ? Math.min(1, 1.9 * Math.pow(u, 0.8) * Math.pow(1 - u, 0.42)) : 1 - u;
      const w = Math.max(w0, w1) * 0.62 * k;
      this.wide[i] = w;
      this.fat[i] = w + edge * (0.2 + 0.8 * Math.min(1, k * 2));
    }
    if (edge > 0) {
      batch.ribbon(this.line, this.fat, INK);
      if (color === INK) return;
    }
    batch.ribbon(this.line, this.wide, color);
  }
}
