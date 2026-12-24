/** Cartons and trays: they arrive, are carried, stacked, opened, put on racks and flattened. Pouring is in slots.ts. */
import { economy } from '../../data/economy';
import { cartonPacking } from '../../data/fitting';
import { furniture, products, rooms, street, walls } from '../../data/index';
import type { ProductId } from '../../data/types';
import { boxesOverlap, boxHolds, boxOf, cornersOf, type Box } from '../../shared/boxes';
import * as exact from '../../shared/exact';
import { isInside, type Point, type Rect } from '../../shared/grid';
import { range, type Rng } from '../../shared/rng';
import type { Hands } from '../state/people';
import { findRackPlace, frontOf, insideOf, placeInRack, slotId, type Carton, type CartonPlace, type ShopState } from '../state/shop';
import { DONE, refuse, type ReasonCode, type SimContext, type SimSystem, type WorldState } from '../types';
import { earn } from './money';
import { areaOf, boxOfCarton, hangs, isBoxInDoorway, isLying, isSomebodyIn } from './placing';
import { canReach, handsOf } from './player';
import { freshPortion } from './shop';

declare module '../types' {
  interface CommandMap {
    /** Into both hands. Flat cartons under the arm may stay there. Trays are taken and put down like cartons. */
    'carton.take': { carton: number };
    /** Puts down what is in the hands: on the floor, on the pavement or on other cartons. landingOf() shows where. */
    'carton.put': { x: number; z: number; heading: number };
    /** Into a rack; the place is named like a slot, "12:3:0". */
    'carton.store': { place: string };
    /** The one in the hands unless given. */
    'carton.open': { carton?: number };
    /** An empty one, and tucks it under the arm. The one in the hands unless given. */
    'carton.flatten': { carton?: number };
    /** All flat cartons from under the arm into a cage, the nearest unless given, or outside at the kerb. */
    'cards.drop': { piece?: number };
  }
  interface ResultMap {
    'carton.put': Landing;
    'cards.drop': { count: number };
  }
  interface ReasonMap {
    /** Something else is in the hands that are needed. */
    hands_full: true;
    /** What it takes is not in the hands. */
    nothing_in_hands: true;
    /** Somebody carries it. */
    carried: true;
    /** Another carton stands on it. */
    something_on_top: true;
    /** The stack would be too high. */
    too_high: true;
    /** It would tip over, or what is below cannot bear it: an open carton, a soft one, a tray. */
    no_support: true;
    /** Another carton is in this place. */
    place_taken: true;
    not_empty: true;
    /** No more flat cartons under this arm. */
    arm_full: true;
    /** No cardboard cage near, and one is not outside. */
    no_cage: true;
    cage_full: true;
  }
  interface EventMap {
    /** `order` it belongs to. */
    'carton.arrived': { carton: number; product: ProductId; count: number; at: CartonPlace; order: number | null };
    'carton.taken': { carton: number; product: ProductId; count: number; from: CartonPlace; by: number };
    /** `on` is the carton below it, or null for the floor. */
    'carton.put': { carton: number; product: ProductId; count: number; at: CartonPlace; on: number | null; by: number };
    'carton.stored': { carton: number; product: ProductId; count: number; at: CartonPlace; by: number };
    'carton.opened': { carton: number; product: ProductId; count: number; at: CartonPlace; by: number };
    /** `cards` are under the arm now. The carton is no more. */
    'carton.flattened': { carton: number; product: ProductId; at: CartonPlace; cards: number; by: number };
    /** The rain has made it soft. Nothing can stand on it any more. */
    'carton.softened': { carton: number };
    /** `piece` is the cage with `inside` cards in it now, or null for the kerb. */
    'cards.dropped': { count: number; piece: number | null; inside: number; by: number };
    /** The paper man was here. */
    'cages.emptied': { cards: number; cents: number };
  }
}

/** Where a carton would come to stand. `on` is the carton below it, or null for the floor. */
export interface Landing {
  y: number;
  on: number | null;
}

