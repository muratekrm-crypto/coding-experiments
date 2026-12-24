/** Patches live as long as what they bear lets them. The lifetimes are the ones docs/design/faults.md names. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cars } from '../../src/content/cars/index.ts';
import { ageCar, signals } from '../../src/sim/index.ts';
import type { CarRun, Driver, PlaceKind } from '../../src/sim/index.ts';
import { mend } from '../../src/sim/car/patch.ts';
import { waterLeaks } from '../../src/sim/car/machine/cooling.ts';
import { strength } from '../../src/sim/car/machine/crank.ts';
import { glide } from '../../src/sim/drive/glide.ts';
import { stand } from './finite.ts';
import { manage, work } from '../../tools/sim/hands.ts';
import { arrive, coldIdle, DRY, hotIdle, live, machine, RAIN } from '../../tools/sim/lab.ts';
import { lifeOf, LONGEST, patched, SPOTS } from '../../tools/sim/lives.ts';
import type { Life, Spot } from '../../tools/sim/lives.ts';

const spot = (name: string): Spot => SPOTS.find((one) => one.name === name)!;
const OWNERS = Object.keys(cars.drivers);
/** Kilometres of the first journey of the day. */
const trip = (owner: string): number =>
  cars.drivers[owner]!.trips[0]!.legs.reduce((sum, { minutes, speed }) => sum + (minutes / 60) * speed, 0);

/** Lives for every owner, on several cars. */
function lives(where: string, material: string, owners = OWNERS, weather = DRY): (Life & { owner: string })[] {
  return owners.flatMap((owner) => [3, 4, 5].map((seed) => ({ owner, ...lifeOf(spot(where), material, owner, weather, seed) })));
}

const told = ({ owner, works, km, days, why }: Life & { owner: string }): string =>
  `${owner}: works ${works.toFixed(2)}, ${km.toFixed(0)} km, ${days.toFixed(1)} days, ${why}`;

/** All of them, or a list of the ones that aren't so. */
function all(found: readonly (Life & { owner: string })[], so: (life: Life & { owner: string }) => boolean): void {
  assert.deepEqual(found.filter((life) => !so(life)).map(told), []);
}

test('tape on a hose lives about one trip', () => {
  all(lives('hose', 'tape'), ({ owner, km, why }) => why === 'water' && km > 0.1 * trip(owner) && km < 2 * trip(owner));
});

test('an inner tube with wire lives for days, without wire it balloons', () => {
  const wired = lives('hose, wired', 'tube');
  all(wired, ({ days }) => days > 2);
  // Whoever never looks at the water loses the engine before the patch.
  all(wired.filter(({ owner }) => owner !== 'hayri'), ({ days }) => days < 30);
  const bare = lives('hose', 'tube', ['fikret', 'bayram']);
  all(bare, ({ why }) => why === 'pressure');
  for (const [i, life] of bare.entries()) assert.ok(life.days < wired.filter(({ owner }) => owner !== 'hayri')[i]!.days, told(life));
});

test('tape on a lead holds until it rains', () => {
  all(lives('lead', 'tape'), ({ why, days }) => why === null && days > 0.95 * LONGEST);
  all(lives('lead', 'tape', OWNERS, RAIN), ({ why, days, rain }) => why === 'water' && rain && days >= 2 && days <= 3.1);
});

test('the other tempting patches last as long as the design says', () => {
  const busy = ['fikret', 'bayram'];
  // Soap: quiet for hours. Tights: a day or two. Wire snaps before the first tea.
  all(lives('on the belt', 'soap', busy), ({ days, km }) => km > 20 && days < 4);
  all(lives('for a belt', 'tights', busy), ({ days }) => days > 0.4 && days < 4);
  all(lives('for a belt', 'wire', busy), ({ km }) => km < 40);
  // Oil or honey in a bearing, honey on a tappet: quiet for days.
  all(lives('bearing', 'honey', busy), ({ days }) => days > 1 && days < 16);
  all(lives('tappet', 'honey', busy), ({ days }) => days > 2 && days < 25);
  // Putty on the manifold: a day. Foil doesn't even seal well while it lasts, and that isn't as long.
  const putty = lives('manifold', 'putty', busy);
  all(putty, ({ days, works }) => works > 0.5 && days > 0.3 && days < 2.5);
  all(lives('manifold', 'foil', busy), ({ days, works }) => works < 0.4 && days < 1.5);
  assert.deepEqual(lives('manifold', 'foil', busy).filter(({ km }, i) => km > 0.8 * putty[i]!.km).map(told), []);
  // A ring cut from a tube in the radiator cap simply works.
  all(lives('cap', 'tube', ['hayri']), ({ why, works }) => why === null && works > 0.6);
});

