import type { Rng } from '../../engine/rng.ts';
import {
  addNoise, addTone, clamp, finish, glide, hit, hump, lerp, loopify, lowpass, Lp1, mixIn, Modes, Noise, PIECE, seconds, semis, smooth, SR, Svf, TAU, VOICE_SR, Wander, warm, type Slow,
} from './dsp.ts';

// Act III: a world of felt, string and brown paper inside a belly. Nothing in here has an edge; what is small is round.

type Buf = Float32Array<ArrayBuffer>;
const sr = VOICE_SR;

/** Through the window. 0: in, the ears close: "blup". 1: out, they open again. */
export function plup(r: Rng, out1: number): Buf {
  const out = seconds(0.4), n = new Noise(r), k = r.range(0.95, 1.05);
  if (out1) {
    addTone(out, 0, 0.2, (t) => k * glide(150, 470, (t / 0.07) ** 1.4), (t) => 0.9 * hit(0.003, 0.034)(t), { h2: 0.25 });
    addNoise(out, n, 0.02, 0.2, (t) => glide(700, 3400, t / 0.1), 0.9, (t) => 0.42 * smooth(0, 0.035, t) * Math.exp(-t / 0.05));
  } else {
    addTone(out, 0, 0.28, (t) => k * glide(430, 118, (t / 0.085) ** 0.8), (t) => 0.95 * hit(0.003, 0.058)(t), { h2: 0.3 });
    addNoise(out, n, 0, 0.2, (t) => glide(2300, 380, t / 0.09), 0.9, (t) => 0.4 * hit(0.004, 0.045)(t));
    addTone(out, 0.075, 0.2, (t) => k * 86 * (1 + 0.1 * Math.exp(-t / 0.03)), (t) => 0.5 * hit(0.012, 0.055)(t), { h2: 0.4 });
  }
  return finish(warm(out, 1.2) as Buf);
}

/** A curtain of plush that one pushes through, as a loop: a soft rush with fibres in it. */
export function* cloth(r: Rng): Slow<Buf> {
  const fade = 0.4, out = seconds(3 + fade, sr), n = new Noise(r), a = new Wander(n, 5, sr), b = new Wander(n, 23, sr), lo = new Svf(520, 0.8, sr), hi = new Svf(1900, 0.7, sr);
  let bit = 0;
  for (let i = 0; i < out.length; i++) {
    const x = n.tick();
    if (n.tick() > 0.9965) bit = 0.6 + 0.4 * n.tick();
    bit *= 0.985;
    lo.tick(x);
    hi.tick(x * (0.7 + 0.9 * bit));
    out[i] = (lo.bp + 0.5 * hi.bp) * (0.75 + 0.25 * a.tick()) * (0.88 + 0.12 * b.tick());
    if ((i & PIECE) === PIECE) yield;
  }
  yield;
  return loopify(out, fade, sr);
}

/** The inside of a belly, as a loop: it hums, it is warm, and now and then something in there has an opinion. */
export function* gut(r: Rng): Slow<Buf> {
  const fade = 0.5, raw = seconds(7 + fade, sr), n = new Noise(r), a = new Svf(85, 1, sr), b = new Svf(210, 0.8, sr);
  for (let i = 0; i < raw.length; i++) {
    const x = n.tick();
    raw[i] = 1.8 * a.tick(x) + 0.7 * b.tick(x);
    if ((i & PIECE) === PIECE) yield;
  }
  const out = loopify(raw, fade, sr);
  yield;
  const one = seconds(0.9, sr);
  for (const at of [0.9, 2.6, 3.3, 5.2]) {
    one.fill(0);
    let t = 0;
    for (let k = 0, m = 4 + r.int(5); k < m; k++, t += r.range(0.05, 0.11)) {
      const f0 = r.range(95, 210), up = r.range(1.2, 1.8);
      addTone(one, t, 0.1, (u) => f0 * up ** (u / 0.1), (u) => r.range(0.16, 0.3) * Math.sin(Math.PI * clamp(u / 0.1)) ** 1.4, { h2: 0.35, h3: 0.15, sr });
    }
    mixIn(out, one, at + r.range(-0.2, 0.2), 1, 1, sr, true);
    yield;
  }
  // The filter runs in on the end of the loop, so that it meets the beginning already warm.
  const lp = new Svf(900, 0.7, sr);
  for (let i = out.length - 2400; i < out.length; i++) lp.tick(out[i]!);
  for (let i = 0; i < out.length; i++) lp.tick(out[i]!), (out[i] = lp.lp);
  return out;
}

