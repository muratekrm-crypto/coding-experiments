import type { Rng } from '../../engine/rng.ts';
import {
  addNoise, addTone, clamp, finish, glide, hit, hump, lerp, loopify, lowpass, Lp1, mixIn, Modes, Noise, PIECE, seconds, semis, smooth, SR, Svf, TAU, VOICE_SR, Wander, warm, type Slow,
} from './dsp.ts';

// The belly: a very large thing made of rubber and people. Heavier and lower than anything in `body.ts`, and never dry.

type Buf = Float32Array<ArrayBuffer>;
const sr = VOICE_SR;

function bubble(out: Float32Array, at: number, f: number, up: number, dur: number, amp: number): void {
  addTone(out, at, dur, (t) => f * up ** (t / dur), (t) => amp * smooth(0, dur * 0.18, t) * Math.max(0, 1 - t / dur) ** 1.6, { h2: 0.2, sr });
}

/**
 * Dough under the heel of a hand, as a loop: one fold after another, each a slow squash that ends in a smack of wet skin. No fold is as long
 * as the one before, or it would be a machine.
 */
export function* folds(r: Rng): Slow<Buf> {
  const len = 4.6, out = seconds(len, sr), n = new Noise(r), one = seconds(0.62, sr);
  for (let t = 0, k = 0; t < len; k++) {
    one.fill(0);
    const d = r.range(0.2, 0.42), lo = r.range(150, 220), hi = lo * r.range(2, 2.8), flap = r.range(19, 34), ph = r.next(), g = r.range(0.75, 1.1);
    // Skin that lets go in jerks, slowly enough to count.
    const jerk = (x: number): number => {
      const p = (flap * (1 + 0.7 * (x / d)) * x + ph) % 1;
      return smooth(0, 0.14, p) * (1 - p) ** 1.4;
    };
    const env = hump(0.05, d, d * 0.3);
    addNoise(one, n, 0, d, (x) => glide(lo, hi, x / d), 2.6, (x) => 1.1 * g * env(x) * (0.25 + jerk(x)), { sr });
    addNoise(one, n, 0, d, (x) => glide(lo, hi, x / d) * 3.4, 2.4, (x) => 0.5 * g * env(x) * (0.08 + jerk(x)), { sr });
    addTone(one, 0, d, (x) => lerp(66, 92, x / d), (x) => 0.75 * g * env(x), { h2: 0.55, h3: 0.3, sr });
    // The fold closes.
    const at = d * r.range(0.82, 0.92);
    addTone(one, at, 0.16, (x) => 82 + 95 * Math.exp(-x / 0.02), (x) => 0.7 * g * hit(0.003, 0.036)(x), { h2: 0.35, sr });
    addNoise(one, n, at, 0.09, (x) => glide(1300, 420, x / 0.05), 1.1, (x) => 0.55 * g * hit(0.002, 0.017)(x), { sr });
    for (let b = 0; b < 3; b++) bubble(one, at + r.range(-0.08, 0.06), r.range(210, 430), r.range(1.4, 2.1), r.range(0.03, 0.06), r.range(0.2, 0.45));
    mixIn(out, one, t, 1, 1, sr, true);
    t += d * r.range(0.62, 0.8);
    if (k % 2 === 1) yield;
  }
  yield;
  warm(out, 1.3);
  yield;
  // The filter runs in on the end of the loop, so that it meets the beginning already warm.
  const lp = new Svf(3600, 0.7, sr);
  for (let i = out.length - 2400; i < out.length; i++) lp.tick(out[i]!);
  for (let i = 0; i < out.length; i++) lp.tick(out[i]!), (out[i] = lp.lp);
  return out;
}

/** The hand comes down on it: "flomp". */
export function pat(r: Rng): Buf {
  const out = seconds(0.34, sr), n = new Noise(r), k = r.range(0.92, 1.08);
  addTone(out, 0, 0.3, (t) => k * (68 + 120 * Math.exp(-t / 0.024)), (t) => hit(0.002, 0.055)(t), { h2: 0.45, h3: 0.2, sr });
  addNoise(out, n, 0, 0.16, (t) => glide(1700, 330, t / 0.07), 0.9, (t) => 0.8 * hit(0.0012, 0.024)(t), { kind: 'lp', sr });
  addTone(out, 0.004, 0.26, (t) => k * 196 * (1 + 0.05 * Math.sin(TAU * 13 * t)), (t) => 0.4 * hit(0.004, 0.06)(t), { sr });
  bubble(out, r.range(0.02, 0.035), r.range(230, 300), 1.9, 0.06, 0.45);
  return finish(warm(out, 1.3) as Buf, sr);
}

