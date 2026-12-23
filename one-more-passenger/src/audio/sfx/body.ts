import type { Rng } from '../../engine/rng.ts';
import {
  addNoise, addTone, clamp, finish, glide, hit, hump, lerp, loopify, lowpass, Lp1, mixIn, Modes, Noise, PIECE, seconds, smooth, SR, Svf, TAU, Wander, warm, type Slow,
} from './dsp.ts';

// Soft things: corks, bellies, wet rubber, lips, slippers.

type Buf = Float32Array<ArrayBuffer>;

/** A bubble closing under water or a finger leaving a cheek: a short tone that runs upwards. */
function bubble(out: Float32Array, at: number, f: number, up: number, dur: number, amp: number): void {
  addTone(out, at, dur, (t) => f * up ** (t / dur), (t) => amp * smooth(0, dur * 0.18, t) * Math.max(0, 1 - t / dur) ** 1.6, { h2: 0.18 });
}

/**
 * Cork out of a bottle. The pitch shoots up while the opening widens; a perfect one leaves a wobbling "bloop" and a drip.
 * That bloop lies at about 806 Hz, so that `rate` can walk it up a scale. Takes differ in snap, belly and in where the drip falls.
 */
export function pop(r: Rng, perfect: boolean, i: number): Buf {
  const out = seconds(perfect ? 0.3 : 0.17), n = new Noise(r);
  const f0 = perfect ? 520 : 400 * [1, 1.09, 0.93, 1.04][i % 4]!, tau = [0.008, 0.0115, 0.0095, 0.013][i % 4]!, end = perfect ? 1.55 : 1.3;
  const start = [0.46, 0.38, 0.55, 0.42][i % 4]!;
  const f = (t: number): number => f0 * (start + (end - start) * (1 - Math.exp(-t / tau)));
  addTone(out, 0, 0.12, f, (t) => 0.9 * hit(0.0012, perfect ? 0.02 : 0.015)(t), { h2: 0.22, h3: 0.08 });
  // The lip of the bottle, and the weight of a person behind it.
  addNoise(out, n, 0, 0.03, (t) => glide(1500, 2600, t / 0.02), 1.4, (t) => (perfect ? 0.6 : 0.4) * hit(0.0006, 0.005)(t));
  const low = r.range(92, 118);
  addTone(out, 0, 0.15, (t) => low + 110 * Math.exp(-t / 0.02), (t) => 0.5 * hit(0.003, 0.033)(t));
  if (perfect) {
    // The skin round the hole settles like jelly.
    const wob = [17, 21, 14, 19][i % 4]!;
    const ring = (t: number): number => f0 * end * (1 + 0.028 * Math.exp(-t / 0.05) * Math.sin(TAU * wob * t + i));
    addTone(out, 0.008, 0.29, ring, (t) => 0.2 * hit(0.012, 0.055)(t));
    addTone(out, 0.008, 0.12, (t) => 2 * ring(t), (t) => 0.06 * hit(0.01, 0.022)(t));
    const drip = [0.052, 0.07, 0.06, 0.047][i % 4]!;
    bubble(out, drip, f0 * [2, 1.7, 2.3, 1.85][i % 4]!, 1.75, 0.034, 0.34);
    if (i % 2 === 1) bubble(out, drip + 0.042, f0 * 2.6, 1.6, 0.024, 0.14);
  } else addNoise(out, n, 0.004, 0.1, (t) => glide(900, 420, t / 0.06), 1.2, (t) => 0.3 * hit(0.004, 0.022)(t));
  return finish(warm(out, 1.1) as Buf);
}