/** The small bus comes round the corner: a two-stroke the size of a sewing machine, one squeak of the brake, and it sits down. */
export function* tiny(r: Rng): Slow<Buf> {
  const stop = 0.98, out = seconds(1.5), n = new Noise(r), k = r.range(0.94, 1.07), pipe = new Modes([{ f: 330 * k, tau: 0.012, gain: 0.8 }, { f: 760 * k, tau: 0.007, gain: 0.6 }, { f: 1500 * k, tau: 0.004, gain: 0.35 }]);
  let ph = 0.99, puff = 0, g = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, on = t < stop + 0.12;
    // It coasts down to a tick-over, and that dies as well.
    ph += (on ? lerp(34, 11, smooth(0.1, stop, t)) * (1 + 0.05 * n.tick()) : 0) / SR;
    if (ph >= 1) (ph -= 1), (puff = 1), (g = 0.75 + 0.25 * n.tick());
    puff *= 0.9965;
    out[i] = 1.4 * pipe.tick(puff * g * (0.3 + 0.7 * n.tick())) * smooth(0, 0.05, t) * lerp(0.55, 1, smooth(0, 0.8, t));
    if ((i & PIECE) === PIECE) yield;
  }
  yield;
  addTone(out, 0.62, 0.34, (t) => k * 1180 * semis(3 * Math.sin((Math.PI * t) / 0.34) - 1.5 * (t / 0.34)) * (1 + 0.004 * n.tick()), (t) => 0.2 * hump(0.05, 0.34, 0.08)(t), { h2: 0.35, h3: 0.2 });
  yield;
  // Springs: down, up, down.
  addTone(out, stop, 0.3, (t) => k * (210 + 70 * Math.sin(TAU * 9 * t) * Math.exp(-t / 0.1)), (t) => 0.55 * hit(0.004, 0.085)(t), { h2: 0.4 });
  addNoise(out, n, stop, 0.1, () => 900, 1, (t) => 0.35 * hit(0.001, 0.014)(t));
  return finish(lowpass(warm(out, 1.2), 6000) as Buf, SR, 0.001, 0.08);
}

/** A strap comes round, and somebody pulls it through the buckle: "zzzip". */
export function strap(r: Rng): Buf {
  const d = r.range(0.2, 0.25), out = seconds(d + 0.12), n = new Noise(r);
  addNoise(out, n, 0, d, (t) => glide(900, 2700, t / d), 1.3, (t) => 0.55 * hump(0.012, d, 0.05)(t));
  for (let t = 0, k = 0; t < d; k++, t += lerp(0.02, 0.0085, t / d)) addNoise(out, n, t, 0.012, () => glide(1300, 3300, t / d), 2, (u) => 0.5 * hit(0.0004, 0.0022)(u));
  addTone(out, d, 0.09, (t) => 520 + 260 * Math.exp(-t / 0.008), (t) => 0.7 * hit(0.0008, 0.016)(t), { h2: 0.4 });
  return finish(lowpass(out, 6500) as Buf, SR, 0.0008);
}

/** One heave on the strings, `i` 0..2, each tighter: plush is wrung, rope creaks, and twelve people say nothing. */
export function heave(r: Rng, i: number): Buf {
  const d = 0.19 + 0.02 * i, out = seconds(d + 0.16), n = new Noise(r), up = 1 + 0.24 * i, jerk = r.range(38, 46) * up;
  addTone(out, 0, d, (t) => up * glide(105, 190, t / d), (t) => 0.75 * hump(0.018, d, 0.07)(t), { h2: 0.5, h3: 0.35 });
  addNoise(out, n, 0, d, (t) => up * glide(380, 980, t / d), 2, (t) => 0.75 * hump(0.012, d, 0.06)(t) * (0.35 + 0.65 * Math.abs(Math.sin(Math.PI * jerk * t))));
  addNoise(out, n, 0, d, (t) => up * glide(1300, 2300, t / d), 2.6, (t) => 0.3 * hump(0.02, d, 0.05)(t) * Math.abs(Math.sin(Math.PI * jerk * t)));
  // Held.
  addTone(out, d * 0.92, 0.12, (t) => up * (160 - 45 * smooth(0, 0.1, t)), (t) => 0.6 * hit(0.003, 0.026)(t), { h2: 0.3 });
  return finish(warm(out, 1.2) as Buf, SR, 0.001);
}

