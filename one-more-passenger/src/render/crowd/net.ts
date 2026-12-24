/**
 * Who lives where in this frame, and the same sums as in the shader, for the processor: where is person k, who is at this point, and is
 * everybody there? The net itself (`Floor`) never moves: it lies over the bus from wall to wall, and its nodes only say who is to be
 * seen there. So nothing in it can fold or tear. Two things decide it:
 *
 * 1. `weigh`: how many people live at a node. Where a hole will press them together there are fewer beforehand. People are counted along
 *    the bus and then down each column, so whatever the weights are, everybody is somewhere, once, with as much room as anybody else.
 * 2. `Flesh`: how far whoever is seen here has come from their place, which is never more than what leaves neighbours neighbours.
 *
 * Whoever makes room for a bubble therefore moves to another seat; no face is ever stretched to do it. Pure: no DOM, no Pixi.
 */
import { COLS, Floor, NC, NODES, NR, ROWS } from './floor.ts';
import { HOLE, MAX_HOLES, stepAside, stepBack } from './holes.ts';
import { CALM, dice, DOME, FADE, girthOf, heightBits, heightOf, firstSteps, HOLD, jitterX, jitterY, shorten, sway, WAVES, type Steps } from './order.ts';

/** Numbers per node: see `write`. */
export const STRIDE = 24;
const U32 = 2 ** 32;

/**
 * Up to so many people have their middle worked out here and sent to the graphics card, one by one: then all pixels of a face agree on where
 * it is to the last digit, and it cannot be stretched even where the belly is dented to a cliff. With more people than that heads are so
 * small that every pixel may do the sum by itself, from the nearest place of the net.
 */
export const SEATS = 4096;
/** Numbers of a seat: x, y, size of the cell, how freely they stand. */
export const SEAT = 4;
/** What never changes about them. */
const HEIGHTS = new Float64Array(SEATS);
const OFF_X = new Float64Array(SEATS);
const OFF_Y = new Float64Array(SEATS);
for (let k = 0; k < SEATS; k++) [HEIGHTS[k], OFF_X[k], OFF_Y[k]] = [heightOf(k), jitterX(dice(k)), jitterY(dice(k))];

/** Good to a thousandth of a head, and quick. */
const SINE = Float64Array.from({ length: 4096 }, (_, i) => Math.sin((i / 4096) * Math.PI * 2));
const sine = (x: number): number => SINE[((x * (4096 / (Math.PI * 2))) | 0) & 4095]!;

/** All that is known about a place, as the graphics card mixes it from the three corners of its triangle. */
interface Spot {
  x: number;
  y: number;
  s: number;
  t: number;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  dTop: number;
  dBot: number;
  dLeft: number;
  dRight: number;
  slopeT: number;
  slopeB: number;
  /** Size of a cell before the holes are dug, and after that. */
  size: number;
  body: number;
  /** How freely people may stand off their places: less where the floor is askew. */
  free: number;
  mesh: number;
}
const spot = (): Spot => ({ x: 0, y: 0, s: 0, t: 0, sx: 0, sy: 0, tx: 0, ty: 0, dTop: 0, dBot: 0, dLeft: 0, dRight: 0, slopeT: 0, slopeB: 0, size: 0, body: 0, free: 1, mesh: 0 });

export interface Hit {
  /** Number of the person, or -1. */
  id: number;
  /** From the middle of their cell. */
  dx: number;
  dy: number;
  /** To the line between neighbours, 0 = on it; or, if asked for, to the edge of their round flesh. In units. */
  edge: number;
  /** Size of a cell here: the root of its area. */
  size: number;
}

/** From the sums of the fourth and eighth powers of the ways to all neighbours: how near the edge of the flesh, 1 = there. */
const roundness = (sum4: number, sum8: number, press: number): number => {
  const t = Math.max(0, Math.min(1, (press - 0.2) / 0.7));
  const k = 0.45 + 0.45 * t * t * (3 - 2 * t);
  return Math.min(1.15, Math.sqrt(Math.sqrt(sum4)) * (1 - k) + Math.sqrt(Math.sqrt(Math.sqrt(sum8))) * k);
};
/** A soft push off the wall: d = distance in cells. */
const hold = (d: number): number => HOLD * Math.exp(-Math.max(0, d) / FADE);

/** So many people live at a place at least, and at most, for each one that would without holes. */
const FEWEST = 0.1;
const MOST = 1.7;
/** Seconds in which half of a change of that is done: a bean that appears at the door does not make the whole bus jump. */
const SOON = 0.045;
/** So often a pixel beside a hole or a wall looks for whoever is nearest. */
export const TRIES = 4;
/** A triangle has at least this part of the people that would be in it if nothing moved. */
const LEAST = 0.3;

