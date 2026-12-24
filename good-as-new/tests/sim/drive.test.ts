/**
 * Once round the estate, in numbers. The figures a small old car is held against were measured on
 * real ones; docs/sim.md says by whom.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cars } from '../../src/content/cars/index.ts';
import { drivePace, loadGame, poseOf, signals } from '../../src/sim/index.ts';
import type { Command, Game, GameEvent, Hold, Signals } from '../../src/sim/index.ts';
import { lineOf } from '../../src/sim/car/lane.ts';
import { lap } from '../../src/sim/drive/lap.ts';
import { glide } from '../../src/sim/drive/glide.ts';
import { VARIANTS } from '../../tools/sim/fair.ts';
import { arrive, bring, hotIdle, machine } from '../../tools/sim/lab.ts';

const { loop } = cars;
const DEGREES = 180 / Math.PI;
const PLACES = ['grating', 'cobbles', 'hill_up', 'hill_down', 'quince', 'straight', 'light', 'home'];

/** A warm car on the road, with somebody in it. */
function away(seed = 1, cause: string | null = null): Game {
  const game = arrive(seed);
  if (cause !== null) game.dispatch({ type: 'car.break', car: 'car', cause });
  game.dispatch({ type: 'car.wake', car: 'car', awake: true });
  game.dispatch({ type: 'car.wish', car: 'car', by: 'you', wish: 'start' });
  for (let i = 0; i < 20 * 60 && !machine(game).live.running; i++) game.tick(1 / 60);
  Object.assign(machine(game).car.heat, { engine: 82, exhaust: 250 });
  game.dispatch({ type: 'drive.begin', car: 'car', by: 'you' });
  game.drain();
  return game;
}

const road = (game: Game) => machine(game).live.road!;
const hold = (game: Game, more: Partial<Hold> & { lights?: boolean }): void => game.dispatch({ type: 'drive.hold', ...more });

/** What the driver thinks of every tenth of a second. */
type Foot = (game: Game) => void;

/** Drives until something holds or time is up. Returns all that was felt, 60 times a second. */
function ride(game: Game, seconds: number, foot: Foot, until: (game: Game) => boolean = () => false): Signals[] {
  const felt: Signals[] = [];
  for (let i = 0; i < seconds * 60 && !until(game); i++) {
    if (i % 6 === 0) foot(game);
    game.tick(1 / 60);
    felt.push(signals(machine(game)));
  }
  return felt;
}

const sensibly: Foot = (game) => drivePace(machine(game), 0.1);
const flatOut: Foot = (game) => hold(game, { gas: 1, brake: 0 });
const once = (game: Game): boolean => road(game).driven > 1100;
const most = (felt: readonly Signals[], what: (one: Signals) => number): number => felt.reduce((top, one) => Math.max(top, what(one)), -Infinity);
const at = (felt: readonly Signals[], place: string): Signals[] => felt.filter((one) => one.road?.place === place);

test('the loop is a closed line, a point at every metre, and every place has some quiet road before the next', () => {
  for (const lane of loop.lanes) {
    const { points, step, places } = lane;
    points.forEach(({ at: here, left, right }, i) => {
      const next = points[(i + 1) % points.length]!.at;
      const gap = Math.hypot(next[0] - here[0], next[1] - here[1], next[2] - here[2]);
      assert.ok(gap > 0.9 * step && gap < 1.1 * step, `${gap} m after point ${i}`);
      assert.ok(left > 1 && right > 1, `no room for a car at ${i}`);
      assert.ok(Math.abs(next[1] - here[1]) < 0.1 * step, `too steep at ${i}`);
    });
    assert.deepEqual(Object.keys(places).sort(), [...PLACES].sort());
    const long = points.length * step;
    assert.ok(long > 1050 && long < 1150, `${long} m`);
    const inOrder = Object.values(places).sort((a, b) => a.from - b.from);
    // The light stands where the straight ends, and the grating where our street does.
    const quiet = inOrder.map(({ to }, i) => (inOrder[(i + 1) % inOrder.length]!.from - to + long) % long).filter((gap) => gap > 0.5);
    assert.ok(quiet.length === PLACES.length - 2 && Math.min(...quiet) >= 20, quiet.join(' '));
    // Nothing on it is tighter than the car can turn.
    const { bends } = lineOf(loop, lane);
    assert.ok(Math.max(...bends.map(Math.abs)) < 1 / (1.8 * 4.6));
  }
});

