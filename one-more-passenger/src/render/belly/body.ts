import { Spring } from '../../engine/spring.ts';
import { clamp01, crossRing, FLOOR, lerp, ramp, RING, Shape, STRAPS, type Build, type Measures } from './shape.ts';

/**
 * The belly in motion: every third place of the ring is a weight on a spring to where the shape at rest wants it, tied to its two
 * neighbours (so that a shove runs round the belly as a wave) and to all the others by the air inside (a dent here is a bulge there).
 * Deterministic, and the same at any frame rate that divides into steps of 1/120 s. Pure: no DOM, no Pixi.
 */
export const NODES = 96;
const EVERY = RING / NODES;
/** Where the necks for the air are, as parts of the ring: over the door, rear shoulder, front shoulder, over the cab, under the tail. */
export const VENTS = [0.066, 0.15, 0.352, 0.44, 0.934] as const;

/** The door grows with the belly, though not as fast: power of `Measures.g`. Whoever stands before it is drawn larger by as much. */
export const DOOR = 0.78;

export interface Point {
  x: number;
  y: number;
}
export interface Spot extends Point {
  /** For a place on the skin the way it runs there, in radians: 0 on the roof, pi on the bottom. */
  angle: number;
}

/** A hand that presses into the belly. */
export interface Press extends Point {
  r: number;
  /** 0..1 */
  force: number;
}

export interface Drive {
  size: number;
  strain: number;
  fill?: number;
  breath?: number;
  /** What the bus does, units/s²: > 0 speeding up, < 0 braking. */
  ax?: number;
  press?: Press | null;
  /** How hard each neck blows, 0..1. */
  blow?: ArrayLike<number>;
}

/** A smooth line through the weights: what the four next ones count for each place between two of them. */
const BLEND = new Float64Array(EVERY * 4);
for (let e = 0; e < EVERY; e++) {
  const f = e / EVERY;
  BLEND.set([(-f + 2 * f * f - f ** 3) / 2, (2 - 5 * f * f + 3 * f ** 3) / 2, (f + 4 * f * f - 3 * f ** 3) / 2, (f ** 3 - f * f) / 2], e * 4);
}

/**
 * How steep a dent may get: way by way along the skin, on roof and bottom, and on the walls. A dent as steep as that is still a dent. A
 * steeper one is a fold, and in a belly with folds nobody could say who stands above whom: the crowd in it would be torn.
 */
const STEEP = 0.55;
const STEEP_WALL = 0.36;

const smoothBump = (d: number, w: number): number => {
  const t = 1 - (d * d) / (w * w);
  return t <= 0 ? 0 : t * t;
};

export class BellyBody {
  readonly shape = new Shape();
  readonly build: Build = { size: 1.5, strain: 0, fill: 1, breath: 0, lift: 0 };
  /** Where the skin and the edge of the window are now: x, y, … as in `Shape`. Live. */
  readonly skin = new Float64Array(RING * 2);
  readonly pane = new Float64Array(RING * 2);
  /** Outward normals of the skin, and the way along it from place 0. `len[RING]` is all of it. */
  readonly nx = new Float64Array(RING);
  readonly ny = new Float64Array(RING);
  readonly len = new Float64Array(RING + 1);
  /** Where each neck sits, as part of the ring. Theirs to move: `VENTS` is only where they begin. */
  readonly necks = Float64Array.from(VENTS);
  /** The cab: joint and how it leans. */
  readonly cab = { x: 0, y: -FLOOR, tilt: 0 };
  /** How far the last hard hits have shaken it, 0..1: for faces and buckles. */
  shaken = 0;
  time = 0;

  private readonly grow = new Spring(1.5, { freq: 1.15, damping: 0.42 });
  private readonly full = new Spring(1, { freq: 1.0, damping: 0.5 });
  private readonly tight = new Spring(0, { freq: 3, damping: 0.8 });
  private readonly lift = new Spring(0, { freq: 1.5, damping: 0.3 });
  /** Everything above the wheels leans, as a part of its height. */
  private readonly lean = new Spring(0, { freq: 1.1, damping: 0.17 });
  private readonly morph = new Spring(0, { freq: 1.25, damping: 0.3 });
  private readonly from = new Float64Array(RING * 4);
  private readonly dx = new Float64Array(NODES);
  private readonly dy = new Float64Array(NODES);
  private readonly vx = new Float64Array(NODES);
  private readonly vy = new Float64Array(NODES);
  private readonly fx = new Float64Array(NODES);
  private readonly fy = new Float64Array(NODES);
  private readonly stiff = new Float64Array(NODES);
  /** By weight: how much further than the next one it may be from its place. */
  private readonly slack = new Float64Array(NODES);
  private left = 0;
  private fresh = true;
  /** Where the straps lie: both ends and how far they bow, by their number in STRAPS. */
  private readonly ends = new Float64Array(STRAPS.length * 5);

