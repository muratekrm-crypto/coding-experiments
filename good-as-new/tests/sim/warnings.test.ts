/**
 * Nothing dies behind your back (design, section 6, rule 5): what a car shows before something in it
 * ends for good, how long there is to act on that, and that a test stops where anybody would.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cars } from '../../src/content/cars/index.ts';
import { loadGame, observe, signals } from '../../src/sim/index.ts';
import type { Act, CarRun, Game, GameEvent, Observation, Test } from '../../src/sim/index.ts';
import { strength } from '../../src/sim/car/machine/crank.ts';
import { heater, hoseStands, needle } from '../../src/sim/car/machine/cooling.ts';
import { cruise } from '../../src/sim/car/machine/index.ts';
import { tension } from '../../src/sim/car/machine/belt.ts';
import { live as run } from '../../src/sim/car/observe/trials.ts';
import { manage, renew, tighten, work } from '../../tools/sim/hands.ts';
import { arrive, coldIdle, DRY, hotIdle, live, machine } from '../../tools/sim/lab.ts';

const act = (game: Game, what: Act): GameEvent[] => {
  game.drain();
  game.dispatch({ ...what, car: 'car', by: 'you' });
  return game.drain();
};
const told = <T extends GameEvent['type']>(events: readonly GameEvent[], type: T) => events.find((event): event is Extract<GameEvent, { type: T }> => event.type === type);

/** What a test answered, and what was told while it went on. */
function tested<T extends Test['kind']>(game: Game, test: Extract<Test, { kind: T }>): { seen: Extract<Observation, { test: T }>; events: GameEvent[] } {
  const events = act(game, { type: 'car.test', test });
  return { seen: told(events, 'car.observed')!.seen as Extract<Observation, { test: T }>, events };
}

/** The same car with somebody at the key. */
function started(game: Game): Game {
  game.dispatch({ type: 'car.wake', car: 'car', awake: true });
  act(game, { type: 'car.wish', wish: 'start' });
  game.tick(6);
  assert.ok(machine(game).live.running);
  return game;
}

const without = (seed: number, slot: string): Game => {
  const game = arrive(seed);
  manage(game, { type: 'part.off', slot });
  return game;
};

// ---------------------------------------------------------------------------------------------
// The engine without water
// ---------------------------------------------------------------------------------------------

/** Minutes after which each thing first showed. */
function withoutWater(seed: number, water: number, kmh: number, belt: boolean): Map<string, number> {
  const at = new Map<string, number>();
  let seconds = 0;
  const shows = (what: string, does: boolean) => { if (does && !at.has(what)) at.set(what, seconds / 60); };
  const car: CarRun = Object.assign(coldIdle(machine(arrive(seed))), { tell: ({ type }: { type: string }) => shows(type, true) });
  car.car.heat.engine = car.car.heat.rad = 85;
  car.car.fluids.coolant.level = water;
  car.car.parts['belt']!.fitted = belt;
  car.live.wheel.wish = 'drive';
  const fresh = strength(car);
  let highest = 0;
  const lowest = needle(car);
  for (; seconds < 3600 && !at.has('gasket.blown'); seconds += 5) {
    if (!cruise(car, 5, kmh / 3.6, 0, 0.8).runs) break;
    const out = signals(car);
    highest = Math.max(highest, needle(car));
    shows('climbs', needle(car) > lowest + 0.1);
    shows('falls back', needle(car) < highest - 0.15);
    shows('blows cold', heater(car) < 35);
    shows('ticks', out.noises.some(({ id, loud }) => id === 'iron' && loud > 0.1));
    shows('paint', out.smells.paint > 0.2);
    shows('weak', strength(car) < 0.9 * fresh);
  }
  return at;
}

test('an engine short of water tells you six times, and there are three minutes at idle and one flat out', () => {
  for (const [seed, water, kmh, belt, least] of [
    [7, 0.6, 0, false, 3], [7, 0.4, 0, true, 3], [2, 0.2, 0, false, 3], [7, 0.6, 120, false, 1], [7, 0.2, 120, true, 1], [3, 0.4, 100, true, 1],
  ] as const) {
    const at = withoutWater(seed, water, kmh, belt);
    const name = `seed ${seed}, ${water} full, ${kmh} km/h: ${[...at].map(([what, when]) => `${what} ${when.toFixed(1)}`).join(', ')}`;
    const end = at.get('gasket.blown');
    assert.ok(end !== undefined, `it goes on for ever, ${name}`);
    const first = Math.min(...['climbs', 'engine.boiled', 'engine.baked'].map((what) => at.get(what) ?? Infinity));
    assert.ok(end - first >= least, name);
    for (const sign of ['blows cold', 'ticks', 'paint', 'engine.baked', 'engine.laboured', 'weak']) assert.ok((at.get(sign) ?? Infinity) < end, `no ${sign}: ${name}`);
    assert.ok(at.get('engine.baked')! < at.get('engine.laboured')!, name);
  }
});