export class Net {
  readonly floor = new Floor();
  /** How far whoever is seen at a node has come from their place, in units. Written by `Flesh`. */
  readonly ux = new Float64Array(NODES);
  readonly uy = new Float64Array(NODES);
  /** Who is seen at each node: s and t. */
  readonly s = new Float64Array(NODES);
  readonly t = new Float64Array(NODES);
  /** How many live there, as it follows from the holes, and as it is by now. */
  private readonly goal = new Float64Array(NODES).fill(1);
  private readonly weight = new Float64Array(NODES).fill(1);
  /** Everything the shader gets, node by node. */
  readonly out = new Float32Array(NODES * STRIDE);
  readonly holes = new Float32Array(MAX_HOLES * HOLE);
  holeCount = 0;
  /** People aboard; the fraction is the newest one squeezing in. */
  n = 1;
  /** All numbers in `out` are relative to this person, so that the millionth is drawn as sharply as the first. */
  ref = 0;
  /** The bus in cells: across, and from roof to floor. */
  cols = 1;
  rows = 1;
  private readonly steps: Steps = { ka: 1, kb: 1, ta: 0, tb: 0 };
  /** Where everybody sits, `SEAT` numbers each, if there are not too many of them. */
  readonly seats = new Float32Array(SEATS * SEAT);
  get seated(): boolean {
    return this.n <= SEATS;
  }
  /** The place of each of them in the net, to begin with in the next frame. */
  private readonly seatU = new Float64Array(SEATS).fill(-1);
  private readonly seatV = new Float64Array(SEATS);

  /** After `n` or the floor has changed. */
  measure(): void {
    const { area, lo, hi } = this.floor;
    this.rows = Math.max(1, Math.sqrt((this.n * area) / ((hi - lo) * (hi - lo))));
    this.cols = this.n / this.rows;
  }

  private readonly s0 = new Float64Array(NC);
  private readonly t0 = new Float64Array(NODES);
  private readonly dx = new Float64Array(NODES);
  private readonly dy = new Float64Array(NODES);
  private readonly sum = new Float64Array(NC);
  private even = true;

  private readonly p = { x: 0, y: 0 };
  /** The nodes, sent aside by one hole after the other. */
  private readonly qx = new Float64Array(NODES);
  private readonly qy = new Float64Array(NODES);

  /** How many live where: from the holes as they are now. `dt` = seconds since the last time; without it, at once. */
  private weigh(dt: number): void {
    const { floor, goal, weight, holes, holeCount } = this;
    if (holeCount === 0 && this.even) return;
    const { rx, ry, wide, high, area } = floor;
    goal.fill(1);
    const { p, qx, qy } = this;
    qx.set(rx);
    qy.set(ry);
    const mesh = Math.max(wide / COLS, high / ROWS);
    for (let h = 0; h < holeCount; h++) {
      const a = h * HOLE;
      // What is hardly larger than a mesh of the net the net cannot see.
      const seen = Math.min(1, (holes[a + 2]! / mesh - 0.7) / 0.9);
      if (seen <= 0) continue;
      const [ox, oy, r] = [holes[a + 4]!, holes[a + 5]!, holes[a + 3]!];
      for (let o = 0; o < NODES; o++) {
        const dx = qx[o]! - ox;
        const dy = qy[o]! - oy;
        if (dx * dx + dy * dy >= r * r) continue;
        p.x = qx[o]!;
        p.y = qy[o]!;
        const room = stepAside(holes, a, p, true);
        qx[o] = p.x;
        qy[o] = p.y;
        goal[o]! *= 1 + (Math.max(FEWEST, Math.min(MOST, room)) - 1) * seen;
      }
    }
    // Neighbours must not differ much, or their faces would: softer the larger the heads are.
    const head = Math.sqrt(area / this.n);
    this.soften(goal, Math.max(1, Math.min(4, Math.round((0.6 * head) / (wide / COLS)))), Math.max(1, Math.min(4, Math.round((0.6 * head) / (high / ROWS)))));
    const k = dt > 0 ? 1 - Math.pow(2, -dt / SOON) : 1;
    let off = 0;
    for (let o = 0; o < NODES; o++) {
      const w = (weight[o]! += (Math.max(FEWEST, goal[o]!) - weight[o]!) * k);
      off = Math.max(off, Math.abs(w - 1));
    }
    this.even = holeCount === 0 && off < 1e-3;
    if (this.even) weight.fill(1);
  }

  private readonly line = new Float64Array(NC + NR);
  /** Means over `a` nodes to both sides, and over `b` up and down. */
  private soften(f: Float64Array, a: number, b: number): void {
    const { line } = this;
    const run = (at: number, step: number, count: number, r: number): void => {
      for (let i = 0; i < count; i++) line[i] = f[at + i * step]!;
      const pick = (i: number): number => line[i < 0 ? -i : i >= count ? 2 * count - 2 - i : i]!;
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += pick(i);
      for (let i = 0; i < count; i++) {
        f[at + i * step] = sum / (2 * r + 1);
        sum += pick(i + r + 1) - pick(i - r);
      }
    };
    for (let j = 0; j < NR; j++) run(j * NC + 1, 1, COLS - 1, a);
    for (let i = 1; i < COLS; i++) run(i, NC, NR, b);
  }