/** Shoving a mattress into a mailbox. */
export function thud(r: Rng): Buf {
  const out = seconds(0.36), n = new Noise(r), f = r.range(0.92, 1.1);
  // Enough of it lies above 150 Hz to be heard on a laptop.
  addTone(out, 0, 0.34, (t) => f * (74 + 150 * Math.exp(-t / 0.03)), (t) => hit(0.002, 0.055)(t), { h2: 0.4, h3: 0.22 });
  addNoise(out, n, 0, 0.24, (t) => glide(1500, 300, t / 0.1), 0.8, (t) => 0.9 * hit(0.0015, 0.034)(t), { kind: 'lp' });
  // Its springs.
  const wob = r.range(8, 12);
  for (const [k, g] of [[1, 0.3], [1.62, 0.2], [2.41, 0.13]] as const) {
    addTone(out, 0.006, 0.3, (t) => 225 * f * k * (1 + 0.035 * Math.sin(TAU * wob * t)), (t) => g * hit(0.006, 0.07 / k)(t));
  }
  return finish(warm(out, 1.4) as Buf);
}

/** Belly against belly: wet skin letting go in small jerks, with bubbles in between. Every third take slides down instead of up. */
export function squelch(r: Rng, i: number): Buf {
  const dur = lerp(0.09, 0.18, (i % 4) / 3) * r.range(0.9, 1.1), out = seconds(dur + 0.05), n = new Noise(r);
  const lo = r.range(260, 420), hi = lo * r.range(2, 2.9), back = i % 3 === 1;
  const path = (t: number): number => (back ? glide(hi, lo, t / dur) : glide(lo, hi, t / dur));
  const flap = r.range(48, 90), ph = r.next();
  // A jerk opens fast and closes slowly: that flutter is what sounds wet.
  const jerk = (t: number): number => {
    const p = (flap * (1 + 0.5 * (t / dur)) * t + ph) % 1;
    return smooth(0, 0.12, p) * (1 - p) ** 1.5;
  };
  const env = hump(0.005, dur + 0.03, dur * 0.55);
  addNoise(out, n, 0, dur + 0.03, (t) => path(t) * 1.5, 4, (t) => 1.1 * env(t) * (0.12 + jerk(t)));
  addNoise(out, n, 0, dur + 0.03, (t) => path(t) * 3.6, 3, (t) => 0.75 * env(t) * (0.08 + jerk(t)));
  const count = 4 + (i % 3);
  for (let k = 0; k < count; k++) {
    const at = (k / count) * dur * r.range(0.8, 1.1);
    bubble(out, at, path(at) * r.range(0.85, 1.6), r.range(1.4, 2.2), r.range(0.012, 0.032), r.range(0.25, 0.6) * (1 - 0.5 * (at / dur)));
  }
  return finish(lowpass(warm(out, 1.2), 4800) as Buf);
}

/** Someone soft arriving on asphalt; big ones bounce. */
export function landing(r: Rng): Buf {
  const out = seconds(0.36), n = new Noise(r), f = r.range(0.85, 1.25);
  const flump = (at: number, g: number): void => {
    addTone(out, at, 0.2, (t) => f * (72 + 105 * Math.exp(-t / 0.024)), (t) => g * hit(0.002, 0.045)(t), { h2: 0.3 });
    addNoise(out, n, at, 0.12, (t) => glide(1300, 350, t / 0.06), 0.8, (t) => 1.1 * g * hit(0.001, 0.026)(t), { kind: 'lp' });
  };
  flump(0, 0.9);
  bubble(out, 0.018, r.range(260, 420), 1.8, 0.04, 0.35);
  if (r.chance(0.6)) flump(r.range(0.1, 0.14), 0.28);
  return finish(warm(out, 1.2) as Buf);
}

/** A slipper. */
export function step(r: Rng): Buf {
  const out = seconds(0.13), n = new Noise(r), f = r.range(0.85, 1.2);
  addNoise(out, n, 0, 0.06, (t) => f * glide(1500, 800, t / 0.03), 1.3, (t) => 1 * hit(0.0008, 0.01)(t));
  addTone(out, 0, 0.09, (t) => f * (120 + 90 * Math.exp(-t / 0.012)), (t) => 0.55 * hit(0.0015, 0.02)(t), { h2: 0.3 });
  // The sole claps after the heel.
  addNoise(out, n, r.range(0.026, 0.04), 0.05, () => f * 1050, 1.6, (t) => 0.5 * hit(0.001, 0.009)(t));
  return finish(out);
}

