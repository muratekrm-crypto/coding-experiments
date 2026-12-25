/** A whole day of the real rules, with cars that need no picture and no time to drive in. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { demirkuyu } from '../../src/content/people/index.ts';
import { slice } from '../../src/content/days.ts';
import { createGame } from '../../src/sim/index.ts';
import type { Game } from '../../src/sim/index.ts';
import type { Cars } from '../../src/world/scenes/shop/cars.ts';
import type { Stand } from '../../src/world/scenes/shop/traffic.ts';
import { Day } from '../../src/world/scenes/shop/day.ts';
import { onlyThis } from '../../src/world/scenes/shop/visit.ts';

const DT = 1 / 30;

function set(game: Game) {
  const here = new Map<string, Stand>();
  const told: string[] = [];
  let open = 0;
  const cars = {
    get all() { return [...here].map(([id, spot]) => ({ id, spot })); },
    get: (id: string) => (here.has(id) ? { id, spot: here.get(id)! } : null),
    expect: () => {},
    ready: () => true,
    arrive: (id: string, by: string) => {
      told.push(`${id} comes by ${by}`);
      const spot = [...here.values()].includes('bay') ? 'apron' : 'bay';
      here.set(id, spot);
      day.stands(id, spot);
    },
    open: true,
    leave: (id: string) => {
      told.push(`${id} leaves`);
      here.delete(id);
      const next = [...here.keys()][0];
      if (next === undefined || [...here.values()].includes('bay')) return;
      told.push(`${next} drives in`);
      here.set(next, 'bay');
      day.stands(next, 'bay');
    },
    take: (id: string) => here.delete(id),
  } as unknown as Cars;
  const day = new Day({ cars, game: () => game, open: () => open });
  const live = (seconds: number): void => {
    for (let t = 0; t < seconds; t += DT) {
      game.tick(DT);
      day.step(DT);
      for (const event of game.drain()) day.hear(event);
    }
  };
  return { here, told, day, live, shutter: (share: number) => { open = share; } };
}

test('nothing happens before the shutter is up', () => {
  const game = createGame({ ...demirkuyu, plan: slice }, 1);
  const { live, here } = set(game);
  live(20);
  assert.equal(game.state.days.number, 0);
  assert.equal(here.size, 0);
});

test('the day of the slice, from the first shutter to the last', () => {
  const game = createGame({ ...demirkuyu, plan: slice }, 1);
  const { live, here, told, day, shutter } = set(game);
  shutter(1);
  live(6);
  assert.deepEqual([...here], [['cream', 'bay']]);
  assert.equal(game.state.jobs[0]?.stage, 'talk', 'whoever has come is greeted when the car stands there');
  assert.ok(day.give('cream'), 'they take it back');
  live(8);
  assert.deepEqual([...here], [['taxi', 'bay']], told.join('; '));
  day.give('taxi');
  live(6);
  assert.equal(here.size, 0);
  assert.equal(game.state.days.quiet, true);
  shutter(0);
  live(2);
  assert.equal(game.state.days.stage, 'shut');
  shutter(1);
  live(2);
  assert.equal(game.state.days.number, 2, 'and there is a next morning');
});

test('a second car waits outside until there is room', () => {
  const game = createGame({ ...demirkuyu, plan: slice }, 1);
  const { live, here, day, shutter } = set(game);
  shutter(1);
  live(6);
  // Noon comes while the first one is still in there.
  game.dispatch({ type: 'clock.wait', minutes: 240 });
  live(6);
  assert.deepEqual([...here], [['cream', 'bay'], ['taxi', 'apron']]);
  assert.equal(game.state.days.callers.find(({ car }) => car === 'taxi')?.stage, 'stool');
  day.give('cream');
  live(6);
  assert.deepEqual([...here], [['taxi', 'bay']]);
  assert.equal(game.state.days.callers.find(({ car }) => car === 'taxi')?.stage, 'in');
});

test('the shutter can come down at noon without the day being over', () => {
  const game = createGame({ ...demirkuyu, plan: slice }, 1);
  const { live, shutter } = set(game);
  shutter(1);
  live(4);
  shutter(0);
  live(4);
  assert.equal(game.state.days.stage, 'open');
});

test('and at five it is over if the only car in there stays the night', () => {
  const game = createGame({ ...demirkuyu, plan: slice }, 1);
  const { live, day, here, shutter } = set(game);
  shutter(1);
  live(6);
  day.give('cream');
  live(8);
  assert.deepEqual([...here], [['taxi', 'bay']]);
  game.dispatch({ type: 'clock.wait', minutes: 17 * 60 + 10 - game.state.clock.minute });
  live(1);
  shutter(0);
  live(2);
  assert.equal(game.state.days.stage, 'open', 'he stands there, and wants to go home with it');
  game.state.days.callers.find(({ who }) => who === 'fikret')!.stays = true;
  live(2);
  assert.notEqual(game.state.days.stage, 'open', 'and now he has left you the key');
});

test('by the side door comes exactly who was asked for, with exactly that', () => {
  const content = { ...demirkuyu, plan: slice };
  for (const [cause, who, car] of [['belt_slack', 'hayri', 'cream'], ['lead_cracked', 'adem', 'minibus'], ['none', 'perihan', 'deluxe']] as const) {
    const game = createGame(onlyThis(content, { cause, who, at: 'morning' }), 3);
    const { live, here, shutter } = set(game);
    shutter(1);
    live(5);
    assert.deepEqual([...here.keys()], [car]);
  }
  assert.throws(() => onlyThis(content, { cause: 'belt_slack', who: 'nobody', at: 'morning' }), /has no car/);
  assert.throws(() => onlyThis(content, { cause: 'a curse', who: 'hayri', at: 'morning' }), /Nobody knows/);
});
