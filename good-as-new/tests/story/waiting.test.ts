/** Three people wait for ten minutes, and nobody who watches them finds out how they work. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { stillAt } from '../../src/world/scenes/cast/patience.ts';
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

describe('the first morning', () => {
  /** What else is going on in that moment: nothing, you stand too close, or you have only just come back to the game. */
  for (const also of ['', ', however close you stand', ', and be it the first thing you do']) it(`is over for him when his car has been let go${also}`, () => {
    const [near, back] = [also.includes('close'), also.includes('first')];
    const stage = new Stage(1);
    const { director, game } = stage;
    // Whoever only waits for you has time for something else.
    const tells = (): boolean => director.story.runs.some(({ id, step }) => id === 'first light' && step === (near || back ? 'the key' : 'he tells it'));
    stage.begin();
    // A line of the typed game goes on by itself until there is something to do. Here it stops in the middle.
    const there = new Error('there');
    stage.onBeat = () => {
      if (tells()) throw there;
    };
    assert.throws(() => {
      for (let i = 0; i < 4; i++) stage.do('pull the chain');
      stage.pass(400);
    }, there, 'he tells what it does');
    stage.onBeat = () => {};
    if (near) {
      // Another scene, on top of the one he is in.
      stage.you({ type: 'you.crowds', who: 'hayri' });
      stage.pass(0.5);
      assert.ok(director.story.runs.some(({ id }) => id === 'too close'), 'he minds');
    }
    if (back) {
      stage.you({ type: 'you.wakes' });
      stage.pass(0.5);
      assert.ok(director.story.runs.some(({ id }) => id === 'you are back: sabri'), 'the old man looks up');
    }
    // In the shop all of this is one moment: he is let go, the clock jumps, and the next one is on his way.
    const heard: Parameters<typeof director.hear>[0][number][] = [];
    const pass = stage.pass;
    Object.assign(director, { hear: (events: typeof heard) => heard.push(...events) });
    Object.assign(stage, { pass: () => {} });
    game.dispatch({ type: 'job.hand', job: game.state.jobs[0]!.id, say: 'free' });
    game.tick(1 / 60);
    Object.assign(stage, { pass });
    delete (director as Partial<typeof director>).hear;
    director.hear(heard);
    assert.ok(heard.some(({ type }) => type === 'day.arrives'), 'the next one comes');
    const from = director.story.now;
    // Sabri takes his time, as he does where one sees him.
    while (director.story.bodies['hayri']?.now.does !== 'hayri.gets in' && director.story.now - from < 60) {
      if (back && director.story.now - from < 5) stillAt(director.story, 'sabri', 1);
      stage.pass(0.25);
    }
    assert.ok(director.story.now - from < 20, `he gets in after ${director.story.now - from} s`);
  });
});
