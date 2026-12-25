import type { Rng } from '../../engine/rng.ts';
import type { InkBatch, Place } from '../ink.ts';
import { INK } from '../palette.ts';
import type { FxArt } from './art.ts';
import type { Bits } from './bits.ts';
import { clamp01, lerp, outBack, smooth } from './ease.ts';
import { planFares, type FarePlan, type FlyingFare } from './plan.ts';

export interface PayOpts {
  /** Where the people are, x, y, …, from the back of the bus to the driver (last). Read again every frame: keep it moving with the bus. */
  path: ArrayLike<number>;
  /** How many people pay. */
  count: number;
  /** Money that arrives in total. Default: `count`. */
  total?: number;
  /** Middle of the bottom of the pile. Read again every frame. */
  to: { x: number; y: number };
  /** Someone passes a coin on: `point` of the path, `pitch` 0..1 through the payout. */
  onHop?: (point: number, pitch: number) => void;
  /** Money lands on the pile. The amounts add up to `total`. */
  onArrive?: (amount: number, soFar: number, pitch: number) => void;
  /** The pile has gone into the counter. */
  onDone?: () => void;
}

interface Payout {
  o: PayOpts;
  plan: FarePlan;
  time: number;
  soFar: number;
  landed: number;
  /** Hops done per fare, and its place on the pile. */
  done: Int16Array;
  /** Column and row. */
  slot: Float32Array;
  big: boolean;
  rest: Float32Array;
  over: boolean;
}

/** Pile of coins: columns of so many, in this order. */
const COLUMNS = [0, -1, 1, -2, 2, -3, 3];
const HIGH = 7;
/** Rolls and sacks lie smaller on the pile than they fly: there are many of them. */
const LIE = 0.66;
const COIN = 1.15;
/** Everybody has their money ready long before it is their turn: from then on they hold it up. */
const READY = 0.38;
/** The pile stands for a moment, then jumps into the counter. */
const REST = 0.34;
const GULP = 0.3;

/** Coins that go forward from hand to hand, pile up and are counted. */
export class Fares {
  private readonly list: Payout[] = [];
  private readonly place: Required<Place> = { x: 0, y: 0, rot: 0, sx: 1, sy: 1 };
  private readonly spot = { x: 0, y: 0 };

  constructor(private readonly art: FxArt, private readonly rng: Rng, private readonly bits: Bits) {}

  get busy(): boolean {
    return this.list.length > 0;
  }

  pay(o: PayOpts): FarePlan {
    const plan = planFares(o.count, o.total ?? o.count, o.path.length >> 1, this.rng);
    const n = plan.fares.length;
    const slot = new Float32Array(n * 2);
    const big = plan.fares.some((f) => f.tier !== 'coin');
    if (big) {
      // A heap: rows that get shorter, each from the middle outwards.
      let base = 1;
      while ((base * (base + 1)) / 2 < n) base++;
      let [row, k] = [0, 0];
      for (let i = 0; i < n; i++) {
        const wide = base - row;
        const shift = wide % 2 ? 0 : 0.5;
        slot[i * 2] = shift + (k % 2 ? -Math.ceil(k / 2) : k / 2);
        slot[i * 2 + 1] = row;
        if (++k === wide) {
          k = 0;
          row++;
        }
      }
    } else {
      const cols = Math.min(COLUMNS.length, Math.max(1, Math.ceil(n / HIGH)));
      for (let i = 0; i < n; i++) {
        slot[i * 2] = COLUMNS[i % cols]!;
        slot[i * 2 + 1] = Math.floor(i / cols);
      }
    }
    this.list.push({ o, plan, time: 0, soFar: 0, landed: 0, done: new Int16Array(n), slot, big, rest: new Float32Array(n).fill(-1), over: false });
    return plan;
  }

  clear(): void {
    this.list.length = 0;
  }