/** Two heights are the same within a millimetre. */
const LEVEL = 0.001;

export const isSoft = ({ wet }: Carton) => wet >= 1;

/** The middle of a carton, or null if somebody carries it. */
export function middleOf(shop: ShopState, carton: Carton): (Point & { y: number }) | null {
  const { at } = carton;
  const half = insideOf(carton).h / 2;
  if (isLying(carton)) return { x: carton.at.x, y: carton.at.y + half, z: carton.at.z };
  const rack = at.where === 'rack' ? shop.furniture[at.piece] : undefined;
  if (at.where !== 'rack' || !rack) return null;
  const { x, y, z } = placeInRack(rack, at.level, at.index);
  return { x, y: y + half, z };
}

/** The carton that stands on this one, if there is one. */
export function onTopOf(shop: ShopState, carton: Carton): Carton | null {
  if (!isLying(carton)) return null;
  const top = carton.at.y + insideOf(carton).h;
  const box = boxOfCarton(carton);
  return Object.values(shop.cartons).find((other) => isLying(other) && Math.abs(other.at.y - top) < LEVEL && boxesOverlap(boxOfCarton(other), box)) ?? null;
}

const pavement: Rect = { x: walls.get('front').x, z: street.pavement };

/** Where this carton or tray would stand if it was put down here, or why it cannot. For the preview, too. */
export function landingOf(state: WorldState, carton: Carton, at: Point & { heading: number }, highest = economy.cartons.stackMetres): Landing | ReasonCode {
  const { shop } = state;
  const { w, d, h } = insideOf(carton);
  const box: Box = { x: at.x, z: at.z, heading: at.heading, w, d };
  const corners = cornersOf(box);
  const isOnFloor = [pavement, ...rooms.all.filter(({ id }) => id in shop.rooms)].some((area) => corners.every((corner) => isInside(area, corner)));
  if (!isOnFloor) return 'outside';
  if (isBoxInDoorway(box)) return 'blocks_door';
  if (Object.values(shop.furniture).some((piece) => !hangs(piece) && boxesOverlap(boxOf(areaOf(piece)), box))) return 'furniture_in_the_way';
  if (isSomebodyIn(state, box)) return 'somebody_there';

  const below = Object.values(shop.cartons)
    .filter(isLying)
    .filter((other) => other.id !== carton.id && boxesOverlap(boxOfCarton(other), box))
    .map((other) => ({ other, top: other.at.y + insideOf(other).h }));
  const y = Math.max(0, ...below.map(({ top }) => top));
  if (y + h > highest) return 'too_high';
  if (y === 0) return { y, on: null };
  const bearer = below.find(({ other, top }) => top > y - LEVEL && boxHolds(boxOfCarton(other), at))?.other;
  return bearer && !bearer.open && !isSoft(bearer) ? { y, on: bearer.id } : 'no_support';
}

function placeAt({ x, z, heading }: Point & { heading: number }, y: number): CartonPlace {
  return { where: z > 0.5 ? 'pavement' : 'floor', x, y, z, heading };
}

/* ------------------------------------------------------------------ deliveries */

/** Places for stacks, the nearest to the door first: in the loading bay once it is ours, else on the pavement. */
function deliverySpots(shop: ShopState): Point[] {
  const row = (from: number, to: number, z: number, step = 0.6) =>
    Array.from({ length: Math.floor(Math.abs(to - from) / step) + 1 }, (_, i) => ({ x: from + Math.sign(to - from) * i * step, z }));
  const before = [1.05, 1.65, 2.25].flatMap((z) => [...row(5.25, 0.45, z), ...row(7.75, 14, z), ...row(14.6, 21, z)]);
  const bay = rooms.get('bay');
  const inside = [0.4, 1, 1.6, 2.2, 2.8].flatMap((far) => row(bay.x[0] + 0.4, bay.x[1] - 0.4, bay.z[0] + far));
  return 'bay' in shop.rooms ? [...inside, ...before] : before;
}

