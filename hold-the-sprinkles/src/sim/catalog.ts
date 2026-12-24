// Buying from the catalog, and the derived stats that follow from what is owned.
// The rules know nothing about single items: they read the CATALOG table.

import { CATALOG, CERT_ITEM, catalogIndex, levelCount, priceMc, type CatalogItem } from '../content/catalog.ts';
import { FINDS } from '../content/finds.ts';
import { PERKS } from '../content/perks.ts';
import { STAT_COMBINE, STAT_DEFAULTS, STAT_KEYS, STAT_UNITS, type Derived, type StatKey } from '../content/stats.ts';
import { ZONES } from '../content/zones.ts';
import { TOTAL_SPRINKLES, surfDist } from './geom.ts';
import { rowOffered } from './modes.ts';
import { refreshValues } from './removal.ts';
import type { GameState, RefuseReason, Sim } from './state.ts';

const CERT = catalogIndex(CERT_ITEM);

/** Within this distance of the centre of the Pass, the Supply Locker's catalog is at hand. */
export const SHOP_RANGE = 4.2;

/**
 * Recompute every derived stat from the catalog levels owned and, when given,
 * the perks held (a held perk sets the stats its row names, after the catalog).
 */
/** FIND_TAKEN (state.ts), repeated here so that this file needs nothing from the state module. */
const TAKEN = 2;

/**
 * Work out the derived stats: the defaults, then the catalog levels owned,
 * then the perks held (each sets its stats), then the bonus of every find
 * picked up (each multiplies its stat). Counts of sprinkles stay whole.
 */
export function deriveStats(levels: Uint8Array, out: Derived, perks?: Uint8Array, finds?: Uint8Array): void {
  for (const k of STAT_KEYS) out[k] = STAT_DEFAULTS[k];
  for (let i = 0; i < CATALOG.length; i++) {
    const lv = levels[i];
    const item = CATALOG[i];
    if (lv === 0 || !item.stat || !item.values) continue;
    const v = item.values[lv - 1];
    const how = STAT_COMBINE[item.stat];
    if (how === 'add') out[item.stat] += v;
    else if (how === 'mul') out[item.stat] *= v;
    else out[item.stat] = v;
  }
  if (perks) {
    for (let i = 0; i < PERKS.length; i++) {
      const sets = PERKS[i].sets;
      if (perks[i] !== 1 || !sets) continue;
      for (const k of Object.keys(sets) as StatKey[]) out[k] = sets[k]!;
    }
  }
  if (finds) {
    let any = false;
    for (let i = 0; i < FINDS.length; i++) {
      if (finds[i] !== TAKEN) continue;
      out[FINDS[i].bonus.stat] *= FINDS[i].bonus.mult;
      any = true;
    }
    if (any) for (const k of STAT_KEYS) if (STAT_UNITS[k] === 'sprinkles') out[k] = Math.floor(out[k]);
  }
}

/** How many ant colonies may be placed. */
export function colonyCap(d: Derived): number {
  return d.antsUnlocked >= 1 ? 1 + Math.round(d.antColonies) : 0;
}

/** How many busbots there are (the unlock brings the first). */
export function botCap(d: Derived): number {
  return d.botsUnlocked >= 1 ? 1 + Math.round(d.botFleet) : 0;
}

/** How many suction posts may be placed (the unlock brings the first). */
export function postCap(d: Derived): number {
  return d.postsUnlocked >= 1 ? 1 + Math.round(d.postCount) : 0;
}

/** Bring every derived record up to date (after a load or a purchase). */
export function refreshDerived(sim: Sim): void {
  deriveStats(sim.s.levels, sim.d, sim.s.perks, sim.s.finds);
  refreshValues(sim);
  const share = sim.d.sweepShare;
  const start = sim.world.tileStart;
  for (let t = 0; t < start.length; t++) sim.sweepAt[t] = Math.floor(share * start[t]);
}

/** Standing at the Pass, within reach of the Supply Locker on foot. */
export function atPass(sim: Sim): boolean {
  const p = sim.s.p;
  return surfDist(p.u, p.v, 0, 0) <= SHOP_RANGE;
}

/** The Supply Locker can be opened: at the Pass, or anywhere with the pager. */
export function atCatalog(sim: Sim): boolean {
  return sim.d.pager >= 1 || atPass(sim);
}

/** Is the item's next level on offer: its share of the donut clear, and everything it needs owned? */
export function requirementsMet(sim: Sim, item: CatalogItem): boolean {
  return shareReached(sim.s, item) && missingNeed(sim, item) === null;
}

