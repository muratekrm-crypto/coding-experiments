import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  CursorError,
  buildPage,
  decodeCursor,
  encodeCursor,
  type CursorValue,
  type Page,
} from '../src/utils/cursor.js';

const cursorValue: fc.Arbitrary<CursorValue> = fc.oneof(
  fc.string({ unit: 'grapheme', maxLength: 40 }),
  fc.double({ noNaN: true, noDefaultInfinity: true }),
  fc.integer(),
  fc.boolean(),
  fc.constant(null),
);

describe('cursor', () => {
  it('property: decode(encode(x)) round-trips', () => {
    fc.assert(
      fc.property(fc.array(cursorValue, { minLength: 1, maxLength: 4 }), (values) => {
        const decoded = decodeCursor(encodeCursor(values), values.length);
        // -0 serializes to 0 in JSON; normalize for comparison.
        expect(decoded).toEqual(values.map((v) => (Object.is(v, -0) ? 0 : v)));
      }),
      { numRuns: 500 },
    );
  });

  it('rejects wrong arity', () => {
    expect(() => decodeCursor(encodeCursor(['a', 'b']), 3)).toThrow(CursorError);
  });

  it('fuzz: arbitrary strings never throw anything but CursorError', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'binary', maxLength: 300 }), (garbage) => {
        try {
          decodeCursor(garbage, 2);
        } catch (err) {
          expect(err).toBeInstanceOf(CursorError);
        }
      }),
      { numRuns: 1000 },
    );
  });

  it('rejects tampered payloads containing objects or non-finite numbers', () => {
    const tamper = (json: string) => Buffer.from(json).toString('base64url');
    expect(() => decodeCursor(tamper('["v1",{"$gt":""},"x"]'), 2)).toThrow(CursorError);
    expect(() => decodeCursor(tamper('["v1",1e999,"x"]'), 2)).toThrow(CursorError);
    expect(() => decodeCursor(tamper('["v2","a","b"]'), 2)).toThrow(CursorError);
    expect(() => decodeCursor('a'.repeat(2000), 2)).toThrow(CursorError);
  });

  it('buildPage trims the probe row and only emits a cursor when more rows exist', () => {
    const rows = [{ id: '1' }, { id: '2' }, { id: '3' }];
    const page = buildPage(rows, 2, (r) => [r.id]);
    expect(page.data.map((r) => r.id)).toEqual(['1', '2']);
    expect(page.pageInfo.hasNextPage).toBe(true);
    expect(decodeCursor(page.pageInfo.endCursor as string, 1)).toEqual(['2']);
    const last = buildPage(rows.slice(0, 2), 2, (r) => [r.id]);
    expect(last.pageInfo).toEqual({ hasNextPage: false, endCursor: null });
  });

  it('property: paginating a sorted list by keyset visits every row exactly once', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: 0, max: 10_000 }), { maxLength: 120 }),
        fc.integer({ min: 1, max: 25 }),
        (ids, limit) => {
          const sorted = [...ids].sort((a, b) => a - b).map((n) => ({ id: n }));
          const seen: number[] = [];
          let cursor: string | null = null;
          for (let guard = 0; guard < 1000; guard++) {
            const after: number | null = cursor ? (decodeCursor(cursor, 1)[0] as number) : null;
            const slice: { id: number }[] = sorted
              .filter((r) => after === null || r.id > after)
              .slice(0, limit + 1);
            const page: Page<{ id: number }> = buildPage(slice, limit, (r) => [r.id]);
            seen.push(...page.data.map((r) => r.id));
            if (!page.pageInfo.hasNextPage) break;
            cursor = page.pageInfo.endCursor;
          }
          expect(seen).toEqual(sorted.map((r) => r.id));
        },
      ),
      { numRuns: 200 },
    );
  });
});
