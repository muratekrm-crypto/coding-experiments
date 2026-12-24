// The catalog: every purchase in the game, in five branches. Rules read this
// table by key; nothing about a single item is written into src/sim.
//
// Each row is one item with one or more levels. `values` is the stat's value
// after each level ('set' stats) or what the item adds after each level ('add'
// stats, see STAT_COMBINE in stats.ts). `price` is in dollars per level and is
// converted to mc (thousandths of a cent) by priceMc(). First values come from
// tools/balance/design.ts (target purchase times on one price curve); they are
// retuned by hand from what the balance simulator measures (docs/BALANCE.md).
//
// Rules for the table (checked by tests/content/catalog.test.ts):
//  - every level changes a visible number by at least 10%, or adds something;
//    a row that another purchase makes useless is asked for by that purchase, so
//    nobody can buy a level that does nothing (Instant Deposit asks for the whole
//    funnel and every intake; tests/content/moves.test.ts);
//  - prices rise along every path: inside an item, and from a required level to
//    the first level of the item that requires it;
//  - planned rows belong to systems that are not built yet: they are hidden in
//    the game and skipped by the checks, and the last milestone fails if any
//    are left.
//
// Text: cat.<id>.name (22 characters), cat.<id>.desc (two short lines, the
// mechanic in plain words), cat.<id>.flavour (one line). Strings for planned
// rows are written when the system is built.

import type { StatKey } from './stats.ts';

export type Branch = 'hands' | 'carry' | 'legs' | 'crew' | 'paperwork';
export const BRANCHES: readonly Branch[] = ['hands', 'carry', 'legs', 'crew', 'paperwork'];

/**
 * What a level does, for the payback estimate and the purchase policies:
 *  - rate: changes how fast sprinkles come off (a tool, a crew);
 *  - value: what each sprinkle (or tile, zone, tip) is worth;
 *  - friction: saves the player's own time between removals (carrying, pouring,
 *    walking); its worth is the seconds it saves per minute, which the time
 *    clock estimates, so it sits outside the payback band, which the brief keeps
 *    for levels that change a rate or a value (D107), and its card shows the
 *    seconds a minute instead of a payback (D198);
 *  - unlock: a new tool or crew type (or a new way of working: the hookup, which
 *    saves time and says so with `savesTime`);
 *  - cert: a zone certificate, a gate (no payback);
 *  - convenience: no direct effect on income; `worth` states the share of time it saves
 *    (an unlock with no income of its own may state one as well: the flag, D185).
 */
export type ItemKind = 'rate' | 'value' | 'friction' | 'unlock' | 'cert' | 'convenience';

export interface CatalogItem {
  id: string;
  branch: Branch;
  /** Card group on the branch's page. */
  group: string;
  kind: ItemKind;
  /** The stat the levels change (not used by certificates). */
  stat?: StatKey;
  values?: readonly number[];
  /** Certificates: the zone each level certifies, in order. */
  zones?: readonly number[];
  /** Price of each level in dollars. */
  price: readonly number[];
  /** [item id, level] pairs that must be owned before the first level is offered. */
  requires?: readonly (readonly [string, number])[];
  /**
   * What a later level needs besides the level before it: [from this level on, [item id, level]]. A level opens
   * where it begins to be worth its price, and not hours before (the tweezers' own levels, D538).
   */
  needsFrom?: readonly (readonly [number, readonly [string, number]])[];
  /**
   * The share of the donut (0 to 1) that must be clear before the first level is offered: the item
   * arrives with the progress, not with the money, and its card says when (LG-7). A beat tied to
   * progress lands at the same share on every run, where a bought one lands wherever the money is.
   */
  opensAt?: number;
  /**
   * Convenience items: share of the player's time a level is taken to save. An unlock whose
   * benefit is not income (the flag) states one too, as a share of the player's income (D185).
   */
  worth?: number;
  /**
   * The level's worth is the player's own time though its kind is not friction: it cuts the
   * overhead around the work (the hookup, an unlock that ends pouring). Its card shows the seconds
   * a minute it saves, and the payback band does not judge it (D198; see `worthOf`).
   */
  savesTime?: true;
  /** The system behind the row is not built yet. */
  planned?: boolean;
}

