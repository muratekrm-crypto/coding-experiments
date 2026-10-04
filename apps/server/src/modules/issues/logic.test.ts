import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { addDays, nextOccurrence, type RecurrenceRule } from '@nexus/shared';
import {
  advanceRecurrence,
  initialNextDate,
  insertAt,
  isValidCursorKey,
  lifecycleFor,
  mapStateByType,
  normalizeRelation,
  positionInGap,
  priorityRank,
  rankToPriority,
  rebalancedPositions,
  relationDirection,
  type StateLike,
} from './logic';

const T0 = new Date('2026-01-01T00:00:00Z');
const T1 = new Date('2026-02-01T00:00:00Z');
const empty = { startedAt: null, completedAt: null, canceledAt: null };

describe('lifecycleFor', () => {
  it('sets startedAt when work starts and keeps it through completion', () => {
    const started = lifecycleFor(empty, 'started', T0);
    expect(started).toEqual({ startedAt: T0, completedAt: null, canceledAt: null });
    const done = lifecycleFor(started, 'completed', T1);
    expect(done).toEqual({ startedAt: T0, completedAt: T1, canceledAt: null });
  });

  it('cancel clears completion, reopening clears everything', () => {
    const done = lifecycleFor(empty, 'completed', T0);
    expect(done.startedAt).toEqual(T0);
    const canceled = lifecycleFor(done, 'canceled', T1);
    expect(canceled).toEqual({ startedAt: T0, completedAt: null, canceledAt: T1 });
    expect(lifecycleFor(canceled, 'backlog', T1)).toEqual(empty);
    expect(lifecycleFor(canceled, 'unstarted', T1)).toEqual(empty);
  });

  it('moving between two completed states keeps the original completion time', () => {
    const done = lifecycleFor(empty, 'completed', T0);
    expect(lifecycleFor(done, 'completed', T1).completedAt).toEqual(T0);
  });

  it('property: exactly one of completed/canceled is set for closed types, none for open', () => {
    const types = fc.constantFrom('backlog', 'unstarted', 'started', 'completed', 'canceled');
    fc.assert(
      fc.property(fc.array(types, { minLength: 1, maxLength: 12 }), (seq) => {
        let ts: ReturnType<typeof lifecycleFor> = empty;
        for (const type of seq) ts = lifecycleFor(ts, type, T0);
        const last = seq.at(-1)!;
        expect(ts.completedAt !== null).toBe(last === 'completed');
        expect(ts.canceledAt !== null).toBe(last === 'canceled');
        if (last === 'backlog' || last === 'unstarted') expect(ts.startedAt).toBeNull();
        if (last === 'started' || last === 'completed') expect(ts.startedAt).not.toBeNull();
      }),
    );
  });
});

describe('mapStateByType', () => {
  const s = (id: string, type: StateLike['type'], position: number, isDefault = false) => ({
    id,
    name: id,
    type,
    position,
    isDefault,
  });

  it('picks the first state of the same type in canonical order', () => {
    const states = [
      s('review', 'started', 1),
      s('doing', 'started', 0),
      s('todo', 'unstarted', 0, true),
    ];
    expect(mapStateByType(states, 'started')?.id).toBe('doing');
  });

  it('falls back to the default state, then to the first state', () => {
    expect(mapStateByType([s('a', 'started', 0), s('b', 'backlog', 0, true)], 'canceled')?.id).toBe(
      'b',
    );
    expect(mapStateByType([s('a', 'started', 0)], 'canceled')?.id).toBe('a');
    expect(mapStateByType([], 'started')).toBeNull();
  });
});

describe('board positions', () => {
  it('computes positions inside the gap and at the ends', () => {
    expect(positionInGap(null, null)).toBe(0);
    expect(positionInGap(1, 2)).toBe(1.5);
    expect(positionInGap(null, 5)).toBe(4);
    expect(positionInGap(5, null)).toBe(6);
  });

  it('reports collapsed gaps (equal neighbours, one-ulp gaps, inverted neighbours)', () => {
    expect(positionInGap(3, 3)).toBeNull();
    expect(positionInGap(1, 1 + Number.EPSILON)).toBeNull();
    expect(positionInGap(4, 2)).toBeNull();
  });

  it('property: a non-null position is strictly between its neighbours', () => {
    const num = fc.double({ min: -1e9, max: 1e9, noNaN: true, noDefaultInfinity: true });
    fc.assert(
      fc.property(fc.option(num), fc.option(num), (a, b) => {
        const pos = positionInGap(a, b);
        if (pos === null) return;
        if (a !== null) expect(pos).toBeGreaterThan(a);
        if (b !== null) expect(pos).toBeLessThan(b);
      }),
    );
  });

  it('property: inserting at any index via midpoint-or-rebalance yields the intended order', () => {
    fc.assert(
      fc.property(
        fc.array(fc.double({ min: -1000, max: 1000, noNaN: true }), { maxLength: 30 }),
        fc.nat(),
        (positions, rawIndex) => {
          const column = positions
            .map((p, i) => ({ id: `id-${String(i).padStart(3, '0')}`, sortOrder: p }))
            .sort((x, y) => x.sortOrder - y.sortOrder || x.id.localeCompare(y.id));
          const index = rawIndex % (column.length + 1);
          const prev = column[index - 1] ?? null;
          const next = column[index] ?? null;
          const pos = positionInGap(prev?.sortOrder ?? null, next?.sortOrder ?? null);
          let final: Array<{ id: string; sortOrder: number }>;
          if (pos === null) {
            const order = insertAt(
              column.map((c) => c.id),
              'moved',
              index,
            );
            const map = rebalancedPositions(order);
            final = order.map((id) => ({ id, sortOrder: map.get(id)! }));
          } else {
            final = [...column, { id: 'moved', sortOrder: pos }];
          }
          final.sort((x, y) => x.sortOrder - y.sortOrder || x.id.localeCompare(y.id));
          expect(final.findIndex((x) => x.id === 'moved')).toBe(index);
          // The moved issue never ties with a neighbour (ties would make order depend on ids).
          const mine = final.find((x) => x.id === 'moved')!.sortOrder;
          expect(final.filter((x) => x.sortOrder === mine)).toHaveLength(1);
        },
      ),
    );
  });

  it('rebalance spaces positions evenly and keeps order', () => {
    const map = rebalancedPositions(['a', 'b', 'c']);
    expect([...map.values()]).toEqual([1024, 2048, 3072]);
    expect(insertAt(['a', 'b'], 'x', 1)).toEqual(['a', 'x', 'b']);
    expect(insertAt(['a', 'b'], 'x', 99)).toEqual(['a', 'b', 'x']);
  });
});

