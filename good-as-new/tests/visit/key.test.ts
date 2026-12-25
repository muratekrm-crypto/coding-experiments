/** The key is the last thing one sees, so one sees it: not a chain, and not twice. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ActId } from '../../src/content/story/acts.ts';
import { ACTS } from '../../src/content/story/acts.ts';
import { slice } from '../../src/content/days.ts';
import type { Plan } from '../../src/sim/index.ts';
import type { Shop } from '../../src/world/scenes/shop.ts';
import { Key } from '../../src/world/scenes/shop/visit/key.ts';
import type { Other } from '../../src/world/scenes/shop/visit/other.ts';
import { Stage } from '../../tools/story/stage.ts';
import { Bare } from '../cast/bare.ts';

function evening() {
  const chain = { held: false };
  const seen = { does: 'sabri.sits' as ActId | null, times: 0 };
  const other = { does: () => seen.does, face: () => () => null, glance: { brings() { seen.times++; } } };
  return { chain, seen, key: new Key({ chain } as unknown as Shop, other as unknown as Other) };
}

for (const act of ['sabri.gives key', 'sabri.hangs key', 'sabri.takes down key'] as const) {
  test(`${act}: one looks at him from the moment he sets out, once`, () => {
    assert.ok(act in ACTS, 'there is such a thing');
    const { seen, key } = evening();
    key.step();
    assert.equal(seen.times, 0);
    seen.does = act;
    for (let i = 0; i < 9; i++) key.step();
    assert.equal(seen.times, 1);
  });
}

test('but nobody has their head turned while they hang on the chain', () => {
  const { chain, seen, key } = evening();
  [chain.held, seen.does] = [true, 'sabri.gives key'];
  key.step();
  assert.equal(seen.times, 0);
  chain.held = false;
  key.step();
  assert.equal(seen.times, 1);
});

test('and what he says about it he says with the key in his hand, not on the way to you', async () => {
  const plan: Plan = { ...slice, days: [{ on: 1, room: 0, scenes: [], visits: [] }, { ...slice.days[1]!, room: 0, scenes: [], visits: [] }] };
  const stage = new Stage(1, undefined, plan);
  const bare = await Bare.on(stage);
  stage.begin();
  for (let i = 0; stage.game.state.days.number < 2; i++) stage.do(i < 3 || i % 2 === 0 ? 'pull the chain' : 'wait');
  [bare.stays] = [[-1.9, -3]];
  stage.pass(15);
  stage.you({ type: 'you.pulls' });
  const speaks: string[] = [];
  for (let i = 0; i < 120 && !speaks.includes('rests'); i++) {
    stage.pass(0.25);
    const now = bare.troupe.all.get('sabri')?.plays.now;
    if (now?.asked?.does === 'sabri.gives key' && (now.stage === 'rests' || now.says?.since === now.asked.since)) speaks.push(now.stage);
  }
  assert.ok(speaks.length > 8, 'he gives it to you, and says something');
  assert.deepEqual([...new Set(speaks)], ['does', 'rests'], 'nothing of it on the way');
});
