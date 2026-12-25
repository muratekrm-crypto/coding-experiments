/**
 * What the tools of the player show about looking: the glasses, the day sheet, the plan. Everything is worked out from
 * the state when it is asked for, with the same factors that decide what shoppers notice. How often something was
 * looked at, taken up and bought is in state.stats, by slot and by product.
 */
import { doorway, eyes as rules, lightWords } from '../../data/attention';
import { willing } from '../../data/minds';
import { products } from '../../data/index';
import { kinds } from '../../data/kinds';
import type { GroupId, ProductId } from '../../data/types';
import { wants } from '../../data/wants';
import * as exact from '../../shared/exact';
import { nearestDoor } from '../mind/doors';
import { isWithinReach, sideById } from '../mind/sides';
import { cellOf, FLOOR_CELL, misses, placeOfCell, type DayOfLooks, type Miss, type Weakness } from '../state/looks';
import type { Place3 } from '../state/tills';
import { fairPriceOf, priceOf } from '../state/prices';
import { slotAt } from '../state/displays';
import type { DayStats, Tally } from '../state/stats';
import { openNeeds } from '../state/shoppers';
import type { World } from './heights';
import { lightsNow } from './light';
import { heightFactor, lookRound, type Eyes } from './look';
import { faceOf, shelvesOf, type Shelf } from './shelves';
import { factorsOf, weakestOf, type Factors } from './why';

/** Why goods in a slot go as they go: always one word. */
export type Verdict =
  /** The strongest of the factors that stand in its way. */
  | Weakness
  /** The way to it is too narrow for anybody. */
  | 'narrow'
  /** Hardly anybody comes by. */
  | 'off_the_path'
  /** So close behind the door that nobody has eyes for it yet. */
  | 'at_the_door'
  | 'sold_out'
  /** Seen, taken up perhaps, and dearer than people think is fair. */
  | 'dear'
  /** Seen well, at a fair price, and people do not care for it. */
  | 'not_wanted'
  | 'sells_well'
  /** Nothing is wrong with it. */
  | 'fine'
  /** Not enough people have been here to tell. */
  | 'too_early';

export interface SlotReport {
  slot: string;
  product: ProductId;
  verdict: Verdict;
  /** For people who want goods like these: 1 is ordinary for each factor. null if the slot is empty. */
  factors: Factors | null;
  /** How many people come by, compared with the rest of the shop: 1 is ordinary. */
  passed: number;
  /** Whether one gets there with a pram. */
  hasRoomForPrams: boolean;
  /** Of this slot and those beside it with the same goods: for the eye they are one. */
  tally: Tally;
}

/** Fewer visitors than this say nothing. */
const FEW_VISITORS = 4;
/** What an ordinary product does is 1. */
const RULES = {
  /** Sold more than this it sells well. */
  sellsWell: 1.5,
  /** Noticed as often as this, and bought by so few of those who have, nobody wants it. */
  isSeen: 1,
  isLeft: 0.15,
  /** At a price above the fair one it is the price as long as fewer than this part buy. */
  isDear: 0.45,
  offThePath: 0.2,
};

/** The day the tools talk about: the one that runs, or in the evening and until somebody comes in, the last one. */
export function dayInTalk({ state }: World): { stats: DayStats; looks: DayOfLooks } {
  const { stats, looks } = state;
  const last = stats.days.at(-1);
  if (stats.today.visitors > 0 || !last || !looks.yesterday) return { stats: stats.today, looks: looks.today };
  return { stats: last, looks: looks.yesterday };
}

