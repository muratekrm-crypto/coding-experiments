/**
 * A building as soft as the people in it. Pure: no DOM, no Pixi, no clock of its own, no dice.
 *
 * The drawing lies on a lattice of nodes. Every node has a place where it should be (`aim`: standing, breathing, leaning, half in a
 * door, rolling over the street), and hangs there on a spring that also holds on to its neighbours. So the shape is always right in
 * the end, and never on time: that is the wobble.
 *
 * Units are those of the drawing: x = 0 in the middle, y = 0 is the ground, up is negative. The left end has the face and is pushed;
 * the right end goes in first (for one that stands upright, a tower: the foot is pushed, the top goes in first). World units are the
 * same size; `x, y` of the drive say where the middle of the foot stands.
 */
export interface Doorway {
  /** Middle of the opening. */
  x: number;
  y: number;
  /** The way in: 0 = to the right, negative = upwards. */
  angle: number;
  /** Half of its height. */
  half: number;
}

export interface SoftSpec {
  /** Left, top, right, bottom of the drawing. */
  box: readonly [number, number, number, number];
  /** The silhouette: x, y, … of a closed line. */
  outline: ArrayLike<number>;
  upright?: boolean;
  /** Floors that can be folded, counted from the top, and the height of one. Only for upright ones. */
  floors?: number;
  floor?: number;
  cols?: number;
  rows?: number;
}

export interface Drive {
  x: number;
  y: number;
  /** 0 = in front of the door … 1 = gone inside. */
  door: number;
  way: Doorway | null;
  /** How hard a hand leans on its face, 0..1. */
  press: number;
  /** -1 = breathed out … 1 = in. */
  breath: number;
  /** A hump that runs along it: where, 0 = its left end … 1 = its right one, and how high. */
  wave?: { at: number; high: number } | null;
  /** -1 = to the left … 1 = to the right. */
  lean: number;
  /** How many floors are folded; parts of a floor are welcome. */
  folds: number;
  /** Tired: hangs like a cushion, 0..1. */
  slump: number;
  /** Size of what is inside, as a part of the outside. */
  inside: number;
}

export interface Spot {
  x: number;
  y: number;
  angle: number;
}

export const REST: Drive = { x: 0, y: 0, door: 0, way: null, press: 0, breath: 0, lean: 0, folds: 0, slump: 0, inside: 0.72 };

const H = 1 / 240;
const TAU = Math.PI * 2;
const GRAVITY = 2700;
/** A folded floor is that high. */
export const FOLDED = 0.3;
/** How high up its wall a tower is pushed. */
const WALL = 150;
/** How steeply it may widen in front of the door and behind it. */
const CONE = 0.95;
const PATH = 14;
const PATH_OUT = 130;
const PATH_IN = 90;

const clamp = (x: number, a = 0, b = 1): number => (x < a ? a : x > b ? b : x);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const ramp = (x: number, a: number, b: number): number => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** ∫ sin(u)/u du from 0 to a: how far down the way to the door goes, in lengths of its bend. */
const sineIntegral = (a: number): number => a - a ** 3 / 18 + a ** 5 / 600 - a ** 7 / 35280;

interface Loose {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  size: number;
  /** Seconds since it last touched the street. */
  air: number;
  quiet: number;
}

export class SoftBody {
  readonly cols: number;
  readonly rows: number;
  /** Where the nodes are: x, y, … row by row from the top left. */
  readonly now: Float64Array;
  /** Length of the silhouette from the foot to the tip, and how much of it is left when floors are folded. */
  readonly long: number;
  length: number;
  /** Where a hand leans on it, and which way it pushes. Live. */
  readonly palm: Spot = { x: 0, y: 0, angle: 0 };
  /** The way through the door, as far as it has come. Follows `drive.door` with a little weight. */
  door = 0;
  /** Seconds since the last bit has popped through, or -1. */
  gone = -1;
  /** How hard it last hit the street, in units/s; read it and set it to 0. */
  thud = 0;

