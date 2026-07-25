import type { StoreCategory } from '@/engine/types';

/**
 * Design tokens. The palette deliberately nods to familiar map apps:
 * blue routes, green origin, red destination, calm grey chrome.
 */
export const Palette = {
  primary: '#1A73E8',
  primarySoft: '#E8F0FE',
  origin: '#188038',
  originSoft: '#E6F4EA',
  destination: '#D93025',
  destinationSoft: '#FCE8E6',
  amber: '#F9AB00',

  bg: '#F8F9FA',
  surface: '#FFFFFF',
  text: '#202124',
  textSecondary: '#5F6368',
  border: '#DADCE0',
  divider: '#E8EAED',

  mapFloor: '#E9EDF1',
  mapCorridor: '#FFFFFF',
  mapVoid: '#F2F7FD',
  mapStoreStroke: '#FFFFFF',
} as const;

export const Radius = { sm: 8, md: 12, lg: 16, xl: 24 } as const;

export const Spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;

export interface CategoryStyle {
  label: string;
  fill: string;
  dot: string;
}

export const CATEGORY_STYLE: Record<StoreCategory, CategoryStyle> = {
  fashion: { label: 'Fashion', fill: '#EFE3FC', dot: '#8430CE' },
  shoes: { label: 'Shoes & Bags', fill: '#FCE9E7', dot: '#C5221F' },
  sports: { label: 'Sports & Outdoor', fill: '#E2F2E6', dot: '#188038' },
  electronics: { label: 'Electronics', fill: '#E4EEFC', dot: '#1A73E8' },
  beauty: { label: 'Beauty & Care', fill: '#FCE4F1', dot: '#D01884' },
  jewelry: { label: 'Jewelry & Watches', fill: '#FCF3D7', dot: '#B0770A' },
  home: { label: 'Home & Living', fill: '#DFF3F5', dot: '#0F9AA6' },
  'books-toys': { label: 'Books, Toys & Kids', fill: '#FCEADD', dot: '#E8710A' },
  food: { label: 'Food Court & Dining', fill: '#FBEBD9', dot: '#D56E0C' },
  cafe: { label: 'Cafés & Dessert', fill: '#EFE9E5', dot: '#795548' },
  market: { label: 'Supermarket', fill: '#DEF0E3', dot: '#137333' },
  entertainment: { label: 'Cinema & Fun', fill: '#E6E9F7', dot: '#4356C0' },
  department: { label: 'Department Store', fill: '#EDF0F2', dot: '#5F6368' },
};

/** Truncate long store names for on-map labels. */
export function mapLabel(name: string, max = 9): string {
  return name.length > max ? `${name.slice(0, max - 1)}…` : name;
}