test('the needle falls back when it stands in steam instead of water, and that is no good news', () => {
  const at = withoutWater(7, 0.6, 0, false);
  assert.ok(at.get('climbs')! < at.get('falls back')!, [...at].join(' '));
  assert.ok(at.get('falls back')! < at.get('gasket.blown')!, [...at].join(' '));
});

test('a healthy engine shows none of it, however it is driven', () => {
  for (const seed of [1, 2, 3]) {
    for (const [kmh, slope] of [[0, 0], [50, 0.07], [110, 0]] as const) {
      const heard: string[] = [];
      const car = Object.assign(coldIdle(machine(arrive(seed))), { tell: ({ type }: { type: string }) => heard.push(type) });
      car.live.wheel.wish = 'drive';
      for (let minutes = 0; minutes < 60; minutes++) cruise(car, 60, kmh / 3.6, slope, 0.8);
      assert.deepEqual(heard, [], `seed ${seed}, ${kmh} km/h`);
      assert.equal(car.car.parts['head_gasket']!.damage, 0);
    }
  }
});

// ---------------------------------------------------------------------------------------------
// A test ends where anybody would stop
// ---------------------------------------------------------------------------------------------

test('whoever waits beside an engine without a belt stops at the steam, and going on ends at something worse each time', () => {
  const game = started(without(3, 'belt'));
  const stops: string[] = [];
  for (let tries = 0; tries < 8 && machine(game).live.running; tries++) {
    const { seen } = tested(game, { kind: 'wait', minutes: 30, ...(tries > 0 ? { on: true } : {}) });
    if (seen.stopped === null) continue;
    assert.ok(Math.abs(seen.stopped.after - seen.minutes) < 0.1);
    // Up to the first two stops there is nothing that a can of water wouldn't put right.
    if (tries < 2) assert.ok(machine(game).car.parts['head_gasket']!.damage < 0.5, `gone at stop ${tries + 1}`);
    stops.push(seen.stopped.by);
  }
  const order = ['charge', 'needle', 'steam', 'oil', 'iron', 'knock', 'labours', 'thump', 'died'];
  const ranks = stops.map((by) => order.indexOf(by));
  assert.ok(stops.length >= 4, stops.join(', '));
  assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b), stops.join(', '));
  assert.ok(ranks[0]! <= order.indexOf('steam') && ranks.indexOf(order.indexOf('thump')) >= 2, stops.join(', '));
});

test('wiping, warming up and the road stop as well, and say after how long', () => {
  for (const test of [{ kind: 'wipe' }, { kind: 'warm' }] as const) {
    const { stopped } = observe(machine(without(3, 'belt')), test) as { stopped: { by: string; after: number } | null };
    assert.ok(stopped !== null && stopped.after > 2 && stopped.after < 25, JSON.stringify({ test, stopped }));
    assert.equal((observe(machine(arrive(3)), test) as { stopped: unknown }).stopped, null, `a healthy one, ${test.kind}`);
  }
  const dry = machine(arrive(3));
  dry.car.fluids.coolant.level = 0.05;
  dry.car.heat.engine = dry.car.heat.rad = 85;
  const seen = observe(dry, { kind: 'drive' });
  assert.ok(seen.test === 'drive' && seen.stopped !== null && dry.car.parts['head_gasket']!.damage === 0, JSON.stringify(seen));
  const well = observe(machine(arrive(3)), { kind: 'drive' });
  assert.ok(well.test === 'drive' && well.stopped === null);
});

test('the car lives exactly as long as the test took, and the clock moves by as much', () => {
  const game = started(without(3, 'belt'));
  const from = game.state.clock.minute;
  const { seen } = tested(game, { kind: 'wait', minutes: 30 });
  assert.ok(Math.abs(game.state.clock.minute - from - seen.minutes) < 0.01);
  assert.ok(seen.stopped !== null && seen.minutes < 15);
  assert.equal(machine(game).car.parts['head_gasket']!.damage < 0.1, true, 'the engine went on without anybody');
  assert.ok(machine(game).live.running);
});

