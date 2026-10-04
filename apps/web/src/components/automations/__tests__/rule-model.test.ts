import {
  AUTOMATION_TRIGGERS,
  CONDITION_FIELDS,
  CONDITION_OPS_BY_FIELD,
  automationRuleSchema,
  type AutomationRuleInput,
} from '@nexus/shared/automation';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  NONE,
  TEMPLATE_IDS,
  actionKey,
  automationToDraft,
  conditionKey,
  conditionValue,
  draftToInput,
  emptyAction,
  emptyCondition,
  emptyDraft,
  firstIssueKey,
  moveItem,
  opsFor,
  parseServerPath,
  pathToKey,
  sameDraft,
  serverIssues,
  templateDraft,
  validateDraft,
  valueArity,
  withField,
  withOp,
  type ConditionDraft,
  type RuleDraft,
} from '../rule-model';

const U = (n: number) => `0190a3b4-0000-7000-8000-${n.toString(16).padStart(12, '0')}`;
const TEAM = U(1);

function draftWith(rule: AutomationRuleInput, teamId: string | null = TEAM): RuleDraft {
  const parsed = automationRuleSchema.parse(rule);
  return automationToDraft({
    name: 'Rule',
    description: null,
    teamId,
    enabled: true,
    rule: parsed,
  });
}

describe('operators by field and trigger', () => {
  it('issue.updated offers exactly CONDITION_OPS_BY_FIELD[field]', () => {
    for (const field of CONDITION_FIELDS)
      expect(opsFor(field, 'issue.updated')).toEqual(CONDITION_OPS_BY_FIELD[field]);
  });

  it('issue.created drops changed/changed_from but keeps changed_to ("created with")', () => {
    expect(opsFor('priority', 'issue.created')).toEqual([
      'eq',
      'neq',
      'in',
      'not_in',
      'changed_to',
    ]);
    expect(opsFor('title', 'issue.created')).toEqual([
      'eq',
      'neq',
      'contains',
      'not_contains',
      'is_empty',
      'is_not_empty',
    ]);
  });

  it('comment.created offers no transition operators', () => {
    expect(opsFor('labelIds', 'comment.created')).toEqual([
      'contains',
      'not_contains',
      'is_empty',
      'is_not_empty',
    ]);
    expect(opsFor('assigneeId', 'comment.created')).toEqual([
      'eq',
      'neq',
      'in',
      'not_in',
      'is_empty',
      'is_not_empty',
    ]);
  });

  it('every offered operator passes the shared schema for that trigger (property)', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...AUTOMATION_TRIGGERS),
        fc.constantFrom(...CONDITION_FIELDS),
        (trigger, field) => {
          for (const op of opsFor(field, trigger)) {
            const value =
              valueArity(op) === 'none'
                ? undefined
                : valueArity(op) === 'multi'
                  ? [sampleValue(field)]
                  : sampleValue(field);
            const result = automationRuleSchema.safeParse({
              trigger,
              conditions: [{ field, op, ...(value !== undefined ? { value } : {}) }],
              actions: [{ type: 'notify_watchers' }],
            });
            expect(result.success).toBe(true);
          }
        },
      ),
    );
  });

  it('value arity follows the operator', () => {
    expect(valueArity('changed')).toBe('none');
    expect(valueArity('is_empty')).toBe('none');
    expect(valueArity('is_not_empty')).toBe('none');
    expect(valueArity('in')).toBe('multi');
    expect(valueArity('not_in')).toBe('multi');
    expect(valueArity('eq')).toBe('single');
    expect(valueArity('changed_to')).toBe('single');
  });
});

function sampleValue(field: (typeof CONDITION_FIELDS)[number]): unknown {
  switch (field) {
    case 'stateType':
      return 'completed';
    case 'priority':
      return 1;
    case 'estimate':
      return 3;
    case 'title':
      return 'crash';
    default:
      return U(99);
  }
}

