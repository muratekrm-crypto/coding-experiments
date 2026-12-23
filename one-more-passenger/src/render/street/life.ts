import type { InkBatch, Pic } from '../ink.ts';
import { PAPER } from '../palette.ts';
import type { Rng } from '../../engine/rng.ts';
import type { Rect, Stop } from './types.ts';

export type Pics = Record<string, Pic>;
interface Point {
  x: number;
  y: number;
}
const TAU = Math.PI * 2;
const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Height at which small animals walk: in front of the bus's wheels. */
const PATH = 1000;

// ------------------------------------------------------------------------------------------------------------------ cat

type CatMode = 'sit' | 'wash' | 'stretch' | 'stare' | 'doze' | 'startle' | 'down' | 'run' | 'gone' | 'trot' | 'up';

/** The street cat. It is at every stop before you are. Coordinates are those of the stop it belongs to. */
export class Cat {
  mode: CatMode = 'sit';
  private t = 0;
  private until = 2.4;
  private x = 0;
  private y = 0;
  private face = 1;
  private readonly look = { x: 0, y: 0 };
  private blink = 2;
  private alert = 0;
  private stride = 0;
  private home: Point = { x: 0, y: 0 };
  private last: CatMode = 'sit';

  constructor(
    private readonly rng: Rng,
    private readonly coat: number,
  ) {}

  /** It lives here now. */
  settle(home: Point): void {
    this.home = home;
    this.x = home.x;
    this.y = home.y;
    this.face = 1;
    this.go('sit', this.rng.range(1.2, 2.6));
  }

  get running(): boolean {
    return this.mode === 'down' || this.mode === 'run' || this.mode === 'trot' || this.mode === 'up';
  }

  flee(): void {
    if (this.running && this.mode !== 'trot' && this.mode !== 'up') return;
    if (this.mode === 'gone') {
      this.t = 0;
      return;
    }
    this.go('startle', 0.24);
  }
  /** A noise it does not think much of. */
  notice(k: number): void {
    this.alert = Math.max(this.alert, k);
    if (k > 0.7 && (this.mode === 'sit' || this.mode === 'wash' || this.mode === 'doze' || this.mode === 'stretch')) this.go('stare', this.rng.range(1.4, 2.2));
  }

  private go(mode: CatMode, seconds: number): void {
    this.last = this.mode;
    this.mode = mode;
    this.t = 0;
    this.until = seconds;
  }

  update(dt: number, box: Rect, target: Point): void {
    const { rng, home } = this;
    this.t += dt;
    this.alert *= Math.pow(2, -dt / 0.35);
    this.blink -= dt;
    if (this.blink < -0.13) this.blink = rng.range(1.6, 4.5);
    const watching = this.mode !== 'stare';
    const dx = watching ? target.x - this.x : 0;
    const dy = watching ? target.y - (this.y - 90) : 0;
    const d = Math.hypot(dx, dy) || 1;
    const k = 1 - Math.pow(2, -dt / 0.06);
    this.look.x += ((dx / d) * 0.42 * this.face - this.look.x) * k;
    this.look.y += ((dy / d) * 0.36 - this.look.y) * k;
    const done = this.t >= this.until;
    const left = box.x - 90;
    const foot = { x: home.x - 170, y: PATH };
    switch (this.mode) {
      case 'startle':
        if (done) this.go('down', 0.36);
        break;
      case 'down': {
        const p = clamp01(this.t / this.until);
        this.face = -1;
        this.x = lerp(home.x, foot.x, p);
        this.y = lerp(home.y, foot.y, p * p) - 70 * Math.sin(p * Math.PI);
        if (done) this.go('run', 9);
        break;
      }
      case 'run':
        this.x -= 1250 * dt;
        this.stride += dt * 3.6;
        if (this.x < left) this.go('gone', rng.range(4.5, 7));
        break;
      case 'gone':
        if (done) {
          this.x = left;
          this.y = PATH;
          this.face = 1;
          this.go('trot', 30);
        }
        break;
      case 'trot':
        this.x += 330 * dt;
        this.stride += dt * 1.9;
        if (this.x >= foot.x) this.go('up', 0.44);
        break;
      case 'up': {
        const p = clamp01(this.t / this.until);
        this.x = lerp(foot.x, home.x, p);
        this.y = lerp(foot.y, home.y, 1 - (1 - p) * (1 - p)) - 40 * Math.sin(p * Math.PI);
        if (done) {
          this.x = home.x;
          this.y = home.y;
          this.go('wash', 3); // As if nothing had happened.
        }
        break;
      }
      default:
        if (done) this.next();
    }
  }