export const CATALOG: readonly CatalogItem[] = [
  { id: 'tweezers.speed', branch: 'hands', group: 'tweezers', stat: 'pluckRate', kind: 'rate', values: [3.2, 5.0, 5.5, 6.05, 6.7, 7.4], price: [0.15, 0.17, 200, 1200, 8000, 30_000], needsFrom: [[3, ['paper.premium', 1]], [4, ['paper.premium', 2]], [5, ['tweezers.multi', 1]], [6, ['tweezers.multi', 3]]] },
  { id: 'tweezers.snap', branch: 'hands', group: 'tweezers', stat: 'snapRadius', kind: 'convenience', values: [0.065, 0.08, 0.1, 0.13], price: [0.25, 0.3, 520, 11_000], worth: 0.04 },
  { id: 'tweezers.multi', branch: 'hands', group: 'tweezers', stat: 'multiPluck', kind: 'rate', values: [2, 3, 4], price: [3600, 15_000, 30_000], requires: [['tweezers.speed', 4], ['tweezers.snap', 3]] },
  { id: 'brush.unlock', branch: 'hands', group: 'brush', stat: 'brushUnlocked', kind: 'unlock', values: [1], price: [3], requires: [['tweezers.speed', 1], ['carry.apron', 1]] },
  { id: 'brush.radius', branch: 'hands', group: 'brush', stat: 'brushRadius', kind: 'rate', values: [0.22, 0.245, 0.27, 0.3, 0.33, 0.365], price: [3, 3, 4, 5, 10, 15], requires: [['brush.unlock', 1]] },
  { id: 'brush.rate', branch: 'hands', group: 'brush', stat: 'brushRate', kind: 'rate', values: [1.15, 1.3, 1.5, 1.7, 1.9], price: [3, 3, 4, 5, 10], requires: [['brush.unlock', 1]] },
  { id: 'scraper.unlock', branch: 'hands', group: 'scraper', stat: 'scraperUnlocked', kind: 'unlock', values: [1], price: [200], requires: [['paper.cert', 1], ['brush.radius', 4], ['carry.tub', 4]] },
  { id: 'scraper.width', branch: 'hands', group: 'scraper', stat: 'bladeWidth', kind: 'rate', values: [1.08, 1.19, 1.31, 1.45, 1.6, 1.77], price: [200, 250, 300, 360, 630, 1300], requires: [['scraper.unlock', 1]] },
  { id: 'scraper.push', branch: 'hands', group: 'scraper', stat: 'pushSpeed', kind: 'rate', values: [1.5, 1.66, 1.83, 2.1], price: [200, 250, 300, 620], requires: [['scraper.unlock', 1]] },
  { id: 'vac.unlock', branch: 'hands', group: 'vac', stat: 'vacUnlocked', kind: 'unlock', values: [1], price: [14_000], requires: [['scraper.width', 3]] },
  { id: 'vac.range', branch: 'hands', group: 'vac', stat: 'vacRange', kind: 'convenience', values: [5.2, 6, 7, 8.2, 9.5], price: [15_000, 20_000, 30_000, 30_000, 50_000], requires: [['vac.unlock', 1]], worth: 0.05 },
  { id: 'vac.cone', branch: 'hands', group: 'vac', stat: 'vacCone', kind: 'convenience', values: [19, 22, 26, 30], price: [15_000, 20_000, 30_000, 40_000], requires: [['vac.unlock', 1]], worth: 0.04 },
  { id: 'vac.suction', branch: 'hands', group: 'vac', stat: 'vacSuction', kind: 'rate', values: [740, 850, 980, 1130, 1300, 1500], price: [15_000, 26_000, 34_000, 40_000, 40_000, 40_000], requires: [['vac.unlock', 1]] },
  { id: 'ride.unlock', branch: 'hands', group: 'ride', stat: 'rideUnlocked', kind: 'unlock', values: [1], price: [550_000], opensAt: 0.12, requires: [['vac.suction', 6], ['paper.cert', 6]] },
  { id: 'ride.deck', branch: 'hands', group: 'ride', stat: 'deckWidth', kind: 'rate', values: [3.63, 4.0, 4.4], price: [750_000, 750_000, 1_200_000], requires: [['ride.unlock', 1]] },
  { id: 'ride.speed', branch: 'hands', group: 'ride', stat: 'rideSpeed', kind: 'rate', values: [6.16, 6.78, 7.46], price: [700_000, 900_000, 1_400_000], requires: [['ride.unlock', 1]] },
  { id: 'fan.unlock', branch: 'hands', group: 'fan', stat: 'fanUnlocked', kind: 'unlock', values: [1], price: [14_000_000], opensAt: 0.66, requires: [['ride.deck', 3], ['paper.cert', 9]] },
  { id: 'fan.length', branch: 'hands', group: 'fan', stat: 'gustLength', kind: 'rate', values: [35.5, 41], price: [32_000_000, 38_000_000], requires: [['fan.unlock', 1]] },
  { id: 'fan.width', branch: 'hands', group: 'fan', stat: 'gustWidth', kind: 'rate', values: [7.05, 8.1], price: [26_000_000, 33_000_000], requires: [['fan.unlock', 1]] },
  { id: 'fan.cooldown', branch: 'hands', group: 'fan', stat: 'fanCooldown', kind: 'rate', values: [6.8, 5.6], price: [48_000_000, 55_000_000], requires: [['fan.unlock', 1]] },
  { id: 'fork.unlock', branch: 'hands', group: 'fork', stat: 'forkUnlocked', kind: 'convenience', values: [1], price: [400], requires: [['paper.cert', 2]], worth: 0.03 },
  { id: 'fork.range', branch: 'hands', group: 'fork', stat: 'forkRange', kind: 'convenience', values: [32, 40, 50], price: [430, 25_000, 4_500_000], requires: [['fork.unlock', 1]], worth: 0.01 },
  { id: 'fork.needle', branch: 'hands', group: 'fork', stat: 'forkNeedle', kind: 'convenience', values: [1], price: [2500], opensAt: 0.16, requires: [['fork.range', 1]], worth: 0.02 },
  { id: 'fork.readout', branch: 'hands', group: 'fork', stat: 'forkReadout', kind: 'convenience', values: [1], price: [150_000], opensAt: 0.28, requires: [['fork.needle', 1]], worth: 0.02 },
  { id: 'carry.apron', branch: 'carry', group: 'pouch', stat: 'pouchCap', kind: 'friction', values: [20, 50, 90, 150, 240], price: [0.3, 0.4, 0.5, 2.5, 4] },
  { id: 'carry.tub', branch: 'carry', group: 'pouch', stat: 'pouchCap', kind: 'friction', values: [240, 540, 940, 1440, 2140], price: [10, 12, 50, 200, 250], requires: [['carry.apron', 5]] },
  { id: 'carry.hopper', branch: 'carry', group: 'pouch', stat: 'pouchCap', kind: 'friction', values: [1100, 2600, 4600, 7600, 11_600], price: [250, 530, 2300, 7300, 13_000], requires: [['carry.tub', 5]] },
  { id: 'carry.funnel', branch: 'carry', group: 'funnel', stat: 'pourRate', kind: 'friction', values: [35, 70, 130, 250, 450], price: [0.3, 0.8, 2.5, 4, 8], requires: [['carry.apron', 1]] },
  { id: 'carry.instant', branch: 'carry', group: 'funnel', stat: 'instantDeposit', kind: 'friction', values: [1], price: [150], requires: [['carry.funnel', 5], ['carry.intake', 4]] },
  { id: 'carry.intake', branch: 'carry', group: 'funnel', stat: 'inletIntake', kind: 'friction', values: [1.25, 1.5, 1.8, 2.2], price: [2, 4, 10, 40], requires: [['carry.funnel', 2]] },
  { id: 'carry.hookup', branch: 'carry', group: 'hookup', stat: 'hookupUnlocked', kind: 'unlock', values: [1], price: [7000], requires: [['carry.instant', 1]], savesTime: true },
  { id: 'carry.hookupRange', branch: 'carry', group: 'hookup', stat: 'hookupRange', kind: 'convenience', values: [15, 19, 24, 30, 38], price: [7200, 13_000, 30_000, 120_000, 6_500_000], requires: [['carry.hookup', 1]], worth: 0.02 },
  { id: 'carry.rideHopper', branch: 'carry', group: 'hookup', stat: 'hopperCap', kind: 'friction', values: [26_000, 34_000, 44_000, 57_000, 74_000, 96_000], price: [600_000, 700_000, 1_200_000, 2_800_000, 6_500_000, 8_500_000], requires: [['ride.unlock', 1]] },
  { id: 'legs.walk', branch: 'legs', group: 'legs', stat: 'walkSpeed', kind: 'friction', values: [5.5, 6.1, 6.75, 7.45, 8.2], price: [0.5, 8, 150, 300, 6000], requires: [['carry.apron', 2]] },
  { id: 'legs.skates', branch: 'legs', group: 'legs', stat: 'sprintMult', kind: 'friction', values: [1.45, 1.6, 1.8, 2.0], price: [40, 200, 1300, 13_000], requires: [['legs.walk', 2]] },
  { id: 'legs.permits', branch: 'legs', group: 'tubes', stat: 'inletPermits', kind: 'convenience', values: [1, 2, 3, 4, 5, 6, 7, 8], price: [6, 50, 200, 520, 4700, 20_000, 80_000, 3_500_000], requires: [['carry.apron', 4]], worth: 0.5 },
  { id: 'legs.tubePass', branch: 'legs', group: 'tubes', stat: 'tubePass', kind: 'convenience', values: [1], price: [620], requires: [['legs.permits', 3]], worth: 0.05 },
  { id: 'legs.pager', branch: 'legs', group: 'tubes', stat: 'pager', kind: 'convenience', values: [1], price: [300], requires: [['legs.permits', 2]], worth: 0.04 },
  { id: 'legs.zipline', branch: 'legs', group: 'tubes', stat: 'zipline', kind: 'convenience', values: [1], price: [16_000], requires: [['legs.tubePass', 1]], worth: 0.02 },
  { id: 'crew.ants', branch: 'crew', group: 'ants', stat: 'antsUnlocked', kind: 'unlock', values: [1], price: [50], requires: [['paper.cert', 1]] },
  { id: 'crew.colonies', branch: 'crew', group: 'ants', stat: 'antColonies', kind: 'rate', values: [1, 2, 3, 4, 5, 6, 7], price: [50, 150, 200, 300, 640, 2900, 13_000], requires: [['crew.ants', 1]] },
  { id: 'crew.antRate', branch: 'crew', group: 'ants', stat: 'antRate', kind: 'rate', values: [6, 7.5, 9.5, 12, 15, 19], price: [50, 150, 250, 630, 2900, 10_000], requires: [['crew.colonies', 1]] },
  { id: 'crew.antRange', branch: 'crew', group: 'ants', stat: 'antRange', kind: 'convenience', values: [10, 12.5, 15, 18, 22], price: [150, 860, 9900, 25_000, 350_000], requires: [['crew.antRate', 1]], worth: 0.05 },
  { id: 'crew.bots', branch: 'crew', group: 'bots', stat: 'botsUnlocked', kind: 'unlock', values: [1], price: [15_000], requires: [['crew.colonies', 4]] },
  { id: 'crew.fleet', branch: 'crew', group: 'bots', stat: 'botFleet', kind: 'rate', values: [1, 2, 3, 5, 7], price: [26_000, 30_000, 80_000, 1_200_000, 8_500_000], requires: [['crew.bots', 1]] },
  { id: 'crew.botWidth', branch: 'crew', group: 'bots', stat: 'botWidth', kind: 'rate', values: [0.78, 1.1, 1.45], price: [40_000, 380_000, 1_300_000], requires: [['crew.fleet', 2]] },
  { id: 'crew.botSpeed', branch: 'crew', group: 'bots', stat: 'botSpeed', kind: 'rate', values: [0.8, 1.0, 1.2], price: [40_000, 1_500_000, 1_800_000], requires: [['crew.fleet', 2]] },
  { id: 'crew.planner', branch: 'crew', group: 'bots', stat: 'botPlanner', kind: 'convenience', values: [1], price: [80_000], opensAt: 0.08, requires: [['crew.fleet', 3]], worth: 0.05 },
  { id: 'crew.posts', branch: 'crew', group: 'posts', stat: 'postsUnlocked', kind: 'unlock', values: [1], price: [70_000], opensAt: 0.047, requires: [['crew.bots', 1]] },
  { id: 'crew.postCount', branch: 'crew', group: 'posts', stat: 'postCount', kind: 'rate', values: [1, 3, 5, 7], price: [100_000, 850_000, 4_800_000, 24_000_000], requires: [['crew.posts', 1]] },
  { id: 'crew.postRadius', branch: 'crew', group: 'posts', stat: 'postRadius', kind: 'convenience', values: [12, 14.5, 17, 20, 24], price: [100_000, 550_000, 1_400_000, 1_400_000, 18_000_000], requires: [['crew.posts', 1]], worth: 0.05 },
  { id: 'crew.postPull', branch: 'crew', group: 'posts', stat: 'postPull', kind: 'rate', values: [62, 85, 105, 135], price: [850_000, 1_200_000, 1_600_000, 7_500_000], requires: [['crew.postCount', 2]] },
  { id: 'crew.flies', branch: 'crew', group: 'flies', stat: 'fliesUnlocked', kind: 'unlock', values: [1], price: [5_500_000], opensAt: 0.33, requires: [['crew.postCount', 2], ['paper.cert', 8]] },
  { id: 'crew.swarm', branch: 'crew', group: 'flies', stat: 'flySwarm', kind: 'rate', values: [0.4, 0.5, 0.6, 0.7, 0.8, 0.9], price: [5_500_000, 5_500_000, 8_500_000, 8_500_000, 9_000_000, 10_000_000], requires: [['crew.flies', 1]] },
  { id: 'crew.flag', branch: 'crew', group: 'flies', stat: 'flyFlag', kind: 'unlock', values: [1], price: [9_000_000], opensAt: 0.45, requires: [['crew.flies', 1], ['crew.swarm', 2]], worth: 0.05 },
  { id: 'paper.cert', branch: 'paperwork', group: 'certs', kind: 'cert', zones: [2, 3, 4, 5, 6, 7, 8, 9, 10], price: [50, 400, 3300, 19_000, 68_000, 205_000, 1_300_000, 3_000_000, 10_000_000] },
  { id: 'paper.raise', branch: 'paperwork', group: 'pay', stat: 'raiseMult', kind: 'value', values: [1.2, 1.4, 1.6, 1.8, 2.0, 2.25, 2.5, 2.75, 3.05, 3.4, 3.75, 4.15, 4.6], price: [3, 15, 60, 150, 840, 3600, 30_000, 150_000, 750_000, 4_400_000, 5_200_000, 26_000_000, 60_000_000], requires: [['brush.unlock', 1]] },
  { id: 'paper.seniority', branch: 'paperwork', group: 'pay', stat: 'seniorityMult', kind: 'value', values: [1.15, 1.32, 1.52, 1.75, 2.0, 2.3, 2.65, 3.05, 3.5], price: [700_000, 700_000, 950_000, 7_000_000, 22_000_000, 28_000_000, 62_000_000, 62_000_000, 65_000_000], requires: [['paper.cert', 6]] },
  { id: 'paper.tileBonus', branch: 'paperwork', group: 'pay', stat: 'tileBonus', kind: 'value', values: [0.1, 0.15, 0.2, 0.25, 0.3], price: [3, 9, 200, 1100, 10_000], requires: [['brush.radius', 1]] },
  { id: 'paper.zoneBonus', branch: 'paperwork', group: 'pay', stat: 'zoneBonus', kind: 'value', values: [0.2, 0.3, 0.4], price: [50, 650, 30_000], requires: [['paper.cert', 1]] },
  { id: 'paper.tips', branch: 'paperwork', group: 'pay', stat: 'tipMult', kind: 'value', values: [1.5, 2.0, 2.5, 3.0], price: [3900, 30_000, 200_000, 26_000_000], requires: [['paper.cert', 3]] },
  { id: 'paper.premium', branch: 'paperwork', group: 'pay', stat: 'handPremium', kind: 'value', values: [3, 5, 8, 12, 16], price: [150, 520, 5000, 80_000, 250_000], opensAt: 0.002, requires: [['tweezers.speed', 2]], needsFrom: [[4, ['paper.cert', 5]], [5, ['paper.cert', 6]]] },
];

