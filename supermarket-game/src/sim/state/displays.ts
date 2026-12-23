/** What people see as one thing: neighbouring slots with the same product, also across two shelves side by side. */
import { slotPacking } from '../../data/fitting';
import { furniture } from '../../data/index';
import type { FurnitureKind, ProductId } from '../../data/types';
import { toLocal } from '../../shared/grid';
import type { Derived, WorldState } from '../types';
import { frontOf, slotId, type ShopState, type Slot, type Spot } from './shop';

/** Every slot of the shop with its place. Only what does not change while goods come and go. */
export interface SlotPlace {
  id: string;
  piece: number;
  level: number;
  index: number;
  /** The middle of its front edge. */
  front: Spot;
  /** Metres from its left to its right end. */
  w: number;
  /** The slots that go on without a gap, for whoever stands in front of it. */
  left: string | null;
  right: string | null;
}

export type SlotPlaces = ReadonlyMap<string, Readonly<SlotPlace>>;

export interface Display {
  product: ProductId;
  /** From left to right. */
  slots: string[];
  /** Packages side by side that one sees from the front. */
  facings: number;
  count: number;
}

/** Metres between two boards that still look like one. */
const SEAM = 0.1;

export function placesOfSlots(shop: ShopState): SlotPlaces {
  const places = new Map<string, SlotPlace>();
  // Slots in one line: the same direction, height and distance from the wall.
  const rows = new Map<string, { place: SlotPlace; along: number }[]>();
  for (const piece of Object.values(shop.furniture)) {
    piece.slots.forEach((level, l) => {
      const w = (furniture.get(piece.kind).levels?.[l]?.w ?? 0) / Math.max(1, level.length);
      level.forEach((_, index) => {
        const front = frontOf(piece, l, index);
        const place: SlotPlace = { id: slotId(piece.id, l, index), piece: piece.id, level: l, index, front, w, left: null, right: null };
        places.set(place.id, place);
        const { x, z } = toLocal(front, { x: 0, z: 0, rot: front.rot });
        const row = [front.rot, Math.round(front.y * 50), Math.round(z * 50)].join(':');
        const known = rows.get(row);
        if (known) known.push({ place, along: x });
        else rows.set(row, [{ place, along: x }]);
      });
    });
  }
  for (const row of rows.values()) {
    row.sort((a, b) => a.along - b.along);
    row.forEach(({ place, along }, i) => {
      const next = row[i + 1];
      if (!next || next.along - next.place.w / 2 - (along + place.w / 2) > SEAM) return;
      place.right = next.place.id;
      next.place.left = place.id;
    });
  }
  return places;
}

/** What stands in it now. */
export function slotAt(shop: ShopState, { piece, level, index }: SlotPlace): Slot | null {
  return shop.furniture[piece]?.slots[level]?.[index] ?? null;
}

/** Packages side by side that one still sees in front, whatever has been taken from them. */
export function facingsOf(kind: FurnitureKind, level: number, { product, count, pulled }: Slot): number {
  if (!product || count === 0) return 0;
  const { columns, layers } = slotPacking(kind, level, product);
  return Math.min(columns, Math.floor((pulled + count - 1) / layers) - Math.floor(pulled / layers) + 1);
}

/** All displays that hold goods. */
export function displaysOf({ shop }: Pick<WorldState, 'shop'>, { slots: places }: Pick<Derived, 'slots'>): Display[] {
  const displays: Display[] = [];
  for (const place of places.values()) {
    const product = goodsAt(shop, place);
    if (product && goodsAt(shop, neighbour(places, place, 'left')) !== product) displays.push(gather(shop, places, place, product));
  }
  return displays;
}

/** The display a slot belongs to, or null if it is empty. */
export function displayAt({ shop }: Pick<WorldState, 'shop'>, { slots: places }: Pick<Derived, 'slots'>, id: string): Display | null {
  let first = places.get(id);
  const product = first && goodsAt(shop, first);
  if (!first || !product) return null;
  for (let left = neighbour(places, first, 'left'); left && goodsAt(shop, left) === product; left = neighbour(places, left, 'left')) first = left;
  return gather(shop, places, first, product);
}

/** Everything from here to the right that holds the same. */
function gather(shop: ShopState, places: SlotPlaces, first: SlotPlace, product: ProductId): Display {
  const display: Display = { product, slots: [], facings: 0, count: 0 };
  for (let place: SlotPlace | undefined = first; place && goodsAt(shop, place) === product; place = neighbour(places, place, 'right')) {
    const slot = slotAt(shop, place);
    const piece = shop.furniture[place.piece];
    if (!slot || !piece) break;
    display.slots.push(place.id);
    display.facings += facingsOf(piece.kind, place.level, slot);
    display.count += slot.count;
  }
  return display;
}

function neighbour(places: SlotPlaces, place: SlotPlace, side: 'left' | 'right'): SlotPlace | undefined {
  const id = place[side];
  return id === null ? undefined : places.get(id);
}

function goodsAt(shop: ShopState, place: SlotPlace | undefined): ProductId | null {
  const slot = place && slotAt(shop, place);
  return slot && slot.count > 0 ? slot.product : null;
}
