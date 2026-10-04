import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Issue } from '@/lib/api/issues';
import { groupRelations } from '../relations';
import { progressOf } from '../sub-issues';

const rel = (id: string, type: Issue['relations'][number]['type'], identifier: string) => ({
  id,
  type,
  issue: {
    id: `i-${id}`,
    identifier,
    title: identifier,
    state: { id: 's', name: 'Todo', type: 'unstarted' as const, color: '#888' },
  },
});

describe('groupRelations', () => {
  it('groups by type in display order, identifiers sorted numerically', () => {
    const groups = groupRelations([
      rel('1', 'relates', 'ENG-10'),
      rel('2', 'blocks', 'ENG-3'),
      rel('3', 'relates', 'ENG-9'),
      rel('4', 'blocked_by', 'OPS-1'),
    ]);
    expect(groups.map((g) => [g.type, g.items.map((r) => r.issue.identifier)])).toEqual([
      ['blocked_by', ['OPS-1']],
      ['blocks', ['ENG-3']],
      ['relates', ['ENG-9', 'ENG-10']],
    ]);
    expect(groupRelations([])).toEqual([]);
  });
});

describe('progressOf', () => {
  it('is a fraction in [0, 1]', () => {
    expect(progressOf({ completed: 0, total: 0 })).toBe(0);
    expect(progressOf({ completed: 1, total: 4 })).toBe(0.25);
    fc.assert(
      fc.property(fc.integer({ min: -5, max: 50 }), fc.integer({ min: -5, max: 50 }), (c, t) => {
        const p = progressOf({ completed: c, total: t });
        expect(p).toBeGreaterThanOrEqual(0);
        expect(p).toBeLessThanOrEqual(1);
      }),
    );
  });
});