/** Air gets trapped: the dough opens its mouth, swallows, and shuts it. `i` even: one gulp, odd: it has to swallow twice. */
export function gulp(r: Rng, i: number): Buf {
  const out = seconds(0.6, sr), n = new Noise(r);
  const one = (at: number, f: number, g: number): void => {
    // The gullet closes behind it: down fast, a stop, and the bubble bobs up on the other side.
    addTone(out, at, 0.085, (t) => glide(f * 1.9, f * 0.62, (t / 0.075) ** 0.7), (t) => g * smooth(0, 0.004, t) * (1 - smooth(0.05, 0.083, t)), { h2: 0.4, h3: 0.2, sr });
    addNoise(out, n, at, 0.07, (t) => glide(f * 4.2, f * 1.8, t / 0.06), 2.2, (t) => 0.45 * g * hit(0.003, 0.02)(t), { sr });
    bubble(out, at + 0.098, f * 0.86, 2.5, 0.12, 0.95 * g);
    addTone(out, at + 0.098, 0.13, () => 92, (t) => 0.45 * g * hit(0.006, 0.035)(t), { h2: 0.4, sr });
  };
  const f = r.range(215, 265);
  one(0, f, 1);
  if (i % 2 === 1) one(r.range(0.19, 0.23), f * r.range(1.18, 1.32), 0.62);
  else bubble(out, 0.25, f * 3, 1.5, 0.035, 0.22);
  return finish(warm(out, 1.2) as Buf, sr);
}

/**
 * A bubble that is pushed along under the skin, as a loop: rubber on rubber, a squeak at a time. Each squeak grips, climbs and lets go, and
 * the next one is a little higher or lower, so that it seems to complain. At rest about 520 Hz.
 */
export function* chirps(r: Rng): Slow<Buf> {
  const fade = 0.3, out = seconds(4.1 + fade, sr), n = new Noise(r), w = new Wander(n, 11, sr);
  const body = new Svf(900, 1.3, sr), nose = new Svf(1900, 1.8, sr), lp = new Lp1(3600, sr);
  let ph = 0, t = 0, len = 0.2, f = 520, up = 1.4, g = 1, gap = 0.03;
  for (let i = 0; i < out.length; i++) {
    t += 1 / sr;
    if (t > len + gap) (t = 0), (len = r.range(0.09, 0.26)), (gap = r.range(0.012, 0.06)), (f = 520 * semis(r.range(-4, 4))), (up = semis(r.range(3, 8)) ** (r.chance(0.25) ? -0.6 : 1)), (g = r.range(0.65, 1));
    const x = t / len;
    ph += (f * up ** smooth(0, 0.9, x) * (1 + 0.03 * w.tick())) / sr;
    if (ph >= 1) ph -= 1;
    // Between a voice and a hinge: sharp slips with a rounded back.
    const s = Math.tanh(1.7 * Math.sin(TAU * ph) + 0.9 * Math.sin(TAU * 2 * ph + 0.6));
    const e = x < 1 ? g * smooth(0, 0.1, x) * (1 - smooth(0.78, 1, x)) : 0, v = (s + 0.3 * n.tick()) * e;
    out[i] = lp.tick(0.45 * v + body.tick(v) + 0.6 * nose.tick(v));
    if ((i & PIECE) === PIECE) yield;
  }
  yield;
  return loopify(out, fade, sr);
}