  get m(): Measures {
    return this.shape.m;
  }

  /** Be there at once and stand still. */
  settle(d: Drive): void {
    this.grow.snap(d.size);
    this.full.snap(d.fill ?? 1);
    this.tight.snap(d.strain);
    this.lift.snap(liftFor(d.size, d.strain));
    this.lean.snap(0);
    this.morph.snap(0);
    for (const f of [this.dx, this.dy, this.vx, this.vy]) f.fill(0);
    this.shaken = 0;
    this.fresh = false;
    this.lay(d.breath ?? 0);
  }

  /** Begin with the walls of the tin cabin, as x, y, … of the line round the people, and swell from there. */
  start(tin: ArrayLike<number>, d: Drive): void {
    this.settle(d);
    const { from, shape } = this;
    const m = tin.length >> 1;
    // Seen from the middle, each place of the ring begins where its ray meets the tin.
    for (let i = 0; i < RING; i++) {
      const rx = shape.pane[i * 2]! - shape.cx;
      const ry = shape.pane[i * 2 + 1]! - shape.cy;
      let [best, nx, ny] = [0, 0, 0];
      for (let j = 0, k = m - 1; j < m; k = j++) {
        const ax = tin[k * 2]! - shape.cx;
        const ay = tin[k * 2 + 1]! - shape.cy;
        const ex = tin[j * 2]! - shape.cx - ax;
        const ey = tin[j * 2 + 1]! - shape.cy - ay;
        const det = rx * ey - ry * ex;
        if (Math.abs(det) < 1e-9) continue;
        const t = (ax * ey - ay * ex) / det;
        const u = (ax * ry - ay * rx) / det;
        if (t > best && u >= -1e-6 && u <= 1 + 1e-6) {
          const l = Math.hypot(ex, ey) || 1;
          [best, nx, ny] = [t, ey / l, -ex / l];
        }
      }
      if (nx * rx + ny * ry < 0) [nx, ny] = [-nx, -ny];
      const px = shape.cx + rx * best;
      const py = shape.cy + ry * best;
      const wall = nx * nx * (nx < 0 ? 25 : 14) + ny * ny * (ny < 0 ? 30 : 66);
      from[i * 4] = px + nx * wall - shape.skin[i * 2]!;
      from[i * 4 + 1] = py + ny * wall - shape.skin[i * 2 + 1]!;
      from[i * 4 + 2] = px - shape.pane[i * 2]!;
      from[i * 4 + 3] = py - shape.pane[i * 2 + 1]!;
    }
    this.morph.snap(1);
    this.morph.target = 0;
    // And out it comes, all at once.
    this.lay(d.breath ?? 0);
    for (let k = 0; k < NODES; k++) {
      this.vx[k] = this.nx[k * EVERY]! * 620;
      this.vy[k] = this.ny[k * EVERY]! * 620;
    }
  }

  /** Begin with these two rings instead, and spring back from there into shape. */
  pull(skin: ArrayLike<number>, pane: ArrayLike<number>): void {
    const { from, shape } = this;
    for (let i = 0; i < RING; i++) for (let c = 0; c < 2; c++) {
      from[i * 4 + c] = skin[i * 2 + c]! - shape.skin[i * 2 + c]!;
      from[i * 4 + 2 + c] = pane[i * 2 + c]! - shape.pane[i * 2 + c]!;
    }
    this.morph.snap(1);
    this.morph.target = 0;
    this.lay(this.build.breath);
  }

