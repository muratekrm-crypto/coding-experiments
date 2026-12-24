/**
 * The sounds of Turkish as movements. A consonant is something that gets in the way: lips or
 * tongue, somewhere, for a moment, more or less tightly. A vowel is what the rest of the tongue
 * does meanwhile, and it doesn't wait for the consonant to be over.
 */
import { REST, VOWELS } from './mouth-shapes.ts';
import type { Vowel } from './mouth-shapes.ts';
import type { Part, Pen } from './mouth-score.ts';

export const CONSONANTS = ['b', 'c', 'ç', 'd', 'f', 'g', 'ğ', 'h', 'j', 'k', 'l', 'm', 'n', 'p', 'r', 's', 'ş', 't', 'v', 'y', 'z'] as const;
export type Consonant = (typeof CONSONANTS)[number];

export const isVowel = (letter: string): letter is Vowel => (VOWELS as readonly string[]).includes(letter);
export const isFront = (vowel: Vowel): boolean => 'eiöü'.includes(vowel);
export const isRound = (vowel: Vowel): boolean => 'oöuü'.includes(vowel);
export const rowOf = (vowel: Vowel | null): number => (vowel === null ? REST : VOWELS.indexOf(vowel));

interface Way {
  /** What moves, and how wide a gap it leaves. Below 0 it is pressed shut. */
  part?: 'lips' | 'tip' | 'back';
  gap?: number;
  /** Where the tongue goes. For `back` see `softly`. */
  at?: number;
  /** Seconds, in a stressed syllable of somebody who isn't in a hurry. */
  hold: number;
  /** How far the folds are held apart: the sound is voiceless. */
  apart?: number;
  /** Seconds of breath between the burst and the voice: Turkish p, t and k are puffed. */
  puff?: number;
  /** After it opens, it stays this narrow for so long: ç and c. */
  after?: readonly [gap: number, hold: number];
  nose?: number;
  jaw?: number;
  teeth?: number;
  round?: number;
}

const WAYS: Readonly<Record<Consonant, Way>> = {
  p: { part: 'lips', gap: -0.3, hold: 0.075, apart: 0.66, puff: 0.03, teeth: 0.5 },
  b: { part: 'lips', gap: -0.2, hold: 0.065, teeth: 0.2 },
  t: { part: 'tip', gap: -0.3, at: 0.9, hold: 0.065, apart: 0.68, puff: 0.036, jaw: 0.6, teeth: 0.55 },
  d: { part: 'tip', gap: -0.2, at: 0.9, hold: 0.055, jaw: 0.7, teeth: 0.6 },
  k: { part: 'back', gap: -0.3, hold: 0.062, apart: 0.72, puff: 0.044 },
  g: { part: 'back', gap: -0.2, hold: 0.058 },
  ç: { part: 'tip', gap: -0.3, at: 0.85, hold: 0.055, apart: 0.72, after: [0.34, 0.06], jaw: 0.3, teeth: 0.75, round: 0.35 },
  c: { part: 'tip', gap: -0.2, at: 0.85, hold: 0.045, after: [0.36, 0.04], jaw: 0.4, teeth: 0.7, round: 0.3 },
  f: { part: 'lips', gap: 0.24, hold: 0.09, apart: 0.7, teeth: 0.12 },
  v: { part: 'lips', gap: 0.42, hold: 0.055, teeth: 0.1 },
  s: { part: 'tip', gap: 0.3, at: 0.89, hold: 0.1, apart: 0.72, jaw: 0.3, teeth: 1.5 },
  z: { part: 'tip', gap: 0.28, at: 0.89, hold: 0.07, apart: 0.24, jaw: 0.35, teeth: 1.5 },
  ş: { part: 'tip', gap: 0.36, at: 0.845, hold: 0.1, apart: 0.75, jaw: 0.3, teeth: 0.95, round: 0.45 },
  j: { part: 'tip', gap: 0.3, at: 0.845, hold: 0.07, apart: 0.24, jaw: 0.35, teeth: 1, round: 0.4 },
  h: { hold: 0.06, apart: 0.62 },
  m: { part: 'lips', gap: -0.2, hold: 0.065, nose: 1 },
  n: { part: 'tip', gap: -0.2, at: 0.9, hold: 0.055, nose: 1, jaw: 0.7 },
  r: { part: 'tip', gap: -0.12, at: 0.87, hold: 0.026, jaw: 0.85 },
  l: { part: 'tip', gap: 0.5, at: 0.9, hold: 0.055, jaw: 0.85 },
  y: { part: 'back', gap: 0.5, at: 0.77, hold: 0.05 },
  ğ: { part: 'back', gap: 1, hold: 0.045 },
};

