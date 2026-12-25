/**
 * What is said, on a strip of till roll that somebody has torn off, with the speaker's name on an
 * embossed label. It lies at the lower edge and goes elsewhere when a face is there.
 */
import { caps, h, Paper } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { hex, stock, tapeOf } from '../look/colours.ts';
import { dice, seedOf } from '../look/dice.ts';
import { printLine } from '../look/sheet.ts';
import type { SheetSpec } from '../look/sheet.ts';
import { lands } from '../motion.ts';

export interface Spoken {
  /** Whose label it is; the name stands on it. */
  who: string;
  name: string;
  /** ` | ` begins a second strip. */
  text: string;
  /** How long each strip is spoken. Left out: as long as it takes to read. */
  seconds?: number;
  /** How long nobody else talks after the last strip, which stays where it is. */
  quiet?: number;
  /** When that begins, or at once if somebody has been interrupted or nobody reads along. */
  ended?(): void;
}

/** In pixels of the page. */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Slow readers read three words a second; nobody has to be faster than that. */
export function readingTime(text: string): number {
  return Math.max(1.8, 0.9 + text.split(/\s+/).length * 0.34);
}

/** Units by which the label with the name looks out over its strip. */
const LABEL = 17;

/** How far each size is from the middle one. */
export const SIZES = [0.84, 1, 1.22, 1.5] as const;

const roll = (seed: number): SheetSpec => ({
  colour: stock('till'), seed, edges: { left: 'torn', right: 'torn' }, lift: 0.8,
  print(pen, width, height, unit) {
    // The pink stripes mean that the roll is nearly finished. It has been for months.
    pen.globalAlpha = 0.5;
    pen.strokeStyle = hex('pink');
    const line = dice(seed + 5);
    printLine(pen, 0, height - 4.5 * unit, width, height - 4.5 * unit, 1.6 * unit, line);
    printLine(pen, 0, height - 8 * unit, width, height - 8 * unit, 0.7 * unit, line);
    pen.globalAlpha = 1;
  },
});

const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

interface Waiting {
  spoken: Spoken | null;
  text: string;
  seconds: number;
  /** Belongs to the strip before it. */
  more: boolean;
  /** Seconds of `seconds` in which nothing is said any more. */
  quiet: number;
  ended: (() => void) | undefined;
}

export class Subtitles {
  on = true;
  /** Sounds written down for those who don't hear them. */
  marks = false;
  readonly #desk: Desk;
  readonly #stack: HTMLElement;
  #size = 1;
  #queue: Waiting[] = [];
  #shown: Paper[] = [];
  #left = 0;
  #now: Waiting | null = null;
  #faces: readonly Box[] = [];
  #spot = '';

