/** Rooms, furniture and cartons. This file sets the shop up; the rules for changing it join it here. */
import { slotPacking } from '../../data/fitting';
import { furniture, products } from '../../data/index';
import { wallBlocks, type Block } from '../../data/plot';
import { day1 } from '../../data/starts';
import type { FurnitureKind, Ink, ShopStart, StartCarton } from '../../data/types';
import type { Placed } from '../../shared/grid';
import type { Carton, CartonPlace, Piece, ShopState } from '../state/shop';
import type { SimContext, SimSystem } from '../types';

declare module '../types' {
  interface WorldState {
    shop: ShopState;
  }
  interface NewGame {
    /** The shop one begins with; as Dot left it unless given. */
    shop?: ShopStart;
  }
  interface Derived {
    /** The solid parts of all walls, for the rooms that belong to us now. */
    readonly walls: Block[];
  }
}

/** A new piece with empty slots, in its usual colours unless others are given. */
export function createPiece(id: number, kind: FurnitureKind, at: Placed, colours?: Ink[]): Piece {
  const spec = furniture.get(kind);
  return {
    id,
    kind,
    x: at.x,
    z: at.z,
    rot: at.rot,
    colours: colours ?? (spec.colours ?? []).map(({ inks }) => inks[0] as Ink),
    on: true,
    slots: (spec.levels ?? []).map(({ slots = 0 }) =>
      Array.from({ length: slots }, () => ({ product: null, count: 0, pulled: 0, batches: [] })),
    ),
  };
}

export const shop: SimSystem = {
  id: 'shop',
  part: 'goods',

  init(c, { shop: start = day1 }) {
    c.state.shop = { rooms: { ...start.rooms }, front: start.front, furniture: {}, cartons: {} };
    const { furniture: pieces, cartons } = c.state.shop;
    const numbers = start.furniture.map(({ kind, x, z, rot = 0, colours, on = true, goods = {} }) => {
      const piece = createPiece(c.newId(), kind, { x, z, rot }, colours);
      piece.on = on;
      for (const [place, [product, count, pulled = 0]] of Object.entries(goods)) {
        const [level = 0, index = 0] = place.split(':').map(Number);
        const slot = piece.slots[level]?.[index];
        if (!slot || count + pulled > slotPacking(kind, level, product).capacity) {
          throw new Error(`${count} ${product} do not fit into slot ${place} of ${kind}`);
        }
        Object.assign(slot, { product, count, pulled, batches: batchesOf(c, product, count) });
      }
      pieces[piece.id] = piece;
      return piece.id;
    });
    for (const carton of start.cartons) {
      const { product, count = products.get(product).carton, open = false } = carton;
      const id = c.newId();
      const at = placeOf(carton, numbers);
      cartons[id] = { id, product, count, best: bestBefore(c, product), open, flat: false, wet: 0, at } satisfies Carton;
    }
  },

  derive: {
    walls: (state) => wallBlocks((room) => room in state.shop.rooms),
  },
};

function placeOf(carton: StartCarton, numbers: number[]): CartonPlace {
  if ('rack' in carton) {
    const piece = numbers[carton.rack];
    if (piece === undefined) throw new Error(`A carton of ${carton.product} lies in a rack that does not exist`);
    return { where: 'rack', piece, level: carton.level, index: carton.index };
  }
  const { x, z, y = 0, heading = 0 } = carton;
  return { where: z > 0.5 ? 'pavement' : 'floor', x, y, z, heading };
}

/** Last day on which goods that arrive today are good. */
function bestBefore(c: SimContext, product: string): number | null {
  const { keeps } = products.get(product);
  return keeps === null ? null : c.state.clock.day + keeps;
}

function batchesOf(c: SimContext, product: string, count: number) {
  const best = bestBefore(c, product);
  return best === null || count === 0 ? [] : [{ count, best }];
}
