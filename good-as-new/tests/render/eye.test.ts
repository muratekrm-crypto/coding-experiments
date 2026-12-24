import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BufferAttribute, BufferGeometry, MeshBasicMaterial, Vector3 } from 'three';
import { PUPPET_FILM } from '../../src/world/looks/look.ts';
import { Eye, opened, whitened } from '../../src/world/render/eye.ts';
import type { Rgb } from '../../src/world/render/palette.ts';
import { levelsAt } from '../../src/world/render/place.ts';
import { Thrower } from '../../src/world/render/thrower.ts';

const HABIT = PUPPET_FILM.eye;
const lum = ([r, g, b]: Rgb): number => r * 0.2126 + g * 0.7152 + b * 0.0722;
const LAMP: Rgb = [1.47, 0.92, 0.45];

test('across the room every hour keeps its colour', () => {
  const eye = new Eye();
  eye.look(0, LAMP, 1, 0, HABIT);
  assert.equal(eye.iris, 1);
  eye.white.forEach((gain) => assert.ok(Math.abs(gain - 1) < 1e-9));
});

test('leaning in, lamp light gets whiter, and not white; its brightness stays', () => {
  const gain = whitened(LAMP, HABIT, 1);
  const seen = LAMP.map((c, i) => c * (gain[i] as number)) as unknown as Rgb;
  assert.ok(Math.abs(lum(seen) - lum(LAMP)) < 1e-9);
  assert.ok(seen[2] > LAMP[2] * 1.1 && seen[0] < LAMP[0]);
  assert.ok(seen[0] > seen[2] * 1.5, 'a lamp stays a lamp');
});

test('the iris opens in the dark and closes a little in the light, but never far', () => {
  const { most: [open, close], level } = HABIT;
  assert.ok(opened([level / 2, level / 2, level / 2], 1, HABIT, 1) > 1.15);
  assert.ok(opened([level, level, level], 1, HABIT, 1) - 1 < 1e-9);
  assert.equal(opened([0, 0, 0], 1, HABIT, 1), 2 ** open);
  assert.equal(opened([99, 99, 99], 1, HABIT, 1), 2 ** -close);
});

test('getting used to it takes about half a second, and no time at all after a cut', () => {
  const eye = new Eye();
  const dark: Rgb = [0.02, 0.02, 0.03];
  eye.look(0, dark, 1, 0, HABIT);
  let last = 1;
  for (let t = 0; t < 0.5; t += 1 / 60) {
    eye.look(1 / 60, dark, 1, 1, HABIT);
    assert.ok(eye.iris >= last && eye.iris / last < 1.05, 'softly');
    last = eye.iris;
  }
  const whole = opened(dark, 1, HABIT, 1);
  assert.ok(Math.log2(eye.iris) / Math.log2(whole) > 0.9);
  eye.blink();
  eye.look(0, dark, 1, 1, HABIT);
  assert.equal(eye.iris, whole);
});

test('the light meter reads baked light between its cells', () => {
  // Two cells side by side for each of four components; the root of the level is stored.
  const alpha = Uint8Array.from([0, 255, 255, 255, 0, 0, 51, 51]);
  const levels = (x: number) => levelsAt(alpha, { low: [0, 0, 0], size: [2, 1, 1], cells: [2, 1, 1], reach: [4, 1, 1, 1] }, new Vector3(x, 0, 0));
  assert.deepEqual(levels(2), [4, 1, 0, 0.04000000000000001]);
  assert.equal(levels(1)[0], 1);
  assert.equal(levels(-5)[0], 0);
});

test('a coarse copy throws the shadow where nobody can tell', () => {
  const geometry = () => new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(9), 3));
  const [fine, coarse, coarser] = [geometry(), geometry(), geometry()];
  const thrower = new Thrower((off) => (off < 0.005 ? fine : off < 0.02 ? coarse : coarser), new MeshBasicMaterial());
  thrower.suit('high');
  assert.equal(thrower.geometry, fine);
  thrower.suit('low');
  assert.equal(thrower.geometry, coarse);
});
