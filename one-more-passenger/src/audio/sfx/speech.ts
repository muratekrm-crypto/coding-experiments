import type { Rng } from '../../engine/rng.ts';
import { addNoise, addTone, finish, hump, lerp, mixIn, Noise, seconds, semis, smooth, Svf, TAU, VOICE_SR, warm, Wander, type Slow } from './dsp.ts';
import { speak, SPEAKERS, type Manner, type PhoneId, type Seg, type Speaker, type SpeakerId } from './voice.ts';

// What people in the bus say. Nobody says a word that exists: see `phrase` for how it still sounds like the neighbourhood.

type Buf = Float32Array<ArrayBuffer>;
const done = (b: Float32Array<ArrayBuffer>, fadeOut = 0.02): Buf => finish(b, VOICE_SR, 0.002, fadeOut);
const s = (ph: PhoneId, d: number, a = 1): Seg => ({ ph, d, a });

/** Same person, slightly different day. */
function mood(r: Rng, who: Speaker): Speaker {
  return { ...who, f0: who.f0 * semis(r.range(-0.8, 0.8)), tract: who.tract * r.range(0.985, 1.015) };
}

export type ReactionId = 'oof' | 'ay' | 'hmm' | 'eh' | 'giggle' | 'scold' | 'sigh' | 'grunt' | 'scream' | 'hey' | 'no';

export const REACTIONS: Record<ReactionId, (r: Rng, who: Speaker) => Buf> = {
  /** The air is pushed out of you: starts high, drops, ends as wind between the lips. */
  oof(r, who) {
    const d = r.range(0.13, 0.2), top = r.range(3, 6);
    return done(speak(r, mood(r, who), [s('h', 0.022, 0.8), s('o', 0.045), s('u', d), s('f', 0.12, 1.1)],
      [[0, top], [0.05, top + 1], [0.08 + d, -5]], { effort: 0.55, breath: 0.2, lag: 0.02 }));
  },
  /** "Ay!": somebody stood on a foot. */
  ay(r, who) {
    const d = r.range(0.12, 0.19), top = r.range(6, 9);
    return done(speak(r, mood(r, who), [s('a', d, 1.05), s('y', 0.06), s('i', 0.07, 0.7)],
      [[0, top - 4], [0.06, top], [d + 0.13, -1]], { effort: 0.75, lag: 0.024 }));
  },
  /** Lips shut, not convinced. */
  hmm(r, who) {
    const d = r.range(0.32, 0.5);
    const c = r.chance(0.5) ? [[0, 1], [d * 0.4, -2], [d, 4]] as const : [[0, 0], [d * 0.35, 3.5], [d, -3]] as const;
    return done(speak(r, mood(r, who), [s('h', 0.03, 0.5), s('m', d), s('m', 0.07, 0.4)], c, { effort: 0.3, vibrato: 0.2 }), 0.03);
  },
  /** "Eh!" or, half of the time, "Eeh?" */
  eh(r, who) {
    const ask = r.chance(0.5), d = ask ? r.range(0.2, 0.28) : r.range(0.1, 0.15);
    return done(speak(r, mood(r, who), [s('e', d, 1.05), s('h', 0.05, 0.5)],
      ask ? [[0, 0], [d * 0.4, 0], [d, 7]] : [[0, 4], [0.03, 6], [d, 0]], { effort: 0.65 }));
  },
  giggle(r, who) {
    const n = r.int(3) + 4, v = r.pick(['i', 'e', 'ı'] as const);
    const segs: Seg[] = [];
    const c: [number, number][] = [];
    let t = 0;
    for (let k = 0; k < n; k++) {
      const d = r.range(0.07, 0.09), a = 1 - k * 0.09;
      segs.push(s('h', 0.055, a * 0.8), s(v, d, a));
      c.push([t + 0.055, 9 - k * 1.3 + r.range(-0.6, 0.6)], [t + 0.05 + d, 5.5 - k * 1.3]);
      t += 0.055 + d;
    }
    return done(speak(r, mood(r, who), segs, c, { effort: 0.35, breath: 0.25 }));
  },
  /** Finger up: quick hard syllables, each falling. */
  scold(r, who) {
    const segs: Seg[] = [s('a', 0.1), s('_', 0.05), s('a', 0.15, 1.1), s('_', 0.06)];
    const c: [number, number][] = [[0, 5], [0.1, 2], [0.15, 8], [0.31, 1]];
    let t = 0.36;
    const v = r.pick(['ı', 'e', 'ü'] as const), n = r.int(3) + 3;
    for (let k = 0; k < n; k++) {
      const on = r.pick(['d', 'b', 'd', 'g'] as const), last = k === n - 1, d = last ? 0.17 : r.range(0.06, 0.08);
      segs.push(s(on, 0.045), s(v, d, last ? 1.1 : 0.9));
      c.push([t + 0.05, last ? 8 : 4.5 - k * 0.5], [t + 0.045 + d, last ? -3 : 2 - k * 0.5]);
      t += 0.045 + d;
    }
    return done(speak(r, mood(r, who), segs, c, { effort: 0.8, rough: 0.12 }));
  },
  /** Fresh bread. */
  sigh(r, who) {
    const d = r.range(0.45, 0.65);
    return done(speak(r, mood(r, who), [s('h', 0.12, 0.9), s('a', d, 0.8), s('h', 0.22, 0.7)],
      [[0, 4], [0.2, 5], [0.12 + d, -4]], { effort: 0.15, breath: 0.45, lag: 0.03 }), 0.08);
  },
  /** Landing on the street, sitting down hard. */
  grunt(r, who) {
    const v = r.pick(['u', 'ö', 'o', 'ı'] as const), d = r.range(0.07, 0.13);
    return done(speak(r, mood(r, who), [s(v, d, 1.05), s(r.pick(['f', 'm', 'h'] as const), 0.07, 0.7)],
      [[0, r.range(1, 6)], [d, -4]], { effort: 0.6, rough: 0.2, breath: 0.1 }));
  },
  /** Everybody has seen it coming. Climbs for 0.6 s, the length of the last chance, then cracks. */
  scream(r, who) {
    const top = r.range(9, 12.5), v = r.pick(['a', 'a', 'e'] as const);
    return done(speak(r, mood(r, who), [s(v, 0.62, 1), s('a', 0.18, 0.9), s('h', 0.08, 0.6)],
      [[0, 3], [0.12, 5], [0.6, top], [0.7, top + 2], [0.8, top - 5]], { effort: 0.85, vibrato: 0.6, rough: 0.1 }), 0.05);
  },
  hey(r, who) {
    return done(speak(r, mood(r, who), [s('h', 0.05), s('e', r.range(0.24, 0.32), 1.05), s('y', 0.09, 0.8)],
      [[0, 3], [0.1, 8], [0.4, 2]], { effort: 0.75, lag: 0.02 }), 0.05);
  },
  /** "Ih-ih": no, said through a closed mouth. */
  no(r, who) {
    return done(speak(r, mood(r, who), [s('ı', 0.09, 0.9), s('_', 0.055), s('ı', 0.18), s('m', 0.05, 0.4)],
      [[0, 3], [0.09, 3], [0.15, -1], [0.32, -3.5]], { effort: 0.35 }));
  },
};

