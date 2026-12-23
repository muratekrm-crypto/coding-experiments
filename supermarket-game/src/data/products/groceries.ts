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
];