test('nobody steers, and it goes round by itself in under two minutes, through every place there is', () => {
  const game = away();
  const felt = ride(game, 130, sensibly, once);
  assert.ok(once(game), `only ${road(game).driven} m`);
  assert.ok(felt.length / 60 < 120, `${felt.length / 60} s`);
  const events = game.drain();
  const passed = events.flatMap((event) => (event.type === 'drive.passed' ? [event.place] : []));
  assert.deepEqual(passed, ['grating', 'cobbles', 'hill_up', 'hill_down', 'quince', 'straight', 'light', 'home']);
  assert.ok(!events.some(({ type }) => type === 'drive.strayed' || type === 'engine.died'));
  const speeds = ['grating', 'cobbles', 'hill_up', 'quince', 'straight'].map((place) => most(at(felt, place), (one) => one.speed));
  assert.ok(Math.min(...speeds) > 24 && Math.max(...speeds) < 66, speeds.join(' '));
  const average = (3.6 * road(game).driven) / (felt.length / 60);
  assert.ok(average > 33 && average < 50, `${average} km/h, the light included`);
});

test('the grating comes over the front wheels first, and the cobbles shake', () => {
  const game = away();
  const felt = ride(game, 130, sensibly, once);
  const grating = at(felt, 'grating');
  const [front, rear] = (['front', 'rear'] as const).map((axle) => most(grating, (one) => Math.abs(one.ride.bump[axle])));
  assert.ok(front! > 6 && front! < 16 && rear! > 6 && rear! < 16, `${front} and ${rear} m/s²`);
  const when = (axle: 'front' | 'rear', top: number) => grating.findIndex((one) => Math.abs(one.ride.bump[axle]) === top);
  // 2.42 m at the pace one takes it with.
  const between = (when('rear', rear!) - when('front', front!)) / 60;
  assert.ok(between > 0.2 && between < 0.4, `${between} s from axle to axle`);
  const shakes = (place: string) => {
    const all = at(felt, place).map((one) => one.ride.bump.rear);
    return Math.sqrt(all.reduce((sum, one) => sum + one * one, 0) / all.length);
  };
  // Good cobbles are 0.3 m/s² at this speed, measured in a new car. These are neither good nor is it new.
  assert.ok(shakes('cobbles') > 0.6 && shakes('cobbles') < 1.8, `${shakes('cobbles')}`);
  assert.ok(shakes('straight') < 0.5 * shakes('cobbles'), `${shakes('straight')}`);
});

test('it leans in bends, and not too much: soft springs, high body', () => {
  const felt = ride(away(), 130, sensibly, once);
  const bend = at(felt, 'quince');
  // Left round the quince, so it is pushed to the right and leans to the right.
  const pushed = most(bend, (one) => Math.abs(one.ride.sway));
  const leans = DEGREES * most(bend, (one) => Math.abs(one.ride.roll));
  assert.ok(pushed > 2.5 && pushed < 4.5, `${pushed} m/s²`);
  const each = leans / (pushed / 9.81);
  assert.ok(each > 5.5 && each < 9.5, `${each}° for each g`);
  const both = new Set(bend.filter((one) => Math.abs(one.ride.sway) > 1).map((one) => Math.sign(one.ride.sway)));
  assert.equal(both.size, 2, 'round the quince it is thrown to one side and then to the other');
});

