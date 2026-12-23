// The hand: close, dry, on paper that lies on a wooden table.
import {
  blank, ease, filter, gain, hit, lines, ring, samples, shape, sum, swell, white, type Wave,
} from '../engine/dsp.ts';
import type { Random } from '../engine/random.ts';
import { crackles, drip, hertzOf, knock, pat, sheet, thump } from './grains.ts';
import type { Makers } from './make.ts';

/** Puts a part into a longer stretch. */
export function put(into: Wave, x: Wave, at: number, level = 1): Wave {
  const start = samples(at) - 1;
  for (let i = Math.max(0, -start); i < x.length && start + i < into.length; i++) into[start + i] += x[i] * level;
  return into;
}

/** Paper giving way in many small places; `level` over time says how hard. */
export function crumple(r: Random, into: Wave, rate: number, from: number, to: number, level: (t: number) => number): Wave {
  const box = crackles();
  for (let t = from + r.wait(rate); t < to; t += r.wait(rate)) put(into, r.pick(box), t, level(t) * (0.08 + r.force()));
  return into;
}

/** A tuned bar of soft wood: the partials of a marimba, two octaves apart, so that it says a note and not a pitch. */
export function bar(hertz: number, decay = 0.13): Wave {
  return ring([
    { hertz, decay, gain: 1 },
    { hertz: hertz * 3.98, decay: decay * 0.22, gain: 0.22 },
    { hertz: hertz * 9.2, decay: decay * 0.06, gain: 0.07 },
  ], Math.min(1, decay * 7), 0.0012);
}

/** Back and forth over the notes, from the top down: undo goes back, so its tune goes down. */
export function stairs(scale: readonly number[], step: number): number {
  const n = scale.length;
  const k = step % (2 * n - 2 || 1);
  return scale[n - 1 - (k < n ? k : 2 * n - 2 - k)];
}

