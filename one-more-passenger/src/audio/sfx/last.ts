import type { Rng } from '../../engine/rng.ts';
import { addNoise, addTone, clamp, finish, glide, hit, hump, lerp, loopify, lowpass, Lp1, mixIn, Noise, PIECE, seconds, semis, smooth, Svf, TAU, VOICE_SR, Wander, warm, type Slow } from './dsp.ts';
import { REACTIONS } from './speech.ts';
import { speak, SPEAKERS, type Contour, type Seg, type Speaker, type SpeakerId } from './voice.ts';

// The end of the road: a street with nobody in it, one more passenger, and a million people who would like to get off.

type Buf = Float32Array<ArrayBuffer>;
const sr = VOICE_SR;

/** Wind in a street without anybody to stand in its way, as a loop. Hollow, with a note in it that is not quite one. */
export function* gust(r: Rng): Slow<Buf> {
  const fade = 1.2, out = seconds(8 + fade, sr), n = new Noise(r), body = new Svf(320, 1.1, sr), gap = new Svf(640, 9, sr), key = new Svf(980, 14, sr), a = new Wander(n, 0.45, sr), b = new Wander(n, 1.3, sr);
  for (let j = 0; j < out.length; j++) {
    const x = n.tick(), w = a.tick(), v = b.tick();
    if ((j & 63) === 0) (body.set(260 * 2 ** (0.5 * w), 1.1), gap.set(560 * 2 ** (0.45 * w + 0.12 * v), 9), key.set(930 * 2 ** (0.35 * w + 0.1 * v), 14));
    const g = 0.55 + 0.4 * w + 0.12 * v;
    out[j] = g * (1.1 * body.tick(x) + 0.5 * gap.tick(x) + 0.22 * key.tick(x) * clamp(w + 0.4));
    if ((j & PIECE) === PIECE) yield;
  }
  yield;
  return loopify(out, fade, sr);
}

/** A plastic bag that has seen everything. It fills, hops, and scrapes along the kerb. */
export function* bag(r: Rng, i: number): Slow<Buf> {
  const d = i ? 1.7 : 1.25, out = seconds(d + 0.1, sr), n = new Noise(r), lobe = (t: number): number => Math.max(0, Math.sin((Math.PI * t) / d)) * (0.45 + 0.55 * Math.sin(TAU * (i ? 1.6 : 2.2) * t + 0.6) ** 2);
  for (let t = 0.01; t < d; t += r.range(0.003, 0.03) / (0.35 + lobe(t))) {
    const g = lobe(t) * r.next() ** 2.5;
    addNoise(out, n, t, 0.012, () => r.range(2200, 5600), 1.6, (u) => 0.9 * g * hit(0.0004, 0.0022)(u), { sr });
  }
  yield;
  addNoise(out, n, 0, d, (t) => 1500 + 900 * lobe(t), 0.8, (t) => 0.16 * lobe(t), { sr });
  // The hop.
  addNoise(out, n, 0.55 * d, 0.12, (t) => glide(900, 420, t / 0.08), 1, (t) => 0.35 * hit(0.004, 0.022)(t), { sr });
  return finish(out, sr, 0.004, 0.08);
}

/**
 * What the driver does, who has not left that seat since the beginning. 0: the handbrake. 1: the seat gets its shape back. 2: the driver's door, which has never been used.
 * 3: it shuts. 4: a jacket is pulled straight.
 */
