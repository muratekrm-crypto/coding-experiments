import { describe, expect, it } from 'vitest';
import { databasesContract as c } from '@nexus/shared/contracts';
import {
  cellOf,
  cellPatch,
  cleanSorts,
  completeFilters,
  editableText,
  formatCellText,
  formatNumber,
  fromQueryParams,
  groupKeyParam,
  groupKeysOf,
  isFilterComplete,
  moveCard,
  newFilter,
  opsFor,
  orderedProperties,
  parseCellInput,
  patchBoardRow,
  queryKeyOf,
  queryStateOf,
  reorderedIds,
  toQueryParams,
  toViewConfigPatch,
  valueForGroupMove,
  visibleProperties,
  withCell,
  withOp,
  type Board,
  type DatabaseProperty,
  type DatabaseRow,
  type QueryState,
} from '../model';

const U1 = '0190a1b2-c3d4-7e5f-8a9b-000000000001';
const U2 = '0190a1b2-c3d4-7e5f-8a9b-000000000002';

function prop(
  id: string,
  type: DatabaseProperty['type'],
  extra: Partial<DatabaseProperty> = {},
): DatabaseProperty {
  return {
    id,
    databaseId: 'db',
    name: id,
    type,
    isTitle: false,
    config: {},
    position: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...extra,
  };
}

const title = prop('title', 'text', { isTitle: true, name: 'Name', position: 0 });
const status = prop('status', 'select', {
  position: 1,
  config: {
    options: [
      { id: 'todo', name: 'Todo', color: 'gray' },
      { id: 'done', name: 'Done', color: 'green' },
    ],
  },
});
const tags = prop('tags', 'multi_select', {
  position: 2,
  config: {
    options: [
      { id: 't1', name: 'One', color: 'blue' },
      { id: 't2', name: 'Two', color: 'red' },
    ],
  },
});
const points = prop('points', 'number', { position: 3 });
const due = prop('due', 'date', { position: 4 });
const ok = prop('ok', 'checkbox', { position: 5 });
const owner = prop('owner', 'person', { position: 6 });
const link = prop('link', 'url', { position: 7 });
const notes = prop('notes', 'text', { position: 8 });
const ALL = [title, status, tags, points, due, ok, owner, link, notes];
const MAP = new Map(ALL.map((p) => [p.id, p]));

function row(id: string, values: DatabaseRow['values'] = {}, t = id): DatabaseRow {
  return {
    id,
    databaseId: 'db',
    title: t,
    values,
    position: 0,
    createdById: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    archivedAt: null,
  };
}

describe('filter state', () => {
  it('uses the operator set of the property type (title filters like text)', () => {
    expect(opsFor(title)).toEqual(c.FILTER_OPS_BY_TYPE.text);
    for (const p of ALL.filter((x) => !x.isTitle))
      expect(opsFor(p)).toEqual(c.FILTER_OPS_BY_TYPE[p.type]);
  });

  it('creates filters with a value of the right shape', () => {
    expect(newFilter(ok)).toEqual({ propertyId: 'ok', op: 'eq', value: true });
    expect(newFilter(tags)).toEqual({ propertyId: 'tags', op: 'contains', value: null });
    expect(newFilter(points)).toEqual({ propertyId: 'points', op: 'eq', value: null });
  });

  it('keeps / reshapes the value when the operator changes', () => {
    const f = { propertyId: 'status', op: 'eq' as const, value: 'todo' };
    expect(withOp(f, status, 'in')).toEqual({ propertyId: 'status', op: 'in', value: ['todo'] });
    expect(withOp({ ...f, op: 'in', value: ['done', 'todo'] }, status, 'neq')).toEqual({
      propertyId: 'status',
      op: 'neq',
      value: 'done',
    });
    expect(withOp(f, status, 'is_empty')).toEqual({ propertyId: 'status', op: 'is_empty' });
    expect(withOp({ propertyId: 'status', op: 'is_empty' }, status, 'not_in')).toEqual({
      propertyId: 'status',
      op: 'not_in',
      value: [],
    });
    expect(withOp({ propertyId: 'ok', op: 'eq', value: false }, ok, 'neq').value).toBe(false);
  });

  it.each([
    [{ propertyId: 'title', op: 'contains', value: 'x' }, true],
    [{ propertyId: 'title', op: 'contains', value: '  ' }, false],
    [{ propertyId: 'points', op: 'gt', value: 3 }, true],
    [{ propertyId: 'points', op: 'gt', value: null }, false],
    [{ propertyId: 'points', op: 'gt', value: Number.NaN }, false],
    [{ propertyId: 'due', op: 'before', value: '2026-02-30' }, false],
    [{ propertyId: 'due', op: 'before', value: '2026-02-28' }, true],
    [{ propertyId: 'ok', op: 'eq', value: false }, true],
    [{ propertyId: 'ok', op: 'eq', value: 'yes' }, false],
    [{ propertyId: 'status', op: 'in', value: [] }, false],
    [{ propertyId: 'status', op: 'in', value: ['todo'] }, true],
    [{ propertyId: 'status', op: 'eq', value: '' }, false],
    [{ propertyId: 'owner', op: 'eq', value: U1 }, true],
    [{ propertyId: 'tags', op: 'is_empty' }, true],
    [{ propertyId: 'tags', op: 'gt', value: 1 }, false],
    [{ propertyId: 'missing', op: 'eq', value: 'x' }, false],
  ] as const)('isFilterComplete(%o) = %s', (f, expected) => {
    expect(isFilterComplete({ ...f } as never, MAP.get(f.propertyId))).toBe(expected);
  });
});

