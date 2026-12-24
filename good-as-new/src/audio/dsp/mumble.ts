/**
 * From a line of text to the movements of a mouth: made-up words, their tune, breath, mood and the
 * habits of whoever speaks. The same line of the same person in the same mood is always the same.
 */
import { Rand, clamp } from './core.ts';
import { melody, onScale } from './mumble-melody.ts';
import type { Note, Tune } from './mumble-melody.ts';
import { mumbled, seedOf } from './mumble-words.ts';
import type { Phrase, Word } from './mumble-words.ts';
import type { Throat } from './mouth.ts';
import { habit } from './mouth-habits.ts';
import type { HabitId } from './mouth-habits.ts';
import { Pen } from './mouth-score.ts';
import type { Score } from './mouth-score.ts';
import { consonant, vowel } from './mouth-sounds.ts';
import type { Vowel } from './mouth-shapes.ts';

/** A throat, and what its owner does with it. */
export interface Speaker extends Throat {
  /** Syllables per second against most people's: 0.7 dawdles, 1.3 rattles. */
  speed: number;
  /** How far the voice goes up and down, in semitones. */
  range: number;
  /** How far the mouth opens for it: 0.6 hardly, 1.2 for the last row. */
  reach: number;
  /** How sharp the consonants are, 0.4 to 1.2. */
  crisp: number;
  /** Crackle at the end of a sentence, 0 to 1. */
  creak: number;
  tune: Tune;
  /** How often they look for a word, 0 to 1. */
  halts: number;
  /** The noise they make when they aren't saying anything. */
  habit: HabitId;
  /** Sounds they are fond of. */
  likes?: string;
  /** Somebody who gets by on this many words. */
  few?: number;
  /** How often the voice jumps, 0 to 1: at twenty, or when it is on its way out. */
  cracks?: number;
  seed: number;
}

export type Mood = 'neutral' | 'warm' | 'annoyed' | 'worried' | 'sly' | 'embarrassed' | 'shouting' | 'whispering' | 'laughing' | 'sighing';

interface Air {
  /** Semitones, and shares of what the person usually does. */
  pitch: number;
  range: number;
  slow: number;
  loud: number;
  reach: number;
  crisp: number;
  /** Added to the throat's own. */
  press: number;
  breath: number;
  rough: number;
  creak: number;
  /** Corners of the mouth. */
  smile: number;
  /** Stretches the word that matters. */
  lean: number;
  halts: number;
  /** Trembles on long notes, 0 to 1. */
  shaky: number;
}

const EVEN: Air = { pitch: 0, range: 1, slow: 1, loud: 1, reach: 1, crisp: 1, press: 0, breath: 0, rough: 0, creak: 1, smile: 0, lean: 1, halts: 0, shaky: 0 };

export const MOODS: Readonly<Record<Mood, Air>> = {
  neutral: EVEN,
  warm: { ...EVEN, pitch: -0.6, range: 1.1, slow: 1.07, loud: 0.9, press: -0.2, breath: 0.1, smile: 0.4, creak: 0.7 },
  // It isn't loudness that makes a complaint, it is the one vowel that won't end.
  annoyed: { ...EVEN, pitch: 1.2, range: 1.15, slow: 1.03, loud: 1.25, crisp: 1.15, press: 0.45, rough: 0.12, lean: 2.2, creak: 0.5 },
  worried: { ...EVEN, pitch: 2.2, range: 0.9, slow: 0.98, loud: 0.85, breath: 0.16, halts: 0.35, shaky: 0.5, creak: 0.3, press: 0.1 },
  sly: { ...EVEN, pitch: -1.6, range: 1.3, slow: 1.22, loud: 0.72, breath: 0.2, smile: 0.7, lean: 1.5, press: -0.15, creak: 1.2 },
  embarrassed: { ...EVEN, pitch: 0.8, range: 0.55, slow: 1.02, loud: 0.55, reach: 0.72, crisp: 0.75, breath: 0.18, halts: 0.5, creak: 1.3, press: -0.1 },
  shouting: { ...EVEN, pitch: 7, range: 1.05, slow: 1.4, loud: 2.1, reach: 1.25, crisp: 1.2, press: 0.4, lean: 1.35, creak: 0 },
  whispering: { ...EVEN, range: 0.8, slow: 1.12, loud: 1.9, reach: 1.05, crisp: 1.15, creak: 0 },
  laughing: { ...EVEN, pitch: 3, range: 1.35, slow: 1.05, loud: 1.1, breath: 0.14, smile: 0.9, press: 0.1, creak: 0 },
  sighing: { ...EVEN, pitch: -1.5, range: 0.6, slow: 1.3, loud: 0.7, reach: 0.85, crisp: 0.8, breath: 0.24, press: -0.3, creak: 1.2 },
};

