import assert from 'node:assert/strict';
import { test } from 'node:test';
import { demirkuyu } from '../../src/content/people/index.ts';
import { slice } from '../../src/content/days.ts';
import { createGame, runFor } from '../../src/sim/index.ts';
import type { Game, GameEvent } from '../../src/sim/index.ts';
import { Driver } from '../../src/world/scenes/shop/driver.ts';
import type { Going } from '../../src/world/scenes/shop/driver.ts';
import { poseAt, wayIn, waysOut } from '../../src/world/scenes/shop/way.ts';
import type { Way } from '../../src/world/scenes/shop/way.ts';

const DT = 1 / 60;

function morning(seed: number): { game: Game; car: string } {
  const game = createGame({ ...demirkuyu, plan: slice }, seed);
  game.dispatch({ type: 'day.begin' });
  for (let i = 0; i < 600; i++) {
    game.tick(DT);
    const came = game.drain().find((event): event is Extract<GameEvent, { type: 'day.arrives' }> => event.type === 'day.arrives');
    if (came === undefined) continue;
    game.dispatch({ type: 'car.wake', car: came.car, awake: true });
    return { game, car: came.car };
  }
  throw new Error('Nobody came');
}

/** Seconds it takes, the fastest it gets, the hardest it brakes, and by what it moved in the end. */
function go(game: Game, car: string, way: Way, until = Infinity) {
  const driver = new Driver(game, car);
  const going: Going = { by: 'engine', at: 0, speed: 0 };
  const run = runFor(game.state.cars[car]!, game.content);
  let [time, most, brakes, backwards] = [0, 0, 0, 0];
  let there = false;
  while (!there && time < 120) {
    const { at, speed } = going;
    there = driver.step(DT, going, way, run, until);
    if (driver.gives) going.by = 'hands';
    backwards = Math.min(backwards, going.at - at);
    if (!there) brakes = Math.max(brakes, (speed - going.speed) / DT);
    most = Math.max(most, going.speed);
    game.tick(DT);
    game.drain();
    time += DT;
    if (until < Infinity && time > 30) break;
  }
  return { there, time, most, brakes, backwards, going, run };
}

test('Hayri comes in by himself, as fast as one drives along such a street, and stops where the hook is', () => {
  const { game, car } = morning(1);
  const { there, time, most, brakes, backwards, going, run } = go(game, car, wayIn());
  assert.ok(there, `is at ${going.at} by ${going.by} with ${run.live.rpm} rpm`);
  assert.equal(going.by, 'engine');
  assert.ok(time > 8 && time < 40, `${time} s`);
  assert.ok(most > 4 && most < 9.5, `${most} m/s`);
  assert.ok(brakes < 6, `${brakes} m/s²`);
  assert.ok(backwards >= 0);
  assert.ok(run.live.rpm > 500, 'the engine still runs');
});

test('and leaves again backwards, and then ahead', () => {
  const { game, car } = morning(1);
  go(game, car, wayIn());
  for (const way of waysOut(poseAt('car.hook'))) {
    const { there, time, most, going } = go(game, car, way);
    assert.ok(there && going.by === 'engine', `is at ${going.at} by ${going.by}`);
    assert.ok(time < 30 && most > 1);
  }
});

test('it stops for somebody who stands there', () => {
  const { game, car } = morning(1);
  const way = wayIn();
  const { going } = go(game, car, way, 20);
  assert.ok(going.at <= 20.5 && going.at > 18.5 && going.speed < 0.06, `${going.at} at ${going.speed}`);
});

test('a car without petrol is pushed', () => {
  const { game, car } = morning(1);
  game.state.cars[car]!.fluids.fuel.level = 0;
  const { there, going } = go(game, car, wayIn());
  assert.ok(there || going.by === 'hands');
});
