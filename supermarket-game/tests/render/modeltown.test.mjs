/** The stuffs of the model town: every material is one of them, and has the pictures it asks for. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { materials } from '../../src/data/index';
import { grain, KINDS, kindOf, material } from '../../src/render/look/model/kinds';

const root = join(import.meta.dirname, '../..');
const { all } = materials;
const solid = all.filter(({ opacity }) => opacity === undefined);

describe('the stuffs of the model town', () => {
  it('fit into the field for opacity without looking like something solid', () => {
    const numbers = Object.values(KINDS);
    expect(new Set(numbers).size).toBe(numbers.length);
    expect(Math.min(...numbers)).toBeGreaterThan(0);
    expect(Math.max(...numbers)).toBeLessThan(15);
    for (const spec of solid) expect(material(spec).opacity).toBe(KINDS[kindOf(spec)] / 16);
  });

  it('leave glass and light alone', () => {
    for (const spec of all) {
      const made = material(spec);
      if (spec.opacity !== undefined) expect(made).toEqual(spec);
      expect([made.number, made.ink, made.second, made.glow, made.grain]).toEqual([spec.number, spec.ink, spec.second, spec.glow, spec.grain]);
    }
  });

  it('tell heads, cloth, wood, foil and print apart', () => {
    const found = new Set(solid.map((spec) => kindOf(spec)));
    expect(Object.keys(KINDS).filter((kind) => !found.has(kind))).toEqual([]);
  });

  it('have a picture for every grain they draw anew, and there are no others', () => {
    const folder = join(root, 'public', grain.folder);
    expect(readdirSync(folder).toSorted()).toEqual(grain.layers.map((name) => `${name}.webp`).toSorted());
    const { grains } = JSON.parse(readFileSync(join(root, 'src/data/specs/materials.json'), 'utf8'));
    expect(grain.layers.filter((name) => !grains.includes(name))).toEqual([]);
    expect(existsSync(join(root, 'art/textures/model/build.py'))).toBe(true);
  });
});
