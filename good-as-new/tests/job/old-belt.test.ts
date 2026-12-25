/** An old belt that somebody has made as tight as it should be. The alternator stands far out then, and that is where it belongs. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { observe } from '../../src/sim/index.ts';
import { badness } from '../../src/sim/job/truth.ts';
import { tighten } from '../../tools/sim/hands.ts';
import { machine } from '../../tools/sim/lab.ts';
import { Scene } from '../people/scene.ts';
import { at } from '../people/shop.ts';

/** Hayri Bey's old belt, set to so many millimetres, bolts done up, and paid for. */
function set(mm: number): { one: Scene; bad: number; gives: number } {
  const one = new Scene('hayri', 'belt_slack', { seed: 3 });
  one.agree('alternator', 'adjust', 50);
  tighten(at(one.own, one.car), mm);
  const run = machine(at(one.own, one.car));
  const seen = observe(run, { kind: 'press' });
  return { one, bad: badness(run, 'alternator'), gives: seen.test === 'press' ? seen.mm : 0 };
}

test('an old belt that gives by its ten millimetres leaves nothing wrong with the alternator', () => {
  for (const mm of [9, 10, 11, 12]) {
    const { bad, gives } = set(mm);
    assert.ok(Math.abs(gives - mm) < 0.5, `${gives} mm instead of ${mm}`);
    assert.equal(bad, 0, `${mm} mm`);
  }
});

test('too slack is wrong, and so is as tight as a bridge', () => {
  assert.ok(set(16).bad > 0);
  assert.ok(set(7).bad > 0);
});

test('the next time they come, nobody can sell them that setting again', () => {
  for (const say of ['holds', 'new'] as const) {
    const { one } = set(11);
    one.say(say);
    assert.deepEqual(one.gaps, [], say);
    one.nights(9);
    one.back();
    assert.equal(one.job.before.bad.alternator, undefined);
    assert.ok(one.job.before.bad.belt !== undefined, 'it is still an old belt');
  }
});
