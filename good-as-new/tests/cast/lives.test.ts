/** Whole slices, lived by three tempers, with a body for everybody in them. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { plays, TEMPERS } from '../../tools/story/players.ts';
import { Stage } from '../../tools/story/stage.ts';
import { Watch } from './watch.ts';

for (const [temper, seed] of [['honest', 1], ['crooked', 2], ['careless', 3]] as const) {
  test(`${temper} people live through it, and nobody slides, sinks, stands in anything, or waits for ever`, async () => {
    const stage = new Stage(seed);
    const watch = await Watch.on(stage);
    const { ended } = plays(TEMPERS[temper], seed, () => {}, stage);
    assert.ok(ended, 'it comes to its end');
    assert.ok(watch.poses > 8000, `only ${watch.poses} poses`);
    assert.ok(watch.did.size > 60, `they only do ${watch.did.size} different things`);
    assert.deepEqual(watch.report(), []);
  });
}
