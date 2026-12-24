import type { Rng } from '../../engine/rng.ts';
import {
  addNoise, addTone, clamp, finish, glide, hit, hump, lerp, loopify, lowpass, Lp1, mixIn, Modes, Noise, PIECE, seconds, semis, smooth, Svf, TAU, VOICE_SR, Wander, warm, type Mode, type Slow,
} from './dsp.ts';
import { trill } from './groups.ts';
import { REACTIONS } from './speech.ts';
import { speak, SPEAKERS, type Contour, type PhoneId, type Seg, type Speaker, type SpeakerId } from './voice.ts';

// Act IV: whole buildings, and what they are made of. All of them are as big as a street and none of them is hard: a city of upholstery that would rather come along.

type Buf = Float32Array<ArrayBuffer>;
const sr = VOICE_SR;
const s = (ph: PhoneId, d: number, a = 1): Seg => ({ ph, d, a });

/** The kinds of giants with a sound of their own, in the order of their takes. The driver is no building. */
export const GIANTS = ['ferry', 'market', 'wedding-hall', 'campus', 'hamam', 'stadium', 'factory', 'ministry', 'airliner', 'tower'] as const;
export type GiantKind = (typeof GIANTS)[number];

/** What something is made of, as a body that is rubbed and knocked. */
interface Stuff {
  /** What rings in it: [Hz, seconds, gain]. */
  body: readonly (readonly [number, number, number])[];
  /** It sticks and slips so many times a second. */
  slip: number;
  /** Small things that are in it: how many a second, between which pitches, how long they ring. */
  loose: { rate: number; lo: number; hi: number; tau: number; gain: number };
  /** What rushes past: centre, width, level. */
  air: readonly [number, number, number];
  /** Something in there still runs. */
  hum?: { hz: number; gain: number; beat?: number };
}
const STUFF: Record<GiantKind, Stuff> = {
  // Old steel with the sea in it.
  ferry: { body: [[92, 0.16, 1], [171, 0.13, 0.9], [287, 0.1, 0.6], [463, 0.06, 0.3]], slip: 15, loose: { rate: 16, lo: 380, hi: 900, tau: 0.012, gain: 0.5 }, air: [420, 0.8, 0.5], hum: { hz: 58, gain: 0.3 } },
  // Awnings, crates, and somewhere a kilo of lemons.
  market: { body: [[210, 0.02, 1], [390, 0.016, 0.8], [720, 0.01, 0.5]], slip: 26, loose: { rate: 34, lo: 260, hi: 1300, tau: 0.009, gain: 1 }, air: [1300, 0.7, 0.45] },
  // Plates, taffeta, and balloons.
  'wedding-hall': { body: [[240, 0.02, 0.8], [520, 0.03, 0.5], [1240, 0.05, 0.2]], slip: 34, loose: { rate: 20, lo: 1500, hi: 3600, tau: 0.03, gain: 0.35 }, air: [1900, 0.7, 0.5] },
  // Two hundred benches on a waxed floor.
  campus: { body: [[180, 0.03, 1], [365, 0.03, 0.9], [610, 0.02, 0.6], [1050, 0.012, 0.25]], slip: 44, loose: { rate: 9, lo: 220, hi: 620, tau: 0.014, gain: 0.9 }, air: [700, 0.7, 0.35] },
  // Marble that has been wet since 1584.
  hamam: { body: [[120, 0.05, 1], [260, 0.04, 0.7], [640, 0.09, 0.35], [980, 0.08, 0.18]], slip: 19, loose: { rate: 24, lo: 420, hi: 1500, tau: 0.018, gain: 0.7 }, air: [900, 0.9, 0.35] },
  // Concrete, and sixty thousand feet on it.
  stadium: { body: [[78, 0.05, 1], [140, 0.05, 1], [255, 0.03, 0.6]], slip: 12, loose: { rate: 60, lo: 110, hi: 340, tau: 0.02, gain: 0.8 }, air: [560, 0.6, 0.6] },
  // It has not been switched off.
  factory: { body: [[150, 0.06, 0.9], [330, 0.07, 0.7], [710, 0.05, 0.5], [1420, 0.03, 0.25]], slip: 22, loose: { rate: 12, lo: 500, hi: 1700, tau: 0.03, gain: 0.7 }, air: [2300, 0.8, 0.4], hum: { hz: 74, gain: 0.45, beat: 5 } },
  // Forty kilometres of shelves.
  ministry: { body: [[190, 0.02, 0.8], [430, 0.014, 0.7], [860, 0.01, 0.4]], slip: 30, loose: { rate: 42, lo: 1200, hi: 3400, tau: 0.004, gain: 0.9 }, air: [2600, 0.7, 0.6] },
  // Aluminium: hardly there, and it sings.
  airliner: { body: [[160, 0.04, 0.6], [410, 0.09, 0.6], [905, 0.1, 0.4], [1630, 0.07, 0.2]], slip: 38, loose: { rate: 8, lo: 700, hi: 1900, tau: 0.02, gain: 0.4 }, air: [1500, 0.5, 0.7], hum: { hz: 238, gain: 0.28 } },
  // Forty floors that know they are going to be folded.
  tower: { body: [[70, 0.09, 1], [118, 0.08, 0.9], [236, 0.05, 0.6], [505, 0.05, 0.3]], slip: 13, loose: { rate: 14, lo: 900, hi: 2400, tau: 0.02, gain: 0.35 }, air: [480, 0.7, 0.55], hum: { hz: 96, gain: 0.2, beat: 1.7 } },
};
const modes = (list: Stuff['body'], k = 1): Mode[] => list.map(([f, tau, gain]) => ({ f: f * k, tau, gain }));

/** A building in a door, as a loop: it rubs, it creaks, and everything in it that was not screwed down comes along. */
export function* grind(r: Rng, i: number): Slow<Buf> {
  const m = STUFF[GIANTS[i]!], fade = 0.35, out = seconds(2.6 + fade, sr), n = new Noise(r), slow = new Wander(n, 1.3, sr), quick = new Wander(n, 7, sr);
  const hull = new Modes(modes(m.body), sr), air = new Svf(m.air[0], m.air[1], sr), lp = new Lp1(4200, sr);
  const bits = [0, 1, 2, 3, 4].map((k) => new Modes([{ f: glide(m.loose.lo, m.loose.hi, k / 4), tau: m.loose.tau, gain: 1 }], sr));
  let ph = 0, len = 1, turn = 0;
  for (let j = 0; j < out.length; j++) {
    const q = quick.tick(), w = slow.tick();
    ph += (m.slip * 2 ** (0.5 * w + 0.25 * q) * len) / sr;
    let k = 0;
    if (ph >= 1) (ph -= 1), (len = 1 + 0.25 * n.tick()), (k = 0.8 + 0.4 * n.tick());
    const x = n.tick();
    let y = 1.5 * hull.tick(k * 3 + 0.035 * x * (1 + ph)) + m.air[2] * 0.55 * air.tick(x) * (0.75 + 0.35 * q);
    for (const b of bits) y += 1.5 * m.loose.gain * b.tick(n.tick() > 1 - (2 * m.loose.rate) / 5 / sr ? 1.6 + n.tick() : 0);
    if (m.hum) {
      turn += (m.hum.hz * (1 + 0.012 * w)) / sr;
      const beat = m.hum.beat ? 0.55 + 0.45 * Math.sin((TAU * m.hum.beat * j) / sr) : 1;
      y += m.hum.gain * beat * (0.6 * Math.sin(TAU * turn) + 0.3 * Math.sin(2 * TAU * turn) + 0.16 * Math.sin(3 * TAU * turn));
    }
    out[j] = lp.tick(y);
    if ((j & PIECE) === PIECE) yield;
  }
  yield;
  return loopify(warm(out, 1.3) as Buf, fade, sr);
}

