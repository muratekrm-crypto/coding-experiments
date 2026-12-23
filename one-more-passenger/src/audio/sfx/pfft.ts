import type { Rng } from '../../engine/rng.ts';
import { clamp, finish, glide, lerp, Lp1, Noise, PIECE, seconds, smooth, Svf, TAU, VOICE_SR, Wander, warm, type Slow } from './dsp.ts';

// The best joke of Act II: air leaves the belly, and is rude about it.
//
// What makes it funny is not the noise but the timing: a sound that is sure of itself and then loses its dignity. So every one is a tiny
// story with a turn in it, told by the same pair of rubber lips. And no joke is told twice in a row: see `Teller`.

type Buf = Float32Array<ArrayBuffer>;

/** One way to leave. All curves run over x = 0..1, from the first puff to the last. */
interface Story {
  /** Length, as a factor of what the size asks for. */
  long: number;
  /** Speed of the lips as a factor of what the size asks for. */
  rate(x: number): number;
  /** How much air, 0..1. */
  push(x: number): number;
  /** 0 loose and flabby, 1 pinched thin. */
  pinch(x: number): number;
  /** 0..1: the neck of the balloon sings instead of flapping. */
  sing(x: number): number;
  /** Hiss without lips, 0..1. */
  hiss(x: number): number;
  /** Seconds of silence, each at a place of its own. Not stretched with the rest: a pause has to be as long as a pause. */
  pauses?: readonly { at: number; s: number }[];
}

const zero = (): number => 0;
/** In at once, a belly in the middle, and out of breath. */
const swell = (x: number): number => smooth(0, 0.01, x) * (0.72 + 0.28 * Math.sin(Math.PI * Math.min(1, x * 1.5))) * (1 - smooth(0.72, 1, x) * 0.8) * (1 - smooth(0.97, 1, x));
const between = (x: number, a: number, b: number, soft = 0.02): number => smooth(a, a + soft, x) * (1 - smooth(b - soft, b, x));

export const CHARACTERS = ['plain', 'squeal', 'question', 'motor', 'lady', 'stutter', 'tune', 'lastWord'] as const;
export type Character = (typeof CHARACTERS)[number];