describe('row updates', () => {
  it('changing the field keeps a supported operator and resets the value', () => {
    const c: ConditionDraft = { key: 'c1', field: 'priority', op: 'changed_to', values: ['1'] };
    expect(withField(c, 'assigneeId', 'issue.updated')).toEqual({
      key: 'c1',
      field: 'assigneeId',
      op: 'changed_to',
      values: [],
    });
    // labelIds has no changed_to on comments: falls back to its first operator.
    expect(withField(c, 'labelIds', 'comment.created').op).toBe('contains');
    expect(withField(c, 'priority', 'issue.updated')).toBe(c);
  });

  it('changing the operator adapts the values', () => {
    const c: ConditionDraft = { key: 'c1', field: 'priority', op: 'in', values: ['1', '2'] };
    expect(withOp(c, 'eq').values).toEqual(['1']);
    expect(withOp(c, 'changed').values).toEqual([]);
    expect(withOp({ ...c, op: 'eq', values: ['3'] }, 'not_in').values).toEqual(['3']);
  });

  it('new rows start with an operator valid for the trigger', () => {
    for (const trigger of AUTOMATION_TRIGGERS)
      for (const team of [null, TEAM]) {
        const c = emptyCondition(trigger, team);
        expect(opsFor(c.field, trigger)).toContain(c.op);
        if (!team) expect(c.field).not.toBe('stateId');
      }
  });

  it('moveItem is a permutation that puts the item at its target (property)', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer(), { maxLength: 12 }),
        fc.integer({ min: -2, max: 14 }),
        fc.integer({ min: -2, max: 14 }),
        (list, from, to) => {
          const moved = moveItem(list, from, to);
          expect([...moved].sort()).toEqual([...list].sort());
          const inRange = from >= 0 && to >= 0 && from < list.length && to < list.length;
          if (inRange) expect(moved[to]).toBe(list[from]);
          else expect(moved).toEqual(list);
          // Moving back restores the order.
          if (inRange) expect(moveItem(moved, to, from)).toEqual(list);
        },
      ),
    );
  });
});

describe('draft ↔ API rule', () => {
  const fullRule: AutomationRuleInput = {
    trigger: 'issue.updated',
    match: 'any',
    conditions: [
      { field: 'stateId', op: 'changed_from', value: U(10) },
      { field: 'stateType', op: 'in', value: ['started', 'completed'] },
      { field: 'priority', op: 'changed_to', value: 1 },
      { field: 'assigneeId', op: 'eq', value: null },
      { field: 'assigneeId', op: 'in', value: [U(11), null] },
      { field: 'labelIds', op: 'contains', value: U(12) },
      { field: 'projectId', op: 'is_not_empty' },
      { field: 'teamId', op: 'eq', value: TEAM },
      { field: 'estimate', op: 'not_in', value: [0, 2.5] },
      { field: 'title', op: 'contains', value: 'Crash' },
    ],
    actions: [
      { type: 'notify_watchers', message: 'Heads up' },
      { type: 'notify_users', userIds: [U(11), U(13)] },
      { type: 'assign', assignee: 'creator' },
      { type: 'assign', assignee: null },
      { type: 'assign', assignee: U(11) },
      { type: 'set_priority', priority: 0 },
      { type: 'set_state', stateId: U(10) },
      { type: 'add_label', labelId: U(12) },
      { type: 'move_to_project', projectId: null },
      { type: 'add_comment', body: 'Done.' },
    ],
  };

  it('round-trips every field, operator and action type through the form', () => {
    const parsed = automationRuleSchema.parse(fullRule);
    const draft = draftWith(fullRule);
    expect(draft.conditions[3]!.values).toEqual([NONE]);
    expect(draft.actions[8]!.projectId).toBe(NONE);
    expect(automationRuleSchema.parse(draftToInput(draft).rule)).toEqual(parsed);
    expect(validateDraft(draft)).toEqual([]);
  });

  it('round-trips arbitrary valid rules (property)', () => {
    const scalarFields = ['stateType', 'priority', 'teamId', 'assigneeId', 'estimate'] as const;
    const condition = fc
      .tuple(fc.constantFrom(...scalarFields), fc.constantFrom('eq', 'neq', 'in', 'changed_to'))
      .map(([field, op]) => ({
        field,
        op,
        value: op === 'in' ? [sampleValue(field)] : sampleValue(field),
      }));
    const action = fc.oneof(
      fc.constant({ type: 'notify_watchers' as const }),
      fc
        .stringMatching(/^[A-Za-zÇĞİÖŞÜçğıöşü0-9 .,!?“”-]{1,40}$/)
        .filter((s) => s.trim().length > 0)
        .map((body) => ({ type: 'add_comment' as const, body })),
      fc
        .constantFrom(0, 1, 2, 3, 4)
        .map((priority) => ({ type: 'set_priority' as const, priority })),
      fc
        .constantFrom('team_lead', 'creator', null, U(5))
        .map((assignee) => ({ type: 'assign' as const, assignee })),
    );
    fc.assert(
      fc.property(
        fc.constantFrom('issue.created', 'issue.updated'),
        fc.constantFrom('all', 'any'),
        fc.array(condition, { maxLength: 5 }),
        fc.array(action, { minLength: 1, maxLength: 5 }),
        (trigger, match, conditions, actions) => {
          const rule = { trigger, match, conditions, actions } as AutomationRuleInput;
          const parsed = automationRuleSchema.safeParse(rule);
          fc.pre(parsed.success);
          const draft = draftWith(rule);
          expect(automationRuleSchema.parse(draftToInput(draft).rule)).toEqual(parsed.data);
        },
      ),
    );
  });

  it('converts editor values to typed API values', () => {
    const c = (field: ConditionDraft['field'], op: ConditionDraft['op'], values: string[]) =>
      conditionValue({ key: 'k', field, op, values });
    expect(c('priority', 'eq', ['1'])).toBe(1);
    expect(c('estimate', 'eq', [' 2.5 '])).toBe(2.5);
    expect(c('estimate', 'eq', [''])).toBeUndefined();
    expect(c('assigneeId', 'eq', [NONE])).toBeNull();
    expect(c('priority', 'in', ['1', '4'])).toEqual([1, 4]);
    expect(c('priority', 'changed', ['1'])).toBeUndefined();
    expect(c('title', 'eq', [])).toBeUndefined();
  });

  it('sameDraft ignores row keys', () => {
    const a = draftWith(fullRule);
    const b = draftWith(fullRule);
    expect(a.conditions[0]!.key).not.toBe(b.conditions[0]!.key);
    expect(sameDraft(a, b)).toBe(true);
    expect(sameDraft(a, { ...b, name: 'Other' })).toBe(false);
  });

  it('templates prefill the documented examples', () => {
    const done = templateDraft('status-done', 'Done', null);
    expect(draftToInput(done).rule).toEqual({
      trigger: 'issue.updated',
      match: 'all',
      conditions: [{ field: 'stateType', op: 'changed_to', value: 'completed' }],
      actions: [{ type: 'notify_watchers' }],
    });
    expect(validateDraft(done)).toEqual([]);
    const urgent = templateDraft('urgent-lead', 'Urgent', TEAM);
    expect(draftToInput(urgent).rule.actions).toEqual([{ type: 'assign', assignee: 'team_lead' }]);
    expect(validateDraft(urgent)).toEqual([]);
    // Label X and project Y are for the user to pick.
    const labelled = templateDraft('label-project', 'Move', null);
    expect(validateDraft(labelled).map((i) => [i.key, i.code])).toEqual([
      [conditionKey(labelled.conditions[0]!.key, 'value'), 'required'],
      [actionKey(labelled.actions[0]!.key, 'projectId'), 'required'],
    ]);
    expect(TEMPLATE_IDS).toHaveLength(3);
  });
});

