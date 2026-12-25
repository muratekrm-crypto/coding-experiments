/**
 * What time it is in the room. The clock of the game jumps by whole minutes and sometimes by an hour,
 * and the sun can't do that: here it goes there quickly, and through a night in some seconds.
 */
import type { Clock } from '../../../sim/clock.ts';

/** Share of the way in a second, and minutes in a second at least. */
const HURRY = 0.9;
const LEAST = 6;

const total = ({ day, minute }: Clock): number => day * 24 * 60 + minute;

export class HourShown {
  /** Whatever the clock says, the sun stays where it is. For pictures. */
  held = false;
  /** Minutes since the beginning of the first day. */
  #at = 0;

  /** Minutes since midnight, as the sun and the clock over the desk have it. */
  get shown(): number {
    return this.#at % (24 * 60);
  }

  set(clock: Clock): void {
    this.#at = total(clock);
  }

  step(dt: number, clock: Clock): void {
    if (this.held) return;
    const goal = total(clock);
    if (goal <= this.#at) this.#at = goal;
    else this.#at = Math.min(goal, this.#at + Math.max(LEAST * dt, (goal - this.#at) * (1 - Math.exp(-HURRY * dt))));
  }
}
