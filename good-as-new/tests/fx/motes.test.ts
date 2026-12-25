/** Dust in the light: it hangs there, and whoever walks through it moves it. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { DAYLIGHT } from '../../src/world/render/daylight.ts';
import { Motes } from '../../src/world/fx/motes.ts';
import type { Cloud, Tuft } from '../../src/world/fx/cloud.ts';

const made = (): Motes => {
  const motes = new Motes({ left: -1.9, right: 1.5, bottom: 0, top: 3, z: 5.2 } as never, { on: false } as never, 80);
  motes.light = Object.values(DAYLIGHT)[0]!;
  return motes;
};
const where = (motes: Motes): Vector3[] => {
  const all: Vector3[] = [];
  motes.lay({ add: ({ x, y, z }: Tuft) => { all.push(new Vector3(x, y, z)); } } as unknown as Cloud);
  return all;
};
const moved = (a: Vector3[], b: Vector3[]): number => {
  const by = a.map((one, i) => (b[i] === undefined ? 0 : one.distanceTo(b[i]!))).sort((x, y) => x - y);
  return by[by.length >> 1] ?? 0;
};

test('dust that nobody stirs hardly moves, and a push sends it off', () => {
  const [still, stirred] = [made(), made()];
  for (const one of [still, stirred]) for (let i = 0; i < 60; i++) one.pass(1 / 60);
  const [a, b] = [where(still), where(stirred)];
  assert.ok(a.length > 10, 'there is none');
  stirred.stir(new Vector3(0, 1, 3), new Vector3(1.5, 0.4, 0), 6);
  for (const one of [still, stirred]) for (let i = 0; i < 30; i++) one.pass(1 / 60);
  assert.ok(moved(b, where(stirred)) > moved(a, where(still)) * 1.5);
});
