import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { encodeCursor } from '@nexus/shared';
import { decodeTimeCursor, encodeTimeCursor, timePage } from './keyset';

const uuid = '0190a2b4-1c2d-7e3f-8a4b-5c6d7e8f9a0b';

describe('time cursors', () => {
  it('round-trips microsecond timestamps (property)', () => {
    fc.assert(
      fc.property(
        fc.date({ min: new Date('2000-01-01'), max: new Date('2100-01-01'), noInvalidDate: true }),
        fc.integer({ min: 0, max: 999 }),
        (date, micros) => {
          const at = date.toISOString().replace('Z', `${String(micros).padStart(3, '0')}Z`);
          expect(decodeTimeCursor(encodeTimeCursor({ at, id: uuid }))).toEqual({ at, id: uuid });
        },
      ),
    );
  });

  it.each([
    ['garbage', 'not-a-cursor!!'],
    ['millisecond precision', encodeCursor({ k: '2026-01-01T00:00:00.123Z', id: uuid })],
    ['non-string key', encodeCursor({ k: 42, id: uuid })],
    ['sql in key', encodeCursor({ k: "2026-01-01'; DROP TABLE x;--", id: uuid })],
    ['non-uuid id', encodeCursor({ k: '2026-01-01T00:00:00.123456Z', id: '1 OR 1=1' })],
    ['impossible date', encodeCursor({ k: '2026-13-45T99:00:00.123456Z', id: uuid })],
  ])('rejects %s', (_label, raw) => {
    expect(decodeTimeCursor(raw)).toBeNull();
  });

  it('builds pages from limit + 1 rows', () => {
    const rows = [1, 2, 3].map((i) => ({ id: `${i}`, cursorAt: `t${i}` }));
    const page = timePage(rows, 2, (r) => r.id);
    expect(page.data).toEqual(['1', '2']);
    expect(page.pageInfo.hasMore).toBe(true);
    expect(page.pageInfo.nextCursor).toBe(encodeTimeCursor({ at: 't2', id: '2' }));
    expect(timePage(rows, 3, (r) => r.id).pageInfo).toEqual({ hasMore: false, nextCursor: null });
  });
});
