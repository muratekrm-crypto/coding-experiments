/** Shelves as an eye sees them: where the goods of each slot are, how many stand side by side, and how tidy it looks. */
import { displays, facings as facingRules, height, order as orderRules } from '../../data/attention';
import { slotPacking } from '../../data/fitting';
import { groups, products } from '../../data/index';
import type { FurnitureKind, ProductId } from '../../data/types';
import * as exact from '../../shared/exact';
import { forward, headingOfTurn } from '../../shared/heading';
import { facingsOf, slotAt, type SlotPlace } from '../state/displays';
import type { ShopState } from '../state/shop';
import { toTurn } from '../../shared/grid';
import type { World } from './heights';

/** A slot, seen from in front. Only what stays the same while goods come and go. */
export interface Shelf {
  place: SlotPlace;
  kind: FurnitureKind;
  /** Position in the list of all of them. */
  n: number;
  /** The middle of the goods at the front edge. */
  x: number;
  y: number;
  z: number;
  /** The way the front looks, as a step of length 1. */
  outX: number;
  outZ: number;
  /** What kind of furniture it is adds to it. */
  display: number;
  /** Which side of which piece it belongs to: number × 4 + side. */
  side: number;
  /** The slots that go on beside it without a gap, itself included, from left to right. */
  row: Row;
  at: number;
}

export interface Row {
  shelves: Shelf[];
  /** What stood there when `faces` were worked out: product, count and pulled units of each slot. */
  known: (ProductId | number | null)[];
  faces: (Face | null)[];
}

/** What a slot shows at this moment. */
export interface Face {
  product: ProductId;
  /** Position of its group in the list of groups. */
  group: number;
  /** Packages side by side, with those of the same kind in the slots beside it. */
  packages: number;
  /** The two factors that follow from it. */
  facings: number;
  order: number;
}

export interface Shelves {
  all: readonly Shelf[];
  byId: ReadonlyMap<string, Shelf>;
  /** By number of the side. */
  sides: ReadonlyMap<number, readonly Shelf[]>;
  /** The boards of each side. In a line of shelves they go on beyond it. */
  boards: ReadonlyMap<number, readonly Row[]>;
}

const numberOfGroup = new Map(groups.all.map(({ id }, i) => [id, i]));
const kept = new WeakMap<object, Shelves>();

export function groupNumber(group: string): number {
  return numberOfGroup.get(group) ?? -1;
}

/** All slots of the shop. They are the same as long as no furniture moves. */
export function shelvesOf({ state: { shop }, derived: { slots } }: World): Shelves {
  let shelves = kept.get(slots);
  if (!shelves) {
    shelves = collect(shop, slots.values());
    kept.set(slots, shelves);
  }
  return shelves;
}

function collect(shop: ShopState, places: Iterable<SlotPlace>): Shelves {
  const all: Shelf[] = [];
  const byId = new Map<string, Shelf>();
  const sides = new Map<number, Shelf[]>();
  for (const place of places) {
    const { front, piece: number } = place;
    const piece = shop.furniture[number];
    if (!piece) continue;
    const out = forward(headingOfTurn(front.rot));
    const shelf: Shelf = {
      place, kind: piece.kind, n: all.length, x: front.x, y: front.y + height.goods, z: front.z, outX: out.x, outZ: out.z,
      display: displays[piece.kind] ?? 1, side: number * 4 + toTurn(front.rot - piece.rot), row: { shelves: [], known: [], faces: [] }, at: 0,
    };
    all.push(shelf);
    byId.set(place.id, shelf);
    const side = sides.get(shelf.side);
    if (side) side.push(shelf);
    else sides.set(shelf.side, [shelf]);
  }
  for (const first of all) {
    if (first.place.left !== null) continue;
    const { row } = first;
    for (let shelf: Shelf | undefined = first; shelf; shelf = shelf.place.right === null ? undefined : byId.get(shelf.place.right)) {
      shelf.row = row;
      shelf.at = row.shelves.length;
      row.shelves.push(shelf);
    }
  }
  const boards = new Map([...sides].map(([side, shelves]) => [side, [...new Set(shelves.map(({ row }) => row))]]));
  return { all, byId, sides, boards };
}

/** What stands in it now, or null if it is empty. */
export function faceOf(world: World, { row, at }: Shelf): Face | null {
  return facesIn(world, row)[at] ?? null;
}

/** The same for all slots of a row. Worked out again only if something in it has changed. */
export function facesIn({ state: { shop } }: World, row: Row): readonly (Face | null)[] {
  const { shelves, known } = row;
  let isSame = known.length > 0;
  for (let i = 0; i < shelves.length; i++) {
    const slot = slotAt(shop, (shelves[i] as Shelf).place);
    if (known[3 * i] === (slot?.product ?? null) && known[3 * i + 1] === (slot?.count ?? 0) && known[3 * i + 2] === (slot?.pulled ?? 0)) continue;
    isSame = false;
    known[3 * i] = slot?.product ?? null;
    known[3 * i + 1] = slot?.count ?? 0;
    known[3 * i + 2] = slot?.pulled ?? 0;
  }
  if (!isSame) row.faces = facesOf(shop, shelves);
  return row.faces;
}

/** What it would show with everything brought to the front. */
export function facedUp({ state: { shop } }: World, { row: { shelves }, at }: Shelf): Face | null {
  return facesOf(shop, shelves, true)[at] ?? null;
}

function facesOf(shop: ShopState, shelves: readonly Shelf[], isFacedUp = false): (Face | null)[] {
  const faces: (Face | null)[] = [];
  /** Slots with the same product beside each other are seen as one. */
  let run: Face[] = [];
  const close = () => {
    const packages = run.reduce((sum, face) => sum + face.packages, 0);
    for (const face of run) Object.assign(face, { packages, facings: facingsFactor(packages) });
    run = [];
  };
  for (const { kind, place } of shelves) {
    const slot = slotAt(shop, place);
    if (!slot?.product || slot.count === 0) {
      close();
      faces.push(null);
      continue;
    }
    const { product, count } = slot;
    const pulled = isFacedUp ? 0 : slot.pulled;
    if (run[0] && run[0].product !== product) close();
    const { columns, layers, capacity } = slotPacking(kind, place.level, product);
    const packages = facingsOf(kind, place.level, { ...slot, pulled });
    const face: Face = {
      product, group: groupNumber(products.get(product).group), packages, facings: 1,
      order: orderFactor(packages / Math.max(1, columns), pulled / Math.max(1, columns * layers), count / Math.max(1, capacity)),
    };
    run.push(face);
    faces.push(face);
  }
  close();
  return faces;
}

function facingsFactor(packages: number): number {
  const { one, doubled, most } = facingRules;
  return Math.min(most, one + doubled * exact.log2(Math.max(1, packages)));
}

/** `front`: part of the front that is filled. `rows`: how many rows are gone from it. `fill`: part of the slot that is full. */
function orderFactor(front: number, rows: number, fill: number): number {
  const { least, gaps, pulled, rows: many, scarce, full } = orderRules;
  const tidy = (1 - gaps * (1 - Math.min(1, front))) * (1 - pulled * Math.min(1, rows / many)) * (1 - scarce * (1 - Math.min(1, fill / full)));
  return least + (1 - least) * tidy;
}
