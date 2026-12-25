/** Where goods go: anywhere, with their kind, or after a plan made from the numbers of attention. */
import { pairs } from '../../src/data/attention';
import { slotPacking } from '../../src/data/fitting';
import { furniture, products } from '../../src/data/index';
import type { GroupId, ProductId } from '../../src/data/types';
import { aisles, wants } from '../../src/data/wants';
import * as exact from '../../src/shared/exact';
import { pick, shuffle, type Rng } from '../../src/shared/rng';
import { heightFactor } from '../../src/sim/look/look';
import { lightFactorsNow } from '../../src/sim/look/light';
import type { Missed } from '../../src/sim/look/report';
import { shelvesOf, type Shelf } from '../../src/sim/look/shelves';
import { slotAt } from '../../src/sim/state/displays';
import { costOf, priceOf } from '../../src/sim/state/prices';
import type { Slot } from '../../src/sim/state/shop';
import type { World } from './body';
import type { Character } from './characters';

/** What each slot is for, by its name. The bot carries it in its head, like a player does. */
export type Plan = Map<string, ProductId>;

const aislesOf = (group: GroupId) => Object.keys(aisles).filter((aisle) => aisles[aisle]?.includes(group));
/** 2 the same group, 1 goods of one aisle or a pair, 0 strangers. */
export function kinship(a: GroupId, b: GroupId): number {
  if (a === b) return 2;
  const isPair = pairs.some(([one, other]) => (one === a && other === b) || (one === b && other === a));
  return isPair || aislesOf(a).some((aisle) => aislesOf(b).includes(aisle)) ? 1 : 0;
}

const groupOf = (product: ProductId) => products.get(product).group;
export const contentOf = (world: World, shelf: Shelf): Slot | null => slotAt(world.state.shop, shelf.place);
export const capacityOf = (shelf: Shelf, product: ProductId): number =>
  furniture.get(shelf.kind).storage === products.get(product).storage ? slotPacking(shelf.kind, shelf.place.level, product).capacity : 0;

/** The heights most eyes see best at: grown-ups count more than children. */
const EYES = [{ best: 1.38, part: 0.45 }, { best: 1.25, part: 0.35 }, { best: 0.55, part: 0.2 }];
const heightOf = (y: number) => EYES.reduce((sum, { best, part }) => sum + part * heightFactor(y, { y: best, best }), 0);

/** Slots that a product may go into now: its own ones with room first, then new ones as the character chooses them. */
export function slotsFor(world: World, { places }: Character, product: ProductId, plan: Plan, dice: Rng): Shelf[] {
  const { all } = shelvesOf(world);
  const hasRoom = (shelf: Shelf) => {
    const slot = contentOf(world, shelf);
    return slot !== null && (slot.count === 0 || slot.product === product) && capacityOf(shelf, product) > slot.count;
  };
  if (places === 'plan') return all.filter((shelf) => plan.get(shelf.place.id) === product && hasRoom(shelf)).toSorted((a, b) => heightOf(b.y) - heightOf(a.y));

  const own = all.filter((shelf) => contentOf(world, shelf)?.product === product && hasRoom(shelf));
  // Whoever takes no care fills any gap; one slot is enough for them, wherever it is.
  const empty = all.filter((shelf) => contentOf(world, shelf)?.count === 0 && !plan.has(shelf.place.id) && capacityOf(shelf, product) > 0);
  if (places === 'anywhere') return [...own, ...shuffle(dice, empty)];
  return [...own, ...empty.map((shelf) => ({ shelf, worth: companyOf(world, shelf, product) + 0.8 * heightOf(shelf.y) })).toSorted((a, b) => b.worth - a.worth).map(({ shelf }) => shelf)];
}

/** How well goods suit what stands around a slot. */
function companyOf(world: World, shelf: Shelf, product: ProductId): number {
  let company = 0;
  let strangers = 0;
  for (const other of shelvesOf(world).sides.get(shelf.side) ?? []) {
    const neighbour = contentOf(world, other)?.product;
    if (!neighbour || other === shelf) continue;
    const kin = neighbour === product ? 2 : kinship(groupOf(neighbour), groupOf(product));
    company = Math.max(company, kin);
    if (kin === 0) strangers++;
  }
  return company - Math.min(1, 0.25 * strangers);
}

