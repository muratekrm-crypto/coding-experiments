// The ten toppings. Every one of them counts as a "sprinkle" (Handbook, rule 4).
// Variants are what colour orders ask for and what same-colour perks chain through.

export type ToppingShape = 'jimmy' | 'quin' | 'bead' | 'star' | 'pearl' | 'nut' | 'curl' | 'crystal' | 'leaf';

export interface VariantDef {
  /** String key suffix: variant.<topping>.<key> */
  key: string;
  /** Display colour, sRGB hex. */
  color: string;
  /** Colour-blind-safe replacement (Okabe-Ito family), used with the pattern. */
  safeColor: string;
  /** Pattern index 0..5 drawn on the sprinkle in colour-blind mode: plain, stripe, dots, band, split, ring. */
  pattern: number;
}

export interface ToppingDef {
  id: string;
  shape: ToppingShape;
  /** Longest dimension in metres at the player's scale. */
  length: number;
  /** Thickness in metres. */
  thickness: number;
  /** How shiny the piece is, 0..1 (candy sheen vs. matte nut). */
  gloss: number;
  variants: VariantDef[];
}

const OI = {
  orange: '#E69F00',
  sky: '#56B4E9',
  green: '#009E73',
  yellow: '#F0E442',
  blue: '#0072B2',
  vermilion: '#D55E00',
  purple: '#CC79A7',
  black: '#1A1A1A',
  white: '#FFFFFF',
};

