/** The real game in a tab, with a hand that needs three seconds for a bolt. */
import { Saves } from '../../src/app/save.ts';
import type { SavesOptions } from '../../src/app/save.ts';
import { cars } from '../../src/content/cars/index.ts';
import { createGame, loadGame, runFor, signals } from '../../src/sim/index.ts';
import type { Game } from '../../src/sim/index.ts';
import { disk, visit } from './host.ts';
import type { Disk } from './host.ts';

export const drop = disk;

export interface Garage {
  saves: Saves;
  game: Game;
  hand: { from: number; to: number; done: number } | null;
  live(seconds: number): void;
  /** Everything anybody could notice. */
  all(): string;
}

export function open(on: Disk, options: Partial<SavesOptions> = {}): Garage {
  const garage: Garage = {
    game: createGame(cars, 3),
    hand: null,
    saves: visit(on, {
      take: () => garage.game.save(),
      give: (state) => { garage.game = loadGame(cars, state); },
      glance: () => ({ ...garage.game.state.clock, money: 0 }),
      ...options,
    }).saves,
    live(seconds) {
      for (let left = Math.round(seconds * 60); left > 0; left--) {
        garage.game.tick(1 / 60);
        if (garage.hand === null) continue;
        garage.hand.done += 1 / 180;
        if (garage.hand.done < 1) continue;
        const { to } = garage.hand;
        garage.hand = null;
        garage.game.dispatch({ type: 'bolt.turn', car: 'car', by: 'you', bolt: 'alt_arm', to });
      }
    },
    all() {
      const { slotTemp, slotWet, ...given } = signals(runFor(garage.game.state.cars['car']!, cars));
      return JSON.stringify([garage.game.state, given, slotTemp('hose_top'), slotWet('belt'), garage.hand]);
    },
  };
  garage.saves.registerView('hand', () => garage.hand, (kept) => { garage.hand = (kept ?? null) as Garage['hand']; });
  return garage;
}

/** The engine runs, and the spanner is on the alternator, not half way round. */
export function midBolt(on: Disk): Garage {
  const garage = open(on);
  const { game } = garage;
  game.dispatch({ type: 'car.arrive', car: { id: 'car', model: 'keklik', owner: 'hayri', odo: 84_000 } });
  game.dispatch({ type: 'car.break', car: 'car', cause: 'belt_slack' });
  game.dispatch({ type: 'car.wake', car: 'car', awake: true });
  game.dispatch({ type: 'car.wish', car: 'car', by: 'you', wish: 'start' });
  garage.live(6);
  garage.hand = { from: game.state.cars['car']!.bolts['alt_arm']!.turn, to: 0, done: 0 };
  garage.live(1.3);
  return garage;
}
