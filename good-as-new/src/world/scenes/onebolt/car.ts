/** The game that the one-bolt build plays: one Keklik, and how far its belt has slackened this time. */
import { cars } from '../../../content/cars/index.ts';
import { createGame } from '../../../sim/index.ts';
import type { Content, Game } from '../../../sim/index.ts';

export const CAR = 'keklik';
const TROUBLE = 'belt_hangs';

/**
 * Tension that is left in the belt, 1 being right. All of these scream at the start. The better ones
 * go quiet once the battery has had its fill, until somebody switches on the lights; the worst never do.
 * The golden section, so that two cars one after the other never feel alike under a thumb.
 */
export const tensionOf = (nth: number): number => 0.1 + 0.25 * ((0.8 + nth * 0.6180339887) % 1);

/** The rules of the big game, and this one car's own share of bad luck. */
export const contentFor = (nth: number): Content => ({
  ...cars,
  causes: {
    ...cars.causes,
    [TROUBLE](car, roll) {
      cars.causes.belt_slack!(car, roll);
      car.parts.alternator!.adjust = tensionOf(nth) + 1.5 * car.parts.belt!.wear;
      // It was driven here, so the battery has nearly had enough.
      car.battery.charge = roll.range(0.975, 0.99);
      car.battery.health = 0.95;
    },
  },
});

export function newGame(nth: number): Game {
  const game = createGame(contentFor(nth), 1974 + nth);
  game.dispatch({ type: 'car.arrive', car: { id: CAR, model: 'keklik', owner: 'sabri', odo: 62_140 } });
  game.dispatch({ type: 'car.break', car: CAR, cause: TROUBLE });
  game.dispatch({ type: 'car.wake', car: CAR, awake: true });
  game.drain();
  return game;
}
