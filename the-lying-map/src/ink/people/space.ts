// The little space a figure stands in: x to the east, y to the south (towards us), z up, in hundredths of a map cell.
import { clamp, turnOf, type Pt } from '../curve.ts';

export type V3 = readonly [number, number, number];

export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const between = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const far = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const unit = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** A place with directions of its own: to the right, forward, up. */
export interface Frame {
  o: V3;
  r: V3;
  f: V3;
  u: V3;
}

/** Somewhere standing on the ground and looking along a heading: 0 is east, a quarter turn is south, towards us. */
export const standing = (heading: number): Frame => {
  const c = Math.cos(heading);
  const s = Math.sin(heading);
  return { o: [0, 0, 0], r: [-s, c, 0], f: [c, s, 0], u: [0, 0, 1] };
};

export const at = ({ o, r, f, u }: Frame, a: number, b: number, c: number): V3 => [
  o[0] + r[0] * a + f[0] * b + u[0] * c,
  o[1] + r[1] * a + f[1] * b + u[1] * c,
  o[2] + r[2] * a + f[2] * b + u[2] * c,
];
/** A direction given in a frame's own terms */
export const way = ({ r, f, u }: Frame, a: number, b: number, c: number): V3 => at({ o: [0, 0, 0], r, f, u }, a, b, c);

const spin = (a: V3, b: V3, angle: number): [V3, V3] => {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [
    [a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s],
    [b[0] * c - a[0] * s, b[1] * c - a[1] * s, b[2] * c - a[2] * s],
  ];
};

/** Turned to the right, then bent forward, then leaned to the right. */
export function turned({ o, r, f, u }: Frame, yaw: number, pitch = 0, roll = 0, origin: V3 = o): Frame {
  if (yaw) [f, r] = spin(f, r, yaw);
  if (pitch) [u, f] = spin(u, f, pitch);
  if (roll) [u, r] = spin(u, r, roll);
  return { o: origin, r, f, u };
}

/**
 * How we look at a figure. The land is seen from high up, but what stands on it is drawn like a cut-out, from hardly
 * above eye level. `DOWN` is how far one step towards us goes down on the picture for the figure itself.
 */
export const DOWN = 0.36;
const LEVEL = Math.sqrt(1 - DOWN * DOWN);
/** The same for the ground it walks on: the sine of 50 degrees. */
export const GROUND = Math.sin((50 * Math.PI) / 180);

export const flat = (p: V3): Pt => [p[0], p[1] * DOWN - p[2]];
/** how close to us */
export const near = (p: V3) => p[1] * LEVEL + p[2] * DOWN;
/** how much a surface looks at us, 1 to -1 */
export const facing = (normal: V3) => normal[1] * LEVEL + normal[2] * DOWN;

/** An ellipse in space: a cross-cut through a body, a brim, a hem. Angle 0 is its right, a quarter turn its front. */
export interface Ring {
  c: V3;
  a: V3;
  b: V3;
}
export const ring = (m: Frame, r: number, f: number, u: number, wide: number, deep: number): Ring => ({
  c: at(m, r, f, u), a: way(m, wide, 0, 0), b: way(m, 0, deep, 0),
});
export const on = ({ c, a, b }: Ring, angle: number, k = 1): V3 => {
  const x = Math.cos(angle) * k;
  const y = Math.sin(angle) * k;
  return [c[0] + a[0] * x + b[0] * y, c[1] + a[1] * x + b[1] * y, c[2] + a[2] * x + b[2] * y];
};
/** Does the side of a body at this angle look at us? */
export const seen = ({ a, b }: Ring, angle: number) => facing(unit(add([a[0] * Math.cos(angle), a[1] * Math.cos(angle), a[2] * Math.cos(angle)], b, Math.sin(angle))));

const slant = (v: V3): Pt => [v[0], v[1] * DOWN - v[2]];
/** The angle on the ring whose picture lies furthest in a direction */
export const furthest = ({ a, b }: Ring, dx: number, dy: number) => {
  const p = slant(a);
  const q = slant(b);
  return Math.atan2(q[0] * dx + q[1] * dy, p[0] * dx + p[1] * dy);
};
/** Points of the ring's picture from one angle to another, the short way unless told to pass `via`. */
export function arc(o: Ring, from: number, to: number, via: number, n = 7): Pt[] {
  const full = Math.PI * 2;
  let turn = (((to - from) % full) + full) % full;
  const mid = (((via - from) % full) + full) % full;
  if (mid > turn) turn -= full;
  return Array.from({ length: n }, (_, i) => flat(on(o, from + (turn * i) / (n - 1))));
}

export interface Loft {
  /** all the way round, clockwise on the picture */
  outline: Pt[];
  /** from the first ring to the last */
  left: Pt[];
  right: Pt[];
  /** the last ring's near edge, from right to left */
  hem: Pt[];
}

