/**
 * Who lives where in this frame, and the same sums as in the shader, for the processor: where is person k, who is at this point, and is
 * everybody there? The net itself (`Floor`) never moves: it lies over the bus from wall to wall, and its nodes only say who is to be
 * seen there. So nothing in it can fold or tear. Three things decide it:
 *
 * 1. Everybody has their place in the order: how far along the bus, and how high.
 * 2. `Gaps`: what the holes take is not counted, so whoever would stand in one stands beside it.
 * 3. `Flesh`: how far whoever is seen here has come from their place, which is never more than what leaves neighbours neighbours.
 *
 * And in the end, if they are not too many, `Pack` gives everybody a seat of their own. Pure: no DOM, no Pixi.
 */
import { COLS, Floor, NC, NODES, NR, ROWS } from './floor.ts';
import { BEAN, BUBBLE, Gaps, HOLE, MAX_HOLES, type Bubble } from './holes.ts';
import { CALM, dice, DOME, FADE, girthOf, heightBits, heightOf, firstSteps, HOLD, jitterX, jitterY, shorten, sway, WAVES, type Steps } from './order.ts';
import { MOST, NOTE, Pack, SEAT } from './pack.ts';

/** Numbers per node: see `write`. */
export const STRIDE = 24;
const U32 = 2 ** 32;

/**
 * Up to so many people have a seat that is worked out here, one by one (`Pack`): then all pixels of a face agree on where it is to the last
 * digit, and it cannot be stretched whatever happens to the belly. Of more people that goes for those near the camera, and only while there
 * are holes; without any the graphics card does the same sums, see `seats.ts`.
 */
export const SEATS = 4096;
/** Seats in a row of their picture: a power of two. */
export const WIDE = 1024;
export { SEAT };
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
  /** Size of a cell. */
  size: number;
  /** How freely people may stand off their places: less where the floor is askew. */
  free: number;
  mesh: number;
}
const spot = (): Spot => ({ x: 0, y: 0, s: 0, t: 0, sx: 0, sy: 0, tx: 0, ty: 0, dTop: 0, dBot: 0, dLeft: 0, dRight: 0, slopeT: 0, slopeB: 0, size: 0, free: 1, mesh: 0 });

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

/** So often a pixel beside a round wall looks for whoever is nearest. */
export const TRIES = 4;
/** Nobody reaches further than this from the middle of their cell, in cells: where nobody is that near, there is a dark gap. */
export const LONG = 1.05;
/** People who are looked at for one pixel, at the most. */
export const LIST = 20;
/** A triangle has at least this part of the people that would be in it if nothing moved. */
const LEAST = 0.3;

/** What is remembered of everybody who has a seat, from frame to frame. */
interface Track {
  readonly who: Int32Array;
  count: number;
  readonly u: Float64Array;
  readonly v: Float64Array;
  readonly x: Float64Array;
  readonly y: Float64Array;
  readonly lx: Float64Array;
  readonly ly: Float64Array;
}
const track = (): Track => {
  const f = (): Float64Array => new Float64Array(MOST);
  return { who: new Int32Array(MOST), count: 0, u: f(), v: f(), x: f(), y: f(), lx: f(), ly: f() };
};
const LABEL = { s: 0, t: 0 };

export class Net {
  readonly floor = new Floor();
  /** How far whoever is seen at a node has come from their place, in units. Written by `Flesh`. */
  readonly ux = new Float64Array(NODES);
  readonly uy = new Float64Array(NODES);
  /** Who is seen at each node: s and t. */
  readonly s = new Float64Array(NODES);
  readonly t = new Float64Array(NODES);
  /** Everything the shader gets, node by node. */
  readonly out = new Float32Array(NODES * STRIDE);
  /** What is in the way of people, and what that does to each column. */
  readonly holes = new Float32Array(MAX_HOLES * HOLE);
  holeCount = 0;
  readonly gaps = new Gaps();
  /** People aboard; the fraction is the newest one squeezing in. */
  n = 1;
  /** All numbers in `out` are relative to this person, so that the millionth is drawn as sharply as the first. */
  ref = 0;
  /** The bus in cells: across, and from roof to floor. */
  cols = 1;
  rows = 1;
  private readonly steps: Steps = { ka: 1, kb: 1, ta: 0, tb: 0 };
  /** Everybody, or those near the camera; and whether they have a seat. */
  readonly pack = new Pack();
  seated = false;
  /** What the camera sees, in units of the bus: only needed for more people than can have a seat. Null: all of it. */
  window: { x0: number; y0: number; x1: number; y1: number } | null = null;
  /** Of everybody who has a seat: their place in the net, to begin with in the next frame; where they were told to go; how far they still are from there. */
  private now = track();
  private was = track();
  /** How large everybody was in the last frame, and whether somebody is still on their way. */
  private before = 0;
  private late = false;

