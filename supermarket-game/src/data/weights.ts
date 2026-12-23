/** What goods weigh in the hands: what is printed on the package, and the package itself. */
import { products } from './index';
import type { PackageId, ProductId } from './types';

/** Kilograms of the empty package, if it is more than paper. */
const EMPTY: Partial<Record<PackageId, number>> = {
  tin: 0.07, flat_tin: 0.04, tall_tin: 0.09, lidded_tin_box: 0.15, canister: 0.08,
  small_jar: 0.17, large_jar: 0.26, glass_bottle: 0.45, soda_bottle: 0.4,
};
const PAPER = 0.02;
const KILOGRAMS: Readonly<Record<string, number>> = { kg: 1, g: 0.001, l: 1, ml: 0.001 };
/** For what is counted and not weighed, each. */
const EACH = 0.004;

const known = new Map<ProductId, number>();

/** Kilograms of one unit. */
export function kilogramsOf(product: ProductId): number {
  let weight = known.get(product);
  if (weight === undefined) {
    const { size, package: kind } = products.get(product);
    const [, number = '0', unit = ''] = /^([\d.]+)\s*(\S*)/.exec(size) ?? [];
    weight = Number(number) * (KILOGRAMS[unit] ?? EACH) + (EMPTY[kind] ?? PAPER);
    known.set(product, weight);
  }
  return weight;
}
