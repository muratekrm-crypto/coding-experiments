import type { Habits } from './human.ts';

const careless: Habits = {
  ear: 'none', late: 0, uneven: 0, double: 0, hasty: 0, press: [0.12, 0.6], rest: [0.7, 1.6], startled: [0.75, 0.2], nerve: [0.9, 0.12], eye: 0.1, careful: false,
  picks: 'first', roam: 0.05, minds: false, look: [0.6, 2], awe: [1, 3], shops: 'first', think: [0.8, 2], wander: { every: 120, long: [3, 10] },
};
const average: Habits = {
  ear: 'music', late: 0.06, uneven: 0.12, double: 0.6, hasty: 0.1, press: [0.2, 0.4], rest: [0.2, 0.5], startled: [0.62, 0.14], nerve: [0.92, 0.05], eye: 0.05,
  careful: false, picks: 'fancy', roam: 0.3, minds: true, look: [1, 2.5], awe: [1.5, 4], shops: 'fancy', think: [1, 2], wander: { every: 150, long: [3, 9] },
};
const expert: Habits = {
  ear: 'music', late: 0.015, uneven: 0.04, double: 0.95, hasty: 0, press: [0.2, 0.3], rest: [0.1, 0.18], startled: [0.32, 0.05], nerve: [0.97, 0.015], eye: 0.015,
  careful: true, picks: 'best', roam: 0.85, minds: true, look: [0.3, 0.8], awe: [1, 2.5], shops: 'value', think: [0.8, 1.6], wander: { every: 300, long: [3, 6] },
};
const masher: Habits = {
  ...careless, startled: [0.45, 0.1], press: [0, 0.03], rest: [0.05, 0.1], nerve: [0.85, 0.05], look: [0.1, 0.3], awe: [0.2, 0.5], think: [0.3, 0.8],
  wander: { every: 400, long: [2, 4] },
};

/** Who plays, and what they are there to show. */
export const BOTS: Readonly<Record<string, Habits>> = {
  careless,
  average,
  expert,
  /** Never in a hurry, off before it gets loud. Must be fine. */
  gentle: { ...average, double: 0.5, hasty: 0, rest: [0.35, 0.6], nerve: [0.8, 0.04] },
  /** The hands of an expert, but no ear. Must be slower than with one. */
  deaf: { ...expert, ear: 'none', careful: false, nerve: [0.9, 0.03] },
  /** Presses as fast as the button goes. Must not beat the average. */
  masher,
  /** Leaves when the bus is half full of strain. */
  timid: { ...average, nerve: [0.55, 0.04] },
  /** Never pulls the cord. */
  burster: { ...careless, rest: [0.2, 0.5], startled: [9, 0], nerve: [99, 0], wander: { every: 200, long: [3, 8] } },
  /** An expert who waits for the lowest price each time. Must not pay. */
  haggler: { ...expert, shops: 'late' },
  /** Fine at the door, blind to the garage. */
  miser: { ...average, shops: 'never' },
  /** A trip, then a minute of something else. */
  idler: { ...average, look: [20, 90] },
};