/**
 * Lips: they flap open 20 to 55 times a second, and every flap lets out a puff that the cheeks colour.
 * `size` 0 is a baby, 1 is a bus.
 */
export function* raspberry(r: Rng, size: number): Slow<Buf> {
  const dur = lerp(0.32, 1.05, size), out = seconds(dur + 0.1), n = new Noise(r);
  const w = new Wander(n, 6), wet = new Lp1(3200);
  const k = lerp(1.35, 0.85, size);
  const a = new Svf(210 * k, 2.2), b = new Svf(520 * k, 3), c = new Svf(1250 * k, 3), d = new Svf(2500, 2);
  const r0 = lerp(56, 47, size), r1 = lerp(34, 21, size);
  const env = hump(0.006, dur, dur * 0.22);
  let ph = 0.98, level = 1, open = 0.5;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, x = t / dur;
    // Bulges in the middle, then runs out of air.
    const rate = lerp(r0, r1, x ** 1.4) * (1 + 0.16 * w.tick() + 0.1 * Math.sin(Math.PI * x));
    ph += rate / SR;
    if (ph >= 1) {
      ph -= 1;
      level = (1 + 0.3 * n.tick()) * (x > 0.75 && n.tick() > lerp(0.9, -0.1, (x - 0.75) * 4) ? 0.15 : 1);
      open = 0.42 + 0.12 * n.tick();
    }
    const y = ph / open;
    const gate = y < 1 ? smooth(0, 0.12, y) * (1 - y) ** 0.8 : 0;
    const thump = y < 1 ? Math.sin(Math.PI * Math.min(1, y * 1.6)) * (1 - y) : 0;
    const v = (gate * n.tick() * 2.4 + thump * 1.2) * level * env(t);
    if ((i & 127) === 0) {
      const m = 1 + 0.18 * w.tick();
      b.set(520 * k * m, 3);
      c.set(1250 * k * m * lerp(1.1, 0.85, x), 3);
    }
    out[i] = wet.tick(1.1 * a.tick(v) + 1.1 * b.tick(v) + 1 * c.tick(v) + 0.45 * d.tick(v));
    if ((i & PIECE) === PIECE) yield;
  }
  return finish(warm(out, 2.2) as Buf);
}

/** The body lets go: not an explosion, a very large hot-water bottle. */
export function bang(r: Rng): Buf {
  const out = seconds(0.75), n = new Noise(r);
  addTone(out, 0, 0.6, (t) => 52 + 190 * Math.exp(-t / 0.035), (t) => hit(0.0015, 0.095)(t), { h2: 0.4, h3: 0.22 });
  addNoise(out, n, 0, 0.5, (t) => glide(3800, 260, t / 0.16), 0.8, (t) => 1.1 * hit(0.001, 0.07)(t), { kind: 'lp' });
  // The rubber flaps a few times before it hangs still.
  const flap = r.range(17, 21);
  addNoise(out, n, 0.05, 0.6, (t) => glide(900, 420, t / 0.5), 1.6,
    (t) => 0.4 * Math.exp(-t / 0.17) * Math.max(0, Math.sin(TAU * flap * t * (1 - 0.35 * t))) ** 3);
  bubble(out, 0.01, 300, 2.6, 0.07, 0.5);
  return finish(warm(out, 1.7) as Buf);
}

/** Finger on a balloon, one touch. For hover. */
export function dab(r: Rng): Buf {
  const out = seconds(0.06);
  const f = r.range(380, 430);
  addTone(out, 0, 0.055, (t) => f * (0.7 + 0.8 * (1 - Math.exp(-t / 0.011))), (t) => 0.7 * hit(0.002, 0.009)(t), { h2: 0.25 });
  addNoise(out, new Noise(r), 0, 0.03, () => 1500, 1, (t) => 0.12 * hit(0.001, 0.005)(t));
  return finish(out);
}

