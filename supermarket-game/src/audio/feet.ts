/**
 * What everybody has on their feet, and what else one hears of them while they walk. By the name of a regular, by the
 * kind of passer-by, and for all others by their build; always the same shoes for the same person.
 */
import type { Body } from '../sim/state/people';
import type { SoundId } from './table';

export type Shoe = 'leather' | 'rubber' | 'clog' | 'sneaker' | 'boot' | 'slipper';
export type Ground = 'wood' | 'terrazzo' | 'pavement';
export type Wheels = 'pram' | 'wheelchair';

export interface Feet {
  shoe: Shoe;
  /** 1 is an adult of middle weight. It makes a step louder and lower, and boards creak more. */
  weight: number;
  /** Decibels for how somebody treads, whatever they weigh. */
  tread: number;
  /** Length of a step as a part of what is usual for this height and pace. */
  stride: number;
  /** How much later than its turn every second step comes: 0 even, 0.15 a limp. */
  uneven: number;
  /** Goes along with every so many steps. */
  along?: { sound: SoundId; every: number; db: number };
  wheels?: Wheels;
}

type Row = Partial<Feet> & { shoe: Shoe };

/** From docs/cast.md: what they wear and how they move. */
const REGULARS: Readonly<Record<string, Row>> = {
  halloran: { shoe: 'leather', weight: 1.1, tread: 1 },
  wren: { shoe: 'leather', stride: 1.1 },
  quist: { shoe: 'leather', weight: 0.8, stride: 0.9 },
  okoro: { shoe: 'leather', weight: 1.1, stride: 1.1 },
  voss: { shoe: 'boot', weight: 1.3, tread: -2, stride: 1.05 },
  marsh: { shoe: 'leather', weight: 0.85, tread: -2, stride: 1.05 },
  // "One always hears her coming."
  pryce: { shoe: 'leather', weight: 0.8, along: { sound: 'keys', every: 1, db: 2 } },
  moen: { shoe: 'boot', weight: 1.15, uneven: 0.06 },
  lind: { shoe: 'rubber', weight: 0.75, stride: 0.72 },
  pip: { shoe: 'sneaker', weight: 0.8, tread: 1, uneven: 0.05 },
  fenwick: { shoe: 'leather', weight: 0.9, tread: -2, stride: 0.85 },
  novak: { shoe: 'rubber', weight: 1.1 },
  // "Moves in five-four."
  reed: { shoe: 'sneaker', weight: 0.9, stride: 1.1, uneven: 0.13 },
  ruzic: { shoe: 'rubber', weight: 1.2, tread: -2 },
  strand: { shoe: 'sneaker', weight: 0.8, stride: 0.95, along: { sound: 'keys', every: 4, db: -7 } },
  teo: { shoe: 'sneaker', weight: 0.75, tread: -4 },
  // Slippers by mistake.
  haddad: { shoe: 'slipper', weight: 1.1, tread: 3, stride: 0.85 },
  tamm: { shoe: 'rubber', weight: 0.8 },
  pell: { shoe: 'boot', weight: 1.35, stride: 0.9 },
  // "Moves on quick heels."
  faro: { shoe: 'leather', weight: 0.85, tread: 2, stride: 0.85 },
  mayblow: { shoe: 'boot', weight: 0.9 },
  // "Nobody hears him come."
  lysak: { shoe: 'slipper', weight: 0.85, tread: -9 },
  vane: { shoe: 'leather', weight: 0.9, tread: 2 },
  brandt: { shoe: 'boot', weight: 1.1, along: { sound: 'keys', every: 3, db: -5 } },
  tibbet: { shoe: 'clog', weight: 0.85, tread: -2, stride: 0.75 },
  // On tiptoe.
  perlman: { shoe: 'leather', weight: 0.9, tread: -5, stride: 0.75 },
  grieve: { shoe: 'rubber', weight: 0.9 },
  pecklow: { shoe: 'boot', weight: 1, stride: 1.15 },
  moreau: { shoe: 'rubber', along: { sound: 'bottles', every: 2, db: 1 } },
  ferrante: { shoe: 'slipper', weight: 0.7, stride: 0.65 },
  lund: { shoe: 'clog', stride: 0.95 },
  aune: { shoe: 'boot', weight: 1.2, uneven: 0.04 },
  demir: { shoe: 'leather', tread: -2 },
  rao: { shoe: 'leather', weight: 0.85, tread: -3 },
  tolvey: { shoe: 'rubber', weight: 0.95, tread: -4 },
  sorel: { shoe: 'slipper', weight: 0.95, tread: 1 },
  thrupp: { shoe: 'leather', uneven: 0.05, along: { sound: 'cane', every: 2, db: 1 } },
  kit: { shoe: 'sneaker', weight: 0.5, tread: 3 },
  kat: { shoe: 'sneaker', weight: 0.5, tread: 3 },
  kask: { shoe: 'leather', stride: 0.95 },
  tran: { shoe: 'slipper', weight: 0.7, tread: -2 },
  eide: { shoe: 'boot', weight: 1.1 },
  bell: { shoe: 'clog', weight: 0.9 },
  thorne: { shoe: 'leather', weight: 0.8, tread: -2, stride: 0.8 },
  adeyemi: { shoe: 'rubber', wheels: 'wheelchair' },
  dray: { shoe: 'slipper', weight: 0.85, stride: 0.75, along: { sound: 'lay_tin', every: 5, db: -9 } },
  finch: { shoe: 'sneaker', weight: 0.85 },
  sato: { shoe: 'rubber', weight: 0.9, tread: -3 },
};