export function* cab(r: Rng, i: number): Slow<Buf> {
  const n = new Noise(r);
  if (i === 0) {
    const out = seconds(0.75, sr);
    for (let k = 0; k < 7; k++) addNoise(out, n, 0.045 * k, 0.03, () => 1500 + 130 * k, 2.4, (t) => 0.6 * hit(0.0005, 0.004)(t), { sr });
    addTone(out, 0.36, 0.2, (t) => 120 + 120 * Math.exp(-t / 0.012), (t) => 0.8 * hit(0.001, 0.03)(t), { h2: 0.5, sr });
    return finish(warm(out, 1.1) as Buf, sr, 0.0006, 0.05);
  }
  if (i === 1) {
    const out = seconds(1.1, sr);
    addNoise(out, n, 0, 1, (t) => glide(500, 1300, t), 1.2, (t) => 0.4 * hump(0.06, 1, 0.5)(t), { sr });
    for (const [at, f] of [[0.05, 210], [0.3, 262], [0.52, 330]] as const) addTone(out, at, 0.3, (t) => f * (1 + 0.25 * smooth(0, 0.25, t)) * (1 + 0.03 * Math.sin(TAU * 34 * t)), (t) => 0.3 * hump(0.02, 0.3, 0.1)(t), { h2: 0.6, h3: 0.4, sr });
    return finish(warm(out, 1) as Buf, sr, 0.004, 0.08);
  }
  if (i === 2) {
    // A latch, and a hinge with a question.
    const out = seconds(1.7, sr);
    addNoise(out, n, 0, 0.05, () => 1300, 1.4, (t) => 0.9 * hit(0.0006, 0.007)(t), { sr });
    addTone(out, 0, 0.12, () => 240, (t) => 0.5 * hit(0.001, 0.02)(t), { h2: 0.5, sr });
    yield;
    let ph = 0;
    const box = new Svf(900, 3, sr), low = new Svf(420, 2.5, sr);
    for (let j = Math.round(0.16 * sr); j < 1.55 * sr; j++) {
      const t = j / sr - 0.16, x = t / 1.39, f = lerp(34, 92, Math.sin(Math.PI * clamp(x * 1.15)) ** 1.4) * (1 + 0.5 * smooth(0.72, 1, x));
      ph += (f * (1 + 0.06 * n.tick())) / sr;
      let k = 0;
      if (ph >= 1) (ph -= 1), (k = 1);
      if ((j & 63) === 0) box.set(glide(620, 1500, smooth(0, 1, x)), 3);
      out[j]! += 5 * (box.tick(k) + 0.7 * low.tick(k)) * hump(0.05, 1.39, 0.12)(t);
      if ((j & PIECE) === PIECE) yield;
    }
    return finish(warm(out, 1.2) as Buf, sr, 0.0006, 0.06);
  }
  if (i === 3) {
    const out = seconds(0.7, sr);
    addTone(out, 0, 0.35, (t) => 74 + 110 * Math.exp(-t / 0.016), (t) => hit(0.0015, 0.055)(t), { h2: 0.5, h3: 0.3, sr });
    addNoise(out, n, 0, 0.12, () => 900, 0.8, (t) => 0.7 * hit(0.0008, 0.016)(t), { sr });
    for (const [at, g] of [[0.05, 0.4], [0.1, 0.25], [0.17, 0.12]] as const) addNoise(out, n, at, 0.04, () => 2300, 3, (t) => g * hit(0.0005, 0.008)(t), { sr });
    return finish(warm(out, 1.1) as Buf, sr, 0.0006, 0.06);
  }
  const out = seconds(0.8, sr);
  for (const at of [0, 0.3]) addNoise(out, n, at, 0.24, (t) => glide(700, 1800, t / 0.2), 0.9, (t) => 0.5 * hump(0.02, 0.24, 0.1)(t), { sr });
  addNoise(out, n, 0.26, 0.03, () => 2600, 1.5, (t) => 0.4 * hit(0.0006, 0.005)(t), { sr });
  return finish(out, sr, 0.004, 0.05);
}
/** Good leather shoes, for once. Heel, then toe. */
export function shoe(r: Rng, i: number): Buf {
  const out = seconds(0.36, sr), n = new Noise(r), k = r.range(0.94, 1.06) * (i % 2 ? 0.95 : 1.03), toe = r.range(0.075, 0.095);
  for (const [at, g, f] of [[0, 1, 1050], [toe, 0.45, 1700]] as const) {
    addNoise(out, n, at, 0.05, () => f * k, 1.1, (t) => 0.7 * g * hit(0.0007, 0.007)(t), { sr });
    addTone(out, at, 0.12, (t) => k * (at ? 260 : 170) * (1 + 0.6 * Math.exp(-t / 0.006)), (t) => 0.6 * g * hit(0.001, 0.018)(t), { h2: 0.4, sr });
  }
  // Grit.
  addNoise(out, n, 0.02, 0.2, () => 3300, 0.9, (t) => 0.09 * hump(0.02, 0.2, 0.12)(t), { sr });
  return finish(out, sr, 0.0006, 0.05);
}

/**
 * A million people breathe once, together: in through a million noses, a moment in which there is all the air there is, and out. No voice, no hurry. Two sides that
 * do not quite agree.
 */
