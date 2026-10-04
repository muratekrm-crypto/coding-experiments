import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { ISSUE_PRIORITIES, WORKFLOW_STATE_TYPES } from '../domain/constants';
import {
  AUTOMATION_TRIGGERS,
  automationActionSchema,
  automationRuleSchema,
  checkRecursion,
  childCausation,
  CONDITION_FIELDS,
  CONDITION_OPS,
  CONDITION_OPS_BY_FIELD,
  conditionSchema,
  evaluateCondition,
  explainRule,
  MAX_AUTOMATION_DEPTH,
  ruleMatches,
  type AutomationEvent,
  type AutomationTrigger,
  type Causation,
  type Condition,
  type IssueSnapshot,
} from './index';

// ------------------------------------------------------------------------------ generators

/** A small id pool so generated conditions often refer to ids present in snapshots. */
const ID_POOL = [
  '0190a1b2-c3d4-7e5f-8a6b-7c8d9e0f1a2b',
  '0190a1b2-c3d4-7e5f-8a6b-7c8d9e0f1a2c',
  '0190a1b2-c3d4-7e5f-8a6b-7c8d9e0f1a2d',
  '0190a1b2-c3d4-7e5f-8a6b-7c8d9e0f1a2e',
] as const;
const id = fc.constantFrom(...ID_POOL);
const priority = fc.constantFrom(...ISSUE_PRIORITIES);
const stateType = fc.constantFrom(...WORKFLOW_STATE_TYPES);
const estimate = fc.option(fc.integer({ min: 0, max: 13 }), { nil: null });
const title = fc.constantFrom('Fix login', 'Crash on save', 'login page', '');

const snapshot: fc.Arbitrary<IssueSnapshot> = fc.record({
  stateId: id,
  stateType,
  priority,
  assigneeId: fc.option(id, { nil: null }),
  labelIds: fc.uniqueArray(id, { maxLength: 3 }).map((xs) => [...xs].sort()),
  projectId: fc.option(id, { nil: null }),
  teamId: id,
  estimate,
  title,
});

const valueFor = (field: Condition['field']): fc.Arbitrary<string | number | null> => {
  switch (field) {
    case 'stateId':
    case 'teamId':
    case 'labelIds':
      return id;
    case 'assigneeId':
    case 'projectId':
      return fc.option(id, { nil: null });
    case 'stateType':
      return stateType;
    case 'priority':
      return priority;
    case 'estimate':
      return estimate;
    case 'title':
      return fc.constantFrom('login', 'LOGIN', 'crash', 'Fix login');
  }
};

/** Valid conditions (as parsed by conditionSchema). */
const condition: fc.Arbitrary<Condition> = fc.constantFrom(...CONDITION_FIELDS).chain((field) =>
  fc.constantFrom(...CONDITION_OPS_BY_FIELD[field]).chain((op) => {
    if (op === 'changed' || op === 'is_empty' || op === 'is_not_empty')
      return fc.constant({ field, op } as Condition);
    if (op === 'in' || op === 'not_in')
      return fc
        .array(valueFor(field), { minLength: 1, maxLength: 3 })
        .map((value) => ({ field, op, value }) as Condition);
    return valueFor(field).map((value) => ({ field, op, value }) as Condition);
  }),
);

const event: fc.Arbitrary<AutomationEvent> = fc.oneof(
  snapshot.map((after) => ({ type: 'issue.created' as const, before: null, after })),
  fc
    .tuple(snapshot, snapshot)
    .map(([before, after]) => ({ type: 'issue.updated' as const, before, after })),
  snapshot.map((after) => ({ type: 'comment.created' as const, before: null, after })),
);

const negate: Partial<Record<Condition['op'], Condition['op']>> = {
  eq: 'neq',
  in: 'not_in',
  contains: 'not_contains',
  is_empty: 'is_not_empty',
};

const sameValue = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

// ---------------------------------------------------------------------------------- schema

