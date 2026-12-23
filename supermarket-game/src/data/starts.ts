/** Shops to begin with: the one Dot left, and situations for tests and pictures (src/test/presets.ts). */
import type { ShopStart, StartPiece } from './types';

const rooms: ShopStart['rooms'] = {
  shop: { use: 'sales', floor: 'old_boards', wall: 'paint_oat' },
  back: { use: 'storage', floor: 'old_boards', wall: 'paint_paper' },
};

/** Dot bought one drum of mint for everything that is made of wood, and it lasted forty-one years. */
const paintedByDot = (pieces: StartPiece[]): StartPiece[] => pieces.map((piece) => (piece.kind.includes('shelf') || piece.kind === 'aisle_end' ? { colours: ['mint', 'oak'], ...piece } : piece));

/** A year of dust: a few shelves, a few tins, some cartons in the back room, and the first delivery on the pavement. */
export const day1: ShopStart = {
  rooms,
  front: 'as_found',
  furniture: paintedByDot([
    { kind: 'dots_counter', x: 6.25, z: -4 },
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
    { kind: 'wall_clock', x: 5.75, z: -5.75 },
  ]),
  cartons: [
    { product: 'osk_garden_peas', x: 5.2, z: 1 },
    { product: 'osk_chopped_tomatoes', x: 5.2, z: 1, y: 0.282, heading: 0.12 },
    { product: 'kettleby_butter_biscuits', x: 4.2, z: 1.1, heading: -0.15 },
    { product: 'osk_sweetcorn', rack: 6, level: 0, index: 0 },
    { product: 'bramble_end_plum_jam', rack: 6, level: 1, index: 1, count: 5, open: true },
    { product: 'osk_butter_beans', x: 2.2, z: -9.2, heading: 0.08 },
    { product: 'fennimore_breakfast_tea', x: 2.8, z: -9.1, heading: -0.3, count: 0, open: true },
  ],
};

/** One stocked aisle between low shelves, two shelves on the wall, the counter, a filled rack and an empty carton. */
export const slice: ShopStart = {
  rooms,
  front: 'as_found',
  furniture: paintedByDot([
    { kind: 'dots_counter', x: 6.25, z: -4 },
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
      kind: 'low_aisle_shelf', x: 2, z: -2, rot: 1,
      goods: {
        '0:0': ['osk_garden_peas', 40], '0:1': ['osk_garden_peas', 25, 3],
        '1:0': ['osk_sweetcorn', 36], '1:1': ['osk_chopped_tomatoes', 40],
        '2:0': ['osk_butter_beans', 17, 1], '2:1': ['osk_butter_beans', 40],
        '4:0': ['fennimore_breakfast_tea', 12], '5:1': ['kettleby_butter_biscuits', 6],
      },
    },
    {
      kind: 'low_aisle_shelf', x: 2, z: -3, rot: 1,
      goods: {
        '0:0': ['millrace_sugar', 16], '0:1': ['millrace_sugar', 16],
        '1:0': ['bramble_end_plum_jam', 34, 6], '1:1': ['bramble_end_plum_jam', 40],
        '2:0': ['kettleby_butter_biscuits', 15], '2:1': ['fennimore_breakfast_tea', 30],
      },
    },
    {
      kind: 'low_aisle_shelf', x: 2, z: -4, rot: 1,
      goods: { '1:0': ['fennimore_breakfast_tea', 21, 3], '2:0': ['osk_garden_peas', 14, 2] },
    },
    { kind: 'aisle_end', x: 2, z: -1.25, goods: { '1:0': ['kettleby_butter_biscuits', 15], '1:1': ['kettleby_butter_biscuits', 15], '2:0': ['bramble_end_plum_jam', 30] } },
    { kind: 'storage_rack', x: 5, z: -9.25 },
    { kind: 'pendant_lamp', x: 3.25, z: -1.75 },
    { kind: 'pendant_lamp', x: 3.25, z: -4.25 },
    { kind: 'pendant_lamp', x: 6.25, z: -2.25 },
    { kind: 'pendant_lamp', x: 4.25, z: -7.75, on: false },
    { kind: 'cardboard_cage', x: 6.5, z: -9.25 },
    { kind: 'wall_clock', x: 5.75, z: -5.75 },
    { kind: 'department_sign', x: 3.5, z: -3.25 },
  ]),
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
    { product: 'osk_sweetcorn', x: 3.6, z: -7.1, heading: 0.5, count: 0, open: true },
  ],
};

