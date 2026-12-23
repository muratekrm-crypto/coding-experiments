/**
 * Faces, bodies and hands, on top of render/kit.ts. How to use it: docs/engine/people.md.
 *
 * - Everything here is drawn in units of half a stage px: a head is about 480 units high. Heights are in the same unit.
 * - Everybody is written down looking to the viewer's right. `flip` turns the coordinates round, not the picture,
 *   so whatever has only one side (buttons, a pencil behind an ear) is placed for the finished picture.
 * - `pose` turns and nods a head: points move as if they lay on the skull. Good for about 20 degrees each way.
 */
import { LOOK, PITCH } from '../render/cuts.ts';
import { Kit, P, noise, poly, rng, type Box, type Cut, type FormOpts, type Profile, type Shape } from '../render/kit.ts';

/** Stage px per unit. */
export const U = .5;
/** How far the lines of a modelled form are pushed aside per unit of height. */
const BEND = .6;

// ───────────────────────────────────────────────────────────── curves

/** A point. The third value is the width of a stroke there, or 1 for a sharp corner of an outline. */
export type Pt = readonly [x: number, y: number, w?: number];
type P3 = [number, number, number];

/** Dense points along a smooth curve (centripetal Catmull-Rom). `sharp` tells at which points it breaks. */
export function trace(pts: readonly Pt[], closed = false, sharp: (i: number) => boolean = () => false, step = 3): P3[] {
  const n = pts.length, out: P3[] = []; if (n < 2) return pts.map(p => [p[0], p[1], p[2] ?? 0]);
  const at = (i: number) => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))]!, has = (i: number) => closed || (i >= 0 && i < n);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const b = at(i), c = at(i + 1), cut0 = !has(i - 1) || sharp(closed ? i % n : i), cut1 = !has(i + 2) || sharp((i + 1) % n);
    const a = cut0 ? [2 * b[0] - c[0], 2 * b[1] - c[1]] as const : at(i - 1), e = cut1 ? [2 * c[0] - b[0], 2 * c[1] - b[1]] as const : at(i + 2);
    const len = Math.hypot(c[0] - b[0], c[1] - b[1]); if (len < 1e-6) continue;
    const t1 = Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])) || 1e-3, t2 = t1 + Math.sqrt(len), t3 = t2 + (Math.sqrt(Math.hypot(e[0] - c[0], e[1] - c[1])) || 1e-3), k = Math.max(1, Math.ceil(len / step));
    for (let j = 0; j < k; j++) {
      const u = j / k, t = t1 + (t2 - t1) * u, q = (d: 0 | 1) => { const A1 = (t1 - t) / t1 * a[d] + t / t1 * b[d], A2 = (t2 - t) / (t2 - t1) * b[d] + (t - t1) / (t2 - t1) * c[d], A3 = (t3 - t) / (t3 - t2) * c[d] + (t - t2) / (t3 - t2) * e[d], B1 = (t2 - t) / t2 * A1 + t / t2 * A2, B2 = (t3 - t) / (t3 - t1) * A2 + (t - t1) / (t3 - t1) * A3; return (t2 - t) / (t2 - t1) * B1 + (t - t1) / (t2 - t1) * B2; };
      const w0 = b[2] ?? 0, w1 = c[2] ?? 0; out.push([q(0), q(1), w0 + (w1 - w0) * u * u * (3 - 2 * u)]);
    }
  }
  if (!closed) { const l = pts[n - 1]!; out.push([l[0], l[1], l[2] ?? 0]); }
  return out;
}

