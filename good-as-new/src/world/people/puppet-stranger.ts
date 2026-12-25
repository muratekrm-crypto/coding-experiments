/**
 * People nobody knows, out of `people_crowd`: one number makes one person, and always the same one.
 *
 *     const { pack, ...options } = stranger(7, { season: 'winter' });
 *     scene.add(new Puppet(await models.load(pack), options));
 *
 * First comes what somebody does all day, then the age, then the body that this makes, and only then what
 * such a person wears in this weather: so nobody is a grandmother in overalls who walks like a boy.
 */
import type { ColourName, Slots } from '../render/palette.ts';
import type { Temper } from './face.ts';
import type { PuppetOptions } from './puppet.ts';
import type { Gait } from './puppet-moves.ts';
import type { PoseName } from './puppet-poses.ts';
import { chance } from './puppet-rig.ts';

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export const TRADES = ['worker', 'lad', 'clerk', 'keeper', 'pensioner', 'girl', 'lady', 'aunt'] as const;
export type Trade = (typeof TRADES)[number];

export interface Told {
  season?: Season;
  trade?: Trade;
  age?: number;
}

export interface Stranger extends PuppetOptions {
  readonly pack: string;
  readonly seed: number;
  readonly trade: Trade;
  readonly age: number;
  readonly season: Season;
  /** The parts of the pack that belong to this person. */
  readonly parts: ReadonlySet<string>;
  readonly slots: Slots;
  readonly gait: Partial<Gait>;
}

type Range = readonly [low: number, high: number];
type Colours = readonly ColourName[];

interface Kind {
  /** Out of a hundred on a usual morning in this street. */
  often: number;
  age: Range;
  faces: Readonly<Record<string, Range>>;
  hands: string;
  /** Centimetres that arms hang away from the body, more for the wide. */
  arms: number;
  tall: Range;
  shoulders: Range;
  /** Where hands go that have nothing to do. */
  idle: readonly (PoseName | null)[];
  /** Where the one loud colour can be. */
  loud: readonly (keyof Slots)[];
  outfit: Readonly<Record<'warm' | 'mild' | 'cold', readonly (readonly string[])[]>>;
  shoes: Readonly<Record<'warm' | 'mild' | 'cold', readonly string[]>>;
  hats: Readonly<Record<'warm' | 'mild' | 'cold', readonly (string | null)[]>>;
  hair: readonly string[];
  cloth_a: Colours;
  cloth_b: Colours;
  extra: Colours;
  trim: Colours;
  shirt: Colours;
  hat: Colours;
}

// The street wears what doesn't show the dirt. Turquoise, orange and rust are left out: those belong to the shop.
const EARTH: Colours = ['felt_brown', 'grey_dark', 'walnut', 'charcoal', 'olive', 'navy'];
const COATS: Colours = ['navy', 'felt_brown', 'green_dark', 'grey_dark', 'sour_cherry', 'olive', 'charcoal'];
const WOOL: Colours = ['wool_grey', 'sour_cherry', 'green_dark', 'wool_cream', 'navy', 'felt_brown', 'olive'];
const SHIRTS: Colours = ['white', 'cream', 'blue_pale', 'grey_warm', 'grey_cool'];
const HATS: Colours = ['felt_brown', 'grey_dark', 'charcoal', 'wool_grey', 'navy', 'olive'];
/** One of these at most, and only on some people: a scarf, a tie, a cap from a petrol station. */
export const LOUD: Colours = ['tomato', 'mustard', 'tile_blue', 'pink', 'green', 'yellow'];
/** The lines of a check that has been washed for years. */
const WASHED: Colours = ['overall_worn', 'rag_red', 'rag_grey', 'plaster_blue', 'overall_worn'];

