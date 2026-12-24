/**
 * What the crowd does as one soft mass. How far everybody is off their place is a sum of standing waves over the bus: a few long ones and
 * some short ones, each of which swings and dies away by itself. That is what makes it safe, whatever hands do and for however long:
 *
 * - Every wave is worked out exactly, so nothing can build up or explode, frames may be of any length, and all of it always comes home.
 *   (There was a net of springs here before. Its nodes along the roof had nothing that drew them back: every push left them a little
 *   further off, and in the end they had torn the crowd in two, for good.)
 * - All waves end at the walls, so nobody is pushed through one.
 * - The sum is never steeper than `STEEP`: two people side by side stay side by side, and nobody is stretched or pressed by more than that.
 *   A harder push does not go further, the crowd is simply as tight as it gets.
 *
 * Each wave has a part that squeezes (it runs through the bus as a shock, and comes back from the cab) and a part that flows (people go round
 * each other as dough does; nobody gets more or less room). Pure: no DOM, no Pixi.
 */
import { COLS, NC, NODES, NR, ROWS, type Floor } from './floor.ts';

/** Waves across the bus and from roof to floor, the still ones included. */
const MX = 14;
const MY = 9;
const M = MX * MY;
/** Speed of a shock: lengths of the bus per second, and heights. */
const FAST = 1.57;
const HIGH = 2.25;
/** What draws everybody home (1/s²): in a shock, and in the flow, which has more friction as well and is slower to forget. */
const HOME = 70;
const LAZY = 46;
/** Friction (1/s): of all motion, and more for short waves. */
const DRAG = 2.4;
const RUB = 0.0042;
const SYRUP = 4.6;
/** The flow feels its neighbours only so much as a shock does. */
const SOFT = 0.13;
/** The steepest that the whole may get: change of the way by the way. At 1 somebody could be in two places. */
export const STEEP = 0.4;
/** People must not differ from their neighbours too much, or nobody would know what shape a face has: waves shorter than a few heads are flat. */
const BLUNT = 0.6;

export interface Knead {
  x: number;
  y: number;
  r: number;
  /** 0..1: how strongly the dough is drawn to the hand. */
  pull: number;
  /** How fast the hand moves, units per second: it takes them along. */
  vx?: number;
  vy?: number;
}

/** How one wave gets through a frame: x' = a x + b v, v' = c x + d v. */
interface Swing {
  a: number;
  b: number;
  c: number;
  d: number;
}
function swing(ww: number, g: number, t: number): Swing {
  const e = Math.exp(-g * t);
  const q = ww - g * g;
  const w = Math.sqrt(Math.abs(q)) + 1e-6;
  // sin(wt) / w and cos(wt), or their like where friction wins.
  const s = q >= 0 ? Math.sin(w * t) / w : Math.sinh(w * t) / w;
  const c = q >= 0 ? Math.cos(w * t) : Math.cosh(w * t);
  return { a: e * (c + g * s), b: e * s, c: -e * ww * s, d: e * (c - g * s) };
}

const pi = Math.PI;
/** cos(n π v) for every row. */
const cosV = new Float64Array(NR * MY);
const sinV = new Float64Array(NR * MY);
for (let j = 0; j < NR; j++) for (let n = 0; n < MY; n++) {
  cosV[j * MY + n] = Math.cos((n * pi * j) / ROWS);
  sinV[j * MY + n] = j === 0 || j === ROWS ? 0 : Math.sin((n * pi * j) / ROWS);
}

export class Flesh {
  /** By node: how far whoever is here has come from their place, in units; and how much tighter it is than at rest (0 = as tight). */
  readonly ux: Float64Array;
  readonly uy: Float64Array;
  readonly tight = new Float64Array(NODES);
  /** Size of a head, in units: see `BLUNT`. */
  cell = 1;
  private readonly floor: Floor;
  /** Height of every wave, across and down, and how fast it changes. */
  private readonly ax = new Float64Array(M);
  private readonly ay = new Float64Array(M);
  private readonly bx = new Float64Array(M);
  private readonly by = new Float64Array(M);
  private readonly softM = new Float64Array(MX);
  private readonly softN = new Float64Array(MY);
  private readonly sinU = new Float64Array(NC * MX);
  private readonly cosU = new Float64Array(NC * MX);
  private readonly fx = new Float64Array(NR * MX);
  private readonly fy = new Float64Array(NR * MX);
  private readonly shock: Swing[] = [];
  private readonly flow: Swing[] = [];
  private madeFor = -1;
  private flat = true;
  /** How far the last hand was, to know how fast it moves. */
  private hand: { x: number; y: number; vx: number; vy: number } | null = null;

