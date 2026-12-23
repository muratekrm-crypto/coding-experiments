/**
 * Where the hollows of the mouth sound for each vowel and what each consonant does with them. The vowels are averages
 * of 45 men, 48 women and 46 children, measured by Hillenbrand and others in 1995.
 */

/** Hz of the first three hollows, for a man, a woman and a child. */
type Triple = readonly [number, number, number];
interface Row {
  man: Triple;
  woman: Triple;
  child: Triple;
}

const VOWELS = {
  ee: { man: [342, 2322, 3000], woman: [437, 2761, 3372], child: [452, 3081, 3702] },
  i: { man: [427, 2034, 2684], woman: [483, 2365, 3053], child: [511, 2552, 3403] },
  ay: { man: [476, 2089, 2691], woman: [536, 2530, 3047], child: [564, 2656, 3323] },
  e: { man: [580, 1799, 2605], woman: [731, 2058, 2979], child: [749, 2267, 3310] },
  a: { man: [768, 1333, 2522], woman: [936, 1551, 2815], child: [1002, 1688, 2950] },
  u: { man: [623, 1200, 2550], woman: [753, 1426, 2933], child: [749, 1546, 3145] },
  aw: { man: [652, 997, 2538], woman: [781, 1136, 2824], child: [803, 1210, 2982] },
  o: { man: [497, 910, 2459], woman: [555, 1035, 2828], child: [597, 1137, 2987] },
  oo: { man: [378, 997, 2343], woman: [459, 1105, 2735], child: [494, 1345, 2988] },
  /** The one in the middle, to which every hurried vowel leans. */
  uh: { man: [500, 1450, 2500], woman: [590, 1650, 2850], child: [630, 1830, 3080] },
} satisfies Record<string, Row>;
export type Vowel = keyof typeof VOWELS;
export const vowels = Object.keys(VOWELS) as Vowel[];

/** The fourth hollow, the ones above it, and how far apart they are. */
const FOURTH: Triple = [3600, 4150, 4650];
const APART: Triple = [1000, 1170, 1330];

/** `size` is 0 for the throat of an ordinary man, 1 for that of a woman, 2 for that of a child, and may lie between or beside them. */
function between([man, woman, child]: Triple, size: number): number {
  return size <= 1 ? man + (woman - man) * size : woman + (child - woman) * (size - 1);
}

export function hollowsOf(vowel: Vowel, size: number): [number, number, number] {
  const { man, woman, child } = VOWELS[vowel];
  return [0, 1, 2].map((i) => between([man[i], woman[i], child[i]] as unknown as Triple, size)) as [number, number, number];
}

export const fourthOf = (size: number): number => between(FOURTH, size);

/** As many as fit below what a voice behind a counter still has. */
export function aboveOf(size: number): number[] {
  const [first, step] = [fourthOf(size), between(APART, size)];
  return [1, 2, 3, 4].map((i) => first + i * step).filter((f) => f < 9200);
}

/** By how much lower or higher the hollows of this throat lie than those of a man. */
export const lengthOf = (size: number): number => between([1, 2550 / 2170, 2860 / 2170], size);

export interface Consonant {
  /** Seconds, in an ordinary pace. */
  lasts: number;
  /** Hz in the mouth of a man. The second hollow is on its way to the vowel already: `near` says how far, 0 to 1. */
  f1: number;
  f2: number;
  near: number;
  f3: number;
  /** How much of the voice comes through. */
  voice: number;
  breath?: number;
  hiss?: number;
  hissAt?: number;
  hissWide?: number;
  nose?: 1;
  /** The mouth is shut and then opens with a little bang of this strength, `after` it so many seconds of breath before the voice. */
  bang?: number;
  after?: number;
}

export const CONSONANTS = {
  m: { lasts: 0.075, f1: 260, f2: 1050, near: 0.35, f3: 2200, voice: 0.5, nose: 1 },
  n: { lasts: 0.065, f1: 270, f2: 1650, near: 0.25, f3: 2600, voice: 0.5, nose: 1 },
  l: { lasts: 0.065, f1: 350, f2: 1150, near: 0.3, f3: 2700, voice: 0.62 },
  r: { lasts: 0.07, f1: 340, f2: 1220, near: 0.25, f3: 1720, voice: 0.62 },
  w: { lasts: 0.07, f1: 310, f2: 720, near: 0.15, f3: 2250, voice: 0.58 },
  y: { lasts: 0.065, f1: 290, f2: 2200, near: 0.12, f3: 2950, voice: 0.6 },
  b: { lasts: 0.06, f1: 210, f2: 1000, near: 0.5, f3: 2200, voice: 0.16, bang: 0.25, hissAt: 1200, hissWide: 1500 },
  d: { lasts: 0.052, f1: 210, f2: 1720, near: 0.25, f3: 2650, voice: 0.16, bang: 0.4, hissAt: 4000, hissWide: 2400 },
  g: { lasts: 0.058, f1: 210, f2: 1600, near: 0.65, f3: 2150, voice: 0.14, bang: 0.4, hissAt: 2000, hissWide: 1000 },
  p: { lasts: 0.07, f1: 300, f2: 1000, near: 0.5, f3: 2200, voice: 0, bang: 0.35, after: 0.032, hissAt: 1200, hissWide: 1700 },
  t: { lasts: 0.062, f1: 300, f2: 1750, near: 0.25, f3: 2650, voice: 0, bang: 0.55, after: 0.036, hissAt: 4300, hissWide: 2600 },
  k: { lasts: 0.064, f1: 300, f2: 1650, near: 0.65, f3: 2200, voice: 0, bang: 0.55, after: 0.042, hissAt: 2100, hissWide: 1000 },
  h: { lasts: 0.06, f1: 500, f2: 1500, near: 0.95, f3: 2500, voice: 0.12, breath: 0.6 },
  v: { lasts: 0.055, f1: 260, f2: 1150, near: 0.4, f3: 2300, voice: 0.42, hiss: 0.1, hissAt: 5200, hissWide: 5000 },
  z: { lasts: 0.065, f1: 260, f2: 1700, near: 0.2, f3: 2600, voice: 0.36, hiss: 0.24, hissAt: 5800, hissWide: 2600 },
  f: { lasts: 0.08, f1: 320, f2: 1150, near: 0.4, f3: 2300, voice: 0, hiss: 0.17, hissAt: 5200, hissWide: 5500 },
  s: { lasts: 0.085, f1: 320, f2: 1700, near: 0.2, f3: 2600, voice: 0, hiss: 0.42, hissAt: 6000, hissWide: 2600 },
  sh: { lasts: 0.085, f1: 320, f2: 1850, near: 0.2, f3: 2500, voice: 0, hiss: 0.42, hissAt: 3100, hissWide: 1700 },
} as const satisfies Record<string, Consonant>;
export type ConsonantId = keyof typeof CONSONANTS;
export const consonantOf = (id: ConsonantId): Consonant => CONSONANTS[id];
