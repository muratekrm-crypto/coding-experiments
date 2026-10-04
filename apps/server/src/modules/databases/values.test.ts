import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { LIMITS } from '@nexus/shared';
import type { PropertyDef, SelectOption } from './model';
import {
  convertColumn,
  displayText,
  parseStrictNumber,
  resolveOptions,
  truncate,
  validateCell,
  validateRowInput,
} from './values';

const ids = () => {
  let n = 0;
  return () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
};

const prop = (type: PropertyDef['type'], options: SelectOption[] = []): PropertyDef => ({
  id: '11111111-1111-4111-8111-111111111111',
  name: 'P',
  type,
  isTitle: false,
  options,
});

const OPTS: SelectOption[] = [
  { id: 'a', name: 'Alpha', color: 'red' },
  { id: 'b', name: 'Beta', color: 'blue' },
];
const ctx = () => ({ userNames: new Map([['u1', 'Ada Lovelace']]), newOptionId: ids() });
const convertOne = (
  from: PropertyDef,
  toType: PropertyDef['type'],
  value: unknown,
  options: SelectOption[] = [],
) => convertColumn(from, { type: toType, options }, [{ rowId: 'r', value }], ctx()).cells[0]!.value;

describe('validateCell', () => {
  it('normalizes accepted values per type', () => {
    expect(validateCell(prop('text'), 'a\r\nb')).toEqual({ ok: true, value: 'a\nb' });
    expect(validateCell(prop('text'), ' \n ')).toEqual({ ok: true, value: null });
    expect(validateCell(prop('number'), -0)).toEqual({ ok: true, value: 0 });
    expect(validateCell(prop('checkbox'), false)).toEqual({ ok: true, value: null });
    expect(validateCell(prop('url'), ' https://x.dev ')).toEqual({
      ok: true,
      value: 'https://x.dev',
    });
    expect(validateCell(prop('multi_select', OPTS), ['b', 'a', 'b'])).toEqual({
      ok: true,
      value: ['b', 'a'],
    });
    expect(validateCell(prop('person'), 'AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA')).toEqual({
      ok: true,
      value: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    });
    for (const type of ['text', 'number', 'select', 'date', 'person'] as const)
      expect(validateCell(prop(type, OPTS), null)).toEqual({ ok: true, value: null });
  });

  it('rejects malformed values', () => {
    const bad: Array<[PropertyDef['type'], unknown]> = [
      ['text', 'x'.repeat(10_001)],
      ['text', 'a\u0000b'],
      ['number', Number.NaN],
      ['number', Number.POSITIVE_INFINITY],
      ['number', '3'],
      ['date', '2023-02-29'],
      ['checkbox', 0],
      ['url', 'javascript:alert(1)'],
      ['url', `https://x.dev/${'a'.repeat(LIMITS.urlMax)}`],
      ['select', 'c'],
      ['multi_select', ['a', 'c']],
      ['multi_select', 'a'],
      ['person', 'not-a-uuid'],
    ];
    for (const [type, value] of bad)
      expect(validateCell(prop(type, OPTS), value).ok, type).toBe(false);
  });

  it('validateRowInput reports paths and routes the title property to the title', () => {
    const title: PropertyDef = { ...prop('text'), id: 'title', isTitle: true };
    const num = { ...prop('number'), id: 'num' };
    const person = { ...prop('person'), id: 'who' };
    const r = validateRowInput(
      [title, num, person],
      {
        values: { title: '  T  ', num: 'x', who: '22222222-2222-4222-8222-222222222222', nope: 1 },
      },
      'body',
    );
    expect(r.title).toBe('T');
    expect(r.issues.map((i) => i.path)).toEqual(['body.values.num', 'body.values.nope']);
    expect(r.persons).toEqual([
      { path: 'body.values.who', userId: '22222222-2222-4222-8222-222222222222' },
    ]);
  });
});

describe('resolveOptions', () => {
  it('keeps known ids, creates new ones, rejects unknown ids and duplicate names', () => {
    const ok = resolveOptions(OPTS, [{ id: 'b', name: 'Beta 2' }, { name: 'Gamma' }], ids(), 'p');
    expect(ok.issues).toEqual([]);
    expect(ok.options).toEqual([
      { id: 'b', name: 'Beta 2', color: 'blue' },
      { id: '00000000-0000-4000-8000-000000000001', name: 'Gamma', color: 'brown' },
    ]);
    const bad = resolveOptions(
      OPTS,
      [{ id: 'zzz', name: 'x' }, { name: 'X' }, { name: 'x ' }],
      ids(),
      'p',
    );
    expect(bad.issues.map((i) => i.path)).toEqual(['p.0.id', 'p.1.name', 'p.2.name']);
  });
});

