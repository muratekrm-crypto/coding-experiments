import type { Rng } from '../../engine/rng.ts';
import {
  addNoise, addTone, clamp, finish, glide, hit, hump, lerp, loopify, lowpass, Lp1, mixIn, Modes, Noise, PIECE, seconds, semis, smooth, SR, Svf, TAU, Wander, warm, type Slow,
} from './dsp.ts';

// Things that hold a note: whistles, horns, the little brass band, the motor.

type Buf = Float32Array<ArrayBuffer>;

/** Up while people fly, down while they fall. */
export function slideWhistle(r: Rng): Buf {
  const up = r.range(0.24, 0.32), down = r.range(0.72, 0.86), dur = up + down;
  const out = seconds(dur + 0.05), n = new Noise(r);
  const lo = r.range(560, 660), top = lo * r.range(2.3, 2.7), end = lo * 0.52, vib = r.range(5.5, 7);
  const f = (t: number): number => (t < up ? glide(lo, top, smooth(0, up, t)) : glide(top, end, ((t - up) / down) ** 1.25)) *
    (1 + 0.022 * clamp(t / dur) * Math.sin(TAU * vib * t));
  const amp = hump(0.02, dur, 0.13);
  addTone(out, 0, dur, f, (t) => 0.7 * amp(t) * (0.9 + 0.1 * Math.sin(TAU * vib * t + 1)), { h2: 0.12, h3: 0.09 });
  addNoise(out, n, 0, dur, f, 7, (t) => 0.3 * amp(t));
  return finish(out);
}

/**
 * Steam through a tin lid, as a loop, at about 1 kHz: two tones that rub against each other in a cloud of narrow noise.
 * `steady` 0 only sputters, 1 sings.
 */
export function* kettle(r: Rng, steady: number): Slow<Buf> {
  const fade = 0.4, out = seconds(2.9 + fade), n = new Noise(r);
  const w = new Wander(n, 3), q = new Wander(n, 13), a = new Svf(1000, 14), b = new Svf(1500, 9), water = new Svf(380, 3);
  // Steam is never still: pitch and strength shiver faster than one can follow, and that is what tells a whistle from a beep.
  const shiver = new Lp1(55), gust = new Lp1(90);
  let p1 = 0, p2 = 0, gate = 0, blip = 0;
  for (let i = 0; i < out.length; i++) {
    const k = 1 + 0.016 * w.tick() + 0.006 * q.tick() + 0.32 * shiver.tick(n.tick());
    p1 += (1000 * k) / SR;
    p2 += (1193 * k) / SR;
    if (p1 >= 1) p1 -= 1;
    if (p2 >= 1) p2 -= 1;
    if ((i & 1023) === 0) blip = n.tick() > lerp(0.1, -1, steady) ? lerp(0.55, 0.85, steady) + 0.2 * n.tick() : 0.05;
    gate += (blip - gate) * 0.0022;
    const x = n.tick();
    const tone = (0.6 * Math.sin(TAU * p1) + 0.24 * Math.sin(TAU * p2) + 0.08 * Math.sin(TAU * 2 * p1)) * (1 + 7 * gust.tick(n.tick()));
    out[i] = gate * (tone * lerp(0.4, 0.85, steady) + 4.5 * a.tick(x) + 2.2 * b.tick(x)) + lerp(1.1, 0.35, steady) * water.tick(x);
    if ((i & PIECE) === PIECE) yield;
  }
  yield;
  return loopify(out, fade);
}

/** Two rubber-bulb horns a third apart, a little out of tune with each other. A minibus that says "coo-ee". */
export function* horn(r: Rng, dur: number): Slow<Buf> {
  const out = seconds(dur + 0.12);
  const reeds = [349.2, 440 * 1.004].map((f) => ({ f, ph: r.next(), lip: new Svf(f * 3.1, 1.4) }));
  const bell = new Svf(1150, 1.1), lp = new Svf(3400, 0.8), n = new Noise(r), w = new Wander(n, 6);
  const env = hump(0.014, dur + 0.05, 0.075);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    // The bulb is squeezed: pitch slides in from below and sags at the end.
    const bend = semis(-2.2 * Math.exp(-t / 0.022) - 1.6 * smooth(dur - 0.03, dur + 0.06, t) + 0.12 * w.tick());
    let x = 0;
    for (const v of reeds) {
      v.ph += (v.f * bend) / SR;
      if (v.ph >= 1) v.ph -= 1;
      // A reed that closes for part of each turn: round, nasal, not a saw.
      const s = Math.sin(TAU * v.ph);
      x += 1.6 * v.lip.tick(Math.exp(9 * (s - 1)) - 0.13) + 0.8 * Math.exp(6 * (s - 1)) + 0.12 * s;
    }
    lp.tick(0.6 * x + 1.1 * bell.tick(x) + 0.02 * n.tick());
    out[i] = lp.lp * env(t);
    if ((i & PIECE) === PIECE) yield;
  }
  return finish(warm(out, 1.1) as Buf);
}