/**
 * Part of it goes in. The same enormous cushion for all of them, "FWUMP", with a lip that closes after it; what it crunches like is the building's own.
 * Two takes each: `i` is twice the kind, plus which.
 */
export function* bite(r: Rng, i: number): Slow<Buf> {
  const m = STUFF[GIANTS[i >> 1]!], v = i & 1, out = seconds(1.05, sr), n = new Noise(r), k = (v ? 0.94 : 1.03) * r.range(0.98, 1.02);
  addTone(out, 0, 0.6, (t) => k * (58 + 150 * Math.exp(-t / 0.032)), (t) => hit(0.002, 0.11)(t), { h2: 0.45, h3: 0.25, sr });
  addNoise(out, n, 0, 0.4, (t) => k * glide(1700, 260, t / 0.13), 0.8, (t) => 0.6 * hit(0.0015, 0.05)(t), { kind: 'lp', sr });
  yield;
  // What it is made of gives way: a handful of cracks that come from one hand.
  const hull = new Modes(modes(m.body, k), sr), bits = [0, 1, 2, 3].map((j) => new Modes([{ f: glide(m.loose.lo, m.loose.hi, (j + r.next()) / 4), tau: m.loose.tau * 1.3, gain: 1 }], sr));
  const cracks = Array.from({ length: 7 + r.int(4) }, (_, j) => 0.004 + 0.26 * (j / 9) ** 1.4 * r.range(0.85, 1.15)), falls = Array.from({ length: Math.round(clamp(m.loose.rate / 3, 4, 14)) }, () => 0.03 + 0.5 * r.next() ** 1.5);
  const knock = new Float32Array(out.length), small = bits.map(() => new Float32Array(out.length));
  for (const [j, t] of cracks.entries()) knock[Math.round(t * sr)] = (1.7 - 0.13 * j) * r.range(0.7, 1.1);
  for (const [j, t] of falls.entries()) small[j % 4]![Math.round(t * sr)] = r.range(0.7, 1.6) * (1 - t);
  const press = smoothGate(0.02, 0.4);
  for (let j = 0; j < out.length; j++) {
    const t = j / sr;
    let y = 2.3 * hull.tick(knock[j]! * 2.4 + 0.12 * n.tick() * press(t));
    for (const [q, b] of bits.entries()) y += 1.4 * m.loose.gain * b.tick(small[q]![j]!);
    out[j]! += y;
    if ((j & PIECE) === PIECE) yield;
  }
  // And shut: a rubber lip, and a small bubble that was in a hurry.
  addTone(out, 0.2, 0.2, (t) => k * glide(150, 330, t / 0.09), (t) => 0.5 * hit(0.012, 0.035)(t), { h2: 0.3, sr });
  addTone(out, 0.33, 0.09, (t) => k * (420 + 3200 * t), (t) => 0.26 * hit(0.006, 0.02)(t), { h2: 0.15, sr });
  return finish(lowpass(warm(out, 1.5), 6500, sr) as Buf, sr, 0.0006, 0.1);
}
const smoothGate = (up: number, dur: number) => (t: number): number => (t < dur ? smooth(0, up, t) * (1 - t / dur) : 0);

/** Several people at once, each a little late. */
function choir(r: Rng, out: Buf, at: number, who: readonly SpeakerId[], segs: (r: Rng) => readonly Seg[], tune: (r: Rng) => Contour, how: Parameters<typeof speak>[4], gain = 0.5, spread = 0.05): void {
  for (const id of who) {
    const me: Speaker = { ...SPEAKERS[id], f0: SPEAKERS[id].f0 * r.range(0.95, 1.06), tract: SPEAKERS[id].tract * r.range(0.97, 1.03) };
    mixIn(out, speak(r, me, segs(r), tune(r), how), at + r.range(0, spread), gain * r.range(0.8, 1.1), 1, sr);
  }
}
const ALL: readonly SpeakerId[] = ['usta', 'abi', 'genc', 'abla', 'teyze', 'dede', 'nine', 'cocuk'];

