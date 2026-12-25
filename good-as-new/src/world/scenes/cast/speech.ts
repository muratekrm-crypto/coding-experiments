/**
 * What somebody says: one bubble after the other, out of their own mouth, for as long as it takes, with
 * the words underneath. A noise in the middle of a sentence is done and not read out.
 */
import type { Impression } from '../../../sim/people/lines.ts';
import type { NoiseKind } from '../../../sim/car/signals.ts';
import type { Speech } from '../../../story/index.ts';
import type { Mood } from '../../../content/words/index.ts';
import type { Voice } from '../../people/clips/actor.ts';

/** A mouth. `Speaker` (`audio/voice.ts`) is one. */
export interface Mouth extends Voice {
  say(line: string, how: { mood?: Mood; din?: number }): { readonly seconds: number };
  noise(impression: Impression): { readonly seconds: number };
  hush(): void;
  move(at: readonly [number, number, number]): void;
  update(dt: number): unknown;
}

/** One strip of paper with a sentence on it. */
export interface Caption {
  readonly who: string;
  readonly text: string;
  readonly seconds: number;
}

/** Seconds a strip is there before one has begun to read it, and letters one reads in a second. */
const BUBBLE = 0.9;
const READS = 17;
/** Between two bubbles of the same person, and from the body to the voice when a noise is done. */
const BREATH = 0.35;
const WINDS_UP = 0.42;
const SILENT = 0.5;
/** What a noise in letters is: the first of these that is in the word. */
const NOISES: readonly (readonly [RegExp, NoiseKind])[] = [
  [/^c[ıi]+y?k/i, 'squeal'], [/^t[ıi]k/i, 'tick'], [/^t[ou]k/i, 'knock'], [/^h[ıo]+r+/i, 'growl'], [/^[tf][ıi]+s/i, 'hiss'], [/^v[uo]{2,}/i, 'hum'], [/^v[ıi]+n+/i, 'whine'],
  [/^tak/i, 'clunk'], [/^z[au]ng[ıu]r/i, 'rattle'], [/^g[ıi]+r[çc]/i, 'scrape'], [/^p[ıau]t/i, 'miss'],
];
const WORD = /[\p{L}-]+/gu;

interface Piece {
  /** Words, or a noise in letters. */
  readonly text: string;
  readonly noise: NoiseKind | null;
}

const kindOf = (word: string): NoiseKind | null => NOISES.find(([is]) => is.test(word))?.[1] ?? null;

/** A sentence, taken apart where somebody does a noise. */
export function pieces(text: string): Piece[] {
  const found: Piece[] = [];
  let from = 0;
  for (const { 0: word, index } of text.matchAll(WORD)) {
    const noise = kindOf(word);
    if (noise === null) continue;
    const before = text.slice(from, index).replace(/^[^\p{L}]+/u, '').trim();
    const last = found.at(-1);
    if (before !== '') found.push({ text: before, noise: null });
    if (before === '' && last !== undefined && last.noise === noise) found[found.length - 1] = { text: `${last.text} ${word}`, noise };
    else found.push({ text: word, noise });
    from = index + word.length;
  }
  const rest = text.slice(from).trim();
  if (/\p{L}/u.test(rest) || found.length === 0) found.push({ text: rest, noise: null });
  return found;
}

/** What is to be done for these letters: as many beats as there are, and as loud as they are large. */
function impressionOf({ text, noise }: Piece): Impression {
  const beats = text.split(/[\s-]+/).length;
  return { kind: noise!, rhythm: 'steady', rate: beats > 3 ? 3.2 : 2.1, loud: text === text.toUpperCase() ? 0.9 : 0.5, sure: 1 };
}

/** Where somebody is in what they have to say. Plain JSON. */
export interface SaysNow {
  /** Which speech of the director's this is. */
  readonly since: number;
  readonly who: string;
  bubble: number;
  piece: number;
  /** Seconds until the next piece, and until this strip has been read. */
  left: number;
  reads: number;
  /** Noises: the body has begun and the voice not yet. */
  winds: boolean;
  done: boolean;
}

export const begins = ({ since, who }: Speech): SaysNow => ({ since, who, bubble: -1, piece: 0, left: 0, reads: 0, winds: false, done: false });

export interface Says {
  readonly mouth: Mouth | null;
  /** 0 a quiet shop, 1 beside a compressor. */
  readonly din: number;
  shows(caption: Caption): void;
  /** The body has to know that a noise is coming. */
  noise(kind: NoiseKind): void;
}

export const readingTime = (text: string): number => BUBBLE + text.length / READS;

/** Goes on with it. True as long as there is something left. */
export function goesOn(now: SaysNow, { bubbles, mood, how }: Speech, { mouth, din, shows, noise }: Says, dt: number): boolean {
  if (now.done) return false;
  now.left -= dt;
  now.reads -= dt;
  if (now.left > 0) return true;
  const parts = now.bubble < 0 ? [] : pieces(bubbles[now.bubble]!);
  if (now.piece >= parts.length) {
    // Whoever reads slowly isn't hurried by whoever talks fast.
    if (now.reads > 0) {
      now.left = now.reads;
      return true;
    }
    now.bubble++;
    now.piece = 0;
    if (now.bubble >= bubbles.length) {
      now.done = true;
      return false;
    }
    now.left = now.bubble > 0 ? BREATH : 0;
    if (now.left > 0) return true;
  }
  const text = bubbles[now.bubble]!;
  const all = pieces(text);
  const piece = all[now.piece]!;
  if (now.piece === 0 && !now.winds) {
    now.reads = readingTime(text);
    if (how === 'chalk') {
      shows({ who: now.who, text, seconds: now.reads });
      [now.piece, now.left] = [all.length, now.reads];
      return true;
    }
  }
  const first = now.piece === 0;
  if (piece.noise !== null && !now.winds) {
    noise(piece.noise);
    [now.winds, now.left] = [true, WINDS_UP];
    // The strip is there when the noise is, and not before.
    now.reads += WINDS_UP;
    return true;
  }
  now.winds = false;
  // Without a voice everybody still takes the time for it.
  const { seconds } = mouth === null ? { seconds: SILENT + piece.text.length / READS }
    : piece.noise !== null ? mouth.noise(impressionOf(piece)) : mouth.say(piece.text, { mood, din });
  now.left = seconds;
  now.piece++;
  if (first) shows({ who: now.who, text, seconds: Math.max(now.reads, seconds * (all.length > 1 ? all.length : 1)) });
  return true;
}