/** One note of the band at D4 (293.66 Hz): something between a trumpet and a comb with paper. */
export function* brass(r: Rng, dur: number): Slow<Buf> {
  const f0 = 293.66, out = seconds(dur + 0.1), n = new Noise(r), w = new Wander(n, 5);
  const a = new Svf(640, 1.4), b = new Svf(1350, 2), c = new Svf(2500, 2.2), lp = new Lp1(5200);
  const env = hump(0.018, dur + 0.03, 0.09), late = r.range(0.16, 0.22);
  let ph = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    ph += (f0 * semis(-1.6 * Math.exp(-t / 0.025) + 0.05 * w.tick() + 0.42 * smooth(late, late + 0.25, t) * Math.sin(TAU * 5.4 * t))) / SR;
    if (ph >= 1) ph -= 1;
    const lips = Math.exp(16 * (Math.cos(TAU * ph) - 1)) - 0.1;
    // Brass opens up: brighter while it is louder.
    const bright = 0.45 + 0.55 * hit(0.03, 0.35)(t);
    const x = lips * (1 + 0.12 * n.tick());
    out[i] = lp.tick(1.1 * a.tick(x) + bright * (1.5 * b.tick(x) + 1.1 * c.tick(x)) + 0.35 * lips) * env(t);
    if ((i & PIECE) === PIECE) yield;
  }
  return finish(warm(out, 1.3) as Buf);
}

/** A plucked zither note at D5 (587.33 Hz): three strings to a note, never quite in tune, with a small bell on top. */
export function* chime(r: Rng): Slow<Buf> {
  const f = 587.33, out = seconds(1.2), n = new Noise(r);
  for (const cents of [0, 5, -4]) {
    const period = SR / (f * 2 ** (cents / 1200)) - 0.5, size = Math.floor(period), part = period - size;
    const line = new Float32Array(size + 1), pick = Math.round(size * 0.17), soft = new Lp1(5200);
    // Plucked near one end: the difference of two noises, a pick's width apart.
    const raw = Float32Array.from({ length: size + 1 }, () => soft.tick(n.tick()));
    for (let i = 0; i <= size; i++) line[i] = raw[i]! - raw[(i + pick) % (size + 1)]!;
    let at = 0, last = 0;
    for (let i = 0; i < out.length; i++) {
      const next = at + 1 > size ? 0 : at + 1;
      // The string: what comes back is the mean of two neighbours (it dulls as it fades), read between samples to be in tune.
      const x = line[at]! + (line[next]! - line[at]!) * (1 - part);
      const y = 0.9965 * (0.5 * x + 0.5 * last);
      last = x;
      out[i]! += x * 0.5;
      line[at] = y;
      at = next;
    }
    yield;
  }
  warm(out, 0.8);
  addTone(out, 0, 0.9, () => f * 2.004, (t) => 0.1 * hit(0.002, 0.16)(t));
  addTone(out, 0, 0.3, () => f * 5.43, (t) => 0.05 * hit(0.001, 0.03)(t));
  return finish(lowpass(out, 7000) as Buf);
}

/** Frame drum: 0 = "dum" in the middle, 1 = "tek" on the rim. */
export function drum(r: Rng, rim: boolean): Buf {
  const out = seconds(rim ? 0.16 : 0.5), n = new Noise(r), k = r.range(0.97, 1.03);
  if (rim) {
    addNoise(out, n, 0, 0.08, () => 1900 * k, 1.6, (t) => 0.9 * hit(0.0006, 0.016)(t));
    addTone(out, 0, 0.12, () => 430 * k, (t) => 0.3 * hit(0.0008, 0.02)(t), { h2: 0.4 });
  } else {
    addTone(out, 0, 0.48, (t) => k * (82 + 60 * Math.exp(-t / 0.02)), (t) => hit(0.0018, 0.12)(t), { h2: 0.3, h3: 0.1 });
    addTone(out, 0, 0.3, () => 190 * k, (t) => 0.3 * hit(0.002, 0.06)(t));
    addNoise(out, n, 0, 0.05, () => 700, 0.8, (t) => 0.5 * hit(0.0008, 0.01)(t), { kind: 'lp' });
  }
  return finish(warm(out, 1.3) as Buf);
}

