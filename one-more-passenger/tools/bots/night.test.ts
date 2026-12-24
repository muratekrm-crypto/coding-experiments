import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NIGHT } from '../../src/core/index.ts';
import { nightRun } from './night.ts';

test('five different nights: the average player gets through each of them, always with something to do, and no two are alike', () => {
  const nights = [1, 2, 3, 4, 5].map((n) => nightRun('average', n));
  for (const r of nights) {
    assert.ok(r.done && r.seconds >= NIGHT.long && r.seconds < NIGHT.long + NIGHT.grace + 20, `night ${r.night}: ${r.seconds} s`);
    assert.ok(r.trips >= 6 && r.trips <= 20, `night ${r.night}: ${r.trips} trips`);
    assert.ok(r.home > 80_000 && r.score > 100_000 && r.giants >= 12 && r.met.length >= 2 && r.bought >= 8, `night ${r.night}: ${r.home}, ${r.score}, ${r.giants}, ${r.met.length}, ${r.bought}`);
    assert.ok(Math.max(...r.stops.map((s) => s.seconds)) < 170, `night ${r.night}: ${JSON.stringify(r.stops.map((s) => [s.rules, Math.round(s.seconds)]))}`);
    assert.ok(new Set(r.stops.map((s) => s.rules)).size >= 6);
  }
  assert.equal(new Set(nights.map((r) => JSON.stringify(r.wished.map((w) => w.id + w.n)) + r.stops[0]!.rules)).size, 5);
  const granted = nights.reduce((n, r) => n + r.wishes.filter(Boolean).length, 0);
  assert.ok(granted >= 3 && granted <= 13, `${granted} of 15 wishes`);
});

test('whoever plays well has more of the night; whoever only bangs away gets through it all the same', () => {
  const score = (bot: string): number => {
    const runs = [1, 2, 3, 4, 5].map((n) => nightRun(bot, n));
    assert.ok(runs.every((r) => r.done), bot);
    return runs.reduce((n, r) => n + r.score, 0) / runs.length;
  };
  const [expert, careless] = [score('expert'), score('careless')];
  assert.ok(expert > 1.4 * careless && careless > 60_000, `${expert}, ${careless}`);
});