export const hand: Makers<'nibDown' | 'refuse' | 'wellClinks' | 'inkDrop' | 'slipLift' | 'slipDrop' | 'paperSlide' | 'unfold' | 'fold' | 'hover' | 'undo' | 'reset' | 'press'> = {
  nibDown: {
    takes: 6,
    same: () => '',
    make(r) {
      const out = ring([
        { hertz: r.near(235, 0.06), decay: 0.011, gain: 0.8 },
        { hertz: r.near(540, 0.08), decay: 0.007, gain: 0.7 },
        { hertz: r.near(1240, 0.08), decay: 0.004, gain: 0.45 },
      ], 0.09);
      sum(out, gain(filter(shape(white(r, 0.05), hit(0.0003, 0.0016)), 'low', 3600), 0.7));
      // The slit opens on the paper: the ink takes hold.
      return sum(out, gain(sheet(r, 0.06, () => 1500, (t) => ease(0.004, 0.012, t) * Math.exp(-t / 0.018), 0), 0.35));
    },
  },
  refuse: {
    takes: 4,
    same: () => '',
    make(r) {
      const out = blank(0.16);
      const f = r.near(1020, 0.05);
      // It shivers in its place: a tick, and two that die at once.
      put(out, knock(r, f, 0.012, 0.8), 0, 1);
      put(out, knock(r, f * 0.93, 0.01, 0.5), r.near(0.036, 0.08), 0.5);
      put(out, knock(r, f * 0.97, 0.009, 0.4), r.near(0.062, 0.08), 0.22);
      return put(out, thump(r, 190, 0.012, 0.2, 0), 0, 0.5);
    },
  },
  wellClinks: {
    takes: 4,
    same: () => '',
    make(r) {
      const f = r.near(1780, 0.03);
      const out = ring([
        { hertz: f, decay: 0.07, gain: 1 },
        { hertz: f * 1.004, decay: 0.05, gain: 0.5 },
        { hertz: f * 2.32, decay: 0.03, gain: 0.22 },
        { hertz: f * 3.9, decay: 0.012, gain: 0.08 },
        { hertz: 410, decay: 0.03, gain: 0.5 }, // the empty bottle
      ], 0.4);
      const again = gain(ring([{ hertz: f * 1.01, decay: 0.05, gain: 1 }, { hertz: 420, decay: 0.02, gain: 0.4 }], 0.25), 0.35);
      put(out, again, r.near(0.075, 0.1));
      return sum(out, gain(filter(shape(white(r, 0.02), hit(0.0002, 0.0008)), 'low', 5000), 0.4));
    },
  },
  inkDrop: {
    takes: 5,
    same: () => '',
    make(r) {
      const out = blank(0.42);
      put(out, drip(r, r.between(4.2, 5.4)), 0);
      if (r.chance(0.6)) put(out, drip(r, r.between(2.4, 3)), r.between(0.1, 0.15), 0.16);
      // The neck of the bottle hums along.
      const neck = filter(out.slice(), 'band', r.near(560, 0.05), 9);
      return sum(out, gain(neck, 1.1));
    },
  },
  slipLift: {
    takes: 4,
    same: () => '',
    make(r) {
      const out = sheet(r, 0.24, lines([0, 750], [0.14, 2100]), (t) => 0.9 * ease(0, 0.09, t) * (1 - ease(0.1, 0.22, t)), 0.25);
      put(out, knock(r, 1500, 0.006, 0.5), 0, 0.5);
      return crumple(r, out, 90, 0.02, 0.13, () => 0.9);
    },
  },
  slipDrop: {
    takes: 4,
    same: () => '',
    make(r) {
      const out = blank(0.36);
      put(out, sheet(r, 0.1, lines([0, 1700], [0.07, 700]), (t) => ease(0, 0.03, t) * (1 - ease(0.05, 0.1, t)), 0), 0, 0.55);
      const lands = r.near(0.052, 0.06);
      put(out, pat(r, 480, 0.012), lands, 0.4);
      crumple(r, out, 260, lands, lands + 0.03, () => 0.7);
      // The pin goes through the paper and into the wood.
      const pin = lands + r.near(0.085, 0.08);
      put(out, knock(r, r.near(385, 0.05), 0.026, 0.5), pin, 0.95);
      return put(out, thump(r, 170, 0.022, 0.4, 0.2), pin, 0.7);
    },
  },
  paperSlide: {
    same: ({ duration = 0.35 }) => duration.toFixed(2),
    make(r, { duration = 0.35 }) {
      const seconds = duration + 0.06;
      const out = sheet(r, seconds, lines([0, 900], [duration * 0.45, 1700], [seconds, 800]), swell(duration * 0.35, seconds, duration * 0.55), 0.3);
      const table = filter(shape(white(r, seconds), swell(duration * 0.3, seconds, duration * 0.5)), 'band', 330, 0.8);
      return crumple(r, sum(out, gain(table, 0.8)), 60, 0.02, duration, () => 0.35);
    },
  },
  unfold: {
    same: ({ duration = 0.9, creases = 3 }) => `${duration.toFixed(1)} ${creases}`,
    takes: 3,
    make(r, { duration = 0.9, creases = 3 }) {
      const seconds = duration + 0.35;
      const out = blank(seconds);
      const each = duration / Math.max(1, creases);
      for (let k = 0; k < creases; k++) {
        const at = k * each;
        // A wing of the sheet swings over, faster and faster, and lands.
        const swing = sheet(r, each * 1.15, lines([0, 480], [each * 0.8, 1300 + 200 * k], [each * 1.1, 700]), swell(each * 0.75, each * 1.15, each * 0.35), 0.5);
        put(out, swing, at, 0.55 + 0.15 * k);
        const lands = at + each * r.near(0.82, 0.04);
        crumple(r, out, 130, at, lands, (t) => 0.3 + 0.5 * ((t - at) / each));
        crumple(r, out, 900, lands - 0.012, lands + 0.03, () => 1.4);
        crumple(r, out, 240, lands + 0.03, lands + 0.16, (t) => 0.8 * (1 - (t - lands) / 0.17));
        put(out, pat(r, r.near(400, 0.15), 0.02), lands, 0.42 + 0.08 * k);
      }
      return out;
    },
  },
  fold: {
    same: ({ duration = 0.8, creases = 1 }) => `${duration.toFixed(1)} ${creases}`,
    takes: 3,
    make(r, { duration = 0.8, creases = 1 }) {
      const seconds = duration + 0.25;
      const out = blank(seconds);
      const each = duration / Math.max(1, creases);
      for (let k = 0; k < creases; k++) {
        const at = k * each;
        put(out, sheet(r, each * 0.55, lines([0, 1200], [each * 0.5, 620]), swell(each * 0.35, each * 0.55, each * 0.18), 0.5), at, 0.75);
        crumple(r, out, 160, at, at + each * 0.45, () => 0.55);
        const lands = at + each * 0.48;
        put(out, pat(r, r.near(360, 0.1), 0.022), lands, 0.6);
        crumple(r, out, 800, lands - 0.005, lands + 0.03, () => 1.1);
        // A thumb runs along the crease.
        const run = Math.max(0.1, each * 0.42);
        put(out, sheet(r, run, lines([0, 900], [run, 2000]), swell(run * 0.3, run, run * 0.25), 0.15), lands + 0.05, 0.8);
        crumple(r, out, 420, lands + 0.06, lands + 0.03 + run, () => 0.35);
      }
      return out;
    },
  },
  hover: {
    takes: 6,
    same: () => '',
    make: (r) => sheet(r, 0.06, () => 1250, (t) => ease(0, 0.012, t) * Math.exp(-t / 0.016), 0),
  },
  undo: {
    takes: 1,
    same: ({ scale, step }) => String(stairs(scale, step)),
    dry: true,
    make(r, { scale, step }) {
      const out = bar(hertzOf(stairs(scale, step)), 0.12);
      // The ink is drawn back up: a breath that ends where the note begins would come late, so it goes along with it.
      const breath = sheet(r, 0.1, lines([0, 700], [0.08, 1700]), (t) => ease(0, 0.03, t) * (1 - ease(0.03, 0.1, t)), 0);
      return put(out, breath, 0, 0.3);
    },
  },
  reset: {
    takes: 1,
    same: ({ scale }) => scale.join(),
    dry: true,
    make(r, { scale }) {
      const out = blank(1.1);
      put(out, sheet(r, 0.4, lines([0, 600], [0.25, 1700], [0.4, 800]), swell(0.12, 0.4, 0.22), 0.6), 0, 0.5);
      crumple(r, out, 180, 0, 0.3, () => 0.5);
      const notes = [...scale].reverse().slice(0, 6);
      notes.forEach((n, i) => put(out, bar(hertzOf(n), 0.13), 0.02 + i * 0.052 + i * i * 0.004, 0.55 - i * 0.045));
      return put(out, pat(r, 380, 0.018), 0.02 + 6 * 0.075, 0.45);
    },
  },
  press: {
    takes: 4,
    same: () => '',
    make: (r) => sum(knock(r, r.near(470, 0.04), 0.014, 0.6), gain(sheet(r, 0.05, () => 1600, hit(0.001, 0.01), 0), 0.3)),
  },
};