describe('rule schema', () => {
  it('every generated condition is accepted by the schema', () => {
    fc.assert(fc.property(condition, (c) => conditionSchema.safeParse(c).success));
  });

  it('operators outside the per-field table are rejected', () => {
    for (const field of CONDITION_FIELDS)
      for (const op of CONDITION_OPS) {
        if (CONDITION_OPS_BY_FIELD[field].includes(op)) continue;
        const parsed = conditionSchema.safeParse({ field, op, value: ID_POOL[0] });
        expect(parsed.success, `${field} ${op}`).toBe(false);
      }
  });

  it.each([
    [{ field: 'priority', op: 'eq', value: 9 }, 'value'],
    [{ field: 'priority', op: 'eq', value: '1' }, 'value'],
    [{ field: 'stateType', op: 'eq', value: 'done' }, 'value'],
    [{ field: 'stateId', op: 'eq', value: 'not-an-id' }, 'value'],
    [{ field: 'stateId', op: 'eq', value: null }, 'value'],
    [{ field: 'estimate', op: 'eq', value: -1 }, 'value'],
    [{ field: 'priority', op: 'in', value: [1, 7] }, 'value.1'],
    [{ field: 'priority', op: 'in', value: 1 }, 'value'],
    [{ field: 'priority', op: 'eq', value: [1] }, 'value'],
    [{ field: 'priority', op: 'eq' }, 'value'],
    [{ field: 'labelIds', op: 'eq', value: ID_POOL[0] }, 'op'],
  ])('rejects %j at %s', (input, path) => {
    const parsed = conditionSchema.safeParse(input);
    expect(parsed.success).toBe(false);
    expect(parsed.error!.issues.map((i) => i.path.join('.'))).toContain(path);
  });

  it('accepts null for nullable fields and drops values of valueless operators', () => {
    expect(conditionSchema.parse({ field: 'assigneeId', op: 'eq', value: null })).toEqual({
      field: 'assigneeId',
      op: 'eq',
      value: null,
    });
    expect(conditionSchema.parse({ field: 'projectId', op: 'is_empty', value: 'x' })).toEqual({
      field: 'projectId',
      op: 'is_empty',
    });
  });

  it('transition operators are limited to the triggers where they can match', () => {
    const rule = (trigger: AutomationTrigger, op: string) =>
      automationRuleSchema.safeParse({
        trigger,
        conditions: [{ field: 'priority', op, ...(op === 'changed' ? {} : { value: 1 }) }],
        actions: [{ type: 'notify_watchers' }],
      }).success;
    expect(rule('issue.updated', 'changed')).toBe(true);
    expect(rule('issue.updated', 'changed_from')).toBe(true);
    expect(rule('issue.created', 'changed_to')).toBe(true);
    expect(rule('issue.created', 'changed')).toBe(false);
    expect(rule('issue.created', 'changed_from')).toBe(false);
    expect(rule('comment.created', 'changed_to')).toBe(false);
  });

  it('bounds actions and conditions and rejects unknown keys', () => {
    const base = { trigger: 'issue.created', actions: [{ type: 'notify_watchers' }] };
    expect(automationRuleSchema.safeParse(base).success).toBe(true);
    expect(automationRuleSchema.safeParse({ ...base, actions: [] }).success).toBe(false);
    expect(
      automationRuleSchema.safeParse({ ...base, actions: Array(11).fill(base.actions[0]) }).success,
    ).toBe(false);
    expect(
      automationRuleSchema.safeParse({
        ...base,
        conditions: Array(21).fill({ field: 'priority', op: 'eq', value: 1 }),
      }).success,
    ).toBe(false);
    expect(automationRuleSchema.safeParse({ ...base, extra: true }).success).toBe(false);
    expect(automationActionSchema.safeParse({ type: 'set_priority', priority: 5 }).success).toBe(
      false,
    );
    expect(
      automationActionSchema.parse({ type: 'notify_users', userIds: [ID_POOL[0], ID_POOL[0]] }),
    ).toEqual({ type: 'notify_users', userIds: [ID_POOL[0]] });
  });
});

