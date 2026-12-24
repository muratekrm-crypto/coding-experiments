import type { Rng } from '../../engine/rng.ts';
import type { AudioEngine } from '../engine.ts';
import { DoughSounds } from './act2.ts';
import type { Recipe } from './bank.ts';
import { spotOf, type Where } from './desk.ts';
import { addNoise, addTone, clamp, dB, finish, glide, hit, hump, lerp, lowpass, mixIn, Modes, Noise, PIECE, seconds, smooth, SR, TAU, warm, type Slow } from './dsp.ts';
import { Loop, type Spot } from './loops.ts';

// What is heard at stops where something is going on: rain, umbrellas, a camera, the school bell, thieves with wings; and a big spring.

type Buf = Float32Array<ArrayBuffer>;

/** An umbrella springs open: the catch, the air, the cloth. Fwump. */
export function brolly(r: Rng): Buf {
  const out = seconds(0.5), n = new Noise(r), k = r.range(0.9, 1.12);
  addNoise(out, n, 0, 0.02, () => 2600 * k, 2, (t) => 0.3 * hit(0.0005, 0.004)(t));
  addNoise(out, n, 0.01, 0.12, (t) => glide(260, 1150, t / 0.07) * k, 0.8, (t) => 0.75 * smooth(0, 0.06, t) * (1 - smooth(0.07, 0.12, t)));
  addNoise(out, n, 0.078, 0.2, () => 620 * k, 0.7, (t) => 0.8 * hit(0.001, 0.028)(t), { kind: 'lp' });
  addTone(out, 0.076, 0.26, (t) => k * (96 + 90 * Math.exp(-t / 0.016)), (t) => 0.95 * hit(0.002, 0.06)(t), { h2: 0.3 });
  // The ribs still shiver.
  for (let i = 0; i < 4; i++) addNoise(out, n, 0.15 + 0.045 * i, 0.03, () => (900 - 90 * i) * k, 1.4, (t) => (0.2 - 0.04 * i) * hit(0.002, 0.008)(t));
  return finish(lowpass(warm(out, 1.3), 7000) as Buf);
}

/** Ka-chick; and the wheel that winds the film on. */
export function shutter(r: Rng): Buf {
  const out = seconds(0.62), n = new Noise(r), k = r.range(0.95, 1.06);
  for (const [at, f, a] of [[0, 1500, 0.8], [0.062, 2300, 1]] as const) {
    addNoise(out, n, at, 0.05, () => f * k, 1.8, (t) => a * hit(0.0006, 0.008)(t));
    addTone(out, at, 0.06, () => f * 0.36 * k, (t) => 0.5 * a * hit(0.001, 0.012)(t), { h2: 0.4 });
  }
  for (let i = 0; i < 9; i++) addNoise(out, n, 0.2 + i * 0.036 * (1 + 0.012 * i), 0.012, () => (1700 + 40 * i) * k, 3, (t) => 0.24 * hit(0.0006, 0.003)(t));
  return finish(lowpass(out, 6500) as Buf);
}

/** The bell over the school door, as loud as the freedom that it means. */
export function* bell(r: Rng): Slow<Buf> {
  const out = seconds(1.5), f = 988, n = new Noise(r);
  const m = new Modes([[1, 0.3, 0.8], [1.004, 0.34, 0.5], [2.41, 0.16, 0.5], [3.02, 0.12, 0.3], [4.6, 0.05, 0.16]].map(([k, tau, gain]) => ({ f: f * k!, tau: tau!, gain: gain! })));
  let next = 0;
  let knock = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    if (t >= next && t < 1.02) {
      next = t + (1 / 15) * (1 + 0.1 * n.tick());
      knock = 24;
    }
    out[i] = m.tick(knock > 0 ? (0.16 + 0.03 * n.tick()) * Math.sin((Math.PI * knock--) / 24) : 0);
    if ((i & PIECE) === PIECE) yield;
  }
  return finish(lowpass(warm(out, 0.9), 5200) as Buf, SR, 0.0006, 0.12);
}

/** Wings, in a hurry. */
export function flap(r: Rng): Buf {
  const out = seconds(0.8), n = new Noise(r);
  let at = 0;
  for (let i = 0; i < 8; i++) {
    const a = 1 - 0.1 * i, f = r.range(620, 900);
    addNoise(out, n, at, 0.075, (t) => glide(f, f * 0.55, t / 0.06), 1.1, (t) => 0.8 * a * hump(0.012, 0.06, 0.04)(t));
    addTone(out, at + 0.012, 0.05, () => 128, (t) => 0.26 * a * hit(0.004, 0.012)(t));
    at += r.range(0.062, 0.082) * (1 + 0.05 * i);
  }
  return finish(lowpass(out, 4200) as Buf);
}

/** Guruu, guruu. It means nothing by it. */
export function coo(r: Rng): Buf {
  const out = seconds(1), f = r.range(330, 400), shake = r.range(21, 26);
  for (const [at, d, a, b] of [[0, 0.16, 0.92, 1.05], [0.2, 0.5, 1.12, 0.82]] as const) {
    addTone(out, at, d, (t) => f * lerp(a, b, t / d) * (1 + 0.035 * Math.sin(TAU * shake * t)), (t) => 0.7 * hump(0.03, d, 0.08)(t) * (0.55 + 0.45 * Math.sin(TAU * shake * t + 1)), { h2: 0.12 });
  }
  return finish(out as Buf, SR, 0.002, 0.04);
}

