/**
 * The low printed cards that bars stand in on a shelf, one for each column. They stay as long as the slot has the product,
 * also where the front ones are sold: then one sees their floor.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { slotPacking } from '../../data/fitting';
import { packages, products } from '../../data/index';
import type { FurnitureKind, ProductId } from '../../data/types';
import type { ShopState } from '../../sim/state/shop';
import type { Solid, Solids } from '../solids/solids';
import { trayOf } from './shapes';
import type { SlotView } from './slots';

export const BAR_TRAY = 'bar_tray';
/** Metres from its lip to its back, as in art/goods/bar_tray.py. */
const DEPTH = 0.398;
/** Its lip stands so far before the first row: that is never quite straight. */
const BEFORE = 0.0065;
const BEHIND = 0.004;

interface Shown {
  product: ProductId;
  place: SlotView['place'];
  lift: number;
  cards: Solid[];
}

export interface BarTrays {
  /** Once per picture, after the slots. */
  follow(shop: ShopState, slots: ReadonlyMap<string, SlotView>): void;
  reset(): void;
  readonly count: number;
}

const isSame = (a: SlotView['place']['front'], b: SlotView['place']['front']) => a.x === b.x && a.y === b.y && a.z === b.z && a.rot === b.rot;

export function createBarTrays(prints: Solids): BarTrays {
  const all = new Map<string, Shown>();
  const UP = new Vector3(0, 1, 0);
  const [matrix, at, turn, size] = [new Matrix4(), new Vector3(), new Quaternion(), new Vector3()];

  function remove(id: string): void {
    for (const card of all.get(id)?.cards ?? []) card.remove();
    all.delete(id);
  }

  function put(id: string, view: SlotView, kind: FurnitureKind, product: ProductId): void {
    const { place, heading, lift } = view;
    const inks = trayOf(product);
    const { columns, layers, rows, places } = slotPacking(kind, place.level, product);
    const last = places[(rows - 1) * columns * layers];
    if (!inks || !last) return;
    const back = last.z - packages.get(products.get(product).package).d / 2 - BEHIND;
    const deep = BEFORE - back;
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    turn.setFromAxisAngle(UP, heading);
    size.set(1, 1, deep / DEPTH);
    const cards = [...new Set(places.map(({ x }) => x))].map((x) => {
      const z = BEFORE - deep / 2;
      at.set(place.front.x + cos * x + sin * z, place.front.y + lift, place.front.z - sin * x + cos * z);
      return prints.add(BAR_TRAY, matrix.compose(at, turn, size), { inks, shadow: false });
    });
    all.set(id, { product, place, lift, cards });
  }

  return {
    follow({ furniture }, slots) {
      if (!prints.has(BAR_TRAY)) return;
      for (const [id, { product, place, lift }] of all) {
        const view = slots.get(id);
        if (!view || view.count === 0 || view.product !== product || !isSame(view.place.front, place.front) || view.lift !== lift) remove(id);
      }
      for (const [id, view] of slots) {
        if (!view.product || view.count === 0 || all.has(id) || !trayOf(view.product)) continue;
        const piece = furniture[view.place.piece];
        if (piece) put(id, view, piece.kind, view.product);
      }
    },
    reset() {
      for (const id of all.keys()) remove(id);
    },
    get count() {
      return [...all.values()].reduce((sum, { cards }) => sum + cards.length, 0);
    },
  };
}