const STORIES: Record<Character, (r: Rng) => Story> = {
  /** Honest work: bulges, sags, sputters out. */
  plain: (r) => {
    const bump = r.range(0.1, 0.32), at = r.range(0.25, 0.5);
    return { long: 1, rate: (x) => lerp(1, 0.42, x ** 1.4) * (1 + bump * Math.exp(-(((x - at) / 0.16) ** 2))), push: swell, pinch: (x) => 0.34 * (1 - x), sing: zero, hiss: (x) => 0.4 * Math.exp(-x / 0.05) + 0.12 };
  },
  /** Holds itself together, higher and thinner and thinner, and then does not. */
  squeal: (r) => {
    const turn = r.range(0.42, 0.56);
    return {
      long: 1.05, rate: (x) => (x < turn ? 1.25 : lerp(0.95, 0.36, (x - turn) / (1 - turn))), push: (x) => swell(x) * (x < turn ? lerp(0.6, 0.75, x / turn) : 1),
      pinch: (x) => (x < turn ? lerp(0.6, 1, x / turn) : 0.08), sing: (x) => (x < turn ? smooth(0, 0.05, x) : 1 - smooth(turn, turn + 0.025, x)), hiss: (x) => (x < turn ? 0.25 : 0.12),
    };
  },
  /** Prrrt? */
  question: (r) => {
    const up = r.range(1.7, 2.1);
    return { long: 0.72, rate: (x) => lerp(0.9, 0.68, smooth(0, 0.5, x)) * lerp(1, up, smooth(0.55, 0.98, x)), push: (x) => smooth(0, 0.012, x) * (0.8 + 0.2 * x) * (1 - smooth(0.955, 1, x)), pinch: (x) => 0.12 + 0.75 * smooth(0.5, 1, x), sing: (x) => 0.3 * smooth(0.8, 0.97, x), hiss: (x) => 0.35 * Math.exp(-x / 0.05) };
  },
  /** An outboard motor on a cold morning. Catches, runs away, and floods. */
  motor: (r) => {
    const pulls = r.range(2.2, 3.2);
    return {
      long: 1.1, rate: (x) => (x < 0.4 ? 0.26 + 0.12 * Math.abs(Math.sin(Math.PI * pulls * (x / 0.4))) : lerp(0.4, 1.35, smooth(0.4, 0.68, x)) * (1 - 0.62 * smooth(0.74, 1, x))),
      push: (x) => smooth(0, 0.01, x) * (0.72 + 0.28 * smooth(0.4, 0.7, x)) * (1 - smooth(0.9, 1, x)), pinch: (x) => 0.45 * smooth(0.4, 0.7, x) * (1 - smooth(0.75, 0.95, x)), sing: zero, hiss: (x) => 0.06 + 0.2 * smooth(0.4, 0.7, x),
    };
  },
  /** Would like it to be known that this was a sigh. It very nearly is. */
  lady: (r) => {
    const slip = r.range(0.66, 0.78);
    return {
      long: 0.95, rate: (x) => 1.3 * (1 - 0.3 * smooth(slip, 1, x)), push: (x) => 0.75 * smooth(0, 0.06, x) * (1 - 0.4 * smooth(0.4, slip, x)) + 0.4 * between(x, slip, 0.99, 0.03), pinch: () => 0.75,
      sing: (x) => 0.22 * between(x, 0.25, slip, 0.15), hiss: (x) => (x < slip ? 1 : 0.2), pauses: [{ at: slip, s: r.range(0.12, 0.2) }],
    };
  },
  /** Stops. Was that all? ... No. */
  stutter: (r) => {
    const a = r.range(0.24, 0.32), b = a + r.range(0.045, 0.06);
    return {
      long: 1.15, rate: (x) => (x < a ? lerp(1.1, 0.95, x / a) : x < b ? 1.35 : lerp(0.92, 0.36, ((x - b) / (1 - b)) ** 1.2)), push: (x) => (x < a ? between(x, 0, a, 0.015) * 0.85 : x < b ? between(x, a, b, 0.008) * 0.6 : swell((x - b) / (1 - b))),
      pinch: (x) => (x < b ? 0.5 : 0.1), sing: zero, hiss: (x) => (x > b ? 0.5 * Math.exp(-(x - b) / 0.04) : 0.1), pauses: [{ at: a, s: r.range(0.3, 0.42) }, { at: b, s: r.range(0.42, 0.6) }],
    };
  },
  /** Knows a tune. Five notes of it: so, so, so, do - and the last one gives out. */
  tune: (r) => {
    const notes = r.pick([[1.5, 1.5, 1.5, 2, 1], [1, 1.26, 1.5, 2, 1], [2, 1.5, 1.68, 1.5, 1]] as const), at = [0, 0.13, 0.2, 0.33, 0.55];
    const which = (x: number): number => at.reduce((k, t, i) => (x >= t ? i : k), 0);
    return {
      long: 1.1, rate: (x) => 0.92 * notes[which(x)]! * (x > 0.62 ? 1 - 0.52 * smooth(0.62, 1, x) : 1), push: (x) => { const k = which(x), end = at[k + 1] ?? 1; return between(x, at[k]!, end, 0.012) * (k === 4 ? 1 - 0.7 * smooth(0.7, 1, x) : 0.9); },
      pinch: () => 0.4, sing: zero, hiss: () => 0.08,
    };
  },
  /** All said and done. Silence. Then one more, tiny, from the very back. */
  lastWord: (r) => {
    const end = r.range(0.9, 0.92);
    return {
      long: 1, rate: (x) => (x < end ? lerp(1, 0.4, (x / end) ** 1.4) : 2.1 + 6 * (x - end)), push: (x) => (x < end ? swell(x / end) : 0.55 * between(x, end, 1, 0.012)), pinch: (x) => (x < end ? 0.25 : 1),
      sing: (x) => (x < end ? 0 : 0.5), hiss: (x) => (x < end ? 0.12 : 0), pauses: [{ at: end, s: r.range(0.5, 0.75) }],
    };
  },
};

/** The sizes that are made; everything between is the nearest one, a little faster or slower. */
export const SIZES = [0.08, 0.36, 0.68, 1] as const;
/** Seconds of air and flaps per second at the start, for a size. */
export const lengthOf = (size: number): number => lerp(0.34, 2.7, clamp(size) ** 1.25);
export const flapsOf = (size: number): number => 112 * (47 / 112) ** clamp(size);

/**
 * `size` 0 is a hiccup of a balloon, 1 is four hundred people sitting down. The bigger, the longer, the lower and the slower the lips.
 * Two lips of rubber: each flap lets out a thump of pressure and a puff of noise, and the cheeks behind them colour both.
 */
