import { Container } from 'pixi.js';
import { InkBatch } from './ink.ts';
import { INK, mix, PAPER, SUNFLOWER, TOMATO, TURQUOISE } from './palette.ts';

export const GESTURES = ['open', 'point', 'grab', 'push', 'strain', 'pull', 'thumb'] as const;
export type Gesture = (typeof GESTURES)[number];

export interface HandPose {
  /** The spot that touches: finger tip, palm, or the middle of the grip. */
  x: number;
  y: number;
  gesture: Gesture;
  /** How hard it leans on something, 0..1: the glove flattens against it. */
  press?: number;
  /** Turns the hand about the touching spot. 0 = it reaches to the right. */
  angle?: number;
  /** Mirror, to reach to the left. */
  flip?: boolean;
  /** Effort, 0..1: trembling and drops of sweat. */
  strain?: number;
  /** An oven glove over the white one. */
  warm?: boolean;
  /** What the drawing is made of: 1 = 260 units from cuff to finger tip. */
  scale?: number;
}

/**
 * A gesture: fingers from the thumb (0) to the little one (3), each root, knuckle, tip; the palm as three round lumps
 * (x, y, radius) from heel to knuckles; the wrist; and the touching spot. The hand reaches to the right.
 */
interface Shape {
  fingers: readonly (readonly [number, number, number, number, number, number])[];
  palm: readonly [number, number, number, number, number, number, number, number, number];
  wrist: readonly [number, number];
  hot: readonly [number, number];
  /** Order of drawing, back to front. */
  order: readonly number[];
  /** The three darts on the back of the glove: 1 = seen. */
  back: number;
  /** Where the surface is that flattens the fingers (x), or none. */
  wall?: number;
}

const SHAPES: Record<Gesture, Shape> = {
  open: {
    fingers: [[-22, -28, -14, -74, 14, -104], [26, -30, 70, -58, 112, -72], [38, -2, 88, -14, 136, -20], [28, 28, 74, 34, 116, 40]],
    palm: [-46, 10, 35, -8, 2, 45, 16, 0, 44], wrist: [-92, 20], hot: [96, -36], order: [0, 1, 3, 2], back: 1,
  },
  point: {
    fingers: [[-20, 26, 18, 50, 52, 34], [30, -24, 92, -34, 154, -40], [34, 2, 78, 2, 44, 22], [22, 26, 60, 34, 26, 46]],
    palm: [-46, 10, 35, -8, 2, 44, 14, 0, 42], wrist: [-92, 20], hot: [166, -41], order: [1, 3, 2, 0], back: 0,
  },
  grab: {
    fingers: [[-6, 26, 38, 74, 92, 50], [18, -32, 74, -76, 120, -42], [32, -18, 98, -52, 130, -10], [34, 6, 88, -14, 116, 18]],
    palm: [-46, 6, 35, -10, 0, 45, 14, -4, 44], wrist: [-94, 10], hot: [88, 8], order: [1, 2, 0, 3], back: 0,
  },
  push: {
    fingers: [[6, 26, 30, 62, 24, 96], [16, -32, 30, -84, 26, -134], [0, -34, 8, -90, 6, -146], [-18, -28, -14, -78, -14, -122]],
    palm: [-40, 14, 34, -10, 6, 45, 4, -8, 43], wrist: [-92, 24], hot: [47, -14], order: [3, 2, 0, 1], back: 0, wall: 47,
  },
  strain: {
    fingers: [[4, 30, 34, 60, 20, 100], [18, -26, 40, -78, 18, -122], [2, -34, 20, -96, -8, -138], [-20, -26, -14, -80, -40, -112]],
    palm: [-44, 22, 36, -8, 8, 48, 6, -4, 46], wrist: [-90, 44], hot: [50, -8], order: [3, 2, 0, 1], back: 0, wall: 50,
  },
  pull: {
    fingers: [[-26, -18, -2, -56, 36, -44], [16, -26, 58, -26, 16, -18], [18, 0, 64, 2, 18, 6], [12, 26, 54, 30, 14, 30]],
    palm: [-34, 26, 34, -8, 6, 43, 4, 0, 40], wrist: [-60, 82], hot: [22, 2], order: [3, 2, 1, 0], back: 0,
  },
  thumb: {
    fingers: [[-14, -26, -8, -78, 8, -126], [16, -22, 60, -22, 18, -14], [20, 4, 66, 6, 20, 10], [12, 30, 54, 34, 14, 34]],
    palm: [-42, 12, 35, -10, 4, 45, 2, 2, 43], wrist: [-92, 20], hot: [0, 0], order: [3, 2, 1, 0], back: 0,
  },
};