  private readonly spec: SoftSpec;
  private readonly speed: Float64Array;
  private readonly goal: Float64Array;
  /** How firmly the door holds a node, 0..1. */
  private readonly grip: Float64Array;
  /** Along the body: from the foot (0) to the tip. Middle and half of the silhouette there. */
  private readonly stations: number;
  private readonly along: Float64Array;
  private readonly mid: Float64Array;
  private readonly ext: Float64Array;
  private readonly foot: number;
  /** Height of the line through its middle, above the ground; for upright ones half its width. */
  private readonly axis: number;
  private readonly path = new Float64Array((PATH_OUT + PATH_IN + 1) * 3);
  private readonly feelers: number[] = [];
  private doorV = 0;
  private left = 0;
  private time = 0;
  private fly: Loose | null = null;
  /** How far it lies from where it belongs after a fall; it hobbles back. */
  private astray = 0;
  private squash = 0;
  private squashV = 0;

  constructor(spec: SoftSpec) {
    this.spec = spec;
    const [x0, y0, x1, y1] = spec.box;
    const up = spec.upright === true;
    this.cols = spec.cols ?? (up ? 9 : Math.round((x1 - x0) / 34) + 1);
    this.rows = spec.rows ?? (up ? Math.round((y1 - y0) / 27) + 1 : Math.round((y1 - y0) / 36) + 1);
    const n = this.cols * this.rows;
    this.now = new Float64Array(n * 2);
    this.speed = new Float64Array(n * 2);
    this.goal = new Float64Array(n * 2);
    this.grip = new Float64Array(n);
    const o = spec.outline;
    const k = (this.stations = up ? this.rows : this.cols);
    this.along = new Float64Array(k);
    this.mid = new Float64Array(k);
    this.ext = new Float64Array(k);
    const [a, b] = up ? [1, 0] : [0, 1];
    let [lo, hi, wide] = [Infinity, -Infinity, 0];
    for (let i = 0; i < o.length; i += 2) {
      lo = Math.min(lo, o[i + a]!);
      hi = Math.max(hi, o[i + a]!);
      wide = Math.max(wide, Math.abs(o[i + b]!));
      if (i % 4 === 0) this.feelers.push(o[i]!, o[i + 1]!);
    }
    this.long = this.length = hi - lo;
    this.foot = up ? -hi : lo;
    this.axis = up ? wide : wide * 0.46;
    // The silhouette across, at every station; what sticks out is felt by its neighbours too.
    const raw: [number, number][] = [];
    for (let i = 0; i < k; i++) {
      const at = up ? y1 - ((y1 - y0) * i) / (k - 1) : x0 + ((x1 - x0) * i) / (k - 1);
      this.along[i] = up ? -at - this.foot : at - this.foot;
      const inside = clamp(at, lo + 1, hi - 1);
      let [p, q] = [Infinity, -Infinity];
      for (let j = 0; j < o.length; j += 2) {
        const e = (j + 2) % o.length;
        const [s0, s1] = [o[j + a]!, o[e + a]!];
        if (s0 === s1 || (s0 - inside) * (s1 - inside) > 0) continue;
        const c = lerp(o[j + b]!, o[e + b]!, (inside - s0) / (s1 - s0));
        p = Math.min(p, c);
        q = Math.max(q, c);
      }
      raw.push(p < q ? [p, q] : [-1, 1]);
    }
    for (let i = 0; i < k; i++) {
      let [p, q, w] = [0, 0, 0];
      for (let j = Math.max(0, i - 3); j <= Math.min(k - 1, i + 3); j++) {
        const g = 4 - Math.abs(j - i);
        p += raw[j]![0] * g;
        q += raw[j]![1] * g;
        w += g;
      }
      const shift = up ? 0 : this.axis;
      this.mid[i] = (p + q) / 2 / w + shift;
      this.ext[i] = Math.max(20, (q - p) / 2 / w);
    }
  }

