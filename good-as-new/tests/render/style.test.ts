/** Packs are built from docs/style.md, the renderer reads its own tables. Both have to say the same. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CRAFTS } from '../../src/world/looks/crafts.ts';
import { CRAFT_NAMES, GLOWS, STAYS_CLEAN, STROKES } from '../../src/world/render/craft.ts';
import { COLOUR_NAMES, FIRST_SLOT, PALETTE, SLOTS, SLOT_DEFAULTS, colourIndex, linear } from '../../src/world/render/palette.ts';

const style = readFileSync(new URL('../../docs/style.md', import.meta.url), 'utf8');
const section = (number: number) => style.split(/^## /m).find((part) => part.startsWith(`${number}. `)) ?? '';

test('the craft materials have the names and numbers of the style guide', () => {
  const rows = [...section(2).matchAll(/^\| (\d+) \| `(\w+)` \|[^|]*\| ([ ✓]*) ?\|/gm)];
  assert.equal(rows.length, 32);
  for (const [, index, name, metal] of rows) {
    assert.equal(CRAFT_NAMES[Number(index)], name);
    assert.equal(CRAFTS[name as keyof typeof CRAFTS].metal > 0, metal?.includes('✓'), `${name} is metal in one of the two only`);
  }
  assert.match(section(2), new RegExp(`${GLOWS} = glows, ${STAYS_CLEAN} = never gets dirty, ${STROKES} = shows brush strokes`));
});

test('the palette has the names, values and order of the style guide', () => {
  const wanted = new Map([...section(3).matchAll(/`(\w+)` ([0-9A-F]{6})/g)].map(([, name, hex]) => [name as string, hex as string]));
  // One colour is named the other way round, in the sentence about its car.
  for (const [, hex, name] of section(3).matchAll(/`([0-9A-F]{6})` \(`(\w+)`\)/g)) wanted.set(name as string, hex as string);
  assert.deepEqual([...COLOUR_NAMES], [...wanted.keys()]);
  for (const name of COLOUR_NAMES) assert.equal(PALETTE[name], wanted.get(name), name);
  assert.ok(COLOUR_NAMES.length < FIRST_SLOT, 'colours have run into the slots');
});

test('slots have the numbers 240 to 247', () => {
  assert.match(section(3), new RegExp(SLOTS.join(', ')));
  assert.equal(colourIndex('paint_a'), 240);
  assert.equal(colourIndex('extra'), 247);
  for (const slot of SLOTS) assert.ok(SLOT_DEFAULTS[slot] in PALETTE);
});

test('an unknown colour says so instead of being black', () => {
  assert.throws(() => colourIndex('mauve' as 'red'), /no colour "mauve"/);
  assert.throws(() => linear('#12345'), /not a colour/);
});

test('every craft lies on something and has a picture', () => {
  const pictures = JSON.parse(readFileSync(new URL('../../public/assets/tex/craft/craft.json', import.meta.url), 'utf8')) as { pictures: Record<string, unknown> };
  for (const name of CRAFT_NAMES) {
    const { picture, under, rough } = CRAFTS[name];
    assert.ok(picture in pictures.pictures, `${name} wants the picture "${picture}"`);
    assert.ok(under === null || (CRAFT_NAMES.includes(under[0]) && under[1] in PALETTE), name);
    assert.ok(rough[0] >= 0 && rough[1] <= 1 && rough[0] <= rough[1], name);
  }
});
