/** Five ways to run this shop. */
import type { Habit } from './play.ts';

/** What Sabri wants. Whoever has it together would like to be left in peace. */
const PRICE = 2500;

const honest: Habit = { work: 'repair', truth: true, opening: 1.2, pads: false, slips: 0.08, decent: 0, deal: () => 'fix' };

export const HABITS = {
  /** Finds it, mends it, says so. */
  honest,
  /** Tape, "good as new", and a dearer part on the bill when the real one costs nothing. Gives the money back only to whoever wants it, and has a good day now and then. */
  crooked: {
    work: 'patch', truth: false, opening: 1.33, pads: true, slips: 0, decent: 0.2,
    deal: (want, _old, tin) => (tin >= PRICE ? 'money' : want === 'sorry' || want === 'heart' ? 'sorry' : 'deny'),
  },
  /** In a hurry. The wrong part first, only the loudest fault, and now and then a nut stays on the bench. Means well. */
  careless: { ...honest, opening: 1.3, slips: 0.25 },
  /** Hasn't bought a new hose in years, and says so. */
  patching: { ...honest, work: 'patch', slips: 0 },
  /** Honest, and does the work before naming a price. Once is enough to learn it, but this one never does. */
  first: { ...honest, first: true },
} satisfies Record<string, Habit>;

export type HabitName = keyof typeof HABITS;