/** Tiny leaks: "psst", "fsss", "pip", "wheee". */
export function psst(r: Rng, i: number): Buf {
  const kind = i % 4, dur = [0.16, 0.34, 0.075, 0.3][kind]! * r.range(0.85, 1.15), out = seconds(dur + 0.05), n = new Noise(r);
  if (kind === 0) {
    // The seam opens with a tick and shuts itself.
    addNoise(out, n, 0, 0.012, () => 1500, 1.2, (t) => 0.7 * hit(0.0005, 0.003)(t));
    addNoise(out, n, 0.008, dur, (t) => glide(5200, 3600, t / dur), 1.6, (t) => 0.7 * hump(0.012, dur, 0.02)(t));
    addNoise(out, n, 0.008, dur, () => 900, 1.4, (t) => 0.3 * hump(0.01, dur, 0.03)(t));
  } else if (kind === 1) {
    addNoise(out, n, 0, dur, (t) => glide(4400, 2100, t / dur), 1.3, (t) => 0.6 * hump(0.012, dur, dur * 0.7)(t) * (0.8 + 0.2 * Math.sin(TAU * 31 * t)));
    addTone(out, 0, dur, (t) => 92 * (1 - 0.3 * (t / dur)), (t) => 0.3 * Math.max(0, Math.sin(TAU * 38 * t)) * hump(0.01, dur, dur * 0.5)(t), { h2: 0.6, h3: 0.4 });
  } else if (kind === 2) {
    const f = r.range(380, 520);
    addTone(out, 0, dur, (t) => f * semis(9 * (t / dur)), (t) => 0.7 * hump(0.004, dur, 0.02)(t) * (0.6 + 0.4 * Math.sin(TAU * 90 * t)), { h2: 0.5, h3: 0.35 });
    addNoise(out, n, 0, dur, () => 2600, 1.5, (t) => 0.3 * hump(0.003, dur, 0.03)(t));
  } else {
    const f = r.range(620, 760), w = new Wander(n, 16);
    addTone(out, 0, dur, (t) => f * semis(5 * Math.sin(Math.PI * (t / dur) ** 0.7) - 3 * (t / dur)) * (1 + 0.012 * w.tick()), (t) => 0.5 * hump(0.012, dur, 0.1)(t), { h2: 0.45, h3: 0.25 });
    addNoise(out, n, 0, dur, () => 3000, 1.2, (t) => 0.22 * hump(0.01, dur, 0.1)(t));
  }
  return finish(lowpass(out, 7000) as Buf);
}

/** The whole belly quivers after a push, like a pudding on a tray: bwub-ub-ub-b. `deep` 0..1 is how big it is. */
export function* wobble(r: Rng, deep: number): Slow<Buf> {
  const dur = lerp(0.75, 1.35, deep), out = seconds(dur + 0.05, sr), n = new Noise(r), rate = lerp(8.4, 5.2, deep) * r.range(0.94, 1.06), f = lerp(112, 82, deep);
  const swing = (t: number): number => Math.cos(TAU * rate * t * (1 + 0.16 * (t / dur))), left = (t: number): number => Math.exp((-3.2 * t) / dur);
  addTone(out, 0, dur, (t) => f * (1 + 0.24 * left(t) * swing(t)), (t) => 0.9 * hit(0.004, dur * 0.36)(t) * (0.5 + 0.5 * swing(t)) ** 1.2, { h2: 0.5, h3: 0.28, sr });
  yield;
  addTone(out, 0, dur, (t) => 2.76 * f * (1 + 0.2 * left(t) * swing(t)), (t) => 0.42 * hit(0.004, dur * 0.28)(t) * (0.45 + 0.55 * swing(t)) ** 2, { h2: 0.3, sr });
  yield;
  addNoise(out, n, 0, dur, (t) => 430 * semis(8 * left(t) * swing(t)), 2.4, (t) => 0.42 * hit(0.004, dur * 0.3)(t) * (0.5 + 0.5 * swing(t)) ** 1.5, { sr });
  yield;
  for (let k = 0; k < 3; k++) bubble(out, (k + 0.45) / rate + r.range(-0.02, 0.02), r.range(240, 420), 1.8, 0.05, 0.28 / (k + 1));
  return finish(warm(out, 1.4) as Buf, sr, 0.0008, 0.05);
}

