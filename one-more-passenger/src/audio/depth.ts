import { clamp, lerp } from './sfx/dsp.ts';

/*
 * Buses in buses (Act III). Level 0 is the street with the big bus, 1 the street in its belly, 2 the one in that. The ear is at `depth`,
 * 0..2 and anything between while it squeezes through the window. What a level sounds like depends only on how far the ear is from it, so
 * the way in and the way out are the same way, and it can turn round anywhere.
 */

/** The deepest one can go. */
export const DEEPEST = 2;

/** How much smaller everything is on each level: speed, and with it pitch. Four semitones, then nine: small, then a toy. */
export const SMALL = [1, 1.26, 1.68] as const;
export const smallness = (level = 0): number => SMALL[clamp(Math.round(level), 0, DEEPEST)]!;

/** What stands between the ear and a level. */
export interface Veil {
  /** Low-pass, Hz. `OPEN` = nothing in the way. */
  hz: number;
  /** Linear. */
  gain: number;
  /** 1 = from left to right as it is, 0 = from one spot. */
  width: number;
}
export const OPEN = 20000;

/** At 0, 1 and 2 walls: [Hz, dB, width]. */
type Way = readonly (readonly [number, number, number])[];
const AROUND: Record<'effects' | 'crowd' | 'music', Way> = {
  // From inside: big, dark, everywhere and nowhere.
  effects: [[OPEN, 0, 1], [620, -6, 0.3], [270, -13, 0.1]],
  crowd: [[OPEN, 0, 1], [540, -5, 0.35], [260, -12, 0.1]],
  // The band next door: one hears what they play, and most of all the drum.
  music: [[OPEN, 0, 1], [680, -5.5, 0.35], [330, -12, 0.15]],
};
const WITHIN: Record<'effects' | 'crowd' | 'music', Way> = {
  // From outside: something very small behind a wall. Its lows are too small to come through, its highs too weak.
  effects: [[OPEN, 0, 1], [2300, -14, 0.25], [1300, -26, 0.1]],
  crowd: [[OPEN, 0, 1], [1900, -14, 0.25], [1200, -26, 0.1]],
  music: [[OPEN, 0, 1], [2600, -11, 0.3], [1500, -23, 0.15]],
};

export function veil(bus: 'effects' | 'crowd' | 'music', level: number, depth: number): Veil {
  const d = clamp(depth, 0, DEEPEST) - level, away = Math.min(DEEPEST, Math.abs(d)), way = (d >= 0 ? AROUND : WITHIN)[bus];
  const k = Math.min(1, Math.floor(away)), a = way[k]!, b = way[k + 1]!, t = away - k;
  // The treble goes first, as soon as the head is in the window; the rest of the way is distance.
  const shut = k === 0 ? t ** 0.7 : t;
  return { hz: a[0] * (b[0] / a[0]) ** shut, gain: 10 ** (lerp(a[1], b[1], t) / 20), width: lerp(a[2], b[2], t) };
}
