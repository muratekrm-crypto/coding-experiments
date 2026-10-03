import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_WORKFLOW,
  WORKFLOW_STATE_TYPES,
  sortWorkflowStates,
  validateWorkflow,
} from '@nexus/shared';
import { AppError, ConflictError } from '../../lib/errors';
import {
  assertValidWorkflow,
  diffWorkflow,
  nextPosition,
  planCreate,
  planDelete,
  planReorder,
  planSetDefault,
  planUpdate,
  type PlannedState,
} from './workflow-plan';

const defaults = (): PlannedState[] => DEFAULT_WORKFLOW.map((s, i) => ({ ...s, id: `s${i}` }));
const byName = (states: readonly PlannedState[], name: string) =>
  states.find((s) => s.name === name)!;

/** Apply a diff to `current` the way the service does (delete, update, insert). */
function applyDiff(current: readonly PlannedState[], planned: readonly PlannedState[]) {
  const diff = diffWorkflow(current, planned);
  const deleted = new Set(diff.deletes);
  const updated = new Map(diff.updates.map((s) => [s.id, s]));
  return [
    ...current.filter((s) => !deleted.has(s.id)).map((s) => updated.get(s.id) ?? s),
    ...diff.inserts,
  ];
}

const sortById = (states: readonly PlannedState[]) =>
  [...states].sort((a, b) => a.id.localeCompare(b.id));

/** Arbitrary valid workflow: every group present, unique names, one initial default. */
const validWorkflow = fc
  .record({
    extra: fc.array(fc.constantFrom(...WORKFLOW_STATE_TYPES), { maxLength: 12 }),
    defaultIndex: fc.nat(),
  })
  .map(({ extra, defaultIndex }) => {
    const types = ['unstarted', 'started', 'completed', 'canceled', ...extra] as const;
    const states: PlannedState[] = types.map((type, i) => ({
      id: `id-${i}`,
      name: `State ${i}`,
      type,
      color: '#123456',
      position: i,
      isDefault: false,
    }));
    const initial = states.filter((s) => s.type === 'backlog' || s.type === 'unstarted');
    initial[defaultIndex % initial.length]!.isDefault = true;
    return states;
  });

