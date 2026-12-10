// What the interface says about Gold Stars and the house rules they buy (the
// perks): each rule's name, the rule in plain words with its numbers taken
// from the perk's row (so retuning the table cannot leave the text behind),
// its flavour line, whether it is in force, on offer or not yet, and what its
// button says. It reads the simulation and decides nothing; no DOM here, so
// the content tests can run it.

import { CATALOG, CERT_ITEM, catalogIndex } from '../content/catalog.ts';
import { PERKS } from '../content/perks.ts';
import { STAT_DEFAULTS, type StatKey } from '../content/stats.ts';
import { catKey, fmtInt, perkKey, t, zoneNameKey, type Params } from '../i18n/index.ts';
import { perkOffered, perkRefusal } from '../sim/perks.ts';
import { starsEarned, starsFree } from '../sim/stars.ts';
import type { Sim } from '../sim/state.ts';
import { fmtNum, fmtStat } from './values.ts';

/** In force (held), on offer (its system is there), or not yet (it comes with something still to buy). */
export type PerkGroup = 'held' | 'open' | 'locked';
export const PERK_GROUPS: readonly PerkGroup[] = ['held', 'open', 'locked'];

/** One house rule as the board shows it. */
export interface PerkView {
  /** Index into PERKS. */
  idx: number;
  name: string;
  rule: string;
  flavour: string;
  price: number;
  group: PerkGroup;
  /** Pressing the button would go through now. */
  ok: boolean;
  /** Take, Put back, or why not. */
  button: string;
  /** What the button asks for: take (true) or put back (false). */
  on: boolean;
}

/**
 * The numbers a perk's rule names, from the stat its row sets: {to} the value
 * while held and {from} the usual one, each with its unit; {x} a multiplier as a
 * bare number ("twice" is written 2); {n} a count.
 */
export function perkRuleParams(idx: number): Params {
  const sets = PERKS[idx].sets;
  if (!sets) return {};
  const stat = Object.keys(sets)[0] as StatKey;
  const v = sets[stat] ?? 0;
  return { to: fmtStat(stat, v), from: fmtStat(stat, STAT_DEFAULTS[stat]), x: fmtNum(v, 2), n: fmtInt(v) };
}

/** The rule in plain words, numbers filled in. */
export function perkRule(idx: number): string {
  return t(perkKey(idx, 'rule'), perkRuleParams(idx));
}

/** What a rule that is not offered yet comes with: the catalog item it needs, or the zone a certificate opens. */
export function perkNeeds(idx: number): string {
  const needs = PERKS[idx].needs;
  if (!needs) return '';
  const item = CATALOG[catalogIndex(needs[0])];
  if (item.id === CERT_ITEM && item.zones) return t(zoneNameKey(item.zones[needs[1] - 1]));
  return t(catKey(item, 'name'));
}

export function perkGroup(sim: Sim, idx: number): PerkGroup {
  if (sim.s.perks[idx] === 1) return 'held';
  return perkOffered(sim, idx) ? 'open' : 'locked';
}

/** One rule as the board shows it now. */
export function perkView(sim: Sim, idx: number): PerkView {
  const perk = PERKS[idx];
  const group = perkGroup(sim, idx);
  const on = group !== 'held';
  const why = perkRefusal(sim, idx, on);
  let button: string;
  if (why === null) button = t(on ? 'perks.take' : 'perks.putBack');
  else if (why === 'locked') button = t('perks.locked', { what: perkNeeds(idx) });
  else if (why === 'notAtPass') button = t('perks.notAtPass');
  else if (why === 'stars') button = t('perks.short');
  else button = t(on ? 'perks.take' : 'perks.putBack');
  return { idx, name: t(perkKey(idx, 'name')), rule: perkRule(idx), flavour: t(perkKey(idx, 'flavour')), price: perk.price, group, ok: why === null, button, on };
}

/** Every rule with its text (planned ones have none yet and are left out), grouped: in force, on offer, not yet; the table's order inside each. */
export function perkBoard(sim: Sim): PerkView[] {
  const views: PerkView[] = [];
  for (let i = 0; i < PERKS.length; i++) if (!PERKS[i].planned) views.push(perkView(sim, i));
  return PERK_GROUPS.flatMap((g) => views.filter((v) => v.group === g));
}

/** The stars line: free to spend, and where every star earned so far came from. */
export function starLines(sim: Sim): { free: string; earned: string } {
  const s = sim.s;
  const earned = starsEarned(s);
  if (earned === 0) return { free: t('perks.free', { n: fmtInt(0) }), earned: t('perks.none') };
  const [m, z, tk, f] = s.starsBy;
  return {
    free: t('perks.free', { n: fmtInt(starsFree(s)) }),
    earned: t('perks.earned', { n: fmtInt(earned), m: fmtInt(m), z: fmtInt(z), t: fmtInt(tk), f: fmtInt(f) }),
  };
}

/** What the chalkboard and the screen are drawn from: changes when a star is earned or spent, or a rule taken or put back. */
export function perkKeyOf(sim: Sim): string {
  const s = sim.s;
  let held = '';
  for (let i = 0; i < s.perks.length; i++) if (s.perks[i] === 1) held += `${i},`;
  return `${starsEarned(s)}|${starsFree(s)}|${held}`;
}
