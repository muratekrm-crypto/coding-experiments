import { describe, expect, it } from 'vitest';
import {
  databaseViewConfigSchema,
  parsePropertyConfig,
  rowMatchesFilter,
  rowMatchesView,
  sortRows,
  validateFilter,
  validatePropertyValue,
  type DatabasePropertyLike,
  type RowLike,
} from '../src/domain/database.js';

const P = {
  name: '10000000-0000-7000-8000-000000000001',
  qty: '10000000-0000-7000-8000-000000000002',
  status: '10000000-0000-7000-8000-000000000003',
  tags: '10000000-0000-7000-8000-000000000004',
  due: '10000000-0000-7000-8000-000000000005',
  done: '10000000-0000-7000-8000-000000000006',
  owner: '10000000-0000-7000-8000-000000000007',
  link: '10000000-0000-7000-8000-000000000008',
};

const props: DatabasePropertyLike[] = [
  { id: P.name, type: 'TEXT', config: {} },
  { id: P.qty, type: 'NUMBER', config: parsePropertyConfig('NUMBER', {}) },
  {
    id: P.status,
    type: 'SELECT',
    config: parsePropertyConfig('SELECT', {
      options: [
        { id: 'todo', name: 'Todo', color: 'gray' },
        { id: 'doing', name: 'Doing', color: 'blue' },
        { id: 'done', name: 'Done', color: 'green' },
      ],
    }),
  },
  {
    id: P.tags,
    type: 'MULTI_SELECT',
    config: parsePropertyConfig('MULTI_SELECT', {
      options: [
        { id: 'a', name: 'A', color: 'red' },
        { id: 'b', name: 'B', color: 'pink' },
      ],
    }),
  },
  { id: P.due, type: 'DATE', config: parsePropertyConfig('DATE', {}) },
  { id: P.done, type: 'CHECKBOX', config: {} },
  { id: P.owner, type: 'PERSON', config: {} },
  { id: P.link, type: 'URL', config: {} },
];
const byId = new Map(props.map((p) => [p.id, p]));
const prop = (id: string) => byId.get(id) as DatabasePropertyLike;

const rows: RowLike[] = [
  {
    id: 'r1',
    position: 'a0',
    values: {
      [P.name]: 'Apple',
      [P.qty]: 5,
      [P.status]: 'done',
      [P.tags]: ['a'],
      [P.due]: '2024-01-10',
      [P.done]: true,
    },
  },
  {
    id: 'r2',
    position: 'a1',
    values: {
      [P.name]: 'banana',
      [P.qty]: 12,
      [P.status]: 'todo',
      [P.tags]: ['a', 'b'],
      [P.due]: '2024-02-01',
    },
  },
  { id: 'r3', position: 'a2', values: { [P.name]: 'Cherry', [P.qty]: -1, [P.status]: 'doing' } },
  { id: 'r4', position: 'a3', values: {} },
];

describe('property values', () => {
  it('validates and normalizes by type', () => {
    expect(validatePropertyValue(prop(P.qty), '5')).toMatchObject({ ok: false });
    expect(validatePropertyValue(prop(P.qty), Number.POSITIVE_INFINITY)).toMatchObject({
      ok: false,
    });
    expect(validatePropertyValue(prop(P.status), 'nope')).toMatchObject({ ok: false });
    expect(validatePropertyValue(prop(P.tags), ['a', 'a', 'b'])).toEqual({
      ok: true,
      value: ['a', 'b'],
    });
    expect(validatePropertyValue(prop(P.tags), [])).toEqual({ ok: true, value: null });
    expect(validatePropertyValue(prop(P.due), '2024-02-30')).toMatchObject({ ok: false });
    expect(validatePropertyValue(prop(P.link), 'javascript:alert(1)')).toMatchObject({ ok: false });
    expect(validatePropertyValue(prop(P.link), 'https://x.dev')).toEqual({
      ok: true,
      value: 'https://x.dev',
    });
    expect(validatePropertyValue(prop(P.name), '')).toEqual({ ok: true, value: null });
    expect(validatePropertyValue(prop(P.owner), ['NOT-A-UUID'])).toMatchObject({ ok: false });
  });

  it('rejects duplicate select option ids in config', () => {
    expect(() =>
      parsePropertyConfig('SELECT', {
        options: [
          { id: 'x', name: 'X', color: 'red' },
          { id: 'x', name: 'Y', color: 'red' },
        ],
      }),
    ).toThrow();
  });
});

