/** The way home tells what was given back. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { Game } from '../../src/sim/index.ts';
import { CAR, callerOf, contentFor, newGame } from '../../src/world/scenes/onebolt/car.ts';
import { Leaving } from '../../src/world/scenes/onebolt/leaving.ts';
import type { Farewell } from '../../src/world/scenes/onebolt/leaving.ts';

/** Drives the car of a game home, and says what one hears of it. */
function home(nth: number, before: (game: Game) => void): { told: Farewell | null; toldAt: number; ends: number; doors: number; toots: number[]; far: number } {
  const game = newGame(nth);
  before(game);
  game.tick(0.1);
  let doors = 0;
  let t = 0;
  const toots: number[] = [];
  const car = new Leaving(contentFor(nth), game.save(), { carDoor: { shut: () => { doors++; } }, toot: () => toots.push(t) });
  let [toldAt, ends] = [NaN, NaN];
  for (; t < 60 && Number.isNaN(ends); t += 1 / 60) {
    car.step(1 / 60);
    if (car.told !== null && Number.isNaN(toldAt)) toldAt = t;
    if (car.gone) ends = t;
  }
  return { told: car.told, toldAt, ends, doors, toots, far: car.far };
}
const bolts = (turn: number) => (game: Game): void => {
  for (const id of ['alt_arm', 'alt_pivot']) game.state.cars[CAR]!.bolts[id]!.turn = turn;
};
const tension = (much: number) => (game: Game): void => {
  const { alternator, belt } = game.state.cars[CAR]!.parts;
  alternator!.adjust = much + 1.5 * belt!.wear;
};
const both = (...all: ((game: Game) => void)[]) => (game: Game): void => all.forEach((one) => one(game));

describe('the way home', () => {
  test('a belt that is right leaves without a sound, and nobody waits long to know', () => {
    const { told, toldAt, ends, doors, toots } = home(0, both(tension(1), bolts(1)));
    assert.equal(told, 'quiet');
    assert.equal(doors, 1);
    assert.ok(toots.length === 1 && toots[0]! < toldAt, 'whoever drives it says thank you, and only then somebody writes about it');
    assert.ok(toldAt > 6 && toldAt < 17, `told after ${toldAt}`);
    assert.ok(ends < 30, `gone after ${ends}`);
  });
  test('as it came, it is heard all the way up the street, and nobody thanks anybody', () => {
    const { told, toots } = home(0, () => {});
    assert.equal(told, 'squeals');
    assert.deepEqual(toots, []);
  });
  test('too tight sings', () => {
    const { told, toots } = home(1, () => {});
    assert.equal(told, 'whines');
    assert.deepEqual(toots, []);
  });
  test('nearly right chirps when it pulls away, and that is another matter than a squeal', () => {
    const { told, toots } = home(0, both(tension(0.66), bolts(1)));
    assert.equal(told, 'chirps');
    assert.deepEqual(toots, []);
  });
  test('a nut that is only finger tight lets go on the way, though it was quiet in the shop', () => {
    assert.equal(home(0, both(tension(1), bolts(0.2))).told, 'squeals');
  });
  test('water dries', () => {
    const { told } = home(0, both(tension(0.3), bolts(1), (game) => game.dispatch({ type: 'car.splash', car: CAR, by: 'you', region: 'belt', amount: 0.4 })));
    assert.equal(told, 'squeals');
  });
  test('a bolt that stayed in the dish, and a belt that stayed here', () => {
    assert.equal(home(0, both(tension(1), bolts(1), (game) => { game.state.cars[CAR]!.bolts['alt_arm']!.turn = 0; })).told, 'bolt');
    assert.equal(home(0, (game) => { game.state.cars[CAR]!.parts['belt']!.fitted = false; }).told, 'belt');
  });
  test('an empty battery goes nowhere', () => {
    const { told, ends } = home(0, (game) => { Object.assign(game.state.cars[CAR]!.battery, { charge: 0, health: 0.2 }); });
    assert.equal(told, 'still');
    assert.ok(ends < 14, `gave up after ${ends}`);
  });
  test('what stands in the shop stays there', () => {
    const game = newGame(2);
    const before = game.save();
    const car = new Leaving(contentFor(2), before, { carDoor: { shut: () => {} }, toot: () => {} });
    for (let i = 0; i < 900; i++) car.step(1 / 60);
    assert.equal(game.save(), before);
    assert.equal(callerOf(2).trouble, 'loose');
  });
});