/** Cartons come off the van and are stacked, the broad ones below. Nothing is ever left out for want of room. */
export function deliver(c: SimContext, goods: readonly { product: ProductId; cartons: number }[], dice: Rng, order: number | null): number[] {
  const { shop, clock } = c.state;
  const list = goods
    .flatMap(({ product, cartons }) => Array.from({ length: cartons }, () => product))
    .toSorted((a, b) => baseOf(b) - baseOf(a) || (a < b ? -1 : a > b ? 1 : 0));
  const spots = spotsByHeight(deliverySpots(shop));
  return list.map((product) => {
    const fresh = freshPortion(product, products.get(product).carton, clock.day);
    const carton: Carton = { id: c.newId(), kind: 'carton', product, ...fresh, open: false, wet: 0, at: { where: 'hands', by: -1 } };
    carton.at = findPlace(c.state, carton, spots, range(dice, -0.1, 0.1)).at;
    shop.cartons[carton.id] = carton;
    c.layoutChanged('cartons');
    c.emit('carton.arrived', { carton: carton.id, product, count: carton.count, at: { ...carton.at }, order });
    return carton.id;
  });
}

function baseOf(product: ProductId): number {
  const { w, d } = cartonPacking(product);
  return w * d;
}

/** Spots that are still to be tried, for low stacks, for higher ones, and for towers. */
type Spots = { highest: number; left: Point[] }[];

function spotsByHeight(spots: readonly Point[]): Spots {
  return [economy.cartons.deliveryStackMetres, economy.cartons.stackMetres, Infinity].map((highest) => ({ highest, left: [...spots] }));
}

/** The first of these spots where it can stand, on low stacks first. A spot that is of no use is not tried again. */
function findPlace(state: WorldState, carton: Carton, spots: Spots, heading: number): { at: CartonPlace; on: number | null } {
  for (const { highest, left } of spots) {
    for (let spot = left[0]; spot; spot = left[0]) {
      const { x, z } = spot;
      const landing = landingOf(state, carton, { x, z, heading }, highest);
      if (typeof landing !== 'string') return { at: placeAt({ x, z, heading }, landing.y), on: landing.on };
      left.shift();
    }
  }
  throw new Error('There is no room for a carton anywhere on the pavement');
}

/** Whoever leaves puts down what they carry, as near as possible. To be called before a body is removed. */
export function putEverythingDown(c: SimContext, by: number): void {
  const { shop, bodies, player } = c.state;
  const hands = handsOf(c.state, by);
  if (!hands) return;
  const { x, z } = by ? (bodies[by] as Point) : player;
  if (hands.right?.kind === 'carton') {
    const carton = shop.cartons[hands.right.carton] as Carton;
    const around = [0.6, 1, 1.5, 2, 3].flatMap((far) =>
      Array.from({ length: 12 }, (_, i) => ({ x: x + far * exact.sin((i * Math.PI) / 6), z: z + far * exact.cos((i * Math.PI) / 6) })),
    );
    const { at, on } = findPlace(c.state, carton, spotsByHeight([...around, ...deliverySpots(shop)]), 0);
    carton.at = at;
    hands.right = null;
    c.layoutChanged('cartons');
    c.emit('carton.put', { ...facts(carton), on, by });
  }
  if (hands.left?.kind === 'cards') {
    const { count } = hands.left;
    hands.left = null;
    c.emit('cards.dropped', { count, piece: null, inside: 0, by });
  }
}

/** The weather calls this while it rains. `strength` is 1 for steady rain. */
export function soakCartons(c: SimContext, hours: number, strength = 1): void {
  for (const carton of Object.values(c.state.shop.cartons)) {
    if (carton.at.where !== 'pavement' || isSoft(carton)) continue;
    carton.wet = Math.min(1, carton.wet + (hours * strength) / economy.cartons.soakHours);
    if (isSoft(carton)) c.emit('carton.softened', { carton: carton.id });
  }
}