/**
 * The heart of a fold: a whole load goes flat. Air is sucked in for a blink, "fwUPP", then the flaps come down on it one after the other,
 * soft, each on a different side. `i` picks how many flaps, and how they fall.
 */
export function flop(r: Rng, i: number): Buf {
  const out = seconds(0.52), n = new Noise(r), k = r.range(0.94, 1.06);
  // The suck and the clap are one movement; the clap is within a hundredth of a second, because it is what one waits for.
  addNoise(out, n, 0, 0.03, (t) => k * glide(700, 2500, t / 0.02), 1, (t) => 0.5 * smooth(0, 0.007, t) * Math.exp(-t / 0.009));
  addTone(out, 0.004, 0.24, (t) => k * (128 + 330 * Math.exp(-t / 0.013)), (t) => hit(0.0014, 0.05)(t), { h2: 0.35, h3: 0.12 });
  addTone(out, 0.004, 0.3, (t) => k * (74 + 40 * Math.exp(-t / 0.02)), (t) => 0.7 * hit(0.003, 0.07)(t), { h2: 0.5 });
  addNoise(out, n, 0.004, 0.12, (t) => k * glide(1900, 480, t / 0.05), 0.8, (t) => 0.75 * hit(0.0012, 0.02)(t), { kind: 'lp' });
  const flaps = 2 + (i % 3), fast = i % 2 === 1;
  for (let f = 0, t = r.range(0.085, 0.1); f < flaps; f++, t += (fast ? 0.042 : 0.058) * r.range(0.85, 1.15)) {
    const g = 0.52 * (1 - 0.13 * f), hz = r.range(620, 1050) * (1 + 0.13 * f);
    addNoise(out, n, t, 0.07, (u) => hz * glide(1.7, 0.8, u / 0.03), 1.2, (u) => g * hit(0.0025, 0.013)(u));
    addTone(out, t, 0.08, (u) => hz * 0.32 + 60 * Math.exp(-u / 0.01), (u) => 0.55 * g * hit(0.002, 0.018)(u), { h2: 0.3 });
  }
  return finish(warm(out, 1.35) as Buf);
}

/** A parcel comes down on others: brown paper round something soft. */
export function parcel(r: Rng): Buf {
  const out = seconds(0.42), n = new Noise(r), k = r.range(0.92, 1.1);
  addTone(out, 0, 0.24, (t) => k * (112 + 95 * Math.exp(-t / 0.018)), (t) => hit(0.002, 0.045)(t), { h2: 0.35, h3: 0.15 });
  addNoise(out, n, 0, 0.12, (t) => k * glide(1500, 420, t / 0.05), 0.9, (t) => 0.65 * hit(0.0016, 0.02)(t), { kind: 'lp' });
  for (let j = 0, t = r.range(0.02, 0.03); j < 5; j++, t += r.range(0.012, 0.042)) addNoise(out, n, t, 0.03, () => r.range(1700, 3600), 1.8, (u) => 0.3 * (1 - j * 0.14) * hit(0.0008, 0.006)(u));
  // It settles.
  addTone(out, 0.13, 0.16, (t) => k * 150 * (1 - 0.8 * t), (t) => 0.3 * hit(0.006, 0.026)(t), { h2: 0.3 });
  return finish(lowpass(warm(out, 1.2), 7000) as Buf);
}

/** Brown paper gives way. */
export function tear(r: Rng): Buf {
  const d = r.range(0.24, 0.32), out = seconds(d + 0.04), n = new Noise(r);
  for (let t = 0; t < d; t += r.range(0.0035, 0.01)) addNoise(out, n, t, 0.014, () => lerp(1500, 3300, t / d) * r.range(0.8, 1.25), 1.3, (u) => (0.4 + 0.6 * (t / d)) * hit(0.0004, 0.0024)(u));
  addNoise(out, n, 0, d, (t) => glide(700, 1500, t / d), 1, (t) => 0.35 * hump(0.01, d, 0.03)(t));
  return finish(lowpass(out, 6500) as Buf, SR, 0.0008);
}