  /**
   * Who is seen where in this frame. `shiver` = how far everybody trembles, at a moment `time`; `wave` = where in the bus they are on their
   * feet (0 = rear … 1 = front). `dt` = seconds since the last time: see `weigh`.
   */
  lay(shiver = 0, time = 0, wave: { at: number; high: number } | null = null, dt = 0): void {
    const { floor, ux, uy, dx, dy, s0, t0, weight, sum } = this;
    const { left, wide, high } = floor;
    this.weigh(dt);
    // Counted along the bus, and then down each column.
    for (let i = 1; i < COLS; i++) {
      let all = 0;
      t0[i] = 0;
      for (let o = i + NC; o < NODES; o += NC) t0[o] = all += (weight[o]! + weight[o - NC]!) / 2;
      sum[i] = all;
      for (let o = i + NC; o < NODES; o += NC) t0[o]! /= all;
    }
    s0[1] = 0;
    for (let i = 2; i < COLS; i++) s0[i] = s0[i - 1]! + (left[i]! - left[i - 1]!) * (sum[i]! + sum[i - 1]!);
    const all = s0[COLS - 1]!;
    for (let i = 1; i < COLS; i++) s0[i]! /= all;
    // The hems know what their neighbours know.
    s0[0] = 0;
    s0[COLS] = 1;
    for (let o = 0; o < NODES; o += NC) {
      t0[o] = t0[o + 1]!;
      t0[o + COLS] = t0[o + COLS - 1]!;
    }

    dx.set(ux);
    dy.set(uy);
    if (shiver > 0) {
      // Waves of a few heads, so that everybody trembles as a whole.
      const { rx, ry } = floor;
      const q = 1.7 / Math.max(Math.sqrt(floor.area / this.n) * 1.6, wide / COLS);
      for (let o = 0; o < NODES; o++) {
        const [a, b] = [rx[o]! * q, ry[o]! * q];
        dx[o]! += shiver * Math.sin(time * 71 + a + 0.6 * b) * Math.sin(1.1 * b - 0.4 * a + time * 13);
        dy[o]! += shiver * Math.sin(time * 59 + 0.8 * a - 1.2 * b) * Math.sin(0.9 * a + time * 17);
      }
    }
    if (wave && wave.high > 0) {
      const d0 = Math.max(0.07, (1.4 * Math.sqrt(floor.area / this.n)) / wide);
      for (let i = 1; i < COLS; i++) {
        const d = ((floor.x[i]! - floor.x[1]!) / wide - wave.at) / d0;
        const up = wave.high * Math.exp(-d * d) * high * 0.06;
        if (up > 0.1) for (let j = 1; j < ROWS; j++) dy[j * NC + i]! -= up * Math.sin((j / ROWS) * Math.PI) * (0.6 + (0.4 * j) / ROWS);
      }
    }
    // Along the walls nobody can come from the other side of them.
    for (let i = 0; i < NC; i++) dy[i] = dy[ROWS * NC + i] = 0;
    for (let o = 0; o < NODES; o += NC) dx[o] = dx[o + 1] = dx[o + COLS - 1] = dx[o + COLS] = 0;
    // `Flesh` sees to it that nobody comes past a neighbour. The trembling on top of it, and the odd corner of a round bus, get what is left.
    let k = 1;
    for (let i = 0; i < 8 && !(this.whole = this.label(k)); i++) {
      k = i < 6 ? k * 0.72 : 0;
      this.lessened++;
    }
  }
  /** Nobody is lost in a fold: true after every `lay`. And how often movement had to be cut for that, all in all. */
  whole = true;
  lessened = 0;

  /** Writes s and t, with `k` of all movement. False: somebody would be too close to somebody else. */
  private label(k: number): boolean {
    const { floor, dx, dy, s, t, s0, t0, weight } = this;
    const { left } = floor;
    const kx = k / floor.wide;
    const ky = k / floor.high;
    const back = floor.s[COLS]! < floor.s[0]!;
    for (let j = 0, o = 0; j < NR; j++) for (let i = 0; i < NC; i++, o++) {
      const u = s0[i]! - dx[o]! * kx;
      s[o] = back ? 1 - u : u;
      t[o] = t0[o]! - dy[o]! * ky;
    }
    const sign = back ? -1 : 1;
    for (let j = 0; j < ROWS; j++) for (let i = 1, o = j * NC + 1; i < COLS - 1; i++, o++) {
      const d = o + NC;
      const ex = s[o + 1]! - s[d]!;
      const ey = t[o + 1]! - t[d]!;
      const a = ((s[o]! - s[d]!) * ey - ex * (t[o]! - t[d]!)) * sign;
      const b = (ex * (t[d + 1]! - t[d]!) - (s[d + 1]! - s[d]!) * ey) * sign;
      const least = k <= 0 ? 0 : ((LEAST * (left[i + 1]! - left[i]!)) / ROWS) * Math.min(1, weight[o + 1]!, weight[d]!);
      // Wound as they are the one is above zero and the other as well, or the triangle is inside out.
      if (a < least || b < least) return false;
    }
    return true;
  }