describe('convertColumn rules', () => {
  it('converts scalars deterministically', () => {
    expect(convertOne(prop('number'), 'text', 1e21)).toBe('1e+21');
    expect(convertOne(prop('text'), 'number', ' -1.5e2 ')).toBe(-150);
    expect(convertOne(prop('text'), 'number', '1,000')).toBeNull();
    expect(convertOne(prop('text'), 'number', 'Infinity')).toBeNull();
    expect(convertOne(prop('checkbox'), 'number', true)).toBe(1);
    expect(convertOne(prop('checkbox'), 'text', true)).toBe('true');
    expect(convertOne(prop('number'), 'checkbox', 0)).toBeNull();
    expect(convertOne(prop('number'), 'checkbox', -3)).toBe(true);
    expect(convertOne(prop('text'), 'checkbox', ' Yes ')).toBe(true);
    expect(convertOne(prop('text'), 'checkbox', 'nope')).toBeNull();
    expect(convertOne(prop('text'), 'date', '2024-02-29')).toBe('2024-02-29');
    expect(convertOne(prop('text'), 'date', '2024-02-30')).toBeNull();
    expect(convertOne(prop('text'), 'url', 'http://x.y')).toBe('http://x.y');
    expect(convertOne(prop('text'), 'url', 'x.y')).toBeNull();
    expect(convertOne(prop('person'), 'text', 'u1')).toBe('Ada Lovelace');
    expect(convertOne(prop('person'), 'text', 'unknown')).toBeNull();
    expect(convertOne(prop('text'), 'person', 'Ada Lovelace')).toBeNull();
    expect(convertOne(prop('select', OPTS), 'text', 'b')).toBe('Beta');
    expect(convertOne(prop('multi_select', OPTS), 'text', ['b', 'a'])).toBe('Beta, Alpha');
    expect(convertOne(prop('multi_select', OPTS), 'select', ['b', 'a'], OPTS)).toBe('b');
    expect(convertOne(prop('select', OPTS), 'multi_select', 'a', OPTS)).toEqual(['a']);
    expect(convertOne(prop('text'), 'text', 'same')).toBe('same');
  });

  it('creates options in order of first appearance and respects the option limit', () => {
    const res = convertColumn(
      prop('text'),
      { type: 'multi_select', options: [{ id: 'x', name: 'Existing', color: 'red' }] },
      [
        { rowId: '1', value: 'b, existing' },
        { rowId: '2', value: 'A,b,,a' },
        { rowId: '3', value: undefined },
      ],
      ctx(),
    );
    expect(res.options.map((o) => o.name)).toEqual(['Existing', 'b', 'A']);
    const [, b, a] = res.options.map((o) => o.id);
    expect(res.cells.map((c) => c.value)).toEqual([[b, 'x'], [a, b], null]);

    const many = Array.from({ length: LIMITS.databaseSelectOptionsMax + 5 }, (_, i) => ({
      rowId: String(i),
      value: `v${i}`,
    }));
    const capped = convertColumn(prop('text'), { type: 'select', options: [] }, many, ctx());
    expect(capped.options).toHaveLength(LIMITS.databaseSelectOptionsMax);
    expect(capped.cells.filter((c) => c.value === null)).toHaveLength(5);
  });

  it('prunes removed options within the same type', () => {
    const kept = [OPTS[0]!];
    const sel = convertColumn(
      prop('select', OPTS),
      { type: 'select', options: kept },
      [
        { rowId: '1', value: 'a' },
        { rowId: '2', value: 'b' },
      ],
      ctx(),
    );
    expect(sel.cells.map((c) => c.value)).toEqual(['a', null]);
    const multi = convertColumn(
      prop('multi_select', OPTS),
      { type: 'multi_select', options: kept },
      [
        { rowId: '1', value: ['a', 'b'] },
        { rowId: '2', value: ['b'] },
      ],
      ctx(),
    );
    expect(multi.cells.map((c) => c.value)).toEqual([['a'], null]);
  });

  // Property-based round trips.
  it('number → text → number is the identity for every finite number', () => {
    fc.assert(
      fc.property(fc.double({ noNaN: true, noDefaultInfinity: true }), (n) => {
        const text = convertOne(prop('number'), 'text', n);
        const back = convertOne(prop('text'), 'number', text);
        expect(back).toBe(Object.is(n, -0) ? 0 : n);
      }),
    );
  });

  it('date and checkbox survive a round trip through text', () => {
    fc.assert(
      fc.property(
        fc.date({
          min: new Date('1900-01-01T00:00:00Z'),
          max: new Date('2999-12-31T00:00:00Z'),
          noInvalidDate: true,
        }),
        fc.boolean(),
        (d, checked) => {
          const iso = d.toISOString().slice(0, 10);
          expect(convertOne(prop('text'), 'date', convertOne(prop('date'), 'text', iso))).toBe(iso);
          const viaText = convertOne(prop('checkbox'), 'text', checked);
          expect(convertOne(prop('text'), 'checkbox', viaText)).toBe(checked ? true : null);
        },
      ),
    );
  });

  it('select → text → select maps every value back to an option with the same name', () => {
    const name = fc
      .string({ unit: fc.constantFrom('a', 'b', 'c', 'D', ' '), minLength: 1, maxLength: 5 })
      .filter((s) => s.trim() !== '');
    fc.assert(
      fc.property(
        fc.uniqueArray(name, {
          minLength: 1,
          maxLength: 6,
          selector: (s) => s.replace(/\s+/g, ' ').trim().toLowerCase(),
        }),
        fc.array(fc.nat(), { maxLength: 12 }),
        (names, picks) => {
          const options = names.map((n, i) => ({
            id: `o${i}`,
            name: n.trim(),
            color: 'default' as const,
          }));
          const from = prop('select', options);
          const cells = picks.map((p, i) => ({
            rowId: String(i),
            value: options[p % options.length]!.id,
          }));
          const text = convertColumn(from, { type: 'text', options: [] }, cells, ctx());
          const textProp = prop('text');
          const back = convertColumn(
            textProp,
            { type: 'select', options: [] },
            text.cells.map((c) => ({ rowId: c.rowId, value: c.value })),
            ctx(),
          );
          back.cells.forEach((c, i) => {
            const original = options.find((o) => o.id === cells[i]!.value)!;
            const now = back.options.find((o) => o.id === c.value)!;
            const key = (n: string) => n.replace(/\s+/g, ' ').toLowerCase();
            expect(key(now.name)).toBe(key(original.name));
          });
        },
      ),
    );
  });

  it('is deterministic and every output is a valid cell of the target type', () => {
    const types = [
      'text',
      'number',
      'select',
      'multi_select',
      'date',
      'checkbox',
      'person',
      'url',
    ] as const;
    const anyValue = fc.oneof(
      fc.string({ maxLength: 12 }),
      fc.double({ noNaN: true, noDefaultInfinity: true }),
      fc.boolean(),
      fc.constantFrom('2024-01-31', 'https://e.x', 'a', 'b', 'u1', 'Alpha, Beta'),
      fc.subarray(['a', 'b']),
    );
    fc.assert(
      fc.property(
        fc.constantFrom(...types),
        fc.constantFrom(...types),
        fc.array(anyValue, { maxLength: 8 }),
        (from, to, values) => {
          const cells = values.map((value, i) => ({ rowId: String(i), value }));
          const run = () =>
            convertColumn(
              prop(from, OPTS),
              { type: to, options: to === 'select' || to === 'multi_select' ? OPTS : [] },
              cells,
              ctx(),
            );
          const a = run();
          expect(run()).toEqual(a);
          // Identity conversions keep stored data as is; every real conversion must yield valid cells.
          if (from === to) return;
          const target = prop(to, a.options);
          for (const c of a.cells) {
            if (c.value === null) continue;
            const v = validateCell(target, c.value);
            expect(v.ok, `${from}→${to} ${JSON.stringify(c.value)}`).toBe(true);
          }
        },
      ),
    );
  });
});

