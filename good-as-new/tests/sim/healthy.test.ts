/** A healthy Keklik, driven through the game's own door: what everything else is measured against. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cars } from '../../src/content/cars/index.ts';
import { createGame, fork, runFor, signals } from '../../src/sim/index.ts';
import type { Act, CarRun, CarSpec, Game } from '../../src/sim/index.ts';
import { cruise, wait } from '../../src/sim/car/machine/index.ts';
import { byRod } from '../../src/sim/car/observe/ears.ts';
import { live as lives } from '../../src/sim/car/observe/trials.ts';
import { arrive, bring, coldIdle, hotIdle, live, machine } from '../../tools/sim/lab.ts';

const SEEDS = [1, 2, 3, 4, 5, 6];

interface Seat {
  game: Game;
  run: CarRun;
  act(act: Act): void;
  /** Lets time pass, at 60 pictures a second, until something is so. Returns the seconds. */
  pass(seconds: number, until?: () => boolean): number;
}

/** At the wheel of a car that has stood all night. */
function sit(seed: number, ambient = 15): Seat {
  const game = arrive(seed);
  const { car } = machine(game);
  game.dispatch({ type: 'car.world', car: 'car', ambient });
  Object.assign(car.heat, { engine: ambient, rad: ambient, exhaust: ambient, soak: 0 });
  game.dispatch({ type: 'car.wake', car: 'car', awake: true });
  return {
    game,
    run: machine(game),
    act: (act) => game.dispatch({ ...act, car: 'car', by: 'me' }),
    pass(seconds, until = () => false) {
      for (let i = 0; i < seconds * 60; i++) {
        if (until()) return i / 60;
        game.tick(1 / 60);
      }
      return seconds;
    },
  };
}

/** Turns the key. Returns the seconds it was held. */
function start({ act, pass, run: { live: { controls, wheel } } }: Seat): number {
  act({ type: 'car.wish', wish: 'start' });
  pass(2, () => controls.key === 'start');
  return pass(30, () => wheel.wish !== 'start');
}

/** The highest and the lowest over a while. */
function span(seat: Seat, seconds: number, of: () => number): [number, number] {
  let [low, high] = [Infinity, -Infinity];
  seat.pass(seconds, () => {
    low = Math.min(low, of());
    high = Math.max(high, of());
    return false;
  });
  return [low, high];
}

test('starts cold after one to two seconds, then runs a fast idle', () => {
  for (const seed of SEEDS) {
    const seat = sit(seed);
    const held = start(seat);
    const { live: now } = seat.run;
    assert.ok(now.running && now.wheel.tries === 1, `${seed} didn't start at once`);
    assert.ok(held > 0.9 && held < 2, `${seed} took ${held.toFixed(2)} s`);
    seat.pass(6);
    assert.ok(now.controls.choke > 0.5, 'the choke is out');
    assert.ok(now.mean.rpm > 930 && now.mean.rpm < 1150, `${seed} idles at ${now.mean.rpm.toFixed(0)} cold`);
  }
});

test('takes longer the colder it is, but starts in any weather this town has', () => {
  for (const seed of SEEDS) {
    const [frost, summer] = [-8, 32].map((ambient) => {
      const seat = sit(seed, ambient);
      const held = start(seat);
      assert.ok(seat.run.live.running, `${seed} didn't start at ${ambient} °C`);
      return held;
    });
    assert.ok(frost! > summer! + 0.3 && summer! < 1.6, `${seed}: ${frost} s and ${summer} s`);
  }
});

test('warms up in ten to twenty minutes of idling, and the top hose stays cold until the thermostat opens', () => {
  for (const seed of SEEDS) {
    const seat = sit(seed);
    start(seat);
    const { car, live: now } = seat.run;
    let minutes = 0;
    while (car.heat.engine < 78 && minutes < 40) {
      seat.game.dispatch({ type: 'clock.wait', minutes: 1 });
      minutes++;
    }
    assert.ok(minutes >= 10 && minutes <= 20, `${seed}: ${minutes} minutes`);
    const hose = () => signals(seat.run).slotTemp('hose_top');
    assert.ok(hose() < 45, `${seed}: a hose of ${hose().toFixed(0)} °C before the thermostat opened`);
    seat.game.dispatch({ type: 'clock.wait', minutes: 8 });
    assert.ok(hose() > 65, `${seed}: a hose of ${hose().toFixed(0)} °C after it opened`);
    seat.pass(5);
    const [low, high] = span(seat, 5, () => now.rpm);
    assert.ok(now.controls.choke === 0 && low > 700 && high < 920, `${seed} idles between ${low.toFixed(0)} and ${high.toFixed(0)} hot`);
    assert.ok(Math.abs(now.mean.rpm - 830) < 60, `${seed} settles at ${now.mean.rpm.toFixed(0)}`);
    assert.ok(high - low < 90 && now.mean.uneven < 0.15, `${seed} runs round`);
  }
});

