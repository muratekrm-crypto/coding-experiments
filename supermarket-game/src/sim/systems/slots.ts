/**
 * Goods on shelves: pouring, sweeping, taking, putting back, facing up. Every event names the places of pack() that
 * change, in the order in which it is to be seen. Any product goes into any slot with its storage.
 */
import { slotPacking } from '../../data/fitting';
import { furniture, products } from '../../data/index';
import type { ProductId } from '../../data/types';
import { nextPlace, takenPlaces, type Packing } from '../../shared/packing';
import { placesOfSlots, type SlotPlaces } from '../state/displays';
import { countSpoiled, portionOf, putIn, takeOut, unitsOf, type Batch, type Unit } from '../state/goods';
import type { Loss } from '../state/money';
import { priceOf } from '../state/prices';
import { findSlot, frontOf, insideOf, roomIn, type Carton, type FoundSlot, type Slot } from '../state/shop';
import { DONE, refuse, type ReasonCode, type SimContext, type SimSystem, type WorldState } from '../types';
import { areHandsFree, carriedBy, findCarton, removeCarton } from './cartons';
import { loseGoods } from './money';
import { canReach, handsOf } from './player';
import { freshPortion } from './shop';

declare module '../types' {
  interface Derived {
    /** Every slot with its place and its neighbour, by name. */
    readonly slots: SlotPlaces;
  }
  interface CommandMap {
    /** From the carton or tray in the hands, or from an open one near, as many units as fit unless `count` says less. */
    'slot.pour': { slot: string; carton?: number; count?: number };
    /** The way back: into the open carton or tray in the hands, or, with empty hands, into a new tray. All unless `count` says less. */
    'slot.sweep': { slot: string; count?: number };
    /** The next units from the front: one into the free right hand, or up to `count` into the basket on the left. */
    'slot.take': { slot: string; count?: number; into?: 'hand' | 'basket' };
    /** One unit from the right hand, or from the basket if there is one in it that belongs here. */
    'slot.putBack': { slot: string };
    /** Slides everything to the front edge. Takes free hands. */
    'slot.face': { slot: string };
    /** Exchanges what stands in two slots, or moves it if one of them is empty. */
    'slot.swap': { a: string; b: string };
    /**
     * What lies in the tray in the hands and what stands in the slot change places. What stood there goes to `to`, if that
     * is an empty slot within reach that suits it, and else into the tray: canExchange() says when it cannot be done.
     */
    'slot.exchange': { slot: string; to?: string };
    /** Says what an empty slot is for, or with null that it is free. */
    'slot.reserve': { slot: string; product: ProductId | null };
    /**
     * Throws goods away: from a slot, from a carton or tray, or, if neither is named, what is in the right hand, and with
     * nothing in it what is in the basket on the left. Not from the basket of somebody who shops.
     */
    'goods.discard': { slot?: string; carton?: number; what?: 'all' | 'spoiled' };
    /** Goods out of nowhere. Only for tests, stages and pictures. */
    'slot.fill': { slot: string; product: ProductId; count: number; pulled?: number };
  }
  interface ResultMap {
    /** `left` in the carton or tray. */
    'slot.pour': { count: number; left: number };
    'slot.sweep': { count: number; carton: number };
    'slot.take': { units: Unit[] };
    'goods.discard': { count: number };
  }
  interface ReasonMap {
    /** The furniture does not suit these goods: milk needs a fridge. */
    wrong_storage: true;
    /** Something else stands there, or lies in the carton. */
    other_product: true;
    /** The package is too big for this board, or there are more than fit. */
    does_not_fit: true;
    slot_full: true;
    slot_empty: true;
    carton_closed: true;
    carton_empty: true;
    carton_full: true;
    /** There is no basket on the left. */
    no_basket: true;
  }
  interface EventMap {
    /** `places` in the slot and `from` in the carton, one for each unit, in the order of pouring. `total` is in the slot now. */
    'slot.poured': Poured;
    /** The same the other way round: `places` in the slot, `to` in the carton. `isNew`: the tray was not there before. */
    'slot.swept': {
      slot: string; product: ProductId; count: number; places: number[]; carton: number; to: number[]; isNew: boolean; total: number; by: number;
    };
    'slot.taken': { slot: string; product: ProductId; count: number; places: number[]; into: 'hand' | 'basket'; total: number; by: number };
    'slot.returned': { slot: string; product: ProductId; places: number[]; from: 'hand' | 'basket'; total: number; by: number };
    /** The unit at `from[i]` slides to `to[i]`. `isFull`: it was pushed by what was poured behind it. */
    'slot.faced': { slot: string; product: ProductId; count: number; from: number[]; to: number[]; isFull: boolean; by: number };
    /** What stands there now. */
    'slots.swapped': { a: SlotContent; b: SlotContent; by: number };
    'slot.reserved': { slot: string; product: ProductId | null };
    /** `slot` with the places that are empty now, or `carton`, or neither: from the hand. */
    'goods.discarded': { product: ProductId; count: number; slot: string | null; places: number[]; carton: number | null; why: Loss; by: number };
    /** Thrown away out of the basket, in the order in which they lay there. `left` are still in it. */
    'basket.discarded': { units: { product: ProductId; why: Loss }[]; left: number; by: number };
    /** Goods out of nowhere. */
    'slot.filled': { slot: string; product: ProductId; count: number };
  }
}