  /** Hit it at a place with a speed: a shove at the door, a kick, somebody landing on it. */
  shove(x: number, y: number, vx: number, vy: number, r = 120): void {
    const { skin } = this;
    const wide = r * 1.8;
    for (let k = 0; k < NODES; k++) {
      const o = k * EVERY * 2;
      const w = smoothBump(Math.hypot(skin[o]! - x, skin[o + 1]! - y), wide);
      this.vx[k]! += vx * w * 3;
      this.vy[k]! += vy * w * 3;
    }
    const hit = Math.hypot(vx, vy) / 1500;
    this.lean.kick((vx / this.m.h) * 0.22);
    this.lift.kick(-vx * 0.05 * this.m.q);
    this.shaken = Math.min(1, this.shaken + hit);
  }

  /** Everything jumps up at once: a pothole, a landing. */
  bump(v: number): void {
    const { shape } = this;
    for (let k = 0; k < NODES; k++) {
      const h = clamp01((shape.m.bottom - shape.skin[k * EVERY * 2 + 1]!) / shape.m.h);
      this.vy[k]! -= v * (0.35 + 0.65 * h);
    }
    this.lift.kick(v * 0.25);
  }

  step(d: Drive, dt: number): void {
    if (this.fresh) this.settle(d);
    this.grow.target = d.size;
    this.full.target = d.fill ?? 1;
    this.tight.target = d.strain;
    this.lift.target = liftFor(d.size, d.strain) * (d.fill ?? 1);
    const big = Math.pow(this.grow.value / 1.43, 0.42);
    this.lean.freq = 1.35 / big;
    this.lean.target = -Math.max(-0.17, Math.min(0.17, (d.ax ?? 0) * 7.5e-5));
    this.left += dt;
    const h = 1 / 120;
    while (this.left > h * 0.5) {
      this.left -= h;
      this.time += h;
      for (const s of [this.grow, this.full, this.tight, this.lift, this.lean, this.morph]) s.step(h);
      this.shaken *= Math.exp(-2.2 * h);
      this.wobble(d, h, big);
    }
    this.lay(d.breath ?? 0);
  }

  private wobble(d: Drive, h: number, big: number): void {
    const { dx, dy, vx, vy, fx, fy, stiff, shape, nx, ny, skin } = this;
    const { m } = shape;
    const w = (2 * Math.PI * 1.75) / big;
    const w2 = w * w;
    const tie = 5200 / (big * big);
    const drag = 2 * 0.085 * w;
    const thick = 26 / big;
    const len = this.len[RING]! || 1;
    const p = d.press && d.press.force > 0 ? d.press : null;

    // The air: how much the ring as a whole stands off, and how much it should, with a hand in it or a neck open.
    let off = 0;
    for (let k = 0; k < NODES; k++) off += (dx[k]! * nx[k * EVERY]! + dy[k]! * ny[k * EVERY]!) * this.share(k);
    off /= len;
    let want = 0;
    if (p) want += (Math.PI * p.r * p.r * 1.1 * p.force) / len;
    for (let i = 0; i < VENTS.length; i++) want -= (d.blow?.[i] ?? 0) * m.h * 0.006;
    const air = w2 * 9 * (want - off);

    for (let k = 0; k < NODES; k++) {
      const i = k * EVERY;
      const a = k === 0 ? NODES - 1 : k - 1;
      const b = k === NODES - 1 ? 0 : k + 1;
      const hold = w2 * stiff[k]!;
      let ax = -hold * dx[k]! + tie * (dx[a]! + dx[b]! - 2 * dx[k]!) - drag * vx[k]! + thick * (vx[a]! + vx[b]! - 2 * vx[k]!) + air * nx[i]!;
      let ay = -hold * dy[k]! + tie * (dy[a]! + dy[b]! - 2 * dy[k]!) - drag * vy[k]! + thick * (vy[a]! + vy[b]! - 2 * vy[k]!) + air * ny[i]!;
      if (p) {
        const reach = p.r * 1.12;
        const far = Math.hypot(skin[i * 2]! - p.x, skin[i * 2 + 1]! - p.y);
        if (far < reach) {
          const push = 19 * w2 * (reach - far) * p.force;
          ax -= nx[i]! * push;
          ay -= ny[i]! * push;
        }
      }
      for (let v = 0; v < VENTS.length; v++) {
        const blow = d.blow?.[v] ?? 0;
        if (blow <= 0) continue;
        let e = Math.abs(i / RING - this.necks[v]!);
        if (e > 0.5) e = 1 - e;
        // The skin is sucked in round an open neck, and flutters.
        const pull = blow * smoothBump(e, 0.07) * m.h * (0.3 + 0.05 * Math.sin(this.time * 58 + i)) * w2;
        ax -= nx[i]! * pull;
        ay -= ny[i]! * pull;
      }
      fx[k] = ax;
      fy[k] = ay;
    }
    for (let k = 0; k < NODES; k++) {
      vx[k]! += fx[k]! * h;
      vy[k]! += fy[k]! * h;
      dx[k]! += vx[k]! * h;
      dy[k]! += vy[k]! * h;
      // Rubber stretches only so far, whatever hits it.
      const far = Math.sqrt(dx[k]! * dx[k]! + dy[k]! * dy[k]!) / (0.42 * m.h);
      if (far > 1) {
        dx[k]! /= far;
        dy[k]! /= far;
        vx[k]! *= 0.8;
        vy[k]! *= 0.8;
      }
    }
    this.smooth();
  }

