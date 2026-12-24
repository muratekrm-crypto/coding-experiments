/** Everybody who drives through this street has a colour that somebody can paint. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { town } from '../../src/content/town.ts';
import { PAINTS, paintOf } from '../../src/world/car/paints.ts';
import { PALETTE } from '../../src/world/render/palette.ts';

const known = (colour: string): boolean => colour in PALETTE || /^#[0-9a-f]{6}$/.test(colour);

test('every car of the town has the paint its owner talks about', () => {
  for (const [id, { colour }] of [...Object.entries(town.cars), ...town.passers.map((one) => [one.name, one] as const)]) {
    assert.ok(colour in PAINTS || colour in PALETTE, `${id}: nobody has mixed "${colour}"`);
    assert.ok(paintOf(colour).every(known), `${id}: ${paintOf(colour).join(', ')}`);
  }
});

test('a colour of the palette stands for itself, and a word nobody knows is cream', () => {
  assert.deepEqual(paintOf('tomato'), ['tomato', 'tomato']);
  assert.deepEqual(paintOf('#102030'), ['#102030', '#102030']);
  assert.deepEqual(paintOf('the one from the brochure'), ['cream', 'cream']);
});