export function* lungful(r: Rng): Slow<[Buf, Buf]> {
  const inTo = 1.5, hold = 1.95, end = 6.6, sides: Buf[] = [];
  for (const side of [0, 1]) {
    const out = seconds(end + 0.1, sr), n = new Noise(r), w = new Wander(n, 2.2, sr), a = new Svf(600, 1.5, sr), b = new Svf(1300, 1.6, sr), low = new Svf(150, 0.9, sr), lp = new Lp1(4200, sr), late = side ? 0.05 : 0;
    for (let j = 0; j < out.length; j++) {
      const t = Math.max(0, j / sr - late), x = clamp((t - hold) / (end - hold));
      const up = smooth(0, inTo * 0.7, t) * (1 - smooth(inTo - 0.12, inTo + 0.1, t)), down = smooth(0, 0.35, t - hold) * Math.exp(-2.6 * x) * (1 - smooth(0.82, 1, x));
      if ((j & 63) === 0) {
        if (t < hold) (a.set(glide(520, 1150, t / inTo), 1.5), b.set(glide(1300, 2700, t / inTo), 1.6));
        else (a.set(glide(760, 300, x ** 0.7), 1.3), b.set(glide(1500, 620, x ** 0.7), 1.4));
      }
      const q = n.tick(), v = 1 + 0.14 * w.tick();
      out[j] = v * lp.tick(0.62 * up * (0.9 * a.tick(q) + 0.55 * b.tick(q)) + down * (1.5 * a.tick(q) + 0.6 * b.tick(q) + 1.5 * low.tick(q)));
      if ((j & PIECE) === PIECE) yield;
    }
    sides.push(finish(out, sr, 0.02, 0.25));
    yield;
  }
  return sides as [Buf, Buf];
}

/** Tyres on an empty road, without an engine, as a loop: one of them has a stone in it. */
export function* tyres(r: Rng): Slow<Buf> {
  const len = 2.4, turns = 6, out = seconds(len, sr), fade = 0.3, long = seconds(len + fade, sr), n = new Noise(r), a = new Svf(210, 0.9, sr), b = new Svf(900, 0.8, sr), w = new Wander(n, 6, sr);
  for (let j = 0; j < long.length; j++) {
    const x = n.tick();
    long[j] = (1.1 * a.tick(x) + 0.32 * b.tick(x)) * (0.8 + 0.2 * w.tick());
    if ((j & PIECE) === PIECE) yield;
  }
  out.set(loopify(long, fade, sr));
  const one = seconds(0.06, sr);
  for (let k = 0; k < turns; k++) {
    one.fill(0);
    addNoise(one, n, 0, 0.03, () => 1900, 1.4, (t) => 0.32 * hit(0.0008, 0.004)(t), { sr });
    addTone(one, 0, 0.05, () => 330, (t) => 0.16 * hit(0.001, 0.008)(t), { sr });
    mixIn(out, one, (k * len) / turns, 1, 1, sr, true);
  }
  return out;
}

/**
 * "Inecek var!" As one calls it, in every dolmuş there ever was: a run-up, the "cek" up on the tips of its toes and held, a breath of nothing, and "vaar" that
 * comes down again and is a little sorry for the trouble. 0: from very deep inside. 1: once more, as nobody seems to have heard.
 */
export function inecek(r: Rng, i: number): Buf {
  const me: Speaker = { ...SPEAKERS.nine, f0: 232, tract: 1.17, rough: 0.16, tremor: 0.3, breath: 0.18 };
  const s = (ph: Seg['ph'], d: number, a = 1): Seg => ({ ph, d, a }), k = i ? 1.12 : 1;
  const segs = [s('i', 0.13, 1.3), s('n', 0.075, 1.1), s('e', 0.12, 1.1), s('c', 0.085, 1.5), s('e', 0.3 * k, 1.1), s('k', 0.12, 1.2), s('_', 0.02), s('v', 0.075, 1.1), s('a', 0.44 * k, 1.1), s('r', 0.12, 1), s('h', 0.05, 0.35)];
  const cek = 0.41, var_ = cek + 0.3 * k + 0.14;
  const tune: Contour = [[0, 0], [0.13, 0.5], [0.3, 2], [cek, 6.4], [cek + 0.12, 7.2], [cek + 0.3 * k, 6.8], [var_ + 0.07, 4.6], [var_ + 0.24, 4.2], [var_ + 0.5 * k, -1], [var_ + 0.7 * k, -3]];
  return finish(speak(r, me, segs, tune, { effort: i ? 0.72 : 0.6, vibrato: 0.18, lag: 0.017 }), sr, 0.004, 0.05);
}

