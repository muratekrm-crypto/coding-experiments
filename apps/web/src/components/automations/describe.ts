import type { Locale } from '@nexus/shared';
import type { MessageKey, TranslateVars } from '@/lib/i18n';
import type {
  AutomationActionType,
  AutomationTrigger,
  ConditionField,
  ConditionOp,
  RuleInput,
} from './rule-model';
import { valueArity } from './rule-model';

/**
 * Localized, human-readable descriptions of rules ("When an issue is updated, if priority
 * changed to Urgent, then: assign to the team lead"). Works on saved rules and on incomplete
 * drafts (missing values read as "…"), so the builder can show a live summary. Ids are resolved
 * through `Lookups`; unknown ids (deleted, or not visible to the viewer) get neutral wording.
 */
export type Translate = (key: MessageKey, vars?: TranslateVars) => string;

export interface Lookups {
  state: (id: string) => string | undefined;
  label: (id: string) => string | undefined;
  member: (id: string) => string | undefined;
  project: (id: string) => string | undefined;
  team: (id: string) => string | undefined;
}

export const EMPTY_LOOKUPS: Lookups = {
  state: () => undefined,
  label: () => undefined,
  member: () => undefined,
  project: () => undefined,
  team: () => undefined,
};

/** Message-key segments (dots are path separators in message keys). */
export const TRIGGER_KEYS = {
  'issue.created': 'issueCreated',
  'issue.updated': 'issueUpdated',
  'comment.created': 'commentCreated',
} as const satisfies Record<AutomationTrigger, string>;

export const PRIORITY_KEYS = ['none', 'urgent', 'high', 'medium', 'low'] as const;

export function triggerLabel(trigger: AutomationTrigger, t: Translate): string {
  return t(`automations.triggers.${TRIGGER_KEYS[trigger]}`);
}

export function fieldLabel(field: ConditionField, t: Translate): string {
  return t(`automations.fields.${field}`);
}

/** Operator name in menus; `changed_to` reads "created with" for issue.created rules. */
export function opLabel(op: ConditionOp, trigger: AutomationTrigger, t: Translate): string {
  if (op === 'changed_to' && trigger === 'issue.created') return t('automations.ops.createdWith');
  return t(`automations.ops.${op}`);
}

export function actionTypeLabel(type: AutomationActionType, t: Translate): string {
  return t(`automations.actionTypes.${type}`);
}

export function priorityLabel(priority: number, t: Translate): string {
  const key = PRIORITY_KEYS[priority];
  return key ? t(`automations.priorities.${key}`) : String(priority);
}

const STATE_TYPES = ['backlog', 'unstarted', 'started', 'completed', 'canceled'] as const;
export function stateTypeLabel(type: string, t: Translate): string {
  return (STATE_TYPES as readonly string[]).includes(type)
    ? t(`automations.stateTypes.${type as (typeof STATE_TYPES)[number]}`)
    : type;
}

/**
 * "A, B and C" / "A, B or C" in the locale's words; `plain` is a neutral comma list (value
 * lists, where "and"/"or" would change the meaning of in/not_in).
 */
export function listFormat(
  items: readonly string[],
  locale: Locale,
  type: 'conjunction' | 'disjunction' | 'plain' = 'plain',
): string {
  if (type === 'plain') return items.join(', ');
  try {
    return new Intl.ListFormat(locale, { type, style: 'long' }).format(items);
  } catch {
    return items.join(', ');
  }
}

/** Quoted user text in a sentence: one line, at most `max` characters, no closing period. */
function truncate(text: string, max = 60): string {
  const flat = text
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\.+$/, '');
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

/** One condition value (an id, number, text or null) as text. */
export function formatValue(
  field: ConditionField,
  value: unknown,
  lookups: Lookups,
  t: Translate,
): string {
  if (value === undefined || value === '') return t('automations.values.missing');
  if (value === null) {
    if (field === 'assigneeId') return t('automations.values.unassigned');
    if (field === 'projectId') return t('automations.values.noProject');
    if (field === 'estimate') return t('automations.values.noEstimate');
    return t('automations.values.none');
  }
  const id = String(value);
  switch (field) {
    case 'stateId':
      return lookups.state(id) ?? t('automations.values.unknownState');
    case 'stateType':
      return stateTypeLabel(id, t);
    case 'priority':
      return typeof value === 'number' ? priorityLabel(value, t) : id;
    case 'assigneeId':
      return lookups.member(id) ?? t('automations.values.unknownMember');
    case 'labelIds':
      return lookups.label(id) ?? t('automations.values.unknownLabel');
    case 'projectId':
      return lookups.project(id) ?? t('automations.values.unknownProject');
    case 'teamId':
      return lookups.team(id) ?? t('automations.values.unknownTeam');
    case 'estimate':
      return id;
    case 'title':
      return `“${truncate(id)}”`;
  }
}

/** A value as observed on an issue (dry run): arrays (labels) become lists, [] reads "none". */
export function formatObserved(
  field: ConditionField,
  value: unknown,
  lookups: Lookups,
  t: Translate,
  locale: Locale,
): string {
  if (value === undefined) return '—';
  if (Array.isArray(value)) {
    if (value.length === 0) return t('automations.values.none');
    return listFormat(
      value.map((v) => formatValue(field, v, lookups, t)),
      locale,
    );
  }
  if (field === 'title' && value === '') return t('automations.values.none');
  return formatValue(field, value, lookups, t);
}

