/**
 * What the fifty groups of goods mean to people in general. How the kinds of people differ from that is in kinds.ts,
 * and what goes with what in attention.ts.
 */
import type { GroupId } from './types';

export interface Want {
  /** How often it is on a shopping list. 1 is something ordinary that runs out every week or two. */
  need: number;
  /** How many packages somebody takes who has it on the list, from and to. */
  units: [number, number];
  /** How tempting it is for somebody who just happens to see it. Salt is not, chocolate is. */
  whim: number;
  /** Spring, summer, autumn, winter, compared with the average. The same all year unless given. */
  seasons?: [number, number, number, number];
  /** Before 11, from 11 to 14, from 14 to 17, and later, compared with the average. The same all day unless given. */
  hours?: [number, number, number, number];
}

export const wants: Record<GroupId, Want> = {
  tinned_vegetables: { need: 1, units: [1, 3], whim: 0.6, seasons: [1, 0.85, 1, 1.15] },
  tinned_fish: { need: 0.5, units: [1, 2], whim: 0.6 },
  soups: { need: 0.7, units: [1, 3], whim: 0.6, seasons: [1, 0.6, 1.1, 1.4], hours: [0.8, 1.4, 0.9, 1.1] },
  pasta: { need: 0.8, units: [1, 2], whim: 0.5, hours: [0.8, 1, 1, 1.3] },
  rice_and_grains: { need: 0.5, units: [1, 1], whim: 0.4 },
  sauces: { need: 0.6, units: [1, 1], whim: 0.6, hours: [0.8, 1, 1, 1.3] },
  baking: { need: 0.5, units: [1, 1], whim: 0.4, seasons: [1, 0.8, 1.1, 1.25] },
  sugar: { need: 0.6, units: [1, 1], whim: 0.3 },
  oil_and_vinegar: { need: 0.35, units: [1, 1], whim: 0.4 },
  salt_and_spices: { need: 0.3, units: [1, 1], whim: 0.4 },
  tea: { need: 0.8, units: [1, 1], whim: 0.85, seasons: [1, 0.7, 1.1, 1.3] },
  coffee_and_cocoa: { need: 0.8, units: [1, 1], whim: 0.8, seasons: [1, 0.8, 1.1, 1.25], hours: [1.4, 1, 0.9, 0.7] },
  spreads: { need: 0.7, units: [1, 1], whim: 0.8, hours: [1.3, 1, 0.9, 0.9] },
  cereal: { need: 0.5, units: [1, 1], whim: 0.6, hours: [1.3, 0.9, 0.9, 1] },
  biscuits: { need: 0.7, units: [1, 2], whim: 1.15, hours: [0.9, 0.9, 1.3, 0.9] },

  milk: { need: 1.4, units: [1, 2], whim: 0.3, hours: [1.2, 0.9, 0.9, 1] },
  butter_and_cream: { need: 0.9, units: [1, 1], whim: 0.4 },
  cheese: { need: 0.8, units: [1, 1], whim: 0.8 },
  yoghurt_and_puddings: { need: 0.6, units: [1, 3], whim: 0.9 },
  eggs: { need: 0.8, units: [1, 1], whim: 0.3 },

  chocolate: { need: 0.35, units: [1, 2], whim: 1.35, seasons: [1, 0.7, 1, 1.25], hours: [0.8, 0.9, 1.3, 1] },
  sweets: { need: 0.25, units: [1, 2], whim: 1.2, hours: [0.8, 0.9, 1.3, 1] },
  crisps_and_nuts: { need: 0.35, units: [1, 2], whim: 1.15, hours: [0.6, 1, 1.1, 1.3] },

  fruit: { need: 1, units: [2, 4], whim: 0.9 },
  salad: { need: 0.6, units: [1, 2], whim: 0.5, seasons: [1.1, 1.4, 0.9, 0.5] },
  cooking_vegetables: { need: 1, units: [1, 4], whim: 0.5, hours: [1.1, 1, 0.9, 1] },

  soda: { need: 0.5, units: [1, 2], whim: 0.9, seasons: [1, 1.6, 0.9, 0.7], hours: [0.7, 1.2, 1.2, 1] },
  juice: { need: 0.5, units: [1, 1], whim: 0.7, seasons: [1, 1.3, 1, 0.9], hours: [1.3, 1, 0.9, 0.9] },
  water: { need: 0.4, units: [1, 2], whim: 0.4, seasons: [1, 1.6, 0.9, 0.7] },

  frozen_vegetables: { need: 0.5, units: [1, 2], whim: 0.4 },
  frozen_meals: { need: 0.5, units: [1, 2], whim: 0.7, hours: [0.6, 1, 0.9, 1.5] },
  ice_cream: { need: 0.3, units: [1, 1], whim: 1.1, seasons: [0.9, 2.2, 0.7, 0.4], hours: [0.5, 1, 1.4, 1.1] },

  papers: { need: 1, units: [1, 1], whim: 0.7, hours: [1.8, 1, 0.7, 0.5] },
  cards_and_stamps: { need: 0.25, units: [1, 2], whim: 0.5 },

  bread: { need: 1.6, units: [1, 1], whim: 0.9, hours: [1.5, 1, 0.8, 0.7] },
  pastries: { need: 0.5, units: [1, 2], whim: 1.3, hours: [1.4, 0.9, 1.1, 0.6] },

  cleaning: { need: 0.5, units: [1, 1], whim: 0.3, seasons: [1.4, 0.9, 0.9, 0.9] },
  paper_goods: { need: 0.6, units: [1, 1], whim: 0.3 },
  candles_and_matches: { need: 0.2, units: [1, 1], whim: 0.6, seasons: [0.8, 0.6, 1.2, 1.5] },
  batteries_and_bulbs: { need: 0.2, units: [1, 1], whim: 0.4, seasons: [0.9, 0.8, 1.1, 1.2] },
  pets: { need: 0.3, units: [1, 3], whim: 0.3 },

  cold_cuts: { need: 0.7, units: [1, 2], whim: 0.7 },
  counter_cheese_and_salads: { need: 0.4, units: [1, 1], whim: 0.9, seasons: [1, 1.2, 1, 0.9] },
  fresh_fish: { need: 0.4, units: [1, 2], whim: 0.7, hours: [1.4, 1.1, 0.8, 0.7] },

  soap_and_hair: { need: 0.4, units: [1, 1], whim: 0.5 },
  teeth: { need: 0.25, units: [1, 1], whim: 0.3 },
  first_aid: { need: 0.15, units: [1, 1], whim: 0.3 },

  flowers: { need: 0.2, units: [1, 1], whim: 1.1, seasons: [1.4, 1.2, 0.9, 0.7] },
  season_goods: { need: 0.2, units: [1, 1], whim: 1.1 },
  delicacies: { need: 0.2, units: [1, 1], whim: 1.1, seasons: [0.9, 0.9, 1, 1.3] },
};

