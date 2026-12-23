import { bend, clamp, loose, resample, shadeOf, turnOf, type Box, type Pt } from './curve.ts';
import { css, type Medium, type Paints, type Pen2D, type Pigment, type Rgb } from './paints.ts';
import { random, sway, type Random } from './random.ts';

/** How hard the hand presses from the start (0) to the end (1) of a stroke. */
export type Press = (t: number) => number;

export const press = {
  /** set down, drawn, lifted: nearly even */
  even: (t) => Math.min(1, 0.5 + 9 * Math.min(t, 1 - t)),
  /** thin, full in the middle, thin */
  swell: (t) => 0.16 + 0.84 * Math.pow(Math.sin(Math.PI * clamp(t)), 0.65),
  /** full at once, then ever thinner */
  taper: (t) => Math.min(1, 0.45 + t * 9) * (1 - 0.88 * t),
  /** creeps in and ends full */
  gather: (t) => Math.min(1, 0.45 + (1 - t) * 9) * (0.12 + 0.88 * t),
  /** the same all along, for lines that are joined to others */
  flat: () => 1,
} satisfies Record<string, Press>;

export interface Line {
  /** 1 is the normal line of this drawing */
  w?: number;
  ink?: Pigment;
  medium?: Medium;
  /** 0 to 1, in steps of a tenth: lines of one tone are laid down together */
  tone?: number;
  press?: Press;
  /** 1 is a normal hand, 0 a ruler */
  tremble?: number;
  /** Points are joined by a curve unless this is false. */
  curved?: boolean;
  closed?: boolean;
  /** For closed shapes: how much the line fades towards the light and swells in the shade, 0 to 1. */
  light?: number;
  /** A factor for the width at a spot, in the units of the drawing. Below 0.1 the pen leaves the paper. */
  weight?: (x: number, y: number, t: number) => number;
  /** A broad nib: thick across its angle, thin along it. `thin` is the thinnest share of the width. */
  nib?: { angle: number; thin: number };
  /** How dry the pen is, 0 to 1: the line splits and skips. */
  dry?: number;
}

export interface Hatching {
  angle?: number;
  /** distance between lines, in units */
  gap?: number;
  w?: number;
  ink?: Pigment;
  medium?: Medium;
  tone?: number;
  /** How dark it should be at a spot, 0 to 1. Lines swell with it and lift off where there is light. */
  dark?: (x: number, y: number) => number;
  /** Bends all lines, as if they ran round something: the rise in the middle as a share of their length. */
  bow?: number;
  /** A direction at each spot instead of one angle for all. */
  flow?: (x: number, y: number) => number;
  /** A second layer across the first where it is darker than this. */
  cross?: number;
  /** unevenness of the gaps, 0 to 1 */
  loose?: number;
}

export interface Washing {
  pigment: Pigment;
  /** how strong, 0 to 1 */
  tone?: number;
  /** how far it slipped from the line, in pixels */
  slip?: Pt;
  /** how dark the rim where it dried, 0 to 1 */
  rim?: number;
  /** how freely the brush left the outline, in pixels */
  loose?: number;
  /** water that ran back into the drying colour */
  bloom?: number;
}

export interface PenOptions {
  /** pixels to a map cell; drawings are made in hundredths of a cell */
  scale: number;
  seed: number;
  /** Which of the redrawings this is. The design stays, the tremble changes. */
  frame?: number;
  /** where the drawing's own zero lies on the canvas */
  x?: number;
  y?: number;
  /** width of the normal line in pixels, when it should not follow from the scale */
  nib?: number;
}

/** The normal line for a scale. It grows slower than the drawing: a small drawing has fewer lines, not hairs. */
export const nibFor = (scale: number) => Math.max(0.82, 0.34 + 1.06 * Math.pow(scale / 170, 0.8));