  constructor(desk: Desk) {
    this.#desk = desk;
    this.#stack = h('div.subtitles', { 'aria-live': 'polite' });
    desk.play.append(this.#stack);
  }

  /** 0 to 3. */
  set size(step: number) {
    this.#size = SIZES[Math.min(SIZES.length - 1, Math.max(0, Math.round(step)))]!;
    this.#stack.style.setProperty('--text', String(this.#size));
    for (const strip of this.#shown) strip.draw();
  }

  /** Whether somebody is still being read. */
  get busy(): boolean {
    return this.#left > 0 || this.#queue.length > 0;
  }

  /** Where faces are at the moment. They are never covered. */
  avoid(faces: readonly Box[]): void {
    this.#faces = faces;
  }

  /** Says it after everything that is being said. */
  say(spoken: Spoken): void {
    if (!this.on) return spoken.ended?.();
    spoken.text.split(' | ').forEach((text, i, all) => {
      const last = i === all.length - 1;
      const quiet = last ? spoken.quiet ?? 0 : 0;
      this.#queue.push({ spoken, text, seconds: (spoken.seconds ?? readingTime(text)) + quiet, more: i > 0, quiet, ended: last ? spoken.ended : undefined });
    });
    if (this.#left <= 0) this.#next();
  }

  /** "Two raps on metal." */
  mark(text: string): void {
    if (!this.marks) return;
    this.#queue.push({ spoken: null, text, seconds: readingTime(text), more: false, quiet: 0, ended: undefined });
    if (this.#left <= 0) this.#next();
  }

  /** Somebody has been interrupted, or nobody wants to hear the end. */
  clear(): void {
    const cut = [...(this.#now === null ? [] : [this.#now]), ...this.#queue];
    this.#queue = [];
    this.#now = null;
    this.#left = 0;
    this.#sweep();
    for (const { ended } of cut) ended?.();
  }

  frame(dt: number): void {
    if (this.#shown.length === 0) return;
    this.#place();
    this.#left -= dt;
    if (this.#now !== null && this.#left <= this.#now.quiet) {
      const { ended } = this.#now;
      this.#now = null;
      ended?.();
    }
    if (this.#left <= 0) this.#next();
  }

  #sweep(): void {
    for (const strip of this.#shown) strip.away('here');
    this.#shown = [];
  }

  #next(): void {
    const next = this.#queue.shift();
    if (next === undefined) {
      this.#left = 0;
      return this.#sweep();
    }
    this.#left = next.seconds;
    this.#now = next;
    if (!next.more) this.#sweep();
    const seed = seedOf(next.text);
    const turns = dice(seed);
    const strip = new Paper(this.#desk, {
      name: `strip${next.spoken === null ? ' noise' : ''}`, layer: this.#stack, turn: (turns() - 0.5) * 1.1, sheet: roll(seed), sound: 'paper.lay', weight: 0.12,
    });
    if (next.spoken !== null && !next.more) {
      const { who, name } = next.spoken;
      strip.element.append(h('b.tape.who', { style: `--tape:${tapeOf(who)}`, lang: 'tr' }, caps(name)));
    }
    strip.text.append(h('p', null, next.text));
    this.#shown.push(strip);
    strip.lay('below');
    this.#spot = '';
    this.#place();
  }

  /** The first of a few places where nobody's face is, and no paper either if that can be had. */
  #place(): void {
    const unit = this.#desk.unitOf(this.#desk.play);
    const { innerWidth: w, innerHeight: hgt } = window;
    const [width, height] = [this.#stack.offsetWidth, this.#stack.offsetHeight];
    const low = hgt - height - 30 * unit;
    const middle = (w - width) / 2;
    const spots: [string, number, number][] = [
      ['low', middle, low], ['low left', 36 * unit, low], ['low right', w - width - 36 * unit, low],
      ['high', middle, 34 * unit], ['high left', 36 * unit, 34 * unit], ['high right', w - width - 36 * unit, 34 * unit],
    ];
    const papers = [...this.#desk.play.querySelectorAll<HTMLElement>('.paper:not(.strip):not(.tag):not(.nod)')].map((paper) => paper.getBoundingClientRect());
    let best = spots[0]!;
    let least = Infinity;
    spots.forEach((spot, i) => {
      const box: Box = { left: spot[1], top: spot[2] - LABEL * unit, right: spot[1] + width, bottom: spot[2] + height };
      const cost = this.#faces.reduce((sum, face) => sum + overlap(face, box) * 10, 0)
        + papers.reduce((sum, paper) => sum + overlap(paper, box) * 4, 0)
        // Moving to and fro is worse than being a little in the way.
        + i * 60 * unit * unit + (this.#spot === spot[0] || this.#spot === '' ? 0 : 900 * unit * unit);
      if (cost < least) [best, least] = [spot, cost];
    });
    const [name, x, y] = best;
    const { style } = this.#stack;
    if (this.#spot === '' || this.#spot === name) {
      if (!this.#desk.motion.busy || this.#spot === '') style.translate = `${x}px ${y}px`;
    } else {
      const [fromX, fromY] = style.translate.split(' ').map(parseFloat) as [number, number];
      this.#desk.motion.run(this, 'move', 160, lands, (t) => {
        style.translate = `${fromX + (x - fromX) * t}px ${fromY + (y - fromY) * t}px`;
      });
      this.#desk.sound('paper.slide', this.#stack, 0.15);
    }
    this.#spot = name;
  }
}
