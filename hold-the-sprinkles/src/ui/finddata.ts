// What the interface says about finds (docs/SPEC.md, "Finds"): the card that
// slides in when one is picked up, with the object's name, its one dry line,
// the stars it paid, its small permanent bonus in plain words and any dollars;
// and the Lost & Found screen, zone by zone, with the bonuses in effect and the
// Hair's place. No DOM here.

import { FINDS } from '../content/finds.ts';
import type { StatKey } from '../content/stats.ts';
import { UNIT_KEYS, findKey, fmtInt, fmtMoney, statNameKey, t, zoneNameKey, type StrKey } from '../i18n/index.ts';
import { MC_PER_DOLLAR } from '../i18n/format.ts';
import { forkFull } from '../sim/finds.ts';
import { FIND_TAKEN, MARK_NONE, type Sim } from '../sim/state.ts';
import { fmtNum } from './values.ts';

export interface FindCardText {
  /** "Lost & Found". */
  head: string;
  /** "A birthday candle". */
  title: string;
  /** The one dry line. */
  line: string;
  /** "Pluck rate +3%". */
  bonus: string;
  /** "+$1.20K", or null when it paid no dollars (or less than a cent, which is shown as nothing). */
  cash: string | null;
  stars: number;
}

/** A bonus in plain words: the stat and by how much, to the nearest tenth of a percent ("Pouch size +6.1%" for 1.0609). */
function bonusText(stat: StatKey, mult: number): string {
  const pct = Math.round((mult - 1) * 1000) / 10;
  return t('find.bonus', { stat: t(statNameKey(stat)), pct: t(UNIT_KEYS.pct!, { v: fmtNum(pct, 1) }) });
}

/** A find's bonus in plain words: the stat it raises and by how much, "Pluck rate +3%". */
export function findBonusText(find: number): string {
  const b = FINDS[find].bonus;
  return bonusText(b.stat, b.mult);
}

export function findCardText(find: number, stars: number, mc: number): FindCardText {
  return {
    head: t('find.head'),
    title: t(findKey(find, 'name')),
    line: t(findKey(find, 'line')),
    bonus: findBonusText(find),
    cash: mc >= MC_PER_DOLLAR / 100 ? t('find.cash', { money: fmtMoney(mc) }) : null,
    stars,
  };
}

/** How many finds have been picked up this shift. */
export function findsTaken(sim: Sim): number {
  let n = 0;
  for (let k = 0; k < sim.world.finds.length; k++) if (sim.s.finds[k] === FIND_TAKEN) n++;
  return n;
}

/** Where a find still out there stands, as the Lost & Found screen tells it. */
export type ShelfState = 'taken' | 'marked' | 'out' | 'locked';

export interface ShelfEntry {
  find: number;
  state: ShelfState;
  /** For one picked up: its name, its line and its bonus; otherwise null. */
  name: string | null;
  line: string | null;
  bonus: string | null;
  stars: number;
  /** For one still out there: where it stands ("Marked on the map."); null once picked up. */
  where: string | null;
}

export interface ShelfZone {
  zone: number;
  name: string;
  taken: number;
  entries: ShelfEntry[];
  /** "taken / listed" for the zone's heading, from the strings table. */
  count: string;
}

export interface ShelfView {
  /** "7 of 24 found". The Hair is not counted: it is not on the list. */
  count: string;
  /** Every bonus the finds picked up so far give, one line per stat, "Order tips +8.2%"; empty before the first. */
  bonuses: string[];
  /** The zones in order, each with its finds (the Hair is not among them). */
  zones: ShelfZone[];
  /** The Hair's place: picked up, or a line about the one that is not on any list. */
  hair: ShelfEntry;
}

function shelfState(sim: Sim, k: number): ShelfState {
  const s = sim.s;
  if (s.finds[k] === FIND_TAKEN) return 'taken';
  if (s.findMark[k] !== MARK_NONE) return 'marked';
  return s.zoneCert[sim.world.finds[k].zone] === 1 ? 'out' : 'locked';
}

const WHERE_KEYS: Record<Exclude<ShelfState, 'taken'>, StrKey> = { marked: 'lf.where.marked', out: 'lf.where.out', locked: 'lf.where.locked' };

function shelfEntry(sim: Sim, k: number): ShelfEntry {
  const state = shelfState(sim, k);
  const taken = state === 'taken';
  let where: string | null = null;
  // The Hair is never marked and its zone is never told: only whether the fork can feel it.
  if (!taken) where = FINDS[k].hair ? t(forkFull(sim) ? 'lf.hair.fork' : 'lf.hair.none') : t(WHERE_KEYS[state]);
  return {
    find: k,
    state,
    name: taken ? t(findKey(k, 'name')) : null,
    line: taken ? t(findKey(k, 'line')) : null,
    bonus: taken ? findBonusText(k) : null,
    stars: FINDS[k].stars,
    where,
  };
}

/** The bonuses in effect from the finds picked up: the product per stat, in the order the table first names each stat. */
export function shelfBonuses(sim: Sim): string[] {
  const mult = new Map<StatKey, number>();
  for (let k = 0; k < sim.world.finds.length; k++) {
    if (sim.s.finds[k] !== FIND_TAKEN) continue;
    const b = FINDS[k].bonus;
    mult.set(b.stat, (mult.get(b.stat) ?? 1) * b.mult);
  }
  const out: string[] = [];
  for (const [stat, m] of mult) out.push(bonusText(stat, m));
  return out;
}

/** Everything the Lost & Found screen shows. */
export function shelfView(sim: Sim): ShelfView {
  const zones: ShelfZone[] = [];
  let taken = 0;
  let listed = 0;
  let hair: ShelfEntry | null = null;
  for (let k = 0; k < sim.world.finds.length; k++) {
    const e = shelfEntry(sim, k);
    if (FINDS[k].hair) {
      hair = e;
      continue;
    }
    listed++;
    if (e.state === 'taken') taken++;
    const zone = sim.world.finds[k].zone;
    let z = zones.find((q) => q.zone === zone);
    if (!z) {
      z = { zone, name: t(zoneNameKey(zone)), taken: 0, entries: [], count: '' };
      zones.push(z);
    }
    z.entries.push(e);
    if (e.state === 'taken') z.taken++;
  }
  zones.sort((a, b) => a.zone - b.zone);
  for (const z of zones) z.count = t('lf.zoneCount', { n: fmtInt(z.taken), total: fmtInt(z.entries.length) });
  if (!hair) throw new Error('the Hair is not in the world');
  return { count: t('lf.count', { n: fmtInt(taken), total: fmtInt(listed) }), bonuses: shelfBonuses(sim), zones, hair };
}

/** What the screen was drawn from: the state of every find, the fork's reach for the Hair, and the certificates. */
export function shelfKeyOf(sim: Sim): string {
  let key = forkFull(sim) ? 'F' : 'f';
  for (let k = 0; k < sim.world.finds.length; k++) key += shelfState(sim, k)[0];
  return key;
}