/** What it says when it is bitten, or stuck. As ever, not one word that exists. */
export function* cry(r: Rng, i: number): Slow<Buf> {
  const kind = GIANTS[i]!, n = new Noise(r);
  if (kind === 'ferry') {
    // A horn with a hand on its mouth.
    const out = seconds(1.1, sr);
    for (const [f, g] of [[116.5, 1], [174.6, 0.8]] as const) addTone(out, 0, 1.05, (t) => f * semis(-3 * Math.exp(-t / 0.05) - 2.5 * smooth(0.7, 1.05, t)), (t) => 0.6 * g * hump(0.05, 1.05, 0.3)(t), { h2: 0.8, h3: 0.6, sr });
    addNoise(out, n, 0, 1, () => 700, 1, (t) => 0.12 * hump(0.03, 1, 0.3)(t), { sr });
    return finish(lowpass(warm(out, 1.6), 1700, sr) as Buf, sr, 0.004, 0.08);
  }
  if (kind === 'market') {
    // Three who sell the same tomatoes.
    const out = seconds(1.5, sr);
    for (const [at, id, up] of [[0, 'usta', 9], [0.3, 'teyze', 5], [0.62, 'abi', 12]] as const) {
      const back = r.chance(0.5);
      mixIn(out, speak(r, SPEAKERS[id], [s('b', 0.045), s(back ? 'a' : 'e', 0.09), s('d', 0.045), s(back ? 'a' : 'e', 0.34, 1.05), s('y', 0.08, 0.8)], [[0, up - 5], [0.13, up - 4], [0.2, up], [0.4, up + 0.6], [0.6, up - 5]], { effort: 0.85, vibrato: 0.35, lag: 0.018 }), at, 0.7, 1, sr);
      yield;
    }
    return finish(warm(out, 1) as Buf, sr, 0.002, 0.06);
  }
  if (kind === 'wedding-hall') {
    const out = seconds(1.4, sr);
    mixIn(out, trill(r, SPEAKERS.abla, 0.7), 0, 0.8, 1, sr);
    yield;
    mixIn(out, trill(r, SPEAKERS.teyze, 0.55), 0.18, 0.7, 1, sr);
    yield;
    choir(r, out, 0.72, ['usta', 'abi', 'cocuk'], () => [s('h', 0.04), s('e', 0.28, 1.1), s('y', 0.09, 0.8)], () => [[0, 3], [0.1, 8], [0.4, 2]], { effort: 0.75 }, 0.6);
    return finish(warm(out, 1.1) as Buf, sr, 0.002, 0.06);
  }
  if (kind === 'campus') {
    // Somebody turns over, and a book falls off a stomach.
    const out = seconds(1.3, sr);
    mixIn(out, speak(r, SPEAKERS.genc, [s('m', 0.24, 0.9), s('ı', 0.1, 0.7), s('m', 0.3, 0.8), s('h', 0.2, 0.6)], [[0, -3], [0.2, 1], [0.5, -2], [0.8, -6]], { effort: 0.1, breath: 0.35, lag: 0.04 }), 0, 0.9, 1, sr);
    yield;
    addNoise(out, n, 0.72, 0.2, () => 620, 0.8, (t) => 0.8 * hit(0.001, 0.025)(t), { sr });
    addTone(out, 0.72, 0.25, (t) => 105 + 90 * Math.exp(-t / 0.015), (t) => 0.8 * hit(0.002, 0.045)(t), { h2: 0.4, sr });
    for (let k = 0; k < 5; k++) addNoise(out, n, 0.8 + 0.035 * k, 0.03, () => 2300, 1, (t) => (0.18 - 0.03 * k) * hit(0.002, 0.007)(t), { sr });
    return finish(warm(out, 1) as Buf, sr, 0.003, 0.08);
  }
  if (kind === 'hamam') {
    // A brass bowl on marble, and somebody who was singing.
    const out = seconds(1.6, sr);
    for (const [m, g, tau] of [[1, 0.8, 0.4], [2.71, 0.4, 0.2], [5.1, 0.16, 0.08]] as const) addTone(out, 0, 1.5, () => 392 * m, (t) => g * hit(0.0015, tau)(t) * (1 + 0.25 * Math.sin(TAU * 5.5 * t)), { sr });
    for (let k = 1; k < 4; k++) mixIn(out, speak(r, SPEAKERS.usta, [s('h', 0.04), s('o', 0.3, 1), s('y', 0.06, 0.6)], [[0, 7], [0.15, 9], [0.4, 2]], { effort: 0.5, vibrato: 0.4 }), 0.05 + 0.19 * k, 0.75 * 0.5 ** k, 1, sr);
    return finish(warm(out, 1) as Buf, sr, 0.001, 0.12);
  }
  if (kind === 'stadium') {
    // Just past the post.
    const out = seconds(1.6, sr);
    for (let k = 0; k < 2; k++) {
      choir(r, out, 0, ALL.slice(0, 6), () => [s('u', 0.16, 0.8), s('o', 0.6, 1.1), s('h', 0.2, 0.5)], (q) => [[0, 2], [0.2, 7 + q.range(-1, 1)], [0.9, -3]], { effort: 0.7, breath: 0.2, lag: 0.04 }, 0.34, 0.16);
      yield;
    }
    addNoise(out, n, 0, 1.4, (t) => glide(700, 420, t / 1.2), 0.9, (t) => 0.22 * hump(0.1, 1.4, 0.7)(t), { sr });
    return finish(warm(out, 1.4) as Buf, sr, 0.003, 0.1);
  }
  if (kind === 'factory') {
    const out = seconds(1.1, sr);
    for (const [f, g] of [[466, 1], [587, 0.8], [698, 0.6]] as const) addTone(out, 0, 0.75, (t) => f * semis(-5 * Math.exp(-t / 0.05) - 3 * smooth(0.5, 0.75, t)) * (1 + 0.006 * n.tick()), (t) => 0.4 * g * hump(0.03, 0.75, 0.2)(t), { h2: 0.3, sr });
    addNoise(out, n, 0, 1.05, (t) => glide(3800, 2400, t), 0.6, (t) => 0.3 * hump(0.01, 1.05, 0.5)(t), { sr });
    return finish(lowpass(warm(out, 1), 6000, sr) as Buf, sr, 0.002, 0.08);
  }
  if (kind === 'ministry') {
    // It clears its throat. It is lunchtime.
    const out = seconds(1.2, sr);
    mixIn(out, speak(r, SPEAKERS.dede, [s('h', 0.06, 0.9), s('ı', 0.1, 0.9), s('_', 0.08), s('h', 0.05, 1), s('ı', 0.14, 1), s('m', 0.24, 0.9)], [[0, 2], [0.2, 0], [0.3, 3], [0.6, -4]], { effort: 0.5, rough: 0.5 }), 0, 0.9, 1, sr);
    yield;
    for (let k = 0; k < 9; k++) addNoise(out, n, 0.62 + 0.028 * k * r.range(0.8, 1.2), 0.03, () => r.range(1800, 4200), 1, (t) => 0.3 * hit(0.001, 0.008)(t), { sr });
    return finish(warm(out, 1) as Buf, sr, 0.002, 0.06);
  }
  if (kind === 'airliner') {
    // Fasten what there is to fasten.
    const out = seconds(1.6, sr);
    for (const [at, f] of [[0, 659.3], [0.32, 523.3]] as const) for (const [m, g] of [[1, 0.8], [2, 0.12], [3.01, 0.08]] as const) addTone(out, at, 1.1, () => f * m, (t) => g * hit(0.004, 0.3 / m)(t), { sr });
    addTone(out, 0.1, 1.4, (t) => glide(900, 340, t / 1.3), (t) => 0.12 * hump(0.1, 1.4, 0.6)(t), { h2: 0.3, sr });
    return finish(out, sr, 0.001, 0.15);
  }
  // The lift has arrived, on what used to be the thirtieth floor.
  const out = seconds(1.5, sr);
  for (const [m, g, tau] of [[1, 0.7, 0.3], [2.4, 0.2, 0.12]] as const) addTone(out, 0, 1.2, () => 1046.5 * m, (t) => g * hit(0.001, tau)(t), { sr });
  addTone(out, 0.2, 0.8, (t) => 180 * semis(-7 * smooth(0, 0.7, t)), (t) => 0.4 * hump(0.08, 0.8, 0.2)(t), { h2: 0.7, h3: 0.5, sr });
  addTone(out, 1, 0.35, (t) => 72 + 60 * Math.exp(-t / 0.02), (t) => 0.8 * hit(0.003, 0.07)(t), { h2: 0.4, sr });
  return finish(lowpass(warm(out, 1), 5500, sr) as Buf, sr, 0.001, 0.08);
}

// The bus

/** All of it is in. A swallow that begins at the lips and arrives a street further down; then the belly says thank you, very low. */
export function* maw(r: Rng, i: number): Slow<Buf> {
  const out = seconds(1.7, sr), n = new Noise(r), k = [1, 0.92, 1.07][i % 3]!;
  addTone(out, 0, 0.3, (t) => k * glide(330, 92, (t / 0.2) ** 0.8), (t) => 0.95 * hump(0.012, 0.28, 0.1)(t), { h2: 0.5, h3: 0.2, sr });
  addNoise(out, n, 0, 0.3, (t) => k * glide(1500, 330, t / 0.22), 1.2, (t) => 0.6 * hump(0.01, 0.28, 0.12)(t), { sr });
  yield;
  // Down it goes: four rings of the throat, each deeper.
  for (let j = 0; j < 4; j++) addTone(out, 0.24 + 0.1 * j, 0.2, (t) => k * (150 - 22 * j) * semis(-7 * smooth(0, 0.12, t)), (t) => (0.75 - 0.1 * j) * hit(0.012, 0.04)(t), { h2: 0.5, sr });
  addTone(out, 0.66, 0.5, (t) => k * (46 + 70 * Math.exp(-t / 0.04)), (t) => hit(0.004, 0.13)(t), { h2: 0.6, h3: 0.35, sr });
  yield;
  // "Mmmb."
  const lips = new Svf(260, 2, sr), flap = r.range(27, 32);
  let ph = 0;
  for (let j = Math.round(0.96 * sr); j < out.length; j++) {
    const t = j / sr - 0.96;
    ph += (k * flap * (1 - 0.4 * t)) / sr;
    if (ph >= 1) ph -= 1;
    out[j]! += 2.4 * lips.tick((ph < 0.45 ? Math.sin((Math.PI * ph) / 0.45) : 0) * (0.8 + 0.5 * n.tick())) * hump(0.04, 0.6, 0.3)(t);
  }
  return finish(warm(out, 1.4) as Buf, sr, 0.001, 0.08);
}

/**
 * The biggest sigh there is: a district has been sat on, strapped, and put on the shelf, and fifty thousand people and one bus let their shoulders drop.
 * Both sides breathe a little apart, so that one stands in it.
 */