/** A syllable as somebody sees it who watches the mouth and moves the hands. */
export interface Beat {
  /** Seconds. */
  at: number;
  seconds: number;
  stress: number;
  vowel: Vowel;
  /** Which word of the mumble, counted from 0. */
  word: number;
}

export interface Mumble {
  score: Score;
  beats: Beat[];
  phrases: Phrase[];
}

/** Seconds of a vowel nobody pays attention to. */
const VOWEL = 0.064;
/** Seconds between phrases. */
const PAUSE: Readonly<Record<Phrase['ending'], number>> = { falls: 0.4, 'goes on': 0.17, asks: 0.46, which: 0.46, calls: 0.42, trails: 0.55 };

export interface Told {
  mood?: Mood;
  /** Lets their habit slip in before or after. Left out, it does now and then. */
  habit?: 'before' | 'after' | 'none';
  /** How hard they push, 1 as usual. It is louder, tighter and higher, as speaking up is. */
  effort?: number;
}

export function mumble(line: string, who: Speaker, id: number, { mood = 'neutral', habit: when, effort = 1 }: Told = {}): Mumble {
  const own = MOODS[mood];
  const air = effort === 1 ? own : { ...own, loud: own.loud * effort, pitch: own.pitch + 2.5 * (effort - 1), reach: own.reach * effort ** 0.2, creak: own.creak / effort };
  const pen = new Pen();
  const rand = new Rand(seedOf(line, who.seed));
  for (let i = 0; i < 4; i++) rand.white();
  const phrases = mumbled(line, who);
  const teller = new Teller(pen, who, air, mood, rand);
  const slips = when ?? (rand.unit() < 0.22 ? 'before' : rand.unit() < 0.16 ? 'after' : 'none');
  pen.time = 0.05;
  if (mood === 'sighing') pen.time = habit(pen, 'sigh', pen.time, who) + 0.12;
  else if (mood === 'laughing') pen.time = habit(pen, 'chuckle', pen.time, who) + 0.1;
  else if (slips === 'before') pen.time = habit(pen, who.habit, pen.time, who) + 0.14;
  phrases.forEach((phrase, i) => teller.phrase(phrase, i === phrases.length - 1));
  if (slips === 'after') pen.time = habit(pen, who.habit, pen.time + 0.12, who);
  if (mood === 'laughing') pen.time = habit(pen, 'chuckle', pen.time + 0.05, who);
  return { score: pen.score(id, pen.time + 0.15), beats: teller.beats, phrases };
}

class Teller {
  readonly beats: Beat[] = [];
  readonly #pen: Pen;
  readonly #who: Speaker;
  readonly #air: Air;
  readonly #mood: Mood;
  readonly #rand: Rand;
  #word = 0;

  constructor(pen: Pen, who: Speaker, air: Air, mood: Mood, rand: Rand) {
    this.#pen = pen;
    this.#who = who;
    this.#air = air;
    this.#mood = mood;
    this.#rand = rand;
  }