test('somebody who brakes hard at every place: the nose goes down and the tail comes up, and it stands', () => {
  const game = away();
  const places = Object.values(loop.lanes[0].places).map(({ from }) => from);
  let since = Infinity;
  const felt = ride(game, 220, (one) => {
    const { along } = road(one);
    const { speed } = machine(one).live;
    if (places.some((from) => along >= from && along < from + 2)) since = 0;
    since += 0.1;
    sensibly(one);
    if (since < 5 && speed > 0.1) hold(one, { gas: 0, brake: 1, clutch: 1 });
    else hold(one, { clutch: 0 });
    if (speed <= 0.1) since = Infinity;
  }, once);
  assert.ok(once(game), 'came round all the same');
  const hardest = felt.filter((one) => one.ride.surge < -6);
  assert.ok(hardest.length > 60, 'never braked hard');
  const stops = -Math.min(...felt.map((one) => one.ride.surge));
  assert.ok(stops > 6.5 && stops < 8.5, `${stops} m/s²: thin tyres`);
  // The road goes up and down under it as well. What is left on average is the braking.
  const mean = (what: (one: Signals) => number) => hardest.reduce((sum, one) => sum + what(one), 0) / hardest.length;
  const dive = -100 * mean((one) => one.ride.lift.front);
  const rise = 100 * mean((one) => one.ride.lift.rear);
  const nods = DEGREES * mean((one) => one.ride.pitch);
  // Bumpers of ordinary cars went down 4.3 to 6.3 cm on average, and those of old ones up to ten at the very front.
  assert.ok(dive > 2.5 && dive < 6.5 && rise > 2.5 && rise < 8, `${dive} cm down, ${rise} cm up`);
  assert.ok(nods > 1.4 && nods < 3.5, `${nods}°`);
  assert.ok(!game.drain().some(({ type }) => type === 'drive.strayed'));
});

test('flat out it is still a car with 55 horses, and it stays on the road as long as nobody steers', () => {
  const game = away();
  const felt = ride(game, 130, flatOut, once);
  assert.ok(once(game));
  const top = most(felt, (one) => one.speed);
  assert.ok(top > 65 && top < 100, `${top} km/h`);
  assert.ok(DEGREES * most(felt, (one) => Math.abs(one.ride.roll)) < 6);
  assert.ok(!game.drain().some(({ type }) => type === 'drive.strayed'));
  // From standing to 60 on the straight: a car like this took 20 s to a hundred when it was new.
  const from = away();
  Object.assign(road(from), { along: loop.lanes[0].places['straight']!.from });
  const took = ride(from, 20, flatOut, (one) => machine(one).live.speed > 60 / 3.6).length / 60;
  assert.ok(took > 5.5 && took < 11, `${took} s to sixty`);
});

test('whoever steers swings it across the road, and whoever overdoes it stands in the grass', () => {
  const game = away();
  ride(game, 12, sensibly);
  hold(game, { steer: 0.3 });
  ride(game, 1, () => hold(game, { gas: 0.2 }));
  const right = road(game).aside;
  hold(game, { steer: -0.3 });
  ride(game, 3, () => hold(game, { gas: 0.2 }));
  assert.ok(right > 0.15 && road(game).aside < right - 0.3, `${right} and ${road(game).aside} m`);
  hold(game, { steer: 1 });
  const felt = ride(game, 12, () => hold(game, { gas: 0.4 }));
  const types = () => game.drain().map(({ type }) => type);
  assert.ok(types().includes('drive.strayed'));
  assert.equal(felt.at(-1)!.road!.under, 'grass');
  assert.ok(felt.at(-1)!.speed < 15, 'grass is soft');
  hold(game, { steer: 0 });
  ride(game, 25, () => hold(game, { gas: 0.7 }), (one) => Math.abs(road(one).aside) < 0.5);
  assert.ok(types().includes('drive.returned'));
  assert.ok(Math.abs(road(game).aside) < 1, 'and finds its lane again');
});

