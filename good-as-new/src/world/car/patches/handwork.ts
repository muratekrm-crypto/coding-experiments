/**
 * What a pair of hands did with one thing at one place. The rules only know how well it was done; this is how
 * it was done: every turn where it was led, every dab of a thumb, the last pull. It is whole numbers and nothing
 * else, so a save can keep it for weeks, and everything one sees of a patch is made from it.
 */
import type { MaterialId, PlaceKind } from '../../../sim/index.ts';
import { chance, clamp, mix } from '../sums.ts';

/** What hands can do with something soft. */
export type Way = 'wrap' | 'tie' | 'stuff' | 'smear' | 'tap';

export interface Handwork {
  readonly stuff: MaterialId;
  readonly place: PlaceKind;
  readonly way: Way;
  /**
   * What was done, step after step, `SIZE[way]` numbers for each:
   * - `wrap` and `tie`: a twelfth of a turn. Where along the part, and how hard it was pulled.
   * - `smear`: a dab. Where along, where across, and how much; nothing at all is a thumb that was lifted.
   * - `stuff`: a push. From which side, how deep it went, and whether that only tucked in what stuck out.
   * - `tap`: a blow. Where along, where across, and how hard.
   * Lengths are tenths of a millimetre, angles degrees, everything else a share in hundredths.
   */
  readonly marks: readonly number[];
  /** Degrees round the part where a turn begins, or where the middle of the work is. */
  readonly from: number;
  /** Which way round it went. */
  readonly round: 1 | -1;
  /** How hard the last pull was, or how well the end was pressed on, in hundredths. Null while nobody has let go of it. */
  readonly end: number | null;
  /** What was put over it to hold it down. */
  readonly over?: Handwork;
}

/** Numbers of a step. */
export const SIZE: Readonly<Record<Way, number>> = { wrap: 2, tie: 2, stuff: 3, smear: 3, tap: 3 };
/** Steps of a turn. */
export const STEPS = 12;
/** Metres for one of its units of length. */
export const FINE = 1e-4;

/** Turns somebody has gone round. */
export const turnsOf = ({ marks }: Pick<Handwork, 'marks'>): number => Math.max(0, marks.length / 2 - 1) / STEPS;

const WAYS: readonly string[] = Object.keys(SIZE);
const PLACES: readonly string[] = ['tube', 'hole', 'link', 'joint', 'gap', 'contact'] satisfies PlaceKind[];
const LONGEST = 4000;

/** What a save says it is, or null for something nobody can have done. */
export function handworkFrom(given: unknown): Handwork | null {
  if (typeof given !== 'object' || given === null) return null;
  const { stuff, place, way, marks, from, round, end, over } = given as Record<string, unknown>;
  const whole = (one: unknown): one is number => typeof one === 'number' && Number.isFinite(one);
  if (typeof stuff !== 'string' || !WAYS.includes(way as string) || !PLACES.includes(place as string)) return null;
  if (!Array.isArray(marks) || marks.length > LONGEST || !marks.every(whole) || marks.length % SIZE[way as Way] !== 0) return null;
  if (!whole(from) || (round !== 1 && round !== -1) || (end !== null && !whole(end))) return null;
  const top = over === undefined ? null : handworkFrom(over);
  return { stuff, place: place as PlaceKind, way: way as Way, marks, from, round, end: end as number | null, ...(top !== null && { over: top }) };
}

/** How each thing is put on by whoever has no better idea. */
const USUAL: Readonly<Record<MaterialId, Way>> = {
  tape: 'wrap', tube: 'wrap', foil: 'wrap', wire: 'tie', tie: 'tie', rope: 'tie', tights: 'tie', soap: 'smear', gum: 'smear', egg: 'smear', honey: 'smear', putty: 'smear', tin: 'tap', card: 'stuff',
};
/** What can lie round something, and so doesn't where there is nothing to go round. */
const ROUND: ReadonlySet<PlaceKind> = new Set(['tube', 'link']);

