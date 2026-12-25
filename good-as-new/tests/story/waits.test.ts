/** Somebody who has had enough of you and can't leave: half of their car lies on your cloth. And what nobody may say about a car that is quiet. */
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { Stage } from '../../tools/story/stage.ts';
import { OPENS } from './cars.ts';

function morning(...lines: string[]): Stage {
  const stage = new Stage(3);
  stage.begin();
  for (const line of [...OPENS, ...lines]) stage.do(line);
  return stage;
}

const acts = (stage: Stage, who: string): string[] => stage.log.flatMap(({ beat }) => (beat.type === 'act' && beat.who === who ? [beat.does] : []));
const lines = (stage: Stage): string[] => stage.log.flatMap(({ beat }) => (beat.type === 'line' ? [beat.id] : []));

it('whoever waits for their own car doesn\'t walk home and stand there at the same time', () => {
  const stage = morning('take off the belt', 'send him home');
  const job = stage.shop.bench.job!;
  assert.equal(job.going, 'apart');
  for (let hour = 0; hour < 11; hour++) stage.do('wait 60 minutes');
  assert.ok(stage.log.some(({ beat }) => beat.type === 'act' && beat.does === 'shop.evening'), 'there was no evening');
  assert.deepEqual(acts(stage, 'hayri').filter((does) => does.endsWith('walks home')), []);
});

it('Sabri waits for you to find what there is, and not for you to find what isn\'t there', () => {
  const asks = ['stop', 'ask Sabri', 'ask Sabri', 'ask Sabri', 'ask Sabri'];
  assert.ok(lines(morning('start the engine; listen', ...asks)).includes('sabri.aloud.6'), 'it squeals, and he knows why');
  assert.ok(!lines(morning('fit a new belt', 'tension the belt', 'start the engine; listen', ...asks)).includes('sabri.aloud.6'));
});