  /** Be there, at once. */
  settle(d: Drive): void {
    this.fly = null;
    this.astray = this.squash = this.squashV = this.doorV = this.left = 0;
    this.gone = d.door >= 1 ? 9 : -1;
    this.door = d.door;
    this.aim(d);
    this.now.set(this.goal);
    this.speed.fill(0);
    this.feel(d);
  }

  /** Hit it at a place of the world, with a speed in units/s. */
  kick(x: number, y: number, vx: number, vy: number, r = 160): void {
    const { now, speed } = this;
    for (let i = 0; i < now.length; i += 2) {
      const d2 = ((now[i]! - x) ** 2 + (now[i + 1]! - y) ** 2) / (r * r);
      if (d2 > 6) continue;
      const k = Math.exp(-d2);
      speed[i]! += vx * k;
      speed[i + 1]! += vy * k;
    }
  }

  /** Everything at once: a pothole, a stamp of a foot. */
  jolt(vx: number, vy: number): void {
    for (let i = 0; i < this.speed.length; i += 2) {
      this.speed[i]! += vx;
      this.speed[i + 1]! += vy;
    }
  }

  /** Thrown out: it flies, rolls, and sits up at its place. */
  tumble(x: number, y: number, vx: number, vy: number, spin: number, size = 0.4): void {
    this.fly = { x, y, vx, vy, rot: 0, spin, size, air: 0, quiet: 0 };
    this.door = this.doorV = 0;
    this.gone = -1;
    this.squash = this.squashV = 0;
    this.fling();
    this.now.set(this.goal);
    this.speed.fill(0);
  }

  get tumbling(): boolean {
    return this.fly !== null;
  }

  step(d: Drive, dt: number): void {
    this.left += dt;
    if (this.left > 0.25) this.left = 0.25;
    let aimed = false;
    while (this.left >= H - 1e-9) {
      this.left -= H;
      this.time += H;
      if (this.fly) {
        this.roll(d, H);
        aimed = false;
      } else {
        // The last bit slips through by itself.
        const slip = this.door > 0.86 && d.door >= 1;
        const f = TAU * (slip ? 7 : 4.6);
        this.doorV += ((d.door - this.door) * f * f - 2 * (slip ? 0.9 : 0.62) * f * this.doorV) * H;
        this.door += this.doorV * H;
        if (this.door < 0) this.door = this.doorV = 0;
        if (this.door >= 0.995 && d.door >= 1) {
          this.door = 1;
          this.doorV = 0;
          this.gone = Math.max(0, this.gone) + H;
        } else this.gone = -1;
        this.squashV += (-this.squash * 420 - this.squashV * 11) * H;
        this.squash += this.squashV * H;
        this.astray *= Math.pow(0.5, H / 0.22);
        if (!aimed || this.astray !== 0 || Math.abs(this.squashV) > 1e-3 || Math.abs(this.doorV) > 1e-3) this.aim(d);
        aimed = true;
      }
      this.move(d, H);
    }
    this.feel(d);
  }

  /** Where a place of the drawing is now. Smooth: a curve through sixteen nodes. */
  at(x: number, y: number, out: { x: number; y: number }): void {
    const { cols, rows, now } = this;
    const [x0, y0, x1, y1] = this.spec.box;
    const fx = clamp(((x - x0) / (x1 - x0)) * (cols - 1), -1, cols);
    const fy = clamp(((y - y0) / (y1 - y0)) * (rows - 1), -1, rows);
    const i = clamp(Math.floor(fx), 0, cols - 2);
    const j = clamp(Math.floor(fy), 0, rows - 2);
    weights(fx - i, WX);
    weights(fy - j, WY);
    let [ox, oy] = [0, 0];
    for (let b = 0; b < 4; b++) {
      // Beyond the rim it goes on as it was: the missing row is the mirror image of the next.
      let r = j + b - 1;
      const wy = WY[b]!;
      if (wy === 0) continue;
      let ry = -1;
      if (r < 0) [r, ry] = [0, 1];
      else if (r >= rows) [r, ry] = [rows - 1, rows - 2];
      for (let pass = 0; pass < (ry < 0 ? 1 : 2); pass++) {
        const row = (pass ? ry : r) * cols;
        const w1 = pass ? -wy : ry < 0 ? wy : wy * 2;
        for (let a = 0; a < 4; a++) {
          const w = w1 * WX[a]!;
          if (w === 0) continue;
          const c = i + a - 1;
          if (c < 0 || c >= cols) {
            const e = c < 0 ? 0 : cols - 1;
            const e2 = c < 0 ? 1 : cols - 2;
            const [p, q] = [(row + e) * 2, (row + e2) * 2];
            ox += w * (2 * now[p]! - now[q]!);
            oy += w * (2 * now[p + 1]! - now[q + 1]!);
          } else {
            const p = (row + c) * 2;
            ox += w * now[p]!;
            oy += w * now[p + 1]!;
          }
        }
      }
    }
    out.x = ox;
    out.y = oy;
  }