interface Poured {
  slot: string;
  product: ProductId;
  count: number;
  places: number[];
  carton: number;
  from: number[];
  /** Units left in the carton or tray. A tray without any is gone. */
  left: number;
  total: number;
  capacity: number;
  by: number;
}

export interface SlotContent {
  slot: string;
  product: ProductId | null;
  count: number;
}

const isCount = (count: number | undefined) => count === undefined || (Number.isInteger(count) && count > 0);

/** The slot, if whoever acts can touch it. */
function reachSlot(state: WorldState, id: string, by: number | undefined): FoundSlot | ReasonCode {
  const found = findSlot(state.shop, id);
  if (!found) return 'not_found';
  return canReach(state, by, frontOf(found.piece, found.level, found.index)) ? found : 'out_of_reach';
}

/**
 * How many units of a product still go into a slot, or why none does. Goods of another kind have to go first, but a
 * mere reservation gives way. This is what the prompt says before the button is pressed.
 */
export function roomInSlot({ piece, level, slot }: FoundSlot, product: ProductId): number | ReasonCode {
  if (products.get(product).storage !== furniture.get(piece.kind).storage) return 'wrong_storage';
  if (slot.count > 0 && slot.product !== product) return 'other_product';
  const { capacity } = slotPacking(piece.kind, level, product);
  if (capacity === 0) return 'does_not_fit';
  return capacity > slot.count ? capacity - slot.count : 'slot_full';
}

function packingIn({ piece, level }: FoundSlot, product: ProductId): Packing {
  return slotPacking(piece.kind, level, product);
}

/** Everything slides forward. Returns where the units stood and where they stand now. */
function slideForward(slot: Slot, packing: Packing): { from: number[]; to: number[] } {
  const from = takenPlaces(packing, slot.pulled, slot.count);
  slot.pulled = 0;
  return { from, to: takenPlaces(packing, 0, slot.count) };
}

function clearIfEmpty(slot: Slot): void {
  if (slot.count === 0) slot.pulled = 0;
}

/** The place in a carton or tray that is filled when this many units lie in it. */
function lastPlace(carton: Carton, units: number): number {
  return insideOf(carton).places.length - units;
}

/** Another one in the hands of whoever acts. */
function emptyTray(c: SimContext, product: ProductId, by: number | undefined): Carton {
  const tray: Carton = { id: c.newId(), kind: 'tray', product, count: 0, batches: [], open: true, wet: 0, at: { where: 'hands', by: by ?? 0 } };
  c.state.shop.cartons[tray.id] = tray;
  return tray;
}

