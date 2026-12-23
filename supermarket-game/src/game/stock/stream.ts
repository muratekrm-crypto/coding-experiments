/** One unit after the other while a button is held: slowly at first, then faster, and none after it is up. */
import { apart } from '../../render/goods/pace';
import type { Grip } from '../interact/verbs';

interface Run {
  units: number;
  /** Seconds of the grip at which the last one came. */
  last: number;
}

const runs = new WeakMap<Grip, Run>();
/** After a break of so many seconds, looking for the next place, it has to gather speed once more. */
const BREAK = 0.35;

/**
 * For `press` and `hold` of the same verb, and of others in its chain: along a shelf the stream goes on from place to place
 * at the speed it has. `act` says false when there is nothing left to do.
 */
export function stream(grip: Grip, act: () => boolean): void {
  const run = runs.get(grip) ?? { units: 0, last: 0 };
  runs.set(grip, run);
  if (grip.seconds - run.last > BREAK) run.units = 0;
  let left = grip.dt;
  do {
    if (!act()) return;
    run.last = grip.seconds;
    left -= apart(run.units++);
  } while (left > 0);
  grip.wait = -left;
}