/** The nearest spot of a traced line: distance along it, signed distance from it (positive on the right hand going forward), its width value, and whether it lies past an end. */
export interface Near { s: number; d: number; w: number; past: boolean }
export function nearest(l: P3[], cum: number[], x: number, y: number, r: Near): Near {
  let best = 1e18; const n = l.length - 1;
  for (let i = 0; i < n; i++) {
    const a = l[i]!, b = l[i + 1]!, dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy || 1e-9; let t = ((x - a[0]) * dx + (y - a[1]) * dy) / q; const past = (i === 0 && t < 0) || (i === n - 1 && t > 1); t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = x - a[0] - dx * t, ey = y - a[1] - dy * t, e = ex * ex + ey * ey; if (e >= best) continue;
    best = e; r.s = cum[i]! + Math.sqrt(q) * t; r.d = (dx * ey - dy * ex >= 0 ? 1 : -1) * Math.sqrt(e); r.w = a[2] + (b[2] - a[2]) * t; r.past = past;
  }
  return r;
}
export const lengths = (l: P3[]) => { const c = [0]; for (let i = 1; i < l.length; i++) c.push(c[i - 1]! + Math.hypot(l[i]![0] - l[i - 1]![0], l[i]![1] - l[i - 1]![1])); return c; };

/** Tabulates a slow function on a coarse net and reads it back smoothly. */
export function net(b: Box, cell: number, f: (x: number, y: number) => number): (x: number, y: number) => number {
  const nx = Math.ceil((b[2] - b[0]) / cell) + 5, ny = Math.ceil((b[3] - b[1]) / cell) + 5, x0 = b[0] - 2 * cell, y0 = b[1] - 2 * cell, t = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) t[j * nx + i] = f(x0 + i * cell, y0 + j * cell);
  return spread(t, nx, ny, x0, y0, cell);
}
/** A function of the plate that also knows how it rises. */
type Field = (x: number, y: number, out: { v: number; gx: number; gy: number }) => void;
/** Where a kit that draws only a window of a plate (`patch` in person.ts) has its corner on that plate, px. */
export const corner = new WeakMap<Kit, readonly [number, number]>();
let PX = new Int32Array(0), PH = new Float32Array(0);
/** The same as a net, with the slope. */
function field(b: Box, cell: number, f: (x: number, y: number) => number): Field {
  const nx = Math.ceil((b[2] - b[0]) / cell) + 5, ny = Math.ceil((b[3] - b[1]) / cell) + 5, x0 = b[0] - 2 * cell, y0 = b[1] - 2 * cell, t = new Float32Array(nx * ny), ic = 1 / cell;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) t[j * nx + i] = f(x0 + i * cell, y0 + j * cell);
  return (x, y, out) => {
    const u = Math.max(1, Math.min(nx - 2.001, (x - x0) * ic)), v = Math.max(1, Math.min(ny - 2.001, (y - y0) * ic)), i = u | 0, j = v | 0, a = u - i, b = v - j, a2 = a * a, b2 = b * b, a1 = 1 - a, b1 = 1 - b;
    const p0 = a1 * a1 * a1 / 6, p1 = (3 * a2 * a - 6 * a2 + 4) / 6, p3 = a2 * a / 6, p2 = 1 - p0 - p1 - p3, q0 = b1 * b1 * b1 / 6, q1 = (3 * b2 * b - 6 * b2 + 4) / 6, q3 = b2 * b / 6, q2 = 1 - q0 - q1 - q3, P0 = -a1 * a1 / 2, P1 = (3 * a2 - 4 * a) / 2, P3 = a2 / 2, P2 = -P0 - P1 - P3, Q0 = -b1 * b1 / 2, Q1 = (3 * b2 - 4 * b) / 2, Q3 = b2 / 2, Q2 = -Q0 - Q1 - Q3;
    let V = 0, X = 0, Y = 0, r = (j - 1) * nx + i - 1; for (let k = 0; k < 4; k++, r += nx) { const A = t[r]!, B = t[r + 1]!, C = t[r + 2]!, D = t[r + 3]!, h = A * p0 + B * p1 + C * p2 + D * p3, w = k === 0 ? q0 : k === 1 ? q1 : k === 2 ? q2 : q3; V += h * w; X += (A * P0 + B * P1 + C * P2 + D * P3) * w; Y += h * (k === 0 ? Q0 : k === 1 ? Q1 : k === 2 ? Q2 : Q3); }
    out.v = V; out.gx = X * ic; out.gy = Y * ic;
  };
}
/** Cubic B-spline over a net: twice smooth, so that no line of the engraving shows a kink. */
function spread(t: Float32Array, nx: number, ny: number, x0: number, y0: number, cell: number): (x: number, y: number) => number {
  const ic = 1 / cell; return (x, y) => {
    const u = Math.max(1, Math.min(nx - 2.001, (x - x0) * ic)), v = Math.max(1, Math.min(ny - 2.001, (y - y0) * ic)), i = u | 0, j = v | 0, a = u - i, b = v - j, a1 = 1 - a, b1 = 1 - b, a2 = a * a, b2 = b * b;
    const p0 = a1 * a1 * a1 / 6, p1 = (3 * a2 * a - 6 * a2 + 4) / 6, p3 = a2 * a / 6, p2 = 1 - p0 - p1 - p3, q0 = b1 * b1 * b1 / 6, q1 = (3 * b2 * b - 6 * b2 + 4) / 6, q3 = b2 * b / 6, q2 = 1 - q0 - q1 - q3, o = (j - 1) * nx + i - 1;
    const row = (k: number) => t[k]! * p0 + t[k + 1]! * p1 + t[k + 2]! * p2 + t[k + 3]! * p3;
    return row(o) * q0 + row(o + nx) * q1 + row(o + 2 * nx) * q2 + row(o + 3 * nx) * q3;
  };
}

