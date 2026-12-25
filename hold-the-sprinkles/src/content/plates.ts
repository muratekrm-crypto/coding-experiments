// What is on the plate. The first shift's order is one donut, hold the sprinkles. Once a shift has ended, Table 7 can
// have the other one: "one everything bagel, hold everything" (docs/SPEC.md, "Stretch goals"; job S-4). It is the same
// ring with another look and other words: the same count in the same places, the same prices, the same machines.
//
// The rules read ZONES and TOPPINGS and nothing here: what they read of a plate (shares, values, how many colours a kind
// has) is the donut's on every plate, taken over below and held by tests/content/plates.test.ts. What the eye reads
// (names, shapes, colours, finishes) is each plate's own. GameState.plate says which one a shift is on.

import { TOPPINGS, type FinishDef, type ToppingDef, type ToppingShape, type VariantDef } from './toppings.ts';
import { ZONES, type ZoneDef } from './zones.ts';

export interface PlateDef {
  id: 'donut' | 'bagel';
  /** In the order of ZONES and TOPPINGS, whose numbers the rules go by. */
  zones: readonly ZoneDef[];
  toppings: readonly ToppingDef[];
}

export const PLATE_DONUT = 0;
export const PLATE_BAGEL = 1;

/** How a zone of another plate looks: its name's key, its ground (cream cheese), and the crust under it. */
type ZoneLook = Pick<ZoneDef, 'key' | 'frosting' | 'glazeTint' | 'blendCap'>;
/** How a kind of piece of another plate looks (its models: src/render/bagelmodels.ts). As long as the kind it stands for, so that nothing about reach, pouches or detail changes. */
interface KindLook {
  id: string;
  shape: ToppingShape;
  thickness: number;
  finish: FinishDef;
  variants: readonly VariantDef[];
}

/** Ten cream cheeses, each on its stretch of the crust. */
const BAGEL_ZONES: readonly ZoneLook[] = [
  { key: 'plain', frosting: '#FBF1DC', glazeTint: '#EEBD66', blendCap: [0, 0.5] },
  { key: 'rye', frosting: '#F7A6B8', glazeTint: '#F2A56E', blendCap: [1, 1] },
  { key: 'onion', frosting: '#F59B78', glazeTint: '#D39442', blendCap: [0.15, 0.05] },
  { key: 'poppy', frosting: '#F4CB5A', glazeTint: '#E77E58', blendCap: [1, 1] },
  { key: 'chilli', frosting: '#A9DDC8', glazeTint: '#C57528', blendCap: [0.45, 1] },
  { key: 'pepper', frosting: '#8F86D6', glazeTint: '#A97D42', blendCap: [0.3, 0.4] },
  { key: 'seeds', frosting: '#D8623F', glazeTint: '#9E5D21', blendCap: [1, 0.75] },
  { key: 'garlic', frosting: '#9CC96B', glazeTint: '#8C684A', blendCap: [0.35, 0.4] },
  { key: 'salt', frosting: '#A8326A', glazeTint: '#86411E', blendCap: [0.3, 1] },
  { key: 'end', frosting: '#3D2A5E', glazeTint: '#6C4227', blendCap: [1, 0] },
];

