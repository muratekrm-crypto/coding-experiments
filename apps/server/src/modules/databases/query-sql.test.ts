import fc from 'fast-check';
import { PgDialect } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import type { PropertyDef } from './model';
import {
  decodeRowCursor,
  encodeRowCursor,
  filterSql,
  keysetSql,
  orderingHash,
  sortKeyFor,
  sortKeys,
} from './query-sql';

const dialect = new PgDialect();
const render = (s: Parameters<PgDialect['sqlToQuery']>[0]) => dialect.sqlToQuery(s);

const text: PropertyDef = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  name: 't',
  type: 'text',
  isTitle: false,
  options: [],
};
const num: PropertyDef = {
  id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  name: 'n',
  type: 'number',
  isTitle: false,
  options: [],
};
const props = new Map([text, num].map((p) => [p.id, p]));

describe('SQL compilation', () => {
  it('binds every user-supplied value as a parameter', () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1, maxLength: 40 }), (needle) => {
        const q = render(filterSql(text, { propertyId: text.id, op: 'contains', value: needle }));
        expect(q.params).toContain(needle);
        expect(q.params).toContain(text.id);
        // Only the fixed statement skeleton is in the SQL text.
        expect(q.sql).not.toContain(text.id);
        if (needle.length > 3) expect(q.sql.includes(needle)).toBe(false);
      }),
    );
    const evil = "'); DROP TABLE database_rows; --";
    const keyset = render(
      keysetSql(sortKeys(props, [{ propertyId: text.id, direction: 'asc' }]), [evil, 1], text.id),
    );
    expect(keyset.sql).not.toContain('DROP TABLE');
    expect(keyset.params).toContain(evil);
  });

  it('uses type-aware casts guarded by jsonb_typeof', () => {
    const q = render(filterSql(num, { propertyId: num.id, op: 'gt', value: 3 }));
    expect(q.sql).toMatch(/jsonb_typeof/);
    expect(q.sql).toMatch(/::float8/);
    expect(render(sortKeyFor(text, 'asc').expr).sql).toMatch(/COLLATE "C"/);
  });
});

describe('row cursors', () => {
  const sorts = [{ propertyId: num.id, direction: 'desc' as const }];
  const keys = sortKeys(props, sorts);
  const hash = orderingHash(sorts, props);
  const id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

  it('round-trips key values', () => {
    fc.assert(
      fc.property(
        fc.option(fc.double({ noNaN: true, noDefaultInfinity: true }), { nil: null }),
        fc.double({ noNaN: true, noDefaultInfinity: true }),
        (k, position) => {
          const cursor = encodeRowCursor(hash, [k, position], id);
          const decoded = decodeRowCursor(cursor, hash, keys);
          expect(decoded).toEqual({
            values: [
              k === null ? null : JSON.parse(JSON.stringify(k)),
              JSON.parse(JSON.stringify(position)),
            ],
            id,
          });
        },
      ),
    );
  });

  it('rejects cursors of another ordering, wrong shapes and wrong types', () => {
    const otherHash = orderingHash([{ propertyId: num.id, direction: 'asc' }], props);
    expect(otherHash).not.toBe(hash);
    expect(decodeRowCursor(encodeRowCursor(otherHash, [1, 1], id), hash, keys)).toBeNull();
    expect(decodeRowCursor(encodeRowCursor(hash, [1], id), hash, keys)).toBeNull();
    expect(decodeRowCursor(encodeRowCursor(hash, ['1', 1], id), hash, keys)).toBeNull();
    // position is never empty
    expect(decodeRowCursor(encodeRowCursor(hash, [1, null], id), hash, keys)).toBeNull();
    expect(decodeRowCursor(encodeRowCursor(hash, [1, 1], 'not-a-uuid'), hash, keys)).toBeNull();
    expect(decodeRowCursor('!!!', hash, keys)).toBeNull();
    expect(decodeRowCursor(Buffer.from('[1,2]').toString('base64url'), hash, keys)).toBeNull();
  });
});
