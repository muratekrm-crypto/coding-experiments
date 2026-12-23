/** All that has been drawn: one file per brand with its rules in brands/, and one with its products in products/. */
import type { BrandId, ProductId } from '../data/types';
import type { Label, LabelBrand } from './types';

const brands = import.meta.glob<LabelBrand>('./brands/*.ts', { eager: true, import: 'brand' });
const labels = import.meta.glob<Record<ProductId, Label>>('./products/*.ts', { eager: true, import: 'labels' });

export const brandOf = (id: BrandId): LabelBrand | undefined => brands[`./brands/${id}.ts`];
export const labelsOf = (id: BrandId): Record<ProductId, Label> | undefined => labels[`./products/${id}.ts`];