function pour(c: SimContext, id: string, { slot, ...found }: FoundSlot, carton: Carton, count: number, by: number): void {
  const { product } = carton;
  const packing = packingIn({ slot, ...found }, product);
  let rest = count;
  while (rest > 0) {
    const behind = packing.capacity - slot.pulled - slot.count;
    if (behind === 0) {
      const { from, to } = slideForward(slot, packing);
      c.emit('slot.faced', { slot: id, product, count: slot.count, from, to, isFull: true, by });
      continue;
    }
    const part = Math.min(rest, behind);
    const [places, from]: [number[], number[]] = [[], []];
    for (let i = 0; i < part; i++) {
      places.push(nextPlace(packing, slot.pulled, slot.count + i));
      from.push(lastPlace(carton, carton.count - i));
    }
    putIn(slot, takeOut(carton, part, 'oldest'));
    rest -= part;
    c.emit('slot.poured', {
      slot: id, product, count: part, places, carton: carton.id, from, left: carton.count, total: slot.count, capacity: packing.capacity, by,
    });
  }
}

function discardWhy(batches: readonly Batch[], day: number): Loss {
  return batches.length > 0 && batches.every(({ best }) => best < day) ? 'spoiled' : 'thrown_away';
}

/** Whether the goods in the tray in the hands could take the place of others in this slot. For the prompt, too. */
export function canExchange(state: WorldState, id: string, by?: number): true | ReasonCode {
  const found = reachSlot(state, id, by);
  if (typeof found === 'string') return found;
  const tray = carriedBy(state, by);
  if (!tray || tray.count === 0) return 'nothing_in_hands';
  if (!found.slot.product || found.slot.count === 0) return 'slot_empty';
  // Cartons are made for one product, so nothing else can go back into them.
  if (tray.kind !== 'tray' || tray.product === found.slot.product) return 'other_product';
  const room = roomInSlot({ ...found, slot: { ...found.slot, count: 0 } }, tray.product);
  if (typeof room === 'string') return room;
  return room >= tray.count || 'does_not_fit';
}

/** An empty slot near enough for goods that have to go somewhere. */
function freeSlot(state: WorldState, id: string | undefined, product: ProductId, count: number, by: number | undefined): FoundSlot | null {
  const found = id === undefined ? null : reachSlot(state, id, by);
  if (!found || typeof found === 'string' || found.slot.count > 0) return null;
  const room = roomInSlot(found, product);
  return typeof room === 'number' && room >= count ? found : null;
}

