import type { Department } from './types';

/** The thirteen departments, in the order in which they open. */
export const departments: Department[] = [
  { id: 'groceries', name: 'Groceries', sign: 'Tins & Dry' },
  { id: 'dairy', name: 'Dairy', sign: 'Milk & Cheese' },
  { id: 'sweets', name: 'Sweets and snacks', sign: 'Sweets' },
  { id: 'produce', name: 'Produce', sign: 'Fruit & Veg' },
  { id: 'drinks', name: 'Drinks', sign: 'Drinks' },
  { id: 'kiosk', name: 'Kiosk', sign: 'Papers' },
  { id: 'frozen', name: 'Frozen', sign: 'Frozen' },
  { id: 'bakery', name: 'Bakery', sign: 'Bread' },
  { id: 'household', name: 'Household', sign: 'Household' },
  { id: 'deli', name: 'Deli and fish', sign: 'Fish & Deli' },
  { id: 'health', name: 'Health and beauty', sign: 'Soap & Care' },
  { id: 'flowers', name: 'Flowers and seasonal', sign: 'Flowers' },
  { id: 'imports', name: 'Imports', sign: 'From Afar' },
];
