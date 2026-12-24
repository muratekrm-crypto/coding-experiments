import type { Antic } from '../../../core/index.ts';
import { approach } from '../../../engine/spring.ts';
import { ell, type InkBatch } from '../../ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../palette.ts';
import { back, clamp01, hash, jolt, out, Since } from './acting.ts';
import type { Brushes, MoodFrame, Point, Scene } from './view.ts';

// The three stops of Act II: something in the belly, something on it, and something around it.

const CHALK = mix(PAPER, SUNFLOWER, 0.2);
/** A circle in chalk, as far round as `part`. */
function ring(b: InkBatch, x: number, y: number, r: number, w: number, color: number, part = 1, from = -Math.PI / 2): void {
  const s: number[] = [];
  const n = 28;
  for (let i = 0; i <= n; i++) s.push(x + Math.cos(from + (i / n) * part * Math.PI * 2) * r, y + Math.sin(from + (i / n) * part * Math.PI * 2) * r);
  b.ribbon(s, w * 1.9, INK);
  b.ribbon(s, w, color);
}

/** The place in the belly where the wasp stings if nobody presses there: at the end of the inhale, more or less. */
const STING = 5 / 9;

/** It sits down in the dough. A ring closes round it: until then a hand can press it away. */
export class Wasp implements Scene {
  readonly plane = 'fore';
  private readonly at = { x: 0, y: 0, there: false };
  private readonly hop = new Since();
  private readonly hit = new Since();
  private readonly gone = new Since();
  private readonly from = { x: 0, y: 0 };
  private left = false;
  private dazed = 0;
  private stung: Point = { x: 0, y: 0 };

  note(what: Antic): void {
    if (what === 'flies') {
      this.hop.start();
      Object.assign(this.from, { x: this.at.x, y: this.at.y });
    } else if (what === 'stings') {
      this.hit.start();
      this.stung = { x: this.at.x, y: this.at.y };
    } else if (what === 'shooed') this.dazed = 0.7;
    else if (what === 'out') {
      this.left = true;
      this.gone.start();
      Object.assign(this.from, { x: this.at.x, y: this.at.y });
    }
  }
  pot(f: MoodFrame): Point {
    return { x: f.left + 330 * f.u + f.slide, y: f.ground - 520 * f.u };
  }
  draw(f: MoodFrame, b: Brushes): void {
    const { u } = f;
    const { at } = this;
    // What it is all about: somebody in the queue holds it up.
    const who = f.line.reduce<MoodFrame['line'][number] | null>((a, p) => (!a || p.x < a.x ? p : a), null);
    if (who) b.top.pic(b.pic['jam']!, { x: who.x - who.a * 0.2, y: who.y - who.a * 1.35 - 30 * u, rot: 0.1 * Math.sin(b.time * 3), sx: 0.95 * u });
    const glance = f.glance;
    const sits = glance?.at && f.belly ? f.belly(glance.at.x, glance.at.y) : null;
    const t = this.hop.run(b.dt);
    const hurt = this.hit.run(b.dt);
    this.dazed = Math.max(0, this.dazed - b.dt);
    if (hurt < 0.7) b.front.pic(b.pic['ouch']!, { x: this.stung.x, y: this.stung.y - 90 * u * out(hurt * 2), rot: 0.2 * Math.sin(hurt * 40) * (1 - hurt), sx: back(hurt / 0.12) * (1 - clamp01((hurt - 0.55) / 0.15)) * 1.1 * u });
    let [x, y] = [at.x, at.y];
    let busy = 1;
    if (this.left) {
      // It has had enough, and goes to see somebody with ice cream.
      const g = this.gone.run(b.dt);
      if (g > 1.5) return;
      x = this.from.x + 500 * u * g * g + 60 * u * Math.sin(g * 15);
      y = this.from.y - 900 * u * g - 40 * u * Math.sin(g * 11);
    } else if (f.stage === 'over' || !sits) {
      // Behind the bus, along with it.
      x = f.left + (300 + 200 * Math.sin(b.time * 1.9)) * u + (f.stage === 'comes' ? f.slide : 0);
      y = f.top + (520 + 90 * Math.sin(b.time * 3.1)) * u;
    } else {
      if (!at.there) Object.assign(this.from, { x: f.left + 200 * u, y: f.top + 300 * u });
      const p = clamp01(t / 0.55);
      const e = p * p * (3 - 2 * p);
      const loop = Math.sin(p * Math.PI);
      x = this.from.x + (sits.x - this.from.x) * e + 90 * u * loop * Math.sin(p * 9);
      y = this.from.y + (sits.y - this.from.y) * e - 130 * u * loop + 40 * u * loop * Math.cos(p * 9);
      busy = 1 - 0.7 * clamp01((p - 0.9) / 0.1);
      if (this.dazed > 0) {
        x += 26 * u * Math.sin(this.dazed * 40);
        y -= 90 * u * Math.sin((this.dazed / 0.7) * Math.PI);
        busy = 1;
      }
      if (glance?.press && f.stage === 'here') {
        // As the ring closes, so runs the time.
        const left = clamp01(1 - f.phase / STING);
        const r = (66 + 74 * left) * u;
        const hot = left < 0.35;
        ring(b.front, sits.x, sits.y, r + 3 * u * Math.sin(b.time * 14), (5 + (hot ? 3 : 0)) * u, hot ? TOMATO : CHALK);
        for (let i = 0; i < 4; i++) {
          const a = i * (Math.PI / 2) + Math.PI / 4;
          const [c, s] = [Math.cos(a), Math.sin(a)];
          const line = [sits.x + c * (r + 34 * u), sits.y + s * (r + 34 * u), sits.x + c * (r + 8 * u), sits.y + s * (r + 8 * u)];
          b.front.ribbon(line, [15 * u, 4 * u], INK);
          b.front.ribbon(line, [8 * u, 1 * u], CHALK);
        }
      }
    }
    Object.assign(at, { x, y, there: f.stage === 'here' });
    const face = f.stage === 'here' && sits && x < sits.x - 4 * u ? -1 : 1;
    const buzz = 3 * busy * Math.sin(b.time * 71);
    const k = 1.05 * u;
    const rot = 0.12 * Math.sin(b.time * 9) + (this.dazed > 0 ? Math.sin(this.dazed * 24) : 0);
    for (const s of [0, 1]) b.front.pic(b.pic['wing']!, { x: x + (4 + 10 * s) * k * face, y: y - 26 * k + buzz * u, rot: rot + face * (-0.7 + 0.5 * s + 0.55 * busy * Math.sin(b.time * 90 + s * 2)), sx: face * k, sy: k }, 0.9);
    b.front.pic(b.pic['wasp']!, { x, y: y + buzz * u, rot, sx: face * k, sy: k });
  }
}

