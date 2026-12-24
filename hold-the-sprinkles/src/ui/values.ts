// How catalog values, prices and estimates are printed. Every level prints its
// current and next value from the same derived stats the rules use, so the card
// can never promise what the game does not do.

import { CATALOG, CERT_ITEM, levelCount, worthOf, type CatalogItem } from '../content/catalog.ts';
import { CREW } from '../content/crew.ts';
import { STAT_DEFAULTS, STAT_SHOW_ADD, STAT_UNITS, type Derived, type StatKey } from '../content/stats.ts';
import { UNIT_KEYS, fmtDuration, fmtFixed, fmtInt, t, zoneNameKey, type StrKey } from '../i18n/index.ts';
import { deriveStats } from '../sim/catalog.ts';
import { paybackSeconds, savedPerMinute } from '../sim/econ.ts';
import type { Sim } from '../sim/state.ts';

/** The fewest decimals (up to max) that print x exactly. */
function trimDecimals(x: number, max: number): number {
  for (let d = 0; d < max; d++) {
    const k = 10 ** d;
    if (Math.abs(Math.round(x * k) / k - x) < 1e-9) return d;
  }
  return max;
}

/** A number with as few decimals as print it exactly (at most max), in the current language. */
export function fmtNum(x: number, max: number): string {
  return num(x, max);
}

function num(x: number, max: number): string {
  const d = trimDecimals(x, max);
  // fmtFixed rounds down; nudge by half of the last place so 0.245 does not print as 0.24
  return fmtFixed(x + 0.5 / 10 ** (d + 1), d);
}

/** A stat's value with its unit, as the catalog and the HUD show it. */
export function fmtStat(stat: StatKey, value: number): string {
  const unit = STAT_UNITS[stat];
  const v = value + (STAT_SHOW_ADD[stat] ?? 0);
  switch (unit) {
    case 'm':
      return v < 1 ? t('unit.cm', { v: num(v * 100, 1) }) : t(UNIT_KEYS.m!, { v: num(v, 2) });
    case 'pct':
      return t(UNIT_KEYS.pct!, { v: num(v * 100, 1) });
    case 'count':
    case 'sprinkles':
    case 'flag':
      return fmtInt(v);
    default:
      return t(UNIT_KEYS[unit]!, { v: num(v, 2) });
  }
}

const scratchLevels = new Uint8Array(CATALOG.length);
const scratch: Derived = { ...STAT_DEFAULTS };

export interface ItemValues {
  /** Current value, or null where a single chip says it all. */
  cur: string | null;
  /** Value after the next level; null when maxed. */
  next: string | null;
  /** For unlocks and switches: "New tool", "Opens Chocolate Side". */
  chip: string | null;
}

function chipFor(item: CatalogItem): StrKey {
  // a crew unlock that brings a crew type says "New crew"; one that teaches the crew a new trick (the flag) is just new
  if (item.kind === 'unlock') return item.branch !== 'crew' ? 'cat.newTool' : CREW.some((c) => c.unlock === item.id) ? 'cat.newCrew' : 'cat.new';
  return 'cat.new';
}

/**
 * What itemValues() reads besides the item itself, as one number: every level bought, every house rule taken and every
 * find in hand. A card also prints what others brought (the pouch the Apron Pockets, the Bus Tub and the Hopper share)
 * and what it still needs of them, so it is drawn again whenever this number changes. No allocation: read every frame.
 */
export function standingOf(sim: Sim): number {
  let h = 0x811c9dc5;
  const { levels, perks, finds } = sim.s;
  for (let i = 0; i < levels.length; i++) h = Math.imul(h ^ levels[i], 0x01000193);
  for (let i = 0; i < perks.length; i++) h = Math.imul(h ^ perks[i], 0x01000193);
  for (let i = 0; i < finds.length; i++) h = Math.imul(h ^ finds[i], 0x01000193);
  return h >>> 0;
}

/** What an item's card prints for its current and next level. */
export function itemValues(sim: Sim, idx: number): ItemValues {
  const item = CATALOG[idx];
  const lv = sim.s.levels[idx];
  const maxed = lv >= levelCount(item);
  if (item.id === CERT_ITEM || item.zones) {
    if (maxed) return { cur: null, next: null, chip: null };
    return { cur: null, next: null, chip: t('cat.opens', { zone: t(zoneNameKey(item.zones![lv])) }) };
  }
  const stat = item.stat!;
  if (STAT_UNITS[stat] === 'flag') return { cur: null, next: null, chip: maxed ? null : t(chipFor(item)) };
  const cur = fmtStat(stat, sim.d[stat]);
  if (maxed) return { cur, next: null, chip: null };
  scratchLevels.set(sim.s.levels);
  scratchLevels[idx] = lv + 1;
  deriveStats(scratchLevels, scratch, sim.s.perks, sim.s.finds);
  return { cur, next: fmtStat(stat, scratch[stat]), chip: null };
}

/** "about 1 min 40 s", "about 21 min": coarser the longer it is, with no seconds where it is whole minutes. */
export function fmtAbout(secs: number): string {
  const r = secs < 60 ? Math.max(5, Math.round(secs / 5) * 5) : secs < 600 ? Math.round(secs / 10) * 10 : Math.round(secs / 60) * 60;
  return r >= 60 && r < 3600 && r % 60 === 0 ? t('fmt.min', { m: r / 60 }) : fmtDuration(r);
}

/**
 * The card's estimate line from the player's own last two minutes (D198): for
 * a level whose worth is income, when it pays for itself; for one whose worth
 * is the player's own time (friction, the hookup), the seconds a minute it
 * saves. Null where the card shows none: certificates, convenience items,
 * maxed levels, and levels that would change nothing measurable in what the
 * player has been doing.
 */
export function paybackText(sim: Sim, idx: number): string | null {
  const worth = worthOf(CATALOG[idx]);
  if (worth === 'none') return null;
  if (worth === 'time') return savesText(sim, idx);
  const secs = paybackSeconds(sim, idx);
  if (secs === null || !Number.isFinite(secs)) return null;
  if (secs >= 3600) return t('cat.paybackLong');
  return t('cat.payback', { t: fmtAbout(secs) });
}

/** "Saves about 4 s a minute", whole seconds; "under a second" when it rounds to none. */
function savesText(sim: Sim, idx: number): string | null {
  const secs = savedPerMinute(sim, idx);
  if (secs === null || !(secs > 0)) return null;
  if (secs < 0.5) return t('cat.savesLittle');
  return t('cat.saves', { t: fmtDuration(Math.round(secs)) });
}
