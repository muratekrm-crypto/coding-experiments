// The mix's rules, kept apart from Web Audio so that Node can check them: the
// buses and their faders, the podcast preset's levels, the limiter's settings,
// the ceiling after it, and the voice cap (src/audio/engine.ts builds the graph
// from these; tests/sound/mix.test.ts checks them).
//
//   voices -> bus (music, sfx, ambience, ui) -> master -> limiter -> trim -> ceiling -> speakers
//
// The limiter is the browser's compressor set hard (a ratio of 20 from -6 dBFS,
// 2 ms attack): it rides the level of a busy mix. It is not a brick wall (a
// compressor lets the front of a transient through, and it adds make-up gain),
// so the last stage is a fixed curve that passes everything below its knee
// untouched and bends what is above it toward a ceiling it can never cross:
// whatever reaches it, nothing leaves above -1 dBFS.

import { PEAK_LIMIT } from './synth.ts';

export type Bus = 'music' | 'sfx' | 'ambience' | 'ui';
export const BUSES: readonly Bus[] = ['music', 'sfx', 'ambience', 'ui'];

/** The five sliders, each 0..1. */
export interface Volumes {
  master: number;
  music: number;
  sfx: number;
  ambience: number;
  ui: number;
}

/** Voices sounding at once at most: the effects' one-shots and loops, and the band's held voice (D291). */
export const MAX_VOICES = 24;
/** Two plays of the same sound starting closer together than this (seconds) are one voice, a little louder. */
export const MERGE_GAP = 0.04;
/** A voice that another play is folded into grows by this share of the new play's gain, up to FOLD_MAX times its own. */
export const FOLD_SHARE = 0.5;
export const FOLD_MAX = 1.6;
/**
 * At the cap, a one-shot that has sounded at least MIN_HEARD seconds (its onset heard) may give its place
 * to a new sound: it fades out over GIVE_WAY seconds, and the new sound starts as it stops, so that no more
 * than MAX_VOICES sound at any instant.
 */
export const MIN_HEARD = 0.05;
export const GIVE_WAY = 0.015;

/** The limiter on the master (a DynamicsCompressorNode). */
export const LIMITER = { threshold: -6, knee: 0, ratio: 20, attack: 0.002, release: 0.12 } as const;
/** After the limiter: a trim to -1 dBFS (the level the mix was balanced at), then the ceiling. */
export const TRIM = PEAK_LIMIT;
/** The ceiling passes everything up to this level unchanged (about -3.1 dBFS). */
export const CEILING_KNEE = 0.7;
/** Points in the ceiling's curve: odd, so that silence maps to exactly 0 (no constant offset). */
export const CEILING_POINTS = 4097;

/**
 * The ceiling's transfer: the identity below the knee, then a tanh bend toward
 * PEAK_LIMIT, with the slope continuous at the knee. Inputs past full scale are
 * held at the value for full scale (that is what a WaveShaperNode does with its
 * curve), so the output never exceeds ceiling(1) < PEAK_LIMIT.
 */
export function ceiling(x: number): number {
  const a = Math.min(1, Math.abs(x));
  const room = PEAK_LIMIT - CEILING_KNEE;
  const y = a <= CEILING_KNEE ? a : CEILING_KNEE + room * Math.tanh((a - CEILING_KNEE) / room);
  return x < 0 ? -y : y;
}

/** The curve for the WaveShaperNode: CEILING_POINTS samples of ceiling() over -1..1. */
export function ceilingCurve(): Float32Array {
  const n = CEILING_POINTS;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) c[i] = ceiling((2 * i) / (n - 1) - 1);
  c[(n - 1) / 2] = 0;
  return c;
}

/**
 * What a WaveShaperNode (oversample 'none') does with a sample, as the Web
 * Audio specification puts it: the curve read at (n - 1)(x + 1) / 2, linearly
 * between its points, and held at its ends beyond -1 and 1.
 */
export function shapeSample(curve: Float32Array, x: number): number {
  const n = curve.length;
  const v = ((n - 1) / 2) * (x + 1);
  if (v <= 0) return curve[0];
  if (v >= n - 1) return curve[n - 1];
  const k = Math.floor(v);
  const f = v - k;
  return (1 - f) * curve[k] + f * curve[k + 1];
}

/**
 * The make-up gain the browser's compressor adds with LIMITER's settings, as
 * the Web Audio specification defines it: the curve's gain at full scale,
 * inverted, to the power 0.6 (about +3.4 dB). The compressor never raises a
 * signal by more than this.
 */
export function limiterMakeup(): number {
  const { threshold, ratio } = LIMITER;
  const fullRangeDb = threshold + (0 - threshold) / ratio;
  return (1 / 10 ** (fullRangeDb / 20)) ** 0.6;
}

/** A slider's position to a gain: a square law, so the sliders feel even. */
export const fader = (x: number): number => x * x;

/** The podcast preset: the effects and the ambience at half their level (-6 dB), the music off, the interface as set. */
export const PODCAST_EFFECTS = 0.5;

/** The gain of the master and of each bus for these sliders, with or without the podcast preset. */
export function busLevels(v: Volumes, podcast: boolean): Volumes {
  return {
    master: fader(v.master),
    music: podcast ? 0 : fader(v.music),
    sfx: fader(v.sfx) * (podcast ? PODCAST_EFFECTS : 1),
    ambience: fader(v.ambience) * (podcast ? PODCAST_EFFECTS : 1),
    ui: fader(v.ui),
  };
}