const BACK: readonly PhoneId[] = ['a', 'a', 'a', 'ı', 'ı', 'o', 'u'];
const FRONT: readonly PhoneId[] = ['e', 'e', 'e', 'i', 'i', 'ö', 'ü'];
const START: readonly PhoneId[] = ['b', 'd', 'g', 'm', 'n', 'y', 'h', 'k', 't', 'c', 'b', 'd'];
const MIDDLE: readonly PhoneId[] = ['l', 'r', 'd', 'n', 'm', 'y', 'v', 'l', 'r', 'ş', 'b'];
const CLOSE: readonly PhoneId[] = ['r', 'n', 'm', 'ş', 'l'];

/**
 * Words that do not exist, with the melody of ones that do: the vowels of a word agree with each other (all from the back of the
 * mouth or all from the front), and the last syllable is the high one.
 */
export function phrase(r: Rng, who: Speaker, panic: number): Buf {
  const segs: Seg[] = [];
  const c: [number, number][] = [[0, 1 + panic * 5]];
  const words = panic > 0.5 ? r.int(2) + 2 : r.int(2) + 2;
  const speed = lerp(1, 0.8, panic) * r.range(0.9, 1.12);
  const ask = r.chance(panic > 0.5 ? 0.5 : 0.35);
  let t = 0;
  const put = (ph: PhoneId, d: number, a = 1): void => {
    segs.push(s(ph, d * speed, a));
    t += d * speed;
  };
  for (let w = 0; w < words; w++) {
    const vowels = r.chance(0.55) ? BACK : FRONT;
    const len = r.weighted([1, 2, 3], (x) => (x === 2 ? 3 : x === 3 ? 2 - panic : 1 + panic));
    const drop = -w * 1.6;
    for (let k = 0; k < len; k++) {
      const last = k === len - 1;
      if (k > 0 || r.chance(0.75)) put(r.pick(k === 0 ? START : MIDDLE), r.range(0.045, 0.065), 0.9);
      // Round vowels stay near the start of a word.
      const v = k === 0 ? r.pick(vowels) : r.pick(vowels.slice(0, 5));
      const end = last && w === words - 1;
      const d = (last ? r.range(0.12, 0.17) : r.range(0.07, 0.1)) + (end ? 0.05 : 0);
      const p = drop + (last ? r.range(2.5, 5) : r.range(-1, 1.5)) + panic * 5;
      c.push([t + 0.02, p]);
      put(v, d, last ? 1 : 0.85);
      c.push([t, end ? p + (ask ? 5 : -7) : p - 1]);
      if (last && r.chance(0.4)) put(r.pick(CLOSE), 0.055, 0.7);
    }
    if (w < words - 1 && r.chance(0.4)) put('_', r.range(0.03, 0.09));
  }
  const how: Manner = { effort: lerp(0.35, 0.85, panic), rough: panic * 0.08 };
  return done(speak(r, mood(r, who), segs, c, how), 0.03);
}