/**
 * The belly outside sighs: all of a sudden there is room. Rubber that was tight goes slack, and a long, contented "haaah" from someone the size of a
 * bus. `i` 0..2: how much room.
 */
export function* relief(r: Rng, i: number): Slow<Buf> {
  const big = i / 2, dur = lerp(0.95, 1.9, big) * r.range(0.95, 1.06), out = seconds(dur + 0.1, sr), n = new Noise(r), w = new Wander(n, 4, sr);
  const f0 = lerp(118, 92, big), env = (t: number): number => smooth(0, 0.07, t) * Math.exp((-1.7 * t) / dur) * (1 - smooth(dur - 0.25, dur, t));
  const a = new Svf(560, 2.6, sr), b = new Svf(980, 3, sr), c = new Svf(2100, 1.4, sr), lp = new Lp1(3000, sr);
  let ph = 0;
  for (let j = 0; j < out.length; j++) {
    const t = j / sr, x = clamp(t / dur);
    // From "hah" to "hoo", and down a fifth, as everybody does who sits down.
    if ((j & 31) === 0) (a.set(lerp(690, 390, x), 2.6), b.set(lerp(1130, 760, x), 3));
    ph += (f0 * semis(2 * Math.exp(-t / 0.08) - 7 * x ** 0.8) * (1 + 0.012 * w.tick())) / sr;
    if (ph >= 1) ph -= 1;
    const v = (Math.exp(5 * (Math.cos(TAU * ph) - 1)) - 0.2) * 1.15 * Math.exp(-t / (dur * 0.42)) + 0.8 * n.tick() * lerp(0.6, 1, x);
    out[j] = 1.7 * lp.tick(a.tick(v) + 0.8 * b.tick(v) + 0.35 * c.tick(v)) * env(t);
    if ((j & PIECE) === PIECE) yield;
  }
  yield;
  // Rubber lets go first: a groan that falls.
  addTone(out, 0, 0.42, (t) => glide(250, 84, t / 0.34) * (1 + 0.03 * Math.sin(TAU * 31 * t)), (t) => 0.6 * hit(0.006, 0.09)(t), { h2: 0.5, h3: 0.3, sr });
  // And the springs come up under it.
  for (let k = 0; k < 3; k++) addTone(out, 0.24 + 0.17 * k, 0.2, (t) => 74 + 24 * Math.sin((Math.PI * t) / 0.2), (t) => (0.2 - 0.06 * k) * hump(0.05, 0.2, 0.1)(t), { h2: 0.5, sr });
  return finish(warm(out, 1.25) as Buf, sr, 0.001, 0.12);
}

/** A hiccup the size of a bus: the floor jumps, "HUP", the throat claps shut, and the belly quivers after it. */
export function* hup(r: Rng, i: number): Slow<Buf> {
  const big = i / 3, out = seconds(0.95, sr), n = new Noise(r), k = lerp(1.12, 0.84, big) * r.range(0.96, 1.04), d = 0.115;
  const a = new Svf(520 * k, 2.6, sr), b = new Svf(1000 * k, 3, sr), lp = new Lp1(3200, sr);
  let ph = 0;
  for (let j = 0; j < 0.2 * sr; j++) {
    const t = j / sr;
    ph += (k * glide(96, 262, (t / d) ** 1.5)) / sr;
    if (ph >= 1) ph -= 1;
    const v = (Math.exp(5.5 * (Math.cos(TAU * ph) - 1)) - 0.19) * 1.5 + 0.3 * n.tick() * hit(0.002, 0.03)(t);
    out[j] = lp.tick(1.2 * a.tick(v) + 0.8 * b.tick(v) + 0.3 * v) * smooth(0, 0.005, t) * (1 - smooth(d - 0.006, d, t));
  }
  yield;
  addTone(out, 0, 0.3, (t) => k * (62 + 70 * Math.exp(-t / 0.02)), (t) => 0.95 * hit(0.002, 0.07)(t), { h2: 0.5, h3: 0.25, sr });
  // The lid of the throat.
  addNoise(out, n, d, 0.03, () => 900, 1.2, (t) => 0.5 * hit(0.0008, 0.006)(t), { sr });
  yield;
  const left = (t: number): number => Math.exp(-t / 0.2), swing = (t: number): number => Math.cos(TAU * 7.4 * t);
  addTone(out, d + 0.04, 0.74, (t) => k * 118 * (1 + 0.3 * left(t) * swing(t)), (t) => 0.62 * hit(0.012, 0.19)(t) * Math.max(0, 0.45 + 0.55 * swing(t)) ** 1.3, { h2: 0.5, h3: 0.25, sr });
  return finish(warm(out, 1.3) as Buf, sr, 0.0008, 0.06);
}