  /** The same with the way the drawing's x runs there. */
  spot(x: number, y: number, out: Spot): void {
    this.at(x + 14, y, P1);
    this.at(x - 14, y, P0);
    out.angle = Math.atan2(P1.y - P0.y, P1.x - P0.x);
    this.at(x, y, out);
  }

  /** Where the middle of the foot has to stand so that the tip touches the door. One that stands upright needs room to fall over. */
  static stand(spec: SoftSpec, way: Doorway, folds = 0): number {
    let hi = -Infinity;
    let lo = Infinity;
    for (let i = spec.upright ? 1 : 0; i < spec.outline.length; i += 2) {
      hi = Math.max(hi, spec.outline[i]!);
      lo = Math.min(lo, spec.outline[i]!);
    }
    const less = Math.min(folds, spec.floors ?? 0) * (spec.floor ?? 0) * (1 - FOLDED);
    return spec.upright ? way.x - (hi - lo - less) * 0.62 - 90 : way.x - hi + 12;
  }

  // ------------------------------------------------------------------------------------------------------------- where to

  /** Where a hand leans on it: in the middle of what is still outside. */
  private feel(d: Drive): void {
    const { up, x, y, turn } = this.touch;
    this.at(x, y, this.palm);
    this.at(x + (up ? 0 : 110), y - (up ? 110 : 0), P0);
    let a = Math.atan2(P0.y - this.palm.y, P0.x - this.palm.x) * turn;
    // The last bit is a crumpled one. The hand knows where the door is all the same.
    if (d.way) a = lerp(a, d.way.angle, ramp(this.door, 0.6, 0.9));
    this.palm.angle = clamp(a, -1.5, 0.6);
  }
  /** The place of the palm on the drawing. A tower is pushed at its wall until it lies, then at the sole of its foot. */
  private get touch(): { up: boolean; x: number; y: number; turn: number } {
    const up = this.spec.upright === true;
    if (!up) return { up, x: this.foot + 6, y: -this.axis * 0.9, turn: 1 };
    const turn = ramp(this.door, 0.015, 0.13);
    // Down the wall and round the corner.
    const s = turn * (this.axis + WALL);
    return s < WALL ? { up, x: -this.axis + 14, y: -this.foot - WALL + s, turn } : { up, x: s - WALL - this.axis, y: -this.foot, turn };
  }

  /** Folds take height away and push the floors out to the left and right in turn. */
  private folded(l: number, folds: number, out: { l: number; c: number; wide: number }): void {
    const { floors = 0, floor = 1 } = this.spec;
    out.l = l;
    out.c = 0;
    out.wide = 1;
    if (folds <= 0 || floors === 0) return;
    const base = this.long - floors * floor;
    if (l <= base) return;
    const f = Math.min(floors - 1e-6, (l - base) / floor);
    let h = base;
    const whole = Math.floor(f);
    const part = (k: number): number => clamp(folds - (floors - 1 - k));
    for (let k = 0; k < whole; k++) h += floor * lerp(1, FOLDED, part(k));
    const p = part(whole);
    out.l = h + (f - whole) * floor * lerp(1, FOLDED, p) + Math.max(0, l - this.long);
    const at = (k: number): number => (k % 2 ? 1 : -1) * 24 * Math.max(k > 0 ? part(k - 1) : 0, k < floors ? part(k) : 0);
    out.c = lerp(at(whole), at(whole + 1), clamp(f - whole)) * (whole === 0 ? clamp((f - whole) * 1) : 1);
    out.wide = 1 + 0.1 * p;
  }

