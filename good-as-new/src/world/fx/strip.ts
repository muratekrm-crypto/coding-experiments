/**
 * A strip of the Scribbler: what a needle felt at one piece of metal, on 62 mm wide till paper that
 * ran at 120 mm a second. A strip is plain data and goes into a save. From it comes a picture, and
 * from the picture a sheet in the hand (`sheet.ts`), a line in the notebook, a thing on the wall.
 *
 *     along the paper, from the first moment to the last ->
 *     .---------------------------------------------.
 *     |  /\      /\      /\       up: away from the dots
 *     |_/  \____/  \____/  \____                    |   the needle, blue
 *     |                                             |
 *     |  .       .       .       .                  |   one dot per turn of the crank, red
 *     '---------------------------------------------'
 */
import { luck } from '../looks/motion/twos.ts';

/** Millimetres of paper in a second. */
export const PACE = 120;
/** How often the needle is written down, per millimetre of paper. */
export const FINE = 4;
/** Millimetres. The roll is a little narrower than the drum. */
export const WIDE = 62;
/** Where the two pens stand, millimetres from the middle of the paper. Up is minus: away from the dots. */
export const NEEDLE_AT = -6;
export const DOTS_AT = 22;

export interface Words {
  text: string;
  /** Millimetres along the paper, and from its middle, where the first letter stands. */
  at: number;
  across: number;
  /** Height of a small letter with its stem, millimetres. */
  tall: number;
}

export interface Strip {
  /** The piece of metal the rod stood on. */
  node: string;
  /** Of the engine, degrees. */
  heat: number;
  /** Turns a minute, about. */
  rpm: number;
  day: number;
  /** Millimetres. */
  long: number;
  /** The needle, `FINE` a millimetre, tenths of a millimetre as signed bytes in base64. */
  line: string;
  /** Millimetres from the beginning. */
  dots: number[];
  words: Words[];
  /** Every strip tears and dries in its own way. */
  luck: number;
}

/** Everything about a strip that is no measurement. */
export type Label = Pick<Strip, 'node' | 'heat' | 'rpm' | 'day'>;

export function packed(line: ArrayLike<number>): string {
  let text = '';
  for (let i = 0; i < line.length; i++) text += String.fromCharCode(Math.max(-127, Math.min(127, Math.round((line[i] as number) * 10))) & 255);
  return btoa(text);
}

/** The needle of a strip in millimetres. */
export function lineOf({ line }: Pick<Strip, 'line'>): Float32Array {
  const text = atob(line);
  const out = new Float32Array(text.length);
  for (let i = 0; i < text.length; i++) out[i] = ((text.charCodeAt(i) << 24) >> 24) / 10;
  return out;
}

/** Ink on paper: a grey picture, 0 none and 255 as much as there is. Rows run along the strip. */
export class Ink {
  readonly fine: number;
  readonly wide: number;
  readonly rows: number;
  readonly data: Uint8Array;
  readonly #strong: number;

  /** `fine`: dots of the picture per millimetre. `rows` go round, so a run of paper may be endless. */
  constructor(fine: number, rows: number, strong = 1) {
    this.fine = fine;
    // Graphics cards like rows of four.
    this.wide = Math.ceil((WIDE * fine) / 4) * 4;
    this.rows = rows;
    this.data = new Uint8Array(this.wide * rows);
    this.#strong = strong;
  }

  /** Clean paper from one place to another, millimetres. */
  clean(from: number, to: number): void {
    for (let y = Math.floor(from * this.fine); y < Math.ceil(to * this.fine); y++) {
      const row = y - Math.floor(y / this.rows) * this.rows;
      this.data.fill(0, row * this.wide, (row + 1) * this.wide);
    }
  }

  /** A stroke between two places in millimetres, along and across, `a` and `b` its widths there. */
  stroke(y0: number, x0: number, y1: number, x1: number, a: number, b: number, dark: number): void {
    const { fine, wide, rows, data } = this;
    const [ay, ax, by, bx] = [y0 * fine, (x0 + WIDE / 2) * fine, y1 * fine, (x1 + WIDE / 2) * fine];
    const [dy, dx] = [by - ay, bx - ax];
    const length = dy * dy + dx * dx;
    const reach = (Math.max(a, b) * fine) / 2 + 1;
    const [left, right] = [Math.max(0, Math.floor(Math.min(ax, bx) - reach)), Math.min(wide - 1, Math.ceil(Math.max(ax, bx) + reach))];
    for (let y = Math.floor(Math.min(ay, by) - reach); y <= Math.ceil(Math.max(ay, by) + reach); y++) {
      const row = y - Math.floor(y / rows) * rows;
      for (let x = left; x <= right; x++) {
        const t = length === 0 ? 0 : Math.min(1, Math.max(0, ((y + 0.5 - ay) * dy + (x + 0.5 - ax) * dx) / length));
        const off = Math.hypot(y + 0.5 - ay - t * dy, x + 0.5 - ax - t * dx);
        // The tooth of the paper: ink stands on the fibres and leaves the hollows out.
        const tooth = 0.74 + 0.42 * luck(x * 0.37 + row * 13.7, 1);
        const cover = Math.min(1, Math.max(0, ((a + (b - a) * t) * fine) / 2 + 0.5 - off)) * Math.min(1, dark * tooth) * this.#strong * 255;
        const i = row * wide + x;
        if (cover > (data[i] as number)) data[i] = cover;
      }
    }
  }
}