export function* exhale(r: Rng, i: number): Slow<[Buf, Buf]> {
  const dur = i ? 3.7 : 3.2, sides: Buf[] = [];
  for (const side of [0, 1]) {
    const out = seconds(dur + 0.2, sr), n = new Noise(r), w = new Wander(n, 3, sr), env = (t: number): number => smooth(0, 0.16, t) * Math.exp((-2 * t) / dur) * (1 - smooth(dur - 0.8, dur, t));
    const a = new Svf(600, 2.2, sr), b = new Svf(1000, 2.6, sr), c = new Svf(2300, 1.2, sr), lp = new Lp1(3400, sr), f0 = 86 * (side ? 1.004 : 0.997);
    let ph = r.next();
    for (let j = 0; j < out.length; j++) {
      const t = j / sr, x = clamp(t / dur);
      if ((j & 31) === 0) (a.set(lerp(720, 330, x ** 0.8), 2.2), b.set(lerp(1180, 640, x ** 0.8), 2.6));
      ph += (f0 * semis(4 * Math.exp(-t / 0.12) - 9 * x ** 0.7) * (1 + 0.012 * w.tick())) / sr;
      if (ph >= 1) ph -= 1;
      const v = (Math.exp(5 * (Math.cos(TAU * ph) - 1)) - 0.2) * 1.2 * Math.exp(-t / (dur * 0.35)) + 0.95 * n.tick() * lerp(0.6, 1, x);
      out[j] = 1.8 * lp.tick(a.tick(v) + 0.8 * b.tick(v) + 0.35 * c.tick(v)) * env(t);
      if ((j & PIECE) === PIECE) yield;
    }
    // The people in it, each with their own shoulders.
    for (const id of side ? (['usta', 'abla', 'cocuk'] as const) : (['abi', 'teyze', 'dede'] as const)) {
      mixIn(out, REACTIONS.sigh(r, SPEAKERS[id]), r.range(0.1, 0.75), 0.24, r.range(0.9, 1.05), sr);
      yield;
    }
    // The straps go slack, and the axles come up.
    addTone(out, 0, 0.6, (t) => glide(230, 62, t / 0.5) * (1 + 0.03 * Math.sin(TAU * 27 * t)), (t) => 0.65 * hit(0.005, 0.12)(t), { h2: 0.5, h3: 0.3, sr });
    for (let k = 0; k < 4; k++) addTone(out, 0.5 + 0.23 * k, 0.26, (t) => 60 + 22 * Math.sin((Math.PI * t) / 0.26), (t) => (0.24 - 0.05 * k) * hump(0.06, 0.26, 0.12)(t), { h2: 0.6, sr });
    sides.push(finish(warm(out, 1.3) as Buf, sr, 0.001, 0.2));
    yield;
  }
  const len = Math.max(sides[0]!.length, sides[1]!.length);
  return sides.map((x) => {
    const y = new Float32Array(len);
    y.set(x);
    return y;
  }) as [Buf, Buf];
}

/** Stuck: it goes half a hand further, and then the door frame, the building and the axle all say "eeeugh" on three notes. */
export function* wedge(r: Rng, i: number): Slow<Buf> {
  const out = seconds(1.25, sr), n = new Noise(r), k = i ? 0.92 : 1.05;
  addTone(out, 0, 0.35, (t) => k * (70 + 130 * Math.exp(-t / 0.02)), (t) => hit(0.002, 0.08)(t), { h2: 0.5, h3: 0.3, sr });
  addNoise(out, n, 0, 0.12, () => 900 * k, 0.8, (t) => 0.7 * hit(0.001, 0.02)(t), { sr });
  yield;
  for (const [at, f, d] of [[0.09, 148, 0.8], [0.16, 226, 0.75], [0.24, 341, 0.65]] as const) {
    const rub = r.range(24, 33);
    addTone(out, at, d, (t) => k * f * semis(5 * smooth(0, d * 0.55, t) - 2 * smooth(d * 0.6, d, t)) * (1 + 0.03 * Math.sin(TAU * rub * t)), (t) => 0.42 * hump(0.03, d, 0.2)(t) * (0.55 + 0.45 * Math.abs(Math.sin(Math.PI * rub * t))), { h2: 0.55, h3: 0.4, sr });
    yield;
  }
  return finish(lowpass(warm(out, 1.4), 3600, sr) as Buf, sr, 0.0008, 0.06);
}

/** Free: a cork the size of a building. */
export function uncork(r: Rng, i: number): Buf {
  const out = seconds(0.8, sr), n = new Noise(r), k = i ? 0.9 : 1;
  addTone(out, 0, 0.3, (t) => k * 190 * (0.45 + 1.15 * (1 - Math.exp(-t / 0.022))), (t) => 0.95 * hit(0.002, 0.05)(t), { h2: 0.35, h3: 0.12, sr });
  addTone(out, 0, 0.5, (t) => k * (54 + 90 * Math.exp(-t / 0.03)), (t) => 0.8 * hit(0.003, 0.1)(t), { h2: 0.5, sr });
  addNoise(out, n, 0, 0.1, (t) => glide(900, 2400, t / 0.05), 1.1, (t) => 0.6 * hit(0.001, 0.014)(t), { sr });
  addTone(out, 0.03, 0.65, (t) => k * 305 * (1 + 0.05 * Math.exp(-t / 0.15) * Math.sin(TAU * 11 * t)), (t) => 0.24 * hit(0.02, 0.14)(t), { h2: 0.2, sr });
  addTone(out, 0.17, 0.1, (t) => k * (500 + 4200 * t), (t) => 0.3 * hit(0.006, 0.022)(t), { h2: 0.15, sr });
  return finish(warm(out, 1.25) as Buf, sr, 0.0005, 0.1);
}

/** A district comes out again, all at once: air, awnings, and one long wet vowel. */
export function* spit(r: Rng): Slow<Buf> {
  const out = seconds(1.5, sr), n = new Noise(r), flap = new Wander(n, 9, sr), a = new Svf(300, 1.6, sr), b = new Svf(900, 1.8, sr), c = new Svf(2200, 1.2, sr);
  let ph = 0;
  for (let j = 0; j < out.length; j++) {
    const t = j / sr, x = clamp(t / 1.2);
    if ((j & 31) === 0) (a.set(lerp(260, 620, smooth(0, 0.3, x)) * (1 - 0.4 * x), 1.6), b.set(glide(700, 1500, x), 1.8));
    ph += (lerp(24, 58, x) * (1 + 0.2 * flap.tick())) / sr;
    if (ph >= 1) ph -= 1;
    const g = ph < 0.5 ? Math.sin((Math.PI * ph) / 0.5) : 0.1, v = (0.45 + g) * n.tick() + 0.7 * g;
    out[j] = (1.3 * a.tick(v) + b.tick(v) + 0.5 * c.tick(v)) * hump(0.02, 1.25, 0.6)(t);
    if ((j & PIECE) === PIECE) yield;
  }
  addTone(out, 0, 0.5, (t) => 60 + 190 * Math.exp(-t / 0.04), (t) => hit(0.002, 0.1)(t), { h2: 0.4, h3: 0.2, sr });
  return finish(warm(out, 1.7) as Buf, sr, 0.0008, 0.1);
}

