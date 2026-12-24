/** What the look tells the shaders: which kind of surface each material is. How it looks is for eyes. */
import { describe, expect, it } from 'vitest';
import { materials } from '../../src/data/index';
import { KIND, material } from '../../src/render/look/kinds';

describe('the kinds of the look', () => {
  it('can be read back from a material, and leave its metal as it was', () => {
    for (const spec of materials.all) {
      const told = material(spec);
      // The way solid.ts reads it.
      const kind = Math.floor(told.metal * 0.5 + 0.01) * 2;
      expect([0, ...Object.values(KIND)], spec.id).toContain(kind);
      expect(told.metal - kind, spec.id).toBeCloseTo(spec.metal, 9);
    }
  });

  it('find every kind among the materials of the game', () => {
    const found = new Set(materials.all.map((spec) => Math.floor(material(spec).metal * 0.5 + 0.01) * 2));
    for (const [name, kind] of Object.entries(KIND)) expect(found.has(kind), name).toBe(true);
  });

  it('leave painted wood its chips, which the socket knows by their coat', () => {
    const painted = materials.all.filter(({ id }) => id.startsWith('wood_paint'));
    expect(painted.length).toBeGreaterThan(0);
    for (const spec of painted) {
      expect(material(spec).coat, spec.id).toBeGreaterThan(0.05);
      expect(material(spec).coat, spec.id).toBeLessThan(0.5);
    }
  });
});