/* ------------------------------------------------------------------ by hand */

/** What every event about a carton tells. */
function facts({ id, product, count, at }: Carton) {
  return { carton: id, product, count, at: { ...at } };
}

/** Both hands are free, but for flat cartons under the arm. */
export function areHandsFree({ left, right }: Hands): boolean {
  return right === null && (left === null || left.kind === 'cards');
}

/** The carton or tray somebody carries. */
export function carriedBy(state: WorldState, by: number | undefined): Carton | null {
  const held = handsOf(state, by)?.right;
  return held?.kind === 'carton' ? (state.shop.cartons[held.carton] ?? null) : null;
}

/** The carton a command is about: the one given, if it can be touched, or the one in the hands. */
export function findCarton(state: WorldState, id: number | undefined, by: number | undefined): Carton | ReasonCode {
  const carried = carriedBy(state, by);
  if (id === undefined || id === carried?.id) return carried ?? 'nothing_in_hands';
  const carton = state.shop.cartons[id];
  if (!carton) return 'not_found';
  const middle = middleOf(state.shop, carton);
  if (!middle) return 'carried';
  return canReach(state, by, middle) ? carton : 'out_of_reach';
}

/** Takes it out of the world, wherever it is. */
export function removeCarton(c: SimContext, carton: Carton): void {
  delete c.state.shop.cartons[carton.id];
  const hands = carton.at.where === 'hands' ? handsOf(c.state, carton.at.by) : null;
  if (hands) hands.right = null;
  if (isLying(carton)) c.layoutChanged('cartons');
}

