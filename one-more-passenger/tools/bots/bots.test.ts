import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACT1 } from '../../src/core/data/act1.ts';
import { plain, run, type Run } from './run.ts';
import { median, summarise } from './summary.ts';

// A small version of `report.mjs`: rough limits on few games, so that a change of the rules that breaks the pace is noticed at once.

const games = (bot: string, seeds = 4): Run[] => Array.from({ length: seeds }, (_, i) => run(bot, i + 1));
const minutes = (bot: string): number => {
  const runs = games(bot);
  assert.ok(runs.every((r) => r.done), `${bot} does not get to the end`);
  return median(runs.map((r) => r.seconds / 60));
};

test('Act I takes as long as the design says, and who plays better is faster', () => {
  const [expert, average, careless] = [minutes('expert'), minutes('average'), minutes('careless')];
  assert.ok(expert >= 19 && expert < average && average < careless && careless <= 54, `${expert}, ${average}, ${careless}`);
  assert.ok(average >= 25 && average <= 35, `${average}`);
  assert.ok(minutes('gentle') < careless, 'no hurry is fine');
});

test('the music pays: the same hands without an ear are slower, and mashing is slower than the average', () => {
  assert.ok(minutes('deaf') > minutes('expert') * 1.1);
  assert.ok(minutes('masher') > minutes('average'));
});

test('nobody who keeps buying is stuck, and nobody gains by bursting or by waiting for a low price', () => {
  const average = minutes('average');
  for (const bot of ['timid', 'burster']) {
    const x = minutes(bot);
    assert.ok(x > average * 1.4 && x < 70, `${bot}: ${x}`);
  }
  assert.ok(minutes('haggler') > average * 1.4);
});

test('the pace of the average player: something to buy, something new, 12 to 25 shoves', () => {
  const s = summarise('average', games('average'), 1);
  assert.ok(s.first < 2 && s.dry < 3.3 && s.stale < 4.5, `${s.first}, ${s.dry}, ${s.stale}`);
  assert.ok(s.shoves >= 12 && s.shoves <= 25 && s.trip >= 25 && s.trip <= 60);
  assert.ok(s.choice >= 2);
});

test('the same seed gives the same game', () => {
  assert.deepEqual(run('average', 3, 1, 600), run('average', 3, 1, 600));
});

test('at most a fifth of the parts are plain percentages', () => {
  const dull = ACT1.parts.filter((p) => plain(p.effects));
  assert.ok(dull.length <= ACT1.parts.length / 5, dull.map((p) => p.id).join());
});
