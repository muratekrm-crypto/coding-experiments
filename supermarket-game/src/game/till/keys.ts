/** The six keys of the till for kinds of goods, as they are lettered. Whoever types a price ends with one of them. */
import { products } from '../../data/index';
import type { GroupId, ProductId } from '../../data/types';

const [TINS, TEA, SWEETS, BREAD, GREENS, ODDS] = ['key_1', 'key_2', 'key_3', 'key_4', 'key_5', 'key_6'] as const;

const KEYS: Readonly<Partial<Record<GroupId, string>>> = {
  tinned_vegetables: TINS, tinned_fish: TINS, soups: TINS, sauces: TINS,
  tea: TEA, coffee_and_cocoa: TEA, sugar: TEA,
  chocolate: SWEETS, sweets: SWEETS, biscuits: SWEETS, ice_cream: SWEETS, crisps_and_nuts: SWEETS, spreads: SWEETS,
  bread: BREAD, pastries: BREAD, cereal: BREAD, baking: BREAD,
  fruit: GREENS, salad: GREENS, cooking_vegetables: GREENS, frozen_vegetables: GREENS, flowers: GREENS,
};

/** Its point on the model. */
export const keyOf = (product: ProductId): string => KEYS[products.get(product).group] ?? ODDS;
export const digitKey = (digit: number): string => `digit_${digit}`;
/** Takes the last figure away again. */
export const CLEARS = 'no_sale';
