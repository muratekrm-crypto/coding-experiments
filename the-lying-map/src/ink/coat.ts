// Fur and wool: a body whose edge is made of hairs or curls instead of a line.
import { boundsOf, clamp, leafEdge, resample, shadeOf, shift, turnOf, type Pt } from './curve.ts';
import { tint, type Pigment } from './paints.ts';
import { press, type Pen } from './pen.ts';

export interface Coat {
  /** colour of the lit side */
  pigment: Pigment;
  /** what is laid over it where it turns away from the light */
  shade?: Pigment;
  /** strength of the colour, 0 to 1 */
  tone?: number;
  /** length of a hair or width of a curl, in units */
  size?: number;
  /** Which way the hair lies at a spot, as an angle. Without it, along the outline and a little out. */
  lie?: (x: number, y: number) => number;
  /** How dark it is at a spot, 0 to 1. Without it, round like a ball lit from the upper left. */
  dark?: (x: number, y: number) => number;
  /** how many marks inside: 1 is usual, 0 none */
  marks?: number;
}

/** Light on something round that fills this outline. */
function ball(shape: readonly Pt[]): (x: number, y: number) => number {
  const { left, right, top, bottom } = boundsOf(shape);
  return (x, y) => clamp(0.34 + 0.46 * ((2 * (x - left)) / (right - left) - 1) + 0.42 * ((2 * (y - top)) / (bottom - top) - 1));
}

/** A body covered with short hair. Gives back its ragged outline, for whatever has to be laid over it later. */
export function fur(pen: Pen, shape: readonly Pt[], { pigment, shade = 'shade', tone = 0.7, size = 3, lie, dark = ball(shape), marks = 1 }: Coat): Pt[] {
  const { r } = pen;
  const gap = pen.least(size * 0.5, 1.9);
  const path = resample(shape, gap, true);
  const n = path.length;
  const out = turnOf(path) > 0 ? 1 : -1;
  const edge: Pt[] = [];
  const hairs: { a: Pt; b: Pt; d: number }[] = [];
  path.forEach((p, i) => {
    const a = path[(i + n - 1) % n];
    const b = path[(i + 1) % n];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const tx = (b[0] - a[0]) / l;
    const ty = (b[1] - a[1]) / l;
    const nx = ty * out;
    const ny = -tx * out;
    let hx = tx * 0.86 + nx * 0.5;
    let hy = ty * 0.86 + ny * 0.5;
    if (lie) {
      const at = lie(p[0], p[1]);
      // It follows the coat, but never into the body.
      const off = Math.max(0.24, Math.cos(at) * nx + Math.sin(at) * ny);
      hx = Math.cos(at) + nx * off;
      hy = Math.sin(at) + ny * off;
      const h = Math.hypot(hx, hy) || 1;
      hx /= h;
      hy /= h;
    }
    const long = size * r.between(0.55, 1.15);
    const tip: Pt = [p[0] + hx * long, p[1] + hy * long];
    edge.push([p[0], p[1]], tip);
    hairs.push({ a: [p[0] - hx * long * 0.3 - nx * 0.3, p[1] - hy * long * 0.3 - ny * 0.3], b: tip, d: 0.5 + 0.62 * shadeOf(nx, ny) });
  });
  pen.body(edge, tint(pigment, tone));
  pen.within(edge, () => {
    pen.wash(shape, { pigment, tone: tone * 0.4, rim: 0.4, slip: [0.8, 0.8], bloom: 0.5 });
    pen.hatch(shape, { ink: shade, tone: 0.5, gap: size * 0.7, w: 1.5, angle: 0.95, flow: lie, dark: (x, y) => clamp(dark(x, y) * 1.4 - 0.62) });
  });
  const { left, right, top, bottom } = boundsOf(shape);
  const step = pen.least(size * 0.9, 3) / Math.max(0.2, marks);
  if (marks > 0) {
    pen.within(shape, () => {
      for (let y = top; y < bottom; y += step) {
        for (let x = left; x < right; x += step) {
          const px = x + r.between(-0.5, 0.5) * step;
          const py = y + r.between(-0.5, 0.5) * step;
          const v = clamp(dark(px, py));
          if (r() > v * 1.05) continue;
          const a = (lie ? lie(px, py) : 0.5) + r.between(-0.22, 0.22);
          const long = size * r.between(0.6, 1.05);
          pen.touch(px, py, px + Math.cos(a - 0.2) * long * 0.5, py + Math.sin(a - 0.2) * long * 0.5, px + Math.cos(a) * long, py + Math.sin(a) * long, { w: 0.42 + 0.42 * v, press: press.taper });
        }
      }
    });
  }
  for (const { a, b, d } of hairs) {
    // Where light falls on the back, only every third hair is drawn.
    if (r() > 0.3 + d) continue;
    pen.touch(a[0], a[1], (a[0] + b[0]) / 2 + r.between(-0.15, 0.15) * size, (a[1] + b[1]) / 2 + r.between(-0.1, 0.1) * size, b[0], b[1], { w: 0.5 + 0.7 * clamp(d), press: press.taper });
  }
  return edge;
}