/** A million people hear that somebody wants to get off. It begins with one, and then it goes through the house: "aaaaah…". Two sides. */
export function* groan(r: Rng): Slow<[Buf, Buf]> {
  const dur = 5, sides: Buf[] = [], who: readonly SpeakerId[] = ['usta', 'abla', 'dede', 'teyze', 'abi', 'nine', 'genc', 'cocuk'];
  for (const side of [0, 1]) {
    const out = seconds(dur + 0.3, sr), n = new Noise(r), a = new Svf(700, 2.1, sr), b = new Svf(1150, 2.4, sr), low = new Svf(180, 1, sr), lp = new Lp1(3200, sr);
    const cords = Array.from({ length: 14 }, () => ({ f: r.pick([82, 98, 110, 123, 147, 165, 196, 220]) * r.range(0.97, 1.03), ph: r.next(), late: 1.1 * r.next() ** 1.5, step: 0, loud: 0 }));
    for (let j = 0; j < out.length; j++) {
      const t = j / sr, x = clamp(t / dur), env = smooth(0, 1.1, t) * Math.exp(-1.9 * x) * (1 - smooth(0.78, 1, x));
      if ((j & 63) === 0) {
        (a.set(lerp(760, 340, smooth(0.1, 0.9, x)), 2.1), b.set(lerp(1230, 700, smooth(0.1, 0.9, x)), 2.4));
        for (const c of cords) {
          const u = Math.max(0, t - c.late);
          c.step = (c.f * semis(3 * smooth(0, 0.3, u) - 8.5 * smooth(0.35, 3.4, u))) / sr;
          c.loud = 0.3 * smooth(0, 0.25, u);
        }
      }
      let v = 0.7 * n.tick();
      for (const c of cords) {
        c.ph += c.step;
        if (c.ph >= 1) c.ph -= 1;
        const y = 1 - c.ph, yy = y * y;
        v += (yy * yy * y - 0.166) * c.loud;
      }
      out[j] = env * lp.tick(1.5 * a.tick(v) + b.tick(v) + 1.2 * low.tick(v));
      if ((j & PIECE) === PIECE) yield;
    }
    for (let k = 0; k < 7; k++) {
      mixIn(out, REACTIONS.sigh(r, SPEAKERS[who[(k * 2 + side) % 8]!]), 0.1 + 2.6 * (k / 7) ** 1.3 + r.range(0, 0.2), k ? 0.2 : 0.42, r.range(0.86, 1.05), sr);
      yield;
    }
    sides.push(finish(warm(out, 1.2) as Buf, sr, 0.01, 0.25));
    yield;
  }
  return sides as [Buf, Buf];
}

/** Everybody gets out, as a loop: thousands of soles, bags, a wheel of a pram; and now and then one comes out of the door with a small pop. */
export function* pouring(r: Rng): Slow<[Buf, Buf]> {
  const len = 6, sides: Buf[] = [];
  for (let side = 0; side < 2; side++) {
    const fade = 0.4, long = seconds(len + fade, sr), n = new Noise(r), a = new Svf(330, 0.8, sr), b = new Svf(1500, 0.7, sr), w = new Wander(n, 8, sr);
    for (let j = 0; j < long.length; j++) {
      const x = n.tick() * (0.75 + 0.35 * w.tick());
      long[j] = 0.3 * a.tick(x) + 0.1 * b.tick(x);
      if ((j & PIECE) === PIECE) yield;
    }
    const out = loopify(long, fade, sr), one = seconds(0.12, sr);
    for (let k = 0; k < 170; k++) {
      one.fill(0);
      const f = r.range(300, 1100);
      addNoise(one, n, 0, 0.05, () => f, 1, (t) => hit(0.0012, r.range(0.004, 0.01))(t), { sr });
      addTone(one, 0, 0.08, (t) => 90 + f * 0.12 + 80 * Math.exp(-t / 0.008), (t) => 0.7 * hit(0.0015, 0.014)(t), { sr });
      mixIn(out, one, r.range(0, len), r.range(0.12, 0.5), 1, sr, true);
      if (k % 20 === 19) yield;
    }
    for (let k = 0; k < 9; k++) {
      one.fill(0);
      const f = r.range(330, 640);
      addTone(one, 0, 0.1, (t) => f * (0.6 + 0.9 * (1 - Math.exp(-t / 0.014))), (t) => 0.7 * hit(0.0015, 0.018)(t), { h2: 0.2, sr });
      mixIn(out, one, ((k + r.next()) * len) / 9, r.range(0.4, 0.8), 1, sr, true);
    }
    sides.push(lowpass(out, 6500, sr) as Buf);
    yield;
  }
  return sides as [Buf, Buf];
}
