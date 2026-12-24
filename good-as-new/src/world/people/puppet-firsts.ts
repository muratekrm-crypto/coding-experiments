/** The first people out of the kit, each with the numbers that make somebody move like himself. */
import { LOOKS } from '../../content/people/looks.ts';
import type { PuppetOptions } from './puppet.ts';

export interface First extends PuppetOptions {
  pack: string;
}

export const FIRSTS = {
  ...LOOKS,
  /** Long steps in boots too big for her: the knees come up and the heels bang. */
  zeyno: {
    pack: 'zeyno_first', seed: 37, arms: 1, idle: 'straps', breath: { every: 38, deep: 1.0 },
    temper: { brows: [0, 0.3], cheeks: [0, 0.25], head: [1, 0, -1.5] },
    gait: { step: 0.86, poses: 6, sway: 2.0, bob: 2.6, twist: 7, swing: 30, lean: 4, stoop: 2, turnout: -2, lift: 7.5, roll: 1, wide: 0.5, sit: 10 },
  },
} as const satisfies Readonly<Record<string, First>>;
export type FirstName = keyof typeof FIRSTS;
