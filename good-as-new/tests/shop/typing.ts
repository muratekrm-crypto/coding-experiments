/** What a line makes the hands do, in short: every command it sends, by name, place and measure. */
import { Shop } from '../../tools/shop/shop.ts';
import type { Command } from '../../src/sim/index.ts';

/** Going somewhere, turning the key and letting time pass happen on the way to nearly everything. */
const BYTHEWAY = ['car.controls', 'car.wish', 'clock.advance', 'car.world', 'car.wake'];

export function short(command: Command): string {
  const { type, ...rest } = command as Command & Record<string, unknown>;
  const { test, ...how } = rest as Record<string, unknown> & { test?: Record<string, unknown> };
  const from = test === undefined ? how : test;
  const words = Object.entries(from).filter(([key]) => !['car', 'by', 'job', 'who', 'tie'].includes(key) || (key === 'tie' && from['tie'] !== undefined))
    .map(([, value]) => (typeof value === 'number' ? String(Math.round(value * 100) / 100) : String(value)));
  return [type === 'car.test' ? 'test' : type, ...words].join(' ');
}

/** Does it on a copy of the game, so that every line starts from the same place. */
export function typed(saved: string, line: string): { did: string[]; told: string } {
  const shop = Shop.load(saved);
  const did: string[] = [];
  const { dispatch } = shop.bench.game;
  shop.bench.game.dispatch = (command) => {
    if (!BYTHEWAY.includes(command.type)) did.push(short(command));
    else if (command.type === 'car.controls' && command.set.key === 'off') did.push('key off');
    dispatch(command);
  };
  return { did, told: shop.do(line) };
}
