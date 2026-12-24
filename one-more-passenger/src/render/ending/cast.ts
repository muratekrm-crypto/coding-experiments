import { INK, mix, PAPER, SUNFLOWER, TOMATO, TURQUOISE } from '../palette.ts';
import { CAST, makeLook, type Kind, type Look } from '../people.ts';
import { lookOf, PLAYERS } from '../street/moods/looks.ts';

/** Everybody who was met on the way, by name. */
export function castFor(who: string, i: number): Look[] {
  const wear = (cell: string, a: number, b: number): { cell: string; a: number; b: number } => ({ cell, a, b });
  const bare = (l: Look): Look => ({ ...l, load: null, left: null, right: null, back: null });
  if (who === 'family') return [{ ...CAST['uncle']!, seed: 0.31 }, { ...CAST['curls']!, seed: 0.62 }, lookOf('pupil', 23)];
  if (who === 'team') return [3, 11, 19].map((s, k) => ({ ...bare(makeLook('regular', s)), hat: null, hair: { ...CAST['worker']!, ...CAST['quiff']! }.hair, clothes: wear('w_stripes', k === 1 ? SUNFLOWER : TURQUOISE, PAPER), sleeves: TURQUOISE, trousers: PAPER }));
  if (who === 'brass') return [5, 28].map((s) => ({ ...bare(makeLook('regular', s)), hair: null, hat: wear('c_driver', TOMATO, SUNFLOWER), clothes: wear('w_suit', TOMATO, SUNFLOWER), sleeves: TOMATO, trousers: mix(TURQUOISE, INK, 0.5) }));
  if (who in PLAYERS) return [PLAYERS[who as keyof typeof PLAYERS](0.37 + 0.1 * i)];
  if (who === 'bride' || who === 'pupil') return [lookOf(who, 11 + i * 17)];
  if (who !== 'driver' && who in CAST && CAST[who]!.kind === 'regular') return [{ ...CAST[who]!, seed: (0.29 + i * 0.37) % 1 }];
  return [makeLook(who as Kind, who === 'driver' ? 7 : 42 + i)];
}
