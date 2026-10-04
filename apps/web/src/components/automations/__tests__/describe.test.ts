import type { Locale } from '@nexus/shared';
import { describe, expect, it } from 'vitest';
import { translate, type MessageKey, type TranslateVars } from '@/lib/i18n';
import {
  describeAction,
  describeCondition,
  describeRule,
  formatObserved,
  opLabel,
  type Lookups,
} from '../describe';
import {
  EMPTY_FILTERS,
  detailTabFromParam,
  filtersFromSearchParams,
  filtersToQuery,
  filtersToSearchParams,
  hasActiveFilters,
  runStatusFromParam,
} from '../list-filters';
import {
  draftToInput,
  ruleInput,
  templateDraft,
  type ConditionField,
  type ConditionOp,
} from '../rule-model';

const tFor = (locale: Locale) => (key: MessageKey, vars?: TranslateVars) =>
  translate(locale, key, vars);
const t = tFor('en');

const ID = {
  ada: '0190a3b4-0000-7000-8000-000000000001',
  bug: '0190a3b4-0000-7000-8000-000000000002',
  done: '0190a3b4-0000-7000-8000-000000000003',
  launch: '0190a3b4-0000-7000-8000-000000000004',
  eng: '0190a3b4-0000-7000-8000-000000000005',
  gone: '0190a3b4-0000-7000-8000-0000000000ff',
};
const lookups: Lookups = {
  member: (id) => (id === ID.ada ? 'Ada' : undefined),
  label: (id) => (id === ID.bug ? 'Bug' : undefined),
  state: (id) => (id === ID.done ? 'Done' : undefined),
  project: (id) => (id === ID.launch ? 'Launch' : undefined),
  team: (id) => (id === ID.eng ? 'Engineering' : undefined),
};

describe('rule summary', () => {
  it('describes the three documented examples', () => {
    const rule = (id: Parameters<typeof templateDraft>[0]) =>
      draftToInput(templateDraft(id, 'x', null)).rule;
    expect(describeRule(rule('status-done'), lookups, t, 'en')).toBe(
      'When an issue is updated, if status category changed to Done: notify watchers.',
    );
    expect(describeRule(rule('urgent-lead'), lookups, t, 'en')).toBe(
      'When an issue is updated, if priority changed to Urgent: assign to the team lead.',
    );
    // Incomplete drafts read "…" where a value is missing.
    expect(describeRule(rule('label-project'), lookups, t, 'en')).toBe(
      'When an issue is created, if labels contains …: move to project ….',
    );
  });

  it('joins conditions with and/or by match mode and actions in order', () => {
    const base = {
      trigger: 'issue.updated' as const,
      conditions: [
        { field: 'labelIds' as const, op: 'contains' as const, value: ID.bug },
        { field: 'assigneeId' as const, op: 'is_empty' as const },
      ],
      actions: [
        { type: 'assign' as const, assignee: ID.ada },
        { type: 'add_comment' as const, body: 'Taken' },
      ],
    };
    expect(describeRule({ ...base, match: 'all' }, lookups, t, 'en')).toBe(
      'When an issue is updated, if labels contains Bug and assignee is empty: assign to Ada and add comment “Taken”.',
    );
    expect(describeRule({ ...base, match: 'any' }, lookups, t, 'en')).toBe(
      'When an issue is updated, if labels contains Bug or assignee is empty: assign to Ada and add comment “Taken”.',
    );
    expect(describeRule({ ...base, match: 'all', conditions: [] }, lookups, t, 'en')).toBe(
      'When an issue is updated: assign to Ada and add comment “Taken”.',
    );
  });

  it('is localized (Turkish)', () => {
    const tr = tFor('tr');
    const rule = ruleInput(templateDraft('urgent-lead', 'x', null));
    expect(describeRule(rule, lookups, tr, 'tr')).toBe(
      'Bir iş güncellendiğinde, şu koşullar sağlanırsa (öncelik Acil olarak değişti): takım liderine ata.',
    );
    expect(opLabel('changed_to', 'issue.updated', tr)).toBe('şuna değişti');
  });

  it('formats every value kind, including unknown ids and empty values', () => {
    const c = (field: ConditionField, op: ConditionOp, value?: unknown) =>
      describeCondition({ field, op, value }, 'issue.updated', lookups, t, 'en');
    expect(c('stateId', 'eq', ID.done)).toBe('Status is Done');
    expect(c('stateId', 'eq', ID.gone)).toBe('Status is Unknown status');
    expect(c('assigneeId', 'in', [ID.ada, null])).toBe('Assignee is any of Ada, Unassigned');
    expect(c('projectId', 'changed_from', null)).toBe('Project changed from No project');
    expect(c('teamId', 'neq', ID.eng)).toBe('Team is not Engineering');
    expect(c('estimate', 'not_in', [1, 2.5])).toBe('Estimate is none of 1, 2.5');
    expect(c('title', 'contains', 'crash')).toBe('Title contains “crash”');
    expect(c('priority', 'changed')).toBe('Priority changed');
    expect(c('labelIds', 'contains', ID.gone)).toBe('Labels contains Unknown label');
    expect(
      describeCondition(
        { field: 'priority', op: 'changed_to', value: 1 },
        'issue.created',
        lookups,
        t,
        'en',
      ),
    ).toBe('Priority is Urgent at creation');
  });

  it('describes every action type', () => {
    const a = (action: Parameters<typeof describeAction>[0]) =>
      describeAction(action, lookups, t, 'en');
    expect(a({ type: 'notify_watchers' })).toBe('Notify watchers');
    expect(a({ type: 'notify_watchers', message: 'Shipped' })).toBe('Notify watchers: “Shipped”');
    expect(a({ type: 'notify_users', userIds: [ID.ada, ID.gone] })).toBe(
      'Notify Ada and Former member',
    );
    expect(a({ type: 'assign', assignee: 'creator' })).toBe('Assign to the issue’s creator');
    expect(a({ type: 'assign', assignee: null })).toBe('Unassign');
    expect(a({ type: 'set_priority', priority: 4 })).toBe('Set priority to Low');
    expect(a({ type: 'set_state', stateId: ID.done })).toBe('Set status to Done');
    expect(a({ type: 'add_label', labelId: ID.bug })).toBe('Add label Bug');
    expect(a({ type: 'remove_label', labelId: '' })).toBe('Remove label …');
    expect(a({ type: 'move_to_project', projectId: ID.launch })).toBe('Move to project Launch');
    expect(a({ type: 'move_to_project', projectId: null })).toBe('Remove from its project');
    expect(a({ type: 'add_comment', body: 'x'.repeat(100) })).toBe(
      `Add comment “${'x'.repeat(59)}…”`,
    );
  });

  it('formats observed values from dry runs', () => {
    expect(formatObserved('labelIds', [], lookups, t, 'en')).toBe('none');
    expect(formatObserved('labelIds', [ID.bug, ID.gone], lookups, t, 'en')).toBe(
      'Bug, Unknown label',
    );
    expect(formatObserved('assigneeId', null, lookups, t, 'en')).toBe('Unassigned');
    expect(formatObserved('priority', 2, lookups, t, 'en')).toBe('High');
    expect(formatObserved('stateType', 'started', lookups, t, 'en')).toBe('In progress');
    expect(formatObserved('title', undefined, lookups, t, 'en')).toBe('—');
  });
});