const sheet = (w: number, h: number) => (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h })) as OffscreenCanvas;
/** Blows an outline up like a skin of rubber: 0 at the edge, 1 where it stands highest, no ridges anywhere. */
export function balloon(s: Shape, cells = 54): (x: number, y: number) => number {
  const [x0, y0, x1, y1] = s.b, c = Math.max(x1 - x0, y1 - y0) / cells, nx = Math.ceil((x1 - x0) / c) + 8, ny = Math.ceil((y1 - y0) / c) + 8, ox = x0 - 4 * c, oy = y0 - 4 * c;
  const g = sheet(nx, ny).getContext('2d', { willReadFrequently: true })!; g.setTransform(1 / c, 0, 0, 1 / c, -ox / c, -oy / c); g.fill(s.p); g.lineWidth = c * 1.5; g.stroke(s.p); // a cell wider than the outline: the exact edge comes from the drawing kit
  const m = g.getImageData(0, 0, nx, ny).data, u = new Float32Array(nx * ny), cellsIn: number[] = []; for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) if (m[(j * nx + i) * 4 + 3]! > 110) cellsIn.push(j * nx + i);
  const om = 1.9; for (let it = 0; it < 78; it++) for (const k of cellsIn) u[k] = u[k]! + om * ((u[k - 1]! + u[k + 1]! + u[k - nx]! + u[k + nx]! + 1) * .25 - u[k]!);
  let top = 1e-6; for (const k of cellsIn) top = Math.max(top, u[k]!); for (let k = 0; k < u.length; k++) u[k] = Math.max(0, u[k]! / top);
  return spread(u, nx, ny, ox + c * .5, oy + c * .5, c);
}

// ───────────────────────────────────────────────────────────── drawing

export interface Form extends Omit<FormOpts, 'flow' | 'mid' | 'fn'> {
  /** Relief in units from a Clay or a function of the finished picture's coordinates; t = 0 at the edge, 1 further in than `bevel`. */
  clay?: Clay;
  /** Extra relief, written in the author's coordinates. */
  fn?: (x: number, y: number, t: number) => number;
  /** Lines follow a guide: along it, or across it like rings round a sleeve. */
  along?: readonly Pt[]; across?: readonly Pt[];
  /** Circles around a point; with `arms` they are so many spirals wound into each other. */
  round?: Pt; arms?: number;
  /** A thin black shadow on whatever lies below, so that one form stands off the next. Units. */
  halo?: number;
  /** Black strokes to be drawn on the form; those of the clay are drawn anyway. */
  creases?: Pt[][] | undefined;
}
export type Outline = readonly Pt[] | string | Shape;
const isShape = (o: Outline): o is Shape => typeof o === 'object' && 'p' in o;

export interface Pose { /** Middle of the skull and its radii. */ x: number; y: number; rx: number; ry: number; /** Degrees: further round to the right, down. */ turn?: number; nod?: number }