describe('validation → controls', () => {
  it('reports missing values, names and actions at their controls', () => {
    const draft: RuleDraft = {
      ...emptyDraft(TEAM),
      name: '  ',
      conditions: [
        { key: 'c1', field: 'priority', op: 'changed_to', values: [] },
        { key: 'c2', field: 'labelIds', op: 'is_empty', values: [] },
        { key: 'c3', field: 'stateType', op: 'in', values: [] },
      ],
      actions: [
        { ...emptyAction('notify_users'), key: 'a1' },
        { ...emptyAction('assign'), key: 'a2', assigneeMode: 'user' },
        { ...emptyAction('set_priority'), key: 'a3' },
        { ...emptyAction('add_comment'), key: 'a4', body: '   ' },
        { ...emptyAction('move_to_project'), key: 'a5' },
        { ...emptyAction('add_label'), key: 'a6' },
      ],
    };
    const issues = validateDraft(draft);
    expect(issues.map((i) => [i.key, i.code])).toEqual([
      ['name', 'required'],
      ['cond:c1:value', 'required'],
      ['cond:c3:value', 'required'],
      ['act:a1:userIds', 'required'],
      ['act:a2:assignee', 'required'],
      ['act:a3:priority', 'required'],
      ['act:a4:body', 'required'],
      ['act:a5:projectId', 'required'],
      ['act:a6:labelId', 'required'],
    ]);
    expect(firstIssueKey(draft, issues)).toBe('name');
  });

  it('flags operators that can never match the trigger and a rule without actions', () => {
    const draft: RuleDraft = {
      ...emptyDraft(TEAM),
      name: 'x',
      trigger: 'comment.created',
      conditions: [{ key: 'c1', field: 'priority', op: 'changed_to', values: ['1'] }],
      actions: [],
    };
    expect(validateDraft(draft).map((i) => [i.key, i.code])).toEqual([
      ['actions', 'tooFew'],
      ['cond:c1:op', 'opUnavailable'],
    ]);
  });

  it('requires a team scope for workflow states', () => {
    const draft: RuleDraft = {
      ...emptyDraft(null),
      name: 'x',
      conditions: [{ key: 'c1', field: 'stateId', op: 'eq', values: [U(3)] }],
      actions: [{ ...emptyAction('set_state'), key: 'a1', stateId: U(3) }],
    };
    expect(validateDraft(draft).map((i) => [i.key, i.code])).toEqual([
      ['cond:c1:field', 'teamScopeRequired'],
      ['act:a1:type', 'teamScopeRequired'],
    ]);
    expect(validateDraft({ ...draft, teamId: TEAM })).toEqual([]);
  });

  it('flags invalid values and too long texts', () => {
    const draft: RuleDraft = {
      ...emptyDraft(TEAM),
      name: 'x'.repeat(121),
      conditions: [{ key: 'c1', field: 'estimate', op: 'eq', values: ['-1'] }],
      actions: [{ ...emptyAction('add_comment'), key: 'a1', body: 'y'.repeat(2001) }],
    };
    expect(validateDraft(draft).map((i) => [i.key, i.code])).toEqual([
      ['name', 'tooLong'],
      ['cond:c1:value', 'invalid'],
      ['act:a1:body', 'tooLong'],
    ]);
  });

  it('errors stay with their row after reordering', () => {
    const draft: RuleDraft = {
      ...emptyDraft(TEAM),
      name: 'x',
      actions: [
        { ...emptyAction('notify_watchers'), key: 'a1' },
        { ...emptyAction('add_label'), key: 'a2' },
      ],
    };
    const before = validateDraft(draft);
    const after = validateDraft({ ...draft, actions: moveItem(draft.actions, 1, 0) });
    expect(before).toEqual([{ key: 'act:a2:labelId', code: 'required' }]);
    expect(after).toEqual(before);
  });
});

