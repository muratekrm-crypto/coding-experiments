import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { parsePack } from '../../src/world/render/pack.ts';
import { along } from '../../src/world/shop/shutter.ts';
import type { Curtain } from '../../src/world/shop/shutter.ts';

const file = readFileSync(new URL('../../public/assets/packs/shop_building.wasm', import.meta.url));
const pack = await parsePack(new Uint8Array(file));
const curtain = pack.nodes.find(({ name }) => name === 'door:shutter')!.props as unknown as Curtain;
const slats = (up: number) => Array.from({ length: curtain.count + 1 }, (_, i) => along(curtain, i * curtain.slat, up));

describe('the shutter', () => {
  test('every slat has its bone', () => {
    const bones = pack.nodes.filter(({ name }) => name.startsWith('bone:slat_'));
    assert.equal(bones.length, curtain.count);
  });

  test('shut, it stands in its guides from the floor up', () => {
    for (const [y, z] of slats(0).filter(([y]) => y <= curtain.guide)) {
      assert.ok(y >= curtain.foot - 1e-9);
      assert.equal(z, curtain.plane);
    }
    assert.ok(Math.abs(slats(0)[0]![0] - curtain.foot) < 1e-9);
  });

  test('no slat is torn or squeezed on its way up', () => {
    for (let share = 0; share <= 1; share += 0.05) {
      const at = slats(share * curtain.open);
      for (let i = 1; i < at.length; i++) {
        const long = Math.hypot(at[i]![0] - at[i - 1]![0], at[i]![1] - at[i - 1]![1]);
        // On the roll a flat slat is the chord of its piece of the circle, where it leans over a little more than its height.
        assert.ok(long > curtain.slat * 0.8 && long < curtain.slat * 1.2, `slat ${i} is ${(long * 100).toFixed(1)} cm long at ${share.toFixed(2)}`);
      }
    }
  });

  test('open, it lies on the drum and the way is free', () => {
    const [y, z] = curtain.drum;
    const at = slats(curtain.open);
    assert.ok(at[0]![0] > 2.9);
    const wound = at.filter(([height, deep]) => Math.hypot(height - y, deep - z) < curtain.drum[2] + 0.1);
    assert.ok(wound.length > curtain.count / 2);
    for (const [height, deep] of wound) assert.ok(Math.hypot(height - y, deep - z) > curtain.drum[2] - 1e-3, 'nothing goes into the drum');
  });
});