/** A rubber button: in with a squish, out with a little pop. */
export function button(r: Rng, up: boolean): Buf {
  const out = seconds(0.12), n = new Noise(r);
  if (up) {
    bubble(out, 0, 470, 2.1, 0.035, 0.8);
    addNoise(out, n, 0, 0.02, () => 1900, 1.2, (t) => 0.2 * hit(0.0006, 0.004)(t));
  } else {
    addTone(out, 0, 0.1, (t) => 180 + 210 * Math.exp(-t / 0.014), (t) => 0.8 * hit(0.001, 0.021)(t), { h2: 0.3 });
    addNoise(out, n, 0, 0.05, (t) => glide(1500, 700, t / 0.03), 2, (t) => 0.35 * hit(0.0008, 0.01)(t));
  }
  return finish(out);
}

/** The instant the hand touches a person: a small "fwp" that hides the loop's fade-in. */
export function grab(r: Rng): Buf {
  const out = seconds(0.16), n = new Noise(r);
  addNoise(out, n, 0, 0.09, (t) => glide(520, 1500, t / 0.06), 2.2, (t) => 0.6 * hit(0.0025, 0.022)(t));
  addTone(out, 0, 0.11, (t) => 135 + 60 * (t / 0.1), (t) => 0.8 * hit(0.0025, 0.028)(t), { h2: 0.3 });
  bubble(out, r.range(0.018, 0.03), r.range(300, 380), 1.8, 0.05, 0.5);
  return finish(out);
}

/**
 * Wet rubber being rubbed, as a loop: it sticks, stretches, slips, over and over. One slip is one period of the tone, and no
 * two are the same length. `grit` makes every second slip weaker, which the ear hears as a groan an octave below.
 * Pitch at rest: about 120 Hz.
 */
export function* rub(r: Rng, grit: number): Slow<Buf> {
  const fade = 0.35, out = seconds(3.1 + fade), n = new Noise(r);
  const slow = new Wander(n, 1.7), quick = new Wander(n, 9), lp = new Lp1(lerp(3200, 4600, grit));
  let ph = 0, len = 1, level = 1, odd = false, drop = 0.86, y = 0;
  for (let i = 0; i < out.length; i++) {
    const s = slow.tick(), q = quick.tick();
    ph += ((120 * 2 ** (0.28 * s + 0.11 * q)) / SR) * len;
    if (ph >= 1) {
      ph -= 1;
      odd = !odd;
      len = 1 + n.tick() * lerp(0.03, 0.11, grit);
      level = (1 + 0.18 * n.tick()) * (odd ? 1 - 0.65 * grit : 1);
      if (grit > 0 && n.tick() > 0.93) level = 0.1;
      drop = 0.86 + 0.05 * n.tick();
    }
    // Slow straight stretch, quick rounded slip, and a hiss of water while it slips.
    const wave = ph < drop ? (2 * ph) / drop - 1 : Math.cos((Math.PI * (ph - drop)) / (1 - drop));
    const x = lp.tick(wave * level * (0.8 + 0.2 * q) + n.tick() * (ph > drop ? 0.4 : 0.03));
    // Brings out the overtones: the filters after it need something to chew on.
    out[i] = 0.3 * x + 2.2 * (x - y);
    y = x;
    if ((i & PIECE) === PIECE) yield;
  }
  yield;
  warm(out, 1.3);
  yield;
  return loopify(out, fade);
}

/** The wet part of the squeeze: an endless handful of bubbles, some in clusters. */
export function* slosh(r: Rng): Slow<Buf> {
  const len = 3.7, out = seconds(len), n = new Noise(r), one = seconds(0.09);
  let t = 0, k = 0;
  while (t < len) {
    if (++k % 5 === 0) yield;
    const cluster = r.chance(0.3) ? r.int(4) + 3 : 1, base = r.range(300, 720);
    for (let k = 0; k < cluster; k++) {
      one.fill(0);
      const d = r.range(0.014, 0.05);
      bubble(one, 0, base * r.range(0.8, 1.3) * (1 + k * 0.09), r.range(1.4, 2.3), d, r.range(0.25, 0.9));
      addNoise(one, n, 0, d, (x) => base * 2.4 * (1 + x * 14), 4, (x) => 0.28 * hump(0.003, d, d * 0.6)(x));
      mixIn(out, one.subarray(0, Math.ceil(d * SR) + 1), t, 1, 1, SR, true);
      t += r.range(0.012, 0.03);
    }
    t += r.range(0.005, 0.075);
  }
  yield;
  warm(out, 1.1);
  yield;
  return lowpass(out, 5200) as Buf;
}