const THICK = [21, 20, 21, 18] as const;
const LINE = 7;
const WHITE = PAPER;
const QUILT = mix(TURQUOISE, PAPER, 0.18);
const SEAMS = mix(TURQUOISE, INK, 0.45);
const N = 4 * 6 + 9 + 2 + 2 + 1;

/**
 * The player's hand: a conductor's white glove. It melts from one gesture into the next on springs, so call `update` every
 * frame. One draw call.
 */
export class HandView {
  readonly view: Container;
  private readonly batch = new InkBatch(null, 'hand');
  /** All numbers of the present shape, with their speeds. */
  private readonly now = new Float32Array(N);
  private readonly speed = new Float32Array(N);
  private readonly goal = new Float32Array(N);
  private fresh = true;
  private time = 0;
  private press = 0;
  private pressV = 0;
  private lastX = 0;
  private lastY = 0;
  private lean = 0;

  constructor(opts: { boil?: number } = {}) {
    this.view = new Container({ label: 'hand', children: [this.batch.view] });
    this.batch.boil = opts.boil ?? 1;
  }

  destroy(): void {
    this.batch.destroy();
    this.view.destroy();
  }

  update(h: HandPose, dt: number): void {
    this.time += dt;
    const t = this.time;
    const shape = SHAPES[h.gesture];
    const g = this.goal;
    let k = 0;
    for (const f of shape.fingers) for (const v of f) g[k++] = v;
    for (const v of shape.palm) g[k++] = v;
    g[k++] = shape.wrist[0];
    g[k++] = shape.wrist[1];
    g[k++] = shape.hot[0];
    g[k++] = shape.hot[1];
    g[k++] = shape.back;
    const want = h.press ?? 0;
    if (this.fresh) {
      this.now.set(g);
      this.press = want;
      this.lastX = h.x;
      this.lastY = h.y;
      this.fresh = false;
    }
    // Springs with one lively overshoot. Small steps, so that a slow frame cannot blow them up.
    const steps = Math.max(1, Math.ceil(dt / 0.008));
    const s = dt / steps;
    for (let j = 0; j < steps; j++) {
      for (let i = 0; i < N; i++) {
        this.speed[i]! += ((g[i]! - this.now[i]!) * 2100 - this.speed[i]! * 52) * s;
        this.now[i]! += this.speed[i]! * s;
      }
      this.pressV += ((want - this.press) * 1500 - this.pressV * 30) * s;
      this.press += this.pressV * s;
    }
    if (dt > 0) {
      // The hand trails its own movement a little.
      const vx = (h.x - this.lastX) / dt;
      const vy = (h.y - this.lastY) / dt;
      this.lean += (Math.max(-0.3, Math.min(0.3, vy * 0.00016 - vx * 0.00004)) - this.lean) * (1 - Math.pow(2, -dt / 0.05));
      this.lastX = h.x;
      this.lastY = h.y;
    }
    this.draw(h, shape, t);
  }

