// Water has size: a trickle is many small bubbles, a river adds a rush, a lake adds weight.
import {
  blank, brown, clamp, ease, filter, gain, hit, lines, mix, pink, shape, sum, swell, Tape, wander, white, type Curve, type Wave,
} from '../engine/dsp.ts';
import type { Random } from '../engine/random.ts';
import { put } from './hand.ts';
import { anyBubble, bubble, drip, rustle, thump } from './grains.ts';
import type { Makers } from './make.ts';

interface Bubbling { from?: number; to: number; /** a second */ rate: Curve; /** millimetres, small to big */ size: Curve | readonly [number, number]; level: Curve; pan: Curve }

/** Many bubbles over a stretch of time. Big ones are rare and small ones common, as in any stream. */
export function bubbling(r: Random, tape: Tape, { from = 0, to, rate, size, level, pan }: Bubbling): void {
  for (let t = from; t < to;) {
    const now = rate(t);
    t += r.wait(Math.max(4, now));
    if (t >= to || (now < 4 && !r.chance(now / 4))) continue;
    const mm = typeof size === 'function' ? size(t) * r.between(0.75, 1.3) : size[0] * (size[1] / size[0]) ** (r.next() ** 1.6);
    const b = anyBubble(mm);
    tape.add(b.wave, t, level(t) * b.level * (0.15 + r.force() * 1.2), pan(t));
  }
}

/** The rush of moving water: never even, for eddies come and go a few times a second. */
export function rush(r: Random, seconds: number, low: number | Curve, high: number, level: Curve): Wave {
  const x = filter(filter(pink(r, seconds), 'low', low, 0.6), 'high', high, 0.6);
  const slow = wander(r, 4);
  const fast = wander(r, 13);
  return shape(x, (t) => level(t) * (1 + 0.3 * slow(t) + 0.18 * fast(t)));
}

/** One small wave against a bank. `size` 0 to 1. */
export function lap(r: Random, size: number): Wave {
  const rise = mix(0.2, 0.42, size) * r.near(1, 0.2);
  const seconds = rise * 3.8;
  const f = mix(620, 380, size) * r.near(1, 0.15);
  const out = filter(pink(r, seconds), 'band', lines([0, f * 0.7], [rise, f * 1.7], [seconds, f * 0.75]), 0.7);
  filter(out, 'low', 2400);
  shape(out, (t) => ease(0, rise, t) ** 1.8 * Math.exp(-Math.max(0, t - rise) / (rise * 0.6)) * (1 - ease(seconds * 0.75, seconds, t)));
  // As it slides back it takes a little air down with it.
  for (let k = r.whole(4, 8); k > 0; k--) {
    const b = anyBubble(r.size(1.6, 6));
    put(out, b.wave, rise * r.between(0.9, 2.4), b.level * r.between(0.03, 0.11));
  }
  return out;
}

/** Air drawn down with the last of the water: a throat that opens, shuddering. */
export function slurp(r: Random, seconds: number, from: number, to: number, shudder: number): Wave {
  const x = filter(filter(white(r, seconds), 'band', lines([0, from], [seconds, to]), 2.6), 'low', 2600);
  let phase = 0;
  const speed = wander(r, 6);
  let last = 0;
  return shape(x, (t) => {
    phase += (t - last) * shudder * (1 + 0.35 * speed(t));
    last = t;
    return swell(seconds * 0.35, seconds, seconds * 0.2)(t) * (0.45 + 0.55 * Math.sin(phase * 6.283));
  });
}

/** One "glug": air pushes in from below in a few big bubbles, each a little smaller than the last. */
export function glug(r: Random, millimetres: number): Wave {
  const out = blank(0.3);
  let mm = millimetres;
  for (let k = 0, t = 0; k < r.whole(2, 4); k++) {
    put(out, bubble(mm, r.between(0.3, 0.55), 1.1), t, (mm / millimetres) * (k ? 0.7 : 1));
    t += r.between(0.022, 0.045);
    mm *= r.between(0.72, 0.9);
  }
  return out;
}

const drops = (r: Random, tape: Tape, from: number, count: number, gap: number, level: number) => {
  let t = from;
  for (let k = 0; k < count; k++) {
    tape.add(drip(r, r.between(2.4, 4.6)), t, level * r.between(0.5, 1) * 0.86 ** k, r.swing() * 0.08);
    t += gap * r.near(1, 0.35) * (1 + 0.35 * k);
  }
};