  phrase(phrase: Phrase, last: boolean): void {
    const pen = this.#pen;
    const who = this.#who;
    const air = this.#air;
    const rand = this.#rand;
    const slow = air.slow / who.speed;
    const whisper = this.#mood === 'whispering';
    const calls = phrase.ending === 'calls' || this.#mood === 'shouting';
    const notes = melody(phrase, who.tune, air.lean, rand);
    const range = who.range * air.range * (phrase.ending === 'calls' ? 1.3 : 1);
    const loud = air.loud * (phrase.ending === 'calls' ? 1.2 : 1);
    const lift = air.pitch + (phrase.ending === 'calls' ? 1.5 : 0);
    let t = pen.time;

    pen.moves(t - 0.02, {
      voice: whisper ? 0 : 1, apart: whisper ? 0.42 : 0.28 * air.breath, rough: air.rough, creak: 0, round: -0.8 * air.smile, pitch: lift, lips: 3, gain: 1,
      // A hard start, as before every Turkish word that begins with a vowel.
      press: air.press + 0.35,
    }, 0.03);
    pen.move(t + 0.06, 'press', air.press - 0.6 * air.breath);
    if (rand.unit() < who.halts * 0.5 + air.halts * 0.6) t = this.#hesitate(t, slow, lift);

    phrase.words.forEach((word, w) => {
      const shout = word.weight === 'shout' ? 1.45 : 1;
      t = this.#say(word, notes[w]!, t, { slow: slow * (word.weight === 'plain' ? 1 : 1.12), range, lift: lift + (shout > 1 ? 3 : 0), loud: loud * shout, whisper, last: w === phrase.words.length - 1, phrase });
      this.#word++;
    });

    // The last air goes out by itself.
    const falls = phrase.ending === 'falls' || phrase.ending === 'trails';
    if (falls && !whisper && !calls) {
      const tired = clamp(who.creak * air.creak, 0, 1);
      pen.move(t - 0.13 * slow, 'creak', tired, 0.08);
      pen.move(t - 0.1 * slow, 'pitch', lift - 0.55 * range - 4 * tired, 0.12);
    }
    pen.move(t - 0.05, 'air', 0.25 * loud, 0.09);
    pen.move(t - 0.02, 'apart', 0.4, 0.12);
    pen.move(t + 0.05, 'air', 0, 0.07);
    pen.move(t + 0.05, 'voice', 0, 0.05);
    pen.move(t + 0.1, 'vowel', 8, 0.15);
    const pause = PAUSE[phrase.ending] * (0.6 + 0.4 * slow) * (0.85 + 0.3 * rand.unit());
    if (pause > 0.3 && !last) {
      // In through the mouth, quickly. Nobody notices it, but everybody would miss it.
      pen.moves(t + 0.13, { apart: 0.9, air: -0.3 - 0.12 * air.loud, lips: 3, creak: 0 }, 0.09);
      pen.move(t + pause - 0.07, 'air', 0, 0.05);
      pen.move(t + pause - 0.05, 'apart', 0.1, 0.05);
    }
    pen.time = t + (last ? 0.12 : pause);
  }

  /** "Iıı", while the next word is looked for. */
  #hesitate(at: number, slow: number, lift: number): number {
    const pen = this.#pen;
    const seconds = (0.2 + 0.22 * this.#rand.unit()) * slow;
    vowel(pen, 'ı', at, { reach: 0.8 });
    pen.move(at, 'air', 0.7);
    pen.move(at, 'pitch', lift + 0.5, 0.05);
    pen.move(at + 0.1, 'pitch', lift - 0.8, seconds);
    pen.move(at + seconds, 'air', 0.12, 0.05);
    pen.move(at + seconds, 'nose', 0.6);
    pen.move(at + seconds + 0.08, 'nose', 0);
    return at + seconds + 0.09;
  }