  private draw(h: HandPose, shape: Shape, t: number): void {
    const b = this.batch;
    const v = this.now;
    const size = h.scale ?? 1;
    const GLOVE = h.warm ? QUILT : WHITE;
    const strain = h.strain ?? (h.gesture === 'strain' ? 0.7 : 0);
    const p = this.press;
    const [hx, hy] = [v[35]!, v[36]!];
    const a = (h.angle ?? 0) + this.lean * (shape.wall === undefined ? 1 : 0.3);
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const flip = h.flip ? -1 : 1;
    const shake = strain * 1.6;
    const jx = shake * Math.sin(t * 77);
    const jy = shake * Math.sin(t * 91 + 1);
    // Leaning on something: shorter towards it, broader along it, and nothing goes through it.
    const sx = 1 - 0.3 * p;
    const sy = 1 + 0.27 * p;
    const wall = shape.wall === undefined ? Infinity : 2 + 3 * (1 - p);
    const X = (x: number, y: number, r = 0): number => {
      const u = Math.min((x - hx) * sx + jx, wall - r * (1 - 0.45 * p));
      const w = (y - hy) * sy + jy;
      return h.x + (u * cos - w * sin) * size * flip;
    };
    const Y = (x: number, y: number, r = 0): number => {
      const u = Math.min((x - hx) * sx + jx, wall - r * (1 - 0.45 * p));
      const w = (y - hy) * sy + jy;
      return h.y + (u * sin + w * cos) * size;
    };
    b.begin(h.x, h.y);
    const lw = LINE * size;

    // -- sleeve and cuff
    const [wx, wy] = [v[33]!, v[34]!];
    const heel = { x: v[24]!, y: v[25]! };
    const l = Math.hypot(wx - heel.x, wy - heel.y) || 1;
    const [dx, dy] = [(wx - heel.x) / l, (wy - heel.y) / l];
    const along = (d: number, side: number): [number, number] => {
      const x = wx + dx * d - dy * side;
      const y = wy + dy * d + dx * side;
      return [X(x, y), Y(x, y)];
    };
    const sleeve = [...along(6, 0), ...along(32, 0), ...along(58, 1)];
    const sw = [34 * size, 38 * size, 42 * size];
    b.ribbon([...along(4, 0), ...along(32, 0), ...along(62, 1)], sw.map((w) => w + lw), INK);
    b.ribbon(sleeve, sw, TURQUOISE, 0, [0.1, 0.3, 0.5]);
    for (const side of [-15, 0]) {
      const c = along(38, side + 6);
      b.disc(c[0], c[1], 5.4 * size, SUNFLOWER, 2.4 * size);
    }

    // -- ink of the whole silhouette
    const palm: number[] = [];
    const pr: number[] = [];
    for (let i = 0; i < 3; i++) {
      // The lumps swell too, but stay on this side of the surface.
      const r = (v[26 + i * 3]! * (1 + 0.15 * p)) / (1 - 0.45 * p);
      palm.push(X(v[24 + i * 3]!, v[25 + i * 3]!, r), Y(v[24 + i * 3]!, v[25 + i * 3]!, r));
      pr.push(v[26 + i * 3]! * size * (1 + 0.15 * p));
    }
    const dense = smoothLine(palm, 5);
    const denseR = smoothNumbers(pr, 5);
    const lump = (grow: number, color: number, tone: number): void => {
      b.ribbon(dense, denseR.map((r) => r + grow), color, 0, tone);
      for (let i = 0; i < 3; i++) b.disc(palm[i * 2]!, palm[i * 2 + 1]!, pr[i]! + grow, color, 0, tone);
    };
    lump(lw, INK, 0);
    const fingers = [0, 1, 2, 3].map((f) => {
      const o = f * 6;
      const r = THICK[f]!;
      const raw = [X(v[o]!, v[o + 1]!, r), Y(v[o]!, v[o + 1]!, r), X(v[o + 2]!, v[o + 3]!, r), Y(v[o + 2]!, v[o + 3]!, r), X(v[o + 4]!, v[o + 5]!, r * 1.05), Y(v[o + 4]!, v[o + 5]!, r * 1.05)];
      const line = smoothLine(raw, 7);
      const n = line.length / 2;
      const w: number[] = [];
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1);
        // Thicker at the pad, a little waist behind it.
        w.push(r * size * (0.98 - 0.08 * Math.sin(u * Math.PI) + 0.1 * u) * (1 + (shape.wall ? 0.12 * p * u : 0)));
      }
      return { line, w, n, mid: (n - 1) / 2 };
    });
    for (const f of fingers) {
      b.ribbon(f.line, f.w.map((w) => w + lw), INK);
      for (const j of [f.mid, f.n - 1]) b.disc(f.line[j * 2]!, f.line[j * 2 + 1]!, f.w[j]! + lw, INK);
    }
    // -- glove
    lump(0, GLOVE, 0);
    b.disc(palm[0]!, palm[1]!, pr[0]!, GLOVE, 0, 0, 0.42);
    b.disc(palm[2]!, palm[3]!, pr[1]!, GLOVE, 0, -0.05, 0.42);
    for (const i of shape.order) {
      const f = fingers[i]!;
      // The finger's own outline grows out of the palm, so that the joint stays open.
      b.ribbon(f.line, f.w.map((w, j) => w + lw * 0.92 * smooth((j / (f.n - 1) - 0.12) / 0.3)), INK);
      for (const j of [f.mid, f.n - 1]) b.disc(f.line[j * 2]!, f.line[j * 2 + 1]!, f.w[j]! + lw * 0.92, INK);
      b.disc(f.line[f.mid * 2]!, f.line[f.mid * 2 + 1]!, f.w[f.mid]!, GLOVE, 0, -0.1, 0.5);
      b.ribbon(f.line, f.w, GLOVE, 0, -0.12, 0.62);
      b.disc(f.line[f.n * 2 - 2]!, f.line[f.n * 2 - 1]!, f.w[f.n - 1]!, GLOVE, 0, -0.1, 0.5);
      b.disc(f.line[0]!, f.line[1]!, f.w[0]! * 0.98, GLOVE);
    }
    const back = v[37]!;
    if (h.warm) {
      // Quilted, and a heart that somebody has sewn on.
      const [mx, my, nx, ny] = [v[27]!, v[28]!, v[30]!, v[31]!];
      const [cx, cy] = [(mx + nx) / 2, (my + ny) / 2];
      const across = (x0: number, y0: number, x1: number, y1: number): void => b.ribbon([X(cx + x0, cy + y0), Y(cx + x0, cy + y0), X(cx + x1, cy + y1), Y(cx + x1, cy + y1)], [1 * size, 2.2 * size, 1 * size].slice(0, 2), SEAMS);
      for (const d of [-22, 0, 22]) {
        across(d - 30 + Math.abs(d) * 0.3, -30 + Math.abs(d) * 0.3, d + 30 - Math.abs(d) * 0.3, 30 - Math.abs(d) * 0.3);
        across(d + 30 - Math.abs(d) * 0.3, -30 + Math.abs(d) * 0.3, d - 30 + Math.abs(d) * 0.3, 30 - Math.abs(d) * 0.3);
      }
      const heart = (grow: number, color: number, tone: number): void => {
        for (const k of [-1, 1]) {
          const [x, y] = [X(cx + k * 6.4, cy - 4), Y(cx + k * 6.4, cy - 4)];
          b.disc(x, y, 7.6 * size + grow, color, 0, tone);
          b.ribbon([x, y, X(cx, cy + 12), Y(cx, cy + 12)], [7.6 * size + grow, 1.4 * size + grow], color, 0, tone);
        }
      };
      heart(3.4 * size, INK, 0);
      heart(0, TOMATO, 0.2);
    } else if (back > 0.05) {
      // Darts on the back of the hand.
      for (const [x0, y0, x1, y1] of [[-22, -19, 12, -23], [-24, 0, 14, -3], [-22, 19, 10, 17]] as const) {
        b.ribbon([X(x0, y0), Y(x0, y0), X((x0 + x1) / 2, (y0 + y1) / 2 - 1), Y((x0 + x1) / 2, (y0 + y1) / 2 - 1), X(x1, y1), Y(x1, y1)], [3.6 * size * back, 3 * size * back, 1 * size * back], INK);
      }
    }
    // -- rolled edge of the glove
    const cuff = [...along(0, -38), ...along(-3, 0), ...along(0, 38)];
    const cw = 13 * size;
    for (const i of [0, 2]) b.disc(cuff[i * 2]!, cuff[i * 2 + 1]!, cw + lw * 0.9, INK);
    b.ribbon(cuff, cw + lw * 0.9, INK);
    for (const i of [0, 2]) b.disc(cuff[i * 2]!, cuff[i * 2 + 1]!, cw, TOMATO, 0, i ? 0.6 : 0.1);
    b.ribbon(cuff, cw, TOMATO, 0, [0.1, 0.25, 0.6]);
    b.ribbon([...along(-5, -34), ...along(-8, 0), ...along(-5, 30)], 1.6 * size, mix(TOMATO, PAPER, 0.7));

    // Effort: marks around the palm and drops flying off.
    if (strain > 0.05) {
      for (let i = 0; i < 3; i++) {
        const u = (t * 1.6 + i / 3) % 1;
        const ang = -2.1 - i * 0.42;
        const r = (62 + 66 * u) * size;
        const x = X(v[27]!, v[28]!) + Math.cos(ang) * r * flip;
        const y = Y(v[27]!, v[28]!) + Math.sin(ang) * r + 60 * u * u * size;
        const q = 7.5 * size * strain * Math.min(1, (1 - u) * 4);
        // A drop: round in front, its tail where it came from.
        const vx = Math.cos(ang) * flip;
        const vy = Math.sin(ang) + 1.8 * u;
        const l = Math.hypot(vx, vy) || 1;
        const tail = [x, y, x - (vx / l) * q * 1.3, y - (vy / l) * q * 1.3, x - (vx / l) * q * 2.5, y - (vy / l) * q * 2.5];
        const e = 3.4 * size * Math.min(1, q / 3);
        b.disc(x, y, q + e, INK);
        b.ribbon(tail, [q + e, q * 0.62 + e, e * 0.5], INK);
        b.disc(x, y, q, mix(TURQUOISE, PAPER, 0.62));
        b.ribbon(tail, [q, q * 0.55, 0], mix(TURQUOISE, PAPER, 0.62));
      }
    }
    if (shape.wall !== undefined && p > 0.25) {
      // Contact: short strokes that jump off the surface.
      for (const [d, r] of [[-1, 150], [1, 118]] as const) {
        for (let i = 0; i < 2; i++) {
          const y = hy + d * (r + i * 20);
          const n0 = hx - 4 - i * 14;
          b.ribbon([X(n0, y), Y(n0, y), X(n0 - 20 * p, y + d * 16 * p), Y(n0 - 20 * p, y + d * 16 * p)], [3.6 * size * p, 1.2 * size * p], INK);
        }
      }
    }
    b.end(t);
  }
}