/** Lub-dub: the big bus, when it is afraid, heard from within. */
export function heart(r: Rng): Buf {
  const out = seconds(0.5, sr), n = new Noise(r);
  for (const [at, f, g] of [[0, 58, 1], [0.17, 72, 0.7]] as const) {
    addTone(out, at, 0.26, (t) => f + 55 * Math.exp(-t / 0.016), (t) => g * hit(0.004, 0.055)(t), { h2: 0.6, h3: 0.3, sr });
    addNoise(out, n, at, 0.08, () => 260, 0.9, (t) => 0.5 * g * hit(0.003, 0.018)(t), { sr });
  }
  return finish(warm(out, 1.4) as Buf, sr, 0.001, 0.05);
}

/** A house bell of the old kind: a hammer, a brass tube, and the hammer falls back. Struck twice it says ding-dong. */
export function dong(r: Rng): Buf {
  const f = 587.33, out = seconds(1.5), n = new Noise(r);
  for (const [m, a, tau] of [[1, 0.8, 0.4], [2.756, 0.24, 0.16], [5.404, 0.1, 0.05], [0.5, 0.1, 0.25]] as const) addTone(out, 0, 1.45, () => f * m, (t) => a * hit(0.0012, tau)(t));
  addNoise(out, n, 0, 0.02, () => 2400, 1.2, (t) => 0.5 * hit(0.0004, 0.003)(t));
  addTone(out, 0, 0.05, () => 340, (t) => 0.4 * hit(0.0008, 0.01)(t), { h2: 0.3 });
  addNoise(out, n, 0.16, 0.02, () => 1300, 1.4, (t) => 0.12 * hit(0.0006, 0.004)(t));
  return finish(lowpass(out, 8000) as Buf, SR, 0.0004, 0.15);
}

/**
 * The tube: the flap opens, "thoomp", it takes what one gives it and carries it up through three bends with a hollow whistle, and far away
 * something drops into a basket.
 */
export function* tube(r: Rng): Slow<Buf> {
  const out = seconds(1.55), n = new Noise(r), k = r.range(0.96, 1.05), go = 0.1, d = 0.88;
  addNoise(out, n, 0, 0.05, () => 1500, 1.4, (t) => 0.55 * hit(0.0006, 0.006)(t));
  addTone(out, 0, 0.06, () => 610 * k, (t) => 0.4 * hit(0.0006, 0.009)(t), { h2: 0.3 });
  addTone(out, go - 0.055, 0.24, (t) => k * (92 + 210 * Math.exp(-t / 0.025)), (t) => hit(0.004, 0.055)(t), { h2: 0.4 });
  yield;
  // A pipe with one end closed: odd partials only. The bends are felt as dips.
  const bend = (t: number): number => 1 - 0.55 * [0.26, 0.5, 0.72].reduce((m, b) => Math.max(m, Math.exp(-(((t - b) / 0.035) ** 2))), 0);
  const far = (t: number): number => hump(0.05, d, 0.32)(t) * bend(t);
  for (const [m, a] of [[1, 0.5], [3, 0.2], [5, 0.08]] as const) addTone(out, go, d, (t) => k * m * glide(265, 560, (t / d) ** 0.8) * (0.985 + 0.015 * bend(t)), (t) => a * far(t));
  yield;
  addNoise(out, n, go, d, (t) => k * glide(800, 1750, (t / d) ** 0.8), 2.4, (t) => 0.6 * far(t));
  addNoise(out, n, go, d, () => 3000, 1, (t) => 0.09 * far(t));
  yield;
  // Clonk, a long way up.
  const lid = new Modes([{ f: 470, tau: 0.03, gain: 0.5 }, { f: 890, tau: 0.02, gain: 0.35 }, { f: 1610, tau: 0.01, gain: 0.2 }]);
  for (const [at, g] of [[go + d + 0.03, 0.42], [go + d + 0.13, 0.18]] as const) {
    const i0 = Math.round(at * SR);
    for (let i = 0; i < 0.16 * SR && i0 + i < out.length; i++) out[i0 + i]! += lid.tick(i < 50 ? 1.6 * g * n.tick() : 0);
  }
  return finish(lowpass(warm(out, 1.15), 6500) as Buf, SR, 0.0005, 0.08);
}

