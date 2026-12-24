/** Noises people make without knowing it. Each gives the second at which it is over. */
import type { Speaker } from './mumble.ts';
import type { Pen } from './mouth-score.ts';

export type HabitId = 'tut' | 'hum' | 'chuckle' | 'slurp' | 'sigh' | 'cough' | 'shell' | 'sniff' | 'smack' | 'gasp' | 'note' | 'grunt' | 'puff';

type Habit = (pen: Pen, at: number, who: Speaker) => number;

const HABITS: Readonly<Record<HabitId, Habit>> = {
  /** Cık cık cık. The tongue against the front teeth, sucked off. Also means no. */
  tut(pen, at) {
    pen.moves(at, { apart: 0.3, air: 0, voice: 0, vowel: 2, lips: 0.9, round: 0.1 }, 0.04);
    [0, 0.21, 0.4].forEach((t, i) => {
      pen.moves(at + t, { tip: -0.2, tipAt: 0.92, back: -0.1, backAt: 0.7 }, 0.03);
      pen.move(at + t + 0.07, 'popAt', 0.9);
      pen.move(at + t + 0.07, 'pop', 1 - 0.17 * i);
      pen.moves(at + t + 0.07, { tip: 1.2 }, 0.012);
    });
    pen.moves(at + 0.55, { tip: 3, back: 3, lips: 3, round: 0 }, 0.08);
    return at + 0.6;
  },
  /** Hm. */
  hum(pen, at) {
    pen.moves(at, { lips: -0.1, nose: 1, voice: 1, apart: 0.02, air: 0.75, pitch: 0, vowel: 8, press: -0.2 }, 0.05);
    pen.move(at + 0.12, 'pitch', 2.2, 0.12);
    pen.move(at + 0.26, 'pitch', -2, 0.14);
    pen.move(at + 0.36, 'air', 0, 0.12);
    pen.moves(at + 0.5, { lips: 3, nose: 0, voice: 0, press: 0 }, 0.08);
    return at + 0.52;
  },
  /** Hı hı hı, five a second, each a little lower and shorter of breath. */
  chuckle(pen, at, who) {
    const count = 4;
    pen.moves(at, { vowel: 8.0, voice: 1, round: -0.6, press: -0.1, apart: 0.7, reach: who.reach, nose: 0.25 }, 0.04);
    for (let k = 0; k < count; k++) {
      const t = at + 0.04 + k * 0.18;
      pen.moves(t, { apart: 0.62, air: 1.05 - 0.17 * k, vowel: k % 2 === 0 ? 8 : 7.4 }, 0.03);
      pen.move(t + 0.03, 'pitch', 4.5 - 1.8 * k, 0.03);
      pen.move(t + 0.05, 'apart', 0.05, 0.03);
      pen.move(t + 0.09, 'pitch', 2 - 1.8 * k, 0.06);
      pen.move(t + 0.12, 'apart', 0.6, 0.04);
    }
    pen.moves(at + 0.76, { air: 0, voice: 0, round: 0, nose: 0 }, 0.06);
    pen.move(at + 0.76, 'pitch', 0, 0.1);
    return at + 0.82;
  },
  /** Hot tea, drawn over the lip with as much air as possible. Then the verdict. */
  slurp(pen, at) {
    pen.moves(at, { lips: 0.2, round: 0.7, voice: 0, apart: 1, air: -0.2, vowel: 6, teeth: 0.5, flapRate: 31, flapLips: 0.35 }, 0.05);
    pen.move(at + 0.1, 'air', -1.5, 0.25);
    pen.move(at + 0.2, 'lips', 0.33, 0.2);
    pen.move(at + 0.24, 'flapRate', 44, 0.3);
    pen.moves(at + 0.55, { air: 0, lips: -0.2, flapLips: 0 }, 0.03);
    pen.moves(at + 0.72, { lips: 3, vowel: 0, reach: 0.8, round: 0, apart: 0.5 }, 0.06);
    pen.moves(at + 0.78, { air: 0.75, voice: 0.6 }, 0.06);
    pen.move(at + 0.86, 'pitch', -4, 0.4);
    pen.move(at + 0.95, 'air', 0, 0.35);
    pen.moves(at + 1.25, { voice: 0, apart: 0.25, teeth: 1, flapRate: 26 }, 0.05);
    return at + 1.25;
  },
  /** In, and all of it out again. */
  sigh(pen, at) {
    pen.moves(at, { voice: 0, apart: 1, air: -0.75, vowel: 8, lips: 3 }, 0.18);
    pen.move(at + 0.36, 'air', 0, 0.08);
    pen.moves(at + 0.46, { vowel: 0, reach: 0.75, apart: 0.4, voice: 1, press: -0.6 }, 0.1);
    pen.move(at + 0.46, 'pitch', 3, 0.02);
    pen.move(at + 0.5, 'air', 0.9, 0.09);
    pen.move(at + 0.58, 'pitch', -6, 0.5);
    pen.move(at + 0.7, 'apart', 0.72, 0.35);
    pen.move(at + 0.8, 'air', 0, 0.3);
    pen.moves(at + 1.1, { voice: 0, press: 0, pitch: 0, apart: 0.3 }, 0.06);
    return at + 1.15;
  },
  /** Ahem. */
  cough(pen, at) {
    pen.moves(at, { vowel: 8, voice: 1, rough: 0.9, creak: 0.5, press: 0.7, pitch: -4, apart: 0.02, lips: 1.2 }, 0.02);
    for (const [t, long] of [[0.02, 0.09], [0.2, 0.17]] as const) {
      pen.moves(at + t, { air: 1.15, apart: 0.02, back: 0.7, backAt: 0.5 }, 0.03);
      pen.moves(at + t + long, { air: 0, apart: 0.7 }, 0.05);
    }
    pen.moves(at + 0.45, { rough: 0, creak: 0, press: 0, pitch: 0, back: 3, voice: 0, lips: 3 }, 0.05);
    return at + 0.5;
  },
  /** A sunflower seed: cracked, and the shell spat to the left. */
  shell(pen, at) {
    pen.moves(at, { voice: 0, apart: 0.3, jaw: 0.1, lips: 1, vowel: 3 }, 0.03);
    pen.move(at + 0.06, 'popAt', 0.95);
    pen.move(at + 0.06, 'pop', 0.8);
    pen.move(at + 0.09, 'pop', 0.4);
    pen.moves(at + 0.2, { lips: -0.4, tip: 0.2, tipAt: 0.96, jaw: 0.6, apart: 1, air: 1.6, teeth: 0.7 }, 0.04);
    pen.move(at + 0.33, 'lips', 0.35, 0.012);
    pen.move(at + 0.36, 'air', 0, 0.05);
    pen.moves(at + 0.44, { lips: 3, tip: 3, jaw: 1, teeth: 1, apart: 0.25 }, 0.05);
    return at + 0.48;
  },
  sniff(pen, at) {
    pen.moves(at, { lips: -0.2, nose: 1, voice: 0, apart: 1, air: 0 }, 0.03);
    pen.move(at + 0.04, 'air', -1.3, 0.05);
    pen.move(at + 0.13, 'air', 0, 0.05);
    pen.move(at + 0.22, 'air', -1.6, 0.05);
    pen.move(at + 0.36, 'air', 0, 0.05);
    pen.moves(at + 0.42, { lips: 3, nose: 0, apart: 0.25 }, 0.06);
    return at + 0.46;
  },
  /** Lips let go of each other: somebody is about to speak and thinks better of it. */
  smack(pen, at) {
    pen.moves(at, { lips: -0.2, air: 0, voice: 0, apart: 0.3, vowel: 0, reach: 0.6 }, 0.04);
    pen.move(at + 0.08, 'popAt', 0.97);
    pen.move(at + 0.08, 'pop', 0.9);
    pen.move(at + 0.08, 'lips', 3, 0.02);
    pen.moves(at + 0.13, { apart: 0.9, air: -0.5 }, 0.06);
    pen.move(at + 0.26, 'air', 0, 0.06);
    return at + 0.32;
  },
  gasp(pen, at) {
    pen.moves(at, { vowel: 0, reach: 1, apart: 0.8, voice: 0, lips: 3 }, 0.05);
    pen.move(at + 0.02, 'air', -1, 0.1);
    pen.move(at + 0.2, 'voice', 0.35, 0.05);
    pen.move(at + 0.32, 'air', 0, 0.05);
    pen.moves(at + 0.38, { voice: 0, apart: 0.1 }, 0.04);
    return at + 0.42;
  },
  /** Finds the note first. */
  note(pen, at) {
    pen.moves(at, { vowel: 0, voice: 1, apart: 0.03, air: 0.8, pitch: 7, tip: 0.4, tipAt: 0.9 }, 0.04);
    pen.move(at + 0.05, 'tip', 3, 0.05);
    pen.move(at + 0.4, 'air', 0, 0.12);
    pen.moves(at + 0.52, { voice: 0, pitch: 0 }, 0.05);
    return at + 0.56;
  },
  /** Hıh. Old men, sitting down or getting up or agreeing. */
  grunt(pen, at) {
    pen.moves(at, { vowel: 8, voice: 1, apart: 0.5, creak: 0.55, pitch: -3, lips: 1.5, nose: 0.4 }, 0.03);
    pen.move(at + 0.02, 'air', 0.95, 0.04);
    pen.move(at + 0.05, 'apart', 0.02, 0.03);
    pen.move(at + 0.08, 'pitch', -6, 0.12);
    pen.move(at + 0.17, 'air', 0, 0.06);
    pen.moves(at + 0.28, { voice: 0, creak: 0, nose: 0, pitch: 0, lips: 3 }, 0.05);
    return at + 0.32;
  },
  /** Cheeks full of air, let go. */
  puff(pen, at) {
    pen.moves(at, { lips: -0.05, round: 0.4, voice: 0, apart: 0.9, air: 0, teeth: 0.4, vowel: 6 }, 0.05);
    pen.move(at + 0.1, 'air', 1, 0.1);
    pen.moves(at + 0.2, { lips: 0.3, flapLips: 0.75, flapRate: 21 }, 0.04);
    pen.move(at + 0.4, 'flapRate', 14, 0.25);
    pen.move(at + 0.45, 'air', 0, 0.2);
    pen.moves(at + 0.68, { lips: 3, flapLips: 0, flapRate: 26, round: 0, teeth: 1, apart: 0.25 }, 0.06);
    return at + 0.72;
  },
};

/** Air alone is ten times softer than a voice, and whoever sniffs like that wants to be heard. */
const AIRY: Partial<Record<HabitId, number>> = { slurp: 3, sniff: 5, gasp: 4.5, puff: 6, shell: 3, smack: 1.6 };

export function habit(pen: Pen, id: HabitId, at: number, who: Speaker): number {
  const louder = AIRY[id] ?? 1;
  pen.move(at, 'gain', louder, 0.03);
  const end = HABITS[id](pen, at, who);
  pen.move(end - 0.02, 'gain', 1, 0.03);
  return end;
}