const BAGEL_KINDS: readonly KindLook[] = [
  {
    id: 'sesame',
    shape: 'drop',
    thickness: 0.016,
    finish: { glint: 1.3, sharp: 70, sheen: 0.26, room: 0.006, through: 0.3, metal: 0, pearl: 0, tones: 3, clear: 0, foot: 0.4 },
    variants: [
      { key: 'golden', color: '#D99A35', safeColor: '#CF962A', pattern: 0 },
      { key: 'toasted', color: '#8A4F24', safeColor: '#5F2800', pattern: 1 },
      { key: 'black', color: '#26222B', safeColor: '#26222B', pattern: 2 },
      { key: 'red', color: '#B7352C', safeColor: '#BB3D2E', pattern: 3 },
      { key: 'wasabi', color: '#6DA83A', safeColor: '#77B965', pattern: 4 },
      { key: 'plum', color: '#8E4585', safeColor: '#8E4585', pattern: 5 },
    ],
  },
  {
    id: 'longseeds',
    shape: 'crescent',
    thickness: 0.021,
    finish: { glint: 0.35, sharp: 36, sheen: 0.14, room: 0.005, through: 0.12, metal: 0, pearl: 0, tones: 3, clear: 0, foot: 0.4 },
    variants: [
      { key: 'caraway', color: '#4A2E1C', safeColor: '#4A2E1C', pattern: 0 },
      { key: 'cumin', color: '#A8742E', safeColor: '#A8742E', pattern: 2 },
      { key: 'fennel', color: '#B9D68A', safeColor: '#B9D68A', pattern: 3 },
    ],
  },
  {
    id: 'onion',
    shape: 'scale',
    thickness: 0.018,
    finish: { glint: 0.9, sharp: 50, sheen: 0.2, room: 0.008, through: 0.62, metal: 0, pearl: 0, tones: 2, clear: 0, foot: 0.7 },
    variants: [
      { key: 'red', color: '#9C3B6E', safeColor: '#9F3A6E', pattern: 1 },
      { key: 'golden', color: '#F3CE58', safeColor: '#D7BC3A', pattern: 0 },
      { key: 'spring', color: '#6FB04A', safeColor: '#68AB51', pattern: 2 },
      { key: 'white', color: '#FFFBF0', safeColor: '#FDFCF1', pattern: 3 },
      { key: 'toasted', color: '#7A4522', safeColor: '#794522', pattern: 4 },
    ],
  },
  {
    id: 'poppy',
    shape: 'bean',
    thickness: 0.036,
    finish: { glint: 0.5, sharp: 40, sheen: 0.16, room: 0.006, through: 0.1, metal: 0, pearl: 0, tones: 0, clear: 0, foot: 0.4 },
    variants: [
      { key: 'white', color: '#FFFDF6', safeColor: '#FFFDF6', pattern: 1 },
      { key: 'brown', color: '#8B5431', safeColor: '#8B5431', pattern: 0 },
      { key: 'blue', color: '#3F5C9E', safeColor: '#3F5C9E', pattern: 2 },
      { key: 'grey', color: '#8D939E', safeColor: '#8D939E', pattern: 3 },
      { key: 'black', color: '#23222A', safeColor: '#23222A', pattern: 4 },
    ],
  },
  {
    id: 'chilli',
    shape: 'ring',
    thickness: 0.018,
    finish: { glint: 2.2, sharp: 120, sheen: 0.22, room: 0.012, through: 0.42, metal: 0, pearl: 0, tones: 3, clear: 0, foot: 0.4 },
    variants: [
      { key: 'yellow', color: '#F2B921', safeColor: '#ECB71A', pattern: 0 },
      { key: 'red', color: '#D3282B', safeColor: '#D01B1F', pattern: 1 },
      { key: 'green', color: '#3F8F3A', safeColor: '#2B832B', pattern: 3 },
      { key: 'orange', color: '#F07A1F', safeColor: '#FF8852', pattern: 2 },
    ],
  },
  {
    id: 'pepper',
    shape: 'corn',
    thickness: 0.06,
    finish: { glint: 0.35, sharp: 28, sheen: 0.14, room: 0.006, through: 0.06, metal: 0, pearl: 0, tones: 0, clear: 0, foot: 0.4 },
    variants: [
      { key: 'white', color: '#F3E6CC', safeColor: '#F1EBD2', pattern: 0 },
      { key: 'pink', color: '#F27C8D', safeColor: '#EC7586', pattern: 1 },
      { key: 'black', color: '#2B2422', safeColor: '#2B2422', pattern: 2 },
    ],
  },
  {
    id: 'bigseeds',
    shape: 'seed',
    thickness: 0.024,
    finish: { glint: 0.6, sharp: 40, sheen: 0.16, room: 0.006, through: 0.18, metal: 0, pearl: 0, tones: 3, clear: 0, foot: 0.4 },
    variants: [
      { key: 'pine', color: '#F7E3B4', safeColor: '#F7E3B4', pattern: 2 },
      { key: 'sunflower', color: '#3C3A42', safeColor: '#3C3A42', pattern: 0 },
      { key: 'pumpkin', color: '#6E8F3C', safeColor: '#6E8F3C', pattern: 1 },
    ],
  },
  {
    id: 'garlic',
    shape: 'slice',
    thickness: 0.022,
    finish: { glint: 0.8, sharp: 60, sheen: 0.18, room: 0.008, through: 0.7, metal: 0, pearl: 0, tones: 2, clear: 0, foot: 0.75 },
    variants: [
      { key: 'pale', color: '#FFF9E8', safeColor: '#FFF9E8', pattern: 1 },
      { key: 'golden', color: '#E9A93F', safeColor: '#E9A93F', pattern: 3 },
      { key: 'burnt', color: '#6A3A1A', safeColor: '#6A3A1A', pattern: 0 },
    ],
  },
  {
    id: 'salt',
    shape: 'block',
    thickness: 0.05,
    finish: { glint: 2.6, sharp: 110, sheen: 0.12, room: 0.02, through: 0.6, metal: 0, pearl: 0, tones: 1, clear: 0.55, foot: 0.4 },
    variants: [
      { key: 'clear', color: '#F4FBFF', safeColor: '#F0FAFF', pattern: 0 },
      { key: 'smoked', color: '#5A4A44', safeColor: '#5A4A44', pattern: 2 },
      { key: 'pink', color: '#FFB3A8', safeColor: '#FCB0A4', pattern: 1 },
      { key: 'blue', color: '#6FA8E8', safeColor: '#6FA8E8', pattern: 3 },
    ],
  },
  // somebody read "everything" and meant it
  { id: 'goldleaf', shape: 'leaf', thickness: TOPPINGS[9].thickness, finish: TOPPINGS[9].finish, variants: TOPPINGS[9].variants },
];

const BAGEL: PlateDef = {
  id: 'bagel',
  zones: ZONES.map((z, i) => ({ ...z, ...BAGEL_ZONES[i] })),
  toppings: TOPPINGS.map((t, i) => {
    const k = BAGEL_KINDS[i];
    return { ...k, length: t.length, variants: [...k.variants] };
  }),
};

/** By GameState.plate. */
export const PLATES: readonly PlateDef[] = [{ id: 'donut', zones: ZONES, toppings: TOPPINGS }, BAGEL];