describe('query serialization', () => {
  const state: QueryState = {
    filters: [
      { propertyId: 'status', op: 'in', value: ['todo'] },
      { propertyId: 'title', op: 'contains', value: '' }, // incomplete → not sent
      { propertyId: 'tags', op: 'is_not_empty', value: null }, // valueless → value dropped
      { propertyId: 'gone', op: 'eq', value: 'x' }, // unknown property
    ],
    filterMatch: 'any',
    sorts: [
      { propertyId: 'points', direction: 'desc' },
      { propertyId: 'points', direction: 'asc' },
      { propertyId: 'gone', direction: 'asc' },
      { propertyId: 'due', direction: 'asc' },
    ],
  };

  it('sends only complete filters and valid sorts, inline over the view', () => {
    const params = toQueryParams('view-1', state, MAP);
    expect(params.viewId).toBe('view-1');
    expect(params.filterMatch).toBe('any');
    expect(JSON.parse(params.filters!)).toEqual([
      { propertyId: 'status', op: 'in', value: ['todo'] },
      { propertyId: 'tags', op: 'is_not_empty' },
    ]);
    expect(JSON.parse(params.sorts!)).toEqual([
      { propertyId: 'points', direction: 'desc' },
      { propertyId: 'due', direction: 'asc' },
    ]);
  });

  it('round-trips through query parameters and matches the API schema', () => {
    const params = toQueryParams(null, state, MAP);
    expect(params.viewId).toBeUndefined();
    // Same state over uuid property ids is accepted by the API's query schema.
    const index = new Map([...ALL.map((p) => p.id), 'gone'].map((id, i) => [id, i]));
    const uuid = (id: string) =>
      `0190a1b2-c3d4-7e5f-8a9b-${String(index.get(id)).padStart(12, '0')}`;
    const uuidProps = new Map(ALL.map((p) => [uuid(p.id), { ...p, id: uuid(p.id) }]));
    const uuidState: QueryState = {
      ...state,
      filters: state.filters.map((f) => ({ ...f, propertyId: uuid(f.propertyId) })),
      sorts: state.sorts.map((x) => ({ ...x, propertyId: uuid(x.propertyId) })),
    };
    const uuidParams = toQueryParams('0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b', uuidState, uuidProps);
    const parsed = c.queryRowsQuery.safeParse(uuidParams);
    expect(parsed.success).toBe(true);
    expect(parsed.data?.filters).toHaveLength(2);
    expect(c.viewConfigInput.safeParse(toViewConfigPatch(uuidState, uuidProps)).success).toBe(true);
    const back = fromQueryParams(params);
    expect(back.filterMatch).toBe('any');
    expect(back.filters).toEqual(completeFilters(state.filters, MAP));
    expect(back.sorts).toEqual(cleanSorts(state.sorts, MAP));
    expect(fromQueryParams({ filters: '{bad', sorts: '' })).toEqual({
      filters: [],
      filterMatch: 'all',
      sorts: [],
    });
  });

  it('persists the same normalized state to the view config (schema-valid)', () => {
    const patch = toViewConfigPatch(state, MAP);
    expect(patch.filters).toHaveLength(2);
    expect(patch.sorts).toHaveLength(2);
    expect(queryKeyOf(state, MAP)).toBe(JSON.stringify(patch));
  });

  it('reads the saved state of a view without sharing references', () => {
    const view = {
      config: {
        filters: [{ propertyId: 'status', op: 'eq' as const, value: 'todo' }],
        filterMatch: 'all' as const,
        sorts: [{ propertyId: 'points', direction: 'asc' as const }],
        hiddenPropertyIds: [],
        propertyOrder: [],
        columnWidths: {},
        groupByPropertyId: null,
      },
    };
    const s = queryStateOf(view);
    expect(s.filters).toEqual(view.config.filters);
    expect(s.filters[0]).not.toBe(view.config.filters[0]);
  });
});

