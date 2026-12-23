import type { Line } from './types';

/** Supplier lines. Those without a fee belong to the shop from day 1. */
export const lines: Line[] = [
  { id: 'garden_tins', name: 'Garden tins', department: 'groceries', fee: 0, from: 1 },
  { id: 'cupboard', name: 'The cupboard', department: 'groceries', fee: 0, from: 1 },
  { id: 'baking', name: 'Baking', department: 'groceries', fee: 1000, from: 4 },
  { id: 'soups_and_sauces', name: 'Soups and sauces', department: 'groceries', fee: 1500, from: 6 },
  { id: 'from_the_sea', name: 'From the sea', department: 'groceries', fee: 1500, from: 8 },
  { id: 'breakfast', name: 'Breakfast', department: 'groceries', fee: 2500, from: 9 },
  { id: 'pias_kitchen', name: "Pia's kitchen", department: 'groceries', fee: 2500, from: 22 },
  { id: 'fine_pantry', name: 'Fine pantry', department: 'groceries', fee: 4000, from: 36 },

  { id: 'bars', name: 'Bars', department: 'sweets', fee: 2000, from: 10 },
  { id: 'crunch', name: 'Crunch', department: 'sweets', fee: 1500, from: 11 },
  { id: 'biscuit_tin', name: 'The biscuit tin', department: 'sweets', fee: 2000, from: 12 },
  { id: 'jar_sweets', name: 'Jar sweets', department: 'sweets', fee: 1500, from: null },
];
