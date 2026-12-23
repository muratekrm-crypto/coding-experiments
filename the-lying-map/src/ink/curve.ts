import { sway, type Random } from './random.ts';

export type Pt = readonly [number, number];

/** Where the light comes from on every sheet: a unit vector towards it (y points down). */
export const LIGHT: Pt = [-0.62, -0.785];

/** How far a direction is turned from the light: -1 full light, 1 full shade. */
export const shadeOf = (nx: number, ny: number) => -(nx * LIGHT[0] + ny * LIGHT[1]);

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const along = (a: Pt, b: Pt, t: number): Pt => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
export const clamp = (v: number, low = 0, high = 1) => (v < low ? low : v > high ? high : v);
/** 0 below a, 1 above b, soft between */
export const ease = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** A smooth curve through a few points (Catmull-Rom), `steps` pieces from one to the next. */
export function smooth(points: readonly Pt[], closed = false, steps = 7): Pt[] {
  const n = points.length;
  if (n < 3) return points.slice();
  const get = (i: number) => (closed ? points[(i + n) % n] : points[clamp(i, 0, n - 1)]);
  const out: Pt[] = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = get(i - 1);
    const b = get(i);
    const c = get(i + 1);
    const d = get(i + 2);
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      out.push([bend(a[0], b[0], c[0], d[0], t), bend(a[1], b[1], c[1], d[1], t)]);
    }
  }
  if (!closed) out.push(points[n - 1]);
  return out;
}

export const bend = (a: number, b: number, c: number, d: number, t: number) =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

export function lengthOf(points: readonly Pt[]): number {
  let sum = 0;
  for (let i = 1; i < points.length; i++) sum += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  return sum;
}

/** The same line with its points evenly spread, at most `step` apart. */
export function resample(points: readonly Pt[], step: number, closed = false): Pt[] {
  const line = closed ? [...points, points[0]] : points;
  const total = lengthOf(line);
  const n = Math.max(closed ? 3 : 1, Math.ceil(total / step));
  const out: Pt[] = [];
  let i = 1;
  let walked = 0;
  for (let k = 0; k < (closed ? n : n + 1); k++) {
    const want = (total * k) / n;
    for (;;) {
      const piece = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
      if (walked + piece >= want - 1e-9 || i === line.length - 1) {
        out.push(along(line[i - 1], line[i], piece ? clamp((want - walked) / piece) : 0));
        break;
      }
      walked += piece;
      i++;
    }
  }
  return out;
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function boundsOf(points: readonly Pt[]): Box {
  const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  for (const [x, y] of points) {
    if (x < box.left) box.left = x;
    if (x > box.right) box.right = x;
    if (y < box.top) box.top = y;
    if (y > box.bottom) box.bottom = y;
  }
  return box;
}

export function inside(points: readonly Pt[], x: number, y: number): boolean {
  let odd = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
  }
  return odd;
}

/** Twice the area with its sign: positive when the outline runs clockwise on screen. */
export function turnOf(points: readonly Pt[]): number {
  let sum = 0;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) sum += points[j][0] * points[i][1] - points[i][0] * points[j][1];
  return sum;
}

export const shift = (points: readonly Pt[], dx: number, dy: number): Pt[] => points.map(([x, y]) => [x + dx, y + dy]);

/** Grows a shape from a point of its own. */
export const swellFrom = (points: readonly Pt[], cx: number, cy: number, kx: number, ky = kx): Pt[] =>
  points.map(([x, y]) => [cx + (x - cx) * kx, cy + (y - cy) * ky]);

export interface BlobShape {
  points?: number;
  /** how far from an ellipse, 0 to about 0.4 */
  rough?: number;
  turn?: number;
}

/** A round thing by a steady hand: out of true by a hair, without corners. */
export function disc(r: Random, cx: number, cy: number, rx: number, ry = rx, out = 0.02): Pt[] {
  const p = r.between(0, 6.28);
  const q = r.between(0, 6.28);
  return Array.from({ length: 40 }, (_, i): Pt => {
    const a = (i / 40) * Math.PI * 2;
    const d = 1 + out * (Math.sin(2 * a + p) + 0.6 * Math.sin(3 * a + q));
    return [cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d];
  });
}

