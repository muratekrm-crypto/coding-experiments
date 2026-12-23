/** How real goods fit into real furniture and cartons. Results are kept, so asking often costs nothing. */
import { pack, packCarton, slotSpace, type CartonPacking, type Packing, type Space } from '../shared/packing';
import { furniture, packages, products } from './index';
import type { FurnitureKind, PackageId, ProductId } from './types';

const slotPackings = new Map<string, Packing>();
const cartonPackings = new Map<ProductId, CartonPacking>();
const trayPackings = new Map<PackageId, CartonPacking>();

/** Inside of a tray: as much as a usual slot, so that one sweep empties a shelf. Its bottom and sides are 4 mm thick. */
const TRAY: Space = { w: 0.47, d: 0.43, h: 0.34 };
const WOOD = 0.004;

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

/** Size of a tray and every place in it for this product. The goods stand higher than its rim; `h` includes them. */
export function trayPacking(product: ProductId): CartonPacking {
  const shape = products.get(product).package;
  let packing = trayPackings.get(shape);
  if (!packing) {
    const { places, ...inside } = pack(TRAY, packages.get(shape));
    packing = {
      ...inside,
      // From the middle of the front edge to the middle of the bottom.
      places: places.map(({ x, y, z }) => ({ x, y: y + WOOD, z: z + TRAY.d / 2 })),
      w: TRAY.w + 2 * WOOD,
      d: TRAY.d + 2 * WOOD,
      h: TRAY.h + WOOD,
    };
    trayPackings.set(shape, packing);
  }
  return packing;
}
