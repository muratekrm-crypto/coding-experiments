/** A hand on the chain means one thing in the morning and another in the evening. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import type { Shop } from '../../src/world/scenes/shop.ts';
import { Yours } from '../../src/world/scenes/cast/yours.ts';

function hand(stage: 'shut' | 'open', goal: number) {
  const shop = {
    chain: { goal }, cars: { bay: null }, game: { state: { days: { stage }, jobs: [] } },
    player: { rig: { eye: new Vector3(1.7, 1.6, 3), dock: null, look: { yaw: 0, pitch: 0 } } },
  };
  const yours = new Yours(shop as unknown as Shop);
  yours.begins(null);
  const pulls = (to: number): number => {
    let said = 0;
    const from = shop.chain.goal;
    for (let i = 1; i <= 20; i++) {
      shop.chain.goal = from + ((to - from) * i) / 20;
      said += yours.step(1 / 60, new Map()).filter(({ type }) => type === 'you.pulls').length;
    }
    return said;
  };
  return { shop, pulls };
}

test('three pulls, and it is so far up that the day begins', () => {
  assert.equal(hand('shut', 0).pulls(0.72), 3);
});

test('the last bit of the way up is not a hand that wants to shut', () => {
  const { pulls } = hand('open', 0.6);
  assert.equal(pulls(1), 0);
  assert.ok(pulls(0.7) >= 1, 'but down it is');
});
