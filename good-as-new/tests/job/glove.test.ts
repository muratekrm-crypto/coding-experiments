/** A white glove, and whatever is on your hands. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GameEvent } from '../../src/sim/index.ts';
import { Scene } from '../people/scene.ts';

const gloves = ({ own: { heard } }: Scene) => heard.filter((event): event is Extract<GameEvent, { type: 'job.glove' }> => event.type === 'job.glove');

test('black hands leave it on the glove, wiped ones don\'t, and a black one doesn\'t get blacker', () => {
  for (const [does, black, wiped] of [['nothing', false, false], ['work', true, false], ['wipe', false, true]] as const) {
    const one = new Scene('bride', 'tins_tied', { days: 0 });
    if (does !== 'nothing') one.act({ type: 'part.clean', slot: 'plug_1', care: 0.5 });
    if (does === 'wipe') one.do({ type: 'job.wipe' });
    one.agree('silencer', 'replace', 60);
    assert.deepEqual(gloves(one).map((event) => [event.black, event.wiped]), [[black, wiped]], does);
    one.act({ type: 'part.clean', slot: 'plug_2', care: 0.5 });
    one.say('new');
    assert.deepEqual(gloves(one).slice(1).map((event) => event.black), does === 'work' ? [] : [true], `${does}, and then you worked on it`);
  }
});

test('nobody else has any on, and after a night your hands are clean', () => {
  const one = new Scene('hayri', 'lead_cracked');
  one.act({ type: 'part.clean', slot: 'plug_1', care: 0.5 });
  assert.equal(one.state.desk.hands, 'black');
  one.agree(one.slot('lead_cracked'), 'replace', 30);
  assert.deepEqual(gloves(one), []);
  one.nights(1);
  assert.equal(one.state.desk.hands, undefined);
});
