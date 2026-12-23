/** Number and colour of a product: the same on the plan, in the front views and in the list beside them. */
import { products } from '../../data/index';
import type { Ink, ProductId } from '../../data/types';

const INKS: Ink[] = [
  'leaf', 'mustard', 'tomato', 'sand', 'teal', 'apricot', 'sky', 'plum', 'berry', 'moss', 'sea', 'butter', 'lilac', 'coral', 'bottle',
  'clay', 'mint', 'navy', 'blush', 'lamp',
];

export function markOf(product: ProductId): { number: number; ink: Ink } {
  const place = products.all.findIndex(({ id }) => id === product);
  return { number: place + 1, ink: INKS[place % INKS.length] ?? 'sand' };
}
