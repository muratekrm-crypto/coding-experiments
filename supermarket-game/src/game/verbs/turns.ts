/** What a held button does again and again. */
import type { Grip } from '../interact/verbs';

/**
 * Calls `act` once in every `seconds`, also several times in a long picture, until it says false. For `press` and
 * `hold` of the same verb: the first call comes with the press.
 */
export function inTurn(grip: Grip, seconds: number, act: () => boolean): void {
  let left = grip.dt;
  do {
    if (!act()) return;
    left -= seconds;
  } while (left > 0);
  grip.wait = -left;
}
