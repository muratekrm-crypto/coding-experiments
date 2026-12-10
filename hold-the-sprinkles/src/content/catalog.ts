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
 *    for levels that change a rate or a value (D107);
 *  - unlock: a new tool or crew type;
 *  - cert: a zone certificate, a gate (no payback);
 *  - convenience: no direct effect on income; `worth` states the share of time it saves.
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
  /** Convenience items: share of the player's time a level is taken to save. */
  worth?: number;
  /** The system behind the row is not built yet. */
  planned?: boolean;
}

export const CATALOG: readonly CatalogItem[] = [
  { id: 'tweezers.speed', branch: 'hands', group: 'tweezers', stat: 'pluckRate', kind: 'rate', values: [3.85, 5.0, 5.5, 6.05, 6.7, 7.4], price: [0.2, 0.2, 200, 2000, 12_000, 20_000] },
  { id: 'tweezers.snap', branch: 'hands', group: 'tweezers', stat: 'snapRadius', kind: 'convenience', values: [0.065, 0.08, 0.1, 0.13], price: [0.25, 0.3, 500, 8000], worth: 0.04 },
  { id: 'tweezers.multi', branch: 'hands', group: 'tweezers', stat: 'multiPluck', kind: 'rate', values: [2, 3, 4], price: [3000, 15_000, 100_000], requires: [['tweezers.speed', 4], ['tweezers.snap', 3]] },
  { id: 'brush.unlock', branch: 'hands', group: 'brush', stat: 'brushUnlocked', kind: 'unlock', values: [1], price: [2.5], requires: [['tweezers.speed', 1], ['carry.apron', 1]] },
  { id: 'brush.radius', branch: 'hands', group: 'brush', stat: 'brushRadius', kind: 'rate', values: [0.22, 0.245, 0.27, 0.3, 0.33, 0.365], price: [2.5, 3, 4, 5, 10, 15], requires: [['brush.unlock', 1]] },
  { id: 'brush.rate', branch: 'hands', group: 'brush', stat: 'brushRate', kind: 'rate', values: [1.15, 1.3, 1.5, 1.7, 1.9], price: [2.5, 3, 4, 8, 10], requires: [['brush.unlock', 1]] },
  { id: 'scraper.unlock', branch: 'hands', group: 'scraper', stat: 'scraperUnlocked', kind: 'unlock', values: [1], price: [200], requires: [['paper.cert', 1], ['brush.radius', 4], ['carry.tub', 4]] },
  { id: 'scraper.width', branch: 'hands', group: 'scraper', stat: 'bladeWidth', kind: 'rate', values: [1.08, 1.19, 1.31, 1.45, 1.6, 1.77], price: [200, 250, 300, 400, 600, 1200], requires: [['scraper.unlock', 1]] },
  { id: 'scraper.push', branch: 'hands', group: 'scraper', stat: 'pushSpeed', kind: 'rate', values: [1.5, 1.66, 1.83, 2.02], price: [200, 250, 300, 600], requires: [['scraper.unlock', 1]] },
  { id: 'vac.unlock', branch: 'hands', group: 'vac', stat: 'vacUnlocked', kind: 'unlock', values: [1], price: [8000], requires: [['scraper.width', 3]], planned: true },
  { id: 'vac.range', branch: 'hands', group: 'vac', stat: 'vacRange', kind: 'convenience', values: [5.2, 6, 7, 8.2, 9.5], price: [8000, 10_000, 12_000, 40_000, 100_000], requires: [['vac.unlock', 1]], worth: 0.05, planned: true },
  { id: 'vac.cone', branch: 'hands', group: 'vac', stat: 'vacCone', kind: 'convenience', values: [19, 22, 26, 30], price: [8000, 12_000, 25_000, 60_000], requires: [['vac.unlock', 1]], worth: 0.04, planned: true },
  { id: 'vac.suction', branch: 'hands', group: 'vac', stat: 'vacSuction', kind: 'rate', values: [720, 800, 880, 970, 1200, 1500], price: [8000, 10_000, 15_000, 20_000, 30_000, 45_000], requires: [['vac.unlock', 1]], planned: true },
  { id: 'ride.unlock', branch: 'hands', group: 'ride', stat: 'rideUnlocked', kind: 'unlock', values: [1], price: [120_000], requires: [['vac.suction', 3]], planned: true },
  { id: 'ride.deck', branch: 'hands', group: 'ride', stat: 'deckWidth', kind: 'rate', values: [3.65, 4.02, 4.43, 4.88, 5.37], price: [120_000, 150_000, 200_000, 250_000, 300_000], requires: [['ride.unlock', 1]], planned: true },
  { id: 'ride.speed', branch: 'hands', group: 'ride', stat: 'rideSpeed', kind: 'rate', values: [6.2, 6.85, 7.55, 8.35], price: [120_000, 150_000, 200_000, 250_000], requires: [['ride.unlock', 1]], planned: true },
  { id: 'fan.unlock', branch: 'hands', group: 'fan', stat: 'fanUnlocked', kind: 'unlock', values: [1], price: [2_000_000], requires: [['ride.deck', 4]], planned: true },
  { id: 'fan.length', branch: 'hands', group: 'fan', stat: 'gustLength', kind: 'rate', values: [33, 36.3, 40, 44], price: [2_000_000, 2_500_000, 3_000_000, 4_000_000], requires: [['fan.unlock', 1]], planned: true },
  { id: 'fan.width', branch: 'hands', group: 'fan', stat: 'gustWidth', kind: 'rate', values: [6.6, 7.3, 8, 8.8], price: [2_000_000, 2_500_000, 3_000_000, 4_000_000], requires: [['fan.unlock', 1]], planned: true },
  { id: 'fan.cooldown', branch: 'hands', group: 'fan', stat: 'fanCooldown', kind: 'rate', values: [7.2, 6.6, 6.0, 5.4, 5.0], price: [2_000_000, 2_500_000, 3_000_000, 4_000_000, 5_000_000], requires: [['fan.unlock', 1]], planned: true },
  { id: 'fork.unlock', branch: 'hands', group: 'fork', stat: 'forkUnlocked', kind: 'convenience', values: [1], price: [400], requires: [['paper.cert', 2]], worth: 0.03, planned: true },
  { id: 'fork.range', branch: 'hands', group: 'fork', stat: 'forkRange', kind: 'convenience', values: [32, 40, 50], price: [400, 5000, 80_000], requires: [['fork.unlock', 1]], worth: 0.01, planned: true },
  { id: 'fork.needle', branch: 'hands', group: 'fork', stat: 'forkNeedle', kind: 'convenience', values: [1], price: [2000], requires: [['fork.range', 1]], worth: 0.02, planned: true },
  { id: 'fork.readout', branch: 'hands', group: 'fork', stat: 'forkReadout', kind: 'convenience', values: [1], price: [20_000], requires: [['fork.needle', 1]], worth: 0.02, planned: true },
  { id: 'carry.apron', branch: 'carry', group: 'pouch', stat: 'pouchCap', kind: 'friction', values: [20, 50, 90, 150, 240], price: [0.3, 0.4, 0.5, 2.5, 4] },
  { id: 'carry.tub', branch: 'carry', group: 'pouch', stat: 'pouchCap', kind: 'friction', values: [240, 540, 940, 1440, 2140], price: [10, 12, 50, 200, 250], requires: [['carry.apron', 5]] },
  { id: 'carry.hopper', branch: 'carry', group: 'pouch', stat: 'pouchCap', kind: 'friction', values: [1100, 2600, 4600, 7600, 11_600], price: [250, 500, 1500, 3000, 10_000], requires: [['carry.tub', 5]] },
  { id: 'carry.funnel', branch: 'carry', group: 'funnel', stat: 'pourRate', kind: 'friction', values: [35, 70, 130, 250, 450], price: [0.3, 0.8, 2.5, 4, 8], requires: [['carry.apron', 1]] },
  { id: 'carry.instant', branch: 'carry', group: 'funnel', stat: 'instantDeposit', kind: 'friction', values: [1], price: [150], requires: [['carry.funnel', 5]] },
  { id: 'carry.intake', branch: 'carry', group: 'funnel', stat: 'inletIntake', kind: 'friction', values: [1.25, 1.5, 1.8, 2.2], price: [2, 4, 10, 40], requires: [['carry.funnel', 2]] },
  { id: 'carry.hookup', branch: 'carry', group: 'hookup', stat: 'hookupUnlocked', kind: 'unlock', values: [1], price: [2000], requires: [['carry.instant', 1]], planned: true },
  { id: 'carry.hookupRange', branch: 'carry', group: 'hookup', stat: 'hookupRange', kind: 'convenience', values: [15, 19, 24, 30, 38], price: [2500, 8000, 15_000, 40_000, 80_000], requires: [['carry.hookup', 1]], worth: 0.02, planned: true },
  { id: 'carry.rideHopper', branch: 'carry', group: 'hookup', stat: 'hopperCap', kind: 'friction', values: [26_000, 34_000, 44_000, 57_000, 74_000], price: [120_000, 150_000, 200_000, 250_000, 400_000], requires: [['ride.unlock', 1]], planned: true },
  { id: 'legs.walk', branch: 'legs', group: 'legs', stat: 'walkSpeed', kind: 'friction', values: [5.5, 6.1, 6.75, 7.45, 8.2], price: [0.5, 8, 150, 300, 2500], requires: [['carry.apron', 2]] },
  { id: 'legs.skates', branch: 'legs', group: 'legs', stat: 'sprintMult', kind: 'friction', values: [1.45, 1.6, 1.8, 2.0], price: [40, 200, 1000, 8000], requires: [['legs.walk', 2]] },
  { id: 'legs.permits', branch: 'legs', group: 'tubes', stat: 'inletPermits', kind: 'convenience', values: [1, 2, 3, 4, 5, 6, 7, 8], price: [6, 50, 200, 500, 2500, 10_000, 50_000, 200_000], requires: [['carry.apron', 4]], worth: 0.5 },
  { id: 'legs.tubePass', branch: 'legs', group: 'tubes', stat: 'tubePass', kind: 'convenience', values: [1], price: [600], requires: [['legs.permits', 3]], worth: 0.05, planned: true },
  { id: 'legs.pager', branch: 'legs', group: 'tubes', stat: 'pager', kind: 'convenience', values: [1], price: [300], requires: [['legs.permits', 2]], worth: 0.04, planned: true },
  { id: 'legs.zipline', branch: 'legs', group: 'tubes', stat: 'zipline', kind: 'convenience', values: [1], price: [10_000], requires: [['legs.tubePass', 1]], worth: 0.02, planned: true },
  { id: 'crew.ants', branch: 'crew', group: 'ants', stat: 'antsUnlocked', kind: 'unlock', values: [1], price: [50], requires: [['paper.cert', 1]] },
  { id: 'crew.colonies', branch: 'crew', group: 'ants', stat: 'antColonies', kind: 'rate', values: [1, 2, 3, 4, 5, 6, 7], price: [50, 150, 200, 300, 600, 2500, 10_000], requires: [['crew.ants', 1]] },
  { id: 'crew.antRate', branch: 'crew', group: 'ants', stat: 'antRate', kind: 'rate', values: [6, 7.5, 9.5, 12, 15, 19], price: [50, 150, 250, 600, 2500, 8000], requires: [['crew.colonies', 1]] },
  { id: 'crew.antRange', branch: 'crew', group: 'ants', stat: 'antRange', kind: 'convenience', values: [10, 12.5, 15, 18, 22], price: [150, 600, 5000, 12_000, 50_000], requires: [['crew.antRate', 1]], worth: 0.05 },
  { id: 'crew.bots', branch: 'crew', group: 'bots', stat: 'botsUnlocked', kind: 'unlock', values: [1], price: [12_000], requires: [['crew.colonies', 4]], planned: true },
  { id: 'crew.fleet', branch: 'crew', group: 'bots', stat: 'botFleet', kind: 'rate', values: [1, 2, 3, 4, 5, 6, 7], price: [12_000, 15_000, 20_000, 50_000, 120_000, 200_000, 400_000], requires: [['crew.bots', 1]], planned: true },
  { id: 'crew.botWidth', branch: 'crew', group: 'bots', stat: 'botWidth', kind: 'rate', values: [0.7, 0.82, 0.96, 1.12, 1.31], price: [15_000, 20_000, 50_000, 120_000, 200_000], requires: [['crew.fleet', 2]], planned: true },
  { id: 'crew.botSpeed', branch: 'crew', group: 'bots', stat: 'botSpeed', kind: 'rate', values: [0.72, 0.84, 0.98, 1.15, 1.35], price: [15_000, 25_000, 100_000, 150_000, 400_000], requires: [['crew.fleet', 2]], planned: true },
  { id: 'crew.planner', branch: 'crew', group: 'bots', stat: 'botPlanner', kind: 'convenience', values: [1], price: [150_000], requires: [['crew.fleet', 4]], worth: 0.05, planned: true },
  { id: 'crew.posts', branch: 'crew', group: 'posts', stat: 'postsUnlocked', kind: 'unlock', values: [1], price: [60_000], requires: [['crew.fleet', 2]], planned: true },
  { id: 'crew.postCount', branch: 'crew', group: 'posts', stat: 'postCount', kind: 'rate', values: [1, 2, 3, 4, 5, 6, 7], price: [60_000, 100_000, 150_000, 200_000, 250_000, 300_000, 600_000], requires: [['crew.posts', 1]], planned: true },
  { id: 'crew.postRadius', branch: 'crew', group: 'posts', stat: 'postRadius', kind: 'convenience', values: [12, 14.5, 17, 20, 24], price: [60_000, 100_000, 120_000, 250_000, 500_000], requires: [['crew.posts', 1]], worth: 0.05, planned: true },
  { id: 'crew.postPull', branch: 'crew', group: 'posts', stat: 'postPull', kind: 'rate', values: [48, 58, 70, 84, 100], price: [150_000, 180_000, 220_000, 500_000, 600_000], requires: [['crew.postCount', 3]], planned: true },
  { id: 'crew.flies', branch: 'crew', group: 'flies', stat: 'fliesUnlocked', kind: 'unlock', values: [1], price: [500_000], requires: [['crew.postCount', 3]], planned: true },
  { id: 'crew.swarm', branch: 'crew', group: 'flies', stat: 'flySwarm', kind: 'rate', values: [0.35, 0.45, 0.6, 0.75, 0.9, 1.1], price: [500_000, 600_000, 800_000, 1_200_000, 2_000_000, 3_000_000], requires: [['crew.flies', 1]], planned: true },
  { id: 'crew.flag', branch: 'crew', group: 'flies', stat: 'flyFlag', kind: 'convenience', values: [1], price: [600_000], requires: [['crew.swarm', 2]], worth: 0.03, planned: true },
  { id: 'paper.cert', branch: 'paperwork', group: 'certs', kind: 'cert', zones: [2, 3, 4, 5, 6, 7, 8, 9, 10], price: [50, 400, 2500, 15_000, 40_000, 300_000, 800_000, 1_200_000, 4_000_000] },
  { id: 'paper.raise', branch: 'paperwork', group: 'pay', stat: 'raiseMult', kind: 'value', values: [1.2, 1.4, 1.6, 1.8, 2.0, 2.25, 2.5, 2.75], price: [3, 15, 60, 150, 800, 3000, 12_000, 100_000], requires: [['brush.unlock', 1]] },
  { id: 'paper.tileBonus', branch: 'paperwork', group: 'pay', stat: 'tileBonus', kind: 'value', values: [0.1, 0.15, 0.2, 0.25, 0.3], price: [3, 15, 200, 1000, 8000], requires: [['brush.radius', 1]] },
  { id: 'paper.zoneBonus', branch: 'paperwork', group: 'pay', stat: 'zoneBonus', kind: 'value', values: [0.1, 0.2, 0.3], price: [50, 600, 20_000], requires: [['paper.cert', 1]] },
  { id: 'paper.tips', branch: 'paperwork', group: 'pay', stat: 'tipMult', kind: 'value', values: [1.25, 1.5, 1.8, 2.2], price: [400, 2500, 30_000, 400_000], requires: [['paper.cert', 2]], planned: true },
  { id: 'paper.premium', branch: 'paperwork', group: 'pay', stat: 'handPremium', kind: 'value', values: [2, 2.5, 3, 3.5, 4], price: [250, 500, 4000, 15_000, 80_000], requires: [['tweezers.speed', 3]] },
];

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
