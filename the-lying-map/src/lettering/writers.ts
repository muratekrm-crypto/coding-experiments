// The people whose handwriting is in this game. One pen, one set of letter shapes; all the rest is character.
import { GRAND, ITALIC, LOW_CAPITALS, PRINT, PRINT_CAPITALS, PRINT_FIGURES } from './forms.ts';
import { slanted } from './hands.ts';
import type { Writer } from './writing.ts';

const print = { small: PRINT, capitals: PRINT_CAPITALS, figures: PRINT_FIGURES };

/** Hanne, who made the map: quick, fond, in a hurry, and sure that she is right. */
export const HANNE: Writer = {
  name: 'pencil', slant: 17, wide: 0.92, gap: 0, x: 45, tall: 108, deep: 52, joined: 0.86,
  nib: { kind: 'point', thick: 8.4, thin: 5.4 }, careless: 1.5, drift: 2.6, flick: 0.6, space: 36, leading: 172,
  ink: 'graphite', medium: 'pencil',
};

/** Buttons and settings: upright, open, nothing to trip over. */
export const PLAIN: Writer = {
  name: 'plain', ...print, slant: 0, wide: 0.98, gap: 2, x: 56, tall: 103, deep: 48, joined: 0,
  nib: { kind: 'broad', thick: 12.4, thin: 8.2, angle: 0.62 }, careless: 0.5, drift: 0.7, air: 24, space: 54, leading: 175,
};

/** The engraver again, for water and small places. Cut for a size, as the capitals are. */
export const italics = (size: number): Writer => ({
  name: 'italic', small: ITALIC, slant: 21, wide: 1, gap: 0, x: 60, tall: 105, deep: 46, joined: 0, air: 22,
  cast: slanted({ stem: 13.4, round: 14.8, hair: Math.max(2.5, 84 / size), foot: 7.4, slab: Math.max(2.3, 78 / size), rise: 10, brim: 6, beak: 1, over: 1.6 }, 0.9),
  nib: { kind: 'point', thick: 10.4 + 2 * Math.min(1, 14 / size), thin: Math.max(2.4, 80 / size) }, careless: 0.35, drift: 0.4, space: 36, leading: 180, level: true,
});

/** Those who write the envelopes. */
export const PEOPLE = {
  /** taught three generations their letters and has not changed one since */
  schoolmaster: {
    name: 'schoolmaster', capitals: GRAND, slant: 33, wide: 0.9, gap: 0.5, x: 42, tall: 112, deep: 58, joined: 1,
    nib: { kind: 'point', thick: 10.5, thin: 2.6 }, careless: 0.25, drift: 0.4, space: 34, leading: 200, ink: 'ink',
    only: Object.fromEntries('abcdefghijklmnopqrstuvwxyz'.split('').map((c) => [c, [0]])),
  },
  /** seven years old, tongue between the teeth */
  child: {
    name: 'child', ...print, slant: -3, wide: 1.14, gap: 5, x: 62, tall: 104, deep: 40, joined: 0,
    nib: { kind: 'ball', thick: 9.5, thin: 9 }, careless: 4.2, drift: 9, shaky: 0.7, air: 26, space: 52, leading: 190, ink: 'river', medium: 'pencil',
  },
  /** the letter is already late */
  hurry: {
    name: 'hurry', slant: 38, wide: 1.22, gap: 3, x: 27, tall: 92, deep: 46, joined: 0.97,
    nib: { kind: 'point', thick: 5.6, thin: 3.2 }, careless: 2.6, drift: 3.4, flick: 1, space: 44, leading: 170, ink: 'ink',
  },
  /** has a house with a name, and paper with a crest */
  grand: {
    name: 'grand', capitals: GRAND, slant: 24, wide: 1.06, gap: 3, x: 36, tall: 124, deep: 76, joined: 1,
    nib: { kind: 'point', thick: 14.5, thin: 3.2 }, careless: 0.7, drift: 0.9, space: 40, leading: 230, ink: 'indigo',
  },
  /** ninety, and still answers by return of post */
  frail: {
    name: 'frail', slant: 13, wide: 0.88, gap: 2, x: 38, tall: 106, deep: 54, joined: 0.6,
    nib: { kind: 'point', thick: 5.8, thin: 3.6 }, careless: 1.8, drift: 2.8, shaky: 1.5, space: 40, leading: 185, ink: 'graphite',
  },
  /** writes the way he lays bricks */
  mason: {
    name: 'mason', small: LOW_CAPITALS, capitals: PRINT_CAPITALS, figures: PRINT_FIGURES, slant: 2, wide: 0.92, gap: 3, x: 80, tall: 100, deep: 50, joined: 0,
    nib: { kind: 'broad', thick: 18, thin: 12, angle: 0.3 }, careless: 1.9, drift: 2.4, air: 27, space: 46, leading: 165, ink: 'oxblood',
  },
  /** keeps the parish books, and has a ruler */
  clerk: {
    name: 'clerk', slant: 7, wide: 0.84, gap: 1, x: 47, tall: 96, deep: 44, joined: 0.55,
    nib: { kind: 'broad', thick: 12.5, thin: 3, angle: 0.75 }, careless: 0.35, drift: 0.5, space: 34, leading: 170, ink: 'ink',
    only: { a: [0], b: [1], d: [0], e: [0, 1], f: [1], g: [1], h: [1], k: [1], l: [1], o: [1], p: [1], r: [2], s: [1], v: [1], w: [1], y: [1] },
  },
  /** disagrees, on principle, also with the direction of the slant */
  contrary: {
    name: 'contrary', slant: -17, wide: 1.1, gap: 9, x: 52, tall: 100, deep: 60, joined: 0.95,
    nib: { kind: 'ball', thick: 7.4, thin: 6.2 }, careless: 1.2, drift: 1.4, space: 38, leading: 185, ink: 'river',
    only: { b: [0], d: [2], f: [0], g: [0], h: [0], j: [0], k: [0], l: [0], o: [2], y: [0] },
  },
  /** presses hard, runs out of ink, dips again */
  farmer: {
    name: 'farmer', slant: 10, wide: 1.05, gap: 1, x: 48, tall: 90, deep: 42, joined: 0.35,
    nib: { kind: 'point', thick: 14, thin: 8 }, careless: 2.8, drift: 4.2, space: 40, leading: 165, ink: 'road',
  },
} satisfies Record<string, Writer>;

export type PersonName = keyof typeof PEOPLE;
