/**
 * Pitches. A letter in a score means a degree of the makam, as on the neck of a bağlama: seventeen
 * frets to the octave, some of them where no piano has a key. All numbers are cents above *la*.
 */

/** The letters without any makam, in fifths. */
const PLAIN: Readonly<Record<string, number>> = { a: 0, b: 204, c: 294, d: 498, e: 702, f: 792, g: 996 };

/**
 * What a makam does to them, with *la* as its final. Theory writes the second of Uşşak 181 cents
 * above the final; players put it lower, and lower still on the way down, so here it is 152.
 */
export const MAKAMS = {
  /** Uşşak below, Hicaz on *re* above: the scale of the köçekçe dances, sly and wide awake. */
  karcigar: { b: 152, e: 608, f: 884 },
  /** The same below, but Rast on *re* above: *mi* opens, and so does the window. */
  neva: { b: 152, f: 884 },
  /** Close to a minor scale. Songs for the city. */
  nihavent: { b: 200, c: 300, d: 500, e: 700, f: 800, g: 1000 },
} as const satisfies Record<string, Partial<Record<string, number>>>;

export type MakamId = keyof typeof MAKAMS;

export interface Written {
  letter: string;
  /** `#` and `&`: a small semitone up or down from the plain letter; `n`: the plain letter. */
  sign: string;
  octave: number;
}

export function centsOf({ letter, sign, octave }: Written, makam: MakamId): number {
  const plain = PLAIN[letter]!;
  const cents = sign === '#' ? plain + 100 : sign === '&' ? plain - 98 : sign === 'n' ? plain
    : (MAKAMS[makam] as Partial<Record<string, number>>)[letter] ?? plain;
  return cents + 1200 * octave;
}

/** The degrees of a makam from an octave below to two above, in order. */
export function degrees(makam: MakamId): number[] {
  return [-1, 0, 1, 2].flatMap((octave) => Object.keys(PLAIN).map((letter) => centsOf({ letter, sign: '', octave }, makam)));
}

/** Where the frets are tied within an octave. */
const FRETS = [0, 90, 152, 204, 294, 384, 408, 498, 588, 608, 702, 792, 854, 884, 906, 996, 1086];

/** The frets a finger crosses between two pitches, without the first, with the last. */
export function crossed(from: number, to: number): number[] {
  const all = [-2, -1, 0, 1, 2].flatMap((octave) => FRETS.map((cents) => cents + 1200 * octave));
  const between = all.filter((cents) => (from < to ? cents > from + 5 && cents < to - 5 : cents < from - 5 && cents > to + 5));
  if (from > to) between.reverse();
  return [...between, to];
}

export const hertz = (cents: number, la: number): number => la * 2 ** (cents / 1200);
