import { Rng } from '../../engine/rng.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../palette.ts';

export const KINDS = ['regular', 'student', 'auntie', 'sleeper', 'baker', 'wrestler', 'musician', 'hiccupper', 'balloons', 'cat', 'driver'] as const;
export type Kind = (typeof KINDS)[number];

/** A drawing from the atlas in two colours. */
export interface Piece {
  cell: string;
  a: number;
  b: number;
}

/** Everything that stays the same about a person. Plain data: make your own, or take one from `makeLook`. */
export interface Look {
  kind: Kind;
  /** 0..1, makes two people of the same look different: when they blink, how they take a squeeze. */
  seed: number;
  skin: number;
  clothes: Piece;
  sleeves: number;
  nose: string;
  noseSize: number;
  brow: string;
  hairColor: number;
  /** Height of the brows at rest, and their slant: > 0 worried, < 0 strict. */
  browY: number;
  browTilt: number;
  eyeSize: number;
  eyeGap: number;
  /** How far the lids hang at rest, 0..1. */
  lid: number;
  lashes: boolean;
  bags: boolean;
  lips: number;
  /** The mouth when nothing happens. */
  mouth: string;
  hair: Piece | null;
  hat: Piece | null;
  stache: Piece | null;
  beard: Piece | null;
  glasses: Piece | null;
  neck: Piece | null;
  rings: number | null;
  ears: boolean;
  old: boolean;
  mole: boolean;
  trousers: number;
  shoes: Piece;
  /** Carried things. `back` is behind the body, `load` on the head, `left` and `right` in the hands. */
  back: Piece | null;
  load: Piece | null;
  left: Piece | null;
  right: Piece | null;
  /** How they look when they can no longer: eyes shut tight, eyes popping, or one of each. */
  strain: 'shut' | 'pop' | 'wink';
  /** Free outline: width, height, and how much lower the weight sits. Give it to whoever makes the pose: see `restRing`. */
  wide: number;
  tall: number;
  pear: number;
}

// Mixes of the six inks, as they are used on people.
export const SKIN = {
  rose: mix(mix(PAPER, PINK, 0.42), SUNFLOWER, 0.1),
  peach: mix(mix(PAPER, TOMATO, 0.2), SUNFLOWER, 0.24),
  olive: mix(mix(PAPER, SUNFLOWER, 0.44), TOMATO, 0.25),
  tan: mix(mix(SUNFLOWER, TOMATO, 0.44), mix(PAPER, INK, 0.34), 0.42),
  brown: mix(mix(SUNFLOWER, TOMATO, 0.46), INK, 0.36),
  deep: mix(mix(SUNFLOWER, TOMATO, 0.52), INK, 0.54),
} as const;
const HAIR = {
  black: mix(mix(INK, TURQUOISE, 0.2), PAPER, 0.07),
  brown: mix(mix(INK, TOMATO, 0.46), SUNFLOWER, 0.1),
  auburn: mix(TOMATO, INK, 0.34),
  fair: mix(SUNFLOWER, mix(TOMATO, INK, 0.4), 0.32),
  grey: mix(PAPER, INK, 0.26),
  white: mix(PAPER, INK, 0.04),
} as const;
const strand = (c: number): number => (c === HAIR.black ? mix(INK, PINK, 0.34) : c === HAIR.brown ? mix(HAIR.brown, SUNFLOWER, 0.32) : c === HAIR.auburn ? mix(TOMATO, SUNFLOWER, 0.35) : c === HAIR.fair ? mix(SUNFLOWER, PAPER, 0.4) : mix(PAPER, INK, 0.5));
const DEEP = mix(TURQUOISE, INK, 0.5);
const PLUM = mix(INK, TOMATO, 0.4);
const ORANGE = mix(SUNFLOWER, TOMATO, 0.5);
const MINT = mix(TURQUOISE, PAPER, 0.55);
const BLUSH = mix(PINK, PAPER, 0.5);
const BUTTER = mix(SUNFLOWER, PAPER, 0.55);
const WOOD = mix(ORANGE, INK, 0.24);

const wear = (cell: string, a: number, b: number): Piece => ({ cell, a, b });
const hairy = (cell: string, c: number): Piece => ({ cell, a: c, b: strand(c) });