export function* pfft(r: Rng, size: number, who: Character): Slow<Buf> {
  const sr = VOICE_SR, s = STORIES[who](r), n = new Noise(r), air = lengthOf(size) * s.long * r.range(0.92, 1.1), pauses = s.pauses ?? [];
  // Pauses of small ones are shorter, or they would be all pause.
  const wait = pauses.map((p) => p.s * lerp(0.6, 1, clamp(size * 1.6)));
  const out = seconds(air + wait.reduce((a, b) => a + b, 0) + 0.12, sr);
  const w = new Wander(n, 7, sr), slow = new Wander(n, 2.3, sr);
  const k = lerp(1.4, 0.78, size), base = flapsOf(size) * r.range(0.94, 1.06), neck = lerp(760, 330, size) * r.range(0.92, 1.08);
  const chest = new Svf(150 * k, 1.8, sr), a = new Svf(300, 2.4, sr), b = new Svf(700, 3, sr), c = new Svf(1500, 2.6, sr), teeth = new Svf(3100, 1.1, sr), wet = new Lp1(4600, sr);
  let ph = 0.97, level = 1, open = 0.5, tone = 0, gap = 0, t = 0, rest = 0;
  for (let i = 0; i < out.length; i++) {
    if (rest > 0) rest -= 1 / sr;
    else {
      const x = t / air;
      if (gap < pauses.length && x >= pauses[gap]!.at) rest = wait[gap++]!;
      t += 1 / sr;
    }
    const x = Math.min(1, t / air), push = rest > 0 || x >= 1 ? 0 : s.push(x), pinch = clamp(s.pinch(x)), sing = clamp(s.sing(x));
    const steady = who === 'tune' ? 0.25 : 1;
    ph += (base * s.rate(x) * (1 + steady * (0.13 * w.tick() + 0.07 * slow.tick()))) / sr;
    if (ph >= 1) {
      ph -= 1;
      // Now and then a flap fails, more so as the air runs out.
      level = (1 + 0.28 * n.tick()) * (x > 0.7 && s.rate(x) < 0.7 && n.tick() > lerp(0.92, 0, (x - 0.7) / 0.3) ? 0.12 : 1);
      open = lerp(0.52, 0.3, pinch) + 0.1 * n.tick();
    }
    const y = ph / open, noise = n.tick();
    const gate = y < 1 ? smooth(0, 0.1, y) * (1 - y) ** 0.8 : 0, thump = y < 1 ? Math.sin(Math.PI * Math.min(1, y * 1.6)) * (1 - y) : 0;
    let v = (gate * noise * lerp(2.2, 1.6, pinch) + thump * lerp(1.5, 0.7, pinch)) * level * (1 - 0.85 * sing);
    if (sing > 0) {
      // Rubber stretched to a slit: it closes a few hundred times a second, and climbs as it is pulled.
      tone += (neck * glide(0.8, 1.9, pinch) * (1 + 0.035 * w.tick())) / sr;
      if (tone >= 1) tone -= 1;
      v += sing * (Math.exp(5 * (Math.cos(TAU * tone) - 1)) - 0.27) * 1.5 * (0.75 + 0.25 * gate) + sing * 0.15 * noise;
    }
    if ((i & 63) === 0) {
      const m = 1 + 0.16 * w.tick();
      a.set(lerp(270, 520, pinch) * k, 2.4);
      b.set(lerp(620, 1350, pinch) * k * m, 3);
      c.set(lerp(1350, 2700, pinch) * k * m, 2.6);
    }
    v *= push;
    const h = noise * push * clamp(s.hiss(x));
    out[i] = wet.tick(0.8 * chest.tick(v) + 1.1 * a.tick(v) + 1 * b.tick(v) + 0.85 * c.tick(v + 0.5 * h) + 0.4 * teeth.tick(v + 2.4 * h));
    if ((i & PIECE) === PIECE) yield;
  }
  return finish(warm(out, 2) as Buf, sr, 0.0008, 0.02);
}

/** How often a joke may come back: after this many others. The plain one carries the evening; the ones with a surprise must stay one. */
const REST: Record<Character, number> = { plain: 1, squeal: 3, question: 3, motor: 4, lady: 4, stutter: 6, tune: 7, lastWord: 6 };

/** Decides who tells it. */
export class Teller {
  private readonly told: Character[] = [];
  constructor(private readonly rng: Rng) {}

  next(size: number): Character {
    // A tiny one has no time for a story.
    const can = CHARACTERS.filter((c) => !this.told.slice(-REST[c]).includes(c) && (size > 0.22 || c === 'plain' || c === 'question' || c === 'squeal'));
    const c = this.rng.pick(can.length > 0 ? can : (['plain'] as const));
    this.note(c);
    return c;
  }
  note(c: Character): void {
    this.told.push(c);
    if (this.told.length > 8) this.told.shift();
  }
}

/** How much air leaves, 0..1, sixty times a second: so that the belly can sink, stop and sink again with the sound. */
export function flowOf(take: Float32Array, sr: number): Float32Array {
  const hop = Math.round(sr / 60), out = new Float32Array(Math.ceil(take.length / hop));
  for (let i = 0; i < out.length; i++) {
    let e = 0;
    for (let k = i * hop; k < Math.min(take.length, (i + 1) * hop); k++) e += take[k]! ** 2;
    out[i] = Math.sqrt(e / hop);
  }
  // Single flaps are for the ear; the eye gets the push behind them.
  const soft = out.map((_, i) => (out[i - 2] ?? 0) * 0.5 + (out[i - 1] ?? 0) + out[i]! + (out[i + 1] ?? 0) + (out[i + 2] ?? 0) * 0.5);
  const top = Math.max(1e-6, ...soft);
  return soft.map((v) => (v < top * 0.03 ? 0 : v / top));
}
