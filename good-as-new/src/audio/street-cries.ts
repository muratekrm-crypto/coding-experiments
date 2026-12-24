/**
 * What the throats of the street do: sparrows, two dogs, a crow, people who call and whistle, and
 * from far away the call to prayer. Each call of these gives a new one, and none of them has words.
 */
import { clamp } from './dsp/core.ts';
import type { Rand } from './dsp/core.ts';
import { MOUTHS } from './dsp/air-throat.ts';
import type { Cry } from './dsp/air-throat.ts';

const between = (chance: Rand, low: number, high: number): number => low + (high - low) * chance.unit();
const pick = <T>(chance: Rand, list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(chance.unit() * list.length))]!;
const length = (cries: readonly Cry[]): number => cries.reduce((most, { at, line }) => Math.max(most, at + line.at(-1)![0]), 0);
/** A cry sheet and how many seconds it takes. */
export interface Voiced {
  cries: Cry[];
  seconds: number;
}
const voiced = (cries: Cry[]): Voiced => ({ cries, seconds: length(cries) });

/** `birds` sparrows quarrel, `keen` 0 to 1: how much there is to say this morning. */
export function sparrows(chance: Rand, birds: number, keen: number): Voiced {
  const cries: Cry[] = [];
  for (let b = 0; b < birds; b++) {
    // Each has its own pitch and its own two or three syllables.
    const home = between(chance, 3100, 4700);
    const syllable = pick(chance, [[1.28, 0.86], [0.82, 1.2, 0.9], [1.1, 1.32, 0.8], [1.4, 1.05]] as const);
    let at = between(chance, 0, 1.6);
    const chirps = Math.round(between(chance, 1.5, 3 + 5 * keen));
    const pace = between(chance, 0.2, 0.42);
    for (let k = 0; k < chirps; k++) {
      const long = between(chance, 0.045, 0.1);
      const hz = home * between(chance, 0.94, 1.07);
      cries.push({
        at, level: 0.16 * between(chance, 0.35, 1), attack: 0.006, release: 0.02, reed: 0.18, rough: 0.05,
        line: [[0, hz], ...syllable.map((s, i) => [(long * (i + 1)) / syllable.length, hz * s] as const)],
      });
      at += pace * between(chance, 0.65, 1.5) + (chance.unit() < 0.15 ? between(chance, 0.4, 1.1) : 0);
    }
  }
  return voiced(cries.slice(0, 40));
}

export type DogId = 'rot' | 'balans';

/** Rot is big and says it once or three times, Balans is small and can't stop. */
export function bark(chance: Rand, dog: DogId, times: number): Voiced {
  const big = dog === 'rot';
  const cries: Cry[] = [];
  let at = 0;
  for (let k = 0; k < times; k++) {
    const hz = (big ? 205 : 520) * between(chance, 0.9, 1.12);
    const long = (big ? 0.2 : 0.11) * between(chance, 0.85, 1.25);
    cries.push({
      at, level: (big ? 0.85 : 0.55) * between(chance, 0.6, 1), attack: 0.012, release: long * 0.55, rough: big ? 0.45 : 0.3,
      line: [[0, hz * 0.8], [long * 0.25, hz * 1.35], [long, hz * 0.62]], mouth: MOUTHS.a, close: big ? MOUTHS.hound : MOUTHS.terrier,
    });
    at += (big ? between(chance, 0.42, 0.95) : between(chance, 0.2, 0.42)) + (chance.unit() < 0.2 ? between(chance, 0.5, 1.4) : 0);
  }
  return voiced(cries);
}

export function crow(chance: Rand): Voiced {
  const cries: Cry[] = [];
  let at = 0;
  const hz = between(chance, 440, 560);
  for (let k = 0, n = pick(chance, [1, 2, 3, 3, 4]); k < n; k++) {
    const long = between(chance, 0.24, 0.42);
    cries.push({
      at, level: 0.5 * between(chance, 0.6, 1), attack: 0.03, release: 0.1, rough: 0.55, shiver: 0.09, shiverHz: 48,
      line: [[0, hz], [long * 0.3, hz * 1.12], [long, hz * 0.8]], mouth: MOUTHS.crow,
    });
    at += long + between(chance, 0.2, 0.5);
  }
  return voiced(cries);
}

export type CallId = 'hey' | 'tea' | 'long' | 'laugh';

/** Somebody has a voice and somebody else is far away. `hz` is where he speaks. No syllable means anything. */
export function call(chance: Rand, kind: CallId, hz: number): Voiced {
  const h = hz * between(chance, 0.94, 1.08);
  const cry = (at: number, line: Cry['line'], mouth: Cry['mouth'], close: Cry['close'], level = 0.7): Cry => ({
    at, line, mouth, close, level: level * between(chance, 0.75, 1), attack: 0.05, release: 0.14, rough: 0.12, shiver: 0.012, shiverHz: 5.4,
  });
  const long = between(chance, 0.8, 1.2);
  switch (kind) {
    case 'hey':
      return voiced([
        cry(0, [[0, h * 1.3], [0.12 * long, h * 1.55], [0.26 * long, h * 1.4]], MOUTHS.e, MOUTHS.a),
        cry(0.34 * long, [[0, h * 1.5], [0.2 * long, h * 1.75], [0.55 * long, h * 1.2]], pick(chance, [MOUTHS.a, MOUTHS.o, MOUTHS.e]), MOUTHS.u),
      ]);
    case 'tea':
      return voiced([cry(0, [[0, h * 1.35], [0.2 * long, h * 1.8], [0.8 * long, h * 1.78], [1.15 * long, h * 1.45]], MOUTHS.a, MOUTHS.i, 0.6)]);
    case 'long':
      return voiced([
        cry(0, [[0, h * 1.2], [0.16, h * 1.6], [0.5 * long, h * 1.65], [0.75 * long, h * 1.3]], pick(chance, [MOUTHS.a, MOUTHS.e, MOUTHS.o]), pick(chance, [MOUTHS.i, MOUTHS.a]), 0.8),
      ]);
    case 'laugh':
      return voiced(Array.from({ length: Math.round(between(chance, 3, 7)) }, (_, k) => ({
        at: k * 0.19 * long, level: 0.5 * 0.86 ** k, attack: 0.02, release: 0.07, rough: 0.4,
        line: [[0, h * 1.6 * 0.95 ** k], [0.11, h * 1.25 * 0.95 ** k]] as const, mouth: MOUTHS.a, close: MOUTHS.e,
      })));
  }
}