  /** Fill `out`. `feel` = pressure, relief, cheer, - for every node. */
  write(feel: ArrayLike<number>): void {
    const { floor, s, t, goal, out, n, holes, holeCount, steps } = this;
    this.measure();
    const { rx, ry, x, slopeT, slopeB, top, bot } = floor;
    const t0 = heightOf(this.ref);
    const k0 = this.ref + 0.5;
    const mid = (NR >> 1) * NC + (NC >> 1);
    firstSteps(Math.abs((rx[mid + 1]! - rx[mid - 1]!) / (s[mid + 1]! - s[mid - 1]!)), (ry[mid + NC]! - ry[mid - NC]!) / (t[mid + NC]! - t[mid - NC]!), n, steps);
    for (let j = 0; j < NR; j++) {
      const u = j === 0 ? 0 : NC;
      const d = j === ROWS ? 0 : NC;
      for (let i = 1; i < COLS; i++) {
        const o = j * NC + i;
        const w = o * STRIDE;
        const l = i === 1 ? 0 : 1;
        const r = i === COLS - 1 ? 0 : 1;
        // One mesh to the right, and one down: how far that is, and how many people.
        const ax = rx[o + r]! - rx[o - l]!;
        const ay = ry[o + r]! - ry[o - l]!;
        const bx = rx[o + d]! - rx[o - u]!;
        const by = ry[o + d]! - ry[o - u]!;
        const ak = (s[o + r]! - s[o - l]!) * n;
        const at = t[o + r]! - t[o - l]!;
        const bk = (s[o + d]! - s[o - u]!) * n;
        const bt = t[o + d]! - t[o - u]!;
        const det = 1 / (ak * bt - at * bk);
        const sx = (ax * bt - bx * at) * det;
        const sy = (ay * bt - by * at) * det;
        const tx = (bx * ak - ax * bk) * det;
        const ty = (by * ak - ay * bk) * det;
        out[w] = rx[o]!;
        out[w + 1] = ry[o]!;
        out[w + 2] = s[o]! * n - k0;
        out[w + 3] = t[o]! - t0;
        out[w + 4] = sx;
        out[w + 5] = sy;
        out[w + 6] = tx;
        out[w + 7] = ty;
        const [a, b] = [slopeT[i]!, slopeB[i]!];
        out[w + 8] = (ry[o]! - top[i]!) / Math.sqrt(1 + a * a);
        out[w + 9] = (bot[i]! - ry[o]!) / Math.sqrt(1 + b * b);
        out[w + 10] = a;
        out[w + 11] = b;
        // Whoever lives here will be so much smaller, once the holes are dug.
        out[w + 16] = Math.sqrt(goal[o]!);
        out[w + 17] = 0;
        out[w + 18] = feel[o * 4 + 2]!;
        out[w + 21] = 0;
        out[w + 22] = x[i]! - floor.lo;
        out[w + 23] = floor.hi - x[i]!;
        const near = Math.sqrt(shorten(steps, sx, sy, tx, ty) / Math.abs(sx * ty - sy * tx + 1e-12));
        out[w + 20] = near > 0.85 ? 1 : near < 0.4 ? 0 : (near - 0.4) / 0.45;
      }
    }
    // The hems: other places, but the same people.
    for (let o = 0; o < NODES; o += NC) {
      const [a, b] = [o * STRIDE, (o + COLS) * STRIDE];
      for (let i = 1; i < STRIDE; i++) {
        out[a + i] = out[a + STRIDE + i]!;
        out[b + i] = out[b - STRIDE + i]!;
      }
      out[a] = rx[o]!;
      out[b] = rx[o + COLS]!;
      out[a + 21] = rx[o]! - rx[o + 1]!;
      out[b + 21] = rx[o + COLS]! - rx[o + COLS - 1]!;
      out[a + 22] = out[b + 23] = 0;
      out[a + 23] = out[b + 22] = floor.hi - floor.lo;
    }
    // What is the same all over a mesh goes to its upper right corner, which both of its triangles name last.
    for (let j = 0; j < ROWS; j++) {
      for (let i = 0; i < COLS; i++) {
        const o = j * NC + i;
        const w = (o + 1) * STRIDE;
        const v = (o + NC) * STRIDE;
        const sx = (out[w + 4]! + out[v + 4]!) * 0.5;
        const ty = (out[w + 7]! + out[v + 7]!) * 0.5;
        shorten(steps, sx, (out[w + 5]! + out[v + 5]!) * 0.5, (out[w + 6]! + out[v + 6]!) * 0.5, ty);
        out[w + 12] = steps.ka;
        out[w + 13] = steps.kb;
        out[w + 14] = steps.ta;
        out[w + 15] = steps.tb;
        let mask = 0;
        if (holeCount > 0) {
          const ex = rx[o + 1]! - rx[o + NC]!;
          const ey = ry[o + 1]! - ry[o + NC]!;
          const r = Math.sqrt(ex * ex + ey * ey) / 2 + 3 * Math.sqrt(Math.abs(sx * ty));
          const cx = (rx[o + 1]! + rx[o + NC]!) / 2;
          const cy = (ry[o + 1]! + ry[o + NC]!) / 2;
          for (let h = 0; h < holeCount; h++) {
            const a = h * HOLE;
            const dx = cx - holes[a + 4]!;
            const dy = cy - holes[a + 5]!;
            const far = holes[a + 3]! + r;
            if (dx * dx + dy * dy < far * far) mask |= 1 << h;
          }
        }
        out[w + 19] = mask;
      }
    }
    this.sit();
  }

