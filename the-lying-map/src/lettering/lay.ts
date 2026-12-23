// Puts strokes on a canvas, whole or as far as the hand has come.
import type { Medium, Paints, Pen2D, Pigment } from '../ink/index.ts';
import type { Setting } from './setting.ts';
import { points, type Stroke } from './strokes.ts';

/**
 * Adds a stroke to the open path, up to point `to` (a fraction is allowed; default the whole stroke). `swell` widens or
 * thins it about its middle.
 */
export function outline(ctx: Pen2D, s: Stroke, to = Infinity, swell = 1): void {
  const n = points(s);
  const end = Math.min(to, n - 1);
  if (end <= 0) return;
  edges(ctx, s.a, s.b, end, swell, s.nose ?? 0, end < n - 1);
  for (const { from, a, b } of s.open ?? []) {
    // Run the other way round, the channel is a hole.
    const inner = Math.min(end < n - 1 ? end - from - 0.4 : Infinity, a.length / 2 - 1);
    if (inner > 0) edges(ctx, b, a, inner, 1, 0, false);
  }
}

function edges(ctx: Pen2D, a: readonly number[], b: readonly number[], end: number, swell: number, nose: number, cut: boolean): void {
  const last = Math.floor(end);
  const part = end - last;
  const grow = (swell - 1) / 2;
  const at = (e: readonly number[], o: readonly number[], i: number) => e[i] + (e[i] - o[i]) * grow;
  const tip = (e: readonly number[], o: readonly number[], k: 0 | 1) => {
    const i = last * 2 + k;
    return part > 0 ? at(e, o, i) + (at(e, o, i + 2) - at(e, o, i)) * part : at(e, o, i);
  };
  ctx.moveTo(at(a, b, 0), at(a, b, 1));
  for (let i = 2; i <= last * 2; i += 2) ctx.lineTo(at(a, b, i), at(a, b, i + 1));
  const ax = tip(a, b, 0);
  const ay = tip(a, b, 1);
  const bx = tip(b, a, 0);
  const by = tip(b, a, 1);
  if (part > 0) ctx.lineTo(ax, ay);
  if (nose & 2 || (cut && nose)) {
    const back = last * 2 - (part > 0 ? 0 : 2);
    round(ctx, ax, ay, bx, by, (ax + bx - a[back] - b[back]) / 2, (ay + by - a[back + 1] - b[back + 1]) / 2);
  }
  if (part > 0) ctx.lineTo(bx, by);
  for (let i = last * 2; i >= 0; i -= 2) ctx.lineTo(at(b, a, i), at(b, a, i + 1));
  if (nose & 1) round(ctx, at(b, a, 0), at(b, a, 1), at(a, b, 0), at(a, b, 1), a[0] + b[0] - a[2] - b[2], a[1] + b[1] - a[3] - b[3]);
  ctx.closePath();
}

/** Ink stands round at the end of a line: half a circle from one edge to the other, on the side of (ox, oy). */
function round(ctx: Pen2D, ax: number, ay: number, bx: number, by: number, ox: number, oy: number): void {
  const mx = (ax + bx) / 2;
  const my = (ay + by) / 2;
  const ux = (ax - bx) / 2;
  const uy = (ay - by) / 2;
  if (ux * ux + uy * uy < 0.02) return;
  const turn = -uy * ox + ux * oy < 0 ? -1 : 1;
  for (const [c, s] of ARC) ctx.lineTo(mx + ux * c - turn * uy * s, my + uy * c + turn * ux * s);
}
const ARC = [30, 60, 90, 120, 150].map((d) => [Math.cos((d * Math.PI) / 180), Math.sin((d * Math.PI) / 180)] as const);

export interface LayOptions {
  /** where the text's own zero lies on the canvas */
  x?: number;
  y?: number;
  ink?: Pigment;
  medium?: Medium;
  /** 0 to 1 */
  tone?: number;
  /** how much of the writing is done, 0 to 1 */
  upTo?: number;
  /** thicker or thinner than the style has it */
  swell?: number;
  /** for letters cut into stone: what the wall that faces the light is painted with */
  light?: Pigment;
}

/** Lays a setting on a canvas. All its strokes go down as one: ink does not darken where strokes cross. */
export function lay(ctx: Pen2D, paints: Paints, set: Setting, o: LayOptions = {}): void {
  const { x = 0, y = 0, ink = 'ink', medium = 'ink', tone = 1, upTo = 1, swell = 1, light = 'cream' } = o;
  if (upTo <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = paints.get(ctx, ink, medium);
  const pass = (wide: number, strength: number, layer = 0) => {
    ctx.globalAlpha = tone * strength;
    ctx.beginPath();
    set.strokes.forEach((s, i) => {
      if ((s.layer ?? 0) !== layer) return;
      const to = set.reached(i, upTo);
      if (to > 0) outline(ctx, s, to, wide);
    });
    ctx.fill();
  };
  if (medium === 'pencil') {
    // Graphite has no sharp edge: a broad faint line, and the dark one the point left in its middle.
    pass(swell * 1.45, 0.46);
    pass(swell * 0.95, 1);
  } else pass(swell, 1);
  if (set.strokes.some((s) => s.layer === 1)) {
    ctx.fillStyle = paints.get(ctx, light, medium);
    pass(swell, 1, 1);
  }
  ctx.restore();
}