export const water: Makers<'riverRuns' | 'riverDrains' | 'lakeBursts' | 'lakeFills' | 'lakeDrains' | 'splash' | 'fishFlaps'> = {
  riverRuns: {
    louder: ({ length = 4 }) => clamp((length - 4) * 0.5, -2.5, 3),
    travels: ({ length = 4, duration = length / 7 }) => duration,
    same: ({ length = 4, duration = length / 7 }) => duration.toFixed(1),
    takes: 2,
    make(r, { length = 4, duration = length / 7 }) {
      const end = duration + 1.1;
      const tape = new Tape(end);
      // The front pushes air and gravel before it; when it has passed there is only a brook, and that fades into the room.
      const going: Curve = (t) => ease(0, 0.05, t) * mix(0.7, 1, ease(0, duration, t)) * mix(1, 0.3, ease(duration, duration + 0.45, t)) * (1 - ease(duration + 0.3, end, t));
      tape.add(rush(r, end, lines([0, 500], [0.12, 1500], [duration, 1900], [end, 800]), 150, going), 0, 0.55);
      tape.add(filter(shape(brown(r, end), (t) => going(t) * (0.7 + 0.3 * Math.exp(-t / 0.1))), 'band', lines([0, 130], [duration, 240]), 0.8), 0, 0.8);
      bubbling(r, tape, { to: duration + 0.3, rate: () => 95, size: [2.2, 9.5], level: (t) => 0.42 * going(t), pan: () => r.swing() * 0.1 });
      bubbling(r, tape, {
        from: 0.1, to: end - 0.1, rate: (t) => 30 + 170 * clamp(t / duration), size: [0.9, 3.6],
        level: (t) => 0.5 * ease(0, duration, t) * (1 - ease(duration + 0.1, end, t)), pan: () => r.swing() * 0.4,
      });
      return tape;
    },
  },
  riverDrains: {
    louder: ({ length = 4 }) => clamp((length - 4) * 0.5, -2.5, 3),
    travels: ({ length = 4, duration = length / 9 }) => duration,
    same: ({ length = 4, duration = length / 9 }) => duration.toFixed(1),
    takes: 2,
    make(r, { length = 4, duration = length / 9 }) {
      const end = duration + 1.05;
      const tape = new Tape(end);
      // What still runs is the piece below the edge, and it grows shorter and thinner.
      const left: Curve = (t) => ease(0, 0.02, t) * (1 - 0.9 * ease(0, duration, t)) * (1 - ease(duration, duration + 0.35, t));
      tape.add(rush(r, end, lines([0, 1700], [duration, 420]), 160, left), 0, 0.45);
      for (let t = 0.005; t < duration + 0.05;) {
        const u = t / duration;
        tape.add(glug(r, mix(7, 13, u) * r.near(1, 0.25)), t, mix(0.45, 0.8, u) * r.between(0.6, 1), r.swing() * 0.05);
        t += r.near(mix(0.075, 0.12, u), 0.3);
      }
      bubbling(r, tape, { to: duration + 0.2, rate: () => 60, size: [1.6, 5], level: (t) => 0.34 * (1 - ease(duration * 0.6, duration + 0.2, t)), pan: () => r.swing() * 0.1 });
      const last = Math.max(0.05, duration - 0.06);
      tape.add(slurp(r, 0.3, 420, 1050, 27), last, 1.1);
      tape.add(bubble(12, 0.6, 1.3), last + 0.27, 0.5);
      drops(r, tape, last + 0.42, 3, 0.14, 0.42);
      return tape;
    },
  },
  lakeBursts: {
    ceiling: -5,
    louder: ({ size = 0.5 }) => (size - 0.5) * 3,
    same: ({ duration = 1.4, size = 0.5 }) => `${duration.toFixed(1)} ${Math.round(size * 2)}`,
    takes: 2,
    make(r, { duration = 1.4, size = 0.5 }) {
      const end = duration + 1.0;
      const tape = new Tape(end);
      const wide: Curve = (t) => 0.06 + 0.4 * ease(0, duration, t);
      // The bank gives: a push of earth, clods, then the weight of the water behind it.
      tape.add(thump(r, mix(82, 60, size), 0.13, 0.7, 0.8), 0, 0.85);
      for (let k = 0; k < 7; k++) tape.add(thump(r, r.between(130, 260), 0.018, 0.5, 1), r.between(0.01, 0.22), r.between(0.08, 0.26), r.swing() * 0.1);
      const pour: Curve = (t) => ease(0, 0.11, t) * mix(1, 0.32, ease(duration * 0.3, duration, t)) * (1 - ease(duration * 0.8, end, t));
      const deep = shape(filter(brown(r, end), 'band', lines([0, 95], [0.2, 210], [duration, 130]), 0.7), pour);
      tape.sweep(deep, 0, mix(1.5, 2.3, size), () => 0);
      for (const side of [-1, 1]) {
        const roar = rush(r, end, lines([0, 420], [0.16, mix(1500, 1150, size)], [duration * 0.6, 900], [end, 420]), 130, pour);
        tape.sweep(roar, 0, 0.9, (t) => side * wide(t) * 0.6);
        // Foam comes after the push, for it is made of what the push has torn up.
        const foam = filter(filter(white(r, end), 'band', lines([0, 1300], [duration, 2300]), 0.5), 'low', 4200);
        shape(foam, (t) => ease(0.04, 0.4, t) * (1 - ease(duration * 0.45, end, t)));
        tape.sweep(foam, 0, 0.13, (t) => side * wide(t));
      }
      const spread = (t: number) => r.swing() * wide(t);
      bubbling(r, tape, { from: 0.03, to: duration, rate: (t) => 150 - 60 * (t / duration), size: [3.2, 15], level: (t) => 0.5 * pour(t), pan: spread });
      bubbling(r, tape, { from: 0.15, to: end - 0.15, rate: () => 170, size: [1, 4], level: (t) => 0.36 * ease(0.1, 0.5, t) * (1 - ease(duration * 0.7, end, t)), pan: spread });
      tape.add(lap(r, 0.8), duration * 0.72, 0.5, 0.2);
      tape.add(lap(r, 0.5), duration + 0.12, 0.3, -0.18);
      return tape;
    },
  },
  lakeFills: {
    louder: ({ size = 0.5 }) => (size - 0.5) * 3,
    same: ({ duration = 1.4, size = 0.5 }) => `${duration.toFixed(1)} ${Math.round(size * 2)}`,
    takes: 2,
    make(r, { duration = 1.4, size = 0.5 }) {
      const end = duration + 1.6;
      const tape = new Tape(end);
      const level: Curve = (t) => ease(0, 0.12, t) * (1 - ease(duration * 0.72, duration + 0.25, t));
      // As a jug fills, the air left in it grows shorter and its note climbs. A hollow in a meadow does the same, more vaguely.
      const climb: Curve = lines([0, 190], [duration, mix(620, 430, size)]);
      for (const side of [-1, 1]) {
        const x1 = pink(r, end);
        const hollow = filter(x1.slice(), 'band', climb, 2.2);
        const air = filter(filter(x1, 'low', 1300), 'high', 200);
        const wave = wander(r, 5);
        shape(sum(gain(hollow, 1.5), gain(air, 0.5)), (t) => level(t) * (1 + 0.35 * wave(t)));
        tape.sweep(hollow, 0, 0.62, (t) => side * mix(0.1, 0.36, clamp(t / duration)));
      }
      bubbling(r, tape, { to: duration + 0.3, rate: () => 95, size: [1.8, 11], level: (t) => 0.44 * level(t) + 0.03, pan: () => r.swing() * 0.3 });
      // It settles: slower and smaller waves from shore to shore.
      [0.02, 0.44, 0.9].forEach((t, k) => tape.add(lap(r, mix(0.4, 0.9, size)), duration + t, 0.62 * 0.62 ** k, k % 2 ? 0.26 : -0.2));
      return tape;
    },
  },
  lakeDrains: {
    louder: ({ size = 0.5 }) => (size - 0.5) * 3,
    same: ({ duration = 1.3, size = 0.5 }) => `${duration.toFixed(1)} ${Math.round(size * 2)}`,
    takes: 2,
    make(r, { duration = 1.3, size = 0.5 }) {
      const end = duration + 1.35;
      const tape = new Tape(end);
      const gone = duration * 0.92;
      const level: Curve = (t) => ease(0, 0.09, t) * mix(0.55, 1, ease(0, gone * 0.75, t)) * (1 - ease(gone * 0.86, gone + 0.12, t));
      const inwards: Curve = (t) => 0.34 * (1 - ease(0, gone, t));
      for (const side of [-1, 1]) {
        const suck = filter(pink(r, end), 'band', lines([0, 850], [gone, mix(300, 230, size)]), 1.1);
        const wave = wander(r, 8);
        tape.sweep(shape(suck, (t) => level(t) * (1 + 0.4 * wave(t))), 0, 1.25, (t) => side * inwards(t));
      }
      tape.add(shape(filter(brown(r, end), 'band', lines([0, 150], [gone, 85]), 0.8), level), 0, 1.6);
      // The eddy opens and air goes down with the water.
      const from = gone * 0.35;
      tape.add(slurp(r, gone - from + 0.1, 330, 620, 19), from, 1);
      for (let t = from; t < gone;) {
        tape.add(glug(r, r.between(9, 15)), t, mix(0.35, 0.9, (t - from) / (gone - from)) * r.between(0.6, 1), r.swing() * inwards(t));
        t += r.near(0.105, 0.3);
      }
      // The plug: the last mouthful.
      tape.add(slurp(r, 0.24, 360, 1250, 31), gone, 1.3);
      tape.add(bubble(15, 0.75, 1.6), gone + 0.2, 1);
      tape.add(bubble(9, 0.5, 1.4), gone + 0.27, 0.35);
      drops(r, tape, gone + 0.45, 4, 0.16, 0.42);
      return tape;
    },
  },
  splash: {
    louder: ({ size = 0.3 }) => (size - 0.3) * 9,
    make(r, { size = 0.3 }) {
      const seconds = mix(0.45, 1.25, size);
      const out = blank(seconds);
      const slap = filter(white(r, 0.3), 'low', lines([0, mix(3000, 1900, size)], [0.08, mix(1100, 600, size)]), 0.6);
      put(out, shape(slap, hit(0.0015, mix(0.012, 0.042, size))), 0, 0.75);
      put(out, thump(r, mix(210, 92, size), mix(0.02, 0.07, size), 0.5, 0.4), 0, mix(0.35, 1, size));
      // The hole in the water shuts and rings: this is the "plop".
      const shut = mix(0.022, 0.085, size);
      put(out, bubble(mix(4.6, 16, size), 0.45, 1.5), shut, mix(1, 1.2, size));
      if (size > 0.4) put(out, bubble(mix(7, 11, size), 0.5, 1.4), shut + 0.06, 0.6);
      const foam = filter(filter(white(r, seconds), 'band', 1900, 0.5), 'low', 4200);
      put(out, shape(foam, (t) => ease(0.005, 0.05, t) * Math.exp(-t / mix(0.05, 0.24, size))), 0, mix(0.06, 0.16, size));
      // What went up comes down.
      const n = Math.round(mix(9, 70, size));
      for (let k = 0; k < n; k++) {
        const b = anyBubble(r.size(1.1, mix(2.6, 4.6, size)));
        const t = shut + mix(0.05, 0.12, size) + mix(0.16, 0.5, size) * r.next() ** 1.3;
        put(out, b.wave, t, b.level * r.between(0.05, 0.28) * (1 - t / seconds));
      }
      return out;
    },
  },
  fishFlaps: {
    takes: 3,
    same: ({ duration = 1.2 }) => duration.toFixed(1),
    make(r, { duration = 1.2 }) {
      const out = blank(duration + 0.2);
      const slap = (at: number, level: number) => {
        const x = filter(white(r, 0.12), 'low', lines([0, 1700], [0.03, 500]), 0.8);
        put(out, shape(x, hit(0.0012, 0.013)), at, level);
        put(out, thump(r, r.between(150, 215), 0.02, 0.5, 0.5), at, level * 0.7);
        // Mud lets go with a kiss.
        put(out, bubble(r.between(5.5, 9), 0.7, 0.9), at + r.between(0.025, 0.045), level * 0.42);
        put(out, rustle(r, 0.07, 900, 900, hit(0.004, 0.018)), at + 0.01, level * 0.5);
      };
      // Bursts of head and tail, each more tired than the last.
      let tired = 1;
      for (let t = 0; t < duration;) {
        for (let k = r.whole(3, 5), gap = r.between(0.062, 0.085); k > 0 && t < duration; k--) {
          slap(t, tired * (k % 2 ? 1 : 0.62) * r.between(0.75, 1));
          t += gap * r.near(1, 0.15);
          gap *= 1.12;
        }
        t += r.between(0.13, 0.26);
        tired *= 0.74;
      }
      return out;
    },
  },
};