/** How much ink runs down the pen at a place, 0.7 to 1.1: it comes in slow waves. */
const flow = (at: number): number => 0.9 + 0.12 * Math.sin(at * 0.13) + 0.08 * Math.sin(at * 0.37 + 2);

/** The needle's own stroke from one sample to the next. A pen that flies leaves a thin, pale line. */
export function scribble(ink: Ink, at: number, from: number, to: number, long = 1 / FINE): void {
  const quick = Math.abs(to - from) / long;
  const wide = (0.56 - 0.24 * Math.min(1, quick / 14)) * flow(at);
  ink.stroke(at, NEEDLE_AT - from, at + long, NEEDLE_AT - to, wide, wide, 1.05 - 0.36 * Math.min(1, quick / 18));
}

/** The other pen only nods. It never hits quite as hard twice. */
export function dot(ink: Ink, at: number): void {
  const n = Math.round(at * 10);
  const wide = 1.35 + 0.4 * luck(n, 3);
  ink.stroke(at - 0.16, DOTS_AT + 0.12 * (luck(n, 5) - 0.5), at + 0.2 + 0.2 * luck(n, 4), DOTS_AT, wide, wide * 0.7, 1.1);
}

/** All ink of a strip but the words. */
export function inked(strip: Strip, fine: number, strong = 1): Ink {
  const ink = new Ink(fine, Math.max(1, Math.ceil(strip.long * fine)), strong);
  const line = lineOf(strip);
  for (let i = 1; i < line.length; i++) scribble(ink, (i - 1) / FINE, line[i - 1] as number, line[i] as number);
  for (const at of strip.dots) dot(ink, at);
  return ink;
}

export type Rgb = readonly [number, number, number];
export interface Colours { paper: Rgb; needle: Rgb; dots: Rgb }

/** The strip lying on its side as a plain picture, time from left to right: for the notebook and for print. */
export function pictureOf(strip: Strip, fine: number, { paper, needle, dots }: Colours): { width: number; height: number; data: Uint8ClampedArray<ArrayBuffer> } {
  const ink = inked(strip, fine);
  const [width, height] = [ink.rows, ink.wide];
  const data = new Uint8ClampedArray(width * height * 4);
  const border = ((DOTS_AT + NEEDLE_AT + 18) / 2 + WIDE / 2) * fine;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const much = (ink.data[x * ink.wide + y] as number) / 255;
      const colour = y > border ? dots : needle;
      for (const k of [0, 1, 2] as const) data[(y * width + x) * 4 + k] = paper[k] + (colour[k] - paper[k]) * much;
      data[(y * width + x) * 4 + 3] = 255;
    }
  }
  return { width, height, data };
}

/** How far the torn end stands out at a place across the paper, millimetres. */
export function torn(across: number, seed: number): number {
  const x = across / WIDE;
  const waves = 2.1 * Math.sin(x * 4.1 + seed) + 1.1 * Math.sin(x * 11 + seed * 3.7);
  // The rail has teeth, and paper tears from tooth to tooth, not quite.
  const teeth = Math.abs(((x * 13 + seed) % 1 + 1) % 1 - 0.5) * 2.4 + 0.9 * luck(Math.round(across), Math.round(seed * 100));
  return waves + teeth;
}

/** Writes down what a needle feels, as long as the paper runs. Keeps the last bit of it. */
export class Roll {
  /** Longest strip one can tear off, millimetres. A coil bigger than that rolls off the bench. */
  static readonly LONGEST = 600;
  /** Millimetres run since the paper was last torn. */
  long = 0;
  /** The needle in millimetres, `FINE` a millimetre, and where the dots are, both since `gone`. */
  line: number[] = [];
  dots: number[] = [];
  /** Millimetres of it that nobody wants any more. */
  gone = 0;

  /**
   * The paper runs on by `run` millimetres in `dt` seconds. `pen` says where the needle stood so
   * many seconds ago, `turns` how long ago the crank came round.
   */
  write(run: number, dt: number, pen: (ago: number, step: number) => number, turns: readonly number[]): void {
    if (run <= 0) return;
    const end = this.long + run;
    const step = dt / (run * FINE);
    for (let i = this.gone * FINE + this.line.length; i / FINE <= end; i++) this.line.push(pen(((end - i / FINE) / run) * dt, step));
    for (const ago of turns) this.dots.push(end - (ago / dt) * run);
    this.long = end;
    const old = Math.floor(this.long - Roll.LONGEST) - this.gone;
    if (old < 50) return;
    this.line.splice(0, old * FINE);
    this.gone += old;
    this.dots = this.dots.filter((at) => at >= this.gone);
  }

  /** What is written so far, as a strip. */
  strip(label: Label, seed: number): Strip {
    return {
      ...label, long: Math.round((this.long - this.gone) * 10) / 10, line: packed(this.line),
      dots: this.dots.map((at) => Math.round((at - this.gone) * 100) / 100), words: [], luck: seed,
    };
  }

  /** Tears it off. The next one begins clean, or it would begin with what the rod felt somewhere else. */
  tear(label: Label, seed: number): Strip {
    const strip = this.strip(label, seed);
    Object.assign(this, { long: 0, line: [], dots: [], gone: 0 });
    return strip;
  }

  /** Goes on where a strip ends. */
  begin(strip: Strip): void {
    Object.assign(this, { long: strip.long, line: [...lineOf(strip)], dots: [...strip.dots], gone: 0 });
  }
}
