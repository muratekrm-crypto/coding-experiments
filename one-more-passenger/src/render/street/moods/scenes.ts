import type { Antic, MoodId } from '../../../core/index.ts';
import { approach, Spring } from '../../../engine/spring.ts';
import { INK, mix, PAPER, SUNFLOWER, TURQUOISE } from '../../palette.ts';
import { CLOTHS } from './art.ts';
import { PLAYERS } from './looks.ts';
import { Actor, figures, type Body, type Brushes, type MoodFrame, type Point, type Scene } from './view.ts';

// One little play for each mood. The core says what happens; in here it is only acted. Sizes are those of the screen while the camera is
// quiet, times `f.u`: a stop is as easy to read beside a long bus as beside a short one.

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const out = (t: number): number => 1 - (1 - clamp01(t)) ** 3;
const back = (t: number): number => 1 + 2.7 * (clamp01(t) - 1) ** 3 + 1.7 * (clamp01(t) - 1) ** 2;
const hash = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const RAIN = mix(PAPER, TURQUOISE, 0.3);
const WET = mix(TURQUOISE, INK, 0.45);

/** Counts up from an event. */
class Since {
  t = 9;
  start(): void {
    this.t = 0;
  }
  run(dt: number): number {
    return (this.t += dt);
  }
}

/** A knock that dies away: for things that jump when something happens to them. It swings about as far as the kick says. */
class Jolt {
  private readonly s: Spring;
  constructor(private readonly freq = 5, damping = 0.25) {
    this.s = new Spring(0, { freq, damping });
  }
  get value(): number {
    return this.s.value;
  }
  kick(k: number): void {
    this.s.kick(k * 2 * Math.PI * this.freq * 1.3);
  }
  step(dt: number): void {
    this.s.step(dt);
  }
}
const jolt = (): Jolt => new Jolt();

class Traffic implements Scene {
  readonly plane = 'back';
  private honks = 0;
  private readonly jump = [jolt(), jolt(), jolt()];
  private readonly bubble = new Since();
  private loud = 0;
  /** How far each has driven up, 0..1. */
  private readonly here = [0, 0, 0];
  private readonly drivers = [new Actor(1, PLAYERS.motorist(1), 50), new Actor(2, PLAYERS.baker(2), 54)];

  note(what: Antic, n: number): void {
    if (what !== 'honk') return;
    this.honks = n;
    this.loud = (n - 1) % Math.min(3, 1 + n);
    this.jump[this.loud]!.kick(7);
    this.bubble.start();
  }
  pot(f: MoodFrame): Point {
    return { x: f.left + 420 * f.u, y: f.ground - 470 * f.u };
  }
  draw(f: MoodFrame, b: Brushes): void {
    const { u } = f;
    if (f.stage === 'here' && this.honks === 0 && f.glance?.rest !== undefined && f.glance.rest < 0.99) this.honks = 3;
    const t = this.bubble.run(b.dt);
    // They have the road to themselves once we are gone.
    const go = f.stage === 'over' ? f.since * 1500 * u * Math.min(1, f.since * 1.6) : 0;
    const due = [f.stage !== 'comes', this.honks >= 1, this.honks >= 2];
    const nose = [250, 418, 120];
    const base = [-2, -34, -66];
    const at = [0, 1, 2].map((i) => {
      this.here[i] = Math.min(1, this.here[i]! + (due[i] ? b.dt / 0.55 : 0));
      const s = this.jump[i]!;
      s.step(b.dt);
      const idle = 1.2 * Math.sin(b.time * 27 + i);
      return { x: f.left + (nose[i]! - 700 * (1 - out(this.here[i]!))) * u + go, y: f.ground + (base[i]! + idle) * u, up: 1 + 0.035 * s.value };
    });
    const [car, van, lorry] = at as [(typeof at)[0], (typeof at)[0], (typeof at)[0]];
    const mad = (i: number): boolean => this.loud === i && t < 0.8;
    b.under.pic(b.pic['lorry']!, { x: lorry.x, y: lorry.y, sx: u, sy: u * lorry.up });
    b.first.push(this.drivers[1]!.at(van.x - 112 * u, van.y - 172 * u * van.up, { legs: 0, mood: mad(1) ? 'annoyed' : 'waiting', arms: 'none', lookAt: f.door, tilt: mad(1) ? 0.12 * Math.sin(b.time * 30) : 0 }));
    b.mid.pic(b.pic['van']!, { x: van.x, y: van.y, sx: u, sy: u * van.up });
    b.second.push(this.drivers[0]!.at(car.x - 178 * u, car.y - 98 * u * car.up, { legs: 0, mood: mad(0) ? 'annoyed' : 'waiting', arms: 'none', lookAt: f.door, tilt: mad(0) ? 0.12 * Math.sin(b.time * 30) : 0 }));
    b.top.pic(b.pic['car']!, { x: car.x, y: car.y, sx: u, sy: u * car.up });
    if (t < 0.85 && f.stage === 'here') {
      const from = [car, van, lorry][this.loud]!;
      const k = back(t / 0.16) * (t > 0.65 ? 1 - clamp01((t - 0.65) / 0.2) : 1) * (0.8 + 0.05 * Math.min(8, this.honks));
      const high = [235, 330, 400][this.loud]!;
      b.front.pic(b.pic[['dut', 'daat', 'bip'][this.honks % 3]!]!, { x: Math.max(f.left + 150 * u, from.x - 120 * u) + 5 * u * Math.sin(b.time * 60), y: from.y - high * u, rot: -0.08 + 0.05 * Math.sin(b.time * 47), sx: k * u });
    }
  }
}