/** Steps of a tune one whistles while thinking of something else, in semitones. */
const TUNES = [[0, 2, 3, 5, 7, 8, 10, 12], [0, 1, 4, 5, 7, 8, 11, 12], [0, 2, 4, 5, 7, 9, 10, 12]] as const;

/** It is never the same tune, and it never gets to its end. */
export function whistle(chance: Rand): Voiced {
  const tune = pick(chance, TUNES);
  const home = between(chance, 880, 1180);
  const beat = between(chance, 0.2, 0.3);
  const cries: Cry[] = [];
  let at = 0;
  let where = Math.floor(between(chance, 2, 6));
  for (let k = 0, notes = Math.round(between(chance, 6, 17)); k < notes; k++) {
    const next = clamp(where + pick(chance, [-2, -1, -1, 1, 1, 0, 2]), 0, tune.length - 1);
    const hz = home * 2 ** (tune[next]! / 12);
    const long = beat * pick(chance, [1, 1, 2, 1, 3, 1.5]);
    cries.push({
      at, level: 0.04 * between(chance, 0.6, 1), attack: 0.03, release: 0.05, rough: 0.07, shiver: 0.008, shiverHz: 5,
      line: [[0, home * 2 ** (tune[where]! / 12)], [0.05, hz], [long * 0.92, hz * between(chance, 0.985, 1)]],
    });
    where = next;
    at += long + (chance.unit() < 0.14 ? 2 * beat : 0);
  }
  return voiced(cries);
}

/** A lorry in reverse, for so many seconds. */
export function beeper(chance: Rand, seconds: number): Voiced {
  const hz = between(chance, 1080, 1240);
  const every = between(chance, 0.92, 1.05);
  return voiced(Array.from({ length: Math.max(2, Math.round(seconds / every)) }, (_, k) => ({
    at: k * every, level: 0.12, attack: 0.008, release: 0.012, reed: 0.35, line: [[0, hz], [every * 0.5, hz]] as const,
  })));
}

/** Two horns a third apart, as cars have them. `times`: how often it is pressed, if that isn't up to them. */
export function horn(chance: Rand, polite: boolean, times?: number): Voiced {
  const hz = between(chance, 390, 450);
  const presses = times ?? (polite ? 1 + Math.round(chance.unit()) : 1);
  const cries: Cry[] = [];
  let at = 0;
  for (let k = 0; k < presses; k++) {
    const long = !polite ? between(chance, 0.4, 0.8) : times === undefined ? between(chance, 0.07, 0.14) : between(chance, 0.13, 0.17);
    for (const third of [1, 1.24]) {
      cries.push({ at, level: 0.5, attack: 0.012, release: 0.03, rough: 0.3, line: [[0, hz * third], [long, hz * third]], mouth: MOUTHS.crow });
    }
    at += long + 0.12;
  }
  return voiced(cries);
}

/**
 * One line of the call to prayer as it arrives from the other side of the town: the rise and fall
 * of a voice, and nothing that could be a word. `home` is the note it rests on, `line` counts from 0.
 * The steps between the notes are those of a scale with a wide and two narrow ones.
 */
export function farCall(chance: Rand, home: number, line: number): Voiced {
  const steps = [0, 1.4, 3, 5, 7, 8.2, 10, 12];
  // It begins low, climbs, stays up there for most of the way and comes home at the end.
  const peak = [2, 3, 4, 5, 6, 5, 4, 2][Math.min(7, line)]!;
  const turns = Math.round(between(chance, 2, 5));
  const points: [number, number][] = [[0, steps[Math.max(0, peak - 2)]!]];
  let at = 0;
  const go = (semitones: number, seconds: number): void => {
    at += seconds;
    points.push([at, semitones]);
  };
  go(steps[peak]!, between(chance, 0.35, 0.6));
  go(steps[peak]!, between(chance, 1.5, 3.2));
  for (let k = 0; k < turns; k++) {
    go(steps[clamp(peak + pick(chance, [1, -1]), 0, 7)]!, between(chance, 0.18, 0.4));
    go(steps[peak]!, between(chance, 0.2, 0.7));
  }
  go(steps[Math.max(0, peak - 1)]!, between(chance, 0.4, 0.8));
  go(steps[Math.max(0, peak - 2)]!, between(chance, 0.4, 0.9));
  go(steps[Math.max(0, peak - 2)]!, between(chance, 0.9, 1.8));
  return voiced([{
    at: 0, level: 0.5, attack: 0.5, release: 1.1, rough: 0.05, shiver: 0.013, shiverHz: 5.1, mouth: MOUTHS.a, close: MOUTHS.o,
    line: points.slice(0, 24).map(([seconds, semitones]) => [seconds, home * 2 ** (semitones / 12)] as const),
  }]);
}
