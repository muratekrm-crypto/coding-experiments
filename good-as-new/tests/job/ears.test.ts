/** The same car, twice: what is new about it, what has only come out from behind something worse, and what has gone by the morning. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sign } from '../../src/sim/people/notice.ts';
import { compare } from '../../src/sim/job/ears.ts';
import { visit, week, Yard } from '../day/yard.ts';
import { at } from '../people/shop.ts';
import { tighten } from '../../tools/sim/hands.ts';

const sign = (what: Sign['what'], more: Partial<Sign> = {}): Sign => ({ what, strength: 0.7, when: ['always'], minutes: 10, share: 1, ...more });
const tick = { kind: 'tick', beat: 'every second mark', loud: 0.6 } as unknown as NonNullable<Sign['noise']>;

test('with a cylinder dead it had no strength either, and they have driven it like that for days', () => {
  const flat = sign('flat', { when: ['hill'], share: 0.5 });
  assert.deepEqual(compare([sign('limp')], [flat]).worse, []);
  assert.deepEqual(compare([sign('noise', { noise: tick })], [flat]).worse, [flat], 'but from nowhere it comes from you');
});

test('what they met every day before is no news because they meet it a little more often', () => {
  const now = sign('noise', { noise: tick, share: 0.5 });
  assert.deepEqual(compare([sign('noise', { noise: tick, share: 0.4 })], [now]).worse, []);
  assert.deepEqual(compare([sign('noise', { noise: tick, share: 0.4, strength: 0.2 })], [now]).worse, [now], 'three times as loud');
  assert.deepEqual(compare([sign('noise', { noise: tick, share: 0.05 })], [sign('noise', { noise: tick })]).worse.length, 1, 'all day long now');
});

/** It squeals since you had it, and they hear that on the way home. What it does by the morning is up to you. */
function night(meanwhile: (yard: Yard, car: string) => void): Yard {
  const yard = new Yard(week([visit('hayri', 'cream')], [])).begin();
  const job = yard.greet();
  yard.agree(job);
  // Slack enough to chirp when nobody beside the car talks.
  tighten(at(yard.own, job.car), 23);
  yard.serve(job);
  for (let asked = 0; asked < 3 && job.stage !== 'done'; asked++) yard.do({ type: 'job.hand', job: job.id, say: 'free' });
  assert.deepEqual([job.outcome, job.fresh, yard.state.desk.due.map(({ about }) => about)], ['failed', 'noise', ['worse']]);
  yard.do({ type: 'day.end' });
  meanwhile(yard, job.car);
  return yard.begin();
}

test('nobody gets up early about a noise that isn\'t there any more', () => {
  const comes = ({ callers }: Yard) => callers.some(({ who, why }) => who === 'hayri' && why === 'back');
  assert.ok(comes(night(() => {})), 'it is still there, and so is he');
  const gone = night((yard, car) => tighten(at(yard.own, car), 11));
  assert.ok(!comes(gone));
  const [job] = gone.state.jobs;
  assert.deepEqual([job!.outcome, job!.fresh, gone.state.desk.due], ['running', undefined, []]);
});