  update(dt: number): void {
    for (const p of this.list) {
      p.time += dt;
      const { fares, length, size } = p.plan;
      const n = fares.length;
      for (let i = p.landed; i < n; i++) {
        const f = fares[i]!;
        const pitch = clamp01(f.land / length);
        while (p.done[i]! < f.via.length - 1 && p.time >= f.start + f.hop * (p.done[i]! + 1)) {
          p.done[i]!++;
          const at = f.via[p.done[i]!]!;
          this.point(p, at);
          // A clink: three small strokes at the hand that caught it.
          if (i % 2 === 0 || n < 14) for (const a of [-2.3, -1.57, -0.84]) this.bits.stroke(this.spot.x, this.spot.y - 8, a, 26 * size, 46 * size, 4.4, 0.13, INK, 0.6).z = 3;
          p.o.onHop?.(at, pitch);
        }
      }
      while (p.landed < n && p.time >= fares[p.landed]!.land) {
        const i = p.landed++;
        const f = fares[i]!;
        p.rest[i] = 0;
        p.soFar += f.amount;
        p.o.onArrive?.(f.amount, p.soFar, clamp01(f.land / length));
      }
      for (let i = 0; i < p.landed; i++) p.rest[i]! += dt;
      if (!p.over && p.time > length + REST + GULP) {
        p.over = true;
        this.gulp(p);
        p.o.onDone?.();
      }
    }
    let j = 0;
    for (const p of this.list) if (!p.over) this.list[j++] = p;
    this.list.length = j;
  }

  draw(b: InkBatch): void {
    for (const p of this.list) {
      const { fares, length, size } = p.plan;
      this.drawPile(b, p, clamp01((p.time - length - REST) / GULP));
      for (let i = fares.length - 1; i >= p.landed; i--) if (p.time > this.ready(i, fares[i]!)) this.drawFlying(b, p, i, fares[i]!, size);
    }
  }

  private gulp(p: Payout): void {
    const { x, y } = p.o.to;
    for (let i = 0; i < 8; i++) this.bits.stroke(x, y - 20, (i / 8) * Math.PI * 2 + 0.2, 34, 92, 8, 0.24).z = 3;
    for (let i = 0; i < 4; i++) {
      const g = this.bits.add();
      g.pics = [this.art.pic[i % 2 ? 'glint' : 'glinty']!];
      const a = -Math.PI / 2 + (i - 1.5) * 0.8;
      g.x = x + Math.cos(a) * 66;
      g.y = y - 20 + Math.sin(a) * 60;
      g.size = this.rng.range(0.5, 0.85);
      g.delay = i * 0.05;
      g.life = 0.34;
      g.grow = 0.1;
      g.fade = 0.14;
      g.z = 3;
    }
  }

  private point(p: Payout, i: number): void {
    this.spot.x = p.o.path[i * 2]!;
    this.spot.y = p.o.path[i * 2 + 1]!;
  }

  private drawPile(b: InkBatch, p: Payout, gone: number): void {
    const { fares, size } = p.plan;
    const at = this.place;
    for (let i = 0; i < p.landed; i++) {
      const f = fares[i]!;
      const rest = p.rest[i]!;
      this.pileSpot(p, i);
      let { x, y } = this.spot;
      // Everything below gives a little when something lands on it.
      const land = Math.exp(-rest * 16) * Math.sin(rest * 46);
      let s = size * (p.big ? LIE : COIN);
      let up = 0;
      if (gone > 0) {
        const t = clamp01(gone * 1.5 - (i / fares.length) * 0.5);
        up = Math.sin(t * Math.PI) * 46;
        x = lerp(x, p.o.to.x, smooth(t));
        y = lerp(y, p.o.to.y - 20, smooth(t));
        s *= 1 - 0.75 * t * t;
        if (t >= 1) continue;
      }
      at.x = x;
      at.y = y - up + land * 4;
      at.rot = f.tier === 'coin' ? 0.05 * Math.sin(i * 7.3) : 0.12 * Math.sin(i * 7.3);
      at.sx = s * (1 + 0.16 * land);
      at.sy = s * (1 - 0.3 * land);
      b.pic(this.art.pic[f.tier !== 'coin' ? f.tier : p.big ? 'coin0' : 'lie']!, at);
    }
  }