test('the clutch down, the engine off, the gears by hand: it does what one tells it', () => {
  const game = away();
  ride(game, 60, sensibly, (one) => machine(one).live.speed > 11);
  const rolls = (more: Partial<Hold>, seconds: number): Signals => {
    hold(game, more);
    return ride(game, seconds, () => {}).at(-1)!;
  };
  const coasting = rolls({ gas: 0, brake: 0, clutch: 1 }, 2);
  assert.ok(coasting.rpm < 1100 && coasting.speed > 25, `${coasting.rpm} rpm at ${coasting.speed}`);
  const silent = rolls({ engine: false }, 1.5);
  assert.ok(silent.rpm < 30 && silent.speed > 15);
  // The wheels turn it again as soon as the clutch comes up.
  const again = rolls({ engine: true, clutch: 0, gas: 0.3 }, 2.5);
  assert.ok(machine(game).live.running && again.rpm > 700);
  assert.equal(rolls({ gear: 2 }, 1).gear, 2);
  assert.ok(game.drain().every(({ type }) => type !== 'drive.strayed'));
});

test('turning round in the middle of the road, and home the other way', () => {
  const game = away();
  ride(game, 60, sensibly, (one) => road(one).along > 120 && road(one).along < 500);
  const before = poseOf(loop, road(game));
  game.dispatch({ type: 'drive.back' });
  ride(game, 40, () => {}, (one) => road(one).way === -1);
  const after = poseOf(loop, road(game));
  assert.ok(Math.hypot(after.at[0] - before.at[0], after.at[2] - before.at[2]) < 25, 'more or less where it was');
  assert.ok(Math.abs(Math.cos(after.turn - before.turn) + 1) < 0.2, 'the other way round');
  ride(game, 60, sensibly, (one) => signals(machine(one)).road!.place === 'home');
  assert.equal(signals(machine(game)).road!.place, 'home');
  const events = game.drain();
  assert.equal(events.filter(({ type }) => type === 'drive.turned').length, 1);
  assert.ok(!events.some(({ type }) => type === 'drive.strayed'));
});

test('who gets in and out: one at a time, their weight, and the minutes it took', () => {
  const game = arrive(2);
  const { cargo } = machine(game).live.world;
  const { minute } = game.state.clock;
  game.dispatch({ type: 'drive.begin', car: 'car', by: 'you', with: ['zeyno', 'hayri'] });
  assert.equal(machine(game).live.world.cargo, cargo + 3 * 75);
  assert.throws(() => game.dispatch({ type: 'drive.begin', car: 'car', by: 'cengiz' }), /out driving/);
  assert.throws(() => arrive(1).dispatch({ type: 'drive.hold', gas: 1 }), /Nobody/);
  ride(game, 150, sensibly);
  game.dispatch({ type: 'drive.end' });
  const end = game.drain().find((event): event is Extract<GameEvent, { type: 'drive.ended' }> => event.type === 'drive.ended')!;
  assert.ok(end.metres > 900 && end.minutes === 3 && game.state.clock.minute === minute + 3, JSON.stringify(end));
  assert.equal(machine(game).live.world.cargo, cargo);
  assert.equal(machine(game).live.road, null);
  assert.deepEqual(signals(machine(game)).ride, { bump: { front: 0, rear: 0 }, sway: 0, surge: 0, roll: 0, pitch: 0, lift: { front: 0, rear: 0 } });
});

test('a drive is over as soon as the car is somewhere else', () => {
  const game = away();
  const { cargo } = game.state.drive!;
  ride(game, 10, sensibly);
  game.dispatch({ type: 'car.age', car: 'car', days: 1, driver: 'hayri', weather: [{ day: 20, night: 12, rain: 0 }] });
  assert.equal(game.state.drive, null);
  assert.equal(machine(game).live.world.cargo, cargo);
  assert.ok(game.drain().some((event) => event.type === 'drive.ended' && event.metres > 20));
  const sold = away();
  sold.dispatch({ type: 'car.leave', car: 'car' });
  assert.equal(sold.state.drive, null);
  sold.tick(1);
});

