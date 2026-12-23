// The ground itself, and what is laid on it.
import { blank, brown, ease, filter, lines, shape, Tape, wander, type Curve } from '../engine/dsp.ts';
import type { Random } from '../engine/random.ts';
import { clacks, knock, rustle, thump } from './grains.ts';
import { put } from './hand.ts';
import type { Makers } from './make.ts';

/** Earth moving in one piece. `deep` is where its weight lies over time; what rises climbs in pitch, what sinks falls. */
function heave(r: Random, tape: Tape, deep: Curve, level: Curve): void {
  const end = tape.seconds;
  const grip = wander(r, 7);
  const slow = wander(r, 2.5);
  // It does not glide, it is dragged: the rumble comes in shoves.
  const shove: Curve = (t) => level(t) * (0.75 + 0.35 * grip(t) + 0.2 * slow(t));
  for (const side of [-1, 1]) {
    const mass = filter(brown(r, end), 'band', deep, 1.7);
    tape.add(shape(mass, shove), 0, 2.4, side * 0.22);
    // A small speaker has no 60 Hz, so the same shoves are there an octave and a half up.
    const upper = filter(brown(r, end), 'band', (t) => deep(t) * 2.9, 1.7);
    tape.add(shape(upper, shove), 0, 3.6, side * 0.3);
  }
  tape.add(rustle(r, end, 420, (t) => 330 + deep(t) * 1.6, (t) => shove(t), 0.8), 0, 0.95);
  const box = clacks();
  for (let t = 0.02; t < end - 0.1; t += r.wait(3 + 30 * level(t))) {
    const x = r.swing() * 0.4;
    const stone = r.pick(box);
    const g = (0.05 + 0.75 * r.force()) * level(t);
    const speed = r.between(0.55, 0.95);
    tape.add(stone, t, g, x, speed);
    // Now and then one rolls: the same stone, again and again, sooner and softer.
    if (r.chance(0.16)) for (let k = 1, at = t, gap = r.between(0.06, 0.11); k < 6; k++, gap *= 0.8) tape.add(stone, (at += gap), g * 0.8 ** k, x + 0.02 * k, speed * r.near(1, 0.05));
  }
}

export const ground: Makers<'landRises' | 'landSinks' | 'roadLaid' | 'planks'> = {
  landRises: {
    ceiling: -5,
    louder: ({ size = 0.5 }) => (size - 0.5) * 4,
    same: ({ duration = 1.5 }) => duration.toFixed(1),
    takes: 2,
    make(r, { duration = 1.5 }) {
      const tape = new Tape(duration + 0.75);
      heave(r, tape, lines([0, 62], [duration, 104]), (t) => ease(0, 0.16, t) * (1 - ease(duration * 0.9, duration + 0.18, t)) + 0.12 * ease(duration, duration + 0.1, t) * (1 - ease(duration + 0.2, duration + 0.7, t)));
      return tape.add(thump(r, 92, 0.07, 0.3, 0.7), duration, 0.8);
    },
  },
  landSinks: {
    ceiling: -5,
    louder: ({ size = 0.5 }) => (size - 0.5) * 4,
    same: ({ duration = 1.3 }) => duration.toFixed(1),
    takes: 2,
    make(r, { duration = 1.3 }) {
      const tape = new Tape(duration + 0.9);
      heave(r, tape, lines([0, 108], [duration, 56]), (t) => ease(0, 0.12, t) * (1 - 0.35 * ease(0, duration, t)) * (1 - ease(duration * 0.92, duration + 0.1, t)));
      tape.add(thump(r, 58, 0.13, 0.6, 1), duration, 1.5);
      // Dust comes down after it.
      return tape.add(rustle(r, 0.8, 380, 760, (t) => ease(0, 0.03, t) * Math.exp(-t / 0.17) * (1 - ease(0.5, 0.8, t))), duration + 0.02, 0.55);
    },
  },
  roadLaid: {
    ceiling: -9,
    travels: ({ length = 4, duration = length / 7 }) => duration,
    same: ({ length = 4, duration = length / 7 }) => duration.toFixed(1),
    takes: 2,
    make(r, { length = 4, duration = length / 7 }) {
      const tape = new Tape(duration + 0.55);
      const box = clacks();
      const gravel = rustle(r, duration + 0.2, 520, 1050, (t) => ease(0, 0.03, t) * (1 - ease(duration * 0.8, duration + 0.18, t)), 0.8);
      tape.add(gravel, 0, 0.42);
      const n = Math.max(3, Math.round(duration * 13));
      for (let k = 0; k < n; k++) {
        const t = (duration * (k + (k ? r.swing() * 0.18 : 0))) / n;
        const pan = r.swing() * 0.06;
        const level = r.between(0.6, 1) * (k % 2 ? 0.75 : 1);
        tape.add(r.pick(box), t, level * 0.55, pan, r.between(0.5, 0.72));
        tape.add(r.pick(box), t + r.between(0.012, 0.03), level * 0.24, pan, r.between(0.6, 0.9));
        tape.add(thump(r, r.between(120, 155), 0.02, 0.3, 0.8), t, level * 0.6, pan);
      }
      // Two pats with the back of the spade.
      for (const [t, g] of [[0.05, 0.7], [0.21, 0.52]]) {
        tape.add(thump(r, 104, 0.035, 0.4, 1.2), duration + t, g);
        tape.add(r.pick(box), duration + t, g * 0.35, 0, 0.5);
      }
      return tape;
    },
  },
  planks: {
    travels: ({ count = 5, duration = 0.13 * count }) => duration,
    same: ({ count = 5, duration = 0.13 * count }) => `${count} ${duration.toFixed(1)}`,
    takes: 2,
    make(r, { count = 5, duration = 0.13 * count }) {
      const tape = new Tape(duration + 0.45);
      let last = 0;
      for (let k = 0; k < count; k++) {
        const t = (duration * (k + (k ? r.swing() * 0.12 : 0))) / count;
        // No two planks next to each other the same length, or it would be a drum.
        let f = r.between(205, 330);
        while (Math.abs(f - last) < 22) f = r.between(205, 330);
        last = f;
        const plank = blank(0.4);
        put(plank, knock(r, f, 0.034, 0.7), 0, 0.6);
        // One end lands, then the other.
        put(plank, knock(r, f * 0.985, 0.042, 0.8), r.between(0.032, 0.055), 1);
        put(plank, thump(r, r.between(105, 130), 0.03, 0.4, 0.5), r.between(0.032, 0.045), 0.6);
        tape.add(filter(plank, 'low', 4200), t, r.between(0.75, 1));
      }
      return tape;
    },
  },
};
