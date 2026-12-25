/**
 * What an ear hears an eye has to be able to call wrong. And if it can't, whoever has made it quiet was right all
 * the same.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cars } from '../../src/content/cars/index.ts';
import { demirkuyu } from '../../src/content/people/index.ts';
import { ageCar } from '../../src/sim/car/age.ts';
import { runOf } from '../../src/sim/car/module.ts';
import { fork, refresh } from '../../src/sim/car/run.ts';
import type { CarRun } from '../../src/sim/car/run.ts';
import { notice, still } from '../../src/sim/people/notice.ts';
import { TUNE } from '../../src/sim/people/tune.ts';
import { badness } from '../../src/sim/job/truth.ts';
import { Scene } from '../people/scene.ts';
import { at, DRY, snug } from '../people/shop.ts';

const DRIVERS = Object.values(demirkuyu.drivers);
const SETTINGS = Object.entries(cars.kinds).flatMap(([kind, { adjust }]) => (adjust === undefined || adjust.unit === 'port' ? [] : [[kind, adjust] as const]));

/** An engine that has done its kilometres, and has nothing wrong with it. */
function old(odo: number): CarRun {
  const one = new Scene('fikret', null, { days: 0 });
  one.do({ type: 'car.arrive', car: { id: 'old', model: 'keklik', owner: 'fikret', odo } });
  return runOf(one.own.game as unknown as Parameters<typeof runOf>[0], 'old');
}

/** The same with these parts set like that. */
function setTo(run: CarRun, slots: readonly string[], to: number): CarRun {
  const copy = fork(run);
  for (const slot of slots) copy.car.parts[slot]!.adjust = to;
  refresh(copy);
  return copy;
}

for (const [kind, { right, low, high }] of SETTINGS) {
  test(`${kind}: as far out as nobody would call it wrong, nobody hears it either`, () => {
    for (const odo of [30_000, 90_000]) {
      const run = old(odo);
      const slots = Object.keys(run.car.parts).filter((slot) => run.car.parts[slot]!.kind === kind);
      assert.ok(slots.length > 0);
      // Where an alternator has to stand is up to its belt, so that one is wound out until nobody would touch it.
      const best = [0, 0.1, 0.2, 0.3, 0.4, 0.5].map((more) => right + more).find((to) => slots.every((slot) => badness(setTo(run, slots, to), slot) === 0))!;
      const sound = setTo(run, slots, best);
      const wrong = (to: number): boolean => slots.some((slot) => badness(setTo(sound, [slot], to), slot) > 0);
      for (const end of [low, high]) {
        // The last setting that passes, on this side.
        let [passes, fails] = [best, end];
        if (wrong(end)) for (let i = 0; i < 12; i++) {
          const between = (passes + fails) / 2;
          if (wrong(between)) fails = between;
          else passes = between;
        } else passes = end;
        for (const those of slots.length > 1 ? [slots.slice(0, 1), slots] : [slots]) for (const driver of DRIVERS) {
          const before = notice(sound, driver, []);
          const heard = notice(setTo(sound, those, passes), driver, []).filter((sign) => sign.strength > TUNE.faint && !still(sign, before));
          assert.deepEqual(heard.map(({ what, strength }) => [what, strength]), [], `${odo} km, ${those.length} at ${passes.toFixed(3)}`);
        }
      }
    }
  });
}

test('and after half a year on the road, whatever ticks by then can be seen', () => {
  const run = old(80_000);
  ageCar(run.car, run.kit, 180, demirkuyu.drivers['fikret']!, DRY);
  const now = fork(run);
  refresh(now);
  const tappets = Object.keys(now.car.parts).filter((slot) => now.car.parts[slot]!.kind === 'tappet');
  const quiet = notice(setTo(now, tappets, 0.3), demirkuyu.drivers['fikret']!, []);
  const ticks = notice(now, demirkuyu.drivers['fikret']!, []).filter((sign) => !still(sign, quiet));
  assert.ok(ticks.length === 0 || tappets.some((slot) => badness(now, slot) > 0));
});

/** A tappet that ticks, on a day on which no eye would have found anything wrong with it. */
function ticking(who: string): Scene {
  const one = new Scene(who, null, { days: 0, first: (it) => { it.state.cars[it.car]!.parts['tappet_3']!.adjust = 0.42; } });
  assert.ok(one.job.signs.some(({ noise }) => noise?.kind === 'tick'));
  one.job.before.bad = {};
  return one;
}

const set = (one: Scene): void => {
  const hands = at(one.own, one.car);
  one.act({ type: 'part.adjust', slot: 'tappet_3', to: 0.3 });
  snug(hands, 'tappet_3');
};

test('what made the thing go they came with was never needless', () => {
  for (const who of ['hayri', 'fikret', 'bayram', 'gulizar']) {
    const one = ticking(who);
    one.agree('tappet_3', 'adjust', 40);
    set(one);
    one.do({ type: 'job.own', job: one.job.id, slot: 'tappet_3' });
    assert.equal(one.find('own.hears')!.what, 'nothing', who);
    one.say('new');
    assert.equal(one.job.stage, 'done');
    assert.ok(!one.gaps.includes('needless'), `${who}: ${one.gaps.join()}`);
  }
});

test('and what had nothing to do with it still is', () => {
  const one = ticking('fikret');
  one.agree('water_pump', 'replace', 60);
  set(one);
  one.fit('water_pump');
  one.say('new');
  assert.equal(one.job.stage, 'done');
  assert.ok(one.job.truth.some(({ what, slot }) => what === 'needless' && slot === 'water_pump'));
});