interface Flyer extends Point {
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  pic: string;
  t: number;
  s: number;
}

class Rain implements Scene {
  readonly plane = 'fore';
  get gloom(): number {
    return this.wet;
  }
  private open: { id: number; t: number } | null = null;
  private readonly flyers: Flyer[] = [];
  private wet = 0;

  note(what: Antic, _n: number, who: number | undefined, f: MoodFrame): void {
    if (who === undefined) return;
    if (what === 'umbrella') this.open = { id: who, t: 0 };
    if (what === 'dry') this.fly(`furled${who % 3}`, f, 0.7);
  }
  private fly(pic: string, f: MoodFrame, s: number): void {
    const own = hash(this.flyers.length + f.since);
    this.flyers.push({ x: f.door.x - 40 * f.u, y: f.door.y - 60 * f.u, vx: (-300 - 260 * own) * f.u, vy: (-900 - 200 * own) * f.u, rot: 0, spin: -7 - 5 * own, pic, t: 0, s });
  }
  pot(f: MoodFrame): Point {
    return { x: f.left + 170 * f.u, y: f.ground - 470 * f.u };
  }
  draw(f: MoodFrame, b: Brushes): void {
    const { u } = f;
    const wide = f.right - f.left;
    const high = f.bottom - f.top;
    // It is over as soon as we have left it behind.
    this.wet = approach(this.wet, f.stage === 'over' || f.slide > 900 ? 0 : 1, 0.16, b.dt);
    for (let i = 0; i < 6; i++) {
      const x = f.left + ((((i * 0.19 + b.time * 0.006) % 1.14) + 1.14) % 1.14) * wide - 0.06 * wide;
      b.top.pic(b.pic['cloud']!, { x, y: f.top + (30 + 34 * hash(i + 3) - 170 * (1 - this.wet) + 5 * Math.sin(b.time + i)) * u, sx: (1 + 0.3 * hash(i)) * u, sy: u });
    }
    const n = Math.round(110 * this.wet);
    for (let i = 0; i < n; i++) {
      const fast = 1500 + 600 * hash(i);
      const p = (hash(i + 40) + (b.time * fast) / (high + 200)) % 1;
      const x = f.left + hash(i * 1.7 + Math.floor(hash(i + 40) + (b.time * fast) / (high + 200))) * (wide + 200) - 160 * p;
      const y = f.top + p * high;
      const long = (46 + 44 * hash(i + 9)) * u;
      const drop = [x, y, x - long * 0.2, y + long];
      b.under.ribbon(drop, [1.4 * u, 4.2 * u], WET);
      b.under.ribbon(drop, [0.6 * u, 2.6 * u], RAIN);
    }
    // Drops that land.
    for (let i = 0; i < 22 * this.wet; i++) {
      const p = (b.time * (1.7 + hash(i)) + hash(i + 5)) % 1;
      const k = Math.floor(b.time * (1.7 + hash(i)) + hash(i + 5));
      const x = f.left + hash(i * 3.1 + k) * wide;
      const y = f.ground + (12 + 90 * hash(i * 7 + k)) * u;
      const r = (4 + 16 * p) * u;
      for (const s of [-1, 1]) b.under.ribbon([x + s * r * 0.5, y - 2 * u, x + s * r, y - (12 * Math.sin(p * Math.PI) + 3) * u], 3 * u * (1 - p), WET);
    }
    // Whoever waits stands under one; whoever hangs at the door has folded it.
    for (const p of f.line) {
      if (Math.hypot(p.x - f.door.x, p.y - f.door.y) < p.a * 2.2) continue;
      const sway = 0.07 * Math.sin(b.time * 2 + p.id);
      const k = (p.a / 62) * (0.86 + 0.04 * Math.sin(b.time * 3 + p.id * 2));
      b.mid.pic(b.pic[`brolly${p.id % CLOTHS.length}`]!, { x: p.x + 0.3 * p.a, y: p.y - 0.42 * p.a, rot: sway, sx: k });
    }
    const { hand } = f;
    if (hand && f.stage === 'here') {
      const tap = f.glance?.tap ?? 1;
      const [px, py] = [hand.x - 0.75 * hand.a, hand.y - 0.2 * hand.a];
      if (this.open?.id === hand.id) {
        // Over the hand, over everything: there it is, and it does not fit through any door.
        const k = back((this.open.t += b.dt) / 0.14) * (1.62 + 0.04 * Math.sin(b.time * 12));
        const s = f.see(hand.x - 0.2 * hand.a, hand.y - 0.1 * hand.a);
        b.over.pic(b.pic[`brolly${hand.id % CLOTHS.length}`]!, { x: s.x, y: s.y, rot: -0.5 + 0.04 * Math.sin(b.time * 9), sx: k * u * f.zoom });
      } else {
        // It cannot hold itself any longer.
        const near = clamp01(hand.held / tap);
        const s = 1 + 0.7 * near * near;
        const q = f.see(px, py + 24 * u);
        b.over.pic(b.pic[`furled${hand.id % CLOTHS.length}`]!, { x: q.x, y: q.y, rot: -0.35 + 0.2 * near * near * Math.sin(b.time * 52), sx: 1.05 * s * u * f.zoom, sy: 1.05 * u * f.zoom });
      }
    } else if (this.open) {
      this.fly(`brolly${this.open.id % CLOTHS.length}`, f, 1);
      this.open = null;
    }
    for (let i = this.flyers.length - 1; i >= 0; i--) {
      const o = this.flyers[i]!;
      o.t += b.dt;
      // An open one sails, a furled one drops like a stick.
      const sail = o.pic.startsWith('brolly');
      o.vy += (sail ? 700 : 2600) * u * b.dt;
      if (sail) o.vx -= 500 * u * b.dt;
      o.x += o.vx * b.dt;
      o.y += o.vy * b.dt;
      o.rot += (sail ? 0.35 : 1) * o.spin * b.dt;
      if (o.t > 2.4 || o.y > f.bottom + 200) this.flyers.splice(i, 1);
      else b.top.pic(b.pic[o.pic]!, { x: o.x, y: o.y, rot: o.rot, sx: o.s * u });
    }
  }
}