/** The outline of a body given by its cross-cuts, from the top down. */
export function loft(rings: readonly Ring[], steps = 4): Loft {
  const mids = rings.map((o) => flat(o.c));
  const left: Pt[] = [];
  const right: Pt[] = [];
  const n = rings.length;
  const angles: [number, number][] = [];
  let down: Pt = [0, 1];
  for (let i = 0; i < n; i++) {
    const a = mids[Math.max(0, i - 1)];
    const b = mids[Math.min(n - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // Where a body points at us its middle line has no direction on the picture; it keeps the last one.
    if (l > 0.4) down = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const l0 = furthest(rings[i], -down[1], down[0]);
    const r0 = furthest(rings[i], down[1], -down[0]);
    // Seen upright, `down` is [0, 1]: the left side is where x is smallest.
    left.push(flat(on(rings[i], l0)));
    right.push(flat(on(rings[i], r0)));
    angles.push([l0, r0]);
  }
  const first = rings[0];
  const last = rings[n - 1];
  const hem = arc(last, angles[n - 1][1], angles[n - 1][0], furthest(last, down[0], down[1]));
  const top = arc(first, angles[0][0], angles[0][1], furthest(first, -down[0], -down[1]));
  const l = curve(left, steps);
  const r = curve(right, steps);
  return { outline: [...top, ...r.slice(1), ...hem.slice(1), ...l.slice().reverse().slice(1, -1)], left: l, right: r, hem };
}

/** Catmull-Rom like `smooth`, but it never swings out past its points. */
function curve(points: readonly Pt[], steps: number): Pt[] {
  const n = points.length;
  if (n < 3) return points.slice();
  const slope = points.map((p, i): Pt => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(n - 1, i + 1)];
    const k = i && i < n - 1 ? 0.5 : 0.6;
    const one = (j: 0 | 1) => {
      const before = p[j] - a[j];
      const after = b[j] - p[j];
      // Turning back: the point is the furthest there is.
      return i && i < n - 1 && before * after <= 0 ? 0 : (b[j] - a[j]) * k;
    };
    return [one(0), one(1)];
  });
  const out: Pt[] = [];
  for (let i = 0; i < n - 1; i++) {
    const [p, q, m, w] = [points[i], points[i + 1], slope[i], slope[i + 1]];
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const one = (j: 0 | 1) => (2 * t3 - 3 * t2 + 1) * p[j] + (t3 - 2 * t2 + t) * m[j] + (3 * t2 - 2 * t3) * q[j] + (t3 - t2) * w[j];
      out.push([one(0), one(1)]);
    }
  }
  out.push(points[n - 1]);
  return out;
}

export function circle(p: Pt, r: number, n = 14): Pt[] {
  return Array.from({ length: n }, (_, i): Pt => [p[0] + Math.cos((i / n) * 6.2832) * r, p[1] + Math.sin((i / n) * 6.2832) * r]);
}

/** Two balls and all between them: the picture of a limb's half. */
export function capsule(p: Pt, q: Pt, rp: number, rq: number): Pt[] {
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  const l = Math.hypot(dx, dy);
  if (l <= Math.abs(rp - rq) + 0.05) return rp > rq ? circle(p, rp) : circle(q, rq);
  const mid = Math.atan2(dy, dx);
  const open = Math.acos(clamp((rp - rq) / l, -1, 1));
  const out: Pt[] = [];
  const round = (c: Pt, r: number, from: number, to: number) => {
    const n = Math.max(3, Math.round(((to - from) / Math.PI) * 7));
    for (let i = 0; i <= n; i++) {
      const a = from + ((to - from) * i) / n;
      out.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]);
    }
  };
  round(q, rq, mid - open, mid + open);
  // Points along the sides, or a pen that shivers has nothing to shiver at
  out.push(sideOf(q, p, rq, rp, mid + open));
  round(p, rp, mid + open, mid - open + Math.PI * 2);
  out.push(sideOf(p, q, rp, rq, mid - open));
  return out;
}
const sideOf = (p: Pt, q: Pt, rp: number, rq: number, a: number): Pt => [
  (p[0] + q[0]) / 2 + (Math.cos(a) * (rp + rq)) / 2, (p[1] + q[1]) / 2 + (Math.sin(a) * (rp + rq)) / 2,
];

/** The tightest skin round a handful of points, clockwise on the picture. */
export function hull(points: readonly Pt[]): Pt[] {
  const list = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (from: readonly Pt[]) => {
    const out: Pt[] = [];
    for (const p of from) {
      while (out.length > 1) {
        const a = out[out.length - 2];
        const b = out[out.length - 1];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 1e-9) break;
        out.pop();
      }
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(list), ...half(list.reverse())];
}

/** Several shapes as one outline that covers them all: run together over seams of no width. */
export function joined(shapes: readonly (readonly Pt[])[]): Pt[] {
  if (shapes.length === 1) return shapes[0] as Pt[];
  const out: Pt[] = [];
  const home = shapes[0][0];
  for (const s of shapes) {
    const same = turnOf(s) >= 0 ? s : s.slice().reverse();
    out.push(...same, same[0], home);
  }
  return out;
}

/**
 * Two bones from a to b, bent towards `pole`. If b lies out of reach they grow: a foot must stay where it stands,
 * and nobody sees a leg that is a tenth too long.
 */
export function bent(a: V3, b: V3, upper: number, lower: number, pole: V3): V3 {
  const d = far(a, b) || 1e-6;
  const stretch = Math.max(1, d / ((upper + lower) * 0.998));
  const p = upper * stretch;
  const q = lower * stretch;
  const reach = Math.max(d, Math.abs(p - q) * 1.02);
  const dir: V3 = [(b[0] - a[0]) / d, (b[1] - a[1]) / d, (b[2] - a[2]) / d];
  const x = (p * p - q * q + reach * reach) / (2 * reach);
  const h = Math.sqrt(Math.max(0, p * p - x * x));
  const side = unit(add(pole, dir, -dot(pole, dir)));
  return add(add(a, dir, x), side, h);
}
