/**
 * Who is who. A thousand people of the same kind as in Act I are drawn up once; everybody aboard is one of them, chosen by their number.
 * Teams (teams.ts) decide the colour of the cap. The shader does the same sums on the same integers.
 */
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../palette.ts';
import { KINDS, makeLook, type Kind, type Look, type Piece } from '../people/look.ts';
import { dice } from './order.ts';
import { COLORS, DARK, LOOSE, teamOf, type Team } from './teams.ts';

export const LOOKS = 1024;
/** Colours of the caps of teams, so many people each; then those with dark hair, then everybody else, with the special kinds among them. */
export const CAPS = [TOMATO, SUNFLOWER, TURQUOISE, PINK, PAPER] as const;
const PER_COLOR = 128;
const DARKS = 96;
export const FIRST = [0, 1, 2, 3, 4, 5, COLORS + DARKS / PER_COLOR].map((c) => c * PER_COLOR);
export const MANY = [...CAPS.map(() => PER_COLOR), DARKS, LOOKS - FIRST[LOOSE]!];
/** Second colours that go with the first. */
const TRIM = [[PAPER, SUNFLOWER], [TOMATO, PAPER], [PAPER, SUNFLOWER], [PAPER, TOMATO], [TOMATO, TURQUOISE]] as const;

const team: Team = { a: 0, b: 0, sure: 0, second: 0, dark: 0, gloss: 0 };

/** Row of person k in the table of looks. */
export function rowOf(k: number): number {
  const d = dice(k + 0x51ed27);
  const t = teamOf(k, d, team);
  const r = d & 255;
  const c = r < t.dark ? DARK : r < t.dark + t.gloss ? 4 : ((d >>> 24) & 255) >= t.sure ? LOOSE : ((d >>> 12) & 255) < t.second ? t.b : t.a;
  return FIRST[c]! + ((d >>> 12) % MANY[c]!);
}

const HATS = ['c_flat', 'c_beanie', 'c_cap', 'c_bucket', 'c_takke', 'c_scarf', 'c_hijab', 'c_sun', 'c_beanie', 'c_cap'];

let table: Look[] | null = null;
/** The people in the table. Row by row the same in every game. */
export function looks(): readonly Look[] {
  if (table) return table;
  table = [];
  for (let c = 0; c < COLORS; c++) {
    const a = CAPS[c]!;
    for (let i = 0; i < PER_COLOR; i++) {
      const seed = 7001 + c * 1000 + i;
      const look = makeLook('regular', seed);
      const cell = look.hat && look.hat.cell !== 'c_boater' ? look.hat.cell : HATS[dice(seed) % HATS.length]!;
      const b = TRIM[c]![dice(seed + 5) & 1]!;
      look.hat = { cell, a, b: cell === 'c_hijab' ? mix(a, INK, 0.4) : b };
      if (cell === 'c_scarf' || cell === 'c_hijab') {
        look.hair = look.beard = look.stache = null;
        look.ears = false;
      } else if (look.hair && !['h_long', 'h_bob', 'h_tufts'].includes(look.hair.cell)) look.hair = null;
      // The coat is another colour than the cap, or caps would drown.
      if (look.clothes.a === a) look.clothes = swap(look.clothes);
      table.push(look);
    }
  }
  for (let i = 0; i < DARKS; i++) {
    const look = makeLook('regular', 15001 + i);
    const dark = mix(INK, [TURQUOISE, TOMATO, PINK, INK][i % 4]!, 0.16);
    if (i % 3 === 0) look.hat = { cell: i % 2 ? 'c_beanie' : 'c_flat', a: dark, b: mix(dark, PAPER, 0.3) };
    else {
      look.hat = null;
      if (!look.hair) look.hair = { cell: i % 2 ? 'h_crop' : 'h_part', a: dark, b: dark };
      look.hair = { ...look.hair, a: dark };
    }
    table.push(look);
  }
  const special = KINDS.filter((k) => k !== 'regular' && k !== 'driver') as Kind[];
  for (let i = 0; i < MANY[LOOSE]!; i++) {
    const kind: Kind = i % 9 === 4 ? special[(i * 7) % special.length]! : 'regular';
    table.push(makeLook(kind, 9001 + i));
  }
  return table;
}
const swap = (p: Piece): Piece => ({ cell: p.cell, a: p.b, b: p.a });

/** How person k looks. The same face as in the crowd: for beans that go in, or come out. */
export const lookOf = (k: number): Look => looks()[rowOf(k)]!;