class Photo implements Scene {
  readonly plane = 'back';
  private readonly man = new Actor(3, PLAYERS.photographer(4), 58);
  private readonly slate = jolt();
  private lit = false;
  private readonly flash = new Since();
  private n = 0;

  pot(f: MoodFrame): Point {
    // Beside the number, on the side where there is room.
    const { x } = this.board(f);
    return { x: x + (x + 270 * f.u < f.door.x + f.slide ? 198 : -190) * f.u, y: f.ground - 600 * f.u };
  }
  /** Above the words of praise at the door, and beside the bus however long it is. */
  board(f: MoodFrame): Point {
    return { x: Math.min(f.left + 412 * f.u, f.door.x - 140 * f.u) + f.slide, y: f.ground - 640 * f.u };
  }
  draw(f: MoodFrame, b: Brushes): void {
    const { u } = f;
    const { glance: g } = f;
    this.slate.step(b.dt);
    if (g?.exactly) this.n = g.exactly;
    const missing = this.n - f.people;
    const lit = g !== null && f.stage === 'here' && Math.abs(missing) <= (g.slack ?? 0);
    if (lit && !this.lit) this.slate.kick(9);
    if (f.stage !== 'over') this.lit = lit;
    else if (f.since === 0 || (f.won > 0 && this.flash.t > 8)) this.flash.start();
    const x = f.left + 150 * u + f.slide;
    const y = f.ground - 10 * u;
    const near = f.stage === 'here' && missing > 0 && missing < 4;
    const lean = near ? 0.06 : 0;
    const wobble = 0.012 * Math.sin(b.time * 1.7) + (near ? 0.012 * Math.sin(b.time * 9) : 0);
    b.under.pic(b.pic['ladder']!, { x, y, rot: wobble, sx: u });
    // The number hangs from a stick that is tied to the ladder.
    const { x: sx, y: sy } = this.board(f);
    b.under.ribbon([x - 18 * u, y - 250 * u, x + 90 * u, y - 590 * u, sx + 6 * u, sy - 30 * u], 5.5 * u, 0x2b1638);
    b.under.ribbon([x - 18 * u, y - 250 * u, x + 90 * u, y - 590 * u, sx + 6 * u, sy - 30 * u], 2.4 * u, mix(SUNFLOWER, PAPER, 0.3));
    const missed = f.stage === 'here' && missing < -(g?.slack ?? 0);
    b.first.push(this.man.at(x + wobble * 260 * u, y - 236 * u, { mood: missed ? 'annoyed' : near || lit ? 'shocked' : 'calm', arms: 'reach', lookAt: f.door, tilt: lean + wobble }));
    const head = this.man;
    b.top.pic(b.pic['camera']!, { x: head.x + 52 * u, y: head.y - (missed ? -30 : 14) * u, rot: missed ? 0.5 : 0.1 * Math.sin(b.time * 2.3) + (near ? 0.05 * Math.sin(b.time * 13) : 0), sx: 0.92 * u });
    const swing = 0.05 * Math.sin(b.time * 2.1) + 0.02 * this.slate.value + (missed ? 0.32 : 0);
    const k = (1 + 0.05 * this.slate.value + (lit ? 0.06 * Math.sin(b.time * 11) : 0)) * 1.12;
    b.top.pic(b.pic[lit ? 'slate_on' : 'slate']!, { x: sx, y: sy, rot: swing, sx: k * u });
    if (f.stage !== 'comes') figures(b.top, b.pic, String(this.n), sx - 92 * swing * u, sy + 98 * k * u, 84 * k * u, swing);
    const t = this.flash.run(b.dt);
    if (t < 0.4) {
      const s = 9 * out(t / 0.09) * (1 - clamp01((t - 0.12) / 0.28));
      b.top.pic(b.pic['glint']!, { x: head.x + 70 * u, y: head.y - 60 * u, rot: 0.3, sx: s * u });
      b.top.pic(b.pic['glint']!, { x: head.x + 70 * u, y: head.y - 60 * u, rot: 0.3 + Math.PI / 4, sx: s * 0.7 * u });
    }
  }
}