export class Draw {
  readonly flip: boolean;
  private warp: ((x: number, y: number, lift: number) => [number, number]) | null = null;
  private lift = 0;
  private readonly dx: number; private readonly dy: number;
  /** `w` is the width of the plate in units; `move` shifts everything that is drawn. */
  constructor(readonly k: Kit, readonly w: number, o: { flip?: boolean; move?: [number, number] } = {}) { this.flip = !!o.flip; [this.dx, this.dy] = o.move ?? [0, 0]; k.scaleBy(U); }

  /** Turns a head that was drawn at rest. Everything drawn in `fn` moves with it. */
  pose(p: Pose, fn: () => void) {
    const a = (p.turn ?? 0) * Math.PI / 180, b = (p.nod ?? 0) * Math.PI / 180, old = this.warp; if (a || b) this.warp = (x, y, lift) => {
      const X = (x - p.x) / p.rx, Y = (y - p.y) / p.ry, z = Math.sqrt(Math.max(0, 1 - X * X - Y * Y)) * p.rx * .9 + lift;
      return [x + z * Math.sin(a) - (x - p.x) * (1 - Math.cos(a)), y + z * Math.sin(b) - (y - p.y) * (1 - Math.cos(b))];
    };
    fn(); this.warp = old; return this;
  }
  /** What stands off the skull by so much moves more when the head turns: a nose, spectacles, a pipe. */
  off(lift: number, fn: () => void) { const o = this.lift; this.lift = lift; fn(); this.lift = o; return this; }
  /** From the author's coordinates to the plate. */
  at = (x: number, y: number): [number, number] => { const q = this.warp ? this.warp(x, y, this.lift) : [x, y] as [number, number]; q[0] += this.dx; q[1] += this.dy; if (this.flip) q[0] = this.w - q[0]; return q; };
  private map = (p: readonly Pt[]): P3[] => p.map(q => { const [x, y] = this.at(q[0], q[1]); return [x, y, q[2] ?? 0]; });

  /** A closed smooth outline through points; [x, y, 1] is a sharp corner. Or path data with absolute M L C Q Z. */
  shape(o: Outline, closed = true): Shape {
    if (isShape(o)) return o;
    if (typeof o === 'string') return P(o.replace(/(-?[\d.]+)[ ,]+(-?[\d.]+)/g, (_, x, y) => this.at(+x, +y).map(v => v.toFixed(2)).join(' ')));
    const m = this.map(o); return poly(trace(m, closed, i => m[i]![2] === 1).map(q => [q[0], q[1]] as const), closed);
  }
  ell(x: number, y: number, a: number, b = a, rot = 0): Shape { const c = Math.cos(rot * Math.PI / 180), s = Math.sin(rot * Math.PI / 180), p: Pt[] = []; for (let i = 0; i < 12; i++) { const t = i / 12 * Math.PI * 2, u = Math.cos(t) * a, v = Math.sin(t) * b; p.push([x + u * c - v * s, y + u * s + v * c]); } return this.shape(p); }
  /** A stroke of the brush that swells and tapers: the third value of every point is its width there. */
  brush(pts: readonly Pt[]): Shape {
    const l = trace(this.map(pts)), L: [number, number][] = [], R: [number, number][] = [], n = l.length, cap = (q: P3, tx: number, ty: number, w: number) => { for (let j = 1; j < 8; j++) { const t = Math.PI * j / 8, c = Math.cos(t) * w, s = Math.sin(t) * w; L.push([q[0] - ty * c + tx * s, q[1] + tx * c + ty * s]); } };
    for (let i = 0; i < n; i++) {
      const a = l[Math.max(0, i - 1)]!, b = l[Math.min(n - 1, i + 1)]!, q = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / q, ty = (b[1] - a[1]) / q, w = Math.max(.15, l[i]![2] / 2), [x, y] = l[i]!;
      L.push([x - ty * w, y + tx * w]); R.push([x + ty * w, y - tx * w]);
      if (i === n - 1) { if (w > 1) cap(l[i]!, tx, ty, w); L.push(...R.reverse()); const f = l[0]!, g = l[1]!, m = Math.hypot(g[0] - f[0], g[1] - f[1]) || 1; if (f[2] > 2) cap(f, (f[0] - g[0]) / m, (f[1] - g[1]) / m, f[2] / 2); }
    }
    return poly(L);
  }
  /** The outline a chain of discs would have: fingers, sleeves, cords. The third value is the width. */
  limb = (pts: readonly Pt[]) => this.brush(pts);