describe('server error paths → controls', () => {
  const draft: RuleDraft = {
    ...emptyDraft(TEAM),
    conditions: [
      { key: 'c1', field: 'labelIds', op: 'contains', values: [U(1)] },
      { key: 'c2', field: 'assigneeId', op: 'in', values: [U(2), U(3)] },
    ],
    actions: [
      { ...emptyAction('notify_users'), key: 'a1', userIds: [U(2), U(4)] },
      { ...emptyAction('assign'), key: 'a2' },
      { ...emptyAction('add_label'), key: 'a3', labelId: U(5) },
    ],
  };

  it('parses server paths', () => {
    expect(parseServerPath('body.rule.actions.2.labelId')).toEqual([
      'rule',
      'actions',
      2,
      'labelId',
    ]);
    expect(parseServerPath('body.name')).toEqual(['name']);
  });

  it('maps every documented path to its row and field', () => {
    const mapped = serverIssues(
      [
        { path: 'body.rule.actions.2.labelId', message: 'Unknown label' },
        { path: 'body.rule.conditions.1.value.1', message: 'Not a member of this organization' },
        { path: 'body.rule.conditions.0.value', message: 'Unknown label' },
        { path: 'body.rule.actions.0.userIds.1', message: 'Not a member of this organization' },
        { path: 'body.rule.actions.1.assignee', message: 'The assignee cannot access this team' },
        { path: 'body.name', message: 'Too long' },
        { path: 'body.rule.actions.9.labelId', message: 'Out of range' },
        { path: 'body.somethingElse', message: 'Huh' },
      ],
      draft,
    );
    expect(mapped.map((i) => [i.key, i.index ?? null, i.message])).toEqual([
      ['act:a3:labelId', null, 'Unknown label'],
      ['cond:c2:value', 1, 'Not a member of this organization'],
      ['cond:c1:value', null, 'Unknown label'],
      ['act:a1:userIds', 1, 'Not a member of this organization'],
      ['act:a2:assignee', null, 'The assignee cannot access this team'],
      ['name', null, 'Too long'],
      ['actions', null, 'Out of range'],
      ['form', null, 'Huh'],
    ]);
    expect(mapped.every((i) => i.code === 'server')).toBe(true);
  });

  it('pathToKey falls back to the section for paths without a row', () => {
    expect(pathToKey(['rule', 'conditions'], draft)).toEqual({ key: 'conditions' });
    expect(pathToKey(['rule', 'trigger'], draft)).toEqual({ key: 'trigger' });
    expect(pathToKey(['rule', 'actions', 0], draft)).toEqual({ key: 'act:a1:type' });
  });
});
