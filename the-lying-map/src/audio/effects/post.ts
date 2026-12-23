// The post and the postie, and the one who fishes.
import {
  blank, ease, filter, gain, hit, lines, mix, ring, shape, sum, swell, tone, wander, white, type Wave,
} from '../engine/dsp.ts';
import type { Random } from '../engine/random.ts';
import type { Ground } from './events.ts';
import { bubble, clacks, cracks, crackles, creak, hertzOf, knock, pluck, rustle, sheet, thump, tin } from './grains.ts';
import { crumple, put } from './hand.ts';
import type { Makers } from './make.ts';
import { water } from './water.ts';

/** A step is two sounds, heel and ball, and what the ground does under each. */
const STEPS: Record<Ground, (r: Random, out: Wave, at: number, level: number, ball: boolean) => void> = {
  grass(r, out, at, level, ball) {
    put(out, thump(r, r.between(88, 112), 0.022, 0.4, 1), at, level * 0.4);
    // Blades bend under the heel and are dragged by the toe.
    put(out, rustle(r, ball ? 0.13 : 0.08, 1300, r.between(950, 1500), (t) => ease(0, 0.012, t) * Math.exp(-t / (ball ? 0.035 : 0.02))), at, level * 1.5);
  },
  mud(r, out, at, level, ball) {
    put(out, thump(r, r.between(78, 98), 0.03, 0.3, 1.2), at, level * 0.5);
    put(out, filter(rustle(r, 0.1, 700, 640, hit(0.006, 0.02), 1), 'low', 1500), at, level * 2);
    if (!ball) return;
    // The boot comes out again.
    for (let k = 0; k < 3; k++) put(out, bubble(r.between(5, 10), 0.6, 0.8), at + 0.05 + k * r.between(0.012, 0.022), level * r.between(0.3, 0.6));
  },
  snow(r, out, at, level, ball) {
    // Dry snow squeaks and packs: grains break, ever faster, until they carry the weight.
    const long = ball ? 0.13 : 0.09;
    put(out, rustle(r, long + 0.03, 2300, lines([0, 950], [long, 1700]), (t) => ease(0, long * 0.6, t) * (1 - ease(long * 0.7, long + 0.03, t)), 0.9), at, level * 1.9);
    const box = crackles();
    for (let t = 0.004; t < long; t += r.wait(260)) put(out, r.pick(box), at + t, level * (0.1 + 0.55 * r.force()));
    put(out, thump(r, 96, 0.02, 0.2, 0.8), at, level * 0.3);
  },
  ice(r, out, at, level, ball) {
    put(out, knock(r, r.between(620, 760), 0.012, 0.9), at, level * 0.7);
    put(out, r.pick(cracks()), at, level * 0.35);
    // The sheet under it is thin and wide, and says so.
    const thin = r.between(0.8, 1.25); // nowhere as thick as at the last step, or the walk would play one note
    put(out, ring([{ hertz: 215 * thin, decay: 0.04, gain: 1 }, { hertz: 500 * thin, decay: 0.022, gain: 0.45 }], 0.3, 0.001), at, level * 0.3);
    if (ball) put(out, sheet(r, 0.09, lines([0, 2200], [0.09, 1500]), swell(0.02, 0.09, 0.06), 0), at + 0.01, level * 0.35);
  },
  wood(r, out, at, level, ball) {
    put(out, knock(r, r.between(150, 176) * (ball ? 1.12 : 1), 0.045, 0.6), at, level * 0.8);
    put(out, ring([{ hertz: r.between(92, 104), decay: 0.05, gain: 1 }], 0.3, 0.001), at, level * 0.6);
    if (ball && r.chance(0.3)) put(out, creak(r, 0.13, 60, 44, 1.2), at + 0.03, level * 0.16);
  },
  stone(r, out, at, level, ball) {
    put(out, r.pick(clacks()), at, level * (ball ? 0.55 : 1));
    put(out, knock(r, r.between(480, 610), 0.009, 1), at, level * 0.7);
    put(out, thump(r, r.between(110, 130), 0.014, 0.3, 0.6), at, level * 0.6);
    if (ball) put(out, rustle(r, 0.06, 700, 1500, hit(0.003, 0.014)), at, level * 0.8);
  },
};

const WAY: Record<Ground, number> = { grass: 0, mud: 1.5, snow: 1, ice: 0, wood: 1, stone: 0 };

/** Iron on iron without oil. */
const squeak = (r: Random, seconds: number, from: number, to: number): Wave => {
  const shake = wander(r, 60);
  const x = tone(seconds, (t) => mix(from, to, t / seconds) * (1 + 0.012 * shake(t)), (t) => swell(seconds * 0.3, seconds, seconds * 0.4)(t) * (0.6 + 0.4 * Math.sin(t * 6.283 * 74)), 0.35);
  return filter(x, 'low', 3200);
};