describe('list filters ↔ URL ↔ API query', () => {
  const params = (q: string) => new URLSearchParams(q);

  it('round-trips valid filters', () => {
    const f = filtersFromSearchParams(params(`team=${ID.eng}&enabled=false&trigger=issue.created`));
    expect(f).toEqual({ team: ID.eng, enabled: 'false', trigger: 'issue.created' });
    expect(filtersFromSearchParams(filtersToSearchParams(f))).toEqual(f);
    expect(filtersToQuery(f)).toEqual({ teamId: ID.eng, enabled: false, trigger: 'issue.created' });
    expect(hasActiveFilters(f)).toBe(true);
  });

  it('accepts org-wide scope and drops malformed values', () => {
    expect(filtersFromSearchParams(params('team=none'))).toEqual({
      ...EMPTY_FILTERS,
      team: 'none',
    });
    expect(filtersToQuery({ ...EMPTY_FILTERS, team: 'none' })).toEqual({ teamId: 'none' });
    expect(filtersFromSearchParams(params('team=ENG&enabled=yes&trigger=issue.deleted'))).toEqual(
      EMPTY_FILTERS,
    );
    expect(filtersToSearchParams(EMPTY_FILTERS).toString()).toBe('');
    expect(filtersToQuery(EMPTY_FILTERS)).toEqual({});
    expect(hasActiveFilters(EMPTY_FILTERS)).toBe(false);
  });

  it('parses the detail tab and run status', () => {
    expect(detailTabFromParam('history')).toBe('history');
    expect(detailTabFromParam('nope')).toBe('rule');
    expect(detailTabFromParam(null)).toBe('rule');
    expect(runStatusFromParam('failed')).toBe('failed');
    expect(runStatusFromParam('broken')).toBe('');
  });
});
