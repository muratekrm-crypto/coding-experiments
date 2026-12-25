/** The keys of the till: ten figures, and six for kinds of goods, as they are lettered. Whoever types a price ends with one of those. */
import { products } from '../../data/index';
import type { GroupId, ProductId } from '../../data/types';
import type { Place } from '../../render/hands/types';
import type { Desk } from './desk';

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

/** What one can click while a price is typed: figures, two noughts at once, the key that takes the last figure away, and the red bar that rings it up. */
export type TypeKey = `${number}` | 'back' | 'total';

/** One of them: where a finger presses it, and the box around it. They lie on a slope, one row behind and above the other, with no gap between two boxes. */
export interface KeyBox extends Place {
  key: TypeKey;
  heading: number;
  halfW: number;
  halfH: number;
  halfD: number;
}

/** Two noughts and the bar have no point on the model: so many keys to the right of the nought, so many rows before it, and as wide as so many keys. */
const BESIDE = [{ key: '00', right: 1.5, before: 0, wide: 2 }, { key: 'total', right: 1, before: 1.12, wide: 3 }] as const;

export function keysOf(desk: Desk): readonly KeyBox[] {
  const [zero, one, two, four] = [0, 1, 2, 4].map((figure) => desk.spot(`digit_${figure}`)) as [Place, Place, Place, Place];
  const right = { x: two.x - one.x, z: two.z - one.z };
  const behind = { x: four.x - one.x, y: four.y - one.y, z: four.z - one.z };
  const heading = Math.atan2(-right.z, right.x);
  const box = (key: TypeKey, { x, y, z }: Place, wide = 1): KeyBox =>
    ({ key, x, y, z, heading, halfW: (wide * Math.hypot(right.x, right.z)) / 2, halfH: Math.abs(behind.y) / 2, halfD: Math.hypot(behind.x, behind.z) / 2 });
  return [
    ...Array.from({ length: 10 }, (_, figure) => box(`${figure}`, desk.spot(`digit_${figure}`))),
    ...BESIDE.map(({ key, right: keys, before: rows, wide }) =>
      box(key, { x: zero.x + right.x * keys - behind.x * rows, y: zero.y - behind.y * rows, z: zero.z + right.z * keys - behind.z * rows }, wide)),
    box('back', desk.spot('no_sale'), 1.3),
  ];
}
