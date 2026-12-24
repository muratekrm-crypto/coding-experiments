/** A story can be put down in the middle of any word and picked up again, and then it is the same story. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { slice } from '../../src/content/story/index.ts';
import type { Told } from '../../src/content/words/index.ts';
import { Director } from '../../src/story/index.ts';
import { HIDDEN } from '../../src/story/visible.ts';
import { plays, TEMPERS, wanders } from '../../tools/story/players.ts';
import { Stage } from '../../tools/story/stage.ts';

type Loose = { director: Director };
const seen = (stage: Stage): string[] => stage.log.map(({ at, beat }) => `${at} ${JSON.stringify(beat)}`);

/** Whether a quarrel was settled both of them know, and the words may ask. Everything else is nobody's business. */
const SECRET: ReadonlySet<string> = new Set(HIDDEN.filter((key) => key !== 'outcome'));

/** Throws as soon as anybody looks behind anything. */
function honest<T extends object>(value: T, path = 'state'): T {
  return new Proxy(value, {
    get(it, key) {
      const one: unknown = Reflect.get(it, key);
      if (typeof key === 'symbol') return one;
      if (SECRET.has(key)) throw new Error(`Somebody looks at ${path}.${key}`);
      return typeof one === 'object' && one !== null ? honest(one, `${path}.${key}`) : one;
    },
  });
}

describe('a story that is saved', () => {
  it('is the same with a save and a load after every line, a handshake included', () => {
    for (const seed of [5]) {
      const text = (stage: Stage): string => stage.shop.transcript();
      const once = wanders(new Stage(seed), 60, seed);
      const often = wanders(new Stage(seed), 60, seed, (stage) => Stage.load(stage.save()));
      assert.equal(text(often), text(once));
    }
  });

  it('is the same with a save and a load four times a second, in the middle of a sentence too', () => {
    const whole = new Stage(3);
    plays(TEMPERS.crooked, 3, undefined, whole);
    const broken = new Stage(3);
    let speaking = 0;
    broken.onBeat = () => {
      const { director, game, shop } = broken;
      if (director.story.mouth.now !== null) speaking++;
      (broken as Loose).director = new Director(game, slice, shop.bench.book.told as Told, director.save());
    };
    plays(TEMPERS.crooked, 3, undefined, broken);
    assert.ok(speaking > 500);
    assert.deepEqual(seen(broken), seen(whole));
  });

  it('greets whoever comes back with what one says to somebody who has been away for a minute, and with nothing twice', () => {
    const stage = new Stage(3);
    stage.begin();
    for (const line of ['pull the chain', 'pull the chain', 'pull the chain', 'wait']) stage.do(line);
    const before = new Set(stage.log.flatMap(({ beat }) => (beat.type === 'line' ? beat.bubbles : [])));
    const later = Stage.load(stage.save());
    const people = later.director.people.map(({ who, at }) => `${who} ${at}`);
    assert.deepEqual(people, stage.director.people.map(({ who, at }) => `${who} ${at}`));
    later.wakes();
    const said = later.log.flatMap(({ beat }) => (beat.type === 'line' ? beat.bubbles : []));
    assert.ok(said.length > 0);
    for (const one of said) assert.ok(!before.has(one), one);
  });

  it('is told by people who only know what one can know', () => {
    const stage = new Stage(4);
    const { game, shop, director } = stage;
    const peeks = { content: game.content, get state() { return honest(game.state); } };
    (stage as Loose).director = new Director(peeks, slice, shop.bench.book.told as Told, director.save());
    assert.ok(plays(TEMPERS.careless, 4, undefined, stage).ended);
  });
});
