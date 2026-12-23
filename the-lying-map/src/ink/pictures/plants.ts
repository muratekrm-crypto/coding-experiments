// What trees, bushes and everything that stands on grass have in common.
import { blob, boundsOf, clamp, ease, inside, leafEdge, mix, resample, smooth, swellFrom, type Pt } from '../curve.ts';
import { tint, type Pigment } from '../paints.ts';
import { press, type Pen } from '../pen.ts';
import { sway } from '../random.ts';

/** One cushion of leaves. A crown is a heap of them, painted from the back to the front. */
export interface Clump {
  x: number;
  y: number;
  rx: number;
  ry: number;
  turn?: number;
}

export interface Leaves {
  /** how the light side, the turning and the shade are coloured */
  pale: Pigment;
  /** now and then a cushion takes this instead of `pale` */
  odd: Pigment;
  shade: Pigment;
  deep: Pigment;
  /** size of a leaf mark in units */
  size: number;
  /** how the pen writes leaves: rounded loops, flicks that point up, needles, or level dashes */
  mark: 'loop' | 'flick' | 'dash';
  /** how dark the darkest side gets, about 1 */
  weight: number;
  /** strength of the colour on the light side, 0 to 1: low leaves nearly bare paper */
  light: number;
  /** what the light side is painted on, when it is not paper */
  ground?: Pigment;
}

export const SUMMER: Leaves = { pale: 'meadow', odd: 'young', shade: 'sap', deep: 'leaf', size: 3, mark: 'loop', weight: 1, light: 0.46 };

/** Short level lines to the right: the shadow every standing thing throws. */
export function groundShadow(pen: Pen, x: number, y: number, long: number, deep: number, strength = 1): void {
  const { r } = pen;
  const gap = pen.least(1.45, 2.1);
  pen.wash(
    smooth([[x - long * 0.12, y - gap * 0.3], [x + long * 0.35, y - gap * 0.6], [x + long * 0.84, y + deep * 0.2], [x + long * 0.6, y + deep * 0.9], [x + long * 0.12, y + deep * 0.8]], true),
    { pigment: 'shade', tone: 0.16 * strength, rim: 0, slip: [0, 0], loose: 1.6 },
  );
  for (let d = 0; d <= deep; d += gap * r.between(0.85, 1.15)) {
    const t = d / deep;
    const from = x + long * (0.2 * t * t - 0.1) + r.between(-0.03, 0.07) * long;
    const to = x + long * (1 - 0.45 * t * t) * r.between(0.72, 1.03);
    const line: Pt[] = [[from, y + d], [mix(from, to, 0.5), y + d + r.between(-0.3, 0.3)], [to, y + d + r.between(-0.4, 0.4)]];
    const lost = r.between(0.3, 0.9);
    pen.stroke(line, { w: 0.72 * (1 - 0.3 * t), tone: 0.7, press: (u) => (Math.abs(u - lost) < 0.03 ? 0 : press.taper(u)) });
  }
}

/** A few blades where a trunk or a post leaves the ground, so that nothing stands on the grass like a stamp. */
export function foot(pen: Pen, x: number, y: number, wide: number, tall: number): void {
  const { r } = pen;
  const n = Math.round(wide / pen.least(2, 2.6));
  for (let i = 0; i < n; i++) {
    const t = (i + r()) / n - 0.5;
    const h = tall * r.between(0.4, 1.1);
    const px = x + t * wide;
    const lean = t * tall * 0.9 + r.between(-0.25, 0.35) * tall;
    pen.touch(px, y + r.between(0, 0.8), px + lean * 0.2, y - h * 0.6, px + lean, y - h, { w: 0.68, press: press.taper });
  }
}