export function describeCondition(
  condition: { field: ConditionField; op: ConditionOp; value?: unknown },
  trigger: AutomationTrigger,
  lookups: Lookups,
  t: Translate,
  locale: Locale,
): string {
  const field = fieldLabel(condition.field, t);
  const arity = valueArity(condition.op);
  let value = '';
  if (arity === 'multi') {
    const values = Array.isArray(condition.value) ? condition.value : [];
    value = values.length
      ? listFormat(
          values.map((v) => formatValue(condition.field, v, lookups, t)),
          locale,
        )
      : t('automations.values.missing');
  } else if (arity === 'single') {
    value = formatValue(condition.field, condition.value, lookups, t);
  }
  if (condition.op === 'changed_to' && trigger === 'issue.created')
    return t('automations.phrases.createdWith', { field, value });
  return t(`automations.phrases.${condition.op}`, { field, value });
}

type LooseAction = { type: AutomationActionType } & Record<string, unknown>;

export function describeAction(
  action: LooseAction,
  lookups: Lookups,
  t: Translate,
  locale: Locale,
): string {
  const missing = t('automations.values.missing');
  const str = (v: unknown) => (typeof v === 'string' && v ? v : undefined);
  switch (action.type) {
    case 'notify_watchers': {
      const message = str(action.message);
      return message
        ? t('automations.actionPhrases.notifyWatchersWithMessage', {
            message: truncate(message),
          })
        : t('automations.actionPhrases.notifyWatchers');
    }
    case 'notify_users': {
      const ids = Array.isArray(action.userIds) ? action.userIds.map(String) : [];
      const users = ids.length
        ? listFormat(
            ids.map((id) => lookups.member(id) ?? t('automations.values.unknownMember')),
            locale,
            'conjunction',
          )
        : missing;
      const message = str(action.message);
      return message
        ? t('automations.actionPhrases.notifyUsersWithMessage', {
            users,
            message: truncate(message),
          })
        : t('automations.actionPhrases.notifyUsers', { users });
    }
    case 'assign': {
      const a = action.assignee;
      if (a === null) return t('automations.actionPhrases.unassign');
      if (a === 'team_lead') return t('automations.actionPhrases.assignTeamLead');
      if (a === 'creator') return t('automations.actionPhrases.assignCreator');
      const id = str(a);
      return t('automations.actionPhrases.assignUser', {
        user: id ? (lookups.member(id) ?? t('automations.values.unknownMember')) : missing,
      });
    }
    case 'set_priority':
      return t('automations.actionPhrases.setPriority', {
        priority: typeof action.priority === 'number' ? priorityLabel(action.priority, t) : missing,
      });
    case 'set_state': {
      const id = str(action.stateId);
      return t('automations.actionPhrases.setState', {
        state: id ? (lookups.state(id) ?? t('automations.values.unknownState')) : missing,
      });
    }
    case 'add_label':
    case 'remove_label': {
      const id = str(action.labelId);
      const label = id ? (lookups.label(id) ?? t('automations.values.unknownLabel')) : missing;
      return action.type === 'add_label'
        ? t('automations.actionPhrases.addLabel', { label })
        : t('automations.actionPhrases.removeLabel', { label });
    }
    case 'move_to_project': {
      if (action.projectId === null) return t('automations.actionPhrases.removeFromProject');
      const id = str(action.projectId);
      return t('automations.actionPhrases.moveToProject', {
        project: id ? (lookups.project(id) ?? t('automations.values.unknownProject')) : missing,
      });
    }
    case 'add_comment': {
      const body = str(action.body);
      return t('automations.actionPhrases.addComment', {
        body: body ? truncate(body) : missing,
      });
    }
  }
}

function lowerFirst(text: string, locale: Locale): string {
  return text ? text.charAt(0).toLocaleLowerCase(locale) + text.slice(1) : text;
}

/** The whole rule as one sentence (live summary in the builder, header of the read-only view). */
export function describeRule(
  rule: Pick<RuleInput, 'trigger' | 'match' | 'conditions' | 'actions'>,
  lookups: Lookups,
  t: Translate,
  locale: Locale,
): string {
  const trigger = t(`automations.summary.trigger.${TRIGGER_KEYS[rule.trigger]}`);
  const actions = rule.actions.length
    ? listFormat(
        rule.actions.map((a) => lowerFirst(describeAction(a, lookups, t, locale), locale)),
        locale,
        'conjunction',
      )
    : t('automations.summary.noActions');
  if (rule.conditions.length === 0) return t('automations.summary.always', { trigger, actions });
  const conditions = listFormat(
    rule.conditions.map((c) =>
      lowerFirst(describeCondition(c, rule.trigger, lookups, t, locale), locale),
    ),
    locale,
    rule.match === 'any' ? 'disjunction' : 'conjunction',
  );
  return t('automations.summary.withConditions', { trigger, conditions, actions });
}
