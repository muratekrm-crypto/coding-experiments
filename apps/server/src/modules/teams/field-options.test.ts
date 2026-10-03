import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { mergeOptions } from './field-options';

const option = (id: string, name: string, color?: string) => ({
  id,
  name,
  ...(color ? { color } : {}),
});

describe('mergeOptions', () => {
  it('keeps identities, renames in place, mints ids for new options and reports removals', () => {
    let n = 0;
    const result = mergeOptions(
      [option('a', 'Low'), option('b', 'Medium', '#111111'), option('c', 'High')],
      [{ id: 'b', name: 'Mid', color: '#ABCDEF' }, { name: 'Critical' }, { id: 'a', name: 'Low' }],
      () => `new-${++n}`,
    );
    expect(result).toEqual({
      ok: true,
      options: [option('b', 'Mid', '#abcdef'), option('new-1', 'Critical'), option('a', 'Low')],
      removedIds: ['c'],
    });
  });

  it('rejects ids that do not belong to the field', () => {
    const result = mergeOptions([option('a', 'A')], [{ id: 'zzz', name: 'Z' }], () => 'x');
    expect(result).toEqual({ ok: false, unknownIds: ['zzz'] });
  });

  it('removed ids are exactly the current ids not sent back (property)', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.uuid(), { maxLength: 15 }),
        fc.array(fc.boolean(), { maxLength: 15 }),
        fc.nat({ max: 5 }),
        (ids, keepFlags, added) => {
          const current = ids.map((id, i) => option(id, `Option ${i}`));
          const kept = current.filter((_, i) => keepFlags[i] ?? false);
          let n = 0;
          const result = mergeOptions(
            current,
            [
              ...kept.map((o) => ({ id: o.id, name: o.name })),
              ...Array.from({ length: added }, (_, i) => ({ name: `Added ${i}` })),
            ],
            () => `minted-${n++}`,
          );
          if (!result.ok) throw new Error('unexpected rejection');
          expect(result.options).toHaveLength(kept.length + added);
          expect(result.options.slice(0, kept.length).map((o) => o.id)).toEqual(
            kept.map((o) => o.id),
          );
          const keptIds = new Set(kept.map((o) => o.id));
          expect(result.removedIds).toEqual(ids.filter((id) => !keptIds.has(id)));
        },
      ),
    );
  });
});