/** A cushion of leaves. `crown` is the whole heap, so that each cushion knows how much light reaches it. */
export function cushion(pen: Pen, c: Clump, crown: Clump, look: Leaves): void {
  const { r } = pen;
  const size = pen.least(look.size, 2.8);
  const outline = blob(r, c.x, c.y, c.rx, c.ry, { points: 8, rough: 0.14, turn: c.turn ?? 0 });
  const { edge } = leafEdge(r, outline, size * 1.25, size * (look.mark === 'dash' ? 0.45 : 0.6));

  const local = (x: number, y: number) => ((x - c.x) / c.rx) * 0.62 + ((y - c.y) / c.ry) * 0.785;
  const global = (x: number, y: number) => ((x - crown.x) / crown.rx) * 0.62 + ((y - crown.y) / crown.ry) * 0.62;
  const dark = (x: number, y: number) => clamp((0.24 + 0.46 * local(x, y) + 0.34 * global(x, y)) * look.weight);
  const high = clamp(0.5 + 0.5 * global(c.x, c.y));

  // Colour. The light side keeps a rim of nearly bare paper.
  const pale = r.chance(0.3) ? look.odd : look.pale;
  pen.body(edge, tint(pale, look.light + 0.3 * high, look.ground));
  pen.within(edge, () => {
    const cover = (s: number, k: number, rough: number) =>
      leafEdge(r, blob(r, c.x + c.rx * s * 0.8, c.y + c.ry * s, c.rx * k, c.ry * k, { rough, turn: c.turn ?? 0 }), size * 2.2, size * 0.8).edge;
    pen.wash(cover(0.16 - 0.1 * high, 1.02, 0.1), { pigment: pale, tone: 0.6, rim: 0.3, slip: [0, 0], bloom: 0.5 });
    pen.wash(cover(0.62 - 0.3 * high, 0.92, 0.16), { pigment: look.shade, tone: 0.46, rim: 0.5, slip: [0, 0] });
    if (high > 0.3) pen.wash(cover(1 - 0.3 * high, 0.86, 0.16), { pigment: look.deep, tone: 0.42, rim: 0.3, slip: [0, 0] });
  });

  // The edge: whole and heavy below on the right; towards the light the pen only touches here and there.
  const gaps = r.between(0, 1000);
  pen.stroke(edge, {
    closed: true, curved: false, press: press.flat, tremble: 0.5,
    weight: (x, y) => {
      const d = local(x, y);
      if (d < 0.2 && sway(gaps + (x * 0.8 - y) * 0.34) > 0.66 - 0.8 * ease(0.25, -0.75, d)) return 0;
      return 0.55 + 0.6 * ease(-0.6, 0.9, d) + 0.16 * high;
    },
  });

  if (look.mark === 'loop') echoes(pen, c, outline, size, local, dark);
  else marks(pen, c, outline, size, dark, look.mark);

  // Deep shade is ruled over the leaves, all in one direction.
  pen.hatch(swellFrom(edge, c.x, c.y, 0.97), {
    angle: 0.8, gap: 1.5, w: 0.54, bow: 0.1, loose: 0.22,
    dark: (x, y) => clamp((dark(x, y) - 0.36) * 1.35),
  });
}

type Tone = (x: number, y: number) => number;

/** Rows of leaves inside a cushion, one below the other like its own edge seen again, only where shade gathers. */
function echoes(pen: Pen, c: Clump, outline: readonly Pt[], size: number, local: Tone, dark: Tone): void {
  const { r } = pen;
  const rows = Math.max(1, Math.round((Math.min(c.rx, c.ry) / size) * 0.62));
  for (let i = 0; i < rows; i++) {
    const k = 0.84 - (0.8 * i) / rows;
    const off = 0.16 * (1 - k);
    const ring = leafEdge(r, swellFrom(outline, c.x + c.rx * off, c.y + c.ry * off, k), size * 1.1, size * 0.62).edge;
    const phase = r.between(0, 1000);
    pen.stroke(ring, {
      closed: true, curved: false, press: press.flat, tremble: 0.5, w: 0.72,
      weight: (x, y) => {
        const d = dark(x, y) + (0.12 * local(x, y)) / k;
        return sway(phase + (x - y * 0.7) * 0.42) * 0.42 + 0.42 > d ? 0 : 0.62 + 0.6 * d;
      },
    });
  }
}

/** Single touches instead of rows, for trees whose leaves point somewhere. */
function marks(pen: Pen, c: Clump, outline: readonly Pt[], size: number, dark: Tone, mark: 'flick' | 'dash'): void {
  const { r } = pen;
  const space = size * 0.95;
  const { left, right, top, bottom } = boundsOf(outline);
  for (let y = top; y < bottom; y += space) {
    for (let x = left; x < right; x += space * 1.1) {
      const px = x + r.between(-0.5, 0.5) * space;
      const py = y + r.between(-0.5, 0.5) * space;
      const d = dark(px, py);
      if (r() > 0.04 + d * 1.05 || !inside(outline, px, py)) continue;
      const w = 0.5 + 0.55 * d;
      const s = size * r.between(0.7, 1.2);
      if (mark === 'flick') {
        const lean = ((px - c.x) / c.rx) * 0.5 + r.between(-0.2, 0.25);
        pen.touch(px, py + s * 0.6, px - lean * s * 0.3, py - s * 0.2, px + lean * s, py - s, { w, press: press.taper });
      } else pen.touch(px - s, py + r.between(-0.1, 0.1) * s, px, py - s * r.between(0.2, 0.5), px + s, py + r.between(-0.1, 0.2) * s, { w, press: press.swell });
    }
  }
}