/** Everything about one slot, or null if it has never been given to a product. */
export function reportOn(world: World, slot: string): SlotReport | null {
  const shelf = shelvesOf(world).byId.get(slot);
  const product = shelf && productIn(world, shelf);
  if (!shelf || !product || !products.has(product)) return null;
  const { stats, looks } = dayInTalk(world);
  const tally = tallyOf(world, shelf, product, stats);
  const passed = comersBy(looks, shelf);
  const { factors, isHigh } = factorsFor(world, shelf, products.get(product).group);
  const side = sideById(world, shelf.side);
  const judge = (): Verdict => {
    if (!factors) return 'sold_out';
    if (side && !isWithinReach(world, side)) return 'narrow';
    if (stats.visitors < FEW_VISITORS) return 'too_early';
    const usual = usualTally(stats);
    if (tally.sold >= Math.max(2, usual.sold * RULES.sellsWell)) return 'sells_well';
    const bought = Math.max(tally.sold, tally.taken - tally.returned) / Math.max(1, tally.noticed);
    const ratio = priceOf(world.state, product) / fairPriceOf(world.state, product);
    if (tally.noticed > 1 && ratio > willing.whim.middle && bought < RULES.isDear) return 'dear';
    const door = nearestDoor(world, shelf);
    if (door && exact.length(door.x - shelf.x, door.z - shelf.z) < doorway.metres) return 'at_the_door';
    if (passed < RULES.offThePath) return 'off_the_path';
    return weakestOf(factors, isHigh) ?? (tally.noticed >= usual.noticed * RULES.isSeen && bought < RULES.isLeft ? 'not_wanted' : 'fine');
  };
  return { slot, product, factors, passed, hasRoomForPrams: !side || isWithinReach(world, side, true), tally, verdict: judge() };
}

function productIn({ state }: World, { place }: Shelf): ProductId | null {
  return slotAt(state.shop, place)?.product ?? null;
}

function tallyOf(world: World, { row, at }: Shelf, product: ProductId, { slots }: DayStats): Tally {
  const isSame = (n: number) => row.shelves[n] !== undefined && productIn(world, row.shelves[n]) === product;
  let [first, last] = [at, at];
  while (isSame(first - 1)) first--;
  while (isSame(last + 1)) last++;
  const sum: Tally = { looks: 0, noticed: 0, taken: 0, returned: 0, sold: 0 };
  for (const { place } of row.shelves.slice(first, last + 1)) for (const key of Object.keys(sum) as (keyof Tally)[]) sum[key] += slots[place.id]?.[key] ?? 0;
  return sum;
}

/** What an average product has done that day. */
function usualTally({ products: rows }: DayStats): { noticed: number; sold: number } {
  const all = Object.values(rows);
  const mean = (key: 'noticed' | 'sold') => all.reduce((sum, row) => sum + row[key], 0) / Math.max(1, all.length);
  return { noticed: mean('noticed'), sold: mean('sold') };
}

/** The factors for those who care for goods like these: mostly grown-ups, for sweets mostly children. */
export function factorsFor(world: World, shelf: Shelf, group: GroupId): { factors: Factors | null; isHigh: boolean } {
  let [height, best, all] = [0, 0, 0];
  let factors: Factors | null = null;
  for (const { share, liking, others, height: tall, looksDown, child } of kinds.all) {
    const y = (tall[0] + tall[1]) / 2 - 0.12;
    const pairs: [Eyes, number][] = [[{ y, best: y - looksDown }, share * (liking[group] ?? others)]];
    if (child) pairs.push([{ y: child.eye, best: child.eye - child.looksDown }, share * (child.liking[group] ?? child.others)]);
    for (const [eyes, weight] of pairs) {
      factors ??= factorsOf(world, shelf, eyes);
      height += heightFactor(shelf.y, eyes) * weight;
      best += eyes.best * weight;
      all += weight;
    }
  }
  // Company only matters to those who look for it. Whoever is tempted takes it wherever it stands.
  const { need, whim } = wants[group] ?? { need: 1, whim: 1 };
  const clear = factors ? 1 - ((1 - factors.clear) * need) / (need + whim) : 1;
  return { factors: factors && { ...factors, height: height / all, clear }, isHigh: shelf.y > best / all };
}

