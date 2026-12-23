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
  for (const [bot, most] of [['timid', 70], ['burster', 110]] as const) {
    const x = minutes(bot);
    assert.ok(x > average * 1.4 && x < most, `${bot}: ${x}`);
  }
  // The mechanic gives in to an empty purse only: whoever saves up and waits for a lower price never sees one.
  const waits = games('haggler');
  assert.ok(waits.every((r) => r.bought.filter((b) => b.share < 1).length <= r.bought.length / 10));
});

test('the pace of the average player: something to buy, something new, 12 to 25 shoves', () => {
  const s = summarise('average', games('average'), 1);
  assert.ok(s.first < 2 && s.dry < 3.3 && s.stale < 4.5, `${s.first}, ${s.dry}, ${s.stale}`);
  assert.ok(s.shoves >= 12 && s.shoves <= 25 && s.trip >= 25 && s.trip <= 60);
  assert.ok(s.choice >= 2);
  // The number that everybody watches climbs, and there is something left to want at the end.
  assert.ok(s.step < 3 && s.flat <= 8, `${s.step}, ${s.flat}`);
  assert.ok(s.climb.every((c, i) => c.minute > s.minutes - 3 || c.best >= (s.climb[i - 1]?.best ?? 10) * 1.04), s.climb.map((c) => c.best).join());
  assert.ok(games('expert').every((r) => r.wall >= 3), 'the wall');
});

test('the same seed gives the same game', () => {
  assert.deepEqual(run('average', 3, 1, 600), run('average', 3, 1, 600));
});

test('at most a fifth of the parts are plain percentages', () => {
  const dull = ACT1.parts.filter((p) => plain(p.effects));
  assert.ok(dull.length <= ACT1.parts.length / 5, dull.map((p) => p.id).join());
});
