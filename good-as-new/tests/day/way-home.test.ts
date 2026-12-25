/**
 * What a car does once it is out of your sight. Nobody watches it there, so nothing may go on in it that its
 * owner would have put an end to, and whatever leaves somebody standing has to be there when you look.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cars } from '../../src/content/cars/index.ts';
import { demirkuyu } from '../../src/content/people/index.ts';
import { runFor } from '../../src/sim/index.ts';
import type { CarId, CarState, Game, GameEvent } from '../../src/sim/index.ts';
import { skyOf } from '../../src/sim/day/calendar.ts';
import { arrive, live } from '../../tools/sim/lab.ts';
import { sendOff } from '../people/shop.ts';
import { HABITS } from './habits.ts';
import { play, runIt } from './play.ts';
import { visit, week, Yard } from './yard.ts';

/** Out there: neither with you, nor on a drive. */
const isOut = ({ state: { jobs } }: Game, car: CarId, { live: { road } }: CarState): boolean =>
  road === null && !jobs.some((job) => job.car === car && job.stage !== 'done');
const runsOut = (game: Game): CarId[] =>
  Object.entries(game.state.cars).filter(([id, car]) => car.live.running && isOut(game, id, car)).map(([id]) => id);

/** Why an engine wouldn't start or go on, as far as eyes, fingers and a dipstick can tell. */
function reasons(car: CarState): string[] {
  const { parts, fluids, battery, bolts, model } = car;
  const run = runFor(structuredClone(car), cars);
  const { engine, electric, cooling } = cars.cars[model]!;
  const broken = [...engine.cylinders.flatMap(({ plug, lead }) => [plug, lead]), engine.headGasket, engine.points, electric.starter, electric.alternator,
    electric.strap, cooling.cap, cooling.radiator, 'hose_top', 'hose_bottom', 'hose_heater', 'belt', 'water_pump', 'vac_pipe', 'coil', 'coil_lead', 'dist_cap', 'rotor'];
  const loose = (slot: string) => (run.plan.bolts.get(slot) ?? []).some((id) => bolts[id]!.missing || bolts[id]!.turn < 0.5);
  return [
    ...broken.filter((slot) => parts[slot]!.damage > 0.12 || parts[slot]!.wear > 0.75 || parts[slot]!.patch !== null || !parts[slot]!.fitted || loose(slot)),
    ...engine.cylinders.map(({ plug }) => plug).filter((slot) => parts[slot]!.dirt > 0.35),
    // Long before they are done for, a cold engine turns and turns and won't catch.
    ...(parts[engine.points]!.wear > 0.55 || Math.abs(parts[engine.points]!.adjust - 0.4) > 0.05 ? [engine.points] : []),
    ...electric.clamps.filter((slot) => parts[slot]!.dirt > 0.35 || loose(slot)),
    ...(battery.charge < 0.4 || battery.health < 0.5 ? ['battery'] : []),
    ...(fluids.coolant.level < 0.6 ? ['water'] : []), ...(fluids.oil.level < 0.3 ? ['oil'] : []),
  ];
}

test('whoever takes their car takes the key as well, whichever way they go', () => {
  const ways: Record<string, (yard: Yard) => CarId> = {
    'handed back': (yard) => { const job = yard.greet(); yard.agree(job); runIt(yard.own, job.car); yard.serve(job); return job.car; },
    'without a deal': (yard) => { const job = yard.greet(); runIt(yard.own, job.car); sendOff(yard.own, job.id); return job.car; },
    'on the hook': (yard) => { const job = yard.greet(); runIt(yard.own, job.car); yard.do({ type: 'job.off', job: job.id, towed: true }); return job.car; },
    'not finished': (yard) => { const job = yard.greet(); yard.agree(job); runIt(yard.own, job.car); return job.car; },
  };
  for (const [name, go] of Object.entries(ways)) {
    const yard = new Yard(week([visit('hayri', 'cream', { causes: ['belt_slack'] })], [])).begin();
    const car = go(yard);
    if (name === 'not finished') {
      assert.ok(yard.state.cars[car]!.live.running, 'as long as you are there it may run');
      yard.do({ type: 'day.end' });
    }
    const { live, fluids: { fuel } } = yard.state.cars[car]!;
    assert.deepEqual([name, live.running, live.controls.key], [name, false, 'off']);
    const left = fuel.level;
    if (name !== 'not finished') yard.do({ type: 'clock.wait', minutes: 240 });
    assert.equal(yard.state.cars[car]!.fluids.fuel.level, left, `${name}: it has drunk something without going anywhere`);
  }
});

test('whoever sets out with an empty tank fills it up first', () => {
  for (const level of [0, 0.003, 0.07]) {
    const game = arrive(3);
    game.state.cars['car']!.fluids.fuel.level = level;
    assert.deepEqual(live(game, 'hayri', 1).filter(({ then }) => then !== 'drove on'), [], `${level}`);
  }
});

test('thirty sound cars, twenty days each, and nobody is left standing', () => {
  const drivers = Object.keys(cars.drivers);
  for (let seed = 1; seed <= 30; seed++) {
    const game = arrive(seed, 20_000 + 500 * seed);
    // And whoever had it last has let it run dry.
    if (seed % 2 === 0) game.state.cars['car']!.fluids.fuel.level = 0.01;
    const driver = drivers[seed % drivers.length]!;
    for (let day = 1; day <= 20; day++) {
      const { day: warm, night, rain } = skyOf(demirkuyu.plan, day);
      const bad = live(game, driver, 1, [{ day: warm, night, rain }]).filter(({ then }) => then === 'got help' || then === 'stranded');
      if (bad.length > 0) assert.notDeepEqual(reasons(game.state.cars['car']!), [], `car ${seed} on day ${day} with ${driver}: ${JSON.stringify(bad)}`);
    }
  }
});

test('and in a whole life of engines that were running when they left, everybody who is towed or pushed has a reason', () => {
  for (const [name, seed] of [['honest', 1], ['crooked', 2]] as const) {
    const was = new Map<CarId, string[]>();
    const riddles: string[] = [];
    play({ ...HABITS[name], shows: true }, seed, {
      tell(event: GameEvent, game) {
        assert.deepEqual(runsOut(game), [], `${name} ${seed}, day ${game.state.days.number}: after ${event.type}`);
        if (event.type !== 'car.aged' && event.type !== 'job.handed' && event.type !== 'job.left') return;
        const car = 'car' in event ? event.car : game.state.jobs.find(({ id }) => id === event.job)!.car;
        const now = game.state.cars[car];
        // A night is over before anybody hears of it, and by then Doktor Cengiz may have been at it.
        const why = [...(was.get(car) ?? []), ...(now === undefined ? [] : reasons(now))];
        if (now !== undefined) was.set(car, reasons(now));
        const bad = event.type !== 'car.aged' ? undefined : event.troubles.find(({ then }) => then === 'got help' || then === 'stranded');
        if (bad !== undefined && why.length === 0) riddles.push(`day ${game.state.days.number}, ${car}: ${bad.what.type}, ${bad.then}`);
      },
    });
    assert.deepEqual(riddles, [], `${name} ${seed}`);
  }
});
