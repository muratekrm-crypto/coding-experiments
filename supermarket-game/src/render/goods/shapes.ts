/**
 * What a product looks like beyond its package. Goods of one measure may come in different wrappings (a bar of chocolate
 * in paper and foil, a nut bar in film), and lids and what one sees through glass have colours of their own. Everything
 * that is not named here wears the shape of its package, its lids in the colour of its brand.
 */
import { packages, products } from '../../data/index';
import type { Ink, ProductId } from '../../data/types';
import { colourOf } from './brands';

export interface Look {
  /** A shape in the pack `goods` with exactly the measure of the package. */
  shape: string;
  /** Colour slots 1 to 3. In jars and bottles: what is inside, then the lid. */
  inks: readonly [Ink, Ink, Ink];
}

/** The card that a column of bars stands in on the shelf: its colour, and that of the line along its foot. */
export type TrayInks = readonly [Ink, Ink];
const TRAYS: Readonly<Record<ProductId, TrayInks>> = {
  perlman_milk_chocolate: ['cocoa', 'blush'],
  perlman_dark_chocolate: ['mustard', 'ink'],
  perlman_nut_bar: ['mustard', 'bottle'],
  perlman_wafer_bar: ['butter', 'sea'],
  perlman_caramel_chews: ['cocoa', 'lamp'],
};
export const trayOf = (product: ProductId): TrayInks | null => TRAYS[product] ?? null;

const LOOKS: Readonly<Record<ProductId, { shape?: string; inks?: readonly [Ink, Ink?] }>> = {
  perlman_nut_bar: { shape: 'bar_film' },
  perlman_wafer_bar: { shape: 'bar_film' },
  perlman_caramel_chews: { shape: 'bar_bag' },
  bramble_end_plum_jam: { inks: ['berry', 'mustard'] },
  bramble_end_marmalade: { inks: ['apricot', 'bottle'] },
  bramble_end_honey: { inks: ['lamp', 'milk'] },
  ridolina_tomato_sauce: { shape: 'large_jar_lid', inks: ['tomato', 'bottle'] },
  ridolina_herb_sauce: { shape: 'large_jar_lid', inks: ['tomato', 'moss'] },
  ladle_and_co_brown_sauce: { inks: ['cocoa', 'coral'] },
  ladle_and_co_mustard: { inks: ['mustard', 'coral'] },
  olio_fronda_olive_oil: { inks: ['moss', 'ink'] },
  olio_fronda_wine_vinegar: { inks: ['plum', 'ink'] },
};

export const named = (): ProductId[] => [...new Set([...Object.keys(LOOKS), ...Object.keys(TRAYS)])];

export function lookOf(product: ProductId): Look {
  const { brand, package: shape } = products.get(product);
  const own = LOOKS[product];
  const colour = colourOf(brand);
  const [first = colour, second = colour] = own?.inks ?? [];
  return { shape: own?.shape ?? packages.get(shape).id, inks: [first, second, colour] };
}