  // — cutting —
  form(o: Outline, f: Form = {}) {
    const s = this.shape(o), { clay, fn, along, across, round, arms = 0, halo, creases = clay?.creases, ang, base = 0, top = clay || fn ? 0 : 6, ...rest } = f, un = (x: number) => (this.flip ? this.w - x : x) - this.dx, opt: FormOpts = { ...rest, base: base * U, top: top * U };
    if (ang != null) opt.ang = this.flip ? 180 - ang : ang; if (halo) this.k.line(s, halo * 2);
    const c = clay?.fn, more = clay || fn ? (x: number, y: number, t: number) => (c ? c(x, y, t) : 0) + (fn ? fn(un(x), y - this.dy, t) : 0) : null, cell = Math.max(8, Math.min(16, (s.b[2] - s.b[0] + s.b[3] - s.b[1]) / 50));
    if (along || across) { const l = trace(this.map((along ?? across)!), false, undefined, 9), cum = lengths(l), r: Near = { s: 0, d: 0, w: 0, past: false }; this.lines(s, opt, field(s.b, cell, (x, y) => { nearest(l, cum, x, y, r); return along ? r.d : r.s; }), more); }
    else if (round) { const [mx, my] = this.at(round[0], round[1]), wind = (this.flip ? -1 : 1) * arms * PITCH * LOOK[opt.cut ?? 'plain'].pitch / U / (2 * Math.PI); // whole lines, so that they meet again after one turn
      this.lines(s, opt, (x, y, q) => { const a = x - mx, b = y - my, r = Math.max(1, Math.hypot(a, b)), w = wind / r; q.v = r - wind * Math.atan2(b, a); q.gx = (a + b * w) / r; q.gy = (b - a * w) / r; }, more); }
    else if (clay) { const a = (opt.ang ?? 38) * Math.PI / 180, g = Math.cos(a) < 0 ? -1 : 1, i = -Math.sin(a) * g, j = Math.cos(a) * g; this.lines(s, opt, (x, y, q) => { q.v = x * i + y * j; q.gx = i; q.gy = j; }, more, field(s.b, cell, (x, y) => clay.fn(x, y, 1))); }
    else { if (more) opt.fn = (x, y, t) => more(x, y, t) * U; this.k.form(s, opt); }
    if (creases?.length) this.within(s, () => creases.forEach(c => this.black(this.brush(c)))); return this;
  }
  /**
   * Cuts a form whose lines run where `run` is constant, and sets these lines px by px. Two things have to be put right for that:
   * - The press pushes every line aside by the height of the relief. On a head that is too much: where a slope runs against the lines they stand still
   *   and make eyes and whirls like a knot in wood. So most of the height (`mass`) is taken out again, and the lines bend round the form without closing.
   *   Lines with a guide of their own bend hardly at all.
   * - An angle is only known from 0 to 180 degrees. Where a curved line passes through the upright, the count of the lines turns its sign, and the height and the waver of the hand must turn with it.
   */
  private lines(s: Shape, opt: FormOpts, run: Field, more: ((x: number, y: number, t: number) => number) | null, mass?: Field) {
    const { k } = this, W = k.pw, A = k.A, O = (k.O ??= new Float32Array(W * k.ph)), m = k.col.getTransform(), { follow, waver } = LOOK[opt.cut ?? 'plain'], less = Math.max(0, follow - (mass ? BEND : .15)), base = (opt.base ?? 0) / U, rise = (opt.top ?? 0) / U - base; let n = 0;
    if (PX.length < W * k.ph) { PX = new Int32Array(W * k.ph); PH = new Float32Array(W * k.ph); }
    const [cx, cy] = corner.get(k) ?? [0, 0];
    opt.fn = (x, y, t) => { const e = more ? more(x, y, t) : 0; PX[n] = Math.floor(y * m.d + m.f) * W + Math.floor(x * m.a + m.e); PH[n++] = base + rise * t + e; return e * U; };
    k.form(s, { ...opt, ang: 89.9 }); // an angle that nobody else uses marks the px that belong to this form
    const q = { v: 0, gx: 0, gy: 0 }, p = { v: 0, gx: 0, gy: 0 };
    for (let i = 0; i < n; i++) {
      const j = PX[i]!; if (A[j * 2] !== 255) continue; const X = j % W + .5, Y = Math.floor(j / W) + .5, x = (X - m.e) / m.a, y = (Y - m.f) / m.d; run(x, y, q); let { v, gx, gy } = q;
      if (mass) { mass(x, y, p); v -= less * p.v; gx -= less * p.gx; gy -= less * p.gy; } else v -= less * PH[i]!;
      let a = Math.atan2(gy, gx); if (a < 0 || a >= Math.PI) { a += a < 0 ? Math.PI : -Math.PI; v = -v - 2 * follow * PH[i]! - 2 * waver / U * (noise((X / k.scale + cx) * .01, (Y / k.scale + cy) * .01) - .5); }
      const byte = Math.min(254, Math.round(a / Math.PI * 255)), r = (byte / 255 - .5) * Math.PI; A[j * 2] = byte; O[j] = v * U - (Math.cos(r) * Y - Math.sin(r) * X) / k.scale;
    }
  }
  black(o: Outline, a = 1) { this.k.solid(this.shape(o), a); return this; }
  /** Always paper, in any light. */
  white(o: Outline, a = 1) { const c = this.k.key; c.fillStyle = `rgba(0,255,0,${a})`; c.fill(this.shape(o).p); return this; }
  ink(o: Outline, color: string) { this.k.ink(this.shape(o), color); return this; }
  /** One stroke, black. */
  line(...pts: Pt[]) { return this.black(this.brush(pts)); }
  /** One stroke, cut to the paper. */
  cut(...pts: Pt[]) { return this.white(this.brush(pts)); }
  /** One stroke of an ink. */
  stroke(color: string, ...pts: Pt[]) { return this.ink(this.brush(pts), color); }
  within(o: Outline, fn: () => void) {
    // The kit's scratch sheet can only be wiped inside a clip. What an earlier form left on it outside would become part of the next one: so wipe it before.
    const { k } = this, c = (k as unknown as { scr: CanvasRenderingContext2D }).scr; c.save(); c.resetTransform(); c.clearRect(0, 0, k.pw, k.ph); c.restore(); k.within(this.shape(o), fn); return this;
  }
  region(id: string, o: Outline, pad = 0) { this.k.region(id, this.shape(o), pad / 1); return this; }
  clay() { return new Clay(this); }
}

