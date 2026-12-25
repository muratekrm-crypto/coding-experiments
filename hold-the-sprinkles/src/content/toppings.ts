// The ten toppings. Every one of them counts as a "sprinkle" (Handbook, rule 4).
// Variants are what colour orders ask for and what same-colour perks chain through.

/** The donut's shapes, and those only the bagel has (plates.ts; src/render/bagelmodels.ts). */
export type ToppingShape =
  | 'jimmy' | 'quin' | 'bead' | 'star' | 'pearl' | 'nut' | 'curl' | 'crystal' | 'leaf'
  | 'drop' | 'crescent' | 'scale' | 'bean' | 'ring' | 'corn' | 'seed' | 'slice' | 'block';

export interface VariantDef {
  /** String key suffix: variant.<topping>.<key> */
  key: string;
  /** Display colour, sRGB hex. */
  color: string;
  /**
   * The colour in colour-blind mode, sRGB hex. Chosen zone by zone so that, as lit in every time of day and
   * seen with protanopia, deuteranopia or tritanopia (simulated), every piece stands out from its zone's
   * frosting and keeps the hue its name says; where two pieces of a zone come close in colour, their
   * patterns tell them apart (tests/rules/look.test.ts).
   */
  safeColor: string;
  /**
   * The pattern drawn on the piece in colour-blind mode (src/render/pattern.ts, PATTERNS): 0 plain, 1 half,
   * 2 band, 3 ends, 4 stripes, 5 side (long pieces only). Each variant of a topping has its own.
   */
  pattern: number;
}

/** What a topping is made of, as the light sees it (src/render/glsl.ts, candyParts). */
export interface FinishDef {
  /** The lamp's small bright highlight: how bright, and how narrow (an exponent: 20 is waxy, 50 a sugar shell, 200 a crystal's facet). */
  glint: number;
  sharp: number;
  /** The soft sheen round it. */
  sheen: number;
  /** How much of the room it shows, looked at head-on (0..1). */
  room: number;
  /** How much of the light that falls on it passes through and comes out coloured (0..1). */
  through: number;
  /** 1 for metal: what it shows takes its colour, and it has hardly any light of its own. */
  metal: number;
  /** A coat of pearl: pink and green toward its edge (0..1). */
  pearl: number;
  /** What the tones of its model's faces do (src/render/shapes.ts: a nut's cut side, a crystal's facets): 0 nothing, 1 darker and clearer, 2 roasted browner and paler within, 3 (the bagel's) darker, and cream-coloured in its ribs, stripes and flesh. */
  tones: 0 | 1 | 2 | 3;
  /** How clear it is: what of the glaze under it its deep faces show. */
  clear: number;
  /** How much of the light reaches its foot, where it meets the glaze, and the glaze round that: little under what is thick, most under a thin curl. */
  foot: number;
}

export interface ToppingDef {
  id: string;
  shape: ToppingShape;
  /** Longest dimension in metres at the player's scale. */
  length: number;
  /** Thickness in metres. */
  thickness: number;
  finish: FinishDef;
  variants: VariantDef[];
}

