import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  MAX_AUTOMATION_DEPTH,
  ROOT_CAUSATION,
  automationGate,
  automationRuleDefinitionSchema,
  matchesConditions,
  matchesTrigger,
  parseCausation,
  type AutomationCausation,
  type IssueSnapshot,
} from '../src/domain/automation.js';

const issue: IssueSnapshot = {
  id: '00000000-0000-7000-8000-000000000001',
  teamId: '00000000-0000-7000-8000-0000000000t1'.replace('t', '0'),
  projectId: null,
  stateId: 's-done',
  stateType: 'COMPLETED',
  priority: 1,
  assigneeId: null,
  creatorId: 'u1',
  labelIds: ['l-bug'],
  estimate: 3,
  title: 'Crash on login',
};

describe('automation rule schema', () => {
  it('parses a valid rule and applies defaults', () => {
    const def = automationRuleDefinitionSchema.parse({
      trigger: { type: 'issue.status_changed', toStateType: 'COMPLETED' },
      actions: [{ type: 'notify_watchers' }],
    });
    expect(def.conditions).toEqual([]);
  });

  it('rejects unknown keys (mass-assignment protection) and missing userId for USER target', () => {
    expect(
      automationRuleDefinitionSchema.safeParse({
        trigger: { type: 'issue.created', extra: 1 },
        actions: [{ type: 'notify_watchers' }],
      }).success,
    ).toBe(false);
    expect(
      automationRuleDefinitionSchema.safeParse({
        trigger: { type: 'issue.created' },
        actions: [{ type: 'assign', target: 'USER' }],
      }).success,
    ).toBe(false);
    expect(
      automationRuleDefinitionSchema.safeParse({ trigger: { type: 'issue.created' }, actions: [] })
        .success,
    ).toBe(false);
  });
});

describe('trigger matching', () => {
  it('status_changed requires an actual state change and matching target', () => {
    const trigger = { type: 'issue.status_changed' as const, toStateType: 'COMPLETED' as const };
    expect(
      matchesTrigger(trigger, {
        type: 'issue.updated',
        issue,
        previous: { stateId: 's-started', stateType: 'STARTED' },
      }),
    ).toBe(true);
    expect(
      matchesTrigger(trigger, { type: 'issue.updated', issue, previous: { priority: 2 } }),
    ).toBe(false);
    expect(
      matchesTrigger(trigger, { type: 'issue.updated', issue, previous: { stateId: 's-done' } }),
    ).toBe(false);
    expect(matchesTrigger(trigger, { type: 'issue.created', issue })).toBe(false);
  });

  it('priority_changed to urgent', () => {
    const trigger = { type: 'issue.priority_changed' as const, toPriority: 1 };
    expect(
      matchesTrigger(trigger, { type: 'issue.updated', issue, previous: { priority: 3 } }),
    ).toBe(true);
    expect(
      matchesTrigger(trigger, {
        type: 'issue.updated',
        issue: { ...issue, priority: 2 },
        previous: { priority: 3 },
      }),
    ).toBe(false);
  });

  it('label_added fires on creation with label or when label added later', () => {
    const trigger = { type: 'issue.label_added' as const, labelId: 'l-bug' };
    expect(matchesTrigger(trigger, { type: 'issue.created', issue })).toBe(true);
    expect(
      matchesTrigger(trigger, {
        type: 'issue.updated',
        issue,
        previous: {},
        labelsAdded: ['l-bug'],
      }),
    ).toBe(true);
    expect(
      matchesTrigger(trigger, { type: 'issue.updated', issue, previous: {}, labelsAdded: [] }),
    ).toBe(false);
  });

  it('assignee_changed', () => {
    const trigger = { type: 'issue.assignee_changed' as const };
    expect(
      matchesTrigger(trigger, {
        type: 'issue.updated',
        issue: { ...issue, assigneeId: 'u2' },
        previous: { assigneeId: null },
      }),
    ).toBe(true);
    expect(
      matchesTrigger(trigger, { type: 'issue.updated', issue, previous: { assigneeId: null } }),
    ).toBe(false);
  });
});

describe('conditions', () => {
  it('evaluates operators', () => {
    expect(matchesConditions([{ field: 'priority', op: 'eq', value: 1 }], issue)).toBe(true);
    expect(matchesConditions([{ field: 'priority', op: 'in', value: [2, 3] }], issue)).toBe(false);
    expect(matchesConditions([{ field: 'labelIds', op: 'contains', value: 'l-bug' }], issue)).toBe(
      true,
    );
    expect(
      matchesConditions([{ field: 'labelIds', op: 'not_contains', value: 'l-bug' }], issue),
    ).toBe(false);
    expect(matchesConditions([{ field: 'assigneeId', op: 'is_empty' }], issue)).toBe(true);
    expect(matchesConditions([{ field: 'title', op: 'contains', value: 'LOGIN' }], issue)).toBe(
      true,
    );
    expect(matchesConditions([{ field: 'estimate', op: 'gt', value: 2 }], issue)).toBe(true);
    expect(matchesConditions([{ field: 'estimate', op: 'lt', value: 2 }], issue)).toBe(false);
    expect(matchesConditions([], issue)).toBe(true);
  });
});

describe('recursion prevention', () => {
  it('blocks a rule from re-running in its own causation chain', () => {
    const first = automationGate('A', ROOT_CAUSATION);
    expect(first.run).toBe(true);
    if (!first.run) return;
    const second = automationGate('B', first.next);
    expect(second.run).toBe(true);
    if (!second.run) return;
    expect(automationGate('A', second.next)).toEqual({ run: false, reason: 'CYCLE' });
  });

  it('stops at the maximum depth', () => {
    let c: AutomationCausation = ROOT_CAUSATION;
    for (let i = 0; i < MAX_AUTOMATION_DEPTH; i++) {
      const g = automationGate(`R${i}`, c);
      expect(g.run).toBe(true);
      if (g.run) c = g.next;
    }
    expect(automationGate('fresh-rule', c)).toEqual({ run: false, reason: 'MAX_DEPTH' });
  });

  it('property: any cascade of rules terminates within max depth and never repeats a rule', () => {
    fc.assert(
      fc.property(
        // Each rule triggers a random set of other rules (an arbitrary, possibly cyclic graph).
        fc.array(fc.array(fc.integer({ min: 0, max: 7 }), { maxLength: 4 }), {
          minLength: 8,
          maxLength: 8,
        }),
        fc.integer({ min: 0, max: 7 }),
        (graph, start) => {
          let executions = 0;
          const run = (rule: number, causation: AutomationCausation): void => {
            const gate = automationGate(`r${rule}`, causation);
            if (!gate.run) return;
            executions++;
            expect(new Set(gate.next.ruleChain).size).toBe(gate.next.ruleChain.length);
            expect(gate.next.depth).toBeLessThanOrEqual(MAX_AUTOMATION_DEPTH);
            for (const next of graph[rule] ?? []) run(next, gate.next);
          };
          run(start, ROOT_CAUSATION);
          // Bounded fan-out: at most sum_{d=0}^{max-1} 4^d executions.
          expect(executions).toBeLessThanOrEqual(1 + 4 + 16);
        },
      ),
      { numRuns: 500 },
    );
  });

  it('parseCausation tolerates garbage', () => {
    expect(parseCausation(undefined)).toEqual(ROOT_CAUSATION);
    expect(parseCausation({ depth: -1, ruleChain: [] })).toEqual(ROOT_CAUSATION);
    expect(parseCausation({ depth: 2, ruleChain: ['a', 'b'] })).toEqual({
      depth: 2,
      ruleChain: ['a', 'b'],
    });
  });
});