/** One of the gang: at the heap, in the air with or without a coin, away, or on the way back. */
interface Thief {
  x: number;
  y: number;
  mode: 'here' | 'off' | 'away' | 'back';
  t: number;
  /** Seconds before it goes on. */
  wait: number;
  coin: boolean;
}
const FLIGHT = 0.75;

class Thieves implements Scene {
  readonly plane = 'fore';
  private readonly heap = jolt();
  private rest = 1;
  private last = 0;
  private readonly gang: Thief[] = [[-168, 4], [-92, 34], [18, 44], [118, 26], [186, -6]].map(([x, y], i) => ({ x: x!, y: y!, mode: 'away', t: 0, wait: 0.15 + 0.13 * ((i * 3) % 5), coin: false }));

  note(what: Antic): void {
    const go = (b: Thief, wait: number, coin: boolean): void => void Object.assign(b, { mode: 'off', t: -wait, coin, wait: 1.1 });
    if (what === 'steal') {
      this.heap.kick(-4);
      const own = this.gang.filter((b) => b.mode === 'here');
      const b = own[this.last++ % Math.max(1, own.length)];
      if (b) go(b, 0, true);
    } else if (what === 'shoo') {
      this.heap.kick(6);
      this.gang.forEach((b, i) => {
        if (b.mode !== 'off') go(b, 0.03 * i, false);
        b.wait = 99;
      });
    } else if (what === 'land') this.gang.forEach((b, i) => (b.wait = 0.12 * i));
  }
  pot(f: MoodFrame): Point {
    const c = coins(f);
    return { x: c.x - 268 * f.u, y: c.y - 60 * f.u };
  }
  draw(f: MoodFrame, b: Brushes): void {
    const { u } = f;
    this.heap.step(b.dt);
    const c = coins(f);
    if (f.glance?.rest !== undefined) this.rest = f.glance.rest;
    b.under.pic(b.pic['sack']!, { x: c.x + 78 * u, y: c.y - 22 * u, rot: 0.1, sx: 1.5 * u });
    const n = Math.ceil(this.rest * 5 - 0.01);
    if (n > 0 && f.stage !== 'over') b.under.pic(b.pic[`heap${Math.min(5, n)}`]!, { x: c.x, y: c.y + 6 * u, sx: 1.6 * u, sy: (1.6 + 0.05 * this.heap.value) * u });
    for (const [i, t] of this.gang.entries()) this.one(t, i, c, f, b);
  }
  private one(t: Thief, i: number, c: Point, f: MoodFrame, b: Brushes): void {
    const { u } = f;
    t.t += b.dt;
    if (t.mode === 'off' && t.t > FLIGHT) Object.assign(t, { mode: 'away', t: 0, coin: false });
    else if (t.mode === 'away' && t.t > t.wait && f.stage === 'here' && this.rest > 0) Object.assign(t, { mode: 'back', t: 0 });
    else if (t.mode === 'back' && t.t > FLIGHT) Object.assign(t, { mode: 'here', t: 0 });
    if (t.mode === 'away') return;
    const x = c.x + t.x * u;
    const y = c.y + t.y * u;
    const k = (0.94 + 0.12 * hash(i)) * u;
    // They face the heap.
    const face = t.x > 0 ? -1 : 1;
    if (t.mode === 'here' || t.t < 0) {
      const beat = Math.floor(b.time * 2.6 + i * 0.7);
      const peck = hash(beat * 3 + i) < 0.42 && (b.time * 2.6 + i * 0.7) % 1 < 0.55;
      const hop = hash(beat * 7 + i * 5) > 0.8 ? 12 * Math.sin(((b.time * 2.6 + i * 0.7) % 1) * Math.PI) : 0;
      const wary = Math.hypot(f.eye.x - x, f.eye.y - y) < 420 * u;
      b.mid.pic(b.pic[peck && !wary ? 'thief_peck' : 'thief']!, { x, y: y - hop * u, rot: wary ? 0.05 * Math.sin(b.time * 30 + i) : 0, sx: (wary && f.eye.x < x ? -1 : face) * k, sy: k });
      return;
    }
    // Up and out to the left, one of them the other way; and down again on the same way.
    const p = t.mode === 'off' ? t.t / FLIGHT : 1 - out(t.t / FLIGHT);
    const dir = i === 4 ? 1 : -1;
    const way = t.mode === 'off' ? dir : -dir;
    const [fx, fy] = [x + dir * (80 * p + (320 + 50 * i) * p * p) * u, y - (70 + 260 * p + (560 + 60 * i) * p * p) * u];
    const flap = Math.sin(b.time * 38 + i * 2);
    const rot = -0.35 * way * (t.mode === 'off' ? 1 : 0.4);
    b.top.pic(b.pic['thief_wing']!, { x: fx - 12 * way * k, y: fy - 14 * k, rot: rot - 0.2 * way, sx: way * k, sy: flap * 0.95 * k });
    b.top.pic(b.pic['thief_fly']!, { x: fx, y: fy, rot, sx: way * k, sy: k });
    b.top.pic(b.pic['thief_wing']!, { x: fx + 6 * way * k, y: fy - 10 * k, rot, sx: way * k, sy: flap * k });
    if (t.coin) b.top.pic(b.pic['coin']!, { x: fx + 104 * way * k, y: fy - (12 - 30 * -rot * way) * k, rot: 0.3 * flap, sx: 1.7 * k });
  }
}
/** Where the sack has split: on our side of the queue, in the road. */
export const coins = (f: Pick<MoodFrame, 'u' | 'left' | 'ground' | 'slide'>): Point => ({ x: f.left + 352 * f.u + f.slide, y: f.ground + 58 * f.u });

