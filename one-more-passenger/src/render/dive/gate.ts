import { Container, Graphics, type Texture } from 'pixi.js';
import { approach, Spring } from '../../engine/spring.ts';
import { InkBatch, type Pic } from '../ink.ts';
import { HOLE, type DiveWindow } from '../interior/window.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TURQUOISE } from '../palette.ts';
import { CAST, PeopleView, restRing, type Look, type Mood, type PersonDraw } from '../people.ts';
import type { Rect } from '../street/types.ts';
import { rim, RIM, type Sight } from './lens.ts';

/** What the window is told in every frame. */
export interface GateState {
  sight: Sight;
  /** As in `Gate`: 0 = in the skin of its bus, 1 = round our neck. */
  at: number;
  speed: number;
  /** How hard the rubber holds on. */
  grip: number;
  /** The picture. */
  box: Rect;
  /** How many units of the screen one of ours is: this window may itself be behind another. */
  onScreen: number;
  /** 0..1: how far one may look in from afar. 0 = there is nothing to see yet. */
  open: number;
  /** The bus with this window in it: how it is. `lungs` 0..1. */
  press: number;
  lungs: number;
  scream: boolean;
  /** The small bus behind it. */
  inner: number;
  /** The pointer is on it. */
  hover: boolean;
  /** What has to stay readable, on the screen: nobody sticks their face in there. And from the units of this window to those of the screen. */
  keep: readonly Rect[];
  place: { k: number; x: number; y: number };
}

/** Those who sit behind the window and have to make room: name, place beside the middle, height, size. */
const SITTERS = [['auntie', -190, 60, 92], ['uncle', 196, 66, 88], ['student', -60, 128, 58], ['granny', 92, 134, 62]] as const;
/**
 * Those who stand before it, in the bus around us, and want to see, too. Where on the rim (in turns, clockwise from the right), size, the strain at
 * which they push in when one leans in the window oneself, and how far: not over the queue, nor over the face of the bus. The first ones always stand there.
 */
const ONLOOKERS = [
  ['hijab', 0.478, 58, 0.32, 0.72], ['grandpa', 0.135, 64, 0.42, 0.68], ['curls', 0.605, 58, 0.52, 1], ['worker', 0.895, 62, 0.62, 1], ['slick', 0.572, 50, 0.7, 0.9], ['bob', 0.945, 50, 0.78, 0.85], ['baker', 0.806, 58, 0.86, 0.9],
] as const;
/** They keep so far away from what has to stay readable, in parts of their size: a face, a hat and a raised hand. */
const APART = 1.12;
/** How many of them stand there when one looks from the street. */
const ALWAYS = 3;
/** How thick the rubber is, in units of the window. */
const RUBBER = 74;
const POMPOMS = [PINK, SUNFLOWER, PAPER] as const;

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const s3 = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const dice = (n: number): number => {
  const h = Math.sin(n * 12.9898) * 43758.5453;
  return h - Math.floor(h);
};

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: number;
  age: number;
}

/** The pictures of `DiveWindow`, for as many windows as one likes: they are painted once. */
export interface Prints {
  texture: Texture;
  pics: Record<string, Pic>;
}
export const printsOf = (w: DiveWindow): Prints => ({ texture: w['texture'], pics: w['pics'] });

/**
 * One window, from a spot in the belly to the rubber round one's neck: always the same things in the same batches, so that there is no
 * moment at which one picture has to take over from another. `behind` belongs in the hole, before the world inside; `before` over all of it.
 */