export const TOPPINGS: ToppingDef[] = [
  {
    id: 'jimmies',
    shape: 'jimmy',
    length: 0.09,
    thickness: 0.02,
    finish: { glint: 3.6, sharp: 200, sheen: 0.12, room: 0.004, through: 0.34, metal: 0, pearl: 0, tones: 0, clear: 0, foot: 0.4 },
    variants: [
      { key: 'red', color: '#E8364F', safeColor: '#C30F3C', pattern: 1 },
      { key: 'orange', color: '#FF8A2B', safeColor: '#E1690F', pattern: 3 },
      { key: 'yellow', color: '#FFD23F', safeColor: '#F0E13C', pattern: 0 },
      { key: 'green', color: '#3DBE6C', safeColor: '#6EE66E', pattern: 4 },
      { key: 'blue', color: '#3D8BFF', safeColor: '#7896FF', pattern: 2 },
      { key: 'purple', color: '#9B5DE5', safeColor: '#965AE1', pattern: 5 },
    ],
  },
  {
    id: 'chocolate',
    shape: 'jimmy',
    length: 0.085,
    thickness: 0.021,
    finish: { glint: 1.1, sharp: 90, sheen: 0.3, room: 0.008, through: 0.06, metal: 0, pearl: 0, tones: 0, clear: 0, foot: 0.4 },
    variants: [
      { key: 'dark', color: '#3B2218', safeColor: '#3C1E0F', pattern: 0 },
      { key: 'milk', color: '#8A5536', safeColor: '#965A3C', pattern: 2 },
      { key: 'white', color: '#FFF3DE', safeColor: '#F0FFF0', pattern: 3 },
    ],
  },
  {
    id: 'quins',
    shape: 'quin',
    length: 0.07,
    thickness: 0.008,
    finish: { glint: 3, sharp: 360, sheen: 0.1, room: 0.008, through: 0.4, metal: 0, pearl: 0, tones: 0, clear: 0, foot: 0.4 },
    variants: [
      { key: 'pink', color: '#FF5C9E', safeColor: '#D22D87', pattern: 1 },
      { key: 'yellow', color: '#FFD84A', safeColor: '#F0B41E', pattern: 0 },
      { key: 'mint', color: '#4FD6B0', safeColor: '#78E196', pattern: 2 },
      { key: 'white', color: '#FFFBF2', safeColor: '#E1FFFF', pattern: 3 },
      { key: 'coral', color: '#FF7A59', safeColor: '#FF5A3C', pattern: 4 },
    ],
  },
  {
    id: 'nonpareils',
    shape: 'bead',
    length: 0.045,
    thickness: 0.045,
    finish: { glint: 4.5, sharp: 240, sheen: 0.12, room: 0.01, through: 0.3, metal: 0, pearl: 0, tones: 0, clear: 0, foot: 0.4 },
    variants: [
      { key: 'white', color: '#FFFDF6', safeColor: '#FFFFFF', pattern: 1 },
      { key: 'red', color: '#E3324B', safeColor: '#C30F3C', pattern: 0 },
      { key: 'blue', color: '#3A7DF0', safeColor: '#2D78F0', pattern: 2 },
      { key: 'yellow', color: '#FFD23F', safeColor: '#FFD23C', pattern: 3 },
      { key: 'pink', color: '#FF7DB4', safeColor: '#C8469B', pattern: 4 },
    ],
  },
  {
    id: 'stars',
    shape: 'star',
    length: 0.085,
    thickness: 0.014,
    finish: { glint: 0.7, sharp: 60, sheen: 0.12, room: 0.007, through: 0.3, metal: 0, pearl: 0, tones: 0, clear: 0, foot: 0.4 },
    variants: [
      { key: 'yellow', color: '#FFD23F', safeColor: '#FFD23C', pattern: 0 },
      { key: 'pink', color: '#FF6FAE', safeColor: '#E13C87', pattern: 1 },
      { key: 'white', color: '#FFFBF0', safeColor: '#F0FFF0', pattern: 3 },
      { key: 'orange', color: '#FF9440', safeColor: '#C3690F', pattern: 2 },
    ],
  },
  {
    id: 'pearls',
    shape: 'pearl',
    length: 0.06,
    thickness: 0.06,
    finish: { glint: 4.5, sharp: 200, sheen: 0.2, room: 0.03, through: 0.18, metal: 0, pearl: 0.7, tones: 0, clear: 0, foot: 0.4 },
    variants: [
      { key: 'ivory', color: '#FFF4DC', safeColor: '#E1E1A5', pattern: 0 },
      { key: 'blush', color: '#FFB3C7', safeColor: '#FF6496', pattern: 1 },
      { key: 'silver', color: '#C9CED6', safeColor: '#A5C3D2', pattern: 2 },
    ],
  },
  {
    id: 'nuts',
    shape: 'nut',
    length: 0.075,
    thickness: 0.04,
    finish: { glint: 0.12, sharp: 24, sheen: 0.06, room: 0.006, through: 0.18, metal: 0, pearl: 0, tones: 2, clear: 0, foot: 0.4 },
    variants: [
      { key: 'almond', color: '#D9A86A', safeColor: '#8C6432', pattern: 2 }, // toasted: raw almond (#E8C89A) all but vanished on the cream frosting
      { key: 'hazelnut', color: '#9A6238', safeColor: '#4B2D00', pattern: 0 },
      { key: 'pistachio', color: '#9CB85C', safeColor: '#96B44B', pattern: 1 },
    ],
  },
  {
    id: 'coconut',
    shape: 'curl',
    length: 0.1,
    thickness: 0.012,
    finish: { glint: 0.2, sharp: 20, sheen: 0.06, room: 0.008, through: 0.75, metal: 0, pearl: 0, tones: 2, clear: 0, foot: 0.85 },
    variants: [
      { key: 'snow', color: '#FFFCF2', safeColor: '#FFE1F0', pattern: 1 },
      { key: 'golden', color: '#E9B25A', safeColor: '#B4870F', pattern: 3 },
      { key: 'toasted', color: '#8F5A2A', safeColor: '#693C0F', pattern: 0 },
    ],
  },
  {
    id: 'rockcandy',
    shape: 'crystal',
    length: 0.08,
    thickness: 0.05,
    finish: { glint: 3, sharp: 90, sheen: 0.1, room: 0.02, through: 0.55, metal: 0, pearl: 0, tones: 1, clear: 1, foot: 0.4 },
    variants: [
      { key: 'ice', color: '#E6F7FF', safeColor: '#E1FFF0', pattern: 0 },
      { key: 'amber', color: '#FFB84A', safeColor: '#FFB44B', pattern: 2 },
      { key: 'rose', color: '#FF8FB8', safeColor: '#D25A87', pattern: 1 },
      { key: 'aqua', color: '#5EE0D2', safeColor: '#00E1F0', pattern: 3 },
    ],
  },
  {
    id: 'goldleaf',
    shape: 'leaf',
    length: 0.095,
    thickness: 0.004,
    finish: { glint: 1.6, sharp: 110, sheen: 0.2, room: 0.7, through: 0, metal: 1, pearl: 0, tones: 1, clear: 0, foot: 0.4 },
    variants: [
      { key: 'gold', color: '#FFCB3D', safeColor: '#F0D22D', pattern: 0 },
      { key: 'rosegold', color: '#F2A07E', safeColor: '#F09678', pattern: 1 },
      { key: 'whitegold', color: '#F4EFD8', safeColor: '#E1FFF0', pattern: 2 },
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
  finish: { glint: 3, sharp: 200, sheen: 0.12, room: 0.012, through: 0.35, metal: 0, pearl: 0, tones: 0, clear: 0, foot: 0.4 },
  /** One colour per granule, largest granule first, sRGB hex. */
  granules: ['#FF2E88', '#2F86FF', '#FF7AB8', '#FFF3F8'],
} as const;