// ------------------------------------------------------------------------------ evaluation

describe('condition operators (properties)', () => {
  it('negated operators are exact complements', () => {
    fc.assert(
      fc.property(condition, event, (c, e) => {
        const neg = negate[c.op];
        if (!neg) return true;
        return evaluateCondition({ ...c, op: neg }, e) === !evaluateCondition(c, e);
      }),
    );
  });

  it('eq on a scalar is value equality; in is "eq to some element"', () => {
    fc.assert(
      fc.property(condition, event, (c, e) => {
        const actual = e.after[c.field];
        if (c.op === 'eq' && !Array.isArray(actual))
          return evaluateCondition(c, e) === (actual === c.value);
        if (c.op === 'in' && Array.isArray(c.value) && !Array.isArray(actual))
          return evaluateCondition(c, e) === c.value.some((v) => v === actual);
        return true;
      }),
    );
  });

  it('changed is true exactly when an update changed the field', () => {
    fc.assert(
      fc.property(fc.constantFrom(...CONDITION_FIELDS), event, (field, e) => {
        const expected = e.before != null && !sameValue(e.before[field], e.after[field]);
        return evaluateCondition({ field, op: 'changed' }, e) === expected;
      }),
    );
  });

  it('changed_to / changed_from imply a transition between before and after', () => {
    fc.assert(
      fc.property(condition, event, (c, e) => {
        if (c.op !== 'changed_to' && c.op !== 'changed_from') return true;
        const result = evaluateCondition(c, e);
        if (!result) return true;
        const has = (s: IssueSnapshot) => {
          const v = s[c.field];
          return Array.isArray(v) ? v.includes(c.value as string) : v === c.value;
        };
        if (c.op === 'changed_to')
          return has(e.after) && (e.before ? !has(e.before) : e.type === 'issue.created');
        return e.before != null && has(e.before) && !has(e.after);
      }),
    );
  });

  it('no transition operator matches when nothing changed', () => {
    fc.assert(
      fc.property(condition, snapshot, (c, s) => {
        if (!['changed', 'changed_to', 'changed_from'].includes(c.op)) return true;
        return !evaluateCondition(c, { type: 'issue.updated', before: s, after: s });
      }),
    );
  });

  it('text contains is case-insensitive; set contains is membership', () => {
    const s = { ...fc.sample(snapshot, 1)[0]!, title: 'Fix Login page', labelIds: [ID_POOL[1]] };
    const e: AutomationEvent = { type: 'issue.created', before: null, after: s };
    expect(evaluateCondition({ field: 'title', op: 'contains', value: 'login' }, e)).toBe(true);
    expect(evaluateCondition({ field: 'labelIds', op: 'contains', value: ID_POOL[1] }, e)).toBe(
      true,
    );
    expect(evaluateCondition({ field: 'labelIds', op: 'contains', value: ID_POOL[0] }, e)).toBe(
      false,
    );
  });

  it('documented examples', () => {
    const base = fc.sample(snapshot, 1)[0]!;
    const done = { ...base, stateType: 'completed' };
    const todo = { ...base, stateType: 'unstarted' };
    const becameDone = { type: 'issue.updated' as const, before: todo, after: done };
    expect(
      evaluateCondition({ field: 'stateType', op: 'changed_to', value: 'completed' }, becameDone),
    ).toBe(true);
    // Editing an already-done issue is not "becoming" done.
    expect(
      evaluateCondition(
        { field: 'stateType', op: 'changed_to', value: 'completed' },
        { type: 'issue.updated', before: done, after: { ...done, title: 'x' } },
      ),
    ).toBe(false);
    const labelled = { ...base, labelIds: [ID_POOL[2]] };
    const created = { type: 'issue.created' as const, before: null, after: labelled };
    expect(
      evaluateCondition({ field: 'labelIds', op: 'changed_to', value: ID_POOL[2] }, created),
    ).toBe(true);
    // Comments have no previous snapshot: changed_to never matches (also for sets).
    expect(
      evaluateCondition(
        { field: 'labelIds', op: 'changed_to', value: ID_POOL[2] },
        { type: 'comment.created', before: null, after: labelled },
      ),
    ).toBe(false);
  });
});