export const cartons: SimSystem = {
  id: 'cartons',
  part: 'goods',

  on: {
    'day.began'(c) {
      const { cages } = c.state.shop;
      const cards = Object.values(cages).reduce((sum, inside) => sum + inside, 0);
      if (cards === 0) return;
      c.state.shop.cages = {};
      const cents = cards * economy.cartons.cardCents;
      earn(c, cents, { category: 'cardboard', count: cards });
      c.emit('cages.emptied', { cards, cents });
    },
  },

  commands: {
    'carton.take'(c, { carton: id, by }) {
      const hands = handsOf(c.state, by);
      if (!hands) return refuse('not_found');
      if (!areHandsFree(hands)) return refuse('hands_full');
      const carton = findCarton(c.state, id, by);
      if (typeof carton === 'string') return refuse(carton === 'nothing_in_hands' ? 'not_found' : carton);
      if (onTopOf(c.state.shop, carton)) return refuse('something_on_top');
      const from = { ...carton.at };
      // In a rack it was in nobody's way.
      if (isLying(carton)) c.layoutChanged('cartons');
      carton.at = { where: 'hands', by: by ?? 0 };
      hands.right = { kind: 'carton', carton: carton.id };
      c.emit('carton.taken', { carton: carton.id, product: carton.product, count: carton.count, from, by: by ?? 0 });
      return DONE;
    },

    'carton.put'(c, { x, z, heading, by }) {
      const hands = handsOf(c.state, by);
      const carton = carriedBy(c.state, by);
      if (!hands || !carton) return refuse('nothing_in_hands');
      if (![x, z, heading].every(Number.isFinite)) return refuse('bad_value');
      const landing = landingOf(c.state, carton, { x, z, heading });
      if (typeof landing === 'string') return refuse(landing);
      if (!canReach(c.state, by, { x, y: landing.y, z })) return refuse('out_of_reach');
      carton.at = placeAt({ x, z, heading }, landing.y);
      hands.right = null;
      c.layoutChanged('cartons');
      c.emit('carton.put', { ...facts(carton), on: landing.on, by: by ?? 0 });
      return { ok: true, ...landing };
    },

    'carton.store'(c, { place, by }) {
      const hands = handsOf(c.state, by);
      const carton = carriedBy(c.state, by);
      if (!hands || !carton) return refuse('nothing_in_hands');
      const found = findRackPlace(c.state.shop, place);
      if (!found) return refuse('not_found');
      const { piece, level, index } = found;
      if (!canReach(c.state, by, frontOf(piece, level, index))) return refuse('out_of_reach');
      const isTaken = Object.values(c.state.shop.cartons).some(({ at }) => at.where === 'rack' && slotId(at.piece, at.level, at.index) === place);
      if (isTaken) return refuse('place_taken');
      carton.at = { where: 'rack', piece: piece.id, level, index };
      hands.right = null;
      c.emit('carton.stored', { ...facts(carton), by: by ?? 0 });
      return DONE;
    },

    'carton.open'(c, { carton: id, by }) {
      const carton = findCarton(c.state, id, by);
      if (typeof carton === 'string') return refuse(carton);
      if (carton.open) return refuse('nothing_to_do');
      if (onTopOf(c.state.shop, carton)) return refuse('something_on_top');
      carton.open = true;
      c.emit('carton.opened', { ...facts(carton), by: by ?? 0 });
      return DONE;
    },

    'carton.flatten'(c, { carton: id, by }) {
      const hands = handsOf(c.state, by);
      const carton = findCarton(c.state, id, by);
      if (!hands) return refuse('not_found');
      if (typeof carton === 'string') return refuse(carton);
      if (carton.count > 0) return refuse('not_empty');
      if (onTopOf(c.state.shop, carton)) return refuse('something_on_top');
      if (carton.at.where !== 'hands' && !areHandsFree(hands)) return refuse('hands_full');
      const cards = (hands.left?.kind === 'cards' ? hands.left.count : 0) + 1;
      if (cards > economy.cartons.cardsUnderArm) return refuse('arm_full');
      removeCarton(c, carton);
      hands.left = { kind: 'cards', count: cards };
      c.emit('carton.flattened', { carton: carton.id, product: carton.product, at: { ...carton.at }, cards, by: by ?? 0 });
      return DONE;
    },

    'cards.drop'(c, { piece: id, by }) {
      const hands = handsOf(c.state, by);
      if (hands?.left?.kind !== 'cards') return refuse('nothing_in_hands');
      const { count: held } = hands.left;
      const cage = findCage(c.state, id, by);
      if (typeof cage === 'string') return refuse(cage);

      const count = cage ? Math.min(held, cage.free) : held;
      hands.left = held > count ? { kind: 'cards', count: held - count } : null;
      let inside = 0;
      if (cage) {
        const { cages } = c.state.shop;
        inside = cages[cage.piece] = (cages[cage.piece] ?? 0) + count;
      }
      c.emit('cards.dropped', { count, piece: cage?.piece ?? null, inside, by: by ?? 0 });
      return { ok: true, count };
    },
  },
};

/** The cage to use, null for the kerb outside, or why there is none. */
function findCage(state: WorldState, id: number | undefined, by: number | undefined): { piece: number; free: number } | null | ReasonCode {
  const { shop, player, bodies } = state;
  const at: Point = by ? (bodies[by] ?? player) : player;
  const all = Object.values(shop.furniture)
    .map((piece) => ({ piece, room: furniture.get(piece.kind).cards ?? 0 }))
    .filter(({ piece, room }) => room > 0 && (id === undefined || piece.id === id));
  if (id !== undefined && all.length === 0) return 'not_found';
  const near = all
    .filter(({ piece: { x, z } }) => canReach(state, by, { x, y: 1, z }))
    .map(({ piece, room }) => ({ piece: piece.id, free: room - (shop.cages[piece.id] ?? 0), far: exact.length(piece.x - at.x, piece.z - at.z) }))
    .toSorted((a, b) => a.far - b.far);
  if (id !== undefined && near.length === 0) return 'out_of_reach';
  const cage = near.find(({ free }) => free > 0);
  if (cage) return cage;
  if (near.length > 0) return 'cage_full';
  return at.z > 0.5 || (!by && player.bot) ? null : 'no_cage';
}