class Rival implements Scene {
  readonly plane = 'fore';
  private readonly faces = Array.from({ length: 8 }, (_, i) => new Actor(10 + i, PLAYERS[(['motorist', 'baker', 'drummer', 'photographer', 'trucker', 'piper'] as const)[i % 6]!](20 + i), 40));
  private readonly boss = new Actor(9, PLAYERS.rival(3), 46);
  private readonly hop = jolt();
  private here = 0;
  private away = 0;
  private n = 0;

  note(what: Antic, n: number): void {
    this.n = n;
    if (what === 'boards') this.hop.kick(3.4);
    if (what === 'gone') this.away = 0.001;
  }
  pot(f: MoodFrame): Point {
    return { x: this.nose(f) - 160 * f.u, y: f.bottom - 288 * f.u };
  }
  board(f: MoodFrame): Point {
    return { x: this.nose(f) - 396 * f.u, y: f.bottom - 288 * f.u };
  }
  private nose(f: MoodFrame): number {
    return f.left + (650 - 900 * (1 - out(this.here)) + 2300 * this.away * this.away) * f.u;
  }
  draw(f: MoodFrame, b: Brushes): void {
    const { u } = f;
    const g = f.glance;
    if (g?.above !== undefined) this.n = g.above;
    if (f.stage !== 'comes') this.here = Math.min(1, this.here + b.dt / 0.7);
    if (g && g.left === 0 && this.away === 0) this.away = 2;
    if (this.away > 0) this.away = Math.min(2, this.away + b.dt);
    if (this.away >= 2 || (f.stage === 'over' && f.since > 0 && f.slide < -900)) return;
    this.hop.step(b.dt);
    const beaten = f.stage === 'over' && f.won > 0;
    const ahead = f.people > this.n;
    const left = g?.left ?? 0;
    const full = clamp01(this.n / Math.max(1, f.people / Math.max(0.2, f.fill)));
    const roll = left < 1.6 && !beaten ? 1.6 * Math.sin(b.time * 60) : 0.5 * Math.sin(b.time * 23);
    const x = this.nose(f) + (f.stage === 'over' ? f.slide : 0);
    const y = f.bottom + (-6 + roll - 1.2 * this.hop.value) * u;
    const seen = Math.round(1 + full * 7);
    for (let i = 0; i < Math.min(seen, this.faces.length); i++) {
      const wave = 3 * Math.sin(b.time * 2 + i * 1.7);
      b.first.push(this.faces[i]!.at(x + (-566 + i * 48) * u, y + (-34 + (i % 2) * 7 + wave) * u, { legs: 0, arms: 'none', mood: beaten ? 'shocked' : seen > 6 ? 'squeezed' : 'waiting', lookAt: f.door, tilt: 0.08 * Math.sin(b.time * 1.4 + i) }));
    }
    b.first.push(this.boss.at(x - 128 * u, y - 36 * u, { legs: 0, arms: 'none', mood: beaten || ahead ? 'annoyed' : 'paying', lookAt: { x: f.door.x, y: f.door.y }, tilt: beaten ? 0.1 * Math.sin(b.time * 28) : 0.05 * Math.sin(b.time * 3) }));
    const fat = 1 + 0.03 * full + 0.006 * this.hop.value;
    b.mid.pic(b.pic['dolmus']!, { x, y, sx: u, sy: fat * u });
    b.mid.pic(b.pic['roof_sign']!, { x: x - 396 * u, y: y - 192 * fat * u, rot: beaten ? 0.3 : 0.012 * this.hop.value, sx: 1.05 * u });
    figures(b.mid, b.pic, String(this.n), x - 396 * u, y - (226 * fat + 1) * u, (62 + 2 * this.hop.value) * u, beaten ? 0.3 : 0);
  }
}