  /** What is in the way of people: air, and beans that somebody else draws. Before `lay`. */
  dig(bubbles: readonly Bubble[], beans: readonly Bubble[]): void {
    const { holes } = this;
    let c = 0;
    const put = (b: Bubble, kind: number): void => {
      if (c === MAX_HOLES || !(b.r > 0.5)) return;
      const o = c++ * HOLE;
      [holes[o], holes[o + 1], holes[o + 2], holes[o + 6], holes[o + 7]] = [b.x, b.y, b.r, kind, b.seed ?? 0];
    };
    for (const b of bubbles) put(b, BUBBLE);
    for (const b of beans) put(b, BEAN);
    this.holeCount = c;
  }

  /** After `n` or the floor has changed. */
  measure(): void {
    const { area, lo, hi } = this.floor;
    this.rows = Math.max(1, Math.sqrt((this.n * area) / ((hi - lo) * (hi - lo))));
    this.cols = this.n / this.rows;
  }

  private readonly s0 = new Float64Array(NC);
  private readonly dx = new Float64Array(NODES);
  private readonly dy = new Float64Array(NODES);

  /**
   * Who is seen where in this frame. `shiver` = how far everybody trembles, at a moment `time`; `wave` = where in the bus they are on their
   * feet (0 = rear … 1 = front).
   */
  lay(shiver = 0, time = 0, wave: { at: number; high: number } | null = null): void {
    const { floor, ux, uy, dx, dy, s0 } = this;
    const { wide, high } = floor;
    s0.set(floor.left);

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
    for (let i = 0; i < 8 && !(this.whole = this.name(k)); i++) {
      k = i < 6 ? k * 0.72 : 0;
      this.lessened++;
    }
    this.measure();
    this.gaps.set(this.holes, this.holeCount, this.label, Math.sqrt(floor.area / this.n), this.cols, this.rows);
  }
  /** Nobody is lost in a fold: true after every `lay`. And how often movement had to be cut for that, all in all. */
  whole = true;
  lessened = 0;

  /** Writes s and t, with `k` of all movement. False: somebody would be too close to somebody else. */
  private name(k: number): boolean {
    const { floor, dx, dy, s, t, s0 } = this;
    const { left } = floor;
    const kx = k / floor.wide;
    const ky = k / floor.high;
    const back = floor.s[COLS]! < floor.s[0]!;
    for (let j = 0, o = 0; j < NR; j++) for (let i = 0; i < NC; i++, o++) {
      const u = s0[i]! - dx[o]! * kx;
      s[o] = back ? 1 - u : u;
      t[o] = j / ROWS - dy[o]! * ky;
    }
    const sign = back ? -1 : 1;
    for (let j = 0; j < ROWS; j++) for (let i = 1, o = j * NC + 1; i < COLS - 1; i++, o++) {
      const d = o + NC;
      const ex = s[o + 1]! - s[d]!;
      const ey = t[o + 1]! - t[d]!;
      const a = ((s[o]! - s[d]!) * ey - ex * (t[o]! - t[d]!)) * sign;
      const b = (ex * (t[d + 1]! - t[d]!) - (s[d + 1]! - s[d]!) * ey) * sign;
      const least = k <= 0 ? 0 : (LEAST * (left[i + 1]! - left[i]!)) / ROWS;
      // Wound as they are the one is above zero and the other as well, or the triangle is inside out.
      if (a < least || b < least) return false;
    }
    return true;
  }

