// The small parts everything else is put together from: one bubble, one crack, one knock, a rustle, a creak.
import {
  blank, body, clamp, ease, filter, hit, lines, ring, shape, tone, white, whole, type Curve, type Partial, type Wave,
} from '../engine/dsp.ts';
import { Random } from '../engine/random.ts';

/** A box of ready grains, filled when first opened. Laid down at slightly different speeds, a few dozen sound like thousands. */
function box(count: number, seed: number, make: (r: Random, share: number) => Wave): () => readonly Wave[] {
  let full: readonly Wave[] | undefined;
  return () => (full ??= Array.from({ length: count }, (_, i) => make(new Random(seed + i), (i + 0.5) / count)));
}

// Water ---------------------------------------------------------------------------------------------------------------

/**
 * A bubble of air shut in under water. It rings at a pitch set by its size (Minnaert: 3.26 m/s over the radius) and dies the
 * faster the smaller it is; as it nears the surface its pitch rises, and that rise is what says "water".
 */
export function bubble(millimetres: number, rise = 0.12, sustain = 1.35): Wave {
  const f = 3260 / millimetres;
  const m = millimetres / 1000;
  const damping = (0.13 / m + 0.0072 / m ** 1.5) / sustain;
  const seconds = Math.min(0.5, 5 / damping);
  const soft = Math.min(0.004, 0.6 / f);
  // It rises while it can still be heard, and by a half at most for an honest bubble.
  return tone(seconds, (t) => f * (1 + 2.2 * rise * (1 - Math.exp((-damping * t) / 2.2))), (t) => ease(0, soft, t) * Math.exp(-t * damping) * (1 - ease(seconds * 0.7, seconds, t)));
}

const SMALLEST = 0.75;
const BIGGEST = 16;
const bubbles = box(128, 100, (r, share) => bubble(SMALLEST * (BIGGEST / SMALLEST) ** share, r.between(0.06, 0.3)));

/** A bubble of about that size from the box. Its loudness grows with its size. */
export function anyBubble(millimetres: number): { wave: Wave; level: number } {
  const list = bubbles();
  const share = Math.log(clamp(millimetres, SMALLEST, BIGGEST) / SMALLEST) / Math.log(BIGGEST / SMALLEST);
  const wave = list[Math.min(list.length - 1, Math.floor(share * list.length))];
  return { wave, level: (millimetres / 4) ** 0.8 };
}

/** One drop: the tick of its skin, then the bubble it drags under, a moment later. */
export function drip(r: Random, millimetres: number): Wave {
  const out = blank(0.3);
  const tick = filter(shape(white(r, 0.012), hit(0.0004, 0.0018)), 'band', r.between(1700, 2600), 1);
  for (let i = 0; i < tick.length; i++) out[i] = tick[i] * 0.16;
  const b = bubble(millimetres, r.between(0.1, 0.24), 1.9);
  const wait = Math.round(r.between(0.006, 0.012) * 48_000);
  for (let i = 0; i < b.length && i + wait < out.length; i++) out[i + wait] += b[i];
  return out;
}

// Ice -----------------------------------------------------------------------------------------------------------------

/** Thin ice giving way: a few glassy partials, gone at once. */
export const cracks = box(20, 200, (r) => {
  const f = r.size(900, 3000);
  const partials: Partial[] = [1, 1.63, 2.41, 3.3].map((k, i) => ({
    hertz: f * r.near(k, 0.08), decay: r.between(0.0025, 0.009) / (1 + i * 0.5), gain: r.between(0.4, 1) / (1 + i),
  }));
  const out = ring(partials, 0.06);
  const snap = filter(shape(white(r, 0.05), hit(0.0002, 0.001)), 'low', 5200);
  for (let i = 0; i < snap.length; i++) out[i] += snap[i] * 0.5;
  return out;
});

