import type { Game } from '../core/index.ts';

/** Whoever has let go in the good moment so often, in this game or an older one, has understood the breath. */
export const BREATHES = 14;

/** How large the breath is shown at the door, on the lips and by the hand, for whoever does not feel it yet: 1 = as large as life, 0 = as always. */
export function coachOf(game: Game): number {
  if (game.night || game.belly) return 0;
  const { perfect, good, dull } = game.state.stats;
  // Whoever still shoves against it half of the time is shown it for longer.
  const well = perfect + good - 0.5 * dull;
  return Math.max(0, Math.min(1, 2 - well / BREATHES));
}