test('an engine that everybody has forgotten is turned off by whoever walks past', () => {
  const game = started(without(3, 'belt'));
  game.drain();
  game.dispatch({ type: 'clock.wait', minutes: 60 });
  const events = game.drain();
  const stop = told(events, 'car.stopped');
  assert.ok(stop !== undefined && stop.after < 20, JSON.stringify(events));
  assert.ok(!machine(game).live.running && machine(game).car.parts['head_gasket']!.damage < 0.5);
  assert.equal(machine(game).car.log.at(-1)!.act, 'car.stopped');
});

// ---------------------------------------------------------------------------------------------
// Everything else that ends for good
// ---------------------------------------------------------------------------------------------

test('bearings without oil: the lamp, then a knock, then no strength, and only then do they weld', () => {
  const at = new Map<string, number>();
  const car = coldIdle(machine(arrive(7)));
  car.car.fluids.oil.level = 0;
  car.live.wheel.wish = 'drive';
  const shows = (what: string, does: boolean, minutes: number) => { if (does && !at.has(what)) at.set(what, minutes); };
  let minutes = 0;
  for (; minutes < 30; minutes += 0.25) {
    if (!cruise(car, 15, 0, 0, 0).runs) break;
    const { lamps, noises } = signals(car);
    shows('lamp', lamps.oil > 0.5, minutes);
    shows('knock', noises.some(({ kind, loud }) => kind === 'knock' && loud > 0.12), minutes);
    shows('half gone', car.car.parts['block']!.damage > 0.5, minutes);
  }
  assert.ok(at.get('lamp')! < at.get('knock')! && at.get('knock')! < at.get('half gone')!, [...at].join(' '));
  assert.ok(minutes < 30 && minutes - at.get('lamp')! >= 3, `it stands after ${minutes}`);
  const low = coldIdle(machine(arrive(7)));
  low.car.fluids.oil.level = 0;
  const seen = observe(low, { kind: 'wait', minutes: 20 });
  assert.ok(seen.test === 'wait' && seen.stopped!.by === 'oil' && seen.stopped!.after <= 0.5, JSON.stringify(seen));
});

test('a thread creaks and gives before it strips, however hard somebody pulls', () => {
  const game = arrive(1);
  const pull = (): GameEvent => act(game, { type: 'bolt.turn', bolt: 'alt_arm', to: 2 })[0]!;
  const felt = [pull(), pull(), pull()].map((event) => (event.type === 'bolt.stripped' ? 'strips' : event.type === 'bolt.turned' ? event.feels : event.type));
  assert.deepEqual(felt, ['creaks', 'gives', 'strips']);
});

test('a hose swells before it weeps, and weeps before it bursts', () => {
  for (const seed of [1, 3, 5]) {
    const game = arrive(seed);
    game.dispatch({ type: 'car.break', car: 'car', cause: 'cap_weak' });
    renew(game, 'rad_cap');
    const car: CarRun = Object.assign(hotIdle(machine(game)), { tell: ({ type }: { type: string }) => { if (type === 'hose.burst') at.push('bursts'); } });
    const at: string[] = [];
    const hose = car.spec.cooling.hoses.reduce((a, b) => (hoseStands(car, b) < hoseStands(car, a) ? b : a));
    assert.ok(hoseStands(car, hose) > 0, hose);
    car.live.wheel.wish = 'drive';
    // A hot day in the hills, and a red light now and then.
    car.car.heat.ambient = 34;
    for (let minutes = 0; minutes < 80 * 60 && at.at(-1) !== 'bursts'; minutes += 2) {
      cruise(car, 120, minutes % 10 < 8 ? 50 / 3.6 : 0, minutes % 10 < 8 ? 0.06 : 0, 0.5);
      car.car.fluids.coolant.level = Math.max(0.9, car.car.fluids.coolant.level);
      const seen = observe(car, { kind: 'look', slot: hose });
      if (!at.includes('swells') && seen.test === 'look' && seen.signs.some(({ sign }) => sign === 'bulged')) at.push('swells');
      if (!at.includes('weeps') && signals(car).smoke.steam.some(({ slot }) => slot === hose)) at.push('weeps');
    }
    assert.deepEqual(at, ['swells', 'weeps', 'bursts'], `seed ${seed}`);
  }
});

// ---------------------------------------------------------------------------------------------
// Water that goes, and water that goes in
// ---------------------------------------------------------------------------------------------

