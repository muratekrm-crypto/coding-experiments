import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { canonicalJson, jsonEqual } from '../src/utils/json.js';

describe('canonical JSON', () => {
  it('ignores object key order at every depth', () => {
    expect(jsonEqual({ type: 'text', text: 'a' }, { text: 'a', type: 'text' })).toBe(true);
    expect(jsonEqual({ a: [{ x: 1, y: 2 }] }, { a: [{ y: 2, x: 1 }] })).toBe(true);
  });

  it('distinguishes array order and values', () => {
    expect(jsonEqual([1, 2], [2, 1])).toBe(false);
    expect(jsonEqual({ a: 1 }, { a: 2 })).toBe(false);
    expect(jsonEqual({ a: null }, {})).toBe(false);
  });

  it('property: equal to itself after any key shuffle', () => {
    const shuffle = (v: unknown): unknown =>
      Array.isArray(v)
        ? v.map(shuffle)
        : v && typeof v === 'object'
          ? Object.fromEntries(
              Object.entries(v)
                .reverse()
                .map(([k, x]) => [k, shuffle(x)]),
            )
          : v;
    fc.assert(fc.property(fc.jsonValue(), (v) => canonicalJson(v) === canonicalJson(shuffle(v))));
  });
});