function smooth(t: number): number {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  return k * k * (3 - 2 * k);
}

/** A soft line through three points: `n` pieces for each half. */
function smoothLine(p: readonly number[], n: number): number[] {
  const [x0, y0, x1, y1, x2, y2] = p as [number, number, number, number, number, number];
  const mx = (x2 - x0) / 2;
  const my = (y2 - y0) / 2;
  const out: number[] = [];
  const half = (ax: number, ay: number, bx: number, by: number, ux: number, uy: number, vx: number, vy: number, last: boolean): void => {
    for (let i = 0; i < n + (last ? 1 : 0); i++) {
      const t = i / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const h1 = 2 * t3 - 3 * t2 + 1;
      const h2 = t3 - 2 * t2 + t;
      const h3 = 3 * t2 - 2 * t3;
      const h4 = t3 - t2;
      out.push(h1 * ax + h2 * ux + h3 * bx + h4 * vx, h1 * ay + h2 * uy + h3 * by + h4 * vy);
    }
  };
  half(x0, y0, x1, y1, (x1 - x0) * 1.1 - mx * 0.1, (y1 - y0) * 1.1 - my * 0.1, mx, my, false);
  half(x1, y1, x2, y2, mx, my, (x2 - x1) * 1.1 - mx * 0.1, (y2 - y1) * 1.1 - my * 0.1, true);
  return out;
}

function smoothNumbers(p: readonly number[], n: number): number[] {
  const out: number[] = [];
  for (let i = 0; i <= 2 * n; i++) {
    const t = i / n;
    const k = Math.min(1, Math.floor(t));
    out.push(p[k]! + (p[k + 1]! - p[k]!) * (t - k));
  }
  return out;
}
