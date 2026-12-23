/**
 * Which note comes next. Whatever is counted with the ears (units poured, goods scanned, coins) climbs in the scale of
 * the song that is playing, so that a full basket is a small melody and never fights with the radio.
 */
import { pick, type Rng } from '../shared/rng';

/** One entry of a song's chord track fits as it is. Pitch classes: 0 is C, 11 is B. */
export interface Harmony {
  root: number;
  /** The chord: notes to rest on. */
  tones: readonly number[];
  /** Notes to pass through. */
  scale: readonly number[];
}

/** While no music plays: the key of the title song. */
export const HOME: Harmony = { root: 5, tones: [5, 9, 0], scale: [5, 7, 9, 0, 2] };

/** Lowest and highest note, as MIDI numbers: 69 is A at 440 Hz. */
export type Range = readonly [number, number];

export const toHz = (note: number) => 440 * 2 ** ((note - 69) / 12);
export const toNote = (hz: number) => 69 + 12 * Math.log2(hz / 440);

/** Seconds of silence after which a new melody begins. */
const BREATH = 3;
/** The largest leap, in semitones, except when a line starts again from below. */
const LEAP = 7;
/**
 * How a melody walks: mostly up, now and then one back, or it would be a scale and not a tune. Every second note rests
 * on the chord.
 */
const WALKS = ['uuuduuud', 'uuduuuud', 'uuuuduud'] as const;

const notesOf = (classes: readonly number[], [from, to]: Range): number[] =>
  Array.from({ length: Math.floor(to) - Math.ceil(from) + 1 }, (_, i) => Math.ceil(from) + i).filter((note) => classes.includes(((note % 12) + 12) % 12));

const nearest = (notes: readonly number[], to: number) => notes.reduce((best, note) => (Math.abs(note - to) < Math.abs(best - to) ? note : best), notes[0] ?? to);

export interface Melody {
  /** `now` in seconds. `last`: it ends here, so it rests on the chord, and the next note begins a new one. */
  next(harmony: Harmony, range: Range, now: number, last?: boolean): number;
}

export function createMelody(rng: Rng): Melody {
  let walk: string = WALKS[0];
  let [note, step, before] = [0, 0, -Infinity];
  let isOver = false;

  return {
    next(harmony, range, now, last = false) {
      const chord = notesOf(harmony.tones, range);
      const scale = notesOf([...harmony.scale, ...harmony.tones], range);
      if (chord.length === 0) return Math.round((range[0] + range[1]) / 2);
      const isNew = isOver || now - before > BREATH || now < before;
      before = now;
      isOver = last;
      if (isNew) {
        walk = pick(rng, WALKS);
        step = 0;
        note = chord[0] as number;
        return note;
      }
      step += 1;
      const rests = last || step % 2 === 0;
      const notes = rests ? chord : scale;
      const above = notes.find((next) => next > note && next - note <= LEAP);
      const below = notes.findLast((next) => next < note && note - next <= LEAP);
      const goesUp = last || walk[step % walk.length] === 'u';
      const next = goesUp ? above : (below ?? above);
      // At the top it takes a breath and starts again, about an octave lower.
      note = next ?? nearest(chord.filter((low) => low < note), note - 12);
      return note;
    },
  };
}

/** Notes for so many quick ticks in a row whose number is known: up through the scale, with the last one on the chord. */
export function run(harmony: Harmony, range: Range, count: number): number[] {
  const scale = notesOf([...harmony.scale, ...harmony.tones], range);
  const end = scale.findLastIndex((note) => harmony.tones.includes(note % 12));
  if (end < 0) return Array.from({ length: count }, () => Math.round((range[0] + range[1]) / 2));
  // From the end backwards: down to the lowest note, and up and down again if there are more ticks than notes.
  const way = Math.max(1, end);
  const place = (back: number) => {
    const at = back % (2 * way);
    return at <= way ? end - at : end - (2 * way - at);
  };
  return Array.from({ length: count }, (_, i) => scale[place(count - 1 - i)] as number);
}

/**
 * Notes for a few things of different size, such as coins: `place` 0 has the lowest of `count` notes that fit the song.
 * Two of them never share one, or the ear could not tell them apart.
 */
export function rank(harmony: Harmony, range: Range, place: number, count: number): number {
  const notes = notesOf([...harmony.scale, ...harmony.tones], range);
  const at = Math.round((place * (notes.length - 1)) / Math.max(1, count - 1));
  return notes[Math.max(0, Math.min(notes.length - 1, at))] ?? Math.round((range[0] + range[1]) / 2);
}

/** The note of the chord that is nearest, if it is near: a bell is not a flute. Otherwise the note itself. */
export function snap({ tones, scale }: Harmony, note: number, reach = 2): number {
  const near = (classes: readonly number[]) => nearest(notesOf(classes, [note - reach, note + reach]), note);
  return tones.length > 0 ? near([...tones, ...scale]) : note;
}
