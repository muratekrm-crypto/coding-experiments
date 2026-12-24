import { CHASSIS, DARK, LINE } from '../bus/art.ts';
import { curve, LIGHT, type InkBatch, type Pic } from '../ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../palette.ts';
import { LEATHER, TARP, THIN, type BellyArt } from './art.ts';
import { VENTS, type BellyBody, type Point, type Press, type Spot } from './body.ts';
import { clamp01, grown, hash, lerp, ramp, RING, STRAPS, SUPPORTS } from './shape.ts';

/** What the clothes need to know. */
export interface Fit {
  time: number;
  strain: number;
  ground: number;
  distance: number;
  driving: boolean;
  /** 1 = the tin has split at this moment and what comes out is new and pink … 0 = an old red belly. */
  fresh: number;
  patches: number;
  door: { open: number; heat: number; glow: number };
  /** How far each neck is open, and how hard it blows. */
  open: Float64Array;
  blow: Float64Array;
  press: Press | null;
  /** Rows of the corset that have popped, by row: 1 = gone. */
  popped: Uint8Array;
  /** The hat: middle of its lower edge, how it sits; and how far it still follows the roof as it did when it was one. */
  hat: { x: number; y: number; rot: number; i: number; half: number };
  /** How much each neck wants to be used, 0..1. */
  call: Float64Array;
  mouths: readonly Mouth[];
}

/** An opening besides the door: a slit in the skin with lips of its own. */
export interface Mouth {
  /** Place on the ring, and half its width when it is wide open, in units. */
  at: number;
  half: number;
  open: number;
  heat?: number;
  glow?: number;
}

export const ROWS = 9;
const o: Point = { x: 0, y: 0 };
const q: Point = { x: 0, y: 0 };
const root: Spot = { x: 0, y: 0, angle: 0 };
/** Seams of the rubber: place on the ring in parts of it, and how readily they give. */
export const SEAMS = [[0.018, 0.8], [0.108, 1], [0.215, 0.9], [0.322, 1], [0.402, 0.8], [0.468, 1.1], [0.845, 1], [0.905, 0.8]] as const;
/** Pieces of the old cabin: place on the ring, and whether they stay on the belly for good. */
export const PLATES = [[0.05, 1], [0.082, 0], [0.142, 0], [0.18, 0], [0.255, 0], [0.292, 0], [0.348, 1], [0.378, 0], [0.43, 0], [0.81, 0], [0.87, 0], [0.89, 1]] as const;
/** Repairs after a burst, on the window: along, down, turn, size. */
const REPAIRS = [['gingham', 0.585, 0.2, -0.16, 1], ['plaster', 0.205, 0.36, 0.5, 1.1], ['kilim', 0.815, 0.62, 0.12, 0.9], ['repair', 0.47, 0.42, -0.3, 1.3], ['patch1', 0.24, 0.74, 0.2, 1.1]] as const;

/** Everything the belly wears. No state of its own but what it may use again: positions come from the body, the rest from `Fit`. */
export class Dress {
  private readonly line: number[] = [];
  private readonly wide: number[] = [];

  constructor(private readonly body: BellyBody, private readonly art: BellyArt) {}

  /**
   * What the camera sees of the belly, in its units, and how many pixels of the screen one of them is. With a million aboard only a corner of
   * the belly is on view, and two places of the ring are as far apart as a hand is wide: there the line between them has to be round as well.
   */
  lens: { k: number; x0: number; y0: number; x1: number; y1: number } | null = null;

  /** Between skin (0) and window (1), at a place of the ring: on a round line through the places. */
  private mid(i: number, t: number, p: Point): void {
    const { skin, pane } = this.body;
    const k = Math.floor(i);
    const f = i - k;
    const b = (((k % RING) + RING) % RING) * 2;
    if (f === 0) {
      p.x = skin[b]! + (pane[b]! - skin[b]!) * t;
      p.y = skin[b + 1]! + (pane[b + 1]! - skin[b + 1]!) * t;
      return;
    }
    const all = RING * 2;
    const a = (b + all - 2) % all;
    const c = (b + 2) % all;
    const d = (b + 4) % all;
    const ff = f * f;
    const fff = ff * f;
    const [wa, wb, wc, wd] = [(-f + 2 * ff - fff) / 2, (2 - 5 * ff + 3 * fff) / 2, (f + 4 * ff - 3 * fff) / 2, (fff - ff) / 2];
    const x = skin[a]! * wa + skin[b]! * wb + skin[c]! * wc + skin[d]! * wd;
    const y = skin[a + 1]! * wa + skin[b + 1]! * wb + skin[c + 1]! * wc + skin[d + 1]! * wd;
    p.x = x + (pane[a]! * wa + pane[b]! * wb + pane[c]! * wc + pane[d]! * wd - x) * t;
    p.y = y + (pane[a + 1]! * wa + pane[b + 1]! * wb + pane[c + 1]! * wc + pane[d + 1]! * wd - y) * t;
  }

  /** Of long lines that are not on the ring: into how many times as many pieces they go when the camera is near. */
  private get finer(): number {
    return this.lens ? Math.max(1, Math.min(4, ((this.body.len[RING]! / RING) * this.lens.k) / 8)) : 1;
  }

  /** Any number that is known for every place of the ring, between two of them. */
  private between(f: ArrayLike<number>, i: number): number {
    const k = Math.floor(i);
    const a = ((k % RING) + RING) % RING;
    return f[a]! + (f[(a + 1) % RING]! - f[a]!) * (i - k);
  }

  /** From one place of the ring to another by every `step`th; and where the camera is so near that one would see corners, by more. */
  private walk(from: number, to: number, step: number, visit: (i: number) => void): void {
    const { lens } = this;
    const { skin, pane } = this.body;
    visit(from);
    let a = from;
    while (a < to) {
      let z = Math.min(to, Math.floor(a + 1e-6) + step);
      if (to - z < step * 0.1) z = to;
      if (lens) {
        const p = (((Math.floor(a) % RING) + RING) % RING) * 2;
        const q = (((Math.ceil(z) % RING) + RING) % RING) * 2;
        const [x0, x1] = [Math.min(skin[p]!, skin[q]!, pane[p]!, pane[q]!), Math.max(skin[p]!, skin[q]!, pane[p]!, pane[q]!)];
        const [y0, y1] = [Math.min(skin[p + 1]!, skin[q + 1]!, pane[p + 1]!, pane[q + 1]!), Math.max(skin[p + 1]!, skin[q + 1]!, pane[p + 1]!, pane[q + 1]!)];
        if (x1 > lens.x0 && x0 < lens.x1 && y1 > lens.y0 && y0 < lens.y1) {
          const n = Math.min(12, Math.round((Math.hypot(skin[q]! - skin[p]!, skin[q + 1]! - skin[p + 1]!) * lens.k) / 16));
          for (let e = 1; e < n; e++) visit(a + ((z - a) * e) / n);
        }
      }
      visit(z);
      a = z;
    }
  }

  // ------------------------------------------------------------------------------------------------------------ behind it all

