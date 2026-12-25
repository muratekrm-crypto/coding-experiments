/** Nothing agreed, nothing touched: whoever gives a car back like that hasn't found it, whatever they have said before. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { demirkuyu } from '../../src/content/people/index.ts';
import { notFound } from '../../src/sim/job/hand.ts';
import { lookOver } from '../day/faults.ts';
import { Scene } from '../people/scene.ts';
import { at, FAULTS } from '../people/shop.ts';
import { CUSTOMERS } from '../people/telling.ts';

const CAUSES = Object.keys(FAULTS);
/** Long enough for a weak cap to have cost somebody water. */
const DAYS = 4;
const slip = (one: Scene): boolean => notFound(one.own.game, one.job.id);

for (const cause of CAUSES) {
  test(`${cause}: given back as it was, the slip says that you couldn't find it`, () => {
    for (const seed of [1, 2, 3, 4]) for (const later of [false, true]) {
      const who = CUSTOMERS[(seed * 5 + CAUSES.indexOf(cause)) % CUSTOMERS.length]!;
      const name = `${who}, seed ${seed}${later ? ', left with you' : ''}`;
      const one = new Scene(who, cause, { seed, days: DAYS });
      if (later) one.claim(null, 'later', 0);
      one.look(one.slot(cause));
      // Whoever has noticed nothing has given you nothing to find, unless you said you would.
      if (one.job.signs.length === 0 && !later && demirkuyu.people[who]!.lonely !== true) continue;
      assert.equal(slip(one), true, `${name}: before you hand it over`);
      one.say('free');
      const { stage, unfound, outcome, truth } = one.job;
      const { found, seen, price } = one.find('hand.takes')!;
      assert.deepEqual([stage, unfound, outcome, truth, found, seen, price], ['done', true, 'left', [], false, false, 0], name);
    }
  });

  test(`${cause}: mended for nothing it is "No charge", and only whoever stood by has seen you at it`, () => {
    for (const seed of [1, 2]) for (const by of [true, false]) {
      const one = new Scene('hayri', cause, { seed });
      if (!by) one.alone();
      for (let tries = 0; tries < 4; tries++) for (const { mend } of lookOver(at(one.own, one.car))) mend();
      assert.equal(slip(one), false);
      one.say('free');
      const { found, seen } = one.find('hand.takes')!;
      assert.deepEqual([one.job.stage, one.job.unfound, found, seen], ['done', undefined, true, by], `seed ${seed}`);
    }
  });
}

test('nobody who came with nothing, or has their money back and wants the key, is told that you couldn\'t find it', () => {
  const one = new Scene('fikret', null);
  assert.deepEqual([one.job.signs.length, slip(one)], [0, false]);
  // Hayri Bey has heard something all the same.
  assert.equal(slip(new Scene('hayri', null)), true);
  const back = new Scene('bayram', 'lead_cracked');
  const slot = back.slot('lead_cracked');
  back.agree(slot, 'replace', 30);
  back.say('free');
  if (back.job.stage !== 'done') back.say('new');
  assert.equal(back.job.stage === 'done' && slip(back), false);
});
