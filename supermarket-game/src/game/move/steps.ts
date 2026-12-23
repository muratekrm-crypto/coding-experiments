/** One foot after the other, counted from the way covered. The camera rises and falls with it, and it is heard. */

/** Metres between two feet when one hardly moves, and how much longer it gets per metre a second. */
const STRIDE = 0.58;
const LONGER = 0.082;
/** The part of a step at which one stands. The first foot comes down soon after one sets off. */
const REST = 0.5;

export interface Steps {
  /** 0 to 1: the way from the last foot to the next one. */
  share: number;
  /** Feet that came down so far. Even numbers are left ones. */
  count: number;
}

export function createSteps(): Steps {
  return { share: REST, count: 0 };
}

export function strideAt(speed: number): number {
  return STRIDE + LONGER * speed;
}

/** `moved` metres in this step at `speed`. Returns how many feet came down: 1, or 0, or more after a very long picture. */
export function step(steps: Steps, moved: number, speed: number): number {
  steps.share += moved / strideAt(speed);
  const feet = Math.floor(steps.share);
  steps.share -= feet;
  steps.count += feet;
  return feet;
}

/** To be called while standing, once nothing is seen of the last step any more. */
export function rest(steps: Steps): void {
  steps.share = REST;
}
