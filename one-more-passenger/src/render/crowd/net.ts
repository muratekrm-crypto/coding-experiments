/**
 * The net under the crowd as it lies in this frame, and the same sums as in the shader, for the processor: where is person k, who
 * is at this point, and is everybody there? Pure: no DOM, no Pixi.
 */
import { COLS, Floor, NC, NODES, NR, ROWS } from './floor.ts';
import { HOLE, MAX_HOLES, stepAside, stepBack } from './holes.ts';
import { dice, DOME, FADE, girthOf, heightBits, heightOf, firstSteps, HOLD, jitterX, jitterY, shorten, sway, type Steps } from './order.ts';

/** Numbers per node: see `write`. */
export const STRIDE = 24;
const U32 = 2 ** 32;

interface Spot {
  x: number;
  y: number;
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
  size: number;
  /** How freely people may stand off their places: less where the floor is askew. */
  free: number;
}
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

/** No two nodes in a line come closer than this part of their distance at rest. */
const ROOM = 0.25;
/** A triangle with less than this part of its room at rest is about to fold. */
const TIGHT = 0.1;
/** Puts nodes `a`..`b` of the line that starts at `o` back in order between its two ends. `r0` = the same line at rest in `rest`. */
function unfold(p: Float64Array, rest: Float64Array, o: number, step: number, a: number, b: number, r0: number): void {
  for (let i = a + 1; i < b; i++) {
    const least = p[o + (i - 1) * step]! + ROOM * (rest[r0 + i * step]! - rest[r0 + (i - 1) * step]!);
    if (p[o + i * step]! < least) p[o + i * step] = least;
  }
  for (let i = b - 1; i > a; i--) {
    const most = p[o + (i + 1) * step]! - ROOM * (rest[r0 + (i + 1) * step]! - rest[r0 + i * step]!);
    if (p[o + i * step]! > most) p[o + i * step] = most;
  }
}

/** How far people can move at a node: whoever is wedged into a corner moves less. */
const LOOSE = new Float64Array(NODES);
for (let j = 0; j < NR; j++) for (let i = 0; i < NC; i++) {
  const a = Math.max(0, 1 - (Math.min(i, COLS - i) - 1) / 8);
  const b = Math.max(0, 1 - Math.min(j, ROWS - j) / 6);
  LOOSE[j * NC + i] = (1 - Math.min(1, a * b * 1.3)) ** 2;
}

export class Net {
  readonly floor = new Floor();
  /** How far each node is off its resting place, and how fast it goes. Written by `Flesh`. */
  readonly ux = new Float64Array(NODES);
  readonly uy = new Float64Array(NODES);
  /** Where each node is now; `qx` = the same in the flat bus. */
  readonly px = new Float64Array(NODES);
  readonly py = new Float64Array(NODES);
  readonly qx = new Float64Array(NODES);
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

  /** After `n` or the floor has changed. */
  measure(): void {
    const { area, lo, hi } = this.floor;
    this.rows = Math.max(1, Math.sqrt((this.n * area) / ((hi - lo) * (hi - lo))));
    this.cols = this.n / this.rows;
  }

  /**
   * From resting places and `u` to this frame's net. `shiver` = how far everybody trembles, at a moment `time`;
   * `wave` = where in the bus they are on their feet (0 = rear … 1 = front).
   */
  lay(shiver = 0, time = 0, wave: { at: number; high: number } | null = null): void {
    const { floor, ux, uy, dx, dy, calm } = this;
    const { x, top, bot } = floor;
    const x0 = x[1]!;
    const x1 = x[COLS - 1]!;
    for (let o = 0; o < NODES; o++) {
      dx[o] = ux[o]! * LOOSE[o]!;
      dy[o] = uy[o]! * LOOSE[o]!;
      // Whoever had to yield takes a moment to join in again.
      calm[o] = Math.min(1, calm[o]! + 0.06);
    }
    if (shiver > 0) for (let o = 0; o < NODES; o++) {
      const phase = o * 1.7 + (o % NC) * 2.3;
      dx[o]! += shiver * Math.sin(time * 71 + phase);
      dy[o]! += shiver * Math.sin(time * 59 + phase * 1.9);
    }
    if (wave && wave.high > 0) {
      for (let i = 1; i < COLS; i++) {
        const d = ((x[i]! - x0) / (x1 - x0) - wave.at) / 0.07;
        const up = wave.high * Math.exp(-d * d) * (bot[i]! - top[i]!) * 0.06;
        if (up > 0.1) for (let j = 1; j < ROWS; j++) dy[j * NC + i]! -= up * Math.sin((j / ROWS) * Math.PI) * (0.6 + (0.4 * j) / ROWS);
      }
    }
    // Nobody may vanish in a fold. Where one would form the people around it yield; and if that does not help all stay where they
    // belong, where there is room for everybody (`Floor.set` sees to that).
    this.put();
    for (let i = 0; i < 6 && this.tight(); i++) this.put();
    if (this.tight()) {
      calm.fill(0);
      this.put();
    }
  }

