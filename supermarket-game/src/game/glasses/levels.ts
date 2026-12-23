/** How much a slot was looked at, in steps one can count: nobody, and one to five lamps. */

/** Lamps along the edge of a slot. */
export const MOST_LAMPS = 5;
/** Early in the day two looks are no fashion yet: the scale never ends below this. */
const LEAST_TOP = 6;
/** From these parts of what the most looked at slot has on, one lamp more. */
const STEPS = [0, 0.1, 0.24, 0.44, 0.7];

/** 0 for nobody. `most` is what the most looked at slot of the shop has. */
export function lampsFor(looks: number, most: number): number {
  if (looks <= 0) return 0;
  const part = looks / Math.max(LEAST_TOP, most);
  return STEPS.findLastIndex((from) => part >= from) + 1;
}
