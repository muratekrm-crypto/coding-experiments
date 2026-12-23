// What all animals have in common. They are drawn once as looking to the right; the hand turns them round.
import { clamp, mix, smooth, type Pt } from '../curve.ts';
import { fur, wool, type Coat } from '../coat.ts';
import { press, type Hatching, type Line, type Washing } from '../pen.ts';
import { mass, type Mass, type Quill } from '../people/lay.ts';
import type { Stuff } from '../people/look.ts';
import { capsule } from '../people/space.ts';

type Tone = (x: number, y: number) => number;

/** A pen that can hold the sheet mirrored: an animal that looks left is drawn anew, for light still comes from the upper left. */
export class Hand {
  readonly pen: Quill;
  /** 1 looks right, -1 left */
  readonly side: 1 | -1;

  constructor(pen: Quill, side: 1 | -1) {
    this.pen = pen;
    this.side = side;
  }

  get r() {
    return this.pen.r;
  }

  flip = (p: Pt): Pt => [p[0] * this.side, p[1]];
  all = (points: readonly Pt[]): Pt[] => points.map(this.flip);
  #tone = (f: Tone | undefined): Tone | undefined => f && ((x, y) => f(x * this.side, y));

  mass(shapes: readonly (readonly Pt[])[], paint: Stuff, o: Mass = {}): void {
    mass(this.pen, shapes.map(this.all), paint, { ...o, open: this.#tone(o.open) });
  }

  /** colour without a line */
  fill(shapes: readonly (readonly Pt[])[], paint: Stuff): void {
    this.pen.lay(shapes.map(this.all), paint);
  }

  stroke(points: readonly Pt[], o: Line = {}): void {
    const { weight } = o;
    this.pen.stroke(this.all(points), weight ? { ...o, weight: (x, y, t) => weight(x * this.side, y, t) } : o);
  }

  touch(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, o: Line = {}): void {
    const s = this.side;
    this.pen.touch(x0 * s, y0, cx * s, cy, x1 * s, y1, o);
  }

  /** `size` in units: how wide the spot is */
  spot(x: number, y: number, size: number, o: Line = {}): void {
    this.pen.dot(x * this.side, y, (size * this.pen.k) / this.pen.nib / 1.5, o);
  }

  wash(shape: readonly Pt[], o: Washing): void {
    this.pen.wash(this.all(shape), o);
  }

  /** `dark` is asked for spots on the paper, not on the animal: x runs to the right whichever way it looks. */
  hatch(shape: readonly Pt[], o: Hatching): void {
    this.pen.hatch(this.all(shape), o);
  }

  wool(shape: readonly Pt[], o: Omit<Coat, 'lie'>): void {
    wool(this.pen, this.all(shape), o);
  }

  fur(shape: readonly Pt[], o: Coat): void {
    fur(this.pen, this.all(shape), o);
  }

  within(shape: readonly Pt[], work: () => void): void {
    this.pen.within(this.all(shape), work);
  }

  /** Moves what `work` draws, as one piece, about a spot. Curls and feathers stay where they are on the body this way. */
  moved(x: number, y: number, dx: number, dy: number, turn: number, work: () => void): void {
    const { pen, side } = this;
    pen.lift();
    const { ctx, k } = pen;
    const a = turn * side;
    const px = pen.x0 + x * side * k;
    const py = pen.y0 + y * k;
    ctx.save();
    ctx.translate(px + dx * side * k, py + dy * k);
    ctx.rotate(a);
    ctx.translate(-px, -py);
    work();
    pen.lift();
    ctx.restore();
  }
}

export interface Motion<Who> {
  /** how many drawings */
  frames: number;
  /** how many of them a second */
  fps: number;
  /** goes round, or is over with the last drawing */
  loop: boolean;
  /** Units a second it has to move forward for its feet to hold. */
  speed?: number;
  /** what usually comes after a movement that ends */
  next?: string;
  /** left, top, right, bottom in units from the anchor, when it needs other room than the animal's own */
  box?: readonly [number, number, number, number];
  /** `t`: 0 to 1; in a loop 1 is the first drawing again, otherwise the last one. */
  draw: (h: Hand, t: number, who: Who) => void;
}

export interface Animal<Who = never> {
  box: readonly [number, number, number, number];
  /** its individuals */
  kinds: readonly Who[];
  moves: Readonly<Record<string, Motion<Who>>>;
}

export const animal = <Who>(a: Animal<Who>): Animal<Who> => a;

export const TAU = Math.PI * 2;
export const curve = (points: readonly Pt[], closed = true, steps = 5): Pt[] => smooth(points, closed, steps);
export const egg = (x: number, y: number, rx: number, ry = rx, turn = 0, n = 22): Pt[] =>
  Array.from({ length: n }, (_, i): Pt => {
    const a = (i / n) * TAU;
    const [c, s] = [Math.cos(a) * rx, Math.sin(a) * ry];
    return [x + c * Math.cos(turn) - s * Math.sin(turn), y + c * Math.sin(turn) + s * Math.cos(turn)];
  });

/** A limb through its joints, each [x, y, radius]: round pieces that `mass` draws as one. */
export const limb = (joints: readonly (readonly [number, number, number])[]): Pt[][] =>
  joints.slice(1).map((b, i) => {
    const a = joints[i];
    return capsule([a[0], a[1]], [b[0], b[1]], a[2], b[2]);
  });

/** Turns and moves points about the zero */
export const placed = (points: readonly Pt[], x: number, y: number, turn = 0, size = 1): Pt[] => {
  const [c, s] = [Math.cos(turn) * size, Math.sin(turn) * size];
  return points.map(([px, py]): Pt => [x + px * c - py * s, y + px * s + py * c]);
};

/** The knee between hip and foot. `bend` 1: it points forward. */
export function knee(hip: Pt, foot: Pt, upper: number, lower: number, bend: 1 | -1): Pt {
  const dx = foot[0] - hip[0];
  const dy = foot[1] - hip[1];
  const d = clamp(Math.hypot(dx, dy), Math.abs(upper - lower) + 0.01, (upper + lower) * 0.999);
  const a = (upper * upper - lower * lower + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, upper * upper - a * a)) * bend;
  const l = Math.hypot(dx, dy) || 1;
  return [hip[0] + (dx / l) * a + (dy / l) * h, hip[1] + (dy / l) * a - (dx / l) * h];
}

/**
 * Where a foot is in its step. While it is down it goes back evenly, so that it stands still under an animal that
 * moves `stride` in one round; then it is lifted and brought forward.
 */
export function step(phase: number, stride: number, stance: number, lift: number): { x: number; y: number; air: number } {
  const p = ((phase % 1) + 1) % 1;
  const far = (stride * stance) / 2;
  if (p < stance) return { x: mix(far, -far, p / stance), y: 0, air: 0 };
  const u = (p - stance) / (1 - stance);
  const v = u * u * (3 - 2 * u);
  return { x: mix(-far, far, v), y: -lift * Math.sin(Math.PI * Math.pow(u, 0.8)), air: Math.sin(Math.PI * u) };
}

/** A few level lines on the water round something that lies in it, wandering outwards with t. */
export function ripples(h: Hand, from: number, to: number, y: number, t: number, more = 1): void {
  for (let i = 0; i < 3; i++) {
    const u = (t + i / 3) % 1;
    const w = Math.sin(Math.PI * u) * 0.8 * more;
    if (w < 0.12) continue;
    const out = 1 + u * 5.5;
    const low = y + 0.8 + u * 2.6;
    for (const [a, b, s] of [[from - out, from - out + 3.6 - u, -1], [to + out - 2.8, to + out, 1]] as const) {
      h.touch(a, low - (s > 0 ? 0.5 : 0), (a + b) / 2, low + 0.7, b, low - (s < 0 ? 0.5 : 0), { w: w * 0.8, press: press.swell });
    }
  }
  const mid = (from + to) / 2;
  h.touch(mid - (to - from) * 0.36, y + 1.7, mid, y + 2.5, mid + (to - from) * 0.3, y + 1.8, { w: 0.6 * more, press: press.swell });
  h.touch(mid - (to - from) * 0.2, y + 3.1, mid, y + 3.5, mid + (to - from) * 0.14, y + 3.1, { w: 0.45 * more, press: press.taper, ink: 'water' });
}

/** Everything above the water line, for clipping */
export const above = (y = 0): Pt[] => [[-200, -200], [200, -200], [200, y], [-200, y]];

export { clamp, mix, press };
export type { Pt };
export { capsule };