/** Two halves: the saw in, and a little kettle of air out between the lips. */
export function snore(r: Rng, i: number): Buf {
  const sr = VOICE_SR, out = seconds(1.75, sr), n = new Noise(r);
  const f1 = new Svf(320, 5, sr), f2 = new Svf(820, 6, sr), f3 = new Svf(1900, 4, sr);
  const w = new Wander(n, 5, sr), len = 0.85, env = hump(0.16, len, 0.12);
  let ph = 0, level = 1;
  for (let k = 0; k < len * sr; k++) {
    const t = k / sr;
    ph += (lerp(24, 37 + i * 4, t / len) * (1 + 0.12 * w.tick())) / sr;
    if (ph >= 1) (ph -= 1), (level = 1 + 0.35 * n.tick());
    // The soft palate slaps once per turn, with air rushing behind it.
    const x = (smooth(0, 0.08, ph) * Math.exp(-ph * 4.5) * 0.9 + n.tick() * (0.9 * Math.exp(-ph * 3) + 0.12)) * level;
    if ((k & 63) === 0) (f1.set(lerp(300, 430, t / len), 5), f2.set(lerp(760, 1080, t / len), 6));
    out[k] = (f1.tick(x) + 0.7 * f2.tick(x) + 0.22 * f3.tick(x)) * env(t);
  }
  const puff = r.range(0.42, 0.55), top = r.range(980, 1180);
  addNoise(out, n, 1.0, puff, (t) => lerp(1000, 520, t / puff), 1.6, (t) => 0.22 * hump(0.1, puff, 0.25)(t), { sr });
  addTone(out, 1.02, puff, (t) => top * semis(-7 * (t / puff) + 0.4 * Math.sin(TAU * 9 * t)), (t) => 0.05 * hump(0.12, puff, 0.2)(t), { sr });
  return done(out, 0.05);
}

/** The air goes in, the lid slams. */
export function hiccup(r: Rng, who: Speaker): Buf {
  const b = speak(r, mood(r, who), [s('h', 0.018, 0.7), s('ı', 0.05, 1), s('i', 0.03, 1.1), s('_', 0.06), s('p', 0.05, 0.35)],
    [[0, 3], [0.03, 8], [0.095, 17]], { effort: 0.6, lag: 0.008 });
  return done(b);
}

/** m-i-a-u, in a very short throat. `cross` is a cat that has been sat on. */
export function meow(r: Rng, cross: number): Buf {
  const cat: Speaker = { f0: r.range(470, 540), tract: 1.62, breath: 0.12, rough: 0.06 + cross * 0.25, tremor: 0, tense: 0.4 };
  const d = lerp(r.range(0.24, 0.34), 0.16, cross);
  return done(speak(r, cat, [s('m', 0.06, 0.7), s('i', 0.09), s('e', 0.07), s('a', d, 1.05), s('o', 0.1, 0.8), s('u', 0.1, 0.5)],
    [[0, -3], [0.12, 3], [0.2, 5 + cross * 4], [0.2 + d, 2 + cross * 3], [0.42 + d, -5]],
    { effort: 0.35 + cross * 0.4, vibrato: 0.25, lag: 0.035 }), 0.05);
}

/** Several people at once in one take; `spread` seconds apart at most. */
export function together(r: Rng, ids: readonly SpeakerId[], make: (r: Rng, who: Speaker) => Buf, spread: number): Buf {
  const takes = ids.map((id) => make(r, SPEAKERS[id]));
  const out = seconds(Math.max(...takes.map((b) => b.length)) / VOICE_SR + spread + 0.01, VOICE_SR);
  takes.forEach((b, k) => mixIn(out, b, k === 0 ? 0 : r.range(0.1, 1) * spread, 1 / Math.sqrt(ids.length), r.range(0.98, 1.02), VOICE_SR));
  return finish(warm(out, 0.8) as Buf, VOICE_SR, 0.002, 0.04);
}

/**
 * A crowd as a seamless stereo loop, laid from single phrases. Yields between layers, so that it can be made in slices.
 * `layers` is about the number of people heard talking at the same time.
 */
export function* bed(r: Rng, phrases: readonly Float32Array[], length: number, layers: number, fast: number): Slow<[Buf, Buf]> {
  const L = seconds(length, VOICE_SR), R = seconds(length, VOICE_SR);
  for (let k = 0; k < layers; k++) {
    let t = r.range(0, length);
    const end = t + length, pan = r.range(0.08, 0.92), far = r.range(0.45, 1);
    const gl = Math.cos((pan * Math.PI) / 2) * far, gr = Math.sin((pan * Math.PI) / 2) * far;
    for (;;) {
      const b = r.pick(phrases), rate = r.range(0.86, 1.16) * fast, d = b.length / VOICE_SR / rate;
      if (t + d > end) break;
      mixIn(L, b, t, gl, rate, VOICE_SR, true);
      mixIn(R, b, t, gr, rate, VOICE_SR, true);
      t += d + r.range(0.02, 0.5);
    }
    yield;
  }
  return [L, R];
}