test('stays cool standing in the heat, in town, uphill with a load, and flat out', () => {
  const WAYS = [
    ['standing', 0, 0, 80, 95], ['town', 32, 0, 200, 95], ['uphill with a load', 38, 0.075, 460, 102], ['flat out', 120, 0, 200, 100],
  ] as const;
  for (const seed of SEEDS) {
    const hot = hotIdle(machine(arrive(seed)));
    const news: string[] = [];
    for (const [name, speed, slope, cargo, most] of WAYS) {
      const run = fork(hot);
      run.car.heat.ambient = 34;
      run.live.world.cargo = cargo;
      for (let i = 0; i < 80; i++) {
        const { runs, speed: made } = cruise(run, 30, speed / 3.6, slope, 0.5);
        if (!runs || run.live.boiling || made < 0.9 * (speed / 3.6)) news.push(`${name}: ${runs} ${made * 3.6} km/h`);
      }
      if (run.car.heat.engine > most || run.car.heat.engine < 78) news.push(`${name}: ${run.car.heat.engine.toFixed(0)} °C`);
    }
    assert.deepEqual(news, [], `car ${seed}`);
  }
});

test('revs up at once, falls back without stalling, and only sips on the overrun', () => {
  for (const seed of SEEDS) {
    const seat = sit(seed);
    Object.assign(seat.run.car.heat, { engine: 84, rad: 78, exhaust: 240, soak: 5 });
    start(seat);
    seat.pass(4);
    const { live: now } = seat.run;
    seat.act({ type: 'car.controls', set: { throttle: 1 } });
    const up = seat.pass(5, () => now.rpm > 4000);
    assert.ok(up > 0.2 && up < 1.2, `${seed}: ${up.toFixed(2)} s to 4000`);
    seat.pass(3);
    assert.ok(now.rpm > 5200 && now.rpm < 7000, `${seed} turns ${now.rpm.toFixed(0)} flat out`);
    seat.act({ type: 'car.controls', set: { throttle: 0 } });
    seat.pass(0.4);
    assert.ok(now.manifold < 0.3 && signals(seat.run).load < 0.35, `${seed} pulls ${now.manifold.toFixed(2)} on the overrun`);
    const down = seat.pass(8, () => now.rpm < 1000);
    assert.ok(down > 0.8 && down < 4.5, `${seed}: ${down.toFixed(2)} s back to idle`);
    const [low] = span(seat, 4, () => now.rpm);
    assert.ok(now.running && low > 620, `${seed} dips to ${low.toFixed(0)}`);
    assert.ok(now.pop < 0.15, 'and nothing pops in the exhaust');
  }
});

test('holds the revs it is asked for', () => {
  const seat = sit(2);
  start(seat);
  for (const aim of [1500, 2500, 4000]) {
    seat.act({ type: 'car.wish', wish: 'rev', aim });
    seat.pass(3);
    const [low, high] = span(seat, 2, () => seat.run.live.rpm);
    assert.ok(low > 0.95 * aim && high < 1.05 * aim, `asked for ${aim}, got ${low.toFixed(0)} to ${high.toFixed(0)}`);
  }
});

test('stops within a second when the key is turned back, and stays silent', () => {
  for (const seed of SEEDS) {
    const seat = sit(seed);
    start(seat);
    seat.pass(3);
    const { live: now } = seat.run;
    seat.game.drain();
    seat.act({ type: 'car.wish', wish: 'stop' });
    const took = seat.pass(5, () => now.rpm === 0);
    assert.ok(took > 0.2 && took < 1.2, `${seed} took ${took.toFixed(2)} s`);
    seat.pass(1);
    assert.ok(!now.running && now.rpm === 0 && signals(seat.run).noises.length === 0);
    assert.deepEqual(seat.game.drain().filter(({ type }) => type.startsWith('engine')), [], 'nobody calls that dying');
  }
});