const KINDS: Readonly<Record<Trade, Kind>> = {
  worker: {
    often: 15, age: [22, 58], faces: { m1: [18, 34], m2: [30, 62], m3: [32, 64], m5: [20, 48] }, hands: 'strong', arms: 6, tall: [0.92, 1.07], shoulders: [0.98, 1.18],
    idle: ['straps', 'straps', 'akimbo', 'one_hip', 'crossed', 'cap', null], loud: ['paint_b', 'cloth_b'],
    outfit: { warm: [['overalls', 'sweater.in']], mild: [['overalls', 'sweater.in']], cold: [['overalls', 'sweater.in'], ['jacket', 'jeans']] },
    shoes: { warm: ['boot'], mild: ['boot'], cold: ['boot', 'rubber'] }, hats: { warm: ['visor', null], mild: ['cap', 'visor', 'watch', null], cold: ['beanie', 'watch', 'cap'] }, hair: ['short', 'side', 'thin', 'mop'],
    cloth_a: ['overall_blue', 'overall_worn', 'green_dark', 'grey_cool', 'navy', 'felt_brown'], cloth_b: WOOL, extra: ['navy', 'charcoal'], trim: ['charcoal', 'wool_grey'], shirt: SHIRTS, hat: HATS,
  },
  lad: {
    often: 11, age: [16, 30], faces: { m1: [15, 32], m5: [15, 34] }, hands: 'slim', arms: 2, tall: [0.95, 1.12], shoulders: [0.90, 1.04],
    idle: ['pockets', 'pocket', 'pocket', 'crossed', 'elbow', null], loud: ['cloth_b', 'trim', 'paint_b', 'paint_a'],
    outfit: { warm: [['sweater', 'jeans']], mild: [['jacket', 'jeans'], ['sweater', 'jeans']], cold: [['jacket', 'jeans']] },
    shoes: { warm: ['loafer', 'boot'], mild: ['boot', 'oxford'], cold: ['boot'] }, hats: { warm: ['visor', null, null], mild: [null, null, 'visor', 'watch'], cold: ['beanie', 'watch', null] }, hair: ['boy', 'mop', 'short', 'side'],
    cloth_a: COATS, cloth_b: WOOL, extra: ['overall_worn', 'navy', 'grey_dark', 'beige'], trim: ['wool_cream', 'charcoal', 'wool_grey'], shirt: SHIRTS, hat: HATS,
  },
  clerk: {
    often: 12, age: [28, 64], faces: { m1: [24, 38], m2: [34, 64], m3: [30, 66], m5: [28, 50] }, hands: 'slim', arms: 4, tall: [0.92, 1.09], shoulders: [0.90, 1.06],
    idle: ['pocket', 'before_me', 'behind', 'hat', 'hat', 'elbow', null], loud: ['trim'],
    outfit: { warm: [['suit', 'trousers.mid']], mild: [['suit', 'trousers.mid']], cold: [['coat', 'trousers.mid']] },
    shoes: { warm: ['oxford', 'loafer'], mild: ['oxford'], cold: ['oxford'] }, hats: { warm: [null], mild: [null, null, 'felt'], cold: ['felt', null, 'cap'] }, hair: ['side', 'back', 'thin', 'short'],
    cloth_a: ['grey_dark', 'navy', 'felt_brown', 'grey_cool', 'olive', 'charcoal'], cloth_b: ['charcoal', 'walnut', 'navy', 'olive', 'grey_dark'], extra: EARTH, trim: ['sour_cherry', 'green_dark', 'navy', 'wool_grey'], shirt: ['white', 'cream', 'blue_pale'], hat: ['charcoal', 'felt_brown', 'grey_warm'],
  },
  keeper: {
    often: 12, age: [34, 66], faces: { m2: [30, 68], m3: [36, 64], m5: [30, 58] }, hands: 'strong', arms: 10, tall: [0.90, 1.03], shoulders: [1.02, 1.18],
    idle: ['akimbo', 'crossed', 'belly', 'belly', 'one_hip', null], loud: ['paint_a', 'paint_b'],
    outfit: { warm: [['shirt', 'trousers.big', 'apron'], ['shirt', 'trousers.big']], mild: [['shirt', 'trousers.big', 'apron'], ['cardigan', 'trousers.big']], cold: [['cardigan', 'trousers.big']] },
    shoes: { warm: ['loafer', 'slipper'], mild: ['loafer'], cold: ['oxford', 'rubber'] }, hats: { warm: [null, null, 'takke'], mild: ['cap', null], cold: ['cap', 'beanie', null] }, hair: ['back', 'wreath', 'thin', 'short'],
    cloth_a: EARTH, cloth_b: WOOL, extra: EARTH, trim: WASHED, shirt: ['blue_pale', 'cream', 'grey_cool', 'grey_warm'], hat: HATS,
  },
  pensioner: {
    often: 12, age: [63, 88], faces: { m4: [60, 95], m3: [60, 80] }, hands: 'old', arms: 5, tall: [0.87, 1.0], shoulders: [0.90, 1.03],
    idle: ['behind', 'behind', 'cap', 'hat', 'belly', null], loud: ['trim'],
    outfit: { warm: [['shirt', 'trousers.big'], ['suit', 'trousers.mid']], mild: [['cardigan', 'trousers.big'], ['suit', 'trousers.mid']], cold: [['coat', 'trousers.mid'], ['cardigan', 'trousers.big']] },
    shoes: { warm: ['loafer', 'slipper'], mild: ['oxford', 'loafer'], cold: ['oxford', 'rubber'] }, hats: { warm: ['cap', 'takke', null], mild: ['cap', 'cap', 'takke', 'felt'], cold: ['cap', 'felt', 'beanie'] }, hair: ['wreath', 'wreath', 'thin'],
    cloth_a: EARTH, cloth_b: WOOL, extra: EARTH, trim: WASHED, shirt: ['white', 'cream', 'blue_pale'], hat: HATS,
  },
  girl: {
    often: 14, age: [17, 32], faces: { w1: [15, 36] }, hands: 'slim', arms: 1, tall: [0.89, 1.02], shoulders: [0.80, 0.91],
    idle: ['elbow', 'elbow', 'crossed', 'before_me', 'pocket', 'one_hip', null], loud: ['cloth_b', 'cloth_a', 'extra'],
    outfit: {
      warm: [['blouse', 'skirt.slim', 'stockings'], ['blouse', 'trousers.lady'], ['sweater', 'jeans']], mild: [['sweater', 'jeans'], ['jacket', 'jeans'], ['blouse', 'skirt.slim', 'stockings'], ['blouse', 'trousers.lady']],
      cold: [['coat.lady', 'skirt.slim', 'stockings'], ['coat.lady', 'trousers.lady'], ['jacket', 'jeans']],
    },
    shoes: { warm: ['loafer'], mild: ['boot', 'loafer'], cold: ['boot'] }, hats: { warm: [null], mild: [null], cold: [null] }, hair: ['up', 'bob', 'mop', 'waves', 'short'],
    cloth_a: COATS, cloth_b: WOOL, extra: ['overall_worn', 'navy', 'green_dark', 'grey_dark', 'sour_cherry'], trim: ['wool_cream', 'charcoal', 'wool_grey'], shirt: ['cream', 'white', 'blue_pale'], hat: HATS,
  },
  lady: {
    often: 14, age: [36, 68], faces: { w2: [32, 72] }, hands: 'slim', arms: 3, tall: [0.91, 1.03], shoulders: [0.82, 0.94],
    idle: ['before_me', 'one_hip', 'elbow', 'pocket', 'crossed', null], loud: ['trim', 'paint_a', 'extra', 'paint_b'],
    outfit: {
      warm: [['blouse', 'skirt.slim', 'stockings'], ['blouse', 'trousers.lady']], mild: [['coat.lady', 'skirt.slim', 'stockings'], ['blouse', 'trousers.lady'], ['blouse', 'skirt.slim', 'stockings'], ['coat.lady', 'trousers.lady']],
      cold: [['coat.lady', 'skirt.slim', 'stockings'], ['coat.lady', 'trousers.lady']],
    },
    shoes: { warm: ['pump'], mild: ['pump', 'loafer'], cold: ['boot', 'pump'] }, hats: { warm: [null], mild: [null, null, null, 'scarf'], cold: [null, null, 'scarf'] }, hair: ['waves', 'knot', 'bob', 'short', 'mop', 'side'],
    cloth_a: ['sour_cherry', 'beige', 'navy', 'charcoal', 'olive', 'green_dark'], cloth_b: WOOL, extra: ['grey_dark', 'navy', 'walnut', 'sour_cherry', 'felt_brown'], trim: ['felt_brown', 'charcoal', 'wool_cream'], shirt: ['cream', 'white', 'blue_pale'], hat: ['cream', 'sour_cherry', 'navy'],
  },
  aunt: {
    often: 11, age: [52, 86], faces: { w3: [50, 95], w2: [50, 66] }, hands: 'old', arms: 9, tall: [0.83, 0.95], shoulders: [0.92, 1.03],
    idle: ['akimbo', 'belly', 'belly', 'before_me', 'one_hip', null], loud: ['paint_b', 'trim', 'extra'],
    outfit: { warm: [['cardigan.aunt', 'skirt.wide', 'apron.aunt']], mild: [['cardigan.aunt', 'skirt.wide', 'apron.aunt'], ['cardigan.aunt', 'skirt.wide']], cold: [['cardigan.aunt', 'skirt.wide']] },
    shoes: { warm: ['slipper'], mild: ['slipper', 'loafer'], cold: ['rubber'] }, hats: { warm: ['scarf', null], mild: ['scarf', 'scarf', null], cold: ['scarf'] }, hair: ['knot', 'waves', 'short'],
    cloth_a: EARTH, cloth_b: ['green_dark', 'sour_cherry', 'purple', 'wool_grey', 'navy', 'felt_brown'], extra: ['charcoal', 'navy', 'felt_brown', 'sour_cherry', 'olive'], trim: ['wool_cream', 'plaster_blue', 'wool_grey'], shirt: ['cream', 'blue_pale', 'white'], hat: ['cream', 'white', 'wool_grey', 'sour_cherry'],
  },
};