  private next(): void {
    const { rng } = this;
    if (this.mode !== 'sit') return this.go('sit', rng.range(2, 5));
    const what = rng.weighted(['wash', 'stretch', 'stare', 'doze'] as const, (m) => (m === this.last ? 0 : m === 'wash' ? 4 : m === 'doze' ? 2 : 3));
    this.go(what, what === 'stretch' ? 2.2 : what === 'stare' ? rng.range(2, 3) : what === 'doze' ? 5 : 3.2);
  }

  draw(b: InkBatch, pics: Pics, ox: number, time: number): void {
    if (this.mode === 'gone') return;
    const x = this.x + ox;
    const { y, face: f, t } = this;
    if (this.running) return this.drawRun(b, pics, x, y, f);
    const breath = Math.sin(time * 2.1) * 0.012;
    let [sx, sy, up] = [1 - breath, 1 + breath, 0];
    if (this.mode === 'startle') {
      const p = clamp01(t / this.until);
      sy = 1 + 0.34 * Math.sin(p * Math.PI);
      sx = 1 - 0.16 * Math.sin(p * Math.PI);
      up = 34 * Math.sin(p * Math.PI);
    }
    const Y = y - up;
    if (this.mode === 'stretch') {
      const p = clamp01(Math.min(t / 0.45, (this.until - t) / 0.3));
      const e = p * p * (3 - 2 * p);
      this.tail(b, x - 50 * f, Y - 62, f, -1.5 + 0.2 * Math.sin(time * 5), 52, 0.5);
      b.pic(pics.cat_stretch!, { x, y: Y, sx: f * (0.9 + 0.12 * e), sy: 1.22 - 0.24 * e });
      this.head(b, pics, x + 47 * f, Y - 40 + 14 * e, 0.14 * f * e, true, time);
      return;
    }
    const lash = this.mode === 'stare' ? 0.75 : 0.32;
    this.tail(b, x - 32 * f, Y - 10, f, 0.35 + 0.16 * Math.sin(time * (this.mode === 'stare' ? 4 : 1.6)), 62, lash, time);
    const wash = this.mode === 'wash';
    b.pic(pics[wash ? 'cat_wash' : 'cat_sit']!, { x, y: Y, sx: f * sx, sy });
    const lick = wash ? Math.sin(t * 11) : 0;
    const inOut = wash ? clamp01(Math.min(t / 0.3, (this.until - t) / 0.3)) : 0;
    let tilt = 0.05 * Math.sin(time * 0.9) + inOut * (0.22 + 0.07 * lick);
    let hy = Y - 92 * sy + inOut * (6 + 3 * lick);
    if (this.mode === 'doze') {
      hy += 9 + 2.5 * Math.sin(t * 2.1);
      tilt = 0.12;
    }
    const hx = x + (5 + inOut * 5) * f;
    const paw = (): void => {
      if (!wash) return;
      const p = [x + 14 * f, Y - 44, x + 33 * f, Y - 40 - 14 * inOut, x + (30 - 2 * lick) * f, Y - 48 - 26 * inOut + 4 * lick];
      b.ribbon(p, [8, 7.4, 6.6], this.coat, 3);
      b.disc(p[4]!, p[5]!, 9, PAPER, 3);
    };
    this.head(b, pics, hx, hy, tilt * f, wash || this.mode === 'doze', time);
    paw();
    if (wash && lick > 0.1) b.pic(pics.cat_tongue!, { x: hx + 7 * f, y: hy + 14, rot: -0.5 * f });
  }