  private readonly dx = new Float64Array(NODES);
  private readonly dy = new Float64Array(NODES);
  /** By node: how much of its movement it may follow. */
  private readonly calm = new Float64Array(NODES).fill(1);

  /** Is some triangle about to fold? The nodes around it get calmer. */
  private tight(): boolean {
    const { px, py, calm } = this;
    const { room } = this.floor;
    let found = false;
    for (let j = 0; j < ROWS; j++) for (let i = 1, o = j * NC + 1; i < COLS - 1; i++, o++) {
      const d = o + NC;
      const ex = px[o + 1]! - px[d]!;
      const ey = py[o + 1]! - py[d]!;
      const a = (px[o]! - px[d]!) * ey - ex * (py[o]! - py[d]!);
      const b = ex * (py[d + 1]! - py[d]!) - (px[d + 1]! - px[d]!) * ey;
      if (a > room[o * 2]! * TIGHT && b > room[o * 2 + 1]! * TIGHT) continue;
      found = true;
      for (let v = Math.max(0, j - 1); v <= Math.min(ROWS, j + 2); v++) for (let u = Math.max(0, i - 1); u <= Math.min(COLS, i + 2); u++) {
        calm[v * NC + u]! *= u === i - 1 || u === i + 2 || v === j - 1 || v === j + 2 ? 0.8 : 0.5;
      }
    }
    return found;
  }

  /** Moves the nodes by `dx`, `dy`, as far as walls and neighbours allow. */
  private put(): void {
    const { floor, px, py, qx, dx, dy, calm } = this;
    const { x, top, bot, ry } = floor;
    const x0 = x[1]!;
    const x1 = x[COLS - 1]!;
    for (let o = 0; o < NODES; o += NC) for (let i = 0; i < NC; i++) {
      qx[o + i] = x[i]! + dx[o + i]! * calm[o + i]!;
      py[o + i] = ry[o + i]! + dy[o + i]! * calm[o + i]!;
    }
    // The outermost people slide along the wall and never leave it.
    const last = ROWS * NC;
    for (let i = 1; i < COLS; i++) {
      qx[i] = Math.max(x0, Math.min(x1, qx[i]!));
      qx[last + i] = Math.max(x0, Math.min(x1, qx[last + i]!));
      py[i] = floor.roofAt(floor.column(qx[i]!));
      py[last + i] = floor.floorAt(floor.column(qx[last + i]!));
    }
    for (let o = 0; o < NODES; o += NC) {
      qx[o + 1] = x0;
      qx[o + COLS - 1] = x1;
      py[o + 1] = Math.max(top[1]!, Math.min(bot[1]!, py[o + 1]!));
      py[o + COLS - 1] = Math.max(top[COLS - 1]!, Math.min(bot[COLS - 1]!, py[o + COLS - 1]!));
      qx[o] = x[0]!;
      qx[o + COLS] = x[COLS]!;
    }
    // Walls push back, but a mesh keeps some room: people live in it.
    for (let o = 0; o < NODES; o += NC) unfold(qx, x, o, 1, 1, COLS - 1, 0);
    for (let i = 1; i < COLS; i++) unfold(py, ry, i, NC, 0, ROWS, i);
    for (let o = 0; o < NODES; o += NC) {
      py[o] = py[o + 1]!;
      py[o + COLS] = py[o + COLS - 1]!;
    }
    for (let o = 0; o < NODES; o++) px[o] = qx[o]! + floor.bend(qx[o]!, py[o]!);
  }