export const post: Makers<'boot' | 'letterPulled' | 'letterboxFlap' | 'letterFalls' | 'flagUp' | 'postmark' | 'stampAwarded' | 'reel' | 'catch'> = {
  boot: {
    takes: 8,
    same: ({ ground = 'grass', run = false }) => ground + (run ? '!' : ''),
    louder: ({ ground = 'grass', run = false }) => WAY[ground] + (run ? 1.5 : 0),
    make(r, { ground = 'grass', run = false }) {
      const out = blank(0.36);
      const step = STEPS[ground];
      const ball = (run ? 0.028 : 0.068) * r.near(1, 0.16);
      step(r, out, 0, r.between(0.8, 1), false);
      step(r, out, ball, r.between(0.45, 0.68), true);
      return out;
    },
  },
  letterPulled: {
    takes: 3,
    same: () => '',
    make(r) {
      const out = blank(0.42);
      put(out, creak(r, 0.12, 95, 60, 1.6), 0, 0.22); // the strap
      put(out, thump(r, 140, 0.02, 0.2, 1), 0, 0.4);
      put(out, sheet(r, 0.24, lines([0, 650], [0.19, 1900]), (t) => ease(0, 0.17, t) * (1 - ease(0.18, 0.24, t)), 0.15), 0.06, 1.1);
      crumple(r, out, 110, 0.07, 0.24, () => 0.5);
      return put(out, r.pick(crackles()), 0.245, 1.2);
    },
  },
  letterboxFlap: {
    takes: 3,
    same: ({ move = 'both' }: { move?: string }) => move,
    make(r, { move }) {
      const both = !move;
      const out = blank(both ? 0.95 : 0.55);
      if (move !== 'shuts') {
        put(out, tin(r, 640, 0.02, 0.12, 0.5), 0, 0.12);
        put(out, squeak(r, 0.13, r.between(820, 900), r.between(1120, 1240)), 0.004, 0.3);
        put(out, knock(r, 520, 0.012, 0.5), 0.125, 0.28);
      }
      if (move !== 'opens') {
        const at = both ? 0.36 : 0;
        put(out, tin(r, r.near(415, 0.03), 0.075, 0.5, 0.72), at, 0.42);
        put(out, knock(r, 300, 0.02, 1), at, 0.75);
        put(out, thump(r, 165, 0.025, 0.3, 0.4), at, 0.6);
        put(out, tin(r, r.near(425, 0.03), 0.04, 0.3, 0.6), at + r.between(0.05, 0.065), 0.13);
      }
      return out;
    },
  },
  letterFalls: {
    takes: 3,
    same: () => '',
    make(r) {
      const out = blank(0.5);
      put(out, sheet(r, 0.11, lines([0, 1500], [0.1, 800]), swell(0.03, 0.11, 0.05), 0), 0, 0.5);
      const at = r.near(0.105, 0.06);
      put(out, thump(r, 158, 0.03, 0.25, 0.9), at, 0.8);
      put(out, tin(r, 230, 0.05, 0.3, 0.45), at, 0.24); // the box round it
      crumple(r, out, 500, at, at + 0.03, () => 0.8);
      put(out, thump(r, 185, 0.018, 0.2, 0.9), at + r.near(0.075, 0.1), 0.26);
      return out;
    },
  },
  flagUp: {
    takes: 3,
    same: () => '',
    make(r) {
      const out = blank(0.6);
      put(out, squeak(r, 0.15, 760, 1330), 0, 0.34);
      const at = 0.145;
      put(out, tin(r, r.near(780, 0.03), 0.085, 0.4, 0.6), at, 0.36);
      put(out, knock(r, 460, 0.014, 0.8), at, 0.6);
      return put(out, tin(r, 790, 0.05, 0.25, 0.5), at + 0.055, 0.1);
    },
  },
  postmark: {
    takes: 5,
    same: () => '',
    dry: true,
    ceiling: -2.5,
    make(r) {
      const out = blank(0.5);
      // Contact: rubber, paper and table meet in one instant. Everything below hangs on this edge being clean.
      put(out, filter(shape(white(r, 0.03), hit(0.0002, 0.0013)), 'low', 5200), 0, 0.9);
      // The flat of the stamp drives the air out from under the paper.
      put(out, filter(filter(shape(white(r, 0.08), hit(0.0006, 0.0085)), 'band', 1250, 0.6), 'low', 3400), 0, 1.05);
      // The turned handle, held in a fist.
      put(out, ring([
        { hertz: r.near(415, 0.03), decay: 0.02, gain: 0.5 },
        { hertz: r.near(760, 0.03), decay: 0.013, gain: 0.34 },
        { hertz: r.near(1230, 0.03), decay: 0.008, gain: 0.2 },
        { hertz: r.near(1960, 0.03), decay: 0.005, gain: 0.1 },
      ], 0.2), 0, 0.85);
      // The table: a blow that sinks into thick wood. The first pitch is high because the blow is hard.
      put(out, thump(r, r.near(116, 0.03), 0.046, 0.6, 0.62), 0, 1.35);
      put(out, ring([
        { hertz: r.near(88, 0.03), decay: 0.055, gain: 0.5 },
        { hertz: r.near(196, 0.03), decay: 0.036, gain: 0.5 },
        { hertz: r.near(287, 0.03), decay: 0.024, gain: 0.3 },
      ], 0.45), 0, 0.9);
      // The inkwell and the pen on the same table jump a hair's breadth.
      for (let k = 0, t = r.between(0.034, 0.046); k < 3; k++, t += r.between(0.018, 0.032)) put(out, knock(r, r.between(1100, 1700), 0.007, 0.6), t, 0.05 * 0.6 ** k);
      // Wet ink lets go of the rubber.
      const lift = r.between(0.175, 0.2);
      crumple(r, out, 900, lift, lift + 0.035, () => 0.1);
      put(out, filter(rustle(r, 0.06, 900, 1100, swell(0.02, 0.06, 0.03)), 'low', 2400), lift, 0.12);
      // A table is not a hall.
      return shape(out, (t) => 1 - ease(0.24, 0.48, t));
    },
  },
  stampAwarded: {
    takes: 1,
    same: ({ scale }) => scale.join(),
    make(r, { scale }) {
      const out = blank(2);
      // Torn along its holes, tooth by tooth.
      const box = crackles();
      for (let k = 0, t = 0; k < 15; k++, t += 0.0145 * r.near(1, 0.12) * (1 - k * 0.018)) put(out, r.pick(box), t, r.between(0.7, 1.1) * mix(0.6, 1.1, k / 15));
      put(out, sheet(r, 0.24, lines([0, 900], [0.2, 2000]), swell(0.17, 0.24, 0.05), 0), 0, 0.35);
      // Licked, and pressed down with a thumb.
      put(out, thump(r, 126, 0.045, 0.6, 0.8), 0.33, 0.95);
      put(out, knock(r, 330, 0.02, 0.5), 0.33, 0.35);
      const n = scale.length;
      const notes = [scale[Math.max(0, n - 5)], scale[Math.max(0, n - 3)], scale[Math.max(0, n - 2)], scale[n - 1] + 5].map(hertzOf);
      notes.forEach((f, k) => put(out, pluck(f, 0.3, 0.45), 0.35 + k * 0.085 + (k === 3 ? 0.03 : 0), 0.3 + 0.05 * k));
      return out;
    },
  },
  reel: {
    same: ({ duration = 1.2 }) => duration.toFixed(1),
    takes: 2,
    make(r, { duration = 1.2 }) {
      const out = blank(duration + 0.15);
      const speed = lines([0, 13], [duration * 0.45, 25], [duration * 0.8, 23], [duration, 9]);
      const f = r.near(1480, 0.04);
      for (let t = 0, k = 0; t < duration; k++) {
        // A pawl on a wheel: every tooth nearly the same, and the wheel not quite round.
        const level = (0.7 + 0.22 * Math.sin(k * 0.7)) * r.between(0.85, 1);
        put(out, ring([{ hertz: f * r.near(1, 0.015), decay: 0.0045, gain: 0.7 }, { hertz: f * 1.63, decay: 0.003, gain: 0.3 }, { hertz: 610, decay: 0.008, gain: 0.8 }], 0.08), t, level);
        t += r.near(1, 0.05) / speed(t);
      }
      const line = filter(filter(white(r, duration + 0.1), 'band', (t) => 420 + 22 * speed(t), 2), 'low', 2200);
      return sum(out, gain(shape(line, (t) => 0.02 * speed(t) * swell(0.2, duration + 0.05, 0.25)(t)), 0.35));
    },
  },
  catch: {
    same: () => '',
    takes: 2,
    make(r, given) {
      const out = blank(1.7);
      // The line goes tight,
      const line = tone(0.4, lines([0, 210], [0.12, 330], [0.4, 365]), (t) => ease(0, 0.003, t) * Math.exp(-t / 0.075), 0.5);
      put(out, line, 0, 0.42);
      put(out, creak(r, 0.2, 40, 95, 1.1), 0.02, 0.2);
      // something comes out of the water,
      put(out, water.splash.make(r, { ...given, size: 0.55 }) as Wave, 0.2, 0.62);
      // and is not pleased.
      const flaps = water.fishFlaps.make(r, { ...given, duration: 0.6 }) as Wave;
      return put(out, flaps, 0.62, 0.5);
    },
  },
};