/* ------------------------------------------------------------------ what the day sheet asks for */

/** From this height factor on most people have it at eye level. */
const EYE_LEVEL = 0.75;
/** So much better a place has to be, and so much is it worth to stay on the same shelf. */
const BETTER = 1.15;
const SAME_SHELF = 1.2;

export interface Move {
  from: Shelf;
  to: Shelf;
}

/**
 * Where the goods go that most people went without, if a better place is all they need: up or down to the eyes, into the
 * light, or to their own kind. They change places with something that nobody has missed and hardly anybody buys, and never
 * with one of those that have been `moved` before. null if there is nothing to move.
 */
export function moveFor(world: World, [first, ...others]: readonly Missed[], moved: ReadonlySet<ProductId>): Move | null {
  if (!first || !['too_low', 'too_high', 'dark', 'misplaced'].includes(first.why)) return null;
  const { all } = shelvesOf(world);
  const light = lightFactorsNow(world);
  const countIn = (shelf: Shelf) => contentOf(world, shelf)?.count ?? 0;
  const goodsIn = (shelf: Shelf) => (countIn(shelf) > 0 ? (contentOf(world, shelf)?.product ?? null) : null);
  const [from] = all.filter((shelf) => { const goods = goodsIn(shelf); return goods !== null && groupOf(goods) === first.group; }).toSorted((a, b) => countIn(b) - countIn(a) || a.n - b.n);
  const product = from && goodsIn(from);
  if (!from || !product) return null;

  const missed = new Set([first, ...others].map(({ group }) => group));
  const sold = (goods: ProductId | null) => (goods === null ? 0 : (world.state.stats.days.at(-1)?.products[goods]?.sold ?? 0));
  const isFree = (shelf: Shelf) => {
    const there = goodsIn(shelf);
    return capacityOf(shelf, product) >= countIn(from) && (there === null || (!missed.has(groupOf(there)) && !moved.has(there) && capacityOf(from, there) >= countIn(shelf)));
  };
  const isRight = (shelf: Shelf) =>
    first.why === 'dark' ? light(shelf) > light(from) * BETTER : first.why === 'misplaced' ? companyOf(world, shelf, product) > companyOf(world, from, product) : heightOf(shelf.y) >= EYE_LEVEL;
  const worth = (shelf: Shelf) => heightOf(shelf.y) * light(shelf) * (shelf.side === from.side ? SAME_SHELF : 1);
  const gain = (shelf: Shelf) => worth(shelf) / (1 + sold(goodsIn(shelf)) / 10);
  const [to] = all.filter((shelf) => isFree(shelf) && isRight(shelf)).toSorted((a, b) => gain(b) - gain(a) || a.n - b.n);
  return to && (first.why === 'misplaced' || worth(to) > worth(from) * BETTER) ? { from, to } : null;
}

/* ------------------------------------------------------------------ the plan of the expert */

/** Cents a product may bring for being seen: its margin times how tempting it is, with a little for being needed. */
function pullOf({ state }: World, product: ProductId): number {
  const want = wants[groupOf(product)];
  return want ? (priceOf(state, product) - costOf(state, product)) * (exact.pow(want.whim, 1.5) + 0.35 * want.need) : 0;
}

/**
 * Aisle by aisle: goods that belong together get whole shelves beside each other, and on them those that bring the most
 * for being seen get the boards people see best. `sold`: units a day, for how many slots something needs.
 */