export interface Somebody {
  readonly stuff: MaterialId;
  readonly place: PlaceKind;
  /** 0 to 1, as the rules know it. */
  readonly care: number;
  readonly tie?: MaterialId | undefined;
  /** The same name, the same hand. */
  readonly name: string;
  /** Metres along the part to where it hurts, and how much of it that is, each way. */
  readonly at?: number;
  readonly reach?: number;
  /** Metres its turns are wide, or its dabs. */
  readonly wide?: number;
}

/**
 * What somebody else did before the car ever came here. Nobody saw it, but one sees whether they took care:
 * the careful one goes round evenly and tightly, the other wanders and lets go.
 */
export function somebodys({ stuff, place, care, tie, name, at = 0, reach = 0.028, wide = 0.018 }: Somebody): Handwork {
  const usual = USUAL[stuff] ?? 'smear';
  const round = ROUND.has(place);
  const way = !round && (usual === 'wrap' || usual === 'tie') ? 'stuff' : usual === 'stuff' && round ? 'wrap' : usual;
  const luck = (i: number): number => chance(name, i) * 2 - 1;
  const sloppy = 1 - clamp(care);
  const marks: number[] = [];
  const step = (...numbers: number[]) => { for (const one of numbers) marks.push(Math.round(one)); };
  if (way === 'wrap' || way === 'tie') {
    const long = way === 'tie' ? wide * 1.4 : 2 * reach * mix(0.55, 1.25, care);
    const turns = way === 'tie' ? (stuff === 'tie' ? 1 : 2 + Math.round(care)) : clamp(long / (wide * mix(1.05, 0.5, care)), 1.6, 9);
    for (let i = 0; i <= turns * STEPS; i++) {
      const t = i / (turns * STEPS);
      const strays = sloppy * 0.45 * wide * (Math.sin(i * 0.31 + 5 * luck(1)) + 0.7 * luck(Math.floor(i / 5) + 10));
      const pull = mix(0.32, 0.78, care) + sloppy * 0.25 * Math.sin(i * 0.47 + 3 * luck(2));
      step((at + (t - 0.5) * long + strays) / FINE, 100 * clamp(pull, 0.05, 1));
    }
  } else if (way === 'smear') {
    const dabs = Math.round(mix(9, 30, care));
    for (let i = 0; i < dabs; i++) {
      const t = dabs === 1 ? 0.5 : i / (dabs - 1);
      const across = round ? 26 * Math.sin(i * 1.9) + 22 * sloppy * luck(i) : (wide * (0.55 * Math.sin(i * 2.4) + 0.4 * sloppy * luck(i))) / FINE;
      step((at + (t - 0.5) * 2 * reach * mix(0.6, 1.1, care) + sloppy * 0.004 * luck(i + 40)) / FINE, across, 100 * mix(0.45, 0.9, chance(name, i + 80)));
    }
  } else if (way === 'stuff') {
    const pushes = Math.round(mix(3, 6, care));
    for (let i = 0; i < pushes; i++) step((i * 137.5) % 360, 100 * ((i + 1) / pushes) * mix(0.55, 1, care), 0);
    for (let i = 0; i < Math.round(care * 4); i++) step(45 + 90 * i, 100, 100);
  } else {
    const blows = Math.round(mix(4, 16, care));
    for (let i = 0; i < blows; i++) step((at + reach * (1.6 * ((i * 0.618) % 1) - 0.8)) / FINE, round ? 150 * Math.sin(i * 2.1) : (0.014 * Math.sin(i * 2.1)) / FINE, 100 * mix(0.4, 0.8, chance(name, i)));
  }
  const over = tie === undefined ? undefined : somebodys({ stuff: tie, place, care, name: `${name} ${tie}`, at, reach, wide: 0.012 });
  return { stuff, place, way, marks, from: Math.round(chance(name, 5) * 360), round: chance(name, 6) < 0.5 ? 1 : -1, end: Math.round(100 * mix(0.3, 0.95, care)), ...(over !== undefined && { over }) };
}
