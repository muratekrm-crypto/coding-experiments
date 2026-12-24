/** The six keys with pictures: which of the loose goods each of them shows. The same goods are always on the same key. */
import { products } from '../../data/index';
import type { ProductId } from '../../data/types';
import type { WorldState } from '../../sim/types';

export const PICTURES = 6;

/** From the left to the right. null: nothing is on this one. */
export type Pictures = readonly (ProductId | null)[];

/** Those six among which this one is; the first ones for null. */
export function picturesWith(product: ProductId | null): Pictures {
  const all = products.all.filter(({ loose }) => loose);
  const page = Math.floor(Math.max(0, all.findIndex(({ id }) => id === product)) / PICTURES);
  return Array.from({ length: PICTURES }, (_, i) => all[page * PICTURES + i]?.id ?? null);
}

/** Whether loose goods were ever in this shop. Before that nobody has bought such keys. */
export const sellsLoose = ({ prices }: Pick<WorldState, 'prices'>): boolean => Object.keys(prices.tags).some((product) => products.has(product) && products.get(product).loose);