/** The iron shutter in front of a whole quarter comes down: slats, faster and faster, and it has been bolted. Somebody has left. */
export function* shutter(r: Rng, i: number): Slow<Buf> {
  const d = i ? 1.25 : 1, out = seconds(d + 0.6, sr), tin = new Modes([[330, 0.02, 0.8], [610, 0.018, 0.8], [1080, 0.014, 0.5], [1900, 0.009, 0.3]].map(([f, tau, gain]) => ({ f: f! * r.range(0.95, 1.05), tau: tau!, gain: gain! })), sr), n = new Noise(r);
  let ph = 0.99;
  for (let j = 0; j < d * sr; j++) {
    const t = j / sr;
    ph += lerp(11, 46, (t / d) ** 1.2) / sr;
    let x = 0.02 * n.tick();
    if (ph >= 1) (ph -= 1), (x = (0.7 + 0.35 * n.tick()) * lerp(0.6, 1, t / d));
    out[j] = 2 * tin.tick(x);
    if ((j & PIECE) === PIECE) yield;
  }
  addTone(out, d, 0.4, (t) => 88 + 90 * Math.exp(-t / 0.018), (t) => hit(0.002, 0.07)(t), { h2: 0.5, h3: 0.3, sr });
  addNoise(out, n, d, 0.2, () => 1000, 0.8, (t) => 0.6 * hit(0.001, 0.03)(t), { sr });
  addNoise(out, n, d + 0.27, 0.06, () => 1700, 2, (t) => 0.4 * hit(0.0006, 0.007)(t), { sr });
  return finish(lowpass(warm(out, 1.1), 5000, sr) as Buf, sr, 0.0008, 0.06);
}

// The ten rules

/** A hundred tea glasses, saucers and spoons that roll along a deck, as a loop. */
export function* tray(r: Rng): Slow<Buf> {
  const len = 3, out = seconds(len, sr), one = seconds(0.22, sr), n = new Noise(r);
  // Rolling: a glass is not quite round, and says so with every turn.
  for (const [f, turns] of [[1180, 17], [1510, 23], [1870, 29]] as const) {
    const m = new Modes([{ f, tau: 0.03, gain: 0.5 }, { f: f * 2.63, tau: 0.014, gain: 0.25 }], sr);
    for (let j = -2400; j < out.length; j++) {
      const p = ((((j / out.length) * turns) % 1) + 1) % 1, y = m.tick(0.3 * n.tick() * Math.exp(-p * 7));
      if (j >= 0) out[j]! += y;
      if ((j & PIECE) === PIECE) yield;
    }
  }
  for (let k = 0; k < 13; k++) {
    one.fill(0);
    clinkInto(one, 0, r.range(1500, 3100), r.range(0.2, 0.5));
    mixIn(out, one, r.range(0, len), 1, 1, sr, true);
  }
  yield;
  return out;
}
function clinkInto(out: Float32Array, at: number, f: number, g: number): void {
  for (const [m, a, tau] of [[1, 0.8, 0.05], [2.32, 0.5, 0.03], [4.1, 0.2, 0.014]] as const) if (f * m < sr * 0.42) addTone(out, at, 0.2, () => f * m, (t) => g * a * hit(0.0006, tau)(t), { sr });
}
/** They have arrived at the other side. */
export function clinks(r: Rng, i: number): Buf {
  const out = seconds(0.6, sr), n = new Noise(r), k = 5 + 2 * (i % 3);
  for (let j = 0; j < k; j++) clinkInto(out, 0.012 * j * r.range(0.6, 1.4) + (j > 3 ? 0.05 * (j - 3) : 0), r.range(1350, 2900), 0.75 * (1 - 0.6 * (j / k)));
  addTone(out, 0, 0.2, (t) => 190 + 90 * Math.exp(-t / 0.01), (t) => 0.4 * hit(0.001, 0.03)(t), { h2: 0.4, sr });
  addNoise(out, n, 0, 0.05, () => 1500, 1, (t) => 0.3 * hit(0.001, 0.01)(t), { sr });
  return finish(out, sr, 0.0005, 0.05);
}

/** A carpet. 0: it is thrown and runs out along the ground, "frrrrp". 1: somebody pulls it away again, and who stands on it sits. */
export function carpet(r: Rng, i: number): Buf {
  const back = i === 1, d = back ? 0.26 : 0.4, out = seconds(d + 0.45, sr), n = new Noise(r);
  const f = (t: number): number => (back ? glide(2600, 700, t / d) : glide(520, 2300, (t / d) ** 0.8));
  addNoise(out, n, 0, d, f, 1.5, (t) => 0.8 * hump(0.012, d, 0.07)(t) * (0.55 + 0.45 * Math.sin(TAU * lerp(back ? 62 : 24, back ? 30 : 58, t / d) * t)), { sr });
  addTone(out, 0, d, (t) => f(t) * 0.26, (t) => 0.28 * hump(0.02, d, 0.08)(t), { h2: 0.4, sr });
  const end = back ? d + 0.1 : d;
  addTone(out, end, 0.3, (t) => (back ? 78 : 130) + 130 * Math.exp(-t / 0.02), (t) => (back ? 1 : 0.5) * hit(0.002, back ? 0.06 : 0.03)(t), { h2: 0.4, h3: 0.2, sr });
  addNoise(out, n, end, 0.15, () => 800, 0.8, (t) => (back ? 0.6 : 0.4) * hit(0.0015, 0.024)(t), { kind: 'lp', sr });
  return finish(warm(out, 1.1) as Buf, sr, 0.001, 0.05);
}

/** Two hundred people who are not to wake a third hundred, as a loop: whispering, with no voice in it. */
export function* whisper(r: Rng): Slow<Buf> {
  const len = 5, out = seconds(len, sr);
  for (let k = 0; k < 26; k++) {
    const segs: Seg[] = [], me: Speaker = { ...SPEAKERS[r.pick(ALL)], breath: 1 };
    for (let j = 0, m = 3 + r.int(4); j < m; j++) segs.push(s(r.pick(['ş', 's', 't', 'f', 'h', 'p', 'k'] as const), r.range(0.05, 0.1), 0.75), s('h', r.range(0.06, 0.12), r.range(0.5, 0.95)));
    mixIn(out, finish(speak(r, me, segs, [[0, 0]], { effort: 0.1, breath: 0.5, lag: 0.03 }), sr, 0.01, 0.03), r.range(0, len), r.range(0.4, 0.9), 1, sr, true);
    if (k % 2) yield;
  }
  return out;
}
/** "Şşşt!" One, or several who shush each other. */
export function shush(r: Rng, i: number): Buf {
  const out = seconds(1.05, sr), many = i % 2 ? 4 : 1;
  for (let k = 0; k < many; k++) {
    const d = r.range(0.24, 0.42);
    mixIn(out, speak(r, { ...SPEAKERS[r.pick(ALL)], tract: r.range(0.95, 1.2) }, [s('ş', d, 1.2), s('t', 0.09, 1)], [[0, 0]], { effort: 0.3, breath: 0.2 }), k * r.range(0.09, 0.17), 1 - 0.12 * k, 1, sr);
  }
  return finish(out, sr, 0.004, 0.03);
}
/** They are awake. All of them, and it is an exam: air goes in, as much as there is. */
export function* horror(r: Rng, i: number): Slow<Buf> {
  const out = seconds(1.7, sr), n = new Noise(r);
  addNoise(out, n, 0, 0.42, (t) => glide(900, 2700, t / 0.4), 1.2, (t) => 0.7 * smooth(0, 0.05, t) * smooth(0.42, 0.34, t), { sr });
  choir(r, out, 0.01, i ? ['genc', 'abla', 'cocuk', 'abi'] : ['abla', 'genc', 'teyze', 'dede'], (q) => [s('h', 0.2, 1), s('i', q.range(0.12, 0.2), 0.8)], (q) => [[0, 4], [0.2, 10], [0.45, 15 + q.range(-1, 2)]], { effort: 0.5, breath: 0.5 }, 0.5, 0.05);
  yield;
  choir(r, out, 0.5, ALL, (q) => [s('a', q.range(0.32, 0.5), 1), s('h', 0.12, 0.6)], (q) => [[0, 5 + q.range(-1, 2)], [0.15, 9], [0.55, -1]], { effort: 0.7, vibrato: 0.5 }, 0.3, 0.14);
  return finish(warm(out, 1.2) as Buf, sr, 0.003, 0.08);
}
export function yawn(r: Rng, i: number): Buf {
  const me = SPEAKERS[i ? 'abla' : 'genc'];
  return finish(speak(r, me, [s('h', 0.35, 0.6), s('a', 0.5, 0.75), s('o', 0.35, 0.6), s('m', 0.16, 0.5), s('h', 0.2, 0.4)], [[0, 2], [0.45, 7], [0.9, 2], [1.4, -6]], { effort: 0.05, breath: 0.45, lag: 0.09, vibrato: 0.15 }), sr, 0.012, 0.1);
}