describe('columns', () => {
  it('orders title first, then the view order, then by position', () => {
    const order = orderedProperties(ALL, { propertyOrder: ['points', 'status'] }).map((p) => p.id);
    expect(order.slice(0, 3)).toEqual(['title', 'points', 'status']);
    expect(order).toHaveLength(ALL.length);
    expect(order.slice(3)).toEqual(['tags', 'due', 'ok', 'owner', 'link', 'notes']);
  });

  it('hides hidden properties but never the title', () => {
    const vis = visibleProperties(ALL, {
      propertyOrder: [],
      hiddenPropertyIds: ['title', 'tags', 'notes'],
    }).map((p) => p.id);
    expect(vis).toEqual(['title', 'status', 'points', 'due', 'ok', 'owner', 'link']);
  });

  it('swaps neighbours but never moves the title', () => {
    const ordered = orderedProperties(ALL, { propertyOrder: [] });
    expect(reorderedIds(ordered, 'points', -1)?.slice(0, 4)).toEqual([
      'title',
      'status',
      'points',
      'tags',
    ]);
    expect(reorderedIds(ordered, 'status', -1)).toBeNull();
    expect(reorderedIds(ordered, 'title', 1)).toBeNull();
    expect(reorderedIds(ordered, 'notes', 1)).toBeNull();
    expect(reorderedIds(ordered, 'missing', 1)).toBeNull();
  });
});

describe('cell parsing', () => {
  it.each([
    ['text', 'hello', 'hello'],
    ['text', '   ', null],
    ['number', '42', 42],
    ['number', ' -3.5 ', -3.5],
    ['number', '1,234.5', 1234.5],
    ['number', '12%', 12],
    ['number', '1e3', 1000],
    ['number', '-0', 0],
    ['number', '', null],
    ['url', 'example.com/a', 'https://example.com/a'],
    ['url', 'http://x.org', 'http://x.org'],
    ['date', '2026-02-28', '2026-02-28'],
    ['date', '', null],
  ] as const)('%s %j → %j', (type, raw, value) => {
    expect(parseCellInput(type, raw)).toEqual({ ok: true, value });
  });

  it.each([
    ['number', 'abc', 'number'],
    ['number', '1,23', 'number'],
    ['number', '1e999', 'number'],
    ['url', 'javascript:alert(1)', 'url'],
    ['url', 'ftp://x.org', 'url'],
    ['url', 'localhost', 'url'],
    ['date', '2026-13-01', 'date'],
    ['date', '01/02/2026', 'date'],
  ] as const)('%s %j is rejected', (type, raw, error) => {
    expect(parseCellInput(type, raw)).toEqual({ ok: false, error });
  });

  it('prefills editors with the current value', () => {
    expect(editableText(points, 3.25)).toBe('3.25');
    expect(editableText(notes, 'x')).toBe('x');
    expect(editableText(notes, undefined)).toBe('');
    expect(editableText(points, ['a'])).toBe('');
  });
});

describe('cell formatting', () => {
  const ctx = {
    locale: 'en',
    memberName: (id: string) => (id === U1 ? 'Ada' : undefined),
    formatCalendarDate: (d: string) => `D(${d})`,
  };
  it('formats each type as text', () => {
    expect(formatCellText(title, 'Row', ctx)).toBe('Row');
    expect(formatCellText(points, 1234.5, ctx)).toBe('1,234.5');
    expect(formatCellText(status, 'done', ctx)).toBe('Done');
    expect(formatCellText(status, 'deleted-option', ctx)).toBe('');
    expect(formatCellText(tags, ['t2', 'x', 't1'], ctx)).toBe('Two, One');
    expect(formatCellText(due, '2026-03-01', ctx)).toBe('D(2026-03-01)');
    expect(formatCellText(due, 'not-a-date', ctx)).toBe('');
    expect(formatCellText(ok, true, ctx)).toBe('✓');
    expect(formatCellText(ok, false, ctx)).toBe('');
    expect(formatCellText(owner, U1, ctx)).toBe('Ada');
    expect(formatCellText(owner, U2, ctx)).toBe('');
    expect(formatCellText(link, 'https://a.b', ctx)).toBe('https://a.b');
    expect(formatCellText(notes, undefined, ctx)).toBe('');
  });

  it('formats numbers per format and locale', () => {
    expect(formatNumber(1234.5, { numberFormat: 'currency', currency: 'EUR' }, 'en')).toBe(
      '€1,234.50',
    );
    expect(formatNumber(12.5, { numberFormat: 'percent' }, 'en')).toBe('12.5%');
    expect(formatNumber(1234.5, {}, 'tr')).toBe('1.234,5');
    // invalid currency codes fall back to the raw number
    expect(formatNumber(3, { numberFormat: 'currency', currency: 'X' }, 'en')).toBe('3');
  });
});