export class GateView {
  readonly behind = new Container({ label: 'behind the glass' });
  readonly before = new Container({ label: 'rubber' });
  /** The hole, once for what is in it and once for what is not. */
  readonly hole = new Graphics();
  readonly rest = new Graphics();
  /** The rubber: about its middle, waves of two and of four. */
  private readonly jelly = new Spring(0, { freq: 4.6, damping: 0.2 });
  private readonly swell = new Spring(0, { freq: 3.4, damping: 0.26 });
  private readonly gust = new Spring(0, { freq: 1.6, damping: 0.3 });
  private readonly shown = ONLOOKERS.map(() => new Spring(0, { freq: 2.2, damping: 0.42 }));
  private hovering = 0;
  private readonly batches: Record<'ring' | 'glass' | 'curtain' | 'seat' | 'bits', InkBatch>;
  private readonly sitters = new PeopleView({ max: SITTERS.length, boil: 0.6 });
  private readonly crowd = new PeopleView({ max: ONLOOKERS.length, boil: 0.6 });
  private readonly sat: PersonDraw[];
  private readonly standing: PersonDraw[];
  private readonly rings: Float32Array[];
  private readonly bits: Bit[] = [];
  private readonly path = { x: new Float32Array(RIM), y: new Float32Array(RIM), nx: new Float32Array(RIM), ny: new Float32Array(RIM) };
  private readonly line: number[] = new Array<number>(RIM * 2).fill(0);
  private time = 0;
  private s!: GateState;

  constructor(private readonly prints: Prints, private readonly level: number) {
    const batch = (name: string, boil = 0.5): InkBatch => {
      const b = new InkBatch(prints.texture.source, `window ${level} ${name}`);
      b.boil = boil;
      return b;
    };
    const b = (this.batches = { ring: batch('ring'), glass: batch('glass'), curtain: batch('curtain'), seat: batch('seat'), bits: batch('bits', 0) });
    this.behind.addChild(this.sitters.view, b.seat.view, b.curtain.view, b.glass.view);
    this.before.addChild(b.ring.view, this.crowd.view, b.bits.view);
    const person = (name: string, id: number, size: number, arms: PersonDraw['arms']): PersonDraw => {
      const look = { ...CAST[name], seed: dice(id) } as Look;
      return { pose: { id: 900 + level * 40 + id, x: 0, y: 0, vx: 0, vy: 0, tilt: 0, rest: size, ray: restRing(look, size), squeeze: 0, wall: 0 }, look, mood: 'calm', crowd: false, legs: 0, arms } as PersonDraw;
    };
    this.sat = SITTERS.map(([name, , , size], i) => person(name, i, size, 'hips'));
    this.standing = ONLOOKERS.map(([name, , size], i) => person(name, 10 + i, size, 'brace'));
    this.rings = this.standing.map((d) => Float32Array.from(d.pose.ray));
  }

  // ------------------------------------------------------------------------------------------------------------- what happens

