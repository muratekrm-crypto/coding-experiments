/**
 * Saturday. Rent is money on a table, and whoever hasn't got it gets a week. Twice in a row and you do
 * something for it instead. Nobody is ever thrown out: he needs a pair of ears more than he needs that.
 * Whoever has it and doesn't put it down has reckoned without him. He can count.
 */
import { today } from './calendar.ts';
import type { Here } from './types.ts';
import { DAYS } from './tune.ts';

/** So many Saturdays can be owed. After that it is paid with your hands. */
const PATIENCE = 1;

export function comesDue(game: Here): void {
  const { rent } = game.state.days;
  rent.today = today(game).rent ?? 0;
  if (rent.today > 0) game.emit({ type: 'rent.due', amount: rent.today, owed: rent.owed.length });
}

export function pay(game: Here): void {
  const { money, days: { rent } } = game.state;
  const [oldest] = rent.owed;
  const amount = oldest ?? rent.today;
  if (amount === 0) throw new Error('There is no rent to pay');
  if (money < amount) throw new Error(`There is not enough in the tin for ${amount}`);
  if (oldest !== undefined) rent.owed.shift();
  else rent.today = 0;
  game.send({ type: 'money.move', amount: -amount, what: 'rent' });
  game.emit({ type: 'rent.paid', amount, owed: rent.owed.length });
}

export function work(game: Here, { what }: { what: 'bolts' | 'oil' }): void {
  const { rent } = game.state.days;
  if (rent.owed.length + (rent.today > 0 ? 1 : 0) === 0) throw new Error('You owe nobody anything');
  if (rent.owed.length > 0) rent.owed.shift();
  else rent.today = 0;
  if (what === 'oil') rent.oil++;
  game.emit({ type: 'rent.worked', what, owed: rent.owed.length, ...(what === 'bolts' ? { minutes: DAYS.bolts } : {}) });
}

/**
 * The morning after. What was in the tin and should have been under the glass is where it belongs, and
 * nobody says a word. What somebody has been given time for goes with it if it can be missed. If the
 * Sunday has cost more than was left, it is a Saturday owed like any other.
 */
export function collect(game: Here): void {
  const { state } = game;
  const { rent } = state.days;
  const { takes: due } = rent;
  if (due === undefined) return;
  delete rent.takes;
  if (state.money < due) {
    rent.owed.push(due);
    return;
  }
  let amount = due;
  while (rent.owed.length > 0 && state.money - amount - rent.owed[0]! >= DAYS.misses) amount += rent.owed.shift()!;
  game.send({ type: 'money.move', amount: -amount, what: 'rent' });
  game.emit({ type: 'rent.taken', amount, owed: rent.owed.length });
}

/** The shutter comes down, and it isn't on the table. */
export function settle(game: Here): void {
  const { money, days: { rent } } = game.state;
  if (rent.today === 0) return;
  const amount = rent.today;
  if (money >= amount) {
    rent.takes = amount;
    rent.today = 0;
    return;
  }
  rent.owed.push(amount);
  rent.today = 0;
  game.emit({ type: 'rent.owed', amount, owed: rent.owed.length });
  while (rent.owed.length > PATIENCE) work(game, { what: 'bolts' });
}