export interface Limb {
  bark?: Pigment;
  /** how far down from the end the crown throws its shade on it, 0 to 1 */
  under?: number;
}

/** A limb from a thick end to a thin one: bark wash, two edges, and shade ruled along the right. */
export function limb(pen: Pen, spine: readonly Pt[], from: number, to: number, { bark = 'bark', under = 0 }: Limb = {}): void {
  const { r } = pen;
  if (from * pen.k < 2.6) {
    pen.stroke(spine, { w: Math.max(0.8, (from * pen.k) / pen.nib), press: (t) => mix(1, Math.max(0.3, to / from), t) });
    return;
  }
  const path = resample(smooth(spine), 2.2);
  const n = path.length;
  const left: Pt[] = [];
  const right: Pt[] = [];
  const knots = r.between(0, 1000);
  for (let i = 0; i < n; i++) {
    const a = path[Math.max(0, i - 1)];
    const b = path[Math.min(n - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (b[1] - a[1]) / l;
    const ny = -(b[0] - a[0]) / l;
    const h = mix(from, to, Math.pow(i / (n - 1), 0.7)) * 0.5;
    const hl = h * (1 + 0.16 * sway(knots + i * 0.45));
    const hr = h * (1 + 0.16 * sway(knots + 80 + i * 0.45));
    left.push([path[i][0] + nx * hl, path[i][1] + ny * hl]);
    right.push([path[i][0] - nx * hr, path[i][1] - ny * hr]);
  }
  const shape = [...left, ...right.slice().reverse()];
  pen.body(shape, tint(bark, 0.36));
  pen.wash(shape, { pigment: bark, tone: 0.3, rim: 0.3, slip: [0.4, 0.2] });
  // A limb that leans to the left turns its right side up to the light no more than its left; the lower side is dark.
  const leaning = path[n - 1][0] - path[0][0] >= -0.55 * Math.abs(path[n - 1][1] - path[0][1]);
  const [lit, dim] = leaning ? [left, right] : [right, left];
  pen.stroke(lit, { w: 0.8, curved: false, press: press.even, dry: 0.15 });
  pen.stroke(dim, { w: 1.35, curved: false, press: press.even });
  const wide = from * pen.k;
  const lines = Math.min(7, Math.floor(wide / (1.9 * Math.sqrt(pen.nib))));
  for (let i = 0; i < lines; i++) {
    const across = 0.94 - 0.7 * Math.pow((i + 0.4) / lines, 1.05);
    const a = Math.floor(n * r.between(0, 0.3));
    const b = Math.ceil(n * r.between(0.55, 1));
    const line: Pt[] = [];
    for (let j = a; j < b; j++) line.push([mix(lit[j][0], dim[j][0], across), mix(lit[j][1], dim[j][1], across)]);
    if (line.length > 2) pen.stroke(line, { w: 0.72 - 0.4 * (i / lines), curved: false, press: press.swell, dry: 0.45 });
  }
  if (under > 0) {
    // The crown's shade: slanting lines across the bark, each a little shorter than the one above.
    const count = Math.floor((n * under * 2.2) / pen.least(1.05, 1.7));
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const j = clamp(Math.round(n - 1 - t * under * n), 0, n - 1);
      const j2 = Math.max(0, j - Math.round(r.between(0.4, 1.2)));
      const start = 0.05 + 0.8 * t * t + r.between(-0.05, 0.15);
      if (start > 0.8) continue;
      const x0 = mix(lit[j][0], dim[j][0], start);
      const y0 = mix(lit[j][1], dim[j][1], start);
      const [x1, y1] = dim[j2];
      pen.touch(x0, y0, mix(x0, x1, 0.5), mix(y0, y1, 0.5) + from * 0.1, x1, y1, { w: 0.58, press: press.gather });
    }
  }
}

/** Roots that grip the ground on both sides of a trunk. */
export function roots(pen: Pen, x: number, y: number, wide: number): void {
  const { r } = pen;
  const h = wide * 0.5;
  pen.touch(x - h * 0.98, y - h * 0.9, x - h * 1.2, y + 0.2, x - h * r.between(1.9, 2.3), y + 1.4, { w: 0.9, press: press.taper });
  pen.touch(x + h * 0.98, y - h * 0.9, x + h * 1.25, y + 0.3, x + h * r.between(2, 2.5), y + 1.6, { w: 1.4, press: press.taper });
  pen.touch(x + h * 0.2, y - h * 0.5, x + h * 0.3, y + 0.8, x + h * r.between(0.5, 0.9), y + 2, { w: 0.9, press: press.taper });
}