  #say(word: Word, notes: readonly Note[], from: number, how: { slow: number; range: number; lift: number; loud: number; whisper: boolean; last: boolean; phrase: Phrase }): number {
    const pen = this.#pen;
    const who = this.#who;
    const air = this.#air;
    const rand = this.#rand;
    const { slow, range, lift, loud, whisper, last } = how;
    const manner = { slow, reach: who.reach * air.reach * (loud > 1.6 ? 1.1 : 1), crisp: who.crisp * air.crisp };
    const settle = whisper ? 0.42 : 0.28 * air.breath;
    let t = from;
    word.syllables.forEach(({ onset, vowel: letter, coda }, i) => {
      const note = notes[i]!;
      const begin = t;
      if (onset !== null) {
        t = consonant(pen, onset, t, letter, manner);
        if (settle > 0) pen.move(t + 0.02, 'apart', settle, 0.05);
      }
      // The tongue is on its way before the consonant is over.
      vowel(pen, letter, begin + (onset === null ? -0.02 : 0.3 * (t - begin)), { ...manner, slow: 0.5 + 0.5 * slow });
      const high = 'ıiuü'.includes(letter);
      const own = VOWEL * slow * note.long * (high ? 0.84 : 1.06) * (coda === null ? 1 : 0.9) * (1 + 0.1 * rand.bell() * (who.tune === 'reads' ? 0.3 : 1));
      const length = Math.max(0.03, own);
      for (const [share, height] of note.heights) {
        let semitones = height * range;
        if (who.tune === 'sings') semitones = onScale(semitones + 2) - 2;
        pen.move(t + share * length - 0.045, 'pitch', lift + semitones, who.tune === 'sings' ? 0.04 : clamp(0.55 * length + 0.03, 0.06, 0.16));
      }
      if (rand.unit() < 0.3 * (who.cracks ?? 0) * (0.4 + note.stress)) {
        // Over the edge into the other register and back, embarrassingly.
        pen.move(t + 0.25 * length, 'pitch', lift + note.heights[0]![1] * range + 8, 0.008);
        pen.move(t + 0.25 * length + 0.055, 'pitch', lift + note.heights.at(-1)![1] * range, 0.012);
      }
      if (who.tune === 'curls' && length > 0.1) this.#curl(t, length, lift + note.heights.at(-1)![1] * range);
      if (air.shaky > 0 && length > 0.09) for (let k = 0.05; k < length; k += 0.09) pen.move(t + k, 'air', loud * note.loud * (1 - 0.3 * air.shaky * rand.unit()), 0.04);
      else pen.move(begin, 'air', loud * note.loud * (1 + 0.05 * rand.white()), 0.07);
      if (this.#mood === 'laughing') {
        // Laughter shakes the ribs five or six times a second, whatever the words are doing.
        for (let k = 0.04; k < length; k += 0.17) pen.moves(t + k, { apart: 0.42 }, 0.03), pen.moves(t + k + 0.045, { apart: 0.03 }, 0.035);
      }
      this.beats.push({ at: t, seconds: length, stress: note.stress, vowel: letter, word: this.#word });
      t += length;
      if (coda !== null) {
        const next = word.syllables[i + 1]?.onset ?? null;
        const pause = last && i === word.syllables.length - 1;
        const done = consonant(pen, coda, t, letter, manner, pause ? 'pause' : 'open');
        // Before another consonant the closure runs into the next one instead of bursting.
        t = next !== null && 'ptkbdgmn'.includes(coda) ? t + 0.6 * (done - t) : done;
      }
    });
    return t;
  }

  /** An ornament: up, down, back, as arabesk singers can't help doing. */
  #curl(at: number, length: number, goal: number): void {
    const turns = Math.min(4, Math.floor(length / 0.075));
    for (let k = 0; k < turns; k++) this.#pen.move(at + 0.03 + k * 0.07, 'pitch', goal + (k % 2 === 0 ? 2 : -1.4), 0.045);
    this.#pen.move(at + 0.03 + turns * 0.07, 'pitch', goal, 0.05);
  }
}