test('a cap taken off a running engine costs water, and an event says so', () => {
  const game = started(arrive(3));
  tested(game, { kind: 'wait', minutes: 30 });
  act(game, { type: 'bolt.turn', bolt: 'rad_cap_thread', to: 0 });
  const spilled = told(act(game, { type: 'part.off', slot: 'rad_cap' }), 'fluid.spilled');
  assert.ok(spilled !== undefined && spilled.fluid === 'coolant' && spilled.litres > 0.1 && spilled.hot > 35, JSON.stringify(spilled));
  // At idle the rest stays in. A foot on the gas pushes more of it out.
  act(game, { type: 'car.wish', wish: 'rev', aim: 3500 });
  game.tick(20);
  const runs = told(game.drain(), 'fluid.runs');
  assert.ok(runs !== undefined && runs.fluid === 'coolant' && runs.slot === 'rad_cap' && runs.litres > 0.1, JSON.stringify(runs));
});

test('pouring fills it up to the neck, says what went in and what ran over, and then it reads full', () => {
  const game = arrive(3);
  manage(game, { type: 'part.off', slot: 'rad_cap' });
  machine(game).car.fluids.coolant.level = 0.5;
  const first = told(act(game, { type: 'fluid.pour', fluid: 'coolant', amount: 1 }), 'fluid.poured')!;
  assert.ok(first.litres > 2 && first.over > 0, JSON.stringify(first));
  const dip = observe(machine(game), { kind: 'dip' });
  assert.ok(dip.test === 'dip' && dip.water > 0.95, JSON.stringify(dip));
  const second = told(act(game, { type: 'fluid.pour', fluid: 'coolant', amount: 0.3 }), 'fluid.poured')!;
  assert.ok(second.litres < 0.05 && second.over > 1.5, JSON.stringify(second));
});

test('a hose taken off a full system empties it over your feet', () => {
  const game = arrive(3);
  game.drain();
  const slot = 'hose_bottom';
  for (const bolt of machine(game).plan.bolts.get(slot)!) act(game, { type: 'bolt.turn', bolt, to: 0 });
  const spilled = told(act(game, { type: 'part.off', slot }), 'fluid.spilled');
  assert.ok(spilled !== undefined && spilled.litres > 3, JSON.stringify(spilled));
  const wet = observe(machine(game), { kind: 'wet', slot });
  assert.ok(wet.test === 'wet' && wet.water > 0.5, JSON.stringify(wet));
});

// ---------------------------------------------------------------------------------------------
// Things that lied
// ---------------------------------------------------------------------------------------------

test('a cold engine that catches tells no news about its cylinders', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const game = arrive(seed);
    game.dispatch({ type: 'car.world', car: 'car', ambient: 4 });
    game.dispatch({ type: 'car.wake', car: 'car', awake: true });
    game.drain();
    game.dispatch({ type: 'car.wish', car: 'car', by: 'you', wish: 'start' });
    game.tick(40);
    assert.deepEqual(game.drain().filter(({ type }) => type.startsWith('cylinder.')), [], `seed ${seed}`);
  }
});

test('a cylinder that ran is missed after a while, and it is said when it is back', () => {
  const game = started(arrive(2));
  const lead = machine(game).car.parts['lead_3']!;
  game.drain();
  lead.fitted = false;
  game.tick(3);
  assert.deepEqual(game.drain().filter(({ type }) => type.startsWith('cylinder.')), [], 'a hiccup is no news');
  game.tick(10);
  assert.equal(told(game.drain(), 'cylinder.dead')?.cylinder, 3);
  lead.fitted = true;
  game.tick(15);
  const events = game.drain();
  assert.equal(told(events, 'cylinder.back')?.cylinder, 3);
  assert.equal(told(events, 'cylinder.dead'), undefined);
});

const press = (car: CarRun) => {
  const seen = observe(car, { kind: 'press' });
  assert.ok(seen.test === 'press');
  return seen;
};

/** The old belt levered tight, and the nuts left like this. */
function levered(seed: number, nuts: number): Game {
  const game = arrive(seed);
  game.dispatch({ type: 'car.break', car: 'car', cause: 'belt_slack' });
  const { belt } = machine(game).spec;
  const bolts = machine(game).plan.bolts.get(belt.arm)!;
  for (const bolt of bolts) work(game, { type: 'bolt.turn', bolt, to: 0.2 });
  work(game, { type: 'part.adjust', slot: belt.arm, to: 1.75 });
  for (const bolt of bolts) work(game, { type: 'bolt.turn', bolt, to: nuts });
  return game;
}