describe('optimistic cell edits', () => {
  it('updates title, values and clears cells like the server', () => {
    const r = row('r1', { status: 'todo', ok: true });
    expect(withCell(r, title, '  New  ').title).toBe('New');
    expect(withCell(r, status, 'done').values.status).toBe('done');
    expect('status' in withCell(r, status, null).values).toBe(false);
    expect(withCell(r, ok, false).values.ok).toBe(false);
    expect(withCell(r, ok, true).values.ok).toBe(true);
    expect(r.values.status).toBe('todo'); // immutable
    expect(cellOf(r, title)).toBe('r1');
    expect(cellOf(r, status)).toBe('todo');
    expect(cellPatch(title, 'T')).toEqual({ title: 'T' });
    expect(cellPatch(status, null)).toEqual({ values: { status: null } });
  });
});

describe('board', () => {
  const board: Board = {
    groupByPropertyId: 'status',
    groups: [
      { key: null, count: 1, rows: [row('a')], hasMore: false },
      { key: 'todo', count: 30, rows: [row('b', { status: 'todo' })], hasMore: true },
      { key: 'done', count: 0, rows: [], hasMore: false },
    ],
  };

  it('computes group keys and the group-key parameter', () => {
    expect(groupKeysOf(row('x', { status: 'todo' }), status)).toEqual(['todo']);
    expect(groupKeysOf(row('x'), status)).toEqual([null]);
    expect(groupKeysOf(row('x', { tags: ['t1', 't2'] }), tags)).toEqual(['t1', 't2']);
    expect(groupKeysOf(row('x', { ok: false }), ok)).toEqual([false]);
    expect(groupKeyParam(null)).toBe('null');
    expect(groupKeyParam(true)).toBe('true');
    expect(groupKeyParam('todo')).toBe('todo');
  });

  it('derives the new value when a card moves between groups', () => {
    expect(valueForGroupMove(status, 'todo', 'todo', 'done')).toBe('done');
    expect(valueForGroupMove(status, 'todo', 'todo', null)).toBeNull();
    expect(valueForGroupMove(owner, undefined, null, U1)).toBe(U1);
    expect(valueForGroupMove(ok, false, false, true)).toBe(true);
    expect(valueForGroupMove(ok, true, true, false)).toBe(false);
    expect(valueForGroupMove(tags, ['t1', 't2'], 't1', 't3')).toEqual(['t2', 't3']);
    expect(valueForGroupMove(tags, ['t1', 't2'], 't1', 't2')).toEqual(['t2']);
    expect(valueForGroupMove(tags, ['t1'], 't1', null)).toBeNull();
    expect(valueForGroupMove(tags, undefined, null, 't1')).toEqual(['t1']);
  });

  it('moves cards and counts optimistically (and is reversible by snapshot)', () => {
    const moved = row('b', { status: 'done' });
    const next = moveCard(board, 'b', 'todo', 'done', moved);
    expect(next.groups.map((g) => [g.key, g.count, g.rows.map((r) => r.id)])).toEqual([
      [null, 1, ['a']],
      ['todo', 29, []],
      ['done', 1, ['b']],
    ]);
    expect(next.groups[2]!.rows[0]).toBe(moved);
    // the original board is untouched (rollback = restore the snapshot)
    expect(board.groups[1]!.rows.map((r) => r.id)).toEqual(['b']);
    expect(moveCard(board, 'b', 'todo', 'todo', moved)).toBe(board);
  });

  it('does not duplicate a multi-select card already in the target group', () => {
    const multi: Board = {
      groupByPropertyId: 'tags',
      groups: [
        { key: 't1', count: 1, rows: [row('x', { tags: ['t1', 't2'] })], hasMore: false },
        { key: 't2', count: 1, rows: [row('x', { tags: ['t1', 't2'] })], hasMore: false },
      ],
    };
    const updated = row('x', { tags: ['t2'] });
    const next = moveCard(multi, 'x', 't1', 't2', updated);
    expect(next.groups.map((g) => [g.key, g.count, g.rows.length])).toEqual([
      ['t1', 0, 0],
      ['t2', 1, 1],
    ]);
    expect(next.groups[1]!.rows[0]).toBe(updated);
  });

  it('patches a row wherever it appears', () => {
    const r = row('b', { status: 'todo' }, 'Renamed');
    const next = patchBoardRow(board, r);
    expect(next.groups[1]!.rows[0]!.title).toBe('Renamed');
    expect(next.groups[0]).toBe(board.groups[0]);
  });
});
