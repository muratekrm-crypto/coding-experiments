import type { StoreCategory } from '@/engine/types';

/**
 * Design tokens — quiet luxury retail: warm ivory ground, ink navy
 * chrome, antique brass accents, one confident blue reserved for the
 * route. Functional map colors (origin/destination) stay muted but
 * unmistakable.
 */
export const Palette = {
  /** Route + interactive emphasis on the map. */
  primary: '#2B6CB8',
  primarySoft: '#E7EEF6',

  /** Brand accent — badges, kickers, highlights. */
  brass: '#A5804A',
  brassSoft: '#F0E9DB',

  /** CTA / selected chrome. */
  ink: '#1E2A3A',

  origin: '#1E7A4F',
  originSoft: '#E4F0E9',
  destination: '#B3362B',
  destinationSoft: '#F7E7E3',

  bg: '#F5F3EE',
  surface: '#FFFFFF',
  text: '#1A2433',
  textSecondary: '#67707E',
  border: '#DDD7CA',
  divider: '#E7E2D8',

  mapFloor: '#EAE6DD',
  mapCorridor: '#FFFFFF',
  mapVoid: '#F4F0E7',
  mapStoreStroke: '#FFFFFF',
} as const;

export const Fonts = {
  /** Serif display face for the wordmark, mall names and screen titles. */
  display: 'DMSerifDisplay_400Regular',
} as const;

export const Radius = { sm: 10, md: 14, lg: 18, xl: 28 } as const;

export const Spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;

export interface CategoryStyle {
  label: string;
  fill: string;
  dot: string;
}

export const CATEGORY_STYLE: Record<StoreCategory, CategoryStyle> = {
  fashion: { label: 'Fashion', fill: '#EFE6F5', dot: '#7A4E9E' },
  shoes: { label: 'Shoes & Bags', fill: '#F6E4DF', dot: '#A8503C' },
  sports: { label: 'Sports & Outdoor', fill: '#E2EEE4', dot: '#2F7D51' },
  electronics: { label: 'Electronics', fill: '#E2EAF3', dot: '#34618F' },
  beauty: { label: 'Beauty & Care', fill: '#F7E3EC', dot: '#B04A78' },
  jewelry: { label: 'Jewelry & Watches', fill: '#F5EDD8', dot: '#967716' },
  home: { label: 'Home & Living', fill: '#E2EFEF', dot: '#2F7D7D' },
  'books-toys': { label: 'Books, Toys & Kids', fill: '#F6EADC', dot: '#B06B26' },
  food: { label: 'Food Court & Dining', fill: '#F7E9D9', dot: '#AD6A1F' },
  cafe: { label: 'Cafés & Dessert', fill: '#EDE7E1', dot: '#6F5844' },
  market: { label: 'Supermarket', fill: '#E1EFE2', dot: '#2F6B3C' },
  entertainment: { label: 'Cinema & Fun', fill: '#E6E6F4', dot: '#4C4CA6' },
  department: { label: 'Department Store', fill: '#ECECEC', dot: '#55606C' },
  services: { label: 'Services', fill: '#E9EDEA', dot: '#4A6159' },
};

/** Truncate long store names for on-map labels. */
export function mapLabel(name: string, max = 9): string {
  return name.length > max ? `${name.slice(0, max - 1)}…` : name;
}
