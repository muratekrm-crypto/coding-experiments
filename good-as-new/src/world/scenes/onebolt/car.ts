/**
 * The games that the one-bolt build plays. One Keklik after the other rolls in, and with each of them
 * the belt doesn't sit as it should, but never for the same reason twice running: it has run slack,
 * somebody strong has seen to it, or somebody has and didn't do up the nuts afterwards.
 */
import { cars } from '../../../content/cars/index.ts';
import { createGame } from '../../../sim/index.ts';
import type { Content, Game } from '../../../sim/index.ts';
import type { Laid } from '../../../hands/bay.ts';
import type { Towel } from '../../../hands/things.ts';
import type { ColourName } from '../../render/palette.ts';
import type { Fob, Left, Rider } from './belongings.ts';
import type { Inside } from './cabin.ts';

export const CAR = 'keklik';
const TROUBLE = 'belt_hangs';

export type Trouble = 'slack' | 'tight' | 'loose';

/** A car as it comes in. */
export interface Caller {
  readonly plate: string;
  /** Punched into the tin plate under the bonnet. */
  readonly number: string;
  readonly paint: ColourName;
  readonly odo: number;
  readonly trouble: Trouble;
  /** What is left of the tension of the belt, 1 being right. */
  readonly tension: number;
  /** How far the two nuts of the alternator are done up. Below a third they hold nothing against a running belt. */
  readonly nuts: number;
  /** So much is in the battery that the alternator has something to do from the start. */
  readonly charge: number;
}

/** The first ones, by hand: what one has learnt with one of them is of use with the next, and never enough. */
const FIRST: readonly Caller[] = [
  // Screams from the first second on, and until somebody turns the key back.
  { plate: '91 KL 407', number: '004817', paint: 'cream', odo: 62_140, trouble: 'slack', tension: 0.2, nuts: 1, charge: 0.9 },
  // As tight as a string, and it sings. This one has to go the other way.
  { plate: '82 FD 261', number: '011362', paint: 'blue_pale', odo: 48_310, trouble: 'tight', tension: 1.6, nuts: 1, charge: 0.95 },
  // It has been set right, and has slipped back on the way here.
  { plate: '91 TS 058', number: '002095', paint: 'tomato', odo: 87_900, trouble: 'loose', tension: 0.24, nuts: 0.2, charge: 0.86 },
  { plate: '82 HK 734', number: '007738', paint: 'green_dark', odo: 71_450, trouble: 'slack', tension: 0.13, nuts: 1, charge: 0.91 },
];
const PAINTS: readonly ColourName[] = ['cream', 'blue_pale', 'tomato', 'green_dark', 'mustard', 'turquoise', 'white'];
const LETTERS = 'ABDEFHKLMNPRSTUVYZ';

/** The golden section, so that no two in a row are alike in anything. */
const shares = (nth: number) => (n: number): number => (n + nth * 0.6180339887) % 1;

/** Whoever comes after those. */
export function callerOf(nth: number): Caller {
  const known = FIRST[nth];
  if (known !== undefined) return known;
  const share = shares(nth);
  const of = <T>(list: ArrayLike<T>, n: number): T => list[Math.floor(share(n) * list.length)]!;
  const trouble = of(['slack', 'tight', 'loose'] as const, 0);
  return {
    plate: `${nth % 2 === 0 ? 91 : 82} ${of(LETTERS, 0.13)}${of(LETTERS, 0.71)} ${117 + ((nth * 271) % 860)}`,
    number: String(1_200 + Math.floor(13_800 * share(0.55))).padStart(6, '0'),
    paint: PAINTS[nth % PAINTS.length]!,
    odo: Math.round(31_000 + 62_000 * share(0.4)),
    trouble,
    tension: { slack: 0.11 + 0.1 * share(0.8), tight: 1.52 + 0.3 * share(0.2), loose: 0.24 }[trouble],
    nuts: trouble === 'loose' ? 0.12 + 0.12 * share(0.6) : 1,
    charge: trouble === 'loose' ? 0.86 : 0.88 + 0.04 * share(0.3),
  };
}

/** What the factory put into a car of this colour: seats, their piping, the wheel. */
const TRIMS: Readonly<Partial<Record<ColourName, readonly [ColourName, ColourName, ColourName]>>> = {
  cream: ['walnut', 'beige', 'cream'], blue_pale: ['navy', 'cream', 'bakelite_black'], tomato: ['beige', 'tomato', 'cream'], green_dark: ['felt_brown', 'mustard', 'bakelite_brown'],
  mustard: ['charcoal', 'mustard', 'bakelite_black'], turquoise: ['cream', 'turquoise', 'white'], white: ['sour_cherry', 'cream', 'cream'],
};
const HANGS: readonly Fob[] = ['pompom', 'strap', 'eye', 'float', 'bell', 'beads'];
const RIDES: readonly Rider[] = ['rose', 'papers', 'dog', 'spool', 'cologne'];
const LIES: readonly Left[] = ['blanket', 'cap', 'toy', 'loaves'];

