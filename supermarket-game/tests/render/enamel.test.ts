/** What the look "Enamel" tells the shader: its hours, and which kind of surface each material is. How it looks is for eyes. */
import { describe, expect, it } from 'vitest';
import { materials } from '../../src/data/index';
import { hours } from '../../src/render/look/enamel/hours';
import { KIND, material } from '../../src/render/look/enamel/kinds';
import { createHours, emptyHour, type HourNow } from '../../src/render/look/hours';

const at = createHours(hours);
const numbers = (now: HourNow) => [now.indoors, now.outdoors, now.lamps, now.stars, ...now.sun.toArray(), ...now.zenith.toArray(), ...now.horizon.toArray(), ...now.street.toArray()];

describe('the hours of Enamel', () => {
  it('have no jumps: a minute changes little', () => {
    let before = numbers(at(5, emptyHour()));
    for (let hour = 5 + 1 / 60; hour <= 23; hour += 1 / 60) {
      const now = numbers(at(hour, emptyHour()));
      now.forEach((value, k) => expect(Math.abs(value - before[k]!)).toBeLessThan(0.12));
      before = now;
    }
  });

  it('let the sun wander from the right to the left while the shop is open, and never climb', () => {
    let turn = Infinity;
    for (let hour = 7; hour <= 19; hour += 0.25) {
      const { sunward } = at(hour, emptyHour());
      const now = Math.atan2(sunward.x, sunward.z);
      expect(now).toBeLessThan(turn);
      turn = now;
      expect(sunward.y).toBeGreaterThan(0);
      expect(Math.asin(sunward.y)).toBeLessThan((26 * Math.PI) / 180);
    }
  });
});

describe('the kinds of Enamel', () => {
  it('can be read back from a material, and leave its metal as it was', () => {
    for (const spec of materials.all) {
      const told = material(spec);
      // The way shade.ts reads it.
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