test('a spanner somebody has put down goes along, knocks on the way, and has a name on it', () => {
  const game = away(2);
  game.dispatch({ type: 'tool.lay', car: 'car', by: 'ibo', what: 'spanner', where: 'battery' });
  const felt = ride(game, 130, sensibly, once);
  assert.ok(felt.some(({ noises }) => noises.some(({ kind, loud }) => kind === 'clunk' && loud > 0.2)));
  const [lies] = machine(game).car.strangers;
  const lost = game.drain().some(({ type }) => type === 'thing.lost');
  assert.ok(lost || lies!.whose === 'ibo', 'it is somewhere in there, and still says whose it is');
  // Taken up again in time, it makes no noise at all.
  const other = away(2);
  other.dispatch({ type: 'tool.lay', car: 'car', by: 'ibo', what: 'spanner', where: 'battery' });
  other.dispatch({ type: 'tool.take', car: 'car', by: 'ibo', what: 'spanner', where: 'battery' });
  assert.ok(ride(other, 40, sensibly).every(({ noises }) => noises.every(({ kind }) => kind !== 'clunk')));
});

test('a spanner beside the fan gets into it sooner or later', () => {
  const struck = [1, 2, 3, 4, 5, 6].filter((seed) => {
    const game = away(seed);
    const { regions } = cars.cars['keklik']!;
    const where = Object.keys(regions).find((id) => regions[id]!.shelf?.turns !== undefined)!;
    game.dispatch({ type: 'tool.lay', car: 'car', by: 'ibo', what: 'spanner', where });
    ride(game, 20, sensibly);
    return game.drain().some(({ type }) => type === 'thing.struck');
  });
  assert.ok(struck.length >= 4, `${struck.length} of 6`);
});

/** Somebody who does all sorts of things on the way, always the same ones. */
function wildly(game: Game, from: number, to: number): string[] {
  const seen: string[] = [];
  for (let i = from; i < to; i++) {
    const does: Partial<Record<number, Command>> = {
      40: { type: 'drive.hold', gas: 0.8 }, 300: { type: 'drive.hold', steer: 0.4 }, 340: { type: 'drive.hold', steer: 0, lights: true },
      700: { type: 'drive.hold', gas: 0, brake: 1 }, 760: { type: 'drive.hold', gas: 0.6, brake: 0 }, 1500: { type: 'drive.back' },
    };
    const now = does[i];
    if (now !== undefined) game.dispatch(now);
    game.tick(1 / 60);
    if (i % 60 === 0) seen.push(JSON.stringify([game.state, signals(machine(game)).ride]));
  }
  return seen;
}

test('the same input is the same drive, and a save in the middle of a bend changes nothing', () => {
  for (const cause of [null, 'boot_roller', 'hanger_broken', 'tool_left']) {
    const first = wildly(away(3, cause), 0, 2400);
    const game = away(3, cause);
    // At 11.7 s it is in the first bend behind the arch, with its brakes on.
    const before = wildly(game, 0, 720);
    assert.ok(Math.abs(machine(game).live.ride.surge) > 1 || Math.abs(machine(game).live.ride.sway) > 1, 'something is going on');
    const loaded = loadGame(cars, JSON.parse(JSON.stringify(game.save())) as ReturnType<Game['save']>);
    assert.deepEqual([...before, ...wildly(loaded, 720, 2400)], first, `${cause}`);
  }
});

test('what an owner remembers of the road is what the road does', () => {
  const brings = { bends: ['bends', 'quince'], bumps: ['grating', 'cobbles'], stopping: ['light', 'home', 'bends'], speed: null } as const;
  for (const cause of [null, 'hanger_broken', 'boot_roller', 'tool_left', 'loose_tin']) {
    for (const { seed, driver, days } of VARIANTS.slice(1, 3)) {
      const run = hotIdle(bring(cause, seed, driver, days));
      const { places } = lap(run);
      const loose = (['clunk', 'rattle'] as const).filter((kind) => Object.values(places).flat().some((one) => one.kind === kind));
      const shaken = glide(run, 0.5);
      assert.deepEqual([...new Set(shaken.map(({ heard }) => heard.kind))].sort(), [...loose], `${cause}, car ${seed}`);
      for (const { heard, by } of shaken) {
        if (heard.kind !== 'clunk') continue;
        for (const [as, where] of Object.entries(brings)) {
          const there = by[as as 'bends'];
          if (where === null || there < 0.1) continue;
          assert.ok(where.some((place) => places[place]?.some(({ kind }) => kind === 'clunk')), `${cause}, car ${seed}: nothing in ${as}`);
        }
      }
    }
  }
});