  /** Sets `uv` to where s and t are these, whatever it takes: looks into every triangle. */
  private hunt(ps: number, pt: number): void {
    const { s, t, uv } = this;
    let best = Infinity;
    for (let j = 0; j < ROWS; j++) for (let i = 1; i < COLS - 1; i++) for (const low of [false, true]) {
      const b = j * NC + i + 1;
      const c = b + NC - 1;
      const a = low ? c + 1 : b - 1;
      const [ux, uy, vx, vy] = [s[b]! - s[a]!, t[b]! - t[a]!, s[c]! - s[a]!, t[c]! - t[a]!];
      const [dx, dy] = [ps - s[a]!, pt - t[a]!];
      const det = ux * vy - uy * vx;
      const f = (dx * vy - dy * vx) / det;
      const g = (ux * dy - uy * dx) / det;
      // How far outside of it.
      const off = Math.max(-f, -g, f + g - 1);
      if (off >= best) continue;
      best = off;
      // In the lower one f leads up to b, and g to the left to c.
      uv.u = low ? i + 1 - g : i + f;
      uv.v = low ? j + 1 - f : j + g;
      if (off <= 1e-9) return;
    }
  }

  /** By node, for `sit`: size of a cell before the holes are dug, how far people may stand off, size after that, and how many cells it is to a wall. */
  private readonly near = new Float64Array(NODES * 4);
  /** Everybody to their seat, if there are few enough. The same sums as in `middle`, in a hurry. */
  private sit(): void {
    if (!this.seated) return;
    const { seats, seatU, seatV, uv, here, o, near, out, s, t, n, rows, cols, holeCount, holes } = this;
    const { rx, ry } = this.floor;
    for (let i = 0, w = 0, q = 0; i < NODES; i++, w += STRIDE, q += 4) {
      const size = Math.sqrt(Math.abs(out[w + 4]! * out[w + 7]! - out[w + 5]! * out[w + 6]!));
      near[q] = size;
      near[q + 1] = size * out[w + 20]!;
      near[q + 2] = size * out[w + 16]!;
      near[q + 3] = Math.min(out[w + 8]!, out[w + 9]!, out[w + 22]!, out[w + 23]!) / size;
    }
    const total = Math.ceil(n - 1e-9);
    const [A, B, C, D] = WAVES;
    const calm = (d: number): number => (d <= 0 ? 0 : d >= CALM ? 1 : d / CALM);
    for (let k = 0; k < total; k++) {
      const ps = k + 0.5 < n ? (k + 0.5) / n : 1;
      const pt = HEIGHTS[k]!;
      let u = seatU[k]!;
      let v = seatV[k]!;
      if (u < 0) {
        this.guess(k);
        u = uv.u;
        v = uv.v;
      }
      let a = 0, b = 0, c = 0, wa = 0, wb = 0, wc = 0;
      // From triangle to triangle, as `seek` does.
      for (let i = 0; ; i++) {
        const ci = u < COLS - 1 ? u | 0 : COLS - 2;
        const cj = v < ROWS ? v | 0 : ROWS - 1;
        const f = u - ci;
        const g = v - cj;
        b = cj * NC + ci + 1;
        c = b + NC - 1;
        let ux: number, uy: number, vx: number, vy: number;
        if (f + g <= 1) {
          a = b - 1;
          wa = 1 - f - g;
          wb = f;
          wc = g;
          ux = s[b]! - s[a]!;
          uy = t[b]! - t[a]!;
          vx = s[c]! - s[a]!;
          vy = t[c]! - t[a]!;
        } else {
          a = c + 1;
          wa = f + g - 1;
          wb = 1 - g;
          wc = 1 - f;
          ux = s[a]! - s[c]!;
          uy = t[a]! - t[c]!;
          vx = s[a]! - s[b]!;
          vy = t[a]! - t[b]!;
        }
        const dx = ps - s[a]! * wa - s[b]! * wb - s[c]! * wc;
        const dy = pt - t[a]! * wa - t[b]! * wb - t[c]! * wc;
        if (Math.abs(dx) * n < 1e-3 && Math.abs(dy) * rows < 1e-4) break;
        if (i > 14) {
          // To and fro between two triangles, for ever: that happens to those who were far away before, as after a burst.
          if (i > 15) break;
          this.hunt(ps, pt);
          u = uv.u;
          v = uv.v;
          continue;
        }
        const det = 1 / (ux * vy - uy * vx);
        u += (dx * vy - dy * vx) * det;
        v += (ux * dy - uy * dx) * det;
        u = u < 1 ? 1 : u > COLS - 1 ? COLS - 1 : u;
        v = v < 0 ? 0 : v > ROWS ? ROWS : v;
      }
      seatU[k] = u;
      seatV[k] = v;
      const q = k * SEAT;
      const [na, nb, nc] = [a * 4, b * 4, c * 4];
      const size = near[na]! * wa + near[nb]! * wb + near[nc]! * wc;
      const loose = near[na + 1]! * wa + near[nb + 1]! * wb + near[nc + 1]! * wc;
      const body = near[na + 2]! * wa + near[nb + 2]! * wb + near[nc + 2]! * wc;
      if (near[na + 3]! * wa + near[nb + 3]! * wb + near[nc + 3]! * wc < 4.5) this.middle(k, this.mix(u, v, here), o);
      else {
        const x = (k + 0.5) / rows;
        const y = pt * rows;
        const w = calm(x < cols - x ? x : cols - x) * calm(y < rows - y ? y : rows - y);
        o.x = rx[a]! * wa + rx[b]! * wb + rx[c]! * wc + loose * (OFF_X[k]! + w * (A[3] * sine(A[0] * x + A[1] * y + A[2]) + B[3] * sine(B[0] * x + B[1] * y + B[2])));
        o.y = ry[a]! * wa + ry[b]! * wb + ry[c]! * wc + loose * (OFF_Y[k]! + w * (C[3] * sine(C[0] * x + C[1] * y + C[2]) + D[3] * sine(D[0] * x + D[1] * y + D[2])));
        for (let h = 0; h < holeCount; h++) stepAside(holes, h * HOLE, o);
      }
      seats[q] = o.x;
      seats[q + 1] = o.y;
      seats[q + 2] = body;
      seats[q + 3] = loose / size;
    }
    if (total < SEATS && seatU[total]! >= 0) seatU.fill(-1, total);
  }