describe('workflow planning', () => {
  it('the default workflow is valid', () => {
    expect(validateWorkflow(defaults())).toEqual([]);
  });

  it('nextPosition appends after the last state of the group', () => {
    const states = defaults();
    expect(nextPosition(states, 'started')).toBe(2);
    expect(nextPosition(states, 'completed')).toBe(1);
    expect(nextPosition([], 'backlog')).toBe(0);
    expect(nextPosition([{ ...states[0]!, position: 2.5 }], 'backlog')).toBe(3);
  });

  it('planCreate appends to the group and moves the default flag when asked', () => {
    const states = defaults();
    const plain = planCreate(states, {
      id: 'new',
      name: 'QA',
      type: 'started',
      color: '#000000',
      isDefault: false,
    });
    expect(byName(plain, 'QA').position).toBe(2);
    expect(byName(plain, 'Backlog').isDefault).toBe(true);

    const asDefault = planCreate(states, {
      id: 'new',
      name: 'Triage',
      type: 'unstarted',
      color: '#000000',
      isDefault: true,
    });
    expect(asDefault.filter((s) => s.isDefault).map((s) => s.name)).toEqual(['Triage']);
    expect(validateWorkflow(asDefault)).toEqual([]);
  });

  it('planUpdate moves a retyped state to the end of its new group unless a position is given', () => {
    const states = defaults();
    const todo = byName(states, 'Todo');
    const retyped = planUpdate(states, todo.id, { type: 'started' });
    expect(byName(retyped, 'Todo')).toMatchObject({ type: 'started', position: 2 });
    const explicit = planUpdate(states, todo.id, { type: 'started', position: -1 });
    expect(byName(explicit, 'Todo').position).toBe(-1);
    const renamed = planUpdate(states, todo.id, { name: 'Ready' });
    expect(byName(renamed, 'Ready').position).toBe(todo.position);
  });

  it('rejects destructive configurations', () => {
    const states = defaults();
    const lastCompleted = planDelete(states, byName(states, 'Done').id);
    expect(() => assertValidWorkflow(lastCompleted)).toThrow(AppError);
    const defaultDeleted = planDelete(states, byName(states, 'Backlog').id);
    expect(validateWorkflow(defaultDeleted)).toContainEqual({ code: 'default_count', count: 0 });
    const startedDefault = planSetDefault(states, byName(states, 'In Progress').id);
    expect(validateWorkflow(startedDefault)).toContainEqual({ code: 'default_not_initial' });
    const defaultRetyped = planUpdate(states, byName(states, 'Backlog').id, { type: 'started' });
    expect(() => assertValidWorkflow(defaultRetyped)).toThrow(/backlog or unstarted/);
  });

  it('reports duplicate names (case-insensitive) as conflicts with the violation list', () => {
    const states = planUpdate(defaults(), 's1', { name: 'backlog' });
    try {
      assertValidWorkflow(states);
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(ConflictError);
      expect((err as ConflictError).details).toEqual({
        violations: [{ code: 'duplicate_name', name: 'backlog' }],
      });
    }
  });

  it('planReorder rejects lists that are not a permutation of the states', () => {
    const states = defaults();
    const ids = states.map((s) => s.id);
    expect(planReorder(states, ids.slice(1))).toBeNull();
    expect(planReorder(states, [...ids.slice(1), ids[1]!])).toBeNull();
    expect(planReorder(states, [...ids.slice(1), 'foreign'])).toBeNull();
  });

  it('planReorder follows the requested order within each group (property)', () => {
    fc.assert(
      fc.property(
        validWorkflow.chain((states) =>
          fc.tuple(fc.constant(states), fc.shuffledSubarray(states, { minLength: states.length })),
        ),
        ([states, shuffled]) => {
          const order = shuffled.map((s) => s.id);
          const planned = planReorder(states, order)!;
          expect(planned).not.toBeNull();
          // Only positions change, so the configuration stays valid.
          expect(validateWorkflow(planned)).toEqual([]);
          const sorted = sortWorkflowStates(planned).map((s) => s.id);
          for (const type of WORKFLOW_STATE_TYPES) {
            const requested = order.filter((id) => planned.find((s) => s.id === id)!.type === type);
            const actual = sorted.filter((id) => planned.find((s) => s.id === id)!.type === type);
            expect(actual).toEqual(requested);
          }
        },
      ),
    );
  });

  it('applying the diff to the current configuration yields exactly the plan (property)', () => {
    const operation = fc.oneof(
      fc.record({
        kind: fc.constant('create' as const),
        type: fc.constantFrom(...WORKFLOW_STATE_TYPES),
        isDefault: fc.boolean(),
      }),
      fc.record({ kind: fc.constant('delete' as const), index: fc.nat() }),
      fc.record({ kind: fc.constant('default' as const), index: fc.nat() }),
      fc.record({
        kind: fc.constant('retype' as const),
        index: fc.nat(),
        type: fc.constantFrom(...WORKFLOW_STATE_TYPES),
      }),
    );
    fc.assert(
      fc.property(validWorkflow, operation, (states, op) => {
        const pick = (i: number) => states[i % states.length]!;
        const planned =
          op.kind === 'create'
            ? planCreate(states, {
                id: 'new',
                name: 'New',
                type: op.type,
                color: '#abcdef',
                isDefault: op.isDefault,
              })
            : op.kind === 'delete'
              ? planDelete(states, pick(op.index).id)
              : op.kind === 'default'
                ? planSetDefault(states, pick(op.index).id)
                : planUpdate(states, pick(op.index).id, { type: op.type });
        expect(sortById(applyDiff(states, planned))).toEqual(sortById(planned));
        // Default flags are cleared before one is set (the unique partial index never trips).
        const { updates } = diffWorkflow(states, planned);
        const firstSet = updates.findIndex((s) => s.isDefault);
        if (firstSet >= 0) expect(updates.slice(firstSet).every((s) => s.isDefault)).toBe(true);
      }),
    );
  });

  it('diffWorkflow is empty for an unchanged configuration', () => {
    const states = defaults();
    expect(
      diffWorkflow(
        states,
        states.map((s) => ({ ...s })),
      ),
    ).toEqual({
      inserts: [],
      updates: [],
      deletes: [],
    });
  });
});
