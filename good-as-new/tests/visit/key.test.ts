/** The key is the last thing one sees, so one sees it: not a chain, and not twice. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ActId } from '../../src/content/story/acts.ts';
import { ACTS } from '../../src/content/story/acts.ts';
import type { Shop } from '../../src/world/scenes/shop.ts';
import { Key } from '../../src/world/scenes/shop/visit/key.ts';
import type { Other } from '../../src/world/scenes/shop/visit/other.ts';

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