/** A closed, soft, never quite even outline, clockwise from the left. */
export function blob(r: Random, cx: number, cy: number, rx: number, ry: number, { points = 9, rough = 0.1, turn = 0 }: BlobShape = {}): Pt[] {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const start = Math.PI + r.between(-0.3, 0.3);
  const knots: Pt[] = [];
  for (let i = 0; i < points; i++) {
    const a = start + ((i + r.between(-0.22, 0.22)) / points) * Math.PI * 2;
    const k = 1 + r.between(-rough, rough);
    const x = Math.cos(a) * rx * k;
    const y = Math.sin(a) * ry * k;
    knots.push([cx + x * c - y * s, cy + x * s + y * c]);
  }
  return smooth(knots, true, 6);
}

export interface LeafEdge {
  /** the whole edge as one line, bulging out between small notches */
  edge: Pt[];
  /** how many points of `edge` one leaf takes */
  steps: number;
}

/** Runs round an outline in small uneven bulges, the way a pen writes foliage: out, round, and back with a little hook. */
export function leafEdge(r: Random, outline: readonly Pt[], size: number, depth: number, steps = 5): LeafEdge {
  const path = resample(outline, size * 0.25, true);
  const n = path.length;
  const out = turnOf(path) > 0 ? 1 : -1;
  const edge: Pt[] = [];
  let i = 0;
  while (i < n) {
    let hop = Math.max(2, Math.round((size * r.between(0.62, 1.4)) / (size * 0.25)));
    if (n - i - hop < 2) hop = n - i;
    const a = path[i % n];
    const b = path[(i + hop) % n];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    const nx = (dy / l) * out;
    const ny = (-dx / l) * out;
    const high = depth * r.between(0.6, 1.35) * Math.min(1.2, l / size);
    const lean = r.between(-0.1, 0.24);
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const up = Math.sin(Math.PI * Math.pow(t, 0.85)) * high;
      const slide = Math.sin(Math.PI * t) * lean * l;
      const p = path[(i + Math.round(hop * t)) % n];
      edge.push([p[0] + nx * up + (dx / l) * slide, p[1] + ny * up + (dy / l) * slide]);
    }
    i += hop;
  }
  return { edge, steps };
}

/** Maps (s, t) in 0..1 onto a four-cornered face: a is (0,0), b (1,0), c (1,1), d (0,1). */
export type Face = (s: number, t: number) => Pt;
export const face = (a: Pt, b: Pt, c: Pt, d: Pt): Face => (s, t) => along(along(a, b, s), along(d, c, s), t);
export const cornersOf = (f: Face): Pt[] => [f(0, 0), f(1, 0), f(1, 1), f(0, 1)];
/** A smaller face on a face. */
export const part = (f: Face, s0: number, t0: number, s1: number, t1: number): Face => (s, t) => f(mix(s0, s1, s), mix(t0, t1, t));

/** A straight line as a hand draws it: hardly bowed, never exact. */
export const byHand = (r: Random, a: Pt, b: Pt, bow = 0.012): Pt[] => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const k = r.between(-bow, bow);
  return [a, [a[0] + dx * 0.33 - dy * k, a[1] + dy * 0.33 + dx * k], [a[0] + dx * 0.7 - dy * k * 0.7, a[1] + dy * 0.7 + dx * k * 0.7], b];
};

/** An outline pushed about gently, like a shape painted without tracing the line exactly. */
export function loose(points: readonly Pt[], amount: number, wave: number, phase: number): Pt[] {
  let s = 0;
  return points.map(([x, y], i) => {
    if (i) s += Math.hypot(x - points[i - 1][0], y - points[i - 1][1]);
    return [x + sway(phase + s / wave) * amount, y + sway(phase + 300 + s / wave) * amount];
  });
}