/** A wet hand on marble and olive soap, as a loop at about 500 Hz: it squeaks because it cannot hold. */
export function* lather(r: Rng): Slow<Buf> {
  const fade = 0.35, out = seconds(2.5 + fade, sr), n = new Noise(r), w = new Wander(n, 4, sr), q = new Wander(n, 14, sr), body = new Svf(1500, 1.2, sr), wet = new Svf(850, 2, sr);
  let ph = 0, foam = 0;
  for (let j = 0; j < out.length; j++) {
    const a = w.tick(), b = q.tick();
    ph += (500 * 2 ** (0.16 * a + 0.1 * b)) / sr;
    if (ph >= 1) ph -= 1;
    const v = Math.tanh(1.6 * Math.sin(TAU * ph) + 0.8 * Math.sin(TAU * 2 * ph + a)) * smooth(-0.5, 0.2, b + 0.6 * a);
    foam = foam * 0.996 + (n.tick() > 0.9988 ? 1 : 0);
    out[j] = 0.5 * v + 0.7 * body.tick(v) + 0.8 * wet.tick(n.tick() * (0.2 + foam));
    if ((j & PIECE) === PIECE) yield;
  }
  yield;
  return loopify(lowpass(out, 4200, sr) as Buf, fade, sr);
}
/** 0: it slips out of the hand, "fwip", and is in the basin. 1: a drop from the dome. 2: it holds: "gık". */
export function plop(r: Rng, i: number): Buf {
  const out = seconds(0.9, sr), n = new Noise(r), k = r.range(0.95, 1.05);
  if (i === 0) {
    addTone(out, 0, 0.17, (t) => k * glide(620, 2100, (t / 0.15) ** 1.4), (t) => 0.6 * hump(0.006, 0.16, 0.05)(t), { h2: 0.25, sr });
    addNoise(out, n, 0, 0.17, (t) => glide(900, 3200, t / 0.15), 1.3, (t) => 0.4 * hump(0.006, 0.16, 0.06)(t), { sr });
    addTone(out, 0.3, 0.16, (t) => k * glide(210, 640, (t / 0.1) ** 1.6), (t) => 0.95 * hit(0.004, 0.034)(t), { h2: 0.3, sr });
    addNoise(out, n, 0.31, 0.4, (t) => glide(2600, 900, t / 0.3), 0.8, (t) => 0.4 * hit(0.008, 0.07)(t), { sr });
  } else if (i === 1) {
    for (let e = 0; e < 4; e++) addTone(out, 0.17 * e, 0.08, (t) => k * (760 + 6400 * t), (t) => 0.8 * 0.42 ** e * hit(0.003, 0.016)(t), { h2: 0.12, sr });
  } else {
    addTone(out, 0, 0.1, (t) => k * glide(1500, 2100, t / 0.07), (t) => 0.5 * hump(0.004, 0.08, 0.02)(t), { h2: 0.4, h3: 0.2, sr });
    addTone(out, 0.075, 0.25, (t) => k * (150 + 120 * Math.exp(-t / 0.012)), (t) => 0.95 * hit(0.0015, 0.045)(t), { h2: 0.4, sr });
    addNoise(out, n, 0.075, 0.08, () => 1300, 1, (t) => 0.5 * hit(0.0008, 0.012)(t), { sr });
  }
  return finish(warm(out, 1.1) as Buf, sr, 0.0008, 0.06);
}

/** The terraces, as a loop: a vowel with sixty thousand mouths. It has no words and no gaps; how it moves is the loop's affair. */
export function* roar(r: Rng): Slow<Buf> {
  const fade = 0.6, out = seconds(4 + fade, sr), n = new Noise(r), a = new Svf(480, 2.4, sr), b = new Svf(900, 2.6, sr), c = new Svf(2400, 1.4, sr), w = new Wander(n, 2.3, sr);
  const men = [98, 104, 117, 131, 139, 147, 165, 196, 208, 233].map((f) => ({ f: f * r.range(0.98, 1.02), ph: r.next(), w: new Wander(n, r.range(2, 5), sr) }));
  for (let j = 0; j < out.length; j++) {
    let v = 0.75 * n.tick();
    for (const m of men) {
      m.ph += (m.f * (1 + 0.05 * m.w.tick())) / sr;
      if (m.ph >= 1) m.ph -= 1;
      v += 0.3 * ((1 - m.ph) ** 6 - 0.14);
    }
    out[j] = (1.4 * a.tick(v) + b.tick(v) + 0.4 * c.tick(v)) * (0.85 + 0.15 * w.tick());
    if ((j & PIECE) === PIECE) yield;
  }
  yield;
  return loopify(warm(out, 1) as Buf, fade, sr);
}
/** 0: the wave has come round, and breaks over the door: "OLEE!" 1: it has not. */
export function* terrace(r: Rng, i: number): Slow<Buf> {
  const out = seconds(1.8, sr), n = new Noise(r);
  for (let k = 0; k < 3; k++) {
    choir(r, out, 0, ALL.slice(0, 7), (q) => (i ? [s('a', 0.25, 1), s('o', q.range(0.5, 0.7), 0.8), s('h', 0.2, 0.5)] : [s('o', 0.13, 1), s('l', 0.05, 0.8), s('e', q.range(0.6, 0.8), 1.15), s('h', 0.2, 0.5)]),
      (q) => (i ? [[0, 5 + q.range(-1, 1)], [0.3, 2], [1, -7]] : [[0, 4], [0.13, 5], [0.24, 10 + q.range(-1, 1)], [0.7, 9], [1.1, 1]]), { effort: i ? 0.45 : 0.85, breath: 0.15, lag: 0.02 }, 0.26, i ? 0.2 : 0.07);
    yield;
  }
  addNoise(out, n, 0, 1.7, () => (i ? 500 : 1100), 0.8, (t) => (i ? 0.14 : 0.24) * hump(0.05, 1.7, 1)(t), { sr });
  return finish(warm(out, 1.5) as Buf, sr, 0.003, 0.12);
}

