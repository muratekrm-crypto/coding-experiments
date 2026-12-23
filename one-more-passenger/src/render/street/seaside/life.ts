import type { Rng } from '../../../engine/rng.ts';
import type { InkBatch } from '../../ink.ts';
import { restRing, type Mood, type PersonDraw } from '../../people.ts';
import { ROW_Y, wrap } from '../backdrop.ts';
import type { Extra, Folk, Stop, Surroundings } from '../types.ts';
import { STRIPS, TILE } from './bay.ts';
import { mix, PAPER, SHORE_INK, TURQUOISE } from './colors.ts';
import { BALLOONS } from './shore.ts';

const TAU = Math.PI * 2;
const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Sea air between those on the ledge and those in the queue. */
const HAZE = mix(TURQUOISE, PAPER, 0.5);
const LOOT = ['c_fish', 'c_boot', 'c_octo', 'loot'] as const;
/** The ferry comes round again after this many units, and how fast it goes. */
const ROUTE = 3700;
/** A gull's way: from high up, down to the simit, and off with it. Seconds. */
const DIVE = 1.15;
const AWAY = 1.7;
/** Where a floating thing is now; the same sum as for `bob` in `World`. */
const swell = (x: number, time: number, size: number): number => size * Math.sin(time * 1.5 + x);

/** One who fishes: the rod is a spring, and what hangs on it comes up when it is startled. */
interface Angler {
  bend: number;
  v: number;
  /** Seconds since the catch flew out of the water; < 0: nothing on the hook. */
  up: number;
  loot: number;
  next: number;
  drawn: PersonDraw | null;
}
interface Thief {
  mode: 'wait' | 'dive' | 'away';
  t: number;
  next: number;
  from: { x: number; y: number };
}

/** Everything that lives by the sea: water, ferry, gulls, those who fish, guests of the tea garden, balloons on a board. */
export class SeaLife implements Extra {
  private readonly anglers = new Map<string, Angler>();
  private readonly draws = new Map<Folk, PersonDraw>();
  private readonly popped = new Map<number, number>();
  private readonly splashes: { x: number; t: number; k: number }[] = [];
  private readonly thief: Thief = { mode: 'wait', t: 0, next: 4, from: { x: 0, y: 0 } };
  private loot: { x: number; y: number } | null = null;
  private mood: Mood = 'calm';
  private moodFor = 0;
  private laugh = false;
  private dt = 0;
  private rough = 0;
  private hoot = 0;
  private greet = -1;

  constructor(private readonly rng: Rng) {}

  // ------------------------------------------------------------------------------------------------------------- events

  burst(): void {
    this.rough = 1;
    this.hoot = 1;
    this.feel('shocked', 1.2);
    this.laugh = true;
    // Every rod goes up at once, and something hangs on each.
    for (const a of this.anglers.values()) this.strike(a, 16 + this.rng.range(0, 6));
    for (let i = 0; i < 3; i++) this.splashes.push({ x: this.rng.next(), t: -0.12 * i - 0.05, k: i % 2 });
    for (let i = 0; i < 9; i++) this.shoot();
    if (this.thief.mode === 'dive') this.thief.mode = 'wait';
    this.thief.t = 0;
    this.thief.next = 2.5;
  }
  pop(): void {
    this.rough = Math.max(this.rough, 0.15);
    for (const a of this.anglers.values()) a.v += this.rng.range(0, 2.4);
  }
  honk(): void {
    // The ferry is polite and answers.
    this.hoot = 1;
    this.rough = Math.max(this.rough, 0.25);
    this.feel('annoyed', 1.6);
    for (const a of this.anglers.values()) if (this.rng.chance(0.4)) this.strike(a, 9);
    this.shoot();
  }
  pay(): void {
    this.feel('paying', 1.6);
    // Where money changes hands nobody minds the simit.
    if (this.thief.mode === 'wait') this.thief.next = Math.min(this.thief.next, this.thief.t + 0.8);
  }
  welcome(t: number): void {
    if (this.greet < 0.3 && t >= 0.3) this.splashes.push({ x: 0.72, t: 0, k: 1 }, { x: 0.4, t: -0.12, k: 0 }, { x: 0.14, t: -0.3, k: 1 });
    this.greet = t >= 1 ? -1 : t;
  }
  private feel(mood: Mood, seconds: number): void {
    this.mood = mood;
    this.moodFor = seconds;
    this.laugh = false;
  }
  private strike(a: Angler, v: number): void {
    a.v -= v;
    if (a.up < 0) {
      a.up = 0;
      a.loot = this.rng.weighted([0, 1, 2, 3], (k) => [5, 3, 2, 1][k]!);
    }
    a.next = this.rng.range(8, 20);
  }
  private shoot(): void {
    const k = this.rng.int(BALLOONS.cols * BALLOONS.rows);
    if (!this.popped.has(k)) this.popped.set(k, 0);
  }

