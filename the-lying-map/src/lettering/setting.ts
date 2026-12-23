// Text set and ready to be written: every stroke in its place, in the order a hand would make it.
import type { Box, Random } from '../ink/index.ts';
import { lengths, points, type Stroke } from './strokes.ts';

/** A word as a style writes it, in hundredths of the cap height, y up, starting at x = 0. */
export interface Word {
  strokes: Stroke[];
  /** which letter each stroke belongs to */
  of: number[];
  /** where each letter stands: from the end of the one before to its own end */
  letters: { char: string; x0: number; x1: number }[];
  /** where the next word would begin if there were no space */
  end: number;
}

/** A style made ready for one size. */
export interface Hand {
  word(chars: readonly string[], r: Random, o: { spacing: number; first: boolean; last: boolean }): Word;
  /** width of the space between words */
  space: number;
  /** from one line to the next */
  leading: number;
  /** One line runs through the letters: on a curve they are bent, not turned. */
  joined: boolean;
  /** how much lines and words wander: 0 not at all */
  drift: number;
}

export interface Letter {
  char: string;
  /** middle of the letter on its line, and the edges of the room it takes */
  x: number;
  y: number;
  left: number;
  right: number;
  line: number;
}

export interface Nib {
  x: number;
  y: number;
  /** direction of travel in radians, on the canvas */
  angle: number;
  /** width of the mark being made */
  width: number;
  /** on the paper, or in the air on its way to the next stroke */
  down: boolean;
  /** which letter is being written */
  letter: number;
}

/** Air is crossed faster than paper: this share of its length counts. */
const HOP = 0.3;

export class Setting {
  /** in pixels, y down, from the start of the first baseline (or from its middle or end, as aligned) */
  readonly strokes: readonly Stroke[];
  readonly letters: readonly Letter[];
  readonly lines: number;
  /** all ink stays in here */
  readonly box: Box;
  /** which letter each stroke belongs to */
  readonly of: readonly number[];

  /** the way of the nib: where each stroke begins and ends on it, and how far it has come at each point of a stroke */
  #from: number[] = [];
  #to: number[] = [];
  #at: number[][] = [];
  #whole = 0;

  constructor(strokes: readonly Stroke[], of: readonly number[], letters: readonly Letter[], lines: number) {
    this.strokes = strokes;
    this.of = of;
    this.letters = letters;
    this.lines = lines;
    const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
    let way = 0;
    let px = 0;
    let py = 0;
    strokes.forEach((s, i) => {
      const { a, b } = s;
      for (const e of [a, b]) {
        for (let j = 0; j < e.length; j += 2) {
          if (e[j] < box.left) box.left = e[j];
          if (e[j] > box.right) box.right = e[j];
          if (e[j + 1] < box.top) box.top = e[j + 1];
          if (e[j + 1] > box.bottom) box.bottom = e[j + 1];
        }
      }
      const pace = s.quick ?? 1;
      if (i) way += Math.hypot((a[0] + b[0]) / 2 - px, (a[1] + b[1]) / 2 - py) * HOP * pace;
      const at = lengths(s);
      if (pace !== 1) for (let j = 0; j < at.length; j++) at[j] *= pace;
      this.#from.push(way);
      way += at[at.length - 1];
      this.#to.push(way);
      this.#at.push(at);
      const n = a.length;
      px = (a[n - 2] + b[n - 2]) / 2;
      py = (a[n - 1] + b[n - 1]) / 2;
      const nose = s.nose ? 0.5 * Math.max(Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(a[n - 2] - b[n - 2], a[n - 1] - b[n - 1])) : 0;
      if (nose) {
        box.left = Math.min(box.left, (a[0] + b[0]) / 2 - nose, px - nose);
        box.right = Math.max(box.right, (a[0] + b[0]) / 2 + nose, px + nose);
        box.top = Math.min(box.top, (a[1] + b[1]) / 2 - nose, py - nose);
        box.bottom = Math.max(box.bottom, (a[1] + b[1]) / 2 + nose, py + nose);
      }
    });
    if (box.left > box.right) box.left = box.top = box.right = box.bottom = 0;
    this.box = box;
    this.#whole = way;
  }

  get width(): number {
    return this.box.right - this.box.left;
  }

  get height(): number {
    return this.box.bottom - this.box.top;
  }

  /** The way of the nib in pixels, hops included: divide by a speed to know how long the writing should take. */
  get way(): number {
    return this.#whole;
  }

  /** How many of a stroke's points have been reached at `t`: 0 not begun, Infinity finished, between them a fraction. */
  reached(stroke: number, t: number): number {
    const way = t * this.#whole;
    if (t >= 1 || way >= this.#to[stroke]) return Infinity;
    if (way <= this.#from[stroke]) return 0;
    return this.#find(stroke, way - this.#from[stroke]);
  }

  #find(stroke: number, far: number): number {
    const at = this.#at[stroke];
    let low = 0;
    let high = at.length - 1;
    while (high - low > 1) {
      const mid = (low + high) >> 1;
      if (at[mid] <= far) low = mid;
      else high = mid;
    }
    return low + (far - at[low]) / (at[high] - at[low] || 1);
  }

  /** Where the nib is when the share `t` of the writing is done. It never jumps: between strokes it is lifted over. */
  nib(t: number): Nib {
    const way = Math.min(1, Math.max(0, t)) * this.#whole;
    const n = this.strokes.length;
    if (!n) return { x: 0, y: 0, angle: 0, width: 0, down: false, letter: -1 };
    let i = 0;
    // Strokes are few hundred at most, and this is asked once a frame.
    while (i < n - 1 && way > this.#to[i]) i++;
    if (way < this.#from[i]) {
      const p = this.#point(i - 1, Infinity);
      const q = this.#point(i, 0);
      const u = (way - this.#to[i - 1]) / (this.#from[i] - this.#to[i - 1]);
      return { x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u, angle: Math.atan2(q.y - p.y, q.x - p.x), width: 0, down: false, letter: this.of[i] };
    }
    const p = this.#point(i, this.#find(i, way - this.#from[i]));
    return { ...p, down: true, letter: this.of[i] };
  }

  #point(stroke: number, at: number) {
    const s = this.strokes[stroke];
    const last = points(s) - 1;
    const f = Math.min(at, last);
    const i = Math.min(last - 1, Math.floor(f));
    const u = f - i;
    const mid = (j: number, k: 0 | 1) => (s.a[j * 2 + k] + s.b[j * 2 + k]) / 2;
    const x = mid(i, 0) + (mid(i + 1, 0) - mid(i, 0)) * u;
    const y = mid(i, 1) + (mid(i + 1, 1) - mid(i, 1)) * u;
    return {
      x, y, angle: Math.atan2(mid(i + 1, 1) - mid(i, 1), mid(i + 1, 0) - mid(i, 0)),
      width: Math.hypot(s.a[i * 2] - s.b[i * 2], s.a[i * 2 + 1] - s.b[i * 2 + 1]),
    };
  }
}
