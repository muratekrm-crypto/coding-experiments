/**
 * Can you tell twenty people apart with your eyes shut?
 *
 *   node tools/audio/crowd.ts        measures them all and prints how far each is from each
 *
 * Everybody says the same three lines. What is heard is measured, not read from their numbers, and
 * divided by the smallest difference people notice, so that 1 is "just about" and distances add up
 * like the sides of a triangle.
 */
import { loudness } from './analyse.ts';
import { voiceNumbers } from './speech.ts';
import { Mouth } from '../../src/audio/dsp/mouth.ts';
import type { Score } from '../../src/audio/dsp/mouth-score.ts';
import { mumble } from '../../src/audio/dsp/mumble.ts';
import type { Beat, Mood } from '../../src/audio/dsp/mumble.ts';
import type { Mimic } from '../../src/audio/dsp/mouth-noises.ts';
import { voices } from '../../src/content/voices.ts';

export const RATE = 48000;
const LINES = ["The brakes are fine, the boss says they're fine.", 'I need you to be quiet. Now find out why.', 'My cousin says it is always the gearbox.'];

export function sound(who: Mimic, score: Score, seconds = score.seconds + 0.1): Float32Array {
  const mouth = new Mouth(RATE);
  mouth.set({ ...who, score });
  const out = new Float32Array(Math.ceil((seconds * RATE) / 128) * 128);
  for (let i = 0; i < out.length; i += 128) mouth.render([out.subarray(i, i + 128)], 128);
  return out;
}

/** Syllables a second between pauses. */
export function pace(lines: readonly (readonly Beat[])[]): number {
  let seconds = 0;
  for (const beats of lines) {
    beats.forEach((beat, i) => {
      const next = beats[i + 1];
      seconds += next && next.at - beat.at < 0.35 ? next.at - beat.at : beat.seconds + 0.06;
    });
  }
  return lines.flat().length / seconds;
}

export interface Heard {
  /** Hertz, semitones, syllables a second, decibels. */
  pitch: number;
  range: number;
  pace: number;
  harmony: number;
  tilt: number;
  /** Centimetres. */
  size: number;
  nasal: number;
  lufs: number;
}

export function hear(who: Mimic, mood: Mood = 'neutral'): Heard {
  const said = LINES.map((line, i) => mumble(line, who, i + 1, { mood, habit: 'none' }));
  const parts = said.map(({ score }) => sound(who, score));
  const x = new Float32Array(parts.reduce((n, part) => n + part.length, 0));
  parts.reduce((at, part) => (x.set(part, at), at + part.length), 0);
  const { pitch, range, harmony, tilt } = voiceNumbers(x, RATE);
  return { pitch, range, harmony, tilt, pace: pace(said.map(({ beats }) => beats)), size: who.size, nasal: who.nasal, lufs: loudness([x], RATE) };
}

const ratio = (a: number, b: number): number => Math.abs(Math.log2(a / b)) * 12;

/**
 * In just noticeable differences. For running speech, not for tones: pitch about two semitones and
 * throat length about one and a half (Gaudrain and Başkent, Ear and Hearing 39, 2018), tempo 5 %
 * (Quené, Journal of Phonetics 35, 2007). Harmony, tilt, range and nose have no agreed figure for
 * whole sentences; 3 dB, 3 dB, 2 semitones and a third are careful guesses.
 */
export function apart(a: Heard, b: Heard): number {
  return Math.hypot(
    ratio(a.pitch, b.pitch) / 1.9, ratio(a.size, b.size) / 1.6, Math.log(a.pace / b.pace) / 0.05,
    (a.harmony - b.harmony) / 3, (a.tilt - b.tilt) / 3, (a.range - b.range) / 2, (a.nasal - b.nasal) / 0.33,
  );
}

if (import.meta.main) {
  const heard = Object.entries(voices).map(([id, who]) => ({ id, ...hear(who) }));
  for (const { id, ...v } of heard) console.log(id.padEnd(8), Object.entries(v).map(([key, value]) => `${key} ${value.toFixed(1).padStart(6)}`).join('  '));
  console.log(`\n         ${heard.map(({ id }) => id.slice(0, 4).padStart(5)).join('')}`);
  heard.forEach((a, i) => console.log(a.id.padEnd(9) + heard.slice(0, i).map((b) => apart(a, b).toFixed(1).padStart(5)).join('')));
  const pairs = heard.flatMap((a, i) => heard.slice(0, i).map((b) => ({ pair: `${a.id} ${b.id}`, by: apart(a, b) }))).sort((a, b) => a.by - b.by);
  console.log(`\nclosest: ${pairs.slice(0, 6).map(({ pair, by }) => `${pair} ${by.toFixed(1)}`).join(', ')}`);
}