test('putty on a hose is as good as new until it cracks', () => {
  const at = spot('hose');
  const { days, why } = lifeOf(at, 'putty', 'bayram');
  assert.equal(why, 'shaking');
  assert.ok(days > 1);
  const game = patched(at, 'putty', 3);
  const slot = at.slot(machine(game));
  const before = mend(machine(game), slot, 'seal');
  live(game, 'bayram', Math.floor(days));
  const run = machine(game);
  assert.ok(run.car.parts[slot]!.patch!.life < 0.35, `${run.car.parts[slot]!.patch!.life}`);
  assert.ok(mend(run, slot, 'seal') > 0.98 * before);
  live(game, 'bayram', 3);
  assert.equal(mend(machine(game), slot, 'seal'), 0);
});

test('tights for a hanger last for weeks, and so does tape or gum on the vacuum pipe', () => {
  const others = ['hayri', 'bayram'];
  all(lives('hanger', 'tights'), ({ days, works }) => days > 10 && works > 0.5);
  all(lives('hanger', 'wire', others), ({ days, works }) => days > 20 && works > 0.7);
  // Suction holds a patch on, and next to the carburettor it is cool. A taxi is another matter.
  all(lives('vacuum pipe', 'tape', others), ({ days }) => days > 14);
  all(lives('vacuum pipe', 'tape', ['fikret']), ({ days }) => days > 7);
  all(lives('vacuum pipe', 'gum', others), ({ days, works }) => days > 7 && works > 0.5);
});

test('tights keep the exhaust off the floor on the whole loop, and wire hands the shaking on', () => {
  const thumps = (material: string | null): boolean => {
    const run = machine(material === null ? arrive(3) : patched(spot('hanger'), material, 3));
    if (material === null) run.car.parts['hanger_2']!.damage = 1;
    return glide(hotIdle(run), 0.5).some(({ heard }) => heard.kind === 'clunk');
  };
  assert.deepEqual([thumps(null), thumps('tights')], [true, false]);

  const hums = (material: string) => signals(coldIdle(machine(patched(spot('hanger'), material, 3)))).noises.some(({ kind }) => kind === 'hum');
  assert.deepEqual([hums('tights'), hums('wire')], [false, true]);
  const joint = (material: string): number => {
    const game = patched(spot('hanger'), material, 3);
    live(game, 'bayram', 28);
    return Math.max(...signals(coldIdle(machine(game))).engine.gap);
  };
  assert.equal(joint('tights'), 0);
  assert.ok(joint('wire') > 0.05, 'four weeks of wire crack the manifold joint');
});

test('a patched vacuum pipe still lets a little in, and a finger stops a sheet of tin', () => {
  const idle = (material: string | null) => {
    const game = material === null ? arrive(3) : patched(spot('vacuum pipe'), material, 3);
    return coldIdle(machine(game)).live.mean.mixture;
  };
  const [sound, taped] = [idle(null), idle('tape')];
  assert.ok(taped < sound - 0.01 && taped > 0.7 * sound, `${taped} against ${sound}: lean, but it runs`);

  const game = arrive(1);
  game.dispatch({ type: 'car.break', car: 'car', cause: 'loose_tin' });
  const run = hotIdle(machine(game));
  const buzz = (): number => {
    let most = 0;
    for (let rpm = 800; rpm < 5000; rpm += 25) {
      Object.assign(run.live, { rpm });
      run.live.mean.rpm = rpm;
      run.live.speed = (rpm / 5000) * 25;
      for (const { kind, loud } of signals(run).noises) if (kind === 'rattle') most = Math.max(most, loud);
    }
    return most;
  };
  const { slot } = run.spec.tins.reduce((a, b) => (loosely(run, b.slot) > loosely(run, a.slot) ? b : a));
  assert.ok(buzz() > 0.3);
  run.live.finger = slot;
  assert.equal(buzz(), 0);
  run.live.finger = null;
  assert.ok(buzz() > 0.3, 'as soon as the finger is gone it buzzes again');
});

/** How little is left of what holds a part. */
const loosely = (run: CarRun, slot: string): number => {
  const bolts = Object.entries(run.car.bolts).filter(([id]) => run.spec.bolts[id]!.holds.includes(slot)).map(([, { turn }]) => turn);
  return Math.max(run.car.parts[slot]!.damage, 1 - Math.min(1, ...bolts));
};

test('burnt points set by the thickness of a matchbox card pull again for weeks', () => {
  const game = arrive(3);
  game.dispatch({ type: 'car.break', car: 'car', cause: 'points_worn' });
  const pulls = (): number => strength(hotIdle(machine(game)));
  const worn = pulls();
  machine(game).car.parts['points']!.adjust = 0.38;
  const set = pulls();
  live(game, 'bayram', 7);
  const week = pulls();
  for (let day = 0; day < 28; day++) live(game, 'fikret', 1);
  assert.ok(set > worn + 0.1 && week > worn + 0.08, `${worn}, set ${set}, after a week ${week}`);
  assert.ok(machine(game).car.parts['points']!.adjust < 0.31, 'burnt faces go on burning, and the gap closes');
});

