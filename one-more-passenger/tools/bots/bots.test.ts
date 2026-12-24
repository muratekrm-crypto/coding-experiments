import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ACT1 } from '../../src/core/data/act1.ts';
import { ACT2 } from '../../src/core/data/act2.ts';
import { ACT3 } from '../../src/core/data/act3.ts';
import { ACT4 } from '../../src/core/data/act4.ts';
import type { PartDef } from '../../src/core/content.ts';
import { plain, run, type Run } from './run.ts';
import { median, summarise } from './summary.ts';

// A small version of `report.mjs`: rough limits on few games, so that a change of the rules that breaks the pace is noticed at once.

const games = (bot: string, seeds = 4): Run[] => Array.from({ length: seeds }, (_, i) => run(bot, i + 1));
const middle = (bot: string, runs: Run[]): number => {
  assert.ok(runs.every((r) => r.done), `${bot} does not get to the end`);
  return median(runs.map((r) => r.seconds / 60));
};
const minutes = (bot: string): number => middle(bot, games(bot));

/** Act II only, from a save at its beginning: Act I is played often enough above. It was a good evening, with 186 aboard: about ten minutes ahead of the others. */
const HUNDRED = readFileSync('src/core/save/old/v2-at-100.txt', 'utf8');
const second = (bot: string, seed: number, most?: number): Run => run(bot, seed, 2, most, { save: HUNDRED });
const played = new Map<string, Run[]>();
const kneaded = (bot: string): Run[] => {
  if (!played.has(bot)) played.set(bot, [1, 2, 3].map((seed) => second(bot, seed)));
  return played.get(bot)!;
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
  assert.deepEqual(second('average', 3, 600), second('average', 3, 600));
});

test('at most a fifth of the parts are plain percentages', () => {
  for (const parts of [ACT1.parts, ACT2.parts, ACT3.parts, ACT4.parts] as readonly (readonly PartDef[])[]) {
    const dull = parts.filter((p) => plain(p.effects));
    assert.ok(dull.length <= parts.length / 5, dull.map((p) => p.id).join());
  }
});

test('Act II takes as long as the design says; whoever never kneads gets there, clearly later', () => {
  const [expert, average, careless, dry] = (['expert', 'average', 'careless', 'dry'] as const).map((bot) => middle(bot, kneaded(bot))) as [number, number, number, number];
  const all = `${expert}, ${average}, ${careless}, ${dry}`;
  assert.ok(expert >= 20 && expert < average && average < careless && careless <= 66, all);
  assert.ok(average >= 26 && average <= 40, all);
  assert.ok(dry > average * 1.1, all);
});

test('Act II, the average player: a stroke or two for a few shoves, trips of the usual length, and always something to want', () => {
  const s = summarise('average', kneaded('average'), 2);
  assert.ok(s.trip >= 25 && s.trip <= 60 && s.actions >= 12 && s.actions <= 27, `${s.trip}, ${s.actions}`);
  assert.ok(s.strokes >= 2 && s.pffts >= 4 && s.crew >= 3, `${s.strokes}, ${s.pffts}, ${s.crew}`);
  assert.ok(s.dry < 4.5 && s.stale < 8 && s.choice >= 2 && s.tripsPerPart <= 3, `${s.dry}, ${s.stale}, ${s.choice}, ${s.tripsPerPart}`);
  assert.ok(s.air < summarise('dry', kneaded('dry'), 2).air * 0.75, 'kneading gets the air out');
});

test('nobody is stuck: whoever only kneads gets on by what the conductors do', () => {
  const r = second('masseur', 1, 90 * 60);
  assert.ok(r.best >= 250 && r.bought.length >= 8, `${r.best}, ${r.bought.length}`);
  const last = r.records.at(-1)!;
  assert.ok(last.at > 45 * 60, `no record since ${last.at / 60}`);
});