/** The kinds of passers-by, by their `look`. Several rows: each person keeps one of them. */
const KINDS: Readonly<Record<string, readonly Row[]>> = {
  commuter: [{ shoe: 'leather', stride: 1.1 }, { shoe: 'leather', weight: 0.85, tread: 1 }, { shoe: 'rubber', stride: 1.05 }],
  dockhand: [{ shoe: 'boot', weight: 1.2 }, { shoe: 'boot', weight: 1.35 }, { shoe: 'clog', weight: 1.1 }],
  schoolchild: [{ shoe: 'sneaker', weight: 0.55, tread: 2 }, { shoe: 'sneaker', weight: 0.6 }, { shoe: 'rubber', weight: 0.55 }],
  pensioner: [{ shoe: 'rubber', weight: 0.85, stride: 0.75 }, { shoe: 'leather', weight: 0.9, stride: 0.75, uneven: 0.09, along: { sound: 'cane', every: 2, db: 0 } }, { shoe: 'slipper', weight: 0.85, stride: 0.7 }],
  parent: [{ shoe: 'rubber' }, { shoe: 'sneaker' }],
  tourist: [{ shoe: 'slipper', tread: 2 }, { shoe: 'sneaker' }, { shoe: 'rubber' }],
  angler: [{ shoe: 'boot', weight: 1.1 }, { shoe: 'boot' }],
  bargain: [{ shoe: 'rubber' }, { shoe: 'clog', weight: 0.9 }, { shoe: 'slipper' }],
  gourmet: [{ shoe: 'leather', tread: -1 }, { shoe: 'leather', weight: 0.85 }],
  backpacker: [{ shoe: 'boot', weight: 1.1, stride: 1.05 }, { shoe: 'sneaker', weight: 1.1 }],
  clerk: [{ shoe: 'leather', weight: 0.9 }, { shoe: 'leather', tread: -2 }],
  magpie: [{ shoe: 'sneaker', weight: 0.85, tread: -3 }, { shoe: 'rubber', tread: -2 }],
};

/** What a small town by the sea wears. */
const ADULTS: readonly Row[] = [
  { shoe: 'rubber' }, { shoe: 'leather' }, { shoe: 'rubber', weight: 0.85 }, { shoe: 'boot', weight: 1.15 }, { shoe: 'sneaker', weight: 0.9 },
  { shoe: 'leather', weight: 0.85 }, { shoe: 'rubber', weight: 1.1, tread: -2 }, { shoe: 'clog', weight: 0.95 }, { shoe: 'slipper' }, { shoe: 'rubber', uneven: 0.05 },
];
const CHILDREN: readonly Row[] = [{ shoe: 'sneaker', weight: 0.55, tread: 2 }, { shoe: 'sneaker', weight: 0.5 }, { shoe: 'rubber', weight: 0.5 }];

/** Metres: whoever is smaller is a child. */
const CHILD = 1.4;
/** Half a width in metres: whoever needs more pushes a pram or sits in a wheelchair. */
const WIDE = 0.42;

export type Walker = Pick<Body, 'id' | 'person' | 'look' | 'height' | 'radius'>;

const USUAL = { weight: 1, tread: 0, stride: 1, uneven: 0 };

export function feetOf({ id, person, look, height, radius }: Walker): Feet {
  const known = person === null ? undefined : REGULARS[person];
  const choice = KINDS[look] ?? (height < CHILD ? CHILDREN : ADULTS);
  const row = known ?? (choice[(id * 7) % choice.length] as Row);
  if (known?.wheels) return { ...USUAL, ...row };
  const wheels: Wheels | undefined = radius < WIDE ? undefined : look.includes('wheelchair') ? 'wheelchair' : 'pram';
  return { ...USUAL, ...row, ...(wheels && { wheels }) };
}

/** Metres from one step to the next: longer legs and more haste make it longer. */
export function stepLength({ stride }: Pick<Feet, 'stride'>, height: number, speed: number): number {
  return ((0.27 + 0.32 * Math.min(speed, 2.2)) * stride * height) / 1.7;
}

export const regularsWithFeet = Object.keys(REGULARS);