  private head(b: InkBatch, pics: Pics, x: number, y: number, rot: number, shut: boolean, time: number): void {
    const f = this.face;
    const scared = this.mode === 'startle' || this.mode === 'run' || this.mode === 'down';
    b.pic(pics.cat_head!, { x, y, rot, sx: f, sy: 1 + 0.1 * this.alert });
    if (shut || (this.blink < 0 && !scared)) {
      b.pic(pics.cat_shut!, { x, y: y - 3, rot, sx: 1 });
      return;
    }
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const stare = this.mode === 'stare';
    const lid = scared ? -0.4 : stare ? 0.06 : 0.3 - 0.4 * this.alert;
    const r = scared ? 13.5 : 11.5;
    for (const side of [-1, 1]) {
      const ex = side * 13;
      const ey = -4;
      b.eye(x + ex * c - ey * s, y + ex * s + ey * c, r, r * 1.02, {
        top: lid, low: 0, lookX: scared ? 0 : this.look.x * f, lookY: scared ? 0 : this.look.y, pupil: scared ? 0.26 : stare ? 0.62 : 0.4 + 0.02 * Math.sin(time), slant: scared ? -0.1 : 0.16, line: 3, color: this.coat, rot, flip: side < 0,
      });
    }
  }

  private tail(b: InkBatch, x: number, y: number, f: number, curl: number, length: number, lash: number, time = 0): void {
    const p: number[] = [];
    const n = 9;
    let a = Math.PI; // starts to the rear
    let [px, py] = [x, y];
    for (let i = 0; i < n; i++) {
      p.push(px, py);
      const k = i / (n - 1);
      a += curl * 0.62 * (0.4 + k) + lash * 0.22 * Math.sin(time * 3 - i * 0.7);
      px += (Math.cos(a) * f * length) / n;
      py += (Math.sin(a) * length) / n;
    }
    b.ribbon(p, [7, 7, 7, 7, 7, 6.8, 6.6, 6.4, 6], this.coat, 2.6, 0.2, 0.3);
    b.disc(p[n * 2 - 2]!, p[n * 2 - 1]!, 6.4, PAPER, 2.6);
  }

  private drawRun(b: InkBatch, pics: Pics, x: number, y: number, f: number): void {
    const air = this.mode === 'down' || this.mode === 'up';
    const fast = this.mode === 'run';
    const a = this.stride * TAU;
    const hop = air ? 0 : (fast ? 13 : 4) * Math.abs(Math.sin(a * (fast ? 0.5 : 1)));
    const cy = y - 42 - hop;
    const pitch = air ? (this.mode === 'down' ? 0.35 : -0.6) : fast ? 0.13 * Math.sin(a) : 0;
    const long = fast ? 1 + 0.13 * Math.cos(a) : 1;
    const c = Math.cos(pitch);
    const s = Math.sin(pitch);
    const at = (px: number, py: number): Point => ({ x: x + (px * long * c - py * s) * f, y: cy + px * long * s + py * c });
    const reach = fast ? 36 : 17;
    const leg = (hx: number, phase: number, far: boolean): void => {
      const h = at(hx, 6);
      const q = a + phase;
      const swing = air ? (hx > 0 ? 0.9 : -0.9) : Math.cos(q);
      const lift = air ? 10 : Math.max(0, Math.sin(q)) * (fast ? 20 : 11);
      const fx = h.x + swing * reach * f;
      const fy = (air ? h.y + 32 : y - 3) - lift;
      const kx = (h.x + fx) / 2 + (hx > 0 ? 5 : -8) * f;
      b.ribbon([h.x, h.y, kx, (h.y + fy) / 2, fx, fy], [9, 7, 5.6], this.coat, 2.8, far ? 0.5 : 0);
      b.disc(fx + 2 * f, fy, 6.6, PAPER, 2.6);
    };
    leg(30, fast ? 0.5 : Math.PI, true);
    leg(-32, fast ? Math.PI + 0.5 : 0, true);
    const r = at(-46, -4);
    this.tail(b, r.x, r.y, f, fast ? 0.12 : 0.42, 66, 0.6, this.stride * 5);
    const m = at(0, 0);
    b.pic(pics.cat_run!, { x: m.x, y: m.y, rot: pitch * f, sx: f * long, sy: 1 / Math.sqrt(long) });
    leg(34, 0, false);
    leg(-28, fast ? Math.PI : Math.PI * 1.5, false);
    const h = at(54, -20);
    this.head(b, pics, h.x, h.y, pitch * 0.4 * f, false, 0);
  }
}

// ------------------------------------------------------------------------------------------------------------- pigeons

