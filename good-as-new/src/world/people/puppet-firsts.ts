/** The first people out of the kit, each with the numbers that make somebody move like himself. */
import type { PuppetOptions } from './puppet.ts';

export interface First extends PuppetOptions {
  pack: string;
}

export const FIRSTS = {
  /** Straight as a pointer, short careful steps, and he sits down as if the chair were lent to him. */
  hayri: {
    pack: 'hayri_first', seed: 11, arms: -3, idle: 'hat', breath: { every: 44, deep: 1.0 },
    gait: { step: 0.52, poses: 8, sway: 1.4, bob: 0.8, twist: 3, swing: 9, lean: 1, stoop: -1, turnout: 9, lift: 2.6, roll: 0.75, wide: 0.7, sit: 22 },
    temper: { knit: [-0.25, -0.35], head: [-3, 0, 3], shoulders: -1.4 },
    wears: (name) => name !== 'hat.worn',
  },
  /** The belly goes first and the shoulders come after it, one after the other. */
  fikret: {
    pack: 'fikret_first', seed: 23, arms: 9, idle: 'akimbo', breath: { every: 34, deep: 1.8 },
    temper: { brows: [-0.1, 0.3], cheeks: [0.25, 0], head: [2, 0, -1.5], shoulders: -0.8 },
    gait: { step: 0.62, poses: 7, sway: 4.4, bob: 1.8, twist: 8, swing: 17, lean: -4, stoop: -2, turnout: 14, lift: 3, roll: 0.8, wide: 1.0, sit: 13 },
  },
  /** Long steps in boots too big for her: the knees come up and the heels bang. */
  zeyno: {
    pack: 'zeyno_first', seed: 37, arms: 1, idle: 'straps', breath: { every: 38, deep: 1.0 },
    temper: { brows: [0, 0.3], cheeks: [0, 0.25], head: [1, 0, -1.5] },
    gait: { step: 0.86, poses: 6, sway: 2.0, bob: 2.6, twist: 7, swing: 30, lean: 4, stoop: 2, turnout: -2, lift: 7.5, roll: 1, wide: 0.5, sit: 10 },
  },
} as const satisfies Readonly<Record<string, First>>;
export type FirstName = keyof typeof FIRSTS;