/** The clock over the gate: 0 tick, 1 tock. A wooden case of three metres. */
export function clock(r: Rng, i: number): Buf {
  const out = seconds(0.22, sr), n = new Noise(r), k = (i ? 0.78 : 1) * r.range(0.99, 1.01);
  const m = new Modes([{ f: 640 * k, tau: 0.022, gain: 0.9 }, { f: 1290 * k, tau: 0.014, gain: 0.6 }, { f: 2350 * k, tau: 0.007, gain: 0.35 }], sr);
  for (let j = 0; j < out.length; j++) out[j] = m.tick(j < 40 ? n.tick() * hit(0.0003, 0.0007)(j / sr) : 0);
  return finish(out, sr, 0.0004, 0.03);
}
/** The end of a shift, on three pipes. 0: nobody goes home, and it runs out of steam over that. 1: some. 2: everybody. */
export function* steam(r: Rng, i: number): Slow<Buf> {
  const d = [0.7, 0.95, 1.5][i]!, out = seconds(d + 0.5, sr), n = new Noise(r), w = new Wander(n, 11, sr), pipes = [440, 554.4, 659.3, 880].slice(0, i + 2);
  for (const [k, f] of pipes.entries()) {
    addTone(out, 0.012 * k, d, (t) => f * semis(-7 * Math.exp(-t / 0.045) - (i === 0 ? 9 * smooth(0.12, d, t) : 2.5 * smooth(d - 0.2, d, t))) * (1 + 0.006 * w.tick()), (t) => (0.55 / (1 + 0.2 * k)) * hump(0.03, d, i ? 0.16 : 0.5)(t), { h2: 0.35, h3: 0.12, sr });
    yield;
  }
  addNoise(out, n, 0, d + 0.45, (t) => glide(2600, 1700, t / d), 0.7, (t) => (i ? 0.3 : 0.45) * hump(0.008, d + 0.45, 0.45)(t), { sr });
  return finish(lowpass(warm(out, 1.1), 6000, sr) as Buf, sr, 0.002, 0.08);
}
/** One more crate on the pile. */
export function crate(r: Rng, i: number): Buf {
  const out = seconds(0.4, sr), n = new Noise(r), k = [1, 1.08, 0.93][i % 3]!;
  const m = new Modes([[195, 0.03, 1], [330, 0.028, 0.8], [545, 0.02, 0.6], [980, 0.012, 0.4]].map(([f, tau, gain]) => ({ f: f! * k, tau: tau!, gain: gain! })), sr), jolt = Math.round(r.range(0.055, 0.075) * sr);
  for (let j = 0; j < out.length; j++) out[j] = 2 * m.tick((j < 60 ? n.tick() + 0.8 : 0) * 0.5 + (j >= jolt && j < jolt + 40 ? 0.3 * n.tick() + 0.15 : 0));
  addTone(out, 0, 0.2, (t) => k * (95 + 90 * Math.exp(-t / 0.014)), (t) => 0.7 * hit(0.002, 0.035)(t), { h2: 0.4, sr });
  return finish(warm(out, 1.1) as Buf, sr, 0.0005, 0.03);
}

/** A rubber stamp the size of a door on a form the size of a square. 0..2: full of ink, "GÜMP". 3, 4: dry; it squeaks, and nothing is approved. */
export function stamp(r: Rng, i: number): Buf {
  const out = seconds(0.55, sr), n = new Noise(r), k = r.range(0.96, 1.04);
  if (i < 3) {
    addTone(out, 0, 0.35, (t) => k * (82 + 170 * Math.exp(-t / 0.014)), (t) => hit(0.0015, 0.065)(t), { h2: 0.4, h3: 0.25, sr });
    addNoise(out, n, 0, 0.1, (t) => k * glide(2100, 700, t / 0.03), 0.9, (t) => 0.8 * hit(0.0007, 0.014)(t), { sr });
    // Off the paper again, wet.
    addTone(out, 0.13, 0.07, (t) => k * (360 + 3600 * t), (t) => 0.32 * hit(0.004, 0.014)(t), { h2: 0.2, sr });
    addNoise(out, n, 0.125, 0.06, () => 2400, 1.4, (t) => 0.24 * hit(0.003, 0.012)(t), { sr });
  } else {
    addNoise(out, n, 0, 0.04, () => 1500 * k, 1.4, (t) => 0.7 * hit(0.0006, 0.007)(t), { sr });
    addTone(out, 0, 0.08, () => 310 * k, (t) => 0.5 * hit(0.001, 0.014)(t), { h2: 0.4, sr });
    addTone(out, 0.06, 0.2, (t) => k * (900 + 340 * Math.sin((Math.PI * t) / 0.2)), (t) => 0.4 * hump(0.02, 0.2, 0.06)(t) * (0.6 + 0.4 * Math.sin(TAU * 48 * t)), { h2: 0.5, h3: 0.3, sr });
  }
  return finish(warm(out, 1.2) as Buf, sr, 0.0005, 0.04);
}
/** Forms: a pile that slides, a page that is turned, one that is torn off a pad. */
export function paper(r: Rng, i: number): Buf {
  const d = [0.5, 0.26, 0.34][i % 3]!, out = seconds(d + 0.06, sr), n = new Noise(r);
  for (let t = 0; t < d; t += r.range(0.005, 0.022)) addNoise(out, n, t, 0.02, () => r.range(1500, 4300), 1.2, (u) => (0.3 + 0.5 * r.next()) * Math.sin((Math.PI * (t + 0.02)) / (d + 0.03)) * hit(0.0008, 0.004)(u), { sr });
  addNoise(out, n, 0, d, (t) => glide(1100, 2700, t / d), 0.8, (t) => 0.3 * hump(0.02, d, 0.09)(t), { sr });
  return finish(out, sr, 0.001, 0.03);
}

/** A sleeve of air through a very large pipe, as a loop: somewhere an engine is still on the time of another country. */
export function* turbine(r: Rng): Slow<Buf> {
  const fade = 0.5, out = seconds(3 + fade, sr), n = new Noise(r), a = new Svf(640, 1.4, sr), b = new Svf(1750, 5, sr), w = new Wander(n, 2, sr);
  let p = 0, q = 0;
  for (let j = 0; j < out.length; j++) {
    const k = 1 + 0.004 * w.tick(), x = n.tick();
    (p += (587.3 * k) / sr), (q += (1318 * k) / sr);
    out[j] = 0.9 * a.tick(x) + 0.4 * b.tick(x) + 0.12 * Math.sin(TAU * p) + 0.05 * Math.sin(TAU * q);
    if ((j & PIECE) === PIECE) yield;
  }
  yield;
  return loopify(out, fade, sr);
}
/** One soft stroke at D5, for a pulse: a felt mallet on a bar of wood. Two of them a little apart are two; together they are one. */
export function pulse(r: Rng): Buf {
  const f = 587.33, out = seconds(0.55, sr), n = new Noise(r);
  for (const [m, g, tau] of [[0.5, 0.35, 0.13], [1, 0.8, 0.1], [3.93, 0.16, 0.02]] as const) addTone(out, 0, 0.5, () => f * m, (t) => g * hit(0.0025, tau)(t), { sr });
  addNoise(out, n, 0, 0.03, () => 900, 1, (t) => 0.2 * hit(0.001, 0.006)(t), { sr });
  return finish(out, sr, 0.0008, 0.06);
}
/** The board with the departures: one row of flaps turns over. */
export function flaps(r: Rng, i: number): Buf {
  const k = [9, 13, 18][i % 3]!, out = seconds(0.03 * k + 0.12, sr), n = new Noise(r);
  for (let j = 0, t = 0; j < k; j++, t += r.range(0.018, 0.034)) addNoise(out, n, t, 0.03, () => r.range(1300, 2400), 1.5, (u) => (0.5 + 0.4 * r.next()) * hit(0.0005, 0.005)(u), { sr });
  return finish(out, sr, 0.0005, 0.03);
}