const BASE: Omit<Look, 'kind' | 'seed'> = {
  skin: SKIN.peach, clothes: wear('w_shirt', TURQUOISE, PAPER), sleeves: TURQUOISE, nose: 'n_potato', noseSize: 1, brow: 'b_thick', hairColor: HAIR.black,
  browY: 0, browTilt: 0, eyeSize: 1, eyeGap: 0.27, lid: 0.24, lashes: false, bags: false, lips: mix(TOMATO, PINK, 0.4), mouth: 'm_calm',
  hair: null, hat: null, stache: null, beard: null, glasses: null, neck: null, rings: null, ears: true, old: false, mole: false, trousers: DEEP,
  shoes: wear('f_shoe', INK, PAPER), back: null, load: null, left: null, right: null, strain: 'shut', wide: 0.94, tall: 1.2, pear: 0.06,
};
const person = (o: Partial<Look>): Omit<Look, 'seed'> => {
  const l = { ...BASE, kind: 'regular' as Kind, ...o };
  return l;
};

/** The regulars of this stop. Drawn by hand, one by one; `makeLook` mixes further ones from their parts. */
export const CAST: Record<string, Omit<Look, 'seed'>> = {
  uncle: person({ trousers: PLUM, hat: wear('c_flat', mix(TURQUOISE, INK, 0.3), mix(TURQUOISE, PAPER, 0.4)), hair: hairy('h_tufts', HAIR.grey), stache: hairy('s_brush', HAIR.black), brow: 'b_bushy', clothes: wear('w_vest', TOMATO, PAPER), sleeves: PAPER, nose: 'n_potato', noseSize: 1.12, bags: true, lid: 0.34, strain: 'pop' }),
  curls: person({ trousers: mix(PLUM, PINK, 0.35), skin: SKIN.olive, hair: hairy('h_curly', HAIR.brown), hairColor: HAIR.brown, brow: 'b_soft', rings: SUNFLOWER, clothes: wear('w_dots', PINK, PAPER), sleeves: PINK, nose: 'n_hook', noseSize: 0.88, lashes: true, mouth: 'm_lips', lips: TOMATO, eyeSize: 1.08, lid: 0.16, shoes: wear('f_heel', TOMATO, TOMATO), wide: 0.9, pear: 0.14, strain: 'wink' }),
  bald: person({ trousers: WOOD, skin: SKIN.rose, hair: hairy('h_comb', HAIR.black), stache: null, brow: 'b_bushy', clothes: wear('w_stripes', PAPER, TURQUOISE), sleeves: PAPER, nose: 'n_droop', noseSize: 1.12, bags: true, mouth: 'm_flat', browTilt: 0.12, wide: 1.06, tall: 1.08, strain: 'pop' }),
  granny: person({ trousers: mix(PLUM, INK, 0.5), skin: SKIN.rose, hair: hairy('h_bun', HAIR.white), hairColor: HAIR.grey, brow: 'b_thin', glasses: wear('g_round', SUNFLOWER, PAPER), clothes: wear('w_cardi', PLUM, BLUSH), sleeves: PLUM, nose: 'n_button', noseSize: 1.05, old: true, mouth: 'm_lips', lips: PINK, eyeSize: 0.86, lid: 0.12, shoes: wear('f_slipper', PINK, PAPER), wide: 0.98, tall: 1.0, pear: 0.14, strain: 'pop' }),
  grandpa: person({ trousers: mix(ORANGE, INK, 0.5), skin: SKIN.peach, hair: hairy('h_tufts', HAIR.white), hairColor: HAIR.white, brow: 'b_bushy', stache: hairy('s_walrus', HAIR.white), clothes: wear('w_suit', mix(ORANGE, INK, 0.5), PAPER), sleeves: mix(ORANGE, INK, 0.5), nose: 'n_long', noseSize: 1.1, old: true, bags: true, lid: 0.4, eyeSize: 0.92, strain: 'shut' }),
  hijab: person({ trousers: PLUM, skin: SKIN.olive, hat: wear('c_hijab', TURQUOISE, DEEP), brow: 'b_thin', ears: false, clothes: wear('w_coat', SUNFLOWER, TURQUOISE), sleeves: SUNFLOWER, nose: 'n_point', noseSize: 0.8, lashes: true, mouth: 'm_lips', lips: mix(TOMATO, PINK, 0.3), eyeSize: 1.05, lid: 0.14, shoes: wear('f_shoe', PLUM, PAPER), wide: 0.9, tall: 1.2, strain: 'wink' }),
  beard: person({ trousers: mix(INK, TURQUOISE, 0.25), skin: SKIN.tan, hat: wear('c_beanie', TOMATO, SUNFLOWER), beard: hairy('s_beard', HAIR.brown), hairColor: HAIR.brown, brow: 'b_thick', clothes: wear('w_hoodie', DEEP, PAPER), sleeves: DEEP, nose: 'n_wide', noseSize: 0.98, mouth: 'm_flat', shoes: wear('f_trainer', TOMATO, PAPER), wide: 1.02, strain: 'shut' }),
  bob: person({ trousers: DEEP, skin: SKIN.rose, hair: hairy('h_bob', HAIR.auburn), hairColor: HAIR.auburn, brow: 'b_short', ears: false, clothes: wear('w_stripes', TOMATO, PAPER), sleeves: TOMATO, nose: 'n_long', noseSize: 0.98, mouth: 'm_flat', lid: 0.36, eyeSize: 1.02, shoes: wear('f_trainer', PAPER, TURQUOISE), wide: 0.88, tall: 1.18, strain: 'pop' }),
  clerk: person({ trousers: DEEP, skin: SKIN.olive, hair: hairy('h_part', HAIR.black), clothes: wear('w_suit', DEEP, PAPER), sleeves: DEEP, stache: hairy('s_pencil', HAIR.black), brow: 'b_thick', nose: 'n_hook', noseSize: 1.1, mouth: 'm_bored', lid: 0.42, left: wear('p_brief', WOOD, SUNFLOWER), wide: 0.88, tall: 1.28, strain: 'shut' }),
  worker: person({ trousers: TURQUOISE, skin: SKIN.tan, hat: wear('c_hard', SUNFLOWER, PAPER), beard: wear('s_stubble', INK, INK), brow: 'b_bushy', clothes: wear('w_bib', PAPER, TURQUOISE), sleeves: PAPER, nose: 'n_potato', noseSize: 1.18, mouth: 'm_calm', wide: 1.08, tall: 1.12, strain: 'pop' }),
  tourist: person({ trousers: mix(TOMATO, PAPER, 0.3), skin: mix(SKIN.rose, TOMATO, 0.24), hat: wear('c_sun', BUTTER, TOMATO), hair: hairy('h_long', HAIR.fair), hairColor: HAIR.fair, brow: 'b_thin', glasses: wear('g_sun', PLUM, PAPER), clothes: wear('w_leaves', PAPER, TURQUOISE), sleeves: PAPER, nose: 'n_button', noseSize: 1, mouth: 'm_calm', shoes: wear('f_slipper', TURQUOISE, PAPER), wide: 1.0, tall: 1.12, pear: 0.12, strain: 'pop' }),
  quiff: person({ trousers: TOMATO, skin: SKIN.deep, hair: hairy('h_quiff', HAIR.black), stache: null, beard: hairy('s_goatee', HAIR.black), brow: 'b_soft', clothes: wear('w_track', TOMATO, PAPER), sleeves: TOMATO, nose: 'n_long', noseSize: 1.02, lid: 0.3, shoes: wear('f_trainer', PAPER, TOMATO), strain: 'wink' }),
  bunches: person({ trousers: TURQUOISE, skin: SKIN.brown, hair: wear('h_bunches', HAIR.black, SUNFLOWER), brow: 'b_short', clothes: wear('w_dots', SUNFLOWER, TOMATO), sleeves: SUNFLOWER, nose: 'n_button', noseSize: 0.9, eyeSize: 1.16, lid: 0.04, lashes: true, mouth: 'm_calm', lips: PINK, shoes: wear('f_trainer', PINK, PAPER), wide: 0.86, tall: 0.96, strain: 'pop' }),
  bucket: person({ trousers: PLUM, skin: SKIN.deep, hat: wear('c_bucket', PINK, TOMATO), rings: SUNFLOWER, hair: null, brow: 'b_soft', clothes: wear('w_hoodie', MINT, PAPER), sleeves: MINT, nose: 'n_point', noseSize: 0.86, lashes: true, mouth: 'm_lips', lips: mix(TOMATO, PINK, 0.4), lid: 0.32, shoes: wear('f_trainer', SUNFLOWER, PAPER), wide: 0.98, tall: 1.14, strain: 'shut' }),
  slick: person({ trousers: PLUM, skin: SKIN.peach, hair: hairy('h_slick', HAIR.black), stache: hairy('s_handle', HAIR.black), brow: 'b_thick', browTilt: -0.1, clothes: wear('w_waist', PLUM, PAPER), sleeves: PAPER, nose: 'n_point', noseSize: 1.08, lid: 0.32, wide: 0.92, tall: 1.24, strain: 'wink' }),
  shawl: person({ trousers: mix(PLUM, INK, 0.4), skin: SKIN.brown, hair: hairy('h_bun', HAIR.black), brow: 'b_soft', rings: SUNFLOWER, neck: wear('c_shawl', TOMATO, SUNFLOWER), clothes: wear('w_coat', DEEP, PAPER), sleeves: DEEP, nose: 'n_hook', noseSize: 0.96, lashes: true, mouth: 'm_lips', lips: mix(TOMATO, INK, 0.15), lid: 0.24, wide: 0.96, tall: 1.16, pear: 0.1, strain: 'shut' }),

  student: person({ trousers: DEEP, kind: 'student', skin: SKIN.peach, hair: hairy('h_spiky', HAIR.brown), hairColor: HAIR.brown, brow: 'b_short', browTilt: 0.12, glasses: wear('g_square', TOMATO, PAPER), clothes: wear('w_hoodie', SUNFLOWER, PAPER), sleeves: SUNFLOWER, nose: 'n_long', noseSize: 0.9, bags: true, lid: 0.26, mouth: 'm_wavy', shoes: wear('f_trainer', TOMATO, PAPER), back: wear('p_pack', TURQUOISE, TOMATO), right: wear('p_books', TOMATO, PAPER), wide: 0.76, tall: 1.36, pear: 0, strain: 'pop' }),
  auntie: person({ trousers: mix(PLUM, PINK, 0.3), kind: 'auntie', skin: SKIN.rose, hat: wear('c_scarf', TOMATO, SUNFLOWER), ears: false, brow: 'b_thick', browTilt: -0.22, clothes: wear('w_dots', DEEP, PINK), sleeves: DEEP, nose: 'n_potato', noseSize: 1.02, mole: true, mouth: 'm_bored', lips: TOMATO, lid: 0.32, shoes: wear('f_slipper', PLUM, PINK), left: wear('p_bag', TURQUOISE, PAPER), right: wear('p_net', ORANGE, TURQUOISE), wide: 1.12, tall: 1.12, pear: 0.24, strain: 'shut' }),
  sleeper: person({ trousers: mix(PINK, PAPER, 0.4), kind: 'sleeper', skin: SKIN.olive, hat: wear('c_night', TURQUOISE, PAPER), brow: 'b_soft', browTilt: 0.18, clothes: wear('w_stripes', PAPER, PINK), sleeves: PAPER, nose: 'n_droop', noseSize: 1.08, bags: true, lid: 0.7, mouth: 'm_sleep', beard: wear('s_stubble', INK, INK), shoes: wear('f_slipper', TURQUOISE, PAPER), wide: 1.0, tall: 1.12, pear: 0.18, strain: 'shut' }),
  baker: person({ trousers: PLUM, kind: 'baker', skin: SKIN.tan, hat: wear('c_takke', PAPER, TOMATO), stache: hairy('s_chevron', HAIR.black), brow: 'b_thick', clothes: wear('w_apron', TOMATO, PAPER), sleeves: TOMATO, nose: 'n_potato', noseSize: 1.1, mouth: 'm_calm', load: wear('p_tray', WOOD, ORANGE), wide: 1.02, tall: 1.12, pear: 0.1, strain: 'pop' }),
  wrestler: person({ trousers: PLUM, kind: 'wrestler', skin: SKIN.tan, hair: wear('h_crop', mix(SKIN.tan, INK, 0.34), INK), stache: hairy('s_handle', HAIR.black), brow: 'b_bushy', browTilt: -0.18, clothes: wear('w_wrestler', PLUM, PAPER), sleeves: SKIN.tan, nose: 'n_wide', noseSize: 1.05, eyeSize: 0.82, eyeGap: 0.25, lid: 0.3, mouth: 'm_flat', shoes: wear('f_slipper', PLUM, PLUM), wide: 1.24, tall: 1.18, pear: -0.16, strain: 'shut' }),
  musician: person({ trousers: PLUM, kind: 'musician', skin: SKIN.olive, hat: wear('c_fedora', PLUM, TOMATO), hair: null, glasses: wear('g_sun', INK, PAPER), stache: hairy('s_droop', HAIR.black), brow: 'b_thick', clothes: wear('w_waist', TURQUOISE, PAPER), sleeves: PAPER, nose: 'n_hook', noseSize: 1.0, mouth: 'm_calm', right: wear('p_saz', WOOD, BUTTER), wide: 0.94, tall: 1.2, strain: 'pop' }),
  hiccupper: person({ trousers: TURQUOISE, kind: 'hiccupper', skin: SKIN.rose, hair: hairy('h_fright', HAIR.fair), hairColor: HAIR.fair, brow: 'b_thin', browTilt: 0.2, browY: -0.1, clothes: wear('w_track', PINK, TURQUOISE), sleeves: PINK, nose: 'n_red', noseSize: 0.95, eyeSize: 1.16, lid: 0.04, mouth: 'm_wavy', right: wear('p_bottle', TURQUOISE, PAPER), wide: 0.98, tall: 1.08, strain: 'pop' }),
  balloons: person({ trousers: mix(TOMATO, INK, 0.25), kind: 'balloons', skin: SKIN.brown, hat: wear('c_boater', BUTTER, TOMATO), stache: hairy('s_brush', HAIR.white), hairColor: HAIR.white, brow: 'b_bushy', clothes: wear('w_shirt', PAPER, TOMATO), sleeves: PAPER, nose: 'n_hook', noseSize: 1.02, mouth: 'm_calm', right: wear('p_balloons', TOMATO, PINK), wide: 1.0, tall: 1.12, pear: 0.1, strain: 'pop' }),
  cat: person({ trousers: ORANGE, kind: 'cat', skin: ORANGE, hair: wear('h_cat', ORANGE, PINK), ears: false, brow: 'b_thin', clothes: wear('w_cat', ORANGE, PAPER), sleeves: ORANGE, nose: 'n_cat', noseSize: 1.1, eyeSize: 1.0, eyeGap: 0.36, lid: 0.42, mouth: 'm_cat', shoes: wear('f_paw', PAPER, PAPER), back: wear('p_tail', ORANGE, PAPER), wide: 0.98, tall: 0.92, pear: 0.12, strain: 'shut' }),
  driver: person({ trousers: DEEP, kind: 'driver', skin: SKIN.peach, hat: wear('c_driver', mix(TURQUOISE, INK, 0.45), SUNFLOWER), hair: hairy('h_tufts', HAIR.black), stache: hairy('s_walrus', HAIR.black), brow: 'b_bushy', browTilt: 0.14, bags: true, clothes: wear('w_shirt', PAPER, SUNFLOWER), sleeves: PAPER, nose: 'n_droop', noseSize: 1.16, lid: 0.26, mouth: 'm_flat', wide: 0.98, tall: 1.08, pear: 0.1, strain: 'pop' }),
};

