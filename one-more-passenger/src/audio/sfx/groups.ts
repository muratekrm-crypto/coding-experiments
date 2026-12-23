import type { Rng } from '../../engine/rng.ts';
import { clap } from '../music/drums.ts';
import { clamp, dB, finish, mixIn, seconds, SR, VOICE_SR, warm, type Slow } from './dsp.ts';
import { loudness } from './loudness.ts';
import { bed, REACTIONS } from './speech.ts';
import { speak, SPEAKERS, type Contour, type PhoneId, type Seg, type Speaker, type SpeakerId } from './voice.ts';

// People who come in numbers: conductors, families, teams, weddings, and the crowd of thousands. Still not one word that exists.

type Buf = Float32Array<ArrayBuffer>;
const sr = VOICE_SR;
const s = (ph: PhoneId, d: number, a = 1): Seg => ({ ph, d, a });

/** Three who have shouted over engines for twenty years. */
export const CONDUCTORS: readonly Speaker[] = [
  { f0: 142, tract: 1, breath: 0.12, rough: 0.42, tremor: 0, tense: 0.85 },
  { f0: 108, tract: 0.93, breath: 0.15, rough: 0.6, tremor: 0, tense: 0.8 },
  { f0: 208, tract: 1.14, breath: 0.12, rough: 0.3, tremor: 0, tense: 0.9 },
];
export const CALLS = ['hop', 'heave', 'go', 'full', 'pack'] as const;
export type Call = (typeof CALLS)[number];

/** What a conductor shouts. Told apart by melody and rhythm alone, as one tells street sellers apart from the third floor. */
export function shout(r: Rng, call: Call, who: Speaker): Buf {
  const me = { ...who, f0: who.f0 * r.range(0.97, 1.04) }, segs: Seg[] = [], c: [number, number][] = [];
  let t = 0;
  const say = (ph: PhoneId, d: number, a = 1, from?: number, to = from): void => {
    segs.push(s(ph, d, a));
    if (from !== undefined) c.push([t + 0.01, from], [t + d, to!]);
    t += d;
  };
  if (call === 'hop') {
    // One push, now.
    say('h', 0.03, 0.9);
    say('o', 0.13, 1.1, 5, 9);
    say('p', 0.08, 1);
  } else if (call === 'heave') {
    // Winds up for as long as they breathe in; the "hop" is somebody else's.
    say('h', 0.04, 0.8);
    say('e', 0.55, 0.95, 0, 4);
    say('e', 0.35, 1.05, 4, 9);
    say('y', 0.12, 0.9, 9, 8);
  } else if (call === 'go') {
    // Twice, and the second time it is meant.
    for (const up of [0, 3]) {
      say('e', 0.09, 1, 4 + up, 6 + up);
      say('y', 0.05, 0.9);
      say('b', 0.045);
      say('o', up ? 0.24 : 0.12, 1, 9 + up, up ? 4 : 7);
      say('_', 0.05);
    }
  } else if (call === 'full') {
    // Hand flat on the side of the bus: a long sung line that everybody understands.
    say('b', 0.05);
    say('o', 0.13, 1, 7, 7);
    say('r', 0.05, 0.9);
    say('m', 0.05);
    say('u', 0.62, 1.05, 9, 7);
    say('ü', 0.18, 0.7, 7, 1);
  } else {
    // "A little further in, if you please", many times a day.
    const back = r.chance(0.5);
    for (const [k, p] of [2, 5, 3].entries()) {
      say(r.pick(['b', 'd', 'y'] as const), 0.05);
      say(back ? 'a' : 'e', 0.08, 0.95, p, p + 1);
      say(r.pick(['r', 'l'] as const), 0.045, 0.9);
      say(back ? 'ı' : 'i', k === 2 ? 0.26 : 0.09, 1, p + 4, k === 2 ? p - 3 : p + 2);
    }
  }
  return finish(speak(r, me, segs, c as Contour, { effort: 0.85, vibrato: call === 'full' ? 0.35 : 0.1, lag: 0.018 }), sr, 0.002, 0.04);
}

/** Lays short takes into one, each at its time. */
function scene(r: Rng, dur: number, parts: readonly (readonly [at: number, take: Buf, gain: number, rate?: number])[]): Buf {
  const out = seconds(dur, sr);
  for (const [at, take, gain, rate = 1] of parts) mixIn(out, take, at, gain, rate * r.range(0.985, 1.015), sr);
  return finish(warm(out, 1) as Buf, sr, 0.002, 0.06);
}
const by = (r: Rng, id: SpeakerId, what: keyof typeof REACTIONS): Buf => REACTIONS[what](r, SPEAKERS[id]);