  private aim(d: Drive): void {
    const { spec, stations, along, mid, ext, goal, grip, cols, rows, axis, path } = this;
    const [x0, y0, x1, y1] = spec.box;
    const up = spec.upright === true;
    const across = up ? cols : rows;
    const door = clamp(this.door, 0, 1.02);
    const way = d.way;
    const f = clamp(d.press, 0, 1.3);
    const sit = d.slump;
    const breath = d.breath;
    const X = d.x + this.astray;
    const fold = FOLD;
    this.folded(this.long, d.folds, fold);
    const L = (this.length = fold.l);

    // -- the line through the door, sampled: x, y, heading
    let engaged = 0;
    let neck = 100;
    let [reachOut, reachIn] = [160, 120];
    if (way && door > 0) {
      const a = way.angle;
      const base = d.y - axis;
      const drop = base - way.y;
      const si = sineIntegral(Math.abs(a)) * -Math.sign(a || -1);
      const bend = Math.abs(si) > 0.05 ? clamp(drop / si, 70, 620) : 200;
      const rest = drop - bend * si;
      for (const dir of [-1, 1]) {
        let [x, y] = [way.x, way.y];
        const count = dir < 0 ? PATH_OUT : PATH_IN;
        for (let i = 0; i <= count; i++) {
          const s = i * PATH;
          const h = dir < 0 ? a * Math.exp(-s / bend) : a * (0.4 + 0.6 * Math.exp(-s / 340));
          const o = (PATH_OUT + dir * i) * 3;
          path[o] = x;
          path[o + 1] = y + (dir < 0 ? rest * ramp(s, 0, bend * 3) : 0);
          path[o + 2] = h;
          const m = dir < 0 ? a * Math.exp(-(s + PATH / 2) / bend) : a * (0.4 + 0.6 * Math.exp(-(s + PATH / 2) / 340));
          x += dir * Math.cos(m) * PATH;
          y += dir * Math.sin(m) * PATH;
        }
      }
      engaged = ramp(door, 0.02, 0.2) * (1 - ramp(door, 0.9, 1));
      neck = way.half * 0.62;
      reachOut = way.half * 0.95 + 62;
      reachIn = way.half * 0.7 + 44;
    }
    const swallowed = door * (L + 40);
    const thin = 1 - 0.2 * f;
    const fat = 1 + 0.15 * f;
    const tip = up ? ramp(door, 0, 0.12) * (Math.PI / 2) : 0;
    const [ct, st] = [Math.cos(tip), Math.sin(tip)];
    const shrink = this.gone >= 0 ? 1 - ramp(this.gone, 0.02, 0.34) : 1;

    for (let k = 0; k < stations; k++) {
      this.folded(along[k]!, d.folds, fold);
      const l = fold.l;
      const s01 = clamp(l / L);
      const w = way ? ramp((door / 0.16) * 1.6 - 0.6 * (1 - s01), 0, 1) : 0;
      // The way of this station through the door.
      const s = l - L + swallowed;
      let q = s > 0 ? s * 0.56 * d.inside * 1.3 : s * lerp(1, thin, 1);
      q += 24 * Math.tanh(s / 70) * engaged;
      const near = Math.abs(q) / (q < 0 ? reachOut : reachIn);
      const n = Math.exp(-Math.pow(near, 1.7));
      const swell = 1 + engaged * 0.27 * Math.exp(-((near - 1.9) ** 2) / 1.1);
      const size = (q > 0 ? d.inside : fat) * swell;
      let scale = lerp(size, Math.min(size, neck / ext[k]!), n);
      // No towers right in front of the door: what is tall leans on a cone that opens out of it.
      const cone = (neck + CONE * Math.abs(q)) / ext[k]!;
      if (engaged > 0) scale = lerp(scale, cone * Math.tanh(scale / cone), engaged * w);
      scale *= shrink;
      const g = clamp(q / PATH + PATH_OUT, 0, PATH_OUT + PATH_IN - 1e-6);
      const gi = Math.floor(g);
      const gf = g - gi;
      const o = gi * 3;
      let [px, py, ph] = [0, 0, 0];
      if (w > 0) {
        px = lerp(path[o]!, path[o + 3]!, gf);
        py = lerp(path[o + 1]!, path[o + 4]!, gf);
        ph = lerp(path[o + 2]!, path[o + 5]!, gf);
        // The foot goes on beyond the end of the line.
        const over = q / PATH + PATH_OUT;
        if (over < 0) px += over * PATH;
      }
      const [ch, sh] = [Math.cos(ph), Math.sin(ph)];
      // Outside its foot stays on the street, however fat it gets.
      const drift = q > 0 ? 0 : (1 - n) * (axis - (axis - mid[k]!) * scale);
      const held = w * n * engaged;
      // The door may be lower than its middle: then it is lifted, not buried.
      if (w > 0 && q < 0) py -= Math.max(0, py + ch * (drift + (axis - mid[k]!) * scale) - d.y);

      // Standing free: it breathes from the ground up, and a wave runs through it.
      const idle = Math.sin(this.time * 1.7 - s01 * 3) * 0.006;
      const lung = 1 + 0.022 * breath * Math.sin(Math.PI * clamp(s01 * 0.9 + 0.08)) + idle;
      const [flat, tall] = up ? [1 + 0.012 * breath, 1 + 0.012 * breath] : [1 - 0.006 * breath, lung];
      const crest = d.wave ? (k / (cols - 1) - d.wave.at) / 0.12 : 9;
      const hump = d.wave && crest * crest < 9 ? 1 + 0.2 * d.wave.high * Math.exp(-crest * crest) : 1;
      const sag = (1 - 0.1 * sit) * hump;
      const [sqx, sqy] = [1 - this.squash * 0.7, 1 + this.squash];

      for (let m = 0; m < across; m++) {
        const node = up ? (rows - 1 - k) * cols + m : m * cols + k;
        const c = up ? x0 + ((x1 - x0) * m) / (cols - 1) + fold.c : y0 + ((y1 - y0) * m) / (rows - 1) + axis;
        let [x, y] = [0, 0];
        if (w < 1) {
          if (up) {
            const high = l * tall * sqy * (1 - 0.12 * f) * sag;
            const side = c * fold.wide * flat * sqx * (1 + 0.1 * f) * (1 + 0.06 * sit * (1 - s01));
            const bow = d.lean * 90 * s01 * s01 * (L / this.long) + f * 46 * s01 * (1 - s01) * 2;
            // Over it goes, about the corner of its foot.
            const [rx, ry] = [side + bow - axis, -high];
            x = X + axis + rx * ct - ry * st;
            y = d.y + rx * st + ry * ct;
          } else {
            const high = (axis - c) * tall * sqy * sag * (1 + 0.1 * f);
            const wide = 1 + 0.05 * sit + 0.045 * sit * Math.sin(Math.PI * clamp(1 - (axis - c) / (axis * 2)));
            x = X + (this.foot + L - (L - l) * thin) * flat * wide * sqx + d.lean * 0.17 * high;
            y = d.y - high;
          }
        }
        if (w > 0) {
          const side = drift + (c * 1 - mid[k]!) * scale;
          const [ax, ay] = [px - sh * side, py + ch * side];
          x = w < 1 ? lerp(x, ax, w) : ax;
          y = w < 1 ? lerp(y, ay, w) : ay;
        }
        goal[node * 2] = x;
        goal[node * 2 + 1] = y;
        grip[node] = held;
      }
    }
    if (f > 0.01) this.dent(d, f);
  }