const SKINS = Object.keys(SKIN) as (keyof typeof SKIN)[];
const SHARE: Record<keyof typeof SKIN, number> = { rose: 7, peach: 7, olive: 5, tan: 2.5, brown: 1.6, deep: 1.2 };

const REGULARS = Object.keys(CAST).filter((k) => CAST[k]!.kind === 'regular');

/** Someone of this kind. The same seed gives the same person. Regulars come from the cast or are mixed from its parts. */
export function makeLook(kind: Kind, seed: number): Look {
  const rng = new Rng(seed);
  const own = rng.next();
  if (kind !== 'regular') {
    const base = Object.values(CAST).find((l) => l.kind === kind)!;
    const look: Look = { ...base, seed: own };
    if (kind === 'cat') recolorCat(look, rng);
    if (kind === 'student' && rng.chance(0.5)) {
      Object.assign(look, { hair: hairy('h_bob', HAIR.black), hairColor: HAIR.black, ears: false, skin: SKIN.olive, lashes: true, clothes: wear('w_hoodie', PINK, PAPER), sleeves: PINK, back: wear('p_pack', TOMATO, SUNFLOWER), glasses: wear('g_round', INK, PAPER) });
    }
    if (kind === 'auntie') {
      const [a, b, c, d] = rng.pick([[TOMATO, SUNFLOWER, DEEP, PINK], [PINK, PAPER, PLUM, SUNFLOWER], [TURQUOISE, PAPER, TOMATO, PAPER], [SUNFLOWER, TOMATO, TURQUOISE, PAPER]] as const);
      Object.assign(look, { hat: wear('c_scarf', a, b), clothes: wear('w_dots', c, d), sleeves: c });
    }
    return look;
  }
  const base = CAST[rng.pick(REGULARS)]!;
  const look: Look = { ...base, seed: own };
  if (rng.chance(0.22)) return look;
  // A relative of the original: same outfit idea, other colours, nose and hair.
  const cloths = [TOMATO, TURQUOISE, SUNFLOWER, PINK, PAPER, MINT, ORANGE, BUTTER, BLUSH];
  const a = rng.pick(cloths.filter((c) => c !== look.hat?.a));
  const b = rng.pick([PAPER, SUNFLOWER, TOMATO, TURQUOISE, PINK].filter((c) => c !== a));
  look.clothes = { ...look.clothes, a, b };
  look.sleeves = ['w_vest', 'w_waist', 'w_bib'].includes(look.clothes.cell) ? b : a;
  look.skin = SKIN[rng.weighted(SKINS, (k) => SHARE[k])];
  look.nose = rng.pick(['n_potato', 'n_hook', 'n_droop', 'n_button', 'n_wide', 'n_point', 'n_long']);
  look.noseSize *= rng.range(0.92, 1.14);
  look.eyeSize *= rng.range(0.92, 1.1);
  look.strain = rng.pick(['shut', 'pop', 'wink']);
  if (look.hat && look.hat.cell !== 'c_hijab') look.hat = { ...look.hat, a: rng.pick(cloths.filter((c) => c !== a)), b: rng.pick([PAPER, SUNFLOWER, TOMATO]) };
  if (look.hair && !look.old) {
    const c = rng.pick([HAIR.black, HAIR.black, HAIR.brown, HAIR.auburn, HAIR.fair, HAIR.grey]);
    look.hair = look.hair.cell === 'h_bunches' ? { ...look.hair, a: c } : hairy(look.hair.cell, c);
    look.hairColor = c;
    if (look.stache) look.stache = hairy(rng.pick(['s_brush', 's_handle', 's_chevron', 's_droop']), c);
    if (look.beard?.cell === 's_beard' || look.beard?.cell === 's_goatee') look.beard = hairy(look.beard.cell, c);
  }
  // More hats than in real life: they carry the colour of a crowd.
  if (!look.hat && !['h_bun', 'h_bunches'].includes(look.hair?.cell ?? '') && rng.chance(0.62)) {
    const long = look.hair?.cell === 'h_bob' || look.hair?.cell === 'h_long';
    look.hat = wear(rng.pick(long ? ['c_beanie', 'c_sun', 'c_bucket'] : ['c_cap', 'c_flat', 'c_beanie', 'c_bucket']), rng.pick([TOMATO, TURQUOISE, SUNFLOWER, PINK, PAPER, MINT].filter((c) => c !== a)), rng.pick([PAPER, SUNFLOWER, TOMATO]));
    if (!long) look.hair = null;
  }
  if (!look.glasses && rng.chance(0.2)) look.glasses = wear(rng.pick(['g_round', 'g_square']), rng.pick([INK, TOMATO, TURQUOISE]), PAPER);
  return look;
}

function recolorCat(look: Look, rng: Rng): void {
  const [coat, belly] = rng.pick([[ORANGE, PAPER], [ORANGE, PAPER], [mix(PAPER, INK, 0.45), PAPER], [mix(PAPER, SUNFLOWER, 0.12), PAPER]] as const);
  look.skin = look.sleeves = coat;
  look.clothes = wear('w_cat', coat, belly);
  look.hair = wear('h_cat', coat, PINK);
  look.back = wear('p_tail', coat, belly);
}

/**
 * The outline of someone who stands free, as 28 radii for `BeanPose.ray` (world directions, for tilt 0): taller than wide,
 * heavier below. `rest` is the radius they have in the crowd; the area stays about the same.
 */
export function restRing(look: Look, rest: number, out: Float32Array = new Float32Array(28)): Float32Array {
  const n = out.length;
  const tall = look.tall * 1.13;
  const k = rest / Math.sqrt(look.wide * tall);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const w = look.wide * (1 + look.pear * s);
    // A squarish ellipse: a bean, not an egg.
    const p = 2.5;
    out[i] = k / Math.pow(Math.pow(Math.abs(c) / w, p) + Math.pow(Math.abs(s) / tall, p), 1 / p);
  }
  return out;
}
