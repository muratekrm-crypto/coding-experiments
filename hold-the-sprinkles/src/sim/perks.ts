// Perks: what Gold Stars buy. A perk is taken at the Pass for its price in
// stars and can be put back there at any time for all of them, so no choice
// is a trap. While held it sets the stats its row names (content/perks.ts);
// the rules read those stats like any other.

import { catalogIndex } from '../content/catalog.ts';
import { PERKS } from '../content/perks.ts';
import { atPass, refreshDerived } from './catalog.ts';
import { starsFree } from './stars.ts';
import type { RefuseReason, Sim } from './state.ts';

/** Is the system this perk changes there yet (its catalog requirement owned)? */
export function perkOffered(sim: Sim, idx: number): boolean {
  const perk = PERKS[idx];
  if (perk.planned) return false;
  if (!perk.needs) return true;
  return sim.s.levels[catalogIndex(perk.needs[0])] >= perk.needs[1];
}

/** Why taking (on) or putting back (off) a perk would be refused, or null when it would go through. */
export function perkRefusal(sim: Sim, idx: number, on: boolean): RefuseReason | null {
  if (idx < 0 || idx >= PERKS.length) return 'unknown';
  const perk = PERKS[idx];
  if (perk.planned) return 'planned';
  const held = sim.s.perks[idx] === 1;
  if (on) {
    if (held) return 'maxed';
    if (!perkOffered(sim, idx)) return 'locked';
    if (!atPass(sim)) return 'notAtPass';
    if (starsFree(sim.s) < perk.price) return 'stars';
  } else {
    if (!held) return 'unknown';
    if (!atPass(sim)) return 'notAtPass';
  }
  return null;
}

/** Take a perk (on) or put it back for a full refund (off). Returns false, and says why, when refused. */
export function setPerk(sim: Sim, idx: number, on: boolean): boolean {
  const why = perkRefusal(sim, idx, on);
  if (why) {
    sim.ev.push({ t: 'refused', why });
    return false;
  }
  sim.s.perks[idx] = on ? 1 : 0;
  if (on) sim.s.perksTaken++;
  else sim.s.perksBack++;
  refreshDerived(sim);
  sim.ev.push({ t: 'perk', id: PERKS[idx].id, on });
  return true;
}