class School implements Scene {
  readonly plane = 'back';
  private readonly ring = new Jolt(2.2, 0.05);
  private rang = false;
  private links = 0;
  private readonly pop = jolt();
  note(what: Antic, n: number): void {
    if (what === 'chain') {
      this.links = n;
      this.pop.kick(6);
    }
  }
  pot(f: MoodFrame): Point {
    return { x: f.left + 400 * f.u + f.slide, y: f.ground - 470 * f.u };
  }
  draw(f: MoodFrame, b: Brushes): void {
    const { u } = f;
    this.ring.step(b.dt);
    this.pop.step(b.dt);
    if (f.stage === 'here' && !this.rang) {
      this.rang = true;
      if (f.since < 1) this.ring.kick(1.7);
    }
    const x = f.left + 165 * u + f.slide;
    const y = f.ground - 6 * u;
    b.under.pic(b.pic['school']!, { x, y, sx: 1.05 * u });
    b.under.pic(b.pic['bell']!, { x: x + 65 * u, y: y - 470 * u, rot: 0.5 * this.ring.value, sx: 1.05 * u });
    // How many hang on by now.
    if (!f.hand) this.links = 0;
    if (this.links > 0 && f.hand) {
      const k = (80 + 12 * this.links) * (1 + 0.05 * this.pop.value) * u;
      const s = f.see(f.hand.x - 40 * u, f.hand.y - f.hand.a - 190 * u);
      figures(b.over, b.pic, `+${this.links}`, s.x, s.y, k * f.zoom, -0.08 + 0.02 * this.pop.value);
    }
  }
}

class Uncle implements Scene {
  readonly plane = 'back';
  private readonly man = new Actor(4, PLAYERS.gambler(6), 66);
  private readonly pile = jolt();
  private readonly shine = new Since();
  private laugh = 0;
  note(what: Antic): void {
    if (what === 'double') {
      this.pile.kick(8);
      this.shine.start();
    }
    if (what === 'lost') this.laugh = 2.5;
  }
  pot(f: MoodFrame): Point {
    return { x: f.left + 318 * f.u + f.slide, y: f.ground - (250 + 14 * (f.glance?.done ?? 0)) * f.u };
  }
  board(f: MoodFrame): Point {
    return { x: f.left + 232 * f.u + f.slide, y: f.ground - 400 * f.u };
  }
  draw(f: MoodFrame, b: Brushes): void {
    const { u } = f;
    const { glance: g } = f;
    this.pile.step(b.dt);
    this.laugh = Math.max(0, this.laugh - b.dt);
    const x = f.left + 128 * u + f.slide;
    const y = f.ground - 8 * u;
    const more = g?.lost ? undefined : g?.more;
    const near = f.stage === 'here' && more !== undefined && more <= 2 ? 1 - 0.4 * Math.max(0, more - 1) : 0;
    b.under.pic(b.pic['barrel']!, { x, y, sx: 1.02 * u });
    b.under.pic(b.pic['barrel']!, { x: x + 190 * u, y: y + 60 * u, sx: 1.02 * u });
    const gone = f.won > 0 && f.stage === 'over';
    const mood: Mood = this.laugh > 0 || g?.lost ? 'paying' : gone ? 'shocked' : near > 0.5 ? 'hold' : 'calm';
    const shake = this.laugh > 0 ? 6 * Math.abs(Math.sin(b.time * 14)) : 0;
    b.first.push(this.man.at(x + 26 * near * u, y - (244 + shake) * u, { mood, arms: this.laugh > 0 ? 'hips' : 'reach', lookAt: this.laugh > 0 ? null : f.door, tilt: 0.16 * near + 0.03 * Math.sin(b.time * 1.6) }));
    // The offer: so many more, and it doubles.
    if (more !== undefined && f.stage === 'here' && f.since > 1.15) {
      const swing = 0.04 * Math.sin(b.time * 2.1) + (near > 0.9 ? 0.05 * Math.sin(b.time * 15) : 0);
      const [bx, by] = [this.man.x + 104 * u, this.man.y - 6 * u];
      const k = (1.08 + 0.05 * this.pile.value) * u;
      b.top.pic(b.pic[g?.done ? 'bet_twice' : 'bet']!, { x: bx, y: by, rot: swing, sx: k });
      figures(b.top, b.pic, `+${more}`, bx + 160 * swing * k, by - 134 * k, 60 * k, swing);
    }
    const n = g?.lost ? 0 : (g?.done ?? 0);
    if (n > 0 && !gone) {
      const k = 1 + 0.05 * this.pile.value;
      b.under.pic(b.pic[`heap${Math.min(5, n)}`]!, { x: x + 190 * u, y: y - 178 * u, sx: 1.12 * u, sy: 1.12 * k * u });
    }
    const t = this.shine.run(b.dt);
    if (t < 0.5 || (b.time % 3.1) < 0.4) {
      const p = t < 0.5 ? t / 0.5 : (b.time % 3.1) / 0.4;
      b.top.pic(b.pic['glint']!, { x: this.man.x + 15 * u, y: this.man.y + 6 * u, rot: p * 1.2, sx: 0.8 * Math.sin(p * Math.PI) * u });
    }
  }
}
type Mood = NonNullable<Parameters<Actor['at']>[2]>['mood'];