  // ------------------------------------------------------------------------------------------------ the shader's sums, in here

  /** The triangle of a place in the net, given as column and row: its corners, and how much of each. */
  private readonly tri = { a: 0, b: 0, c: 0, wa: 0, wb: 0, wc: 0 };
  private corners(u: number, v: number): typeof this.tri {
    const { tri } = this;
    const i = Math.max(1, Math.min(COLS - 2, Math.floor(u)));
    const j = Math.max(0, Math.min(ROWS - 1, Math.floor(v)));
    const [f, g] = [u - i, v - j];
    const o = j * NC + i;
    tri.b = o + 1;
    tri.c = o + NC;
    if (f + g <= 1) [tri.a, tri.wa, tri.wb, tri.wc] = [o, 1 - f - g, f, g];
    else [tri.a, tri.wa, tri.wb, tri.wc] = [o + NC + 1, f + g - 1, 1 - g, 1 - f];
    return tri;
  }
  private mix(u: number, v: number, p: Spot): Spot {
    const { a, b, c, wa, wb, wc } = this.corners(u, v);
    const { out, s, t } = this;
    const q = (i: number): number => out[a * STRIDE + i]! * wa + out[b * STRIDE + i]! * wb + out[c * STRIDE + i]! * wc;
    p.x = q(0);
    p.y = q(1);
    p.s = s[a]! * wa + s[b]! * wb + s[c]! * wc;
    p.t = t[a]! * wa + t[b]! * wb + t[c]! * wc;
    p.sx = q(4);
    p.sy = q(5);
    p.tx = q(6);
    p.ty = q(7);
    p.dTop = q(8);
    p.dBot = q(9);
    p.slopeT = q(10);
    p.slopeB = q(11);
    p.free = q(20);
    p.dLeft = q(22);
    p.dRight = q(23);
    p.size = Math.sqrt(Math.abs(p.sx * p.ty - p.sy * p.tx));
    p.body = p.size * q(16);
    p.mesh = b * STRIDE;
    return p;
  }

  private readonly uv = { u: 1, v: 0 };
  /** Goes from `uv` to where the two fields are (x, y): from triangle to triangle, each of which is flat. */
  private seek(fx: ArrayLike<number>, fy: ArrayLike<number>, stride: number, at: number, x: number, y: number, looks: number): void {
    const { uv } = this;
    for (let i = 0; i < looks; i++) {
      const { a, b, c, wa, wb, wc } = this.corners(uv.u, uv.v);
      const [ax, ay, bx, by, cx, cy] = [fx[a * stride]!, fy[a * stride + at]!, fx[b * stride]!, fy[b * stride + at]!, fx[c * stride]!, fy[c * stride + at]!];
      // Of the lower triangle the corner is on the other side: there the steps lead back.
      const flip = a > c ? -1 : 1;
      const [ux, uy, vx, vy] = flip > 0 ? [bx - ax, by - ay, cx - ax, cy - ay] : [ax - cx, ay - cy, ax - bx, ay - by];
      const [dx, dy] = [x - ax * wa - bx * wb - cx * wc, y - ay * wa - by * wb - cy * wc];
      const det = 1 / (ux * vy - uy * vx);
      const du = (dx * vy - dy * vx) * det;
      const dv = (ux * dy - uy * dx) * det;
      uv.u = Math.max(1, Math.min(COLS - 1, uv.u + du));
      uv.v = Math.max(0, Math.min(ROWS, uv.v + dv));
      if (Math.abs(du) + Math.abs(dv) < 1e-7) return;
    }
  }

