/**
 * The colours of the game by name (docs/style.md, section 3). A vertex carries the index, never the
 * colour, so a look can move the whole palette. `tests/render/style.test.ts` keeps this list and the
 * document in step, because packs are built from the document.
 */
export const PALETTE = {
  sanayi_blue: '2E6A8E', tile_blue: '6FB1AE', mustard: 'D8A02A', tomato: 'C4412E', cream: 'EDE0C2', oil_black: '1D1B1A',
  white: 'ECE8DD', chalk: 'DAD5C8', grey_warm: '8F887C', grey_cool: '7D8588', grey_dark: '4B4A48', charcoal: '363433', black: '201E1D',
  plaster_old: 'CDBFA6', plaster_blue: '8FB3B5', plaster_green: '9DB08A', concrete: '8B857B', concrete_dark: '5E5A54',
  asphalt: '3E3D3D', brick: 'A4563C', tin_roof: '7E8688',
  iron: '55585A', aluminium: 'A9ABAA', steel: '9BA1A5', chrome: 'DDE1E3', brass: 'B9903F', copper: 'B66C43', zinc: '8F9799',
  rust: '8B4524', rust_light: 'B5682F', soot: '191716',
  pine: 'C59A66', oak: '9A6E43', walnut: '5D402B', card: 'B58E5F', paper: 'E9DFC6', paper_yellow: 'E6CF8E', ink: '24303F', carbon_blue: '3C4F86',
  red: 'B5322A', orange: 'D9742B', yellow: 'E8B022', green: '4E7B50', green_dark: '24493A', turquoise: '4FA39A', blue: '356A9C',
  blue_pale: 'A8C6D1', navy: '25364F', purple: '6B4A74', pink: 'E3A0A5', brown: '6A4630', beige: 'CDB48C', olive: '6E6A3E',
  rubber: '3B3937', hose: '45413D', belt: '32302E', bakelite_brown: '4A2A1C', bakelite_black: '2B2826', wire_red: 'B0352B',
  wire_blue: '2F5F93', wire_yellow: 'D9B23A', wire_green: '4C7A49', overall_blue: '34567C', overall_worn: '6D86A0', rag_red: 'A84A3B',
  rag_grey: '9C978C', wool_grey: '77736C', wool_cream: 'DCCFB2', felt_brown: '5F4634',
  skin_1: 'E0B08C', skin_2: 'D29A74', skin_3: 'BE8460', skin_4: '9C6545', skin_red: 'C2654F', lip: 'A85649',
  hair_black: '23201F', hair_brown: '4A3224', hair_grey: '98948D', hair_white: 'D9D5CC', hair_red: '8A3E24',
  coolant: '7FBF6A', oil_fresh: 'C8902E', oil_old: '1F1712', petrol: 'D9C27A', tea: 'A2401C',
  glow_warm: 'FFD49A', glow_cool: 'DCEBFF', glow_red: 'FF5A3C', glow_orange: 'FF9B3D', glow_green: '9BE28C',
  sour_cherry: '6E2230',
} as const;

export type ColourName = keyof typeof PALETTE;
export type Palette = Readonly<Record<ColourName, string>>;

export const COLOUR_NAMES = Object.keys(PALETTE) as readonly ColourName[];

/** Colours an object brings along itself. */
export const SLOTS = ['paint_a', 'paint_b', 'trim', 'cloth_a', 'cloth_b', 'skin', 'hair', 'extra'] as const;
export type SlotName = (typeof SLOTS)[number];
/** A colour of the palette, or one of its own as `#rrggbb`. */
export type Colour = ColourName | `#${string}`;
export type Slots = Partial<Readonly<Record<SlotName, Colour>>>;

export const FIRST_SLOT = 240;

export const SLOT_DEFAULTS: Readonly<Record<SlotName, ColourName>> = {
  paint_a: 'cream', paint_b: 'turquoise', trim: 'chrome', cloth_a: 'overall_blue',
  cloth_b: 'wool_grey', skin: 'skin_2', hair: 'hair_grey', extra: 'mustard',
};

/** Slots that stay slots when parts are merged, so that whatever they became can still be painted. */
export const UNPAINTED = Object.fromEntries(SLOTS.map((slot) => [slot, slot as string as Colour])) as Slots;

const INDEX = new Map<string, number>([
  ...COLOUR_NAMES.map((name, i) => [name, i] as const),
  ...SLOTS.map((name, i) => [name, FIRST_SLOT + i] as const),
]);

/** The number a vertex carries for a colour. */
export function colourIndex(name: ColourName | SlotName): number {
  const index = INDEX.get(name);
  if (index === undefined) throw new Error(`The palette has no colour "${name}"`);
  return index;
}

export type Rgb = readonly [number, number, number];

const toLinear = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** `RRGGBB`, with or without `#`, in linear light. */
export function linear(hex: string): Rgb {
  const digits = hex.replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(digits)) throw new Error(`"${hex}" is not a colour like 2E6A8E`);
  const channel = (at: number) => toLinear(parseInt(digits.slice(at, at + 2), 16) / 255);
  return [channel(0), channel(2), channel(4)];
}

export function linearColour(colour: Colour, palette: Palette = PALETTE): Rgb {
  if (colour.startsWith('#')) return linear(colour);
  const hex = palette[colour as ColourName];
  if (hex === undefined) throw new Error(`The palette has no colour "${colour}"`);
  return linear(hex);
}