  under(b: InkBatch, f: Fit): void {
    const { body, art } = this;
    const { pics } = art;
    const { m, cab, build } = body;
    const w = m.w;
    const ground = f.ground;
    const load = f.strain * build.fill;

    // The plank: from the cab to the tail, bent where nothing holds it up. Sideways one would see that the axle bends as well.
    const deck: number[] = [];
    const n = 26;
    const plank = 9 * m.line;
    const top = (x: number): number => Math.min(-30, body.shape.rest(x, build) * lerp(1, 0.97, load) + 6);
    for (let i = 0; i <= n; i++) {
      const x = lerp(30, -w * 0.985, i / n);
      const y = i < 3 ? lerp(cab.y + CHASSIS - 14, top(x), ramp(i / n, 0, 0.1)) : top(x);
      deck.push(x, y);
    }

    // Wheels: they roll in from behind when there is something for them to carry.
    const t = f.time;
    for (let k = 0; k < SUPPORTS.length; k++) {
      const s = SUPPORTS[k]!;
      const p = grown(build.size, s.born);
      if (p <= 0) continue;
      const home = -s.u * w;
      const x = lerp(-w * 1.12, home, 1 - (1 - p) * (1 - p));
      const r = s.r * m.wheel * (s.kind === 'bus' ? 1 : 1.12);
      const y0 = top(home) - 4;
      const squat = 1 - 0.16 * load;
      const roll = (f.distance + x) / r;
      const shake = 0.05 * load * Math.sin(t * 41 + k * 2);
      if (s.kind === 'trolley') {
        // Too small for this. They stand with their knees apart.
        const high = ground - y0 * p;
        b.pic(pics.trolley, { x, y: ground - high, rot: (k % 2 ? 1 : -1) * 0.14 * load + shake + (f.driving ? 0.06 * Math.sin(t * 23 + k) : 0), sx: (high / 98) * (1 + 0.1 * load), sy: high / 98 });
        continue;
      }
      if (s.kind === 'skate') {
        const high = Math.min(90 * m.wheel, ground - y0 * p);
        b.ribbon([x, y0, x, ground - high * 0.4], 10 * m.wheel + 4, INK);
        b.ribbon([x, y0, x, ground - high * 0.4], 10 * m.wheel - 1, PAPER, 0, 0.35);
        b.pic(pics.skate, { x, y: ground, sx: m.wheel * 1.15, sy: m.wheel * (1.15 - 0.15 * load) });
        continue;
      }
      const cy = ground - r * squat;
      // A strut, with a spring where there is room for one, and a second wheel behind that looks out by a bit.
      const back = r * 0.46;
      b.pic(s.kind === 'bus' ? pics.wheel : pics[s.kind], { x: x - back, y: cy - r * 0.1, rot: roll + 1, sx: (r / 50) * 0.94, sy: (r / 50) * 0.94 * squat });
      const cap = cy - r * squat * 0.55;
      if (s.kind === 'bus') {
        const gap = Math.max(5, cap - y0);
        b.pic(pics.spring, { x, y: y0, sx: (r / 50) * 1.1, sy: gap / 40 });
      } else {
        b.ribbon([x, y0, x, cy], r * 0.16 + 4, INK);
        b.ribbon([x, y0, x, cy], r * 0.16 - 1, PAPER, 0, 0.35);
      }
      b.pic(s.kind === 'bus' ? pics.wheel : pics[s.kind], { x, y: cy + (1 - squat) * r * 0.5, rot: roll, sx: (r / 50) * (2 - squat), sy: (r / 50) * squat });
    }
    b.ribbon(deck, plank + 4.5, INK);
    b.ribbon(deck, plank - 1, mix(SUNFLOWER, TOMATO, 0.42), 0, 0.3);
    // Exhaust, at the end of the plank.
    const [ex, ey] = [deck[n * 2]!, deck[n * 2 + 1]!];
    const big = Math.pow(m.g, 0.5);
    const chug = f.driving ? 1 : 0.3;
    for (let i = 0; i < 3; i++) {
      const u = (t * (0.5 + chug * 0.5) + i / 3) % 1;
      b.pic(pics.puff, { x: ex - (46 + u * 74 * (0.6 + chug)) * big, y: ey + (8 - u * 22) * big, rot: u * 1.2 + i, sx: (0.14 + 0.42 * u) * Math.min(1, (1 - u) * 5) * big });
    }
    b.pic(pics.exhaust, { x: ex + 14 * big, y: ey + 6 * big, rot: 0.04 * Math.sin(t * 26), sx: big });
  }

  /** The dark inside, for whatever is not covered by people. */
  dark(b: InkBatch): void {
    const { shape } = this.body;
    const { line } = this;
    line.length = 0;
    // Halfway under the frame, where nobody sees its edge; only at the door it goes nearly to the skin.
    for (let i = 0; i < RING; i += 2) {
      this.mid(i, 0.5 - 0.38 * ramp(Math.abs(i - RING * 0.96), RING * 0.07, RING * 0.03), o);
      line.push(o.x, o.y);
    }
    const top = shape.cy;
    b.area(line, DARK, (_x, y) => 0.5 * clamp01((y - top) / shape.m.h + 0.1));
  }

  // ------------------------------------------------------------------------------------------------------------------- window

