import { keyBetween } from '@nexus/shared';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  boardColumns,
  columnKeysOf,
  dropNeighbours,
  moveValue,
  NONE,
  type GroupProperty,
} from '@/components/databases/board-logic';

const options = [
  { id: 'todo', name: 'Todo', color: 'gray' as const },
  { id: 'doing', name: 'Doing', color: 'blue' as const },
  { id: 'done', name: 'Done', color: 'green' as const },
];
const select: GroupProperty = { id: 'p1', type: 'SELECT', options };
const multi: GroupProperty = { id: 'p2', type: 'MULTI_SELECT', options };
const person: GroupProperty = { id: 'p3', type: 'PERSON', options: [] };
const checkbox: GroupProperty = { id: 'p4', type: 'CHECKBOX', options: [] };

describe('columnKeysOf', () => {
  it('puts a select row in its option column, unknown or empty values in "none"', () => {
    expect(columnKeysOf(select, 'doing')).toEqual(['doing']);
    expect(columnKeysOf(select, 'deleted-option')).toEqual([NONE]);
    expect(columnKeysOf(select, null)).toEqual([NONE]);
  });
  it('puts multi-valued rows in every matching column', () => {
    expect(columnKeysOf(multi, ['todo', 'done'])).toEqual(['todo', 'done']);
    expect(columnKeysOf(multi, ['gone', 'done'])).toEqual(['done']);
    expect(columnKeysOf(multi, [])).toEqual([NONE]);
    expect(columnKeysOf(person, ['u1', 'u2'])).toEqual(['u1', 'u2']);
    expect(columnKeysOf(person, null)).toEqual([NONE]);
  });
  it('splits checkboxes into checked and unchecked', () => {
    expect(columnKeysOf(checkbox, true)).toEqual(['true']);
    expect(columnKeysOf(checkbox, false)).toEqual(['false']);
    expect(columnKeysOf(checkbox, null)).toEqual(['false']);
  });
});

describe('boardColumns', () => {
  it('lists options in order, then "none"', () => {
    expect(boardColumns(select, [], []).map((c) => c.key)).toEqual(['todo', 'doing', 'done', NONE]);
  });
  it('lists only people present, in member order, unknown ids last', () => {
    const keys = boardColumns(person, [['u3'], ['u1', 'zz'], null], ['u1', 'u2', 'u3']).map(
      (c) => c.key,
    );
    expect(keys).toEqual(['u1', 'u3', 'zz', NONE]);
  });
  it('has unchecked then checked columns for checkboxes', () => {
    expect(boardColumns(checkbox, [], []).map((c) => c.key)).toEqual(['false', 'true']);
  });
});

describe('moveValue', () => {
  it('sets single values to the target column', () => {
    expect(moveValue(select, 'todo', 'todo', 'done')).toBe('done');
    expect(moveValue(select, 'todo', 'todo', NONE)).toBeNull();
    expect(moveValue(checkbox, false, 'false', 'true')).toBe(true);
    expect(moveValue(checkbox, true, 'true', 'false')).toBe(false);
  });
  it('is a no-op within the same column', () => {
    expect(moveValue(select, 'todo', 'todo', 'todo')).toBeUndefined();
    expect(moveValue(multi, ['todo'], 'todo', 'todo')).toBeUndefined();
  });
  it('swaps the source value for the target on multi-valued properties', () => {
    expect(moveValue(multi, ['todo', 'doing'], 'todo', 'done')).toEqual(['doing', 'done']);
    expect(moveValue(multi, ['todo', 'done'], 'todo', 'done')).toEqual(['done']);
    expect(moveValue(multi, ['todo'], 'todo', NONE)).toBeNull();
    expect(moveValue(multi, null, NONE, 'doing')).toEqual(['doing']);
    expect(moveValue(person, ['u1', 'u2'], 'u1', 'u3')).toEqual(['u2', 'u3']);
  });
});

describe('dropNeighbours', () => {
  const col = [
    { id: 'a', position: 'a0' },
    { id: 'b', position: 'a1' },
    { id: 'c', position: 'a2' },
  ];
  it('moving down lands after the card it is dropped on', () => {
    expect(dropNeighbours(col, 'a', 'b')).toEqual({ before: 'a1', after: 'a2' });
    expect(dropNeighbours(col, 'a', 'c')).toEqual({ before: 'a2', after: null });
  });
  it('moving up lands before the card it is dropped on', () => {
    expect(dropNeighbours(col, 'c', 'a')).toEqual({ before: null, after: 'a0' });
    expect(dropNeighbours(col, 'c', 'b')).toEqual({ before: 'a0', after: 'a1' });
  });
  it('dropping on the column appends, unless the card is already last', () => {
    expect(dropNeighbours(col, 'a', null)).toEqual({ before: 'a2', after: null });
    expect(dropNeighbours(col, 'c', null)).toBeNull();
  });
  it('a card from another column is inserted before the target card', () => {
    expect(dropNeighbours(col, 'x', 'b')).toEqual({ before: 'a0', after: 'a1' });
    expect(dropNeighbours(col, 'x', null)).toEqual({ before: 'a2', after: null });
    expect(dropNeighbours([], 'x', null)).toEqual({ before: null, after: null });
  });

  it('property: the new key places the card exactly where the drop rule says', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 12 }),
        fc.nat(),
        fc.nat(),
        fc.boolean(),
        fc.boolean(),
        (n, movingSeed, overSeed, external, onColumn) => {
          const column: { id: string; position: string }[] = [];
          let last: string | null = null;
          for (let i = 0; i < n; i++) {
            last = keyBetween(last, null);
            column.push({ id: `r${i}`, position: last });
          }
          const movingId = external ? 'ext' : `r${movingSeed % n}`;
          const candidates = column.filter((r) => r.id !== movingId);
          const overId =
            onColumn || candidates.length === 0
              ? null
              : candidates[overSeed % candidates.length]!.id;
          const result = dropNeighbours(column, movingId, overId);
          const from = column.findIndex((r) => r.id === movingId);
          if (result === null) {
            // Only a no-op drop: the card is already last and was dropped on the column.
            expect(overId).toBeNull();
            expect(from).toBe(n - 1);
            return;
          }
          const position = keyBetween(result.before, result.after);
          const next = [
            ...column.filter((r) => r.id !== movingId),
            { id: movingId, position },
          ].sort((a, b) => (a.position < b.position ? -1 : a.position > b.position ? 1 : 0));
          const at = next.findIndex((r) => r.id === movingId);
          if (overId === null) {
            expect(at).toBe(next.length - 1);
          } else {
            const overAt = next.findIndex((r) => r.id === overId);
            const to = column.findIndex((r) => r.id === overId);
            const movingDown = from >= 0 && to > from;
            expect(at).toBe(movingDown ? overAt + 1 : overAt - 1);
          }
        },
      ),
      { numRuns: 400 },
    );
  });
});
