/**
 * Cars to try things out on. The tests and the tables use the same ones: a car rolls in, something
 * breaks, somebody lives with it for a while. Everything goes through the game's own door.
 */
import { cars } from '../../src/content/cars/index.ts';
import { createGame, fork, runFor } from '../../src/sim/index.ts';
import type { CarRun, CauseId, DriverId, Game, SlotId, Trouble, Weather } from '../../src/sim/index.ts';
import { running, warmUp } from '../../src/sim/car/observe/trials.ts';

export const DRY: readonly Weather[] = [{ day: 24, night: 14, rain: 0 }];
/** Dry, dry, and on the third day it pours. */
export const RAIN: readonly Weather[] = [...DRY, ...DRY, { day: 18, night: 12, rain: 0.8 }];

/** Every seed is another car: another age, other hoses, another lead that cracked. */
export function arrive(seed: number, odo = 40_000 + ((seed * 7919) % 50) * 1000): Game {
  const game = createGame(cars, seed);
  game.dispatch({ type: 'car.arrive', car: { id: 'car', model: 'keklik', owner: 'somebody', odo } });
  game.drain();
  return game;
}

/** The troubles of so many days. */
export function live(game: Game, driver: DriverId, days: number, weather = DRY): Trouble[] {
  game.drain();
  game.dispatch({ type: 'car.age', car: 'car', days, driver, weather });
  return game.drain().flatMap((event) => (event.type === 'car.aged' ? event.troubles : []));
}

export function machine(game: Game): CarRun {
  return runFor(game.state.cars['car']!, cars);
}

/**
 * A car as it comes to the shop: something broke, and its owner has driven it like that for a while.
 * Nobody waits for the second time it leaves them standing, so the days end with the first trouble.
 */
export function bring(cause: CauseId | null, seed: number, driver: DriverId = 'hayri', days = 12): CarRun {
  const game = arrive(seed);
  if (cause !== null) game.dispatch({ type: 'car.break', car: 'car', cause });
  for (let day = 0; day < days; day++) {
    if (live(game, driver, 1).some(({ what }) => what.type !== 'fluid.topped')) break;
  }
  game.dispatch({ type: 'car.world', car: 'car', ambient: 18 });
  return machine(game);
}

/** The same car just started. */
export const coldIdle = (run: CarRun): CarRun => running(run);

/** The same car, engine off, after somebody has looked at the water. */
export function filled(run: CarRun): CarRun {
  const copy = fork(run);
  copy.car.fluids.coolant.level = Math.max(0.95, copy.car.fluids.coolant.level);
  return copy;
}

/** The same car warmed up. Nobody who knows cars does that before looking at the water. */
export function hotIdle(run: CarRun): CarRun {
  const hot = running(filled(run));
  warmUp(hot);
  return hot;
}

/** The same car with some parts on the cloth, without asking for a spanner. */
export function without(run: CarRun, slots: readonly SlotId[]): CarRun {
  const copy = fork(run);
  for (const slot of slots) copy.car.parts[slot]!.fitted = false;
  return copy;
}