  /** Fill `out`. `feel` = pressure, relief, cheer, - for every node. */
  write(feel: ArrayLike<number>): void {
    const { floor, px, py, qx, out, n, holes, holeCount, steps } = this;
    this.measure();
    const { x, s, slopeT, slopeB, top, bot } = floor;
    const t0 = heightOf(this.ref);
    const k0 = this.ref + 0.5;
    const mid = (NR >> 1) * NC + (NC >> 1);
    firstSteps(Math.abs((px[mid + 1]! - px[mid - 1]!) / (s[(NC >> 1) + 1]! - s[(NC >> 1) - 1]!)), ((py[mid + NC]! - py[mid - NC]!) * ROWS) / 2, n, steps);
    for (let j = 0; j < NR; j++) {
      const u = j === 0 ? 0 : NC;
      const d = j === ROWS ? 0 : NC;
      const kt = (ROWS * NC) / (u + d);
      let c = 1;
      for (let i = 1; i < COLS; i++) {
        const o = j * NC + i;
        const w = o * STRIDE;
        const il = i === 1 ? 0 : 1;
        const ir = i === COLS - 1 ? 0 : 1;
        const ks = 1 / ((s[i + ir]! - s[i - il]!) * n);
        const X = px[o]!;
        const Y = py[o]!;
        const sx = (px[o + ir]! - px[o - il]!) * ks;
        const sy = (py[o + ir]! - py[o - il]!) * ks;
        const tx = (px[o + d]! - px[o - u]!) * kt;
        const ty = (py[o + d]! - py[o - u]!) * kt;
        out[w] = X;
        out[w + 1] = Y;
        out[w + 2] = s[i]! * n - k0;
        out[w + 3] = j / ROWS - t0;
        out[w + 4] = sx;
        out[w + 5] = sy;
        out[w + 6] = tx;
        out[w + 7] = ty;
        // Between which columns of the floor it is now: they come in order.
        const q = qx[o]!;
        while (c < COLS - 2 && x[c + 1]! < q) c++;
        while (c > 1 && x[c]! > q) c--;
        const f = (q - x[c]!) / (x[c + 1]! - x[c]!);
        const a = slopeT[c]! + (slopeT[c + 1]! - slopeT[c]!) * f;
        const b = slopeB[c]! + (slopeB[c + 1]! - slopeB[c]!) * f;
        out[w + 8] = (Y - top[c]! - (top[c + 1]! - top[c]!) * f) / Math.sqrt(1 + a * a);
        out[w + 9] = (bot[c]! + (bot[c + 1]! - bot[c]!) * f - Y) / Math.sqrt(1 + b * b);
        out[w + 10] = a;
        out[w + 11] = b;
        out[w + 16] = feel[o * 4]!;
        out[w + 17] = feel[o * 4 + 1]!;
        out[w + 18] = feel[o * 4 + 2]!;
        out[w + 21] = 0;
        out[w + 22] = q - floor.lo;
        out[w + 23] = floor.hi - q;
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
      out[a] = px[o]!;
      out[b] = px[o + COLS]!;
      out[a + 21] = px[o]! - px[o + 1]!;
      out[b + 21] = px[o + COLS]! - px[o + COLS - 1]!;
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
          const ex = px[o + 1]! - px[o + NC]!;
          const ey = py[o + 1]! - py[o + NC]!;
          const r = Math.sqrt(ex * ex + ey * ey) / 2 + 3 * Math.sqrt(Math.abs(sx * ty));
          const cx = (px[o + 1]! + px[o + NC]!) / 2;
          const cy = (py[o + 1]! + py[o + NC]!) / 2;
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
  }

  // ------------------------------------------------------------------------------------------------ the shader's sums, in here

  private readonly spot: Spot = { x: 0, y: 0, sx: 0, sy: 0, tx: 0, ty: 0, dTop: 0, dBot: 0, dLeft: 0, dRight: 0, slopeT: 0, slopeB: 0, size: 0, free: 1 };
  private mesh = 0;

  /** Everything at a place given by s and t, as the graphics card mixes it from the three corners. */
  private mixAt(s: number, t: number): Spot {
    const { out, floor, spot } = this;
    const S = floor.s;
    const up = S[COLS]! > S[0]!;
    let a = 1;
    let b = COLS - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (up ? S[m]! <= s : S[m]! >= s) a = m;
      else b = m;
    }
    const fs = Math.max(0, Math.min(1, (s - S[a]!) / (S[a + 1]! - S[a]!)));
    const v = Math.max(0, Math.min(ROWS, t * ROWS));
    const j = Math.min(ROWS - 1, Math.floor(v));
    const ft = v - j;
    const o = j * NC + a;
    this.mesh = o;
    const w10 = (o + 1) * STRIDE;
    const w01 = (o + NC) * STRIDE;
    let w: number, c0: number, c1: number, c2: number;
    if (fs + ft <= 1) [w, c0, c1, c2] = [o * STRIDE, 1 - fs - ft, fs, ft];
    else [w, c0, c1, c2] = [(o + NC + 1) * STRIDE, fs + ft - 1, 1 - ft, 1 - fs];
    const q = (i: number): number => out[w + i]! * c0 + out[w10 + i]! * c1 + out[w01 + i]! * c2;
    spot.x = q(0);
    spot.y = q(1);
    spot.sx = q(4);
    spot.sy = q(5);
    spot.tx = q(6);
    spot.ty = q(7);
    spot.dTop = q(8);
    spot.dBot = q(9);
    spot.dLeft = q(22);
    spot.dRight = q(23);
    spot.slopeT = q(10);
    spot.slopeB = q(11);
    spot.free = q(20);
    spot.size = Math.sqrt(Math.abs(spot.sx * spot.ty - spot.sy * spot.tx));
    return spot;
  }

  private readonly wave = { x: 0, y: 0 };
  /** The middle of person k's cell, seen from a place `p` nearby whose `spot` is given. */
  private middle(k: number, p: Spot, s: number, t: number, o: { x: number; y: number }): void {
    const d = dice(k);
    const dk = k + 0.5 - s * this.n;
    const dt = heightOf(k) - t;
    const along = p.sx * dk;
    const loose = p.size * p.free;
    sway((k + 0.5) / this.rows, heightOf(k) * this.rows, this.cols, this.rows, this.wave);
    let x = along + p.tx * dt + (jitterX(d) + this.wave.x) * loose;
    let y = p.sy * dk + p.ty * dt + (p.slopeB - p.slopeT) * along * dt + (jitterY(d) + this.wave.y) * loose;
    const { size } = p;
    const cT = 1 / Math.sqrt(1 + p.slopeT * p.slopeT);
    const cB = 1 / Math.sqrt(1 + p.slopeB * p.slopeB);
    const hT = hold((p.dTop + (y - x * p.slopeT) * cT) / size) * size;
    const hB = hold((p.dBot - (y - x * p.slopeB) * cB) / size) * size;
    const hL = hold((p.dLeft + x) / size) * size;
    const hR = hold((p.dRight - x) / size) * size;
    x += hL - hR - hT * cT * p.slopeT + hB * cB * p.slopeB;
    y += hT * cT - hB * cB;
    o.x = p.x + x;
    o.y = p.y + y;
    for (let h = 0; h < this.holeCount; h++) stepAside(this.holes, h * HOLE, o);
  }

  /** Where person k is, and how large. */
  place(k: number, o: { x: number; y: number; size: number }): typeof o {
    const s = Math.min(1, (k + 0.5) / this.n);
    const t = heightOf(k);
    const p = this.mixAt(s, t);
    this.middle(k, p, s, t, o);
    o.size = p.size;
    return o;
  }

  private readonly back = { x: 0, y: 0 };
  /** s and t of a point on the picture. */
  private find(x: number, y: number, s: number, t: number, st: { s: number; t: number }): void {
    for (let i = 0; i < 24; i++) {
      const p = this.mixAt(s, t);
      const dx = x - p.x;
      const dy = y - p.y;
      const det = p.sx * p.ty - p.sy * p.tx;
      s = Math.max(0, Math.min(1, s + (dx * p.ty - dy * p.tx) / det / this.n));
      t = Math.max(0, Math.min(1, t + (dy * p.sx - dx * p.sy) / det));
      if (dx * dx + dy * dy < 1e-6 * p.size * p.size) break;
    }
    st.s = s;
    st.t = t;
  }

  private readonly st = { s: 0, t: 0 };
  /**
   * Who is seen at this point? The same search as in the shader: nine candidates round the nearest place. `near` helps to start.
   * `press` = how tight it is there, 0..1: then `edge` is that of their flesh, which is rounder the less they are pressed.
   */
  at(x: number, y: number, hit: Hit, near?: { s: number; t: number }, press = -1): Hit {
    const { floor, st, back } = this;
    hit.id = -1;
    const flat = floor.unbend(x, y);
    const c = floor.column(flat);
    const roof = floor.roofAt(c);
    const deep = floor.floorAt(c);
    if (!near && (flat < floor.lo || flat > floor.hi || y < roof || y > deep)) return hit;
    const ci = Math.min(COLS - 1, Math.floor(c));
    // In a hem the sums are done from its seam.
    const inner = Math.max(floor.x[1]!, Math.min(floor.x[COLS - 1]!, flat));
    const seam = inner === flat ? x : inner + floor.bend(inner, y);
    if (near) this.find(seam, y, near.s, near.t, st);
    else this.find(seam, y, floor.s[ci]! + (floor.s[ci + 1]! - floor.s[ci]!) * (c - ci), (y - roof) / (deep - roof), st);
    const { s, t } = st;
    const p = this.mixAt(s, t);
    const w = (this.mesh + 1) * STRIDE;
    let [ka, kb, ta, tb] = [this.out[w + 12]!, this.out[w + 13]!, this.out[w + 14]!, this.out[w + 15]!];
    // The steps were found for the middle of the mesh; where the floor bends, one more look at them.
    for (let i = 0; i < 2; i++) {
      const [ax, ay, cx, cy] = [p.sx * ka + p.tx * ta, p.sy * ka + p.ty * ta, p.sx * kb + p.tx * tb, p.sy * kb + p.ty * tb];
      const [aa, cc] = [ax * ax + ay * ay, cx * cx + cy * cy];
      const m = Math.round((ax * cx + ay * cy) / Math.min(aa, cc));
      if (aa <= cc) [kb, tb] = [kb - m * ka, tb - m * ta];
      else [ka, ta] = [ka - m * kb, ta - m * tb];
    }
    back.x = x;
    back.y = y;
    for (let h = this.holeCount - 1; h >= 0; h--) if (stepBack(this.holes, h * HOLE, back) < 0) return hit;
    const det0 = p.sx * p.ty - p.sy * p.tx;
    let bx = back.x - seam;
    let by = back.y - y;
    let kPix = s * this.n - 0.5 + (bx * p.ty - by * p.tx) / det0;
    let tPix = t + (by * p.sx - bx * p.sy) / det0;
    // Whoever is seen here was carried here by the wave: look where they belong.
    for (let i = 0; i < 3; i++) {
      sway((kPix + 0.5) / this.rows, tPix * this.rows, this.cols, this.rows, this.wave);
      bx = back.x - seam - this.wave.x * p.size * p.free;
      by = back.y - y - this.wave.y * p.size * p.free;
      kPix = s * this.n - 0.5 + (bx * p.ty - by * p.tx) / det0;
      tPix = t + (by * p.sx - bx * p.sy) / det0;
    }
    const k0 = Math.floor(kPix);
    let dt = tPix - heightBits(k0) / U32;
    dt -= Math.round(dt);
    const det = ka * tb - kb * ta;
    const base = k0 + Math.round(((kPix - k0) * tb - dt * kb) / det) * ka + Math.round((ka * dt - ta * (kPix - k0)) / det) * kb;
    const total = Math.ceil(this.n - 1e-9);
    let best = Infinity;
    let own = -1;
    let [ox, oy] = [0, 0];
    const q = { x: 0, y: 0 };
    const list: [number, number, number][] = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const k = base + i * ka + j * kb;
      if (k < 0 || k >= total) continue;
      this.middle(k, p, s, t, q);
      const ex = x - q.x;
      const ey = y - q.y;
      let g = girthOf(dice(k)) * p.free * p.free;
      if (k === total - 1) g -= 0.9 * (total - this.n);
      const f = ex * ex * (1 - DOME * Math.max(-1, Math.min(1, ey / p.size))) + ey * ey - g * p.size * p.size;
      list.push([f, q.x, q.y]);
      if (f < best) {
        best = f;
        own = k;
        ox = q.x;
        oy = q.y;
      }
    }
    hit.id = own;
    hit.dx = x - ox;
    hit.dy = y - oy;
    hit.size = p.size;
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
      const [cT, cB] = [1 / Math.sqrt(1 + p.slopeT ** 2), 1 / Math.sqrt(1 + p.slopeB ** 2)];
      const [mx, my] = [ox - p.x, oy - p.y];
      const walls = [[p.dTop, p.dTop + (my - mx * p.slopeT) * cT], [p.dBot, p.dBot - (my - mx * p.slopeB) * cB], [p.dLeft, p.dLeft + mx], [p.dRight, p.dRight - mx]] as const;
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