/** Something leans on the roof. The lamps show how flat we are. */
export class Bridge implements Scene {
  readonly plane = 'back';
  private lit = 0;
  private readonly clonk = jolt();
  private flat = false;
  private high: number | null = null;
  private x: number | null = null;

  pot(f: MoodFrame): Point {
    return { x: f.left + 330 * f.u + f.slide, y: f.ground - 540 * f.u };
  }
  draw(f: MoodFrame, b: Brushes): void {
    const { u } = f;
    this.clonk.step(b.dt);
    const top = f.belly?.(0.5, 1) ?? { x: f.door.x + 700 * u, y: f.door.y - 420 * u };
    // It stands there once and for all; only a belly that has grown lifts it a little.
    if (f.stage !== 'over') {
      this.x = this.x === null ? top.x : approach(this.x, top.x, 0.5, b.dt);
      this.high = this.high === null ? top.y : approach(this.high, Math.min(this.high + 40 * u, top.y), 0.6, b.dt);
    }
    const x = this.x! + (f.stage === 'over' ? f.slide : 0) + (f.stage === 'comes' ? f.slide : 0);
    const y = Math.max(f.top + 196 * u, this.high! + 10 * u) + this.clonk.value * u;
    const k = 1.12 * u;
    for (const s of [-1, 1]) {
      const tall = (f.ground - y) / (548 * k);
      b.under.pic(b.pic['pillar']!, { x: x + s * 330 * k, y: f.ground - 4 * u, sx: k, sy: k * tall });
    }
    b.front.pic(b.pic['deck']!, { x, y, sx: k });
    b.front.pic(b.pic['height']!, { x: x - 270 * k, y: y - 88 * k, rot: 0.04 * Math.sin(b.time * 1.3), sx: 1.02 * k });
    const rest = f.glance?.rest ?? (f.won > 0 ? 1 : 0);
    this.lit = approach(this.lit, rest, 0.08, b.dt);
    if (rest > 0.98 && !this.flat) this.clonk.kick(5);
    this.flat = rest > 0.98;
    for (let i = 0; i < 5; i++) {
      const on = this.lit * 5 > i + 0.55;
      const all = this.lit > 0.95;
      b.front.pic(b.pic[on ? 'bulb_lit' : 'bulb']!, { x: x + (-120 + 88 * i) * k, y: y - 88 * k, sx: (all ? 1.25 + 0.1 * Math.sin(b.time * 9 + i) : 1) * k });
    }
    // Dust from its joints as long as it is a tight fit.
    if (f.stage === 'here') for (let i = 0; i < 6; i++) {
      const p = (b.time * 0.7 + i * 0.37) % 1;
      if (rest > 0.9 || i / 6 < rest) continue;
      b.front.disc(x + (hash(i) - 0.5) * 700 * k, y + p * p * 90 * u, (5 - 3 * p) * u, mix(PAPER, PINK, 0.3));
    }
  }
}