  /** Where a dent gets too steep it gets wider instead: whoever is dragged along too far takes their neighbour with them. */
  private smooth(): void {
    const { dx, dy, vx, vy, slack } = this;
    for (let turn = 0; turn < 8; turn++) {
      let most = 0;
      for (let q = 0; q < NODES; q++) {
        // To and fro, so that it leans to neither side.
        const k = turn & 1 ? NODES - 1 - q : q;
        const c = k === NODES - 1 ? 0 : k + 1;
        const x = dx[c]! - dx[k]!;
        const y = dy[c]! - dy[k]!;
        const l2 = x * x + y * y;
        const most2 = slack[k]! * slack[k]!;
        if (l2 <= most2) continue;
        const far = Math.sqrt(l2) / slack[k]!;
        most = Math.max(most, far);
        const part = (1 - 1 / far) / 2;
        dx[k]! += x * part;
        dy[k]! += y * part;
        dx[c]! -= x * part;
        dy[c]! -= y * part;
        // And they stop going further apart.
        const away = ((vx[c]! - vx[k]!) * x + (vy[c]! - vy[k]!) * y) / l2;
        if (away <= 0) continue;
        vx[k]! += (x * away) / 2;
        vy[k]! += (y * away) / 2;
        vx[c]! -= (x * away) / 2;
        vy[c]! -= (y * away) / 2;
      }
      if (most <= 1.001) return;
    }
    // What is left of it goes from all of them, evenly.
    let most = 1;
    for (let k = 0; k < NODES; k++) {
      const c = k === NODES - 1 ? 0 : k + 1;
      most = Math.max(most, Math.hypot(dx[c]! - dx[k]!, dy[c]! - dy[k]!) / slack[k]!);
    }
    for (const f of [dx, dy]) for (let k = 0; k < NODES; k++) f[k]! /= most;
  }

  private share(k: number): number {
    const a = k * EVERY;
    return (k === NODES - 1 ? this.len[RING]! : this.len[a + EVERY]!) - this.len[a]!;
  }

