/** How real goods fit into real furniture and cartons. Results are kept, so asking often costs nothing. */
import { pack, packCarton, slotSpace, type CartonPacking, type Packing } from '../shared/packing';
import { furniture, packages, products } from './index';
import type { FurnitureKind, ProductId } from './types';

const slotPackings = new Map<string, Packing>();
const cartonPackings = new Map<ProductId, CartonPacking>();

/** Columns, rows, capacity and every place for a product in a slot of this level. */
export function slotPacking(kind: FurnitureKind, level: number, product: ProductId): Packing {
  const shape = products.get(product).package;
  const key = `${kind}:${level}:${shape}`;
  let packing = slotPackings.get(key);
  if (!packing) {
    const board = furniture.get(kind).levels?.[level];
    if (!board?.slots) throw new Error(`Level ${level} of ${kind} has no slots`);
    packing = pack(slotSpace(board), packages.get(shape));
    slotPackings.set(key, packing);
  }
  return packing;
}

/** Size of the product's carton and every place in it. */
export function cartonPacking(product: ProductId): CartonPacking {
  let packing = cartonPackings.get(product);
  if (!packing) {
    const { package: shape, carton } = products.get(product);
    packing = packCarton(packages.get(shape), carton);
    cartonPackings.set(product, packing);
  }
  return packing;
}
