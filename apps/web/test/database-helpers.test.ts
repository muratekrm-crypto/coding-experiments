import type { DatabaseViewConfig } from '@nexus/shared';
import type { DatabaseDto, DatabasePropertyDto } from '@nexus/shared/schemas';
import { describe, expect, it } from 'vitest';
import { formatNumberValue, safeHttpUrl } from '@/components/databases/cells';
import { defaultFilter, orderedProperties, validFilters } from '@/components/databases/toolbar';
import { safeCaretColor } from '@/components/editor/collaborative-editor';

const prop = (
  id: string,
  type: DatabasePropertyDto['type'],
  extra: Partial<DatabasePropertyDto> = {},
): DatabasePropertyDto => ({
  id,
  name: id,
  type,
  config: {},
  position: id,
  isPrimary: false,
  ...extra,
});

const ID = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;

describe('safeHttpUrl', () => {
  it('accepts only http(s) URLs', () => {
    expect(safeHttpUrl('https://example.com/a?b=1')).toBe('https://example.com/a?b=1');
    expect(safeHttpUrl('http://example.com')).toBe('http://example.com/');
    expect(safeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(safeHttpUrl('data:text/html,<b>x</b>')).toBeNull();
    expect(safeHttpUrl('not a url')).toBeNull();
    expect(safeHttpUrl(42)).toBeNull();
  });
});

describe('formatNumberValue', () => {
  it('formats per the property format, percent values as stored', () => {
    expect(formatNumberValue(1234.5, prop('n', 'NUMBER'), 'en')).toBe('1,234.5');
    expect(
      formatNumberValue(45, prop('n', 'NUMBER', { config: { format: 'percent' } }), 'en'),
    ).toBe('45%');
    expect(
      formatNumberValue(3, prop('n', 'NUMBER', { config: { format: 'currency' } }), 'en'),
    ).toBe('3.00');
    expect(formatNumberValue(2.345, prop('n', 'NUMBER', { config: { precision: 1 } }), 'en')).toBe(
      '2.3',
    );
    expect(formatNumberValue(1234.5, prop('n', 'NUMBER'), 'tr')).toBe('1.234,5');
  });
});

describe('filters', () => {
  const props = [
    prop(ID(1), 'TEXT'),
    prop(ID(2), 'NUMBER'),
    prop(ID(3), 'DATE'),
    prop(ID(4), 'SELECT', { config: { options: [{ id: 'o1', name: 'One', color: 'gray' }] } }),
  ];
  it('starts each property type with a filter the API accepts (dates need a value)', () => {
    expect(validFilters([defaultFilter(props[0]!)], props)).toHaveLength(1);
    expect(validFilters([defaultFilter(props[1]!)], props)).toHaveLength(1);
    expect(validFilters([defaultFilter(props[3]!)], props)).toHaveLength(1);
    // An empty date is a draft until the user picks a day.
    expect(validFilters([defaultFilter(props[2]!)], props)).toHaveLength(0);
    expect(
      validFilters([{ ...defaultFilter(props[2]!), value: '2026-10-04' }], props),
    ).toHaveLength(1);
  });
  it('drops filters on unknown properties or with mismatched operators', () => {
    expect(validFilters([{ propertyId: ID(9), op: 'eq', value: 'x' }], props)).toHaveLength(0);
    expect(validFilters([{ propertyId: ID(2), op: 'contains', value: 'x' }], props)).toHaveLength(
      0,
    );
  });
});

describe('orderedProperties', () => {
  const database = {
    properties: [
      prop('c', 'TEXT', { position: 'a2' }),
      prop('title', 'TEXT', { position: 'a1', isPrimary: true }),
      prop('a', 'NUMBER', { position: 'a0' }),
      prop('b', 'DATE', { position: 'a3' }),
    ],
  } as unknown as DatabaseDto;
  const config = (propertyOrder: string[]) => ({ propertyOrder }) as unknown as DatabaseViewConfig;
  it('keeps the primary first, then the saved order, then the rest by position', () => {
    expect(orderedProperties(database, config([])).map((p) => p.id)).toEqual([
      'title',
      'a',
      'c',
      'b',
    ]);
    expect(orderedProperties(database, config(['b', 'missing', 'c'])).map((p) => p.id)).toEqual([
      'title',
      'b',
      'c',
      'a',
    ]);
  });
});

describe('safeCaretColor', () => {
  it('passes plain hex colors and replaces anything else', () => {
    expect(safeCaretColor('#1d4ed8')).toBe('#1d4ed8');
    expect(safeCaretColor('red; background: url(https://evil.example/x)')).toBe('#4b5563');
    expect(safeCaretColor('#fff')).toBe('#4b5563');
    expect(safeCaretColor(undefined)).toBe('#4b5563');
  });
});
