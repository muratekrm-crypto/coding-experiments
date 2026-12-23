// How a piece of a figure is laid on paper: ink first, then a ground over the inner half of the ink, then thin colour.
import { shadeOf, turnOf, type Pt } from '../curve.ts';
import { css, penOf, type Paints, type Pen2D, type Sheet2D } from '../paints.ts';
import { Pen, press, type Line, type PenOptions } from '../pen.ts';
import type { Stuff } from './look.ts';
import { joined } from './space.ts';

const TILE = 256;
const mixes = new WeakMap<Paints, Map<string, CanvasPattern | string>>();

/** Ground and wash of a stuff on one tile, so that a sleeve costs one filling and not three. A figure has fifty such pieces. */
function mixture(ctx: Pen2D, paints: Paints, paint: Stuff): CanvasPattern | string {
  let known = mixes.get(paints);
  if (!known) mixes.set(paints, (known = new Map()));
  const colour = css(paint.ground);
  const key = `${colour} ${paint.wash} ${paint.tone}`;
  let style = known.get(key);
  if (style === undefined) {
    const grain = paints.grain('wash');
    style = colour;
    if (grain) {
      const tile: Sheet2D = typeof OffscreenCanvas !== 'undefined' && grain instanceof OffscreenCanvas ? new OffscreenCanvas(TILE, TILE) : Object.assign(document.createElement('canvas'), { width: TILE, height: TILE });
      const on = penOf(tile);
      on.fillStyle = colour;
      on.fillRect(0, 0, TILE, TILE);
      on.globalCompositeOperation = 'multiply';
      on.globalAlpha = Math.min(1, paint.tone);
      on.fillStyle = paints.get(on, paint.wash, 'wash');
      on.fillRect(0, 0, TILE, TILE);
      style = ctx.createPattern(tile, 'repeat') ?? colour;
    }
    known.set(key, style);
  }
  return style;
}

/** A pen that also lays mixed colour, for whoever is drawn anew many times a second. */
export class Quill extends Pen {
  /** its zero on the canvas, pixels */
  readonly x0: number;
  readonly y0: number;

  constructor(ctx: Pen2D, paints: Paints, o: PenOptions) {
    super(ctx, paints, o);
    this.x0 = Math.round(o.x ?? 0);
    this.y0 = Math.round(o.y ?? 0);
  }

  /** The same outline without points closer than the pen can show. They would only cost time, and it is half of all time. */
  thin(shape: readonly Pt[]): Pt[] {
    const least = 4.4 / this.k;
    const out: Pt[] = [shape[0]];
    let [x, y] = shape[0];
    for (let i = 1; i < shape.length; i++) {
      const p = shape[i];
      if (Math.abs(p[0] - x) + Math.abs(p[1] - y) < least) continue;
      out.push(p);
      [x, y] = p;
    }
    return out.length > 3 ? out : shape.slice();
  }

  /** Fills shapes with a stuff and hides what is behind: ground and wash in one. */
  lay(shapes: readonly (readonly Pt[])[], paint: Stuff): void {
    this.lift();
    const { ctx, k, touched: t } = this;
    ctx.save();
    ctx.translate(this.x0, this.y0);
    ctx.fillStyle = mixture(ctx, this.paints, paint);
    ctx.beginPath();
    for (const shape of shapes) {
      // All one way round, or two that overlap would leave a hole.
      const back = turnOf(shape) < 0;
      const n = shape.length;
      for (let i = 0; i < n; i++) {
        const p = shape[back ? n - 1 - i : i];
        const x = p[0] * k;
        const y = p[1] * k;
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
        if (x < t.left) t.left = x;
        if (x > t.right) t.right = x;
        if (y < t.top) t.top = y;
        if (y > t.bottom) t.bottom = y;
      }
      ctx.closePath();
    }
    ctx.fill();
    ctx.restore();
  }
}

export interface Mass {
  /** 1 is the normal outline */
  w?: number;
  light?: number;
  /** Where the outline is left open, because the piece grows out of another: 0 no line, 1 line. */
  open?: (x: number, y: number) => number;
  /** how long the strokes of shade are, units; 0 none */
  shade?: number;
  gap?: number;
  /** strength of a second wash, laid loosely over the edge: for the large pieces */
  glaze?: number;
}