/** Everybody goes to one side at once, and a moment later comes back. */
export function* swash(r: Rng): Slow<Buf> {
  const dur = r.range(0.95, 1.2), out = seconds(dur + 0.2, sr), n = new Noise(r), back = r.range(0.5, 0.58);
  const wave = (t: number): number => Math.sin(Math.PI * clamp(t / (dur * back))) ** 1.2 + 0.55 * Math.sin(Math.PI * clamp((t - dur * back * 0.92) / (dur * (1 - back)))) ** 1.2;
  addNoise(out, n, 0, dur, (t) => 260 + 560 * wave(t), 1.5, (t) => 0.75 * smooth(0, 0.03, t) * (0.12 + wave(t)), { sr });
  yield;
  addNoise(out, n, 0, dur, (t) => 1100 + 900 * wave(t), 1.6, (t) => 0.22 * smooth(0, 0.03, t) * wave(t), { sr });
  addTone(out, 0, dur, (t) => 70 + 42 * wave(t), (t) => 0.7 * smooth(0, 0.02, t) * (0.15 + wave(t)), { h2: 0.5, h3: 0.2, sr });
  yield;
  // What is loose in there goes along: glug, glug.
  for (let k = 0, t = 0.05; k < 13; k++, t += r.range(0.045, 0.1)) bubble(out, Math.min(t, dur), r.range(190, 520), r.range(1.4, 2.3), r.range(0.03, 0.08), r.range(0.18, 0.5) * (0.3 + wave(t)));
  return finish(warm(out, 1.3) as Buf, sr, 0.001, 0.08);
}

/** Thick rubber near its end: a groan that is dragged upwards in tiny steps, and a squeak on top that does not trust it. */
export function* skin(r: Rng, tight: number): Slow<Buf> {
  const dur = lerp(0.55, 1, tight) * r.range(0.92, 1.1), out = seconds(dur + 0.06, sr), n = new Noise(r), w = new Wander(n, 9, sr);
  const a = new Svf(lerp(300, 460, tight), 3.2, sr), b = new Svf(lerp(720, 1250, tight), 4, sr), c = new Svf(2300, 3, sr), lp = new Lp1(3800, sr);
  const lo = lerp(48, 66, tight) * r.range(0.93, 1.07), hi = lo * lerp(1.7, 2.7, tight), env = hump(0.025, dur, 0.09);
  let ph = 0.99, len = 1, level = 1, squeak = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr, x = clamp(t / dur);
    ph += (glide(lo, hi, x ** 1.3) * len * (1 + 0.12 * w.tick())) / sr;
    if (ph >= 1) (ph -= 1), (len = 1 + 0.2 * n.tick()), (level = 0.7 + 0.45 * Math.abs(n.tick()));
    // Sticks for most of the time, then slips.
    const v = (ph < 0.8 ? 0.28 * (ph / 0.8) : Math.cos((Math.PI * (ph - 0.8)) / 0.2) - 0.1) * level + (ph > 0.8 ? 0.5 * n.tick() : 0);
    squeak += (lerp(520, 1150, x) * (1 + 0.05 * w.tick())) / sr;
    if (squeak >= 1) squeak -= 1;
    const high = Math.sin(TAU * squeak) * tight * 0.35 * smooth(0.35, 0.9, x) * (0.4 + 0.6 * (1 - ph));
    out[i] = lp.tick((1.3 * a.tick(v) + 0.95 * b.tick(v) + 0.4 * c.tick(v) + 0.3 * v + high) * env(t));
    if ((i & PIECE) === PIECE) yield;
  }
  return finish(warm(out, 1.3) as Buf, sr, 0.001, 0.03);
}

/** The belly lets go: no crack at all, one enormous "BVOOOM", and then a rag the size of a sail that flaps until it hangs. */
export function* boom(r: Rng): Slow<Buf> {
  const out = seconds(1.75), n = new Noise(r), k = r.range(0.95, 1.05);
  addTone(out, 0, 1.2, (t) => k * (43 + 150 * Math.exp(-t / 0.05)), (t) => hit(0.002, 0.26)(t), { h2: 0.55, h3: 0.35 });
  addTone(out, 0, 0.7, (t) => k * (118 + 170 * Math.exp(-t / 0.045)), (t) => 0.6 * hit(0.002, 0.13)(t), { h2: 0.4, h3: 0.2 });
  yield;
  addNoise(out, n, 0, 1, (t) => glide(3200, 170, t / 0.3), 0.8, (t) => 1.1 * hit(0.0015, 0.15)(t), { kind: 'lp' });
  yield;
  let at = 0.16, gap = 0.074;
  for (let i = 0; at < 1.45; i++, at += gap, gap *= 1.09) {
    const g = 0.62 * Math.exp(-at / 0.6) * (i % 2 ? 0.75 : 1);
    addNoise(out, n, at, 0.11, (t) => glide(1050, 330, t / 0.08), 1.3, (t) => g * hit(0.006, 0.02)(t));
    addTone(out, at, 0.1, (t) => 96 + 50 * Math.exp(-t / 0.015), (t) => g * hit(0.004, 0.024)(t), { h2: 0.4 });
  }
  return finish(warm(out, 1.8) as Buf, SR, 0.0006, 0.1);
}