/** One layer of hatching, worked out. */
interface Field extends Pick<Hatching, 'flow' | 'dark'> {
  shape: readonly Pt[];
  /** middle of the shape and how far it reaches from there */
  cx: number;
  cy: number;
  reach: number;
  space: number;
  step: number;
  angle: number;
  w: number;
  uneven: number;
  bow: number;
}

const MOST = 8192;
const NONE: Line = {};

/**
 * A hand with a pen and a brush, over one drawing.
 *
 * Points are given in units of a hundredth of a map cell, from the drawing's own zero. Lines of one ink and tone are
 * collected and laid down in one go, so ink never darkens where lines cross, and thousands of strokes stay cheap.
 * Whoever draws on the canvas past this class calls `lift()` first.
 */
export class Pen {
  readonly ctx: Pen2D;
  readonly paints: Paints;
  /** Chances for the design: the same in every redrawing. */
  readonly r: Random;
  /** pixels to a unit */
  readonly k: number;
  /** width of the normal line in pixels */
  readonly nib: number;
  /** what has been touched so far, in pixels from zero */
  readonly touched: Box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  /** strokes laid so far */
  strokes = 0;

  /** chances for the tremble: others in every redrawing */
  #t: Random;
  #ox: number;
  #oy: number;
  #style = '';
  /** a brush is laying strokes: no ink may be dipped for them */
  #brushing = false;
  #clip: Box | undefined;
  #x = new Float64Array(MOST);
  #y = new Float64Array(MOST);
  #w = new Float64Array(MOST);
  #rx = new Float64Array(MOST);
  #ry = new Float64Array(MOST);

  constructor(ctx: Pen2D, paints: Paints, { scale, seed, frame = 0, x = 0, y = 0, nib = nibFor(scale) }: PenOptions) {
    this.ctx = ctx;
    this.paints = paints;
    this.r = random(seed);
    this.#t = random(seed).fork(frame + 1);
    this.k = scale / 100;
    this.nib = nib;
    this.#ox = Math.round(x);
    this.#oy = Math.round(y);
  }

  /** `units`, or as much as it takes to be `pixels` wide: keeps small drawings from clogging. */
  least(units: number, pixels: number): number {
    return Math.max(units, pixels / this.k);
  }

  // ---------------------------------------------------------------- lines

  stroke(points: readonly Pt[], o: Line = NONE): void {
    const n = points.length;
    if (n < 2) return;
    const { closed = false, curved = n > 2 } = o;
    const k = this.k;
    let m = 0;
    const X = this.#x;
    const Y = this.#y;
    const pieces = closed ? n : n - 1;
    for (let i = 0; i < pieces; i++) {
      const b = points[i];
      const c = points[(i + 1) % n];
      const long = Math.hypot(c[0] - b[0], c[1] - b[1]) * k;
      if (curved) {
        const a = closed ? points[(i + n - 1) % n] : points[Math.max(0, i - 1)];
        const d = closed ? points[(i + 2) % n] : points[Math.min(n - 1, i + 2)];
        const steps = clamp(Math.ceil(long / 3), 1, 32);
        for (let j = 0; j < steps && m < MOST - 8; j++) {
          const t = j / steps;
          X[m] = bend(a[0], b[0], c[0], d[0], t) * k;
          Y[m++] = bend(a[1], b[1], c[1], d[1], t) * k;
        }
      } else {
        const steps = clamp(Math.ceil(long / 7), 1, 60);
        for (let j = 0; j < steps && m < MOST - 8; j++) {
          X[m] = (b[0] + ((c[0] - b[0]) * j) / steps) * k;
          Y[m++] = (b[1] + ((c[1] - b[1]) * j) / steps) * k;
        }
      }
    }
    if (closed) {
      // A closed line is one that comes back to its start and runs on a little.
      const over = Math.min(3, m - 1);
      for (let j = 0; j <= over; j++) {
        X[m] = X[j];
        Y[m++] = Y[j];
      }
    } else {
      X[m] = points[n - 1][0] * k;
      Y[m++] = points[n - 1][1] * k;
    }
    this.#dip(o);
    if (o.light && n > 2) {
      const out = turnOf(points) > 0 ? 1 : -1;
      const light = o.light;
      const W = this.#w;
      for (let i = 0; i < m; i++) {
        const a = Math.max(0, i - 2);
        const b = Math.min(m - 1, i + 2);
        const dx = X[b] - X[a];
        const dy = Y[b] - Y[a];
        const l = Math.hypot(dx, dy) || 1;
        W[i] = 1 + light * (0.95 * shadeOf((dy / l) * out, (-dx / l) * out) - 0.05);
      }
      this.#lay(m, o, true);
    } else this.#lay(m, o, false);
  }