/** What somebody has to wear before the hands can do this. */
const NEEDS: Readonly<Partial<Record<PoseName, RegExp>>> = { straps: /^overalls$/, pocket: /^(jeans|suit|coat|trousers\.lady)/, pockets: /^(jeans|suit|coat)/, cap: /^hat\.cap$/, hat: /^hat\.felt$/ };

/** What these faces do when nothing happens. Half of a likeness is habit. */
const TEMPERS: Readonly<Record<string, Temper>> = {
  m1: { mouth: 'small', brows: [0.2, 0.35], knit: [-0.2, -0.3], lids: [1.05, 1.08], head: [2, 0, 2] },
  m2: { knit: [0.3, 0.2], brows: [-0.15, 0], head: [-2, 0, 0], under: [0.1, 0.1] },
  m3: { mouth: 'pressed', knit: [0.3, 0.2], brows: [-0.1, 0.4], lids: [0.88, 0.95], head: [6, 0, 0] },
  m4: { knit: [-0.3, -0.45], brows: [0.2, 0.05], head: [-3, 0, 5] },
  m5: { mouth: 'smile', brows: [0.35, 0.25], cheeks: [0.35, 0.4], head: [2, 0, -4] },
  w1: { brows: [0, 0.2], lids: [0.96, 1], head: [0, 3, -5] },
  w2: { brows: [0.15, 0.5], lids: [0.9, 0.96], head: [6, -4, 0] },
  w3: { mouth: 'smile', cheeks: [0.4, 0.35], under: [0.2, 0.25], knit: [-0.2, -0.2], head: [-3, 0, 6] },
};
/** Who carries what on a face, and from which age. */
const GLASSES: Readonly<Record<string, number>> = { m3: 40, m4: 45, m5: 30, w2: 45, w3: 60 };
const BEARDS = new Set(['m3', 'm4']);
const WEATHER: Readonly<Record<Season, 'warm' | 'mild' | 'cold'>> = { spring: 'mild', summer: 'warm', autumn: 'mild', winter: 'cold' };
const MOUTHS = ['closed', 'small', 'open', 'wide', 'round', 'smile', 'pressed', 'teeth'] as const;

