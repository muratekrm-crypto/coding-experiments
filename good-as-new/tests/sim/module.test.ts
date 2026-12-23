/** The one door everybody uses: what goes through it, what it leaves in the log, and what it refuses. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cars } from '../../src/content/cars/index.ts';
import { createGame, observe, STEP } from '../../src/sim/index.ts';
import type { Act, Command, Game, GameEvent, Test } from '../../src/sim/index.ts';
import { start } from '../../src/sim/game.ts';
import type { Happening, Module } from '../../src/sim/game.ts';
import { clock, OPENS } from '../../src/sim/clock.ts';
import type { ClockCommand, ClockEvent, ClockState } from '../../src/sim/clock.ts';
import { TRIALS } from '../../tools/sim/fair.ts';
import { arrive, bring, machine } from '../../tools/sim/lab.ts';

const act = (game: Game, by: string, what: Act): GameEvent[] => {
  game.drain();
  game.dispatch({ ...what, car: 'car', by });
  return game.drain();
};

test('every act tells who did what to which car, and leaves a line', () => {
  const game = arrive(1);
  game.dispatch({ type: 'clock.wait', minutes: 40 });
  const events = act(game, 'zeyno', { type: 'bolt.turn', bolt: 'clamp_pos_nut', to: 0 });
  assert.deepEqual(events[0], { type: 'bolt.cracked', bolt: 'clamp_pos_nut', turn: 0, car: 'car', by: 'zeyno', minutes: 0.4 });
  act(game, 'cengiz', { type: 'part.off', slot: 'clamp_pos' });
  act(game, 'cengiz', { type: 'part.clean', slot: 'clamp_pos', care: 0.8 });
  act(game, 'you', { type: 'patch.put', slot: 'earth_strap', material: 'wire', place: 'link', care: 0.7 });
  act(game, 'you', { type: 'car.note', on: 'earth_strap', said: 'Good as new.' });
  const { log } = machine(game).car;
  assert.deepEqual(log.map(({ day: _, minute: __, ...line }) => line), [
    { by: 'zeyno', act: 'bolt.turn', on: 'clamp_pos_nut', much: 0 },
    { by: 'cengiz', act: 'part.off', on: 'clamp_pos' },
    { by: 'cengiz', act: 'part.clean', on: 'clamp_pos', much: 0.8 },
    { by: 'you', act: 'patch.put', on: 'earth_strap', much: 0.7, with: 'wire' },
    { by: 'you', act: 'car.note', on: 'earth_strap', said: 'Good as new.' },
  ]);
  assert.equal(log[0]!.day, 1);
  assert.equal(log[0]!.minute, OPENS + 40);
  assert.ok(log[3]!.minute > log[0]!.minute, 'work takes time');
});

test('what is in the way stops an act, and then nothing has changed and nothing is written down', () => {
  const game = arrive(1);
  const was = game.save();
  const stops = (what: Act) => act(game, 'you', what).map((event) => (event.type === 'act.blocked' ? [event.on, event.why, event.stops] : event.type));
  assert.deepEqual(stops({ type: 'part.off', slot: 'thermostat' }), [['thermostat', 'behind', ['thermostat_housing']]]);
  assert.deepEqual(stops({ type: 'part.off', slot: 'battery' })[0]![1], 'behind');
  assert.deepEqual(stops({ type: 'part.on', slot: 'battery' }), [['battery', 'on', []]]);
  assert.deepEqual(stops({ type: 'part.off', slot: 'block' }), [['block', 'never', []]]);
  assert.deepEqual(stops({ type: 'part.adjust', slot: 'tappet_3', to: 0.3 })[0]![1], 'covered');
  assert.deepEqual(stops({ type: 'part.off', slot: 'air_lid' })[0]![1], 'bolted');
  assert.equal(game.save(), was);
});

test('nobody takes the belt off a running engine', () => {
  const game = arrive(1);
  game.dispatch({ type: 'car.wake', car: 'car', awake: true });
  act(game, 'you', { type: 'car.wish', wish: 'start' });
  game.tick(6);
  const [event] = act(game, 'you', { type: 'part.off', slot: 'belt' });
  assert.ok(event?.type === 'act.blocked' && event.why === 'turning', JSON.stringify(event));
});

test('the same thing again right away only counts up, and the log never grows for ever', () => {
  const game = arrive(1);
  for (let i = 0; i < 5; i++) act(game, 'you', { type: 'bolt.turn', bolt: 'alt_arm', to: 0.2 * i });
  const { log } = machine(game).car;
  assert.equal(log.length, 1);
  assert.deepEqual([log[0]!.times, log[0]!.much], [5, 0.8]);
  for (let i = 0; i < 1500; i++) act(game, i % 2 === 0 ? 'you' : 'zeyno', { type: 'car.wipe', region: 'pump', care: 0.1 });
  assert.equal(log.length, 600);
});

test('work moves the clock, and the clock cools the car', () => {
  const game = arrive(1);
  const run = machine(game);
  Object.assign(run.car.heat, { engine: 85, rad: 78, exhaust: 250 });
  const { clock: wall } = game.state;
  const minute = wall.minute;
  const events = act(game, 'you', { type: 'part.clean', slot: 'air_lid', care: 1 });
  assert.equal(wall.minute, minute + 4);
  assert.deepEqual(events.filter(({ type }) => type === 'clock.moved').length, 1);
  assert.ok(run.car.heat.engine < 85 && run.car.heat.engine > 75);
  game.dispatch({ type: 'clock.wait', minutes: 180 });
  assert.ok(run.car.heat.engine < 45, `${run.car.heat.engine}`);
  game.dispatch({ type: 'clock.sleep' });
  assert.deepEqual([wall.day, wall.minute], [2, OPENS]);
  assert.ok(Math.abs(run.car.heat.engine - run.car.heat.ambient) < 1);
  game.dispatch({ type: 'clock.sleep', days: 3 });
  assert.equal(wall.day, 5);
});

test('looking at a car changes nothing, testing it leaves what a test leaves', () => {
  for (const cause of ['plug_fouled', 'hose_split', 'clamp_dirty']) {
    const run = bring(cause, 2, 'bayram', 2);
    const was = JSON.stringify(run.car);
    for (const { tests } of TRIALS) for (const one of tests) observe(run, one);
    assert.equal(JSON.stringify(run.car), was, cause);
  }
  const game = arrive(1);
  const splash: Test = { kind: 'splash' };
  const [event] = act(game, 'you', { type: 'car.test', test: splash });
  assert.ok(event?.type === 'car.observed' && event.seen.test === 'splash' && event.by === 'you' && event.minutes === 0.5);
  assert.ok(machine(game).car.grime['belt']!.wet > 0.5, 'the belt is wet now');
  assert.deepEqual(machine(game).car.log.map(({ act: what, with: how }) => [what, how]), [['car.test', 'splash']]);
  // Some answers take a night.
  act(game, 'you', { type: 'car.test', test: { kind: 'overnight' } });
  assert.equal(game.state.clock.day, 1);
  assert.ok(game.state.clock.minute > OPENS + 13 * 60);
});

test('only the car somebody stands at is worked out 120 times a second', () => {
  const game = arrive(1);
  game.dispatch({ type: 'car.arrive', car: { id: 'other', model: 'keklik', owner: 'somebody' } });
  for (const car of ['car', 'other']) {
    game.dispatch({ type: 'car.controls', car, by: 'you', set: { key: 'start' } });
  }
  game.dispatch({ type: 'car.wake', car: 'car', awake: true });
  game.tick(1);
  assert.ok(game.state.cars['car']!.live.rpm > 100);
  assert.equal(game.state.cars['other']!.live.rpm, 0);
  game.dispatch({ type: 'car.leave', car: 'other' });
  assert.deepEqual(Object.keys(game.state.cars), ['car']);
});

test('a mistake in the code is an error, never a silent nothing', () => {
  const game = arrive(1);
  const bad = (command: unknown, message: RegExp) => assert.throws(() => game.dispatch(command as Command), message);
  bad({ type: 'car.explode', car: 'car' }, /car\.explode/);
  bad({ type: 'part.off', car: 'nobody', by: 'you', slot: 'belt' }, /nobody/);
  bad({ type: 'part.off', car: 'car', by: 'you', slot: 'flux' }, /flux/);
  bad({ type: 'car.break', car: 'car', cause: 'gremlins' }, /gremlins/);
  bad({ type: 'car.age', car: 'car', days: 1, driver: 'nobody', weather: [] }, /nobody/);
  bad({ type: 'car.arrive', car: { id: 'car', model: 'keklik', owner: 'x' } }, /already/);
  bad({ type: 'car.arrive', car: { id: 'new', model: 'trabant', owner: 'x' } }, /trabant/);
  bad({ type: 'car.test', car: 'car', by: 'you', test: { kind: 'rod', at: 'moon' } }, /moon/);
  for (const seconds of [-1, NaN, Infinity]) assert.throws(() => game.tick(seconds), RangeError);
});

/** The example of docs/sim.md: a kettle that somebody puts on, and that boils when enough time has passed. */
interface KettleState {
  kettle: { on: boolean; minutes: number };
}
interface KettleShape {
  state: KettleState & ClockState;
  command: { type: 'kettle.on' };
  event: { type: 'kettle.boiled'; cups: number };
  content: object;
}
const kettle: Module<KettleShape, KettleState> = {
  name: 'kettle',
  init: () => ({ kettle: { on: false, minutes: 0 } }),
  commands: {
    'kettle.on': ({ state }) => Object.assign(state.kettle, { on: true, minutes: 0 }),
  },
  hear(game, event: Happening) {
    const { kettle: own } = game.state;
    if (event.type !== 'clock.moved' || !own.on) return;
    own.minutes += (event as ClockEvent).passed;
    if (own.minutes < 7) return;
    own.on = false;
    game.emit({ type: 'kettle.boiled', cups: 2 + game.rng('kettle').int(4) });
  },
};

test('a new module needs nothing but its own file and a place in the list', () => {
  type State = KettleState & ClockState;
  const game = start<State, ClockCommand | KettleShape['command'], ClockEvent | KettleShape['event'], object>([clock, kettle], {}, 4);
  game.dispatch({ type: 'kettle.on' });
  game.dispatch({ type: 'clock.wait', minutes: 5 });
  assert.deepEqual(game.drain().map(({ type }) => type), ['clock.moved']);
  game.dispatch({ type: 'clock.wait', minutes: 5 });
  assert.deepEqual(game.drain().map(({ type }) => type), ['clock.moved', 'kettle.boiled']);
  assert.equal(game.state.kettle.on, false);
  assert.throws(() => start([clock, clock], {}, 1), /Two modules/);
});

test('time is lived in steps of one size, however it is dealt out', () => {
  const game = createGame(cars, 1);
  for (let i = 0; i < 10; i++) game.tick(STEP * 0.45);
  assert.ok(Math.abs(game.state.rest - STEP * 0.5) < 1e-9, `${game.state.rest / STEP} steps left over`);
});