class Officer implements Scene {
  readonly plane = 'back';
  private readonly man = new Actor(5, PLAYERS.officer(8), 62);
  private turn = 0;
  private readonly fine = new Since();
  private looks = false;
  note(what: Antic): void {
    if (what === 'seen') this.fine.start();
  }
  pot(f: MoodFrame): Point {
    return { x: f.left + 330 * f.u + f.slide, y: f.ground - 520 * f.u };
  }
  draw(f: MoodFrame, b: Brushes): void {
    const { u } = f;
    this.looks = f.stage === 'here' && !!f.glance?.watched;
    this.turn = approach(this.turn, this.looks ? 1 : 0, 0.035, b.dt);
    const t = this.fine.run(b.dt);
    const x = f.left + 140 * u + f.slide;
    const y = f.ground - 8 * u;
    b.under.pic(b.pic['pedestal']!, { x, y, sx: 1.04 * u });
    const stern = t < 0.9;
    const bob = this.looks ? 0 : 3 * Math.sin(b.time * 4.8);
    const away = { x: x - 900 * u, y: y - 760 * u };
    b.first.push(this.man.at(x, y - (244 + bob) * u, { mood: stern ? 'annoyed' : this.looks ? 'shocked' : 'exhale', arms: 'hips', lookAt: this.looks ? f.door : away, tilt: 0.14 * this.turn - 0.1 * (1 - this.turn) }));
    const head = { x: this.man.x + (12 * this.turn - 12 * (1 - this.turn)) * u, y: this.man.y - 62 * u };
    b.top.pic(b.pic['cap_white']!, { x: head.x, y: head.y, rot: 0.14 * this.turn - 0.16 * (1 - this.turn), sx: (this.turn > 0.5 ? 1 : -1) * 1.06 * u, sy: 1.06 * u });
    // The gaze, for everybody to see.
    if (this.turn > 0.03) {
      const from = { x: this.man.x + 26 * u, y: this.man.y - 26 * u };
      const [dx, dy] = [f.door.x - from.x, f.door.y - from.y];
      const long = (Math.hypot(dx, dy) + 60 * u) * this.turn;
      const a = Math.atan2(dy, dx);
      const half = 0.26;
      const far = (s: number): [number, number] => [from.x + Math.cos(a + s) * long, from.y + Math.sin(a + s) * long];
      b.front.area([from.x, from.y, ...far(-half), ...far(-half / 2), ...far(0), ...far(half / 2), ...far(half)], SUNFLOWER, undefined, 0.42 * this.turn);
      for (const s of [-half, half]) b.front.ribbon([from.x, from.y, ...far(s)], [1 * u, 2.4 * u], SUNFLOWER);
    }
    // The paddle: red side to the bus while they look.
    const flip = Math.cos(Math.PI * (1 - this.turn));
    b.top.pic(b.pic[flip > 0 ? 'paddle_stop' : 'paddle_back']!, { x: this.man.x + 74 * u, y: this.man.y + (24 - 34 * this.turn) * u, rot: 0.1 + 0.5 * (1 - this.turn), sx: Math.max(0.12, Math.abs(flip)) * 1.1 * u, sy: 1.1 * u });
    if (t < 1.1) {
      const p = t / 1.1;
      b.front.pic(b.pic['fine']!, { x: this.man.x + (70 + 60 * p) * u, y: this.man.y - (120 + 90 * out(p)) * u, rot: 0.1 * Math.sin(t * 13), sx: back(t / 0.15) * (p > 0.8 ? (1 - p) / 0.2 : 1) * u });
    }
  }
}

