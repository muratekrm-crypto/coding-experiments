/** Fog is what still comes through it. Seen from the bay it must not be a white sheet in the door. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DAYLIGHT, dimmed } from '../../src/world/render/daylight.ts';

const { air, sky, outside, exposure } = DAYLIGHT.fog;

test('its white stays below that of paper, from the bay as well as from the street', () => {
  for (const eye of [exposure.inside, exposure.outside]) {
    for (const { strength } of [air, sky.rim, sky.top]) {
      const white = strength * dimmed(eye) * eye;
      assert.ok(white < 1, `${white}`);
    }
  }
});

test('the house opposite keeps a fifth of itself and more, and its roof ends before a lighter sky', () => {
  const kept = Math.exp(-18 * air.density), wall = outside.door.strength * 0.5;
  assert.ok(kept > 0.2 && kept < 0.45, `${kept}`);
  const seen = air.strength + (wall - air.strength) * kept;
  assert.ok(seen < sky.rim.strength * 0.85, `${seen} before ${sky.rim.strength}`);
});
