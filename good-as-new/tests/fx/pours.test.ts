/** What a bottle pours is drawn while it flies, and costs no call when nothing does. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ShaderMaterial, Vector3 } from 'three';
import type { InstancedBufferGeometry } from 'three';
import { Jet } from '../../src/hands/verbs/feel/jet.ts';
import type { Metal } from '../../src/hands/tris.ts';
import type { SceneMaterial } from '../../src/world/render/materials.ts';
import { stand } from './stand.ts';

test('a string is there while it falls, and gone when it has landed', () => {
  const { stage, hung } = stand();
  const jet = new Jet(stage, () => ({ cast: () => null }) as unknown as Metal, new ShaderMaterial() as unknown as SceneMaterial, 'coolant');
  const [mesh] = hung, mouth = new Vector3(0, 1, 0), velocity = new Vector3(0.2, -0.3, 0);
  assert.equal(mesh!.visible, false);
  for (let i = 0; i < 30; i++) {
    jet.step(1 / 60, mouth, velocity, 0.8);
    jet.show();
  }
  assert.equal(mesh!.visible, true);
  assert.ok((mesh!.geometry as InstancedBufferGeometry).instanceCount > 10);
  for (let i = 0; i < 90; i++) {
    jet.step(1 / 60, mouth, velocity, 0);
    jet.show();
  }
  assert.equal(mesh!.visible, false);
});
