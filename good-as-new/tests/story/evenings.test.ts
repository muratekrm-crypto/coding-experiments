/** The whole slice, from the dark to the last pull at the chain, by people who know what they are doing and people who don't care. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Stage } from '../../tools/story/stage.ts';
import { plays, sits, TEMPERS, turnsRound } from '../../tools/story/players.ts';
import { Watch } from './watch.ts';

const games = Object.entries({
  honest: (stage: Stage, seed: number) => plays(TEMPERS.honest, seed, undefined, stage).ended,
  crooked: (stage: Stage, seed: number) => plays(TEMPERS.crooked, seed, undefined, stage).ended,
  careless: (stage: Stage, seed: number) => plays(TEMPERS.careless, seed, undefined, stage).ended,
  backwards: (stage: Stage) => turnsRound(stage).over,
  'doing nothing': (stage: Stage) => sits(stage).over,
});

describe('a player who plays', () => {
  for (const [how, play] of games) for (const seed of how === 'backwards' ? [1, 2] : [4]) {
    it(`${how}, seed ${seed}, gets to the end, and nobody is in anybody's way`, () => {
      const watch = new Watch();
      assert.ok(play(watch.on(new Stage(seed)), seed));
      assert.deepEqual([...watch.wrong], []);
    });
  }
});