  private readonly wave = { x: 0, y: 0 };
  /** The middle of person k's cell, seen from a place `p` nearby. */
  private middle(k: number, p: Spot, o: { x: number; y: number }): void {
    const known = k < SEATS;
    const d = known ? 0 : dice(k);
    const high = known ? HEIGHTS[k]! : heightOf(k);
    const dk = k + 0.5 - p.s * this.n;
    const dt = high - p.t;
    const loose = p.size * p.free;
    sway((k + 0.5) / this.rows, high * this.rows, this.cols, this.rows, this.wave);
    let x = p.sx * dk + p.tx * dt + ((known ? OFF_X[k]! : jitterX(d)) + this.wave.x) * loose;
    let y = p.sy * dk + p.ty * dt + (p.slopeB - p.slopeT) * p.sx * dk * dt + ((known ? OFF_Y[k]! : jitterY(d)) + this.wave.y) * loose;
    const { size } = p;
    if (Math.min(p.dTop, p.dBot, p.dLeft, p.dRight) < 5 * size) {
    const cT = 1 / Math.sqrt(1 + p.slopeT * p.slopeT);
    const cB = 1 / Math.sqrt(1 + p.slopeB * p.slopeB);
    const hT = hold((p.dTop + (y - x * p.slopeT) * cT) / size) * size;
    const hB = hold((p.dBot - (y - x * p.slopeB) * cB) / size) * size;
    const hL = hold((p.dLeft + x) / size) * size;
    const hR = hold((p.dRight - x) / size) * size;
    x += hL - hR - hT * cT * p.slopeT + hB * cB * p.slopeB;
    y += hT * cT - hB * cB;
    }
    o.x = p.x + x;
    o.y = p.y + y;
    for (let h = 0; h < this.holeCount; h++) stepAside(this.holes, h * HOLE, o);
  }