/** 0: the plug comes out of the vent, twisting: "eek-THWUP", and rolls. 1: the flap falls shut. */
export function valve(r: Rng, shut: number): Buf {
  const out = seconds(0.62), n = new Noise(r), tin = new Modes([[640, 0.05, 1], [1130, 0.04, 0.8], [1870, 0.03, 0.6], [2960, 0.018, 0.35]].map(([f, tau, gain]) => ({ f: f! * r.range(0.97, 1.03), tau: tau!, gain: gain! })));
  const ring = (at: number, g: number): void => {
    const i0 = Math.round(at * SR);
    for (let i = i0; i < Math.min(out.length, i0 + 0.3 * SR); i++) out[i]! += tin.tick(i - i0 < 40 ? g * n.tick() * 0.6 : 0);
  };
  if (shut) {
    ring(0, 1);
    addTone(out, 0, 0.1, (t) => 150 + 140 * Math.exp(-t / 0.01), (t) => 0.7 * hit(0.001, 0.02)(t), { h2: 0.3 });
    ring(0.075, 0.45);
    ring(0.12, 0.2);
  } else {
    // Rubber turns in tin.
    addTone(out, 0, 0.13, (t) => 480 * semis(7 * (t / 0.13) + 1.2 * Math.sin(TAU * 27 * t)), (t) => 0.5 * hump(0.004, 0.13, 0.02)(t), { h2: 0.4, h3: 0.4 });
    addTone(out, 0.14, 0.14, (t) => 190 + 420 * (1 - Math.exp(-t / 0.014)), (t) => 0.95 * hit(0.0015, 0.022)(t), { h2: 0.25 });
    addTone(out, 0.14, 0.18, (t) => 84 + 90 * Math.exp(-t / 0.02), (t) => 0.7 * hit(0.002, 0.04)(t), { h2: 0.3 });
    addNoise(out, n, 0.14, 0.09, (t) => glide(3000, 900, t / 0.06), 1, (t) => 0.5 * hit(0.001, 0.016)(t));
    ring(r.range(0.27, 0.31), 0.34);
    ring(r.range(0.37, 0.4), 0.16);
  }
  return finish(lowpass(out, 6800) as Buf);
}

/** A patch is slapped on, rubbed twice with the thumb, and gets one more smack, for luck. */
export function patch(r: Rng): Buf {
  const out = seconds(0.95), n = new Noise(r);
  const smack = (at: number, g: number, f: number): void => {
    addNoise(out, n, at, 0.09, (t) => glide(2300 * f, 800, t / 0.05), 1, (t) => g * hit(0.0008, 0.014)(t));
    addTone(out, at, 0.16, (t) => f * (112 + 150 * Math.exp(-t / 0.014)), (t) => 0.9 * g * hit(0.0016, 0.032)(t), { h2: 0.35 });
  };
  smack(0, 1, 1);
  // Two rubs: there, and back.
  let at = 0.17;
  for (const [a, b] of [[310, 520], [470, 290]] as const) {
    const d = r.range(0.13, 0.17), jerk = r.range(52, 70);
    addTone(out, at, d, (t) => glide(a, b, t / d) * r.range(0.99, 1.01), (t) => 0.42 * hump(0.02, d, 0.05)(t) * (0.45 + 0.55 * Math.abs(Math.sin(Math.PI * jerk * t))), { h2: 0.5, h3: 0.45 });
    addNoise(out, n, at, d, (t) => glide(a, b, t / d) * 3.2, 2, (t) => 0.4 * hump(0.02, d, 0.05)(t));
    at += d + r.range(0.02, 0.04);
  }
  smack(at + r.range(0.09, 0.13), 0.8, 1.16);
  return finish(lowpass(warm(out, 1.2), 6000) as Buf);
}