interface Bird {
  mode: 'ground' | 'fly' | 'away' | 'back';
  hx: number;
  hy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  sx: number;
  sy: number;
  t: number;
  until: number;
  face: number;
  peck: boolean;
  hop: number;
  size: number;
}
interface Feather {
  x: number;
  y: number;
  t: number;
  seed: number;
}

/** Five pigeons with one mind. */
export class Pigeons {
  private readonly birds: Bird[] = [];
  private feathers: Feather[] = [];

  constructor(
    private readonly rng: Rng,
    private readonly n = 5,
  ) {}

  settle(place: Stop['pigeons']): void {
    const { rng } = this;
    this.birds.length = 0;
    this.feathers = [];
    for (let i = 0; i < this.n; i++) {
      const hx = place.x + place.w * ((i + 0.5 + rng.range(-0.22, 0.22)) / this.n - 0.5);
      const hy = place.y + rng.range(-16, 14);
      this.birds.push({ mode: 'ground', hx, hy, x: hx, y: hy, vx: 0, vy: 0, sx: 0, sy: 0, t: 0, until: rng.range(0.2, 1.4), face: rng.chance(0.5) ? 1 : -1, peck: false, hop: 0, size: rng.range(0.78, 0.96) });
    }
    this.birds.sort((a, b) => a.hy - b.hy);
  }

  /** `from`: where the noise is. */
  scatter(from: number): void {
    const { rng } = this;
    for (const b of this.birds) {
      if (b.mode === 'away') {
        b.t = 0;
        continue;
      }
      if (b.mode === 'fly') continue;
      b.mode = 'fly';
      b.t = -rng.range(0, 0.14);
      b.vx = Math.sign(b.x - from || 1) * rng.range(60, 420) + rng.range(-160, 160);
      b.vy = -rng.range(420, 700);
      b.face = b.vx < 0 ? -1 : 1;
      if (this.feathers.length < 5 && rng.chance(0.6)) this.feathers.push({ x: b.x, y: b.y - 40, t: 0, seed: rng.next() });
    }
  }
  /** Only a start: they hop and settle. */
  startle(k: number): void {
    for (const b of this.birds) if (b.mode === 'ground' && this.rng.chance(k)) b.hop = 1;
  }
  get resting(): number {
    return this.birds.filter((b) => b.mode === 'ground').length;
  }

  update(dt: number, box: Rect): void {
    const { rng } = this;
    const top = box.y - 70;
    for (const b of this.birds) {
      b.t += dt;
      if (b.mode === 'ground') {
        b.hop = Math.max(0, b.hop - dt / 0.36);
        if (b.t < b.until) continue;
        b.t = 0;
        b.peck = !b.peck && rng.chance(0.75);
        b.until = b.peck ? rng.range(0.12, 0.26) : rng.range(0.15, 1.1);
        if (!b.peck && rng.chance(0.3)) {
          if (rng.chance(0.4)) b.face = -b.face;
          b.x = b.hx + Math.max(-26, Math.min(26, b.x - b.hx + b.face * 9));
        }
      } else if (b.mode === 'fly') {
        if (b.t < 0) continue;
        b.vy -= 620 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.y < top) {
          b.mode = 'away';
          b.t = 0;
          b.until = rng.range(4, 9);
        }
      } else if (b.mode === 'away') {
        if (b.t < b.until) continue;
        b.mode = 'back';
        b.t = 0;
        b.until = 1.5;
        b.sx = b.hx + rng.range(200, 620) * (rng.chance(0.5) ? 1 : -1);
        b.sy = top;
        b.face = b.sx > b.hx ? -1 : 1;
      } else {
        const p = clamp01(b.t / b.until);
        const e = 1 - (1 - p) ** 3;
        b.x = lerp(b.sx, b.hx, e);
        b.y = lerp(b.sy, b.hy, 1 - (1 - p) ** 2);
        if (p >= 1) {
          b.mode = 'ground';
          b.t = 0;
          b.until = 0.5;
          b.peck = false;
        }
      }
    }
    for (const f of this.feathers) f.t += dt;
    this.feathers = this.feathers.filter((f) => f.t < 2.6);
  }

  draw(batch: InkBatch, pics: Pics, ox: number): void {
    for (const b of this.birds) {
      if (b.mode === 'away') continue;
      const x = b.x + ox;
      const k = b.size;
      const flap = Math.sin((b.t + b.hx) * TAU * 7.5);
      if (b.mode === 'ground' || (b.mode === 'fly' && b.t < 0)) {
        const up = Math.sin(b.hop * Math.PI) * 26;
        batch.pic(pics[b.peck ? 'bird_peck' : 'bird']!, { x, y: b.y - up, sx: b.face * k, sy: k });
        if (up > 2) batch.pic(pics.bird_wing!, { x: x - 6 * b.face, y: b.y - up - 24, sx: b.face * k * 0.8, sy: k * 0.8 * (0.3 + 0.7 * Math.sin(b.hop * 26)) });
        continue;
      }
      const rot = b.mode === 'fly' ? Math.max(-0.7, Math.min(0, b.vy / 1400)) * b.face : 0.25 * b.face;
      batch.pic(pics.bird_wing!, { x: x + 5 * b.face, y: b.y - 26, rot, sx: b.face * k, sy: k * flap });
      batch.pic(pics.bird_fly!, { x, y: b.y - 22, rot, sx: b.face * k, sy: k });
      batch.pic(pics.bird_wing!, { x: x - 2 * b.face, y: b.y - 26, rot, sx: b.face * k * 1.08, sy: k * 1.08 * flap });
    }
    for (const f of this.feathers) {
      batch.pic(pics.feather!, { x: f.x + ox + 34 * Math.sin(f.t * 3.4 + f.seed * 6), y: f.y - 60 * Math.sin(Math.min(1, f.t * 2) * 1.5) + 52 * f.t, rot: 0.9 * Math.cos(f.t * 3.4 + f.seed * 6), sx: 0.9 }, clamp01((2.6 - f.t) * 3));
    }
  }
}

