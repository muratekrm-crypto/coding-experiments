import type { Product } from '../types';

export const sweets: Product[] = [
  // S1 Bars
  {
    id: 'perlman_milk_chocolate', name: 'Milk Chocolate', brand: 'perlman', line: 'bars', group: 'chocolate', tier: 'standard',
    package: 'bar', size: '100 g', storage: 'shelf', carton: 20, cost: 60, price: 85, keeps: null,
  },
  {
    id: 'perlman_dark_chocolate', name: 'Dark Chocolate', brand: 'perlman', line: 'bars', group: 'chocolate', tier: 'standard',
    package: 'bar', size: '100 g', storage: 'shelf', carton: 20, cost: 65, price: 95, keeps: null,
  },
  {
    id: 'perlman_nut_bar', name: 'Nut Bar', brand: 'perlman', line: 'bars', group: 'chocolate', tier: 'standard',
    package: 'bar', size: '90 g', storage: 'shelf', carton: 20, cost: 75, price: 110, keeps: null,
  },
  {
    id: 'perlman_wafer_bar', name: 'Wafer Bar', brand: 'perlman', line: 'bars', group: 'chocolate', tier: 'basic',
    package: 'bar', size: '45 g', storage: 'shelf', carton: 20, cost: 40, price: 60, keeps: null,
  },
  {
    id: 'perlman_caramel_chews', name: 'Caramel Chews', brand: 'perlman', line: 'bars', group: 'sweets', tier: 'basic',
    package: 'bar', size: '50 g', storage: 'shelf', carton: 20, cost: 35, price: 50, keeps: null,
  },

  // S2 Jar sweets
  {
    id: 'perlman_mint_pillows', name: 'Mint Pillows', brand: 'perlman', line: 'jar_sweets', group: 'sweets', tier: 'standard',
    package: 'sweet_jar_bag', size: '150 g', storage: 'shelf', carton: 12, cost: 45, price: 65, keeps: null,
  },
  {
    id: 'perlman_fruit_drops', name: 'Fruit Drops', brand: 'perlman', line: 'jar_sweets', group: 'sweets', tier: 'standard',
    package: 'sweet_jar_bag', size: '150 g', storage: 'shelf', carton: 12, cost: 45, price: 65, keeps: null,
  },
  {
    id: 'perlman_liquorice_wheels', name: 'Liquorice Wheels', brand: 'perlman', line: 'jar_sweets', group: 'sweets', tier: 'standard',
    package: 'sweet_jar_bag', size: '150 g', storage: 'shelf', carton: 12, cost: 50, price: 75, keeps: null,
  },
  {
    id: 'perlman_jelly_fish', name: 'Jelly Fish', brand: 'perlman', line: 'jar_sweets', group: 'sweets', tier: 'standard',
    package: 'sweet_jar_bag', size: '150 g', storage: 'shelf', carton: 12, cost: 55, price: 80, keeps: null,
  },
  {
    id: 'perlman_lollipops', name: 'Lollipops', brand: 'perlman', line: 'jar_sweets', group: 'sweets', tier: 'standard',
    package: 'sweet_jar_bag', size: '10 pieces', storage: 'shelf', carton: 12, cost: 50, price: 70, keeps: null,
  },

  // S3 Crunch
  {
    id: 'crackle_and_daughters_salted_crisps', name: 'Salted Crisps', brand: 'crackle_and_daughters', line: 'crunch', group: 'crisps_and_nuts', tier: 'basic',
    package: 'pillow_bag', size: '150 g', storage: 'shelf', carton: 8, cost: 50, price: 70, keeps: null,
  },
  {
    id: 'crackle_and_daughters_vinegar_crisps', name: 'Vinegar Crisps', brand: 'crackle_and_daughters', line: 'crunch', group: 'crisps_and_nuts', tier: 'basic',
    package: 'pillow_bag', size: '150 g', storage: 'shelf', carton: 8, cost: 50, price: 70, keeps: null,
  },
  {
    id: 'crackle_and_daughters_paprika_twists', name: 'Paprika Twists', brand: 'crackle_and_daughters', line: 'crunch', group: 'crisps_and_nuts', tier: 'standard',
    package: 'pillow_bag', size: '125 g', storage: 'shelf', carton: 8, cost: 55, price: 80, keeps: null,
  },
  {
    id: 'crackle_and_daughters_roasted_peanuts', name: 'Roasted Peanuts', brand: 'crackle_and_daughters', line: 'crunch', group: 'crisps_and_nuts', tier: 'standard',
    package: 'canister', size: '200 g', storage: 'shelf', carton: 9, cost: 90, price: 130, keeps: null,
  },
  {
    id: 'crackle_and_daughters_popcorn', name: 'Popcorn', brand: 'crackle_and_daughters', line: 'crunch', group: 'crisps_and_nuts', tier: 'basic',
    package: 'pillow_bag', size: '100 g', storage: 'shelf', carton: 8, cost: 45, price: 65, keeps: null,
  },

  // S4 The biscuit tin
  {
    id: 'kettleby_ginger_snaps', name: 'Ginger Snaps', brand: 'kettleby', line: 'biscuit_tin', group: 'biscuits', tier: 'standard',
    package: 'medium_box', size: '250 g', storage: 'shelf', carton: 12, cost: 75, price: 110, keeps: null,
  },
  {
    id: 'kettleby_jam_rings', name: 'Jam Rings', brand: 'kettleby', line: 'biscuit_tin', group: 'biscuits', tier: 'standard',
    package: 'medium_box', size: '225 g', storage: 'shelf', carton: 12, cost: 85, price: 125, keeps: null,
  },
  {
    id: 'kettleby_chocolate_fingers', name: 'Chocolate Fingers', brand: 'kettleby', line: 'biscuit_tin', group: 'biscuits', tier: 'standard',
    package: 'medium_box', size: '200 g', storage: 'shelf', carton: 12, cost: 95, price: 140, keeps: null,
  },
  {
    id: 'kettleby_cream_wafers', name: 'Cream Wafers', brand: 'kettleby', line: 'biscuit_tin', group: 'biscuits', tier: 'standard',
    package: 'small_box', size: '175 g', storage: 'shelf', carton: 12, cost: 70, price: 100, keeps: null,
  },
  {
    id: 'kettleby_shortbread_tin', name: 'Shortbread Tin', brand: 'kettleby', line: 'biscuit_tin', group: 'biscuits', tier: 'fine',
    package: 'lidded_tin_box', size: '400 g', storage: 'shelf', carton: 6, cost: 265, price: 380, keeps: null,
  },
];
