/** Three people wait for ten minutes, and nobody who watches them finds out how they work. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { plays, TEMPERS } from '../../tools/story/players.ts';
import { Stage } from '../../tools/story/stage.ts';

const TEN = 600;

/** The moment somebody's car is in the pit, kept. */
function when(who: string, seed: number): Stage {
  let kept: string | null = null;
  const stop = new Error('that is enough');
  try {
    plays(TEMPERS.careless, seed, (stage) => {
      if (stage.director.facts.owner !== who) return;
      kept = stage.save();
      throw stop;
    });
  } catch (error) {
    if (error !== stop) throw error;
  }
  return Stage.load(kept!);
}

describe('ten minutes of waiting', () => {
  for (const who of ['hayri', 'fikret']) for (const seed of [1, 2, 3, 4]) {
    it(`${who} and Sabri Usta, seed ${seed}`, () => {
      const stage = when(who, seed);
      const from = stage.log.length;
      const began = stage.director.story.now;
      stage.pass(TEN);
      for (const one of [who, 'sabri']) {
        const did = stage.log.slice(from).flatMap(({ beat }) => (beat.type === 'act' && beat.who === one && !beat.does.endsWith('.says') ? [beat] : []));
        const names = did.map(({ does }) => does);
        assert.ok(new Set(names).size >= 8, `${one} knows only ${[...new Set(names)].join(', ')}`);
        const pairs = new Set<string>();
        names.forEach((name, i) => {
          assert.notEqual(name, names[i - 1], `${one} does ${name} twice running`);
          if (i < 2) return;
          const three = names.slice(i - 2, i + 1).join(', ');
          assert.ok(!pairs.has(three), `${one}, again: ${three}`);
          pairs.add(three);
        });
        // Neither a statue nor a clown.
        const gaps = did.map(({ at }, i) => at - (did[i - 1]?.at ?? began));
        assert.ok(Math.max(...gaps) < 90, `${one} does nothing for ${Math.max(...gaps)} seconds, up to ${did[gaps.indexOf(Math.max(...gaps))]!.at - began}`);
        assert.ok(did.length <= 50, `${one} does ${did.length} things`);
      }
    });
  }

  it('costs less than a second of one core an hour', () => {
    const cost = Math.min(...[1, 2, 3].map((seed) => {
      const stage = new Stage(seed);
      stage.begin();
      for (const line of ['pull the chain', 'pull the chain', 'pull the chain', 'wait']) stage.do(line);
      const { user } = process.cpuUsage();
      for (let beat = 0; beat < 3600 * 4; beat++) {
        stage.director.tick(0.25, null);
        stage.director.drain();
      }
      return (process.cpuUsage().user - user) / 1000;
    }));
    assert.ok(cost < 1000, `${cost} ms`);
  });
});