/**
 * Several round shapes laid as one thing: all outlines are inked, then all are filled, so that lines between them vanish
 * and only the common outline is left. An arm needs no seams this way, however it is bent.
 */
export function mass(pen: Quill, shapes: readonly (readonly Pt[])[], paint: Stuff, { w = 0.9, light = 0.45, open, shade = 0, gap = 1.5, glaze = 0 }: Mass = {}): void {
  const thin = shapes.map((s) => pen.thin(s));
  for (const s of thin) pen.stroke(s, { closed: true, curved: false, w: w * 2, light, press: press.flat, tremble: 0.6, weight: open });
  pen.lay(thin, paint);
  // At game size nobody would see it, and it is paid for twelve times a second.
  if (glaze && pen.k > 2.2) pen.wash(joined(shapes), { pigment: paint.wash, tone: glaze, rim: 0.7, slip: [0.7, 0.6], loose: 0.6 });
  if (shade) for (const s of thin) edgeShade(pen, s, shade, gap, open);
}

/** Hatching that hugs the side away from the light: from the outline inwards, all lines one way. */
export function edgeShade(pen: Pen, shape: readonly Pt[], long: number, gap: number, open?: (x: number, y: number) => number, w = 0.62): void {
  const { r } = pen;
  const out = turnOf(shape) > 0 ? 1 : -1;
  const space = pen.least(gap, 3.3);
  const n = shape.length;
  let walked = space * r();
  for (let i = 0; i < n; i++) {
    const a = shape[i];
    const b = shape[(i + 1) % n];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy);
    if (l < 1e-6) continue;
    const d = shadeOf((dy / l) * out, (-dx / l) * out);
    if (d < 0.16) continue;
    // Lines lie across the light, so an outline that runs along them would swallow them.
    for (; walked < l; walked += (space * r.between(0.8, 1.2)) / Math.max(0.35, d)) {
      const x = a[0] + (dx * walked) / l;
      const y = a[1] + (dy * walked) / l;
      if (open && open(x, y) < 0.6) continue;
      const s = long * d * r.between(0.75, 1.15);
      pen.touch(x, y, x - 0.5 * s, y - 0.34 * s, x - 0.86 * s, y - 0.72 * s, { w: w * (0.7 + 0.5 * d), press: press.taper });
    }
    walked -= l;
  }
}

/** A line only where it can be seen: `parts` are pieces of it, each with whether it looks at us. */
export function runs(points: readonly Pt[], shown: readonly boolean[]): Pt[][] {
  const out: Pt[][] = [];
  let now: Pt[] = [];
  points.forEach((p, i) => {
    if (shown[i]) now.push(p);
    else if (now.length) {
      out.push(now);
      now = [];
    }
  });
  if (now.length) out.push(now);
  return out.filter((p) => p.length > 1);
}

/** A strap or a cord: a band of colour between two thin lines. */
export function band(pen: Quill, line: readonly Pt[], wide: number, paint: Stuff, o: Line = {}): void {
  pen.stroke(line, { w: (wide * pen.k) / pen.nib + 1.1, press: press.flat, tremble: 0.5, curved: false, ...o });
  pen.lay([ribbon(line, wide)], paint);
}

/** The shape of a line with a width */
export function ribbon(line: readonly Pt[], wide: number | ((t: number) => number)): Pt[] {
  const left: Pt[] = [];
  const right: Pt[] = [];
  const n = line.length;
  for (let i = 0; i < n; i++) {
    const a = line[Math.max(0, i - 1)];
    const b = line[Math.min(n - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const half = (typeof wide === 'number' ? wide : wide(i / (n - 1))) / 2;
    const nx = ((b[1] - a[1]) / l) * half;
    const ny = (-(b[0] - a[0]) / l) * half;
    left.push([line[i][0] + nx, line[i][1] + ny]);
    right.push([line[i][0] - nx, line[i][1] - ny]);
  }
  return [...left, ...right.reverse()];
}
