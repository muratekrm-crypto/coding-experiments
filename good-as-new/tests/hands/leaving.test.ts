/** The way home tells what was given back, and what hasn't been mended comes back as it is. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { loadGame, runFor, signals } from '../../src/sim/index.ts';
import type { Game } from '../../src/sim/index.ts';
import { CAR, callerOf, contentFor, minutesTo, newGame, nextOne, sameOne } from '../../src/world/scenes/onebolt/car.ts';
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
  test('whoever can’t wait hears the same', () => {
    for (const [nth, before] of [[0, both(tension(1), bolts(1))], [0, () => {}], [1, () => {}], [2, () => {}]] as const) {
      const game = newGame(nth);
      before(game);
      const car = new Leaving(contentFor(nth), game.save(), { carDoor: { shut: () => {} }, toot: () => {} });
      let far = 0;
      car.hurry(() => { far = car.going.far; });
      assert.equal(car.told, home(nth, before).told);
      assert.ok(far > 30, `and somebody has drawn it all the way: ${far}`);
    }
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

describe('back within the hour', () => {
  /** Drives it home, and has it brought back `minutes` later. */
  const back = (nth: number, before: (game: Game) => void, runs = true, minutes = 40) => {
    const game = newGame(nth);
    before(game);
    game.tick(0.1);
    const leaves = game.state.clock.minute;
    const car = new Leaving(contentFor(nth), game.save(), { carDoor: { shut: () => {} }, toot: () => {} });
    car.hurry(() => {});
    const again = car.comeBack(minutes, runs);
    return { car, game: again, passed: again.state.clock.minute - leaves, state: again.state.cars[CAR]!, now: () => signals(runFor(again.state.cars[CAR]!, again.content)) };
  };
  const loudest = (game: Game, kind: string, seconds = 1): number => {
    let most = 0;
    for (let t = 0; t < seconds; t += 1 / 60) {
      game.tick(1 / 60);
      for (const { kind: is, at, loud } of signals(runFor(game.state.cars[CAR]!, game.content)).noises) if (is === kind && at === 'belt') most = Math.max(most, loud);
    }
    return most;
  };

  test('it stands in the shop with the brake on, and screams', () => {
    const { car, game, state, passed, now } = back(0, () => {});
    assert.ok(car.returns && car.told === 'squeals');
    assert.ok(now().rpm > 500, 'the engine runs');
    assert.deepEqual([state.live.road, Math.abs(state.live.speed) < 0.05, state.live.controls.gear, state.live.controls.handbrake], [null, true, 0, true]);
    assert.ok(passed >= 40 && passed < 41, `${passed} minutes later`);
    assert.ok(loudest(game, 'squeal') > 0.12, 'anybody hears why it is here');
  });
  test('too tight, and it sings', () => {
    const { car, game } = back(1, () => {});
    assert.ok(car.returns);
    assert.ok(loudest(game, 'whine') > 0.05);
  });
  test('a nut that held nothing has let go on the road: it is worse than when it left', () => {
    const { state } = back(0, both(tension(1), bolts(0.2)));
    const { adjust } = state.parts['alternator']!;
    assert.ok(adjust - 1.5 * state.parts['belt']!.wear < 0.6, `the belt hangs: ${adjust}`);
  });
  test('it can be mended now, and then it stays away', () => {
    const { game } = back(0, () => {});
    both(tension(1), bolts(1))(game);
    game.tick(0.5);
    const car = new Leaving(contentFor(0), game.save(), { carDoor: { shut: () => {} }, toot: () => {} });
    car.hurry(() => {});
    assert.deepEqual([car.told, car.returns], ['quiet', false]);
  });
  test('without a belt, without a bolt, and with an empty battery', () => {
    const belt = back(0, (game) => { game.state.cars[CAR]!.parts['belt']!.fitted = false; });
    assert.deepEqual([belt.car.returns, belt.state.parts['belt']!.fitted, belt.now().rpm < 20], [true, false, true]);
    const bolt = back(0, both(tension(1), bolts(1), (game) => { game.state.cars[CAR]!.bolts['alt_arm']!.turn = 0; }));
    assert.deepEqual([bolt.car.returns, bolt.state.bolts['alt_arm']!.turn], [true, 0]);
    const still = back(0, (game) => { Object.assign(game.state.cars[CAR]!.battery, { charge: 0, health: 0.2 }); });
    assert.equal(still.car.returns, true);
    still.game.dispatch({ type: 'car.wish', car: CAR, by: 'you', wish: 'start' });
    for (let t = 0; t < 6; t += 1 / 60) still.game.tick(1 / 60);
    assert.ok(still.now().rpm > 420, 'somebody has lent it a charged one: it starts');
  });
  test('it can be saved and opened again', () => {
    const { game } = back(2, () => {});
    assert.equal(loadGame(contentFor(2), game.save()).save(), game.save());
  });
  test('nobody comes at noon, and nobody comes back before he has gone', () => {
    for (let nth = 0; nth < 40; nth++) {
      for (const left of [{ day: 3, minute: 500 }, { day: 3, minute: 655 }, { day: 3, minute: 689 }]) {
        for (const comes of [nextOne(nth, left), sameOne(nth, 0, left), sameOne(nth, 5, left)]) {
          assert.ok(minutesTo(comes, left) >= 20, JSON.stringify([left, comes]));
          assert.ok(comes.minute >= 480 && comes.minute <= 690 && comes.day - left.day <= 1);
        }
      }
    }
  });
});