  /** The palm sinks in, and what it pushes away comes up round it. */
  private dent(d: Drive, f: number): void {
    const { goal } = this;
    const { up, x, y, turn } = this.touch;
    // The aim of the palm, not where it is: it must not run away from itself.
    const [cx, cy] = this.nodeOf(x, y);
    const o = (cy * this.cols + cx) * 2;
    const [hx, hy] = [goal[o]!, goal[o + 1]!];
    const q = (up ? Math.max(0, cy - 2) * this.cols + cx : cy * this.cols + Math.min(this.cols - 1, cx + 2)) * 2;
    const a = Math.atan2(goal[q + 1]! - hy, goal[q]! - hx) * turn;
    const [ca, sa] = [Math.cos(a), Math.sin(a)];
    const r = 78;
    for (let i = 0; i < goal.length; i += 2) {
      const [dx, dy] = [goal[i]! - hx, goal[i + 1]! - hy];
      const e = Math.exp(-(dx * dx + dy * dy) / (r * r * 2.2));
      if (e < 0.01) continue;
      const side = dy * ca - dx * sa;
      const out = (side / r) * e * 13 * f;
      goal[i]! += ca * 44 * f * e - sa * out;
      goal[i + 1] = Math.min(goal[i + 1]! + sa * 44 * f * e + ca * out, d.y);
    }
  }