/** The first [item id, level] the item's next level still needs, or null. */
export function missingNeed(sim: Sim, item: CatalogItem): readonly [string, number] | null {
  const have = sim.s.levels;
  if (item.requires) for (const need of item.requires) if (have[catalogIndex(need[0])] < need[1]) return need;
  if (item.needsFrom) {
    const next = have[catalogIndex(item.id)] + 1;
    for (const [from, need] of item.needsFrom) if (next >= from && have[catalogIndex(need[0])] < need[1]) return need;
  }
  return null;
}

/**
 * Has the share of the donut an item waits for (`opensAt`) been cleared? Counted in whole sprinkles,
 * as the milestones count theirs; true for an item that waits for none.
 */
export function shareReached(s: Pick<GameState, 'remaining'>, item: CatalogItem): boolean {
  return item.opensAt === undefined || TOTAL_SPRINKLES - s.remaining >= Math.ceil(item.opensAt * TOTAL_SPRINKLES);
}

/**
 * Where an item stands for the player right now. 'closed': a crew row on a
 * shift with the No Crew modifier (it is not offered at all).
 */
export type ItemState = 'planned' | 'closed' | 'locked' | 'maxed' | 'affordable' | 'short';

/** Where an item stands for the player right now. */
export function itemState(sim: Sim, idx: number): ItemState {
  const item = CATALOG[idx];
  if (item.planned) return 'planned';
  if (!rowOffered(sim.s.mode, item)) return 'closed';
  const lv = sim.s.levels[idx];
  if (lv >= levelCount(item)) return 'maxed';
  if (!requirementsMet(sim, item)) return 'locked';
  return sim.s.money >= priceMc(item, lv + 1) ? 'affordable' : 'short';
}

/** Price of the next level in mc, or -1 when the item is maxed. */
export function nextPrice(sim: Sim, idx: number): number {
  const item = CATALOG[idx];
  const lv = sim.s.levels[idx];
  return lv >= levelCount(item) ? -1 : priceMc(item, lv + 1);
}

/** Why a purchase would be refused, or null when it would go through. */
export function buyRefusal(sim: Sim, idx: number): RefuseReason | null {
  if (idx < 0 || idx >= CATALOG.length) return 'unknown';
  const st = itemState(sim, idx);
  if (st === 'planned') return 'planned';
  if (st === 'closed') return 'noCrew';
  if (st === 'maxed') return 'maxed';
  if (st === 'locked') return 'locked';
  if (!atCatalog(sim)) return 'notAtPass';
  if (st === 'short') return 'money';
  return null;
}

/** Buy the next level of an item. Returns false (and says why) when it cannot be bought. */
export function buy(sim: Sim, idx: number): boolean {
  const why = buyRefusal(sim, idx);
  if (why) {
    sim.ev.push({ t: 'refused', why });
    return false;
  }
  const s = sim.s;
  const item = CATALOG[idx];
  const level = s.levels[idx] + 1;
  const mc = priceMc(item, level);
  s.money -= mc;
  s.levels[idx] = level;
  s.bought++;
  if (item.zones) {
    const zone = item.zones[level - 1];
    s.zoneCert[zone] = 1;
    sim.ev.push({ t: 'cert', zone, credit: false, mc });
  }
  refreshDerived(sim);
  sim.ev.push({ t: 'buy', item: item.id, level, mc });
  return true;
}

/**
 * The catalog is bought out: every row this shift offers is at its last level.
 * From then on spare wages go to the Staff Party Fund (party.ts).
 */
export function boughtOut(s: Pick<GameState, 'mode' | 'levels'>): boolean {
  for (let i = 0; i < CATALOG.length; i++) {
    const item = CATALOG[i];
    if (rowOffered(s.mode, item) && s.levels[i] < levelCount(item)) return false;
  }
  return true;
}

/** The highest zone certified so far. */
export function topCertified(sim: Sim): number {
  let z = 1;
  while (z < ZONES.length && sim.s.zoneCert[z + 1] === 1) z++;
  return z;
}

/**
 * Never stuck: when every certified zone is finished and the next certificate
 * cannot be paid for (wages plus what is in the pouch and the Glazier's
 * hopper), management issues it on credit. Half of each payment then goes to
 * the debt until it is settled.
 */
export function checkCredit(sim: Sim): void {
  const s = sim.s;
  const top = topCertified(sim);
  if (top >= ZONES.length) return;
  for (let z = 1; z <= top; z++) if (s.zoneRem[z] > 0) return;
  const item = CATALOG[CERT];
  const level = s.levels[CERT] + 1;
  if (level > levelCount(item)) return;
  const mc = priceMc(item, level);
  if (s.money + s.pouchMc + s.hopperMc >= mc) return;
  const zone = item.zones![level - 1];
  s.levels[CERT] = level;
  s.zoneCert[zone] = 1;
  s.debt += mc;
  refreshDerived(sim);
  sim.ev.push({ t: 'cert', zone, credit: true, mc });
}