export const slots: SimSystem = {
  id: 'slots',
  part: 'goods',

  deriveFixed: {
    slots: (state) => placesOfSlots(state.shop),
  },

  commands: {
    'slot.pour'(c, { slot: id, carton: from, count, by }) {
      if (!isCount(count)) return refuse('bad_value');
      const found = reachSlot(c.state, id, by);
      if (typeof found === 'string') return refuse(found);
      const carton = findCarton(c.state, from, by);
      if (typeof carton === 'string') return refuse(carton);
      if (!carton.open) return refuse('carton_closed');
      if (carton.count === 0) return refuse('carton_empty');
      const room = roomInSlot(found, carton.product);
      if (typeof room === 'string') return refuse(room);

      const { slot } = found;
      if (slot.product !== carton.product) slot.product = carton.product;
      const poured = Math.min(count ?? Infinity, room, carton.count);
      pour(c, id, found, carton, poured, by ?? 0);
      if (carton.kind === 'tray' && carton.count === 0) removeCarton(c, carton);
      return { ok: true, count: poured, left: carton.count };
    },

    'slot.sweep'(c, { slot: id, count, by }) {
      if (!isCount(count)) return refuse('bad_value');
      const found = reachSlot(c.state, id, by);
      if (typeof found === 'string') return refuse(found);
      const { slot } = found;
      const { product } = slot;
      if (!product || slot.count === 0) return refuse('slot_empty');
      const hands = handsOf(c.state, by);
      if (!hands) return refuse('not_found');

      let carton = carriedBy(c.state, by);
      const isNew = carton === null;
      if (!carton) {
        if (!areHandsFree(hands)) return refuse('hands_full');
        carton = emptyTray(c, product, by);
        hands.right = { kind: 'carton', carton: carton.id };
      }
      if (carton.product !== product) return refuse('other_product');
      if (!carton.open) return refuse('carton_closed');
      const room = roomIn(carton) - carton.count;
      if (room === 0) return refuse('carton_full');

      const swept = Math.min(count ?? Infinity, room, slot.count);
      const packing = packingIn(found, product);
      const [places, to]: [number[], number[]] = [[], []];
      for (let i = 1; i <= swept; i++) {
        places.push(nextPlace(packing, slot.pulled, slot.count - i));
        to.push(lastPlace(carton, carton.count + i));
      }
      putIn(carton, takeOut(slot, swept, 'newest'));
      clearIfEmpty(slot);
      c.emit('slot.swept', { slot: id, product, count: swept, places, carton: carton.id, to, isNew, total: slot.count, by: by ?? 0 });
      return { ok: true, count: swept, carton: carton.id };
    },

    'slot.take'(c, { slot: id, count: wanted = 1, into = 'hand', by }) {
      if (!isCount(wanted) || (into !== 'hand' && into !== 'basket') || (into === 'hand' && wanted !== 1)) return refuse('bad_value');
      const found = reachSlot(c.state, id, by);
      if (typeof found === 'string') return refuse(found);
      const hands = handsOf(c.state, by);
      if (!hands) return refuse('not_found');
      const { slot } = found;
      if (!slot.product || slot.count === 0) return refuse('slot_empty');
      if (into === 'basket' && hands.left?.kind !== 'basket') return refuse('no_basket');
      if (into === 'hand' && hands.right) return refuse('hands_full');

      const { product } = slot;
      const count = Math.min(wanted, slot.count);
      const places = takenPlaces(packingIn(found, product), slot.pulled, slot.count).slice(0, count);
      const seen = priceOf(c.state, product);
      const units = unitsOf(product, takeOut(slot, count, 'oldest'), id).map((unit) => ({ ...unit, seen }));
      slot.pulled += count;
      clearIfEmpty(slot);
      if (hands.left?.kind === 'basket' && into === 'basket') hands.left.goods.push(...units);
      else hands.right = { kind: 'product', ...(units[0] as Unit) };
      c.emit('slot.taken', { slot: id, product, count, places, into, total: slot.count, by: by ?? 0 });
      return { ok: true, units: units.map((unit) => ({ ...unit })) };
    },

    'slot.putBack'(c, { slot: id, by }) {
      const found = reachSlot(c.state, id, by);
      if (typeof found === 'string') return refuse(found);
      const hands = handsOf(c.state, by);
      if (!hands) return refuse('not_found');
      const { left, right } = hands;
      const basket = left?.kind === 'basket' ? left.goods : [];
      const inBasket = right?.kind === 'product' ? -1 : basket.findLastIndex(({ product }) => product === found.slot.product);
      const unit = right?.kind === 'product' ? right : basket[inBasket];
      if (!unit) return refuse(basket.length > 0 ? 'other_product' : 'nothing_in_hands');
      const { product } = unit;
      const room = roomInSlot(found, product);
      if (typeof room === 'string') return refuse(room);

      const { slot } = found;
      const packing = packingIn(found, product);
      const before = new Set(slot.count > 0 ? takenPlaces(packing, slot.pulled, slot.count) : []);
      slot.product = product;
      // Into the gap at the front if there is one, else behind the others.
      if (slot.pulled > 0) slot.pulled--;
      putIn(slot, portionOf(unit));
      const places = takenPlaces(packing, slot.pulled, slot.count).filter((place) => !before.has(place));
      if (right?.kind === 'product') hands.right = null;
      else basket.splice(inBasket, 1);
      const from = right?.kind === 'product' ? 'hand' : 'basket';
      c.emit('slot.returned', { slot: id, product, places, from, total: slot.count, by: by ?? 0 });
      return DONE;
    },

    'slot.face'(c, { slot: id, by }) {
      const found = reachSlot(c.state, id, by);
      if (typeof found === 'string') return refuse(found);
      const hands = handsOf(c.state, by);
      if (!hands || !areHandsFree(hands)) return refuse('hands_full');
      const { slot } = found;
      if (!slot.product || slot.pulled === 0) return refuse('nothing_to_do');
      const { from, to } = slideForward(slot, packingIn(found, slot.product));
      c.emit('slot.faced', { slot: id, product: slot.product, count: slot.count, from, to, isFull: false, by: by ?? 0 });
      return DONE;
    },

    'slot.swap'(c, { a, b, by }) {
      const hands = handsOf(c.state, by);
      if (!hands) return refuse('not_found');
      const [one, other] = [reachSlot(c.state, a, by), reachSlot(c.state, b, by)];
      if (typeof one === 'string') return refuse(one);
      if (typeof other === 'string') return refuse(other);
      if (one.slot === other.slot || (!one.slot.product && !other.slot.product)) return refuse('nothing_to_do');
      if (!areHandsFree(hands)) return refuse('hands_full');
      for (const [goods, place] of [[one, other], [other, one]] as const) {
        const { product, count } = goods.slot;
        if (!product) continue;
        if (products.get(product).storage !== furniture.get(place.piece.kind).storage) return refuse('wrong_storage');
        if (count > packingIn(place, product).capacity) return refuse('does_not_fit');
      }
      const { product, count, batches } = one.slot;
      Object.assign(one.slot, { product: other.slot.product, count: other.slot.count, batches: other.slot.batches, pulled: 0 });
      Object.assign(other.slot, { product, count, batches, pulled: 0 });
      const content = (slot: string, now: Slot): SlotContent => ({ slot, product: now.product, count: now.count });
      c.emit('slots.swapped', { a: content(a, one.slot), b: content(b, other.slot), by: by ?? 0 });
      return DONE;
    },

    'slot.exchange'(c, { slot: id, to, by }) {
      const answer = canExchange(c.state, id, by);
      if (answer !== true) return refuse(answer);
      const [found, tray, hands] = [findSlot(c.state.shop, id), carriedBy(c.state, by), handsOf(c.state, by)];
      const { product, count } = found?.slot ?? {};
      if (!found || !tray || !hands || !product || !count) return refuse('slot_empty');
      const { slot } = found;
      const goal = freeSlot(c.state, to, product, count, by);
      const packing = packingIn(found, product);
      const places = Array.from({ length: count }, (_, i) => nextPlace(packing, slot.pulled, count - 1 - i));
      const goods = takeOut(slot, count, 'newest');
      slot.pulled = 0;
      let other: Carton | null = null;
      if (goal && to !== undefined) {
        Object.assign(goal.slot, { product, pulled: 0 });
        putIn(goal.slot, goods);
        c.emit('slots.swapped', { a: { slot: to, product, count }, b: { slot: id, product: null, count: 0 }, by: by ?? 0 });
      } else {
        const next = (other = emptyTray(c, product, by));
        putIn(next, goods);
        const taken = Array.from({ length: count }, (_, i) => lastPlace(next, i + 1));
        c.emit('slot.swept', { slot: id, product, count, places, carton: next.id, to: taken, isNew: true, total: 0, by: by ?? 0 });
      }
      slot.product = tray.product;
      pour(c, id, found, tray, tray.count, by ?? 0);
      removeCarton(c, tray);
      if (other) hands.right = { kind: 'carton', carton: other.id };
      return DONE;
    },

    'slot.reserve'(c, { slot: id, product }) {
      const found = findSlot(c.state.shop, id);
      if (!found || (product !== null && !products.has(product))) return refuse('not_found');
      const { slot } = found;
      if (slot.product === product) return refuse('nothing_to_do');
      if (slot.count > 0) return refuse('other_product');
      const room = product === null ? 1 : roomInSlot(found, product);
      if (typeof room === 'string') return refuse(room);
      slot.product = product;
      c.emit('slot.reserved', { slot: id, product });
      return DONE;
    },

    'goods.discard'(c, { slot: id, carton: number, what = 'all', by }) {
      if (what !== 'all' && what !== 'spoiled') return refuse('bad_value');
      const { day } = c.state.clock;
      const hands = handsOf(c.state, by);
      const gone = (product: ProductId, count: number, batches: readonly Batch[], from: { slot?: string; places?: number[]; carton?: number }) => {
        const why = discardWhy(batches, day);
        const { slot = null, places = [], carton = null } = from;
        c.emit('goods.discarded', { product, count, slot, places, carton, why, by: by ?? 0 });
        loseGoods(c, product, count, why, by);
        return { ok: true, count } as const;
      };

      if (id !== undefined) {
        const found = reachSlot(c.state, id, by);
        if (typeof found === 'string') return refuse(found);
        if (!hands || !areHandsFree(hands)) return refuse('hands_full');
        const { slot } = found;
        if (!slot.product || slot.count === 0) return refuse('slot_empty');
        const count = what === 'all' ? slot.count : countSpoiled(slot, day);
        if (count === 0) return refuse('nothing_to_do');
        const places = takenPlaces(packingIn(found, slot.product), slot.pulled, slot.count).slice(0, count);
        const { batches } = takeOut(slot, count, 'oldest');
        slot.pulled += count;
        clearIfEmpty(slot);
        return gone(slot.product, count, batches, { slot: id, places });
      }

      if (number === undefined && hands?.right?.kind === 'product') {
        const { product } = hands.right;
        const portion = portionOf(hands.right);
        if (what === 'spoiled' && countSpoiled(portion, day) === 0) return refuse('nothing_to_do');
        hands.right = null;
        return gone(product, 1, portion.batches, {});
      }

      if (number === undefined && hands?.right === null && hands.left?.kind === 'basket' && c.state.bodies[by ?? 0]?.role !== 'shopper') {
        const units = hands.left.goods.map((unit) => ({ unit, why: discardWhy(portionOf(unit).batches, day) }));
        const out = units.filter(({ why }) => what === 'all' || why === 'spoiled').map(({ unit, why }) => ({ product: unit.product, why }));
        if (out.length === 0) return refuse('nothing_to_do');
        const goods = what === 'all' ? [] : units.filter(({ why }) => why !== 'spoiled').map(({ unit }) => unit);
        hands.left = { kind: 'basket', goods };
        c.emit('basket.discarded', { units: out, left: goods.length, by: by ?? 0 });
        for (const { product, why } of out) loseGoods(c, product, 1, why, by);
        return { ok: true, count: out.length };
      }

      const carton = findCarton(c.state, number, by);
      if (typeof carton === 'string') return refuse(carton);
      if (!carton.open) return refuse('carton_closed');
      const count = what === 'all' ? carton.count : countSpoiled(carton, day);
      if (count === 0) return refuse(carton.count === 0 ? 'carton_empty' : 'nothing_to_do');
      const { batches } = takeOut(carton, count, 'oldest');
      if (carton.kind === 'tray' && carton.count === 0) removeCarton(c, carton);
      return gone(carton.product, count, batches, { carton: carton.id });
    },

    'slot.fill'(c, { slot: id, product, count, pulled = 0 }) {
      const found = findSlot(c.state.shop, id);
      if (!found || !products.has(product)) return refuse('not_found');
      if (!isCount(count) || !(Number.isInteger(pulled) && pulled >= 0)) return refuse('bad_value');
      const { slot } = found;
      if (slot.count > 0) return refuse('other_product');
      const room = roomInSlot({ ...found, slot: { ...slot, product } }, product);
      if (typeof room === 'string') return refuse(room);
      if (count + pulled > room) return refuse('does_not_fit');
      Object.assign(slot, { product, pulled, ...freshPortion(product, count, c.state.clock.day) });
      c.emit('slot.filled', { slot: id, product, count });
      return DONE;
    },
  },
};