  /** Put all places where they belong now. */
  private lay(breath: number): void {
    const { shape, build, skin, pane, from, dx, dy, nx, ny, len, stiff } = this;
    build.size = Math.max(0.9, this.grow.value);
    build.strain = clamp01(this.tight.value);
    build.fill = Math.max(0, Math.min(1.12, this.full.value));
    build.breath = breath;
    build.lift = Math.max(0, this.lift.value);
    const moved = shape.set(build);
    const { m } = shape;
    const lean = this.lean.value * m.h;
    const morph = this.morph.value;
    const shiver = 2.1 * m.g * ramp(build.strain, 0.66, 1);
    const t = this.time;
    const roof = -590 - build.lift;
    // Breathing in lifts what lies above the plank, and pushes the tail out.
    const puff = 0.014 * breath * clamp01(build.fill);
    for (let i = 0; i < RING; i++) {
      const k = Math.floor(i / EVERY);
      const e = (i % EVERY) * 4;
      const a = k === 0 ? NODES - 1 : k - 1;
      const b = k;
      const c = k === NODES - 1 ? 0 : k + 1;
      const d = c === NODES - 1 ? 0 : c + 1;
      const h0 = BLEND[e]!;
      const h1 = BLEND[e + 1]!;
      const h2 = BLEND[e + 2]!;
      const h3 = BLEND[e + 3]!;
      let ox = dx[a]! * h0 + dx[b]! * h1 + dx[c]! * h2 + dx[d]! * h3;
      let oy = dy[a]! * h0 + dy[b]! * h1 + dy[c]! * h2 + dy[d]! * h3;
      const o = i * 2;
      const sx = shape.skin[o]!;
      const sy = shape.skin[o + 1]!;
      if (sy < m.bottom) oy += (sy - m.bottom) * puff;
      if (sx < shape.cx) ox += (sx - shape.cx) * puff * 0.43;
      // What leans forward finds the cab in its way and goes over it.
      const high = clamp01((m.bottom - sy) / m.h);
      const tilt = lean * Math.pow(high, 0.8) * (sx > -0.2 * m.w && sy > roof ? 0.1 : 1);
      ox += tilt;
      oy -= (lean * (sx - shape.cx)) / m.w * 0.34 * high;
      if (shiver > 0) {
        ox += shiver * Math.sin(t * 67 + i * 0.11);
        oy += shiver * Math.sin(t * 73 + i * 0.17);
      }
      skin[o] = sx + ox + from[i * 4]! * morph;
      skin[o + 1] = Math.min(-12, sy + oy + from[i * 4 + 1]! * morph);
      pane[o] = shape.pane[o]! + ox + from[i * 4 + 2]! * morph;
      pane[o + 1] = Math.min(-20, shape.pane[o + 1]! + oy + from[i * 4 + 3]! * morph);
    }
    len[0] = 0;
    for (let i = 0; i < RING; i++) {
      const a = ((i + RING - 1) % RING) * 2;
      const b = ((i + 1) % RING) * 2;
      const tx = skin[b]! - skin[a]!;
      const ty = skin[b + 1]! - skin[a + 1]!;
      const l = Math.sqrt(tx * tx + ty * ty) || 1;
      nx[i] = ty / l;
      ny[i] = -tx / l;
      const ex = skin[b]! - skin[i * 2]!;
      const ey = skin[b + 1]! - skin[i * 2 + 1]!;
      len[i + 1] = len[i]! + Math.sqrt(ex * ex + ey * ey);
    }
    // The bottom lies on the plank and the front leans on the cab: there it is held fast.
    if (moved) for (let k = 0; k < NODES; k++) {
      const o = k * EVERY * 2;
      const x = shape.skin[o]!;
      const y = shape.skin[o + 1]!;
      stiff[k] = 1 + 5 * ramp(y, m.bottom - m.h * 0.16, m.bottom - m.h * 0.02) + 7 * ramp(x, -m.w * 0.06, 0) * ramp(y, roof - 60, roof + 60);
      const c = ((k + 1) % NODES) * EVERY * 2;
      const [ex, ey] = [shape.skin[c]! - x, shape.skin[c + 1]! - y];
      const l = Math.sqrt(ex * ex + ey * ey) || 1;
      this.slack[k] = l * lerp(STEEP_WALL, STEEP, ramp(Math.abs(ex) / l, 0.2, 0.7));
    }
    for (let j = 0; j < STRAPS.length; j++) {
      const t = STRAPS[j]!;
      if (build.size < t.born * 0.98) continue;
      this.at(this.roofAt(t.u), 0, p0);
      this.at(this.bottomAt(t.v), 0, p1);
      const { ends } = this;
      ends[j * 5] = p0.x;
      ends[j * 5 + 1] = p0.y;
      ends[j * 5 + 2] = p1.x;
      ends[j * 5 + 3] = p1.y;
      ends[j * 5 + 4] = (0.47 - (t.u + t.v) / 2) * m.w * 0.24 + lean * 0.12;
    }
    const { cab } = this;
    const s = build.strain;
    cab.y = -FLOOR + 40 * s * (1 - 0.8 * ramp(build.lift, 0, 50)) - build.lift;
    cab.tilt = -0.045 * ramp(s, 0.2, 1) - build.lift * 0.00155;
  }

  // ---------------------------------------------------------------------------------------------------------------- places