const WALL = mix(mix(INK, PINK, 0.24), TOMATO, 0.1);
const JOINTS = mix(WALL, INK, 0.62);
const LIGHTER = mix(WALL, PINK, 0.22);
/** Dark, with lamps. What one says in there comes back: one sees it on its way. */
export class Tunnel implements Scene {
  readonly plane = 'back';
  private readonly said = new Since();
  private good = 0;
  private wake = 0;
  get gloom(): number {
    return 0;
  }
  note(what: Antic, n: number): void {
    if (what !== 'echo') return;
    this.said.start();
    this.good = n;
  }
  pot(f: MoodFrame): Point {
    return { x: f.left + 330 * f.u + f.slide, y: f.ground - 540 * f.u };
  }
  draw(f: MoodFrame, b: Brushes): void {
    const { u } = f;
    const [l, r, top, foot] = [f.left - 260 * u, f.right + 700 * u, f.top - 300 * u, f.ground - 26 * u];
    // The street runs through; the wall is behind it.
    b.under.area([l, top, r, top, r, foot, l, foot], WALL);
    const high = 62 * u;
    let row = 0;
    for (let y = foot; y > f.top - high; y -= high, row++) {
      b.under.ribbon([l, y, r, y], 5 * u, JOINTS);
      const long = 150 * u;
      for (let i = -1, x = l + (row % 2) * long * 0.5; x < r; x += long, i++) {
        if (hash(row * 31 + i) > 0.86) b.under.area([x + 5 * u, y - high + 6 * u, x + long - 5 * u, y - high + 6 * u, x + long - 5 * u, y - 6 * u, x + 5 * u, y - 6 * u], LIGHTER);
        if (hash(row * 17 + i * 3) > 0.25) b.under.ribbon([x, y, x, y - high], 4 * u, JOINTS);
      }
    }
    // Lamps, with a cone of light each; they jump when somebody shouts.
    const t = this.said.run(b.dt);
    this.wake = approach(this.wake, t < 0.4 ? 1 : 0, 0.05, b.dt);
    for (let i = 0; i < 6; i++) {
      const x = f.left + (210 + 420 * i) * u;
      const y = f.top + (i % 2 ? 236 : 210) * u;
      const swing = 0.06 * Math.sin(b.time * 1.6 + i) + 0.2 * this.wake * Math.sin(b.time * 23 + i);
      const lit = (b.time + i * 1.7) % 7 < 0.12 ? 0.25 : 1;
      b.under.area([x - 20 * u, y + 50 * u, x + 20 * u, y + 50 * u, x + (260 + 300 * swing) * u, foot, x + (-260 + 300 * swing) * u, foot], SUNFLOWER, undefined, 0.15 * lit);
      b.under.area(ell(x, y + 38 * u, 92 * u), SUNFLOWER, undefined, 0.18 * lit);
      b.under.pic(b.pic['lantern']!, { x, y, rot: swing, sx: u });
    }
    // Somebody lives here.
    const bat = (b.time * 0.13) % 1;
    b.top.pic(b.pic['bat']!, { x: f.left + (f.right - f.left) * (1.1 - 1.2 * bat), y: f.top + (330 + 60 * Math.sin(b.time * 2.3)) * u, sx: u, sy: u * (0.55 + 0.5 * Math.abs(Math.sin(b.time * 13))) });
    if (f.stage !== 'here' || !f.glance) return;
    const now = f.bar + f.phase;
    for (const at of f.glance.echoes ?? []) {
      // From the dark at the rear to the door, there exactly when it shoves.
      const p = clamp01(1 - (at - now));
      const x = f.left - 40 * u + (f.door.x - 70 * u - f.left + 40 * u) * p;
      this.wave(b.front, x, f.door.y - 40 * u, u * (0.7 + 0.6 * p), p > 0.86 ? SUNFLOWER : CHALK);
    }
    if (t < 0.7) for (let i = 0; i < 3; i++) {
      const p = clamp01((t - 0.09 * i) / 0.55);
      if (p <= 0 || p >= 1) continue;
      ring(b.front, f.door.x, f.door.y, (60 + 190 * out(p)) * u, (9 - 8 * p) * (0.6 + 0.6 * this.good) * u, [SUNFLOWER, TURQUOISE, PINK][i]!, 1);
    }
  }
  /** ))) */
  private wave(b: InkBatch, x: number, y: number, k: number, color: number): void {
    for (let i = 0; i < 3; i++) {
      const r = (74 + 34 * i) * k;
      const s: number[] = [];
      for (let j = 0; j <= 10; j++) {
        const a = -0.72 + (1.44 * j) / 10;
        s.push(x - 90 * k + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      b.ribbon(s, (17 - 2 * i) * k, INK);
      b.ribbon(s, (9 - 2 * i) * k, color);
    }
  }
}