export function stranger(seed: number, told: Told = {}): Stranger {
  const luck = chance(seed * 7919 + 13);
  // The first numbers of neighbouring seeds are alike.
  for (let i = 0; i < 5; i++) luck();
  const one = <T>(of: readonly T[]): T => of[Math.min(of.length - 1, Math.floor(luck() * of.length))] as T;
  const from = ([low, high]: Range, middle = 0.5): number => low + (high - low) * ((luck() + luck()) / 2 + middle - 0.5);
  const maybe = (share: number): boolean => luck() < share;

  const season = told.season ?? 'autumn';
  const weather = WEATHER[season];
  const trade = told.trade ?? pickTrade(luck(), told.age);
  const kind = KINDS[trade];
  const age = Math.round(told.age ?? Math.min(kind.age[1], Math.max(kind.age[0], from(kind.age))));
  const old = Math.min(1, Math.max(0, (age - 52) / 30));

  const faces = Object.entries(kind.faces);
  const right = faces.filter(([, [low, high]]) => age >= low && age <= high);
  const [face] = one(right.length > 0 ? right : faces);
  const outfit = one(kind.outfit[weather]);
  const hat = one(kind.hats[weather]);
  const [grey, white] = [age > 44 + 14 * luck(), age > 60 + 12 * luck()];
  const man = face.startsWith('m');

  const parts = new Set<string>([...outfit, `shoes.${one(kind.shoes[weather])}`, `hands.${age > 62 ? 'old' : kind.hands}`]);
  for (const part of ['head', 'eye.r', 'eye.l', 'lid.r', 'lid.l', 'under.r', 'under.l', 'brow.r', 'brow.l', ...MOUTHS.map((mouth) => `mouth.${mouth}`)]) parts.add(`${face}.${part}`);
  // Below a hat one only sees what grows round the ears.
  if (hat !== null) parts.add(`hat.${hat === 'scarf' && face === 'w2' ? 'kerchief' : hat}`);
  const idle = one(kind.idle.filter((name) => name === null || [...parts].some((part) => (NEEDS[name] ?? /./).test(part))));
  // A hat is either on the head or in the hands, and beads are for hands on somebody's back.
  const held = idle === 'cap' || idle === 'hat';
  if (held) parts.delete(`hat.${hat}`);
  if (held || (idle === 'behind' && age > 55 && maybe(0.7))) parts.add(`held.${held ? idle : 'beads'}`);
  if (hat === null || held) parts.add(`hair.${one(kind.hair)}`);
  else if (hat !== 'scarf' && !(hat === 'beanie' && maybe(0.4))) parts.add('hair.wreath');
  if (age > (GLASSES[face] ?? 200) && maybe(0.55)) parts.add(`${face}.glasses`);
  if (man && age > 21) {
    const bearded = BEARDS.has(face) && maybe(0.4);
    if (bearded) parts.add(`${face}.beard`);
    if (bearded || maybe(0.55)) parts.add(`${face}.moustache`);
  }

  const wide = outfit.includes('trousers.big') || outfit.includes('skirt.wide');
  const lively = (1 - old) * (0.85 + 0.3 * luck());
  const differs = (colours: Colours, ...not: Colours): ColourName => one(colours.filter((name) => !not.includes(name)));
  const hair: ColourName = white ? 'hair_white' : grey ? 'hair_grey' : one<ColourName>(['hair_black', 'hair_black', 'hair_brown', 'hair_brown', man ? 'hair_brown' : 'hair_red']);
  const cloth_a = one(kind.cloth_a);
  const cloth_b = differs(kind.cloth_b, cloth_a);
  const paint_a = one(kind.shirt);
  // In the colour of the shirt the check is not there.
  const trim = outfit.includes('shirt') && maybe(0.35) ? paint_a : differs(kind.trim, cloth_a, cloth_b);
  const slots = { skin: one<ColourName>(['skin_1', 'skin_2', 'skin_2', 'skin_3']), hair, cloth_a, cloth_b, extra: differs(kind.extra, cloth_a, cloth_b), trim, paint_a, paint_b: differs(kind.hat, cloth_a, cloth_b) };
  const loud = one(kind.loud);
  if (maybe(0.6) && !(loud === 'paint_b' && hat === null)) slots[loud] = one(LOUD);
  return {
    pack: 'people_crowd', seed, trade, age, season, parts, wears: (name) => parts.has(name),
    slots,
    build: {
      legs: from(kind.tall) * (1 - 0.03 * old) * (trade === 'lad' ? 1.03 : 1), trunk: from(kind.tall) * (1 - 0.03 * old), arms: from([0.96, 1.06]), shoulders: from(kind.shoulders),
      head: from([0.97, 1.07]) * (man ? 1 : 0.97), hands: from([0.94, 1.08]) * (man ? 1 : 0.88), feet: from([0.94, 1.06]) * (man ? 1 : 0.86), neck: from([0.86, 1.12]) * (wide ? 0.9 : 1),
    },
    arms: kind.arms + from([-2, 3]),
    ...(idle !== null && { idle }),
    // The day has been long, and longer for some.
    temper: { ...TEMPERS[face], ...(maybe(0.25) && { mouth: 'closed' as const }), shoulders: -(0.4 + 1.2 * luck() + 1.8 * old) },
    breath: { every: 34 + 16 * luck(), deep: 1 + 0.9 * (wide ? 1 : 0) * luck() },
    gait: {
      step: (wide ? 0.58 : 0.7) * (0.72 + 0.32 * lively), poses: Math.round(8.2 - 2.4 * lively), sway: (wide ? 3.8 : 1.8) + luck() * 1.4, bob: 0.7 + 1.5 * lively, twist: 3 + 5 * luck() + (man ? 0 : 2),
      swing: (8 + 20 * lively) * (0.8 + 0.4 * luck()), lean: 1 + 3 * luck() + 2 * old - (wide ? 4 : 0), stoop: old * from([2, 14]) + (trade === 'lad' ? 3 * luck() : 0),
      turnout: man ? from([2, 14]) : from([-2, 6]), lift: 2.4 + 2.4 * lively, roll: 0.6 + 0.4 * lively, wide: wide ? 0.95 : from([0.45, 0.75]), limp: old > 0.4 && maybe(0.25) ? 0.2 : 0, sit: Math.round(12 + 10 * old),
    },
  };
}

function pickTrade(at: number, age: number | undefined): Trade {
  const fits = TRADES.filter((trade) => age === undefined || (age >= KINDS[trade].age[0] - 4 && age <= KINDS[trade].age[1] + 4));
  const among: readonly Trade[] = fits.length > 0 ? fits : TRADES;
  let left = at * among.reduce((sum, trade) => sum + KINDS[trade].often, 0);
  for (const trade of among) {
    left -= KINDS[trade].often;
    if (left < 0) return trade;
  }
  return among[0] as Trade;
}