/** The twelfth morning: forty products of nine lines, a full shop, a delivery on the pavement. */
export const week2: ShopStart = {
  rooms,
  front: 'as_found',
  furniture: paintedByDot([
    { kind: 'dots_counter', x: 6.25, z: -4 },
    { kind: 'basket_stack', x: 7.75, z: -0.75, rot: 3 },
    {
      kind: 'wall_shelf', x: 0.5, z: -5.75,
      goods: {
        '0:0': ['osk_garden_peas', 37, 3], '0:1': ['osk_garden_peas', 36],
        '1:0': ['osk_sweetcorn', 34, 6], '1:1': ['osk_sweetcorn', 17, 3],
        '2:0': ['osk_chopped_tomatoes', 27, 4], '2:1': ['osk_chopped_tomatoes', 24],
        '3:0': ['osk_butter_beans', 34, 5], '3:1': ['osk_butter_beans', 34],
        '4:0': ['ladle_and_co_tomato_soup', 25, 1], '4:1': ['ladle_and_co_pea_soup', 21, 5],
      },
    },
    {
      kind: 'wall_shelf', x: 1.5, z: -5.75,
      goods: {
        '0:0': ['millrace_sugar', 7], '0:1': ['millrace_sugar', 3],
        '1:0': ['millrace_plain_flour', 15, 1], '1:1': ['millrace_plain_flour', 7],
        '2:0': ['fennimore_breakfast_tea', 27], '2:1': ['fennimore_breakfast_tea', 5, 9],
        '3:0': ['bramble_end_plum_jam', 33], '3:1': ['bramble_end_marmalade', 14],
        '4:0': ['bramble_end_honey', 57, 3], '4:1': ['bramble_end_honey', 0],
      },
    },
    {
      kind: 'wall_shelf', x: 2.5, z: -5.75,
      goods: {
        '0:0': ['hoppers_puffed_wheat', 5, 2], '0:1': ['hoppers_corn_crunch', 8, 2],
        '1:0': ['hoppers_corn_crunch', 9, 1], '1:1': ['hoppers_puffed_wheat', 7, 2],
        '2:0': ['brasko_ground_coffee', 13], '2:1': ['brasko_ground_coffee', 13],
        '3:0': ['brasko_drinking_cocoa', 16, 4], '3:1': ['brasko_drinking_cocoa', 4, 7],
        '4:0': ['millrace_rolled_oats', 7, 3], '4:1': ['millrace_rolled_oats', 10],
      },
    },
    {
      kind: 'wall_shelf', x: 3.5, z: -5.75,
      goods: {
        '0:0': ['millrace_sea_salt', 20], '0:1': ['millrace_baking_powder', 21, 5],
        '1:0': ['tidewell_tuna_chunks', 32, 8], '1:1': ['tidewell_tuna_chunks', 31, 1],
        '2:0': ['tidewell_sardines_in_oil', 41, 7], '2:1': ['tidewell_mackerel_in_tomato', 48],
        '3:0': ['ladle_and_co_brown_sauce', 19, 1], '3:1': ['ladle_and_co_mustard', 39],
        '4:0': ['ladle_and_co_tomato_soup', 30, 1],
      },
    },
    {
      kind: 'wall_shelf', x: 4.5, z: -5.75,
      goods: {
        '0:0': ['kettleby_ginger_snaps', 10], '0:1': ['kettleby_ginger_snaps', 8, 3],
        '1:0': ['kettleby_butter_biscuits', 6, 1], '1:1': ['kettleby_butter_biscuits', 6],
        '2:0': ['kettleby_jam_rings', 13, 2], '2:1': ['kettleby_chocolate_fingers', 15],
        '3:0': ['kettleby_cream_wafers', 25], '3:1': ['kettleby_shortbread_tin', 6],
        '4:0': ['kettleby_shortbread_tin', 10],
      },
    },
    {
      kind: 'wall_shelf', x: 0.25, z: -1.5, rot: 1,
      goods: {
        '0:0': ['crackle_and_daughters_salted_crisps', 4], '0:1': ['crackle_and_daughters_salted_crisps', 4, 2],
        '1:0': ['crackle_and_daughters_vinegar_crisps', 4, 1], '1:1': ['crackle_and_daughters_paprika_twists', 3, 1],
        '2:0': ['crackle_and_daughters_popcorn', 8], '2:1': ['crackle_and_daughters_roasted_peanuts', 10],
        '3:0': ['crackle_and_daughters_paprika_twists', 5, 1], '3:1': ['crackle_and_daughters_salted_crisps', 8],
      },
    },
    {
      kind: 'wall_shelf', x: 0.25, z: -2.5, rot: 1,
      goods: {
        '0:0': ['perlman_nut_bar', 26, 9], '0:1': ['perlman_wafer_bar', 44],
        '1:0': ['perlman_milk_chocolate', 9, 14], '1:1': ['perlman_milk_chocolate', 54],
        '2:0': ['perlman_dark_chocolate', 54], '2:1': ['perlman_nut_bar', 54],
        '3:0': ['perlman_wafer_bar', 22, 1], '3:1': ['perlman_caramel_chews', 37],
      },
    },
    {
      kind: 'wall_shelf', x: 0.25, z: -3.5, rot: 1,
      goods: {
        '0:0': ['ladle_and_co_pea_soup', 32], '0:1': ['ladle_and_co_pea_soup', 23],
        '1:0': ['ladle_and_co_tomato_soup', 29], '1:1': ['ladle_and_co_tomato_soup', 29],
        '2:0': ['osk_garden_peas', 6, 14], '2:1': ['osk_chopped_tomatoes', 31],
        '3:0': ['osk_butter_beans', 0], '3:1': ['osk_sweetcorn', 17, 7],
      },
    },
    {
      kind: 'wall_shelf', x: 7.75, z: -2, rot: 3,
      goods: {
        '0:0': ['crackle_and_daughters_salted_crisps', 4], '0:1': ['crackle_and_daughters_paprika_twists', 5, 2],
        '1:0': ['perlman_caramel_chews', 26], '1:1': ['perlman_wafer_bar', 26],
        '2:0': ['perlman_milk_chocolate', 50], '2:1': ['perlman_dark_chocolate', 34, 4],
        '3:0': ['kettleby_cream_wafers', 14, 3], '3:1': ['crackle_and_daughters_roasted_peanuts', 16, 5],
      },
    },
    {
      kind: 'low_aisle_shelf', x: 2, z: -2, rot: 1,
      goods: {
        '0:0': ['kettleby_butter_biscuits', 15], '0:1': ['kettleby_jam_rings', 10, 2],
        '1:0': ['kettleby_ginger_snaps', 9], '1:1': ['kettleby_ginger_snaps', 5, 3],
        '2:0': ['kettleby_chocolate_fingers', 11, 3], '2:1': ['kettleby_cream_wafers', 17],
        '3:0': ['crackle_and_daughters_salted_crisps', 8], '3:1': ['crackle_and_daughters_vinegar_crisps', 4],
        '4:0': ['crackle_and_daughters_paprika_twists', 7, 1], '4:1': ['crackle_and_daughters_popcorn', 5],
        '5:0': ['perlman_milk_chocolate', 53], '5:1': ['perlman_dark_chocolate', 45, 7],
      },
    },
    {
      kind: 'low_aisle_shelf', x: 2, z: -3, rot: 1,
      goods: {
        '0:0': ['millrace_sugar', 16], '0:1': ['millrace_sugar', 16],
        '1:0': ['millrace_plain_flour', 12, 4], '1:1': ['millrace_rolled_oats', 12, 3],
        '2:0': ['fennimore_breakfast_tea', 35], '2:1': ['fennimore_breakfast_tea', 25],
        '3:0': ['perlman_nut_bar', 46], '3:1': ['perlman_nut_bar', 41],
        '4:0': ['perlman_wafer_bar', 24], '4:1': ['perlman_caramel_chews', 54],
        '5:0': ['perlman_milk_chocolate', 46, 8], '5:1': ['perlman_milk_chocolate', 0],
      },
    },
    {
      kind: 'low_aisle_shelf', x: 2, z: -4, rot: 1,
      goods: {
        '0:0': ['osk_chopped_tomatoes', 32, 7], '0:1': ['osk_chopped_tomatoes', 21],
        '1:0': ['osk_garden_peas', 40], '1:1': ['osk_sweetcorn', 16],
        '2:0': ['bramble_end_plum_jam', 31, 3], '2:1': ['bramble_end_marmalade', 28],
        '3:0': ['tidewell_sardines_in_oil', 33], '3:1': ['tidewell_sardines_in_oil', 31, 11],
        '4:0': ['tidewell_mackerel_in_tomato', 39], '4:1': ['tidewell_tuna_chunks', 20, 5],
        '5:0': ['ladle_and_co_mustard', 60], '5:1': ['ladle_and_co_brown_sauce', 18, 1],
      },
    },
    {
      kind: 'aisle_end', x: 2, z: -1.25,
      goods: {
        '0:0': ['millrace_rolled_oats', 12, 3], '0:1': ['millrace_rolled_oats', 7],
        '1:0': ['brasko_ground_coffee', 18, 6], '1:1': ['brasko_ground_coffee', 18, 6],
        '2:0': ['fennimore_breakfast_tea', 27, 9], '2:1': ['bramble_end_honey', 60],
      },
    },
    {
      kind: 'low_aisle_shelf', x: 4, z: -1.5, rot: 1,
      goods: {
        '0:0': ['hoppers_corn_crunch', 5], '0:1': ['hoppers_corn_crunch', 8, 2],
        '1:0': ['hoppers_puffed_wheat', 4], '1:1': ['hoppers_puffed_wheat', 5, 1],
        '2:0': ['brasko_drinking_cocoa', 8, 4], '2:1': ['brasko_ground_coffee', 13, 5],
        '3:0': ['bramble_end_plum_jam', 26, 10], '3:1': ['bramble_end_plum_jam', 30, 10],
        '4:0': ['bramble_end_marmalade', 19, 7], '4:1': ['bramble_end_honey', 53],
        '5:0': ['fennimore_breakfast_tea', 22, 3], '5:1': ['kettleby_butter_biscuits', 13, 2],
      },
    },
    { kind: 'storage_rack', x: 3, z: -9.25 },
    { kind: 'storage_rack', x: 4, z: -9.25 },
    { kind: 'storage_rack', x: 5, z: -9.25 },
    { kind: 'cardboard_cage', x: 6.5, z: -9.25 },
    { kind: 'pendant_lamp', x: 1.25, z: -1.75 },
    { kind: 'pendant_lamp', x: 1.25, z: -4.25 },
    { kind: 'pendant_lamp', x: 3.25, z: -3.25 },
    { kind: 'pendant_lamp', x: 6.25, z: -2.25 },
    { kind: 'pendant_lamp', x: 4.25, z: -7.75 },
    { kind: 'wall_clock', x: 5.75, z: -5.75 },
  ]),
  cartons: [
    { product: 'osk_chopped_tomatoes', rack: 16, level: 0, index: 0 },
    { product: 'osk_garden_peas', rack: 16, level: 0, index: 1 },
    { product: 'osk_butter_beans', rack: 16, level: 1, index: 0 },
    { product: 'osk_sweetcorn', rack: 16, level: 1, index: 1 },
    { product: 'ladle_and_co_tomato_soup', rack: 16, level: 2, index: 0 },
    { product: 'ladle_and_co_pea_soup', rack: 16, level: 2, index: 1 },
    { product: 'millrace_sugar', rack: 17, level: 0, index: 0 },
    { product: 'millrace_plain_flour', rack: 17, level: 0, index: 1 },
    { product: 'crackle_and_daughters_salted_crisps', rack: 17, level: 1, index: 0 },
    { product: 'crackle_and_daughters_vinegar_crisps', rack: 17, level: 1, index: 1 },
    { product: 'crackle_and_daughters_paprika_twists', rack: 17, level: 2, index: 0 },
    { product: 'crackle_and_daughters_salted_crisps', rack: 17, level: 2, index: 1 },
    { product: 'perlman_milk_chocolate', rack: 17, level: 3, index: 0 },
    { product: 'kettleby_butter_biscuits', rack: 18, level: 0, index: 0 },
    { product: 'kettleby_ginger_snaps', rack: 18, level: 0, index: 1 },
    { product: 'brasko_ground_coffee', rack: 18, level: 1, index: 0 },
    { product: 'fennimore_breakfast_tea', rack: 18, level: 2, index: 1 },
    { product: 'kettleby_jam_rings', x: 0.6, z: -7, heading: 0.1 },
    { product: 'hoppers_corn_crunch', x: 1.4, z: -7, heading: -0.05 },
    { product: 'kettleby_shortbread_tin', x: 1.4, z: -7, y: 0.322, heading: 0.06, count: 3, open: true },
    { product: 'hoppers_puffed_wheat', x: 5.2, z: 1.1 },
    { product: 'perlman_milk_chocolate', x: 5.2, z: 1.1, y: 0.322, heading: 0.1 },
    { product: 'kettleby_chocolate_fingers', x: 4.5, z: 1.1, heading: -0.1 },
    { product: 'kettleby_cream_wafers', x: 4.5, z: 1.1, y: 0.222 },
    { product: 'tidewell_sardines_in_oil', x: 4.5, z: 1.1, y: 0.454, heading: 0.12 },
  ],
};
