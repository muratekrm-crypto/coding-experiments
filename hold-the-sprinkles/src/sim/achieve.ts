// Achievements (docs/SPEC.md, "Achievements"; content/achievements.ts): about
// thirty plaques at the Pass, and the Second Helping badges. Each is a
// condition on the state, looked at after every tick and every command, and
// earned once, at the first look that finds it true; nothing is taken back.
// Reading the state rather than the events means that nothing is missed when
// events are folded together (time away) and that a save from before the
// plaques gets those it has already earned, quietly, when it is loaded.

import { ACHIEVEMENTS, type AchievementWhen } from '../content/achievements.ts';
import { CATALOG, catalogIndex } from '../content/catalog.ts';
import { HAIR_INDEX } from '../content/finds.ts';
import { ZONES } from '../content/zones.ts';
import { boughtOut } from './catalog.ts';
import { TOTAL_SPRINKLES } from './geom.ts';
import { MOMENT_FLY } from './moments.ts';
import { MODE_NO_CREW, MODE_SECONDS } from './modes.ts';
import { FIND_TAKEN, TICKET_DONE, type GameState, type Sim, type SimEvent } from './state.ts';

/** Achievements by the catalog row their condition names (the 'item' kind), resolved once. */
const ITEM_OF: readonly number[] = ACHIEVEMENTS.map((a) => (a.when.kind === 'item' ? catalogIndex(a.when.item) : -1));

/** Zones finished. */
export function zonesDone(s: GameState): number {
  let n = 0;
  for (let z = 1; z <= ZONES.length; z++) if (s.zoneRem[z] === 0) n++;
  return n;
}

/** Finds picked up, the Hair not counted. */
export function findsTaken(s: GameState): number {
  let n = 0;
  for (let k = 0; k < s.finds.length; k++) if (k !== HAIR_INDEX && s.finds[k] === FIND_TAKEN) n++;
  return n;
}

/** Order tickets filled, the tutorial's four included. */
export function ticketsDone(s: GameState): number {
  let n = 0;
  for (let k = 0; k < s.ticketState.length; k++) if (s.ticketState[k] === TICKET_DONE) n++;
  return n;
}

/** Is this condition true of the state? `i` is the achievement's index (for the catalog row it names). */
export function achievementMet(s: GameState, w: AchievementWhen, i: number): boolean {
  switch (w.kind) {
    case 'pluck':
      return s.plucked > 0;
    case 'pour':
      return s.poured > 0;
    case 'buy':
      return s.bought > 0;
    case 'tile':
      return s.tilesDone > 0;
    case 'inlet':
      return s.inlets.some((x) => x.kind === 1);
    case 'chain':
      return s.bigChain > 0;
    case 'perk':
      return s.perksTaken > 0;
    case 'refund':
      return s.perksBack > 0;
    case 'shoo':
      return s.momentN[MOMENT_FLY] > 0;
    case 'lastCall':
      return s.lastCall >= 0;
    case 'catalogOut':
      return boughtOut(s);
    case 'party':
      return s.party > 0;
    case 'bell':
      return s.endTick >= 0;
    case 'hair':
      return s.finds[HAIR_INDEX] === FIND_TAKEN;
    case 'item':
      return s.levels[ITEM_OF[i]] >= 1;
    case 'zones':
      return zonesDone(s) >= w.n;
    case 'finds':
      return findsTaken(s) >= w.n;
    case 'tickets':
      return ticketsDone(s) >= w.n;
    case 'bigChain':
      return s.bigChain >= w.n;
    case 'share':
      return TOTAL_SPRINKLES - s.remaining >= Math.ceil(w.n * TOTAL_SPRINKLES);
    case 'secondHelping':
      return s.endTick >= 0 && s.mode >= MODE_SECONDS;
    case 'noCrew':
      return s.endTick >= 0 && s.mode === MODE_NO_CREW;
  }
}

/**
 * Earn every achievement whose condition has come true, each with an event in
 * `ev` (a plaque goes up at the Pass, or a badge is pinned). With `ev` null
 * they are earned quietly: a save from before the plaques, catching up as it
 * loads.
 */
export function earnAchievements(s: GameState, ev: SimEvent[] | null): void {
  for (let i = 0; i < ACHIEVEMENTS.length; i++) {
    if (s.ach[i] !== 0 || !achievementMet(s, ACHIEVEMENTS[i].when, i)) continue;
    s.ach[i] = s.tick + 1;
    ev?.push({ t: 'achievement', index: i });
  }
}

/** After every tick and every command: earn what has come true, with its event. */
export function checkAchievements(sim: Sim): void {
  earnAchievements(sim.s, sim.ev);
}

/** Is the catalog row an achievement names offered at all on this shift? (Under No Crew the crew's are not.) */
export function achievementOpen(s: GameState, i: number): boolean {
  const row = ITEM_OF[i];
  return row < 0 || s.mode !== MODE_NO_CREW || CATALOG[row].branch !== 'crew';
}
