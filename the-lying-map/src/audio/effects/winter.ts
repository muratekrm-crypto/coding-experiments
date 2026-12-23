// Winter arriving over water, and leaving again.
import { blank, clamp, ease, filter, lines, mix, shape, Tape, wander, white } from '../engine/dsp.ts';
import { bubble, cracks, drip, iceNote, rustle } from './grains.ts';
import { put } from './hand.ts';
import type { Makers } from './make.ts';

export const winter: Makers<'frost' | 'thaw'> = {
  frost: {
    louder: ({ length = 4 }) => clamp((length - 4) * 0.4, -2, 2.5),
    travels: ({ length = 4, duration = length / 5 }) => duration,
    same: ({ length = 4, duration = length / 5 }) => duration.toFixed(1),
    takes: 2,
    make(r, { length = 4, duration = length / 5 }) {
      const end = duration + 0.95;
      const tape = new Tape(end);
      const box = cracks();
      // Thick at the front, and a few late ones where the ice behind it still finds its place.
      for (let t = 0.001; t < end - 0.08; t += r.wait(t < duration ? 95 : 95 * Math.exp(-(t - duration) / 0.16) + 5)) {
        const behind = t > duration || r.chance(0.2);
        const near = behind ? 0.6 : 1;
        tape.add(r.pick(box), t, near * (0.05 + 0.75 * r.force()), r.swing() * (behind ? 0.5 : 0.08), r.between(0.7, 1.2));
      }
      // The skin itself, creeping.
      const skin = rustle(r, end, 1500, lines([0, 2100], [duration, 2600], [end, 1700]), (t) => ease(0, 0.05, t) * (1 - ease(duration * 0.85, duration + 0.4, t)), 0.8);
      tape.add(skin, 0, 0.16);
      // The sheet sings: the longer the lake, the longer the notes. The first is at once, for the eye is on it.
      const notes = Math.max(2, Math.round(1.6 + duration * 2.2));
      for (let k = 0; k < notes; k++) {
        const t = k === 0 ? 0.004 : (duration * (k + r.between(-0.25, 0.25))) / (notes - 1) + 0.02;
        const seconds = r.between(0.3, 0.5) * mix(0.85, 1.25, clamp(length / 8));
        const note = iceNote(r, { high: r.between(6500, 9500), low: r.size(270, 520), seconds });
        const pan = r.swing() * 0.45;
        const level = (k === 0 ? 0.34 : 0.42) * r.between(0.7, 1);
        tape.add(note, Math.min(t, end - 0.5), level, pan);
        // From the far shore and back, later and longer drawn.
        tape.add(note, Math.min(t, end - 0.5) + r.between(0.1, 0.17), level * 0.3, -pan, 0.72);
      }
      return tape;
    },
  },
  thaw: {
    same: ({ duration = 2 }) => duration.toFixed(1),
    takes: 2,
    make(r, { duration = 2 }) {
      const end = duration + 0.5;
      const tape = new Tape(end);
      const wave = wander(r, 2.5);
      const slush = filter(filter(white(r, end), 'band', 620, 0.7), 'low', 1600);
      tape.add(shape(slush, (t) => ease(0, 0.2, t) * (1 - ease(duration * 0.5, duration, t)) * (0.6 + 0.4 * wave(t))), 0, 0.09);
      tape.add(rustle(r, duration * 0.7, 260, 1100, lines([0, 0], [0.05, 1], [duration * 0.65, 0])), 0, 0.3);
      // Ice that is tired only sighs.
      tape.add(iceNote(r, { high: 1900, low: 210, seconds: 0.3 }), 0, 0.22);
      tape.add(r.pick(cracks()), 0, 0.3, 0, 0.7);
      // Quick at first, from every twig; then one twig that cannot stop.
      const one = r.between(2.9, 3.6);
      for (let t = 0.03; t < duration; t += r.near(mix(0.075, 0.26, t / duration), 0.5)) {
        const late = t > duration * 0.6;
        const x1 = late ? drip(r, one * r.near(1, 0.03)) : drip(r, r.between(2, 5.2));
        tape.add(x1, t, r.between(0.35, 1) * (late ? 0.8 : 0.7), late ? 0.06 : r.swing() * 0.32);
      }
      const last = blank(0.25);
      put(last, bubble(6.5, 0.5, 1.5), 0);
      return tape.add(last, duration + 0.1, 0.35);
    },
  },
};
