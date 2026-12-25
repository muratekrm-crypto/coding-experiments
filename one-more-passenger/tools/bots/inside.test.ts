import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evening, run, type Run } from './run.ts';
import { summarise } from './summary.ts';

// Act III by itself, from saves of evenings that got there. A file of its own, so that it runs beside the other acts.

const third = (bot: string, seed: number, most?: number): Run => run(bot, seed, 3, most, evening(3, seed));

test('Act III takes as long as the design says; whoever dives is faster, and dives again and again', () => {
  const [average, expert, dry] = [[1, 2].map((s) => third('average', s)), [third('expert', 1)], [1, 2].map((s) => third('landlubber', s))] as const;
  const minutes = (runs: readonly Run[]): number => {
    assert.ok(runs.every((r) => r.done), 'somebody does not get to the end');
    return runs.reduce((n, r) => n + r.seconds, 0) / runs.length / 60;
  };
  const all = [average, expert, dry].map(minutes) as [number, number, number];
  assert.ok(all[0] >= 42 && all[0] <= 70 && all[1] >= 28 && all[1] < 0.85 * all[0] && all[2] > all[0] && all[2] < 90, all.join());
  const s = summarise('average', average, 3);
  assert.ok(s.trip >= 55 && s.trip <= 150 && s.dives >= 1 && s.loads >= 1.4, `${s.trip}, ${s.dives}, ${s.loads}`);
  assert.ok(s.tricks.lifts >= 6 && s.tricks.doubles >= 1 && s.tricks.express + s.tricks.rings >= 1, `the tricks: ${s.tricks.lifts}, ${s.tricks.doubles}, ${s.tricks.express}, ${s.tricks.rings}`);
  assert.ok(s.packed.seconds >= 12 && s.packed.seconds <= 32 && s.packed.cram > 2, JSON.stringify(s.packed));
  assert.ok(s.dry < 6.7 && s.tripsPerPart < 3 && s.choice >= 2, `${s.dry}, ${s.tripsPerPart}, ${s.choice}`);
});

test('nobody is stuck: not whoever never comes out, nor whoever never pulls the cord', () => {
  for (const bot of ['mole', 'burster']) {
    const r = third(bot, 1, 40 * 60);
    assert.ok(r.best >= 4000 && r.bought.length >= 8, `${bot}: ${r.best}, ${r.bought.length}`);
  }
});