/** The alarm clock that somebody has packed: a tooth falls on a wheel in a hollow tin box. 0: tick, 1: tock, lower. Its body is low enough to come through a wall. */
export function tock(r: Rng, low: number): Buf {
  const out = seconds(0.16), n = new Noise(r), k = (low ? 0.8 : 1) * r.range(0.985, 1.015);
  const box = new Modes([{ f: 470 * k, tau: 0.02, gain: 1 }, { f: 1130 * k, tau: 0.011, gain: 0.62 }, { f: 2650 * k, tau: 0.005, gain: 0.4 }, { f: 5200 * k, tau: 0.0024, gain: 0.3 }]);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    // The tooth, and 9 ms later the wheel falls back on it.
    out[i] = box.tick(n.tick() * (hit(0.0002, 0.0008)(t) + 0.45 * (t > 0.009 ? hit(0.0002, 0.0009)(t - 0.009) : 0)));
  }
  return finish(lowpass(warm(out, 1.15), 9000) as Buf, SR, 0.0002, 0.03);
}

/** It rings: a little hammer between two bells that are not quite the same, and the whole clock dances on what it stands on. */
export function reveille(r: Rng): Buf {
  const long = 0.95, out = seconds(1.5), n = new Noise(r);
  const bells = [1870, 2120].map((f) => new Modes([[1, 0.16, 1], [2.76, 0.07, 0.45], [5.4, 0.025, 0.2]].map(([m, tau, gain]) => ({ f: f * m!, tau: tau!, gain: gain! }))));
  const box = new Modes([{ f: 240, tau: 0.018, gain: 0.9 }, { f: 520, tau: 0.012, gain: 0.7 }]);
  let [next, side, knock] = [0, 0, 0];
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    if (t >= next && t < long) [next, side, knock] = [t + 0.031 * r.range(0.93, 1.07) * (1 + 0.5 * smooth(0.75, long, t)), 1 - side, 1];
    knock *= 0.982;
    const x = knock > 0.02 ? knock * n.tick() * smooth(0, 0.02, t + 0.01) : 0;
    out[i] = 0.75 * bells[0]!.tick(side ? 0 : x) + 0.75 * bells[1]!.tick(side ? x : 0) + 0.8 * box.tick(x);
  }
  return finish(lowpass(warm(out, 1.3), 7500) as Buf, SR, 0.0004, 0.15);
}

/** Something soft and heavy comes down on a tin roof: whump, the sheet buckles and springs back. */
export function tin(r: Rng): Buf {
  const out = seconds(0.62), n = new Noise(r), k = r.range(0.95, 1.05);
  addTone(out, 0, 0.3, (t) => k * (62 + 74 * Math.exp(-t / 0.028)), (t) => 1.05 * hit(0.002, 0.075)(t), { h2: 0.35 });
  const sheet = new Modes([{ f: 176 * k, tau: 0.09, gain: 0.8 }, { f: 293 * k, tau: 0.07, gain: 0.55 }, { f: 415 * k, tau: 0.05, gain: 0.4 }, { f: 890 * k, tau: 0.03, gain: 0.25 }, { f: 1720 * k, tau: 0.016, gain: 0.14 }]);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    out[i]! += 0.8 * sheet.tick(n.tick() * (hit(0.0006, 0.004)(t) + 0.6 * (t > 0.115 ? hit(0.0008, 0.003)(t - 0.115) : 0)));
  }
  return finish(lowpass(warm(out, 1.5), 5200) as Buf, SR, 0.0004, 0.05);
}