/** One storey is pushed into the next: a chord of an accordion at A4 that is sat on. */
export function* storey(r: Rng, i: number): Slow<Buf> {
  const out = seconds(0.62, sr), n = new Noise(r), a = new Svf(750, 1, sr), lp = new Lp1(3800, sr);
  for (const [f, g] of [[440, 1], [443.4, 0.8], [220, 0.6], [659.3, i ? 0.35 : 0.2]] as const) {
    let ph = r.next();
    for (let j = 0; j < 0.5 * sr; j++) {
      const t = j / sr;
      ph += (f * semis(-1.3 * Math.exp(-t / 0.014) - 1.2 * smooth(0.25, 0.5, t))) / sr;
      if (ph >= 1) ph -= 1;
      out[j]! += g * (Math.exp(7 * (Math.cos(TAU * ph) - 1)) - 0.16) * hit(0.008, 0.12)(t);
    }
    yield;
  }
  for (let j = 0; j < out.length; j++) out[j] = lp.tick(0.6 * out[j]! + 0.8 * a.tick(out[j]!));
  // The bellows, and the floor on the floor below.
  addNoise(out, n, 0, 0.3, (t) => glide(1500, 600, t / 0.2), 0.9, (t) => 0.3 * hump(0.01, 0.28, 0.15)(t), { sr });
  addTone(out, 0.06, 0.2, (t) => 110 + 90 * Math.exp(-t / 0.014), (t) => 0.7 * hit(0.002, 0.034)(t), { h2: 0.4, sr });
  return finish(warm(out, 1.1) as Buf, sr, 0.001, 0.05);
}
/** Out of breath: air leaves by every window. */
export function bellows(r: Rng): Buf {
  const out = seconds(0.75, sr), n = new Noise(r);
  addNoise(out, n, 0, 0.7, (t) => glide(1300, 480, t / 0.6), 1.1, (t) => 0.7 * hump(0.03, 0.7, 0.5)(t), { sr });
  for (const f of [233, 277, 311]) addTone(out, 0, 0.6, (t) => f * semis(-4 * (t / 0.6)), (t) => 0.17 * hump(0.03, 0.6, 0.4)(t), { h2: 0.5, h3: 0.4, sr });
  return finish(warm(out, 1) as Buf, sr, 0.002, 0.08);
}

// What the garage has for it

/** The crane: the winch turns up, the rope sings, and it lets go. */
export function* winch(r: Rng): Slow<Buf> {
  const d = 1.05, out = seconds(d + 0.4, sr), n = new Noise(r), box = new Svf(520, 1.2, sr);
  let ph = 0;
  for (let j = 0; j < d * sr; j++) {
    const t = j / sr;
    ph += lerp(28, 74, smooth(0, 0.8, t)) / sr;
    if (ph >= 1) ph -= 1;
    const v = (1 - ph) ** 3 - 0.25 + 0.2 * n.tick();
    out[j] = (0.6 * v + box.tick(v)) * hump(0.03, d, 0.1)(t);
    if ((j & PIECE) === PIECE) yield;
  }
  addTone(out, 0.1, d - 0.1, (t) => glide(330, 700, t / d) * (1 + 0.012 * Math.sin(TAU * 21 * t)), (t) => 0.2 * hump(0.2, d - 0.1, 0.1)(t), { h2: 0.3, sr });
  addTone(out, d, 0.3, (t) => 95 + 120 * Math.exp(-t / 0.014), (t) => 0.9 * hit(0.002, 0.05)(t), { h2: 0.4, sr });
  return finish(lowpass(warm(out, 1.1), 4200, sr) as Buf, sr, 0.002, 0.05);
}
/** A wrecking ball in a woollen cover. */
export function ball(r: Rng, i: number): Buf {
  const out = seconds(0.9, sr), n = new Noise(r), k = i ? 0.93 : 1.04;
  addTone(out, 0, 0.6, (t) => k * (50 + 130 * Math.exp(-t / 0.03)), (t) => hit(0.003, 0.13)(t), { h2: 0.5, h3: 0.3, sr });
  addNoise(out, n, 0, 0.3, (t) => glide(1100, 260, t / 0.12), 0.8, (t) => 0.8 * hit(0.002, 0.05)(t), { kind: 'lp', sr });
  addTone(out, 0.02, 0.8, (t) => k * 208 * (1 + 0.05 * Math.sin(TAU * 7 * t)), (t) => 0.3 * hit(0.01, 0.16)(t), { h2: 0.3, sr });
  return finish(warm(out, 1.4) as Buf, sr, 0.0008, 0.1);
}
/** Four sails go by, and the bus is wound a little tighter round what it has. */
export function mill(r: Rng): Buf {
  const out = seconds(1.5, sr), n = new Noise(r);
  for (let k = 0; k < 4; k++) {
    addNoise(out, n, 0.32 * k, 0.4, (t) => glide(420, 1000, Math.sin((Math.PI * t) / 0.4)), 1.3, (t) => (0.8 - 0.12 * k) * Math.sin(Math.PI * clamp(t / 0.4)) ** 2, { sr });
    addTone(out, 0.32 * k + 0.05, 0.2, (t) => 240 + 40 * k + 300 * t, (t) => 0.16 * hump(0.05, 0.2, 0.08)(t), { h2: 0.6, h3: 0.4, sr });
  }
  return finish(out, sr, 0.012, 0.08);
}
/** A rope as thick as a leg takes the strain. */
export function hawser(r: Rng): Buf {
  const out = seconds(1, sr), n = new Noise(r);
  let t = 0;
  for (let k = 0; t < 0.75; k++, t += lerp(0.085, 0.03, t / 0.75) * r.range(0.8, 1.2)) {
    const f = lerp(260, 520, t / 0.75) * r.range(0.9, 1.1);
    addTone(out, t, 0.07, (u) => f * (1 + 2 * u), (u) => 0.6 * hit(0.002, 0.016)(u), { h2: 0.6, h3: 0.4, sr });
    addNoise(out, n, t, 0.04, () => f * 3, 1.5, (u) => 0.4 * hit(0.001, 0.008)(u), { sr });
  }
  addTone(out, 0.78, 0.2, (u) => 180 + 160 * Math.exp(-u / 0.02), (u) => 0.8 * hit(0.002, 0.04)(u), { h2: 0.4, sr });
  return finish(warm(out, 1.1) as Buf, sr, 0.0008, 0.05);
}
/** FOOMP. It was only meant to be a precaution. */
export function airbag(r: Rng): Buf {
  const out = seconds(1.3, sr), n = new Noise(r);
  addTone(out, 0, 0.4, (t) => 64 + 210 * Math.exp(-t / 0.02), (t) => hit(0.0015, 0.08)(t), { h2: 0.4, h3: 0.2, sr });
  addNoise(out, n, 0, 0.5, (t) => glide(3400, 500, t / 0.12), 0.7, (t) => 0.9 * hit(0.001, 0.05)(t), { kind: 'lp', sr });
  addNoise(out, n, 0.12, 1.1, (t) => glide(2600, 1100, t), 0.9, (t) => 0.22 * hump(0.05, 1.1, 0.9)(t), { sr });
  return finish(warm(out, 1.4) as Buf, sr, 0.0005, 0.1);
}

/** The people of a whole city in one bus, as a loop: the floor under all that talk. No voice in it can be told from another; it is what the sea would say. */
export function* multitude(r: Rng): Slow<[Buf, Buf]> {
  const fade = 1, len = 7, sides: Buf[] = [];
  for (let side = 0; side < 2; side++) {
    const out = seconds(len + fade, sr), n = new Noise(r), bands = [[170, 1.2, 1], [340, 1.6, 0.9], [560, 1.8, 0.6], [980, 1.6, 0.3], [1900, 1.2, 0.1]].map(([f, q, g]) => ({ f: new Svf(f!, q!, sr), g: g!, a: new Wander(n, 3.4, sr), b: new Wander(n, 0.5, sr) }));
    for (let j = 0; j < out.length; j++) {
      const x = n.tick();
      let y = 0;
      for (const b of bands) y += b.g * b.f.tick(x) * (0.55 + 0.3 * b.a.tick() + 0.3 * b.b.tick());
      out[j] = y;
      if ((j & PIECE) === PIECE) yield;
    }
    sides.push(loopify(warm(out, 1) as Buf, fade, sr));
    yield;
  }
  return sides as [Buf, Buf];
}