/** A shape with a hole: out along the rim, over a seam of no width, and round the hole the other way. */
function without(outer: readonly Pt[], hole: readonly Pt[]): Pt[] {
  const turned = turnOf(outer) * turnOf(hole) > 0 ? hole.slice().reverse() : hole;
  return [...outer, outer[0], ...turned, turned[0], outer[0]];
}

/** A body covered with wool: curls along the edge, more curls where it is dark. Gives back its bulging outline. */
export function wool(pen: Pen, shape: readonly Pt[], { pigment, shade = 'shade', tone = 0.3, size = 4.4, dark = ball(shape), marks = 1 }: Omit<Coat, 'lie'>): Pt[] {
  const { r } = pen;
  const wide = pen.least(size, 3.6);
  const path = resample(shape, wide / 6, true);
  const n = path.length;
  const out = turnOf(path) > 0 ? 1 : -1;
  const edge: Pt[] = [];
  const curls: { line: Pt[]; d: number }[] = [];
  for (let i = 0; i < n;) {
    let hop = Math.round(6 * r.between(0.75, 1.3));
    if (n - i - hop < 4) hop = n - i;
    const a = path[i];
    const b = path[(i + hop) % n];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    const nx = (dy / l) * out;
    const ny = (-dx / l) * out;
    const high = l * r.between(0.4, 0.56);
    const at = (t: number, o: number): Pt => [a[0] + dx * t + nx * high * o, a[1] + dy * t + ny * high * o];
    const bulge = [at(0, 0), at(-0.03, 0.42), at(0.14, 0.84), at(0.44, 1), at(0.78, 0.9), at(1.03, 0.5)];
    edge.push(...bulge);
    // The line goes on past the end and rolls itself up.
    curls.push({ line: [...bulge, at(1, 0), at(0.8, -0.3), at(0.54, -0.18), at(0.5, 0.16), at(0.66, 0.3)], d: 0.5 + 0.6 * shadeOf(nx, ny) });
    i += hop;
  }
  pen.body(edge, tint(pigment, tone, 'cream'));
  pen.within(edge, () => {
    const { left, top, right, bottom } = boundsOf(edge);
    pen.wash(edge, { pigment, tone: tone * 0.5, rim: 0.3, slip: [0, 0] });
    // Shade in two glazes with bulging edges, each further from the light: wool has no planes to be hatched.
    for (const [k, strength] of [[0.24, 0.26], [0.46, 0.3]]) {
      const cut = leafEdge(r, shift(shape, -(right - left) * k, -(bottom - top) * k * 0.95), wide * 1.5, wide * 0.5).edge;
      const rest: Pt[] = [[left - wide, top - wide], [right + wide, top - wide], [right + wide, bottom + wide], [left - wide, bottom + wide]];
      pen.wash(without(rest, cut), { pigment: shade, tone: strength, rim: 0, slip: [0, 0], loose: 0 });
    }
  });
  if (marks > 0) {
    const { left, right, top, bottom } = boundsOf(shape);
    const step = (wide * 0.82) / Math.max(0.2, marks);
    pen.within(shape, () => {
      for (let y = top + step * 0.6; y < bottom; y += step) {
        for (let x = left + step * r.between(0.2, 0.9); x < right; x += step) {
          const px = x + r.between(-0.3, 0.3) * step;
          const py = y + r.between(-0.3, 0.3) * step;
          const v = clamp(dark(px, py));
          if (r() > v * 0.95 + 0.04) continue;
          const s = wide * r.between(0.24, 0.36);
          const from = r.between(2.4, 4);
          const turn = r.between(3.6, 5.6) * (r.chance(0.75) ? 1 : -1);
          const line: Pt[] = Array.from({ length: 8 }, (_, i): Pt => {
            const t = i / 7;
            const d = s * (1 - 0.55 * t);
            return [px + Math.cos(from + turn * t) * d, py + Math.sin(from + turn * t) * d];
          });
          pen.stroke(line, { w: 0.46 + 0.4 * v, press: press.taper });
        }
      }
    });
  }
  for (const { line, d } of curls) {
    const w = 0.55 + 0.75 * clamp(d);
    // Lit curls are left open.
    pen.stroke(d < 0.24 ? line.slice(1, 5) : r.chance(0.6) ? line : line.slice(0, 7), { w, press: press.swell });
  }
  return edge;
}
