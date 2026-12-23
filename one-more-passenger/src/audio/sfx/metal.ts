import type { Rng } from '../../engine/rng.ts';
import { addNoise, addTone, finish, glide, hit, lerp, lowpass, Lp1, mixIn, Modes, Noise, PIECE, seconds, smooth, SR, TAU, warm, type Mode, type Slow } from './dsp.ts';

// Hard things: springs, rivets, coins, tools. Old and friendly ones; nothing here shines.

type Buf = Float32Array<ArrayBuffer>;

const partials = (f: number, list: readonly (readonly [number, number, number])[]): Mode[] =>
  list.map(([k, tau, gain]) => ({ f: f * k, tau, gain }));

/** Adds a struck thing: knock it with a `soft` mallet (seconds of contact) at time `at`. */
function strike(out: Float32Array, at: number, modes: readonly Mode[], amp: number, soft = 0.0004): void {
  const m = new Modes(modes);
  const i0 = Math.round(at * SR), n = Math.max(2, Math.round(soft * SR));
  const last = Math.max(...modes.map((x) => x.tau)) * 8;
  const end = Math.min(out.length, i0 + Math.round(last * SR));
  for (let i = i0; i < end; i++) {
    const k = i - i0;
    out[i]! += m.tick(k < n ? (amp * (1 - Math.cos((TAU * (k + 0.5)) / n))) / Math.sqrt(n) : 0);
  }
}

/** A tired leaf spring: it sticks and slips so slowly that you can nearly count it. `load` 0..1. */
export function* creak(r: Rng, load: number): Slow<Buf> {
  const dur = lerp(0.32, 0.62, load) * r.range(0.85, 1.15), out = seconds(dur + 0.2), n = new Noise(r);
  const base = r.range(0.9, 1.12) * lerp(1.1, 0.88, load);
  const m = new Modes(partials(255 * base, [[1, 0.03, 1], [1.71, 0.026, 0.9], [2.83, 0.02, 0.8], [4.35, 0.014, 0.5], [6.6, 0.009, 0.28], [9.4, 0.005, 0.1]]));
  const lo = lerp(26, 38, load) * r.range(0.9, 1.1), hi = lo * r.range(2.1, 3.2), turn = r.range(0.45, 0.75);
  const lp = new Lp1(4200);
  let ph = 0.99, len = 1;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, x = t / dur;
    let k = 0;
    if (x < 1) {
      ph += ((x < turn ? glide(lo, hi, x / turn) : glide(hi, lo * 1.3, (x - turn) / (1 - turn))) * len) / SR;
      if (ph >= 1) {
        ph -= 1;
        len = 1 + 0.16 * n.tick();
        k = (0.75 + 0.3 * n.tick()) * smooth(0, 0.18, x + 0.05) * (1 - smooth(0.75, 1, x));
      }
    }
    out[i] = lp.tick(m.tick(k * 5 + 0.05 * k * n.tick()));
    if ((i & PIECE) === PIECE) yield;
  }
  return finish(warm(out, 1.1) as Buf);
}

/** Ping, "pyeeew", and a small tink where it comes down. */
export function rivet(r: Rng): Buf {
  const out = seconds(0.95), f = r.range(1180, 1480);
  strike(out, 0, partials(f, [[1, 0.16, 1], [1.51, 0.1, 0.5], [2.32, 0.07, 0.4], [3.4, 0.035, 0.18]]), 1, 0.0005);
  addTone(out, 0, 0.05, (t) => 210 + 260 * Math.exp(-t / 0.008), (t) => 0.4 * hit(0.001, 0.012)(t));
  const top = r.range(2000, 2500), fly = r.range(0.26, 0.36), spin = r.range(24, 33);
  addTone(out, 0.03, fly, (t) => glide(top, top * 0.36, (t / fly) ** 0.8),
    (t) => 0.16 * smooth(0, 0.03, t) * Math.max(0, 1 - t / fly) * (0.6 + 0.4 * Math.sin(TAU * spin * t)), { h2: 0.12 });
  const down = r.range(0.5, 0.62);
  strike(out, down, partials(f * 1.32, [[1, 0.05, 1], [2.3, 0.03, 0.4]]), 0.2);
  strike(out, down + r.range(0.075, 0.1), partials(f * 1.36, [[1, 0.035, 1], [2.3, 0.02, 0.4]]), 0.09);
  return finish(lowpass(out, 6500) as Buf);
}

/** A coin dropped on coins: two clinks. Rings on `f`, so that it can climb a scale. */
export function coin(r: Rng, f: number): Buf {
  const out = seconds(0.4);
  // The two sides of a coin never ring quite alike; that shimmer is the difference between a coin and a beep.
  const modes = partials(f, [[1, 0.06, 0.7], [1.006, 0.075, 0.45], [2.38, 0.05, 0.75], [2.42, 0.065, 0.6], [3.93, 0.034, 0.65], [3.99, 0.04, 0.4], [5.6, 0.022, 0.4], [8.1, 0.012, 0.2]]);
  strike(out, 0, modes, 0.8, 0.0001);
  strike(out, r.range(0.026, 0.045), modes.map((m) => ({ ...m, f: m.f * r.range(0.997, 1.004) })), r.range(0.4, 0.6), 0.0001);
  // The palm under it.
  addTone(out, 0, 0.05, (t) => 330 + 200 * Math.exp(-t / 0.006), (t) => 0.22 * hit(0.0008, 0.01)(t));
  return finish(lowpass(out, 9000) as Buf);
}

