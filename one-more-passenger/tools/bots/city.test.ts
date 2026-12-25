import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DISTRICTS } from '../../src/core/data/act4.ts';
import { pay } from './pay.ts';
import { evening, run, type Run } from './run.ts';
import { summarise } from './summary.ts';

// Act IV by itself, from saves of evenings that got there. All the odd ones are for `report.mjs`: a game of theirs takes ten seconds.

const fourth = (bot: string, seed: number, most?: number): Run => run(bot, seed, 4, most, evening(4, seed));

test('Act IV takes as long as the design says: something new every few minutes, districts of different lengths, and a million at the end', () => {
  // Medians of three, as the targets are: a single game has its own luck with the order of the districts.
  const runs = [1, 2, 3].map((seed) => fourth('average', seed));
  const s = summarise('average', runs, 4);
  assert.deepEqual([s.done, s.best, s.districts.length], [3, 1_000_000, 10]);
  assert.ok(s.minutes >= 54 && s.minutes <= 72, `${s.minutes}`);
  assert.ok(s.stale < 8 && s.dry < 8 && s.trip >= 25 && s.trip <= 60, `${s.stale}, ${s.dry}, ${s.trip}`);
  assert.ok(s.purchases >= 24 && s.wall >= 1 && s.order.length >= 15, `${s.purchases}, ${s.wall}, ${s.order.length}`);
  const minutes = s.districts.map((d) => d.minutes).sort((a, b) => a - b);
  assert.ok(minutes[0]! < 5 && minutes[9]! > 7 && minutes[9]! < 14, minutes.join());
  assert.ok(s.jams >= 5 && s.jams <= 16, `${s.jams} jams`);
});

test('whoever understands the districts faster is ahead; whoever never does gets on all the same', () => {
  // The first half hour will do: the whole of it is for the report.
  const [expert, stubborn] = [fourth('expert', 1, 1500), fourth('stubborn', 1, 1500)];
  assert.ok(expert.best > 1.15 * stubborn.best && stubborn.best > 180_000 && stubborn.best < 400_000, `${expert.best}, ${stubborn.best}`);
  assert.ok(stubborn.trips.length > 20 && stubborn.districts.length >= 3);
});

test('in every district its own rule pays best by far, the shove that everybody knows is all right, and hammering is the worst', () => {
  for (const { id } of DISTRICTS) {
    const [mash, timed, rule] = ['mash', 'timed', 'rule'].map((hand) => (pay(hand, id, 1, 100) + pay(hand, id, 2, 100)) / 2) as [number, number, number];
    const all = `${id}: ${[mash, timed, rule].map(Math.round).join(', ')}`;
    // Two short games are no more than a sample: `report.mjs --pay all` has the numbers.
    assert.ok(rule > 1.2 * timed && rule > 1.3 * mash && mash < 1.15 * timed, all);
  }
});
