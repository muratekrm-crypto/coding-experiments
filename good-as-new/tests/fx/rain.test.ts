/** Rain is the same few hundred threads, however long it lasts. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { InstancedBufferGeometry } from 'three';
import { Rain } from '../../src/world/weather/rain.ts';
import { stand } from './stand.ts';

const instances = (rain: Rain): number => rain.meshes.reduce((sum, { geometry }) => sum + (geometry as InstancedBufferGeometry).instanceCount, 0);

test('dry weather costs nothing, and a slow computer gets half of a cloudburst', () => {
  const { stage } = stand();
  const rain = new Rain(stage, { edges: [{ from: [-2, 3, 6.6], to: [2, 3, 6.6], thick: 10 }] });
  rain.view(stage.camera, 1 / 60);
  assert.ok(rain.meshes.every(({ visible }) => !visible));
  rain.much = 1;
  rain.view(stage.camera, 1 / 60);
  const all = instances(rain);
  assert.equal(rain.meshes.filter(({ visible }) => visible).length, 2);
  rain.few = true;
  rain.view(stage.camera, 1 / 60);
  assert.ok(Math.abs(instances(rain) - all / 2) <= 1);
});