// ───────────────────────────────────────────────────────────── clay

/**
 * The relief of a head or a body: built up like a small sculpture, evaluated for every px of whatever is cut out of it.
 * Several forms may share one Clay: then they are planes of the same body with their own direction of cutting.
 */
export class Clay {
  private ops: { b: Box; f: (h: number, x: number, y: number) => number }[] = [];
  /** Black strokes that belong to the folds: the form that carries this clay draws them on itself. */
  readonly creases: Pt[][] = [];
  private body: (x: number, y: number, t: number) => number = () => 0;
  constructor(private readonly d: Draw) {}

  /** The mass itself: an outline blown up to `h`. `full` 0.5 is a ball, less is boxier, 1 a tent. Give the form a `bevel` for how sharply it turns at the edge. */
  mass(o: Outline, h: number, full = .5, base = 0) { const f = balloon(this.d.shape(o)); this.body = (x, y, t) => base + (h * f(x, y) ** full) * t; return this; }
  /** The edge between the front plane and the side plane of a head: a line from the temple over the cheekbone to the chin. It falls off by `side` per unit towards the ear, by `front` towards the nose. */
  break(pts: readonly Pt[], side: number, front: number, soft = 30) {
    const l = trace(pts.map(p => { const [x, y] = this.d.at(p[0], p[1]); return [x, y, 0] as P3; })), ys = l.map(p => p[1]), sg = this.d.flip ? -1 : 1;
    const xAt = (y: number) => { let i = 0; while (i < ys.length - 2 && ys[i + 1]! < y) i++; const a = l[i]!, b = l[i + 1]!, t = Math.max(0, Math.min(1, (y - a[1]) / (b[1] - a[1] || 1))); return a[0] + (b[0] - a[0]) * t; };
    this.ops.push({ b: [-1e9, -1e9, 1e9, 1e9], f: (h, x, y) => { const q = (x - xAt(y)) * sg, r = Math.sqrt(q * q + soft * soft) - soft; return h - r * (q < 0 ? side : front); } }); return this;
  }
  /** A soft hill, or a hollow with a negative height. `p`: 2 runs out softly, 1 has a crease round it, .5 is a ball set on. */
  ball(x: number, y: number, a: number, b: number, h: number, p = 2, rot = 0) {
    const [cx, cy] = this.d.at(x, y), r = (this.d.flip ? -rot : rot) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), m = Math.max(a, b);
    this.ops.push({ b: [cx - m, cy - m, cx + m, cy + m], f: (v, X, Y) => { const dx = X - cx, dy = Y - cy, u = (dx * c + dy * s) / a, w = (dy * c - dx * s) / b, q = 1 - u * u - w * w; return q <= 0 ? v : v + h * (p === 2 ? q * q : p === 1 ? q : q ** p); } }); return this;
  }
  /** A ridge along a line: the third value is its height there, `left` and `right` how wide it runs out on either hand going along it. */
  ridge(pts: readonly Pt[], left: number, right = left, p = 2, p2 = p) {
    const l = trace(pts.map(q => { const [x, y] = this.d.at(q[0], q[1]); return [x, y, q[2] ?? 0] as P3; }), false, undefined, Math.max(8, Math.min(left, right) * .7)), cum = lengths(l), m = Math.max(left, right), R: Near = { s: 0, d: 0, w: 0, past: false }, f = this.d.flip;
    const xs = l.map(q => q[0]), ys = l.map(q => q[1]); this.ops.push({ b: [Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m], f: (v, x, y) => {
      nearest(l, cum, x, y, R); const r = (R.d > 0) !== f, q = 1 - (R.d / (r ? right : left)) ** 2, e = r ? p2 : p; return q <= 0 ? v : v + R.w * (e === 2 ? q * q : e === 1 ? q : q ** e);
    } }); return this;
  }
  /**
   * A fold of cloth: a soft ridge that starts where the cloth is held (first point) and runs out. The third value is its height.
   * `side` 1 puts the steep side with its black crease on the right hand going along it, -1 on the left, 0 leaves the black away.
   */
  fold(pts: readonly Pt[], w = 26, side: 1 | -1 | 0 = 1, black = .22) {
    const sg = side || 1, a = w * 1.15, b = w * .55; this.ridge(pts, sg > 0 ? a : b, sg > 0 ? b : a, 2, 2); if (!side) return this;
    const l = trace(pts, false, undefined, 12), n = l.length; this.creases.push(l.map((q, i) => { const p = l[Math.max(0, i - 1)]!, r = l[Math.min(n - 1, i + 1)]!, m = Math.hypot(r[0] - p[0], r[1] - p[1]) || 1, o = b * .72 * sg, t = i / (n - 1); return [q[0] - (r[1] - p[1]) / m * o, q[1] + (r[0] - p[0]) / m * o, Math.max(.4, q[2] * black * Math.sin(Math.PI * Math.min(1, .16 + t * .84)))] as Pt; }));
    return this;
  }
  /** Another relief for the mass, in the coordinates of the plate; t as in Form. */
  also(f: (x: number, y: number, t: number) => number) { this.body = f; return this; }
  /** Anything else, in the coordinates of the plate. */
  with(b: Box, f: (h: number, x: number, y: number) => number) { this.ops.push({ b, f }); return this; }
  fn = (x: number, y: number, t: number): number => { let h = this.body(x, y, t); for (const o of this.ops) { const b = o.b; if (x > b[0] && x < b[2] && y > b[1] && y < b[3]) h = o.f(h, x, y); } return h; };
}
