import { CAST, makeLook, SKIN, type Kind, type Look, type Piece } from '../../people.ts';
import { INK, mix, PAPER, PINK, PLUM, SUNFLOWER, TOMATO, TURQUOISE } from '../noon/colors.ts';

const wear = (cell: string, a: number, b: number): Piece => ({ cell, a, b });
const from = (name: string, seed: number, o: Partial<Look> = {}): Look => ({ ...CAST[name]!, seed, ...o });

const NAVY = mix(TURQUOISE, INK, 0.5);

/** People who are only at one kind of stop, put together from the wardrobe of the others. */
export const PLAYERS = {
  motorist: (seed: number): Look => from('bald', seed, { browTilt: -0.3, clothes: wear('w_shirt', SUNFLOWER, PAPER), sleeves: SUNFLOWER }),
  baker: (seed: number): Look => from('beard', seed, { browTilt: -0.3 }),
  trucker: (seed: number): Look => from('worker', seed, { hat: wear('c_flat', PLUM, TOMATO), browTilt: -0.3 }),
  photographer: (seed: number): Look => from('tourist', seed, { glasses: null, hat: wear('c_beanie', PLUM, TOMATO), stache: { ...CAST['slick']!.stache! }, clothes: wear('w_stripes', PAPER, TOMATO), lashes: false }),
  officer: (seed: number): Look => from('driver', seed, { hat: null, kind: 'regular', clothes: wear('w_suit', NAVY, SUNFLOWER), sleeves: PAPER, trousers: NAVY, browTilt: -0.2, stache: { ...CAST['uncle']!.stache! }, tall: 1.3, wide: 0.9, pear: 0 }),
  gambler: (seed: number): Look => from('grandpa', seed, { hat: wear('c_fedora', PLUM, SUNFLOWER), clothes: wear('w_vest', TOMATO, SUNFLOWER), sleeves: PAPER, mouth: 'm_grin', rings: SUNFLOWER, eyeSize: 0.9 }),
  drummer: (seed: number): Look => from('uncle', seed, { clothes: wear('w_waist', PLUM, PAPER) }),
  piper: (seed: number): Look => from('slick', seed, { hat: wear('c_takke', TOMATO, SUNFLOWER), clothes: wear('w_waist', TURQUOISE, PAPER) }),
  rival: (seed: number): Look => from('slick', seed, { hat: wear('c_driver', TOMATO, SUNFLOWER), browTilt: -0.2, glasses: wear('g_sun', INK, PAPER) }),
} as const;

const HAIR = [wear('h_spiky', mix(INK, TOMATO, 0.4), SUNFLOWER), wear('h_bunches', mix(INK, PINK, 0.15), TOMATO), wear('h_bob', mix(SUNFLOWER, INK, 0.3), PAPER), wear('h_curly', mix(INK, TOMATO, 0.5), PINK)];
const SKINS = Object.values(SKIN);

/** `makeLook` for everybody who can wait at a stop: also the guests of `data/stops.ts`. */
export function lookOf(kind: string, seed: number): Look {
  if (kind === 'bride') {
    return from('curls', seed, {
      hair: null, hat: wear('c_hijab', PAPER, PINK), clothes: wear('w_dots', PAPER, mix(PAPER, PINK, 0.4)), sleeves: PAPER, trousers: PAPER, shoes: wear('f_heel', PAPER, PINK), skin: SKIN.peach,
      rings: null, ears: false, wide: 1.16, tall: 1.16, pear: 0.34,
    });
  }
  if (kind === 'pupil') {
    const hair = HAIR[Math.floor(seed / 7) % HAIR.length]!;
    return from('student', seed, {
      kind: 'regular', hair, hairColor: hair.a, skin: SKINS[Math.floor(seed / 3) % SKINS.length]!, glasses: seed % 5 === 0 ? CAST['student']!.glasses : null, bags: false,
      clothes: wear('w_shirt', TURQUOISE, PAPER), sleeves: TURQUOISE, trousers: PLUM, back: wear('p_pack', [TOMATO, SUNFLOWER, PINK][seed % 3]!, PAPER), right: null,
      nose: 'n_button', noseSize: 0.85, eyeSize: 1.2, lid: 0.06, mouth: 'm_grin', browTilt: 0, wide: 0.88, tall: 1.02, pear: 0.06,
    });
  }
  return makeLook(kind as Kind, seed);
}