  /** One short curved touch of the nib. The quickest stroke there is: leaves, grass, wool. */
  touch(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, o: Line = NONE): void {
    const k = this.k;
    const long = (Math.hypot(cx - x0, cy - y0) + Math.hypot(x1 - cx, y1 - cy)) * k;
    const m = clamp(Math.ceil(long / 2.8), 3, 20) + 1;
    for (let i = 0; i < m; i++) {
      const t = i / (m - 1);
      const u = 1 - t;
      this.#x[i] = (u * u * x0 + 2 * u * t * cx + t * t * x1) * k;
      this.#y[i] = (u * u * y0 + 2 * u * t * cy + t * t * y1) * k;
    }
    this.#dip(o);
    this.#lay(m, o, false);
  }

  /** A full stop. Not a circle: the nib leaves a small tail. */
  dot(x: number, y: number, size = 1, o: Line = NONE): void {
    const a = this.#t() * 6.28;
    const d = (size * this.nib * 0.55) / this.k;
    this.touch(x - Math.cos(a) * d, y - Math.sin(a) * d, x, y, x + Math.cos(a) * d, y + Math.sin(a) * d, { ...o, w: size * 1.5, press: press.swell });
  }

  /** Closes the pen's work so far: what was collected is on the canvas after this. */
  lift(): void {
    if (!this.#style) return;
    this.#style = '';
    this.ctx.fill();
    this.ctx.restore();
  }

  #dip({ ink = 'ink', medium = 'ink', tone = 1 }: Pick<Line, 'ink' | 'medium' | 'tone'>): void {
    if (this.#brushing) return;
    const style = `${ink} ${medium} ${tone.toFixed(1)}`;
    if (style === this.#style) return;
    this.lift();
    this.#style = style;
    this.#open();
    this.ctx.globalAlpha = Math.round(tone * 10) / 10;
    this.ctx.fillStyle = this.paints.get(this.ctx, ink, medium);
    this.ctx.beginPath();
  }

  #open(): void {
    this.ctx.save();
    this.ctx.translate(this.#ox, this.#oy);
  }

  /** Turns the first `m` points of the scratch arrays (in pixels) into the outline of a stroke. */
  #lay(m: number, o: Line, weighted: boolean): void {
    const { w = 1, press: hard = press.even, tremble = 1, weight, nib, dry = 0 } = o;
    const X = this.#x;
    const Y = this.#y;
    const W = this.#w;
    let long = 0;
    for (let i = 1; i < m; i++) long += Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]);
    if (long < 0.05) return;
    this.strokes++;
    const phase = this.#t() * 1000;
    const width = w * this.nib;
    // Two movements of the hand: a quick small shiver, and a slow drift that only long lines show.
    const shiver = tremble * 0.3 * Math.sqrt(this.nib);
    const drift = tremble * Math.min(1.5, long * 0.0075) * Math.sqrt(this.nib);
    const quick = 1 / (7 + 2.5 * this.nib);
    const slow = 1 / Math.max(26, long * 0.6);
    // A broad line changes its width more slowly than a thin one, or it would look like a string of beads.
    const calm = 1 / Math.max(1, width / 2.4);
    const broad = width > 3.2;

