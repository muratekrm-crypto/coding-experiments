/**
 * How much of the processor the simulation takes. Counted in time on the processor and not on the
 * wall, best of three, so that whatever else the machine is busy with doesn't count.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drivePace, observe, signals } from '../../src/sim/index.ts';
import type { Game } from '../../src/sim/index.ts';
import { CAUSES } from '../../tools/sim/fair.ts';
import { arrive, bring, coldIdle, live, machine, RAIN } from '../../tools/sim/lab.ts';

/** Milliseconds of the best of three goes. `prepare` doesn't count. */
function costs<T>(prepare: () => T, work: (what: T) => void): number {
  let best = Infinity;
  for (let go = 0; go < 3; go++) {
    const what = prepare();
    const from = process.cpuUsage();
    work(what);
    const { user, system } = process.cpuUsage(from);
    best = Math.min(best, (user + system) / 1000);
  }
  return best;
}

test('a live car takes less than a fiftieth of the time it lives through, everything it gives off included', () => {
  const awake = (): Game => {
    const game = arrive(4);
    for (const cause of ['belt_slack', 'lead_cracked', 'hose_split']) game.dispatch({ type: 'car.break', car: 'car', cause });
    game.dispatch({ type: 'patch.put', car: 'car', by: 'you', slot: 'hose_top', material: 'tape', care: 0.7 });
    game.dispatch({ type: 'car.wake', car: 'car', awake: true });
    game.dispatch({ type: 'car.wish', car: 'car', by: 'you', wish: 'rev', aim: 2500 });
    return game;
  };
  const seconds = 20;
  const took = costs(awake, (game) => {
    for (let i = 0; i < seconds * 60; i++) {
      game.tick(1 / 60);
      signals(machine(game));
    }
  });
  assert.ok(took < seconds * 1000 * 0.02, `${((took / seconds) / 10).toFixed(2)} % of real time`);
});

test('a car on the road, with things that knock and buzz, takes a small part of one percent', () => {
  const away = (): Game => {
    const game = arrive(4);
    for (const cause of ['hanger_broken', 'boot_roller', 'loose_tin']) game.dispatch({ type: 'car.break', car: 'car', cause });
    game.dispatch({ type: 'car.wake', car: 'car', awake: true });
    game.dispatch({ type: 'car.wish', car: 'car', by: 'you', wish: 'start' });
    for (let i = 0; i < 300; i++) game.tick(1 / 60);
    game.dispatch({ type: 'drive.begin', car: 'car', by: 'you' });
    return game;
  };
  const seconds = 60;
  const took = costs(away, (game) => {
    const run = machine(game);
    for (let i = 0; i < seconds * 60; i++) {
      if (i % 6 === 0) drivePace(run, 0.1);
      game.tick(1 / 60);
      signals(run);
    }
    assert.ok(run.live.road!.driven > 300, 'it drives');
  });
  // Alone on a machine it is 0.15 %. Others at work beside it make that twice as much.
  assert.ok(took < seconds * 1000 * 0.004, `${((took / seconds) / 10).toFixed(2)} % of real time`);
});

test('thirteen cars live three weeks in under a second and a half', () => {
  const street = (): Game[] => Array.from({ length: 13 }, (_, i) => {
    const game = arrive(i + 1);
    // Three of them are in order, and the rest have something each.
    const cause = CAUSES[i];
    if (cause !== undefined) game.dispatch({ type: 'car.break', car: 'car', cause });
    return game;
  });
  const owners = ['hayri', 'fikret', 'bayram'];
  const took = costs(street, (games) => games.forEach((game, i) => live(game, owners[i % 3]!, 21, RAIN)));
  assert.ok(took < 1500, `${took.toFixed(0)} ms`);
});

test('no test makes a picture late that anybody would notice', () => {
  const run = coldIdle(bring('plug_fouled', 2));
  for (const kind of ['wipe', 'pull', 'overnight', 'warm', 'rev'] as const) {
    const took = costs(() => run, (one) => observe(one, { kind }));
    assert.ok(took < 100, `${kind} took ${took.toFixed(0)} ms`);
  }
});