/** Whose car it is, for whoever looks in at the window. Sixty come before the first two share all three of their things. */
export function insideOf(nth: number): Inside & { readonly fob: Fob } {
  const [seats, piping, wheel] = TRIMS[callerOf(nth).paint] ?? TRIMS.cream!;
  const of = <T>(list: readonly T[]): T => list[nth % list.length]!;
  return { seats, piping, wheel, fob: of(HANGS), rider: of(RIDES), left: of(LIES) };
}

/** There is a heap of them in the corner, and nobody remembers from whose kitchen. */
const TOWELS: readonly Towel[] = [
  { cloth: 'rag_grey', stripes: 'rag_red' }, { cloth: 'wool_cream', stripes: 'overall_blue' }, { cloth: 'overall_worn', stripes: 'cream' }, { cloth: 'rag_grey', stripes: 'green_dark' },
];

/** What lies on the front of the car while somebody works on it, as whoever opened the bonnet has put it there. */
export interface Front extends Laid {
  readonly bottle: { readonly aside: number; readonly full: number };
}

/** The first time it is a picture somebody has thought about. After that it is as it comes. */
export function frontOf(nth: number, again: number): Front {
  const visit = nth * 3 + again;
  if (visit === 0) return { cloth: { x: 0, z: 0, turn: 0, towel: TOWELS[0]! }, dish: { turn: 0 }, bottle: { aside: 0, full: 1 } };
  const share = shares(visit);
  return {
    cloth: { x: 0.03 * (share(0.2) - 0.5), z: 0.008 * (share(0.7) - 0.5), turn: 0.34 * (share(0.45) - 0.5), towel: TOWELS[visit % TOWELS.length]! },
    dish: { turn: Math.PI * 2 * share(0.1) },
    bottle: { aside: 0.018 * share(0.35), full: 1 - 0.62 * share(0.8) },
  };
}

/** The rules of the big game, and this one car's own share of bad luck. */
export const contentFor = (nth: number): Content => ({
  ...cars,
  causes: {
    ...cars.causes,
    [TROUBLE](car, roll) {
      const { tension, nuts, charge } = callerOf(nth);
      cars.causes.belt_slack!(car, roll);
      car.parts.alternator!.adjust = tension + 1.5 * car.parts.belt!.wear;
      if (nuts < 1) for (const id of ['alt_arm', 'alt_pivot']) car.bolts[id]!.turn = nuts;
      car.battery.charge = charge;
      car.battery.health = 0.95;
    },
  },
});

/** When the last car left. */
export interface Hour {
  readonly day: number;
  readonly minute: number;
}

/** Nobody works on somebody's car while the sun stands over the yard: the light in here is a morning's. */
const NOON = 11.5 * 60;
const OPENS = 8 * 60;

/** `minutes` after that hour, or the next morning if it would be too late by then. `early`: so many minutes after the shutter has gone up. */
function later({ day, minute }: Hour, minutes: number, early: number): Hour {
  return minute + minutes > NOON ? { day: day + 1, minute: OPENS + early } : { day, minute: minute + minutes };
}
/** When the next one comes, and when the same one is back: it had to drive out there first. */
export const nextOne = (nth: number, after: Hour): Hour => later(after, 20 + ((nth * 13) % 20), 5 + ((nth * 7) % 20));
export const sameOne = (nth: number, again: number, after: Hour): Hour => later(after, 24 + ((nth * 11 + again * 17) % 23), 2 + ((nth * 5 + again * 3) % 9));

export const minutesTo = (to: Hour, from: Hour): number => (to.day - from.day) * 24 * 60 + to.minute - from.minute;

export function newGame(nth: number, after?: Hour): Game {
  const game = createGame(contentFor(nth), 1974 + nth);
  if (after !== undefined) {
    const { day, minute } = nextOne(nth, after);
    if (day > game.state.clock.day) game.dispatch({ type: 'clock.sleep', days: day - game.state.clock.day });
    game.dispatch({ type: 'clock.wait', minutes: minute - game.state.clock.minute });
  }
  game.dispatch({ type: 'car.arrive', car: { id: CAR, model: 'keklik', owner: 'sabri', odo: callerOf(nth).odo } });
  game.dispatch({ type: 'car.break', car: CAR, cause: TROUBLE });
  game.dispatch({ type: 'car.wake', car: CAR, awake: true });
  game.drain();
  return game;
}
