/** Shops to begin with: the one Dot left, and situations for tests and pictures (src/test/presets.ts). */
import type { ShopStart } from './types';

const rooms: ShopStart['rooms'] = {
  shop: { use: 'sales', floor: 'old_boards', wall: 'paint_oat' },
  back: { use: 'storage', floor: 'old_boards', wall: 'paint_paper' },
};

/** A year of dust: a few shelves, a few tins, and the first delivery on the pavement. */
export const day1: ShopStart = {
  rooms,
  front: 'as_found',
  furniture: [
    { kind: 'dots_counter', x: 6, z: -4 },
    { kind: 'basket_stack', x: 7.75, z: -0.75, rot: 3 },
    {
      kind: 'wall_shelf', x: 1.5, z: -5.75,
      goods: {
        '0:0': ['fennimore_breakfast_tea', 8],
        '2:0': ['osk_sweetcorn', 4],
        '3:0': ['osk_garden_peas', 9, 3],
        '3:1': ['osk_chopped_tomatoes', 6],
      },
    },
    { kind: 'wall_shelf', x: 2.5, z: -5.75, goods: { '1:0': ['bramble_end_plum_jam', 7], '2:0': ['millrace_sugar', 5] } },
    { kind: 'wall_shelf', x: 0.25, z: -3.5, rot: 1 },
    { kind: 'low_aisle_shelf', x: 3, z: -3, rot: 1 },
    { kind: 'storage_rack', x: 5, z: -9.25 },
    { kind: 'pendant_lamp', x: 1.75, z: -3.25 },
    { kind: 'pendant_lamp', x: 5.75, z: -2.25 },
    { kind: 'pendant_lamp', x: 4.25, z: -7.75 },
  ],
  cartons: [
    { product: 'osk_garden_peas', x: 5.2, z: 1 },
    { product: 'osk_chopped_tomatoes', x: 5.2, z: 1, y: 0.282, heading: 0.12 },
    { product: 'kettleby_butter_biscuits', x: 4.2, z: 1.1, heading: -0.15 },
    { product: 'osk_sweetcorn', rack: 6, level: 0, index: 0 },
    { product: 'bramble_end_plum_jam', rack: 6, level: 1, index: 1, count: 5, open: true },
  ],
};

/** One stocked aisle between low shelves, two shelves on the wall, the counter and a filled rack. */
export const slice: ShopStart = {
  rooms,
  front: 'as_found',
  furniture: [
    { kind: 'dots_counter', x: 6, z: -4 },
    { kind: 'basket_stack', x: 7.75, z: -0.75, rot: 3 },
    {
      kind: 'wall_shelf', x: 1.5, z: -5.75,
      goods: {
        '0:0': ['millrace_sugar', 16], '0:1': ['millrace_sugar', 12, 4],
        '1:0': ['fennimore_breakfast_tea', 18], '1:1': ['fennimore_breakfast_tea', 24],
        '2:0': ['kettleby_butter_biscuits', 15], '2:1': ['kettleby_butter_biscuits', 9, 5],
        '3:0': ['bramble_end_plum_jam', 40], '3:1': ['bramble_end_plum_jam', 22],
        '4:0': ['osk_butter_beans', 20],
      },
    },
    {
      kind: 'wall_shelf', x: 2.5, z: -5.75,
      goods: {
        '1:0': ['osk_chopped_tomatoes', 40], '1:1': ['osk_chopped_tomatoes', 33, 7],
        '2:0': ['osk_garden_peas', 28, 12], '2:1': ['osk_garden_peas', 40],
        '3:0': ['osk_sweetcorn', 31], '3:1': ['osk_sweetcorn', 12, 2],
      },
    },
    {
      kind: 'low_aisle_shelf', x: 2, z: -1.5, rot: 1,
      goods: {
        '0:0': ['osk_garden_peas', 40], '0:1': ['osk_garden_peas', 25, 3],
        '1:0': ['osk_sweetcorn', 36], '1:1': ['osk_chopped_tomatoes', 40],
        '2:0': ['osk_butter_beans', 17, 1], '2:1': ['osk_butter_beans', 40],
        '4:0': ['fennimore_breakfast_tea', 12], '5:1': ['kettleby_butter_biscuits', 6],
      },
    },
    {
      kind: 'low_aisle_shelf', x: 2, z: -2.5, rot: 1,
      goods: {
        '0:0': ['millrace_sugar', 16], '0:1': ['millrace_sugar', 16],
        '1:0': ['bramble_end_plum_jam', 34, 6], '1:1': ['bramble_end_plum_jam', 40],
        '2:0': ['kettleby_butter_biscuits', 15], '2:1': ['fennimore_breakfast_tea', 30],
      },
    },
    {
      kind: 'low_aisle_shelf', x: 2, z: -3.5, rot: 1,
      goods: { '1:0': ['fennimore_breakfast_tea', 21, 3], '2:0': ['osk_garden_peas', 14, 2] },
    },
    { kind: 'aisle_end', x: 2, z: -0.75, goods: { '1:0': ['kettleby_butter_biscuits', 15], '1:1': ['kettleby_butter_biscuits', 15], '2:0': ['bramble_end_plum_jam', 30] } },
    { kind: 'storage_rack', x: 5, z: -9.25 },
    { kind: 'pendant_lamp', x: 3.25, z: -1.75 },
    { kind: 'pendant_lamp', x: 3.25, z: -4.25 },
    { kind: 'pendant_lamp', x: 6.25, z: -2.25 },
    { kind: 'pendant_lamp', x: 4.25, z: -7.75, on: false },
  ],
  cartons: [
    { product: 'osk_garden_peas', x: 3.1, z: -2.6, open: true, count: 7 },
    { product: 'osk_garden_peas', rack: 8, level: 0, index: 0 },
    { product: 'osk_sweetcorn', rack: 8, level: 0, index: 1 },
    { product: 'osk_chopped_tomatoes', rack: 8, level: 1, index: 0 },
    { product: 'osk_butter_beans', rack: 8, level: 1, index: 1 },
    { product: 'fennimore_breakfast_tea', rack: 8, level: 2, index: 0 },
    { product: 'kettleby_butter_biscuits', rack: 8, level: 2, index: 1 },
    { product: 'millrace_sugar', x: 0.6, z: -7.1, heading: 0.1 },
    { product: 'bramble_end_plum_jam', x: 1.6, z: -7.1, heading: -0.05 },
    { product: 'bramble_end_plum_jam', x: 1.6, z: -7.1, y: 0.312, heading: 0.1 },
  ],
};