  private readonly here = spot();
  private readonly there = spot();
  private readonly o = { x: 0, y: 0 };
  /** Sets `uv` to about where person k lives: nobody is far from where they would be if nothing moved. */
  private guess(k: number): void {
    const { uv, s0 } = this;
    const s = Math.min(1, (k + 0.5) / this.n);
    const u = this.floor.s[COLS]! < this.floor.s[0]! ? 1 - s : s;
    let [a, b] = [1, COLS - 1];
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (s0[m]! <= u) a = m;
      else b = m;
    }
    uv.u = a + (u - s0[a]!) / (s0[b]! - s0[a]!);
    uv.v = heightOf(k) * ROWS;
  }
  /** Everything about the place where person k lives. */
  private home(k: number): Spot {
    const { uv } = this;
    this.guess(k);
    this.seek(this.s, this.t, 1, 0, Math.min(1, (k + 0.5) / this.n), heightOf(k), 24);
    return this.mix(uv.u, uv.v, this.here);
  }

  /** Where person k is, and how large. */
  place(k: number, o: { x: number; y: number; size: number }): typeof o {
    if (this.seated) {
      const { seats } = this;
      o.x = seats[k * SEAT]!;
      o.y = seats[k * SEAT + 1]!;
      o.size = seats[k * SEAT + 2]!;
      return o;
    }
    const p = this.home(k);
    this.middle(k, p, o);
    o.size = p.body;
    return o;
  }

  private readonly back = { x: 0, y: 0 };
  /**
   * Who is seen at this point? The same search as in the shader: nine candidates round the nearest place.
   * `press` = how tight it is there, 0..1: then `edge` is that of their flesh, which is rounder the less they are pressed.
   */
  at(x: number, y: number, hit: Hit, press = -1): Hit {
    const { floor, back, uv, out } = this;
    hit.id = -1;
    const flat = floor.unbend(x, y);
    const c = floor.column(flat);
    const roof = floor.roofAt(c);
    const deep = floor.floorAt(c);
    if (press < 0 && (flat < floor.lo || flat > floor.hi || y < roof || y > deep)) return hit;
    // In a hem the sums are done from its seam.
    const inner = Math.max(floor.x[1]!, Math.min(floor.x[COLS - 1]!, flat));
    const seam = inner === flat ? x : inner + floor.bend(inner, y);
    uv.u = Math.max(1, Math.min(COLS - 1, c));
    uv.v = Math.max(0, Math.min(ROWS, ((y - roof) / (deep - roof)) * ROWS));
    this.seek(out, out, STRIDE, 1, seam, y, 6);
    const from = this.mix(uv.u, uv.v, this.there);
    back.x = x;
    back.y = y;
    for (let h = this.holeCount - 1; h >= 0; h--) if (stepBack(this.holes, h * HOLE, back) < 0) return hit;
    // Who is seen here lives there: all sums are done from there.
    let p = this.here;
    if (back.x !== x || back.y !== y) this.seek(out, out, STRIDE, 1, back.x, back.y, 6);
    p = this.mix(uv.u, uv.v, p);
    const { s, t } = p;
    const w = p.mesh;
    let [ka, kb, ta, tb] = [out[w + 12]!, out[w + 13]!, out[w + 14]!, out[w + 15]!];
    // The steps were found for the middle of the mesh; where the floor bends, one more look at them.
    for (let i = 0; i < 2; i++) {
      const [ax, ay, cx, cy] = [p.sx * ka + p.tx * ta, p.sy * ka + p.ty * ta, p.sx * kb + p.tx * tb, p.sy * kb + p.ty * tb];
      const [aa, cc] = [ax * ax + ay * ay, cx * cx + cy * cy];
      const m = Math.round((ax * cx + ay * cy) / Math.min(aa, cc));
      if (aa <= cc) [kb, tb] = [kb - m * ka, tb - m * ta];
      else [ka, ta] = [ka - m * kb, ta - m * tb];
    }
    const det0 = p.sx * p.ty - p.sy * p.tx;
    let kPix = 0;
    let tPix = 0;
    // Whoever is seen here was carried here by the wave: look where they belong.
    this.wave.x = this.wave.y = 0;
    for (let i = 0; i < 4; i++) {
      const bx = back.x - p.x - this.wave.x * p.size * p.free;
      const by = back.y - p.y - this.wave.y * p.size * p.free;
      kPix = s * this.n - 0.5 + (bx * p.ty - by * p.tx) / det0;
      tPix = t + (by * p.sx - bx * p.sy) / det0;
      if (i < 3) sway((kPix + 0.5) / this.rows, tPix * this.rows, this.cols, this.rows, this.wave);
    }
    const k0 = Math.floor(kPix);
    let dt = tPix - heightBits(k0) / U32;
    dt -= Math.round(dt);
    const det = ka * tb - kb * ta;
    let base = k0 + Math.round(((kPix - k0) * tb - dt * kb) / det) * ka + Math.round((ka * dt - ta * (kPix - k0)) / det) * kb;
    const total = Math.ceil(this.n - 1e-9);
    let best = Infinity;
    let own = -1;
    let [ox, oy] = [0, 0];
    const q = { x: 0, y: 0 };
    const { seated, seats } = this;
    const list: [number, number, number][] = [];
    // Beside a hole or a round wall the nearest may be one further on: then the search begins again round them.
    for (let look = 0; look < TRIES && (look === 0 || (seated && own >= 0 && own !== base)); look++) {
      if (own >= 0) base = own;
      best = Infinity;
      list.length = 0;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const k = base + i * ka + j * kb;
        if (k < 0 || k >= total) continue;
        if (seated) {
          q.x = seats[k * SEAT]!;
          q.y = seats[k * SEAT + 1]!;
        } else this.middle(k, p, q);
        const ex = x - q.x;
        const ey = y - q.y;
        let g = girthOf(dice(k)) * p.free * p.free;
        if (k === total - 1) g -= 0.9 * (total - this.n);
        const f = ex * ex * (1 - DOME * Math.max(-1, Math.min(1, ey / p.body))) + ey * ey - g * p.body * p.body;
        list.push([f, q.x, q.y]);
        if (f < best) {
          best = f;
          own = k;
          ox = q.x;
          oy = q.y;
        }
      }
    }
    hit.id = own;
    hit.dx = x - ox;
    hit.dy = y - oy;
    hit.size = seated && own >= 0 ? seats[own * SEAT + 2]! : p.body;
    let edge = Infinity;
    let [sum4, sum8] = [0, 0];
    const near4 = (t: number): void => {
      const u = Math.max(0, t) ** 4;
      sum4 += u;
      sum8 += u * u;
    };
    for (const [f, qx, qy] of list) if (qx !== ox || qy !== oy) {
      const l = Math.hypot(qx - ox, qy - oy);
      const d = (f - best) / (2 * l);
      edge = Math.min(edge, d);
      near4(1 - (2 * d) / l);
    }
    if (press >= 0) {
      const g = from;
      const [cT, cB] = [1 / Math.sqrt(1 + g.slopeT ** 2), 1 / Math.sqrt(1 + g.slopeB ** 2)];
      const [mx, my] = [ox - g.x, oy - g.y];
      const walls = [[g.dTop, g.dTop + (my - mx * g.slopeT) * cT], [g.dBot, g.dBot - (my - mx * g.slopeB) * cB], [g.dLeft, g.dLeft + mx], [g.dRight, g.dRight - mx]] as const;
      for (const [here, there] of walls) {
        edge = Math.min(edge, here);
        near4(Math.min(1.3, 1 - here / Math.max(there, 1e-6)));
      }
      const rho = roundness(sum4, sum8, press);
      edge = Math.min(edge, Math.hypot(hit.dx, hit.dy) * (1 / Math.max(rho, 1e-3) - 1) * 0.94);
    }
    hit.edge = edge;
    return hit;
  }

  /**
   * How many of the people aboard are to be seen? Goes to the place of each and asks who is there, or right beside it: in the
   * corners of a round bus somebody may stand behind their neighbour's nose. It does not say whom it is looking for: the search
   * begins with nothing but a point of the picture, as in the shader. Slow, for tests.
   */
  census(): { seen: number; beside: number; missing: number[] } {
    const hit: Hit = { id: 0, dx: 0, dy: 0, edge: 0, size: 0 };
    const o = { x: 0, y: 0, size: 0 };
    const total = Math.ceil(this.n - 1e-9);
    let seen = 0;
    let beside = 0;
    const missing: number[] = [];
    for (let k = 0; k < total; k++) {
      this.place(k, o);
      let found = this.at(o.x, o.y, hit).id === k;
      for (let i = 0; i < 48 && !found; i++) {
        const r = o.size * (0.08 + 0.08 * (i >> 3));
        found = this.at(o.x + r * Math.cos(i * 0.785), o.y + r * Math.sin(i * 0.785), hit).id === k;
        if (found) beside++;
      }
      if (found) seen++;
      else if (missing.length < 1000) missing.push(k);
    }
    return { seen, beside, missing };
  }
}