/** Cloth and rubber under tension: threads tick, faster and faster, over a rising groan. */
export function stretch(r: Rng, tight: number): Buf {
  const dur = lerp(0.55, 0.85, tight) * r.range(0.9, 1.1), out = seconds(dur + 0.08), n = new Noise(r);
  const f = (t: number): number => glide(lerp(420, 560, tight), lerp(900, 1700, tight), (t / dur) ** 1.5);
  addNoise(out, n, 0, dur, f, 2.6, (t) => 0.22 * hump(dur * 0.45, dur, 0.09)(t) * (0.7 + 0.3 * Math.sin(TAU * lerp(24, 46, t / dur) * t)));
  addTone(out, 0, dur, (t) => f(t) * 0.25 * (1 + 0.02 * Math.sin(TAU * 13 * t)), (t) => 0.3 * hump(dur * 0.5, dur, 0.07)(t), { h2: 0.5, h3: 0.35 });
  const threads = [900, 1350, 1800].map((q) => new Modes([{ f: q, tau: 0.003, gain: 1 }, { f: q * 1.62, tau: 0.0024, gain: 0.8 }, { f: q * 2.5, tau: 0.0016, gain: 0.35 }]));
  let cloth = threads[0]!;
  let next = 0.03;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    let x = 0;
    if (t >= next && t < dur) {
      x = r.range(0.4, 1.4);
      cloth = threads[r.int(3)]!;
      next = t + r.range(0.5, 1.5) / lerp(14, lerp(60, 110, tight), t / dur);
    }
    out[i]! += cloth.tick(x) * 0.8;
  }
  return finish(out);
}

/** A cheek pulled across a window: it holds, chirps, holds, chirps. */
export function glass(r: Rng, i: number): Buf {
  const parts = 1 + ((i + 1) % 3), dur = 0.14 + parts * r.range(0.075, 0.095), out = seconds(dur + 0.04), n = new Noise(r);
  const w = new Wander(n, 14), body = new Svf(1300, 1.1), lp = new Lp1(3400), env = hump(0.012, dur, dur * 0.3);
  const a = r.range(560, 700), jerk = r.range(42, 66);
  // Each part starts low, jumps up and sags; the next starts somewhere else.
  const plan = Array.from({ length: parts + 1 }, (_, k) => ({ lo: a * (1 + 0.16 * (k % 2)) * r.range(0.92, 1.08), up: r.range(1.35, 1.75) }));
  let ph = 0;
  for (let k = 0; k < out.length; k++) {
    const t = k / SR, x = clamp(t / dur) * (parts + 1), p = plan[Math.min(parts, x | 0)]!, u = x % 1;
    const f = p.lo * p.up ** (smooth(0, 0.35, u) - 0.45 * smooth(0.4, 1, u)) * (1 + 0.05 * w.tick());
    ph += f / SR;
    if (ph >= 1) ph -= 1;
    const s = Math.tanh(1.8 * Math.sin(TAU * ph) + 0.7 * Math.sin(TAU * 2 * ph));
    const stick = (0.3 + 0.7 * Math.abs(Math.sin(Math.PI * jerk * t))) * (0.35 + 0.65 * smooth(0, 0.2, u) * (1 - smooth(0.85, 1, u)));
    const v = (s + 0.4 * n.tick()) * stick * env(t);
    out[k] = lp.tick(0.5 * v + body.tick(v));
  }
  return finish(out);
}
