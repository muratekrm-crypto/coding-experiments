// Gold Stars: where they come from (milestones, finished zones, order tickets
// and finds) and how many are free to spend. Perks, what the stars buy, are in
// perks.ts. This file depends on nothing but the content tables and the state,
// so removal.ts can pay a finished zone's stars without an import cycle.

import { MILESTONES, milestoneRemoved, type MilestoneDef } from '../content/milestones.ts';
import { PERKS, STAR_SOURCES, type StarSource } from '../content/perks.ts';
import { TOTAL_SPRINKLES } from './geom.ts';
import type { GameState, Sim } from './state.ts';

export interface MilestoneStep {
  /** Index into MILESTONES. */
  index: number;
  def: MilestoneDef;
  /** Sprinkles removed when it is reached. */
  at: number;
}

/** The milestones in the order they come: by sprinkles removed (the table's order where two tie). */
export const MILESTONE_ORDER: readonly MilestoneStep[] = MILESTONES.map((def, index) => ({ index, def, at: milestoneRemoved(def, TOTAL_SPRINKLES) })).sort(
  (a, b) => a.at - b.at || a.index - b.index,
);

const SOURCE_INDEX: Readonly<Record<StarSource, number>> = Object.fromEntries(STAR_SOURCES.map((k, i) => [k, i])) as Record<StarSource, number>;

/** Award stars. */
export function addStars(sim: Sim, from: StarSource, n: number): void {
  if (n <= 0) return;
  const k = SOURCE_INDEX[from];
  sim.s.starsBy[k] += n;
  sim.ev.push({ t: 'stars', from: k, n });
}

/** Every star earned so far, spent or not. */
export function starsEarned(s: GameState): number {
  let n = 0;
  for (let i = 0; i < s.starsBy.length; i++) n += s.starsBy[i];
  return n;
}

/** Stars tied up in the perks held (all of them come back when a perk is put back). */
export function starsSpent(s: GameState): number {
  let n = 0;
  for (let i = 0; i < PERKS.length; i++) if (s.perks[i] === 1) n += PERKS[i].price;
  return n;
}

/** Stars free to spend. */
export function starsFree(s: GameState): number {
  return starsEarned(s) - starsSpent(s);
}

/**
 * Pay every milestone the counter has passed since the last look. Several can
 * land at once (a chain, a long absence): each is paid and announced.
 */
export function checkMilestones(sim: Sim): void {
  const s = sim.s;
  const removed = TOTAL_SPRINKLES - s.remaining;
  while (s.milestone < MILESTONE_ORDER.length && removed >= MILESTONE_ORDER[s.milestone].at) {
    const m = MILESTONE_ORDER[s.milestone];
    s.milestone++;
    sim.ev.push({ t: 'milestone', index: m.index, stars: m.def.stars });
    addStars(sim, 'milestone', m.def.stars);
  }
}
