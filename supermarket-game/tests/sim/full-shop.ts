/** All rooms, as many shelves as let people pass: aisles of 1.5 m, some of 1 m, one gap of half a metre, two tills. */
import type { FurnitureKind, RoomId, ShopStart, StartPiece, StartRoom } from '../../src/data/types';
import type { Turn } from '../../src/shared/grid';

const sales = { use: 'sales', floor: 'old_boards', wall: 'paint_oat' } as const;
const storage = { use: 'storage', floor: 'old_boards', wall: 'paint_paper' } as const;

/** Pieces side by side: from the first one on in steps along x or z. */
function row(kind: FurnitureKind, x: number, z: number, count: number, rot: Turn, step: [number, number]): StartPiece[] {
  return Array.from({ length: count }, (_, i) => ({ kind, x: x + i * step[0], z: z + i * step[1], rot }));
}

const AISLE = 'low_aisle_shelf';
const WALL = 'wall_shelf';

export const fullShop: ShopStart = {
  rooms: {
    shop: sales, back: storage, tailor: sales, workroom: sales, yard: sales, terrace: { use: 'sales', floor: null, wall: null },
    corner: sales, cornerback: sales, loft: sales, bay: storage, shed: sales, cold: storage,
  } satisfies Record<RoomId, StartRoom>,
  front: 'as_found',
  furniture: [
    // Shop
    { kind: 'dots_counter', x: 6.25, z: -4 },
    { kind: 'basket_stack', x: 7.75, z: -0.75, rot: 3 },
    ...row(WALL, 0.5, -5.75, 5, 0, [1, 0]),
    ...row(WALL, 0.25, -4.5, 4, 1, [0, 1]),
    ...row(AISLE, 2.5, -3.5, 3, 1, [0, 1]),
    // Tailor's: 1.5 m, 1 m, 1.5 m
    { kind: WALL, x: 9, z: -5.75 },
    { kind: WALL, x: 14, z: -5.75 },
    ...row(AISLE, 10.5, -3.5, 3, 1, [0, 1]),
    ...row(AISLE, 12.5, -3.5, 3, 1, [0, 1]),
    // Workroom
    ...row(AISLE, 10.5, -9, 3, 0, [1, 0]),
    // Yard: 1.5 m, 1.5 m, 1 m, 1 m
    ...row(AISLE, 2, -13, 2, 1, [0, 1]),
    ...row(AISLE, 4.5, -13, 2, 1, [0, 1]),
    ...row(AISLE, 6.5, -13, 2, 1, [0, 1]),
    // Corner house, with the second till
    { kind: 'dots_counter', x: 17.75, z: -1.5 },
    ...row(AISLE, 17.5, -4, 3, 0, [1, 0]),
    ...row(AISLE, 18, -10, 3, 1, [0, 1]),
    ...row(WALL, 20.75, -10.5, 4, 3, [0, 1]),
    // Loft
    ...row(AISLE, 10.5, -14.5, 3, 0, [1, 0]),
    // Shed: 1 m aisles, and half a metre between the shelves and the wall on the right
    ...row(AISLE, 17, -13.5, 4, 0, [1, 0]),
    ...row(AISLE, 17, -15.5, 4, 0, [1, 0]),
    // Storage and pavement
    { kind: 'storage_rack', x: 5, z: -9.25 },
    { kind: 'storage_rack', x: 3.5, z: -19.25 },
    { kind: 'storage_rack', x: 11.5, z: -21.25 },
    { kind: AISLE, x: 2.5, z: 1.5 },
    { kind: AISLE, x: 12, z: 1.5 },
    { kind: 'pendant_lamp', x: 3.25, z: -1.75 },
  ],
  cartons: [
    { product: 'osk_garden_peas', x: 9.4, z: -2.6, open: true, count: 7 },
    { product: 'osk_sweetcorn', x: 1.4, z: -12.2 },
    { product: 'osk_sweetcorn', x: 5.6, z: -12.6, heading: 0.4 },
    { product: 'millrace_sugar', x: 4.6, z: 1.1 },
  ],
};
