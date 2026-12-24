/**
 * The games that the one-bolt build plays. One Keklik after the other rolls in, and with each of them
 * the belt doesn't sit as it should, but never for the same reason twice running: it has run slack,
 * somebody strong has seen to it, or somebody has and didn't do up the nuts afterwards.
 */
import { cars } from '../../../content/cars/index.ts';
import { createGame } from '../../../sim/index.ts';
import type { Content, Game } from '../../../sim/index.ts';
import type { Colour } from '../../render/palette.ts';

export const CAR = 'keklik';
const TROUBLE = 'belt_hangs';

export type Trouble = 'slack' | 'tight' | 'loose';

/** A car as it comes in. */
export interface Caller {
  readonly plate: string;
  readonly paint: Colour;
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
  { plate: '91 KL 407', paint: 'cream', odo: 62_140, trouble: 'slack', tension: 0.2, nuts: 1, charge: 0.9 },
  // As tight as a string, and it sings. This one has to go the other way.
  { plate: '82 FD 261', paint: 'blue_pale', odo: 48_310, trouble: 'tight', tension: 1.6, nuts: 1, charge: 0.95 },
  // It has been set right, and has slipped back on the way here.
  { plate: '91 TS 058', paint: 'tomato', odo: 87_900, trouble: 'loose', tension: 0.24, nuts: 0.2, charge: 0.86 },
  { plate: '82 HK 734', paint: 'green_dark', odo: 71_450, trouble: 'slack', tension: 0.13, nuts: 1, charge: 0.91 },
];
const PAINTS: readonly Colour[] = ['cream', 'blue_pale', 'tomato', 'green_dark', 'mustard', 'turquoise', 'white'];
const LETTERS = 'ABDEFHKLMNPRSTUVYZ';

/** Whoever comes after those. The golden section, so that no two in a row are alike in anything. */
export function callerOf(nth: number): Caller {
  const known = FIRST[nth];
  if (known !== undefined) return known;
  const share = (n: number): number => (n + nth * 0.6180339887) % 1;
  const of = <T>(list: ArrayLike<T>, n: number): T => list[Math.floor(share(n) * list.length)]!;
  const trouble = of(['slack', 'tight', 'loose'] as const, 0);
  return {
    plate: `${nth % 2 === 0 ? 91 : 82} ${of(LETTERS, 0.13)}${of(LETTERS, 0.71)} ${117 + ((nth * 271) % 860)}`,
    paint: PAINTS[nth % PAINTS.length]!,
    odo: Math.round(31_000 + 62_000 * share(0.4)),
    trouble,
    tension: { slack: 0.11 + 0.1 * share(0.8), tight: 1.52 + 0.3 * share(0.2), loose: 0.24 }[trouble],
    nuts: trouble === 'loose' ? 0.12 + 0.12 * share(0.6) : 1,
    charge: trouble === 'loose' ? 0.86 : 0.88 + 0.04 * share(0.3),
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

export function newGame(nth: number, after?: Hour): Game {
  const game = createGame(contentFor(nth), 1974 + nth);
  if (after !== undefined) {
    const minutes = after.minute + 20 + ((nth * 13) % 20);
    const tomorrow = minutes > NOON;
    const days = after.day - game.state.clock.day + (tomorrow ? 1 : 0);
    if (days > 0) game.dispatch({ type: 'clock.sleep', days });
    game.dispatch({ type: 'clock.wait', minutes: tomorrow ? 5 + ((nth * 7) % 20) : minutes - game.state.clock.minute });
  }
  game.dispatch({ type: 'car.arrive', car: { id: CAR, model: 'keklik', owner: 'sabri', odo: callerOf(nth).odo } });
  game.dispatch({ type: 'car.break', car: CAR, cause: TROUBLE });
  game.dispatch({ type: 'car.wake', car: CAR, awake: true });
  game.drain();
  return game;
}