describe('helpers', () => {
  it('truncate never splits a surrogate pair', () => {
    expect(truncate('ab😀', 3)).toBe('ab');
    expect(truncate('abc', 5)).toBe('abc');
  });

  it('parseStrictNumber accepts plain decimals only', () => {
    expect(parseStrictNumber('.5')).toBe(0.5);
    expect(parseStrictNumber('-0')).toBe(0);
    expect(parseStrictNumber('0x10')).toBeNull();
    expect(parseStrictNumber('1e999')).toBeNull();
    expect(parseStrictNumber('')).toBeNull();
  });

  it('parseStrictNumber runs in linear time on hostile cells (security review SR-05)', () => {
    // The former /\d+\.?\d*/ shape backtracked O(n²): ~0.2 s per 10 000-digit cell, and a
    // property conversion parses every cell of the column on the API event loop.
    const hostile = [
      '1'.repeat(10_000) + 'x', // DATABASE_TEXT_MAX: the longest text cell
      '9'.repeat(10_000) + '.e',
      '-' + '7'.repeat(10_000) + 'e',
    ];
    const started = performance.now();
    for (const s of hostile) expect(parseStrictNumber(s)).toBeNull();
    expect(performance.now() - started).toBeLessThan(50);
  });

  it('parseStrictNumber accepts exactly the plain decimal grammar', () => {
    const reference = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/; // old, quadratic, same language
    fc.assert(
      fc.property(fc.stringMatching(/^[-+0-9.eE x]{0,12}$/), (s) => {
        const t = s.trim();
        const expected = reference.test(t) && Number.isFinite(Number(t));
        expect(parseStrictNumber(s) !== null).toBe(expected);
      }),
      { numRuns: 2000 },
    );
  });

  it('displayText renders option names and skips unknown ids', () => {
    expect(displayText(prop('multi_select', OPTS), ['a', 'zzz'], new Map())).toBe('Alpha');
    expect(displayText(prop('select', OPTS), 'zzz', new Map())).toBeNull();
  });
});