/** Whether children care for it more than everybody else together. */
export function isForChildren(group: GroupId): boolean {
  let [small, all] = [0, 0];
  for (const { id, share, liking, others, child } of kinds.all) {
    const own = share * (liking[group] ?? others);
    const theirs = child ? share * (child.liking[group] ?? child.others) : 0;
    small += theirs + (id === 'schoolchild' ? own : 0);
    all += theirs + own;
  }
  return small > all / 2;
}

/** How much the two metres before a shelf are used, compared with all the floor that people have set foot on. */
function comersBy({ walked, stood }: DayOfLooks, { x, z, outX, outZ }: Shelf): number {
  const used = (cell: number | string) => (walked[Number(cell)] ?? 0) + (stood[Number(cell)] ?? 0);
  let [sum, cells] = [0, 0];
  for (let before = FLOOR_CELL / 2; before < 2; before += FLOOR_CELL) {
    for (let aside = -1; aside <= 1; aside += FLOOR_CELL) {
      sum += used(cellOf(x + outX * before + outZ * aside, z + outZ * before - outX * aside));
      cells++;
    }
  }
  const all = [...new Set([...Object.keys(walked), ...Object.keys(stood)])];
  const usual = all.reduce((many, cell) => many + used(cell), 0) / Math.max(1, all.length);
  return usual === 0 ? 0 : sum / cells / usual;
}

/* ------------------------------------------------------------------ the whole shop */

/** The product most people have looked at and nobody has bought, and the slot at which it was looked at most; null if there is none. `but`: not these groups. */
export function mostLookedAtNeverBought(world: World, but: readonly GroupId[] = []): SlotReport & { looks: number } | null {
  const { stats } = dayInTalk(world);
  const [first] = Object.entries(stats.products)
    .filter(([product, { looks, sold, taken, returned }]) => looks > 0 && sold === 0 && taken === returned && !but.includes(products.get(product).group))
    .toSorted(([a, one], [b, other]) => other.looks - one.looks || (a < b ? -1 : 1));
  if (!first) return null;
  const [product, { looks }] = first;
  const [shelf] = shelvesOf(world)
    .all.filter((candidate) => productIn(world, candidate) === product)
    .toSorted((a, b) => (stats.slots[b.place.id]?.looks ?? 0) - (stats.slots[a.place.id]?.looks ?? 0) || a.n - b.n);
  const report = shelf ? reportOn(world, shelf.place.id) : null;
  return report && { ...report, looks };
}

export interface Corner {
  /** Where one stands before it, and the number of the piece of furniture. */
  x: number;
  z: number;
  piece: number;
  /** 1 is the light right below a lamp. */
  light: number;
  isDark: boolean;
  /** What stands there. */
  products: ProductId[];
}

/** The shelf with goods on it that gets the least light at this moment. */
export function darkestCorner(world: World): Corner | null {
  const light = lightsNow(world);
  let darkest: Corner | null = null;
  for (const shelves of shelvesOf(world).sides.values()) {
    const full = shelves.filter((shelf) => faceOf(world, shelf));
    const [first] = full;
    if (!first) continue;
    const level = full.reduce((sum, shelf) => sum + light(shelf), 0) / full.length;
    if (darkest && level >= darkest.light) continue;
    const middle = (of: (shelf: Shelf) => number) => shelves.reduce((sum, shelf) => sum + of(shelf), 0) / shelves.length;
    darkest = {
      x: middle(({ x }) => x) + first.outX * 0.8, z: middle(({ z }) => z) + first.outZ * 0.8, piece: first.place.piece, light: level, isDark: level < lightWords.dark,
      products: [...new Set(full.map((shelf) => faceOf(world, shelf)?.product ?? ''))],
    };
  }
  return darkest;
}

export interface Missed {
  group: GroupId;
  why: Miss;
  /** So many people went without it for this reason. */
  count: number;
}