  settle(stop: Stop, tail: number): void {
    const s = stop.spots?.simit;
    this.loot = s ? { x: s.x - tail, y: s.y } : null;
    Object.assign(this.thief, { mode: 'wait', t: 0, next: this.rng.range(3, 6) });
  }

  // ------------------------------------------------------------------------------------------------------------- update

  update(dt: number, s: Surroundings): void {
    this.dt = dt;
    const { rng } = this;
    this.rough *= Math.pow(2, -dt / 0.7);
    this.hoot = Math.max(0, this.hoot - dt / 1.6);
    if (this.moodFor > 0 && (this.moodFor -= dt) <= 0) {
      if (this.laugh) this.feel('paying', 2.4);
      else this.mood = 'calm';
    }
    for (const a of this.anglers.values()) {
      // A stiff spring in small steps, so that it is the same at any frame rate.
      for (let left = dt; left > 0; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120);
        a.v += (-190 * a.bend - 7 * a.v) * h;
        a.bend += a.v * h;
      }
      a.next -= dt;
      if (a.next <= 0) this.strike(a, 8);
      if (a.up >= 0 && (a.up += dt) > 3.2) a.up = -1;
    }
    for (const [k, t] of this.popped) t > 4.2 + (k % 5) * 0.7 ? this.popped.delete(k) : this.popped.set(k, t + dt);
    if (rng.chance(dt / 4)) this.shoot();
    for (const w of this.splashes) w.t += dt;
    while (this.splashes[0] && this.splashes[0].t > 0.9) this.splashes.shift();
    const { thief } = this;
    thief.t += dt;
    if (thief.mode === 'wait' && thief.t > thief.next && s.speed < 0.02 && this.loot) Object.assign(thief, { mode: 'dive', t: 0 });
    else if (thief.mode === 'dive' && thief.t > DIVE) Object.assign(thief, { mode: 'away', t: 0 });
    else if (thief.mode === 'away' && thief.t > AWAY) Object.assign(thief, { mode: 'wait', t: 0, next: rng.range(9, 16) });
  }

  // --------------------------------------------------------------------------------------------------------- on the bay

  far(b: InkBatch, s: Surroundings): void {
    const { pics, seen, run, time } = s;
    const storm = 1 + 1.6 * this.rough + 0.5 * s.strain * s.strain;
    const inView = (x: number, reach: number): boolean => x + reach > seen.x && x - reach < seen.x + seen.width;
    /** Something that floats on strip `i`; `x` goes round after ROUTE. */
    const place = (i: number, x: number): number => seen.x - 300 + wrap(x - run * STRIPS[i]!.depth - seen.x + 300, ROUTE);
    const heave = (i: number, x: number): number => (0.8 + i * 1.1) * storm * Math.sin(time * 1.25 + x * 0.01);
    const sun = s.fromScreen(300);
    STRIPS.forEach((strip, i) => {
      const lift = (1 + i * 0.7) * storm * Math.sin(time * 0.95 + i * 1.9);
      const drift = (5 + i * 3) * Math.sin(time * 0.42 + i * 2.2);
      // The light on the water, under the sun: thin where it nears those who wait.
      let x = -wrap(run * strip.depth - drift, TILE);
      x += Math.floor((seen.x - x) / TILE) * TILE;
      for (; x < seen.x + seen.width; x += TILE) b.pic(pics[`sea${i}`]!, { x, y: strip.y + lift });
      if (i < 5) for (let k = 0; k < 5 - (i > 3 ? 2 : 0); k++) {
        const on = 0.5 + 0.5 * Math.sin(time * 1.6 + k * 2.1 + i * 1.3);
        const w = 1.25 - i * 0.12;
        b.pic(pics.glint!, { x: sun + 34 * (1 + i * 0.4) * Math.sin(k * 2.7 + i * 1.1 + Math.floor(time * 0.8 + k * 0.37) * 1.7), y: strip.y + 8 + i * 2 + k * (4 + i * 1.6), sx: w * (0.35 + 0.65 * on), sy: 0.55 + i * 0.13 }, clamp01(on * 1.6) * (0.9 - 0.1 * i));
      }
      if (i === 0) {
        const lx = place(0, 118);
        if (inView(lx, 170)) b.pic(pics.light!, { x: lx, y: 607 });
      } else if (i === 1) {
        const fx = place(1, 420 + 1900 - time * 26);
        if (inView(fx, 420)) this.ferry(b, s, fx, 634 + heave(1, fx) * 0.5);
        const sx = place(1, 1720 + time * 9);
        if (inView(sx, 70)) b.pic(pics.sail!, { x: sx, y: 634 + heave(1, sx), rot: 0.05 * Math.sin(time * 0.9), sx: 0.8 });
      } else if (i === 2) {
        const sx = place(2, 260 + time * 14);
        if (inView(sx, 80)) b.pic(pics.sail!, { x: sx, y: 674 + heave(2, sx), rot: 0.06 * storm * Math.sin(time * 1.1), sx: 1.16 });
      } else if (i === 3) {
        for (const at of [700, 2500]) {
          const x3 = place(3, at);
          if (inView(x3, 90)) b.pic(pics.skiff!, { x: x3, y: 728 + heave(3, x3), rot: 0.04 * storm * Math.sin(time * 1.4 + at) });
        }
      } else if (i === 4) {
        for (const at of [40, 1180, 1830, 2900]) {
          const x4 = place(4, at);
          if (inView(x4, 40)) b.pic(pics.buoy!, { x: x4, y: 800 + heave(4, x4), rot: 0.16 * storm * Math.sin(time * 1.3 + at), sx: 0.9 });
        }
      }
    });
    // Gulls that have nothing to do with us. Yet.
    for (let k = 0; k < 6; k++) {
      const x = seen.x - 60 + wrap(k * 611 + time * (18 + k * 5) * (k % 2 ? 1 : -1) - run * 0.1, seen.width + 120);
      const y = 330 + 50 * Math.sin(k * 2.3) + 26 * Math.sin(time * 0.5 + k * 1.9) - 70 * this.rough;
      const flap = Math.sin(time * (this.rough > 0.1 ? 14 : 5) + k * 2) * Math.max(this.rough > 0.1 ? 1 : 0, Math.sin(time * 0.6 + k * 1.7));
      b.pic(pics[flap > 0.1 ? 'far_gull1' : 'far_gull0']!, { x, y, rot: 0.1 * Math.sin(time * 0.7 + k), sx: 0.6 + 0.12 * (k % 3) });
    }
  }

  private ferry(b: InkBatch, s: Surroundings, x: number, y: number): void {
    const { pics, time } = s;
    const rot = 0.012 * (1 + 3 * this.rough) * Math.sin(time * 0.9);
    // Smoke hangs behind it; when it hoots, there is a white puff before the funnel.
    for (let i = 8; i >= 0; i--) {
      const t = wrap(time / 5.4 + i / 9, 1);
      // It thins out by getting smaller: outlines must not show through each other.
      const k = (0.3 + 0.95 * Math.sqrt(t)) * clamp01(t * 8) * clamp01((1 - t) * 2.2);
      b.pic(pics[`puff${i % 2}`]!, { x: x + 32 + 205 * t + 8 * Math.sin(t * 9 + i), y: y - 164 - 62 * Math.sqrt(t), rot: t * 2 + i, sx: k });
    }
    if (this.hoot > 0) for (let i = 0; i < 3; i++) {
      const t = clamp01((1 - this.hoot) * 1.4 - i * 0.12);
      if (t > 0 && t < 1) b.pic(pics.puff0!, { x: x - 2 - 34 * t - i * 8, y: y - 160 - 50 * t, sx: 0.2 + 0.7 * t }, clamp01((1 - t) * 3));
    }
    b.pic(pics.ferry!, { x, y, rot });
  }

  // ------------------------------------------------------------------------------------------------------- on the quay

  row(b: InkBatch, s: Surroundings): void {
    const { pics, time, seen } = s;
    for (const w of this.splashes) {
      if (w.t <= 0) continue;
      const p = clamp01(w.t / 0.9);
      const h = Math.sin(Math.min(1, p * 1.25) * Math.PI * 0.8 + 0.2);
      b.pic(pics[`splash${p < 0.35 ? w.k : 1 - w.k}`]!, { x: seen.x + seen.width * w.x, y: ROW_Y - 20 + 130 * p * p, sx: 0.9 + 0.5 * p, sy: Math.max(0.05, 1.5 * h) }, clamp01((1 - p) * 4));
    }
    for (const { stop, x: ox } of s.near) for (const at of stop.row) {
      if (at.pic !== 'stand' || at.x + ox < seen.x - 260 || at.x + ox > seen.x + seen.width + 260) continue;
      for (let r = 0; r < BALLOONS.rows; r++) for (let c = 0; c < BALLOONS.cols; c++) {
        const k = r * BALLOONS.cols + c;
        const [x, y] = [at.x + ox + BALLOONS.x + c * BALLOONS.dx, at.y + BALLOONS.y + r * BALLOONS.dy];
        const gone = this.popped.get(k);
        if (gone !== undefined && gone < 0.16) b.pic(pics.bang!, { x, y, rot: k, sx: 0.6 + gone * 4 });
        const big = gone === undefined ? 1 : clamp01((gone - 3.4 - (k % 5) * 0.7) / 0.5);
        if (big > 0) b.pic(pics[`balloon${(c + r * 2) % 3}`]!, { x: x + 1.5 * Math.sin(time * 1.4 + k), y, rot: 0.1 * Math.sin(time * 1.7 + k * 1.3) + s.wind * 0.3, sx: big, sy: big * (1 + 0.03 * Math.sin(time * 2 + k)) });
      }
    }
  }

  private angler(key: string): Angler {
    let a = this.anglers.get(key);
    if (!a) this.anglers.set(key, (a = { bend: 0, v: 0, up: -1, loot: 0, next: this.rng.range(3, 24), drawn: null }));
    return a;
  }

  veil(b: InkBatch, s: Surroundings): void {
    const { x, width } = s.seen;
    const put = (px: number, py: number, alpha: number): number => b.corner(px, py, 0, 0, 0, 0, 4, HAZE, alpha, 0, 0, 0);
    const a = put(x, ROW_Y - 330, 0);
    put(x + width, ROW_Y - 330, 0);
    put(x, ROW_Y - 150, 0.13);
    put(x + width, ROW_Y - 150, 0.13);
    put(x, ROW_Y, 0.2);
    put(x + width, ROW_Y, 0.2);
    for (const k of [a, a + 2]) {
      b.tri(k, k + 1, k + 2);
      b.tri(k + 1, k + 3, k + 2);
    }
  }

  folk(out: PersonDraw[], s: Surroundings): void {
    for (const { stop, x: ox, place } of s.near) stop.folk?.forEach((f, i) => {
      const x = f.x + ox;
      if (x < s.seen.x - 90 || x > s.seen.x + s.seen.width + 90) return;
      let d = this.draws.get(f);
      if (!d) {
        const ray = restRing(f.look, f.size);
        const legs = f.does === 'fish' ? 1 : 0;
        const pose = { id: 500 + this.draws.size, x: 0, y: f.y - ray[ray.length / 4]! - f.size * 0.68 * legs, vx: 0, vy: 0, tilt: 0, rest: f.size, ray, squeeze: 0, wall: 0 };
        this.draws.set(f, (d = { pose, look: f.look, mood: 'calm', crowd: false, legs, arms: f.does === 'fish' ? 'wheel' : 'hips' }));
      }
      const ray = d.pose.ray;
      const base = f.y - ray[ray.length / 4]! - f.size * 0.68 * (d.legs ?? 1);
      const angler = f.does === 'fish' ? this.angler(`${place}:${i}`) : null;
      const jump = angler && angler.up >= 0 && angler.up < 0.5 ? Math.sin(angler.up * TAU) * 14 : 0;
      Object.assign(d.pose, { x, y: base - jump + (f.floats === undefined ? 0 : swell(f.floats, s.time, 5)), tilt: 0.03 * Math.sin(s.time * 0.8 + i * 2) + (angler ? angler.bend * 0.25 : 0) });
      d.mood = this.mood !== 'calm' ? this.mood : angler && angler.up >= 0 ? (angler.loot === 0 ? 'paying' : 'annoyed') : s.strain > 0.86 ? 'shocked' : f.does === 'fish' ? 'waiting' : 'calm';
      // Those who fish look at their float, unless there is something better.
      d.lookAt = angler && this.mood === 'calm' && s.strain < 0.6 ? { x: x + 260, y: f.y - 40 } : s.eye;
      if (angler) angler.drawn = d;
      out.push(d);
    });
  }

  over(b: InkBatch, s: Surroundings): void {
    const { pics, time } = s;
    for (const { stop, x: ox, place } of s.near) stop.folk?.forEach((f, i) => {
      const x = f.x + ox;
      if (f.does !== 'fish' || x < s.seen.x - 340 || x > s.seen.x + s.seen.width + 120) return;
      const a = this.angler(`${place}:${i}`);
      const r = f.size;
      const y0 = a.drawn ? a.drawn.pose.y : f.y - r * 1.6;
      const [hx, hy] = [x + r * 1.26, y0 + r * 0.44];
      const long = r * 4.1;
      // From the fists up and out; the tip bends more than the rest.
      const lean = 0.5 + 0.1 * Math.sin(i * 2.4 + place) + 0.025 * Math.sin(time * 1.1 + i) + a.bend * 0.55;
      const rod: number[] = [];
      let [px, py] = [hx - Math.sin(lean) * r * 0.5, hy + Math.cos(lean) * r * 0.5];
      for (let k = 0; k <= 9; k++) {
        rod.push(px, py);
        const at = lean + (0.4 + a.bend * 1.2) * (k / 9) ** 2;
        px += (Math.sin(at) * long) / 9;
        py -= (Math.cos(at) * long) / 9;
      }
      const wide = Array.from({ length: 10 }, (_, k) => 4.4 - k * 0.32);
      const [tx, ty] = [rod[18]!, rod[19]!];
      let [ex, ey] = [tx + 26, ROW_Y - 66 + 3 * Math.sin(time * 1.5 + x)];
      let sag = 16;
      if (a.up >= 0) {
        // Out of the water, once round over the hat, and then it dangles.
        const p = clamp01(a.up / 0.55);
        const swing = (1 - p) * 1.4 * Math.sin(p * 5) + 0.4 * Math.exp(-a.up) * Math.sin(a.up * 6);
        const l = r * 1.5;
        const off = clamp01((a.up - 2.7) / 0.5);
        ex = lerp(ex, tx + Math.sin(swing) * l, Math.sqrt(p) * (1 - off));
        ey = lerp(ey, ty + Math.cos(swing) * l, Math.sqrt(p) * (1 - off * off)) - 60 * Math.sin(p * Math.PI);
        sag = 5;
      }
      const line: number[] = [];
      for (let k = 0; k <= 8; k++) line.push(lerp(tx, ex, k / 8) + sag * Math.sin((k / 8) * Math.PI), lerp(ty, ey, k / 8));
      b.ribbon(line, 0.95, SHORE_INK);
      b.ribbon(rod, wide, SHORE_INK);
      b.ribbon(rod.slice(0, 12), wide.map((w) => w * 0.36), PAPER);
      if (a.up >= 0 && a.up < 3) b.pic(pics[LOOT[a.loot]!]!, { x: ex, y: ey + 22, rot: 1.4 + 0.5 * Math.sin(a.up * 14) * Math.exp(-a.up * 0.8), sx: 1.05 });
      else b.disc(ex, ey, 6, 0xf27a68, 2.6);
    });
  }

  // ------------------------------------------------------------------------------------------------------- on the lane

  front(b: InkBatch, s: Surroundings, x: number): void {
    const { thief, loot } = this;
    const { pics, seen, time } = s;
    if (loot && thief.mode !== 'wait') {
      const from = { x: Math.max(seen.x - 80, loot.x + x - 900), y: Math.max(seen.y - 60, loot.y - 720) };
      const dive = thief.mode === 'dive';
      const p = clamp01(thief.t / (dive ? DIVE : AWAY));
      const goal = { x: loot.x + x, y: loot.y };
      const to = { x: goal.x - 620, y: goal.y - 900 };
      const at = (q: number): { x: number; y: number } =>
        dive ? { x: lerp(from.x, goal.x, q * (2 - q) * 0.4 + q * 0.6), y: lerp(from.y, goal.y, q * q) } : { x: lerp(goal.x, to.x, q * q) + 120 * Math.sin(q * Math.PI) * (1 - q), y: lerp(goal.y, to.y, 1 - (1 - q) ** 1.6) };
      const [a, c] = [at(p), at(Math.min(1, p + 0.02))];
      const face = dive || p < 0.22 ? 1 : -1;
      const tilt = Math.max(-0.7, Math.min(0.7, Math.atan2(c.y - a.y, Math.abs(c.x - a.x) + 6))) * face * 0.8;
      this.gull(b, s, a.x, a.y, face, 1.25, tilt, dive && p > 0.25 && p < 0.86 ? 0.9 : Math.sin(time * 24));
      if (!dive) b.pic(pics.loot!, { x: a.x + 62 * face, y: a.y + 12, rot: time * 2 * face, sx: 1.1 });
      // The other one has seen it.
      if (!dive && p > 0.08) {
        const q = at(p - 0.08);
        this.gull(b, s, q.x + 90, q.y + 60, face, 1, tilt, Math.sin(time * 27 + 2));
      }
    }
    if (this.greet >= 0) for (let k = 0; k < 9; k++) {
      // A flight of them comes up from the water as the bay opens.
      const p = clamp01((this.greet - 0.1 - (k % 5) * 0.035) / 0.62);
      if (p <= 0 || p >= 1) continue;
      const size = 1.1 + (k % 4) * 0.42;
      const gx = seen.x + seen.width * (1.12 - p * (1.05 + 0.12 * (k % 3)) + 0.05 * Math.sin(k * 3));
      const gy = seen.y + seen.height * (0.9 - 0.8 * Math.sin(p * 1.75 + 0.05 * k) + 0.16 * Math.cos(k * 2.1));
      this.gull(b, s, gx, gy, -1, (size * seen.height) / 1080, 0.4 * (1 - p * 1.6), Math.sin(time * (17 + k) + k));
    }
  }

  private gull(b: InkBatch, s: Surroundings, x: number, y: number, face: number, size: number, rot: number, flap: number): void {
    const { pics } = s;
    b.pic(pics.bird_wing!, { x: x + 6 * face * size, y: y - 5 * size, rot, sx: face * size, sy: size * flap });
    b.pic(pics.bird_fly!, { x, y, rot, sx: face * size, sy: size });
    b.pic(pics.bird_wing!, { x: x - 5 * face * size, y: y - 5 * size, rot, sx: face * size * 1.1, sy: size * 1.1 * flap });
  }
}

