import { describe, expect, it } from 'vitest';
import type { PropertyDef } from './model';
import {
  defaultViewConfig,
  readViewConfig,
  sanitizeViewConfig,
  validateFilter,
  validateViewConfig,
} from './view-config';

const P = (
  id: string,
  type: PropertyDef['type'],
  extra: Partial<PropertyDef> = {},
): PropertyDef => ({
  id,
  name: id,
  type,
  isTitle: false,
  options:
    type === 'select' || type === 'multi_select'
      ? [
          { id: 'o1', name: 'One', color: 'red' },
          { id: 'o2', name: 'Two', color: 'blue' },
        ]
      : [],
  ...extra,
});

const props = new Map(
  [
    P('title', 'text', { isTitle: true }),
    P('num', 'number'),
    P('sel', 'select'),
    P('multi', 'multi_select'),
    P('chk', 'checkbox'),
    P('who', 'person'),
  ].map((p) => [p.id, p]),
);

describe('validateFilter', () => {
  it('accepts operators of the property type only', () => {
    expect(
      validateFilter(props.get('title'), { propertyId: 'title', op: 'contains', value: 'x' }).ok,
    ).toBe(true);
    expect(
      validateFilter(props.get('num'), { propertyId: 'num', op: 'contains', value: 'x' }).ok,
    ).toBe(false);
    expect(validateFilter(props.get('chk'), { propertyId: 'chk', op: 'is_empty' }).ok).toBe(false);
    expect(
      validateFilter(props.get('multi'), { propertyId: 'multi', op: 'eq', value: 'o1' }).ok,
    ).toBe(false);
    expect(validateFilter(undefined, { propertyId: 'zzz', op: 'is_empty' }).ok).toBe(false);
  });

  it('normalizes values (dedupe lists, lower-case ids, drop null for valueless ops)', () => {
    expect(
      validateFilter(props.get('sel'), { propertyId: 'sel', op: 'in', value: ['o1', 'o1', 'o2'] }),
    ).toEqual({
      ok: true,
      filter: { propertyId: 'sel', op: 'in', value: ['o1', 'o2'] },
    });
    expect(
      validateFilter(props.get('num'), { propertyId: 'num', op: 'is_empty', value: null }),
    ).toEqual({
      ok: true,
      filter: { propertyId: 'num', op: 'is_empty' },
    });
    expect(
      validateFilter(props.get('who'), {
        propertyId: 'who',
        op: 'eq',
        value: 'AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA',
      }),
    ).toEqual({
      ok: true,
      filter: { propertyId: 'who', op: 'eq', value: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' },
    });
    expect(
      validateFilter(props.get('sel'), { propertyId: 'sel', op: 'in', value: ['o1', 'o9'] }).ok,
    ).toBe(false);
  });
});

describe('validateViewConfig', () => {
  it('requires a groupable group-by for boards', () => {
    const base = defaultViewConfig();
    expect(validateViewConfig({}, base, 'board', props, 'c').issues).toHaveLength(1);
    expect(
      validateViewConfig({ groupByPropertyId: 'num' }, base, 'board', props, 'c').issues,
    ).toHaveLength(1);
    expect(
      validateViewConfig({ groupByPropertyId: 'chk' }, base, 'board', props, 'c').issues,
    ).toEqual([]);
    expect(validateViewConfig({}, base, 'table', props, 'c').issues).toEqual([]);
  });
});

describe('sanitizeViewConfig', () => {
  it('drops dangling references and prunes list filters', () => {
    const config = {
      ...defaultViewConfig(),
      filters: [
        { propertyId: 'sel', op: 'in' as const, value: ['o1', 'gone'] },
        { propertyId: 'sel', op: 'eq' as const, value: 'gone' },
        { propertyId: 'deleted', op: 'is_empty' as const },
        { propertyId: 'num', op: 'gt' as const, value: 1 },
      ],
      sorts: [
        { propertyId: 'deleted', direction: 'asc' as const },
        { propertyId: 'num', direction: 'desc' as const },
      ],
      hiddenPropertyIds: ['deleted', 'num'],
      propertyOrder: ['num', 'deleted'],
      columnWidths: { deleted: 100, num: 120 },
      groupByPropertyId: 'deleted',
    };
    expect(sanitizeViewConfig(config, props)).toEqual({
      filters: [
        { propertyId: 'sel', op: 'in', value: ['o1'] },
        { propertyId: 'num', op: 'gt', value: 1 },
      ],
      filterMatch: 'all',
      sorts: [{ propertyId: 'num', direction: 'desc' }],
      hiddenPropertyIds: ['num'],
      propertyOrder: ['num'],
      columnWidths: { num: 120 },
      groupByPropertyId: null,
    });
    // Every filter on a retyped property goes, even if still syntactically valid.
    expect(sanitizeViewConfig(config, props, 'num').filters).toEqual([
      { propertyId: 'sel', op: 'in', value: ['o1'] },
    ]);
  });

  it('is idempotent', () => {
    const config = {
      ...defaultViewConfig(),
      filters: [{ propertyId: 'sel', op: 'in' as const, value: ['o1', 'x'] }],
    };
    const once = sanitizeViewConfig(config, props);
    expect(sanitizeViewConfig(once, props)).toEqual(once);
  });
});

describe('readViewConfig', () => {
  it('falls back to defaults for malformed stored configs', () => {
    expect(readViewConfig(null)).toEqual(defaultViewConfig());
    expect(readViewConfig({ filters: 'nope' })).toEqual(defaultViewConfig());
    expect(readViewConfig({ sorts: [{ propertyId: 'a', direction: 'desc' }] }).sorts).toEqual([
      { propertyId: 'a', direction: 'desc' },
    ]);
  });
});