/** The lid that rolls in a circle, faster and lower, until it lies flat. */
export function* hubcap(r: Rng): Slow<Buf> {
  const dur = r.range(1.45, 1.7), out = seconds(dur + 0.3), n = new Noise(r);
  const m = new Modes(partials(r.range(420, 480), [[1, 0.09, 0.9], [1.83, 0.08, 1], [2.72, 0.06, 0.8], [4.1, 0.04, 0.45], [5.9, 0.024, 0.2]]));
  const lp = new Lp1(3800);
  let ph = 0.99, side = 1;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, x = t / dur;
    let k = 0;
    if (x < 1) {
      // Euler's disk: the closer to the ground, the quicker the rim taps it.
      ph += Math.min(46, 6.2 * (1 - x * 0.985) ** -0.72) / SR;
      if (ph >= 1) {
        ph -= 1;
        side = -side;
        k = (0.9 + 0.2 * n.tick()) * (side > 0 ? 1 : 0.6) * lerp(1, 0.34, x);
      }
    }
    // Rubbing while it wobbles.
    const rub = x < 1 ? n.tick() * 0.02 * x * (0.5 + 0.5 * Math.sin(TAU * ph)) : 0;
    out[i] = lp.tick(m.tick(k * 3 + rub));
    if ((i & PIECE) === PIECE) yield;
  }
  yield;
  warm(out, 1);
  addTone(out, dur, 0.12, () => 130, (t) => 0.3 * hit(0.002, 0.03)(t), { h2: 0.4 });
  return finish(out);
}

/** Loose panels, a window, a glovebox: a loop of about 13 knocks a second. */
export function* rattle(r: Rng): Slow<Buf> {
  const len = 2.4, beats = 31, out = seconds(len), n = new Noise(r);
  const things = [
    partials(310, [[1, 0.022, 1], [2.1, 0.016, 0.7], [3.7, 0.01, 0.4]]),
    partials(620, [[1, 0.028, 0.8], [1.6, 0.02, 0.8], [2.9, 0.012, 0.4], [4.4, 0.006, 0.2]]),
    partials(1420, [[1, 0.02, 0.6], [2.2, 0.012, 0.35]]),
  ];
  const one = seconds(0.17);
  for (let k = 0; k < beats; k++) {
    if (k % 2 === 1) yield;
    one.fill(0);
    const accent = k % 2 === 0 ? 1 : 0.62;
    strike(one, 0, things[k % 5 === 3 ? 2 : k % 2]!, accent * r.range(0.6, 1.1), 0.0012);
    if (r.chance(0.5)) strike(one, r.range(0.012, 0.03), r.pick(things), accent * r.range(0.2, 0.5), 0.0008);
    addNoise(one, n, 0, 0.03, () => 900, 1, (t) => 0.3 * accent * hit(0.001, 0.007)(t));
    mixIn(out, one, ((k + r.range(-0.12, 0.12) + 1) / beats) * len, 1, 1, SR, true);
  }
  yield;
  return lowpass(warm(out, 1.1), 5000) as Buf;
}

/** A ratchet turning up seven teeth, faster. */
export function ratchet(r: Rng): Buf {
  const out = seconds(0.5);
  let t = 0, gap = r.range(0.062, 0.07);
  for (let k = 0; k < 7; k++) {
    const f = (1 + k * 0.045) * r.range(0.98, 1.02);
    strike(out, t, partials(760 * f, [[1, 0.012, 1], [2.24, 0.009, 0.8], [3.6, 0.005, 0.35]]), 0.8 + k * 0.05, 0.0004);
    addTone(out, t, 0.04, (x) => 190 + 120 * Math.exp(-x / 0.005), (x) => 0.3 * hit(0.001, 0.009)(x));
    t += gap;
    gap *= 0.88;
  }
  return finish(out);
}

/** A part drops into place. */
export function clank(r: Rng): Buf {
  const out = seconds(0.6), f = r.range(340, 380), n = new Noise(r);
  strike(out, 0, partials(f, [[1, 0.09, 1], [1.58, 0.075, 0.9], [2.43, 0.055, 0.7], [3.72, 0.035, 0.4], [5.35, 0.02, 0.2]]), 1, 0.001);
  addTone(out, 0, 0.15, (t) => 85 + 110 * Math.exp(-t / 0.014), (t) => 0.8 * hit(0.0012, 0.034)(t), { h2: 0.3 });
  addNoise(out, n, 0, 0.05, () => 1700, 1, (t) => 0.3 * hit(0.0006, 0.007)(t));
  strike(out, r.range(0.085, 0.1), partials(f * 1.04, [[1, 0.05, 1], [1.58, 0.04, 0.9], [2.43, 0.03, 0.5]]), 0.28, 0.001);
  return finish(warm(out, 1.2) as Buf);
}

/** Pot lid used as a cymbal, for fanfares. */
export function lid(r: Rng): Buf {
  const out = seconds(0.8), n = new Noise(r), modes: Mode[] = [];
  // Tin has no pitch of its own: many modes, anywhere.
  for (let k = 0; k < 22; k++) {
    const f = 430 * 15 ** ((k + r.range(0, 0.9)) / 22);
    modes.push({ f, tau: 0.17 * (430 / f) ** 0.35, gain: r.range(0.4, 1) });
  }
  strike(out, 0, modes, 0.35, 0.0002);
  addNoise(out, n, 0, 0.35, () => 3600, 0.8, (t) => 0.3 * hit(0.001, 0.05)(t));
  return finish(lowpass(out, 6500) as Buf);
}