/** Out of the way. */
const CLEAR = 3;

export interface Manner {
  /** Longer or shorter than written, all together. */
  slow?: number;
  /** How far the vowels go from the mouth at rest. */
  reach?: number;
  /** Everything a little further, tighter, sharper: 1 ordinary, less slurs. */
  crisp?: number;
}

/** Seconds a consonant takes. */
export function holdOf(consonant: Consonant, slow = 1): number {
  const { hold, after } = WAYS[consonant];
  // Closures give way less than vowels when somebody hurries.
  return (hold + (after?.[1] ?? 0)) * (0.45 + 0.55 * slow);
}

/**
 * A consonant that begins to close at `at`. Gives the moment at which its successor may be heard.
 * `beside` is the vowel it belongs to: k and g are made where that vowel is.
 */
export function consonant(pen: Pen, letter: Consonant, at: number, beside: Vowel | null, { slow = 1, crisp = 1 }: Manner = {}, end: 'open' | 'pause' = 'open'): number {
  const way = WAYS[letter];
  const pace = 0.45 + 0.55 * slow;
  const hold = way.hold * pace;
  const { part, apart = 0 } = way;
  const gap = (way.gap ?? CLEAR) + (1 - crisp) * 0.35;
  const quick = 0.03 * (0.6 + 0.4 * slow);
  // Before a pause a Turkish r isn't rolled, it hisses out: "varş".
  const hissed = letter === 'r' && end === 'pause';
  let release = at + hold;
  if (part) {
    const spot: Part = part === 'tip' ? 'tipAt' : 'backAt';
    if (part !== 'lips') pen.move(at - 0.01, spot, way.at ?? (beside !== null && isFront(beside) ? 0.75 : beside !== null && isRound(beside) ? 0.6 : 0.64), 0.02);
    if (hissed) {
      release = at + 0.09 * pace;
      pen.move(at, part, 0.36, quick);
    } else pen.move(at, part, gap, letter === 'r' ? 0.018 : quick);
    if (way.after && !hissed) {
      const [narrow, more] = way.after;
      pen.move(release, part, narrow, 0.012);
      release += more * pace;
    }
    pen.move(release, part, CLEAR, letter === 'l' || letter === 'y' ? 0.06 : letter === 'r' ? 0.02 : 0.04);
  }
  const open = hissed ? 0.5 : apart;
  if (open > 0) {
    const early = way.after || gap > 0 ? 0 : hold * 0.15;
    pen.move(at + early, 'apart', open * (0.5 + 0.5 * crisp), 0.035);
    // Held apart until just after the burst: that is the puff after p, t and k.
    const together = release + (way.puff ? way.puff * (0.3 + 0.7 * slow) * (0.4 + 0.6 * crisp) - 0.016 : -0.02);
    pen.move(together, 'apart', end === 'pause' ? 0.35 : 0, end === 'pause' ? 0.1 : 0.04);
  }
  if (way.nose) {
    pen.move(at - 0.035, 'nose', way.nose, 0.05);
    pen.move(release - 0.02, 'nose', 0, 0.07);
  }
  if (way.jaw !== undefined) {
    pen.move(at - 0.02, 'jaw', way.jaw, 0.05);
    pen.move(release - 0.01, 'jaw', 1, 0.06);
  }
  if (way.teeth !== undefined) pen.move(at - 0.02, 'teeth', way.teeth, 0.02);
  if (way.round !== undefined) {
    pen.move(at - 0.03, 'round', way.round, 0.06);
    pen.move(release - 0.01, 'round', 0, 0.07);
  }
  return release;
}

/** The tongue sets off for a vowel. */
export function vowel(pen: Pen, letter: Vowel | null, at: number, { reach = 1, slow = 1 }: Manner = {}): void {
  pen.move(at, 'reach', reach);
  pen.move(at, 'vowel', rowOf(letter), 0.075 * (0.6 + 0.4 * slow));
}
