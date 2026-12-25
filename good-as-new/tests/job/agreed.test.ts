/** What was agreed stays agreed: whoever waits for a bolt waits for the bolt, and then for one of the four words. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sentence } from '../../src/sim/index.ts';
import { lookOver } from '../day/faults.ts';
import { Scene } from '../people/scene.ts';
import { at, FAULTS } from '../people/shop.ts';
import { CUSTOMERS } from '../people/telling.ts';

const CAUSES = Object.keys(FAULTS);
const WORDS: readonly Sentence[] = ['new', 'holds', 'more', 'free'];
/** Time goes by, and whoever was only waiting for the bolt is off. */
function wait(one: Scene): void {
  for (let n = 0; n < 5; n++) one.own.game.tick(1 / 60);
  one.own.game.drain();
}

for (const cause of CAUSES) for (const seed of [1, 2, 3, 4]) {
  test(`${cause}, seed ${seed}: sent home over a loose bolt, they wait for it, and then for a word`, () => {
    const who = CUSTOMERS[(seed * 5 + CAUSES.indexOf(cause)) % CUSTOMERS.length]!;
    const say = WORDS[(seed + CAUSES.indexOf(cause)) % WORDS.length]!;
    const one = new Scene(who, cause, { seed });
    const slot = one.slot(cause);
    one.look(slot);
    one.agree(slot, FAULTS[cause]!.action, 60);
    for (let tries = 0; tries < 4; tries++) for (const { mend } of lookOver(at(one.own, one.car))) mend();
    const { id, price } = one.job;
    const bolt = Object.keys(one.state.cars[one.car]!.bolts).find((name) => name.startsWith('shield'))!;
    one.act({ type: 'bolt.turn', bolt, to: 0 });
    one.hand('new');
    assert.ok(one.find('leave.whole') !== undefined, 'they have seen it');
    one.do({ type: 'job.off', job: id });
    assert.deepEqual([one.job.stage, one.job.price], ['work', price], 'you have shaken on it');
    one.act({ type: 'bolt.turn', bolt, to: 1 });
    wait(one);
    assert.deepEqual([one.job.stage, one.job.going], ['work', undefined], 'they stand there and look at you');
    one.say(say, say === 'more' ? 'radiator' : undefined);
    // Whatever else they may still want to know, it isn't what it costs.
    if (one.job.stage !== 'done') one.say('free');
    assert.ok(one.job.stage === 'done' && one.job.said !== null, `${who}: ${one.said().at(-1)!.line}`);
    if (one.job.said.say === 'new') assert.equal(one.job.paid, price);
  });
}

test('and after "No charge" you can still say "Good as new"', () => {
  const one = new Scene('fikret', 'belt_slack');
  one.mend('belt_slack');
  const [bolt] = Object.keys(one.state.cars[one.car]!.bolts).filter((name) => name.startsWith('shield'));
  one.act({ type: 'bolt.turn', bolt: bolt!, to: 0 });
  one.hand('free');
  one.do({ type: 'job.off', job: one.job.id });
  one.act({ type: 'bolt.turn', bolt: bolt!, to: 1 });
  wait(one);
  assert.equal(one.job.stage, 'work');
  one.say('new');
  assert.deepEqual([one.job.stage, one.job.said?.say, one.job.paid], ['done', 'new', 0]);
});

test('without a deal there is nothing to wait for but the bolt', () => {
  const one = new Scene('fikret', 'belt_slack');
  const [bolt] = Object.keys(one.state.cars[one.car]!.bolts).filter((name) => name.startsWith('shield'));
  one.act({ type: 'bolt.turn', bolt: bolt!, to: 0 });
  one.do({ type: 'job.off', job: one.job.id });
  assert.deepEqual([one.job.stage, one.job.going], ['talk', 'apart']);
  one.act({ type: 'bolt.turn', bolt: bolt!, to: 1 });
  wait(one);
  assert.equal(one.job.stage, 'done');
});