  /** Where fare number i lies. */
  private pileSpot(p: Payout, i: number): void {
    const col = p.slot[i * 2]!;
    const row = p.slot[i * 2 + 1]!;
    const s = p.plan.size * (p.big ? LIE : COIN);
    this.spot.x = p.o.to.x + (col * 56 + 3.4 * Math.sin(i * 5.1)) * s;
    this.spot.y = p.o.to.y - (p.big ? 26 + row * 37 + (p.plan.fares[i]!.tier === 'sack' ? 8 : 0) : 12 + row * 13 + (col % 2 ? 4 : 0)) * s;
  }

  /** When this one takes the money out. */
  private ready(i: number, f: FlyingFare): number {
    return Math.min(f.start - 0.1, READY + 0.12 * Math.abs(Math.sin(i * 7.7)));
  }

  private drawFlying(b: InkBatch, p: Payout, i: number, f: FlyingFare, size: number): void {
    const t = p.time - f.start;
    const at = this.place;
    let x: number;
    let y: number;
    let wide = 1;
    let turn = 0;
    let s = size * (f.tier === 'coin' ? 1.2 : 1);
    const landing = p.time < f.toss ? 0 : clamp01((p.time - f.toss) / (f.land - f.toss));
    if (landing > 0 && f.tier !== 'coin') s *= 1 - (1 - LIE) * landing;
    // Each has their own place at first; further on it goes through the same hands.
    const lx = (k: number): number => p.o.path[f.via[k]! * 2]! + (k === 0 ? 34 : 9) * Math.sin(i * 3.7 + k * 2.1);
    const ly = (k: number): number => p.o.path[f.via[k]! * 2 + 1]! + (k === 0 ? 52 : 9) * Math.cos(i * 2.9 + k * 1.7);
    if (t < 0) {
      // Held up by the one who pays.
      const up = clamp01((p.time - this.ready(i, f)) / 0.1);
      s *= outBack(up);
      x = lx(0);
      y = ly(0) - 18 * up - 5 * Math.abs(Math.sin(p.time * 9 + i));
    } else if (p.time < f.toss) {
      const k = Math.min(f.via.length - 2, Math.floor(t / f.hop));
      const u = clamp01(t / f.hop - k);
      // A short rest in each hand, then a throw.
      const v = clamp01((u - 0.16) / 0.84);
      [x, y] = this.arc(lx(k), ly(k) - 18, lx(k + 1), ly(k + 1) - 18, v, 0.3, 30);
      wide = 1 + 0.26 * Math.max(0, 1 - u / 0.16) - 0.1 * Math.sin(v * Math.PI);
      turn = v;
    } else {
      const last = f.via.length - 1;
      const u = clamp01((p.time - f.toss) / (f.land - f.toss));
      this.pileSpot(p, i);
      [x, y] = this.arc(lx(last), ly(last) - 18, this.spot.x, this.spot.y, u, 0.36, 90);
      turn = u;
      wide = 1 - 0.1 * Math.sin(u * Math.PI);
    }
    at.x = x;
    at.y = y;
    at.sx = s * wide;
    at.sy = s * (2 - wide);
    if (f.tier === 'coin') {
      // Three drawings make the spin: face, half turned, edge, half turned.
      const frame = Math.floor((turn * 1 + 0.001) * 4) % 4;
      if (frame === 3) at.sx = -at.sx;
      at.rot = 0.5 * (turn - 0.5);
      b.pic(this.art.pic[frame === 0 ? 'coin0' : frame === 2 ? 'coin2' : 'coin1']!, at);
    } else {
      at.rot = (i % 2 ? 1 : -1) * (0.35 - 0.7 * turn);
      b.pic(this.art.pic[f.tier]!, at);
    }
  }

  private readonly out: [number, number] = [0, 0];
  /** A throw: the place at v, 0..1. */
  private arc(x0: number, y0: number, x1: number, y1: number, v: number, high: number, least: number): [number, number] {
    const h = least + high * Math.abs(x1 - x0) * 0.55;
    this.out[0] = lerp(x0, x1, v);
    this.out[1] = lerp(y0, y1, v) - h * 4 * v * (1 - v);
    return this.out;
  }
}