export const TOPPINGS: ToppingDef[] = [
  {
    id: 'jimmies',
    shape: 'jimmy',
    length: 0.09,
    thickness: 0.02,
    gloss: 0.55,
    variants: [
      { key: 'red', color: '#E8364F', safeColor: OI.vermilion, pattern: 0 },
      { key: 'orange', color: '#FF8A2B', safeColor: OI.orange, pattern: 1 },
      { key: 'yellow', color: '#FFD23F', safeColor: OI.yellow, pattern: 2 },
      { key: 'green', color: '#3DBE6C', safeColor: OI.green, pattern: 3 },
      { key: 'blue', color: '#3D8BFF', safeColor: OI.blue, pattern: 4 },
      { key: 'purple', color: '#9B5DE5', safeColor: OI.purple, pattern: 5 },
    ],
  },
  {
    id: 'chocolate',
    shape: 'jimmy',
    length: 0.085,
    thickness: 0.021,
    gloss: 0.4,
    variants: [
      { key: 'dark', color: '#3B2218', safeColor: OI.black, pattern: 0 },
      { key: 'milk', color: '#8A5536', safeColor: OI.orange, pattern: 1 },
      { key: 'white', color: '#FFF3DE', safeColor: OI.white, pattern: 2 },
    ],
  },
  {
    id: 'quins',
    shape: 'quin',
    length: 0.07,
    thickness: 0.008,
    gloss: 0.35,
    variants: [
      { key: 'pink', color: '#FF5C9E', safeColor: OI.purple, pattern: 0 },
      { key: 'yellow', color: '#FFD84A', safeColor: OI.yellow, pattern: 1 },
      { key: 'mint', color: '#4FD6B0', safeColor: OI.green, pattern: 2 },
      { key: 'white', color: '#FFFBF2', safeColor: OI.white, pattern: 3 },
      { key: 'coral', color: '#FF7A59', safeColor: OI.vermilion, pattern: 4 },
    ],
  },
  {
    id: 'nonpareils',
    shape: 'bead',
    length: 0.045,
    thickness: 0.045,
    gloss: 0.6,
    variants: [
      { key: 'white', color: '#FFFDF6', safeColor: OI.white, pattern: 0 },
      { key: 'red', color: '#E3324B', safeColor: OI.vermilion, pattern: 1 },
      { key: 'blue', color: '#3A7DF0', safeColor: OI.blue, pattern: 2 },
      { key: 'yellow', color: '#FFD23F', safeColor: OI.yellow, pattern: 3 },
      { key: 'pink', color: '#FF7DB4', safeColor: OI.purple, pattern: 4 },
    ],
  },
  {
    id: 'stars',
    shape: 'star',
    length: 0.085,
    thickness: 0.014,
    gloss: 0.45,
    variants: [
      { key: 'yellow', color: '#FFD23F', safeColor: OI.yellow, pattern: 0 },
      { key: 'pink', color: '#FF6FAE', safeColor: OI.purple, pattern: 1 },
      { key: 'white', color: '#FFFBF0', safeColor: OI.white, pattern: 2 },
      { key: 'orange', color: '#FF9440', safeColor: OI.orange, pattern: 3 },
    ],
  },
  {
    id: 'pearls',
    shape: 'pearl',
    length: 0.06,
    thickness: 0.06,
    gloss: 0.9,
    variants: [
      { key: 'ivory', color: '#FFF4DC', safeColor: OI.white, pattern: 0 },
      { key: 'blush', color: '#FFB3C7', safeColor: OI.purple, pattern: 1 },
      { key: 'silver', color: '#C9CED6', safeColor: OI.sky, pattern: 2 },
    ],
  },
  {
    id: 'nuts',
    shape: 'nut',
    length: 0.075,
    thickness: 0.04,
    gloss: 0.12,
    variants: [
      { key: 'almond', color: '#D9A86A', safeColor: OI.yellow, pattern: 0 }, // toasted: raw almond (#E8C89A) all but vanished on the cream frosting
      { key: 'hazelnut', color: '#9A6238', safeColor: OI.vermilion, pattern: 1 },
      { key: 'pistachio', color: '#9CB85C', safeColor: OI.green, pattern: 2 },
    ],
  },
  {
    id: 'coconut',
    shape: 'curl',
    length: 0.1,
    thickness: 0.012,
    gloss: 0.15,
    variants: [
      { key: 'snow', color: '#FFFCF2', safeColor: OI.white, pattern: 0 },
      { key: 'golden', color: '#E9B25A', safeColor: OI.orange, pattern: 1 },
      { key: 'toasted', color: '#8F5A2A', safeColor: OI.vermilion, pattern: 2 },
    ],
  },
  {
    id: 'rockcandy',
    shape: 'crystal',
    length: 0.08,
    thickness: 0.05,
    gloss: 1.0,
    variants: [
      { key: 'ice', color: '#E6F7FF', safeColor: OI.white, pattern: 0 },
      { key: 'amber', color: '#FFB84A', safeColor: OI.orange, pattern: 1 },
      { key: 'rose', color: '#FF8FB8', safeColor: OI.purple, pattern: 2 },
      { key: 'aqua', color: '#5EE0D2', safeColor: OI.sky, pattern: 3 },
    ],
  },
  {
    id: 'goldleaf',
    shape: 'leaf',
    length: 0.095,
    thickness: 0.004,
    gloss: 1.0,
    variants: [
      { key: 'gold', color: '#FFCB3D', safeColor: OI.yellow, pattern: 0 },
      { key: 'rosegold', color: '#F2A07E', safeColor: OI.vermilion, pattern: 1 },
      { key: 'whitegold', color: '#F4EFD8', safeColor: OI.white, pattern: 2 },
    ],
  },
];

/**
 * How a piece of popping candy looks (docs/SPEC.md, "Popping candy": a piece is
 * one of the 31,415,926 like any other sprinkle; only its look and its fuse
 * differ). A small cluster of fused granules, largest first, each in its own
 * colour, that now and then fizzes with a glint. Beyond the range where pieces
 * are models it is painted in the mix of its granules' colours, weighted by
 * their size (src/render/shapes.ts), so nothing changes as the player walks up.
 */
export const POPPING_CANDY = {
  /** Across the cluster and its height, metres. */
  length: 0.078,
  thickness: 0.027,
  gloss: 0.95,
  /** One colour per granule, largest granule first, sRGB hex. */
  granules: ['#FF2E88', '#2F86FF', '#FF7AB8', '#FFF3F8'],
} as const;