describe('ruleMatches / explainRule (properties)', () => {
  const rule = fc.record({
    trigger: fc.constantFrom(...AUTOMATION_TRIGGERS),
    match: fc.constantFrom('all' as const, 'any' as const),
    conditions: fc.array(condition, { maxLength: 5 }),
  });

  it('all = every, any = some, no conditions = trigger only, other triggers never match', () => {
    fc.assert(
      fc.property(rule, event, (r, e) => {
        const results = r.conditions.map((c) => evaluateCondition(c, e));
        const expected =
          r.trigger === e.type &&
          (results.length === 0 ||
            (r.match === 'all' ? results.every(Boolean) : results.some(Boolean)));
        const explained = explainRule(r, e);
        return (
          ruleMatches(r, e) === expected &&
          explained.matches === expected &&
          explained.conditions.every((c, i) => c.result === results[i] && c.index === i)
        );
      }),
    );
  });
});

// ------------------------------------------------------------------------------- recursion

describe('recursion guard', () => {
  it('allows events without causation (caused by people)', () => {
    expect(checkRecursion('a', null)).toEqual({ run: true });
  });

  it('refuses cycles (including self-triggering) before depth', () => {
    expect(checkRecursion('a', childCausation('a', null))).toEqual({ run: false, reason: 'cycle' });
    const deep: Causation = { depth: MAX_AUTOMATION_DEPTH, automationIds: ['x', 'y', 'a'] };
    expect(checkRecursion('a', deep)).toEqual({ run: false, reason: 'cycle' });
    expect(checkRecursion('b', deep)).toEqual({ run: false, reason: 'max_depth' });
  });

  it('any rule graph terminates: chains are acyclic and at most MAX_AUTOMATION_DEPTH long', () => {
    // A random "who re-triggers whom" graph between automations, including self-loops and
    // mutual (ping-pong) edges. Every run's change re-triggers all of its successors.
    const graph = fc.integer({ min: 1, max: 6 }).chain((n) =>
      fc
        .array(fc.uniqueArray(fc.integer({ min: 0, max: n - 1 }), { maxLength: n }), {
          minLength: n,
          maxLength: n,
        })
        .map((edges) => ({ n, edges })),
    );
    fc.assert(
      fc.property(graph, fc.integer({ min: 0, max: 5 }), ({ n, edges }, start) => {
        const ids = Array.from({ length: n }, (_, i) => `auto-${i}`);
        const root = start % n;
        // Breadth-first over (automation, causation-of-triggering-event).
        let frontier: Array<{ who: number; causation: Causation | null }> = [
          { who: root, causation: null },
        ];
        let executed = 0;
        for (let step = 0; frontier.length > 0; step++) {
          if (step > MAX_AUTOMATION_DEPTH + 1) return false; // would not terminate
          const next: typeof frontier = [];
          for (const { who, causation } of frontier) {
            if (!checkRecursion(ids[who]!, causation).run) continue;
            executed += 1;
            const child = childCausation(ids[who]!, causation);
            if (new Set(child.automationIds).size !== child.automationIds.length) return false;
            if (child.depth > MAX_AUTOMATION_DEPTH) return false;
            for (const succ of edges[who]!) next.push({ who: succ, causation: child });
          }
          frontier = next;
        }
        // Bounded fan-out: at most n + n² + … + n^MAX runs from one root event.
        return (
          executed <=
          Array.from({ length: MAX_AUTOMATION_DEPTH }, (_, d) => n ** (d + 1)).reduce(
            (x, y) => x + y,
            0,
          )
        );
      }),
    );
  });
});
