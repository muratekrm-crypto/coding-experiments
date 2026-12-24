/** Saving with the real rules: the same future, old versions, and the size of four weeks. */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { MIGRATIONS } from '../../src/app/save.ts';
import type { Kept, Migrations } from '../../src/app/save.ts';
import { cars } from '../../src/content/cars/index.ts';
import { VERSION, createGame, runFor, signals } from '../../src/sim/index.ts';
import { stream } from '../../src/sim/rng.ts';
import { whim } from '../sim/abuse.ts';
import { midBolt, open } from './garage.ts';
import { disk } from './host.ts';

const old = (v: number) => readFileSync(new URL(`old/v${v}.txt`, import.meta.url), 'utf8');

test('in the middle of a bolt with the engine running: the same state and the same future', async () => {
  const on = disk();
  const kept = midBolt(on);
  assert.ok(signals(runFor(kept.game.state.cars['car']!, cars)).rpm > 400, 'the engine runs');
  assert.ok(kept.hand !== null && kept.hand.done > 0.3 && kept.hand.done < 0.5, 'the bolt is half way');
  assert.ok((await kept.saves.save('1')).ok);
  const loaded = open(on);
  assert.ok((await loaded.saves.load('1')).ok);
  assert.equal(loaded.all(), kept.all());
  for (const garage of [kept, loaded]) garage.live(10);
  assert.equal(loaded.all(), kept.all());
  assert.equal(loaded.game.state.cars['car']!.bolts['alt_arm']!.turn, 0, 'and the bolt came out');
});

test('a save of every version there has been still opens and lives on', async () => {
  for (let v = 1; v <= VERSION; v++) {
    assert.ok(existsSync(new URL(`old/v${v}.txt`, import.meta.url)), `tests/save/old/v${v}.txt is missing: see tests/save/keep.ts`);
    if (v < VERSION) assert.ok(MIGRATIONS[v], `MIGRATIONS has no way on from version ${v}`);
    const garage = open(disk(), { version: VERSION });
    assert.ok((await garage.saves.import(old(v), '1')).ok);
    assert.ok((await garage.saves.load('1')).ok, `version ${v}`);
    assert.ok(garage.hand !== null, 'the hand is still at the bolt');
    garage.live(10);
    const car = garage.game.state.cars['car']!;
    assert.ok(car.bolts['alt_arm']!.turn === 0 && signals(runFor(car, cars)).rpm > 400);
  }
});

test('migrations run in order, each once, and may change the view as well', async () => {
  const steps: number[] = [];
  const step = (v: number, change: (kept: Kept) => void = () => {}) => (kept: Kept) => {
    assert.equal(kept.state.v, v);
    steps.push(v);
    change(kept);
  };
  const migrations: Migrations = {
    1: step(1, ({ state }) => { state.purse = 40; }),
    2: step(2, ({ state }) => { state.money = Number(state.purse) * 2; delete state.purse; }),
    3: step(3, ({ view }) => { view.hand = null; }),
  };
  let got: Record<string, unknown> = {};
  const later = open(disk(), { version: 4, migrations, give: (state) => { got = JSON.parse(state) as Record<string, unknown>; } });
  assert.ok((await later.saves.import(old(1), '1')).ok);
  assert.ok((await later.saves.load('1')).ok);
  assert.deepEqual(steps, [1, 2, 3]);
  assert.deepEqual([got.v, got.money, 'purse' in got, later.hand], [4, 80, false, null]);

  const gap = open(disk(), { version: 4, migrations: { 1: migrations[1]!, 3: migrations[3]! } });
  assert.ok((await gap.saves.import(old(1), '1')).ok);
  const loaded = await gap.saves.load('1');
  assert.ok(!loaded.ok && loaded.notice.code === 'unfit');
});

test('four weeks fit into 400 kB and are written in no time', async () => {
  const on = disk();
  const garage = open(on);
  garage.game = createGame(cars, 1);
  const { game } = garage;
  const rng = stream({ dice: 1 }, 'dice');
  const drivers = Object.keys(cars.drivers);
  // All thirteen cars of the town, and nobody ever leaves.
  const ids = Array.from({ length: 13 }, (_, i) => `car_${i}`);
  for (const id of ids) game.dispatch({ type: 'car.arrive', car: { id, model: 'keklik', owner: `owner of ${id}` } });
  for (let day = 0; day < 20; day++) {
    // Four customers a day with 80 things done to each: more than anybody will manage in 18 minutes.
    for (let i = 0; i < 4; i++) {
      for (let act = 0; act < 80; act++) {
        const command = whim(rng, ids[(day * 4 + i) % ids.length]);
        // Tests take most of the time here and leave no more behind than anything else.
        if (command.type !== 'car.test') game.dispatch(command);
      }
    }
    ids.forEach((car, i) => game.dispatch({ type: 'car.age', car, days: 1, driver: drivers[i % drivers.length]!, weather: [{ day: 18, night: 8, rain: 0.3 }] }));
    game.drain();
  }
  await garage.saves.save('2'); // The first one also pays for warming up.
  // This guards against saving that grows out of hand: something done once more for every car, day or
  // letter, which shows as a jump to several times the work and later as a picture that stands still.
  // It doesn't say how long a player waits, bench/save.play.mjs measures that in the browser. A busy
  // machine must not fail it, so what counts is work and not the clock, the best of seven, and the
  // limit is far above the 30 to 45 ms that it takes.
  const times: number[] = [];
  let size = 0;
  for (let i = 0; i < 7; i++) {
    const before = process.cpuUsage();
    const saved = await garage.saves.save('1');
    const { user, system } = process.cpuUsage(before);
    assert.ok(saved.ok);
    times.push((user + system) / 1000);
    size = saved.size;
  }
  times.sort((a, b) => a - b);
  console.log(`${Math.round(game.save().length / 1000)} kB of state, ${Math.round(size / 1000)} kB saved, ${times[3]!.toFixed(0)} ms of work, ${times[0]!.toFixed(0)} at best`);
  assert.ok(size < 400_000, `${size} letters`);
  assert.ok(times[0]! < 150, `${times[0]} ms at best`);
});