  /** One is through: the rubber snaps back, and a few pompoms are the price. `k` < 0: on the way out. */
  pop(k = 1): void {
    this.jelly.kick(1.5 * k);
    this.swell.kick(2.4);
    this.gust.kick(2.2 * k);
    this.fly(7, 1);
  }
  /** Something has shaken the bus with this window in it, 0..1. */
  shock(k: number): void {
    this.jelly.kick(1.3 * k);
    this.swell.kick(-2.2 * k);
    for (const s of this.shown) s.kick(2.4 * k);
  }
  /** Something has blown up behind it: it jumps, the curtains come out, and with them whatever was loose. */
  hiccup(k: number): void {
    this.swell.kick(9 * k);
    this.jelly.kick(1.6 * k);
    this.gust.kick(-7 * k);
    this.fly(5 + Math.round(8 * k), 1.6);
  }
  private fly(n: number, power: number): void {
    const { s } = this;
    if (!s) return;
    const { sight: q } = s;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5 * dice(i + this.time)) / n) * Math.PI * 2;
      const [c, t] = [Math.cos(a), Math.sin(a)];
      const v = (3.2 + 2.6 * dice(i * 3 + this.time)) * power * q.w;
      this.bits.push({ x: q.x + c * q.w * 0.92, y: q.y + t * q.h * 0.92, vx: c * v, vy: t * v * 0.7 - 1.3 * q.w, r: (15 + 9 * dice(i * 7)) * Math.pow(q.k, 0.8), color: POMPOMS[i % 3]!, age: 0 });
    }
  }

  // ------------------------------------------------------------------------------------------------------------- the shape

  /** How far the rubber gives way outwards at a place of the rim, in units. */
  private give(x: number, y: number): number {
    const { s, time } = this;
    const { w, h } = s.sight;
    const a = Math.atan2(y / h, x / w);
    const least = Math.min(w, h);
    const four = 0.5 + 0.5 * Math.cos(4 * a);
    // It bows in where one sticks; and with many behind it, it gets lumps that breathe.
    let d = -0.2 * s.grip * four * least + 0.12 * this.jelly.value * Math.cos(2 * a) * least + 0.03 * this.jelly.value * Math.cos(5 * a + 1) * least;
    const tight = Math.max(0, s.press - 0.45) * s3(0.6, 1, s.at);
    if (tight > 0) d -= tight * least * (0.05 + 0.034 * Math.sin(a * 7 + time * 0.8) + 0.02 * Math.sin(a * 12 - time * 1.1 + 2)) * (0.8 + 0.4 * s.lungs);
    if (s.scream) d += least * 0.012 * Math.sin(time * 70 + a * 9);
    else if (s.inner > 0.8) d += least * 0.012 * (s.inner - 0.8) * 5 * Math.sin(time * 60 + a * 8);
    return d;
  }

  update(dt: number, s: GateState): void {
    this.s = s;
    this.time += dt;
    for (const x of [this.jelly, this.swell, this.gust]) x.step(dt);
    this.hovering = approach(this.hovering, s.hover ? 1 : 0, 0.05, dt);
    // Shrinks and grows as a whole, but only while it is a thing in the picture and not its frame.
    const loose = 1 - s3(0.35, 0.9, s.at);
    const own = 1 + loose * (0.13 * this.swell.value + 0.07 * this.hovering);
    if (own !== 1) Object.assign(s.sight, { w: s.sight.w * own, h: s.sight.h * own, r: s.sight.r * own });
    this.draw(dt, own);
    rim(s.sight.w, s.sight.h, s.sight.r, this.path);
    this.least = 0;
    for (let i = 0; i < RIM; i++) this.least = Math.min(this.least, this.give(this.path.x[i]!, this.path.y[i]!));
  }

  /** The rubber is so thick; and where it is pressed in most, it stands so far inwards (< 0) of its place. */
  get thick(): number {
    const { k, thin } = this.s.sight;
    return RUBBER * k * thin;
  }

  least = 0;

  /** Cut the hole into a mask. */
  cut(g: Graphics): void {
    const { path, line } = this;
    const { x, y, w, h, r, turn, k, thin } = this.s.sight;
    const [c, n] = [Math.cos(turn), Math.sin(turn)];
    rim(w, h, r, path);
    const under = 14 * k * thin;
    for (let i = 0; i < RIM; i++) {
      const d = this.give(path.x[i]!, path.y[i]!) + under;
      const [px, py] = [path.x[i]! + path.nx[i]! * d, path.y[i]! + path.ny[i]! * d];
      line[i * 2] = x + px * c - py * n;
      line[i * 2 + 1] = y + px * n + py * c;
    }
    g.clear().poly(line, true).fill(0xffffff);
  }

  private draw(dt: number, own: number): void {
    const { s, time, batches: b, prints: { pics } } = this;
    const q = s.sight;
    const { w, h, r, k, thin } = q;
    const [c, n] = [Math.cos(q.turn), Math.sin(q.turn)];

    // -- the rubber: the painted frame, stretched over a hole of another shape. Straight parts grow longer, corners rounder, and all of it thinner.
    const [a0, b0] = [HOLE.w - HOLE.r, HOLE.h - HOLE.r];
    const [a1, b1] = [w - r, h - r];
    const round = r / HOLE.r;
    const out = (u: number): number => (u <= HOLE.r ? u * round : r + (u - HOLE.r) * k * thin);
    // What is painted in the middle of a side, a sign or a screw, keeps its shape as well as it can; the plain rubber beside it is what stretches.
    const calm = k * (0.35 + 0.65 * thin);
    const along = (u: number, quiet: number, from: number, to: number): number => {
      const middle = Math.min(calm, (0.94 * to) / quiet) * quiet;
      return u <= quiet ? (u / quiet) * middle : middle + ((u - quiet) / (from - quiet)) * (to - middle);
    };
    b.ring.begin(q.x, q.y);
    if (s.at < 0.97 && s.speed !== 0) this.streaks(b.ring);
    b.ring.bent(pics.frame!, 28, 22, (px, py, o) => {
      const [ax, ay] = [Math.abs(px), Math.abs(py)];
      const [sx, sy] = [Math.sign(px), Math.sign(py)];
      let [x, y, nx, ny] = [0, 0, 0, 0];
      const [dx, dy] = [ax - a0, ay - b0];
      if (dx > 0 && dy > 0) {
        const far = Math.hypot(dx, dy);
        [nx, ny] = [dx / far, dy / far];
        const to = out(far);
        [x, y] = [a1 + nx * to, b1 + ny * to];
      } else if (dx > 0) [x, y, nx] = [a1 + out(dx), along(ay, 76, b0, b1), 1];
      else if (dy > 0) [x, y, ny] = [along(ax, 184, a0, a1), b1 + out(dy), 1];
      else [x, y] = [along(ax, 184, a0, a1), along(ay, 76, b0, b1)];
      [x, y] = [x * sx, y * sy];
      const d = dx > 0 || dy > 0 ? this.give(x, y) : 0;
      x += nx * sx * d;
      y += ny * sy * d;
      o.x = q.x + x * c - y * n;
      o.y = q.y + x * n + y * c;
    });
    b.ring.end(time);

    // -- what is behind it, each at its own depth: all of it goes past us
    const near = (view: Container, depth: number): boolean => {
      const z = q.scaleAt(depth) * own;
      const [zx, zy] = [(z * w) / HOLE.w / (k * own), (z * h) / HOLE.h / (k * own)];
      view.scale.set(zx, zy);
      view.position.set(q.x, q.y);
      view.rotation = q.turn;
      return (view.visible = z < 60 && !(z * 230 > w * 1.3 && z * 150 > h * 1.3));
    };
    const ajar = Math.max(s3(0.12, 0.5, s.at), (0.7 + 0.2 * this.hovering) * s.open);
    this.glass(near(b.glass.view, 0.035), lerp((0.7 + 0.2 * this.hovering) * s.open, 1, s3(0.2, 0.42, s.at)));
    this.curtain(near(b.curtain.view, 0.12), ajar);
    const sit = near(this.sitters.view, 0.26);
    near(b.seat.view, 0.24);
    this.seats(sit, dt);
    this.onlookers(dt);
    this.drawBits(dt);
  }

  /** Speed, as one draws it: towards the window, or away from it. */
  private streaks(b: InkBatch): void {
    const { s, time } = this;
    const { x, y } = s.sight;
    const fast = clamp01((Math.abs(s.speed) - 1.2) / 1.5) * s3(0.05, 0.25, s.at) * (1 - s3(0.68, 0.84, s.at));
    if (fast < 0.03 || s.onScreen < 0.8) return;
    const { box } = s;
    const beat = Math.floor(time * 24);
    const N = 34;
    for (let i = 0; i < N; i++) {
      const a = ((i + 0.9 * dice(i * 5 + beat)) / N) * Math.PI * 2;
      const [c, n] = [Math.cos(a), Math.sin(a)];
      // From beyond the edge of the picture to a point on the way to the middle.
      const edge = Math.min((c > 0 ? box.x + box.width - x : x - box.x) / Math.max(1e-3, Math.abs(c)), (n > 0 ? box.y + box.height - y : y - box.y) / Math.max(1e-3, Math.abs(n)));
      const long = (0.1 + 0.34 * dice(i * 9 + beat)) * fast;
      const p = [x + c * edge * (1 - long), y + n * edge * (1 - long), x + c * edge * 1.06, y + n * edge * 1.06];
      const fat = (7 + 13 * dice(i * 2 + beat)) * fast;
      b.ribbon(p, [0.6, fat + 4.5], INK);
      b.ribbon(p, [0.1, fat], PAPER);
    }
  }

  private glass(there: boolean, open: number): void {
    const { batches: { glass: b }, prints: { pics }, time } = this;
    if (!there) return;
    b.begin();
    const slide = open * 318;
    for (const k of [-1, 1]) {
      const x0 = k * (4 + slide);
      const x1 = k * (HOLE.w + 14 + slide);
      b.area([x0, -204, x1, -204, x1, 204, x0, 204], mix(TURQUOISE, PAPER, 0.5), undefined, 0.2);
      b.pic(pics.shine!, { x: k * (150 + slide), y: 0, sx: 0.86 }, 0.34);
      b.pic(pics.pane!, { x: x0, y: 0, sx: k, sy: 1 });
    }
    b.pic(pics.smear!, { x: -170 - slide, y: 70, rot: -0.3 }, 0.4);
    b.end(time);
    b.view.visible = there;
  }

  private curtain(there: boolean, open: number): void {
    const { batches: { curtain: b }, prints: { pics }, time } = this;
    if (!there) return;
    const ease = open * open * (3 - 2 * open);
    const wind = this.gust.value;
    b.begin();
    for (const k of [-1, 1]) {
      const shut = 1 - ease * 0.82;
      b.bent(pics.curtain!, 7, 4, (px, py, o) => {
        const u = clamp01(py / 440);
        const blow = 12 * Math.sin(time * 2.1 + u * 4 + k) * u + k * wind * 34 * u * u;
        o.x = k * (HOLE.w + 74 - (px + 40) * shut * (1 + 0.1 * u * ease)) + blow;
        o.y = -HOLE.h - 34 + py * (1 - 0.06 * ease * u - 0.03 * Math.abs(wind) * u);
      });
    }
    b.pic(pics.pelmet!, { x: 0, y: -HOLE.h - 26, rot: 0.006 * Math.sin(time * 1.7) + 0.01 * wind });
    b.end(time);
    b.view.visible = there;
  }

  /** They see you coming, and lean aside. */
  private seats(there: boolean, dt: number): void {
    const { sat, sitters, batches: { seat: b }, prints: { pics }, time, s } = this;
    if (!there) return void (b.view.visible = false);
    const ease = s3(0.34, 0.74, s.at);
    const up = s3(0, 0.3, s.at);
    SITTERS.forEach(([, x, y], i) => {
      const d = sat[i]!;
      const side = Math.sign(x);
      d.pose.x = x + side * (ease * (i < 2 ? 190 : 240) + (1 - up) * (i < 2 ? 40 : 90)) + 4 * Math.sin(time * 1.3 + i * 2);
      d.pose.y = y + 60 + (1 - up) * 46 + (i < 2 ? 0 : 40 * ease) + 3 * Math.sin(time * 1.7 + i);
      d.pose.tilt = side * 0.3 * ease;
      d.mood = Math.abs(this.gust.value) > 0.7 ? 'shocked' : s.at > 0.2 ? (i % 2 ? 'shocked' : 'annoyed') : 'calm';
      d.lookAt = { x: 0, y: -60 };
    });
    sitters.update(sat, dt);
    b.begin();
    b.pic(pics.seat!, { x: 0, y: 190 + 80 * ease });
    b.end(time);
    b.view.visible = there;
  }

  /** The crowd around us looks over our shoulder. The more they are pressed, the more of them there is in the picture. */
  private onlookers(dt: number): void {
    const { s, standing, rings, crowd, shown, time, path } = this;
    const { x, y, w, h, r, turn, k, thin } = s.sight;
    const inside = s3(0.45, 1, s.at);
    // Their lines grow, but less than they do.
    const z = Math.pow(k, 0.6);
    const thickness = RUBBER * k * thin;
    rim(w, h, r, path);
    const [c, n] = [Math.cos(turn), Math.sin(turn)];
    const list: PersonDraw[] = [];
    ONLOOKERS.forEach(([, at, size, from, reach], i) => {
      const spring = shown[i]!;
      const want = reach * (s.scream ? 1.1 : s3(from, from + 0.22, s.press));
      // From the street the first three of them are always there; the others come up while one flies by.
      const there = i < ALWAYS ? 1 : s3(0.34, 0.62, s.at);
      if (there <= 0) return;
      const j = at * RIM;
      const [j0, u] = [Math.floor(j) % RIM, j - Math.floor(j)];
      const j1 = (j0 + 1) % RIM;
      const [bx, by] = [lerp(path.x[j0]!, path.x[j1]!, u), lerp(path.y[j0]!, path.y[j1]!, u)];
      const [nx, ny] = [lerp(path.nx[j0]!, path.nx[j1]!, u), lerp(path.ny[j0]!, path.ny[j1]!, u)];
      const big = size * k * there * (1 + 0.03 * s.lungs);
      const breath = 0.05 * Math.sin(time * 1.1 + i * 2) + 0.1 * s.lungs * inside * spring.value;
      const away = lerp(thickness + big * 0.35, big * (1.32 - 1.0 * spring.value - breath), inside) + this.give(bx, by);
      const [ox, oy] = [bx + nx * away, by + ny * away];
      // As far as they can without covering the number or the plate. Where they could only be a tuft of hair they do not come at all.
      const free = (v: number): boolean => {
        const far = big * (1.32 - v) + this.give(bx, by);
        const [px, py] = [bx + nx * far, by + ny * far];
        const [sx, sy] = [(x + px * c - py * n) * s.place.k + s.place.x, (y + px * n + py * c) * s.place.k + s.place.y];
        return s.keep.every((q) => Math.hypot(Math.max(q.x - sx, 0, sx - q.x - q.width), Math.max(q.y - sy, 0, sy - q.y - q.height)) >= big * s.place.k * APART);
      };
      let most: number = want;
      if (s.at > 0.9) while (most > 0 && !free(most)) most = most < 0.3 ? 0 : most - 0.04;
      spring.target = most;
      spring.step(dt);
      // Whoever would be out of the picture has no need to be drawn.
      const d = standing[i]!;
      const { pose } = d;
      const rest = big / z;
      pose.x = (x + ox * c - oy * n) / z;
      pose.y = (y + ox * n + oy * c) / z;
      if (inside > 0.99 && spring.value < 0.02 && Math.abs(spring.velocity) < 0.05) return;
      const flat = clamp01((s.press - 0.6) * 1.6) * inside;
      const ray = pose.ray as Float32Array;
      const source = rings[i]!;
      const kr = rest / size;
      for (let a = 0; a < ray.length; a++) {
        const t = (a / ray.length) * Math.PI * 2;
        // Pressed flat on the side of the rubber.
        const towards = Math.max(0, -(Math.cos(t) * nx + Math.sin(t) * ny));
        ray[a] = source[a]! * kr * (1 - 0.2 * flat * towards * towards);
      }
      pose.rest = rest;
      pose.tilt = turn + (0.1 * -Math.sign(nx || 1) * Math.abs(nx) + 0.05 * Math.sin(time * 0.9 + i)) * (0.4 + 0.6 * inside);
      pose.squeeze = flat;
      d.mood = moodOf(s, i);
      d.lookAt = { x: (x + (i % 2 ? 0.3 : -0.2) * w * inside) / z, y: (y + 0.1 * h) / z };
      list.push(d);
    });
    crowd.view.scale.set(z);
    crowd.update(list, dt);
    crowd.view.visible = list.length > 0;
  }

  private drawBits(dt: number): void {
    const { bits, batches: { bits: b }, time, s } = this;
    b.begin();
    for (let i = bits.length - 1; i >= 0; i--) {
      const p = bits[i]!;
      p.age += dt;
      p.vy += 5.2 * s.sight.w * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.age > 1.1) {
        bits.splice(i, 1);
        continue;
      }
      const r = p.r * Math.min(1, (1.1 - p.age) * 5);
      b.disc(p.x, p.y, r, p.color, Math.max(2, r * 0.26), 0.12, 0.35);
    }
    b.end(time);
  }

  destroy(): void {
    for (const b of Object.values(this.batches)) b.destroy();
    this.sitters.destroy();
    this.crowd.destroy();
    for (const g of [this.hole, this.rest]) g.destroy();
    this.behind.destroy({ children: true });
    this.before.destroy({ children: true });
  }
}

function moodOf(s: GateState, i: number): Mood {
  if (s.scream) return 'shocked';
  if (s.press > 0.85) return i % 3 === 1 ? 'shocked' : 'crushed';
  if (s.press > 0.62) return i % 2 ? 'squeezed' : 'annoyed';
  return s.at > 0.2 && s.at < 0.95 ? 'shocked' : 'calm';
}