describe('relations', () => {
  it('normalizes reverse directions to the stored form', () => {
    expect(normalizeRelation('A', 'B', 'blocks')).toEqual({
      issueId: 'A',
      relatedIssueId: 'B',
      type: 'blocks',
    });
    expect(normalizeRelation('A', 'B', 'blocked_by')).toEqual({
      issueId: 'B',
      relatedIssueId: 'A',
      type: 'blocks',
    });
    expect(normalizeRelation('A', 'B', 'duplicated_by')).toEqual({
      issueId: 'B',
      relatedIssueId: 'A',
      type: 'duplicates',
    });
  });

  it('property: normalize then view from the source returns the requested direction', () => {
    const dir = fc.constantFrom('blocks', 'blocked_by', 'relates', 'duplicates', 'duplicated_by');
    fc.assert(
      fc.property(dir, (type) => {
        const row = normalizeRelation('src', 'dst', type);
        expect(relationDirection(row, 'src')).toEqual({ direction: type, otherId: 'dst' });
        const reverse = relationDirection(row, 'dst');
        expect(reverse.otherId).toBe('src');
        const inverse: Record<string, string> = {
          blocks: 'blocked_by',
          blocked_by: 'blocks',
          relates: 'relates',
          duplicates: 'duplicated_by',
          duplicated_by: 'duplicates',
        };
        expect(reverse.direction).toBe(inverse[type]);
      }),
    );
  });
});

describe('sorting helpers', () => {
  it('ranks urgent first and "no priority" last', () => {
    expect([0, 1, 2, 3, 4].sort((a, b) => priorityRank(a) - priorityRank(b))).toEqual([
      1, 2, 3, 4, 0,
    ]);
    for (const p of [0, 1, 2, 3, 4]) expect(rankToPriority(priorityRank(p))).toBe(p);
  });

  it('validates cursor keys against the active sort', () => {
    expect(isValidCursorKey('updatedAt', '2026-10-03T12:34:56.123456Z')).toBe(true);
    expect(isValidCursorKey('updatedAt', 5)).toBe(false);
    expect(isValidCursorKey('priority', 5)).toBe(true);
    expect(isValidCursorKey('priority', 0)).toBe(false);
    expect(isValidCursorKey('dueDate', '2026-02-30')).toBe(false);
    expect(isValidCursorKey('dueDate', '9999-12-31')).toBe(true);
    expect(isValidCursorKey('sortOrder', -12.5)).toBe(true);
    expect(isValidCursorKey('number', 1.5)).toBe(false);
  });
});

describe('recurrence scheduling', () => {
  const daily: RecurrenceRule = { frequency: 'daily', interval: 1, startDate: '2026-01-01' };

  it('first instance is strictly after today (or the start date when in the future)', () => {
    expect(initialNextDate(daily, '2026-03-10')).toBe('2026-03-11');
    expect(initialNextDate({ ...daily, startDate: '2026-04-01' }, '2026-03-10')).toBe('2026-04-01');
  });

  it('skips missed occurrences instead of replaying them', () => {
    expect(advanceRecurrence(daily, '2026-01-05', '2026-03-10')).toBe('2026-03-11');
    expect(advanceRecurrence(daily, '2026-03-10', '2026-03-10')).toBe('2026-03-11');
  });

  it('returns null when the rule has ended', () => {
    expect(advanceRecurrence({ ...daily, endDate: '2026-03-10' }, '2026-03-10', '2026-03-10')).toBe(
      null,
    );
  });

  it('property: the next date is always in the future and a valid occurrence', () => {
    const rules = fc.record({
      frequency: fc.constantFrom('daily', 'weekly', 'monthly') as fc.Arbitrary<
        RecurrenceRule['frequency']
      >,
      interval: fc.integer({ min: 1, max: 4 }),
      startOffset: fc.integer({ min: 0, max: 400 }),
    });
    fc.assert(
      fc.property(
        rules,
        fc.integer({ min: 0, max: 800 }),
        fc.integer({ min: 0, max: 60 }),
        (r, lag, todayOffset) => {
          const rule: RecurrenceRule = {
            frequency: r.frequency,
            interval: r.interval,
            startDate: addDays('2025-01-01', r.startOffset),
          };
          const today = addDays('2025-01-01', r.startOffset + todayOffset + lag);
          const occurrence = addDays(today, -lag);
          const next = advanceRecurrence(rule, occurrence, today);
          expect(next).not.toBeNull();
          expect(next! > today).toBe(true);
          // It is an actual occurrence: the occurrence right before it is <= today.
          expect(nextOccurrence(rule, addDays(next!, -1))).toBe(next);
        },
      ),
    );
  });
});