  /** A tapered, see-through stroke along points. */
  private veil(b: InkBatch, p: ArrayLike<number>, w: number, color: number, alpha: number, flat = false): void {
    const n = p.length / 2;
    let last = -1;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1);
      const z = Math.min(n - 1, i + 1);
      let nx = -(p[z * 2 + 1]! - p[a * 2 + 1]!);
      let ny = p[z * 2]! - p[a * 2]!;
      const l = Math.sqrt(nx * nx + ny * ny) || 1;
      nx /= l;
      ny /= l;
      const u = i / (n - 1);
      const r = flat ? w : w * Math.sqrt(Math.max(0, Math.min(1, u * 4, (1 - u) * 4)));
      const c = b.corner(p[i * 2]! - nx * r, p[i * 2 + 1]! - ny * r, 0, 0, 0, 0, 4, color, alpha, 0, 0, 0);
      b.corner(p[i * 2]! + nx * r, p[i * 2 + 1]! + ny * r, 0, 0, 0, 0, 4, color, alpha, 0, 0, 0);
      if (last >= 0) {
        b.tri(last, last + 1, c);
        b.tri(last + 1, c + 1, c);
      }
      last = c;
    }
  }

  /** A smooth line along the edge of the window, `inset` units towards the middle of the belly. */
  private rim(i0: number, i1: number, inset: number): number[] {
    const p: number[] = [];
    const { cx, cy } = this.body.shape;
    for (let k = 0; k <= 4; k++) {
      this.mid(lerp(i0, i1, k / 4), 1, o);
      const l = Math.sqrt((cx - o.x) ** 2 + (cy - o.y) ** 2) || 1;
      p.push(o.x + ((cx - o.x) / l) * inset, o.y + ((cy - o.y) / l) * inset);
    }
    return curve(p, false, 5);
  }

  /** How far a place is from the edge of the window; < 0 outside of it. */
  private inside(x: number, y: number): number {
    const { pane, nx, ny } = this.body;
    let [best, k] = [1e12, 0];
    for (let i = 0; i < RING; i += 2) {
      const d = (pane[i * 2]! - x) ** 2 + (pane[i * 2 + 1]! - y) ** 2;
      if (d < best) [best, k] = [d, i];
    }
    return Math.sqrt(best) * Math.sign((pane[k * 2]! - x) * nx[k]! + (pane[k * 2 + 1]! - y) * ny[k]!);
  }

  glass(b: InkBatch, f: Fit): void {
    const { body } = this;
    const { m, nx, ny, build } = body;
    const s = f.strain;
    const g = m.g;
    const thin = ramp(s, 0.25, 0.95);

    // Towards the edge one looks through more rubber.
    const deep = (66 - 16 * thin) * g;
    const tint = mix(TOMATO, PINK, 0.35 + 0.4 * thin);
    let last = -1;
    this.walk(0, RING, 3, (i) => {
      const u = this.between(nx, i);
      const v = this.between(ny, i);
      const low = clamp01(-(u * LIGHT.x + v * LIGHT.y));
      this.mid(i, 1, o);
      const a = b.corner(o.x, o.y, 0, 0, 0, 0, 4, tint, 0.42 + 0.34 * low, 0, 0, 0);
      b.corner(o.x - u * deep, o.y - v * deep, 0, 0, 0, 0, 4, tint, 0, 0, 0, 0);
      if (last >= 0) {
        b.tri(last, last + 1, a);
        b.tri(last + 1, a + 1, a);
      }
      last = a;
    });

    // Every roll is round: dark after a strap, bright before the next one.
    const holds = body.shape.holds;
    const cuts: number[] = [];
    for (let j = 0; j < STRAPS.length; j++) {
      const st = STRAPS[j]!;
      const p = grown(build.size, st.born) * holds[j]!;
      if (p < 0.05) continue;
      cuts.push(body.roofAt(st.u));
      const line: number[] = [];
      const half = (st.kind === 'corset' ? 52 + 40 * s : 34) * g;
      for (let k = 0; k <= 8; k++) {
        body.strap(j, 0.04 + (0.9 * k) / 8, o);
        line.push(o.x + half, o.y);
      }
      this.veil(b, line, 20 * g * p, INK, 0.2 * p);
    }
    cuts.push(RING * 0.035, RING * 0.452);
    cuts.sort((p, r) => p - r);
    const shine = 0.5 + 0.3 * thin;
    for (let k = 0; k + 1 < cuts.length; k++) {
      const [a, z] = [cuts[k]!, cuts[k + 1]!];
      if (z - a < RING * 0.03) continue;
      this.veil(b, this.rim(lerp(a, z, 0.2), lerp(a, z, 0.6), 42 * g), (8 + 6 * thin) * g, PAPER, shine);
      this.veil(b, this.rim(lerp(a, z, 0.68), lerp(a, z, 0.76), 42 * g), (7 + 5 * thin) * g, PAPER, shine);
    }
    // The big one, down the back, and a faint one low at the front.
    this.veil(b, this.rim(RING * -0.012, RING * 0.088, 78 * g), (12 + 9 * thin) * g, PAPER, shine);
    this.veil(b, this.rim(RING * -0.034, RING * -0.022, 78 * g), (10 + 8 * thin) * g, PAPER, shine);
    this.veil(b, this.rim(RING * 0.015, RING * 0.07, 116 * g), (4 + 3 * thin) * g, PAPER, shine * 0.8);
    this.veil(b, this.rim(RING * 0.71, RING * 0.8, 44 * g), 6 * g, PINK, 0.5);

    // Stretch marks: the rubber runs away from whatever cuts into it.
    const marks = ramp(s, 0.42, 0.95);
    if (marks > 0.02) {
      for (let j = 0; j < STRAPS.length; j++) {
        const st = STRAPS[j]!;
        if (grown(build.size, st.born) * holds[j]! < 0.5) continue;
        const start = (st.kind === 'corset' ? 58 + 46 * s : 30) * g;
        for (let k = 0; k < 14; k++) {
          const side = k % 2 ? 1 : -1;
          const t = 0.09 + (0.8 * (k + 0.6 * hash(k * 3 + j))) / 14;
          body.strap(j, t, o);
          const far = (46 + 90 * hash(k * 7 + j * 3)) * g * marks * (1 + 0.8 * m.q2);
          // Near the ends of the belly there may be no window left for them.
          if ((st.u > 0.8 || st.u < 0.2) && this.inside(o.x + side * (start + far), o.y) < 12 * g) continue;
          const lift = (t - 0.5) * -0.36;
          const line: number[] = [];
          for (let e = 0; e <= 3; e++) line.push(o.x + side * (start + (far * e) / 3), o.y - lift * far * (e / 3) + (e % 2 ? 5 : -4) * g * (hash(k + j) - 0.4));
          this.veil(b, line, 5.4 * g * marks, k % 3 ? PAPER : PINK, 0.5 + 0.3 * marks);
        }
      }
    }

    // A hand in the dough: a hollow with a shiny rim.
    const p = f.press;
    const deepIn = p ? ramp(this.inside(p.x, p.y), p.r * 0.1, p.r * 0.95) * p.force : 0;
    if (p && deepIn > 0.01) {
      let prev = -1;
      for (let k = 0; k <= 28; k++) {
        const a = (k / 28) * Math.PI * 2;
        const [c, d] = [Math.cos(a), Math.sin(a)];
        const dark = clamp01(-(c * LIGHT.x + d * LIGHT.y) * -1);
        const v = b.corner(p.x + c * p.r * 0.72, p.y + d * p.r * 0.72, 0, 0, 0, 0, 4, INK, (0.14 + 0.36 * dark) * deepIn, 0, 0, 0);
        b.corner(p.x + c * p.r * 1.24, p.y + d * p.r * 1.24, 0, 0, 0, 0, 4, INK, 0, 0, 0, 0);
        if (prev >= 0) {
          b.tri(prev, prev + 1, v);
          b.tri(prev + 1, v + 1, v);
        }
        prev = v;
      }
      for (const [a0, a1, r, w, alpha] of [[0.15, 1.45, 1.2, 9, 0.85], [1.62, 1.86, 1.2, 7, 0.85], [3.5, 4.6, 1.34, 5, 0.6]] as const) {
        const line: number[] = [];
        for (let k = 0; k <= 9; k++) {
          const a = lerp(a0, a1, k / 9);
          line.push(p.x + Math.cos(a) * p.r * r, p.y + Math.sin(a) * p.r * r);
        }
        this.veil(b, line, w * g * deepIn, PAPER, alpha * deepIn);
      }
    }
  }

  // --------------------------------------------------------------------------------------------------------------------- skin

  private doorEdges(f: Fit): [number, number] {
    const d = this.body.door();
    const half = d.half * (0.16 + 0.84 * clamp01(f.door.open)) * ramp(this.body.build.fill, 0.05, 0.6);
    const up = this.body.along(d.i, half);
    const low = this.body.along(d.i, -half);
    // Upper edge just behind place 0, lower edge just before RING.
    return [up > RING / 2 ? up - RING : up, low < RING / 2 ? low + RING : low];
  }

  /** The red frame round the window, with a hole for the door. */
  skin(b: InkBatch, f: Fit): void {
    const { body } = this;
    const { nx, ny, m, shape } = body;
    const { fold } = shape;
    const s = f.strain;
    const [from, to] = this.doorEdges(f);
    const blush = 0.3 * ramp(s, 0.78, 1);
    const rubber = mix(mix(mix(TOMATO, THIN, 0.24 * ramp(s, 0.4, 0.95)), PINK, blush), PINK, 0.8 * f.fresh);
    const tarp = mix(mix(TARP, TOMATO, 0.2 + 0.3 * blush), PINK, 0.55 * f.fresh);

    let last = -1;
    const put = (i: number): void => {
      const k = ((Math.floor(i) % RING) + RING) % RING;
      const shade = clamp01(-(this.between(nx, i) * LIGHT.x + this.between(ny, i) * LIGHT.y));
      const d = this.between(fold, i) ** 2;
      const c = this.isTarp(k / RING) ? tarp : rubber;
      this.mid(i, 0, o);
      const a = b.corner(o.x, o.y, 0, 0, 0, 0, 4, c, 1, 0, clamp01(0.06 + 0.6 * shade + 0.55 * d), 0);
      this.mid(i, 0.5, o);
      b.corner(o.x, o.y, 0, 0, 0, 0, 4, c, 1, 0, clamp01(0.02 + 0.26 * shade + 0.5 * d), 0);
      this.mid(i, 1, o);
      b.corner(o.x, o.y, 0, 0, 0, 0, 4, c, 1, 0, clamp01(0.2 + 0.36 * shade + 0.3 * d), 0);
      if (last >= 0) for (let e = 0; e < 2; e++) {
        b.tri(last + e, last + e + 1, a + e);
        b.tri(last + e + 1, a + e + 1, a + e);
      }
      last = a;
    };
    this.walk(from, to, 1, put);

    // Shine on whatever looks up to the light and is not in a crease.
    let run = -1;
    for (let i = 0; i <= RING * 0.47; i++) {
      const lit = i < RING * 0.47 && fold[i]! < 0.16 && -(nx[i]! * -LIGHT.x + ny[i]! * -LIGHT.y) < -0.15;
      if (lit && run < 0) run = i;
      if (!lit && run >= 0) {
        if (i - run > 6) {
          const line: number[] = [];
          const [a, z] = [lerp(run, i, 0.12), lerp(run, i, 0.8)];
          const n = Math.max(4, Math.round((z - a) / 2));
          for (let k = 0; k <= n; k++) {
            this.mid(lerp(a, z, k / n), 0.3, o);
            line.push(o.x, o.y);
          }
          this.veil(b, line, (2.6 + 2.4 * s) * m.line, PAPER, 0.75);
        }
        run = -1;
      }
    }

    // Ink: thin on the lit side, heavy below.
    const { line, wide } = this;
    const lay = (inner: boolean, step: number, w: number, color: number, weight: number): void => {
      line.length = wide.length = 0;
      const add = (i: number): void => {
        this.mid(i, inner ? 1 : 0, o);
        line.push(o.x, o.y);
        wide.push(w * (1 + weight * (0.35 - clamp01(this.between(nx, i) * LIGHT.x + this.between(ny, i) * LIGHT.y))) * (1 + 0.14 * Math.sin(i * 0.37) * weight));
      };
      this.walk(from, to, step, add);
      b.ribbon(line, wide, color);
    };
    const L = LINE * 0.5 * m.line;
    lay(false, 1, L * 1.12, INK, 0.6);
    // The edge of the window is welded on: a bead of thicker rubber.
    lay(true, 2, L * 1.9, INK, 0.1);
    lay(true, 2, L * 0.95, mix(PINK, PAPER, 0.25 + 0.4 * s), 0);
  }

  private isTarp(u: number): boolean {
    return (u > 0.108 && u < 0.215) || (u > 0.322 && u < 0.402) || (u > 0.845 && u < 0.905);
  }

  /** Short lines from each roll into the belly, where it folds. */
  creases(b: InkBatch, f: Fit): void {
    const { body } = this;
    const { fold } = body.shape;
    const { m } = body;
    for (let i = 1; i < RING; i++) {
      const k = i % RING;
      if (fold[k]! < 0.32 || fold[k]! < fold[(k + 1) % RING]! || fold[k]! <= fold[k - 1]!) continue;
      if (k > RING * 0.54 && k < RING * 0.86) continue;
      const line: number[] = [];
      for (let e = 0; e <= 3; e++) {
        body.at(k + e * e * 0.22, 2, o, e * 0.27);
        line.push(o.x, o.y);
      }
      b.ribbon(line, [4.4, 3.4, 2.2, 0.8].map((v) => v * m.line), INK);
    }
    // A slack one has wrinkles.
    const slack = (1 - ramp(f.strain, 0.15, 0.6)) * Math.sqrt(m.q);
    if (slack > 0.05) {
      for (let k = 0; k < 9; k++) {
        const i = RING * [0.035, 0.06, 0.13, 0.2, 0.33, 0.38, 0.43, 0.93, 0.87][k]!;
        const line: number[] = [];
        for (let e = 0; e <= 4; e++) {
          body.at(i + (e - 2) * (1.4 + 1.8 * hash(k)), 0, o, 0.4 + 0.25 * hash(k * 3) + 0.07 * (e % 2) - 0.05 * (e - 2) * (e - 2));
          line.push(o.x, o.y);
        }
        b.ribbon(line, [0.5, 2.8, 3.8, 2.6, 0.5].map((v) => v * m.line * slack), INK);
      }
    }
  }

  /** Stitched seams across the frame. Under strain they gape, and one sees the thread pull. */
  seams(b: InkBatch, f: Fit): void {
    const { body } = this;
    const { m } = body;
    const open = Math.max(ramp(f.strain, 0.2, 0.97), 0.9 * f.fresh);
    const G = m.g;
    for (let k = 0; k < SEAMS.length; k++) {
      const [u, give] = SEAMS[k]!;
      const i = u * RING;
      const g = (1.5 + 17 * open * give) * G;
      const at = (ds: number, t: number): [number, number] => {
        body.at(body.along(i, ds), 0, o, t);
        return [o.x, o.y];
      };
      if (g > 3.5 * G) {
        const e = 0.55 * LINE * m.line;
        const lens = (h: number, d: number): number[] => [...at(-h * 0.4 - d, -0.02), ...at(-h * 0.95 - d, 0.3), ...at(-h - d, 0.6), ...at(-h * 0.6 - d, 1.0), ...at(h * 0.6 + d, 1.0), ...at(h + d, 0.6), ...at(h * 0.95 + d, 0.3), ...at(h * 0.4 + d, -0.02)];
        b.area(lens(g, e), INK);
        b.area(lens(g, 0), mix(PINK, PAPER, 0.25 * open), () => 0.2);
      } else b.ribbon([...at(0, 0), ...at(1, 0.5), ...at(0, 1)], 1.7 * m.line, INK);
      const n = 4;
      for (let j = 0; j < n; j++) {
        const t = (j + 0.55) / (n + 0.1);
        const reach = g + 10 * G;
        const slip = 0.05 * (j % 2 ? 1 : -1);
        // At the end the thread gives, one stitch after the other.
        const torn = open > 0.93 && hash(k * 5 + j) < (open - 0.93) * 8;
        if (torn) {
          for (const d of [-1, 1]) {
            const p = [...at(d * reach, t - slip), ...at(d * (g + 1), t), ...at(d * (g - 5 * G), t + 0.12)];
            b.ribbon(p, 2.7 * m.line, INK);
            b.ribbon(p, 1.2 * m.line, PAPER);
          }
          continue;
        }
        const p = [...at(-reach, t - slip), ...at(0, t + slip * 0.6 * (1 - open)), ...at(reach, t + slip)];
        b.ribbon(p, 3 * m.line, INK);
        b.ribbon(p, 1.45 * m.line, PAPER);
      }
    }
  }

  /** What is sewn on: plates of the old cabin, and whatever was at hand. */
  sewn(b: InkBatch, f: Fit, gone: (k: number) => boolean): void {
    const { body } = this;
    const { m, build } = body;
    const { pics } = this.art;
    const bent = (pic: Pic, i: number, sx: number, sy: number, t = 0.5): void =>
      b.bent(pic, 5, 1, (x, y, r) => {
        const k = body.along(i, x * sx);
        body.at(k, -y * sy, r, t);
      });
    for (let k = 0; k < PLATES.length; k++) {
      if (gone(k)) continue;
      const i = PLATES[k]![0] * RING;
      body.at(i, 0, o);
      body.at(i, 0, q, 1);
      const thick = Math.hypot(o.x - q.x, o.y - q.y);
      const sy = Math.min(1.1, (thick * 0.96) / 58);
      bent(pics.tin, i, 1.06, sy);
    }
    const g = m.g;
    for (const [u, name, born, k] of [[0.105, 'patch0', 1.9, 0.8], [0.385, 'patch1', 2.3, 0.85], [0.448, 'patch2', 2.6, 0.7]] as const) {
      const p = grown(build.size, born);
      if (p <= 0) continue;
      body.at(u * RING, 0, o, 0.5);
      b.pic(pics[name], { x: o.x, y: o.y, rot: body.angle(u * RING) + hash(u * 90) - 0.5, sx: g * k * p });
    }
  }

  repairs(b: InkBatch, f: Fit): void {
    const { body } = this;
    // The corner behind the cab gets the most of it.
    const p = grown(body.build.size, 2.2);
    if (p > 0) {
      body.at(RING * 0.6, 0, o, 0.55);
      b.pic(this.art.pics.gingham, { x: o.x - 10 * body.m.g, y: o.y, rot: 0.22, sx: body.m.g * 0.62 * p });
    }
    for (let k = 0; k < Math.min(REPAIRS.length, f.patches); k++) {
      const [name, u, v, turn, size] = REPAIRS[k]!;
      body.inside(u, v, o);
      b.pic(this.art.pics[name], { x: o.x, y: o.y, rot: turn, sx: body.m.g * size });
    }
  }

  // ------------------------------------------------------------------------------------------------------------------ straps

  straps(b: InkBatch, f: Fit): void {
    const { body, art } = this;
    const { m, build, shape } = body;
    const g = m.g;
    const L = LINE * 0.42 * m.line;
    const s = f.strain;
    for (let j = 0; j < STRAPS.length; j++) {
      const st = STRAPS[j]!;
      const p = grown(build.size, st.born);
      if (p <= 0) continue;
      const hold = shape.holds[j]!;
      if (st.kind === 'corset') {
        if (build.fill > 0.35) this.corset(b, f, j, p);
        continue;
      }
      if (hold < 0.5) {
        if (build.fill < 0.6) continue;
        // Snapped: two ends that have nothing left to say to each other.
        for (const [t, rot] of [[0.01, 0.35 * Math.sin(f.time * 2.3 + j)], [0.985, 0.2 * Math.sin(f.time * 2 + j)]] as const) {
          body.strap(j, t, o);
          b.pic(art.pics.tail, { x: o.x, y: o.y - (t > 0.5 ? 60 * g : 0), rot: rot + (t > 0.5 ? -0.5 : 0.25), sx: g * 1.1 });
        }
        continue;
      }
      const line: number[] = [];
      const n = Math.round(14 * this.finer);
      for (let k = 0; k <= n; k++) {
        body.strap(j, -0.004 + (1.008 * k) / n, o);
        line.push(o.x, o.y);
      }
      const w = (st.color === 2 ? 11 : 17) * g * p * (1 - 0.14 * s);
      const color = st.color === 0 ? LEATHER : st.color === 1 ? TURQUOISE : mix(PAPER, SUNFLOWER, 0.35);
      b.ribbon(line, w + L * 1.3, INK);
      b.ribbon(line, w - L * 0.4, color, 0, 0.12, 0.25);
      if (st.color === 1) b.ribbon(line, w * 0.3, SUNFLOWER);
      else {
        // Stitches along a belt, twists of a rope.
        for (let k = 0; k < 24; k++) {
          const t = (k + 0.5) / 24;
          body.strap(j, t, o);
          body.strap(j, t + 0.014, q);
          if (st.color === 0) b.ribbon([o.x - w * 0.62, o.y, q.x - w * 0.62, q.y], 1.3 * m.line, PAPER);
          else b.ribbon([o.x - w * 0.8, o.y - w * 0.5, o.x + w * 0.8, o.y + w * 0.5], 1.6 * m.line, INK);
        }
      }
      body.strap(j, st.buckle, o);
      body.strap(j, st.buckle + 0.03, q);
      const rot = Math.atan2(q.y - o.y, q.x - o.x) - Math.PI / 2 + 0.05 * ramp(s, 0.7, 1) * Math.sin(f.time * 47 + j);
      const k = g * p * (1 + 0.08 * s);
      if (st.color === 0) b.pic(art.pics.tail, { x: o.x + 14 * g, y: o.y + 22 * g, rot: rot - 0.22 - 0.1 * Math.sin(f.time * 1.7 + j), sx: k * 0.86 });
      if (st.color !== 2) b.pic(st.color === 0 ? art.pics.buckle : art.pics.ratchet, { x: o.x, y: o.y, rot, sx: k });
      else b.pic(art.pics.bow, { x: o.x, y: o.y, rot, sx: k * 0.8 });
    }
  }

  /** Two edges of tarpaulin with eyelets, and a lace that pulls them together: from here one can read how much it can still take. */
  private corset(b: InkBatch, f: Fit, j: number, p: number): void {
    const { body, art } = this;
    const { m } = body;
    // It comes with its full width, and the lace a little later.
    const g = m.g * ramp(p, 0, 0.35);
    const s = f.strain;
    const L = LINE * 0.42 * m.line;
    const gap = (t: number): number => (12 + 46 * ramp(s, 0.05, 1) * (0.4 + 0.6 * Math.sin(Math.PI * t))) * g;
    const half = 15 * g;
    const edge = (side: number, t: number, out: number, r: Point): void => {
      body.strap(j, t, r);
      r.x += side * (gap(t) + out);
    };
    for (const side of [-1, 1]) {
      const line: number[] = [];
      const n = Math.round(14 * this.finer);
      for (let k = 0; k <= n; k++) {
        edge(side, -0.004 + (1.008 * k) / n, half, o);
        line.push(o.x, o.y);
      }
      b.ribbon(line, half + L * 1.2, INK);
      b.ribbon(line, half - L * 0.4, mix(TOMATO, INK, 0.1), 0, 0.15, 0.3);
    }
    const spot = (r: number): number => 0.07 + (0.86 * r) / (ROWS - 1);
    const lace = (r0: number, r1: number, side: number): void => {
      edge(side, spot(r0), half, o);
      edge(-side, spot(r1), half, q);
      const pull = 1 - 0.3 * s;
      b.ribbon([o.x, o.y, q.x, q.y], 4.6 * m.line * pull * p, INK);
      b.ribbon([o.x, o.y, q.x, q.y], 2.4 * m.line * pull * p, PAPER);
    };
    for (let r = 0; r < ROWS - 1; r++) {
      if (f.popped[r]) {
        for (const side of [-1, 1]) {
          edge(side, spot(r), half, o);
          b.pic(art.pics.curl, { x: o.x, y: o.y, rot: (side > 0 ? 2.6 : 0.5) + 0.25 * Math.sin(f.time * 2.6 + r * 2 + side), sx: g * 0.62, sy: g * 0.62 * -side });
        }
        continue;
      }
      lace(r, r + 1, 1);
      lace(r, r + 1, -1);
    }
    for (const side of [-1, 1]) for (let r = 0; r < ROWS; r++) {
      edge(side, spot(r), half, o);
      b.disc(o.x, o.y, 7.5 * g, SUNFLOWER, 3 * g);
      b.disc(o.x, o.y, 3 * g, INK);
    }
    body.strap(j, spot(0) - 0.015, o);
    b.pic(art.pics.bow, { x: o.x, y: o.y, rot: 0.06 * Math.sin(f.time * 2.1) + 0.05 * ramp(s, 0.7, 1) * Math.sin(f.time * 51), sx: g * 0.82 * (1 + 0.1 * s), sy: g * 0.82 * (1 - 0.18 * s) });
  }

  // --------------------------------------------------------------------------------------------------------------------- band

  /** The motto, on a band of rubber round the hip. It was made for a smaller size. */
  band(b: InkBatch, f: Fit): void {
    const { body, art } = this;
    const { m } = body;
    const s = f.strain;
    const [a, z] = [body.bottomAt(lerp(0.12, 0.1, m.q)), body.bottomAt(lerp(0.88, 0.685, m.q))];
    const L = LINE * 0.4 * m.line;
    const color = mix(TOMATO, PINK, 0.25 * ramp(s, 0.75, 1) + 0.6 * f.fresh);
    const n = Math.ceil(((z - a) / 2) * this.finer);
    let last = -1;
    const [hi, lo]: [number[], number[]] = [[], []];
    for (let k = 0; k <= n; k++) {
      const i = lerp(a, z, k / n);
      this.mid(i, 0.93, o);
      this.mid(i, 0.05, q);
      hi.push(o.x, o.y);
      lo.push(q.x, q.y);
      const c = b.corner(o.x, o.y, 0, 0, 0, 0, 4, color, 1, 0, 0.04, 0);
      b.corner(q.x, q.y, 0, 0, 0, 0, 4, color, 1, 0, 0.62, 0);
      if (last >= 0) {
        b.tri(last, last + 1, c);
        b.tri(last + 1, c + 1, c);
      }
      last = c;
    }
    b.ribbon(hi, L, INK);
    b.ribbon(lo, L, INK);
    for (const p of [hi, lo]) for (let k = 0; k < p.length; k += 2) p[k + 1]! += (p === hi ? 9 : -9) * m.line;
    b.ribbon(hi, 1.7 * m.line, PAPER);
    for (const i of [a, z]) {
      this.mid(i, 0.98, o);
      this.mid(i, 0, q);
      b.ribbon([o.x, o.y, q.x, q.y], L, INK);
      for (let k = 0; k < 4; k++) {
        const t = 0.16 + 0.22 * k;
        this.mid(i - 1.2, t, o);
        this.mid(i + 1.2, t + 0.03, q);
        b.ribbon([o.x, o.y, q.x, q.y], 2.8 * m.line, INK);
        b.ribbon([o.x, o.y, q.x, q.y], 1.3 * m.line, PAPER);
      }
    }
    const all = body.len;
    const span = all[Math.floor(z)]! - all[Math.floor(a)]!;
    const mid = body.along(a, span / 2);
    const long = span * 0.485;
    const half = art.mottoWidth / 2;
    // The middle of the belly is nearest, and biggest: so are the letters there.
    const bulge = 0.12 + 0.34 * s;
    this.mid(mid, 0, o);
    this.mid(mid, 1, q);
    const room = Math.hypot(o.x - q.x, o.y - q.y);
    const tall = Math.min(0.94, (long / half) * 60 * 1.35 / room);
    b.bent(art.pics.motto, 36, 2, (x, y, r) => {
      const u = x / half;
      const v = u * (1 + bulge * (1 - u * u));
      const k = body.along(mid, -v * long);
      body.at(k, 0, r, 0.47 - (y / 60) * tall * (0.8 + 0.42 * bulge * (1 - 1.6 * u * u)));
    });
  }

  /** It is a belly, after all. At ease it is a dimple; the tighter it gets the further it comes out. */
  navel(b: InkBatch, f: Fit): void {
    const { body, art } = this;
    const { m } = body;
    if (m.q < 0.1) return;
    const out = ramp(f.strain, 0.5, 0.92);
    body.inside(0.535, 0.76, o);
    const k = m.g * ramp(m.q, 0.1, 0.4) * 0.9;
    b.pic(art.pics.navel, { x: o.x, y: o.y, rot: 0.1, sx: k * (1 + 0.16 * f.strain), sy: k * (1 + 0.05 * f.strain) });
    const wob = 0.05 * ramp(f.strain, 0.7, 1) * Math.sin(f.time * 49);
    if (out > 0.02) b.disc(o.x + 5 * k * out, o.y + 9 * k * out, 24 * k * (0.6 + 0.6 * out), INK);
    b.pic(art.pics.knob, { x: o.x + k, y: o.y + (2 - 6 * out) * k, sx: k * (0.6 + 0.75 * out + wob), sy: k * (0.42 + 0.95 * out - wob) });
  }

  /** After a burst: the straps still lie over the plank, and the lace that held it all. */
  strings(b: InkBatch, f: Fit, since: number): void {
    const { body, art } = this;
    const { m, build, shape } = body;
    const g = m.g;
    const L = LINE * 0.42 * m.line;
    // They fall, too, and swing for a while.
    const down = ramp(since, 0, 0.4);
    const swing = Math.exp(-since * 1.3) * Math.sin(since * 9);
    for (let j = 0; j < STRAPS.length; j++) {
      const st = STRAPS[j]!;
      const p = grown(build.size, st.born);
      if (p <= 0) continue;
      const x = -m.w * (st.u + st.v) * 0.5;
      const y = shape.rest(x, build) - 8 * g;
      const color = st.kind === 'corset' ? PAPER : st.color === 0 ? LEATHER : st.color === 1 ? TURQUOISE : mix(PAPER, SUNFLOWER, 0.35);
      const w = (st.kind === 'corset' ? 6 : 14) * g * p;
      const drop = Math.min(-y * 0.85, 90 * g);
      const line: number[] = [];
      for (let k = 0; k <= 12; k++) {
        const u = (k / 12) * 2 - 1;
        const r = (110 + 40 * hash(j)) * g;
        const hang = Math.max(0, Math.abs(u) - 0.45) / 0.55;
        line.push(x + r * u * (1 - 0.35 * hang) + swing * 60 * g * hang, y - (1 - hang) * 14 * g * (1 + Math.sin(u * 7 + j)) - lerp(420 * g * (1 - Math.abs(u)), 0, down) + drop * hang * hang);
      }
      b.ribbon(line, w + L * 1.3, INK);
      b.ribbon(line, w - L * 0.3, color, 0, 0.15);
      if (st.kind === 'corset') for (const e of [0, 12]) b.pic(art.pics.curl, { x: line[e * 2]!, y: line[e * 2 + 1]!, rot: 1.2 + e, sx: g * 0.8 });
    }
  }

  // ---------------------------------------------------------------------------------------------------------------------- hat

  hat(b: InkBatch, f: Fit, held: boolean): void {
    const { body, art } = this;
    const { pics } = art;
    const { hat, time: t } = f;
    const c = Math.cos(hat.rot);
    const s = Math.sin(hat.rot);
    const follow = clamp01(f.fresh * 1.6 - 0.6);
    const map = (x: number, out: number, r: Point): void => {
      const y = -out + (x * x) / 2900;
      r.x = hat.x + x * c - y * s;
      r.y = hat.y + x * s + y * c;
      if (follow > 0) {
        body.at(body.along(hat.i, x), out - 28, q);
        r.x = lerp(r.x, q.x, follow);
        r.y = lerp(r.y, q.y, follow);
      }
    };
    const half = hat.half;
    b.bent(pics.rack, 8, 1, (x, y, r) => map(x, 26 - y, r));
    // Held on by a string under the chin, as it were.
    if (body.m.q > 0.1 && held) for (const side of [-1, 1]) {
      map(side * (half - 24), 8, o);
      body.at(body.along(hat.i, side * (half + 150 * body.m.g)), -20 * body.m.g, q);
      const rope = [o.x, o.y, lerp(o.x, q.x, 0.5), lerp(o.y, q.y, 0.5) + 14 * body.m.g, q.x, q.y];
      b.ribbon(rope, 6, INK);
      b.ribbon(rope, 2.6, PAPER);
      b.disc(q.x, q.y, 13, SUNFLOWER, 5);
    }
    for (const side of [-1, 1]) {
      map(side * half, 15, o);
      map(side * (half - 10), 15, q);
      b.pic(pics.shard, { x: o.x, y: o.y, rot: Math.atan2(o.y - q.y, o.x - q.x) + Math.PI, sx: 0.8, sy: 0.6 });
    }
    const top: number[] = [];
    const low: number[] = [];
    const n = 16;
    for (let k = 0; k <= n; k++) {
      const x = lerp(-half, half, k / n);
      map(x, 15, o);
      top.push(o.x, o.y);
      map(x, 13, o);
      low.push(o.x, o.y);
    }
    const m = Math.max(1, Math.round((half * 2 - 20) / 122));
    const fit = (half * 2 - 20) / m / 120;
    for (let k = 0; k < m; k++) {
      const x0 = -half + 10 + k * 120 * fit;
      b.bent(pics.fringe, 5, 1, (x, y, r) => {
        map(x0 + x * fit, 3 - y * 0.95, r);
        r.x += Math.max(0, y - 10) * (0.12 * Math.sin(t * 2.6 + x0 + x * 0.02) + 0.12 * ramp(f.strain, 0.6, 1) * Math.sin(t * 37 + x));
      });
    }
    b.ribbon(top, 19.5, INK);
    b.ribbon(top, 11.5, TOMATO, 0, 0.12, 0.3);
    b.ribbon(low, 3, PAPER);
    for (let x = -half + 34; x < half - 20; x += 62) {
      map(x, 21, o);
      b.disc(o.x, o.y, 4.6, PAPER, 2.1, 0.2);
    }
  }

  // ------------------------------------------------------------------------------------------------------------------- holes

  /** The door: two lips that everybody has to get past. */
  door(b: InkBatch, f: Fit): void {
    for (const a of f.mouths) this.mouth(b, f, a);
    const [from, to] = this.doorEdges(f);
    this.lips(b, f, from, to, clamp01(f.door.heat), clamp01(f.door.glow), 1);
  }

  /** The skin has no hole there: the dark behind the lips is painted on it. */
  private mouth(b: InkBatch, f: Fit, a: Mouth): void {
    const { body } = this;
    const open = clamp01(a.open);
    const full = ramp(body.build.fill, 0.3, 0.8);
    if (full <= 0) return;
    const half = a.half * (0.14 + 0.86 * open) * full;
    const from = body.along(a.at, half);
    const to = body.along(a.at, -half);
    const dark: number[] = [];
    for (let e = 0; e <= 4; e++) {
      body.at(body.along(a.at, half * (1 - e / 2)), 5, o);
      dark.push(o.x, o.y);
    }
    for (let e = 4; e >= 0; e--) {
      body.at(body.along(a.at, half * (1 - e / 2)), 0, o, 1.04);
      dark.push(o.x, o.y);
    }
    b.area(dark, mix(INK, DARK, 0.5));
    this.lips(b, f, from, to, clamp01(a.heat ?? 0), clamp01(a.glow ?? 0), 0.8);
  }

  private lips(b: InkBatch, f: Fit, from: number, to: number, h: number, glow: number, size: number): void {
    const { body } = this;
    const { m } = body;
    const fat = 1 + 0.42 * h * (1 + 0.12 * Math.sin(f.time * 13)) + 0.34 * glow;
    const color = mix(mix(PINK, TOMATO, h * 0.85), SUNFLOWER, glow * 0.92);
    // A mouth with nothing behind it closes.
    const k = Math.pow(m.g, 0.84) * 17 * size * ramp(body.build.fill, 0, 0.6);
    if (k < 2) return;
    const L = LINE * 0.8 * m.line;
    for (const [i, dir] of [[from, 1], [to, -1]] as const) {
      const line: number[] = [];
      for (let e = 0; e <= 5; e++) {
        const t = e / 5;
        body.at(body.along(i, dir * k * (0.35 + 0.5 * (t - 0.35) * (t - 0.35) * 4)), lerp(k * 0.75, -k * 0.2, t), o, t);
        line.push(o.x, o.y);
      }
      const w = [0.9, 1.12, 1.05, 0.95, 0.85, 0.75].map((v) => v * k * fat);
      const [x0, y0, x1, y1] = [line[0]!, line[1]!, line[10]!, line[11]!];
      b.disc(x0, y0, w[0]! + L, INK);
      b.disc(x1, y1, w[5]! + L, INK);
      b.ribbon(line, w.map((v) => v + L), INK);
      b.disc(x0, y0, w[0]!, color, 0, 0.2, 0.3);
      b.disc(x1, y1, w[5]!, color, 0, 0.3);
      b.ribbon(line, w, color, 0, 0.2, 0.3);
      b.disc(x0 - k * 0.3, y0 - k * 0.32, k * 0.24 * (1 + glow), PAPER);
      b.disc(line[4]! - k * 0.2, line[5]! - k * 0.4, k * 0.13, PAPER);
    }
  }

  /** The necks where the air goes out. Shut they hang limp with a clothes peg on; when they blow the lips flap. */
  vents(b: InkBatch, f: Fit, onHat: boolean): void {
    const { body, art } = this;
    const under = (v: number): boolean => {
      // A pipe that comes out where the old roof lies goes straight through it.
      body.at(body.necks[v]! * RING, 0, o);
      return Math.abs(o.x - f.hat.x) < f.hat.half + 30 && o.y < f.hat.y + 60 * m.g;
    };
    const { m } = body;
    const g = m.g * 1.45 * ramp(body.build.fill, 0.3, 0.85);
    if (g < 0.1) return;
    const t = f.time;
    const L = LINE * 0.45 * m.line;
    for (let v = 0; v < VENTS.length; v++) {
      if (f.open[v]! < 0 || under(v) !== onHat) continue;
      const open = clamp01(f.open[v]!);
      const blow = clamp01(f.blow[v]!);
      body.vent(v, -8 * g, root);
      o.x = root.x;
      o.y = root.y;
      const out = root.angle;
      const flap = blow * Math.sin(t * 43 + v);
      const long = (44 + 40 * blow + 10 * open) * g;
      // Limp: it follows its own weight. Under pressure it stands.
      const down = Math.PI / 2;
      let turn = down - out;
      turn -= Math.PI * 2 * Math.round(turn / (Math.PI * 2));
      const droop = v === 4 ? 0.05 : 0.16 + (1 - blow) * open * 0.2;
      const line: number[] = [o.x, o.y];
      const n = 6;
      let [x, y] = [o.x, o.y];
      for (let e = 1; e <= n; e++) {
        const a = out + turn * droop * (e / n) * 0.9 + flap * 0.42 * (e / n) + 0.05 * Math.sin(t * 2 + v);
        x += (Math.cos(a) * long) / n;
        y += (Math.sin(a) * long) / n;
        line.push(x, y);
      }
      const end = Math.atan2(y - line[n * 2 - 1]!, x - line[n * 2 - 2]!);
      const nip = lerp(1.1, 0.85 + 0.35 * blow, open);
      const w = [33, 25, 20, 17, 16 * nip, 17 * nip, 20 * lerp(1, 1.12, open) + 4 * flap].map((e) => e * g);
      const color = mix(TOMATO, PINK, 0.35 + 0.3 * blow);
      b.ribbon(line, w.map((e) => e + L * 1.5), INK);
      b.ribbon(line, w, color, 0, 0.16, 0.32);
      // The lips.
      const [c, s] = [Math.cos(end), Math.sin(end)];
      const lip = w[6]!;
      const wob = 5 * g * blow;
      const p = [-1, -0.5, 0, 0.5, 1].flatMap((e) => {
        const bend = (1 - e * e) * 5 * g * (open > 0.4 ? 1 : -0.6) + wob * Math.sin(t * 61 + e * 5);
        return [x - s * lip * e + c * bend, y + c * lip * e + s * bend];
      });
      const fat = (6.5 + 2 * open) * g;
      for (const e of [0, 8]) b.disc(p[e]!, p[e + 1]!, fat + L * 1.3, INK);
      b.ribbon(p, fat + L * 1.3, INK);
      const lips = mix(PINK, SUNFLOWER, 0.92 * clamp01(f.call[v]!));
      for (const e of [0, 8]) b.disc(p[e]!, p[e + 1]!, fat, lips, 0, 0.2);
      b.ribbon(p, fat, lips, 0, 0.2);
      if (open > 0.3) {
        const hole = p.map((e, k) => (k % 2 ? e + s * 3 * g : e + c * 3 * g)).slice(2, 8);
        b.ribbon(hole, [2, 4.5 * open, 2].map((e) => e * g), INK);
      }
      b.disc(p[0]!, p[1]!, 2.4 * g, PAPER);
      // The cork sits in it, or hangs on its string.
      if (open < 0.12) b.pic(art.pics.cork, { x: x - c * (6 - 70 * open) * g, y: y - s * (6 - 70 * open) * g, rot: end + Math.PI / 2, sx: g * 0.82 });
      else {
        const swing = 0.3 * Math.sin(t * 3 + v) + blow * 0.5 * Math.sin(t * 17);
        const [x0, y0] = [line[4]!, line[5]!];
        const [x1, y1] = [x0 + (Math.sign(c || 1) * 46 + Math.sin(swing) * 40) * g, Math.min(y0 + 62 * g, -62 * g)];
        const cord = [x0, y0, lerp(x0, x1, 0.4) - 6 * g, lerp(y0, y1, 0.6), x1, y1];
        b.ribbon(cord, 2.6 * m.line, INK);
        b.ribbon(cord, 1.1 * m.line, PAPER);
        b.pic(art.pics.cork, { x: x1, y: y1 + 30 * g, rot: swing * 0.7, sx: g * 0.72 });
      }
      if (blow > 0.02) {
        for (let e = 0; e < 7; e++) {
          const u = (t * 2.3 + e / 7) % 1;
          const far = (26 + u * 330) * g;
          const side = Math.sin(e * 2.4 + Math.floor(t * 2.3 + e / 7)) * 60 * u * g;
          b.pic(art.pics.puff, { x: x + c * far - s * side, y: y + s * far + c * side, rot: e + u * 2, sx: (0.3 + 1.0 * u) * g * blow * Math.min(1, (1 - u) * 3) });
        }
        for (let e = -1; e <= 1; e++) {
          const a = end + e * 0.34;
          const r0 = (40 + 14 * Math.sin(t * 50 + e)) * g;
          b.ribbon([x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * (r0 + 60 * g), y + Math.sin(a) * (r0 + 60 * g)], [2.6 * m.line * blow, 0.5], INK);
        }
      }
    }
  }
}