/**
 * What a level's worth is, for the catalog card and the payback band (D198):
 *  - 'income': it makes the player's tools, the crew or the sprinkles earn more (kinds rate and
 *    value, and the unlocks of tools and crew; a stated `worth` on such a row is a share of
 *    income: the flag). The card shows a payback, and the band judges it whenever the card has one.
 *  - 'time': it cuts the overhead around the work (walking, carrying, pouring, unloading): kind
 *    friction, and rows marked `savesTime`. The card shows the seconds a minute it saves; the band
 *    does not judge it by payback (the brief's stated-worth rule counts it among the purchases
 *    "whose benefit is not income").
 *  - 'none': convenience items (the brief: "convenience items show none") and certificates (gates).
 */
export type WorthKind = 'income' | 'time' | 'none';

export function worthOf(item: CatalogItem): WorthKind {
  if (item.kind === 'cert' || item.kind === 'convenience') return 'none';
  if (item.kind === 'friction' || item.savesTime) return 'time';
  return 'income';
}

export const CATALOG_INDEX: ReadonlyMap<string, number> = new Map(CATALOG.map((c, i) => [c.id, i]));

export function catalogIndex(id: string): number {
  const i = CATALOG_INDEX.get(id);
  if (i === undefined) throw new Error('no catalog item ' + id);
  return i;
}

/** Index of an item, or -1 when there is no such item (for input that may be wrong). */
export function findItem(id: string): number {
  return CATALOG_INDEX.get(id) ?? -1;
}

/** Number of levels of an item. */
export function levelCount(item: CatalogItem): number {
  return item.price.length;
}

/** Price of a level (1-based) in mc. */
export function priceMc(item: CatalogItem, level: number): number {
  return Math.round(item.price[level - 1] * 100_000);
}

/** Groups in page order, as they first appear in the table. */
export function groupsOf(branch: Branch): string[] {
  const out: string[] = [];
  for (const c of CATALOG) if (c.branch === branch && !out.includes(c.group)) out.push(c.group);
  return out;
}

/** The certificate item (one level per zone, 2 to 10). */
export const CERT_ITEM = 'paper.cert';
