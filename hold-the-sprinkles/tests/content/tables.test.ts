import { describe, expect, it } from 'vitest';
import { STAT_DEFAULTS, STAT_KEYS, STAT_UNITS } from '../../src/content/stats.ts';
import { TOPPINGS } from '../../src/content/toppings.ts';
import { ZONES } from '../../src/content/zones.ts';

describe('content tables', () => {
  it('has ten zones whose shares sum to one and whose values rise', () => {
    expect(ZONES.length).toBe(10);
    expect(ZONES.reduce((a, z) => a + z.share, 0)).toBeCloseTo(1, 12);
    for (let i = 1; i < ZONES.length; i++) expect(ZONES[i].valueMc).toBeGreaterThan(ZONES[i - 1].valueMc);
    ZONES.forEach((z, i) => expect(z.id).toBe(i + 1));
  });

  it('gives every topping three to six variants with distinct colour-blind patterns', () => {
    for (const z of ZONES) {
      const t = TOPPINGS[z.topping];
      expect(t).toBeDefined();
      expect(t.variants.length).toBeGreaterThanOrEqual(3);
      expect(t.variants.length).toBeLessThanOrEqual(6);
      expect(new Set(t.variants.map((v) => v.pattern)).size).toBe(t.variants.length);
      expect(new Set(t.variants.map((v) => v.key)).size).toBe(t.variants.length);
    }
  });

  it('gives every stat a unit', () => {
    for (const k of STAT_KEYS) {
      expect(STAT_UNITS[k]).toBeDefined();
      expect(Number.isFinite(STAT_DEFAULTS[k])).toBe(true);
    }
  });
});