/** Two hands and a shoulder against twenty backs. No finesse. */
export function heft(r: Rng): Buf {
  const out = seconds(0.5, sr), n = new Noise(r), k = r.range(0.94, 1.08);
  for (const [at, g] of [[0, 0.8], [r.range(0.016, 0.03), 1]] as const) {
    addTone(out, at, 0.3, (t) => k * (86 + 130 * Math.exp(-t / 0.022)), (t) => g * hit(0.002, 0.045)(t), { h2: 0.4, h3: 0.2, sr });
    addNoise(out, n, at, 0.12, (t) => glide(1500, 420, t / 0.06), 0.9, (t) => 0.7 * g * hit(0.0015, 0.02)(t), { kind: 'lp', sr });
  }
  // The dough gives way, and closes again.
  addNoise(out, n, 0.05, 0.24, (t) => glide(300, 900, t / 0.2), 2.6, (t) => 0.7 * hump(0.03, 0.24, 0.08)(t) * (0.35 + 0.65 * Math.abs(Math.sin(TAU * 21 * t))), { sr });
  bubble(out, r.range(0.25, 0.29), 300 * k, 2.1, 0.06, 0.5);
  return finish(warm(out, 1.3) as Buf, sr);
}

/** One pipe of an organ that has lived on a roof: it coughs, speaks, and runs out of wind. At the tonic; `rate` makes it larger or smaller. */
export function pipe(r: Rng): Buf {
  const d = 1.25, out = seconds(d + 0.05), n = new Noise(r), f = 293.66, wind = r.range(5.2, 6.4);
  const env = hump(0.035, d, 0.4), pitch = (k: number) => (t: number): number => f * k * semis(-0.9 * Math.exp(-t / 0.03) - 0.5 * smooth(d - 0.45, d, t) + 0.07 * Math.sin(TAU * wind * t));
  for (const [k, a] of [[1, 0.5], [2, 0.34], [3, 0.16], [4, 0.17], [6, 0.07]] as const) addTone(out, 0, d, pitch(k), (t) => a * env(t) * (1 + 0.12 * Math.sin(TAU * wind * t)));
  addNoise(out, n, 0, 0.09, () => f * 5, 2.4, (t) => 0.4 * Math.exp(-t / 0.022));
  addNoise(out, n, 0, d, () => f * 3, 1.4, (t) => 0.035 * env(t));
  return finish(lowpass(out, 3800) as Buf);
}

const BLOWS: readonly (readonly (readonly [number, number, number])[])[] = [
  // [from, seconds, semitones it bends to]
  [[0, 0.11, 1], [0.17, 0.3, 0.5]],
  [[0, 0.42, 0.8]],
  [[0, 0.1, 0.5], [0.14, 0.1, 0.5], [0.28, 0.36, 1]],
  // Out of breath.
  [[0, 0.24, 1], [0.34, 0.5, -5]],
];
export const BLOWN = BLOWS.length;

/** A conductor's whistle with a pea in it. Kept below 2.6 kHz and rounded off: it is blown often, and should make you grin, not wince. */
export function* whistle(r: Rng, i: number): Slow<Buf> {
  const plan = BLOWS[i]!, last = plan[plan.length - 1]!, out = seconds(last[0] + last[1] + 0.12), n = new Noise(r), f = r.range(2120, 2240), pea = r.range(31, 36);
  for (const [at, d, bend] of plan) {
    const env = hump(0.008, d, Math.min(0.05, d * 0.3)), rattle = (t: number): number => 0.5 + 0.5 * Math.sin(TAU * pea * t * (1 - (bend < -2 ? 0.45 * (t / d) : 0)));
    const pitch = (t: number): number => f * semis(-2.5 * Math.exp(-t / 0.012) + bend * (t / d) ** 2 + 0.55 * rattle(t));
    addTone(out, at, d, pitch, (t) => 0.5 * env(t) * (0.32 + 0.68 * rattle(t)), { h2: 0.1 });
    addTone(out, at, d, (t) => pitch(t) * 1.074, (t) => 0.3 * env(t) * (0.3 + 0.7 * rattle(t)));
    addNoise(out, n, at, d, pitch, 3, (t) => 0.32 * env(t) * (0.4 + 0.6 * rattle(t)));
    // The cheeks behind it.
    addNoise(out, n, at, d, () => 750, 1.2, (t) => 0.16 * env(t));
    yield;
  }
  return finish(lowpass(out, 6000) as Buf);
}