/** A child wants something, it is not going to get it, and grandfather has seen it all before. */
export function* family(r: Rng, i: number): Slow<Buf> {
  const child = SPEAKERS.cocuk, d = r.range(0.34, 0.46);
  const whine = finish(speak(r, child, [s('a', 0.09), s('n', 0.06, 0.8), s('n', 0.05, 0.8), s('e', d, 1.05), s('e', 0.12, 0.7)],
    [[0, 0], [0.1, 1], [0.24, 4], [0.2 + d * 0.5, 8], [0.2 + d, 3], [0.36 + d, 5]], { effort: 0.65, vibrato: 0.5 }), sr);
  yield;
  const mother = by(r, i === 1 ? 'abla' : 'teyze', 'scold');
  yield;
  const old = by(r, i === 2 ? 'nine' : 'dede', i === 1 ? 'eh' : 'hmm');
  yield;
  const small = by(r, 'cocuk', i === 0 ? 'giggle' : 'ay');
  yield;
  return scene(r, 2.1, [[0, whine, 0.9], [r.range(0.42, 0.55), mother, 0.85], [r.range(0.95, 1.1), old, 0.75], [r.range(1.15, 1.35), small, 0.7, 1.08]]);
}

const TEAM: readonly (readonly [number, number, number])[][] = [
  // [when, length, semitones]: the terrace has three songs, and this is what is left of them on a bus.
  [[0, 0.1, 2], [0.3, 0.1, 2], [0.6, 0.09, 2], [0.75, 0.09, 2], [0.9, 0.3, 5]],
  [[0, 0.24, 0], [0.33, 0.1, 3], [0.48, 0.1, 3], [0.63, 0.24, 5], [0.95, 0.3, 0]],
  [[0, 0.09, 4], [0.15, 0.09, 4], [0.3, 0.28, 7], [0.65, 0.09, 4], [0.8, 0.34, 0]],
];
/** Eleven large friends who only know the vowel. */
export function* team(r: Rng, i: number): Slow<Buf> {
  const out = seconds(1.65, sr), song = TEAM[i]!, hands = clap(r);
  const men: Speaker[] = [SPEAKERS.usta, SPEAKERS.abi, SPEAKERS.genc, SPEAKERS.usta, SPEAKERS.abi, SPEAKERS.genc].map((m, k) => ({ ...m, f0: [98, 98, 147, 98, 147, 196][k]! * r.range(0.985, 1.015), tract: m.tract * r.range(0.96, 1.04) }));
  for (const man of men) {
    // Each has a pace of his own, but they all want to be on the beat.
    const lag = r.range(0, 0.02);
    for (const [at, d, up] of song) {
      const one = speak(r, man, [s('h', 0.025, 0.8), s('o', d, 1.05), s('h', 0.03, 0.4)], [[0, up - 2], [0.04, up], [d, up - 0.5]], { effort: 0.75, rough: 0.12, lag: 0.02 });
      mixIn(out, one, at + lag + r.range(0, 0.012), 0.42, 1, sr);
    }
    yield;
  }
  // `clap` is made for the band, at its sample rate.
  for (const [at] of song) mixIn(out, hands, at + 0.028, 0.35, SR / sr, sr);
  return finish(warm(out, 1.2) as Buf, sr, 0.002, 0.05);
}

