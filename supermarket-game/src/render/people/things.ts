/** What hands have to know about goods: how big they are, how they stand on a shelf, and where one takes hold of them. No three.js here. */
import { slotPacking } from '../../data/fitting';
import { furniture as specs, packages, products } from '../../data/index';
import { tillRules } from '../../data/tills';
import { takenPlaces } from '../../shared/packing';
import { toLocal, toTurn, toWorld } from '../../shared/grid';
import { frontOf, unitAt, type ShopState } from '../../sim/state/shop';
import { standAt } from '../../sim/state/tills';
import type { WorldState } from '../../sim/types';
import type { Point } from './acts';
import type { Size } from './contents';

/** One package that stands somewhere. */
export interface Thing extends Size {
  /** Radians: where its front looks. */
  turn: number;
  /** Metres of air between it and the next board. */
  free: number;
}

/** What nobody knows better about is as big as a tin. */
export const ORDINARY: Size = { w: 0.08, h: 0.11, d: 0.08 };
/** Metres: from the floor of a shelf to the middle of a hand, and how high up a tall thing is held. */
const LOWEST = 0.045;
const HIGHEST = 0.15;
/** A hand closes round what is narrower than this; of anything wider it takes the edge. */
const ROUND = 0.115;
/** So far from the edge, and from the front, is the middle of the grip. */
const EDGE = 0.04;
const DEEP = 0.045;
/** Metres in which a point belongs to a unit. */
const NEAR = 0.06;

export function sizeOf(product: string): Size {
  return products.has(product) ? packages.get(products.get(product).package) : ORDINARY;
}

/** The unit in front of a slot whose place on the board this point is, or null if none stands there. */
export function thingAt({ furniture }: ShopState, { x, y, z }: Point): Thing | null {
  for (const piece of Object.values(furniture)) {
    if (Math.hypot(piece.x - x, piece.z - z) > 1.6) continue;
    for (const [level, row] of piece.slots.entries()) {
      for (const [index, { product, count, pulled }] of row.entries()) {
        if (!product) continue;
        const front = frontOf(piece, level, index);
        if (y < front.y - NEAR || Math.hypot(front.x - x, front.z - z) > 0.7) continue;
        const packing = slotPacking(piece.kind, level, product);
        // Full or empty, the place is the same: a thing that is put back goes where the next one would stand.
        for (const number of [takenPlaces(packing, pulled, Math.max(1, count))[0], Math.max(0, pulled - 1), 0]) {
          const place = number === undefined ? undefined : packing.places[number];
          if (!place) continue;
          const at = unitAt(front, place);
          if (Math.hypot(at.x - x, at.y - y, at.z - z) < NEAR) return { ...packages.get(products.get(product).package), turn: (front.rot * Math.PI) / 2, free: Math.max(0, (specs.get(piece.kind).levels?.[level]?.h ?? 1) - place.y - packages.get(products.get(product).package).h) };
        }
      }
    }
  }
  return null;
}

/** The edge of a counter, for somebody who unpacks there. */
export interface Counter {
  /** How high it is, and metres from a place in the room to the wood. */
  top: number;
  gap(x: number, z: number): number;
  /** Away from the wood. */
  out: Readonly<{ x: number; z: number }>;
  /** Where a basket has room meanwhile, and how it is turned. */
  basket: Readonly<{ x: number; y: number; z: number; turn: number }>;
  /** This is the place of whoever is served. */
  isFirst: boolean;
}

/** The counter in front of whoever stands here to unpack, or null. */
export function counterAt({ shop: { furniture }, tills }: Pick<WorldState, 'shop' | 'tills'>, { x, z }: { x: number; z: number }): Counter | null {
  for (const id of Object.keys(tills)) {
    const piece = furniture[Number(id)];
    const spec = piece && specs.get(piece.kind);
    if (!piece || !spec?.till) continue;
    const [first, second] = (['customer', 'queue'] as const).map((place) => {
      const post = standAt(piece, place);
      return Math.hypot(post.x - x, post.z - z);
    }) as [number, number];
    if (Math.min(first, second) > tillRules.reach.customer) continue;
    const basket = spec.till.baskets[first < second ? 'customer' : 'queue'];
    const { x: outX, z: outZ } = toWorld({ x: 0, z: 1 }, { x: 0, z: 0, rot: piece.rot });
    return {
      top: spec.till.tray.y,
      gap: (atX, atZ) => toLocal({ x: atX, z: atZ }, piece).z - spec.d / 2,
      out: { x: outX, z: outZ },
      isFirst: first < second,
      basket: { ...toWorld(basket, piece), y: basket.y, turn: (toTurn(piece.rot) * Math.PI) / 2 },
    };
  }
  return null;
}

/** The middle of the grip of a right hand that comes from the front, seen from the middle of the underside of the package. */
export function gripOn({ w, h, d }: Size): Point {
  return { x: w <= ROUND ? 0 : w / 2 - EDGE, y: Math.min(h * 0.9, Math.max(LOWEST, Math.min(HIGHEST, h * 0.5))), z: d / 2 - Math.min(d / 2, DEEP) };
}

/** How far the fingers close round it: 0 is flat, 1 a fist. */
export function closedOn({ w, d }: Size): number {
  const thick = w <= ROUND ? w : Math.min(d, ROUND);
  return Math.min(0.85, Math.max(0.3, 0.98 - thick * 5.6));
}
