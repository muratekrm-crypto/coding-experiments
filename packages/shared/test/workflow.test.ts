import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { WORKFLOW_STATE_TYPES } from '../src/constants.js';
import {
  DEFAULT_WORKFLOW_STATES,
  defaultState,
  isTransitionAllowed,
  lifecycleAfterTransition,
  mapStateToWorkflow,
  validateWorkflow,
  type WorkflowStateDraft,
} from '../src/domain/workflow.js';

const codes = (states: WorkflowStateDraft[], ctx?: Parameters<typeof validateWorkflow>[1]) =>
  validateWorkflow(states, ctx).map((e) => e.code);

const withIds = DEFAULT_WORKFLOW_STATES.map((s, i) => ({
  ...s,
  id: `00000000-0000-7000-8000-00000000000${i}`,
}));

describe('validateWorkflow', () => {
  it('accepts the default workflow', () => {
    expect(validateWorkflow(DEFAULT_WORKFLOW_STATES)).toEqual([]);
  });

  it('rejects an empty workflow', () => {
    expect(codes([])).toEqual(['EMPTY']);
  });

  it('requires entry, completed and canceled states', () => {
    const onlyStarted: WorkflowStateDraft[] = [
      { name: 'Doing', type: 'STARTED', color: '#000000', position: 0, isDefault: true },
    ];
    expect(codes(onlyStarted)).toEqual(
      expect.arrayContaining([
        'MISSING_ENTRY_STATE',
        'MISSING_COMPLETED_STATE',
        'MISSING_CANCELED_STATE',
        'DEFAULT_NOT_ENTRY',
      ]),
    );
  });

  it('requires exactly one default, of an entry type', () => {
    const noDefault = DEFAULT_WORKFLOW_STATES.map((s) => ({ ...s, isDefault: false }));
    expect(codes(noDefault)).toContain('DEFAULT_COUNT');
    const twoDefaults = DEFAULT_WORKFLOW_STATES.map((s, i) => ({ ...s, isDefault: i < 2 }));
    expect(codes(twoDefaults)).toContain('DEFAULT_COUNT');
    const doneDefault = DEFAULT_WORKFLOW_STATES.map((s) => ({
      ...s,
      isDefault: s.type === 'COMPLETED',
    }));
    expect(codes(doneDefault)).toContain('DEFAULT_NOT_ENTRY');
  });

  it('rejects duplicate names case-insensitively and invalid colors', () => {
    const dup = [
      ...DEFAULT_WORKFLOW_STATES,
      { name: 'done', type: 'COMPLETED' as const, color: '#zzzzzz', position: 9, isDefault: false },
    ];
    expect(codes(dup)).toEqual(expect.arrayContaining(['DUPLICATE_NAME', 'INVALID_COLOR']));
  });

  it('prevents removing a state that still has issues unless a valid replacement is given', () => {
    const kept = withIds.filter((s) => s.name !== 'In Review');
    const removed = withIds.find((s) => s.name === 'In Review');
    const ctx = { existing: withIds, issueCounts: new Map([[removed!.id, 7]]) };
    expect(codes(kept, ctx)).toContain('REMOVED_STATE_IN_USE');
    expect(codes(kept, { ...ctx, replacements: { [removed!.id]: removed!.id } })).toContain(
      'INVALID_REPLACEMENT',
    );
    expect(codes(kept, { ...ctx, replacements: { [removed!.id]: kept[2]!.id } })).toEqual([]);
  });

  it('allows removing an empty state without replacement', () => {
    const kept = withIds.filter((s) => s.name !== 'Duplicate');
    expect(codes(kept, { existing: withIds, issueCounts: new Map() })).toEqual([]);
  });

  it('rejects transition rules that reference unknown states', () => {
    const t = { [withIds[0]!.id]: ['00000000-0000-7000-8000-0000000000ff'] };
    expect(codes(withIds, { transitions: t })).toContain('INVALID_TRANSITION_RULE');
  });

  it('property: any workflow containing entry/completed/canceled with one entry default validates', () => {
    const stateArb = fc.record({
      name: fc.string({ minLength: 1, maxLength: 20 }).filter((s) => s.trim().length > 0),
      type: fc.constantFrom(...WORKFLOW_STATE_TYPES),
      color: fc.constantFrom('#112233', '#abcdef'),
    });
    fc.assert(
      fc.property(fc.array(stateArb, { maxLength: 10 }), (extra) => {
        const base: WorkflowStateDraft[] = [
          { name: '__todo', type: 'UNSTARTED', color: '#000000', position: 0, isDefault: true },
          { name: '__done', type: 'COMPLETED', color: '#000000', position: 1, isDefault: false },
          { name: '__canceled', type: 'CANCELED', color: '#000000', position: 2, isDefault: false },
        ];
        const seen = new Set(base.map((s) => s.name.toLowerCase()));
        const unique = extra.filter((s) => {
          const k = s.name.trim().toLocaleLowerCase('en-US');
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
        const states = [
          ...base,
          ...unique.map((s, i) => ({ ...s, position: i + 3, isDefault: false })),
        ];
        expect(validateWorkflow(states)).toEqual([]);
      }),
    );
  });
});

describe('transitions', () => {
  it('allows everything without rules, and staying put always', () => {
    expect(isTransitionAllowed(null, 'a', 'b')).toBe(true);
    expect(isTransitionAllowed({ a: [] }, 'a', 'a')).toBe(true);
    expect(isTransitionAllowed({ a: ['c'] }, 'a', 'b')).toBe(false);
    expect(isTransitionAllowed({ a: ['c'] }, 'a', 'c')).toBe(true);
    expect(isTransitionAllowed({ a: ['c'] }, 'b', 'a')).toBe(true);
  });

  it('returns only lifecycle fields, even when the state type is unchanged (regression)', () => {
    // Callers pass whole issue rows and spread the result into update payloads; leaking
    // other columns broke moves and same-type state changes.
    const row = {
      id: 'x',
      title: 't',
      team: { key: 'ENG' },
      startedAt: null,
      completedAt: null,
      canceledAt: null,
    };
    for (const type of ['BACKLOG', 'UNSTARTED', 'STARTED', 'COMPLETED', 'CANCELED'] as const) {
      expect(Object.keys(lifecycleAfterTransition(row, type, type, new Date())).sort()).toEqual([
        'canceledAt',
        'completedAt',
        'startedAt',
      ]);
    }
  });

  it('computes lifecycle timestamps', () => {
    const now = new Date('2024-05-01T10:00:00Z');
    const earlier = new Date('2024-04-01T10:00:00Z');
    const empty = { startedAt: null, completedAt: null, canceledAt: null };
    expect(lifecycleAfterTransition(empty, 'UNSTARTED', 'STARTED', now)).toEqual({
      startedAt: now,
      completedAt: null,
      canceledAt: null,
    });
    expect(
      lifecycleAfterTransition({ ...empty, startedAt: earlier }, 'STARTED', 'COMPLETED', now),
    ).toEqual({
      startedAt: earlier,
      completedAt: now,
      canceledAt: null,
    });
    // Skipping straight to done records a start time too.
    expect(lifecycleAfterTransition(empty, 'BACKLOG', 'COMPLETED', now).startedAt).toEqual(now);
    expect(
      lifecycleAfterTransition(
        { startedAt: earlier, completedAt: now, canceledAt: null },
        'COMPLETED',
        'UNSTARTED',
        now,
      ),
    ).toEqual(empty);
    expect(
      lifecycleAfterTransition(
        { startedAt: earlier, completedAt: null, canceledAt: null },
        'STARTED',
        'CANCELED',
        now,
      ),
    ).toEqual({
      startedAt: earlier,
      completedAt: null,
      canceledAt: now,
    });
    const same = { startedAt: earlier, completedAt: null, canceledAt: null };
    expect(lifecycleAfterTransition(same, 'STARTED', 'STARTED', now)).toEqual(same);
  });

  it('property: closed timestamps are mutually exclusive after any transition sequence', () => {
    fc.assert(
      fc.property(
        fc.array(fc.constantFrom(...WORKFLOW_STATE_TYPES), { minLength: 1, maxLength: 20 }),
        (seq) => {
          let ts = {
            startedAt: null as Date | null,
            completedAt: null as Date | null,
            canceledAt: null as Date | null,
          };
          let prev: (typeof seq)[number] | null = null;
          seq.forEach((type, i) => {
            ts = lifecycleAfterTransition(ts, prev, type, new Date(1_700_000_000_000 + i * 1000));
            prev = type;
          });
          expect(ts.completedAt !== null && ts.canceledAt !== null).toBe(false);
          if (prev === 'COMPLETED') expect(ts.completedAt).not.toBeNull();
          if (prev === 'CANCELED') expect(ts.canceledAt).not.toBeNull();
          if (prev === 'BACKLOG' || prev === 'UNSTARTED')
            expect(ts).toEqual({ startedAt: null, completedAt: null, canceledAt: null });
        },
      ),
    );
  });

  it('maps states across workflows by name, then type, then default', () => {
    const target = [
      { name: 'Todo', type: 'UNSTARTED' as const, position: 0, isDefault: true },
      { name: 'Building', type: 'STARTED' as const, position: 1, isDefault: false },
      { name: 'Shipped', type: 'COMPLETED' as const, position: 2, isDefault: false },
    ];
    expect(mapStateToWorkflow({ name: 'todo', type: 'UNSTARTED' }, target)?.name).toBe('Todo');
    expect(mapStateToWorkflow({ name: 'In Progress', type: 'STARTED' }, target)?.name).toBe(
      'Building',
    );
    expect(mapStateToWorkflow({ name: 'Canceled', type: 'CANCELED' }, target)?.name).toBe('Todo');
    expect(defaultState(target)?.name).toBe('Todo');
  });
});