/**
 * The long note of a frozen lake. A crack far off bends the sheet; short ripples run faster through ice than long ones, so the
 * high notes come first and the pitch falls after them, quickly and then ever more slowly: f = c / (t + t0)².
 */
export function iceNote(r: Random, { high = 8500, low = 420, seconds = 0.45 }: { high?: number; low?: number; seconds?: number } = {}): Wave {
  const c = (seconds / (1 / Math.sqrt(low) - 1 / Math.sqrt(high))) ** 2;
  const t0 = Math.sqrt(c / high);
  const pitch: Curve = (t) => c / (t + t0) ** 2;
  // The high start is only a flash; the weight lies in the middle of the fall.
  const level: Curve = (t) => ease(0, 0.0015, t) * (0.12 + 0.88 * ease(0, seconds * 0.2, t)) * Math.exp(-t / (seconds * 0.42)) * (1 - ease(seconds * 1.15, seconds * 1.4, t));
  const out = tone(seconds * 1.4, pitch, level, 0.06);
  // The same crack by a slightly longer way: this is the metal in the sound.
  const other = tone(seconds * 1.4, (t) => pitch(t * 0.93) * 1.012, level, 0);
  const late = Math.round(r.between(0.004, 0.011) * 48_000);
  for (let i = late; i < out.length; i++) out[i] += 0.5 * other[i - late];
  return out;
}

// Wood and stone --------------------------------------------------------------------------------------------------------

/** A bar struck: the partials of a free beam are far from a chord, and wood lets go of the high ones first. */
export function knock(r: Random, hertz: number, decay = 0.05, click = 0.25): Wave {
  const partials: Partial[] = [[1, 1], [2.76, 0.55], [5.4, 0.24], [8.93, 0.08]].map(([k, g]) => ({
    hertz: hertz * r.near(k, 0.035), decay: decay / k ** 0.75, gain: g * r.near(1, 0.25),
  }));
  const out = ring(partials, Math.min(0.6, decay * 8));
  const tap = filter(shape(white(r, 0.02), hit(0.0003, 0.0022)), 'low', 2600);
  for (let i = 0; i < tap.length && i < out.length; i++) out[i] += tap[i] * click;
  return out;
}

/** Something heavy meets the ground: the pitch falls in the first moment, as the give of the earth is used up. */
export function thump(r: Random, hertz: number, decay = 0.07, drop = 0.8, dirt = 0.3): Wave {
  const seconds = decay * 7;
  const out = tone(seconds, (t) => hertz * (1 + drop * Math.exp(-t / 0.012)), hit(0.002, decay));
  if (dirt) {
    const soil = pat(r, 3.2 * hertz, decay * 0.7);
    for (let i = 0; i < soil.length && i < out.length; i++) out[i] += soil[i] * dirt;
  }
  return out;
}

/** A soft flat blow, with no note in it: a hand on paper, a clod on grass. */
export function pat(r: Random, hertz: number, decay: number): Wave {
  return whole(filter(shape(white(r, decay * 7), hit(0.0012, decay)), 'low', lines([0, hertz], [decay * 3, hertz * 0.45]), 0.75));
}

/** Two stones meet. */
export const clacks = box(24, 300, (r, share) => {
  const f = 520 * (2300 / 520) ** share;
  const out = ring([1, 1.51, 2.27, 3.05].map((k, i) => ({
    hertz: f * r.near(k, 0.1), decay: r.between(0.006, 0.013) * (700 / f) ** 0.4, gain: r.between(0.4, 1) / (1 + i * 0.8),
  })), 0.09);
  const chip = filter(shape(white(r, 0.03), hit(0.0003, 0.0016)), 'band', 1900, 0.7);
  for (let i = 0; i < chip.length; i++) out[i] += chip[i] * 0.5;
  return out;
});

/**
 * Wood under strain sticks and slips. Each slip is a tap on the whole piece, and the taps come quicker as the strain grows.
 * `from` and `to` are taps a second.
 */