  private nodeOf(x: number, y: number): [number, number] {
    const [x0, y0, x1, y1] = this.spec.box;
    return [clamp(Math.round(((x - x0) / (x1 - x0)) * (this.cols - 1)), 0, this.cols - 1), clamp(Math.round(((y - y0) / (y1 - y0)) * (this.rows - 1)), 0, this.rows - 1)];
  }

  // -------------------------------------------------------------------------------------------------------------- moving

  private move(d: Drive, h: number): void {
    const { now, speed, goal, grip, cols, rows } = this;
    const free = this.fly !== null;
    const w0 = (TAU * (free ? 5 : 3.1)) ** 2;
    const c0 = 2 * (free ? 0.3 : 0.17) * TAU * 3.1;
    const pull = (TAU * 5.2) ** 2;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const o = (j * cols + i) * 2;
      const g = grip[o >> 1]!;
      const k = w0 + g * 5200;
      const c = c0 + g * 110;
      for (let e = o; e < o + 2; e++) {
        const off = now[e]! - goal[e]!;
        let sum = 0;
        let n = 0;
        if (i > 0) (sum += now[e - 2]! - goal[e - 2]!), n++;
        if (i < cols - 1) (sum += now[e + 2]! - goal[e + 2]!), n++;
        if (j > 0) (sum += now[e - cols * 2]! - goal[e - cols * 2]!), n++;
        if (j < rows - 1) (sum += now[e + cols * 2]! - goal[e + cols * 2]!), n++;
        speed[e]! += (-k * off + pull * (sum / n - off) - c * speed[e]!) * h;
      }
    }
    const [, y0, , y1] = this.spec.box;
    for (let e = 0; e < now.length; e += 2) {
      now[e]! += speed[e]! * h;
      now[e + 1]! += speed[e + 1]! * h;
      // The street gives way to nobody. The lowest row of nodes lies under the drawing, and under the street.
      const row = Math.floor(e / 2 / cols);
      const floor = d.y + Math.max(0, y0 + ((y1 - y0) * row) / (rows - 1));
      if (now[e + 1]! > floor && goal[e + 1]! <= floor + 0.5) {
        now[e + 1] = floor;
        if (speed[e + 1]! > 0) speed[e + 1] = -0.15 * speed[e + 1]!;
      }
    }
  }

  /** In the air it is one thing; on the street it finds out that it is a heavy one with a round foot. */
  private roll(d: Drive, h: number): void {
    const l = this.fly!;
    l.vy += GRAVITY * h;
    l.x += l.vx * h;
    l.y += l.vy * h;
    l.rot += l.spin * h;
    l.size += (1 - l.size) * (1 - Math.pow(0.5, h / 0.07));
    l.air += h;
    this.squashV += (-this.squash * 420 - this.squashV * 9) * h;
    this.squash = clamp(this.squash + this.squashV * h, -0.42, 0.3);
    const [c, s] = [Math.cos(l.rot), Math.sin(l.rot)];
    let low = -Infinity;
    let lowX = 0;
    for (let i = 0; i < this.feelers.length; i += 2) {
      const [px, py] = this.own(this.feelers[i]!, this.feelers[i + 1]!, l.size);
      const y = l.y + px * s + py * c;
      if (y > low) (low = y), (lowX = px * c - py * s);
    }
    if (low > d.y) {
      l.y -= low - d.y;
      if (l.vy > 0) {
        this.thud = Math.max(this.thud, l.vy);
        this.squashV -= Math.min(1500, l.vy) * 0.0042;
        if (l.vy > 60) {
          // A blow: it bounces, and the street takes hold of it.
          l.spin -= lowX * l.vy * 0.0000032;
          l.vx *= 0.72;
          l.spin = l.spin * 0.72 + (l.vx / 300) * 0.28;
        }
        l.vy = l.vy > 260 ? -0.36 * l.vy : 0;
      }
      l.air = 0;
    }
    if (l.air < 0.1) {
      // All its weight is in the foot.
      l.spin -= Math.sin(l.rot) * 26 * h;
      l.spin *= Math.pow(0.5, h / 0.13);
      l.vx *= Math.pow(0.5, h / 0.16);
    }
    const upright = Math.abs(Math.sin(l.rot / 2)) < 0.045 && Math.abs(l.spin) < 0.55 && l.air < 0.1;
    l.quiet = upright ? l.quiet + h : 0;
    this.fling();
    if (l.quiet > 0.12) {
      const m = this.own(0, 0, 1);
      this.astray = l.x + m[0] - d.x;
      this.fly = null;
    }
  }

  /** A place of the drawing, seen from the middle of its weight. */
  private own(x: number, y: number, size: number): [number, number] {
    const heart = this.spec.upright ? -this.long * 0.36 : -this.axis * 0.8;
    return [x * size * (1 - this.squash * 0.7), (y * (1 + this.squash) - heart) * size];
  }

  private fling(): void {
    const l = this.fly!;
    const { goal, cols, rows, grip } = this;
    const [x0, y0, x1, y1] = this.spec.box;
    const [c, s] = [Math.cos(l.rot), Math.sin(l.rot)];
    grip.fill(0);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const [px, py] = this.own(x0 + ((x1 - x0) * i) / (cols - 1), y0 + ((y1 - y0) * j) / (rows - 1), l.size);
      const o = (j * cols + i) * 2;
      goal[o] = l.x + px * c - py * s;
      goal[o + 1] = l.y + px * s + py * c;
    }
  }
}

const FOLD = { l: 0, c: 0, wide: 1 };
const P0 = { x: 0, y: 0 };
const P1 = { x: 0, y: 0 };
const WX = new Float64Array(4);
const WY = new Float64Array(4);
/** Catmull-Rom; a straight line beyond the rim. */
function weights(t: number, w: Float64Array): void {
  if (t < 0 || t > 1) {
    w[0] = w[3] = 0;
    w[1] = 1 - t;
    w[2] = t;
    return;
  }
  const t2 = t * t;
  const t3 = t2 * t;
  w[0] = -0.5 * t3 + t2 - 0.5 * t;
  w[1] = 1.5 * t3 - 2.5 * t2 + 1;
  w[2] = -1.5 * t3 + 2 * t2 + 0.5 * t;
  w[3] = 0.5 * t3 - 0.5 * t2;
}
