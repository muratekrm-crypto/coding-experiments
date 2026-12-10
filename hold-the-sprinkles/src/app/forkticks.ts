// The dowsing fork's ticks (docs/SPEC.md, "Finds": it ticks and trembles faster
// as the player nears the closest unfound object). One clock for the sound and
// the hand, so that the fork twitches on the tick it is heard to make. It runs on
// display time while the world runs and only plays what the rules worked out
// (sim.fork): nothing here decides.

import type { ForkSignal } from '../sim/state.ts';

/** Ticks a second at the edge of the fork's range, and on top of a find. */
export const FORK_TICK_SLOW = 1.2;
export const FORK_TICK_FAST = 12;

/** Ticks a second for what the fork feels: none with nothing in range, then faster the warmer it is. */
export function forkTickRate(fork: ForkSignal): number {
  if (!fork.out || (fork.target < 0 && fork.candy < 0)) return 0;
  const h = Math.min(1, Math.max(0, fork.heat));
  return FORK_TICK_SLOW + (FORK_TICK_FAST - FORK_TICK_SLOW) * h * h;
}

export class ForkTicks {
  /** Through the current tick's interval, 0..1. */
  private phase = 0;
  private wasOut = false;
  /** Ticks so far (for the tests). */
  count = 0;

  /**
   * One display frame of `dt` seconds of world time. True when a tick falls in
   * it. Taking the fork out puts the first tick close.
   */
  update(dt: number, fork: ForkSignal): boolean {
    if (fork.out && !this.wasOut) this.phase = 0.75;
    this.wasOut = fork.out;
    const rate = forkTickRate(fork);
    if (rate <= 0) return false;
    this.phase += dt * rate;
    if (this.phase < 1) return false;
    // a slow frame plays one tick, not a burst
    this.phase -= Math.floor(this.phase);
    this.count++;
    return true;
  }
}