describe('filters', () => {
  const ids = (filter: Parameters<typeof rowMatchesFilter>[1]) =>
    rows.filter((r) => rowMatchesFilter(r, filter, prop(filter.propertyId))).map((r) => r.id);

  it('text', () => {
    expect(ids({ propertyId: P.name, op: 'contains', value: 'AN' })).toEqual(['r2']);
    expect(ids({ propertyId: P.name, op: 'not_contains', value: 'an' })).toEqual([
      'r1',
      'r3',
      'r4',
    ]);
    expect(ids({ propertyId: P.name, op: 'starts_with', value: 'ch' })).toEqual(['r3']);
    expect(ids({ propertyId: P.name, op: 'is_empty' })).toEqual(['r4']);
  });

  it('number', () => {
    expect(ids({ propertyId: P.qty, op: 'gt', value: 4 })).toEqual(['r1', 'r2']);
    expect(ids({ propertyId: P.qty, op: 'lte', value: 5 })).toEqual(['r1', 'r3']);
    expect(ids({ propertyId: P.qty, op: 'neq', value: 5 })).toEqual(['r2', 'r3', 'r4']);
  });

  it('select & multi-select', () => {
    expect(ids({ propertyId: P.status, op: 'in', value: ['todo', 'doing'] })).toEqual(['r2', 'r3']);
    expect(ids({ propertyId: P.status, op: 'neq', value: 'done' })).toEqual(['r2', 'r3', 'r4']);
    expect(ids({ propertyId: P.tags, op: 'contains', value: 'b' })).toEqual(['r2']);
    expect(ids({ propertyId: P.tags, op: 'not_contains', value: 'b' })).toEqual(['r1', 'r3', 'r4']);
  });

  it('date (by calendar day) and checkbox (missing = unchecked)', () => {
    expect(ids({ propertyId: P.due, op: 'before', value: '2024-02-01' })).toEqual(['r1']);
    expect(ids({ propertyId: P.due, op: 'on_or_before', value: '2024-02-01' })).toEqual([
      'r1',
      'r2',
    ]);
    expect(ids({ propertyId: P.done, op: 'eq', value: false })).toEqual(['r2', 'r3', 'r4']);
  });

  it('view conjunctions', () => {
    const cfg = databaseViewConfigSchema.parse({
      conjunction: 'or',
      filters: [
        { propertyId: P.status, op: 'eq', value: 'done' },
        { propertyId: P.qty, op: 'lt', value: 0 },
      ],
    });
    expect(rows.filter((r) => rowMatchesView(r, cfg, byId)).map((r) => r.id)).toEqual(['r1', 'r3']);
    expect(
      rows.filter((r) => rowMatchesView(r, { ...cfg, conjunction: 'and' }, byId)).map((r) => r.id),
    ).toEqual([]);
  });

  it('validateFilter rejects operators that do not fit the type', () => {
    expect(validateFilter({ propertyId: P.qty, op: 'contains', value: 'x' }, prop(P.qty)).ok).toBe(
      false,
    );
    expect(validateFilter({ propertyId: P.qty, op: 'gt', value: 'x' }, prop(P.qty)).ok).toBe(false);
    expect(validateFilter({ propertyId: P.qty, op: 'gt', value: 3 }, prop(P.qty)).ok).toBe(true);
    expect(validateFilter({ propertyId: P.qty, op: 'is_empty' }, undefined).ok).toBe(false);
  });
});

describe('sorting', () => {
  it('sorts case-insensitively, empties last in both directions, select by option order', () => {
    const asc = sortRows(rows, [{ propertyId: P.name, direction: 'asc' }], byId).map((r) => r.id);
    expect(asc).toEqual(['r1', 'r2', 'r3', 'r4']);
    const desc = sortRows(rows, [{ propertyId: P.name, direction: 'desc' }], byId).map((r) => r.id);
    expect(desc).toEqual(['r3', 'r2', 'r1', 'r4']);
    const bySelect = sortRows(rows, [{ propertyId: P.status, direction: 'asc' }], byId).map(
      (r) => r.id,
    );
    expect(bySelect).toEqual(['r2', 'r3', 'r1', 'r4']);
  });

  it('falls back to manual position, then id', () => {
    const shuffled = [rows[3], rows[1], rows[0], rows[2]] as RowLike[];
    expect(sortRows(shuffled, [], byId).map((r) => r.id)).toEqual(['r1', 'r2', 'r3', 'r4']);
  });

  it('ignores sorts on unsortable property types', () => {
    expect(
      sortRows(rows, [{ propertyId: P.tags, direction: 'desc' }], byId).map((r) => r.id),
    ).toEqual(['r1', 'r2', 'r3', 'r4']);
  });
});