/** The tongue goes from side to side ten times a second, very high, for as long as there is breath: joy, as loud as one person can. */
export function trill(r: Rng, who: Speaker, d: number): Buf {
  const segs: Seg[] = [], step = r.range(0.043, 0.049), up = r.range(18, 20);
  for (let t = 0; t < d; t += step * 2) segs.push(s('l', step * 0.8, 0.55 + 0.4 * clamp(t / 0.2)), s(t > d * 0.8 ? 'i' : 'ü', step * 1.2, 0.6 + 0.45 * clamp(t / 0.2)));
  segs.push(s('i', 0.09, 0.8));
  return finish(speak(r, who, segs, [[0, up - 3], [0.18, up], [d * 0.8, up + 0.6], [d + 0.09, up + 3.5]], { effort: 0.8, lag: 0.012 }), sr, 0.002, 0.04);
}
/** Two aunts with one lung each, everybody else says "hey", and somebody claps in nine. */
export function* wedding(r: Rng, i: number): Slow<Buf> {
  const a = trill(r, SPEAKERS.abla, r.range(0.85, 1.05));
  yield;
  const b = trill(r, SPEAKERS.teyze, r.range(0.7, 0.9));
  yield;
  const hey = by(r, 'usta', 'hey'), hoo = by(r, 'abi', 'hey');
  yield;
  const out = scene(r, 2, [[0, a, 0.95], [r.range(0.16, 0.28), b, 0.9], [r.range(0.9, 1), hey, 0.5], [r.range(0.96, 1.05), hoo, 0.45], [1.25, by(r, 'cocuk', i === 1 ? 'hey' : 'giggle'), 0.5]]);
  const hands = clap(r);
  // 2 + 2 + 2 + 3, a little too fast.
  for (const at of [0, 0.29, 0.58, 0.87, 1.3]) mixIn(out, hands, at + 0.03, 0.12, SR / sr, sr);
  return finish(out, sr, 0.002, 0.06);
}

/**
 * Hundreds, as a loop. More and more voices on top of each other end up as hiss, because everything that makes a voice a voice averages out.
 * So this one has layers of distance: a floor of very many, far and dark; islands of talk that swell and sink as one; long vowels, laughter
 * that runs through a corner of the bus. Those the ear can hold on to, and believes the rest.
 */
export function* throng(r: Rng, calm: readonly Float32Array[], laughs: readonly Float32Array[]): Slow<[Buf, Buf]> {
  const length = 9, n = seconds(length, sr).length;
  const [L, R] = yield* bed(r, calm, length, 38, 0.93);
  // The floor, one step back.
  let l = 0, q = 0;
  // Runs in on the end of the loop, so that there is no seam.
  for (let i = n - 240; i < n; i++) (l += (L[i]! - l) * 0.24), (q += (R[i]! - q) * 0.24);
  for (let i = 0; i < n; i++) (l += (L[i]! - l) * 0.24), (q += (R[i]! - q) * 0.24), (L[i] = 0.62 * l), (R[i] = 0.62 * q);
  yield;
  const add = (b: Float32Array, t: number, pan: number, g: number, rate: number): void => {
    mixIn(L, b, t, g * Math.cos((pan * Math.PI) / 2), rate, sr, true);
    mixIn(R, b, t, g * Math.sin((pan * Math.PI) / 2), rate, sr, true);
  };
  // Islands: four or five who talk about the same thing, louder when it gets interesting.
  for (let k = 0; k < 9; k++) {
    const at = (k / 9) * length + r.range(0, 0.6), pan = r.range(0.08, 0.92);
    for (let m = 0; m < 6; m++) add(r.pick(calm), (at + 0.24 * m + r.range(0, 0.35)) % length, clamp(pan + r.range(-0.08, 0.08)), 0.5 * (0.5 + 0.5 * Math.sin((Math.PI * (m + 0.5)) / 6)), r.range(0.86, 1.2));
    yield;
  }
  for (let k = 0; k < 6; k++) {
    // "Ooo", "aaa": several who agree, on pitches of their own.
    const ids: SpeakerId[] = ['usta', 'abi', 'abla', 'dede', 'teyze', 'genc'], me = SPEAKERS[ids[k]!], d = r.range(0.5, 0.9), up = r.range(0, 5), v = r.pick(['a', 'o', 'e'] as const);
    const vowel = finish(speak(r, me, [s(v, d, 0.8), s('h', 0.12, 0.4)], [[0, up - 1], [d * 0.4, up + 2], [d, up - 4]], { effort: 0.3, breath: 0.15, vibrato: 0.2, lag: 0.03 }), sr, 0.03, 0.06);
    // As loud as the phrases, which come ready from the bank.
    add(vowel, r.range(0, length), r.range(0.1, 0.9), 0.4 * dB(-18 - loudness([vowel], sr).max), 1);
    yield;
  }
  for (let k = 0; k < 3; k++) {
    const at = (k / 3) * length + r.range(0.3, 2), pan = r.range(0.15, 0.85);
    for (let m = 0; m < 5; m++) add(r.pick(laughs), (at + r.range(0, 0.7)) % length, clamp(pan + r.range(-0.1, 0.1)), 0.34, r.range(0.8, 1.1));
    yield;
  }
  return [L, R];
}

