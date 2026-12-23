/**
 * Quality 'auto': watches how long pictures take and looks for the best one the machine can draw in time. Fewer pixels
 * come first, because nobody misses them as long as edges are smooth; extras go after that. It goes down quickly and up
 * slowly, and remembers what was too much.
 */
import type { Level } from './quality';

export interface Step {
  level: Level;
  /** Share of the pixels along each side. */
  scale: number;
}

/** From the best to the cheapest. */
export const STEPS: readonly Step[] = [
  { level: 'high', scale: 1 },
  { level: 'high', scale: 0.85 },
  { level: 'high', scale: 0.72 },
  { level: 'medium', scale: 0.8 },
  { level: 'medium', scale: 0.68 },
  { level: 'low', scale: 0.8 },
  { level: 'low', scale: 0.65 },
  { level: 'low', scale: 0.5 },
];

export interface Governor {
  readonly step: Step;
  /** One more picture, this many milliseconds after the last one. True if the step has changed. */
  add(milliseconds: number): boolean;
}

/** So many pictures, and so many milliseconds, lie between two looks at the clock. */
const SOME = 12;
const A_WHILE = 600;
/** Milliseconds. Slower than this is not sixty a second any more, whatever the screen. */
const TOO_SLOW = 20.8;
const IN_TIME = 17.6;
/** A pause that long was no picture: the page was hidden, or something was loaded. */
const NO_PICTURE = 250;
/** Steps down. A screen that shows sixty a second hides small gains, so it takes a few to be sure. */
const IN_VAIN = 4;
/** Milliseconds of calm before it tries more. Doubled every time that was too much. */
const FIRST_WAIT = 8000;
const LONGEST_WAIT = 240_000;

export function createGovernor(start = 1): Governor {
  let at = start;
  const times: number[] = [];
  /** Milliseconds without trouble. */
  let calm = 0;
  let wait = FIRST_WAIT;
  /** Milliseconds since it last went up; if trouble follows soon, going up was the mistake. */
  let sinceUp = Number.POSITIVE_INFINITY;
  let slowBefore = false;
  /** Typical time before the last step down, to see whether it helped. */
  let before = 0;
  let vain = 0;
  /** Some machines never draw more than thirty pictures a second, however little there is to do. */
  let pace = TOO_SLOW;

  function go(to: number): boolean {
    const next = Math.min(STEPS.length - 1, Math.max(0, to));
    if (next === at) return false;
    // One bad moment is no reason to go down. But on the way down the next look counts at once.
    slowBefore = next > at;
    at = next;
    calm = 0;
    return true;
  }

  function judge(typical: number, spent: number): boolean {
    sinceUp += spent;
    if (typical > pace) {
      calm = 0;
      if (before > 0) {
        vain = typical > before * 0.92 ? vain + 1 : 0;
        if (vain === IN_VAIN) {
          // Nothing of this has helped: it is not the picture that takes the time.
          pace = typical * 1.15;
          vain = 0;
          before = 0;
          return go(at - IN_VAIN);
        }
      }
      if (!slowBefore) {
        slowBefore = true;
        return false;
      }
      if (sinceUp < 10_000) wait = Math.min(LONGEST_WAIT, wait * 2);
      before = typical;
      // On a screen that shows sixty a second, 33 may mean 17: nearly there.
      return go(at + (typical > 60 ? 3 : typical > 36 ? 2 : 1));
    }
    slowBefore = false;
    before = 0;
    vain = 0;
    if (typical > IN_TIME && typical < TOO_SLOW) return false;
    calm += spent;
    if (calm < wait || at === 0) return false;
    sinceUp = 0;
    return go(at - 1);
  }

  return {
    get step() {
      return STEPS[at] as Step;
    },
    add(milliseconds) {
      if (milliseconds > NO_PICTURE) {
        times.length = 0;
        return false;
      }
      times.push(milliseconds);
      const spent = times.reduce((sum, time) => sum + time, 0);
      if (times.length < SOME || spent < A_WHILE) return false;
      times.sort((a, b) => a - b);
      const typical = times[times.length >> 1] as number;
      times.length = 0;
      return judge(typical, spent);
    },
  };
}