class Wedding implements Scene {
  readonly plane = 'back';
  private readonly drum = new Actor(6, PLAYERS.drummer(3), 58);
  private readonly pipe = new Actor(7, PLAYERS.piper(5), 56);
  private readonly hit = jolt();
  private beat = -1;
  private gold = 0;
  private readonly pin = jolt();
  private aboard = false;
  note(what: Antic, n: number): void {
    if (what === 'gold') {
      this.gold = n;
      this.pin.kick(6);
    }
    if (what === 'bride') this.aboard = true;
  }
  pot(f: MoodFrame): Point {
    const her = f.line.find((p) => p.kind === 'bride');
    return her && !this.aboard ? { x: her.x, y: her.y - her.a * 1.6 - 105 * f.u } : { x: f.left + 420 * f.u + f.slide, y: f.ground - 520 * f.u };
  }
  draw(f: MoodFrame, b: Brushes): void {
    const { u } = f;
    this.hit.step(b.dt);
    this.pin.step(b.dt);
    if (f.glance?.rest !== undefined) this.gold = f.glance.rest;
    // The drum has the long beats: 2 + 2 + 2 + 3.
    const beat = Math.floor(f.phase * 9);
    if (beat !== this.beat && (beat === 0 || beat === 2 || beat === 4 || beat === 6)) this.hit.kick(beat === 6 ? 9 : 5);
    this.beat = beat;
    const y = f.ground - 8 * u;
    const x1 = f.left + 104 * u + f.slide;
    const x2 = f.left + 264 * u + f.slide;
    b.under.pic(b.pic['bunting']!, { x: f.left + 250 * u + f.slide, y: y - 560 * u, rot: 0.02 * Math.sin(b.time * 1.3), sx: 1.05 * u });
    for (const x of [x1, x2]) b.under.pic(b.pic['barrel']!, { x, y: y + (x === x2 ? 20 : 0) * u, sx: 0.98 * u });
    const hop = 7 * Math.abs(Math.sin(f.phase * 9 * Math.PI * 0.5));
    b.first.push(
      this.drum.at(x1, y - (236 + hop) * u, { mood: 'paying', arms: 'reach', lookAt: f.door, tilt: 0.07 * Math.sin(f.phase * Math.PI * 9) }),
      this.pipe.at(x2, y - (216 + 6 - hop * 0.6) * u, { mood: 'hold', arms: 'reach', lookAt: f.door, tilt: -0.07 * Math.sin(f.phase * Math.PI * 9) }),
    );
    b.top.pic(b.pic['drum']!, { x: this.drum.x + 34 * u, y: this.drum.y + 34 * u, rot: 0.2, sx: (1 + 0.02 * this.hit.value) * 0.98 * u });
    b.top.pic(b.pic['stick']!, { x: this.drum.x + 74 * u, y: this.drum.y + 40 * u, rot: 0.9 - 0.13 * this.hit.value, sx: 1.1 * u });
    b.top.pic(b.pic['zurna']!, { x: this.pipe.x + 8 * u, y: this.pipe.y + 8 * u, rot: 0.1 - 0.35 * Math.abs(Math.sin(f.phase * Math.PI * 2)), sx: 0.95 * u });
    const her = f.hand?.kind === 'bride' ? f.hand : f.line.find((p) => p.kind === 'bride');
    if (her) this.dress(her, f, b);
  }
  /** Flowers in her hand, and the gold in two chains over the dress. */
  private dress(p: Body, f: MoodFrame, b: Brushes): void {
    const n = Math.round(this.gold * 12);
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / 6);
      const t = ((i % 6) + 0.5) / 6;
      const x = p.x + (t - 0.5) * p.a * (1.5 + 0.25 * row);
      const y = p.y + p.a * (0.5 + 0.34 * row + 0.34 * Math.sin(t * Math.PI));
      b.front.pic(b.pic['coin']!, { x, y, rot: 0.15 * Math.sin(b.time * 6 + i), sx: 0.82 * (i === n - 1 ? 1 + 0.08 * this.pin.value : 1) * f.u });
    }
    b.front.pic(b.pic['bouquet']!, { x: p.x - p.a * 0.98, y: p.y + p.a * 0.35, rot: -0.25 + 0.1 * Math.sin(b.time * 3), sx: 1.05 * f.u });
  }
}

class WrongBus implements Scene {
  readonly plane = 'fore';
  private t = 0;
  pot(f: MoodFrame): Point {
    return { x: f.door.x - 120 * f.u, y: f.door.y - 260 * f.u };
  }
  draw(f: MoodFrame, b: Brushes): void {
    const { asks, u } = f;
    this.t = asks ? this.t + b.dt : 0;
    if (!asks) return;
    // Small. Nobody has to hear it.
    const k = 0.92 * back(this.t / 0.2);
    b.front.pic(b.pic['my_stop']!, { x: asks.x + 66 * u, y: asks.y - asks.a - 40 * u, rot: 0.02 * Math.sin(b.time * 2), sx: k * u });
  }
}

export const scenes: Readonly<Record<MoodId, () => Scene>> = {
  traffic: () => new Traffic(), rain: () => new Rain(), photo: () => new Photo(), pigeons: () => new Thieves(), rival: () => new Rival(), school: () => new School(),
  uncle: () => new Uncle(), officer: () => new Officer(), wedding: () => new Wedding(), 'wrong-bus': () => new WrongBus(),
};