test('friction holds a levered alternator with the nuts finger tight, until the engine runs', () => {
  const loose = machine(levered(3, 0.2));
  assert.ok(press(loose).mm < 13 && press(loose).hangs === null, `${press(loose).mm} mm`);
  const ran = coldIdle(loose);
  run(ran, 20);
  assert.ok(press(ran).mm > 30, 'it has to slip');
  assert.equal(press(ran).hangs, 'free', 'nobody holds the alternator');
  const none = machine(levered(3, 0));
  assert.equal(press(none).hangs, 'free', 'with no grip at all it falls back at once');
  const done = coldIdle(machine(levered(3, 1)));
  run(done, 20);
  assert.ok(press(done).mm < 13);
});

test('a belt that is too long for where the alternator is bolted down says so', () => {
  const game = arrive(3);
  const { belt } = machine(game).spec;
  manage(game, { type: 'part.adjust', slot: belt.arm, to: 0 }).forEach((back) => work(game, back));
  assert.equal(press(machine(game)).hangs, 'long');
});

test('a belt that is right cold is right warm', () => {
  for (const seed of [1, 2]) {
    const game = arrive(seed);
    game.dispatch({ type: 'car.break', car: 'car', cause: 'belt_slack' });
    tighten(game, 11);
    const cold = press(machine(game)).mm;
    assert.ok(Math.abs(press(hotIdle(machine(game))).mm - cold) < 1, `seed ${seed}`);
  }
});

test('a belt that is far too tight whines at once, and costs whoever drives a lot a bearing within a fortnight', () => {
  for (const driver of ['fikret', 'bayram']) {
    const game = arrive(5);
    manage(game, { type: 'part.adjust', slot: 'alternator', to: 2.6 }).forEach((back) => work(game, back));
    assert.ok(tension(machine(game)) > 2);
    const heard = observe(coldIdle(machine(game)), { kind: 'stand', from: 'front' });
    assert.ok(heard.test === 'stand' && heard.heard.some(({ kind, loud }) => kind === 'whine' && loud > 0.15), driver);
    live(game, driver, 14, DRY);
    assert.ok(machine(game).car.parts['water_pump']!.damage > 0.6, `${driver}: ${machine(game).car.parts['water_pump']!.damage}`);
  }
});

test('hands are told what is in the way, as eyes are', () => {
  const car = machine(arrive(1));
  for (const test of [{ kind: 'heat', slot: 'head_gasket' }, { kind: 'play', slot: 'tappet_3' }, { kind: 'buzz', slot: 'thermostat' }, { kind: 'spin', slot: 'rotor' }] as const) {
    const seen = observe(car, test);
    const look = observe(car, { kind: 'look', slot: test.slot });
    assert.ok('hiddenBy' in seen && look.test === 'look' && look.hiddenBy.length > 0, test.kind);
    assert.deepEqual(seen.hiddenBy, look.hiddenBy, test.kind);
    const open = observe(car, { ...test, slot: 'alternator' });
    assert.ok('hiddenBy' in open && open.hiddenBy.length === 0, test.kind);
  }
});

test('a plug hole that stood open over night makes the engine miss, until it has dried', () => {
  const game = without(3, 'plug_1');
  game.dispatch({ type: 'clock.sleep' });
  work(game, { type: 'part.on', slot: 'plug_1' }, { type: 'bolt.turn', bolt: 'plug_1_thread', to: 1 }, { type: 'part.on', slot: 'lead_1' });
  const car = coldIdle(machine(game));
  assert.ok(car.live.cylinders[0]!.soaked > 1 && signals(car).shake.uneven > 0.4, `${signals(car).shake.uneven}`);
  run(car, 60);
  assert.ok(signals(car).shake.uneven < 0.2, 'it dries');
});

// ---------------------------------------------------------------------------------------------

test('a game saved before engines could warn goes on where it was', () => {
  const game = started(arrive(4));
  const old = JSON.parse(game.save()) as { cars: Record<string, { live: Record<string, unknown> & { smell: Record<string, unknown>; cylinders: Record<string, unknown>[] } }> };
  const { live: was } = old.cars['car']!;
  delete was['bakes'];
  delete was['ticks'];
  delete was['stream'];
  delete was.smell['paint'];
  for (const cylinder of was.cylinders) delete cylinder['gone'];
  const again = loadGame(cars, JSON.stringify(old));
  again.dispatch({ type: 'car.wake', car: 'car', awake: true });
  again.tick(10);
  game.tick(10);
  assert.equal(machine(again).live.rpm, machine(game).live.rpm);
  assert.ok(Object.values(machine(again).live.smell).every((much) => Number.isFinite(much)));
});
