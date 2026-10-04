import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { isValidOrderKey, keyBetween, keysBetween } from '../src/utils/fractional-index.js';

describe('fractional index', () => {
  it('generates an initial key and appends/prepends', () => {
    const first = keyBetween(null, null);
    expect(first).toBe('a0');
    const after = keyBetween(first, null);
    const before = keyBetween(null, first);
    expect(before < first && first < after).toBe(true);
  });

  it('rejects inverted or invalid bounds', () => {
    expect(() => keyBetween('a1', 'a0')).toThrow();
    expect(() => keyBetween('a0', 'a0')).toThrow();
    expect(() => keyBetween('!!', null)).toThrow();
    expect(isValidOrderKey('a0')).toBe(true);
    expect(isValidOrderKey('a00')).toBe(false); // trailing zero in fraction
    expect(isValidOrderKey('')).toBe(false);
  });

  it('property: a key between a and b sorts strictly between them', () => {
    // Build a random sorted list via random insertions, then check invariants.
    fc.assert(
      fc.property(fc.array(fc.nat(), { minLength: 1, maxLength: 200 }), (positions) => {
        const keys: string[] = [];
        for (const p of positions) {
          const i = keys.length === 0 ? 0 : p % (keys.length + 1);
          const a = i === 0 ? null : (keys[i - 1] as string);
          const b = i === keys.length ? null : (keys[i] as string);
          const k = keyBetween(a, b);
          if (a !== null) expect(a < k).toBe(true);
          if (b !== null) expect(k < b).toBe(true);
          expect(isValidOrderKey(k)).toBe(true);
          keys.splice(i, 0, k);
        }
        const sorted = [...keys].sort();
        expect(keys).toEqual(sorted);
        expect(new Set(keys).size).toBe(keys.length);
      }),
      { numRuns: 200 },
    );
  });

  it('property: repeated insertion at the same spot never fails and stays short-ish', () => {
    const a = keyBetween(null, null);
    const b = keyBetween(a, null);
    let current = b;
    for (let i = 0; i < 1000; i++) {
      current = keyBetween(a, current);
      expect(a < current && current < b).toBe(true);
    }
    // Head-insertion grows keys logarithmically-ish; bound protects index sizes.
    expect(current.length).toBeLessThan(200);
  });

  it('property: keysBetween returns n strictly ascending keys within bounds', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 50 }),
        fc.boolean(),
        fc.boolean(),
        (n, lower, upper) => {
          const lo = lower ? keyBetween(null, null) : null;
          const hi = upper ? keyBetween(lo ?? keyBetween(null, null), null) : null;
          const keys = keysBetween(lo, hi, n);
          expect(keys).toHaveLength(n);
          for (let i = 1; i < keys.length; i++)
            expect((keys[i - 1] as string) < (keys[i] as string)).toBe(true);
          if (lo && keys[0]) expect(lo < keys[0]).toBe(true);
          if (hi && keys.length) expect((keys[keys.length - 1] as string) < hi).toBe(true);
        },
      ),
    );
  });

  it('handles many prepends (negative integer part)', () => {
    let k = keyBetween(null, null);
    const seen = [k];
    for (let i = 0; i < 3000; i++) {
      const next = keyBetween(null, k);
      expect(next < k).toBe(true);
      k = next;
      seen.push(k);
    }
    expect([...seen].reverse()).toEqual([...seen].sort());
  });
});