/** Boing: a big soft spring lets go. */
export function boing(r: Rng): Buf {
  const out = seconds(0.95), k = r.range(0.92, 1.1);
  addTone(out, 0, 0.92, (t) => k * (150 + 90 * smooth(0, 0.5, t)) * (1 + 0.32 * Math.exp(-t / 0.3) * Math.sin(TAU * (13 - 6 * t) * t)), (t) => 0.8 * hit(0.003, 0.24)(t), { h2: 0.5, h3: 0.3 });
  addTone(out, 0, 0.5, (t) => k * 610 * (1 + 0.2 * Math.exp(-t / 0.2) * Math.sin(TAU * (13 - 6 * t) * t)), (t) => 0.16 * hit(0.002, 0.1)(t));
  return finish(lowpass(warm(out, 1.2), 4500) as Buf);
}

/** Rain on tin and stone, as a loop. */
export function* drizzle(r: Rng): Slow<Buf> {
  const len = 3, out = seconds(len), fade = Math.round(0.25 * SR), n = new Noise(r);
  const long = seconds(len + 0.25);
  addNoise(long, n, 0, len + 0.25, () => 2100, 0.5, () => 0.3);
  yield;
  addNoise(long, n, 0, len + 0.25, () => 420, 0.6, () => 0.2);
  yield;
  for (let i = 0; i < out.length; i++) {
    const u = i < fade ? i / fade : 1;
    out[i] = long[i]! * Math.sqrt(u) + (i < fade ? long[out.length + i]! * Math.sqrt(1 - u) : 0);
  }
  yield;
  // Those that are heard one by one.
  const one = seconds(0.05);
  for (let k = 0; k < 90; k++) {
    one.fill(0);
    const tin = r.chance(0.4), f = tin ? r.range(900, 1500) : r.range(380, 760);
    addTone(one, 0, 0.05, (t) => f * (1 + 0.5 * t * 20), (t) => 0.5 * hit(0.0012, tin ? 0.01 : 0.006)(t));
    mixIn(out, one, r.range(0, len), r.range(0.2, 0.75), 1, SR, true);
    if (k % 30 === 29) yield;
  }
  return out;
}

export const MOOD_TAKES = {
  brolly: { n: 4, make: (r) => brolly(r) },
  shutter: { n: 2, make: (r) => shutter(r) },
  bell: { n: 1, make: (r) => bell(r) },
  flap: { n: 4, make: (r) => flap(r) },
  coo: { n: 3, make: (r) => coo(r) },
  boing: { n: 4, make: (r) => boing(r) },
  drizzle: { n: 1, loop: true, make: (r) => drizzle(r) },
} as const satisfies Record<string, Recipe>;

/** Levels in dB, all in one place. Takes come equally loud. */
const MIX = { brolly: -3, shutter: -5, bell: -9, flap: -8, coo: -12, boing: -6, dum: -7, tek: -13, drizzle: -13 } as const;

class Drizzle extends Loop {
  constructor(audio: AudioEngine, spot: Spot) {
    super(audio, 'effects', spot);
    this.layer('drizzle', this.level, 1, 1);
  }
  set({ force, x }: { force: number; x?: number }): void {
    this.to(this.level.gain, dB(MIX.drizzle + lerp(-9, 0, clamp(force))) * smooth(0, 0.06, force), 0.12);
    this.at(x);
  }
}

/** What the moods of the stops add to `Sfx`. */
export class MoodSounds extends DoughSounds {
  private wet: Drizzle | null = null;

  umbrella({ size = 1, ...w }: { size?: number } & Where = {}): void {
    this.shot('brolly', MIX.brolly, w, { rate: 1 / clamp(size, 0.5, 2) ** 0.4, rank: 5, max: 3 });
  }
  shutter(w: Where = {}): void {
    this.shot('shutter', MIX.shutter, w, { rank: 5, max: 1, vary: 0 });
  }
  /** School is out. */
  bell(w: Where = {}): void {
    this.shot('bell', MIX.bell, w, { rank: 5, max: 1, vary: 0 });
  }
  /** Wings. `count` birds. */
  flap({ count = 1, ...w }: { count?: number } & Where = {}): void {
    for (let i = 0; i < clamp(count, 1, 4); i++) this.shot('flap', MIX.flap - 2 * i, { ...w, x: (w.x ?? 960) + 60 * i, delay: (w.delay ?? 0) + 0.045 * i }, { rate: this.audio.rng.range(0.85, 1.15), rank: 3, max: 6 });
  }
  coo(w: Where = {}): void {
    this.shot('coo', MIX.coo, w, { rank: 1, max: 2 });
  }
  /** A spring lets go of something. `size` 1 is a person. */
  boing({ size = 1, ...w }: { size?: number } & Where = {}): void {
    this.shot('boing', MIX.boing, w, { rate: 1 / clamp(size, 0.4, 3) ** 0.5, rank: 4, max: 2 });
  }
  /** One stroke of the wedding drum: the thick stick, or the thin one. */
  davul({ deep = true, force = 1, ...w }: { deep?: boolean; force?: number } & Where = {}): void {
    this.shot(deep ? 'dum' : 'tek', (deep ? MIX.dum : MIX.tek) + lerp(-8, 0, clamp(force)), w, { rate: deep ? 0.9 : 1, rank: 2, max: 4 });
  }
  /** Rain. Each value until the next call; 0 ends it. */
  rain({ force = 1, ...w }: { force?: number } & Where = {}): void {
    if (this.wet?.dead) this.wet = null;
    if (force <= 0) {
      this.wet?.stop(0.5);
      this.wet = null;
    } else if (this.audio.on) (this.wet ??= new Drizzle(this.audio, spotOf(w))).set({ force, x: w.x });
  }
}