/** What people had on their lists and did not get on that day, the most frequent first. */
export function missedGoods(world: World): Missed[] {
  return Object.entries(dayInTalk(world).looks.lists)
    .flatMap(([group, row]) => misses.map((why) => ({ group, why, count: row[why] ?? 0 })))
    .filter(({ count }) => count > 0)
    .toSorted((a, b) => b.count - a.count || (a.group < b.group ? -1 : a.group > b.group ? 1 : 0));
}

/**
 * The same with one reason for each group: the one that kept most people from it. Who has not enough money finds it too
 * dear like everybody else. `isSettled`: this is not true any more.
 */
export function mainMisses(world: World, isSettled: (missed: Missed) => boolean = () => false): Missed[] {
  const all = missedGoods(world);
  const short = (group: GroupId) => all.find((one) => one.group === group && one.why === 'purse')?.count ?? 0;
  const merged = all.flatMap((one): Missed[] => {
    if (one.why === 'purse') return all.some(({ group, why }) => group === one.group && why === 'dear') ? [] : [{ ...one, why: 'dear' }];
    return [one.why === 'dear' ? { ...one, count: one.count + short(one.group) } : one];
  });
  const known = new Set<GroupId>();
  return merged.filter((one) => !isSettled(one)).toSorted((a, b) => b.count - a.count).filter(({ group }) => !known.has(group) && known.add(group));
}

/** The floor as people used it on that day, in half seconds: `size` is the side of a square, x and z its middle. */
export function floorUse(world: World): { size: number; cells: { x: number; z: number; walked: number; stood: number }[] } {
  const { walked, stood } = dayInTalk(world).looks;
  const all = [...new Set([...Object.keys(walked), ...Object.keys(stood)])].map(Number);
  return { size: FLOOR_CELL, cells: all.map((cell) => ({ ...placeOfCell(cell), walked: walked[cell] ?? 0, stood: stood[cell] ?? 0 })) };
}

/* ------------------------------------------------------------------ one pair of eyes */

export interface View {
  id: number;
  /** Where the eyes are, which way they look, how far, and the cosine of how far to the side. */
  from: Place3;
  heading: number;
  far: number;
  wide: number;
  /** The slot they are on, and where that is; null if they look at nothing in particular. */
  slot: string | null;
  to: Place3 | null;
  /** They have just noticed it, and think about it. */
  isThinking: boolean;
  /** Groups on the list that they have not got yet. */
  wants: GroupId[];
}

/** Where everybody in the shop looks now. */
export function views(world: World): View[] {
  const { bodies, shoppers } = world.state;
  return Object.values(shoppers).flatMap((shopper): View[] => {
    const body = bodies[shopper.id];
    if (!body || body.role !== 'shopper') return [];
    const shelf = shopper.gaze === null ? undefined : shelvesOf(world).byId.get(shopper.gaze);
    return [{
      id: shopper.id, from: { x: body.x, y: body.eye, z: body.z }, heading: body.heading, far: rules.far, wide: rules.wide, slot: shelf?.place.id ?? null,
      to: shelf ? { x: shelf.x, y: shelf.y, z: shelf.z } : null, isThinking: shopper.thought !== null, wants: openNeeds(shopper).map(({ group }) => group),
    }];
  });
}

/** Everything one of them has in sight, and how much each thing draws their eye before taste comes into it: 1 is ordinary. */
export function inEyesOf(world: World, id: number): { slot: string; product: ProductId; draw: number; isWanted: boolean }[] {
  const [shopper, body] = [world.state.shoppers[id], world.state.bodies[id]];
  if (!shopper || !body) return [];
  const wanted = new Set(openNeeds(shopper).map(({ group }) => group));
  const seen: { slot: string; product: ProductId; draw: number; isWanted: boolean }[] = [];
  lookRound(world, body, { y: body.eye, best: body.eye - kinds.get(shopper.kind).looksDown }, (shelf, face, draw) => {
    if (face) seen.push({ slot: shelf.place.id, product: face.product, draw, isWanted: wanted.has(products.get(face.product).group) });
  });
  return seen.toSorted((a, b) => b.draw - a.draw || (a.slot < b.slot ? -1 : 1));
}