test('makes noises too, and they are the quieter ones', () => {
  const at = (run: CarRun) => ['rocker', 'pump', 'alternator', 'manifold', 'plugs', 'hoses', 'belt', 'starter']
    .flatMap((node) => byRod(run, signals(run), node).map(({ loud }) => loud));
  for (const seed of SEEDS) {
    const quiet = [coldIdle, hotIdle].flatMap((get) => at(get(bring(null, seed))));
    assert.ok(quiet.length >= 2 && Math.max(...quiet) < 0.1, `${seed}: ${quiet.map((loud) => loud.toFixed(2)).join(' ')}`);
  }
  for (const cause of ['belt_slack', 'alt_bearing', 'pump_bearing', 'lead_cracked', 'manifold_leak', 'tappet_loose']) {
    assert.ok(Math.max(...at(coldIdle(bring(cause, 4)))) > 0.2, cause);
  }
});

test('another engine is only another description', () => {
  // Three cylinders, a litre, and a fan with a motor of its own.
  const keklik = cars.cars['keklik']!;
  const { engine, cooling } = keklik;
  const cylinders = engine.cylinders.slice(0, 3).map((one, i) => ({ ...one, fires: [0, 4 / 3, 2 / 3][i]! }));
  const small: CarSpec = {
    ...keklik, id: 'small', engine: { ...engine, litres: 1, cylinders }, cooling: { ...cooling, fan: { slot: 'fan', drive: 'motor' } },
  };
  const game = createGame({ ...cars, cars: { small } }, 3);
  game.dispatch({ type: 'car.arrive', car: { id: 'car', model: 'small', owner: 'somebody', odo: 50_000 } });
  game.dispatch({ type: 'car.wake', car: 'car', awake: true });
  game.dispatch({ type: 'car.wish', car: 'car', by: 'me', wish: 'start' });
  const run = runFor(game.state.cars['car']!, game.content);
  game.tick(10);
  assert.ok(run.live.running && run.live.mean.uneven < 0.1 && signals(run).cyl.length === 3);
  run.car.heat.ambient = 38;
  // With no wind the fan has to come on, and once it does that is enough.
  let hottest = 0;
  for (let minutes = 0; minutes < 60; minutes++) {
    game.dispatch({ type: 'clock.wait', minutes: 1 });
    hottest = Math.max(hottest, run.car.heat.engine);
  }
  assert.ok(run.live.running && hottest > 85 && hottest < 100, `${hottest.toFixed(0)} °C`);
});

test('three weeks with any owner leave it as healthy as it was', () => {
  for (const driver of ['hayri', 'fikret', 'bayram']) {
    for (const seed of SEEDS) {
      const game = arrive(seed);
      assert.deepEqual(live(game, driver, 21).filter(({ what }) => what.type !== 'fluid.topped'), [], `${driver}, car ${seed}`);
    }
  }
});

test('the days nobody watches are lived by the same machine', () => {
  // A minute second by second, and the same minute in four steps. Everything slow is made of these.
  for (const cause of [null, 'plug_fouled', 'belt_slack', 'manifold_leak', 'hose_split']) {
    for (const get of [coldIdle, hotIdle]) {
      const watched = get(bring(cause, 2, 'hayri', 3));
      const alone = fork(watched);
      lives(watched, 60);
      wait(alone, 60);
      const near = (what: string, of: (run: CarRun) => number, off: number) =>
        assert.ok(Math.abs(of(watched) - of(alone)) <= off, `${cause}, ${what}: ${of(watched).toFixed(3)} live, ${of(alone).toFixed(3)} averaged`);
      near('rpm', ({ live: { mean } }) => mean.rpm, 30);
      near('uneven', ({ live: { mean } }) => mean.uneven, 0.1);
      near('engine', ({ car }) => car.heat.engine, 0.5);
      near('exhaust', ({ car }) => car.heat.exhaust, 6);
      near('petrol', ({ live: { mean } }) => (mean.fuel + mean.raw) / 1000, 0.6);
      near('slip', ({ live: { slip } }) => slip, 0.04);
      near('volts', ({ live: { volts } }) => volts, 0.25);
      near('water', ({ live: { water } }) => water, 0.05);
      near('belt', ({ car }) => car.parts['belt']!.wear * 1000, 0.15);
    }
  }
});
