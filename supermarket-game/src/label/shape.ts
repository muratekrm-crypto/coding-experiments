/** Outlines, in whatever units the drawing uses. Only call these while drawing: Path2D exists in browsers alone. */

export type Dot = readonly [x: number, y: number];

export function svg(data: string): Path2D {
  return new Path2D(data);
}

export function circle(x: number, y: number, r: number): Path2D {
  return ellipse(x, y, r, r);
}

export function ellipse(x: number, y: number, rx: number, ry: number, turn = 0): Path2D {
  const path = new Path2D();
  path.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  path.closePath();
  return path;
}

export function box(x: number, y: number, w: number, h: number, r = 0): Path2D {
  const path = new Path2D();
  if (r > 0) path.roundRect(x, y, w, h, r);
  else path.rect(x, y, w, h);
  return path;
}

export function polygon(dots: readonly Dot[]): Path2D {
  const path = new Path2D();
  dots.forEach(([x, y], i) => (i === 0 ? path.moveTo(x, y) : path.lineTo(x, y)));
  path.closePath();
  return path;
}

/** Soft closed outline through all dots. A dot written twice makes a corner. `tight` from 0, polygon, to 1, round. */
export function blob(dots: readonly Dot[], tight = 1): Path2D {
  const path = new Path2D();
  const n = dots.length;
  const at = (i: number) => dots[(i + n) % n] as Dot;
  const k = tight / 6;
  path.moveTo(...at(0));
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    path.bezierCurveTo(b[0] + (c[0] - a[0]) * k, b[1] + (c[1] - a[1]) * k, c[0] - (d[0] - b[0]) * k, c[1] - (d[1] - b[1]) * k, c[0], c[1]);
  }
  path.closePath();
  return path;
}

/** Piece of a ring, or of a disc if `inner` is 0. Angles in radians, 0 to the right, growing clockwise. */
export function sector(x: number, y: number, inner: number, outer: number, from: number, to: number): Path2D {
  const path = new Path2D();
  path.arc(x, y, outer, from, to);
  if (inner > 0) path.arc(x, y, inner, to, from, true);
  else path.lineTo(x, y);
  path.closePath();
  return path;
}

/** The space between two lines given as functions of x. */
export function between(from: number, to: number, top: (x: number) => number, bottom: (x: number) => number, step = (to - from) / 96): Path2D {
  const path = new Path2D();
  const n = Math.max(1, Math.round((to - from) / step));
  const x = (i: number) => from + ((to - from) * i) / n;
  path.moveTo(from, top(from));
  for (let i = 1; i <= n; i++) path.lineTo(x(i), top(x(i)));
  for (let i = n; i >= 0; i--) path.lineTo(x(i), bottom(x(i)));
  path.closePath();
  return path;
}

/** Several outlines as one. */
export function join(...paths: Path2D[]): Path2D {
  const all = new Path2D();
  for (const path of paths) all.addPath(path);
  return all;
}

/** A line whose width changes: `half(t)` is half of it, with t from 0 to 1 along the way. Leaves, stems, tails, brush strokes. */
export function brush(dots: readonly Dot[], half: (t: number) => number, steps = 40): Path2D {
  const left: Dot[] = [];
  const right: Dot[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const [x, y, turn] = pointOn(dots, t);
    const wide = half(t);
    left.push([x + Math.sin(turn) * wide, y - Math.cos(turn) * wide]);
    right.push([x - Math.sin(turn) * wide, y + Math.cos(turn) * wide]);
  }
  return polygon([...left, ...right.toReversed()]);
}

/** Position and direction on the soft line through the dots. */
export function pointOn(dots: readonly Dot[], t: number): [x: number, y: number, turn: number] {
  const n = dots.length - 1;
  const i = Math.min(n - 1, Math.max(0, Math.floor(t * n)));
  const u = t * n - i;
  const at = (j: number) => dots[Math.min(n, Math.max(0, j))] as Dot;
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  const value = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3);
  const slope = (k: 0 | 1) => 0.5 * (c[k] - a[k] + 2 * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u + 3 * (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u);
  return [value(0), value(1), Math.atan2(slope(1), slope(0))];
}