  /** A place on the skin (or, `inner` = 1, on the edge of the window) by its number on the ring, `out` units outside of it. */
  at(i: number, out: number, o: Point, inner = 0): void {
    const k = ((i % RING) + RING) % RING;
    const a = Math.floor(k) % RING;
    const b = (a + 1) % RING;
    const f = k - Math.floor(k);
    const { skin, pane, nx, ny } = this;
    const px = skin[a * 2]! * (1 - f) + skin[b * 2]! * f;
    const py = skin[a * 2 + 1]! * (1 - f) + skin[b * 2 + 1]! * f;
    const vx = nx[a]! * (1 - f) + nx[b]! * f;
    const vy = ny[a]! * (1 - f) + ny[b]! * f;
    const l = Math.sqrt(vx * vx + vy * vy) || 1;
    o.x = px + (vx / l) * out;
    o.y = py + (vy / l) * out;
    if (inner) {
      o.x = lerp(o.x, pane[a * 2]! * (1 - f) + pane[b * 2]! * f + (vx / l) * out, inner);
      o.y = lerp(o.y, pane[a * 2 + 1]! * (1 - f) + pane[b * 2 + 1]! * f + (vy / l) * out, inner);
    }
  }
  /** Which way the skin runs there. */
  angle(i: number): number {
    const a = ((Math.round(i) % RING) + RING) % RING;
    return Math.atan2(this.nx[a]!, -this.ny[a]!);
  }
  /** Number on the ring of the place `far` units along the skin from place i. */
  along(i: number, far: number): number {
    const { len } = this;
    const all = len[RING]!;
    const k = ((i % RING) + RING) % RING;
    const a = Math.floor(k);
    let s = len[a]! + (len[a + 1]! - len[a]!) * (k - a) + far;
    s = ((s % all) + all) % all;
    let lo = 0;
    let hi = RING;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (len[mid]! <= s) lo = mid;
      else hi = mid;
    }
    return lo + (s - len[lo]!) / (len[lo + 1]! - len[lo]! || 1);
  }
  /** Where the roof, or the bottom, is `u` of the length behind the cab: a number on the ring that stays with the rubber. */
  roofAt(u: number): number {
    return crossRing(this.shape.skin, -u * this.m.w, true);
  }
  bottomAt(u: number): number {
    return crossRing(this.shape.skin, -u * this.m.w, false);
  }

  /** The line of strap number j over the belly: t = 0 at the roof … 1 at the bottom. It bows outwards, as on something round. */
  strap(j: number, t: number, o: Point): void {
    const e = this.ends;
    const k = j * 5;
    o.x = lerp(e[k]!, e[k + 2]!, t) + e[k + 4]! * Math.sin(Math.PI * t);
    o.y = lerp(e[k + 1]!, e[k + 3]!, t);
  }

  /** Places inside the belly by parts of its length (0 = cab … 1 = rear) and height (0 = roof … 1 = bottom). They move with it. */
  inside(u: number, v: number, o: Point): void {
    this.at(this.roofAt(u), 0, p0, 1);
    this.at(this.bottomAt(u), 0, p1, 1);
    o.x = lerp(p0.x, p1.x, v) + (0.47 - u) * this.m.w * 0.1 * Math.sin(Math.PI * v);
    o.y = lerp(p0.y, p1.y, v);
  }

  /** The root of neck number v, `out` units along it, and the way it points. Under the tail there is no room: that one looks back. */
  vent(v: number, out: number, o: Spot): void {
    const i = this.necks[v]! * RING;
    this.at(i, 0, o);
    const a = this.angle(i) - Math.PI / 2;
    // How far down it would look, from straight back.
    const down = Math.PI - a - Math.PI * 2 * Math.round((Math.PI - a) / (Math.PI * 2));
    o.angle = Math.sin(a) > 0.1 ? Math.PI - Math.max(0.12, down - 1.1) : a;
    o.x += Math.cos(o.angle) * out;
    o.y += Math.sin(o.angle) * out;
  }

  /** Middle of the door on the ring, and half its height in units. */
  door(): { i: number; half: number } {
    const { m, shape } = this;
    const y = -300 * Math.pow(m.g, 0.42);
    let i = 0;
    while (i > -RING * 0.2 && shape.skin[((i + RING) % RING) * 2 + 1]! < y) i--;
    return { i: i + RING, half: 62 * Math.pow(m.g, DOOR) };
  }
}

const p0: Point = { x: 0, y: 0 };
const p1: Point = { x: 0, y: 0 };

/** The heavier the belly behind it, the higher the cab. */
export function liftFor(size: number, strain: number): number {
  return ramp(size, 1.35, 3) * (118 * ramp(strain, 0.42, 0.95)) + 20 * ramp(strain, 0.7, 1);
}
export { STRAPS };
