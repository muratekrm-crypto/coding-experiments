/** Two hundred things that are allowed, in no order anybody would do them in. `GAN_SEEDS` asks for more evenings than these. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Stage } from '../../tools/story/stage.ts';
import { wanders } from '../../tools/story/players.ts';
import { Watch } from './watch.ts';

const SEEDS = Number(process.env['GAN_SEEDS'] ?? 6);

describe('a contrary player', () => {
  it(`gets home every evening, ${SEEDS} times, and everybody has said what they had to say once`, () => {
    const wrong: string[] = [];
    for (let seed = 1; seed <= SEEDS; seed++) {
      const watch = new Watch();
      if (!wanders(watch.on(new Stage(seed)), 200, seed).over) wrong.push(`${seed}: never gets home`);
      wrong.push(...[...watch.wrong].map((one) => `${seed}: ${one}`));
    }
    assert.deepEqual(wrong, []);
  });
});
