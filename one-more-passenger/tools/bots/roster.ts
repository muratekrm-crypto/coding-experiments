import { COMPASS } from '../../src/core/index.ts';
import type { Diving, Habits, Kneading } from './human.ts';

const kneads: Kneading = { often: 0.85, bother: 0.018, sees: [0.32, 0.08], speed: [1.3, 2], aim: 0.12, breath: true, last: 0.035 };
const sloppy: Kneading = { often: 0.5, bother: 0.03, sees: [0.5, 0.15], speed: [0.9, 1.8], aim: 0.25, breath: false, last: 0.12 };
const deft: Kneading = { often: 1, bother: 0.022, sees: [0.2, 0.04], speed: [2, 2.8], aim: 0.05, breath: true, last: 0.015 };

const dives: Diving = { ...COMPASS, sure: 0.07, looks: [1.2, 2.4], fear: 0.93, turns: [0.8, 1.5] };
const blunders: Diving = { ...COMPASS, tight: 0.74, sure: 0.12, looks: [2.5, 5], fear: 0.9, turns: [1.2, 2.5] };
const darts: Diving = { tight: 0.6, sure: 0.02, rich: 0.55, thin: 0.45, easy: 0.45, calm: 0.6, looks: [0.8, 1.6], fear: 0.965, turns: [0.5, 0.9] };

const careless: Habits = {
  ear: 'none', late: 0, uneven: 0, double: 0, hasty: 0, press: [0.12, 0.6], rest: [0.7, 1.6], startled: [0.75, 0.2], nerve: [0.9, 0.12], eye: 0.1, careful: false,
  picks: 'first', roam: 0.05, minds: false, look: [0.6, 2], awe: [1, 3], shops: 'first', think: [0.8, 2], wander: { every: 120, long: [3, 10] },
  dough: sloppy, dive: blunders, tricks: 0.25, learns: [120, 400],
};
const average: Habits = {
  ear: 'music', late: 0.06, uneven: 0.12, double: 0.6, hasty: 0.1, press: [0.2, 0.4], rest: [0.2, 0.5], startled: [0.62, 0.14], nerve: [0.92, 0.05], eye: 0.05,
  careful: false, picks: 'fancy', roam: 0.3, minds: true, look: [1, 2.5], awe: [1.5, 4], shops: 'fancy', think: [1, 2], wander: { every: 150, long: [3, 9] },
  dough: kneads, dive: dives, tricks: 0.75, learns: [20, 50],
};
const expert: Habits = {
  ear: 'music', late: 0.015, uneven: 0.04, double: 0.95, hasty: 0, press: [0.2, 0.3], rest: [0.1, 0.18], startled: [0.32, 0.05], nerve: [0.97, 0.015], eye: 0.015,
  careful: true, picks: 'best', roam: 0.85, minds: true, look: [0.3, 0.8], awe: [1, 2.5], shops: 'value', think: [0.8, 1.6], wander: { every: 300, long: [3, 6] },
  dough: deft, dive: darts, tricks: 1, learns: [5, 12],
};
const masher: Habits = {
  ...careless, startled: [0.45, 0.1], press: [0, 0.03], rest: [0.05, 0.1], nerve: [0.85, 0.05], look: [0.1, 0.3], awe: [0.2, 0.5], think: [0.3, 0.8],
  wander: { every: 400, long: [2, 4] }, dough: null, learns: null,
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
  /** Never finds out that one can press the belly. Must get there, clearly slower. */
  dry: { ...average, dough: null },
  /** Never shoves again once there is a conductor: only kneads. Must not be stuck. */
  masseur: { ...average, idle: true, dough: { ...kneads, often: 1, bother: 0.01 } },
  /** Never hears that somebody calls from inside. Must not be stuck, and clearly slower. */
  landlubber: { ...average, dive: null },
  /** Goes in, and never comes out unless thrown out. Must not be stuck. */
  mole: { ...average, dive: { ...dives, stays: true } },
  /** Never does anything with the tricks of Act III. Must get there, a little slower. */
  plain: { ...average, tricks: null },
  /** Never gets what is different in any district, and never helps the apprentices. Must not be stuck. */
  stubborn: { ...average, learns: null },
  /** Lets the breath pass, looks, and waits. Must not be stuck. */
  waiter: { ...average, rest: [2.5, 6], look: [3, 8], double: 0 },
  /** Fine at the door, blind to the garage. */
  miser: { ...average, shops: 'never' },
  /** A trip, then a minute of something else. */
  idler: { ...average, look: [20, 90] },
};
