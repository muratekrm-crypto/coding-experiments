/**
 * What the belly looks like when nothing moves: a sack of rubber, heavy at the rear, tied up with belts like a roast, that rests on a
 * plank with wheels and leans over a cab that never grows. Pure: no DOM, no Pixi.
 *
 * Units are those of the bus. x = 0 is the joint of the cab, to the rear is negative; y = 0 is the street, up is negative. The outline
 * is a ring of `RING` places, clockwise on the screen from the rearmost one: roof at a quarter, cab at half, street at three quarters.
 * Place number k is always the same piece of rubber, whatever the size.
 */
export const RING = 288;
/** Roof of the cab above the street: the measure of all things. */
export const CAB_TALL = 585;
/** Size of the tin cabin when a hundred are in it, and of the belly at the end of Act II and with everybody in. */
export const SIZE = { tin: 1.43, dough: 3.5, all: 30 } as const;
/** Floor of the bus above the street with empty springs. */
export const FLOOR = 196;

export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const ramp = (x: number, a: number, b: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const hash = (n: number): number => {
  const x = Math.sin(n * 127.1 + 3.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Height of the belly in cabs for so many people: as it should look; the rules may ask for more or less. */
export function sizeFor(people: number): number {
  const n = Math.max(1, people);
  const k = n < 2000 ? Math.log(SIZE.dough / SIZE.tin) / Math.log(20) : Math.log(SIZE.all / SIZE.dough) / Math.log(500);
  return Math.max(1, SIZE.dough * Math.pow(n / 2000, k));
}

/** Something that goes round the belly at a place 0 = cab … 1 = rear, from a certain size on. */
export interface Strap {
  /** Where it crosses the roof and the bottom. */
  u: number;
  v: number;
  born: number;
  kind: 'belt' | 'corset';
  /** Where the buckle sits, 0 = roof … 1 = street. */
  buckle: number;
  color: 0 | 1 | 2;
}
export const STRAPS: readonly Strap[] = [
  { u: 0.7, v: 0.735, born: 1.15, kind: 'belt', buckle: 0.68, color: 0 },
  { u: 0.36, v: 0.35, born: 1.55, kind: 'corset', buckle: 0.5, color: 0 },
  { u: 0.105, v: 0.085, born: 2.2, kind: 'belt', buckle: 0.5, color: 1 },
  { u: 0.53, v: 0.55, born: 5.4, kind: 'belt', buckle: 0.58, color: 2 },
  { u: 0.88, v: 0.905, born: 6.5, kind: 'belt', buckle: 0.52, color: 0 },
  { u: 0.225, v: 0.215, born: 9, kind: 'belt', buckle: 0.66, color: 1 },
  { u: 0.62, v: 0.645, born: 14, kind: 'belt', buckle: 0.45, color: 2 },
  { u: 0.79, v: 0.82, born: 17, kind: 'belt', buckle: 0.62, color: 1 },
  { u: 0.445, v: 0.45, born: 21, kind: 'belt', buckle: 0.4, color: 0 },
];
/** How far a thing that is born at a certain size has come, 0..1. */
export const grown = (size: number, born: number): number => ramp(Math.log(size), Math.log(born), Math.log(born * 1.22));

/** Wheels: what the garage had left. `u` as for straps; `r` is their radius in Act II. */
export interface Support {
  u: number;
  born: number;
  kind: 'bus' | 'trolley' | 'pram' | 'skate' | 'tractor';
  r: number;
}
export const SUPPORTS: readonly Support[] = [
  { u: 0.74, born: 0.5, kind: 'bus', r: 50 },
  { u: 0.42, born: 1.6, kind: 'trolley', r: 30 },
  { u: 0.655, born: 2.0, kind: 'bus', r: 50 },
  { u: 0.17, born: 2.2, kind: 'pram', r: 62 },
  { u: 0.87, born: 2.6, kind: 'trolley', r: 30 },
  { u: 0.3, born: 2.8, kind: 'skate', r: 24 },
  { u: 0.53, born: 4.6, kind: 'pram', r: 58 },
  { u: 0.36, born: 5.5, kind: 'bus', r: 50 },
  { u: 0.8, born: 6.5, kind: 'tractor', r: 96 },
  { u: 0.24, born: 7.5, kind: 'bus', r: 50 },
  { u: 0.6, born: 8.5, kind: 'tractor', r: 92 },
  { u: 0.93, born: 9.5, kind: 'bus', r: 50 },
  { u: 0.105, born: 10.5, kind: 'trolley', r: 30 },
  { u: 0.475, born: 12, kind: 'tractor', r: 88 },
  { u: 0.7, born: 14, kind: 'pram', r: 62 },
  { u: 0.27, born: 16, kind: 'tractor', r: 80 },
  { u: 0.565, born: 18, kind: 'bus', r: 50 },
  { u: 0.835, born: 20, kind: 'bus', r: 50 },
  { u: 0.4, born: 22, kind: 'pram', r: 60 },
  { u: 0.2, born: 24, kind: 'bus', r: 50 },
];

/** What the shape depends on. */
export interface Build {
  /** Top of the belly in cabs. */
  size: number;
  strain: number;
  /** 1 = as full as it should be … 0 = a limp rag on the plank. */
  fill: number;
  /** -1 = everybody has breathed out … 1 = in. */
  breath: number;
  /** How high the front end hangs in the air, in units. */
  lift: number;
}

/** Numbers of a belly of a certain size that others need, too. */
export interface Measures {
  /** Length and height of the skin. */
  w: number;
  h: number;
  /** How large the things on it are drawn: laces, belts, seams. 1 at the tin cabin, 2.2 at size 3.5. */
  g: number;
  /** Strength of its outline. */
  line: number;
  /** Upper edge of the plank, and what its wheels are scaled by. */
  bottom: number;
  wheel: number;
  /** How far on in Act II, and after that; 0..1 each. */
  q: number;
  q2: number;
}

const COS = new Float64Array(RING);
const SIN = new Float64Array(RING);
/** Looks from the middle into all directions, and closer where the belly bends round the edge of the cab's roof (`at`, radians). */
function spread(at: number): void {
  const wide = 0.13;
  for (let i = 0; i < RING; i++) {
    const d = wrap((i / RING) * Math.PI * 2 - at);
    const a = Math.PI + at + d - 0.72 * wide * Math.tanh(d / wide) * (1 - Math.abs(d) / Math.PI);
    COS[i] = Math.cos(a);
    SIN[i] = Math.sin(a);
  }
}

export function measure(b: Build, m: Measures = {} as Measures): Measures {
  const size = Math.max(0.9, b.size);
  const q = clamp01(Math.log(size / SIZE.tin) / Math.log(SIZE.dough / SIZE.tin));
  const q2 = clamp01(Math.log(size / SIZE.dough) / Math.log(SIZE.all / SIZE.dough));
  const clear = lerp(lerp(128, 112, q), 420, q2 * q2 * 0.6 + q2 * 0.4);
  const h = size * CAB_TALL - clear;
  const long = size < SIZE.tin ? lerp(1.42, 1.78, clamp01((size - 1) / (SIZE.tin - 1))) : lerp(1.78, 1.45, Math.pow(q, 0.75)) - 0.22 * q2;
  m.w = h * long;
  m.h = h;
  m.g = Math.pow(h / 709, 0.6) * (1 + 0.15 * q);
  m.bottom = -clear;
  m.wheel = lerp(1, 3.2, q2);
  m.q = q;
  m.q2 = q2;
  m.line = Math.pow(m.g, 0.72 + 0.3 * q2);
  return m;
}

/** A crease between two round rolls: 1 in the crease, 0 from `w` on. Round like a circle on both sides of it. */
const crease = (d: number, w: number): number => {
  const p = 0.985 * (1 - Math.abs(d) / w);
  return p <= 0 ? 0 : 1 - Math.sqrt(1 - p * p);
};
const smin = (a: number, b: number, k: number): number => {
  const h = Math.max(0, k - Math.abs(a - b)) / k;
  return Math.min(a, b) - (h * h * k) / 4;
};
const wrap = (a: number): number => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

/** Lumps that a very large one grows, so that it never turns into a ball: angle, width, height. Angles as in the ring: 0 = rear, a quarter turn = roof. */
const LUMPS = [[0.62, 0.42, 0.15], [1.18, 0.3, -0.07], [1.75, 0.36, 0.1], [2.32, 0.24, -0.08], [2.75, 0.3, 0.12], [-0.34, 0.36, 0.075], [0.16, 0.2, -0.02]] as const;
/** Rolls of fat at the ends: at the rear and over the cab. Height above the widest place, in parts of the height above it; how deep; from which size on. */
const ROLLS = [[-1, 0.3, 1, 1.9], [-1, 0.66, 0.7, 5], [-1, -0.2, 0.8, 2.6], [1, 0.42, 1, 2.8], [1, 0.74, 0.6, 7], [-1, 0.47, 0.6, 12], [1, 0.12, 0.7, 10]] as const;

/** The shape at rest. `skin` is the outside, `pane` the edge of the window: that is where the people are. */
export class Shape {
  readonly m: Measures = measure({ size: 1.5, strain: 0, fill: 1, breath: 0, lift: 0 });
  /** x, y, x, y, … */
  readonly skin = new Float64Array(RING * 2);
  readonly pane = new Float64Array(RING * 2);
  /** Widest place: from here the ring is measured. */
  cx = 0;
  cy = 0;
  /** How deep the belts cut in. */
  cut = 0;
  /** Where the skin lies in a crease, 0..1, by place: it is dark there and has no shine. */
  readonly fold = new Float64Array(RING);
  /** Which straps still hold, 1 … 0 = snapped. By their number in STRAPS. */
  readonly holds = new Float64Array(STRAPS.length).fill(1);

  private readonly held = new Float64Array(STRAPS.length);
  private readonly wheels = new Float64Array(SUPPORTS.length);
  private wheelsFor = -1;
  private readonly rolls = new Float64Array(ROLLS.length);
  /** What the last call was about: as long as nothing of it changes, there is nothing to do. Breath is left to `BellyBody`. */
  private readonly last = new Float64Array(4 + STRAPS.length).fill(-9);

  /** The plank at x: up on the wheels, bent down between them, up again at a cab that hangs in the air. */
  rest(x: number, b: Build): number {
    const { m } = this;
    const reach = m.w * lerp(0.2, 0.1, m.q2);
    if (this.wheelsFor !== b.size) {
      this.wheelsFor = b.size;
      for (let j = 0; j < SUPPORTS.length; j++) this.wheels[j] = grown(b.size, SUPPORTS[j]!.born);
    }
    let free = 1;
    for (let j = 0; j < SUPPORTS.length; j++) {
      const p = this.wheels[j]!;
      if (p <= 0) continue;
      const far = Math.abs(x + SUPPORTS[j]!.u * m.w);
      if (far < reach) free *= 1 - p * ramp(far, reach, reach * 0.25);
    }
    const sag = (0.35 + 0.65 * b.strain) * lerp(24, 56, m.q) * (1 + 3 * m.q2);
    return m.bottom + sag * free - b.lift * ramp(x, -m.w * 0.62, 0);
  }

  /** True if it has changed. */
  set(b: Build): boolean {
    const { m, skin, pane, last } = this;
    let same = Math.abs(b.size / last[0]! - 1) < 1e-4 && Math.abs(b.strain - last[1]!) < 3e-4 && Math.abs(b.fill - last[2]!) < 2e-4 && Math.abs(b.lift - last[3]!) < 0.04;
    for (let j = 0; same && j < STRAPS.length; j++) same = Math.abs(this.holds[j]! - last[4 + j]!) < 1e-3;
    if (same) return false;
    last[0] = b.size;
    last[1] = b.strain;
    last[2] = b.fill;
    last[3] = b.lift;
    last.set(this.holds, 4);
    measure(b, m);
    const { w, h, q, q2, g } = m;
    const s = clamp01(b.strain);
    const fill = clamp01(b.fill);
    const limp = 1 - fill;
    const slack = (1 - ramp(s, 0, 0.75)) * lerp(0.35, 1, q);

    // Two half axes across and two up; each quarter of the ring is a superellipse of its own.
    const tall = h * lerp(0.16, 1, Math.pow(fill, 0.8)) * (1 - 0.12 * slack + 0.02 * s);
    const low = lerp(0.5, lerp(0.34, 0.4, s), q) + 0.08 * q2;
    const cy = (this.cy = m.bottom - tall * low);
    const cx = (this.cx = -w * 0.47);
    const over = w * 0.115 * ramp(b.size, 1.5, 3.4) * fill * (0.8 + 0.3 * s);
    const rear = w * (0.53 + 0.035 * slack + 0.03 * s * q + 0.05 * limp);
    const front = w * 0.47 + over;
    const bend = ramp(over / w, 0, 0.07);
    const soft = Math.pow(q, 0.4);
    // One over the exponents: 0.5 is an ellipse, 0.14 nearly a box.
    const nRT = lerp(lerp(0.2, 0.26, s), lerp(0.4, 0.455, s) + 0.05 * q2, soft);
    const nFT = lerp(lerp(0.17, 0.22, s), lerp(0.36, 0.43, s), soft);
    const nFB = lerp(0.14, 0.3, soft);
    const nRB = lerp(lerp(0.16, 0.2, s), lerp(0.36, 0.42, s) + 0.07 * q2, soft);
    const cut = (this.cut = h * lerp(0.02, 0.05 + 0.075 * s, Math.pow(q, 0.6)) * fill);
    // What the plank does not carry hangs over it: as far as the street allows.
    const hang = (0.3 + 0.7 * Math.max(s, slack * 0.7)) * lerp(4, 56, q) * (1 + 3.4 * q2) * fill;
    const roof = -CAB_TALL - b.lift * 0.9 + 28 * s * (1 - q);

    spread(Math.PI + Math.atan2(roof - 0.05 * h - cy, Math.max(0, over * 0.7) - cx));

    const ts = Math.pow(g, 0.9);
    const fat = 1 + 0.25 * Math.min(1, ts - 1) * (1 - 0.35 * s);
    const thick = { t: 30 * ts * fat, r: 32 * ts * fat, f: 14 + 30 * (ts - 1), b: 66 * ts * (fat + 0.12 * q) };
    let straps = 0;
    for (let j = 0; j < STRAPS.length; j++) {
      this.held[j] = grown(b.size, STRAPS[j]!.born) * this.holds[j]!;
      if (this.held[j]! > 0) straps = j + 1;
    }
    for (let j = 0; j < ROLLS.length; j++) this.rolls[j] = grown(b.size, ROLLS[j]![3]) * ROLLS[j]![2];

    for (let ring = 0; ring < 2; ring++) {
      const out = ring ? pane : skin;
      const tT = ring ? thick.t : 0;
      const tR = ring ? thick.r : 0;
      const tF = ring ? thick.f : 0;
      const tB = ring ? thick.b : 0;
      // The edge of the window is smooth: every third place is worked out, the others lie on a curve through them.
      for (let i = 0; i < RING; i += ring ? 3 : 1) {
        const c = COS[i]!;
        const n = SIN[i]!;
        const up = n < 0;
        const back = c < 0;
        const ax = back ? rear - tR : front - tF;
        const ay = up ? tall * (1 - low) - tT : tall * low - tB * (limp > 0 ? lerp(1, 0.35, limp) : 1);
        const e = up ? (back ? nRT : nFT) : back ? nRB : nFB;
        let r = Math.pow(Math.pow(Math.abs(c) / ax, 1 / e) + Math.pow(Math.abs(n) / Math.max(4, ay), 1 / e), -e);
        if (q2 > 0) {
          const a = (i / RING) * Math.PI * 2;
          let k = 1;
          for (let j = 0; j < LUMPS.length; j++) {
            const d = wrap(a - LUMPS[j]![0]) / LUMPS[j]![1];
            if (d * d < 9) k += LUMPS[j]![2] * q2 * Math.exp(-d * d);
          }
          r *= k;
        }
        let x = cx + c * r;
        let y = cy + n * r;

        // It sags: what is low goes lower and further back, what is high slides down after it.
        const deep = (y - cy) / Math.max(4, ay);
        if (deep > 0) {
          const tail = ramp(x, -w * 0.72, -w * 0.92);
          y = lerp(y, this.rest(x, b) + hang * (0.62 + 0.55 * tail) - tB, deep > 1 ? 1 : deep * deep * (3 - 2 * deep));
        }
        const high = clamp01((cy - y) / (tall * (1 - low)));
        const loose = slack * Math.sqrt(q);
        x -= high * high * w * (0.055 * loose - 0.03 * s * q);
        // A slack one slumps to the rear, away from the cab.
        y += loose * h * 0.13 * high * ramp(x, -w * 0.66, over);

        // The cab stands in the way: the belly presses against its rear wall and lies on its roof.
        if (!ring) {
          const lap = clamp01((roof - y) / (h * 0.4));
          x = smin(x, -6 + (over * 1.12 + 40) * Math.pow(1 - Math.pow(1 - lap, 2.05), 1 / 2.05), lerp(14, 60 * g, lap));
        } else {
          // The window takes the corner in a wide bend: what lies between it and the cab is all rubber, and the people behind it have an
          // even floor to stand on.
          const down = clamp01((y - (roof - h * 0.2)) / (m.bottom - tB - roof + h * 0.2));
          const lim = lerp(over * 1.02 - tF + 20, -26 - 14 * (g - 1) - w * 0.15 * bend, down * (0.35 + 0.65 * (2 - down) * down));
          x = smin(x, lerp(-26, lim, bend), lerp(14, 70 * g, bend));
        }

        // Belts cut in from above and below, and the dough comes up round between them.
        const place = clamp01(-x / w);
        let pinch = 0;
        for (let j = 0; j < straps; j++) {
          const t = STRAPS[j]!;
          const p = this.held[j]!;
          if (p <= 0) continue;
          const half = lerp(0.175, 0.09, q2) * (t.kind === 'corset' ? 0.85 : 1);
          const d = place - (up ? t.u : t.v);
          pinch += p * (t.kind === 'corset' ? 0.62 : 1) * (ring ? 0.62 * Math.exp((-d * d) / (half * half * 0.14)) : crease(d, half));
        }
        y += up ? pinch * cut * Math.min(1, -n * 1.6) : -pinch * Math.min(cut * 0.42, hang * 0.95) * Math.min(1, n * 1.6);
        // Without pinches there would be more of it: rolls come out by what the belts push in.
        if (!ring && up) y -= cut * 0.35 * q * -n;

        // Rolls at the ends. Only the skin has them; the window behind it stays smooth.
        if (!ring) {
          this.fold[i] = Math.min(1, pinch * Math.min(1, Math.abs(n) * 1.6));
          let fold = 0;
          for (let j = 0; j < ROLLS.length; j++) {
            const p = this.rolls[j]!;
            if (p <= 0 || ROLLS[j]![0] < 0 !== back) continue;
            const at = ROLLS[j]![1];
            const v = at > 0 ? (cy - y) / (tall * (1 - low)) : (cy - y) / (tall * low);
            fold += p * crease(v - at, 0.2);
          }
          this.fold[i] = Math.max(this.fold[i]!, Math.min(1, fold * Math.abs(c)));
          x -= Math.sign(c) * fold * (back ? thick.r : thick.r * 0.9) * (0.35 + 0.5 * s) * Math.abs(c);
        }
        out[i * 2] = x;
        out[i * 2 + 1] = y;
      }
    }
    // Lumps and rolls must not make it taller than it was asked to be.
    let top = 0;
    for (let i = 1; i < RING; i += 2) top = Math.min(top, skin[i]!);
    const fit = (tall * (1 - low)) / Math.max(1, cy - top);
    if (q2 > 0) for (let i = 1; i < RING * 2; i += 2) {
      if (skin[i]! < cy) skin[i] = cy + (skin[i]! - cy) * lerp(1, fit, Math.min(1, q2 * 5));
      if (pane[i]! < cy) pane[i] = cy + (pane[i]! - cy) * lerp(1, fit, Math.min(1, q2 * 5));
    }
    // Round the edge of the cab's roof the window keeps its distance from the skin.
    const room = 24 * Math.sqrt(g);
    for (let i = 135; i <= 171; i += 3) {
      const x = pane[i * 2]!;
      const y = pane[i * 2 + 1]!;
      let near = 1e12;
      let k = i;
      for (let j = i - 15; j <= i + 15; j++) {
        const d = (skin[j * 2]! - x) ** 2 + (skin[j * 2 + 1]! - y) ** 2;
        if (d < near) {
          near = d;
          k = j;
        }
      }
      const out = (skin[k * 2]! - x) * (skin[k * 2 + 3]! - skin[k * 2 - 1]!) - (skin[k * 2 + 1]! - y) * (skin[k * 2 + 2]! - skin[k * 2 - 2]!);
      near = Math.sqrt(near) * Math.sign(out);
      if (near < room) {
        const l = Math.sqrt((cx - x) ** 2 + (cy - y) ** 2) || 1;
        pane[i * 2] = x + ((cx - x) / l) * (room - near) * 1.25;
        pane[i * 2 + 1] = y + ((cy - y) / l) * (room - near) * 1.25;
      }
    }
    for (let i = 0; i < RING * 2; i += 6) for (let c = i; c < i + 2; c++) {
      const p0 = pane[(c + RING * 2 - 6) % (RING * 2)]!;
      const p1 = pane[c]!;
      const p2 = pane[(c + 6) % (RING * 2)]!;
      const p3 = pane[(c + 12) % (RING * 2)]!;
      pane[c + 2] = (-2 * p0 + 21 * p1 + 9 * p2 - p3) / 27;
      pane[c + 4] = (-p0 + 9 * p1 + 21 * p2 - 2 * p3) / 27;
    }
    return true;
  }
}

/** Number of the place where the upper (or the lower) half of a ring is at x. */
export function crossRing(ring: ArrayLike<number>, x: number, upper: boolean): number {
  const half = RING / 2;
  // From the middle outwards: near the ends the line may turn back on itself.
  const mid = upper ? half / 2 : half * 1.5;
  const front = upper ? 1 : -1;
  const go = ring[mid * 2]! < x ? front : -front;
  let i = mid;
  for (let n = 0; n < half / 2 - 1; n++) {
    const j = i + go;
    const a = ring[i * 2]!;
    const b = ring[j * 2]!;
    if ((a <= x && b >= x) || (a >= x && b <= x)) return i + (go * (x - a)) / (b - a || 1);
    i = j;
  }
  return i;
}