// ------------------------------------------------------------------------------------------------------ washing, steam

/** Swings one line of washing. `wind` is the push at this moment. */
export function drawLaundry(b: InkBatch, pics: Pics, l: NonNullable<Stop['laundry']>[number], ox: number, time: number, wind: number, rope: number): void {
  const [x0, y0] = l.from;
  const [x1, y1] = l.to;
  const sag = l.sag ?? 24;
  const at = (t: number): Point => ({ x: lerp(x0, x1, t) + ox, y: lerp(y0, y1, t) + 4 * sag * t * (1 - t) });
  const line: number[] = [];
  for (let i = 0; i <= 12; i++) {
    const q = at(i / 12);
    line.push(q.x, q.y);
  }
  b.ribbon(line, 1.7, rope);
  const n = l.wash.length;
  l.wash.forEach((name, i) => {
    const pic = pics[name]!;
    const q = at((i + 0.7) / (n + 0.4));
    const a = 0.05 * Math.sin(time * 1.7 + i * 1.3 + x0) + 0.03 * Math.sin(time * 2.9 + i) + wind * (0.8 + 0.2 * Math.sin(time * 9 + i * 2));
    const h = pic.box[3];
    b.bent(pic, 2, 4, (px, py, out) => {
      const k = Math.max(0, py) / h;
      const w = a * k * (1.1 + 0.5 * k) * h * 0.9 + Math.sin(time * 5 - k * 3 + i) * k * (1.5 + 14 * Math.abs(wind));
      out.x = q.x + px + w;
      out.y = q.y + py - Math.min(0.75, Math.abs(a)) * k * py * 0.55;
    });
  });
}

export function drawSteam(b: InkBatch, pics: Pics, s: NonNullable<Stop['steam']>[number], ox: number, time: number, push: number): void {
  const life = 2.8;
  const k = s.s ?? 1;
  for (let i = 0; i < 4; i++) {
    const t = (((time / life + i / 4 + s.x * 0.013) % 1) + 1) % 1;
    const grow = 0.18 + 0.72 * Math.sqrt(t);
    const away = clamp01(t * 8) * clamp01((1 - t) * 3.2);
    b.pic(pics[`puff${i % 2}`]!, { x: s.x + ox + (18 * Math.sin(t * 5 + i) + push * 160 * t + 14 * t) * k, y: s.y - 96 * t * k, rot: 0.5 * Math.sin(t * 3 + i * 2), sx: grow * k * (0.6 + 0.4 * away), sy: grow * k * (0.6 + 0.4 * away) }, away);
  }
}