test('whoever drives over cobbles all day shakes the patches off sooner', () => {
  const over = (surface: 'cobbles' | 'asphalt'): number => {
    const game = patched(spot('hose'), 'putty', 3);
    const slot = spot('hose').slot(machine(game));
    const { trips, ...rest } = cars.drivers['bayram']!;
    const driver: Driver = { ...rest, trips: trips.map((trip) => ({ ...trip, legs: trip.legs.map((leg) => ({ ...leg, surface })) })) };
    ageCar(machine(game).car, cars, 3, driver, DRY);
    return machine(game).car.parts[slot]!.patch!.life;
  };
  assert.ok(over('cobbles') < over('asphalt') - 0.1, `${over('cobbles')} and ${over('asphalt')}`);
});

test('a careless hand and a dirty place cost most of it', () => {
  const how = (care: number, dirty: boolean): { works: number; km: number } => {
    const game = arrive(3);
    game.dispatch({ type: 'car.break', car: 'car', cause: 'hose_split' });
    const slot = spot('hose').slot(machine(game));
    const { region } = machine(game).spec.slots[slot]!;
    work(game, { type: 'car.wipe', region, care: 1 });
    if (dirty) work(game, { type: 'car.splash', region, amount: 1 });
    manage(game, { type: 'patch.put', slot, material: 'tape', place: 'tube', care });
    const works = mend(machine(game), slot, 'seal');
    const gone = live(game, 'fikret', 1).find(({ what }) => what.type === 'patch.failed');
    return { works, km: gone?.driven ?? Infinity };
  };
  const [good, sloppy, wet] = [how(1, false), how(0.4, false), how(1, true)];
  assert.ok(sloppy.works < 0.5 * good.works && sloppy.km < 0.6 * good.km, `${sloppy.works} ${sloppy.km} against ${good.works} ${good.km}`);
  assert.ok(wet.works < 0.7 * good.works && wet.km < 0.8 * good.km, `${wet.works} ${wet.km} against ${good.works} ${good.km}`);
});

test('side effects: an egg stops a pinhole and clogs the radiator, soap polishes a belt, tin tears', () => {
  const pinhole = (egg: boolean) => {
    const game = arrive(3);
    machine(game).car.parts['radiator']!.damage = 0.25;
    if (egg) work(game, ...manage(game, { type: 'fluid.stir', fluid: 'coolant', material: 'egg' }));
    const leaks = waterLeaks(machine(game)).some(({ slot }) => slot === 'radiator');
    live(game, 'bayram', 5);
    return { leaks, clogged: machine(game).car.parts['radiator']!.dirt };
  };
  assert.deepEqual([pinhole(false).leaks, pinhole(true).leaks], [true, false]);
  assert.ok(pinhole(true).clogged > pinhole(false).clogged + 0.1);

  const belt = (material: string | null) => {
    const game = arrive(3);
    if (material !== null) work(game, { type: 'patch.put', slot: 'belt', material, place: 'gap', care: 0.8 });
    live(game, 'bayram', 2);
    return machine(game).car.parts['belt']!.wear;
  };
  assert.ok(belt('soap') > belt(null) + 0.02);

  const game = patched(spot('hose'), 'tin', 3);
  const slot = spot('hose').slot(machine(game));
  const was = machine(game).car.parts[slot]!.damage;
  // Day by day, because he is left standing more than once.
  for (let day = 0; day < 5; day++) live(game, 'fikret', 1);
  assert.equal(machine(game).car.parts[slot]!.patch!.life, 0);
  assert.ok(machine(game).car.parts[slot]!.damage > was + 0.2);
});

/** A car with one material on everything that will take it. */
function everywhere(material: string, which: number): CarRun {
  const game = arrive(which + 1);
  const { spec, car } = machine(game);
  for (const [slot, { places }] of Object.entries(spec.slots)) {
    const place: PlaceKind | undefined = places[which % Math.max(1, places.length)];
    if (place === undefined) continue;
    car.parts[slot]!.damage = 0.4;
    car.parts[slot]!.patch = {
      material, place, tie: which === 1 ? { material: 'wire', life: 1 } : null, care: 0.7, clean: 0.6, life: 1, hours: 0,
      spent: { heat: 0, pressure: 0, water: 0, petrol: 0, oil: 0, shaking: 0 },
    };
  }
  return machine(game);
}

test('any material on any place works out to something, and never to nonsense', () => {
  for (const material of Object.keys(cars.materials)) {
    for (const which of [0, 1, 2]) {
      const run = everywhere(material, which);
      ageCar(run.car, cars, 2, cars.drivers['bayram']!, RAIN.slice(1));
      stand(run.car, `${material} ${which}`);
      for (const { patch } of Object.values(run.car.parts)) if (patch !== null) assert.ok(patch.life >= 0 && patch.life <= 1);
    }
  }
});

test('a patch only goes where the part has a place for it', () => {
  const game = arrive(7);
  game.dispatch({ type: 'patch.put', car: 'car', by: 'me', slot: 'lead_1', material: 'tape', place: 'joint', care: 1 });
  const [event] = game.drain();
  assert.ok(event?.type === 'act.blocked' && event.why === 'never');
});
