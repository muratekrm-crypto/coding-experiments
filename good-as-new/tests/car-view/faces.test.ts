/** Which face a part shows: one of its own where it has more than one, and whatever is added on top of that. */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, it } from 'node:test';
import { gunzipSync } from 'node:zlib';
import type { PartState } from '../../src/sim/index.ts';
import { NOT_YET, faceOf, facesOf, faceWhen, shows } from '../../src/world/car/faces.ts';

const part = (numbers: Partial<PartState> = {}): PartState => ({ wear: 0, damage: 0, dirt: 0, adjust: 0, patch: null, ...numbers }) as PartState;
const seen = (has: readonly string[], numbers: Partial<PartState> = {}): string[] => has.filter((face) => shows(face, new Set(has), part(numbers)));

describe('the faces of a part', () => {
  it('a part that is good shows its good one, and only that', () => {
    assert.deepEqual(seen(['new', 'worn', 'broken']), ['new']);
    assert.deepEqual(seen(['new', 'sooty', 'oily', 'white', 'worn']), ['new']);
  });

  it('a gasket shows the way through it that was burnt, and only one face at a time', () => {
    const gasket = ['new', 'port1', 'port4', 'coppered'];
    assert.deepEqual(seen(gasket, { damage: 0.6, adjust: 1 }), ['port1']);
    assert.deepEqual(seen(gasket, { damage: 0.6, adjust: 4 }), ['port4']);
  });

  it('what is broken shows that before it shows what is worn', () => {
    const has = ['new', 'worn', 'broken'];
    assert.deepEqual(seen(has, { wear: 0.9 }), ['worn']);
    assert.deepEqual(seen(has, { wear: 0.9, damage: 0.8 }), ['broken']);
    // One without a broken face wears what it has.
    assert.deepEqual(seen(['new', 'worn'], { damage: 0.8 }), ['worn']);
  });

  it('where there is no good face, faces come on top of what hangs there anyway', () => {
    assert.deepEqual(seen(['broken', 'corroded']), []);
    assert.deepEqual(seen(['broken', 'corroded'], { dirt: 0.9 }), ['corroded']);
    assert.deepEqual(seen(['broken', 'corroded'], { dirt: 0.9, damage: 0.8 }), ['broken', 'corroded']);
  });

  it('one that was asked for by name shows that, whatever the car says', () => {
    const forced = new Map([['plug_2', 'oily']]);
    const has = new Set(['new', 'sooty', 'oily']);
    const car = { parts: { plug_2: part({ dirt: 0.9 }) } } as never;
    assert.equal(faceWhen('plug_2', 'oily', has)(car, forced), true);
    assert.equal(faceWhen('plug_2', 'sooty', has)(car, forced), false);
    forced.clear();
    assert.equal(faceWhen('plug_2', 'sooty', has)(car, forced), true);
  });

  it('what a model has a face for is known by the number that shows it', () => {
    assert.deepEqual([...facesOf(['new', 'worn', 'clogged'])], ['wear', 'dirt']);
    assert.deepEqual([...facesOf(['port1', 'port4', 'nest', ''])], ['damage']);
  });

  it('every face a model brings is known here, or is on the list of those that wait for a rule', () => {
    const packs = 'public/assets/packs';
    const faces = new Set<string>();
    for (const file of readdirSync(packs).filter((name) => name.endsWith('.wasm'))) {
      // A pack is a valid empty module with everything behind it, zipped.
      const bytes = readFileSync(`${packs}/${file}`);
      const at = bytes.indexOf(Buffer.from([0x1f, 0x8b, 0x08]));
      if (at < 0) continue;
      let text = '';
      try {
        text = gunzipSync(bytes.subarray(at)).toString('latin1');
      } catch {
        continue;
      }
      for (const [, face] of text.matchAll(/"is:([a-z0-9]+)(?::[^"]*)?"/g)) faces.add(face!);
    }
    assert.ok(faces.size > 8, `only ${faces.size} faces found: ${[...faces].join(', ')}`);
    const silent = [...faces].filter((face) => face !== 'new' && !(NOT_YET as readonly string[]).includes(face)
      && ![{ wear: 0.9 }, { damage: 0.8 }, { damage: 0.8, adjust: 1 }, { damage: 0.8, adjust: 4 }, { damage: 1 }, { dirt: 0.9 }, { patch: { material: 'solder' } as never }]
        .some((numbers) => shows(face, new Set(['new', face]), part(numbers))));
    assert.deepEqual(silent, [], 'nothing ever brings these out');
  });

  it('the name of a face is what stands before the second colon', () => {
    assert.equal(faceOf('is:sooty:plug_1'), 'sooty');
    assert.equal(faceOf('slot:plug_1'), '');
  });
});
