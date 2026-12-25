// A Second Helping (docs/SPEC.md, "After the ending"): once a shift has ended,
// a new one on a new donut, with the perks kept and the catalog reset, which
// makes for a faster and different run; optionally with the No Crew modifier
// (modes.ts), and optionally on the other plate (content/plates.ts). The plaques
// and badges already earned come along, kept: they stay up at the Pass, and only
// the ones still missing can be earned on it.

import { ACHIEVEMENTS } from '../content/achievements.ts';
import { PERKS, STAR_KEPT } from '../content/perks.ts';
import { PLATE_DONUT } from '../content/plates.ts';
import { MODE_NO_CREW, MODE_SECONDS } from './modes.ts';
import { ACH_KEPT, newGameState, type GameState } from './state.ts';
import type { World } from './worldgen.ts';

/** Can a Second Helping follow this shift? (Only once its bell has rung.) */
export function secondsOpen(s: GameState): boolean {
  return s.endTick >= 0;
}

/**
 * The state a Second Helping starts from, after the finished shift `prev`:
 * `world` is the new donut (a new seed), `mode` MODE_SECONDS or MODE_NO_CREW, `plate` what it is served as.
 * Everything starts as in a new game, except that the perks held at the end
 * are still held, with the stars they cost (the 'kept' source, so that each
 * can still be put back for them), and the achievements earned are kept.
 */
export function secondHelping(prev: GameState, world: World, mode: number, plate = PLATE_DONUT): GameState {
  if (!secondsOpen(prev)) throw new Error('a Second Helping follows a finished shift');
  return secondHelpingFrom(world, mode, prev.perks, prev.ach, plate);
}

/**
 * The same from what the shift before held at its end: `perks` (1: held, in the perks table's order) and
 * `ach` (not 0: earned, in the achievements table's order). The balance runs start Second Helpings this way.
 */
export function secondHelpingFrom(world: World, mode: number, perks: ArrayLike<number>, ach: ArrayLike<number>, plate = PLATE_DONUT): GameState {
  if (mode !== MODE_SECONDS && mode !== MODE_NO_CREW) throw new Error(`not a Second Helping: mode ${mode}`);
  if (perks.length !== PERKS.length || ach.length !== ACHIEVEMENTS.length) throw new Error('perks or achievements of another table');
  const s = newGameState(world, mode, plate);
  for (let i = 0; i < PERKS.length; i++) {
    if (perks[i] !== 1) continue;
    s.perks[i] = 1;
    s.starsBy[STAR_KEPT] += PERKS[i].price;
  }
  for (let i = 0; i < ACHIEVEMENTS.length; i++) if (ach[i] !== 0) s.ach[i] = ACH_KEPT;
  return s;
}