/**
 * Where people look for something they do not see: with the goods it usually stands with. Nobody has to keep to it, but
 * in a shop that does people find their way. Some goods are looked for in two places.
 */
export const aisles: Record<string, GroupId[]> = {
  tins: ['tinned_vegetables', 'tinned_fish', 'soups', 'sauces'],
  cooking: ['pasta', 'rice_and_grains', 'sauces', 'soups', 'oil_and_vinegar', 'salt_and_spices'],
  baking: ['baking', 'sugar', 'salt_and_spices', 'spreads'],
  breakfast: ['tea', 'coffee_and_cocoa', 'spreads', 'cereal', 'sugar', 'rice_and_grains'],
  treats: ['biscuits', 'chocolate', 'sweets', 'crisps_and_nuts'],
  dairy: ['milk', 'butter_and_cream', 'cheese', 'yoghurt_and_puddings', 'eggs'],
  produce: ['fruit', 'salad', 'cooking_vegetables'],
  drinks: ['soda', 'juice', 'water'],
  frozen: ['frozen_vegetables', 'frozen_meals', 'ice_cream'],
  kiosk: ['papers', 'cards_and_stamps'],
  bakery: ['bread', 'pastries'],
  household: ['cleaning', 'paper_goods', 'candles_and_matches', 'batteries_and_bulbs', 'pets'],
  counter: ['cold_cuts', 'counter_cheese_and_salads', 'fresh_fish'],
  health: ['soap_and_hair', 'teeth', 'first_aid'],
  gifts: ['flowers', 'season_goods', 'delicacies'],
};
