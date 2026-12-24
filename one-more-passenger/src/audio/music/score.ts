import type { Tuning } from '../sfx/timing.ts';

/**
 * How the band's music is written down.
 *
 * A bar is nine slots, one for each eighth, counted 2 + 2 + 2 + 3. Blanks do nothing, `|` ends a bar:
 *
 *     1. (12)3 4. 5__ | 5(45) (6b5)4 3(45) 4__
 *
 *     1 … 7      a note of the mode; 1 is the tonic
 *     1' 5,      an octave up, an octave down
 *     6b 7#      flat, sharp
 *     _  .       hold on, rest
 *     (45)       a slot shared evenly by what is inside
 *     x X        lute only: a strum across the strings on the harmony of the moment, soft or strong
 *
 * Before a note:   ~ slides into it from below
 * After a note:    > lets it fall   % trill   m quick upper neighbour   ^ accent   * short
 *
 * Drums: D dum, T tek, K ka, P slap; J tap and S shiver of the tambourine, Z a shake, I finger cymbals; C hands. Small letters are soft.
 * On the tuba, > is a belch. The mandolin trembles by itself on whatever is longer than an eighth, unless it is short.
 * Harmony: `iv>I` is iv while they breathe in, I while they breathe out.
 */

export const EIGHTHS = 9;
/** The long beat, where everybody breathes out. */
export const LONG = 6;

export interface Mode {
  /** Semitones above the tonic, as really played: the quarter tones are here. */
  steps: readonly number[];
  /** Where a flattened degree lies if that is not just a semitone lower. */
  flat?: Readonly<Record<number, number>>;
}

export interface Note {
  /** In eighths from the start of the bar, and how long. */
  at: number;
  len: number;
  /** Steps of the mode above the tonic; negative below. Ignored for strums. */
  step: number;
  acc: -1 | 0 | 1;
  /** Instead of `step`, for notes that are taken from a chord. */
  cents?: number;
  strum: 0 | 1 | 2;
  slide: boolean;
  fall: boolean;
  trill: boolean;
  mordent: boolean;
  accent: boolean;
  short: boolean;
}
export type Line = readonly (readonly Note[])[];

export interface Hit {
  at: number;
  what: string;
  soft: boolean;
}

export class ScoreError extends Error {}

/** Cuts a bar into its nine slots; each is a list of tokens that share it. */
function slots(bar: string, token: RegExp): string[][] {
  const out: string[][] = [];
  let rest = bar.replace(/\s+/g, '');
  const take = (s: string): string => {
    const m = token.exec(s);
    if (!m || m.index !== 0 || m[0] === '') throw new ScoreError(`Cannot read "${s}" in bar "${bar.trim()}"`);
    return m[0];
  };
  while (rest !== '') {
    if (rest[0] === '(') {
      const end = rest.indexOf(')');
      if (end < 0) throw new ScoreError(`No ")" in bar "${bar.trim()}"`);
      const group: string[] = [];
      for (let inner = rest.slice(1, end); inner !== ''; inner = inner.slice(group[group.length - 1]!.length)) group.push(take(inner));
      if (!group.length) throw new ScoreError(`Empty () in bar "${bar.trim()}"`);
      out.push(group);
      rest = rest.slice(end + 1);
    } else {
      const t = take(rest);
      out.push([t]);
      rest = rest.slice(t.length);
    }
  }
  if (out.length !== EIGHTHS) throw new ScoreError(`${out.length} eighths instead of ${EIGHTHS} in bar "${bar.trim()}"`);
  return out;
}

const NOTE = /[_.]|[xX]|~?[1-7][b#]?[',]*[>%m^*]*/;

/** Reads a melody or a bass line. */
export function line(text: string): Line {
  let held: Note | null = null;
  return text.split('|').map((bar, n) => {
    const notes: Note[] = [];
    slots(bar, NOTE).forEach((group, slot) => {
      const len = 1 / group.length;
      group.forEach((t, k) => {
        const at = slot + k * len;
        if (t === '.') return void (held = null);
        if (t === '_') {
          if (!held) {
            if (n === 0 && notes.length === 0) throw new ScoreError(`Nothing to hold in bar "${bar.trim()}"`);
            return;
          }
          held.len += len;
          return;
        }
        const strum = t === 'x' ? 1 : t === 'X' ? 2 : 0, digit = /[1-7]/.exec(t);
        const up = (t.match(/'/g) ?? []).length - (t.match(/,/g) ?? []).length;
        held = {
          at, len, strum, step: digit ? Number(digit[0]) - 1 + 7 * up : 0, acc: t.includes('b') ? -1 : t.includes('#') ? 1 : 0,
          slide: t[0] === '~', fall: t.includes('>'), trill: t.includes('%'), mordent: t.includes('m'), accent: t.includes('^'), short: t.includes('*'),
        };
        notes.push(held);
      });
    });
    // Notes do not reach over the bar line: the next bar may belong to another player by then.
    held = null;
    return notes;
  });
}

const HITS = /[_.]|[DTKPJSZIC]/i;

/** Reads one bar of drums. */
export function beat(text: string): readonly Hit[] {
  const out: Hit[] = [];
  slots(text, HITS).forEach((group, slot) => group.forEach((t, k) => {
    if (t !== '.' && t !== '_') out.push({ at: slot + k / group.length, what: t.toUpperCase(), soft: t !== t.toUpperCase() });
  }));
  return out;
}

export interface Harmony {
  /** Names of chords: while they breathe in, and out. */
  in: string;
  out: string;
}

export function harmony(text: string): readonly Harmony[] {
  return text.split(/[\s|]+/).filter((x) => x !== '').map((x) => {
    const [a, b, ...more] = x.split('>');
    if (!a || !b || more.length) throw new ScoreError(`Cannot read harmony "${x}"`);
    return { in: a, out: b };
  });
}

/** Cents above the tonic. */
export function cents(mode: Mode, step: number, acc = 0): number {
  const n = mode.steps.length, oct = Math.floor(step / n), deg = step - oct * n;
  const s = acc < 0 ? (mode.flat?.[deg + 1] ?? mode.steps[deg]! - 1) : mode.steps[deg]! + acc;
  return 1200 * oct + 100 * s;
}

export const tuningOf = (tonic: number, mode: Mode): Tuning => ({ tonic, steps: mode.steps });

/** A chord is written as the notes it is made of, such as "1 3 5" or "4 6b 1'". */
export function chord(text: string): readonly { step: number; acc: number }[] {
  return text.trim().split(/\s+/).map((t) => {
    if (!/^[1-7][b#]?[',]*$/.test(t)) throw new ScoreError(`Cannot read "${t}" in chord "${text}"`);
    const up = (t.match(/'/g) ?? []).length - (t.match(/,/g) ?? []).length;
    return { step: Number(t[0]) - 1 + 7 * up, acc: t.includes('b') ? -1 : t.includes('#') ? 1 : 0 };
  });
}