export function planShelves(world: World, range: readonly ProductId[], sold: Readonly<Record<ProductId, number>>): Plan {
  const plan: Plan = new Map();
  const light = lightFactorsNow(world);
  const sides = [...shelvesOf(world).sides.values()].filter((shelves) => furniture.get((shelves[0] as Shelf).kind).storage === 'shelf');
  if (sides.length === 0 || range.length === 0) return plan;

  // Along the walls and round the aisles, so that what belongs together stays together.
  const middle = (shelves: readonly Shelf[]) => ({ x: shelves.reduce((sum, { x }) => sum + x, 0) / shelves.length, z: shelves.reduce((sum, { z }) => sum + z, 0) / shelves.length });
  const walk = [...sides];
  const ordered: (readonly Shelf[])[] = [walk.shift() as Shelf[]];
  while (walk.length > 0) {
    const last = ordered.at(-1) as readonly Shelf[];
    const at = middle(last);
    const [face] = last as [Shelf];
    const far = (shelves: readonly Shelf[]) => {
      const { x, z } = middle(shelves);
      const [first] = shelves as [Shelf];
      return exact.length(x - at.x, z - at.z) + (1 - (first.outX * face.outX + first.outZ * face.outZ)) * 0.6;
    };
    const next = walk.reduce((best, shelves) => (far(shelves) < far(best) ? shelves : best));
    walk.splice(walk.indexOf(next), 1);
    ordered.push(next);
  }

  const chain = chainOf(range);
  const free = ordered.reduce((sum, shelves) => sum + shelves.length, 0);
  // Everything gets a slot, and what sells well more of them, as long as there are some.
  const slots = new Map(chain.map((product) => [product, 1]));
  let left = free - chain.length;
  const daysIn = (product: ProductId) => ((slots.get(product) ?? 1) * 14) / Math.max(0.5, sold[product] ?? 2) / (1 + pullOf(world, product) / 60);
  while (left > 0) {
    const [scarce] = chain.filter((product) => (slots.get(product) ?? 0) < 6).toSorted((a, b) => daysIn(a) - daysIn(b) || (a < b ? -1 : 1));
    if (!scarce) break;
    slots.set(scarce, (slots.get(scarce) ?? 0) + 1);
    left--;
  }

  const waiting = chain.map((product) => ({ product, need: slots.get(product) ?? 1 }));
  for (const shelves of ordered) {
    // As many products of the chain as fill this shelf, and then the best boards to the best of them.
    const here: { product: ProductId; need: number }[] = [];
    let room = shelves.length;
    while (room > 0 && waiting[0]) {
      const [next] = waiting;
      const part = Math.min(room, next.need);
      here.push({ product: next.product, need: part });
      next.need -= part;
      room -= part;
      if (next.need === 0) waiting.shift();
    }
    const good = (shelf: Shelf) => heightOf(shelf.y) * light(shelf) * shelf.display;
    const boards = shelves.toSorted((a, b) => b.y - a.y || a.place.index - b.place.index).toSorted((a, b) => good(b) - good(a) || b.y - a.y);
    for (const { product, need } of here.toSorted((a, b) => pullOf(world, b.product) - pullOf(world, a.product))) {
      for (let i = 0; i < need; i++) {
        const fits = boards.findIndex((shelf) => capacityOf(shelf, product) > 0);
        if (fits < 0) break;
        plan.set((boards.splice(fits, 1)[0] as Shelf).place.id, product);
      }
    }
  }
  return plan;
}

/** All products in a row in which neighbours have something to do with each other. */
function chainOf(range: readonly ProductId[]): ProductId[] {
  const left = [...range].toSorted((a, b) => (a < b ? -1 : 1));
  const chain: ProductId[] = [];
  while (left.length > 0) {
    const recent = chain.slice(-3).map(groupOf);
    const kin = (product: ProductId) => recent.reduce((sum, group, i) => sum + kinship(group, groupOf(product)) * (i + 1), 0);
    const next = left.reduce((best, product) => (kin(product) > kin(best) ? product : best));
    left.splice(left.indexOf(next), 1);
    chain.push(next);
  }
  return chain;
}

/** A shop as somebody leaves it who takes no care: for measuring what a layout is worth. */
export function scatterShelves(world: World, range: readonly ProductId[], sold: Readonly<Record<ProductId, number>>, dice: Rng): Plan {
  const careful = planShelves(world, range, sold);
  const goods = shuffle(dice, [...careful.values()]);
  const plan: Plan = new Map();
  for (const shelf of shuffle(dice, shelvesOf(world).all.filter(({ place }) => careful.has(place.id)))) {
    const at = goods.findIndex((product) => capacityOf(shelf, product) > 0);
    if (at >= 0) plan.set(shelf.place.id, goods.splice(at, 1)[0] as ProductId);
  }
  return plan;
}

export const anyOf = <T>(dice: Rng, list: readonly T[]): T | undefined => (list.length > 0 ? pick(dice, list) : undefined);
