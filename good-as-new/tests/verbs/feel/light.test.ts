/** What lies on the wings costs little where there are few triangles to spend, and what isn't there costs nothing. */
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { InstancedBufferGeometry, InstancedMesh, Mesh } from 'three';
import type { Object3D } from 'three';
import type { QualityName } from '../../../src/world/render/quality.ts';
import { sparing } from '../../../src/world/fx/sparse.ts';
import { arrived, lab } from './lab.ts';
import type { Lab } from './lab.ts';

let l: Lab;
before(async () => {
  await sparing;
  // Cold: water jumps about on a hot pipe for a long time.
  l = await lab({ game: arrived(null) });
});

/** Triangles of everything one sees there that is neither the car nor a hand. */
function drawn(): { all: number; swarms: number } {
  const sum = { all: 0, swarms: 0 };
  const count = (object: Object3D): void => {
    if (!object.visible || object === l.view.root || object.name.startsWith('keklik') || object.name.includes('hand')) return;
    if (object instanceof Mesh) {
      const { index, drawRange } = object.geometry;
      const own = Math.min(index?.count ?? object.geometry.getAttribute('position')?.count ?? 0, drawRange.count) / 3;
      const { geometry } = object;
      const many = object instanceof InstancedMesh ? object.count : geometry instanceof InstancedBufferGeometry ? geometry.instanceCount : null;
      sum.all += own * (many ?? 1);
      if (many !== null) sum.swarms += own * many;
    }
    object.children.forEach(count);
  };
  count(l.scene);
  return sum;
}
const at = (quality: QualityName): number => {
  Object.assign(l.stage, { quality });
  l.step(0.1);
  return drawn().all;
};

test('dish, cloth, bottles and tea are light in the simplest quality, and whole again in the best', () => {
  const [high, low, again] = [at('high'), at('low'), at('high')];
  assert.ok(low < 10_000, `${low} triangles`);
  assert.ok(low < high / 2, `${low} of ${high}`);
  assert.equal(again, high);
});

test('drops are drawn while they fly, and only then', () => {
  assert.equal(drawn().swarms, 0);
  l.go('water_bottle');
  l.browser.down();
  l.frame();
  l.browser.up();
  l.step(0.8);
  l.go('on:manifold');
  l.browser.down();
  let most = 0;
  for (let t = 0; t < 1.5; t += 1 / 60) {
    l.frame();
    most = Math.max(most, drawn().swarms);
  }
  assert.ok(most > 0, 'something falls');
  l.browser.up();
  l.step(1.5);
  assert.equal(drawn().swarms, 0, 'and then it has fallen, and an upright bottle drips no more');
});
