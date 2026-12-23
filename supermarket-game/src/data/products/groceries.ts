import type { Product } from '../types';

export const groceries: Product[] = [
  // G1 Garden tins
  {
    id: 'osk_garden_peas', name: 'Garden Peas', brand: 'osk', line: 'garden_tins', group: 'tinned_vegetables', tier: 'standard',
    package: 'tin', size: '400 g', storage: 'shelf', carton: 12, cost: 55, price: 80, keeps: null,
  },
  {
    id: 'osk_sweetcorn', name: 'Sweetcorn', brand: 'osk', line: 'garden_tins', group: 'tinned_vegetables', tier: 'standard',
    package: 'tin', size: '340 g', storage: 'shelf', carton: 12, cost: 60, price: 85, keeps: null,
  },
  {
    id: 'osk_chopped_tomatoes', name: 'Chopped Tomatoes', brand: 'osk', line: 'garden_tins', group: 'tinned_vegetables', tier: 'basic',
    package: 'tin', size: '400 g', storage: 'shelf', carton: 12, cost: 50, price: 75, keeps: null,
  },
  {
    id: 'osk_butter_beans', name: 'Butter Beans', brand: 'osk', line: 'garden_tins', group: 'tinned_vegetables', tier: 'standard',
    package: 'tin', size: '400 g', storage: 'shelf', carton: 12, cost: 60, price: 90, keeps: null,
  },

  // G2 The cupboard
  {
    id: 'fennimore_breakfast_tea', name: 'Breakfast Tea', brand: 'fennimore', line: 'cupboard', group: 'tea', tier: 'standard',
    package: 'small_box', size: '80 bags', storage: 'shelf', carton: 12, cost: 110, price: 160, keeps: null,
  },
  {
    id: 'kettleby_butter_biscuits', name: 'Butter Biscuits', brand: 'kettleby', line: 'cupboard', group: 'biscuits', tier: 'standard',
    package: 'medium_box', size: '250 g', storage: 'shelf', carton: 12, cost: 75, price: 110, keeps: null,
  },
  {
    id: 'millrace_sugar', name: 'Sugar', brand: 'millrace', line: 'cupboard', group: 'sugar', tier: 'basic',
    package: 'paper_bag', size: '1 kg', storage: 'shelf', carton: 8, cost: 65, price: 95, keeps: null,
  },
  {
    id: 'bramble_end_plum_jam', name: 'Plum Jam', brand: 'bramble_end', line: 'cupboard', group: 'spreads', tier: 'standard',
    package: 'large_jar', size: '450 g', storage: 'shelf', carton: 12, cost: 80, price: 120, keeps: null,
  },

  // G3 Baking
  {
    id: 'millrace_plain_flour', name: 'Plain Flour', brand: 'millrace', line: 'baking', group: 'baking', tier: 'basic',
    package: 'paper_bag', size: '1 kg', storage: 'shelf', carton: 8, cost: 45, price: 65, keeps: null,
  },
  {
    id: 'millrace_rolled_oats', name: 'Rolled Oats', brand: 'millrace', line: 'baking', group: 'rice_and_grains', tier: 'basic',
    package: 'medium_box', size: '500 g', storage: 'shelf', carton: 12, cost: 55, price: 80, keeps: null,
  },
  {
    id: 'millrace_baking_powder', name: 'Baking Powder', brand: 'millrace', line: 'baking', group: 'baking', tier: 'standard',
    package: 'small_box', size: '10 sachets', storage: 'shelf', carton: 12, cost: 40, price: 60, keeps: null,
  },
  {
    id: 'millrace_sea_salt', name: 'Sea Salt', brand: 'millrace', line: 'baking', group: 'salt_and_spices', tier: 'basic',
    package: 'canister', size: '500 g', storage: 'shelf', carton: 9, cost: 45, price: 65, keeps: null,
  },

  // G4 Pia's kitchen
  {
    id: 'nonna_pia_spaghetti', name: 'Spaghetti', brand: 'nonna_pia', line: 'pias_kitchen', group: 'pasta', tier: 'standard',
    package: 'medium_box', size: '500 g', storage: 'shelf', carton: 12, cost: 55, price: 80, keeps: null,
  },
  {
    id: 'nonna_pia_macaroni', name: 'Macaroni', brand: 'nonna_pia', line: 'pias_kitchen', group: 'pasta', tier: 'standard',
    package: 'pillow_bag', size: '500 g', storage: 'shelf', carton: 8, cost: 55, price: 80, keeps: null,
  },
  {
    id: 'nonna_pia_tomato_sauce', name: 'Tomato Sauce', brand: 'nonna_pia', line: 'pias_kitchen', group: 'sauces', tier: 'standard',
    package: 'large_jar', size: '420 g', storage: 'shelf', carton: 12, cost: 90, price: 130, keeps: null,
  },
  {
    id: 'nonna_pia_herb_sauce', name: 'Herb Sauce', brand: 'nonna_pia', line: 'pias_kitchen', group: 'sauces', tier: 'standard',
    package: 'large_jar', size: '400 g', storage: 'shelf', carton: 12, cost: 100, price: 145, keeps: null,
  },

  // G5 From the sea
  {
    id: 'tidewell_sardines_in_oil', name: 'Sardines in Oil', brand: 'tidewell', line: 'from_the_sea', group: 'tinned_fish', tier: 'standard',
    package: 'flat_tin', size: '120 g', storage: 'shelf', carton: 12, cost: 75, price: 110, keeps: null,
  },
  {
    id: 'tidewell_mackerel_in_tomato', name: 'Mackerel in Tomato', brand: 'tidewell', line: 'from_the_sea', group: 'tinned_fish', tier: 'standard',
    package: 'flat_tin', size: '125 g', storage: 'shelf', carton: 12, cost: 80, price: 115, keeps: null,
  },
  {
    id: 'tidewell_tuna_chunks', name: 'Tuna Chunks', brand: 'tidewell', line: 'from_the_sea', group: 'tinned_fish', tier: 'standard',
    package: 'flat_tin', size: '160 g', storage: 'shelf', carton: 12, cost: 95, price: 140, keeps: null,
  },

  // G6 Soups and sauces
  {
    id: 'ladle_and_co_tomato_soup', name: 'Tomato Soup', brand: 'ladle_and_co', line: 'soups_and_sauces', group: 'soups', tier: 'standard',
    package: 'tin', size: '400 g', storage: 'shelf', carton: 12, cost: 60, price: 85, keeps: null,
  },
  {
    id: 'ladle_and_co_pea_soup', name: 'Pea Soup', brand: 'ladle_and_co', line: 'soups_and_sauces', group: 'soups', tier: 'basic',
    package: 'tin', size: '400 g', storage: 'shelf', carton: 12, cost: 55, price: 80, keeps: null,
  },
  {
    id: 'ladle_and_co_brown_sauce', name: 'Brown Sauce', brand: 'ladle_and_co', line: 'soups_and_sauces', group: 'sauces', tier: 'standard',
    package: 'glass_bottle', size: '250 ml', storage: 'shelf', carton: 12, cost: 75, price: 110, keeps: null,
  },
  {
    id: 'ladle_and_co_mustard', name: 'Mustard', brand: 'ladle_and_co', line: 'soups_and_sauces', group: 'sauces', tier: 'standard',
    package: 'small_jar', size: '200 g', storage: 'shelf', carton: 12, cost: 55, price: 80, keeps: null,
  },

  // G7 Breakfast
  {
    id: 'hoppers_corn_crunch', name: 'Corn Crunch', brand: 'hoppers', line: 'breakfast', group: 'cereal', tier: 'standard',
    package: 'tall_box', size: '375 g', storage: 'shelf', carton: 6, cost: 100, price: 145, keeps: null,
  },
  {
    id: 'hoppers_puffed_wheat', name: 'Puffed Wheat', brand: 'hoppers', line: 'breakfast', group: 'cereal', tier: 'standard',
    package: 'tall_box', size: '250 g', storage: 'shelf', carton: 6, cost: 90, price: 130, keeps: null,
  },
  {
    id: 'bramble_end_honey', name: 'Honey', brand: 'bramble_end', line: 'breakfast', group: 'spreads', tier: 'fine',
    package: 'small_jar', size: '300 g', storage: 'shelf', carton: 12, cost: 145, price: 210, keeps: null,
  },
  {
    id: 'bramble_end_marmalade', name: 'Marmalade', brand: 'bramble_end', line: 'breakfast', group: 'spreads', tier: 'standard',
    package: 'large_jar', size: '450 g', storage: 'shelf', carton: 12, cost: 85, price: 125, keeps: null,
  },
  {
    id: 'brasko_ground_coffee', name: 'Ground Coffee', brand: 'brasko', line: 'breakfast', group: 'coffee_and_cocoa', tier: 'standard',
    package: 'canister', size: '250 g', storage: 'shelf', carton: 9, cost: 190, price: 275, keeps: null,
  },
  {
    id: 'brasko_drinking_cocoa', name: 'Drinking Cocoa', brand: 'brasko', line: 'breakfast', group: 'coffee_and_cocoa', tier: 'standard',
    package: 'tall_tin', size: '250 g', storage: 'shelf', carton: 12, cost: 130, price: 190, keeps: null,
  },

  // G8 Fine pantry
  {
    id: 'olio_vesta_olive_oil', name: 'Olive Oil', brand: 'olio_vesta', line: 'fine_pantry', group: 'oil_and_vinegar', tier: 'fine',
    package: 'glass_bottle', size: '500 ml', storage: 'shelf', carton: 12, cost: 260, price: 380, keeps: null,
  },
  {
    id: 'olio_vesta_wine_vinegar', name: 'Wine Vinegar', brand: 'olio_vesta', line: 'fine_pantry', group: 'oil_and_vinegar', tier: 'standard',
    package: 'glass_bottle', size: '500 ml', storage: 'shelf', carton: 12, cost: 110, price: 160, keeps: null,
  },
  {
    id: 'millrace_long_grain_rice', name: 'Long-grain Rice', brand: 'millrace', line: 'fine_pantry', group: 'rice_and_grains', tier: 'standard',
    package: 'paper_bag', size: '1 kg', storage: 'shelf', carton: 8, cost: 85, price: 120, keeps: null,
  },
  {
    id: 'fennimore_smoked_tea', name: 'Smoked Tea', brand: 'fennimore', line: 'fine_pantry', group: 'tea', tier: 'fine',
    package: 'small_box', size: '50 bags', storage: 'shelf', carton: 12, cost: 150, price: 215, keeps: null,
  },
  {
    id: 'fennimore_green_tea', name: 'Green Tea', brand: 'fennimore', line: 'fine_pantry', group: 'tea', tier: 'fine',
    package: 'small_box', size: '50 bags', storage: 'shelf', carton: 12, cost: 140, price: 200, keeps: null,
  },
];
