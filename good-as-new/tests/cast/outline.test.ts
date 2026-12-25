import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Ray, Vector3 } from 'three';
import { Things } from '../../src/world/shop/things.ts';
import { Outline } from '../../src/world/scenes/cast/outline.ts';

/** Sabri beside the wing, bent over the engine, and somebody next to him who looks at both. */
const FEET = new Vector3(1.1, 0, -0.5);
const FACE = new Vector3(1.0, 1.35, -0.95);
const EYE = new Vector3(1.68, 1.6, -1.28);

const under = (at: Vector3): string | undefined => {
  const [things, outline] = [new Things(), new Outline()];
  outline.follow(FEET, FACE);
  things.add({ name: 'sabri', box: outline.box, on: outline.on, reach: 2.8, use: () => {} });
  return things.under(new Ray(EYE.clone(), at.clone().sub(EYE).normalize()))?.name;
};

test('whoever looks somebody in the face means him, and his chest too', () => {
  assert.equal(under(FACE), 'sabri');
  assert.equal(under(FEET.clone().lerp(FACE, 0.6)), 'sabri');
});

test('a click past the head of somebody who bends over the engine is meant for the engine', () => {
  assert.equal(under(new Vector3(0.6, 1.5, -1.25)), undefined);
  assert.equal(under(new Vector3(0.2, 0.9, -1.1)), undefined);
});
