// The second order's table (src/content/plates.ts): the half of it the rules go by is the donut's, number for number, and
// the half the eye reads is complete: ten zones and ten kinds with names of their own, and colours that can be parsed.

import { describe, expect, it } from 'vitest';
import { PLATES, PLATE_BAGEL, PLATE_DONUT } from '../../src/content/plates.ts';
import { TOPPINGS } from '../../src/content/toppings.ts';
import { ZONES } from '../../src/content/zones.ts';

const HEX = /^#[0-9A-F]{6}$/;

describe('the plates', () => {
  it('are the donut, whose tables the rules read, and the bagel', () => {
    expect([PLATES[PLATE_DONUT].id, PLATES[PLATE_BAGEL].id, PLATES.length]).toEqual(['donut', 'bagel', 2]);
    expect(PLATES[PLATE_DONUT].zones).toBe(ZONES);
    expect(PLATES[PLATE_DONUT].toppings).toBe(TOPPINGS);
  });

  it('are one game: shares, values, kinds, how long a piece is and how many colours a kind has are the same on every one', () => {
    for (const plate of PLATES) {
      expect(plate.zones.map(({ id, share, topping, valueMc }) => ({ id, share, topping, valueMc })), plate.id).toEqual(ZONES.map(({ id, share, topping, valueMc }) => ({ id, share, topping, valueMc })));
      expect(plate.toppings.map((t) => [t.length, t.variants.length]), plate.id).toEqual(TOPPINGS.map((t) => [t.length, t.variants.length]));
    }
  });

  it('name each zone, kind and colour once, and paint each of them', () => {
    const zones = PLATES.flatMap((p) => p.zones.map((z) => z.key));
    expect(new Set(zones).size).toBe(zones.length);
    for (const plate of PLATES) {
      expect(new Set(plate.toppings.map((t) => t.id)).size, plate.id).toBe(TOPPINGS.length);
      for (const z of plate.zones) for (const c of [z.frosting, z.glazeTint]) expect(c, `${plate.id}, ${z.key}`).toMatch(HEX);
      for (const t of plate.toppings) {
        expect(new Set(t.variants.map((v) => v.key)).size, `${plate.id}, ${t.id}`).toBe(t.variants.length);
        expect(new Set(t.variants.map((v) => v.pattern)).size, `${plate.id}, ${t.id}: patterns`).toBe(t.variants.length);
        for (const v of t.variants) for (const c of [v.color, v.safeColor]) expect(c, `${plate.id}, ${t.id}, ${v.key}`).toMatch(HEX);
      }
    }
    // a kind both have (gold leaf) goes by one name, and so do its colours; how they look on another ground may differ
    const [donut, bagel] = PLATES.map((p) => new Map(p.toppings.map((t) => [t.id, t.variants.map((v) => v.key)])));
    const both = [...bagel.keys()].filter((id) => donut.has(id));
    expect(both).toEqual(['goldleaf']);
    for (const id of both) expect(bagel.get(id)).toEqual(donut.get(id));
  });
});