export function creak(r: Random, seconds: number, from: number, to: number, size = 1): Wave {
  const taps = blank(seconds);
  let t = 0.002;
  while (t < seconds) {
    const u = t / seconds;
    taps[Math.floor(t * 48_000)] = (0.35 + 0.65 * r.next()) * Math.sin(Math.PI * clamp(u * 0.92 + 0.08)) ** 0.7;
    t += r.near(1, 0.22) / (from * (to / from) ** u);
  }
  const partials = [310, 545, 880, 1330, 1980].map((f, i) => ({ hertz: r.near(f / size, 0.09), decay: 0.011 / (1 + i * 0.35), gain: [0.8, 1, 0.7, 0.4, 0.18][i] }));
  return whole(filter(body(taps, partials), 'low', 2600));
}

// Dry, light things -----------------------------------------------------------------------------------------------------

/** One fold of paper giving way. */
export const crackles = box(28, 400, (r) => {
  const long = r.size(0.0006, 0.004);
  const x = shape(white(r, 0.03), hit(0.0002, long));
  filter(x, 'band', r.size(750, 2600), r.between(0.6, 1.6));
  return filter(x, 'low', 6000);
});

/** Leaves, straw or snow: very many small touches. `density` of them a second; `level` over time. */
export function rustle(r: Random, seconds: number, density: number, hertz: number | Curve, level: Curve, q = 0.6): Wave {
  const out = blank(seconds);
  let touch = 0;
  let next = 0;
  for (let i = 0; i < out.length; i++) {
    if (i >= next) {
      touch = Math.max(touch, 0.12 + 1.5 * r.force());
      next = i + Math.max(1, Math.round(r.wait(density) * 48_000));
    }
    touch *= 0.9955; // each touch is over in about 5 ms
    out[i] = touch * r.swing();
  }
  filter(out, 'band', hertz, q);
  return shape(out, level);
}

/** Paper in motion: air under a sheet, with the sheet's own slow flutter. */
export function sheet(r: Random, seconds: number, hertz: Curve, level: Curve, flutter = 0.35): Wave {
  const x = white(r, seconds);
  const wave = r.between(11, 17);
  const start = r.between(0, 6);
  filter(x, 'band', hertz, 0.55);
  filter(x, 'low', 5200);
  return shape(x, (t) => level(t) * (1 - flutter + flutter * Math.sin(start + t * wave * 6.283) * Math.sin(t * wave * 2.1)));
}

/** Thin sheet iron: partials crowd together, in pairs that beat. */
export function tin(r: Random, hertz: number, decay: number, seconds: number, bright = 1): Wave {
  const partials: Partial[] = [];
  for (const [k, g] of [[1, 1], [1.59, 0.8], [2.31, 0.75], [2.92, 0.5], [3.87, 0.34], [4.9, 0.2], [6.3, 0.1]]) {
    const f = hertz * r.near(k, 0.02);
    const d = decay / k ** 0.55;
    const level = g * bright ** Math.log2(k);
    partials.push({ hertz: f, decay: d, gain: level }, { hertz: f * r.between(1.006, 1.016), decay: d * 0.8, gain: level * 0.5 });
  }
  return ring(partials, seconds);
}

/** A string pulled aside and let go: near harmonics, the high ones first to leave. For the few tuned sounds. */
export function pluck(hertz: number, decay: number, bright = 0.5): Wave {
  const partials: Partial[] = [];
  for (let k = 1; k <= 8 && hertz * k < 7000; k++) {
    partials.push({ hertz: hertz * k * Math.sqrt(1 + 0.0004 * k * k), decay: decay / (1 + 0.55 * (k - 1)), gain: (bright ** (k - 1) * Math.abs(Math.sin(k * 0.9))) });
  }
  return ring(partials, decay * 7, 0.0015);
}

export const hertzOf = (note: number): number => 440 * 2 ** ((note - 69) / 12);
