/**
 * Who is who. A thousand people of the same kind as in Act I are drawn up once; everybody aboard is one of them, chosen by their number,
 * for ever: face, skin, clothes and hat. Only the colour of the hat may follow the picture that all of them hold up (giants.ts).
 * The shader does the same sums on the same integers.
 */
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../palette.ts';
import { KINDS, makeLook, type Kind, type Look } from '../people/look.ts';
import { dice } from './order.ts';

export const LOOKS = 1024;

/** 32 random bits for how person k looks. */
export const wearDice = (k: number): number => dice(k + 0x51ed27);
/** Row of person k in the table of looks. */
export const rowOf = (k: number): number => (wearDice(k) >>> 12) % LOOKS;

const MINT = mix(TURQUOISE, PAPER, 0.42);
/** In a crowd one sees hats: six colours, each as often as the others, and what goes with them. */
const HATS = [[TURQUOISE, PAPER, SUNFLOWER], [SUNFLOWER, TOMATO, PAPER], [PINK, PAPER, TOMATO], [PAPER, TOMATO, TURQUOISE], [TOMATO, PAPER, SUNFLOWER], [MINT, PAPER, TOMATO]] as const;
const SHAPES = ['c_beanie', 'c_cap', 'c_flat', 'c_bucket', 'c_takke', 'c_sun', 'c_beanie', 'c_cap', 'c_bucket'];
const COATS = [SUNFLOWER, PAPER, TURQUOISE, PINK, TOMATO, MINT] as const;

let table: Look[] | null = null;
/** The people in the table. Row by row the same in every game. */
export function looks(): readonly Look[] {
  if (table) return table;
  table = [];
  const special = KINDS.filter((k) => k !== 'regular' && k !== 'driver') as Kind[];
  for (let i = 0; i < LOOKS; i++) {
    const d = dice(i + 4242);
    // Every tenth is one of the special kinds.
    if (i % 10 === 4) {
      table.push(makeLook(special[(d >>> 5) % special.length]!, 9001 + i));
      continue;
    }
    const look = makeLook('regular', 7001 + i);
    const [a, b0, b1] = HATS[i % HATS.length]!;
    const b = d & 1 ? b0 : b1;
    const share = ((d >>> 8) & 255) / 256;
    if (share < 0.27) {
      // A scarf round the whole head: the most colour there is.
      look.hat = d & 2 ? { cell: 'c_scarf', a, b } : { cell: 'c_hijab', a, b: mix(a, INK, 0.42) };
      look.hair = look.beard = look.stache = null;
      look.ears = false;
    } else if (share < 0.86) {
      const cell = look.hat && !['c_boater', 'c_hijab', 'c_scarf'].includes(look.hat.cell) ? look.hat.cell : SHAPES[(d >>> 17) % SHAPES.length]!;
      look.hat = { cell, a, b };
      if (look.hair && !['h_long', 'h_bob', 'h_tufts'].includes(look.hair.cell)) look.hair = null;
    } else look.hat = null;
    // Full beards make small faces dark: only some may keep theirs.
    if (look.beard?.cell === 's_beard' && (d >>> 21) & 3) look.beard = null;
    // The coat is another colour than the hat, or both would drown.
    const coat = COATS.filter((c) => c !== a)[(d >>> 23) % (COATS.length - 1)]!;
    look.clothes = { cell: look.clothes.cell, a: coat, b: coat === PAPER ? (a === TOMATO ? TURQUOISE : TOMATO) : PAPER };
    look.sleeves = coat;
    table.push(look);
  }
  return table;
}
