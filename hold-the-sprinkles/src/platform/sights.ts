// The record of the feedback table's sights as they play (src/content/feedback.ts SIGHTS; job M6-16,
// VER-044): "For every row of the feedback table, trigger the event and check through recording interfaces that
// its visual cue and its sound cue both fired" (docs/SPEC.md, verification layer 10). The sound engine counts
// every sound it is asked for by name (audio/engine.ts `played`); this counts every sight by the name the
// table's rows give it, wherever it is drawn: in the world, the hand, the heads-up display, the map and the
// screens. Each counts once where it starts to show. It only counts, and only in dev and test builds: nothing
// reads it but the test hooks (in the production build `saw` does nothing).

import type { Sight } from '../content/feedback.ts';

/** How many times each sight has started to show since the page loaded. */
export const sightLog = new Map<Sight, number>();

/** A sight started to show (`n` times: a frame's merged pieces are one). */
export function saw(sight: Sight, n = 1): void {
  if (!__TEST_HOOKS__) return;
  sightLog.set(sight, (sightLog.get(sight) ?? 0) + n);
}