    let s = 0;
    let from = -1;
    for (let i = 0; i < m; i++) {
      if (i) s += Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]);
      const t = s / long;
      let v = hard(t) * (1 + (broad ? 0.12 : 0.2) * sway(phase + 500 + s * 0.14 * calm));
      if (weighted) v *= W[i];
      if (weight) v *= weight(X[i] / this.k, Y[i] / this.k, t);
      if (dry > 0) {
        // A thin line skips. A broad one splits into streaks, see below, and only narrows a little.
        const skip = sway(phase + 700 + s * 0.09 * calm) + 0.6 * sway(phase + 800 + s * 0.31 * calm);
        v *= 1 - dry * (broad ? 0.3 : 1) * clamp((skip + dry * 1.1 - 0.35) * (broad ? 1 : 2.6));
      }
      if (nib) {
        const a = Math.max(0, i - 1);
        const b = Math.min(m - 1, i + 1);
        const turn = Math.atan2(Y[b] - Y[a], X[b] - X[a]);
        v *= nib.thin + (1 - nib.thin) * Math.abs(Math.sin(turn - nib.angle));
      }
      W[i] = v;
    }
    // Moved last, so that every rule above saw the line as it was meant.
    s = 0;
    for (let i = 0; i < m; i++) {
      const px = X[i];
      const py = Y[i];
      this.#rx[i] = px + sway(phase + s * quick) * shiver + sway(phase + 200 + s * slow) * drift;
      this.#ry[i] = py + sway(phase + 300 + s * quick) * shiver + sway(phase + 400 + s * slow) * drift;
      if (i < m - 1) s += Math.hypot(X[i + 1] - px, Y[i + 1] - py);
    }
    for (let i = 0; i <= m; i++) {
      const on = i < m && W[i] > 0.09;
      if (on && from < 0) from = i;
      if (!on && from >= 0) {
        if (i - from > 1) this.#ribbon(from, i, width);
        from = -1;
      }
    }
    if (dry > 0 && broad) this.#streaks(m, width, dry, phase);
  }

  #ribbon(from: number, to: number, width: number): void {
    const { ctx } = this;
    const X = this.#rx;
    const Y = this.#ry;
    const W = this.#w;
    const box = this.#clip;
    const touched = this.touched;
    const side = (i: number, sign: number, first: boolean) => {
      const a = i > from ? i - 1 : i;
      const b = i < to - 1 ? i + 1 : i;
      const dx = X[b] - X[a];
      const dy = Y[b] - Y[a];
      const h = (sign * 0.5 * width * W[i]) / (Math.hypot(dx, dy) || 1);
      const x = X[i] - dy * h;
      const y = Y[i] + dx * h;
      if (first) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      if (box && (x < box.left || x > box.right || y < box.top || y > box.bottom)) return;
      if (x < touched.left) touched.left = x;
      if (x > touched.right) touched.right = x;
      if (y < touched.top) touched.top = y;
      if (y > touched.bottom) touched.bottom = y;
    };
    /** Ink stands round at the end of a line, it is not cut off. */
    const nose = (i: number, back: number) => {
      const h = 0.5 * width * W[i];
      if (h < 0.35) return;
      const dx = X[i] - X[back];
      const dy = Y[i] - Y[back];
      const l = Math.hypot(dx, dy) || 1;
      const ux = (dx / l) * h;
      const uy = (dy / l) * h;
      ctx.lineTo(X[i] + ux * 0.62 - uy * 0.72, Y[i] + uy * 0.62 + ux * 0.72);
      ctx.lineTo(X[i] + ux * 0.95, Y[i] + uy * 0.95);
      ctx.lineTo(X[i] + ux * 0.62 + uy * 0.72, Y[i] + uy * 0.62 - ux * 0.72);
    };
    for (let i = from; i < to; i++) side(i, 1, i === from);
    nose(to - 1, to - 2);
    for (let i = to - 1; i >= from; i--) side(i, -1, false);
    nose(from, from + 1);
    ctx.closePath();
  }

  /** Where a broad line runs dry the paper shows through in long slits: small shapes wound the other way are holes. */
  #streaks(m: number, width: number, dry: number, phase: number): void {
    const { ctx } = this;
    const X = this.#rx;
    const Y = this.#ry;
    const W = this.#w;
    const lanes = Math.floor(width / 2.2);
    for (let lane = 0; lane < lanes; lane++) {
      const at = ((lane + 0.5) / lanes - 0.5) * 0.86;
      let i = 1;
      while (i < m - 3) {
        const gate = sway(phase + lane * 37 + i * 0.16) + dry * 1.5 - 1;
        if (gate <= 0) {
          i++;
          continue;
        }
        const end = Math.min(m - 2, i + 3 + Math.floor(gate * 26));
        const half = 0.2 + 0.32 * gate;
        const edge = (j: number, sign: number) => {
          const dx = X[j + 1] - X[j - 1];
          const dy = Y[j + 1] - Y[j - 1];
          const l = Math.hypot(dx, dy) || 1;
          const taper = Math.min(1, (j - i) * 0.6, (end - j) * 0.6);
          const off = at * width * W[j] + sign * half * taper;
          return [X[j] - (dy / l) * off, Y[j] + (dx / l) * off] as const;
        };
        ctx.moveTo(...edge(i, 0));
        for (let j = i + 1; j <= end; j++) ctx.lineTo(...edge(j, -1));
        for (let j = end - 1; j > i; j--) ctx.lineTo(...edge(j, 1));
        ctx.closePath();
        i = end + 2;
      }
    }
  }

  // ---------------------------------------------------------------- shade

  /**
   * Lines side by side over a shape, as an engraver models light: they swell where it is dark, and the pen leaves
   * the plate where it is light.
   */
  hatch(shape: readonly Pt[], o: Hatching = {}): void {
    const { angle = 0.9, gap = 3.4, w = 0.62, dark, bow = 0, flow, cross, loose: uneven = 0.3 } = o;
    const outline = shape.length > 72 ? resample(shape, longest(shape) / 60, true) : shape;
    let cx = 0;
    let cy = 0;
    for (const [x, y] of outline) {
      cx += x / outline.length;
      cy += y / outline.length;
    }
    let reach = 0;
    for (const [x, y] of outline) reach = Math.max(reach, Math.hypot(x - cx, y - cy));
    const space = this.least(gap, 2.3 * Math.sqrt(this.nib));
    const step = Math.max(3 / this.k, reach / 48);
    const field: Field = { shape: outline, cx, cy, reach, space, step, angle, w, uneven, bow, flow, dark };
    this.#field(field, o);
    if (cross !== undefined && dark) {
      const deeper = (x: number, y: number) => clamp((dark(x, y) - cross) / (1 - cross));
      this.#field({ ...field, space: space * 1.08, angle: angle + 1.15, w: w * 0.92, flow: flow && ((x, y) => flow(x, y) + 1.1), dark: deeper }, o);
    }
  }

  #field({ shape, cx, cy, reach, space, step, angle, w, uneven, bow, flow, dark }: Field, ink: Hatching): void {
    const { r, k } = this;
    const X = this.#x;
    const Y = this.#y;
    const W = this.#w;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const within = this.#mask(shape, step * 0.5);
    this.#dip(ink);
    const lay = (m: number) => {
      if (m < 3) return;
      // The pen comes down and goes up: a few pixels at each end.
      const soft = Math.min(m / 2, 3);
      for (let i = 0; i < m; i++) W[i] *= Math.min(1, (i + 0.35) / soft, (m - i - 0.65) / soft);
      this.#lay(m, { w, press: press.flat, tremble: 0.8 }, true);
    };
    for (let at = -reach + space * r(); at < reach; at += space * r.between(1 - uneven, 1 + uneven)) {
      const swellOf = r.between(0.82, 1.12);
      const early = r.between(-0.05, 0.05);
      let m = 0;
      const see = (x: number, y: number) => {
        let v = 0;
        if (within(x, y)) v = dark ? dark(x, y) + early : 0.7;
        if (v > 0.1) {
          X[m] = x * k;
          Y[m] = y * k;
          W[m++] = (0.34 + 0.95 * Math.min(1, v)) * swellOf;
        } else if (m) {
          lay(m);
          m = 0;
        }
      };
      if (flow) {
        // Follow the field both ways from a row of starts, then draw it as one line.
        const back: Pt[] = [];
        const trace = (sign: number, into: Pt[]) => {
          let x = cx - s * at;
          let y = cy + c * at;
          for (let i = 0; i < 120; i++) {
            into.push([x, y]);
            const a = flow(x, y);
            x += Math.cos(a) * step * sign;
            y += Math.sin(a) * step * sign;
            if (Math.hypot(x - cx, y - cy) > reach * 1.05) break;
          }
        };
        trace(-1, back);
        back.reverse();
        trace(1, back);
        for (const [x, y] of back) see(x, y);
      } else {
        for (let along = -reach; along <= reach; along += step) {
          const u = along / reach;
          const off = at + bow * reach * (1 - u * u);
          see(cx + c * along - s * off, cy + s * along + c * off);
        }
      }
      if (m) lay(m);
    }
  }

  #edges(shape: readonly Pt[]): Box {
    const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
    for (const [x, y] of shape) {
      if (x < box.left) box.left = x;
      if (x > box.right) box.right = x;
      if (y < box.top) box.top = y;
      if (y > box.bottom) box.bottom = y;
    }
    return box;
  }

  #cells = new Uint8Array(0);

  /** A quick answer to "is this spot inside?", for shapes that are asked thousands of times. */
  #mask(shape: readonly Pt[], cell: number): (x: number, y: number) => boolean {
    const { left, right, top, bottom } = this.#edges(shape);
    const wide = Math.ceil((right - left) / cell) + 1;
    const high = Math.ceil((bottom - top) / cell) + 1;
    if (this.#cells.length < wide * high) this.#cells = new Uint8Array(wide * high * 2);
    else this.#cells.fill(0, 0, wide * high);
    const cells = this.#cells;
    const cuts: number[] = [];
    for (let j = 0; j < high; j++) {
      const y = top + (j + 0.5) * cell;
      cuts.length = 0;
      for (let i = 0, k = shape.length - 1; i < shape.length; k = i++) {
        const [ax, ay] = shape[i];
        const [bx, by] = shape[k];
        if (ay > y !== by > y) cuts.push(((bx - ax) * (y - ay)) / (by - ay) + ax);
      }
      cuts.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cuts.length; i += 2) {
        cells.fill(1, j * wide + Math.max(0, Math.round((cuts[i] - left) / cell)), j * wide + Math.min(wide, Math.round((cuts[i + 1] - left) / cell)));
      }
    }
    return (x, y) => x >= left && x <= right && y >= top && y <= bottom && cells[Math.floor((y - top) / cell) * wide + Math.floor((x - left) / cell)] === 1;
  }

  /** Dots instead of lines: soft shade on paper, stone, skin. */
  stipple(shape: readonly Pt[], o: Omit<Hatching, 'angle' | 'bow' | 'flow' | 'cross'> = {}): void {
    const { gap = 3, w = 0.8, dark } = o;
    const { r } = this;
    const { left, right, top, bottom } = this.#edges(shape);
    const space = this.least(gap, 2.6);
    const within = this.#mask(shape, space * 0.3);
    let row = 0;
    for (let y = top + space * 0.5; y < bottom; y += space * 0.86, row++) {
      for (let x = left + (row & 1 ? space : space * 0.5); x < right; x += space) {
        const px = x + r.between(-0.34, 0.34) * space;
        const py = y + r.between(-0.34, 0.34) * space;
        const v = dark ? dark(px, py) : 0.6;
        if (r() > v * 1.3 || !within(px, py)) continue;
        this.dot(px, py, w * (0.55 + 0.6 * v), { ink: o.ink, tone: o.tone, medium: o.medium });
      }
    }
  }

  // ---------------------------------------------------------------- colour

  /** Ground that hides whatever stands behind. Colour, not paper white, or a pale rim would show on grass. */
  body(shape: readonly Pt[], colour: Rgb): void {
    this.lift();
    const { ctx } = this;
    this.#open();
    ctx.fillStyle = css(colour);
    this.#outline(shape);
    ctx.fill();
    ctx.restore();
  }

  /**
   * Rubs out what is there, down to nothing: what lies in front hides what lies behind without being a thing itself.
   * Only for a canvas of its own, as a sprite has: on a painted sheet it leaves a hole.
   */
  rub(shape: readonly Pt[]): void {
    this.lift();
    const { ctx } = this;
    this.#open();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    this.#path(shape);
    ctx.fill();
    ctx.restore();
  }

  /** Watercolour: transparent, a little out of register, darker where its edge dried. */
  wash(shape: readonly Pt[], { pigment, tone = 0.6, slip = [0.9, 0.7], rim = 0.5, loose: free = 0.8, bloom = 0 }: Washing): void {
    this.lift();
    const { ctx, k } = this;
    // The brush does not shiver like the nib: nearly the same shape every time, or the colour would flicker.
    const phase = this.r() * 1000;
    const sx = (slip[0] * this.nib) / k;
    const sy = (slip[1] * this.nib) / k;
    const brushed = loose(shape, (free * this.nib) / k, 14 / k, phase).map(([x, y]) => [x + sx, y + sy] as Pt);
    this.#open();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = clamp(tone);
    ctx.fillStyle = this.paints.get(ctx, pigment, 'wash');
    this.#outline(brushed);
    ctx.fill();
    ctx.restore();
    if (bloom > 0) this.#bloom(brushed, pigment, tone * bloom);
    if (rim > 0) this.#rim(brushed, pigment, tone * rim);
  }

  /** Pigment is carried to the edge and left there: an uneven dark line just inside, heavier where the water stood last. */
  #rim(shape: readonly Pt[], pigment: Pigment, tone: number): void {
    const phase = this.r() * 1000;
    const path = shape.length > 90 ? resample(shape, longest(shape) / 80, true) : shape;
    const out = turnOf(path) > 0 ? 1 : -1;
    const n = path.length;
    const inset = (0.75 * this.nib) / this.k;
    const X = this.#x;
    const Y = this.#y;
    const W = this.#w;
    let s = 0;
    for (let i = 0; i <= n; i++) {
      const a = path[(i + n - 1) % n];
      const p = path[i % n];
      const b = path[(i + 1) % n];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const l = Math.hypot(dx, dy) || 1;
      const nx = (dy / l) * out;
      const ny = (-dx / l) * out;
      s += (i && Math.hypot(p[0] - a[0], p[1] - a[1]) * this.k) || 0;
      X[i] = (p[0] - nx * inset) * this.k;
      Y[i] = (p[1] - ny * inset) * this.k;
      W[i] = clamp(0.62 + 0.7 * sway(phase + s * 0.05) + 0.4 * shadeOf(nx, ny), 0, 1.5);
    }
    this.#paint(pigment, tone, () => this.#lay(n + 1, { w: 1.35, press: press.flat, tremble: 0.4 }, true));
  }

  /** A back-run: a drop of water pushed the colour out into a crinkled edge. */
  #bloom(shape: readonly Pt[], pigment: Pigment, tone: number): void {
    const box = this.#edges(shape);
    const cx = this.r.between(box.left * 0.7 + box.right * 0.3, box.left * 0.3 + box.right * 0.7);
    const cy = this.r.between(box.top * 0.6 + box.bottom * 0.4, box.top * 0.2 + box.bottom * 0.8);
    const size = Math.min(box.right - box.left, box.bottom - box.top) * this.r.between(0.18, 0.3);
    const phase = this.r() * 1000;
    const crinkle: Pt[] = [];
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const d = size * (1 + 0.22 * sway(phase + i * 0.27) + 0.13 * Math.abs(sway(phase + 90 + i * 0.8)));
      crinkle.push([cx + Math.cos(a) * d * 1.25, cy + Math.sin(a) * d]);
    }
    this.within(shape, () => this.#rim(crinkle, pigment, tone));
  }

  /** Lays strokes as colour instead of ink. */
  #paint(pigment: Pigment, tone: number, lines: () => void): void {
    this.lift();
    const { ctx } = this;
    this.#open();
    ctx.beginPath();
    this.#brushing = true;
    lines();
    this.#brushing = false;
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = clamp(tone);
    ctx.fillStyle = this.paints.get(ctx, pigment, 'wash');
    ctx.fill();
    ctx.restore();
  }

  /** A stroke of the brush: thin colour in the shape of a line. */
  brush(points: readonly Pt[], pigment: Pigment, tone: number, line: Line = NONE): void {
    this.#paint(pigment, tone, () => this.stroke(points, line));
  }

  /** Whatever is drawn in `work` stays inside the shape. */
  within(shape: readonly Pt[], work: () => void): void {
    this.lift();
    const { ctx } = this;
    this.#open();
    ctx.beginPath();
    this.#path(shape);
    ctx.clip();
    ctx.translate(-this.#ox, -this.#oy);
    const before = this.#clip;
    const box = this.#edges(shape);
    this.#clip = {
      left: Math.max(before?.left ?? -Infinity, box.left * this.k),
      top: Math.max(before?.top ?? -Infinity, box.top * this.k),
      right: Math.min(before?.right ?? Infinity, box.right * this.k),
      bottom: Math.min(before?.bottom ?? Infinity, box.bottom * this.k),
    };
    try {
      work();
    } finally {
      this.lift();
      this.#clip = before;
      ctx.restore();
    }
  }

  #outline(shape: readonly Pt[]): void {
    this.ctx.beginPath();
    this.#path(shape);
    const box = this.#edges(shape);
    const c = this.#clip;
    const t = this.touched;
    t.left = Math.min(t.left, Math.max(box.left * this.k, c?.left ?? -Infinity));
    t.top = Math.min(t.top, Math.max(box.top * this.k, c?.top ?? -Infinity));
    t.right = Math.max(t.right, Math.min(box.right * this.k, c?.right ?? Infinity));
    t.bottom = Math.max(t.bottom, Math.min(box.bottom * this.k, c?.bottom ?? Infinity));
  }

  #path(shape: readonly Pt[]): void {
    const { ctx, k } = this;
    ctx.moveTo(shape[0][0] * k, shape[0][1] * k);
    for (let i = 1; i < shape.length; i++) ctx.lineTo(shape[i][0] * k, shape[i][1] * k);
    ctx.closePath();
  }
}

/**
 * One line on any canvas, in pixels, without a drawing round it: for whoever only needs the hand. The same seed gives
 * the same line, another frame the same line with another tremble. `thick` is the width of the normal line in pixels.
 */
export function stroke(ctx: Pen2D, points: readonly Pt[], o: Line & { paints: Paints; seed: number; frame?: number; thick?: number }): void {
  const pen = new Pen(ctx, o.paints, { scale: 100, seed: o.seed, frame: o.frame, nib: o.thick ?? 1.4 });
  pen.stroke(points, o);
  pen.lift();
}

function longest(points: readonly Pt[]): number {
  let sum = 0;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) sum += Math.hypot(points[i][0] - points[j][0], points[i][1] - points[j][1]);
  return sum;
}