  /** Writes into `ux` and `uy` of the net. */
  constructor(net: { floor: Floor; ux: Float64Array; uy: Float64Array }) {
    this.floor = net.floor;
    this.ux = net.ux;
    this.uy = net.uy;
  }

  /** Middle of a place: part of the floor to the left of it, and of the height above. */
  private at(x: number, y: number): [number, number] {
    const { floor } = this;
    const c = floor.column(floor.unbend(x, y));
    const roof = floor.roofAt(c);
    const v = (y - roof) / Math.max(1e-6, floor.floorAt(c) - roof);
    const i = Math.min(COLS - 1, Math.floor(c));
    return [floor.left[i]! + (floor.left[i + 1]! - floor.left[i]!) * (c - i), Math.max(0, Math.min(1, v))];
  }

  /** A blow with a round fist at (x, y): speed (fx, fy) in the middle, and `draw` · way towards the middle, fading over `r`. */
  private hit(x: number, y: number, fx: number, fy: number, r: number, draw: number): void {
    const { floor, bx, by } = this;
    const [u, v] = this.at(x, y);
    const [ru, rv] = [r / floor.wide, r / floor.high];
    for (let m = 0, o = 0; m < MX; m++) {
      const k = m * pi;
      const gu = (m ? 2 : 1) * Math.sqrt(pi) * ru * Math.exp(-((k * ru) ** 2) / 4);
      const [su, cu] = [Math.sin(k * u), Math.cos(k * u)];
      for (let n = 0; n < MY; n++, o++) {
        const l = n * pi;
        const g = gu * (n ? 2 : 1) * Math.sqrt(pi) * rv * Math.exp(-((l * rv) ** 2) / 4);
        const [sv, cv] = [Math.sin(l * v), Math.cos(l * v)];
        bx[o]! += g * cv * (fx * su - (draw * r * k * ru * cu) / 2);
        by[o]! += g * cu * (fy * sv - (draw * r * l * rv * cv) / 2);
      }
    }
    this.flat = false;
  }

  /** A push at (x, y): units per second given to whoever stands there, fading over `r`. */
  impulse(x: number, y: number, fx: number, fy: number, r: number): void {
    this.hit(x, y, fx, fy, r, 0);
  }

  /** Everybody back to their place, at once. */
  still(): void {
    for (const f of [this.ax, this.ay, this.bx, this.by, this.ux, this.uy, this.tight]) f.fill(0);
    this.flat = true;
    this.hand = null;
  }

  /** `ax, ay` = the pull of driving and of leaning, units/s². */
  step(dt: number, ax: number, ay: number, knead: Knead | null): void {
    if (dt <= 0) return;
    if (knead) {
      const last = this.hand ?? { x: knead.x, y: knead.y, vx: 0, vy: 0 };
      // A hand that jumps has been put down somewhere else.
      const far = Math.hypot(knead.x - last.x, knead.y - last.y) > knead.r * 1.5;
      const k = 1 - Math.pow(2, -dt / 0.03);
      last.vx += ((knead.vx ?? (far ? 0 : (knead.x - last.x) / dt)) - last.vx) * k;
      last.vy += ((knead.vy ?? (far ? 0 : (knead.y - last.y) / dt)) - last.vy) * k;
      last.x = knead.x;
      last.y = knead.y;
      this.hand = last;
      const take = (1 - Math.exp(-dt * 14 * knead.pull)) * 1.6;
      this.hit(knead.x, knead.y, last.vx * take, last.vy * take, knead.r, knead.pull * 900 * dt);
    } else this.hand = null;
    if (ax * ax + ay * ay > 1) this.flat = false;
    if (this.flat) return;
    this.swing(dt, ax, ay);
    this.add();
  }

