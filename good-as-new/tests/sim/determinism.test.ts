/** The same beginning and the same hands give the same car, to the last digit, also after a save. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cars } from '../../src/content/cars/index.ts';
import { createGame, loadGame, signals, STEP } from '../../src/sim/index.ts';
import type { Command, Game } from '../../src/sim/index.ts';
import { stream } from '../../src/sim/rng.ts';
import type { Rng } from '../../src/sim/rng.ts';
import { arrive, machine } from '../../tools/sim/lab.ts';
import { abuse, away, heal, sound, whim } from './abuse.ts';

const dice = (seed: number): Rng => stream({ dice: seed }, 'dice');
const reload = (game: Game): Game => loadGame(cars, game.save());

/** Everything anybody could notice: the state, what the car gives off, and what was reported. */
function all(game: Game): string {
  const { slotTemp, slotWet, ...given } = signals(machine(game));
  return JSON.stringify([game.state, given, slotTemp('hose_top'), slotWet('belt'), game.drain()]);
}

/** A car with something wrong, and its engine on. */
function running(seed: number, cause: string): Game {
  const game = arrive(seed);
  const commands: Command[] = [
    { type: 'car.break', car: 'car', cause },
    { type: 'car.wake', car: 'car', awake: true },
    { type: 'patch.put', car: 'car', by: 'you', slot: 'hose_top', material: 'tape', care: 0.4 },
    { type: 'car.wish', car: 'car', by: 'you', wish: 'start' },
  ];
  for (const command of commands) game.dispatch(command);
  return game;
}

test('the same seed and the same commands give the same car', () => {
  const lived = [7, 7, 8].map((seed) => {
    const game = arrive(seed);
    const rng = dice(99);
    abuse(game, rng, 120);
    away(game, rng, 5);
    abuse(game, rng, 40);
    return all(game);
  });
  assert.equal(lived[0], lived[1]);
  assert.notEqual(lived[0], lived[2], 'another seed is another car');
});

test('a save in the middle of anything loads to the same future', () => {
  const PLANS = [['belt_slack', 0.7], ['plug_fouled', 1.31], ['clamp_dirty', 2.003], ['hose_split', 4.4], ['lead_cracked', 9.17]] as const;
  for (const [cause, seconds] of PLANS) {
    const kept = running(3, cause);
    kept.tick(seconds);
    const loaded = reload(kept);
    kept.drain();
    assert.equal(all(loaded), all(kept), `${cause}: right after loading`);
    // Pictures come at odd times, and somebody goes on turning the key and the wheel.
    const [mine, theirs] = [dice(5), dice(5)];
    for (let i = 0; i < 400; i++) {
      for (const [game, rng] of [[kept, mine], [loaded, theirs]] as const) {
        if (i % 40 === 0) game.dispatch({ type: 'car.wish', car: 'car', by: 'you', wish: i % 80 === 0 ? 'rev' : 'start', aim: rng.range(1000, 5000) });
        game.tick(rng.range(0, 0.04));
      }
    }
    assert.equal(all(loaded), all(kept), `${cause}: some seconds later`);
  }
});

test('saving again and again changes nothing in a car that is worked on, driven and left alone', () => {
  const [once, often] = [arrive(11), arrive(11)];
  const [mine, theirs] = [dice(42), dice(42)];
  let other = often;
  for (let round = 0; round < 8; round++) {
    abuse(once, mine, 25);
    for (let i = 0; i < 25; i++) {
      abuse(other, theirs, 1);
      other = reload(other);
    }
    away(once, mine, 2);
    away(other, theirs, 2);
    once.drain();
    other.drain();
    assert.equal(all(other), all(once), `round ${round}`);
  }
});

test('it makes no difference how time is cut', () => {
  // Half a step more than a whole number of them, so that nobody is a rounding error ahead.
  const seconds = 1500.5 * STEP;
  const lived = [1, 1 / 30, 1 / 60, 1 / 144, 1 / 1000].map((frame) => {
    const game = running(6, 'manifold_leak');
    let left = seconds;
    for (; left > frame; left -= frame) game.tick(frame);
    game.tick(left);
    game.state.rest = 0;
    return all(game);
  });
  for (const one of lived) assert.equal(one, lived[0]);
});

test('one car never changes the luck of another', () => {
  const alone = createGame(cars, 21);
  const together = createGame(cars, 21);
  for (const game of [alone, together]) game.dispatch({ type: 'car.arrive', car: { id: 'car', model: 'keklik', owner: 'a' } });
  together.dispatch({ type: 'car.arrive', car: { id: 'other', model: 'keklik', owner: 'b' } });
  for (const id of ['car', 'other']) together.dispatch({ type: 'car.wake', car: id, awake: true });
  alone.dispatch({ type: 'car.wake', car: 'car', awake: true });
  const [mine, theirs, more] = [dice(1), dice(1), dice(2)];
  for (let i = 0; i < 60; i++) {
    for (const [game, rng] of [[alone, mine], [together, theirs]] as const) {
      const command = whim(rng);
      // Breaking and new parts from the shelf are chance that everybody shares.
      if (command.type !== 'car.break' && command.type !== 'part.fit') game.dispatch(command);
      game.tick(0.3);
    }
    const command = whim(more, 'other');
    if (command.type === 'car.break' || command.type === 'part.fit') continue;
    together.drain();
    together.dispatch(command);
    // Work on the other car takes time for this one as well.
    for (const event of together.drain()) if (event.type === 'clock.moved') alone.dispatch({ type: 'clock.wait', minutes: event.passed });
  }
  assert.equal(JSON.stringify(together.state.cars['car']!.parts), JSON.stringify(alone.state.cars['car']!.parts));
});

test('a year of abuse leaves a wreck, but a wreck in good order', () => {
  for (const seed of [1, 2]) {
    const game = arrive(seed);
    const rng = dice(seed * 1000);
    game.dispatch({ type: 'car.wake', car: 'car', awake: true });
    for (let week = 0; week < 52; week++) {
      abuse(game, rng, 24);
      sound(machine(game).car, `car ${seed} in the shop, week ${week}`);
      signals(machine(game));
      away(game, rng, 7);
      sound(machine(game).car, `car ${seed} after week ${week}`);
      game.drain();
      if (week % 3 === 2) heal(machine(game).car);
    }
    const { odo } = machine(game).car;
    assert.ok(odo > 5000 + machine(arrive(seed)).car.odo, `car ${seed} did ${odo.toFixed(0)} km`);
  }
});