  /** Who would be seen at a place if there were no holes: their s and t. */
  private readonly label = (x: number, y: number, o: { s: number; t: number }): void => {
    const { floor, s, t } = this;
    const u = floor.column(floor.unbend(x, y));
    const roof = floor.roofAt(u);
    const { a, b, c, wa, wb, wc } = this.corners(u, Math.max(0, Math.min(1, (y - roof) / (floor.floorAt(u) - roof))) * ROWS);
    o.s = s[a]! * wa + s[b]! * wb + s[c]! * wc;
    o.t = t[a]! * wa + t[b]! * wb + t[c]! * wc;
  };

  /** Fill `out`. `feel` = pressure, relief, cheer, - for every node. */
  write(feel: ArrayLike<number>): void {
    const { floor, s, t, out, n, steps } = this;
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
    // What is the same all over a mesh goes to its upper right corner.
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
      }
    }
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

  /** By node, for `sit`: size of a cell, how far people may stand off, and how many cells it is to a wall. */
  private readonly near = new Float64Array(NODES * 3);
  /** Which people the camera can see at the most: from … to, and between which heights (labels, 0..1). False: too many. */
  private readonly range = { from: 0, to: 0, top: 0, low: 1 };
  private choose(total: number): boolean {
    const { range, window, floor, gaps, rows, cols } = this;
    range.from = 0;
    range.to = total;
    range.top = 0;
    range.low = 1;
    if (total <= SEATS && !window) return true;
    if (window) {
      const { box } = floor;
      const [x0, x1] = [Math.max(window.x0, box.x0), Math.min(window.x1, box.x1)];
      const [y0, y1] = [Math.max(window.y0, box.y0), Math.min(window.y1, box.y1)];
      if (x0 >= x1 || y0 >= y1) return (range.to = 0) === 0;
      let [s0, s1, t0, t1] = [1, 0, 1, 0];
      const o = { s: 0, t: 0 };
      for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) {
        this.label(x0 + ((x1 - x0) * i) / 8, y0 + ((y1 - y0) * j) / 8, o);
        s0 = Math.min(s0, o.s);
        s1 = Math.max(s1, o.s);
        t0 = Math.min(t0, o.t);
        t1 = Math.max(t1, o.t);
      }
      range.from = Math.max(0, Math.floor(gaps.belongs(s0 - 3 / cols) * this.n));
      range.to = Math.min(total, Math.ceil(gaps.belongs(s1 + 3 / cols) * this.n));
      range.top = t0 - 3 / rows;
      range.low = t1 + 3 / rows;
    }
    // Counted a little low: whoever stands where holes are does not stand there.
    return (range.to - range.from) * (Math.min(1, range.low) - Math.max(0, range.top)) * 0.8 < MOST;
  }

  /** Everybody to their seat, if there are few enough, or if there is something in their way. After `write`. `dt` = seconds since the last time; 0: at once. */
  sit(dt = 0): void {
    const total = Math.ceil(this.n - 1e-9);
    const { pack, floor, n, rows, cols, gaps, holes, holeCount, uv, here, o, near, out, s, t, range } = this;
    this.seated = (total <= SEATS || holeCount > 0 || this.late) && this.choose(total);
    const { was, now } = this;
    this.now = was;
    this.was = now;
    was.count = 0;
    if (!this.seated) return;
    const { rx, ry } = floor;
    for (let i = 0, w = 0, q = 0; i < NODES; i++, w += STRIDE, q += 3) {
      const size = Math.sqrt(Math.abs(out[w + 4]! * out[w + 7]! - out[w + 5]! * out[w + 6]!));
      near[q] = size;
      near[q + 1] = size * out[w + 20]!;
      near[q + 2] = Math.min(out[w + 8]!, out[w + 9]!, out[w + 22]!, out[w + 23]!) / size;
    }
    const [A, B, C, D] = WAVES;
    const calm = (d: number): number => (d <= 0 ? 0 : d >= CALM ? 1 : d / CALM);
    // With holes there is less room for everybody.
    const tight = Math.sqrt(gaps.share);
    const cell = Math.sqrt(floor.area / n) * tight;
    // Somebody who has to go round a bubble goes there, and does not appear there. In a new bus nobody is on their way.
    const same = dt > 0 && Math.abs(this.before / cell - 1) < 0.12;
    this.before = cell;
    const wander = same && (holeCount > 0 || this.late);
    // A bubble rises through a large crowd as fast as through a small one, and there that is more heads in a second.
    const step = cell * Math.min(45, Math.max(24, 0.25 * Math.sqrt(n))) * dt;
    const fade = Math.pow(2, -dt / 0.045);
    let late = false;
    const label = LABEL;
    const [from, to] = [range.from, range.to];
    let c = 0;
    for (let k = from, old = 0; k < to; k++) {
      const high = k < SEATS ? HEIGHTS[k]! : heightOf(k);
      gaps.aside(k + 0.5 < n ? (k + 0.5) / n : 1, high, label);
      const ps = label.s;
      const pt = label.t;
      if (pt < range.top || pt > range.low) continue;
      if (c === MOST) {
        this.seated = false;
        return;
      }
      const i = c++;
      while (old < now.count && now.who[old]! < k) old++;
      const known = old < now.count && now.who[old] === k;
      let u: number, v: number;
      if (known) {
        u = now.u[old]!;
        v = now.v[old]!;
      } else {
        this.guess(ps, pt);
        u = uv.u;
        v = uv.v;
      }
      let a = 0, b = 0, d = 0, wa = 0, wb = 0, wd = 0;
      // From triangle to triangle, as `seek` does.
      for (let looks = 0; ; looks++) {
        const ci = u < COLS - 1 ? u | 0 : COLS - 2;
        const cj = v < ROWS ? v | 0 : ROWS - 1;
        const f = u - ci;
        const g = v - cj;
        b = cj * NC + ci + 1;
        d = b + NC - 1;
        let ux: number, uy: number, vx: number, vy: number;
        if (f + g <= 1) {
          a = b - 1;
          wa = 1 - f - g;
          wb = f;
          wd = g;
          ux = s[b]! - s[a]!;
          uy = t[b]! - t[a]!;
          vx = s[d]! - s[a]!;
          vy = t[d]! - t[a]!;
        } else {
          a = d + 1;
          wa = f + g - 1;
          wb = 1 - g;
          wd = 1 - f;
          ux = s[a]! - s[d]!;
          uy = t[a]! - t[d]!;
          vx = s[a]! - s[b]!;
          vy = t[a]! - t[b]!;
        }
        const dx = ps - s[a]! * wa - s[b]! * wb - s[d]! * wd;
        const dy = pt - t[a]! * wa - t[b]! * wb - t[d]! * wd;
        if (Math.abs(dx) * n < 1e-3 && Math.abs(dy) * rows < 1e-4) break;
        if (looks > 14) {
          // To and fro between two triangles, for ever: that happens to those who were far away before, as after a burst.
          if (looks > 15) break;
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
      const na = a * 3;
      const nb = b * 3;
      const nd = d * 3;
      const size = near[na]! * wa + near[nb]! * wb + near[nd]! * wd;
      const loose = near[na + 1]! * wa + near[nb + 1]! * wb + near[nd + 1]! * wd;
      const much = gaps.stir(ps);
      pack.walled[i] = 0;
      if (near[na + 2]! * wa + near[nb + 2]! * wb + near[nd + 2]! * wd < 4.5) {
        this.mix(u, v, here);
        o.x = here.x;
        o.y = here.y;
        this.stand(k, high, here, o);
        if (much > 0) {
          pack.walled[i] = 1;
          const { notes } = pack;
          const q = i * NOTE;
          notes[q] = here.x;
          notes[q + 1] = here.y;
          notes[q + 2] = here.dTop;
          notes[q + 3] = here.dBot;
          notes[q + 4] = here.dLeft;
          notes[q + 5] = here.dRight;
          notes[q + 6] = here.slopeT;
          notes[q + 7] = here.slopeB;
        }
      } else {
        const known = k < SEATS;
        const die = known ? 0 : dice(k);
        const x = (k + 0.5) / rows;
        const y = high * rows;
        const w = calm(x < cols - x ? x : cols - x) * calm(y < rows - y ? y : rows - y);
        o.x = rx[a]! * wa + rx[b]! * wb + rx[d]! * wd + loose * ((known ? OFF_X[k]! : jitterX(die)) + w * (A[3] * sine(A[0] * x + A[1] * y + A[2]) + B[3] * sine(B[0] * x + B[1] * y + B[2])));
        o.y = ry[a]! * wa + ry[b]! * wb + ry[d]! * wd + loose * ((known ? OFF_Y[k]! : jitterY(die)) + w * (C[3] * sine(C[0] * x + C[1] * y + C[2]) + D[3] * sine(D[0] * x + D[1] * y + D[2])));
      }
      let lx = 0;
      let ly = 0;
      if (wander && known) {
        lx = now.lx[old]!;
        ly = now.ly[old]!;
        const mx = o.x - now.x[old]!;
        const my = o.y - now.y[old]!;
        const far = Math.sqrt(mx * mx + my * my);
        if (far > step) {
          lx -= mx * (1 - step / far);
          ly -= my * (1 - step / far);
        }
        lx *= fade;
        ly *= fade;
        if (lx * lx + ly * ly < 1e-4 * cell * cell) lx = ly = 0;
        else late = true;
      }
      was.who[i] = pack.who[i] = k;
      was.u[i] = u;
      was.v[i] = v;
      was.x[i] = o.x;
      was.y[i] = o.y;
      was.lx[i] = lx;
      was.ly[i] = ly;
      pack.x[i] = o.x + lx;
      pack.y[i] = o.y + ly;
      pack.size[i] = size * tight;
      pack.stir[i] = much;
    }
    this.late = late;
    pack.count = was.count = c;
    const { box } = floor;
    const { window } = this;
    if (c === 0) pack.over(box.x0, box.y0, box.x0 + cell, box.y0 + cell, cell);
    else if (window) pack.over(Math.max(window.x0, box.x0), Math.max(window.y0, box.y0), Math.min(window.x1, box.x1), Math.min(window.y1, box.y1), cell);
    else pack.over(box.x0, box.y0, box.x1, box.y1, cell);
    pack.settle(holes, holeCount, cell);
    pack.list(holes, holeCount);
  }

  // ------------------------------------------------------------------------------------------------ the shader's sums, in here

  /** The triangle of a place in the net, given as column and row: its corners, and how much of each. */
  private readonly tri = { a: 0, b: 0, c: 0, wa: 0, wb: 0, wc: 0 };
  private corners(u: number, v: number): typeof this.tri {
    const { tri } = this;
    const i = Math.max(1, Math.min(COLS - 2, Math.floor(u)));
    const j = Math.max(0, Math.min(ROWS - 1, Math.floor(v)));
    const f = u - i;
    const g = v - j;
    const o = j * NC + i;
    tri.b = o + 1;
    tri.c = o + NC;
    const low = f + g > 1;
    tri.a = low ? o + NC + 1 : o;
    tri.wa = low ? f + g - 1 : 1 - f - g;
    tri.wb = low ? 1 - g : f;
    tri.wc = low ? 1 - f : g;
    return tri;
  }
  private mix(u: number, v: number, p: Spot): Spot {
    const { a, b, c, wa, wb, wc } = this.corners(u, v);
    const { out, s, t } = this;
    const [i, j, k] = [a * STRIDE, b * STRIDE, c * STRIDE];
    const q = (o: number): number => out[i + o]! * wa + out[j + o]! * wb + out[k + o]! * wc;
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
  /** Person k has come to `o`, near the place `p`: they stand a little askew, and off the wall. */
  private stand(k: number, high: number, p: Spot, o: { x: number; y: number }): void {
    const known = k < SEATS;
    const d = known ? 0 : dice(k);
    const { size } = p;
    const loose = size * p.free;
    sway((k + 0.5) / this.rows, high * this.rows, this.cols, this.rows, this.wave);
    let x = o.x - p.x + ((known ? OFF_X[k]! : jitterX(d)) + this.wave.x) * loose;
    let y = o.y - p.y + ((known ? OFF_Y[k]! : jitterY(d)) + this.wave.y) * loose;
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
  }

  private readonly here = spot();
  private readonly there = spot();
  private readonly o = { x: 0, y: 0 };
  /** Sets `uv` to about where this label is: nobody is far from where they would be if nothing moved. */
  private guess(s: number, t: number): void {
    const { uv, s0 } = this;
    const u = this.floor.s[COLS]! < this.floor.s[0]! ? 1 - s : s;
    let [a, b] = [1, COLS - 1];
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (s0[m]! <= u) a = m;
      else b = m;
    }
    uv.u = a + (u - s0[a]!) / (s0[b]! - s0[a]!);
    uv.v = t * ROWS;
  }
  /** Sends person k from `uv`, which is somewhere near, to where they stand if nobody pushes them; the numbers of that place are in `here`. */
  private home(k: number, o: { x: number; y: number }): void {
    const { uv, here } = this;
    const high = k < SEATS ? HEIGHTS[k]! : heightOf(k);
    this.gaps.aside(Math.min(1, (k + 0.5) / this.n), high, LABEL);
    this.seek(this.s, this.t, 1, 0, LABEL.s, LABEL.t, 24);
    this.mix(uv.u, uv.v, here);
    o.x = here.x;
    o.y = here.y;
    this.stand(k, high, here, o);
  }

  /** Where person k is, and how large. */
  place(k: number, o: { x: number; y: number; size: number }): typeof o {
    const { pack } = this;
    const seat = this.seated ? pack.find(k) : -1;
    if (seat >= 0) {
      o.x = pack.x[seat]!;
      o.y = pack.y[seat]!;
      o.size = pack.size[seat]!;
      return o;
    }
    this.gaps.aside(Math.min(1, (k + 0.5) / this.n), heightOf(k), LABEL);
    this.guess(LABEL.s, LABEL.t);
    this.home(k, o);
    o.size = this.here.size * Math.sqrt(this.gaps.share);
    return o;
  }

  /** Everybody who might be at a place: who, where, how large, and how near they are as heads go. */
  private readonly near9 = { count: 0, who: new Int32Array(LIST), x: new Float64Array(LIST), y: new Float64Array(LIST), size: new Float64Array(LIST), f: new Float64Array(LIST) };
  private weigh(x: number, y: number, k: number, qx: number, qy: number, size: number, free: number): number {
    const { near9 } = this;
    const i = near9.count;
    if (i === LIST) return Infinity;
    near9.count++;
    const total = Math.ceil(this.n - 1e-9);
    const ex = x - qx;
    const ey = y - qy;
    let g = girthOf(dice(k)) * free * free;
    if (k === total - 1) g -= 0.9 * (total - this.n);
    near9.who[i] = k;
    near9.x[i] = qx;
    near9.y[i] = qy;
    near9.size[i] = size;
    return (near9.f[i] = ex * ex * (1 - DOME * Math.max(-1, Math.min(1, ey / size))) + ey * ey - g * size * size);
  }

  /** Without seats: nine people round the nearest place in the order. Returns the nearest of them. */
  private ask(x: number, y: number, seam: number): number {
    const { uv, out, near9 } = this;
    this.seek(out, out, STRIDE, 1, seam, y, 6);
    const p = this.mix(uv.u, uv.v, this.there);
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
      const bx = x - p.x - this.wave.x * p.size * p.free;
      const by = y - p.y - this.wave.y * p.size * p.free;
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
    const q = { x: 0, y: 0 };
    let me = -1;
    // Beside a round wall the nearest may be one further on: then the search begins again round them.
    for (let look = 0; look < TRIES && (look === 0 || (me >= 0 && near9.who[me] !== base)); look++) {
      if (me >= 0) base = near9.who[me]!;
      near9.count = 0;
      me = -1;
      let best = Infinity;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const k = base + i * ka + j * kb;
        if (k < 0 || k >= total) continue;
        this.home(k, q);
        const f = this.weigh(x, y, k, q.x, q.y, p.size, p.free);
        if (f < best) [best, me] = [f, near9.count - 1];
      }
    }
    return me;
  }

  /**
   * Who is seen at this point? The same search as in the shader. Without seats that is slow, for tests.
   * `press` = how tight it is there, 0..1: then `edge` is that of their flesh, which is rounder the less they are pressed.
   */
  at(x: number, y: number, hit: Hit, press = -1): Hit {
    const { floor, uv, near9, holes, holeCount, pack } = this;
    hit.id = -1;
    const flat = floor.unbend(x, y);
    const c = floor.column(flat);
    const roof = floor.roofAt(c);
    const deep = floor.floorAt(c);
    if (press < 0 && (flat < floor.lo || flat > floor.hi || y < roof || y > deep)) return hit;
    let air = Infinity;
    let hole = 0;
    for (let h = 0; h < holeCount; h++) {
      const o = h * HOLE;
      const d = Math.sqrt((x - holes[o]!) ** 2 + (y - holes[o + 1]!) ** 2) - holes[o + 2]!;
      if (d < air) [air, hole] = [d, o];
    }
    if (air < 0) return hit;
    // In a hem the sums are done from its seam.
    const inner = Math.max(floor.x[1]!, Math.min(floor.x[COLS - 1]!, flat));
    const seam = inner === flat ? x : inner + floor.bend(inner, y);
    uv.u = Math.max(1, Math.min(COLS - 1, c));
    uv.v = Math.max(0, Math.min(ROWS, ((y - roof) / (deep - roof)) * ROWS));
    near9.count = 0;
    let me = -1;
    if (this.seated) {
      const { sorted } = pack;
      let best = Infinity;
      pack.go(x, y);
      for (let row = 0; row < 3; row++) for (let i = pack.first(row) * SEAT, end = i + pack.length(row) * SEAT; i < end; i += SEAT) {
        const f = this.weigh(x, y, sorted[i + 3]!, sorted[i]!, sorted[i + 1]!, sorted[i + 2]!, 1);
        if (f < best) [best, me] = [f, near9.count - 1];
      }
    } else me = this.ask(x, y, seam);
    if (me < 0) return hit;
    const [ox, oy, best] = [near9.x[me]!, near9.y[me]!, near9.f[me]!];
    hit.id = near9.who[me]!;
    hit.dx = x - ox;
    hit.dy = y - oy;
    hit.size = near9.size[me]!;
    // Where nobody is near there is nobody.
    let edge = LONG * hit.size - Math.hypot(hit.dx, hit.dy);
    let [sum4, sum8] = [0, 0];
    const near4 = (t: number): void => {
      const u = Math.max(0, t) ** 4;
      sum4 += u;
      sum8 += u * u;
    };
    for (let i = 0; i < near9.count; i++) if (i !== me) {
      const l = Math.hypot(near9.x[i]! - ox, near9.y[i]! - oy) + 1e-9;
      const d = (near9.f[i]! - best) / (2 * l);
      edge = Math.min(edge, d);
      near4(1 - (2 * d) / l);
    }
    if (press >= 0) {
      if (this.seated) this.seek(this.out, this.out, STRIDE, 1, seam, y, 6);
      const g = this.seated ? this.mix(uv.u, uv.v, this.there) : this.there;
      const [cT, cB] = [1 / Math.sqrt(1 + g.slopeT ** 2), 1 / Math.sqrt(1 + g.slopeB ** 2)];
      const [mx, my] = [ox - g.x, oy - g.y];
      const walls = [[g.dTop, g.dTop + (my - mx * g.slopeT) * cT], [g.dBot, g.dBot - (my - mx * g.slopeB) * cB], [g.dLeft, g.dLeft + mx], [g.dRight, g.dRight - mx]];
      if (air < Infinity) walls.push([air, Math.hypot(ox - holes[hole]!, oy - holes[hole + 1]!) - holes[hole + 2]!]);
      for (const [here, there] of walls as [number, number][]) {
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