  private swing(dt: number, px: number, py: number): void {
    const { shock, flow, ax, ay, bx, by, floor } = this;
    if (dt !== this.madeFor) {
      this.madeFor = dt;
      for (let m = 0, o = 0; m < MX; m++) for (let n = 0; n < MY; n++, o++) {
        const kk = (m * pi * FAST) ** 2 + (n * pi * HIGH) ** 2;
        shock[o] = swing(kk + HOME, (DRAG + RUB * kk) / 2, dt);
        flow[o] = swing(kk * SOFT + LAZY, SYRUP + (RUB * kk) / 2, dt);
      }
    }
    let most = 0;
    for (let m = 0, o = 0; m < MX; m++) for (let n = 0; n < MY; n++, o++) {
      if (o === 0) continue;
      const kx = m / floor.wide;
      const ky = n / floor.high;
      const k = 1 / Math.sqrt(kx * kx + ky * ky);
      const [c, s] = [kx * k, ky * k];
      // Its two parts: along the wave it squeezes, across it flows.
      let l = c * ax[o]! + s * ay[o]!;
      let t = s * ax[o]! - c * ay[o]!;
      const vl = c * bx[o]! + s * by[o]!;
      const vt = s * bx[o]! - c * by[o]!;
      const [p, q] = [shock[o]!, flow[o]!];
      // The road pulls at everybody at once: that moves the place where they would come to rest.
      let rest = 0;
      if (n === 0 && m & 1) rest = ((4 / (m * pi)) * px) / ((m * pi * FAST) ** 2 + HOME);
      if (m === 0 && n & 1) rest = ((4 / (n * pi)) * py) / ((n * pi * HIGH) ** 2 + HOME);
      l -= rest;
      const l1 = p.a * l + p.b * vl + rest;
      const l2 = p.c * l + p.d * vl;
      const t1 = q.a * t + q.b * vt;
      const t2 = q.c * t + q.d * vt;
      t = t1;
      ax[o] = c * l1 + s * t;
      ay[o] = s * l1 - c * t;
      bx[o] = c * l2 + s * t2;
      by[o] = s * l2 - c * t2;
      most = Math.max(most, Math.abs(l1), Math.abs(t1), Math.abs(l2) * 0.05, Math.abs(t2) * 0.05);
    }
    if (most < 0.02) this.still();
  }

  /** The sum of all waves at every node; and if it is too steep, all of them get lower. */
  private add(): void {
    if (this.flat) return;
    const { floor, ux, uy, ax, ay, bx, by, sinU, cosU, fx, fy, tight, softM, softN } = this;
    const { wide, high } = floor;
    for (let m = 0; m < MX; m++) softM[m] = Math.exp(-(((m * pi * this.cell * BLUNT) / wide) ** 2));
    for (let n = 0; n < MY; n++) softN[n] = Math.exp(-(((n * pi * this.cell * BLUNT) / high) ** 2));
    for (let i = 1; i < COLS; i++) {
      const w = floor.left[i]! * pi;
      const [s, c] = [Math.sin(w), Math.cos(w)];
      let [s0, s1, c0, c1] = [0, s, 1, c];
      for (let m = 0, a = i * MX; m < MX; m++, a++) {
        sinU[a] = i === 1 || i === COLS - 1 ? 0 : s0 * softM[m]!;
        cosU[a] = c0 * softM[m]!;
        const [s2, c2] = [2 * c * s1 - s0, 2 * c * c1 - c0];
        s0 = s1;
        s1 = s2;
        c0 = c1;
        c1 = c2;
      }
    }
    for (let j = 0, b = 0; j < NR; j++) for (let m = 0, o = 0; m < MX; m++, b++) {
      let x = 0;
      let y = 0;
      for (let n = 0, q = j * MY; n < MY; n++, o++, q++) {
        x += ax[o]! * cosV[q]! * softN[n]!;
        y += ay[o]! * sinV[q]! * softN[n]!;
      }
      fx[b] = x;
      fy[b] = y;
    }
    for (let j = 0; j < NR; j++) for (let i = 1, o = j * NC + 1; i < COLS; i++, o++) {
      let x = 0;
      let y = 0;
      for (let m = 0, a = i * MX, b = j * MX; m < MX; m++, a++, b++) {
        x += fx[b]! * sinU[a]!;
        y += fy[b]! * cosU[a]!;
      }
      ux[o] = x;
      uy[o] = y;
    }
    // How steep is it?
    let steep = 0;
    const down = ROWS / high;
    for (let j = 0; j < NR; j++) {
      const u = j === 0 ? 0 : NC;
      const d = j === ROWS ? 0 : NC;
      const kv = down / (u && d ? 2 : 1);
      for (let i = 1, o = j * NC + 1; i < COLS; i++, o++) {
        const l = i === 1 ? 0 : 1;
        const r = i === COLS - 1 ? 0 : 1;
        const ku = 1 / ((floor.left[i + r]! - floor.left[i - l]!) * wide);
        const xx = (ux[o + r]! - ux[o - l]!) * ku;
        const yx = (uy[o + r]! - uy[o - l]!) * ku;
        const xy = (ux[o + d]! - ux[o - u]!) * kv;
        const yy = (uy[o + d]! - uy[o - u]!) * kv;
        const q = xx * xx + yx * yx + xy * xy + yy * yy;
        if (q > steep) steep = q;
        tight[o] = -xx - yy;
      }
    }
    steep = Math.sqrt(steep);
    if (steep <= STEEP) return;
    const k = STEEP / steep;
    for (const f of [ax, ay, bx, by, ux, uy, tight]) for (let i = 0; i < f.length; i++) f[i]! *= k;
  }
}
