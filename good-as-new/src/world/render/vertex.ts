/**
 * What one vertex of the set carries, and the numbers behind the names that packs use.
 *
 * Packs name their materials and colours, the graphics card gets an index. The tables here are those
 * of docs/style.md, in the same order; `tests/pack.test.ts` compares the two.
 */

/** Everything a vertex may have, as the graphics card reads it. Normalised bytes arrive as 0..1 or -1..1. */
export const ATTRIBUTES = {
  /** Metres. */
  position: { size: 3, normalized: false },
  /** Not one unit long: that makes three bytes ten times finer. The shader has to normalise it. */
  normal: { size: 4, normalized: true },
  /** Detail coordinates in metres, V along the grain. */
  uv: { size: 2, normalized: false },
  /** A place of its own for every face, 0..1. Only some meshes have it. */
  uv1: { size: 2, normalized: true },
  /** Craft material, palette colour, shine (`SHINE_NEUTRAL` is as usual), flags. Whole numbers. */
  mat: { size: 4, normalized: false },
  /** Openness (1 in the open, 0 in a corner), rubbed bare edge, dirt in hollows, oil or water. */
  mask: { size: 4, normalized: true },
  /** Up to four bones of the skin, and how much each of them pulls. */
  joints: { size: 4, normalized: false },
  weights: { size: 4, normalized: true },
} as const;

export type AttributeName = keyof typeof ATTRIBUTES;

// `mat.w`
export const GLOWS = 1;
export const STAYS_CLEAN = 2;
export const STROKES = 4;

/** `mat.z`: 255 is a good deal shinier than usual, 1 a good deal duller. */
export const SHINE_NEUTRAL = 128;

export const CRAFT_NAMES = [
  'paint', 'enamel', 'cast', 'steel', 'chrome', 'brass', 'sheet', 'rust', 'rubber', 'bakelite', 'vinyl', 'felt',
  'knit', 'weave', 'clay', 'hair', 'wood', 'wood_painted', 'cardboard', 'paper', 'plaster', 'concrete', 'tile',
  'sponge', 'resin', 'lens', 'rope', 'asphalt', 'foil', 'gasket', 'porcelain', 'glow',
] as const;

export type CraftName = (typeof CRAFT_NAMES)[number];

/** Colours by name, `RRGGBB`. */
export const PALETTE = {
  sanayi_blue: '2E6A8E', tile_blue: '6FB1AE', mustard: 'D8A02A', tomato: 'C4412E', cream: 'EDE0C2',
  oil_black: '1D1B1A', white: 'ECE8DD', chalk: 'DAD5C8', grey_warm: '8F887C', grey_cool: '7D8588',
  grey_dark: '4B4A48', charcoal: '2F2E2D', black: '171615', plaster_old: 'CDBFA6', plaster_blue: '8FB3B5',
  plaster_green: '9DB08A', concrete: '8B857B', concrete_dark: '5E5A54', asphalt: '3E3D3D', brick: 'A4563C',
  tin_roof: '7E8688', iron: '55585A', aluminium: 'A9ABAA', steel: '9BA1A5', chrome: 'DDE1E3', brass: 'B9903F',
  copper: 'B66C43', zinc: '8F9799', rust: '8B4524', rust_light: 'B5682F', soot: '191716', pine: 'C59A66',
  oak: '9A6E43', walnut: '5D402B', card: 'B58E5F', paper: 'E9DFC6', paper_yellow: 'E6CF8E', ink: '24303F',
  carbon_blue: '3C4F86', red: 'B5322A', orange: 'D9742B', yellow: 'E8B022', green: '4E7B50', green_dark: '24493A',
  turquoise: '4FA39A', blue: '356A9C', blue_pale: 'A8C6D1', navy: '25364F', purple: '6B4A74', pink: 'E3A0A5',
  brown: '6A4630', beige: 'CDB48C', olive: '6E6A3E', rubber: '2A2928', hose: '33302D', belt: '252423',
  bakelite_brown: '4A2A1C', bakelite_black: '201E1D', wire_red: 'B0352B', wire_blue: '2F5F93', wire_yellow: 'D9B23A',
  wire_green: '4C7A49', overall_blue: '34567C', overall_worn: '6D86A0', rag_red: 'A84A3B', rag_grey: '9C978C',
  wool_grey: '77736C', wool_cream: 'DCCFB2', felt_brown: '5F4634', skin_1: 'E0B08C', skin_2: 'D29A74',
  skin_3: 'BE8460', skin_4: '9C6545', skin_red: 'C2654F', lip: 'A85649', hair_black: '23201F', hair_brown: '4A3224',
  hair_grey: '98948D', hair_white: 'D9D5CC', hair_red: '8A3E24', coolant: '7FBF6A', oil_fresh: 'C8902E',
  oil_old: '1F1712', petrol: 'D9C27A', tea: 'A2401C', glow_warm: 'FFD49A', glow_cool: 'DCEBFF', glow_red: 'FF5A3C',
  glow_orange: 'FF9B3D', glow_green: '9BE28C', sour_cherry: '6E2230',
} as const;

export type ColourName = keyof typeof PALETTE;

/** Colours an object brings along itself, such as the paint of a car. They come after the palette. */
export const SLOTS = ['paint_a', 'paint_b', 'trim', 'cloth_a', 'cloth_b', 'skin', 'hair', 'extra'] as const;

export type SlotName = (typeof SLOTS)[number];

export const FIRST_SLOT = 240;

/** What a slot looks like until somebody fills it. */
export const SLOT_DEFAULTS: Readonly<Record<SlotName, ColourName>> = {
  paint_a: 'cream', paint_b: 'turquoise', trim: 'chrome', cloth_a: 'overall_blue', cloth_b: 'wool_grey',
  skin: 'skin_2', hair: 'hair_grey', extra: 'mustard',
};

const CRAFT_INDEX = new Map<string, number>(CRAFT_NAMES.map((name, i) => [name, i]));
const COLOUR_INDEX = new Map<string, number>([
  ...Object.keys(PALETTE).map((name, i) => [name, i] as const),
  ...SLOTS.map((name, i) => [name, FIRST_SLOT + i] as const),
]);

/** `mat.x` for a material. */
export function craftIndex(name: string): number {
  const index = CRAFT_INDEX.get(name);
  if (index === undefined) throw new Error(`There is no craft material "${name}"`);
  return index;
}

/** `mat.y` for a colour or a slot. */
export function colourIndex(name: string): number {
  const index = COLOUR_INDEX.get(name);
  if (index === undefined) throw new Error(`The palette has no colour "${name}"`);
  return index;
}
