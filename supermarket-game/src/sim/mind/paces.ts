/** Small moves of a body that minds ask for. */
import type { SimContext } from '../types';

/**
 * Slower or faster on the way somebody has already taken. walkTo() would look for the way again, and that is too dear
 * for something that only takes a moment.
 */
export function changePace(c: SimContext, id: number, pace: number): void {
  const walk = c.state.walking.walks[id];
  if (walk?.goal) walk.pace = pace;
}