/** An old engine at rest, as a loop: 12 putts a second in groups of four, one of them weak. The faster it plays, the more it sings. */
export function* motor(r: Rng): Slow<Buf> {
  const putts = 24, len = putts / 12, out = seconds(len), n = new Noise(r), one = seconds(0.17);
  const level = [1, 0.74, 0.9, 0.5];
  for (let k = 0; k < putts; k++) {
    yield;
    one.fill(0);
    const g = level[k % 4]! * r.range(0.86, 1.08), at = ((k + (k % 4 === 3 ? 0.14 : 0) + r.range(-0.03, 0.03) + 1) / putts) * len;
    addTone(one, 0, 0.16, (t) => 58 + 58 * Math.exp(-t / 0.018), (t) => g * hit(0.004, 0.034)(t), { h2: 0.5, h3: 0.22 });
    addNoise(one, n, 0, 0.1, (t) => glide(620, 260, t / 0.05), 0.9, (t) => 0.5 * g * hit(0.003, 0.018)(t), { kind: 'lp' });
    // The exhaust pipe answers, the tappets tick.
    addTone(one, 0.004, 0.1, () => 178, (t) => 0.32 * g * hit(0.004, 0.022)(t));
    addNoise(one, n, 0.03, 0.02, () => 2100, 2.5, (t) => 0.1 * hit(0.0008, 0.004)(t));
    addNoise(one, n, 0.002, 0.07, () => 540, 2, (t) => 0.3 * g * hit(0.003, 0.014)(t));
    mixIn(out, one, at, 1, 1, SR, true);
  }
  yield;
  return warm(out, 1.4) as Buf;
}

/** Old brakes: two shoes that nearly agree on a note, a sag of the springs, a sneeze of air. */
export function* brake(r: Rng): Slow<Buf> {
  const dur = r.range(0.5, 0.65), out = seconds(dur + 0.62), n = new Noise(r), w = new Wander(n, 8);
  const a = r.range(1080, 1240), b = a * r.range(0.7, 0.78), lp = new Lp1(3600), env = hump(0.05, dur, 0.1), grind = new Lp1(45), judder = r.range(27, 34);
  let p1 = 0, p2 = 0;
  for (let i = 0; i < dur * SR; i++) {
    const t = i / SR, f = glide(a, b, (t / dur) ** 1.8) * (1 + 0.012 * w.tick() + 0.22 * grind.tick(n.tick()));
    p1 += f / SR;
    p2 += (f * 1.026) / SR;
    if (p1 >= 1) p1 -= 1;
    if (p2 >= 1) p2 -= 1;
    const s = Math.tanh(1.5 * Math.sin(TAU * p1) + 0.9 * Math.sin(TAU * p2));
    out[i] = lp.tick((s * (0.72 + 0.28 * Math.sin(TAU * judder * t)) + 0.35 * n.tick()) * env(t)) * 0.6;
    if ((i & PIECE) === PIECE) yield;
  }
  addTone(out, dur - 0.03, 0.3, (t) => 95 + 50 * Math.exp(-t / 0.03) + 12 * Math.sin(TAU * 7 * t), (t) => 0.6 * hit(0.004, 0.07)(t), { h2: 0.35 });
  addNoise(out, n, dur + 0.1, 0.45, (t) => glide(3400, 1500, t / 0.3), 0.7, (t) => 0.28 * hit(0.012, 0.08)(t));
  return finish(lowpass(out, 6500) as Buf);
}

/** "Cık!": the tongue leaves the palate. Around here it means no. */
export function tongue(r: Rng): Buf {
  const out = seconds(0.12), n = new Noise(r), f = r.range(0.94, 1.08);
  const mouth = new Modes([{ f: 1240 * f, tau: 0.0045, gain: 1 }, { f: 2550 * f, tau: 0.003, gain: 0.9 }, { f: 640 * f, tau: 0.005, gain: 0.4 }]);
  for (let i = 0; i < 0.06 * SR; i++) {
    const t = i / SR;
    out[i] = mouth.tick(n.tick() * (hit(0.0006, 0.0016)(t) + 0.5 * hit(0.0006, 0.0014)(Math.max(0, t - 0.009)) * (t > 0.009 ? 1 : 0)));
  }
  return finish(out);
}

/** A crowd of lungs, as a loop. The engine moves a filter over it with the breath. */
export function* air(r: Rng): Slow<Buf> {
  const fade = 0.5, out = seconds(3 + fade), n = new Noise(r);
  const lp = new Lp1(3500), many = [0, 1, 2, 3].map((k) => ({ w: new Wander(n, 2 + k), f: new Svf([620, 1150, 1900, 2900][k]!, 1.6) }));
  for (let i = 0; i < out.length; i++) {
    const x = n.tick();
    let y = 0;
    for (const v of many) y += v.f.tick(x) * (0.75 + 0.25 * v.w.tick());
    out[i] = lp.tick(y);
    if ((i & PIECE) === PIECE) yield;
  }
  yield;
  return loopify(out, fade);
}
